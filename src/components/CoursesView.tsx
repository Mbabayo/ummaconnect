import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Lock,
  Printer,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { ISLAMIC_COURSES, IslamicCourse } from '../data/expansionContent';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildCertificateAssets,
  CourseBookLanguage,
  generateCourseBookPdf,
  GeneratedPdfResult,
} from '../lib/courseBookPdf';

interface CourseProgressMap {
  [courseId: string]: {
    completedLessonIds: string[];
    quizScore?: number;
    quizAnswers?: Record<string, number>;
  };
}

const LOCAL_KEY = 'uc_course_progress_v1';
const CERT_NAME_KEY = 'uc_certificate_name_v1';

function isCourseComplete(course: IslamicCourse, map: CourseProgressMap): boolean {
  const p = map[course.id];
  if (!p) return false;
  const allLessonsDone = course.lessons.every((l) => p.completedLessonIds.includes(l.id));
  const quizAttempted = typeof p.quizScore === 'number';
  return allLessonsDone && quizAttempted;
}

function getDeterministicCertId(name: string, avg: number, count: number): string {
  const seed = `${name.trim().toUpperCase()}|${avg}|${count}|UMMAH`;
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 33) ^ seed.charCodeAt(i);
  }
  const code = Math.abs(hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 8);
  return `UC-${new Date().getFullYear()}-${code}`;
}

export function CoursesView() {
  const { user, prefs, showToast } = useApp();
  const [studyLang, setStudyLang] = useState<CourseBookLanguage>(
    prefs.language === 'ha' ? 'ha' : 'en'
  );
  const [progress, setProgress] = useState<CourseProgressMap>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_KEY);
      return saved ? (JSON.parse(saved) as CourseProgressMap) : {};
    } catch {
      return {};
    }
  });
  const [persistedIds, setPersistedIds] = useState<Set<string>>(() => new Set());
  const [activeCourseId, setActiveCourseId] = useState<string>(ISLAMIC_COURSES[0].id);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showQuizFeedback, setShowQuizFeedback] = useState<boolean>(false);

  // In-app PDF Book Viewer modal state
  const [pdfViewer, setPdfViewer] = useState<{
    course: IslamicCourse;
    lang: CourseBookLanguage;
    result: GeneratedPdfResult;
  } | null>(null);
  const prevBlobRef = useRef<string | null>(null);

  // Certificate modal state
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certLang, setCertLang] = useState<'en' | 'ha'>(prefs.language === 'ha' ? 'ha' : 'en');
  const [recipientName, setRecipientName] = useState<string>(() => {
    try {
      return localStorage.getItem(CERT_NAME_KEY) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (!recipientName && user?.displayName) {
      setRecipientName(user.displayName);
    }
  }, [user, recipientName]);

  useEffect(() => {
    return () => {
      if (prevBlobRef.current) {
        URL.revokeObjectURL(prevBlobRef.current);
      }
    };
  }, []);

  // Load saved Firestore progress for verified accounts
  useEffect(() => {
    if (!user || !user.emailVerified) return;
    getDocs(query(collection(db, 'users', user.uid, 'courseProgress'), limit(30)))
      .then((snap) => {
        const remote: CourseProgressMap = {};
        const ids = new Set<string>();
        snap.docs.forEach((dc) => {
          const d = dc.data();
          ids.add(dc.id);
          remote[dc.id] = {
            completedLessonIds: Array.isArray(d.completedLessonIds)
              ? d.completedLessonIds.map((x) => String(x)).slice(0, 30)
              : [],
            quizScore: typeof d.quizScore === 'number' ? d.quizScore : undefined,
          };
        });
        setPersistedIds(ids);
        setProgress((prev) => {
          const merged: CourseProgressMap = { ...prev };
          for (const [cid, rVal] of Object.entries(remote)) {
            const localVal = prev[cid];
            merged[cid] = {
              completedLessonIds: Array.from(
                new Set([...(localVal?.completedLessonIds ?? []), ...rVal.completedLessonIds])
              ),
              quizScore:
                typeof rVal.quizScore === 'number' ? rVal.quizScore : localVal?.quizScore,
              quizAnswers: localVal?.quizAnswers,
            };
          }
          try {
            localStorage.setItem(LOCAL_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
          return merged;
        });
      })
      .catch(() => null);
  }, [user]);

  const activeIndex = Math.max(
    0,
    ISLAMIC_COURSES.findIndex((c) => c.id === activeCourseId)
  );
  const activeCourse = ISLAMIC_COURSES[activeIndex];

  // Sequential lock check: course i is unlocked iff every previous course is complete (all lessons + quiz attempted)
  const unlockedFlags = useMemo(() => {
    return ISLAMIC_COURSES.map((_, idx) => {
      if (idx === 0) return true;
      for (let prev = 0; prev < idx; prev++) {
        if (!isCourseComplete(ISLAMIC_COURSES[prev], progress)) return false;
      }
      return true;
    });
  }, [progress]);

  // If the currently selected course somehow became locked, fall back to the highest unlocked course
  useEffect(() => {
    if (!unlockedFlags[activeIndex]) {
      const firstUnlocked = Math.max(0, unlockedFlags.lastIndexOf(true));
      setActiveCourseId(ISLAMIC_COURSES[firstUnlocked].id);
    }
  }, [activeIndex, unlockedFlags]);

  const completedCoursesCount = useMemo(
    () => ISLAMIC_COURSES.filter((c) => isCourseComplete(c, progress)).length,
    [progress]
  );

  const allCoursesCompleted = completedCoursesCount === ISLAMIC_COURSES.length;

  const averageQuizScore = useMemo(() => {
    const scores = ISLAMIC_COURSES.map((c) => progress[c.id]?.quizScore).filter(
      (s): s is number => typeof s === 'number'
    );
    if (scores.length === 0) return 0;
    return Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
  }, [progress]);

  const saveCourseProgress = async (
    courseId: string,
    nextData: { completedLessonIds: string[]; quizScore?: number; quizAnswers?: Record<string, number> }
  ) => {
    const cleanLessons = Array.from(new Set(nextData.completedLessonIds)).slice(0, 30);
    const updated: CourseProgressMap = {
      ...progress,
      [courseId]: {
        completedLessonIds: cleanLessons,
        quizScore: nextData.quizScore,
        quizAnswers: nextData.quizAnswers,
      },
    };
    setProgress(updated);
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    if (user && user.emailVerified) {
      const ref = doc(db, 'users', user.uid, 'courseProgress', courseId);
      const payload: Record<string, unknown> = {
        completedLessonIds: cleanLessons,
        updatedAt: serverTimestamp(),
      };
      if (typeof nextData.quizScore === 'number') {
        payload.quizScore = Math.min(100, Math.max(0, Math.round(nextData.quizScore)));
      }
      try {
        if (persistedIds.has(courseId)) {
          await updateDoc(ref, payload);
        } else {
          await setDoc(ref, {
            courseId,
            ...payload,
          });
          setPersistedIds((prev) => new Set(prev).add(courseId));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/courseProgress/${courseId}`);
      }
    }
  };

  const toggleLesson = async (course: IslamicCourse, lessonId: string) => {
    const cur = progress[course.id] ?? { completedLessonIds: [] };
    const exists = cur.completedLessonIds.includes(lessonId);
    const nextLessons = exists
      ? cur.completedLessonIds.filter((id) => id !== lessonId)
      : [...cur.completedLessonIds, lessonId];
    await saveCourseProgress(course.id, { ...cur, completedLessonIds: nextLessons });
    showToast(
      exists
        ? studyLang === 'ha'
          ? 'An cire alamar kammala darasi'
          : 'Lesson unmarked'
        : studyLang === 'ha'
        ? 'An kammala darasi'
        : 'Lesson completed'
    );
  };

  const markAllLessonsComplete = async (course: IslamicCourse) => {
    const cur = progress[course.id] ?? { completedLessonIds: [] };
    await saveCourseProgress(course.id, {
      ...cur,
      completedLessonIds: course.lessons.map((l) => l.id),
    });
    showToast(
      studyLang === 'ha'
        ? 'An yi alama ga dukkan babi-babi'
        : 'All chapters marked as completed'
    );
  };

  const submitQuiz = async (course: IslamicCourse) => {
    const unanswered = course.quiz.filter((q) => typeof answers[q.id] !== 'number');
    if (unanswered.length > 0) {
      showToast(
        studyLang === 'ha'
          ? `Da fatan a amsa sauran tambayoyi ${unanswered.length} kafin aikawa`
          : `Please answer all ${course.quiz.length} questions (${unanswered.length} remaining)`
      );
      return;
    }

    let correct = 0;
    for (const q of course.quiz) {
      if (answers[q.id] === q.correctIndex) correct++;
    }
    const score = course.quiz.length > 0 ? Math.round((correct / course.quiz.length) * 100) : 100;
    const cur = progress[course.id] ?? { completedLessonIds: [] };
    const bestOrLatest = score;
    await saveCourseProgress(course.id, {
      ...cur,
      quizScore: bestOrLatest,
      quizAnswers: { ...answers },
    });
    setShowQuizFeedback(true);

    const allLessonsNowDone = course.lessons.every((l) => cur.completedLessonIds.includes(l.id));
    if (allLessonsNowDone) {
      const isLast = activeIndex === ISLAMIC_COURSES.length - 1;
      showToast(
        isLast
          ? studyLang === 'ha'
            ? `Maki: ${score}% — Takardar Shaidar Kammala Karatu ta buɗe!`
            : `Quiz scored ${score}% — Your Certificate of Completion is unlocked!`
          : studyLang === 'ha'
          ? `Maki: ${score}% — An buɗe darasi na gaba!`
          : `Quiz scored ${score}% (${correct}/${course.quiz.length}) — Next course unlocked!`
      );
    } else {
      showToast(
        studyLang === 'ha'
          ? `Maki: ${score}% — Kammala dukkan babi-babi don bude na gaba`
          : `Quiz scored ${score}% (${correct}/${course.quiz.length}). Finish all chapters to unlock next course.`
      );
    }
  };

  const resetQuiz = () => {
    setAnswers({});
    setShowQuizFeedback(false);
  };

  const selectCourse = (course: IslamicCourse, idx: number) => {
    if (!unlockedFlags[idx]) {
      const prevCourse = ISLAMIC_COURSES[idx - 1];
      showToast(
        studyLang === 'ha'
          ? `Kammala dukkan darussa da gwajin "${prevCourse.titleHa}" domin bude wannan.`
          : `Complete all chapters and attempt the quiz in "${prevCourse.title}" first.`
      );
      return;
    }
    setActiveCourseId(course.id);
    const saved = progress[course.id];
    setAnswers(saved?.quizAnswers ?? {});
    setShowQuizFeedback(typeof saved?.quizScore === 'number');
  };

  const openBookPdf = (course: IslamicCourse, lang: CourseBookLanguage) => {
    if (prevBlobRef.current) {
      URL.revokeObjectURL(prevBlobRef.current);
      prevBlobRef.current = null;
    }
    const result = generateCourseBookPdf(course, lang);
    prevBlobRef.current = result.blobUrl;
    setPdfViewer({ course, lang, result });
  };

  const closeBookPdf = () => {
    if (prevBlobRef.current) {
      URL.revokeObjectURL(prevBlobRef.current);
      prevBlobRef.current = null;
    }
    setPdfViewer(null);
  };

  const activeProg = progress[activeCourse.id] ?? { completedLessonIds: [] };
  const allLessonsDone = activeCourse.lessons.every((l) =>
    activeProg.completedLessonIds.includes(l.id)
  );
  const quizAttempted = typeof activeProg.quizScore === 'number';
  const activeComplete = allLessonsDone && quizAttempted;
  const completionPct = Math.round(
    (activeProg.completedLessonIds.length / Math.max(1, activeCourse.lessons.length)) * 100
  );
  const nextCourse =
    activeIndex < ISLAMIC_COURSES.length - 1 ? ISLAMIC_COURSES[activeIndex + 1] : null;

  const certDateStr = useMemo(
    () =>
      new Date().toLocaleDateString(certLang === 'ha' ? 'en-NG' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    [certLang]
  );

  const effectiveName = recipientName.trim() || user?.displayName || 'UMMAH CONNECT Student';
  const certId = useMemo(
    () => getDeterministicCertId(effectiveName, averageQuizScore, completedCoursesCount),
    [effectiveName, averageQuizScore, completedCoursesCount]
  );

  const certAssets = useMemo(() => {
    if (!certModalOpen) return null;
    return buildCertificateAssets({
      recipientName: effectiveName,
      coursesCompleted: completedCoursesCount,
      totalCourses: ISLAMIC_COURSES.length,
      averageScore: averageQuizScore,
      certificateId: certId,
      dateStr: certDateStr,
      language: certLang,
    });
  }, [certModalOpen, effectiveName, completedCoursesCount, averageQuizScore, certId, certDateStr, certLang]);

  const handlePrintCertificate = () => {
    if (!certAssets) return;
    const printWin = document.createElement('iframe');
    printWin.style.position = 'fixed';
    printWin.style.right = '0';
    printWin.style.bottom = '0';
    printWin.style.width = '0';
    printWin.style.height = '0';
    printWin.style.border = '0';
    document.body.appendChild(printWin);
    const docRef = printWin.contentWindow?.document;
    if (docRef) {
      docRef.open();
      docRef.write(
        `<html><head><title>UMMAH CONNECT Certificate</title><style>@page{size:landscape;margin:0}body{margin:0;display:flex;align-items:center;justify-content:center;background:#fff}img{width:100%;height:auto;max-height:100vh;object-fit:contain}</style></head><body><img src="${certAssets.previewDataUrl}" onload="window.print();setTimeout(()=>parent.document.body.removeChild(window.frameElement),500);" /></body></html>`
      );
      docRef.close();
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Hero Banner */}
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="text-xs text-amber-200 font-semibold mb-1">
              {studyLang === 'ha'
                ? 'Makarantar Ilimin Musulunci · Littattafan PDF da Takardar Shaida'
                : 'Structured Islamic Academy · Complete PDF Books & Certificate'}
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">
              {studyLang === 'ha'
                ? 'Darussan Musulunci (Turanci da Hausa)'
                : 'Islamic Courses & Full PDF Books'}
            </h1>
            <p className="text-sm text-emerald-50/90 mt-1.5 leading-relaxed">
              {studyLang === 'ha'
                ? 'Karanta cikakkun littattafan Aqeedah, Fiqh, Hadith, Tafsir, da Larabci a cikin manhaja cikin Hausa ko Turanci. Kammala kowane darasi da tambayoyin gwaji guda 5 domin bude na gaba da samun Takardar Shaidar Kammala Karatu.'
                : 'Read complete Aqeedah, Fiqh, Hadith, Tafsir, and Arabic textbooks inside the app in English or Hausa. Complete every chapter and attempt the 5-question quiz in order to unlock the next course and earn your Certificate of Completion.'}
            </p>
          </div>

          {/* Language Switcher */}
          <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
            <span className="text-[11px] uppercase tracking-wider text-amber-200/90 font-semibold">
              {studyLang === 'ha' ? 'Harshen Littafi da Karatu' : 'Book & Study Language'}
            </span>
            <div className="inline-flex rounded-xl bg-black/25 p-1 border border-white/15">
              {(
                [
                  ['en', 'English'],
                  ['ha', 'Hausa'],
                  ['both', 'Both (EN+HA)'],
                ] as [CourseBookLanguage, string][]
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setStudyLang(code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    studyLang === code
                      ? 'bg-amber-400 text-emerald-950'
                      : 'text-emerald-50 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Overall Progress & Certificate Unlock Card */}
      <section className="uc-surface rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border uc-border">
        <div className="space-y-1.5 flex-1">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 uc-gold-text">
              <Award className="w-4 h-4" />
              {studyLang === 'ha'
                ? 'Ci Gaba Zuwa Takardar Shaidar Kammala Karatu'
                : 'Path to Certificate of Completion'}
            </span>
            <span className="font-mono-num">
              {completedCoursesCount} / {ISLAMIC_COURSES.length}{' '}
              {studyLang === 'ha' ? 'darussa' : 'courses'}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#0B5D3B] transition-all duration-300"
              style={{
                width: `${Math.round((completedCoursesCount / ISLAMIC_COURSES.length) * 100)}%`,
              }}
            />
          </div>
          <p className="text-xs uc-text-muted">
            {allCoursesCompleted
              ? studyLang === 'ha'
                ? `Masha Allah! Ka kammala dukkan darussa 5 da matsakaicin maki ${averageQuizScore}%. Yanzu za ka iya sauke Takardar Shaidarka.`
                : `Masha Allah! You completed all 5 courses with an average score of ${averageQuizScore}%. Your certificate is ready.`
              : studyLang === 'ha'
              ? 'Kowane darasi sai ya kammala dukkan babi-babi kuma an yi gwajin tambayoyi kafin na gaba ya bude.'
              : 'Each course unlocks sequentially once you complete all its chapters and attempt its 5-question quiz.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!allCoursesCompleted) {
              showToast(
                studyLang === 'ha'
                  ? `Kammala sauran darussa ${ISLAMIC_COURSES.length - completedCoursesCount} don samun takardar shaida`
                  : `Finish the remaining ${ISLAMIC_COURSES.length - completedCoursesCount} course(s) to unlock your certificate`
              );
              return;
            }
            setCertLang(studyLang === 'ha' ? 'ha' : 'en');
            setCertModalOpen(true);
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
            allCoursesCompleted
              ? 'bg-amber-400 hover:bg-amber-300 text-emerald-950'
              : 'uc-surface-alt uc-text-muted border uc-border'
          }`}
        >
          {allCoursesCompleted ? (
            <>
              <Sparkles className="w-4 h-4" />
              {studyLang === 'ha' ? 'Duba Takardar Shaida (PDF)' : 'View Certificate (PDF)'}
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5" />
              {studyLang === 'ha' ? 'Takardar Shaida a Kulle' : 'Certificate Locked'}
            </>
          )}
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sequential Course Sidebar */}
        <aside className="lg:col-span-4 space-y-3">
          {ISLAMIC_COURSES.map((c, idx) => {
            const p = progress[c.id] ?? { completedLessonIds: [] };
            const pct = Math.round(
              (p.completedLessonIds.length / Math.max(1, c.lessons.length)) * 100
            );
            const unlocked = unlockedFlags[idx];
            const complete = isCourseComplete(c, progress);
            const active = activeCourse.id === c.id;
            const prevCourse = idx > 0 ? ISLAMIC_COURSES[idx - 1] : null;

            return (
              <button
                key={c.id}
                type="button"
                onClick={() => selectCourse(c, idx)}
                className={`w-full text-left uc-surface rounded-2xl p-4 space-y-2 border-2 transition-all ${
                  active
                    ? 'border-[#0B5D3B] cursor-pointer'
                    : unlocked
                    ? 'border-transparent hover:border-[#0B5D3B]/40 cursor-pointer'
                    : 'border-dashed uc-border opacity-70 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uc-gold-text inline-flex items-center gap-1.5">
                    {!unlocked && <Lock className="w-3.5 h-3.5" />}
                    {complete && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                    {idx + 1}. {c.discipline} · {c.level}
                  </span>
                  <span className="font-mono-num uc-text-muted">
                    {complete ? '100%' : unlocked ? `${pct}%` : studyLang === 'ha' ? 'Kulle' : 'Locked'}
                  </span>
                </div>

                <div className="font-arabic text-base text-right" dir="rtl">
                  {c.arabicTitle}
                </div>

                <div className="text-sm font-bold leading-snug">
                  {studyLang === 'ha' ? c.titleHa : c.title}
                </div>
                {studyLang === 'both' && (
                  <div className="text-xs font-medium uc-text-muted">{c.titleHa}</div>
                )}

                <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      complete ? 'bg-amber-500' : 'bg-[#0B5D3B]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] uc-text-muted">
                  <span>
                    {c.lessons.length} {studyLang === 'ha' ? 'babi' : 'chapters'} · {c.quiz.length} MCQs
                  </span>
                  {typeof p.quizScore === 'number' && (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                      <Award className="w-3 h-3 text-amber-500" /> {p.quizScore}%
                    </span>
                  )}
                </div>

                {!unlocked && prevCourse && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-snug pt-0.5">
                    {studyLang === 'ha'
                      ? `Kammala "${prevCourse.titleHa}" da gwajinsa don buɗewa.`
                      : `Finish "${prevCourse.title}" & attempt its quiz to unlock.`}
                  </p>
                )}
              </button>
            );
          })}
        </aside>

        {/* Active Course Content */}
        <section className="lg:col-span-8 space-y-5">
          {/* Course Header + In-App Complete PDF Book Actions */}
          <div className="uc-surface rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold uc-gold-text inline-flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                {studyLang === 'ha' ? `Darasi na ${activeIndex + 1}` : `Course ${activeIndex + 1}`}{' '}
                · {activeCourse.discipline} · {activeCourse.estimatedTime}
              </span>
              <span className="font-mono-num font-semibold" style={{ color: 'var(--uc-primary)' }}>
                {completionPct}% {studyLang === 'ha' ? 'babi sun cika' : 'chapters read'}
              </span>
            </div>

            <h2 className="font-arabic text-2xl font-bold text-right" dir="rtl">
              {activeCourse.arabicTitle}
            </h2>

            {(studyLang === 'en' || studyLang === 'both') && (
              <h3 className="text-xl font-bold">{activeCourse.title}</h3>
            )}
            {(studyLang === 'ha' || studyLang === 'both') && (
              <h3 className={studyLang === 'both' ? 'text-base font-bold uc-gold-text' : 'text-xl font-bold'}>
                {activeCourse.titleHa}
              </h3>
            )}

            {(studyLang === 'en' || studyLang === 'both') && (
              <p className="text-sm uc-text-muted leading-relaxed">{activeCourse.description}</p>
            )}
            {(studyLang === 'ha' || studyLang === 'both') && (
              <p className="text-sm uc-text-muted leading-relaxed">{activeCourse.descriptionHa}</p>
            )}

            <div className="flex flex-wrap gap-2.5 pt-2 border-t uc-border">
              <button
                type="button"
                onClick={() => openBookPdf(activeCourse, studyLang)}
                className="px-4 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                {studyLang === 'ha'
                  ? 'Buɗe Cikakken Littafi (PDF)'
                  : studyLang === 'both'
                  ? 'Open Bilingual Book (PDF)'
                  : 'Open Complete Book (PDF)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = generateCourseBookPdf(activeCourse, studyLang);
                  res.download();
                  URL.revokeObjectURL(res.blobUrl);
                  showToast(
                    studyLang === 'ha' ? 'An sauke littafin PDF' : 'Course PDF textbook downloaded'
                  );
                }}
                className="px-4 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              >
                <Download className="w-3.5 h-3.5" />
                {studyLang === 'ha' ? 'Sauke PDF' : 'Download PDF'}
              </button>

              {!allLessonsDone && (
                <button
                  type="button"
                  onClick={() => markAllLessonsComplete(activeCourse)}
                  className="px-3.5 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {studyLang === 'ha' ? 'Alama Duk An Karanta' : 'Mark All Read'}
                </button>
              )}
            </div>

            <div className="text-[11px] uc-text-muted">
              {activeCourse.bookAuthor} · {activeCourse.bookEdition}
            </div>
          </div>

          {/* Book Introduction */}
          <div className="uc-surface rounded-2xl p-5 space-y-3 border-l-4 border-[#C99E38]">
            <div className="text-xs font-bold uppercase tracking-wider uc-gold-text">
              {studyLang === 'ha' ? 'Gabatarwar Littafi' : 'Book Introduction'}
            </div>
            {(studyLang === 'en' || studyLang === 'both') && (
              <div className="space-y-2 text-sm leading-relaxed">
                {activeCourse.bookIntroEn.split('\n\n').map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            )}
            {(studyLang === 'ha' || studyLang === 'both') && (
              <div className={`space-y-2 text-sm leading-relaxed ${studyLang === 'both' ? 'pt-2 border-t uc-border uc-text-muted' : ''}`}>
                {activeCourse.bookIntroHa.split('\n\n').map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            )}
          </div>

          {/* Expanded Textbook Chapters */}
          <div className="space-y-4">
            {activeCourse.lessons.map((lesson, idx) => {
              const done = activeProg.completedLessonIds.includes(lesson.id);
              return (
                <article key={lesson.id} className="uc-surface rounded-2xl p-5 md:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="text-xs uc-text-muted font-medium">
                        {studyLang === 'ha' ? `Babi na ${idx + 1}` : `Chapter ${idx + 1}`} ·{' '}
                        {lesson.duration}
                      </div>
                      {(studyLang === 'en' || studyLang === 'both') && (
                        <h4 className="text-base md:text-lg font-bold mt-0.5">{lesson.title}</h4>
                      )}
                      {(studyLang === 'ha' || studyLang === 'both') && (
                        <h4
                          className={
                            studyLang === 'both'
                              ? 'text-sm font-bold uc-gold-text mt-0.5'
                              : 'text-base md:text-lg font-bold mt-0.5'
                          }
                        >
                          {lesson.titleHa}
                        </h4>
                      )}
                      <div
                        className="font-arabic text-lg uc-gold-text text-right mt-1"
                        dir="rtl"
                      >
                        {lesson.arabicTitle}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleLesson(activeCourse, lesson.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start ${
                        done ? 'bg-[#0B5D3B] text-white' : 'uc-surface-alt border uc-border'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {done
                        ? studyLang === 'ha'
                          ? 'An Kammala'
                          : 'Completed'
                        : studyLang === 'ha'
                        ? 'Alama Kammala'
                        : 'Mark Complete'}
                    </button>
                  </div>

                  {/* English reading */}
                  {(studyLang === 'en' || studyLang === 'both') && (
                    <div className="space-y-2.5 text-sm leading-relaxed">
                      <p className="italic uc-text-muted">{lesson.summary}</p>
                      {lesson.bodyEn.map((para, pi) => (
                        <p key={pi}>{para}</p>
                      ))}
                      <div className="pt-1">
                        <div className="text-xs font-bold uc-gold-text mb-1">Key Takeaways</div>
                        <ul className="space-y-1 text-sm uc-text-muted list-disc pl-5">
                          {lesson.keyPoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Hausa reading */}
                  {(studyLang === 'ha' || studyLang === 'both') && (
                    <div
                      className={`space-y-2.5 text-sm leading-relaxed ${
                        studyLang === 'both' ? 'pt-3 border-t uc-border' : ''
                      }`}
                    >
                      {studyLang === 'both' && (
                        <div className="text-xs font-bold text-[#0B5D3B] dark:text-emerald-400">
                          Karatun Hausa
                        </div>
                      )}
                      <p className="italic uc-text-muted">{lesson.summaryHa}</p>
                      {lesson.bodyHa.map((para, pi) => (
                        <p key={pi}>{para}</p>
                      ))}
                      <div className="pt-1">
                        <div className="text-xs font-bold uc-gold-text mb-1">Muhimman Darussa</div>
                        <ul className="space-y-1 text-sm uc-text-muted list-disc pl-5">
                          {lesson.keyPointsHa.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  <div className="text-[11px] uc-text-muted pt-2 border-t uc-border inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    {studyLang === 'ha' ? 'Madogara' : 'Reference'}: {lesson.reference}
                  </div>
                </article>
              );
            })}
          </div>

          {/* 5-Question Multiple-Choice Quiz */}
          <div className="uc-surface rounded-2xl p-6 space-y-5 border-2 border-[#0B5D3B]/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold">
                  {studyLang === 'ha'
                    ? `Gwajin Tambayoyi (${activeCourse.quiz.length} MCQs)`
                    : `Course Assessment Quiz (${activeCourse.quiz.length} MCQs)`}
                </h3>
                <p className="text-xs uc-text-muted mt-0.5">
                  {studyLang === 'ha'
                    ? 'Amsa dukkan tambayoyi domin bude darasi na gaba.'
                    : 'Answer all questions and submit to record your score and unlock the next course.'}
                </p>
              </div>
              {quizAttempted && (
                <div className="px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-900 dark:text-amber-200 text-xs font-bold inline-flex items-center gap-1.5">
                  <Award className="w-4 h-4" />
                  {studyLang === 'ha' ? 'Maki' : 'Score'}: {activeProg.quizScore}%
                </div>
              )}
            </div>

            {activeCourse.quiz.map((q, qi) => {
              const picked = answers[q.id];
              const isCorrect = picked === q.correctIndex;
              const qText =
                studyLang === 'ha' ? q.questionHa : q.question;
              const opts =
                studyLang === 'ha' ? q.optionsHa : q.options;

              return (
                <div
                  key={q.id}
                  className="space-y-2.5 pb-4 border-b uc-border last:border-b-0 last:pb-0"
                >
                  <p className="text-sm font-semibold">
                    {qi + 1}. {qText}
                  </p>
                  {studyLang === 'both' && (
                    <p className="text-xs uc-text-muted italic">{q.questionHa}</p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {opts.map((opt, oi) => {
                      const selected = picked === oi;
                      const showRight = showQuizFeedback && oi === q.correctIndex;
                      const showWrong = showQuizFeedback && selected && oi !== q.correctIndex;

                      let btnStyle = 'uc-surface-alt uc-border hover:opacity-85';
                      if (showRight) {
                        btnStyle =
                          'bg-emerald-700 text-white border-emerald-700';
                      } else if (showWrong) {
                        btnStyle = 'bg-red-600 text-white border-red-600';
                      } else if (selected) {
                        btnStyle = 'bg-[#0B5D3B] text-white border-[#0B5D3B]';
                      }

                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => {
                            setAnswers((prev) => ({ ...prev, [q.id]: oi }));
                            if (showQuizFeedback) setShowQuizFeedback(false);
                          }}
                          className={`text-left px-3.5 py-2.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${btnStyle}`}
                        >
                          <span className="font-bold mr-1.5">
                            {String.fromCharCode(65 + oi)}.
                          </span>
                          {opt}
                          {studyLang === 'both' && q.optionsHa[oi] && (
                            <span className="block text-[11px] opacity-85 mt-0.5 pl-4">
                              {q.optionsHa[oi]}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {showQuizFeedback && (
                    <p
                      className={`text-xs rounded-xl px-3 py-2 ${
                        isCorrect
                          ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                          : 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      <strong>{isCorrect ? '✓ ' : '• '}</strong>
                      {studyLang === 'ha' ? q.explanationHa : q.explanation}
                    </p>
                  )}
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => submitQuiz(activeCourse)}
                className="px-5 py-2.5 rounded-xl uc-btn-primary text-sm font-semibold cursor-pointer"
              >
                {quizAttempted
                  ? studyLang === 'ha'
                    ? 'Sake Aika Gwajin'
                    : 'Submit Updated Quiz'
                  : studyLang === 'ha'
                  ? 'Aika Gwajin'
                  : 'Submit Quiz'}
              </button>

              {(quizAttempted || Object.keys(answers).length > 0) && (
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="px-4 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {studyLang === 'ha' ? 'Sake Farawa' : 'Retake Quiz'}
                </button>
              )}

              {activeComplete && nextCourse && (
                <button
                  type="button"
                  onClick={() => selectCourse(nextCourse, activeIndex + 1)}
                  className="ml-auto px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {studyLang === 'ha'
                    ? `Zuwa Darasi na Gaba: ${nextCourse.discipline}`
                    : `Next Course: ${nextCourse.discipline}`}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              {allCoursesCompleted && !nextCourse && (
                <button
                  type="button"
                  onClick={() => {
                    setCertLang(studyLang === 'ha' ? 'ha' : 'en');
                    setCertModalOpen(true);
                  }}
                  className="ml-auto px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {studyLang === 'ha'
                    ? 'Karbi Takardar Shaida (PDF)'
                    : 'Open Certificate of Completion'}
                </button>
              )}
            </div>

            {!activeComplete && (
              <div className="text-xs uc-text-muted bg-amber-500/10 rounded-xl p-3">
                {studyLang === 'ha'
                  ? 'Don bude darasi na gaba: '
                  : 'To unlock the next course: '}
                {!allLessonsDone && (
                  <strong>
                    {studyLang === 'ha'
                      ? 'kammala dukkan babi-babi'
                      : 'mark all chapters complete'}
                  </strong>
                )}
                {!allLessonsDone && !quizAttempted && ' & '}
                {!quizAttempted && (
                  <strong>
                    {studyLang === 'ha'
                      ? 'amsa tambayoyin gwaji guda 5'
                      : 'submit the 5-question quiz'}
                  </strong>
                )}
                .
              </div>
            )}
          </div>
        </section>
      </div>

      {/* IN-APP COMPLETE BOOK PDF VIEWER MODAL */}
      {pdfViewer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex flex-col p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="uc-surface rounded-2xl flex flex-col w-full h-full max-w-6xl mx-auto overflow-hidden shadow-2xl">
            <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b uc-border">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={closeBookPdf}
                  className="px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {pdfViewer.lang === 'ha' ? 'Koma Baya' : 'Back'}
                </button>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">
                    {pdfViewer.lang === 'ha'
                      ? pdfViewer.course.titleHa
                      : pdfViewer.course.title}
                  </div>
                  <div className="text-[11px] uc-text-muted truncate">
                    {pdfViewer.course.bookEdition}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex rounded-lg uc-surface-alt p-0.5 border uc-border">
                  {(
                    [
                      ['en', 'EN'],
                      ['ha', 'HA'],
                      ['both', 'EN+HA'],
                    ] as [CourseBookLanguage, string][]
                  ).map(([code, lbl]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => openBookPdf(pdfViewer.course, code)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        pdfViewer.lang === code ? 'bg-[#0B5D3B] text-white' : 'uc-text-muted'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={pdfViewer.result.download}
                  className="px-3 py-1.5 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={closeBookPdf}
                  className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
                  aria-label="Close PDF reader"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 bg-neutral-200 dark:bg-neutral-900 relative">
              <iframe
                key={pdfViewer.result.blobUrl}
                src={pdfViewer.result.blobUrl}
                title={pdfViewer.course.title}
                className="w-full h-full border-0"
              />
            </div>

            <footer className="px-4 py-2 text-[11px] uc-text-muted border-t uc-border flex flex-wrap items-center justify-between gap-2">
              <span>
                {pdfViewer.lang === 'ha'
                  ? 'Idan wayarka ba ta nuna PDF a ciki ba, danna maballin PDF a sama don saukewa.'
                  : 'If your mobile browser hides inline PDF previews, tap the PDF button above to download and read offline.'}
              </span>
              <span className="font-mono-num">{pdfViewer.result.filename}</span>
            </footer>
          </div>
        </div>
      )}

      {/* CERTIFICATE OF COMPLETION MODAL */}
      {certModalOpen && certAssets && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="uc-surface rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl my-auto">
            <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b uc-border">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 uc-gold-text" />
                <h2 className="text-base font-bold">
                  {certLang === 'ha'
                    ? 'Takardar Shaidar Kammala Karatu'
                    : 'Certificate of Completion'}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg uc-surface-alt p-0.5 border uc-border">
                  <button
                    type="button"
                    onClick={() => setCertLang('en')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      certLang === 'en' ? 'bg-[#0B5D3B] text-white' : 'uc-text-muted'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setCertLang('ha')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      certLang === 'ha' ? 'bg-[#0B5D3B] text-white' : 'uc-text-muted'
                    }`}
                  >
                    Hausa
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setCertModalOpen(false)}
                  className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
                  aria-label="Close certificate"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-semibold uc-text-muted mb-1">
                    {certLang === 'ha'
                      ? 'Cikakken Sunan da Zai Fito a Takardar Shaida'
                      : 'Full Name on Certificate'}
                  </label>
                  <input
                    value={recipientName}
                    onChange={(e) => {
                      setRecipientName(e.target.value);
                      try {
                        localStorage.setItem(CERT_NAME_KEY, e.target.value);
                      } catch {
                        // ignore
                      }
                    }}
                    maxLength={80}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                  />
                </div>
                <div className="text-xs uc-text-muted font-mono-num pb-2">
                  ID: {certId}
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border uc-border shadow-md bg-white">
                <img
                  src={certAssets.previewDataUrl}
                  alt="UMMAH CONNECT Certificate of Completion"
                  className="w-full h-auto block"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handlePrintCertificate}
                  className="px-4 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  {certLang === 'ha' ? 'Buga' : 'Print'}
                </button>
                <button
                  type="button"
                  onClick={certAssets.downloadPng}
                  className="px-4 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    certAssets.downloadPdf();
                    showToast(
                      certLang === 'ha'
                        ? 'An sauke Takardar Shaida (PDF)'
                        : 'Certificate PDF downloaded'
                    );
                  }}
                  className="px-5 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {certLang === 'ha' ? 'Sauke PDF' : 'Download Certificate PDF'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
