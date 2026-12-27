import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Clock,
  Copy,
  Download,
  ExternalLink,
  History,
  MapPin,
  Play,
  Share2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { useFmPlayer } from '../../context/FmPlayerContext';
import {
  formatDurationShort,
  formatListenerCount,
  getCategoryMeta,
  sanitizeSafeHttpUrl,
  type FmBroadcast,
  type FmRecording,
  type FmSchedule,
  type FmStation,
} from '../../lib/fmTypes';
import { FM_MOSQUE_BANNER, FmLiveBadge, FmStationLogo } from './FmVisualHelpers';

export function FmStationProfileView({
  station,
  liveBroadcast,
  onBack,
  onOpenReport,
}: {
  station: FmStation;
  liveBroadcast?: FmBroadcast;
  onBack: () => void;
  onOpenReport: (target: { type: 'broadcast' | 'station' | 'recording'; id: string; label: string }) => void;
}) {
  const { user, showToast } = useApp();
  const {
    follows,
    isFollowingStation,
    toggleFollowStation,
    updateFollowPrefs,
    playLiveBroadcast,
    playRecording,
    downloadRecording,
    shareItem,
  } = useFmPlayer();

  const [tab, setTab] = useState<'about' | 'schedule' | 'followers'>('about');
  const [recordings, setRecordings] = useState<FmRecording[]>([]);
  const [schedules, setSchedules] = useState<FmSchedule[]>([]);
  const [loading, setLoading] = useState(true);

  const following = isFollowingStation(station.stationId);
  const followRecord = follows.find((f) => f.stationId === station.stationId);
  const catMeta = getCategoryMeta(station.category);
  const stationUrl = `${window.location.origin}/?fm=${encodeURIComponent(station.username)}`;
  const safeCover = sanitizeSafeHttpUrl(station.coverUrl) || FM_MOSQUE_BANNER;
  const safeSocial = sanitizeSafeHttpUrl(station.socialUrl);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const rq = query(
          collection(db, 'fmRecordings'),
          where('stationId', '==', station.stationId),
          where('status', '==', 'active'),
          orderBy('createdAt', 'desc'),
          limit(25)
        );
        const rs = await getDocs(rq);
        if (!cancelled) {
          setRecordings(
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
        // ignore empty/index
      }

      try {
        const sq = query(
          collection(db, 'fmSchedules'),
          where('stationId', '==', station.stationId),
          limit(20)
        );
        const ss = await getDocs(sq);
        if (!cancelled) {
          setSchedules(
            ss.docs
              .map((dc) => {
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
                  status: (d.status as FmSchedule['status']) || 'scheduled',
                };
              })
              .filter((s) => s.status !== 'cancelled')
          );
        }
      } catch {
        // ignore
      }
      if (!cancelled) setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [station.stationId, user?.emailVerified, user?.uid]);

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      showToast(`${label} copied`);
    } catch {
      showToast(txt);
    }
  };

  return (
    <div className="bg-[#F5F7F2] rounded-3xl overflow-hidden border-2 border-[#044726]/20 shadow-lg">
      {/* Deep Emerald Header */}
      <div className="bg-[#044726] text-white px-4 h-14 flex items-center justify-between border-b border-[#FACC15]/50">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-bold hover:text-[#FACC15] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" /> Stations
        </button>
        <span className="text-base font-extrabold truncate px-2">@{station.username}</span>
        <button
          type="button"
          onClick={() => shareItem(station.name, station.description, stationUrl)}
          className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
          aria-label="Share station"
        >
          <Share2 className="w-5 h-5" />
        </button>
      </div>

      {/* Mosque / Cover Hero Banner */}
      <div className="relative h-56 sm:h-64 overflow-hidden bg-[#043D20]">
        <img src={safeCover} alt={station.name} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#033A1E] via-[#033A1E]/50 to-black/20" />

        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
          {liveBroadcast ? (
            <FmLiveBadge variant={liveBroadcast.status === 'paused' ? 'paused' : 'live'} size="md" />
          ) : (
            <span className="px-3 py-1 rounded-full bg-black/50 text-white text-xs font-bold backdrop-blur-sm">
              Offline · Archive Available
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/75 text-white text-xs font-extrabold border border-white/20 backdrop-blur-sm">
            <Users className="w-3.5 h-3.5 text-emerald-200" />
            {formatListenerCount(liveBroadcast ? liveBroadcast.listenerCount : station.followersCount)}
          </span>
        </div>

        <div className="absolute bottom-4 left-4 right-4 flex items-end gap-4">
          <FmStationLogo
            name={station.name}
            logoUrl={station.logoUrl}
            shape="circle"
            size="xl"
            ring
          />
          <div className="min-w-0 flex-1 text-white drop-shadow">
            <h2 className="text-xl sm:text-2xl font-extrabold leading-tight truncate">
              {station.name}
            </h2>
            <p className="text-sm italic font-bold text-[#FACC15] truncate">
              {liveBroadcast ? liveBroadcast.title : `@${station.username}`}
            </p>
            <p className="text-xs text-emerald-100 mt-0.5 truncate">
              By {station.ownerName} · {station.city}, {station.state}
            </p>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="bg-[#043D20] px-4 py-3 flex flex-wrap items-center gap-2 border-b-2 border-[#FACC15]/50">
        {liveBroadcast && (
          <button
            type="button"
            onClick={() => void playLiveBroadcast(liveBroadcast, true)}
            className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#22D63B] to-[#0E9A27] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" /> Listen Live Now
          </button>
        )}
        <button
          type="button"
          onClick={() => void toggleFollowStation(station.stationId, station.name)}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
            following
              ? 'bg-[#16A34A] border-[#86EFAC] text-white'
              : 'bg-[#07331D] border-emerald-400/40 text-white hover:bg-[#0D4D2C]'
          }`}
        >
          {following ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          {following ? 'Following' : 'Follow'}
        </button>
        <button
          type="button"
          onClick={() => copyText(stationUrl, 'Station URL')}
          className="px-3.5 py-2.5 rounded-xl bg-[#07331D] border border-emerald-400/40 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#0D4D2C] cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> URL
        </button>
        <button
          type="button"
          onClick={() =>
            onOpenReport({ type: 'station', id: station.stationId, label: station.name })
          }
          className="px-3.5 py-2.5 rounded-xl bg-[#07331D] border border-emerald-400/40 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-rose-700/80 cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5" /> Report
        </button>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-5 space-y-4 text-slate-900">
        {/* Segmented Tabs */}
        <div className="grid grid-cols-3 bg-white border border-emerald-100 rounded-full p-1 shadow-xs">
          {(['about', 'schedule', 'followers'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`py-2 rounded-full text-xs font-extrabold capitalize cursor-pointer transition-colors ${
                tab === k ? 'bg-[#04522A] text-white shadow-sm' : 'text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        {tab === 'about' && (
          <div className="bg-white rounded-2xl border border-emerald-100 p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${catMeta.badgeClass}`}>
                {catMeta.label}
              </span>
              <span className="text-xs text-slate-600 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0B5D3B]" />
                {station.city}, {station.state}, {station.country}
              </span>
              <span className="text-[11px] font-mono text-slate-500 ml-auto">
                ID: {station.stationId}
              </span>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{station.description}</p>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
              <div className="bg-emerald-50 rounded-xl p-2.5">
                <div className="text-base font-extrabold text-[#044726]">{formatListenerCount(station.followersCount)}</div>
                <div className="text-[11px] text-slate-600">Followers</div>
              </div>
              <div className="bg-emerald-50 rounded-xl p-2.5">
                <div className="text-base font-extrabold text-[#044726]">{station.totalBroadcasts}</div>
                <div className="text-[11px] text-slate-600">Broadcasts</div>
              </div>
              <div className="bg-emerald-50 rounded-xl p-2.5">
                <div className="text-base font-extrabold text-[#044726]">{formatListenerCount(station.totalListeners)}</div>
                <div className="text-[11px] text-slate-600">Total Listeners</div>
              </div>
            </div>
            {(station.contactInfo || safeSocial) && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-1">
                {station.contactInfo && <span>Contact: <strong>{station.contactInfo}</strong></span>}
                {safeSocial && (
                  <a
                    href={safeSocial}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#0B5D3B] hover:underline"
                  >
                    Social / Website <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'schedule' && (
          <div className="bg-white rounded-2xl border border-emerald-100 p-4 space-y-3 shadow-xs">
            {schedules.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                No upcoming scheduled programmes yet.
              </p>
            ) : (
              schedules.map((s) => (
                <div key={s.scheduleId} className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <Clock className="w-4 h-4 text-[#044726] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900">{s.title}</div>
                    <div className="text-xs text-emerald-800 font-medium">{s.scheduledFor} · {s.durationMinutes} min</div>
                    {s.description && <p className="text-xs text-slate-600 mt-1">{s.description}</p>}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'followers' && (
          <div className="bg-white rounded-2xl border border-emerald-100 p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">
                {formatListenerCount(station.followersCount)} Followers
              </span>
              <span className="text-xs text-emerald-700 font-semibold inline-flex items-center gap-1">
                <Bell className="w-3.5 h-3.5" /> Alert Preferences
              </span>
            </div>
            {following && followRecord ? (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                {[
                  { key: 'notifyLive' as const, label: 'Notify when station goes LIVE' },
                  { key: 'notifyRecordings' as const, label: 'Notify on new archived recordings' },
                  { key: 'notifySchedules' as const, label: 'Notify about upcoming programmes' },
                ].map((pref) => (
                  <label key={pref.key} className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                    <span>{pref.label}</span>
                    <input
                      type="checkbox"
                      checked={followRecord[pref.key]}
                      onChange={(e) => void updateFollowPrefs(station.stationId, { [pref.key]: e.target.checked })}
                      className="w-4 h-4 accent-[#0B5D3B]"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Follow {station.name} to customize live broadcast, recording, and schedule notifications.
              </p>
            )}
          </div>
        )}

        {/* Previous Broadcasts */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-slate-900">
            <History className="w-4 h-4 text-[#044726]" />
            <h3 className="text-sm font-extrabold">Previous Broadcasts</h3>
          </div>
          {loading ? (
            <p className="text-xs text-slate-500 py-4 text-center">Loading archive…</p>
          ) : recordings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-emerald-200 p-6 text-center text-xs text-slate-500">
              No archived broadcasts published yet.
            </div>
          ) : (
            recordings.map((rec) => {
              const allowDl = rec.permission === 'public_download' || rec.hostUid === user?.uid;
              return (
                <div
                  key={rec.recordingId}
                  className="bg-white rounded-2xl border border-emerald-100 p-3 flex items-center gap-3 shadow-xs"
                >
                  <img
                    src={sanitizeSafeHttpUrl(rec.coverUrl) || FM_MOSQUE_BANNER}
                    alt=""
                    className="w-20 h-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">{rec.title}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {rec.dateLabel} • {rec.startTimeLabel} – {rec.endTimeLabel} ({formatDurationShort(rec.durationSeconds)})
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => void playRecording(rec, true)}
                        className="px-3 py-1 rounded-full bg-[#13B02D] hover:bg-[#16A34A] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-white" /> Play
                      </button>
                      {allowDl && (
                        <button
                          type="button"
                          onClick={() => void downloadRecording(rec)}
                          className="px-3 py-1 rounded-full bg-[#1D63D8] hover:bg-[#1D4ED8] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> Download
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => shareItem(rec.title, `Listen on ${station.name}`)}
                        className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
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
  );
}
