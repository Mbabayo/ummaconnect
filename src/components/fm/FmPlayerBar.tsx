import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Clock,
  Download,
  History,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Share2,
  UserPlus,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { useFmPlayer } from '../../context/FmPlayerContext';
import {
  formatDuration,
  formatDurationShort,
  formatListenerCount,
  type FmRecording,
  type FmSchedule,
} from '../../lib/fmTypes';
import {
  FM_MOSQUE_BANNER,
  FmEqualizerBars,
  FmLiveBadge,
  FmStationLogo,
} from './FmVisualHelpers';

export function FmPlayerBar({
  onOpenReport,
}: {
  onOpenReport?: (target: { type: 'broadcast' | 'station' | 'recording'; id: string; label: string }) => void;
}) {
  const { user, setRoute } = useApp();
  const {
    activeMedia,
    playerExpanded,
    setPlayerExpanded,
    playing,
    muted,
    volume,
    progress,
    duration,
    statusMessage,
    playRecording,
    downloadRecording,
    togglePlayPause,
    seekBy,
    seekTo,
    setVolume,
    toggleMute,
    stopAndClose,
    isFollowingStation,
    toggleFollowStation,
    shareItem,
  } = useFmPlayer();

  const [detailTab, setDetailTab] = useState<'about' | 'schedule' | 'followers'>('about');
  const [stationRecordings, setStationRecordings] = useState<FmRecording[]>([]);
  const [stationSchedules, setStationSchedules] = useState<FmSchedule[]>([]);

  const stationId =
    activeMedia?.kind === 'live'
      ? activeMedia.broadcast.stationId
      : activeMedia?.recording.stationId;

  useEffect(() => {
    if (!playerExpanded || !stationId) return;
    let cancelled = false;
    const loadMeta = async () => {
      try {
        const rq = query(
          collection(db, 'fmRecordings'),
          where('stationId', '==', stationId),
          where('status', '==', 'active'),
          orderBy('createdAt', 'desc'),
          limit(10)
        );
        const rs = await getDocs(rq);
        if (!cancelled) {
          setStationRecordings(
            rs.docs
              .map((dc) => {
                const d = dc.data();
                return {
                  recordingId: dc.id,
                  broadcastId: String(d.broadcastId || ''),
                  stationId: String(d.stationId || ''),
                  stationName: String(d.stationName || ''),
                  stationUsername: String(d.stationUsername || ''),
                  stationLogoUrl: d.stationLogoUrl ? String(d.stationLogoUrl) : undefined,
                  hostUid: String(d.hostUid || ''),
                  hostName: String(d.hostName || ''),
                  title: String(d.title || ''),
                  description: String(d.description || ''),
                  category: String(d.category || 'other'),
                  coverUrl: d.coverUrl ? String(d.coverUrl) : undefined,
                  dateLabel: String(d.dateLabel || ''),
                  startTimeLabel: String(d.startTimeLabel || ''),
                  endTimeLabel: String(d.endTimeLabel || ''),
                  durationSeconds: Number(d.durationSeconds || 0),
                  fileSizeBytes: Number(d.fileSizeBytes || 0),
                  mimeType: String(d.mimeType || 'audio/webm'),
                  storagePath: d.storagePath ? String(d.storagePath) : undefined,
                  storageUrl: d.storageUrl ? String(d.storageUrl) : undefined,
                  localOnly: Boolean(d.localOnly),
                  permission: (d.permission as FmRecording['permission']) || 'public_download',
                  playCount: Number(d.playCount || 0),
                  downloadCount: Number(d.downloadCount || 0),
                  status: 'active',
                } as FmRecording;
              })
              .filter(
                (r) =>
                  r.permission === 'public_download' ||
                  r.permission === 'public_stream' ||
                  r.hostUid === user?.uid ||
                  (r.permission === 'approved_only' && Boolean(user?.emailVerified))
              )
          );
        }
      } catch {
        // ignore index or empty
      }

      try {
        const sq = query(
          collection(db, 'fmSchedules'),
          where('stationId', '==', stationId),
          where('status', '==', 'scheduled'),
          limit(10)
        );
        const ss = await getDocs(sq);
        if (!cancelled) {
          setStationSchedules(
            ss.docs.map((dc) => {
              const d = dc.data();
              return {
                scheduleId: dc.id,
                stationId: String(d.stationId || ''),
                stationName: String(d.stationName || ''),
                ownerUid: String(d.ownerUid || ''),
                title: String(d.title || ''),
                description: d.description ? String(d.description) : undefined,
                category: String(d.category || 'other'),
                scheduledFor: String(d.scheduledFor || ''),
                durationMinutes: Number(d.durationMinutes || 30),
                status: 'scheduled',
              };
            })
          );
        }
      } catch {
        // ignore
      }
    };
    void loadMeta();
    return () => {
      cancelled = true;
    };
  }, [playerExpanded, stationId, user?.emailVerified, user?.uid]);

  if (!activeMedia) return null;

  const isLive = activeMedia.kind === 'live';
  const stationName = isLive ? activeMedia.broadcast.stationName : activeMedia.recording.stationName;
  const stationLogo = isLive ? activeMedia.broadcast.stationLogoUrl : activeMedia.recording.stationLogoUrl;
  const programmeTitle = isLive ? activeMedia.broadcast.title : activeMedia.recording.title;
  const hostName = isLive ? activeMedia.broadcast.hostName : activeMedia.recording.hostName;
  const description = isLive ? activeMedia.broadcast.description : activeMedia.recording.description;
  const listenerCount = isLive ? activeMedia.broadcast.listenerCount : activeMedia.recording.playCount;
  const following = stationId ? isFollowingStation(stationId) : false;
  const canDownloadCurrent =
    !isLive &&
    (activeMedia.recording.permission === 'public_download' ||
      activeMedia.recording.hostUid === user?.uid);
  const progressPct = isLive
    ? 68
    : duration > 0
    ? Math.min(100, (progress / duration) * 100)
    : 0;

  return (
    <>
      {/* Persistent Bottom Mini-Player across all app routes */}
      {!playerExpanded && (
        <div className="fixed left-0 right-0 bottom-15 md:bottom-0 z-40 px-2 md:px-4 pb-2 pointer-events-none no-print">
          <div className="max-w-3xl mx-auto pointer-events-auto rounded-2xl bg-gradient-to-r from-[#044726] via-[#075B30] to-[#044726] text-white border border-[#FACC15]/70 shadow-2xl px-3 py-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlayerExpanded(true)}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              <FmStationLogo
                name={stationName}
                logoUrl={stationLogo}
                shape="circle"
                size="sm"
                ring
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {isLive && <FmLiveBadge variant={activeMedia.broadcast.status === 'paused' ? 'paused' : 'live'} size="xs" />}
                  <span className="text-xs font-extrabold truncate">{stationName}</span>
                </div>
                <p className="text-[11px] italic text-[#FACC15] truncate">{programmeTitle}</p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden sm:flex mr-1">
                <FmEqualizerBars playing={playing} count={5} />
              </div>
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={playing ? 'Pause' : 'Play'}
                className="w-9 h-9 rounded-full bg-[#19B52D] hover:bg-[#22C55E] text-white flex items-center justify-center shadow-md cursor-pointer"
              >
                {playing ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={stopAndClose}
                aria-label="Close FM player"
                className="p-1.5 rounded-full hover:bg-white/15 text-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen / Expanded Live Audio Player — Mirrors Attached Screen 2 */}
      {playerExpanded && (
        <div
          className="fixed inset-0 z-50 bg-[#033A1E]/95 backdrop-blur-sm flex items-center justify-center md:p-4 overflow-y-auto no-print"
          role="dialog"
          aria-label="Live Audio Player"
        >
          <div className="w-full max-w-[460px] min-h-full md:min-h-0 md:max-h-[94vh] bg-[#F5F7F2] md:rounded-3xl md:border-2 md:border-[#FACC15]/80 shadow-2xl overflow-y-auto flex flex-col">
            {/* Deep Emerald Top Header */}
            <header className="sticky top-0 z-20 bg-[#044726] text-white px-4 h-14 flex items-center justify-between border-b border-[#FACC15]/40 shrink-0">
              <button
                type="button"
                onClick={() => setPlayerExpanded(false)}
                aria-label="Collapse player"
                className="p-2 -ml-2 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-extrabold tracking-wide">
                {isLive ? 'Live Audio' : 'Recording Player'}
              </h2>
              <button
                type="button"
                onClick={() =>
                  shareItem(
                    `${stationName} — ${programmeTitle}`,
                    `Listen on UMMAH CONNECT LIVE FM by ${hostName}`
                  )
                }
                aria-label="Share"
                className="p-2 -mr-2 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <Share2 className="w-5 h-5" />
              </button>
            </header>

            {/* Mosque Hero + Station Overlay + Emerald Control Deck */}
            <div className="relative bg-gradient-to-b from-[#043D20] via-[#064A27] to-[#023219] text-white overflow-hidden shrink-0">
              {/* Top Mosque Backdrop */}
              <div className="relative h-48 overflow-hidden">
                <img
                  src={FM_MOSQUE_BANNER}
                  alt="Mosque backdrop"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#043D20] via-[#043D20]/45 to-black/20" />

                {/* Top badges: LIVE + Listener count */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                  <FmLiveBadge
                    variant={
                      isLive
                        ? activeMedia.broadcast.status === 'paused'
                          ? 'paused'
                          : activeMedia.broadcast.status === 'ended'
                          ? 'ended'
                          : 'live'
                        : 'on_air'
                    }
                    size="md"
                  />
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/75 border border-white/20 text-white text-xs font-extrabold backdrop-blur-sm">
                    <Users className="w-3.5 h-3.5 text-emerald-200" />
                    {formatListenerCount(listenerCount)}
                  </span>
                </div>

                {/* Station Logo + Name + Programme Title */}
                <div className="absolute bottom-2 left-4 right-4 flex items-center gap-3.5">
                  <FmStationLogo
                    name={stationName}
                    logoUrl={stationLogo}
                    shape="circle"
                    size="xl"
                    ring
                  />
                  <div className="min-w-0 flex-1 drop-shadow">
                    <h3 className="text-xl font-extrabold text-white leading-tight truncate">
                      {stationName}
                    </h3>
                    <p className="text-sm font-bold italic text-[#FACC15] truncate mt-0.5">
                      {programmeTitle}
                    </p>
                    <p className="text-xs text-emerald-100/90 mt-0.5 truncate">
                      By {hostName}
                    </p>
                  </div>
                </div>
              </div>

              {/* Control Deck */}
              <div className="px-4 pt-3 pb-4 space-y-3.5">
                {statusMessage && (
                  <p className="text-[11px] text-amber-200 bg-black/25 rounded-lg px-3 py-1.5 text-center">
                    {statusMessage}
                  </p>
                )}

                {/* Equalizer + Progress Bar + Timer */}
                <div className="flex items-center gap-2.5">
                  <FmEqualizerBars playing={playing} count={6} />
                  <div className="relative flex-1 h-2 bg-white/25 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#22C55E] via-[#86EFAC] to-white rounded-full transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                    {!isLive && duration > 0 && (
                      <input
                        type="range"
                        min={0}
                        max={duration}
                        value={Math.min(progress, duration)}
                        onChange={(e) => seekTo(Number(e.target.value))}
                        aria-label="Seek recording"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    )}
                  </div>
                  <span className="text-xs font-mono font-semibold text-white/95 whitespace-nowrap">
                    {formatDuration(progress)} / {isLive ? 'Live' : formatDuration(duration)}
                  </span>
                </div>

                {/* Primary Controls: -15s | Big Green Pause/Play | +15s */}
                <div className="flex items-center justify-center gap-7 py-1">
                  <button
                    type="button"
                    disabled={isLive}
                    onClick={() => seekBy(-15)}
                    aria-label="Rewind 15 seconds"
                    className={`w-12 h-12 rounded-full border border-white/30 bg-white/5 flex flex-col items-center justify-center text-white transition-colors ${
                      isLive ? 'opacity-40 cursor-not-allowed' : 'hover:bg-white/15 cursor-pointer'
                    }`}
                  >
                    <RotateCcw className="w-5 h-5" />
                    <span className="text-[9px] font-bold -mt-3.5">15</span>
                  </button>

                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label={playing ? 'Pause playback' : 'Play'}
                    className="w-20 h-20 rounded-full bg-gradient-to-b from-[#22D63B] to-[#0E9A27] hover:brightness-105 text-white flex items-center justify-center border-[3px] border-[#BBF7D0]/90 shadow-[0_0_24px_rgba(34,197,94,0.65)] active:scale-95 transition-all cursor-pointer"
                  >
                    {playing ? (
                      <Pause className="w-9 h-9 fill-white" />
                    ) : (
                      <Play className="w-9 h-9 fill-white ml-1" />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isLive}
                    onClick={() => seekBy(15)}
                    aria-label="Forward 15 seconds"
                    className={`w-12 h-12 rounded-full border border-white/30 bg-white/5 flex flex-col items-center justify-center text-white transition-colors ${
                      isLive ? 'opacity-40 cursor-not-allowed' : 'hover:bg-white/15 cursor-pointer'
                    }`}
                  >
                    <RotateCw className="w-5 h-5" />
                    <span className="text-[9px] font-bold -mt-3.5">15</span>
                  </button>
                </div>

                {/* Volume Slider */}
                <div className="flex items-center gap-3 px-2">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? 'Unmute' : 'Mute'}
                    className="text-white hover:text-[#FACC15] cursor-pointer"
                  >
                    {muted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={muted ? 0 : volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Volume"
                    className="flex-1 h-2 rounded-full accent-[#84CC16] cursor-pointer"
                  />
                </div>

                {/* 4 Action Buttons: Follow | Share | Download | Report */}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => stationId && toggleFollowStation(stationId, stationName)}
                    className={`h-11 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      following
                        ? 'bg-[#16A34A] border-[#86EFAC] text-white'
                        : 'bg-[#07331D]/80 border-emerald-400/35 text-white hover:bg-[#0D4D2C]'
                    }`}
                  >
                    {following ? <UserCheck className="w-4 h-4 shrink-0" /> : <UserPlus className="w-4 h-4 shrink-0" />}
                    <span>{following ? 'Following' : 'Follow'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      shareItem(
                        `${stationName} — ${programmeTitle}`,
                        `Tune into ${stationName} on UMMAH CONNECT LIVE FM`
                      )
                    }
                    className="h-11 rounded-xl bg-[#07331D]/80 border border-emerald-400/35 text-white text-xs font-bold flex items-center justify-center gap-1 hover:bg-[#0D4D2C] cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>Share</span>
                  </button>

                  <button
                    type="button"
                    disabled={!canDownloadCurrent}
                    onClick={() => {
                      if (!isLive) void downloadRecording(activeMedia.recording);
                    }}
                    title={isLive ? 'Available after broadcast is archived' : canDownloadCurrent ? 'Download audio' : 'Download disabled by broadcaster'}
                    className={`h-11 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                      canDownloadCurrent
                        ? 'bg-[#07331D]/80 border-emerald-400/35 text-white hover:bg-[#1D4ED8] cursor-pointer'
                        : 'bg-[#07331D]/45 border-white/15 text-white/50 cursor-not-allowed'
                    }`}
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Download</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenReport) {
                        onOpenReport({
                          type: isLive ? 'broadcast' : 'recording',
                          id: isLive ? activeMedia.broadcast.broadcastId : activeMedia.recording.recordingId,
                          label: `${stationName} — ${programmeTitle}`,
                        });
                      } else {
                        setRoute('live-fm');
                        setPlayerExpanded(false);
                      }
                    }}
                    className="h-11 rounded-xl bg-[#07331D]/80 border border-emerald-400/35 text-white text-xs font-bold flex flex-col items-center justify-center leading-none gap-0.5 hover:bg-rose-700/80 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span className="text-[10px]">Report</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Cream Body Area: Tabs + About + Previous Broadcasts */}
            <div className="p-4 space-y-4 flex-1 bg-[#F5F7F2] text-slate-900">
              {/* Segmented Tabs: About | Schedule | Followers */}
              <div className="grid grid-cols-3 bg-white border border-emerald-100 rounded-full p-1 shadow-xs">
                {(['about', 'schedule', 'followers'] as const).map((tabKey) => {
                  const active = detailTab === tabKey;
                  const label = tabKey === 'about' ? 'About' : tabKey === 'schedule' ? 'Schedule' : 'Followers';
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => setDetailTab(tabKey)}
                      className={`py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                        active ? 'bg-[#04522A] text-white shadow-sm' : 'text-slate-700 hover:bg-emerald-50'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {detailTab === 'about' && (
                <div className="relative overflow-hidden bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs min-h-[82px]">
                  <img
                    src={FM_MOSQUE_BANNER}
                    alt=""
                    className="absolute right-0 bottom-0 h-full w-32 object-cover opacity-20 pointer-events-none"
                  />
                  <p className="relative z-10 text-xs sm:text-sm text-slate-800 leading-relaxed pr-16">
                    {description || `${stationName}. Join us for Qur'an, Hadith, Islamic Lectures, and beneficial community programmes.`}
                  </p>
                </div>
              )}

              {detailTab === 'schedule' && (
                <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs space-y-2.5">
                  {stationSchedules.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-3">
                      No upcoming scheduled programmes yet. Follow this station for live alerts.
                    </p>
                  ) : (
                    stationSchedules.map((sch) => (
                      <div key={sch.scheduleId} className="flex items-start gap-2.5 pb-2 border-b last:border-b-0 border-slate-100">
                        <Clock className="w-4 h-4 text-[#0B5D3B] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900">{sch.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {sch.scheduledFor} · {sch.durationMinutes} min
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'followers' && (
                <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs flex items-center justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {formatListenerCount(listenerCount)} {isLive ? 'Listening / Following' : 'Plays'}
                    </div>
                    <p className="text-xs text-slate-500">
                      {following ? 'You receive live notifications from this station.' : 'Follow to get notified when this station goes live.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => stationId && toggleFollowStation(stationId, stationName)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      following ? 'bg-emerald-100 text-emerald-900' : 'bg-[#04522A] text-white'
                    }`}
                  >
                    {following ? 'Following' : 'Follow'}
                  </button>
                </div>
              )}

              {/* Previous Broadcasts Section */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-900">
                    <History className="w-4 h-4 text-[#044726]" />
                    <h4 className="text-sm font-extrabold">Previous Broadcasts</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayerExpanded(false);
                      setRoute('live-fm');
                    }}
                    className="text-xs font-bold text-[#0F7B38] inline-flex items-center hover:underline cursor-pointer"
                  >
                    See All <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {stationRecordings.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-emerald-200 p-4 text-center text-xs text-slate-500">
                    Archived broadcasts from {stationName} will appear here automatically after each recorded programme ends.
                  </div>
                ) : (
                  stationRecordings.slice(0, 5).map((rec) => {
                    const allowDl = rec.permission === 'public_download' || rec.hostUid === user?.uid;
                    return (
                      <div
                        key={rec.recordingId}
                        className="bg-white rounded-2xl border border-emerald-100 p-2.5 flex items-center gap-3 shadow-xs"
                      >
                        <img
                          src={FM_MOSQUE_BANNER}
                          alt=""
                          className="w-20 h-16 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-xs font-extrabold text-slate-900 truncate">
                            {rec.title}
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate">
                            {rec.dateLabel} • {rec.startTimeLabel} – {rec.endTimeLabel} ({formatDurationShort(rec.durationSeconds)})
                          </div>
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => void playRecording(rec, true)}
                              className="px-2.5 py-1 rounded-full bg-[#13B02D] hover:bg-[#16A34A] text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-white" /> Play
                            </button>
                            {allowDl && (
                              <button
                                type="button"
                                onClick={() => void downloadRecording(rec)}
                                className="px-2.5 py-1 rounded-full bg-[#1D63D8] hover:bg-[#1D4ED8] text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3 h-3" /> Download
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => shareItem(rec.title, `Listen on ${rec.stationName}`)}
                              className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Share2 className="w-3 h-3" /> Share
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
