import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  Download,
  HardDrive,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Palette,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Subtitles,
  Trash2,
  Type,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  fetchSurahWithTranslations,
  getInstantSurahVerses,
  QuranVerse,
  stripLeadingBismillah,
  SURAHS,
} from '../data/quranMeta';
import {
  cacheUrlSilently,
  deleteVideoSurahOffline,
  downloadVideoSurahOffline,
  downloadVideoSurahsBatch,
  getAllCachedVideoSurahs,
  getCachedBlobUrl,
  getVideoAyahAudioUrl,
  QURAN_VIDEO_AYAH_CACHE,
  SHORT_SURAHS_PACK,
} from '../lib/offlineMedia';
import {
  AyahRef,
  GaplessQuranAudioEngine,
  QuranRepeatMode,
} from '../lib/gaplessQuranAudio';
import { downloadShareableCard } from '../lib/pdfExport';
import { MosqueSilhouette } from './IslamicPatterns';

interface VideoReciter {
  id: string;
  name: string;
  arabicName: string;
  style: string;
  folder: string;
}

// Shared verse URL helper imported from ../lib/offlineMedia

const VERSE_RECITERS: VideoReciter[] = [
  { id: 'alafasy', name: 'Mishary Rashid Alafasy', arabicName: 'مشاري راشد العفاسي', style: 'Murattal', folder: 'Alafasy_128kbps' },
  { id: 'sudais', name: 'Abdul Rahman Al-Sudais', arabicName: 'عبد الرحمن السديس', style: 'Haramain', folder: 'Abdurrahmaan_As-Sudais_192kbps' },
  { id: 'abdulbasit', name: 'Abdul Basit Abdus Samad', arabicName: 'عبد الباسط عبد الصمد', style: 'Murattal', folder: 'Abdul_Basit_Murattal_192kbps' },
  { id: 'husary', name: 'Mahmoud Khalil Al-Husary', arabicName: 'محمود خليل الحصري', style: 'Teaching', folder: 'Husary_128kbps' },
  { id: 'minshawi', name: 'Muhammad Siddiq Al-Minshawi', arabicName: 'محمد صديق المنشاوي', style: 'Murattal', folder: 'Minshawy_Murattal_128kbps' },
  { id: 'maher', name: 'Maher Al-Muaiqly', arabicName: 'ماهر المعيقلي', style: 'Murattal', folder: 'MaherAlMuaiqly128kbps' },
  { id: 'shuraim', name: 'Saud Al-Shuraim', arabicName: 'سعود الشريم', style: 'Haramain', folder: 'Saood_ash-Shuraym_128kbps' },
  { id: 'dosari', name: 'Yasser Al-Dosari', arabicName: 'ياسر الدوسري', style: 'Murattal', folder: 'Yasser_Ad-Dussary_128kbps' },
  { id: 'shatri', name: 'Abu Bakr Al-Shatri', arabicName: 'أبو بكر الشاطري', style: 'Murattal', folder: 'Abu_Bakr_Ash-Shaatree_128kbps' },
  { id: 'ghamdi', name: 'Saad Al-Ghamdi', arabicName: 'سعد الغامدي', style: 'Murattal', folder: 'Ghamadi_40kbps' },
];

interface ArabicFontStyle {
  id: string;
  name: string;
  styleTag: string;
  family: string;
  lineHeight: number;
  weight: number;
  sizeFactor: number;
}

const ARABIC_FONT_STYLES: ArabicFontStyle[] = [
  { id: 'amiri', name: 'Classic Uthmani', styleTag: 'Amiri', family: "'Amiri', 'Traditional Arabic', serif", lineHeight: 2.25, weight: 400, sizeFactor: 1 },
  { id: 'scheherazade', name: 'Madinah Mushaf', styleTag: 'Scheherazade', family: "'Scheherazade New', 'Amiri', serif", lineHeight: 2.35, weight: 400, sizeFactor: 1.08 },
  { id: 'noto-naskh', name: 'Crisp Print Naskh', styleTag: 'Noto Naskh', family: "'Noto Naskh Arabic', 'Amiri', serif", lineHeight: 2.2, weight: 500, sizeFactor: 0.96 },
  { id: 'reem-kufi', name: 'Royal Kufic', styleTag: 'Reem Kufi', family: "'Reem Kufi', sans-serif", lineHeight: 2.15, weight: 600, sizeFactor: 0.92 },
  { id: 'aref-ruqaa', name: "Calligraphic Ruq'ah", styleTag: 'Aref Ruqaa', family: "'Aref Ruqaa', serif", lineHeight: 2.3, weight: 400, sizeFactor: 1.02 },
  { id: 'cairo', name: 'Modern Clean', styleTag: 'Cairo', family: "'Cairo', sans-serif", lineHeight: 2.1, weight: 600, sizeFactor: 0.9 },
];

interface VideoTheme {
  id: string;
  name: string;
  swatch: string;
  bgStyle: React.CSSProperties;
  textColor: string;
  subTextColor: string;
  accentColor: string;
  borderColor: string;
  badgeBg: string;
  barColor: string;
  particleColor: string;
  showMosque: boolean;
  isLight?: boolean;
}

const VIDEO_THEMES: VideoTheme[] = [
  {
    id: 'emerald-mosque',
    name: 'Emerald Mosque',
    swatch: 'linear-gradient(135deg,#0B5D3B,#042417)',
    bgStyle: {
      background:
        'radial-gradient(ellipse at 50% 18%, rgba(201,158,56,0.22) 0%, rgba(11,93,59,0.94) 45%, #041F14 100%)',
    },
    textColor: '#FFFDF5',
    subTextColor: 'rgba(236,253,245,0.88)',
    accentColor: '#F6CF65',
    borderColor: 'rgba(246,207,101,0.38)',
    badgeBg: 'rgba(246,207,101,0.16)',
    barColor: '#F6CF65',
    particleColor: 'rgba(246,207,101,0.35)',
    showMosque: true,
  },
  {
    id: 'makkah-gold',
    name: 'Royal Makkah Gold',
    swatch: 'linear-gradient(135deg,#2D230B,#0A0A0A)',
    bgStyle: {
      background:
        'radial-gradient(circle at 50% 30%, rgba(212,175,55,0.26) 0%, rgba(24,20,12,0.98) 58%, #070604 100%)',
    },
    textColor: '#FFF8DC',
    subTextColor: 'rgba(255,244,204,0.82)',
    accentColor: '#E5B94C',
    borderColor: 'rgba(229,185,76,0.48)',
    badgeBg: 'rgba(229,185,76,0.18)',
    barColor: '#E5B94C',
    particleColor: 'rgba(245,208,97,0.42)',
    showMosque: true,
  },
  {
    id: 'madinah-dawn',
    name: 'Madinah Dawn',
    swatch: 'linear-gradient(135deg,#115E59,#1E1B4B)',
    bgStyle: {
      background:
        'linear-gradient(160deg, #0F172A 0%, #134E4A 48%, #0E3A3C 78%, #1E1B4B 100%)',
    },
    textColor: '#F0FDFA',
    subTextColor: 'rgba(204,251,241,0.86)',
    accentColor: '#5EEAD4',
    borderColor: 'rgba(94,234,212,0.38)',
    badgeBg: 'rgba(94,234,212,0.16)',
    barColor: '#5EEAD4',
    particleColor: 'rgba(153,246,228,0.35)',
    showMosque: true,
  },
  {
    id: 'classic-mushaf',
    name: 'Classic Mushaf',
    swatch: 'linear-gradient(135deg,#FBF3DC,#E6D19E)',
    bgStyle: {
      background:
        'radial-gradient(ellipse at 50% 45%, #FFFDF7 0%, #F7ECCE 68%, #E7D39F 100%)',
    },
    textColor: '#1E2921',
    subTextColor: '#4B4433',
    accentColor: '#8B2635',
    borderColor: 'rgba(139,38,53,0.38)',
    badgeBg: 'rgba(139,38,53,0.1)',
    barColor: '#8B2635',
    particleColor: 'rgba(180,130,30,0.2)',
    showMosque: false,
    isLight: true,
  },
  {
    id: 'sunset-noor',
    name: 'Sunset Noor',
    swatch: 'linear-gradient(135deg,#9A3412,#3B0764)',
    bgStyle: {
      background:
        'linear-gradient(170deg, #1E1028 0%, #581C47 36%, #9A3412 76%, #C2410C 100%)',
    },
    textColor: '#FFF7ED',
    subTextColor: 'rgba(255,237,213,0.9)',
    accentColor: '#FDBA74',
    borderColor: 'rgba(253,186,116,0.42)',
    badgeBg: 'rgba(253,186,116,0.18)',
    barColor: '#FDBA74',
    particleColor: 'rgba(254,215,170,0.36)',
    showMosque: true,
  },
  {
    id: 'sapphire-stars',
    name: 'Celestial Sapphire',
    swatch: 'linear-gradient(135deg,#1E3A8A,#020617)',
    bgStyle: {
      background:
        'radial-gradient(ellipse at 50% 22%, rgba(56,189,248,0.22) 0%, #0F2357 48%, #020617 100%)',
    },
    textColor: '#F0F9FF',
    subTextColor: 'rgba(224,242,254,0.86)',
    accentColor: '#7DD3FC',
    borderColor: 'rgba(125,211,252,0.38)',
    badgeBg: 'rgba(125,211,252,0.16)',
    barColor: '#7DD3FC',
    particleColor: 'rgba(224,242,254,0.45)',
    showMosque: true,
  },
];

type TranslationDisplay = 'both' | 'en' | 'ha' | 'ar';
const THEME_KEY = 'uc_quran_video_theme_v1';
const RECITER_KEY = 'uc_quran_video_reciter_v1';
const FONT_KEY = 'uc_quran_video_font_v1';

const getAyahAudioUrl = getVideoAyahAudioUrl;

const STAR_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  left: ((i * 37 + 13) % 94) + 3,
  top: ((i * 23 + 7) % 86) + 5,
  size: (i % 3) + 2,
  delay: (i * 0.45).toFixed(2),
  duration: 3 + (i % 4),
}));

export function QuranVideoRecitationView() {
  const { activeQuranSurah, setActiveQuranSurah, prefs, showToast } = useApp();

  const [surahNumber, setSurahNumber] = useState<number>(activeQuranSurah || 1);
  const [reciterId, setReciterId] = useState<string>(() => {
    try { return localStorage.getItem(RECITER_KEY) || VERSE_RECITERS[0].id; } catch { return VERSE_RECITERS[0].id; }
  });
  const [themeId, setThemeId] = useState<string>(() => {
    try { return localStorage.getItem(THEME_KEY) || VIDEO_THEMES[0].id; } catch { return VIDEO_THEMES[0].id; }
  });
  const [fontId, setFontId] = useState<string>(() => {
    try { return localStorage.getItem(FONT_KEY) || ARABIC_FONT_STYLES[0].id; } catch { return ARABIC_FONT_STYLES[0].id; }
  });
  const [transMode, setTransMode] = useState<TranslationDisplay>(
    prefs.language === 'ha' ? 'ha' : prefs.language === 'ar' ? 'ar' : 'en'
  );
  const [fontScale, setFontScale] = useState<number>(1);
  const [speed, setSpeed] = useState<number>(1);
  const [repeatMode, setRepeatMode] = useState<QuranRepeatMode>(() => {
    try {
      const saved = localStorage.getItem('uc_quran_video_repeat');
      if (saved === 'off' || saved === 'all' || saved === 'one') return saved;
    } catch { /* ignore */ }
    return 'off';
  });
  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('uc_quran_video_volume');
      const n = raw === null ? NaN : Number(raw);
      if (Number.isFinite(n)) return Math.max(0, Math.min(1, n));
    } catch { /* ignore */ }
    return 0.9;
  });
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleVolumeChange = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.9));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const [verses, setVerses] = useState<QuranVerse[]>(() => getInstantSurahVerses(surahNumber) ?? []);
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [exitingVerse, setExitingVerse] = useState<{
    key: string;
    verse: QuranVerse;
    dir: 'next' | 'prev';
  } | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [smoothRatio, setSmoothRatio] = useState(0);

  // Optional live camera PiP overlay
  const [camPipOn, setCamPipOn] = useState(false);
  const [camPipError, setCamPipError] = useState<string | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);

  // PRIMARY ENGINE: Sample-accurate Web Audio API gapless crossfade sequencer
  const gaplessEngineRef = useRef<GaplessQuranAudioEngine | null>(null);
  const usingWebAudioRef = useRef<boolean>(false);

  // FALLBACK: Dual-buffer A/B HTML <audio> decks if Web Audio decoding is unavailable
  const deckARef = useRef<HTMLAudioElement | null>(null);
  const deckBRef = useRef<HTMLAudioElement | null>(null);
  const activeDeckRef = useRef<0 | 1>(0);
  const deckSrcRef = useRef<[string, string]>(['', '']);
  const deckBlobRef = useRef<[string | null, string | null]>([null, null]);
  const deckLoadTokenRef = useRef<[number, number]>([0, 0]);
  const advancingLockRef = useRef<boolean>(false);
  const playingRef = useRef<boolean>(false);
  const repeatModeRef = useRef<QuranRepeatMode>(repeatMode);
  const activeIdxRef = useRef<number>(0);
  const surahNumRef = useRef<number>(surahNumber);
  const versesRef = useRef<QuranVerse[]>(verses);
  const speedRef = useRef<number>(speed);
  const volumeRef = useRef<number>(volume);
  const mutedRef = useRef<boolean>(muted);

  // Offline Video Qur'an state
  const [cachedVideoCounts, setCachedVideoCounts] = useState<Record<number, number>>({});
  const [videoDlProgress, setVideoDlProgress] = useState<{
    surahDone: number;
    surahTotal: number;
    ayahDone: number;
    ayahTotal: number;
    label: string;
  } | null>(null);
  const videoDlAbortRef = useRef<AbortController | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const verseFlowRef = useRef<HTMLDivElement | null>(null);
  const activeVerseBlockRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const reciter = useMemo(
    () => VERSE_RECITERS.find((r) => r.id === reciterId) ?? VERSE_RECITERS[0],
    [reciterId]
  );
  const theme = useMemo(
    () => VIDEO_THEMES.find((t) => t.id === themeId) ?? VIDEO_THEMES[0],
    [themeId]
  );
  const fontStyle = useMemo(
    () => ARABIC_FONT_STYLES.find((f) => f.id === fontId) ?? ARABIC_FONT_STYLES[0],
    [fontId]
  );
  const surah = useMemo(
    () => SURAHS.find((s) => s.number === surahNumber) ?? SURAHS[0],
    [surahNumber]
  );

  const refreshCachedVideo = useCallback(async () => {
    const counts = await getAllCachedVideoSurahs(reciter.folder);
    setCachedVideoCounts(counts);
  }, [reciter.folder]);

  useEffect(() => {
    void refreshCachedVideo();
  }, [refreshCachedVideo]);

  const transitionToVerse = useCallback(
    (nextSurah: number, nextIdx: number, dir: 'next' | 'prev') => {
      const prevSurah = surahNumRef.current;
      const prevIdx = activeIdxRef.current;
      const prevVerse = versesRef.current[prevIdx];
      if (prevVerse && (nextSurah !== prevSurah || nextIdx !== prevIdx)) {
        if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
        setExitingVerse({
          key: `exit-${prevSurah}-${prevVerse.numberInSurah}-${Date.now()}`,
          verse: prevVerse,
          dir,
        });
        exitTimerRef.current = window.setTimeout(() => {
          setExitingVerse(null);
          exitTimerRef.current = null;
        }, 500);
      }
      setSlideDir(dir);
      if (nextSurah !== prevSurah) {
        setSurahNumber(nextSurah);
        surahNumRef.current = nextSurah;
      }
      setActiveIdx(nextIdx);
      activeIdxRef.current = nextIdx;
    },
    []
  );

  // Initialize sample-accurate Web Audio gapless engine once
  useEffect(() => {
    const engine = new GaplessQuranAudioEngine({
      resolveNextRef: (cur: AyahRef, mode: QuranRepeatMode): AyahRef | null => {
        const meta = SURAHS.find((s) => s.number === cur.surah);
        const totalInSurah = meta?.ayahs ?? versesRef.current.length;
        // Silently preload next Surah text when approaching the end of current Surah
        if (
          mode !== 'one' &&
          cur.ayahNumber >= totalInSurah - 1 &&
          (mode === 'all' || cur.surah < 114)
        ) {
          const upcomingSurah = cur.surah < 114 ? cur.surah + 1 : 1;
          void fetchSurahWithTranslations(upcomingSurah).catch(() => null);
        }
        if (cur.ayahNumber < totalInSurah) {
          return {
            surah: cur.surah,
            ayahIndex: cur.ayahIndex + 1,
            ayahNumber: cur.ayahNumber + 1,
          };
        }
        if (mode === 'all') {
          if (cur.surah < 114) {
            return { surah: cur.surah + 1, ayahIndex: 0, ayahNumber: 1 };
          }
          return { surah: 1, ayahIndex: 0, ayahNumber: 1 };
        }
        if (mode === 'off' && cur.surah < 114) {
          return { surah: cur.surah + 1, ayahIndex: 0, ayahNumber: 1 };
        }
        return null;
      },
      onBoundary: (ref, entry) => {
        const changed =
          ref.surah !== surahNumRef.current || ref.ayahIndex !== activeIdxRef.current;
        if (changed) {
          transitionToVerse(ref.surah, ref.ayahIndex, 'next');
        }
        setSmoothRatio(0);
        setProgress(0);
        setDuration(entry.trimmedDuration);
      },
      onPlaybackComplete: () => {
        setPlaying(false);
      },
    });
    gaplessEngineRef.current = engine;

    return () => {
      videoDlAbortRef.current?.abort();
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      engine.dispose();
      gaplessEngineRef.current = null;
      deckBlobRef.current.forEach((b) => {
        if (b) URL.revokeObjectURL(b);
      });
      deckBlobRef.current = [null, null];
    };
  }, [transitionToVerse]);

  const currentSurahCachedAyahs = cachedVideoCounts[surahNumber] ?? 0;
  const currentSurahOfflineComplete = currentSurahCachedAyahs >= surah.ayahs && surah.ayahs > 0;
  const offlineCompleteSurahCount = useMemo(
    () =>
      SURAHS.filter((s) => (cachedVideoCounts[s.number] ?? 0) >= s.ayahs).length,
    [cachedVideoCounts]
  );

  // Keep refs fresh for gapless audio callbacks
  playingRef.current = playing;
  repeatModeRef.current = repeatMode;
  activeIdxRef.current = activeIdx;
  surahNumRef.current = surahNumber;
  versesRef.current = verses;
  speedRef.current = speed;
  volumeRef.current = volume;
  mutedRef.current = muted;

  const getDeck = (idx: 0 | 1) => (idx === 0 ? deckARef.current : deckBRef.current);
  const getActiveDeck = () => getDeck(activeDeckRef.current);

  const loadDeckUrl = useCallback((idx: 0 | 1, url: string): Promise<void> => {
    const el = getDeck(idx);
    if (!el || !url) return Promise.resolve();
    if (deckSrcRef.current[idx] === url) return Promise.resolve();
    deckSrcRef.current[idx] = url;
    const token = ++deckLoadTokenRef.current[idx];

    // Check Cache API immediately so offline verses play from local Blob URL with zero network
    return getCachedBlobUrl(QURAN_VIDEO_AYAH_CACHE, url)
      .then((blobUrl) => {
        if (deckLoadTokenRef.current[idx] !== token) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        const prevBlob = deckBlobRef.current[idx];
        if (prevBlob) {
          URL.revokeObjectURL(prevBlob);
          deckBlobRef.current[idx] = null;
        }
        const targetEl = getDeck(idx);
        if (!targetEl) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        if (blobUrl) {
          deckBlobRef.current[idx] = blobUrl;
          targetEl.src = blobUrl;
        } else {
          targetEl.src = url;
          // Opportunistically cache every verse played while online so it works offline later
          cacheUrlSilently(QURAN_VIDEO_AYAH_CACHE, url);
        }
        targetEl.preload = 'auto';
        targetEl.playbackRate = speedRef.current;
        targetEl.volume = mutedRef.current ? 0 : volumeRef.current;
        targetEl.muted = mutedRef.current;
        targetEl.load();
      })
      .catch(() => undefined);
  }, []);

  const preloadNextFor = useCallback(
    (sNum: number, vIdx: number) => {
      const standbyIdx: 0 | 1 = activeDeckRef.current === 0 ? 1 : 0;
      const list = versesRef.current;
      let nextUrl = '';
      if (vIdx + 1 < list.length) {
        nextUrl = getAyahAudioUrl(reciter.folder, sNum, list[vIdx + 1].numberInSurah);
      } else if (
        repeatModeRef.current === 'all' ||
        (repeatModeRef.current === 'off' && sNum < 114)
      ) {
        const nextSurahNum = sNum < 114 ? sNum + 1 : 1;
        nextUrl = getAyahAudioUrl(reciter.folder, nextSurahNum, 1);
      }
      if (nextUrl) loadDeckUrl(standbyIdx, nextUrl);
    },
    [loadDeckUrl, reciter.folder]
  );

  const handleDownloadCurrentSurahOffline = useCallback(async () => {
    if (videoDlProgress) return;
    if (!navigator.onLine) {
      showToast('Connect to the internet to save this Surah for offline video play.');
      return;
    }
    const controller = new AbortController();
    videoDlAbortRef.current = controller;
    setVideoDlProgress({
      surahDone: 0,
      surahTotal: 1,
      ayahDone: 0,
      ayahTotal: surah.ayahs,
      label: `Surah ${surah.name}`,
    });
    const res = await downloadVideoSurahOffline(
      reciter.folder,
      surahNumber,
      (done, total) => {
        setVideoDlProgress({
          surahDone: done >= total ? 1 : 0,
          surahTotal: 1,
          ayahDone: done,
          ayahTotal: total,
          label: `Surah ${surah.name}`,
        });
      },
      controller.signal
    );
    videoDlAbortRef.current = null;
    setVideoDlProgress(null);
    await refreshCachedVideo();
    if (controller.signal.aborted) {
      showToast(`Paused offline save (${res.cached}/${res.total} verses cached)`);
    } else {
      showToast(
        `Surah ${surah.name} saved offline (${res.cached}/${res.total} verses${res.textReady ? ' + text' : ''})`
      );
    }
  }, [reciter.folder, refreshCachedVideo, showToast, surah.ayahs, surah.name, surahNumber, videoDlProgress]);

  const handleDownloadShortSurahsVideo = useCallback(async () => {
    if (videoDlProgress) return;
    if (!navigator.onLine) {
      showToast('Connect to the internet to save the Short Surahs video pack.');
      return;
    }
    const controller = new AbortController();
    videoDlAbortRef.current = controller;
    setVideoDlProgress({
      surahDone: 0,
      surahTotal: SHORT_SURAHS_PACK.length,
      ayahDone: 0,
      ayahTotal: 0,
      label: "Short Surahs (1, 78–114)",
    });
    const res = await downloadVideoSurahsBatch(
      reciter.folder,
      SHORT_SURAHS_PACK,
      (sDone, sTotal, curName, aDone, aTotal) => {
        setVideoDlProgress({
          surahDone: sDone,
          surahTotal: sTotal,
          ayahDone: aDone,
          ayahTotal: aTotal,
          label: `${curName}`,
        });
      },
      controller.signal
    );
    videoDlAbortRef.current = null;
    setVideoDlProgress(null);
    await refreshCachedVideo();
    showToast(
      controller.signal.aborted
        ? `Download paused (${res.completedSurahs} Surahs ready offline)`
        : `Offline Video Pack ready: ${res.completedSurahs}/${res.totalSurahs} Surahs saved`
    );
  }, [reciter.folder, refreshCachedVideo, showToast, videoDlProgress]);

  const handleRemoveCurrentSurahOffline = useCallback(async () => {
    await deleteVideoSurahOffline(reciter.folder, surahNumber, surah.ayahs);
    await refreshCachedVideo();
    showToast(`Removed offline video audio for Surah ${surah.name}`);
  }, [reciter.folder, refreshCachedVideo, showToast, surah.ayahs, surah.name, surahNumber]);

  const currentVerse = verses[activeIdx] ?? null;

  // Persist user preferences
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, themeId); } catch { /* ignore */ }
  }, [themeId]);
  useEffect(() => {
    try { localStorage.setItem(RECITER_KEY, reciterId); } catch { /* ignore */ }
  }, [reciterId]);
  useEffect(() => {
    try { localStorage.setItem(FONT_KEY, fontId); } catch { /* ignore */ }
  }, [fontId]);
  useEffect(() => {
    try { localStorage.setItem('uc_quran_video_volume', String(volume)); } catch { /* ignore */ }
  }, [volume]);
  useEffect(() => {
    try { localStorage.setItem('uc_quran_video_repeat', repeatMode); } catch { /* ignore */ }
  }, [repeatMode]);

  // Load Surah verses (Arabic + English + Hausa)
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    const instant = getInstantSurahVerses(surahNumber);
    if (instant && instant.length > 0) {
      setVerses(instant);
      versesRef.current = instant;
      setLoadingVerses(false);
    } else {
      setLoadingVerses(true);
    }
    setActiveQuranSurah(surahNumber);
    fetchSurahWithTranslations(surahNumber, { signal: controller.signal })
      .then((res) => {
        if (!mounted) return;
        if (res.verses.length > 0) {
          setVerses(res.verses);
          versesRef.current = res.verses;
        }
        setLoadingVerses(false);
      })
      .catch(() => {
        if (mounted) setLoadingVerses(false);
      });
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [surahNumber, setActiveQuranSurah]);

  // Sync audio playback rate, volume, mute, repeat mode & reciter folder to BOTH Web Audio engine and fallback decks
  useEffect(() => {
    const engine = gaplessEngineRef.current;
    if (engine) {
      engine.setSpeed(speed);
      engine.setVolume(volume);
      engine.setMuted(muted);
      engine.setRepeatMode(repeatMode);
      engine.setFolder(reciter.folder);
    }
    [deckARef.current, deckBRef.current].forEach((el) => {
      if (!el) return;
      el.playbackRate = speed;
      el.volume = muted ? 0 : volume;
      el.muted = muted;
    });
  }, [speed, volume, muted, repeatMode, reciter.folder]);

  // Instantaneous Gapless Swap to Next Verse using pre-buffered standby deck
  const triggerGaplessAdvance = useCallback(() => {
    if (advancingLockRef.current) return;
    advancingLockRef.current = true;

    const currentDeck = getActiveDeck();
    if (repeatModeRef.current === 'one' && currentDeck) {
      currentDeck.currentTime = 0;
      setSmoothRatio(0);
      setProgress(0);
      currentDeck
        .play()
        .then(() => {
          advancingLockRef.current = false;
        })
        .catch(() => {
          setPlaying(false);
          advancingLockRef.current = false;
        });
      return;
    }

    const curIdx = activeIdxRef.current;
    const curSurah = surahNumRef.current;
    const list = versesRef.current;

    let nextSurah = curSurah;
    let nextIdx = curIdx + 1;
    let nextAyahNumber = list[nextIdx]?.numberInSurah ?? 0;

    if (nextIdx >= list.length) {
      if (
        repeatModeRef.current === 'all' ||
        (repeatModeRef.current === 'off' && curSurah < 114)
      ) {
        nextSurah = curSurah < 114 ? curSurah + 1 : 1;
        nextIdx = 0;
        nextAyahNumber = 1;
      } else {
        setPlaying(false);
        advancingLockRef.current = false;
        return;
      }
    }

    const nextUrl = getAyahAudioUrl(reciter.folder, nextSurah, nextAyahNumber);
    const standbyIdx: 0 | 1 = activeDeckRef.current === 0 ? 1 : 0;
    const standbyDeck = getDeck(standbyIdx);

    if (currentDeck) {
      currentDeck.pause();
    }

    if (standbyDeck) {
      if (deckSrcRef.current[standbyIdx] !== nextUrl) {
        loadDeckUrl(standbyIdx, nextUrl);
      }
      standbyDeck.currentTime = 0;
      standbyDeck.playbackRate = speedRef.current;
      standbyDeck.volume = mutedRef.current ? 0 : volumeRef.current;
      standbyDeck.muted = mutedRef.current;
      activeDeckRef.current = standbyIdx;

      setSmoothRatio(0);
      setProgress(0);
      setDuration(Number.isFinite(standbyDeck.duration) ? standbyDeck.duration : 0);

      transitionToVerse(nextSurah, nextIdx, 'next');

      standbyDeck
        .play()
        .then(() => {
          setPlaying(true);
          setBuffering(false);
          advancingLockRef.current = false;
          // Immediately pre-buffer the verse AFTER this one
          preloadNextFor(nextSurah, nextIdx);
        })
        .catch(() => {
          setPlaying(false);
          setBuffering(false);
          advancingLockRef.current = false;
        });
    } else {
      advancingLockRef.current = false;
    }
  }, [loadDeckUrl, preloadNextFor, reciter.folder]);

  // High-precision 60fps RAF loop synchronized to Web Audio hardware clock (or fallback HTML <audio>)
  useEffect(() => {
    if (!playing) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = () => {
      if (usingWebAudioRef.current && gaplessEngineRef.current) {
        const snap = gaplessEngineRef.current.tick();
        if (snap) {
          setProgress(snap.elapsed);
          setDuration(snap.duration);
          setSmoothRatio(snap.ratio);
        }
      } else {
        const el = getActiveDeck();
        if (el && el.duration > 0 && Number.isFinite(el.duration)) {
          const cur = el.currentTime;
          const dur = el.duration;
          setProgress(cur);
          setDuration(dur);
          setSmoothRatio(Math.min(1, Math.max(0, cur / dur)));

          // Fallback early swap before trailing silence
          if (!advancingLockRef.current && repeatModeRef.current !== 'one' && dur > 0.6 && dur - cur <= 0.08) {
            triggerGaplessAdvance();
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, triggerGaplessAdvance]);

  // Pre-decode current & upcoming verses silently so first play & transitions are instantaneous
  useEffect(() => {
    if (!currentVerse) return;
    const engine = gaplessEngineRef.current;
    if (engine) {
      engine.setFolder(reciter.folder);
      engine.prefetch({
        surah: surahNumber,
        ayahIndex: activeIdx,
        ayahNumber: currentVerse.numberInSurah,
      });
      if (activeIdx + 1 < verses.length) {
        engine.prefetch({
          surah: surahNumber,
          ayahIndex: activeIdx + 1,
          ayahNumber: verses[activeIdx + 1].numberInSurah,
        });
      }
    }
    const url = getAyahAudioUrl(reciter.folder, surahNumber, currentVerse.numberInSurah);
    const activeEl = getActiveDeck();
    if (activeEl && deckSrcRef.current[activeDeckRef.current] !== url && !usingWebAudioRef.current) {
      void loadDeckUrl(activeDeckRef.current, url);
    }
    preloadNextFor(surahNumber, activeIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reciter.folder, verses.length > 0]);

  // Single-verse slide view keeps the active verse centered automatically (no multi-verse scroll list needed)

  // Fullscreen & camera cleanup
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  useEffect(() => {
    return () => {
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const seekToRatio = useCallback((ratio: number) => {
    const clamped = Math.max(0, Math.min(0.99, ratio));
    setSmoothRatio(clamped);
    if (usingWebAudioRef.current && gaplessEngineRef.current) {
      gaplessEngineRef.current.seekRatio(clamped);
      return;
    }
    const el = getActiveDeck();
    if (el && duration > 0) {
      el.currentTime = clamped * duration;
    }
  }, [duration]);

  const jumpToVerse = useCallback(
    async (targetIdx: number, autoPlay?: boolean) => {
      const list = versesRef.current;
      const clamped = Math.max(0, Math.min(list.length - 1, targetIdx));
      const verse = list[clamped];
      if (!verse) return;

      const shouldPlay = autoPlay ?? playingRef.current;
      const dir: 'next' | 'prev' = clamped < activeIdxRef.current ? 'prev' : 'next';
      transitionToVerse(surahNumber, clamped, dir);
      setSmoothRatio(0);
      setProgress(0);
      setDuration(0);

      // Pause fallback decks when jumping
      deckARef.current?.pause();
      deckBRef.current?.pause();

      if (shouldPlay) {
        setBuffering(true);
        const engine = gaplessEngineRef.current;
        if (engine) {
          engine.setFolder(reciter.folder);
          const started = await engine.playVerse(
            { surah: surahNumber, ayahIndex: clamped, ayahNumber: verse.numberInSurah },
            0
          );
          if (started) {
            usingWebAudioRef.current = true;
            setPlaying(true);
            setBuffering(false);
            return;
          }
        }
        // Fallback to HTML <audio> decks if Web Audio decode failed
        usingWebAudioRef.current = false;
        const url = getAyahAudioUrl(reciter.folder, surahNumber, verse.numberInSurah);
        const otherIdx: 0 | 1 = activeDeckRef.current === 0 ? 1 : 0;
        await loadDeckUrl(otherIdx, url);
        activeDeckRef.current = otherIdx;
        const newDeck = getDeck(otherIdx);
        if (newDeck) {
          try {
            newDeck.currentTime = 0;
            await newDeck.play();
            setPlaying(true);
          } catch {
            setPlaying(false);
          } finally {
            setBuffering(false);
          }
        } else {
          setBuffering(false);
        }
        preloadNextFor(surahNumber, clamped);
      } else {
        gaplessEngineRef.current?.pause();
        gaplessEngineRef.current?.prefetch({
          surah: surahNumber,
          ayahIndex: clamped,
          ayahNumber: verse.numberInSurah,
        });
      }
    },
    [loadDeckUrl, preloadNextFor, reciter.folder, surahNumber, transitionToVerse]
  );

  const togglePlay = useCallback(async () => {
    if (!currentVerse) return;
    if (playing) {
      gaplessEngineRef.current?.pause();
      deckARef.current?.pause();
      deckBRef.current?.pause();
      setPlaying(false);
      return;
    }

    setBuffering(true);
    const engine = gaplessEngineRef.current;
    if (engine) {
      engine.setFolder(reciter.folder);
      const started = await engine.playVerse(
        { surah: surahNumber, ayahIndex: activeIdx, ayahNumber: currentVerse.numberInSurah },
        smoothRatio > 0.02 && smoothRatio < 0.95 ? smoothRatio : 0
      );
      if (started) {
        usingWebAudioRef.current = true;
        setPlaying(true);
        setBuffering(false);
        return;
      }
    }

    // Fallback to dual-buffer HTML <audio> decks
    usingWebAudioRef.current = false;
    const activeEl = getActiveDeck();
    if (!activeEl) {
      setBuffering(false);
      return;
    }
    const url = getAyahAudioUrl(reciter.folder, surahNumber, currentVerse.numberInSurah);
    try {
      if (deckSrcRef.current[activeDeckRef.current] !== url || !activeEl.src) {
        deckSrcRef.current[activeDeckRef.current] = '';
        await loadDeckUrl(activeDeckRef.current, url);
      }
      await activeEl.play();
      setPlaying(true);
      preloadNextFor(surahNumber, activeIdx);
    } catch {
      setPlaying(false);
      showToast(
        !navigator.onLine
          ? 'Offline — save this Surah below while online to play offline.'
          : 'Tap Play again to start continuous recitation.'
      );
    } finally {
      setBuffering(false);
    }
  }, [activeIdx, currentVerse, loadDeckUrl, playing, preloadNextFor, reciter.folder, showToast, smoothRatio, surahNumber]);

  const handleSurahChange = (nextSurah: number) => {
    const keepPlaying = playingRef.current;
    gaplessEngineRef.current?.pause();
    deckARef.current?.pause();
    deckBRef.current?.pause();
    deckSrcRef.current = ['', ''];
    transitionToVerse(nextSurah, 0, 'next');
    setSmoothRatio(0);
    setProgress(0);
    setDuration(0);
    if (keepPlaying) {
      const engine = gaplessEngineRef.current;
      if (engine) {
        engine.setFolder(reciter.folder);
        void engine
          .playVerse({ surah: nextSurah, ayahIndex: 0, ayahNumber: 1 }, 0)
          .then((ok) => {
            if (ok) {
              usingWebAudioRef.current = true;
              setPlaying(true);
            } else {
              usingWebAudioRef.current = false;
              const url = getAyahAudioUrl(reciter.folder, nextSurah, 1);
              void loadDeckUrl(activeDeckRef.current, url).then(() => {
                getActiveDeck()?.play().catch(() => setPlaying(false));
              });
            }
          });
      }
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && stageRef.current) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Fullscreen mode is not supported on this screen.');
    }
  };

  const toggleCamPip = async () => {
    setCamPipError(null);
    if (camPipOn) {
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }
      if (camVideoRef.current) camVideoRef.current.srcObject = null;
      setCamPipOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      camStreamRef.current = stream;
      setCamPipOn(true);
      setTimeout(() => {
        if (camVideoRef.current && camStreamRef.current) {
          camVideoRef.current.srcObject = camStreamRef.current;
          camVideoRef.current.play().catch(() => null);
        }
      }, 60);
      showToast('Camera overlay enabled');
    } catch {
      setCamPipError('Camera permission blocked. Allow camera access in browser settings.');
    }
  };

  const handleDownloadCard = async () => {
    if (!currentVerse) return;
    await downloadShareableCard({
      kicker: `Surah ${surah.name} (${surah.number}:${currentVerse.numberInSurah})`,
      arabic: currentVerse.arabic,
      translation:
        transMode === 'ha'
          ? currentVerse.hausa || currentVerse.english
          : currentVerse.english || currentVerse.hausa,
      reference: `${reciter.name} · UMMAH CONNECT`,
    });
    showToast('Verse card downloaded');
  };

  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div className="space-y-4 pb-10">
      {/* Dual-buffer A/B Audio Decks for TRUE zero-gap continuous playback */}
      <audio
        ref={deckARef}
        preload="auto"
        onPlaying={() => {
          if (activeDeckRef.current === 0) {
            setPlaying(true);
            setBuffering(false);
          }
        }}
        onEnded={() => {
          if (activeDeckRef.current === 0) triggerGaplessAdvance();
        }}
        onError={() => {
          if (activeDeckRef.current === 0) {
            setBuffering(false);
            setPlaying(false);
            showToast('Could not stream this ayah — check connection or try another reciter.');
          }
        }}
      />
      <audio
        ref={deckBRef}
        preload="auto"
        onPlaying={() => {
          if (activeDeckRef.current === 1) {
            setPlaying(true);
            setBuffering(false);
          }
        }}
        onEnded={() => {
          if (activeDeckRef.current === 1) triggerGaplessAdvance();
        }}
        onError={() => {
          if (activeDeckRef.current === 1) {
            setBuffering(false);
            setPlaying(false);
          }
        }}
      />

      {/* ============== SINGLE UNDIVIDED CONTINUOUS TOP VIDEO SCREEN ============== */}
      <div
        ref={stageRef}
        className={`relative overflow-hidden shadow-2xl flex flex-col justify-between transition-all duration-700 ${
          isFullscreen
            ? 'w-screen h-screen rounded-none'
            : 'rounded-3xl h-[calc(100vh-12rem)] min-h-[520px] max-h-[680px]'
        }`}
        style={{
          ...theme.bgStyle,
          color: theme.textColor,
          border: `1.5px solid ${theme.borderColor}`,
        }}
      >
        <div className="absolute inset-0 islamic-tile-pattern opacity-40 pointer-events-none" />
        {theme.showMosque && (
          <MosqueSilhouette className="absolute bottom-0 right-0 w-full md:w-3/4 h-2/3 opacity-20 pointer-events-none" />
        )}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {STAR_SEEDS.map((st, idx) => (
            <span
              key={idx}
              className="absolute rounded-full animate-pulse"
              style={{
                left: `${st.left}%`,
                top: `${st.top}%`,
                width: `${st.size}px`,
                height: `${st.size}px`,
                backgroundColor: theme.particleColor,
                animationDelay: `${st.delay}s`,
                animationDuration: `${st.duration}s`,
              }}
            />
          ))}
        </div>

        {/* Ornamental Frame */}
        <div
          className="absolute inset-2.5 md:inset-3.5 rounded-2xl pointer-events-none"
          style={{ border: `1px solid ${theme.borderColor}` }}
        />

        {/* Optional Live Camera PiP */}
        {camPipOn && (
          <div
            className="absolute top-18 right-5 md:right-7 z-20 w-24 sm:w-28 aspect-square rounded-2xl overflow-hidden shadow-xl"
            style={{ border: `2px solid ${theme.accentColor}` }}
          >
            <video
              ref={camVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover scale-x-[-1]"
            />
          </div>
        )}

        {/* Integrated Header Strip */}
        <header className="relative z-10 px-4 sm:px-7 pt-4 sm:pt-5 pb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              value={surahNumber}
              onChange={(e) => handleSurahChange(Number(e.target.value))}
              aria-label="Select Surah"
              className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer outline-none max-w-[180px] truncate"
              style={{
                backgroundColor: theme.badgeBg,
                color: theme.textColor,
                border: `1px solid ${theme.borderColor}`,
              }}
            >
              {SURAHS.map((s) => (
                <option key={s.number} value={s.number} style={{ color: '#111' }}>
                  {s.number}. {s.name} ({s.arabic})
                </option>
              ))}
            </select>

            <select
              value={reciterId}
              onChange={(e) => {
                const nextId = e.target.value;
                const nextReciter = VERSE_RECITERS.find((r) => r.id === nextId) ?? VERSE_RECITERS[0];
                const keepPlaying = playingRef.current;
                deckSrcRef.current = ['', ''];
                setReciterId(nextId);
                gaplessEngineRef.current?.setFolder(nextReciter.folder);
                if (keepPlaying && currentVerse) {
                  void gaplessEngineRef.current?.playVerse(
                    {
                      surah: surahNumber,
                      ayahIndex: activeIdx,
                      ayahNumber: currentVerse.numberInSurah,
                    },
                    0
                  );
                }
              }}
              aria-label="Select Reciter"
              className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer outline-none max-w-[195px] truncate"
              style={{
                backgroundColor: theme.badgeBg,
                color: theme.textColor,
                border: `1px solid ${theme.borderColor}`,
              }}
            >
              {VERSE_RECITERS.map((r) => (
                <option key={r.id} value={r.id} style={{ color: '#111' }}>
                  {r.name}
                </option>
              ))}
            </select>

            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-mono-num font-bold"
              style={{ backgroundColor: theme.badgeBg, color: theme.accentColor }}
            >
              {currentVerse?.numberInSurah ?? 1} / {surah.ayahs}
            </span>
            {currentSurahOfflineComplete && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{ backgroundColor: theme.badgeBg, color: theme.accentColor }}
                title="All verses & text saved for offline playback"
              >
                <CheckCircle2 className="w-3 h-3" /> Offline
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="hidden sm:inline text-xl mr-2"
              style={{ fontFamily: fontStyle.family, color: theme.accentColor }}
            >
              {surah.arabic}
            </span>
            <button
              type="button"
              onClick={toggleCamPip}
              title={camPipOn ? 'Hide camera overlay' : 'Show camera overlay'}
              className="p-2 rounded-xl cursor-pointer"
              style={{
                backgroundColor: camPipOn ? '#DC2626' : theme.badgeBg,
                color: camPipOn ? '#FFFFFF' : theme.accentColor,
              }}
            >
              {camPipOn ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleDownloadCard}
              title="Download verse card"
              className="p-2 rounded-xl cursor-pointer"
              style={{ backgroundColor: theme.badgeBg, color: theme.accentColor }}
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen video"
              className="p-2 rounded-xl cursor-pointer"
              style={{ backgroundColor: theme.badgeBg, color: theme.accentColor }}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* SLIDING SINGLE-VERSE STAGE — displays ONLY the currently recited verse */}
        <div
          ref={verseFlowRef}
          onTouchStart={(e) => {
            swipeStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (swipeStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? swipeStartXRef.current;
            const dx = endX - swipeStartXRef.current;
            swipeStartXRef.current = null;
            if (Math.abs(dx) > 55) {
              if (dx < 0 && activeIdx < verses.length - 1) jumpToVerse(activeIdx + 1);
              else if (dx > 0 && activeIdx > 0) jumpToVerse(activeIdx - 1);
            }
          }}
          className="relative z-10 flex-1 overflow-y-auto uc-no-scrollbar flex items-center justify-center px-5 sm:px-10 md:px-14 py-6"
        >
          {loadingVerses && !currentVerse ? (
            <div className="flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin" style={{ color: theme.accentColor }} />
              <span className="text-sm" style={{ color: theme.subTextColor }}>
                Loading Surah {surah.name}...
              </span>
            </div>
          ) : currentVerse ? (
            <div className="relative w-full max-w-5xl mx-auto flex items-center justify-center min-h-[220px]">
              {/* Simultaneous outgoing verse layer dissolves smoothly as the next verse glides in */}
              {exitingVerse && (
                <div
                  key={exitingVerse.key}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2 sm:px-6 ${
                    exitingVerse.dir === 'prev' ? 'uc-slide-out-prev' : 'uc-slide-out-next'
                  }`}
                >
                  {exitingVerse.verse.numberInSurah === 1 && surahNumber !== 1 && surahNumber !== 9 && (
                    <p
                      dir="rtl"
                      className="mb-3 text-center opacity-90"
                      style={{
                        fontFamily: fontStyle.family,
                        color: theme.accentColor,
                        fontSize: `clamp(1.25rem, ${2.2 * fontScale}vw, ${1.9 * fontScale}rem)`,
                      }}
                    >
                      بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                    </p>
                  )}
                  <p
                    dir="rtl"
                    className="flex flex-wrap justify-center items-center gap-x-2.5 gap-y-2.5 drop-shadow-sm"
                    style={{
                      fontFamily: fontStyle.family,
                      fontWeight: fontStyle.weight,
                      lineHeight: fontStyle.lineHeight,
                      fontSize: `clamp(1.85rem, ${3.8 * fontScale * fontStyle.sizeFactor}vw, ${3.45 * fontScale * fontStyle.sizeFactor}rem)`,
                    }}
                  >
                    <span>
                      {stripLeadingBismillah(
                        exitingVerse.verse.arabic,
                        surahNumber,
                        exitingVerse.verse.numberInSurah
                      )}
                    </span>
                    <span
                      className="inline-block mx-1.5 text-[0.52em] font-mono-num px-2.5 py-0.5 rounded-full align-middle"
                      style={{
                        color: theme.accentColor,
                        border: `1.5px solid ${theme.borderColor}`,
                      }}
                    >
                      {exitingVerse.verse.numberInSurah}
                    </span>
                  </p>
                  {(transMode === 'en' || transMode === 'both') && exitingVerse.verse.english && (
                    <p
                      className="mt-5 text-sm sm:text-base md:text-lg leading-relaxed max-w-3xl mx-auto"
                      style={{ color: theme.subTextColor }}
                    >
                      {exitingVerse.verse.english}
                    </p>
                  )}
                  {(transMode === 'ha' || transMode === 'both') && exitingVerse.verse.hausa && (
                    <p
                      className="mt-2 text-sm sm:text-base italic leading-relaxed max-w-3xl mx-auto"
                      style={{ color: theme.subTextColor, opacity: 0.92 }}
                    >
                      {exitingVerse.verse.hausa}
                    </p>
                  )}
                </div>
              )}

              <div
                key={`${surahNumber}-${currentVerse.numberInSurah}`}
                ref={activeVerseBlockRef}
                className={`w-full text-center px-2 sm:px-6 my-auto ${
                  slideDir === 'prev' ? 'uc-slide-prev' : 'uc-slide-next'
                }`}
              >
                {currentVerse.numberInSurah === 1 && surahNumber !== 1 && surahNumber !== 9 && (
                  <p
                    dir="rtl"
                    className="mb-3 text-center opacity-95"
                    style={{
                      fontFamily: fontStyle.family,
                      color: theme.accentColor,
                      fontSize: `clamp(1.25rem, ${2.2 * fontScale}vw, ${1.9 * fontScale}rem)`,
                    }}
                  >
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </p>
                )}
                <p
                  dir="rtl"
                  className="flex flex-wrap justify-center items-center gap-x-2.5 gap-y-2.5 drop-shadow-sm"
                  style={{
                    color: theme.textColor,
                    fontFamily: fontStyle.family,
                    fontWeight: fontStyle.weight,
                    lineHeight: fontStyle.lineHeight,
                    fontSize: `clamp(1.85rem, ${3.8 * fontScale * fontStyle.sizeFactor}vw, ${3.45 * fontScale * fontStyle.sizeFactor}rem)`,
                  }}
                >
                  <span>
                    {stripLeadingBismillah(
                      currentVerse.arabic,
                      surahNumber,
                      currentVerse.numberInSurah
                    )}
                  </span>
                  <span
                    className="inline-block mx-1.5 text-[0.52em] font-mono-num px-2.5 py-0.5 rounded-full align-middle"
                    style={{
                      color: theme.accentColor,
                      border: `1.5px solid ${theme.borderColor}`,
                    }}
                  >
                    {currentVerse.numberInSurah}
                  </span>
                </p>

                {/* Translation displayed cleanly under the single active verse */}
                {(transMode === 'en' || transMode === 'both') && currentVerse.english && (
                  <p
                    className="mt-5 text-sm sm:text-base md:text-lg leading-relaxed max-w-3xl mx-auto"
                    style={{ color: theme.subTextColor }}
                  >
                    {currentVerse.english}
                  </p>
                )}
                {(transMode === 'ha' || transMode === 'both') && currentVerse.hausa && (
                  <p
                    className="mt-2 text-sm sm:text-base italic leading-relaxed max-w-3xl mx-auto"
                    style={{ color: theme.subTextColor, opacity: 0.92 }}
                  >
                    {currentVerse.hausa}
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Integrated Player Footer Bar */}
        <footer className="relative z-10 px-4 sm:px-7 pb-4 sm:pb-5 pt-2 space-y-2.5">
          {camPipError && (
            <div className="text-[11px] px-3 py-1 rounded-lg bg-red-900/75 text-red-100 text-center">
              {camPipError}
            </div>
          )}

          {/* Progress Bar */}
          <div
            className="w-full h-1.5 rounded-full overflow-hidden cursor-pointer"
            style={{
              backgroundColor: theme.isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.16)',
            }}
            onClick={(e) => {
              if (!duration) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              seekToRatio(ratio);
            }}
          >
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{ width: `${pct}%`, backgroundColor: theme.barColor }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => jumpToVerse(activeIdx - 1)}
                disabled={activeIdx <= 0}
                aria-label="Previous verse"
                className="p-2 rounded-xl disabled:opacity-35 cursor-pointer"
                style={{ backgroundColor: theme.badgeBg }}
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? 'Pause recitation' : 'Play continuous recitation'}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: theme.accentColor,
                  color: theme.isLight ? '#FFFFFF' : '#0A2418',
                }}
              >
                {buffering ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : playing ? (
                  <Pause className="w-5 h-5" />
                ) : (
                  <Play className="w-5 h-5 ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => jumpToVerse(activeIdx + 1)}
                disabled={activeIdx >= verses.length - 1}
                aria-label="Next verse"
                className="p-2 rounded-xl disabled:opacity-35 cursor-pointer"
                style={{ backgroundColor: theme.badgeBg }}
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <div
                className="inline-flex items-center rounded-xl p-0.5 gap-0.5"
                style={{ backgroundColor: theme.badgeBg }}
                role="group"
                aria-label="Repeat mode"
              >
                <button
                  type="button"
                  onClick={() => {
                    setRepeatMode('off');
                    showToast('Repeat Off (stops at end of Surah)');
                  }}
                  aria-pressed={repeatMode === 'off'}
                  className="px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: repeatMode === 'off' ? theme.accentColor : 'transparent',
                    color: repeatMode === 'off' ? (theme.isLight ? '#FFFFFF' : '#0A2418') : theme.textColor,
                  }}
                >
                  Off
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRepeatMode('all');
                    showToast('Repeat All enabled (loops all verses & Surahs)');
                  }}
                  aria-pressed={repeatMode === 'all'}
                  className="px-2 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: repeatMode === 'all' ? theme.accentColor : 'transparent',
                    color: repeatMode === 'all' ? (theme.isLight ? '#FFFFFF' : '#0A2418') : theme.textColor,
                  }}
                >
                  <Repeat className="w-3.5 h-3.5" /> Repeat All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRepeatMode('one');
                    showToast('Repeat One enabled (loops current verse)');
                  }}
                  aria-pressed={repeatMode === 'one'}
                  className="px-2 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: repeatMode === 'one' ? theme.accentColor : 'transparent',
                    color: repeatMode === 'one' ? (theme.isLight ? '#FFFFFF' : '#0A2418') : theme.textColor,
                  }}
                >
                  <Repeat1 className="w-3.5 h-3.5" /> Repeat One
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <select
                value={transMode}
                onChange={(e) => setTransMode(e.target.value as TranslationDisplay)}
                aria-label="Translation language"
                className="px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer outline-none"
                style={{ backgroundColor: theme.badgeBg, color: theme.textColor }}
              >
                <option value="both" style={{ color: '#111' }}>AR + EN + HA</option>
                <option value="en" style={{ color: '#111' }}>AR + EN</option>
                <option value="ha" style={{ color: '#111' }}>AR + HA</option>
                <option value="ar" style={{ color: '#111' }}>Arabic Only</option>
              </select>

              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                aria-label="Playback speed"
                className="px-2 py-1.5 rounded-lg font-mono-num font-semibold cursor-pointer outline-none"
                style={{ backgroundColor: theme.badgeBg, color: theme.textColor }}
              >
                {[0.75, 1, 1.25, 1.5].map((s) => (
                  <option key={s} value={s} style={{ color: '#111' }}>
                    {s}x
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setFontScale((f) => (f >= 1.25 ? 0.85 : Number((f + 0.15).toFixed(2))))}
                className="px-2 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: theme.badgeBg }}
                title="Adjust Arabic text size"
              >
                <Subtitles className="w-3.5 h-3.5" /> A±
              </button>

              <button
                type="button"
                disabled={surahNumber <= 1}
                onClick={() => handleSurahChange(Math.max(1, surahNumber - 1))}
                className="p-1.5 rounded-lg disabled:opacity-35 cursor-pointer"
                style={{ backgroundColor: theme.badgeBg }}
                title="Previous Surah"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={surahNumber >= 114}
                onClick={() => handleSurahChange(Math.min(114, surahNumber + 1))}
                className="p-1.5 rounded-lg disabled:opacity-35 cursor-pointer"
                style={{ backgroundColor: theme.badgeBg }}
                title="Next Surah"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Dedicated On-Screen Volume Control Bar */}
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl"
            style={{ backgroundColor: theme.badgeBg }}
          >
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted || volume === 0 ? 'Unmute Qur\'an video' : 'Mute Qur\'an video'}
              className="p-1 rounded-lg cursor-pointer shrink-0"
              title={muted || volume === 0 ? 'Unmute' : 'Mute'}
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : volume < 0.5 ? (
                <Volume1 className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <span className="text-[11px] font-semibold shrink-0 hidden sm:inline opacity-90">
              Volume
            </span>
            <button
              type="button"
              onClick={() => handleVolumeChange(Math.max(0, Number(((muted ? 0 : volume) - 0.1).toFixed(2))))}
              aria-label="Decrease video volume"
              className="p-1 rounded-lg cursor-pointer shrink-0 opacity-85 hover:opacity-100"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label="Qur'an video volume"
              className="flex-1 min-w-[80px] cursor-pointer"
              style={{ accentColor: theme.accentColor }}
            />
            <button
              type="button"
              onClick={() => handleVolumeChange(Math.min(1, Number(((muted ? 0 : volume) + 0.1).toFixed(2))))}
              aria-label="Increase video volume"
              className="p-1 rounded-lg cursor-pointer shrink-0 opacity-85 hover:opacity-100"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono-num font-bold w-9 text-right shrink-0">
              {Math.round((muted ? 0 : volume) * 100)}%
            </span>
          </div>
        </footer>
      </div>

      {/* ============== OFFLINE VIDEO QUR'AN DOWNLOAD BAR ============== */}
      <section className="uc-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 uc-gold-text" /> Offline Video Qur&apos;an
            </h2>
            <p className="text-[11px] uc-text-muted mt-0.5">
              Surah {surah.name}:{' '}
              <span className="font-mono-num font-bold">
                {Math.min(currentSurahCachedAyahs, surah.ayahs)}/{surah.ayahs}
              </span>{' '}
              verses saved · {offlineCompleteSurahCount} full Surahs offline for {reciter.name}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {currentSurahOfflineComplete ? (
              <button
                type="button"
                onClick={() => void handleRemoveCurrentSurahOffline()}
                className="px-3 py-1.5 rounded-xl bg-emerald-600/15 border border-emerald-600/35 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Saved Offline
                <Trash2 className="w-3 h-3 ml-1 opacity-75" />
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(videoDlProgress)}
                onClick={() => void handleDownloadCurrentSurahOffline()}
                className="px-3 py-1.5 rounded-xl uc-btn-primary text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CloudDownload className="w-3.5 h-3.5" /> Save Surah {surah.number} Offline
              </button>
            )}
            <button
              type="button"
              disabled={Boolean(videoDlProgress)}
              onClick={() => void handleDownloadShortSurahsVideo()}
              className="px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 hover:border-[#0B5D3B] cursor-pointer"
            >
              <CloudDownload className="w-3.5 h-3.5" /> Save Short Surahs (1, 78–114)
            </button>
          </div>
        </div>

        {videoDlProgress && (
          <div className="p-3 rounded-xl uc-surface-alt border uc-border space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin uc-gold-text" />
                Saving {videoDlProgress.label}
                {videoDlProgress.surahTotal > 1
                  ? ` (${videoDlProgress.surahDone}/${videoDlProgress.surahTotal} Surahs)`
                  : ''}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono-num font-bold">
                  {videoDlProgress.ayahDone}/{videoDlProgress.ayahTotal || '?'} vv
                </span>
                <button
                  type="button"
                  onClick={() => videoDlAbortRef.current?.abort()}
                  className="p-1 rounded hover:bg-black/10 cursor-pointer"
                  aria-label="Cancel offline video download"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
              <div
                className="h-full bg-[#0B5D3B] transition-all duration-300"
                style={{
                  width: `${
                    videoDlProgress.ayahTotal > 0
                      ? Math.min(100, Math.round((videoDlProgress.ayahDone / videoDlProgress.ayahTotal) * 100))
                      : 10
                  }%`,
                }}
              />
            </div>
          </div>
        )}
      </section>

      {/* ============== BOTTOM TRAY: FONT STYLES & VIDEO THEMES ============== */}
      <section className="uc-surface rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
            <Type className="w-4 h-4 uc-gold-text" /> Font Style Design
          </h2>
          <span className="text-[11px] uc-text-muted">{fontStyle.name}</span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {ARABIC_FONT_STYLES.map((fs) => {
            const active = fs.id === fontId;
            return (
              <button
                key={fs.id}
                type="button"
                onClick={() => setFontId(fs.id)}
                className={`p-2 rounded-xl border-2 text-center transition-all cursor-pointer ${
                  active
                    ? 'border-[#0B5D3B] bg-[#0B5D3B]/10 shadow-sm'
                    : 'uc-surface-alt uc-border hover:border-[#0B5D3B]/40'
                }`}
              >
                <div
                  dir="rtl"
                  className="text-lg leading-relaxed"
                  style={{ fontFamily: fs.family, fontWeight: fs.weight }}
                >
                  بِسْمِ اللَّهِ
                </div>
                <div className="text-[10px] font-bold truncate">{fs.name}</div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="uc-surface rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
            <Palette className="w-4 h-4 uc-gold-text" /> Video Themes
          </h2>
          <span className="text-[11px] uc-text-muted">{theme.name}</span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {VIDEO_THEMES.map((t) => {
            const active = t.id === themeId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`p-2 rounded-xl border-2 text-left transition-all cursor-pointer space-y-1.5 ${
                  active ? 'border-[#0B5D3B] scale-[1.02] shadow-md' : 'uc-border hover:opacity-90'
                }`}
              >
                <div className="h-8 rounded-lg w-full shadow-inner" style={{ background: t.swatch }} />
                <div className="text-[10px] font-bold truncate">{t.name}</div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
