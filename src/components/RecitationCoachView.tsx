import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Mic,
  RotateCcw,
  Square,
  Volume2,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  fetchSurahWithTranslations,
  getInstantSurahVerses,
  OFFLINE_VERSES,
  QuranVerse,
  SURAHS,
} from '../data/quranMeta';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';

interface WordEvaluation {
  expected: string;
  heard: string;
  status: 'correct' | 'attention' | 'mistake';
  errorType: string;
  pronunciationTip: string;
  explanation: string;
}

interface RecitationAnalysisResult {
  transcription: string;
  score: number;
  confidence: 'high' | 'medium' | 'low';
  summary: string;
  teacherNotice: string;
  addedWords: string[];
  words: WordEvaluation[];
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 520;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // ignore audio block
  }
}

export function RecitationCoachView() {
  const { prefs, user, showToast, setRoute } = useApp();
  const [surahNumber, setSurahNumber] = useState(1);
  const [verses, setVerses] = useState<QuranVerse[]>(
    () => getInstantSurahVerses(1) ?? OFFLINE_VERSES[1] ?? []
  );
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [ayahNumber, setAyahNumber] = useState(1);
  const [mode, setMode] = useState<'Practice' | 'Tajweed Focus' | 'Memorisation'>('Practice');
  const [recording, setRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [typedArabic, setTypedArabic] = useState('');
  const [result, setResult] = useState<RecitationAnalysisResult | null>(null);
  const [selectedWord, setSelectedWord] = useState<WordEvaluation | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playingTts, setPlayingTts] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());

  const surah = SURAHS.find((s) => s.number === surahNumber) ?? SURAHS[0];
  const verse = verses.find((v) => v.numberInSurah === ayahNumber) ?? verses[0];

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const instant = getInstantSurahVerses(surahNumber);
    if (instant && instant.length > 0) {
      setVerses(instant);
      setLoadingVerses(false);
    } else {
      setLoadingVerses(true);
    }
    setAyahNumber(1);
    setResult(null);
    setSelectedWord(null);
    setErrorMsg(null);

    fetchSurahWithTranslations(surahNumber, { signal: controller.signal }).then((r) => {
      if (!active) return;
      setVerses(r.verses);
      setLoadingVerses(false);
      if (r.missingOffline) {
        setErrorMsg(`Surah ${surah.name} is not saved offline yet. Connect once to load it for recitation practice.`);
      }
    });
    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber]);

  const startRecording = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMsg('Recitation analysis needs an internet connection. Connect online or listen to cached verses.');
      return;
    }
    setErrorMsg(null);
    setResult(null);
    setSelectedWord(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      let mr: MediaRecorder;
      try {
        mr = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      } catch {
        mr = new MediaRecorder(stream);
      }
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = typeof reader.result === 'string' ? reader.result : '';
          await runAnalysis({ audioBase64: base64, mimeType: blob.type || 'audio/webm' });
        };
        reader.readAsDataURL(blob);
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch {
      setErrorMsg('Microphone permission unavailable. You can also type or paste your recited Arabic text below to test the word-by-word comparison engine.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const runAnalysis = async (payload: { audioBase64?: string; mimeType?: string; recitedText?: string }) => {
    if (!verse) return;
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/recitation-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedArabic: verse.arabic,
          surahName: surah.name,
          ayahNumber: verse.numberInSurah,
          language: prefs.language,
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');
      const parsed: RecitationAnalysisResult = data.result;
      setResult(parsed);
      const errorsCount = parsed.words.filter((w) => w.status === 'mistake').length;
      if (errorsCount > 0) {
        playBeep();
        const firstMistake = parsed.words.find((w) => w.status === 'mistake') ?? null;
        setSelectedWord(firstMistake);
      } else {
        setSelectedWord(parsed.words[0] ?? null);
      }
      if (user && user.emailVerified) {
        const sid = `rec_${Date.now()}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'recitationSessions', sid), {
            surahNumber: surah.number,
            ayahNumber: verse.numberInSurah,
            surahName: surah.name.slice(0, 100),
            score: Math.min(100, Math.max(0, Number(parsed.score) || 0)),
            errorsCount,
            mode,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/recitationSessions/${sid}`);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Recitation analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const listenCorrect = async (text: string, slow = false) => {
    const cacheKey = `${slow ? 'slow' : 'norm'}:${text}`;
    setPlayingTts(true);
    try {
      let src = ttsCacheRef.current.get(cacheKey);
      if (!src) {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            style: slow
              ? 'Very slow, clear Tajweed teacher demonstrating exact Arabic articulation'
              : 'Clear measured Qur\'anic Arabic teacher',
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Audio error');
        src = `data:${data.mimeType};base64,${data.audioBase64}`;
        ttsCacheRef.current.set(cacheKey, src);
      }
      const audio = new Audio(src);
      audio.playbackRate = slow ? 0.78 : 1;
      audio.onended = () => setPlayingTts(false);
      await audio.play();
    } catch {
      setPlayingTts(false);
      showToast('TTS pronunciation unavailable right now.');
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs text-amber-200 font-semibold mb-1">
              AI Qur'an Recitation Learning & Correction
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">Practice with Word-by-Word Feedback</h1>
            <p className="text-sm text-emerald-50/90 mt-2">
              Recite aloud through your microphone. The engine transcribes your Arabic recitation, compares word order, substitutions, and Tajweed cautions, plays a short alert beep on possible errors, and lets you listen to corrected pronunciation.
            </p>
          </div>
          <button
            onClick={() => setRoute('teachers')}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start"
          >
            Book a Live Qur'an Teacher
          </button>
        </div>
      </section>

      {/* Selector & Mode */}
      <section className="uc-surface rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold uc-text-muted mb-1.5">Surah</label>
          <select
            value={surahNumber}
            onChange={(e) => setSurahNumber(Number(e.target.value))}
            className="w-full px-3 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
          >
            {SURAHS.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.name} ({s.arabic})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uc-text-muted mb-1.5">Verse (Ayah)</label>
          <select
            value={ayahNumber}
            onChange={(e) => {
              setAyahNumber(Number(e.target.value));
              setResult(null);
            }}
            className="w-full px-3 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
          >
            {verses.map((v) => (
              <option key={v.numberInSurah} value={v.numberInSurah}>
                Ayah {v.numberInSurah}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uc-text-muted mb-1.5">Mode</label>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl uc-surface-alt">
            {(['Practice', 'Tajweed Focus', 'Memorisation'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`py-1.5 text-[11px] font-semibold rounded-lg cursor-pointer truncate ${
                  mode === m ? 'bg-[#0B5D3B] text-white' : 'uc-text-muted'
                }`}
              >
                {m.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Active Verse Card */}
      <section className="uc-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs uc-text-muted">
          <span className="font-semibold">{surah.name} {surah.number}:{verse?.numberInSurah} · {mode}</span>
          <div className="flex items-center gap-3">
            <span className="text-emerald-700 dark:text-emerald-400">Green: Correct</span>
            <span className="text-red-600 underline">Red: Possible mistake</span>
            <span className="text-amber-600">Amber: Attention</span>
          </div>
        </div>

        <div className="p-6 rounded-2xl uc-surface-alt text-center">
          {mode === 'Memorisation' && !result ? (
            <p className="text-sm uc-text-muted py-6">
              Verse hidden for Memorisation Test. Recite from memory and press Stop to check accuracy.
            </p>
          ) : result ? (
            <div className="flex flex-wrap justify-center gap-x-3 gap-y-2" dir="rtl">
              {result.words.map((w, i) => {
                const cls =
                  w.status === 'correct'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : w.status === 'mistake'
                      ? 'text-red-600 dark:text-red-400 underline decoration-red-500 decoration-2 underline-offset-8'
                      : 'text-amber-600 dark:text-amber-400 underline decoration-amber-400 decoration-dotted underline-offset-8';
                return (
                  <button
                    key={i}
                    onClick={() => setSelectedWord(w)}
                    className={`font-arabic text-3xl md:text-4xl px-2 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${cls} ${selectedWord === w ? 'ring-2 ring-blue-500' : ''}`}
                  >
                    {w.expected}
                  </button>
                );
              })}
            </div>
          ) : loadingVerses && !verse ? (
            <div className="py-6 flex items-center justify-center gap-2 text-sm uc-text-muted">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading verses...
            </div>
          ) : (
            <p className="font-arabic text-3xl md:text-4xl leading-[2.3]" dir="rtl">
              {verse?.arabic}
            </p>
          )}
        </div>

        {/* Recording Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {!recording ? (
            <button
              onClick={startRecording}
              disabled={analyzing || !verse}
              className="px-6 py-3.5 rounded-xl uc-btn-primary font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
              {analyzing ? 'Analyzing Recitation...' : 'Start Recitation'}
            </button>
          ) : (
            <button
              onClick={stopRecording}
              className="px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              Stop & Evaluate
            </button>
          )}

          {verse && (
            <>
              <button
                onClick={() => listenCorrect(verse.arabic, false)}
                disabled={playingTts}
                className="px-4 py-3 rounded-xl uc-surface-alt text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" /> Listen
              </button>
              <button
                onClick={() => listenCorrect(verse.arabic, true)}
                disabled={playingTts}
                className="px-4 py-3 rounded-xl uc-surface-alt text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                Slow Playback
              </button>
            </>
          )}
          <button
            onClick={() => {
              setResult(null);
              setSelectedWord(null);
              setTypedArabic('');
              setErrorMsg(null);
            }}
            className="px-4 py-3 rounded-xl uc-surface-alt text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>

        {/* Alternative Text Input for quiet/no-mic environments */}
        <div className="pt-4 border-t uc-border">
          <label className="block text-xs font-medium uc-text-muted mb-1.5">
            Or check typed Arabic recitation (no microphone needed)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={typedArabic}
              onChange={(e) => setTypedArabic(e.target.value)}
              dir="rtl"
              placeholder="اكتب التلاوة هنا للمقارنة..."
              className="flex-1 px-4 py-2.5 rounded-xl uc-surface-alt border uc-border font-arabic text-lg focus:outline-none"
            />
            <button
              onClick={() => runAnalysis({ recitedText: typedArabic })}
              disabled={!typedArabic.trim() || analyzing}
              className="px-5 py-2.5 rounded-xl uc-btn-primary text-sm font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              Compare Text
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-sm flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Results Breakdown */}
      {result && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 uc-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Session Report</h2>
              <span className="font-mono-num text-2xl font-bold" style={{ color: 'var(--uc-primary)' }}>
                {Math.round(result.score)}%
              </span>
            </div>
            <div className="text-xs uc-text-muted">
              Confidence: <strong className="capitalize">{result.confidence}</strong> · Added words: {result.addedWords.length}
            </div>
            <p className="text-sm leading-relaxed">{result.summary}</p>
            <div className="text-xs uc-text-muted p-3 rounded-xl uc-surface-alt">
              <strong>Transcribed:</strong>
              <p className="font-arabic text-lg text-right mt-1" dir="rtl">{result.transcription}</p>
            </div>
            <div className="text-xs text-amber-800 dark:text-amber-200 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 space-y-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{result.teacherNotice || 'AI recitation feedback is a learning aid and cannot replace verification by a qualified Qur\'an teacher (Ustadh/Qari).'}</span>
              </div>
              <button
                onClick={() => setRoute('teachers')}
                className="font-semibold underline cursor-pointer"
              >
                Connect with a Live Qur'an Teacher →
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 uc-surface rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold">Word Inspection</h2>
            {selectedWord ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl uc-surface-alt">
                  <div>
                    <div className="text-xs uc-text-muted">Expected Arabic Word</div>
                    <div className="font-arabic text-4xl mt-1" dir="rtl">{selectedWord.expected}</div>
                  </div>
                  <div>
                    <div className="text-xs uc-text-muted">Heard / Transcribed</div>
                    <div className="font-arabic text-2xl mt-1 uc-text-muted" dir="rtl">{selectedWord.heard || '—'}</div>
                  </div>
                  <button
                    onClick={() => listenCorrect(selectedWord.expected, true)}
                    className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" /> Pronounce Slowly
                  </button>
                </div>
                <div className="text-sm space-y-1.5">
                  <div><strong>Assessment:</strong> <span className="capitalize">{selectedWord.status}</span> ({selectedWord.errorType})</div>
                  <div><strong>Pronunciation Tip:</strong> {selectedWord.pronunciationTip}</div>
                  <div><strong>Explanation:</strong> {selectedWord.explanation}</div>
                </div>
              </div>
            ) : (
              <p className="text-sm uc-text-muted">Click any Arabic word above to inspect its articulation and Tajweed note.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
