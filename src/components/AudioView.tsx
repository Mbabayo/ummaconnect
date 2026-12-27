import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  Gauge,
  HardDrive,
  Headphones,
  Heart,
  Library,
  Link2,
  ListMusic,
  ListPlus,
  Loader2,
  Maximize2,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  useAudioPlayer,
  type QuranStudyMode,
  type RepeatMode,
} from '../context/AudioPlayerContext';
import {
  AUDIO_ARTWORK,
  AUDIO_CATEGORIES,
  AUDIO_QUALITY_OPTIONS,
  buildSurahAudioTrack,
  formatAudioTime,
  getCountryFlag,
  PLAYBACK_SPEEDS,
  SLEEP_PRESETS,
  type AudioCategory,
  type AudioTrack,
  type SleepTimerMode,
} from '../data/audioCatalog';
import {
  fetchSurahWithTranslations,
  getInstantSurahVerses,
  SURAHS,
  type QuranVerse,
} from '../data/quranMeta';
import {
  ALL_SURAHS_PACK,
  ESSENTIAL_SURAHS_PACK,
  formatBytes,
  SHORT_SURAHS_PACK,
} from '../lib/offlineMedia';
import {
  AudioArtwork,
  AudioEqualizer,
  CountryFlagLine,
  ReciterMedallion,
} from './audio/AudioPlayerArtwork';
import { AudioQueueSheet } from './audio/AudioQueueSheet';

type MainAudioTab = 'now' | 'discovery' | 'library';
type DetailTab = 'about' | 'playlist' | 'download' | 'share';
type LibrarySubTab = 'favorites' | 'playlists' | 'offline';

const AYAH_REPEAT_OPTIONS = [
  { label: '1×', value: 1 },
  { label: '2×', value: 2 },
  { label: '3×', value: 3 },
  { label: '5×', value: 5 },
  { label: '7×', value: 7 },
  { label: '10×', value: 10 },
  { label: 'Loop ∞', value: 0 },
];

export function AudioView() {
  const { showToast, setRoute } = useApp();
  const {
    reciterId,
    setReciterId,
    reciter,
    allReciters,
    surahNumber,
    setSurahNumber,
    surah,
    playing,
    repeatMode,
    setRepeatMode,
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
    sleepMode,
    sleepRemainingSeconds,
    setSleepTimerMode,
    cancelSleepTimer,
    setFullScreenOpen,
    showMiniPlayer,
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
    catalogTracks,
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
    downloadSurah,
    removeSurahOffline,
    downloadBatch,
    cancelBatch,
    downloadTrackOffline,
    pauseTrackDownload,
    resumeTrackDownload,
    cancelTrackDownload,
    removeTrackOffline,
  } = useAudioPlayer();

  // Top navigation & drawer states
  const [mainTab, setMainTab] = useState<MainAudioTab>('now');
  const [detailTab, setDetailTab] = useState<DetailTab>('about');
  const [libTab, setLibTab] = useState<LibrarySubTab>('favorites');
  const [queueOpen, setQueueOpen] = useState(false);

  // Secondary inline control panel toggle (speed | sleep | quality)
  const [openToolPanel, setOpenToolPanel] = useState<'none' | 'speed' | 'sleep' | 'quality'>('none');
  const [customSleepInput, setCustomSleepInput] = useState('25');

  // Top searchable dropdown drawers (Reciters & Surahs)
  const [reciterDrawerOpen, setReciterDrawerOpen] = useState(false);
  const [surahDrawerOpen, setSurahDrawerOpen] = useState(false);
  const [reciterQuery, setReciterQuery] = useState('');
  const [surahQuery, setSurahQuery] = useState('');
  const drawerContainerRef = useRef<HTMLDivElement>(null);

  // Discovery search & category filter
  const [discoveryQuery, setDiscoveryQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | AudioCategory>('All');
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<AudioTrack | null>(null);

  // Library / Playlist management
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [expandedPlaylistId, setExpandedPlaylistId] = useState<string | null>(null);
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editingPlaylistName, setEditingPlaylistName] = useState('');

  // Qur'an Memorisation / Revision Ayah Picker & Synced Verses
  const [studyAyahInput, setStudyAyahInput] = useState(1);
  const [surahVerses, setSurahVerses] = useState<QuranVerse[]>([]);
  const [versesLoading, setVersesLoading] = useState(false);

  useEffect(() => {
    setStudyAyahInput(selectedAyah);
  }, [selectedAyah]);

  // Close top dropdown drawers on outside click or Escape
  useEffect(() => {
    if (!reciterDrawerOpen && !surahDrawerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (drawerContainerRef.current && !drawerContainerRef.current.contains(e.target as Node)) {
        setReciterDrawerOpen(false);
        setSurahDrawerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setReciterDrawerOpen(false);
        setSurahDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [reciterDrawerOpen, surahDrawerOpen]);

  // Refresh storage stats when opening offline downloads
  useEffect(() => {
    if (mainTab === 'library' && libTab === 'offline') {
      void refreshStorageInfo();
    }
  }, [mainTab, libTab, refreshStorageInfo]);

  // Fetch synced verses when viewing a Qur'an Surah in Memorise / Revision mode
  const activeSurahNum = currentTrack.surahNumber ?? surahNumber;
  const activeSurahMeta = useMemo(
    () => SURAHS.find((s) => s.number === activeSurahNum) ?? surah,
    [activeSurahNum, surah]
  );

  useEffect(() => {
    if (quranStudyMode === 'listen' && !ayahPlaybackActive) return;
    const instant = getInstantSurahVerses(activeSurahNum);
    if (instant && instant.length > 0) {
      setSurahVerses(instant);
      return;
    }
    let cancelled = false;
    setVersesLoading(true);
    fetchSurahWithTranslations(activeSurahNum)
      .then((res) => {
        if (!cancelled) setSurahVerses(res.verses);
      })
      .catch(() => {
        if (!cancelled) setSurahVerses([]);
      })
      .finally(() => {
        if (!cancelled) setVersesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSurahNum, quranStudyMode, ayahPlaybackActive]);

  const syncedVerse = useMemo(
    () => surahVerses.find((v) => v.numberInSurah === selectedAyah) ?? null,
    [surahVerses, selectedAyah]
  );

  const filteredReciters = useMemo(() => {
    const q = reciterQuery.trim().toLowerCase();
    if (!q) return allReciters;
    return allReciters.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.arabicName.includes(reciterQuery.trim()) ||
        r.country.toLowerCase().includes(q) ||
        r.style.toLowerCase().includes(q)
    );
  }, [allReciters, reciterQuery]);

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return SURAHS;
    return SURAHS.filter(
      (s) =>
        String(s.number).includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.english.toLowerCase().includes(q) ||
        s.hausa.toLowerCase().includes(q) ||
        s.arabic.includes(surahQuery.trim())
    );
  }, [surahQuery]);

  const filteredCatalog = useMemo(() => {
    const q = discoveryQuery.trim().toLowerCase();
    return catalogTracks.filter((t) => {
      if (activeCategory !== 'All' && t.category !== activeCategory) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.arabicTitle || '').includes(discoveryQuery.trim()) ||
        t.speaker.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.country.toLowerCase().includes(q)
      );
    });
  }, [catalogTracks, activeCategory, discoveryQuery]);

  const recentlyAddedTracks = useMemo(() => {
    const customFirst = [...catalogTracks.filter((t) => t.isCustom)];
    const curated = catalogTracks.filter((t) => !t.isCustom);
    return [...customFirst, ...curated].slice(0, 6);
  }, [catalogTracks]);

  const favoriteTracks = useMemo(() => {
    const map = new Map<string, AudioTrack>();
    for (const t of [...catalogTracks, ...recentlyPlayed, ...mostPlayed, currentTrack]) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    for (const pl of playlists) {
      for (const t of pl.tracks) {
        if (!map.has(t.id)) map.set(t.id, t);
      }
    }
    return favoriteTrackIds
      .map((id) => {
        const hit = map.get(id);
        if (hit) return hit;
        if (id.startsWith('quran:')) {
          const [, rId, sNumRaw] = id.split(':');
          const rObj = allReciters.find((r) => r.id === rId) ?? reciter;
          const sNum = Number(sNumRaw) || 1;
          return buildSurahAudioTrack(rObj, sNum);
        }
        return null;
      })
      .filter((x): x is AudioTrack => Boolean(x));
  }, [favoriteTrackIds, catalogTracks, recentlyPlayed, mostPlayed, currentTrack, playlists, allReciters, reciter]);

  const offlineCatalogTracks = useMemo(() => {
    const urlSet = new Set(cachedTrackUrls);
    const items: AudioTrack[] = [];
    const seen = new Set<string>();
    for (const t of [...catalogTracks, ...recentlyPlayed, ...favoriteTracks]) {
      if (urlSet.has(t.audioUrl) && !seen.has(t.id)) {
        seen.add(t.id);
        items.push(t);
      }
    }
    for (const sNum of cachedSurahs) {
      const built = buildSurahAudioTrack(reciter, sNum);
      if (!seen.has(built.id)) {
        seen.add(built.id);
        items.push(built);
      }
    }
    return items;
  }, [cachedTrackUrls, catalogTracks, recentlyPlayed, favoriteTracks, cachedSurahs, reciter]);

  const activeDownloadList = useMemo(
    () => Object.values(downloadTasks),
    [downloadTasks]
  );

  const effectiveDuration = duration > 0 ? duration : currentTrack.durationSeconds ?? 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (progress / effectiveDuration) * 100) : 0;
  const currentTask = downloadTasks[currentTrack.id];
  const currentFav = isFavoriteTrack(currentTrack.id);
  const currentIsCached =
    isCurrentOffline || cachedTrackUrls.includes(currentTrack.audioUrl);

  const sleepLabel =
    sleepMode === 'countdown' && sleepRemainingSeconds > 0
      ? formatAudioTime(sleepRemainingSeconds)
      : sleepMode === 'end_of_track'
      ? 'End Track'
      : sleepMode === 'end_of_surah'
      ? 'End Surah'
      : sleepMode === 'end_of_playlist'
      ? 'End List'
      : 'Sleep Timer';

  const handleShare = async (mode: 'native' | 'link' | 'info') => {
    const shareTitle = `${currentTrack.title} — ${currentTrack.speaker}`;
    const shareText = `${currentTrack.title}${
      currentTrack.arabicTitle ? ` (${currentTrack.arabicTitle})` : ''
    } by ${currentTrack.speaker} (${currentTrack.country}) · ${currentTrack.category} on UMMAH CONNECT\n${currentTrack.audioUrl}`;

    if (mode === 'link') {
      try {
        await navigator.clipboard.writeText(currentTrack.audioUrl);
        showToast('Audio link copied to clipboard.');
      } catch {
        showToast('Unable to copy link in this browser.');
      }
      return;
    }

    if (mode === 'info') {
      try {
        await navigator.clipboard.writeText(shareText);
        showToast('Audio title & reciter info copied.');
      } catch {
        showToast('Unable to copy details.');
      }
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: currentTrack.audioUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('Share details copied to clipboard.');
    } catch {
      showToast('Sharing is unavailable right now.');
    }
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    const pl = createPlaylist(trimmed);
    setNewPlaylistName('');
    setExpandedPlaylistId(pl.id);
  };

  const handleSaveRename = (playlistId: string) => {
    const trimmed = editingPlaylistName.trim();
    if (trimmed) renamePlaylist(playlistId, trimmed);
    setEditingPlaylistId(null);
    setEditingPlaylistName('');
  };

  const handleApplyCustomSleep = () => {
    const mins = Math.max(1, Math.min(240, Math.round(Number(customSleepInput) || 15)));
    setSleepTimerMode('countdown', mins);
    setOpenToolPanel('none');
  };

  const handleDownloadCurrent = () => {
    if (currentIsCached && currentTrack.surahNumber && currentTrack.reciterId === reciterId) {
      void removeSurahOffline(currentTrack.surahNumber);
    } else if (currentIsCached) {
      void removeTrackOffline(currentTrack);
    } else {
      void downloadTrackOffline(currentTrack);
    }
  };

  const handleQuickAddPlaylist = (plId: string) => {
    addTrackToPlaylist(plId, currentTrack);
  };

  const repeatOptions: { mode: RepeatMode; label: string; icon: React.ReactNode }[] = [
    { mode: 'off', label: 'Off', icon: <Repeat className="w-3.5 h-3.5" /> },
    { mode: 'all', label: 'Repeat All', icon: <Repeat className="w-3.5 h-3.5" /> },
    { mode: 'one', label: 'Repeat One', icon: <Repeat1 className="w-3.5 h-3.5" /> },
  ];

  const storagePct =
    storageEstimate.quotaBytes > 0
      ? Math.min(100, (storageEstimate.usedBytes / storageEstimate.quotaBytes) * 100)
      : 0;

  return (
    <div className="uc-audio-navy-shell rounded-3xl overflow-hidden border border-[#FACC15]/25 shadow-2xl text-white">
      {/* Subtle Islamic geometric overlay + Header */}
      <div className="relative px-4 sm:px-6 pt-5 pb-4 border-b border-white/10">
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none islamic-tile-pattern"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0B5D3B] to-[#05291E] border border-[#FACC15]/60 flex items-center justify-center shrink-0 shadow-md">
                <Headphones className="w-5 h-5 text-[#FACC15]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-wide flex items-center gap-2">
                  <span>UMMAH</span>
                  <span className="text-[#FACC15]">AUDIO</span>
                </h1>
                <p className="text-[11px] sm:text-xs text-emerald-200/80 truncate">
                  Qur&apos;an, Lectures, Adhkar, Ruqyah &amp; Offline Listening
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {networkStatus !== 'online' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[11px] font-bold">
                  <WifiOff className="w-3.5 h-3.5" />
                  {networkStatus === 'reconnecting' ? 'Reconnecting…' : 'Offline Mode'}
                </span>
              )}
              <button
                type="button"
                onClick={() => setQueueOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold cursor-pointer transition-colors"
                aria-label="Open audio queue"
              >
                <ListMusic className="w-4 h-4 text-[#22C55E]" />
                <span className="tabular-nums">Queue ({queue.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setFullScreenOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B5D3B] hover:bg-[#0E7449] border border-[#22C55E]/40 text-xs font-semibold cursor-pointer transition-colors"
                aria-label="Expand full-screen player"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#FACC15]" />
                <span className="hidden sm:inline">Full Screen</span>
              </button>
            </div>
          </div>

          {/* 3 Main Audio Section Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#020B1A]/80 p-1 rounded-2xl border border-white/10">
            {[
              { id: 'now' as MainAudioTab, label: 'Now Playing', icon: Headphones },
              { id: 'discovery' as MainAudioTab, label: 'Discovery', icon: Compass },
              { id: 'library' as MainAudioTab, label: 'Library', icon: Library },
            ].map((t) => {
              const Icon = t.icon;
              const active = mainTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMainTab(t.id)}
                  className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0B5D3B] text-white shadow-md border border-[#22C55E]/50'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#FACC15]' : ''}`} />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {/* CONTINUE LISTENING BANNER */}
        {resumeSession && (
          <div className="rounded-2xl bg-gradient-to-r from-[#0B5D3B]/60 via-[#07263A]/90 to-[#0B5D3B]/40 border border-[#FACC15]/50 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <AudioArtwork
                src={resumeSession.track.coverUrl}
                category={resumeSession.track.category}
                alt={resumeSession.track.title}
                className="w-12 h-12 shrink-0 border border-[#FACC15]/40"
                rounded="rounded-xl"
              />
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#FACC15]">
                  Continue Listening
                </div>
                <div className="text-sm font-bold truncate">{resumeSession.track.title}</div>
                <div className="text-xs text-slate-300 truncate tabular-nums">
                  {resumeSession.track.speaker} · Stopped at{' '}
                  {formatAudioTime(resumeSession.position)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={resumeLastSession}
                className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#051226] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Resume
              </button>
              <button
                type="button"
                onClick={dismissResumeSession}
                aria-label="Dismiss continue listening"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================== NOW PLAYING VIEW ================== */}
        {mainTab === 'now' && (
          <div className="space-y-5">
            {/* PRESERVED TOP SEARCHABLE DROPDOWN DRAWERS FOR RECITERS & SURAHS */}
            <div
              ref={drawerContainerRef}
              className="grid grid-cols-1 md:grid-cols-2 gap-3 relative z-20"
            >
              {/* Reciters Drawer */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setReciterDrawerOpen((v) => !v);
                    setSurahDrawerOpen(false);
                  }}
                  aria-expanded={reciterDrawerOpen}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border transition-all cursor-pointer text-left ${
                    reciterDrawerOpen
                      ? 'bg-[#0C2C4A] border-[#FACC15] shadow-lg'
                      : 'bg-[#0A203A]/90 border-white/15 hover:border-[#22C55E]/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ReciterMedallion
                      name={reciter.name}
                      initials={reciter.initials}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#22C55E]">
                        Reciter ({allReciters.length})
                      </div>
                      <div className="text-xs sm:text-sm font-bold truncate">
                        {reciter.name}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#FACC15] shrink-0 transition-transform ${
                      reciterDrawerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {reciterDrawerOpen && (
                  <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-[#071A32] border border-[#FACC15]/50 shadow-2xl overflow-hidden z-30">
                    <div className="p-2.5 border-b border-white/10">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={reciterQuery}
                          onChange={(e) => setReciterQuery(e.target.value)}
                          placeholder="Search reciter, Arabic name, country..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#020B1A] border border-white/15 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#22C55E]"
                          autoFocus
                        />
                      </div>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                      {filteredReciters.length === 0 ? (
                        <div className="p-4 text-xs text-slate-400 text-center">
                          No reciters match &ldquo;{reciterQuery}&rdquo;.
                        </div>
                      ) : (
                        filteredReciters.map((r) => {
                          const active = r.id === reciterId;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setReciterId(r.id, true);
                                setReciterDrawerOpen(false);
                                setReciterQuery('');
                              }}
                              className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                active ? 'bg-[#0B5D3B]/60' : 'hover:bg-white/5'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ReciterMedallion name={r.name} initials={r.initials} size="sm" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate">{r.name}</div>
                                  <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                                    <span>{getCountryFlag(r.country)}</span>
                                    <span className="truncate">{r.country}</span>
                                    <span>·</span>
                                    <span>{r.style}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-arabic text-xs text-[#FDE68A] hidden sm:inline">
                                  {r.arabicName}
                                </span>
                                {active && <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Surahs Drawer (All 114) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setSurahDrawerOpen((v) => !v);
                    setReciterDrawerOpen(false);
                  }}
                  aria-expanded={surahDrawerOpen}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border transition-all cursor-pointer text-left ${
                    surahDrawerOpen
                      ? 'bg-[#0C2C4A] border-[#FACC15] shadow-lg'
                      : 'bg-[#0A203A]/90 border-white/15 hover:border-[#22C55E]/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#0B5D3B]/70 border border-[#FACC15]/50 flex items-center justify-center text-xs font-extrabold text-[#FACC15] tabular-nums shrink-0">
                      {surahNumber}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#22C55E]">
                        Qur&apos;an Surah (114)
                      </div>
                      <div className="text-xs sm:text-sm font-bold truncate flex items-center gap-2">
                        <span>{surah.name}</span>
                        <span className="font-arabic text-[#FDE68A] font-normal">
                          {surah.arabic}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#FACC15] shrink-0 transition-transform ${
                      surahDrawerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {surahDrawerOpen && (
                  <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-[#071A32] border border-[#FACC15]/50 shadow-2xl overflow-hidden z-30">
                    <div className="p-2.5 border-b border-white/10">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={surahQuery}
                          onChange={(e) => setSurahQuery(e.target.value)}
                          placeholder="Search Surah number, English, Arabic, Hausa..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#020B1A] border border-white/15 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#22C55E]"
                          autoFocus
                        />
                      </div>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                      {filteredSurahs.length === 0 ? (
                        <div className="p-4 text-xs text-slate-400 text-center">
                          No Surahs match &ldquo;{surahQuery}&rdquo;.
                        </div>
                      ) : (
                        filteredSurahs.map((s) => {
                          const active = s.number === surahNumber && Boolean(currentTrack.surahNumber);
                          const isSaved = cachedSurahs.includes(s.number);
                          return (
                            <button
                              key={s.number}
                              type="button"
                              onClick={() => {
                                setSurahNumber(s.number, true);
                                setSurahDrawerOpen(false);
                                setSurahQuery('');
                              }}
                              className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                active ? 'bg-[#0B5D3B]/60' : 'hover:bg-white/5'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-white/10 text-[11px] font-bold flex items-center justify-center tabular-nums text-[#FACC15] shrink-0">
                                  {s.number}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate flex items-center gap-1.5">
                                    <span>{s.name}</span>
                                    {isSaved && (
                                      <CheckCircle2
                                        className="w-3.5 h-3.5 text-[#22C55E] shrink-0"
                                        aria-label="Saved offline"
                                      />
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-300 truncate">
                                    {s.english} · {s.type} · {s.ayahs} Ayahs
                                  </div>
                                </div>
                              </div>
                              <span className="font-arabic text-base text-[#FDE68A] shrink-0">
                                {s.arabic}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* HERO NOW PLAYING CARD (Screenshot-Inspired Split Layout) */}
            <div className="uc-audio-card rounded-3xl p-4 sm:p-6 space-y-5 relative overflow-hidden">
              <div
                className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#22C55E]/10 blur-3xl pointer-events-none"
                aria-hidden="true"
              />
              <div
                className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-[#FACC15]/8 blur-3xl pointer-events-none"
                aria-hidden="true"
              />

              <div className="relative grid grid-cols-1 sm:grid-cols-[200px_1fr] lg:grid-cols-[230px_1fr] gap-5 items-center">
                {/* Artwork */}
                <div className="relative mx-auto sm:mx-0 w-48 sm:w-full">
                  <div className="p-1.5 rounded-3xl bg-gradient-to-br from-[#FACC15]/55 via-[#0B5D3B]/60 to-[#06243D] shadow-2xl">
                    <AudioArtwork
                      src={currentTrack.coverUrl}
                      category={currentTrack.category}
                      alt={currentTrack.title}
                      spin={currentTrack.category !== "Qur'an Recitation"}
                      playing={playing}
                      rounded={
                        currentTrack.category === "Qur'an Recitation"
                          ? 'rounded-[20px]'
                          : 'rounded-full'
                      }
                      className="w-full aspect-square object-cover"
                    />
                  </div>
                  {playing && (
                    <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#051226]/85 border border-[#22C55E]/50 flex items-center gap-1.5 backdrop-blur-sm">
                      <AudioEqualizer playing={playing} bars={4} />
                      <span className="text-[10px] font-bold text-[#22C55E]">LIVE</span>
                    </div>
                  )}
                </div>

                {/* Metadata */}
                <div className="min-w-0 space-y-3 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B5D3B] border border-[#22C55E]/50 text-xs font-bold text-white">
                      <BookOpen className="w-3.5 h-3.5 text-[#FACC15]" />
                      {currentTrack.category}
                    </span>
                    {currentIsCached && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#22C55E]/20 border border-[#22C55E]/40 text-[11px] font-bold text-emerald-200">
                        <CheckCircle2 className="w-3 h-3" />
                        {playingFromOffline ? 'Playing Offline' : 'Saved Offline'}
                      </span>
                    )}
                    {ayahPlaybackActive && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FACC15]/20 border border-[#FACC15]/50 text-[11px] font-bold text-[#FDE68A] tabular-nums">
                        Ayah {selectedAyah}
                        {ayahRepeatTarget === 0
                          ? ` · Loop`
                          : ayahRepeatTarget > 1
                          ? ` · Rep ${ayahRepeatCurrent}/${ayahRepeatTarget}`
                          : ''}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
                      {currentTrack.title}
                    </h2>
                    {currentTrack.arabicTitle && (
                      <p
                        className="font-arabic text-3xl sm:text-4xl text-[#FACC15] leading-snug mt-1"
                        dir="rtl"
                      >
                        {currentTrack.arabicTitle}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-center sm:justify-start gap-3 pt-1">
                    <ReciterMedallion
                      name={currentTrack.speaker}
                      photoUrl={currentTrack.speakerPhotoUrl}
                      initials={
                        currentTrack.reciterId === reciter.id ? reciter.initials : undefined
                      }
                      size="md"
                    />
                    <div className="min-w-0 text-left">
                      <div className="text-sm sm:text-base font-bold flex items-center gap-1.5 truncate">
                        <span className="truncate">{currentTrack.speaker}</span>
                      </div>
                      <CountryFlagLine
                        country={currentTrack.country}
                        flag={currentTrack.countryFlag}
                        className="text-xs font-medium text-slate-300"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-2 pt-2 border-t border-white/10 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <FolderOpen className="w-4 h-4 text-[#FACC15]" />
                      {currentTrack.surahNumber
                        ? "Qur'an · 114 Surahs"
                        : currentTrack.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        showMiniPlayer();
                        if (!playing) void togglePlay();
                        showToast('Background playback enabled — navigate freely.');
                      }}
                      className="inline-flex items-center gap-1 text-[#22C55E] hover:underline font-semibold cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5" /> Play in Background
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Glowing Emerald Progress Scrubber */}
              <div className="relative space-y-2 pt-1">
                <div className="relative flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={effectiveDuration > 0 ? effectiveDuration : 1}
                    step={0.5}
                    value={Math.min(progress, effectiveDuration > 0 ? effectiveDuration : 1)}
                    onChange={(e) => seek(Number(e.target.value))}
                    aria-label="Audio playback position"
                    className="uc-audio-progress"
                    style={{
                      background: `linear-gradient(to right, #22C55E 0%, #4ADE80 ${pct}%, rgba(148,163,184,0.35) ${pct}%)`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs sm:text-sm font-bold tabular-nums text-white">
                  <span>{formatAudioTime(progress)}</span>
                  <span className="text-[11px] font-medium text-emerald-300">
                    {buffering ? 'Buffering stream…' : playing ? 'Playing' : 'Paused'}
                  </span>
                  <span>{formatAudioTime(effectiveDuration)}</span>
                </div>
              </div>

              {/* Primary Transport Controls Row */}
              <div className="flex items-center justify-between sm:justify-center gap-2 sm:gap-5 pt-1">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
                  className={`flex flex-col items-center gap-1 px-2.5 py-2 rounded-2xl transition-colors cursor-pointer ${
                    shuffle
                      ? 'bg-[#0B5D3B] text-[#FACC15] border border-[#22C55E]/50'
                      : 'bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10'
                  }`}
                >
                  <Shuffle className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-[10px] font-semibold">Shuffle</span>
                </button>

                <button
                  type="button"
                  onClick={prevSurah}
                  aria-label="Previous track"
                  className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white cursor-pointer"
                >
                  <SkipBack className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => seekBy(-10)}
                  aria-label="Seek backward 10 seconds"
                  className="flex flex-col items-center gap-0.5 px-2.5 py-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-[10px] font-bold tabular-nums">-10s</span>
                </button>

                <button
                  type="button"
                  onClick={() => void togglePlay()}
                  aria-label={playing ? 'Pause playback' : 'Play audio'}
                  className="uc-audio-play-glow w-16 h-16 sm:w-20 sm:h-20 rounded-full text-white flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
                >
                  {buffering && playing ? (
                    <Loader2 className="w-8 h-8 animate-spin" />
                  ) : playing ? (
                    <Pause className="w-8 h-8 sm:w-9 sm:h-9 fill-current" />
                  ) : (
                    <Play className="w-8 h-8 sm:w-9 sm:h-9 ml-1 fill-current" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => seekBy(10)}
                  aria-label="Seek forward 10 seconds"
                  className="flex flex-col items-center gap-0.5 px-2.5 py-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white cursor-pointer"
                >
                  <RotateCw className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-[10px] font-bold tabular-nums">+10s</span>
                </button>

                <button
                  type="button"
                  onClick={nextSurah}
                  aria-label="Next track"
                  className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white cursor-pointer"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>

              {/* Explicit Repeat Mode (Off / All / One) + On-Screen Volume Control */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2">
                {/* Repeat Segmented Control */}
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#041428]/90 border border-white/10">
                  <span className="text-[11px] font-bold text-slate-300 shrink-0 pl-1">
                    Repeat
                  </span>
                  <div className="grid grid-cols-3 gap-1 flex-1 max-w-[300px]">
                    {repeatOptions.map((opt) => {
                      const active = repeatMode === opt.mode;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          onClick={() => setRepeatMode(opt.mode)}
                          aria-pressed={active}
                          className={`py-1.5 px-2 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                            active
                              ? 'bg-[#0B5D3B] text-[#FACC15] border border-[#22C55E]/50 shadow-xs'
                              : 'text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {opt.icon}
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* On-Screen Volume Control */}
                <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#041428]/90 border border-white/10">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted || volume === 0 ? 'Unmute audio' : 'Mute audio'}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#FACC15] cursor-pointer shrink-0"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : volume < 0.5 ? (
                      <Volume1 className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVolume(Math.max(0, volume - 0.1))}
                    aria-label="Decrease volume"
                    className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={muted ? 0 : volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Master audio volume"
                    className="flex-1 accent-[#22C55E] cursor-pointer min-w-[60px]"
                  />
                  <button
                    type="button"
                    onClick={() => setVolume(Math.min(1, volume + 0.1))}
                    aria-label="Increase volume"
                    className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    +
                  </button>
                  <span className="text-xs font-bold tabular-nums text-emerald-200 w-10 text-right shrink-0">
                    {muted ? '0%' : `${Math.round(volume * 100)}%`}
                  </span>
                </div>
              </div>

              {/* Secondary Action Row (Screenshot Mirror: Favourite | Download | Speed | Sleep | Queue) */}
              <div className="grid grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => toggleFavoriteTrack(currentTrack)}
                  className={`py-2.5 px-1 rounded-2xl border flex flex-col items-center gap-1 text-[10px] sm:text-[11px] font-bold cursor-pointer transition-colors ${
                    currentFav
                      ? 'bg-[#FACC15]/15 border-[#FACC15]/60 text-[#FACC15]'
                      : 'bg-[#081C36] border-white/10 text-slate-200 hover:border-[#FACC15]/40'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${currentFav ? 'fill-current' : 'text-[#FACC15]'}`} />
                  <span className="truncate">Favourite</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCurrent}
                  className={`py-2.5 px-1 rounded-2xl border flex flex-col items-center gap-1 text-[10px] sm:text-[11px] font-bold cursor-pointer transition-colors ${
                    currentIsCached
                      ? 'bg-[#0B5D3B]/60 border-[#22C55E]/60 text-emerald-200'
                      : 'bg-[#081C36] border-white/10 text-slate-200 hover:border-[#22C55E]/40'
                  }`}
                >
                  {currentTask?.status === 'downloading' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#22C55E]" />
                  ) : currentIsCached ? (
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span className="truncate tabular-nums">
                    {currentTask?.status === 'downloading'
                      ? `${currentTask.percent}%`
                      : currentIsCached
                      ? 'Offline'
                      : 'Download'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setOpenToolPanel((p) => (p === 'speed' ? 'none' : 'speed'))}
                  className={`py-2.5 px-1 rounded-2xl border flex flex-col items-center gap-1 text-[10px] sm:text-[11px] font-bold cursor-pointer transition-colors ${
                    openToolPanel === 'speed' || speed !== 1
                      ? 'bg-[#0B5D3B]/50 border-[#22C55E]/60 text-white'
                      : 'bg-[#081C36] border-white/10 text-slate-200 hover:border-[#22C55E]/40'
                  }`}
                >
                  <Gauge className="w-4 h-4 text-[#22C55E]" />
                  <span className="truncate tabular-nums">{speed.toFixed(2).replace(/\.00$/, '.0')}×</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOpenToolPanel((p) => (p === 'sleep' ? 'none' : 'sleep'))}
                  className={`py-2.5 px-1 rounded-2xl border flex flex-col items-center gap-1 text-[10px] sm:text-[11px] font-bold cursor-pointer transition-colors ${
                    openToolPanel === 'sleep' || sleepMode !== 'off'
                      ? 'bg-[#FACC15]/15 border-[#FACC15]/60 text-[#FACC15]'
                      : 'bg-[#081C36] border-white/10 text-slate-200 hover:border-[#FACC15]/40'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span className="truncate tabular-nums">{sleepLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQueueOpen(true)}
                  className="py-2.5 px-1 rounded-2xl border bg-[#081C36] border-white/10 text-slate-200 hover:border-[#22C55E]/40 flex flex-col items-center gap-1 text-[10px] sm:text-[11px] font-bold cursor-pointer transition-colors"
                >
                  <ListMusic className="w-4 h-4 text-[#22C55E]" />
                  <span className="truncate">Queue</span>
                </button>
              </div>

              {/* Inline Speed / Sleep / Quality Drawers */}
              {openToolPanel === 'speed' && (
                <div className="rounded-2xl bg-[#041428] border border-[#22C55E]/40 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#FACC15]">Playback Speed (Saved automatically)</span>
                    <button
                      type="button"
                      onClick={() => setOpenToolPanel('none')}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {PLAYBACK_SPEEDS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setSpeed(s);
                          setOpenToolPanel('none');
                        }}
                        className={`py-2 rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                          speed === s
                            ? 'bg-[#22C55E] text-[#051226]'
                            : 'bg-white/10 hover:bg-white/15 text-white'
                        }`}
                      >
                        {s}×
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {openToolPanel === 'sleep' && (
                <div className="rounded-2xl bg-[#041428] border border-[#FACC15]/40 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#FACC15]">Advanced Sleep Timer</div>
                      {sleepMode !== 'off' && (
                        <div className="text-[11px] text-emerald-300 tabular-nums mt-0.5">
                          Active: {sleepLabel}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {sleepMode !== 'off' && (
                        <button
                          type="button"
                          onClick={cancelSleepTimer}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-bold cursor-pointer"
                        >
                          Cancel Timer
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setOpenToolPanel('none')}
                        className="text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {SLEEP_PRESETS.map((p) => (
                      <button
                        key={p.minutes}
                        type="button"
                        onClick={() => {
                          setSleepTimerMode('countdown', p.minutes);
                          setOpenToolPanel('none');
                        }}
                        className="py-1.5 rounded-xl bg-white/10 hover:bg-[#0B5D3B] text-[11px] font-bold cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { mode: 'end_of_track', label: 'Stop after current track' },
                        { mode: 'end_of_surah', label: 'Stop after current Surah' },
                        { mode: 'end_of_playlist', label: 'Stop after playlist' },
                      ] as { mode: SleepTimerMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => {
                          setSleepTimerMode(opt.mode);
                          setOpenToolPanel('none');
                        }}
                        className={`py-2 px-3 rounded-xl text-[11px] font-bold cursor-pointer border ${
                          sleepMode === opt.mode
                            ? 'bg-[#0B5D3B] border-[#FACC15] text-[#FACC15]'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={customSleepInput}
                      onChange={(e) => setCustomSleepInput(e.target.value)}
                      className="w-24 px-3 py-1.5 rounded-xl bg-[#020B1A] border border-white/15 text-xs tabular-nums text-white"
                      aria-label="Custom sleep timer minutes"
                    />
                    <span className="text-xs text-slate-300">minutes</span>
                    <button
                      type="button"
                      onClick={handleApplyCustomSleep}
                      className="px-3 py-1.5 rounded-xl bg-[#FACC15] text-[#051226] text-xs font-extrabold cursor-pointer"
                    >
                      Set Custom Timer
                    </button>
                  </div>
                </div>
              )}

              {/* Quality Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#FACC15]" /> Audio Quality:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {AUDIO_QUALITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.hint}
                      onClick={() => setQuality(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        quality === opt.id
                          ? 'bg-[#0B5D3B] text-[#FACC15] border border-[#22C55E]/50'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4-TAB DETAIL PANEL (Screenshot Mirror: About | Playlist | Download | Share) */}
            <div className="uc-audio-card rounded-3xl overflow-hidden">
              <div className="grid grid-cols-4 bg-[#030D1F]/80 border-b border-white/10">
                {(
                  [
                    { id: 'about', label: 'About', icon: BookOpen },
                    { id: 'playlist', label: 'Playlist', icon: ListPlus },
                    { id: 'download', label: 'Download', icon: Download },
                    { id: 'share', label: 'Share', icon: Share2 },
                  ] as { id: DetailTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
                ).map((t) => {
                  const Icon = t.icon;
                  const active = detailTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDetailTab(t.id)}
                      className={`py-3 px-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#0B5D3B] text-white border-b-2 border-[#FACC15]'
                          : 'text-slate-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {detailTab === 'about' && (
                <div className="relative overflow-hidden p-4 sm:p-5">
                  <img
                    src={AUDIO_ARTWORK.mosqueBanner}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
                  />
                  <div className="relative space-y-2.5">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#051226]/70 border border-[#FACC15]/40 flex items-center justify-center shrink-0">
                        <BookOpen className="w-5 h-5 text-[#FACC15]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-extrabold text-white">
                          {currentTrack.surahNumber
                            ? `Surah ${activeSurahMeta.name} (${activeSurahMeta.english})`
                            : currentTrack.title}
                        </h3>
                        <p className="text-xs text-amber-200/90 tabular-nums mt-0.5">
                          {currentTrack.surahNumber
                            ? `Total Ayahs: ${activeSurahMeta.ayahs} · Juz ${activeSurahMeta.juz} · ${activeSurahMeta.type} · Duration: ${formatAudioTime(effectiveDuration)}`
                            : `${currentTrack.category} · ${currentTrack.country} · Duration: ${formatAudioTime(effectiveDuration)}`}
                        </p>
                      </div>
                    </div>
                    {currentTrack.description && (
                      <p className="text-xs text-slate-100/90 leading-relaxed bg-[#030E20]/55 rounded-xl p-3 border border-white/10">
                        {currentTrack.description}
                      </p>
                    )}
                    <div className="text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
                      <span>Source: {currentTrack.sourceLabel || 'UMMAH CONNECT Audio Library'}</span>
                      <button
                        type="button"
                        onClick={() => setRoute('quran')}
                        className="text-[#FACC15] hover:underline font-bold cursor-pointer"
                      >
                        Open Full Qur&apos;an Mushaf →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {detailTab === 'playlist' && (
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#FACC15]">
                      Add &ldquo;{currentTrack.title}&rdquo; to a playlist
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        addToQueue(currentTrack);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#0B5D3B] hover:bg-[#0E7449] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ListPlus className="w-3.5 h-3.5" /> Add to Queue
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {playlists.map((pl) => {
                      const alreadyIn = pl.tracks.some((t) => t.id === currentTrack.id);
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => handleQuickAddPlaylist(pl.id)}
                          className="p-3 rounded-xl bg-[#041428] hover:bg-[#092442] border border-white/10 flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{pl.name}</div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {pl.tracks.length} tracks
                            </div>
                          </div>
                          {alreadyIn ? (
                            <Check className="w-4 h-4 text-[#22C55E] shrink-0" />
                          ) : (
                            <Plus className="w-4 h-4 text-[#FACC15] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <form onSubmit={handleCreatePlaylist} className="flex gap-2">
                    <input
                      type="text"
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      placeholder="New playlist name..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#020B1A] border border-white/15 text-xs text-white placeholder-slate-400"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#FACC15] text-[#051226] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FolderPlus className="w-3.5 h-3.5" /> Create
                    </button>
                  </form>
                </div>
              )}

              {detailTab === 'download' && (
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold">
                        {currentTrack.title} — Offline &amp; MP3
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {currentTrack.allowDownload === false
                          ? 'Offline/MP3 download restricted by content owner.'
                          : currentIsCached
                          ? 'Saved in your Offline Library for internet-free listening.'
                          : 'Download for offline listening or save MP3 directly.'}
                      </div>
                    </div>
                    {currentTrack.allowDownload !== false && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadCurrent}
                          disabled={downloadingSurah === currentTrack.surahNumber}
                          className="px-3.5 py-2 rounded-xl bg-[#0B5D3B] hover:bg-[#0E7449] border border-[#22C55E]/40 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {currentIsCached ? 'Remove Offline Copy' : 'Save Offline'}
                        </button>
                        <a
                          href={currentTrack.audioUrl}
                          download
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#051226] text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Download MP3
                        </a>
                      </div>
                    )}
                  </div>

                  {currentTask && currentTask.status === 'downloading' && (
                    <div className="rounded-xl bg-[#041428] border border-[#22C55E]/40 p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                        <span>Downloading… {currentTask.percent}%</span>
                        <span className="text-emerald-300">
                          {formatBytes(currentTask.speedBps)}/s
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#22C55E] transition-all"
                          style={{ width: `${currentTask.percent}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Batch Qur'an Packs */}
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#FACC15]">
                        Download Reciter Packs ({reciter.name})
                      </span>
                      <span className="text-[11px] text-emerald-300 tabular-nums">
                        {cachedSurahs.length}/114 cached
                      </span>
                    </div>
                    {batchProgress ? (
                      <div className="rounded-xl bg-[#041428] border border-[#FACC15]/40 p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold">{batchProgress.label}</span>
                          <button
                            type="button"
                            onClick={cancelBatch}
                            className="text-rose-300 hover:underline font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#22C55E]"
                            style={{
                              width: `${Math.round(
                                (batchProgress.done / Math.max(1, batchProgress.total)) * 100
                              )}%`,
                            }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-300 tabular-nums">
                          {batchProgress.done}/{batchProgress.total} · {batchProgress.currentName}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => void downloadBatch(ESSENTIAL_SURAHS_PACK, 'Essential 13 Surahs')}
                          className="py-2 px-3 rounded-xl bg-white/10 hover:bg-[#0B5D3B] text-xs font-bold cursor-pointer"
                        >
                          Essential ({ESSENTIAL_SURAHS_PACK.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => void downloadBatch(SHORT_SURAHS_PACK, 'Short Surahs (Juz Amma)')}
                          className="py-2 px-3 rounded-xl bg-white/10 hover:bg-[#0B5D3B] text-xs font-bold cursor-pointer"
                        >
                          Juz Amma ({SHORT_SURAHS_PACK.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => void downloadBatch(ALL_SURAHS_PACK, 'Complete Qur\'an (114)')}
                          className="py-2 px-3 rounded-xl bg-white/10 hover:bg-[#0B5D3B] text-xs font-bold cursor-pointer"
                        >
                          All 114 Surahs
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {detailTab === 'share' && (
                <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleShare('native')}
                    className="py-3 px-3 rounded-2xl bg-[#0B5D3B] hover:bg-[#0E7449] text-xs font-bold flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-[#FACC15]" /> Share Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare('link')}
                    className="py-3 px-3 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-bold flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <Link2 className="w-4 h-4 text-[#22C55E]" /> Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare('info')}
                    className="py-3 px-3 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-bold flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-sky-300" /> Copy Title &amp; Reciter
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavoriteTrack(currentTrack)}
                    className="py-3 px-3 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-bold flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        currentFav ? 'text-[#FACC15] fill-current' : 'text-[#FACC15]'
                      }`}
                    />
                    {currentFav ? 'Saved Favourite' : 'Save Favourite'}
                  </button>
                </div>
              )}
            </div>

            {/* QUR'AN MEMORISATION & REVISION AYAH SYNC PANEL */}
            {Boolean(currentTrack.surahNumber) && (
              <div className="uc-audio-card rounded-3xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold flex items-center gap-2 text-[#FACC15]">
                      <Sparkles className="w-4 h-4" />
                      Qur&apos;an Study, Memorisation &amp; Revision
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      Select any starting Ayah &amp; repetition count to recite and follow synchronized Arabic text.
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-[#020B1A] p-1 rounded-xl border border-white/10">
                    {(
                      [
                        { id: 'listen', label: 'Listen' },
                        { id: 'memorise', label: 'Memorise' },
                        { id: 'revision', label: 'Revision' },
                      ] as { id: QuranStudyMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setQuranStudyMode(m.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                          quranStudyMode === m.id
                            ? 'bg-[#0B5D3B] text-[#FACC15]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      Starting Ayah (1–{activeSurahMeta.ayahs})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={activeSurahMeta.ayahs}
                      value={studyAyahInput}
                      onChange={(e) =>
                        setStudyAyahInput(
                          Math.max(1, Math.min(activeSurahMeta.ayahs, Number(e.target.value) || 1))
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#020B1A] border border-white/15 text-xs tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      Ayah Repetition Count
                    </label>
                    <select
                      value={ayahRepeatTarget}
                      onChange={(e) => setAyahRepeatTarget(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#020B1A] border border-white/15 text-xs text-white"
                    >
                      {AYAH_REPEAT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end gap-2">
                    {ayahPlaybackActive ? (
                      <>
                        <button
                          type="button"
                          onClick={() => stepAyah(-1)}
                          aria-label="Previous Ayah"
                          className="p-2 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
                        >
                          <SkipBack className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={stopAyahPlayback}
                          className="flex-1 py-2 px-3 rounded-xl bg-rose-500/25 border border-rose-400/50 text-rose-200 text-xs font-bold cursor-pointer"
                        >
                          Stop Ayah Mode
                        </button>
                        <button
                          type="button"
                          onClick={() => stepAyah(1)}
                          aria-label="Next Ayah"
                          className="p-2 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
                        >
                          <SkipForward className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          startAyahPlayback(activeSurahMeta.number, studyAyahInput, ayahRepeatTarget)
                        }
                        className="w-full py-2 px-3 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#051226] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Start Surah {activeSurahMeta.number}:{studyAyahInput}
                      </button>
                    )}
                  </div>
                </div>

                {/* Synchronized Ayah Display */}
                {(quranStudyMode !== 'listen' || ayahPlaybackActive) && (
                  <div className="rounded-2xl bg-[#041428] border border-[#22C55E]/35 p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] text-emerald-300 font-bold">
                      <span className="tabular-nums">
                        {activeSurahMeta.name} · Ayah {selectedAyah} of {activeSurahMeta.ayahs}
                      </span>
                      {ayahPlaybackActive && (
                        <span className="text-[#FACC15] tabular-nums">
                          {ayahRepeatTarget === 0
                            ? 'Looping indefinitely'
                            : `Repetition ${ayahRepeatCurrent} / ${ayahRepeatTarget}`}
                        </span>
                      )}
                    </div>
                    {versesLoading ? (
                      <div className="text-xs text-slate-300 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[#22C55E]" /> Loading Ayah text…
                      </div>
                    ) : syncedVerse ? (
                      <>
                        <p
                          className="font-arabic text-2xl sm:text-3xl leading-loose text-right text-[#FDE68A]"
                          dir="rtl"
                        >
                          {syncedVerse.arabic}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed border-t border-white/10 pt-2">
                          {syncedVerse.english}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-300">
                        Start Ayah mode or open the Qur&apos;an reader to load Arabic text for this Surah.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================== AUDIO DISCOVERY VIEW ================== */}
        {mainTab === 'discovery' && (
          <div className="space-y-6">
            {/* Search & Category Filter */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={discoveryQuery}
                  onChange={(e) => setDiscoveryQuery(e.target.value)}
                  placeholder="Search by title, reciter, speaker, country, or category..."
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#041428] border border-white/15 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#22C55E]"
                />
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {(['All', ...AUDIO_CATEGORIES] as const).map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#0B5D3B] text-[#FACC15] border border-[#22C55E]/60'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Shelves when browsing All */}
            {activeCategory === 'All' && !discoveryQuery.trim() && (
              <div className="space-y-5">
                {recentlyPlayed.length > 0 && (
                  <section className="space-y-2.5">
                    <h3 className="text-sm font-extrabold text-[#FACC15]">Recently Played</h3>
                    <div className="flex gap-3 overflow-x-auto pb-1">
                      {recentlyPlayed.slice(0, 8).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            playTrack(t, true);
                            setMainTab('now');
                          }}
                          className="w-40 shrink-0 rounded-2xl uc-audio-card p-2.5 text-left hover:border-[#22C55E]/60 transition-colors cursor-pointer space-y-2"
                        >
                          <AudioArtwork
                            src={t.coverUrl}
                            category={t.category}
                            alt={t.title}
                            className="w-full aspect-square"
                            rounded="rounded-xl"
                          />
                          <div className="text-xs font-bold truncate">{t.title}</div>
                          <div className="text-[10px] text-slate-300 truncate">{t.speaker}</div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {mostPlayed.length > 0 && (
                  <section className="space-y-2.5">
                    <h3 className="text-sm font-extrabold text-[#22C55E]">Most Played</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {mostPlayed.slice(0, 6).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            playTrack(t, true);
                            setMainTab('now');
                          }}
                          className="p-2.5 rounded-2xl bg-[#041428] hover:bg-[#092442] border border-white/10 flex items-center gap-3 text-left cursor-pointer"
                        >
                          <AudioArtwork
                            src={t.coverUrl}
                            category={t.category}
                            alt={t.title}
                            className="w-12 h-12 shrink-0"
                            rounded="rounded-xl"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate">{t.title}</div>
                            <div className="text-[11px] text-slate-300 truncate">{t.speaker}</div>
                          </div>
                          <Play className="w-4 h-4 text-[#22C55E] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <section className="space-y-2.5">
                  <h3 className="text-sm font-extrabold text-white">Recently Added &amp; Recommended</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {recentlyAddedTracks.map((t) => (
                      <DiscoveryTrackCard
                        key={t.id}
                        track={t}
                        isActive={currentTrack.id === t.id}
                        playing={playing && currentTrack.id === t.id}
                        isFav={isFavoriteTrack(t.id)}
                        isOffline={cachedTrackUrls.includes(t.audioUrl)}
                        onPlay={() => {
                          playTrack(t, true);
                          setMainTab('now');
                        }}
                        onPlayNext={() => playNextInQueue(t)}
                        onQueue={() => addToQueue(t)}
                        onFav={() => toggleFavoriteTrack(t)}
                        onPlaylist={() => setPlaylistPickerTrack(t)}
                        onDownload={() => void downloadTrackOffline(t)}
                      />
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* Filtered Catalog Grid */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  {activeCategory === 'All' ? 'Full Audio Catalog' : activeCategory} ({filteredCatalog.length})
                </h3>
              </div>
              {filteredCatalog.length === 0 ? (
                <div className="rounded-2xl bg-[#041428] border border-white/10 p-8 text-center text-sm text-slate-300">
                  No matching audio found. Try another keyword or category.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredCatalog.map((t) => (
                    <DiscoveryTrackCard
                      key={t.id}
                      track={t}
                      isActive={currentTrack.id === t.id}
                      playing={playing && currentTrack.id === t.id}
                      isFav={isFavoriteTrack(t.id)}
                      isOffline={cachedTrackUrls.includes(t.audioUrl)}
                      onPlay={() => {
                        playTrack(t, true);
                        setMainTab('now');
                      }}
                      onPlayNext={() => playNextInQueue(t)}
                      onQueue={() => addToQueue(t)}
                      onFav={() => toggleFavoriteTrack(t)}
                      onPlaylist={() => setPlaylistPickerTrack(t)}
                      onDownload={() => void downloadTrackOffline(t)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ================== AUDIO LIBRARY VIEW ================== */}
        {mainTab === 'library' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-1.5 bg-[#020B1A] p-1 rounded-2xl border border-white/10">
              {(
                [
                  { id: 'favorites', label: `Favourites (${favoriteTracks.length})`, icon: Heart },
                  { id: 'playlists', label: `Playlists (${playlists.length})`, icon: ListMusic },
                  { id: 'offline', label: `Offline (${offlineCatalogTracks.length})`, icon: HardDrive },
                ] as { id: LibrarySubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
              ).map((t) => {
                const Icon = t.icon;
                const active = libTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLibTab(t.id)}
                    className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      active ? 'bg-[#0B5D3B] text-[#FACC15]' : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {libTab === 'favorites' && (
              <div className="space-y-2.5">
                {favoriteTracks.length === 0 ? (
                  <div className="rounded-2xl bg-[#041428] border border-white/10 p-8 text-center text-sm text-slate-300">
                    No favourite tracks yet. Tap the star/heart on any recitation or lecture to save it here.
                  </div>
                ) : (
                  favoriteTracks.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-2xl bg-[#041428] border border-white/10 p-3 flex items-center gap-3"
                    >
                      <AudioArtwork
                        src={t.coverUrl}
                        category={t.category}
                        alt={t.title}
                        className="w-12 h-12 shrink-0"
                        rounded="rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold truncate">{t.title}</div>
                        <div className="text-[11px] text-slate-300 truncate">
                          {t.speaker} · {t.category}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playTrack(t, true);
                            setMainTab('now');
                          }}
                          className="p-2 rounded-xl bg-[#0B5D3B] hover:bg-[#0E7449] text-white cursor-pointer"
                          aria-label={`Play ${t.title}`}
                        >
                          <Play className="w-4 h-4 fill-current" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void downloadTrackOffline(t)}
                          className="p-2 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
                          aria-label={`Download ${t.title}`}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavoriteTrack(t)}
                          className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/20 text-[#FACC15] cursor-pointer"
                          aria-label={`Remove ${t.title} from favourites`}
                        >
                          <Heart className="w-4 h-4 fill-current" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {libTab === 'playlists' && (
              <div className="space-y-4">
                <form onSubmit={handleCreatePlaylist} className="flex gap-2">
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="Create a new personal playlist..."
                    className="flex-1 px-3.5 py-2.5 rounded-2xl bg-[#041428] border border-white/15 text-xs sm:text-sm text-white placeholder-slate-400"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#FDE047] text-[#051226] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <FolderPlus className="w-4 h-4" /> Create
                  </button>
                </form>

                <div className="space-y-3">
                  {playlists.map((pl) => {
                    const expanded = expandedPlaylistId === pl.id;
                    const editing = editingPlaylistId === pl.id;
                    return (
                      <div
                        key={pl.id}
                        className="rounded-2xl uc-audio-card overflow-hidden"
                      >
                        <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            {editing ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={editingPlaylistName}
                                  onChange={(e) => setEditingPlaylistName(e.target.value)}
                                  className="px-2.5 py-1 rounded-lg bg-[#020B1A] border border-[#FACC15]/50 text-xs text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveRename(pl.id)}
                                  className="px-2.5 py-1 rounded-lg bg-[#22C55E] text-[#051226] text-xs font-bold cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setExpandedPlaylistId(expanded ? null : pl.id)}
                                className="text-left cursor-pointer"
                              >
                                <div className="text-sm font-extrabold flex items-center gap-2">
                                  <span>{pl.name}</span>
                                  <span className="text-[11px] font-bold text-[#FACC15] tabular-nums">
                                    ({pl.tracks.length})
                                  </span>
                                </div>
                                {pl.description && (
                                  <div className="text-[11px] text-slate-300 truncate">
                                    {pl.description}
                                  </div>
                                )}
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                playPlaylist(pl.id, false);
                                setMainTab('now');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-[#0B5D3B] hover:bg-[#0E7449] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" /> Play All
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playPlaylist(pl.id, true);
                                setMainTab('now');
                              }}
                              aria-label={`Shuffle ${pl.name}`}
                              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
                            >
                              <Shuffle className="w-4 h-4 text-[#FACC15]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void downloadPlaylist(pl.id)}
                              aria-label={`Download ${pl.name}`}
                              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
                            >
                              <Download className="w-4 h-4 text-[#22C55E]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPlaylistId(pl.id);
                                setEditingPlaylistName(pl.name);
                              }}
                              aria-label={`Rename ${pl.name}`}
                              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePlaylist(pl.id)}
                              aria-label={`Delete ${pl.name}`}
                              className="p-1.5 rounded-xl bg-white/10 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {expanded && (
                          <div className="border-t border-white/10 divide-y divide-white/5 bg-[#030E20]/70">
                            {pl.tracks.length === 0 ? (
                              <div className="p-4 text-xs text-slate-400 text-center">
                                Empty playlist. Add tracks from Now Playing or Discovery.
                              </div>
                            ) : (
                              pl.tracks.map((t, idx) => (
                                <div key={`${pl.id}-${t.id}-${idx}`} className="px-3.5 py-2.5 flex items-center gap-2.5">
                                  <span className="text-[11px] font-bold tabular-nums text-slate-400 w-5">
                                    {idx + 1}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-bold truncate">{t.title}</div>
                                    <div className="text-[10px] text-slate-300 truncate">{t.speaker}</div>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => reorderPlaylistTracks(pl.id, idx, idx - 1)}
                                    aria-label="Move up"
                                    className="p-1 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === pl.tracks.length - 1}
                                    onClick={() => reorderPlaylistTracks(pl.id, idx, idx + 1)}
                                    aria-label="Move down"
                                    className="p-1 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeTrackFromPlaylist(pl.id, t.id)}
                                    aria-label={`Remove ${t.title}`}
                                    className="p-1 rounded bg-white/5 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {libTab === 'offline' && (
              <div className="space-y-4">
                {/* Storage Meter */}
                <div className="rounded-2xl uc-audio-card p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5 text-[#FACC15]">
                      <HardDrive className="w-4 h-4" /> Offline Storage Usage
                    </span>
                    <span className="tabular-nums text-emerald-200">
                      {formatBytes(storageEstimate.usedBytes)} /{' '}
                      {storageEstimate.quotaBytes > 0
                        ? formatBytes(storageEstimate.quotaBytes)
                        : 'Available'}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#22C55E] to-[#FACC15]"
                      style={{ width: `${Math.max(2, storagePct)}%` }}
                    />
                  </div>
                </div>

                {/* Active Download Tasks */}
                {activeDownloadList.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#FACC15]">
                      Download Manager ({activeDownloadList.length})
                    </h4>
                    {activeDownloadList.map((task) => (
                      <div
                        key={task.trackId}
                        className="rounded-2xl bg-[#041428] border border-white/15 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{task.track.title}</div>
                            <div className="text-[11px] text-slate-300 tabular-nums">
                              {task.status.toUpperCase()} · {task.percent}% ·{' '}
                              {formatBytes(task.loadedBytes)}
                              {task.totalBytes > 0 ? ` / ${formatBytes(task.totalBytes)}` : ''}
                              {task.status === 'downloading' && task.speedBps > 0
                                ? ` · ${formatBytes(task.speedBps)}/s`
                                : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {task.status === 'downloading' ? (
                              <button
                                type="button"
                                onClick={() => pauseTrackDownload(task.trackId)}
                                className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-[11px] font-bold cursor-pointer"
                              >
                                Pause
                              </button>
                            ) : task.status === 'paused' || task.status === 'error' ? (
                              <button
                                type="button"
                                onClick={() => void resumeTrackDownload(task.track)}
                                className="px-2.5 py-1 rounded-lg bg-[#0B5D3B] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Resume
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => cancelTrackDownload(task.trackId)}
                              aria-label="Cancel download"
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              task.status === 'completed'
                                ? 'bg-[#22C55E]'
                                : task.status === 'error'
                                ? 'bg-rose-400'
                                : 'bg-[#FACC15]'
                            }`}
                            style={{ width: `${task.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Offline Library Items */}
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#22C55E]">
                    Offline Library ({offlineCatalogTracks.length})
                  </h4>
                  {offlineCatalogTracks.length === 0 ? (
                    <div className="rounded-2xl bg-[#041428] border border-white/10 p-6 text-center text-xs text-slate-300">
                      No offline audio saved yet. Download any Surah, lecture, or playlist to listen without internet.
                    </div>
                  ) : (
                    offlineCatalogTracks.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-2xl bg-[#041428] border border-[#22C55E]/25 p-3 flex items-center gap-3"
                      >
                        <AudioArtwork
                          src={t.coverUrl}
                          category={t.category}
                          alt={t.title}
                          className="w-11 h-11 shrink-0"
                          rounded="rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate">{t.title}</div>
                          <div className="text-[11px] text-emerald-300 truncate">
                            {t.speaker} · Ready Offline
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            playTrack(t, true);
                            setMainTab('now');
                          }}
                          className="p-2 rounded-xl bg-[#0B5D3B] hover:bg-[#0E7449] cursor-pointer"
                          aria-label={`Play offline ${t.title}`}
                        >
                          <Play className="w-4 h-4 fill-current" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (t.surahNumber && t.reciterId === reciterId) {
                              void removeSurahOffline(t.surahNumber);
                            } else {
                              void removeTrackOffline(t);
                            }
                          }}
                          className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                          aria-label={`Delete offline ${t.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add-to-Playlist Picker Modal */}
      {playlistPickerTrack && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPlaylistPickerTrack(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#071A34] border border-[#FACC15]/50 p-5 space-y-3 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#FACC15]">Add to Playlist</div>
                <div className="text-xs text-slate-300 truncate">{playlistPickerTrack.title}</div>
              </div>
              <button
                type="button"
                onClick={() => setPlaylistPickerTrack(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    addTrackToPlaylist(pl.id, playlistPickerTrack);
                    setPlaylistPickerTrack(null);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/5 hover:bg-[#0B5D3B] text-left text-xs font-bold flex items-center justify-between cursor-pointer"
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="text-[11px] text-[#FACC15] tabular-nums">
                    {pl.tracks.length}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Queue & Switch Reciter Sheet */}
      <AudioQueueSheet open={queueOpen} onClose={() => setQueueOpen(false)} />
    </div>
  );
}

function DiscoveryTrackCard({
  track,
  isActive,
  playing,
  isFav,
  isOffline,
  onPlay,
  onPlayNext,
  onQueue,
  onFav,
  onPlaylist,
  onDownload,
}: {
  track: AudioTrack;
  isActive: boolean;
  playing: boolean;
  isFav: boolean;
  isOffline: boolean;
  onPlay: () => void;
  onPlayNext: () => void;
  onQueue: () => void;
  onFav: () => void;
  onPlaylist: () => void;
  onDownload: () => void;
}) {
  return (
    <div
      className={`rounded-2xl p-3.5 border transition-all space-y-3 ${
        isActive
          ? 'bg-[#0B5D3B]/35 border-[#22C55E]'
          : 'bg-[#041428] border-white/10 hover:border-[#FACC15]/40'
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onPlay}
          className="relative shrink-0 cursor-pointer group"
          aria-label={`Play ${track.title}`}
        >
          <AudioArtwork
            src={track.coverUrl}
            category={track.category}
            alt={track.title}
            className="w-16 h-16 border border-white/15"
            rounded="rounded-xl"
          />
          <span className="absolute inset-0 rounded-xl bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            {playing ? (
              <AudioEqualizer playing={true} bars={3} />
            ) : (
              <Play className="w-6 h-6 text-[#FACC15] fill-current" />
            )}
          </span>
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-[#22C55E] uppercase tracking-wider truncate">
              {track.category}
            </span>
            {isOffline && <CheckCircle2 className="w-3 h-3 text-[#22C55E] shrink-0" />}
          </div>
          <div className="text-xs sm:text-sm font-bold leading-snug line-clamp-2">
            {track.title}
          </div>
          {track.arabicTitle && (
            <div className="font-arabic text-sm text-[#FDE68A] truncate" dir="rtl">
              {track.arabicTitle}
            </div>
          )}
          <CountryFlagLine
            country={`${track.speaker} · ${track.country}`}
            flag={track.countryFlag}
            className="text-[11px] text-slate-300 truncate max-w-full"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-1 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={onPlay}
          className="px-3 py-1.5 rounded-xl bg-[#0B5D3B] hover:bg-[#0E7449] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Play className="w-3 h-3 fill-current" /> Play
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPlayNext}
            title="Play Next"
            aria-label="Play Next"
            className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[10px] font-bold text-slate-200 cursor-pointer"
          >
            Next
          </button>
          <button
            type="button"
            onClick={onQueue}
            title="Add to Queue"
            aria-label="Add to Queue"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            <ListPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onPlaylist}
            title="Add to Playlist"
            aria-label="Add to Playlist"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onFav}
            title="Favourite"
            aria-label="Toggle Favourite"
            className={`p-1.5 rounded-lg bg-white/5 hover:bg-white/15 cursor-pointer ${
              isFav ? 'text-[#FACC15]' : 'text-slate-300'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onDownload}
            title="Download Offline"
            aria-label="Download Offline"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#22C55E] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
