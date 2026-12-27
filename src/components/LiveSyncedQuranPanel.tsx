import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Link2, Loader2, Unlink } from 'lucide-react';
import {
  fetchSurahWithTranslations,
  getInstantSurahVerses,
  QuranVerse,
  SURAHS,
} from '../data/quranMeta';

interface LiveSyncedQuranPanelProps {
  role: 'teacher' | 'student';
  surahNumber: number;
  ayahNumber: number;
  activeWordIndex: number;
  followTeacher?: boolean;
  onToggleFollow?: () => void;
  onChangePosition?: (surah: number, ayah: number, wordIdx: number) => void;
  studentRequests?: Array<{
    uid: string;
    name: string;
    requestedSurah?: number;
    requestedAyah?: number;
  }>;
  language?: 'en' | 'ha' | 'ar';
}

export function LiveSyncedQuranPanel({
  role,
  surahNumber,
  ayahNumber,
  activeWordIndex,
  followTeacher = true,
  onToggleFollow,
  onChangePosition,
  studentRequests = [],
  language = 'en',
}: LiveSyncedQuranPanelProps) {
  const [verses, setVerses] = useState<QuranVerse[]>(() => getInstantSurahVerses(surahNumber) ?? []);
  const [loading, setLoading] = useState(false);
  const [showTrans, setShowTrans] = useState<'en' | 'ha' | 'ar'>(language);
  const activeAyahRef = useRef<HTMLDivElement | null>(null);

  const surah = useMemo(
    () => SURAHS.find((s) => s.number === surahNumber) ?? SURAHS[0],
    [surahNumber]
  );

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    const instant = getInstantSurahVerses(surahNumber);
    if (instant && instant.length > 0) {
      setVerses(instant);
      setLoading(false);
    } else {
      setLoading(true);
    }
    fetchSurahWithTranslations(surahNumber, { signal: controller.signal })
      .then((res) => {
        if (!mounted) return;
        if (res.verses.length > 0) setVerses(res.verses);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [surahNumber]);

  // Auto-scroll right to the exact synced verse
  useEffect(() => {
    activeAyahRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [surahNumber, ayahNumber, verses.length]);

  const activeVerse = verses.find((v) => v.numberInSurah === ayahNumber) ?? verses[0] ?? null;
  const activeWords = useMemo(
    () => (activeVerse?.arabic ?? '').trim().split(/\s+/).filter(Boolean),
    [activeVerse?.arabic]
  );

  const isTeacher = role === 'teacher';
  const reqWithVerse = studentRequests.filter((r) => r.requestedSurah && r.requestedAyah);

  return (
    <section className="uc-surface rounded-2xl p-4 sm:p-5 space-y-3 border-2 border-[#0B5D3B]/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#0B5D3B]/15 text-[#0B5D3B] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-bold truncate">
              Live Synced Qur'an — {surah.number}. {surah.name} ({surah.arabic}) · Ayah {ayahNumber}
            </div>
            <div className="text-[11px] uc-text-muted">
              {isTeacher
                ? 'Tap any verse or Arabic word below to highlight it live for all students'
                : followTeacher
                ? 'Synced live with your teacher — same chapter, verse & highlighted word'
                : 'Manual browse mode (teacher sync paused)'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={showTrans}
            onChange={(e) => setShowTrans(e.target.value as 'en' | 'ha' | 'ar')}
            className="px-2 py-1 text-[11px] rounded-lg uc-surface-alt border uc-border font-semibold"
          >
            <option value="en">EN</option>
            <option value="ha">HA</option>
            <option value="ar">AR Only</option>
          </select>

          {!isTeacher && onToggleFollow && (
            <button
              type="button"
              onClick={onToggleFollow}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                followTeacher
                  ? 'bg-[#0B5D3B] text-white'
                  : 'uc-surface-alt border uc-border uc-text-muted'
              }`}
            >
              {followTeacher ? <Link2 className="w-3 h-3" /> : <Unlink className="w-3 h-3" />}
              {followTeacher ? 'Synced' : 'Follow Teacher'}
            </button>
          )}
        </div>
      </div>

      {/* Connected Student Requested Starting Verses (Teacher 1-Click Jump) */}
      {isTeacher && reqWithVerse.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px]">
          <span className="font-bold text-amber-800 dark:text-amber-300">Student requested:</span>
          {reqWithVerse.map((r) => {
            const rs = SURAHS.find((s) => s.number === r.requestedSurah);
            return (
              <button
                key={r.uid}
                type="button"
                onClick={() =>
                  onChangePosition?.(r.requestedSurah!, r.requestedAyah!, -1)
                }
                className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold cursor-pointer"
              >
                {r.name}: {rs?.name ?? r.requestedSurah} ({r.requestedSurah}:{r.requestedAyah}) →
              </button>
            );
          })}
        </div>
      )}

      {/* Surah / Verse Jump Controls */}
      {(isTeacher || !followTeacher) && onChangePosition && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={surahNumber}
            onChange={(e) => onChangePosition(Number(e.target.value), 1, -1)}
            className="px-2.5 py-1.5 text-xs rounded-xl uc-surface-alt border uc-border font-semibold max-w-[190px]"
          >
            {SURAHS.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.name} ({s.arabic})
              </option>
            ))}
          </select>

          <select
            value={ayahNumber}
            onChange={(e) => onChangePosition(surahNumber, Number(e.target.value), -1)}
            className="px-2.5 py-1.5 text-xs font-mono-num rounded-xl uc-surface-alt border uc-border font-semibold"
          >
            {Array.from({ length: surah.ayahs }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                Ayah {n}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={ayahNumber <= 1}
              onClick={() => onChangePosition(surahNumber, Math.max(1, ayahNumber - 1), -1)}
              className="p-1.5 rounded-lg uc-surface-alt border uc-border disabled:opacity-40 cursor-pointer"
              aria-label="Previous Ayah"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={ayahNumber >= surah.ayahs}
              onClick={() =>
                onChangePosition(surahNumber, Math.min(surah.ayahs, ayahNumber + 1), -1)
              }
              className="p-1.5 rounded-lg uc-surface-alt border uc-border disabled:opacity-40 cursor-pointer"
              aria-label="Next Ayah"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Spotlight Active Verse with Word-by-Word / Character Sync Highlight */}
      {loading && verses.length === 0 ? (
        <div className="p-6 text-center text-xs uc-text-muted flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading Surah {surah.name}...
        </div>
      ) : activeVerse ? (
        <div
          ref={activeAyahRef}
          className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#073E27] to-[#042417] text-white space-y-3 border border-amber-400/35"
        >
          <div className="flex items-center justify-between text-[11px] text-amber-300 font-bold">
            <span>
              ACTIVE VERSE · {surah.name} ({surah.number}:{activeVerse.numberInSurah})
            </span>
            {activeWordIndex >= 0 && (
              <span>Word #{activeWordIndex + 1} highlighted</span>
            )}
          </div>

          <p
            dir="rtl"
            className="font-arabic text-2xl sm:text-3xl leading-[2.25] flex flex-wrap justify-center gap-x-2 gap-y-2 text-center"
          >
            {activeWords.map((word, wIdx) => {
              const highlighted = wIdx === activeWordIndex;
              return (
                <button
                  key={wIdx}
                  type="button"
                  disabled={!isTeacher}
                  onClick={() => {
                    if (isTeacher) onChangePosition?.(surahNumber, activeVerse.numberInSurah, wIdx);
                  }}
                  className={`px-1.5 py-0.5 rounded-xl transition-all ${
                    isTeacher ? 'cursor-pointer hover:bg-amber-400/20' : 'cursor-default'
                  }`}
                  style={{
                    color: highlighted ? '#F6CF65' : '#FFFDF5',
                    backgroundColor: highlighted ? 'rgba(246,207,101,0.24)' : 'transparent',
                    borderBottom: highlighted ? '2.5px solid #F6CF65' : '2.5px solid transparent',
                    transform: highlighted ? 'scale(1.08)' : 'scale(1)',
                  }}
                >
                  {word}
                </button>
              );
            })}
            <span className="inline-block text-sm font-mono-num px-2 py-0.5 rounded-full border border-amber-300/40 text-amber-300 self-center">
              {activeVerse.numberInSurah}
            </span>
          </p>

          {showTrans !== 'ar' && (
            <p className="text-xs sm:text-sm text-emerald-50/90 text-center leading-relaxed max-w-3xl mx-auto">
              {showTrans === 'ha'
                ? activeVerse.hausa || activeVerse.english
                : activeVerse.english || activeVerse.hausa}
            </p>
          )}
        </div>
      ) : null}

      {/* Scrollable Adjacent Verses List */}
      <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
        {verses.map((v) => {
          const isCur = v.numberInSurah === ayahNumber;
          return (
            <button
              key={v.numberInSurah}
              type="button"
              onClick={() => {
                if (isTeacher || !followTeacher) {
                  onChangePosition?.(surahNumber, v.numberInSurah, -1);
                }
              }}
              className={`w-full text-right p-2.5 rounded-xl border transition-colors flex items-start gap-2 ${
                isCur
                  ? 'bg-[#0B5D3B]/15 border-[#0B5D3B]'
                  : 'uc-surface-alt uc-border hover:border-[#0B5D3B]/40'
              } ${isTeacher || !followTeacher ? 'cursor-pointer' : 'cursor-default'}`}
            >
              <span
                className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded shrink-0 mt-1 ${
                  isCur ? 'bg-[#0B5D3B] text-white' : 'uc-surface uc-text-muted'
                }`}
              >
                {v.numberInSurah}
              </span>
              <span dir="rtl" className="font-arabic text-lg leading-[1.9] flex-1">
                {v.arabic}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
