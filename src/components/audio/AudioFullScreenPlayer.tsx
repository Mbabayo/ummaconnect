import { useState } from 'react';
import {
  ChevronDown,
  Clock,
  Download,
  Gauge,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  CheckCircle2,
  FolderOpen,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import {
  AUDIO_ARTWORK,
  formatAudioTime,
  PLAYBACK_SPEEDS,
  SLEEP_PRESETS,
} from '../../data/audioCatalog';
import {
  AudioArtwork,
  CountryFlagLine,
  ReciterMedallion,
} from './AudioPlayerArtwork';
import { AudioQueueSheet } from './AudioQueueSheet';

export function AudioFullScreenPlayer() {
  const { showToast } = useApp();
  const {
    fullScreenOpen,
    setFullScreenOpen,
    currentTrack,
    reciter,
    playing,
    buffering,
    progress,
    duration,
    shuffle,
    toggleShuffle,
    repeatMode,
    setRepeatMode,
    volume,
    muted,
    setVolume,
    toggleMute,
    speed,
    setSpeed,
    sleepMode,
    sleepRemainingSeconds,
    setSleepTimerMode,
    cancelSleepTimer,
    togglePlay,
    prevSurah,
    nextSurah,
    seek,
    seekBy,
    isCurrentOffline,
    downloadTrackOffline,
    downloadTasks,
    isFavoriteTrack,
    toggleFavoriteTrack,
    queue,
    audioUrl,
  } = useAudioPlayer();

  const [panel, setPanel] = useState<'none' | 'speed' | 'sleep'>('none');
  const [queueOpen, setQueueOpen] = useState(false);
  const [customMin, setCustomMin] = useState('25');

  if (!fullScreenOpen) return null;

  const isFav = isFavoriteTrack(currentTrack.id);
  const dlTask = downloadTasks[currentTrack.id];
  const progressPct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  const handleShare = async () => {
    const shareText = `Listen to ${currentTrack.title} by ${currentTrack.speaker} on UMMAH CONNECT`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: currentTrack.title,
          text: shareText,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(`${shareText} — ${audioUrl}`);
        showToast('Audio link copied to clipboard');
      }
    } catch {
      try {
        await navigator.clipboard.writeText(`${shareText} — ${audioUrl}`);
        showToast('Audio link copied to clipboard');
      } catch {
        showToast('Unable to share on this browser');
      }
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[60] uc-audio-navy-shell flex flex-col overflow-y-auto no-print"
        role="dialog"
        aria-label="Full-screen audio player"
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 md:px-8 py-3 bg-[#051226]/90 backdrop-blur-md border-b border-white/10">
          <button
            type="button"
            onClick={() => setFullScreenOpen(false)}
            aria-label="Minimize player"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <div className="text-center min-w-0">
            <p className="text-[11px] font-bold tracking-widest uppercase text-[#FACC15]">
              Now Playing
            </p>
            <p className="text-xs text-slate-300 truncate">{currentTrack.category}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Share audio"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 w-full max-w-4xl mx-auto px-4 md:px-8 py-6 flex flex-col justify-between gap-6">
          {/* Artwork + Meta */}
          <div className="flex flex-col md:flex-row items-center gap-6 md:gap-10">
            <div className="relative w-56 h-56 sm:w-64 sm:h-64 md:w-72 md:h-72 shrink-0">
              <div className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-[#10B981]/30 via-transparent to-[#FACC15]/25 blur-lg pointer-events-none" />
              <AudioArtwork
                src={currentTrack.coverUrl}
                category={currentTrack.category}
                alt={currentTrack.title}
                rounded={currentTrack.category === "Qur'an Recitation" ? 'rounded-3xl' : 'rounded-full'}
                spin={currentTrack.category !== "Qur'an Recitation"}
                playing={playing}
                className="relative w-full h-full border-2 border-[#FACC15]/50 shadow-2xl"
              />
            </div>

            <div className="flex-1 text-center md:text-left min-w-0 space-y-3">
              <div className="text-xs font-bold text-[#22C55E] inline-flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{currentTrack.category}</span>
                {isCurrentOffline && (
                  <span className="text-[#FACC15] inline-flex items-center gap-1 ml-2">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Offline Ready
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight">
                {currentTrack.title}
              </h1>
              {currentTrack.arabicTitle && (
                <p className="font-arabic text-3xl sm:text-4xl text-[#FACC15] leading-relaxed">
                  {currentTrack.arabicTitle}
                </p>
              )}
              <div className="flex items-center justify-center md:justify-start gap-3 pt-1">
                <ReciterMedallion
                  name={currentTrack.speaker}
                  initials={reciter.initials}
                  photoUrl={currentTrack.speakerPhotoUrl}
                  size="md"
                />
                <div className="text-left min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {currentTrack.speaker}
                  </div>
                  <CountryFlagLine
                    country={currentTrack.country}
                    flag={currentTrack.countryFlag}
                    className="text-xs"
                  />
                </div>
              </div>
              {currentTrack.description && (
                <p className="text-xs text-slate-300/90 max-w-lg mx-auto md:mx-0">
                  {currentTrack.description}
                </p>
              )}
            </div>
          </div>

          {/* Scrubber */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={duration || currentTrack.durationSeconds || 100}
              value={progress}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Seek playback position"
              className="w-full uc-audio-progress"
              style={{
                background: `linear-gradient(to right, #22C55E ${progressPct}%, rgba(148,163,184,0.35) ${progressPct}%)`,
                borderRadius: '9999px',
                height: '7px',
              }}
            />
            <div className="flex justify-between text-xs font-mono-num font-bold text-white/90">
              <span>{formatAudioTime(progress)}</span>
              <span>{formatAudioTime(duration || currentTrack.durationSeconds || 0)}</span>
            </div>
          </div>

          {/* Main Transport Cluster */}
          <div className="flex items-center justify-between max-w-md mx-auto w-full gap-2">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={shuffle}
              className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                shuffle
                  ? 'bg-[#0B5D3B] text-[#FACC15] border border-[#22C55E]/60'
                  : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              <Shuffle className="w-4 h-4" />
              <span className="text-[9px] font-bold">Shuffle</span>
            </button>
            <button
              type="button"
              onClick={prevSurah}
              aria-label="Previous track"
              className="w-11 h-11 rounded-2xl bg-white/10 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => seekBy(-10)}
              aria-label="Seek back 10 seconds"
              className="w-11 h-11 rounded-2xl bg-white/10 hover:bg-white/15 text-white flex flex-col items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="text-[8px] font-bold -mt-0.5">-10s</span>
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="w-20 h-20 rounded-full uc-audio-play-glow text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
            >
              {buffering ? (
                <Loader2 className="w-9 h-9 animate-spin" />
              ) : playing ? (
                <Pause className="w-9 h-9 fill-white" />
              ) : (
                <Play className="w-9 h-9 fill-white ml-1" />
              )}
            </button>
            <button
              type="button"
              onClick={() => seekBy(10)}
              aria-label="Seek forward 10 seconds"
              className="w-11 h-11 rounded-2xl bg-white/10 hover:bg-white/15 text-white flex flex-col items-center justify-center cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              <span className="text-[8px] font-bold -mt-0.5">+10s</span>
            </button>
            <button
              type="button"
              onClick={nextSurah}
              aria-label="Next track"
              className="w-11 h-11 rounded-2xl bg-white/10 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Repeat Segmented Control + Volume Bar */}
          <div className="flex flex-col sm:flex-row items-center gap-3 max-w-2xl mx-auto w-full">
            <div
              className="inline-flex items-center p-1 rounded-2xl bg-white/10 border border-white/15 gap-0.5 shrink-0"
              role="group"
              aria-label="Repeat mode"
            >
              <button
                type="button"
                onClick={() => setRepeatMode('off')}
                aria-pressed={repeatMode === 'off'}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  repeatMode === 'off' ? 'bg-white text-[#051226]' : 'text-slate-200'
                }`}
              >
                Off
              </button>
              <button
                type="button"
                onClick={() => setRepeatMode('all')}
                aria-pressed={repeatMode === 'all'}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  repeatMode === 'all' ? 'bg-[#FACC15] text-[#051226]' : 'text-slate-200'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" /> Repeat All
              </button>
              <button
                type="button"
                onClick={() => setRepeatMode('one')}
                aria-pressed={repeatMode === 'one'}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  repeatMode === 'one' ? 'bg-[#FACC15] text-[#051226]' : 'text-slate-200'
                }`}
              >
                <Repeat1 className="w-3.5 h-3.5" /> Repeat One
              </button>
            </div>

            <div className="flex-1 w-full flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
                className="text-white cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-[#FACC15]" />
                ) : volume < 0.5 ? (
                  <Volume1 className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="flex-1 accent-[#FACC15] cursor-pointer"
              />
              <span className="text-xs font-mono-num font-bold text-[#FACC15] w-9 text-right">
                {Math.round((muted ? 0 : volume) * 100)}%
              </span>
            </div>
          </div>

          {/* Secondary Action Strip */}
          <div className="grid grid-cols-5 gap-2 max-w-2xl mx-auto w-full">
            <button
              type="button"
              onClick={() => toggleFavoriteTrack(currentTrack)}
              className="uc-audio-card rounded-2xl py-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold hover:border-[#FACC15]/50 cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${isFav ? 'text-[#FACC15] fill-[#FACC15]' : 'text-slate-200'}`} />
              <span>Favourite</span>
            </button>
            <button
              type="button"
              onClick={() => void downloadTrackOffline(currentTrack)}
              className="uc-audio-card rounded-2xl py-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold hover:border-[#22C55E]/50 cursor-pointer"
            >
              {dlTask?.status === 'downloading' ? (
                <Loader2 className="w-4 h-4 text-[#22C55E] animate-spin" />
              ) : isCurrentOffline ? (
                <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
              ) : (
                <Download className="w-4 h-4 text-slate-200" />
              )}
              <span>{dlTask?.status === 'downloading' ? `${dlTask.percent}%` : isCurrentOffline ? 'Saved' : 'Download'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPanel((p) => (p === 'speed' ? 'none' : 'speed'))}
              className={`uc-audio-card rounded-2xl py-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                panel === 'speed' ? 'border-[#22C55E]' : ''
              }`}
            >
              <Gauge className="w-4 h-4 text-[#FACC15]" />
              <span className="font-mono-num">{speed}x</span>
            </button>
            <button
              type="button"
              onClick={() => setPanel((p) => (p === 'sleep' ? 'none' : 'sleep'))}
              className={`uc-audio-card rounded-2xl py-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                sleepMode !== 'off' || panel === 'sleep' ? 'border-[#FACC15]/70' : ''
              }`}
            >
              <Clock className={`w-4 h-4 ${sleepMode !== 'off' ? 'text-[#FACC15]' : 'text-slate-200'}`} />
              <span className="truncate max-w-full px-1">
                {sleepMode === 'countdown'
                  ? formatAudioTime(sleepRemainingSeconds)
                  : sleepMode !== 'off'
                    ? 'Active'
                    : 'Sleep'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              className="uc-audio-card rounded-2xl py-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold hover:border-[#22C55E]/50 cursor-pointer"
            >
              <ListMusic className="w-4 h-4 text-emerald-300" />
              <span>Queue ({queue.length})</span>
            </button>
          </div>

          {/* Inline Speed Drawer */}
          {panel === 'speed' && (
            <div className="uc-audio-card rounded-2xl p-4 max-w-2xl mx-auto w-full space-y-2.5">
              <p className="text-xs font-bold text-[#FACC15]">Playback Speed</p>
              <div className="flex flex-wrap gap-2">
                {PLAYBACK_SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-mono-num font-bold cursor-pointer ${
                      speed === s
                        ? 'bg-[#10B981] text-white'
                        : 'bg-white/10 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Inline Advanced Sleep Timer Drawer */}
          {panel === 'sleep' && (
            <div className="uc-audio-card rounded-2xl p-4 max-w-2xl mx-auto w-full space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#FACC15]">Advanced Sleep Timer</p>
                {sleepMode !== 'off' && (
                  <button
                    type="button"
                    onClick={cancelSleepTimer}
                    className="text-xs font-bold text-rose-300 hover:underline cursor-pointer"
                  >
                    Cancel Timer
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SLEEP_PRESETS.map((p) => (
                  <button
                    key={p.minutes}
                    type="button"
                    onClick={() => setSleepTimerMode('countdown', p.minutes)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-[#10B981] text-xs font-bold cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSleepTimerMode('end_of_track')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    sleepMode === 'end_of_track' ? 'bg-[#FACC15] text-[#051226]' : 'bg-white/10 text-slate-200'
                  }`}
                >
                  Stop after track
                </button>
                <button
                  type="button"
                  onClick={() => setSleepTimerMode('end_of_surah')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    sleepMode === 'end_of_surah' ? 'bg-[#FACC15] text-[#051226]' : 'bg-white/10 text-slate-200'
                  }`}
                >
                  Stop after Surah
                </button>
                <button
                  type="button"
                  onClick={() => setSleepTimerMode('end_of_playlist')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    sleepMode === 'end_of_playlist' ? 'bg-[#FACC15] text-[#051226]' : 'bg-white/10 text-slate-200'
                  }`}
                >
                  Stop after playlist
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={customMin}
                  onChange={(e) => setCustomMin(e.target.value)}
                  aria-label="Custom timer minutes"
                  className="w-24 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-xs font-mono-num text-white"
                />
                <button
                  type="button"
                  onClick={() => setSleepTimerMode('countdown', Number(customMin) || 15)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#10B981] text-white text-xs font-bold cursor-pointer"
                >
                  Set Custom Min
                </button>
              </div>
            </div>
          )}

          {/* Subtle mosque horizon footer banner */}
          <div className="relative rounded-2xl overflow-hidden border border-white/10 h-16 max-w-2xl mx-auto w-full flex items-center justify-between px-4">
            <img
              src={AUDIO_ARTWORK.mosqueBanner}
              alt=""
              className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#051226] via-[#051226]/70 to-transparent pointer-events-none" />
            <div className="relative z-10 text-xs text-slate-200">
              <span className="font-bold text-white">{currentTrack.speaker}</span>
              <span className="mx-2 text-[#FACC15]">·</span>
              <span>Lock-screen Media Session active</span>
            </div>
            {currentTrack.allowDownload !== false && (
              <a
                href={audioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="relative z-10 px-3 py-1.5 rounded-xl bg-[#FACC15] text-[#051226] text-xs font-extrabold inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> MP3
              </a>
            )}
          </div>
        </div>
      </div>

      <AudioQueueSheet open={queueOpen} onClose={() => setQueueOpen(false)} />
    </>
  );
}
