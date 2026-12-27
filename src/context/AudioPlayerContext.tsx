import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { RECITERS, type Reciter } from '../data/reciters';
import { SURAHS, type SurahMeta } from '../data/quranMeta';
import {
  buildSurahAudioTrack,
  CURATED_DISCOVERY_TRACKS,
  DEFAULT_STARTER_PLAYLISTS,
  getCategoryCoverUrl,
  getEveryAyahFolderForReciter,
  resolveTrackUrlForQuality,
  type AudioPlaylist,
  type AudioQuality,
  type AudioTrack,
  type CustomReciterProfile,
  type SleepTimerMode,
} from '../data/audioCatalog';
import {
  cacheUrlSilently,
  deleteCachedUrl,
  deleteReciterSurahAudio,
  downloadAudioWithProgress,
  downloadReciterSurahsBatch,
  downloadSurahAudio,
  getCachedAudioUrlSet,
  getCachedBlobUrl,
  getCachedSurahsForReciter,
  getStorageEstimate,
  getVideoAyahAudioUrl,
  QURAN_AUDIO_CACHE,
} from '../lib/offlineMedia';
import { db } from '../lib/firebase';
import { useApp } from './AppContext';

export interface AudioBatchProgress {
  done: number;
  total: number;
  currentName: string;
  label: string;
}

export type RepeatMode = 'off' | 'all' | 'one';
export type QuranStudyMode = 'listen' | 'memorise' | 'revision';

export interface DownloadTaskState {
  trackId: string;
  track: AudioTrack;
  status: 'downloading' | 'paused' | 'completed' | 'error' | 'cancelled';
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  speedBps: number;
}

export interface ResumeSessionSnapshot {
  track: AudioTrack;
  position: number;
  duration: number;
  savedAt: string;
}

const AUDIO_VOLUME_KEY = 'uc_quran_audio_volume';
const AUDIO_REPEAT_KEY = 'uc_quran_audio_repeat';
const AUDIO_SHUFFLE_KEY = 'uc_audio_shuffle';
const AUDIO_SPEED_KEY = 'uc_audio_speed';
const AUDIO_QUALITY_KEY = 'uc_audio_quality';
const AUDIO_FAVS_KEY = 'uc_audio_favorites_v1';
const AUDIO_PLAYLISTS_KEY = 'uc_audio_playlists_v1';
const AUDIO_QUEUE_KEY = 'uc_audio_queue_v1';
const AUDIO_RECENT_KEY = 'uc_audio_recent_v1';
const AUDIO_COUNTS_KEY = 'uc_audio_counts_v1';
const AUDIO_RESUME_KEY = 'uc_audio_resume_v1';

function readStoredVolume(): number {
  try {
    const raw = localStorage.getItem(AUDIO_VOLUME_KEY);
    const n = raw === null ? NaN : Number(raw);
    if (Number.isFinite(n)) return Math.max(0, Math.min(1, n));
  } catch {
    // ignore
  }
  return 0.9;
}

function readStoredRepeat(): RepeatMode {
  try {
    const raw = localStorage.getItem(AUDIO_REPEAT_KEY);
    if (raw === 'off' || raw === 'all' || raw === 'one') return raw;
  } catch {
    // ignore
  }
  return 'off';
}

function readStoredSpeed(): number {
  try {
    const raw = Number(localStorage.getItem(AUDIO_SPEED_KEY));
    if (Number.isFinite(raw) && raw >= 0.5 && raw <= 2) return raw;
  } catch {
    // ignore
  }
  return 1;
}

function readStoredQuality(): AudioQuality {
  try {
    const raw = localStorage.getItem(AUDIO_QUALITY_KEY);
    if (raw === 'low' || raw === 'standard' || raw === 'high' || raw === 'original') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'standard';
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

interface AudioPlayerContextValue {
  // Legacy & core Qur'an properties (fully preserved)
  reciterId: string;
  setReciterId: (id: string, autoPlay?: boolean) => void;
  reciter: Reciter;
  allReciters: Reciter[];
  customReciters: CustomReciterProfile[];
  surahNumber: number;
  setSurahNumber: (n: number, autoPlay?: boolean) => void;
  surah: SurahMeta;
  audioUrl: string;
  playing: boolean;
  repeat: boolean;
  setRepeat: React.Dispatch<React.SetStateAction<boolean>>;
  repeatMode: RepeatMode;
  setRepeatMode: (mode: RepeatMode) => void;
  cycleRepeatMode: () => void;
  shuffle: boolean;
  toggleShuffle: () => void;
  volume: number;
  muted: boolean;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  speed: number;
  setSpeed: (s: number) => void;
  quality: AudioQuality;
  setQuality: (q: AudioQuality) => void;
  progress: number;
  duration: number;
  buffering: boolean;
  networkStatus: 'online' | 'offline' | 'reconnecting';
  sleepMinutes: number;
  setSleepMinutes: (m: number) => void;
  sleepMode: SleepTimerMode;
  sleepRemainingSeconds: number;
  setSleepTimerMode: (mode: SleepTimerMode, minutes?: number) => void;
  cancelSleepTimer: () => void;
  hasActivated: boolean;
  miniBarVisible: boolean;
  fullScreenOpen: boolean;
  setFullScreenOpen: (open: boolean) => void;
  isCurrentOffline: boolean;
  playingFromOffline: boolean;
  cachedSurahs: number[];
  cachedTrackUrls: string[];
  downloadingSurah: number | null;
  batchProgress: AudioBatchProgress | null;
  downloadTasks: Record<string, DownloadTaskState>;
  storageEstimate: { usedBytes: number; quotaBytes: number };
  refreshStorageInfo: () => Promise<void>;

  // Track & Queue Engine
  currentTrack: AudioTrack;
  playTrack: (track: AudioTrack, autoPlay?: boolean) => void;
  queue: AudioTrack[];
  addToQueue: (track: AudioTrack) => void;
  playNextInQueue: (track: AudioTrack) => void;
  removeFromQueue: (trackId: string) => void;
  reorderQueue: (fromIdx: number, toIdx: number) => void;
  clearQueue: () => void;
  saveQueueAsPlaylist: (name: string) => void;

  // Discovery, History & Resume
  catalogTracks: AudioTrack[];
  refreshCatalog: () => Promise<void>;
  recentlyPlayed: AudioTrack[];
  mostPlayed: AudioTrack[];
  resumeSession: ResumeSessionSnapshot | null;
  resumeLastSession: () => void;
  dismissResumeSession: () => void;

  // Favourites & Playlists
  favoriteTrackIds: string[];
  toggleFavoriteTrack: (track: AudioTrack) => void;
  isFavoriteTrack: (trackId: string) => boolean;
  playlists: AudioPlaylist[];
  createPlaylist: (name: string, description?: string, initialTracks?: AudioTrack[]) => AudioPlaylist;
  renamePlaylist: (playlistId: string, name: string) => void;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: AudioTrack) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  reorderPlaylistTracks: (playlistId: string, fromIdx: number, toIdx: number) => void;
  playPlaylist: (playlistId: string, shuffleStart?: boolean) => void;
  downloadPlaylist: (playlistId: string) => Promise<void>;

  // Ayah-level Qur'an Memorisation & Revision Mode
  quranStudyMode: QuranStudyMode;
  setQuranStudyMode: (mode: QuranStudyMode) => void;
  ayahPlaybackActive: boolean;
  selectedAyah: number;
  ayahRepeatTarget: number;
  setAyahRepeatTarget: (count: number) => void;
  ayahRepeatCurrent: number;
  startAyahPlayback: (surahNum: number, ayahNum: number, repeatCount?: number) => void;
  stopAyahPlayback: () => void;
  stepAyah: (delta: number) => void;

  // Playback actions
  togglePlay: () => Promise<void>;
  prevSurah: () => void;
  nextSurah: () => void;
  seek: (time: number) => void;
  seekBy: (deltaSeconds: number) => void;
  dismissMiniPlayer: () => void;
  showMiniPlayer: () => void;
  downloadSurah: (surahNum: number) => Promise<void>;
  removeSurahOffline: (surahNum: number) => Promise<void>;
  downloadBatch: (surahNumbers: number[], label: string) => Promise<void>;
  cancelBatch: () => void;
  downloadTrackOffline: (track: AudioTrack) => Promise<void>;
  pauseTrackDownload: (trackId: string) => void;
  resumeTrackDownload: (track: AudioTrack) => Promise<void>;
  cancelTrackDownload: (trackId: string) => void;
  removeTrackOffline: (track: AudioTrack) => Promise<void>;
  refreshCachedSurahs: () => Promise<void>;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const { user, prefs, showToast } = useApp();

  const [reciterId, setReciterIdState] = useState<string>(
    prefs.favouriteReciters[0] || RECITERS[0].id
  );
  const [surahNumber, setSurahNumberState] = useState<number>(prefs.lastSurah || 1);
  const [customReciters, setCustomReciters] = useState<CustomReciterProfile[]>([]);
  const [adminTracks, setAdminTracks] = useState<AudioTrack[]>([]);

  const allReciters = useMemo<Reciter[]>(() => {
    const extras: Reciter[] = customReciters
      .filter((cr) => Boolean(cr.baseUrl))
      .map((cr) => ({
        id: cr.id,
        name: cr.name,
        arabicName: cr.arabicName || cr.name,
        style: cr.style || 'Murattal',
        country: cr.country || 'International',
        initials: cr.initials || 'UC',
        surahUrl: (n: number) =>
          `${(cr.baseUrl || '').replace(/\/$/, '')}/${String(n).padStart(3, '0')}.mp3`,
        sourceLabel: 'UMMAH CONNECT Audio Archive',
      }));
    return [...RECITERS, ...extras];
  }, [customReciters]);

  const reciter = useMemo(
    () => allReciters.find((r) => r.id === reciterId) ?? RECITERS[0],
    [allReciters, reciterId]
  );
  const surah = useMemo(
    () => SURAHS.find((s) => s.number === surahNumber) ?? SURAHS[0],
    [surahNumber]
  );

  const [activeTrack, setActiveTrack] = useState<AudioTrack>(() => {
    const resume = readJson<ResumeSessionSnapshot | null>(AUDIO_RESUME_KEY, null);
    if (resume?.track?.audioUrl) return resume.track;
    return buildSurahAudioTrack(
      RECITERS.find((r) => r.id === (prefs.favouriteReciters[0] || RECITERS[0].id)) ?? RECITERS[0],
      prefs.lastSurah || 1
    );
  });

  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [repeatMode, setRepeatModeState] = useState<RepeatMode>(() => readStoredRepeat());
  const [shuffle, setShuffle] = useState<boolean>(() =>
    readJson<boolean>(AUDIO_SHUFFLE_KEY, false)
  );
  const [volume, setVolumeState] = useState<number>(() => readStoredVolume());
  const [muted, setMuted] = useState(false);
  const [speed, setSpeedState] = useState<number>(() => readStoredSpeed());
  const [quality, setQualityState] = useState<AudioQuality>(() => readStoredQuality());
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [networkStatus, setNetworkStatus] = useState<'online' | 'offline' | 'reconnecting'>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online'
  );

  // Sleep timer state
  const [sleepMode, setSleepModeState] = useState<SleepTimerMode>('off');
  const [sleepMinutes, setSleepMinutesState] = useState(0);
  const [sleepRemainingSeconds, setSleepRemainingSeconds] = useState(0);

  // UI visibility
  const [hasActivated, setHasActivated] = useState(false);
  const [miniBarVisible, setMiniBarVisible] = useState(false);
  const [fullScreenOpen, setFullScreenOpen] = useState(false);

  // Library / History / Queue
  const [queue, setQueue] = useState<AudioTrack[]>(() =>
    readJson<AudioTrack[]>(AUDIO_QUEUE_KEY, [])
  );
  const [favoriteTrackIds, setFavoriteTrackIds] = useState<string[]>(() =>
    readJson<string[]>(AUDIO_FAVS_KEY, [])
  );
  const [playlists, setPlaylists] = useState<AudioPlaylist[]>(() =>
    readJson<AudioPlaylist[]>(AUDIO_PLAYLISTS_KEY, DEFAULT_STARTER_PLAYLISTS)
  );
  const [recentlyPlayed, setRecentlyPlayed] = useState<AudioTrack[]>(() =>
    readJson<AudioTrack[]>(AUDIO_RECENT_KEY, [])
  );
  const [playCounts, setPlayCounts] = useState<Record<string, number>>(() =>
    readJson<Record<string, number>>(AUDIO_COUNTS_KEY, {})
  );
  const [resumeSession, setResumeSession] = useState<ResumeSessionSnapshot | null>(() => {
    const saved = readJson<ResumeSessionSnapshot | null>(AUDIO_RESUME_KEY, null);
    if (saved && saved.track?.audioUrl && saved.position > 3) return saved;
    return null;
  });

  // Qur'an Ayah-level memorisation & revision
  const [quranStudyMode, setQuranStudyMode] = useState<QuranStudyMode>('listen');
  const [ayahPlaybackActive, setAyahPlaybackActive] = useState(false);
  const [selectedAyah, setSelectedAyah] = useState(1);
  const [ayahRepeatTarget, setAyahRepeatTarget] = useState(1);
  const [ayahRepeatCurrent, setAyahRepeatCurrent] = useState(1);

  // Offline downloads
  const [cachedSurahs, setCachedSurahs] = useState<number[]>([]);
  const [cachedTrackUrls, setCachedTrackUrls] = useState<string[]>([]);
  const [playingFromOffline, setPlayingFromOffline] = useState(false);
  const [downloadingSurah, setDownloadingSurah] = useState<number | null>(null);
  const [batchProgress, setBatchProgress] = useState<AudioBatchProgress | null>(null);
  const [downloadTasks, setDownloadTasks] = useState<Record<string, DownloadTaskState>>({});
  const [storageEstimate, setStorageEstimate] = useState<{ usedBytes: number; quotaBytes: number }>({
    usedBytes: 0,
    quotaBytes: 0,
  });

  const shouldPlayOnLoadRef = useRef(false);
  const pendingSeekRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);
  const downloadControllersRef = useRef<Map<string, AbortController>>(new Map());
  const lastSavedPosRef = useRef<number>(0);
  const [playbackSrc, setPlaybackSrc] = useState<string>('');

  const catalogTracks = useMemo<AudioTrack[]>(() => {
    return [...adminTracks, ...CURATED_DISCOVERY_TRACKS];
  }, [adminTracks]);

  const currentTrack = activeTrack;

  const activeAudioUrl = useMemo(() => {
    if (ayahPlaybackActive && currentTrack.surahNumber) {
      const folder = getEveryAyahFolderForReciter(
        currentTrack.reciterId || reciter.id,
        quality
      );
      return getVideoAyahAudioUrl(folder, currentTrack.surahNumber, selectedAyah);
    }
    return resolveTrackUrlForQuality(currentTrack, quality);
  }, [ayahPlaybackActive, currentTrack, reciter.id, quality, selectedAyah]);

  const isCurrentOffline = useMemo(() => {
    if (cachedTrackUrls.includes(activeAudioUrl)) return true;
    if (currentTrack.surahNumber && currentTrack.reciterId === reciter.id && !ayahPlaybackActive) {
      return cachedSurahs.includes(currentTrack.surahNumber);
    }
    return false;
  }, [activeAudioUrl, ayahPlaybackActive, cachedSurahs, cachedTrackUrls, currentTrack, reciter.id]);

  const mostPlayed = useMemo<AudioTrack[]>(() => {
    const map = new Map<string, AudioTrack>();
    for (const t of [...recentlyPlayed, ...catalogTracks]) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    return Array.from(map.values())
      .filter((t) => (playCounts[t.id] ?? 0) > 0)
      .sort((a, b) => (playCounts[b.id] ?? 0) - (playCounts[a.id] ?? 0))
      .slice(0, 10);
  }, [catalogTracks, playCounts, recentlyPlayed]);

  const repeat = repeatMode === 'one';
  const setRepeat: React.Dispatch<React.SetStateAction<boolean>> = useCallback((action) => {
    setRepeatModeState((prev) => {
      const nextBool = typeof action === 'function' ? action(prev === 'one') : action;
      return nextBool ? 'one' : 'off';
    });
  }, []);

  const setRepeatMode = useCallback((mode: RepeatMode) => {
    setRepeatModeState(mode);
  }, []);

  const cycleRepeatMode = useCallback(() => {
    const next: RepeatMode =
      repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off';
    setRepeatModeState(next);
    showToast(
      next === 'all'
        ? 'Repeat All enabled'
        : next === 'one'
          ? 'Repeat One enabled'
          : 'Repeat Off'
    );
  }, [repeatMode, showToast]);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      writeJson(AUDIO_SHUFFLE_KEY, next);
      return next;
    });
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.9));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const setSpeed = useCallback((s: number) => {
    const clamped = Math.max(0.5, Math.min(2, Number.isFinite(s) ? s : 1));
    setSpeedState(clamped);
    try {
      localStorage.setItem(AUDIO_SPEED_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const setQuality = useCallback(
    (q: AudioQuality) => {
      setQualityState(q);
      try {
        localStorage.setItem(AUDIO_QUALITY_KEY, q);
      } catch {
        // ignore
      }
      showToast(`Audio quality set to ${q}`);
    },
    [showToast]
  );

  // Persist lightweight settings
  useEffect(() => {
    try {
      localStorage.setItem(AUDIO_VOLUME_KEY, String(volume));
    } catch {
      // ignore
    }
  }, [volume]);

  useEffect(() => {
    try {
      localStorage.setItem(AUDIO_REPEAT_KEY, repeatMode);
    } catch {
      // ignore
    }
  }, [repeatMode]);

  useEffect(() => {
    writeJson(AUDIO_QUEUE_KEY, queue.slice(0, 120));
  }, [queue]);

  useEffect(() => {
    writeJson(AUDIO_FAVS_KEY, favoriteTrackIds.slice(0, 300));
  }, [favoriteTrackIds]);

  useEffect(() => {
    writeJson(AUDIO_PLAYLISTS_KEY, playlists.slice(0, 60));
  }, [playlists]);

  useEffect(() => {
    writeJson(AUDIO_RECENT_KEY, recentlyPlayed.slice(0, 30));
  }, [recentlyPlayed]);

  useEffect(() => {
    writeJson(AUDIO_COUNTS_KEY, playCounts);
  }, [playCounts]);

  // Network listeners
  useEffect(() => {
    const onOnline = () => {
      setNetworkStatus('reconnecting');
      setTimeout(() => setNetworkStatus('online'), 1200);
      showToast('Connection restored');
    };
    const onOffline = () => {
      setNetworkStatus('offline');
      showToast('Offline — playing downloaded audio where available');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showToast]);

  const refreshStorageInfo = useCallback(async () => {
    const [est, urlSet] = await Promise.all([getStorageEstimate(), getCachedAudioUrlSet()]);
    setStorageEstimate(est);
    setCachedTrackUrls(Array.from(urlSet));
  }, []);

  const refreshCachedSurahs = useCallback(async () => {
    const [list, urlSet, est] = await Promise.all([
      getCachedSurahsForReciter(reciter),
      getCachedAudioUrlSet(),
      getStorageEstimate(),
    ]);
    setCachedSurahs(list);
    setCachedTrackUrls(Array.from(urlSet));
    setStorageEstimate(est);
  }, [reciter]);

  useEffect(() => {
    void refreshCachedSurahs();
  }, [refreshCachedSurahs]);

  // Load admin-published audioCatalog & audioReciters from Firestore
  const refreshCatalog = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const [trackSnap, recSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'audioCatalog'),
            where('published', '==', true),
            limit(60)
          )
        ),
        getDocs(query(collection(db, 'audioReciters'), limit(30))),
      ]);
      const loadedTracks: AudioTrack[] = trackSnap.docs.map((dc) => {
        const d = dc.data();
        return {
          id: dc.id,
          title: String(d.title ?? ''),
          arabicTitle: d.arabicTitle ? String(d.arabicTitle) : undefined,
          speaker: String(d.speaker ?? 'UMMAH CONNECT'),
          speakerArabic: d.speakerArabic ? String(d.speakerArabic) : undefined,
          country: String(d.country ?? 'International'),
          category: (d.category as AudioTrack['category']) || 'Islamic Lectures',
          audioUrl: String(d.audioUrl ?? ''),
          coverUrl: d.coverUrl ? String(d.coverUrl) : undefined,
          speakerPhotoUrl: d.speakerPhotoUrl ? String(d.speakerPhotoUrl) : undefined,
          description: d.description ? String(d.description) : undefined,
          durationSeconds: Number(d.durationSeconds || 0) || undefined,
          surahNumber: d.surahNumber ? Number(d.surahNumber) : undefined,
          allowDownload: Boolean(d.allowDownload ?? true),
          published: Boolean(d.published ?? true),
          sourceLabel: 'UMMAH CONNECT Library',
          isCustom: true,
        };
      });
      setAdminTracks(loadedTracks.filter((t) => Boolean(t.audioUrl)));

      const loadedReciters: CustomReciterProfile[] = recSnap.docs.map((dc) => {
        const d = dc.data();
        return {
          id: dc.id,
          name: String(d.name ?? ''),
          arabicName: String(d.arabicName ?? ''),
          style: String(d.style ?? 'Murattal'),
          country: String(d.country ?? 'International'),
          initials: String(d.initials ?? 'UC'),
          photoUrl: d.photoUrl ? String(d.photoUrl) : undefined,
          baseUrl: d.baseUrl ? String(d.baseUrl) : undefined,
          verified: Boolean(d.verified ?? true),
        };
      });
      setCustomReciters(loadedReciters);
    } catch {
      // gracefully operate with built-in catalog when offline or before rules propagate
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // Sync user playlists from Firestore when signed in & verified
  useEffect(() => {
    if (!user || !user.emailVerified) return;
    let cancelled = false;
    const loadPlaylists = async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'users', user.uid, 'audioPlaylists'),
            orderBy('updatedAt', 'desc'),
            limit(40)
          )
        );
        if (cancelled || snap.empty) return;
        const remote: AudioPlaylist[] = snap.docs
          .map((dc) => {
            const d = dc.data();
            let parsedTracks: AudioTrack[] = [];
            try {
              const raw = JSON.parse(String(d.tracksJson || '[]'));
              if (Array.isArray(raw)) parsedTracks = raw as AudioTrack[];
            } catch {
              parsedTracks = [];
            }
            return {
              id: dc.id,
              name: String(d.name ?? 'Playlist'),
              description: d.description ? String(d.description) : undefined,
              tracks: parsedTracks,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
          })
          .filter((p) => p.name.length > 0);
        if (remote.length > 0) {
          setPlaylists((prev) => {
            const map = new Map<string, AudioPlaylist>();
            for (const p of remote) map.set(p.id, p);
            for (const p of prev) {
              if (!map.has(p.id)) map.set(p.id, p);
            }
            return Array.from(map.values());
          });
        }
      } catch {
        // fallback cleanly to local playlists
      }
    };
    void loadPlaylists();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const syncPlaylistRemote = useCallback(
    (pl: AudioPlaylist) => {
      if (!user || !user.emailVerified) return;
      const tracksJson = JSON.stringify(pl.tracks.slice(0, 100));
      if (tracksJson.length > 118000) return;
      void setDoc(
        doc(db, 'users', user.uid, 'audioPlaylists', pl.id),
        {
          name: pl.name.slice(0, 120),
          description: (pl.description ?? '').slice(0, 300),
          tracksJson,
          trackCount: Math.min(200, pl.tracks.length),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => null);
    },
    [user]
  );

  // Clean up blob URLs & download controllers on unmount
  useEffect(() => {
    const controllers = downloadControllersRef.current;
    return () => {
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }
      batchAbortRef.current?.abort();
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
    };
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
    el.muted = muted;
  }, [volume, muted]);

  // Advanced Sleep Timer countdown
  useEffect(() => {
    if (sleepMode !== 'countdown' || sleepRemainingSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setSleepRemainingSeconds((prev) => {
        if (prev <= 1) {
          audioRef.current?.pause();
          setPlaying(false);
          setSleepModeState('off');
          setSleepMinutesState(0);
          showToast('Sleep timer stopped playback');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sleepMode, sleepRemainingSeconds > 0, showToast]);

  const setSleepTimerMode = useCallback(
    (mode: SleepTimerMode, minutes?: number) => {
      setSleepModeState(mode);
      if (mode === 'countdown') {
        const mins = Math.max(1, Math.min(240, Math.round(minutes ?? 15)));
        setSleepMinutesState(mins);
        setSleepRemainingSeconds(mins * 60);
        showToast(`Sleep timer set for ${mins} min`);
      } else if (mode === 'off') {
        setSleepMinutesState(0);
        setSleepRemainingSeconds(0);
        showToast('Sleep timer turned off');
      } else {
        setSleepMinutesState(0);
        setSleepRemainingSeconds(0);
        const label =
          mode === 'end_of_track'
            ? 'end of current track'
            : mode === 'end_of_surah'
              ? 'end of current Surah'
              : 'end of queue/playlist';
        showToast(`Sleep timer: stop after ${label}`);
      }
    },
    [showToast]
  );

  const setSleepMinutes = useCallback(
    (m: number) => {
      if (m <= 0) setSleepTimerMode('off');
      else setSleepTimerMode('countdown', m);
    },
    [setSleepTimerMode]
  );

  const cancelSleepTimer = useCallback(() => {
    setSleepTimerMode('off');
  }, [setSleepTimerMode]);

  const recordTrackPlayed = useCallback((track: AudioTrack) => {
    setRecentlyPlayed((prev) => [track, ...prev.filter((x) => x.id !== track.id)].slice(0, 24));
    setPlayCounts((prev) => ({ ...prev, [track.id]: (prev[track.id] ?? 0) + 1 }));
  }, []);

  const persistResumeSnapshot = useCallback(
    (track: AudioTrack, pos: number, dur: number) => {
      if (!track?.audioUrl || pos < 2) return;
      const snap: ResumeSessionSnapshot = {
        track,
        position: Math.floor(pos),
        duration: Math.floor(dur || track.durationSeconds || 0),
        savedAt: new Date().toISOString(),
      };
      writeJson(AUDIO_RESUME_KEY, snap);
      setResumeSession(snap);
    },
    []
  );

  // Load source from local Cache API first for true offline playback
  useEffect(() => {
    let cancelled = false;
    const loadSource = async () => {
      setBuffering(shouldPlayOnLoadRef.current);
      const localBlobUrl = await getCachedBlobUrl(QURAN_AUDIO_CACHE, activeAudioUrl);
      if (cancelled) {
        if (localBlobUrl) URL.revokeObjectURL(localBlobUrl);
        return;
      }

      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }

      const nextSrc = localBlobUrl ?? activeAudioUrl;
      if (localBlobUrl) activeBlobUrlRef.current = localBlobUrl;
      setPlayingFromOffline(Boolean(localBlobUrl));
      setPlaybackSrc(nextSrc);

      const el = audioRef.current;
      if (!el) return;
      el.src = nextSrc;
      el.load();
      el.playbackRate = speed;
      el.volume = muted ? 0 : volume;
      el.muted = muted;

      if (pendingSeekRef.current !== null) {
        const target = pendingSeekRef.current;
        pendingSeekRef.current = null;
        el.currentTime = target;
        setProgress(target);
      }

      if (shouldPlayOnLoadRef.current) {
        shouldPlayOnLoadRef.current = false;
        el.play()
          .then(() => {
            setPlaying(true);
            setBuffering(false);
            setHasActivated(true);
            setMiniBarVisible(true);
            recordTrackPlayed(currentTrack);
            if (!localBlobUrl && !ayahPlaybackActive) {
              cacheUrlSilently(QURAN_AUDIO_CACHE, activeAudioUrl);
            }
          })
          .catch(() => {
            setPlaying(false);
            setBuffering(false);
            showToast(
              !navigator.onLine && !localBlobUrl
                ? 'Offline — download this audio first while online.'
                : 'Tap Play to start audio stream'
            );
          });
      } else {
        setBuffering(false);
      }
    };

    void loadSource();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAudioUrl]);

  const playTrack = useCallback((track: AudioTrack, autoPlay = true) => {
    setAyahPlaybackActive(false);
    setActiveTrack(track);
    if (track.reciterId) setReciterIdState(track.reciterId);
    if (track.surahNumber) setSurahNumberState(track.surahNumber);
    if (autoPlay) {
      shouldPlayOnLoadRef.current = true;
      setHasActivated(true);
      setMiniBarVisible(true);
    }
  }, []);

  const setReciterId = useCallback(
    (id: string, autoPlay = false) => {
      const nextRec = allReciters.find((r) => r.id === id) ?? RECITERS[0];
      setReciterIdState(nextRec.id);
      const nextTrack = buildSurahAudioTrack(nextRec, surahNumber);
      setAyahPlaybackActive(false);
      setActiveTrack(nextTrack);
      if (autoPlay) {
        shouldPlayOnLoadRef.current = true;
        setHasActivated(true);
        setMiniBarVisible(true);
      }
    },
    [allReciters, surahNumber]
  );

  const setSurahNumber = useCallback(
    (n: number, autoPlay = false) => {
      const bounded = Math.max(1, Math.min(114, n));
      setSurahNumberState(bounded);
      setAyahPlaybackActive(false);
      setSelectedAyah(1);
      setActiveTrack(buildSurahAudioTrack(reciter, bounded));
      if (autoPlay) {
        shouldPlayOnLoadRef.current = true;
        setHasActivated(true);
        setMiniBarVisible(true);
      }
    },
    [reciter]
  );

  const prevSurah = useCallback(() => {
    if (ayahPlaybackActive) {
      setSelectedAyah((a) => Math.max(1, a - 1));
      setAyahRepeatCurrent(1);
      shouldPlayOnLoadRef.current = playing;
      return;
    }
    const prevNum = surahNumber <= 1 ? 114 : surahNumber - 1;
    shouldPlayOnLoadRef.current = playing;
    setSurahNumberState(prevNum);
    setActiveTrack(buildSurahAudioTrack(reciter, prevNum));
    setHasActivated(true);
    setMiniBarVisible(true);
  }, [ayahPlaybackActive, playing, reciter, surahNumber]);

  const nextSurah = useCallback(() => {
    if (ayahPlaybackActive) {
      const total = SURAHS.find((s) => s.number === surahNumber)?.ayahs ?? 7;
      if (selectedAyah < total) {
        setSelectedAyah((a) => a + 1);
        setAyahRepeatCurrent(1);
        shouldPlayOnLoadRef.current = playing;
        return;
      }
      setAyahPlaybackActive(false);
    }
    if (queue.length > 0) {
      const idx = queue.findIndex((q) => q.id === currentTrack.id);
      if (shuffle && queue.length > 1) {
        let rand = Math.floor(Math.random() * queue.length);
        if (rand === idx) rand = (rand + 1) % queue.length;
        playTrack(queue[rand], playing);
        return;
      }
      if (idx >= 0 && idx < queue.length - 1) {
        playTrack(queue[idx + 1], playing);
        return;
      }
      if (idx === -1) {
        playTrack(queue[0], playing);
        return;
      }
    }
    const nextNum = shuffle
      ? Math.max(1, Math.min(114, Math.floor(Math.random() * 114) + 1))
      : surahNumber >= 114
        ? 1
        : surahNumber + 1;
    shouldPlayOnLoadRef.current = playing;
    setSurahNumberState(nextNum);
    setActiveTrack(buildSurahAudioTrack(reciter, nextNum));
    setHasActivated(true);
    setMiniBarVisible(true);
  }, [
    ayahPlaybackActive,
    currentTrack.id,
    playTrack,
    playing,
    queue,
    reciter,
    selectedAyah,
    shuffle,
    surahNumber,
  ]);

  const togglePlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
      persistResumeSnapshot(currentTrack, el.currentTime, el.duration);
    } else {
      try {
        setBuffering(true);
        if (!el.src) {
          const localBlobUrl = await getCachedBlobUrl(QURAN_AUDIO_CACHE, activeAudioUrl);
          if (localBlobUrl) {
            if (activeBlobUrlRef.current) URL.revokeObjectURL(activeBlobUrlRef.current);
            activeBlobUrlRef.current = localBlobUrl;
            el.src = localBlobUrl;
            setPlayingFromOffline(true);
          } else {
            el.src = activeAudioUrl;
            setPlayingFromOffline(false);
          }
        }
        el.playbackRate = speed;
        el.volume = muted ? 0 : volume;
        el.muted = muted;
        await el.play();
        setPlaying(true);
        setBuffering(false);
        setHasActivated(true);
        setMiniBarVisible(true);
        recordTrackPlayed(currentTrack);
        if (!playingFromOffline && !ayahPlaybackActive) {
          cacheUrlSilently(QURAN_AUDIO_CACHE, activeAudioUrl);
        }
      } catch {
        setBuffering(false);
        showToast(
          !navigator.onLine && !isCurrentOffline
            ? 'Offline — download this audio first while online.'
            : 'Unable to play audio right now. Check connection or download offline.'
        );
      }
    }
  }, [
    activeAudioUrl,
    ayahPlaybackActive,
    currentTrack,
    isCurrentOffline,
    muted,
    persistResumeSnapshot,
    playing,
    playingFromOffline,
    recordTrackPlayed,
    showToast,
    speed,
    volume,
  ]);

  const seek = useCallback((time: number) => {
    const target = Math.max(0, Number.isFinite(time) ? time : 0);
    setProgress(target);
    if (audioRef.current) {
      audioRef.current.currentTime = target;
    }
  }, []);

  const seekBy = useCallback((deltaSeconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    const maxDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : Infinity;
    const next = Math.max(0, Math.min(maxDur, el.currentTime + deltaSeconds));
    el.currentTime = next;
    setProgress(next);
  }, []);

  const dismissMiniPlayer = useCallback(() => {
    if (audioRef.current) {
      persistResumeSnapshot(
        currentTrack,
        audioRef.current.currentTime,
        audioRef.current.duration
      );
      audioRef.current.pause();
    }
    setPlaying(false);
    setMiniBarVisible(false);
    setFullScreenOpen(false);
  }, [currentTrack, persistResumeSnapshot]);

  const showMiniPlayer = useCallback(() => {
    setMiniBarVisible(true);
  }, []);

  const resumeLastSession = useCallback(() => {
    if (!resumeSession) return;
    pendingSeekRef.current = resumeSession.position;
    shouldPlayOnLoadRef.current = true;
    setActiveTrack(resumeSession.track);
    if (resumeSession.track.reciterId) setReciterIdState(resumeSession.track.reciterId);
    if (resumeSession.track.surahNumber) setSurahNumberState(resumeSession.track.surahNumber);
    setHasActivated(true);
    setMiniBarVisible(true);
  }, [resumeSession]);

  const dismissResumeSession = useCallback(() => {
    setResumeSession(null);
    try {
      localStorage.removeItem(AUDIO_RESUME_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Queue operations
  const addToQueue = useCallback(
    (track: AudioTrack) => {
      setQueue((prev) => {
        if (prev.some((x) => x.id === track.id)) return prev;
        return [...prev, track];
      });
      showToast(`Added "${track.title}" to queue`);
    },
    [showToast]
  );

  const playNextInQueue = useCallback(
    (track: AudioTrack) => {
      setQueue((prev) => {
        const filtered = prev.filter((x) => x.id !== track.id);
        const curIdx = filtered.findIndex((x) => x.id === currentTrack.id);
        if (curIdx >= 0) {
          filtered.splice(curIdx + 1, 0, track);
          return filtered;
        }
        return [track, ...filtered];
      });
      showToast(`"${track.title}" will play next`);
    },
    [currentTrack.id, showToast]
  );

  const removeFromQueue = useCallback((trackId: string) => {
    setQueue((prev) => prev.filter((x) => x.id !== trackId));
  }, []);

  const reorderQueue = useCallback((fromIdx: number, toIdx: number) => {
    setQueue((prev) => {
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= prev.length || toIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
    showToast('Queue cleared');
  }, [showToast]);

  // Favourites & Playlists
  const isFavoriteTrack = useCallback(
    (trackId: string) => favoriteTrackIds.includes(trackId),
    [favoriteTrackIds]
  );

  const toggleFavoriteTrack = useCallback(
    (track: AudioTrack) => {
      setFavoriteTrackIds((prev) => {
        const exists = prev.includes(track.id);
        const next = exists ? prev.filter((id) => id !== track.id) : [track.id, ...prev];
        return next;
      });
      const wasFav = favoriteTrackIds.includes(track.id);
      showToast(wasFav ? 'Removed from favourites' : 'Saved to favourites');
    },
    [favoriteTrackIds, showToast]
  );

  const createPlaylist = useCallback(
    (name: string, description?: string, initialTracks: AudioTrack[] = []): AudioPlaylist => {
      const now = new Date().toISOString();
      const pl: AudioPlaylist = {
        id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim().slice(0, 120) || 'My Playlist',
        description: description?.trim().slice(0, 300),
        tracks: initialTracks,
        createdAt: now,
        updatedAt: now,
      };
      setPlaylists((prev) => [pl, ...prev]);
      syncPlaylistRemote(pl);
      showToast(`Created playlist "${pl.name}"`);
      return pl;
    },
    [showToast, syncPlaylistRemote]
  );

  const saveQueueAsPlaylist = useCallback(
    (name: string) => {
      if (queue.length === 0) {
        showToast('Queue is empty');
        return;
      }
      createPlaylist(name, `${queue.length} tracks saved from queue`, queue);
    },
    [createPlaylist, queue, showToast]
  );

  const renamePlaylist = useCallback(
    (playlistId: string, name: string) => {
      const trimmed = name.trim().slice(0, 120);
      if (!trimmed) return;
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== playlistId) return p;
          const next = { ...p, name: trimmed, updatedAt: new Date().toISOString() };
          syncPlaylistRemote(next);
          return next;
        })
      );
      showToast('Playlist renamed');
    },
    [showToast, syncPlaylistRemote]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      if (user && user.emailVerified) {
        void deleteDoc(doc(db, 'users', user.uid, 'audioPlaylists', playlistId)).catch(() => null);
      }
      showToast('Playlist deleted');
    },
    [showToast, user]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: AudioTrack) => {
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== playlistId) return p;
          if (p.tracks.some((t) => t.id === track.id)) return p;
          const next = {
            ...p,
            tracks: [...p.tracks, track],
            updatedAt: new Date().toISOString(),
          };
          syncPlaylistRemote(next);
          return next;
        })
      );
      showToast(`Added "${track.title}" to playlist`);
    },
    [showToast, syncPlaylistRemote]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== playlistId) return p;
          const next = {
            ...p,
            tracks: p.tracks.filter((t) => t.id !== trackId),
            updatedAt: new Date().toISOString(),
          };
          syncPlaylistRemote(next);
          return next;
        })
      );
    },
    [syncPlaylistRemote]
  );

  const reorderPlaylistTracks = useCallback(
    (playlistId: string, fromIdx: number, toIdx: number) => {
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== playlistId) return p;
          const nextTracks = [...p.tracks];
          if (
            fromIdx < 0 ||
            toIdx < 0 ||
            fromIdx >= nextTracks.length ||
            toIdx >= nextTracks.length
          ) {
            return p;
          }
          const [moved] = nextTracks.splice(fromIdx, 1);
          nextTracks.splice(toIdx, 0, moved);
          const next = { ...p, tracks: nextTracks, updatedAt: new Date().toISOString() };
          syncPlaylistRemote(next);
          return next;
        })
      );
    },
    [syncPlaylistRemote]
  );

  const playPlaylist = useCallback(
    (playlistId: string, shuffleStart = false) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl || pl.tracks.length === 0) {
        showToast('Playlist has no tracks yet');
        return;
      }
      const list = shuffleStart
        ? [...pl.tracks].sort(() => Math.random() - 0.5)
        : [...pl.tracks];
      setQueue(list);
      setShuffle(shuffleStart);
      playTrack(list[0], true);
      showToast(`Playing "${pl.name}"`);
    },
    [playTrack, playlists, showToast]
  );

  // Ayah-level Qur'an playback for Memorisation / Revision
  const startAyahPlayback = useCallback(
    (surahNum: number, ayahNum: number, repeatCount?: number) => {
      const boundedSurah = Math.max(1, Math.min(114, surahNum));
      const maxAyah = SURAHS.find((s) => s.number === boundedSurah)?.ayahs ?? 7;
      const boundedAyah = Math.max(1, Math.min(maxAyah, ayahNum));
      setSurahNumberState(boundedSurah);
      setSelectedAyah(boundedAyah);
      if (repeatCount !== undefined) setAyahRepeatTarget(repeatCount);
      setAyahRepeatCurrent(1);
      setAyahPlaybackActive(true);
      setActiveTrack(buildSurahAudioTrack(reciter, boundedSurah));
      shouldPlayOnLoadRef.current = true;
      setHasActivated(true);
      setMiniBarVisible(true);
    },
    [reciter]
  );

  const stopAyahPlayback = useCallback(() => {
    setAyahPlaybackActive(false);
    setQuranStudyMode('listen');
    setAyahRepeatCurrent(1);
  }, []);

  const stepAyah = useCallback(
    (delta: number) => {
      const maxAyah = SURAHS.find((s) => s.number === surahNumber)?.ayahs ?? 7;
      setSelectedAyah((prev) => Math.max(1, Math.min(maxAyah, prev + delta)));
      setAyahRepeatCurrent(1);
      if (playing) shouldPlayOnLoadRef.current = true;
    },
    [playing, surahNumber]
  );

  // Streaming Offline Download Manager
  const downloadTrackOffline = useCallback(
    async (track: AudioTrack) => {
      if (track.allowDownload === false) {
        showToast('Downloads are restricted for this audio item');
        return;
      }
      const existingUrlSet = new Set(cachedTrackUrls);
      const url = resolveTrackUrlForQuality(track, quality);
      if (existingUrlSet.has(url)) {
        showToast(`"${track.title}" is already saved offline`);
        return;
      }
      if (!navigator.onLine) {
        showToast('Connect to the internet to download audio.');
        return;
      }

      const controller = new AbortController();
      downloadControllersRef.current.set(track.id, controller);
      setDownloadTasks((prev) => ({
        ...prev,
        [track.id]: {
          trackId: track.id,
          track,
          status: 'downloading',
          loadedBytes: 0,
          totalBytes: 0,
          percent: 0,
          speedBps: 0,
        },
      }));

      const res = await downloadAudioWithProgress(
        url,
        (p) => {
          setDownloadTasks((prev) => ({
            ...prev,
            [track.id]: {
              trackId: track.id,
              track,
              status: 'downloading',
              loadedBytes: p.loadedBytes,
              totalBytes: p.totalBytes,
              percent: p.percent,
              speedBps: p.speedBps,
            },
          }));
        },
        controller.signal
      );

      downloadControllersRef.current.delete(track.id);
      if (controller.signal.aborted) {
        setDownloadTasks((prev) => {
          const cur = prev[track.id];
          if (!cur || cur.status === 'cancelled') return prev;
          return { ...prev, [track.id]: { ...cur, status: 'paused' } };
        });
        return;
      }

      if (res.ok) {
        setDownloadTasks((prev) => ({
          ...prev,
          [track.id]: {
            trackId: track.id,
            track,
            status: 'completed',
            loadedBytes: res.totalBytes,
            totalBytes: res.totalBytes,
            percent: 100,
            speedBps: 0,
          },
        }));
        await refreshCachedSurahs();
        showToast(
          res.alreadyCached
            ? `"${track.title}" already saved offline`
            : `Saved "${track.title}" for offline play`
        );
      } else {
        setDownloadTasks((prev) => ({
          ...prev,
          [track.id]: {
            trackId: track.id,
            track,
            status: 'error',
            loadedBytes: 0,
            totalBytes: 0,
            percent: 0,
            speedBps: 0,
          },
        }));
        showToast(`Could not download "${track.title}"`);
      }
    },
    [cachedTrackUrls, quality, refreshCachedSurahs, showToast]
  );

  const pauseTrackDownload = useCallback((trackId: string) => {
    const ctrl = downloadControllersRef.current.get(trackId);
    if (ctrl) {
      ctrl.abort();
      downloadControllersRef.current.delete(trackId);
    }
    setDownloadTasks((prev) => {
      const cur = prev[trackId];
      if (!cur) return prev;
      return { ...prev, [trackId]: { ...cur, status: 'paused', speedBps: 0 } };
    });
  }, []);

  const resumeTrackDownload = useCallback(
    async (track: AudioTrack) => {
      await downloadTrackOffline(track);
    },
    [downloadTrackOffline]
  );

  const cancelTrackDownload = useCallback((trackId: string) => {
    const ctrl = downloadControllersRef.current.get(trackId);
    if (ctrl) {
      ctrl.abort();
      downloadControllersRef.current.delete(trackId);
    }
    setDownloadTasks((prev) => {
      const next = { ...prev };
      delete next[trackId];
      return next;
    });
  }, []);

  const removeTrackOffline = useCallback(
    async (track: AudioTrack) => {
      const url = resolveTrackUrlForQuality(track, quality);
      await deleteCachedUrl(QURAN_AUDIO_CACHE, url);
      setDownloadTasks((prev) => {
        const next = { ...prev };
        delete next[track.id];
        return next;
      });
      await refreshCachedSurahs();
      showToast(`Removed offline copy of "${track.title}"`);
    },
    [quality, refreshCachedSurahs, showToast]
  );

  const downloadPlaylist = useCallback(
    async (playlistId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl || pl.tracks.length === 0) return;
      for (const t of pl.tracks) {
        if (t.allowDownload !== false) {
          await downloadTrackOffline(t);
        }
      }
    },
    [downloadTrackOffline, playlists]
  );

  const downloadSurah = useCallback(
    async (surahNum: number) => {
      if (downloadingSurah !== null || batchProgress) return;
      if (!navigator.onLine) {
        showToast('Connect to the internet to download audio for offline play.');
        return;
      }
      setDownloadingSurah(surahNum);
      const name = SURAHS.find((s) => s.number === surahNum)?.name ?? `Surah ${surahNum}`;
      const ok = await downloadSurahAudio(reciter, surahNum);
      setDownloadingSurah(null);
      if (ok) {
        await refreshCachedSurahs();
        if (surahNum === surahNumber) {
          const localBlobUrl = await getCachedBlobUrl(QURAN_AUDIO_CACHE, activeAudioUrl);
          if (localBlobUrl) {
            setPlayingFromOffline(true);
            URL.revokeObjectURL(localBlobUrl);
          }
        }
        showToast(`Saved ${name} for offline listening`);
      } else {
        showToast(`Could not download ${name} — try again`);
      }
    },
    [
      activeAudioUrl,
      batchProgress,
      downloadingSurah,
      reciter,
      refreshCachedSurahs,
      showToast,
      surahNumber,
    ]
  );

  const removeSurahOffline = useCallback(
    async (surahNum: number) => {
      const name = SURAHS.find((s) => s.number === surahNum)?.name ?? `Surah ${surahNum}`;
      await deleteReciterSurahAudio(reciter, surahNum);
      await refreshCachedSurahs();
      if (surahNum === surahNumber) setPlayingFromOffline(false);
      showToast(`Removed offline copy of ${name}`);
    },
    [reciter, refreshCachedSurahs, showToast, surahNumber]
  );

  const downloadBatch = useCallback(
    async (surahNumbers: number[], label: string) => {
      if (batchProgress) return;
      if (!navigator.onLine) {
        showToast('Connect to the internet to download Surahs for offline play.');
        return;
      }
      const controller = new AbortController();
      batchAbortRef.current = controller;
      setBatchProgress({ done: 0, total: surahNumbers.length, currentName: '', label });

      const res = await downloadReciterSurahsBatch(
        reciter,
        surahNumbers,
        (done, total, currentName) => {
          setBatchProgress({ done, total, currentName, label });
        },
        controller.signal
      );

      batchAbortRef.current = null;
      setBatchProgress(null);
      await refreshCachedSurahs();

      if (controller.signal.aborted) {
        showToast(`Download paused (${res.downloaded} new saved offline)`);
      } else {
        showToast(
          `${label}: ${res.downloaded} saved, ${res.skipped} already offline${
            res.failed ? `, ${res.failed} failed` : ''
          }`
        );
      }
    },
    [batchProgress, reciter, refreshCachedSurahs, showToast]
  );

  const cancelBatch = useCallback(() => {
    batchAbortRef.current?.abort();
  }, []);

  // OS / lock-screen / headset controls via Media Session API
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const artworkUrl = currentTrack.coverUrl || getCategoryCoverUrl(currentTrack.category);
      navigator.mediaSession.metadata = new MediaMetadata({
        title: ayahPlaybackActive
          ? `${currentTrack.title} · Ayah ${selectedAyah}`
          : currentTrack.title,
        artist: currentTrack.speaker,
        album: `UMMAH CONNECT · ${currentTrack.category}`,
        artwork: artworkUrl
          ? [{ src: artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
          : undefined,
      });
      navigator.mediaSession.setActionHandler('play', () => {
        audioRef.current?.play().then(() => setPlaying(true)).catch(() => null);
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        audioRef.current?.pause();
        setPlaying(false);
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => prevSurah());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextSurah());
      navigator.mediaSession.setActionHandler('seekbackward', () => seekBy(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => seekBy(10));
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seek(details.seekTime);
      });
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      if (
        'setPositionState' in navigator.mediaSession &&
        Number.isFinite(duration) &&
        duration > 0
      ) {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: speed,
          position: Math.max(0, Math.min(duration, progress)),
        });
      }
    } catch {
      // Ignore browsers with partial Media Session support
    }
  }, [
    ayahPlaybackActive,
    currentTrack,
    duration,
    nextSurah,
    playing,
    prevSurah,
    progress,
    seek,
    seekBy,
    selectedAyah,
    speed,
  ]);

  const handleTrackEnded = () => {
    // Handle Ayah-level memorisation/revision repeats first
    if (ayahPlaybackActive) {
      if (ayahRepeatTarget === 0 || ayahRepeatCurrent < ayahRepeatTarget) {
        setAyahRepeatCurrent((c) => c + 1);
        const el = audioRef.current;
        if (el) {
          el.currentTime = 0;
          void el.play().catch(() => setPlaying(false));
        }
        return;
      }
      const maxAyah = SURAHS.find((s) => s.number === surahNumber)?.ayahs ?? 7;
      if (selectedAyah < maxAyah) {
        setAyahRepeatCurrent(1);
        shouldPlayOnLoadRef.current = true;
        setSelectedAyah((a) => a + 1);
        return;
      }
      setAyahPlaybackActive(false);
      if (sleepMode === 'end_of_surah') {
        setSleepModeState('off');
        setPlaying(false);
        showToast('Sleep timer stopped at end of Surah');
        return;
      }
    }

    // Check sleep timer end-of-* triggers
    if (sleepMode === 'end_of_track' || sleepMode === 'end_of_surah') {
      setSleepModeState('off');
      setPlaying(false);
      showToast(
        sleepMode === 'end_of_surah'
          ? 'Sleep timer stopped at end of Surah'
          : 'Sleep timer stopped at end of track'
      );
      return;
    }

    if (repeatMode === 'one') {
      // Browser loop handles Repeat One automatically
      return;
    }

    // Check if queue finished while sleepMode === 'end_of_playlist'
    if (queue.length > 0) {
      const idx = queue.findIndex((q) => q.id === currentTrack.id);
      if (shuffle && queue.length > 1) {
        let rand = Math.floor(Math.random() * queue.length);
        if (rand === idx) rand = (rand + 1) % queue.length;
        playTrack(queue[rand], true);
        return;
      }
      if (idx >= 0 && idx < queue.length - 1) {
        playTrack(queue[idx + 1], true);
        return;
      }
      if (idx === queue.length - 1) {
        if (sleepMode === 'end_of_playlist') {
          setSleepModeState('off');
          setPlaying(false);
          showToast('Sleep timer stopped at end of playlist');
          return;
        }
        if (repeatMode === 'all') {
          playTrack(queue[0], true);
          return;
        }
        // If a finite non-Qur'an queue finished with Repeat Off, stop cleanly
        if (!currentTrack.surahNumber) {
          setPlaying(false);
          return;
        }
      }
    }

    // Automatically advance and play the next Surah (1 -> 2 -> ... -> 114)
    // Repeat All wraps 114 -> 1; Repeat Off stops cleanly after Surah 114.
    const baseSurah = currentTrack.surahNumber ?? surahNumber;
    const isLastSurah = baseSurah >= 114;

    if (repeatMode === 'all' || shuffle || !isLastSurah) {
      shouldPlayOnLoadRef.current = true;
      const nextNum = shuffle
        ? Math.max(1, Math.min(114, Math.floor(Math.random() * 114) + 1))
        : isLastSurah
          ? 1
          : baseSurah + 1;
      setSurahNumberState(nextNum);
      setActiveTrack(buildSurahAudioTrack(reciter, nextNum));
      setHasActivated(true);
      setMiniBarVisible(true);
    } else {
      setPlaying(false);
    }
  };

  return (
    <AudioPlayerContext.Provider
      value={{
        reciterId,
        setReciterId,
        reciter,
        allReciters,
        customReciters,
        surahNumber,
        setSurahNumber,
        surah,
        audioUrl: activeAudioUrl,
        playing,
        repeat,
        setRepeat,
        repeatMode,
        setRepeatMode,
        cycleRepeatMode,
        shuffle,
        toggleShuffle,
        volume,
        muted,
        setVolume,
        toggleMute,
        speed,
        setSpeed,
        quality,
        setQuality,
        progress,
        duration,
        buffering,
        networkStatus,
        sleepMinutes,
        setSleepMinutes,
        sleepMode,
        sleepRemainingSeconds,
        setSleepTimerMode,
        cancelSleepTimer,
        hasActivated,
        miniBarVisible,
        fullScreenOpen,
        setFullScreenOpen,
        isCurrentOffline,
        playingFromOffline,
        cachedSurahs,
        cachedTrackUrls,
        downloadingSurah,
        batchProgress,
        downloadTasks,
        storageEstimate,
        refreshStorageInfo,
        currentTrack,
        playTrack,
        queue,
        addToQueue,
        playNextInQueue,
        removeFromQueue,
        reorderQueue,
        clearQueue,
        saveQueueAsPlaylist,
        catalogTracks,
        refreshCatalog,
        recentlyPlayed,
        mostPlayed,
        resumeSession,
        resumeLastSession,
        dismissResumeSession,
        favoriteTrackIds,
        toggleFavoriteTrack,
        isFavoriteTrack,
        playlists,
        createPlaylist,
        renamePlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        reorderPlaylistTracks,
        playPlaylist,
        downloadPlaylist,
        quranStudyMode,
        setQuranStudyMode,
        ayahPlaybackActive,
        selectedAyah,
        ayahRepeatTarget,
        setAyahRepeatTarget,
        ayahRepeatCurrent,
        startAyahPlayback,
        stopAyahPlayback,
        stepAyah,
        togglePlay,
        prevSurah,
        nextSurah,
        seek,
        seekBy,
        dismissMiniPlayer,
        showMiniPlayer,
        downloadSurah,
        removeSurahOffline,
        downloadBatch,
        cancelBatch,
        downloadTrackOffline,
        pauseTrackDownload,
        resumeTrackDownload,
        cancelTrackDownload,
        removeTrackOffline,
        refreshCachedSurahs,
      }}
    >
      {/* Single persistent root <audio> element stays alive across all routes for background playback */}
      <audio
        ref={audioRef}
        src={playbackSrc || undefined}
        loop={repeatMode === 'one' && !ayahPlaybackActive}
        preload="none"
        onPlay={() => {
          setPlaying(true);
          setBuffering(false);
          setHasActivated(true);
          setMiniBarVisible(true);
        }}
        onPause={() => {
          setPlaying(false);
          const el = audioRef.current;
          if (el && el.currentTime > 2) {
            persistResumeSnapshot(currentTrack, el.currentTime, el.duration);
          }
        }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onTimeUpdate={(e) => {
          const cur = e.currentTarget.currentTime;
          setProgress(cur);
          if (Math.abs(cur - lastSavedPosRef.current) >= 8) {
            lastSavedPosRef.current = cur;
            persistResumeSnapshot(currentTrack, cur, e.currentTarget.duration);
          }
        }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={handleTrackEnded}
        onError={() => {
          setPlaying(false);
          setBuffering(false);
          if (!navigator.onLine) {
            setNetworkStatus('offline');
            showToast(
              isCurrentOffline
                ? 'Switching to offline saved copy…'
                : 'Offline — download this audio first while online.'
            );
          } else {
            showToast('Audio stream temporarily unavailable — try another quality or reciter.');
          }
        }}
      />
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) throw new Error('useAudioPlayer must be used inside AudioPlayerProvider');
  return ctx;
}
