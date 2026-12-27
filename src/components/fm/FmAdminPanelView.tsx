import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Radio,
  Save,
  Settings,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  FIREBASE_STORAGE_RULES_TEMPLATE,
  FIREBASE_STORAGE_RULES_URL,
} from '../../lib/fmStorage';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { useFmPlayer } from '../../context/FmPlayerContext';
import {
  DEFAULT_FM_SETTINGS,
  formatBytes,
  formatDurationShort,
  slugifyStationId,
  toFirestoreSafeId,
  type FmApplication,
  type FmBroadcast,
  type FmProfile,
  type FmRecording,
  type FmReport,
  type FmSettings,
  type FmStation,
} from '../../lib/fmTypes';
import { FmLiveBadge, FmStationLogo } from './FmVisualHelpers';

type AdminTab = 'overview' | 'applications' | 'live' | 'stations' | 'recordings' | 'reports' | 'users' | 'settings' | 'logs';

export function FmAdminPanelView() {
  const { user, isAdmin, showToast } = useApp();
  const { liveBroadcasts } = useFmPlayer();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [applications, setApplications] = useState<FmApplication[]>([]);
  const [stations, setStations] = useState<FmStation[]>([]);
  const [recordings, setRecordings] = useState<FmRecording[]>([]);
  const [reports, setReports] = useState<FmReport[]>([]);
  const [profiles, setProfiles] = useState<FmProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<{ id: string; action: string; target: string; details?: string }[]>([]);
  const [settings, setSettings] = useState<FmSettings>(DEFAULT_FM_SETTINGS);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const writeAuditLog = useCallback(
    async (action: string, target: string, details?: string) => {
      if (!user) return;
      const logId = toFirestoreSafeId(`fm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      await setDoc(doc(db, 'auditLogs', logId), {
        actorUid: user.uid,
        action: action.slice(0, 100),
        target: target.slice(0, 200),
        details: (details || '').slice(0, 1000),
        createdAt: serverTimestamp(),
      }).catch(() => undefined);
    },
    [user]
  );

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [appS, stS, recS, repS, profS, logS, setDocSnap] = await Promise.all([
        getDocs(query(collection(db, 'fmApplications'), limit(100))),
        getDocs(query(collection(db, 'fmStations'), limit(100))),
        getDocs(query(collection(db, 'fmRecordings'), limit(100))),
        getDocs(query(collection(db, 'fmReports'), limit(100))),
        getDocs(query(collection(db, 'fmProfiles'), limit(100))),
        getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(50))).catch(() => null),
        getDoc(doc(db, 'fmSettings', 'global')).catch(() => null),
      ]);

      setApplications(
        appS.docs.map((dc) => {
          const d = dc.data();
          return {
            uid: dc.id,
            fullName: String(d.fullName || ''),
            email: d.email ? String(d.email) : undefined,
            stationName: String(d.stationName || ''),
            stationUsername: String(d.stationUsername || ''),
            logoUrl: d.logoUrl ? String(d.logoUrl) : undefined,
            description: String(d.description || ''),
            category: String(d.category || 'other'),
            country: String(d.country || ''),
            state: String(d.state || ''),
            city: String(d.city || ''),
            contactInfo: String(d.contactInfo || ''),
            rulesAccepted: Boolean(d.rulesAccepted),
            status: (d.status as FmApplication['status']) || 'pending',
            reviewNote: d.reviewNote ? String(d.reviewNote) : undefined,
          };
        })
      );

      setStations(
        stS.docs.map((dc) => {
          const d = dc.data();
          return {
            stationId: dc.id,
            ownerUid: String(d.ownerUid || ''),
            ownerName: String(d.ownerName || ''),
            name: String(d.name || ''),
            username: String(d.username || ''),
            logoUrl: d.logoUrl ? String(d.logoUrl) : undefined,
            description: String(d.description || ''),
            category: String(d.category || 'other'),
            country: String(d.country || ''),
            state: String(d.state || ''),
            city: String(d.city || ''),
            isLive: Boolean(d.isLive),
            activeBroadcastId: d.activeBroadcastId ? String(d.activeBroadcastId) : undefined,
            followersCount: Number(d.followersCount || 0),
            totalListeners: Number(d.totalListeners || 0),
            totalBroadcasts: Number(d.totalBroadcasts || 0),
            totalListeningMinutes: Number(d.totalListeningMinutes || 0),
            status: d.status === 'suspended' ? 'suspended' : 'active',
          };
        })
      );

      setRecordings(
        recS.docs.map((dc) => {
          const d = dc.data();
          return {
            recordingId: dc.id,
            broadcastId: String(d.broadcastId || ''),
            stationId: String(d.stationId || ''),
            stationName: String(d.stationName || ''),
            stationUsername: String(d.stationUsername || ''),
            hostUid: String(d.hostUid || ''),
            hostName: String(d.hostName || ''),
            title: String(d.title || ''),
            description: String(d.description || ''),
            category: String(d.category || 'other'),
            dateLabel: String(d.dateLabel || ''),
            startTimeLabel: String(d.startTimeLabel || ''),
            endTimeLabel: String(d.endTimeLabel || ''),
            durationSeconds: Number(d.durationSeconds || 0),
            fileSizeBytes: Number(d.fileSizeBytes || 0),
            mimeType: String(d.mimeType || 'audio/webm'),
            localOnly: Boolean(d.localOnly),
            permission: (d.permission as FmRecording['permission']) || 'public_download',
            playCount: Number(d.playCount || 0),
            downloadCount: Number(d.downloadCount || 0),
            status: d.status === 'hidden' ? 'hidden' : 'active',
          };
        })
      );

      setReports(
        repS.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            reporterUid: String(d.reporterUid || ''),
            targetType: (d.targetType as FmReport['targetType']) || 'broadcast',
            targetId: String(d.targetId || ''),
            targetLabel: String(d.targetLabel || ''),
            reason: String(d.reason || ''),
            details: d.details ? String(d.details) : undefined,
            status: (d.status as FmReport['status']) || 'pending',
          };
        })
      );

      setProfiles(
        profS.docs.map((dc) => {
          const d = dc.data();
          return {
            uid: dc.id,
            fullName: String(d.fullName || ''),
            username: String(d.username || ''),
            email: d.email ? String(d.email) : undefined,
            country: String(d.country || ''),
            state: String(d.state || ''),
            city: String(d.city || ''),
            suspended: Boolean(d.suspended),
          };
        })
      );

      if (logS) {
        setAuditLogs(
          logS.docs.map((dc) => ({
            id: dc.id,
            action: String(dc.data().action || ''),
            target: String(dc.data().target || ''),
            details: dc.data().details ? String(dc.data().details) : undefined,
          }))
        );
      }

      if (setDocSnap && setDocSnap.exists()) {
        const s = setDocSnap.data();
        setSettings({
          maxRecordingMinutes: Number(s.maxRecordingMinutes || 240),
          maxStorageMbPerStation: Number(s.maxStorageMbPerStation || 1024),
          allowNewApplications: s.allowNewApplications !== false,
          requireEmailVerification: s.requireEmailVerification !== false,
          defaultBitrateKbps: Number(s.defaultBitrateKbps || 64),
          broadcastingRulesText: s.broadcastingRulesText ? String(s.broadcastingRulesText) : DEFAULT_FM_SETTINGS.broadcastingRulesText,
          maintenanceMode: Boolean(s.maintenanceMode),
        });
      }
    } catch {
      showToast('Some admin lists could not load — check permissions.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-2 text-slate-900">
        <ShieldCheck className="w-10 h-10 text-rose-600 mx-auto" />
        <h3 className="text-base font-extrabold">Super Administrator Access Required</h3>
        <p className="text-xs text-slate-500">Sign in with a verified Super Admin account to manage broadcasters and stations.</p>
      </div>
    );
  }

  const handleApplicationDecision = async (app: FmApplication, nextStatus: FmApplication['status']) => {
    if (!user) return;
    const note = (reviewNotes[app.uid] || '').trim();
    try {
      await updateDoc(doc(db, 'fmApplications', app.uid), {
        status: nextStatus,
        reviewNote: note.slice(0, 500),
        updatedAt: serverTimestamp(),
      });

      const stationId = slugifyStationId(app.stationUsername);
      if (nextStatus === 'approved') {
        const stSnap = await getDoc(doc(db, 'fmStations', stationId));
        if (!stSnap.exists()) {
          await setDoc(doc(db, 'fmStations', stationId), {
            stationId,
            ownerUid: app.uid,
            ownerName: app.fullName,
            name: app.stationName,
            username: app.stationUsername,
            logoUrl: app.logoUrl || '',
            coverUrl: '',
            description: app.description,
            category: app.category,
            country: app.country,
            state: app.state,
            city: app.city,
            contactInfo: app.contactInfo,
            socialUrl: '',
            accentColor: '#044726',
            isLive: false,
            activeBroadcastId: '',
            followersCount: 0,
            totalListeners: 0,
            totalBroadcasts: 0,
            totalListeningMinutes: 0,
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(doc(db, 'fmStations', stationId), {
            status: 'active',
            updatedAt: serverTimestamp(),
          });
        }
      } else if (nextStatus === 'suspended') {
        await updateDoc(doc(db, 'fmStations', stationId), {
          status: 'suspended',
          isLive: false,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }

      const nid = toFirestoreSafeId(`app_${app.uid}_${Date.now()}`);
      await setDoc(doc(db, 'fmNotifications', nid), {
        recipientUid: app.uid,
        senderUid: user.uid,
        type: 'application',
        title:
          nextStatus === 'approved'
            ? 'Broadcaster Application Approved!'
            : nextStatus === 'rejected'
            ? 'Broadcaster Application Rejected'
            : nextStatus === 'suspended'
            ? 'Broadcasting Station Suspended'
            : 'Application Status Updated',
        body: note || `Your application for ${app.stationName} is now ${nextStatus}.`,
        targetId: stationId,
        read: false,
        createdAt: serverTimestamp(),
      });

      await writeAuditLog(`FM_APP_${nextStatus.toUpperCase()}`, `${app.stationName} (${app.uid})`, note);
      showToast(`Application ${nextStatus}`);
      void loadAll();
    } catch {
      showToast('Could not update application status.');
    }
  };

  const handleEmergencyStop = async (bc: FmBroadcast) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'fmBroadcasts', bc.broadcastId), {
        status: 'ended',
        listenerCount: 0,
        endedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'fmStations', bc.stationId), {
        isLive: false,
        activeBroadcastId: '',
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
      await writeAuditLog('FM_EMERGENCY_STOP', `${bc.stationName} / ${bc.title}`, bc.broadcastId);
      showToast(`Stopped live broadcast: ${bc.title}`);
      void loadAll();
    } catch {
      showToast('Unable to stop broadcast.');
    }
  };

  const handleToggleStationStatus = async (st: FmStation) => {
    const next = st.status === 'active' ? 'suspended' : 'active';
    try {
      await updateDoc(doc(db, 'fmStations', st.stationId), {
        status: next,
        isLive: next === 'suspended' ? false : st.isLive,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(`FM_STATION_${next.toUpperCase()}`, st.name, st.stationId);
      showToast(`${st.name} is now ${next}`);
      void loadAll();
    } catch {
      showToast('Failed to update station status.');
    }
  };

  const handleToggleUserSuspend = async (p: FmProfile) => {
    try {
      await updateDoc(doc(db, 'fmProfiles', p.uid), {
        suspended: !p.suspended,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(p.suspended ? 'FM_USER_RESTORE' : 'FM_USER_SUSPEND', p.fullName, p.uid);
      showToast(p.suspended ? 'User restored' : 'User suspended');
      void loadAll();
    } catch {
      showToast('Failed to update user status.');
    }
  };

  const handleResolveReport = async (rep: FmReport, next: FmReport['status']) => {
    try {
      await updateDoc(doc(db, 'fmReports', rep.id), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(`FM_REPORT_${next.toUpperCase()}`, rep.targetLabel, rep.reason);
      showToast(`Report marked ${next}`);
      void loadAll();
    } catch {
      showToast('Failed to update report.');
    }
  };

  const handleRemoveRecording = async (recId: string, title: string) => {
    try {
      await deleteDoc(doc(db, 'fmRecordings', recId));
      await writeAuditLog('FM_RECORDING_DELETE', title, recId);
      showToast('Recording removed');
      void loadAll();
    } catch {
      showToast('Failed to delete recording.');
    }
  };

  const handleSaveSettings = async () => {
    try {
      await setDoc(doc(db, 'fmSettings', 'global'), {
        ...settings,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('FM_SETTINGS_UPDATE', 'global', `maxRec=${settings.maxRecordingMinutes}m`);
      showToast('Platform settings saved');
    } catch {
      showToast('Failed to save settings.');
    }
  };

  const totalStorageBytes = recordings.reduce((acc, r) => acc + r.fileSizeBytes, 0);
  const totalLiveListeners = liveBroadcasts.reduce((acc, b) => acc + b.listenerCount, 0);
  const pendingApps = applications.filter((a) => a.status === 'pending').length;
  const approvedApps = applications.filter((a) => a.status === 'approved').length;
  const rejectedApps = applications.filter((a) => a.status === 'rejected').length;
  const suspendedApps = applications.filter((a) => a.status === 'suspended').length;

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'applications', label: `Applications (${pendingApps})` },
    { id: 'live', label: `Live Monitor (${liveBroadcasts.length})` },
    { id: 'stations', label: 'Stations' },
    { id: 'recordings', label: 'Recordings' },
    { id: 'reports', label: `Reports (${reports.filter((r) => r.status === 'pending').length})` },
    { id: 'users', label: 'Users' },
    { id: 'settings', label: 'Settings' },
    { id: 'logs', label: 'Audit Logs' },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-[#044726] via-[#095930] to-[#044726] text-white rounded-3xl p-5 border-2 border-[#FACC15]/70 shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-[#FACC15]" />
          <div>
            <h2 className="text-lg font-extrabold">UMMAH CONNECT LIVE FM — Super Admin</h2>
            <p className="text-xs text-emerald-100">Approve broadcasters, monitor live audio, enforce moderation &amp; inspect logs.</p>
          </div>
        </div>
        <button type="button" onClick={() => void loadAll()} className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer">
          Refresh
        </button>
      </div>

      <div className="flex overflow-x-auto gap-1.5 pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-[#044726] text-white border border-[#FACC15]/70' : 'bg-white text-slate-700 border border-emerald-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <p className="text-xs text-slate-500 text-center py-4">Loading admin dashboard…</p>}

      {tab === 'overview' && (
        <div className="space-y-4 text-slate-900">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Registered FM Users', val: profiles.length },
              { label: 'Approved Broadcasters', val: approvedApps },
              { label: 'Pending Applications', val: pendingApps },
              { label: 'Rejected / Suspended', val: `${rejectedApps} / ${suspendedApps}` },
              { label: 'Total Stations', val: stations.length },
              { label: 'Currently Live', val: liveBroadcasts.length },
              { label: 'Total Live Listeners', val: totalLiveListeners },
              { label: 'Archived Recordings', val: recordings.length },
              { label: 'Audio Storage Used', val: formatBytes(totalStorageBytes) },
              { label: 'Open Reports', val: reports.filter((r) => r.status === 'pending').length },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-2xl border border-emerald-100 p-3.5 shadow-xs">
                <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                <div className="text-xl font-extrabold text-[#044726] mt-0.5">{k.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3 text-xs text-emerald-950">
            <div className="font-extrabold">Production Streaming &amp; Firebase Storage Rules</div>
            <p>
              • Live microphone broadcasting now runs on the built-in <strong>Free Cloud Live Relay</strong> — no LiveKit account or paid API keys required. A single broadcaster upload smoothly fans out to listeners on Android, iOS, tablets, and computers (signed-in or guest), while recordings archive to Firebase Cloud Storage &amp; device cache.
            </p>
            <p>
              • Click <strong>Copy Storage Rules</strong> below, open Firebase Console Storage Rules, paste and press <strong>Publish</strong> to enable global cloud archiving for all recordings.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(FIREBASE_STORAGE_RULES_TEMPLATE);
                    showToast('Firebase Storage rules copied to clipboard!');
                  } catch {
                    showToast('Copy the rules from /storage.rules in your project.');
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-[#044726] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Storage Rules
              </button>
              <a
                href={FIREBASE_STORAGE_RULES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-[#044726] font-bold inline-flex items-center gap-1.5 hover:bg-emerald-100"
              >
                Open Firebase Storage Rules <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <pre className="p-3 rounded-xl bg-[#032D18] text-emerald-100 text-[10.5px] leading-relaxed overflow-x-auto max-h-48">
              {FIREBASE_STORAGE_RULES_TEMPLATE}
            </pre>
          </div>
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-3 text-slate-900">
          {applications.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 text-center text-xs text-slate-500">No broadcaster applications submitted yet.</div>
          ) : (
            applications.map((app) => (
              <div key={app.uid} className="bg-white rounded-2xl border border-emerald-100 p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <FmStationLogo name={app.stationName} logoUrl={app.logoUrl} shape="square" size="sm" />
                    <div>
                      <div className="text-sm font-extrabold">{app.stationName} <span className="text-emerald-700 font-semibold">@{app.stationUsername}</span></div>
                      <div className="text-xs text-slate-600">{app.fullName} · {app.city}, {app.state}, {app.country} · {app.contactInfo}</div>
                    </div>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${
                    app.status === 'approved' ? 'bg-emerald-100 text-emerald-800'
                    : app.status === 'pending' ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                  }`}>{app.status}</span>
                </div>
                <p className="text-xs text-slate-700">{app.description}</p>
                <input
                  value={reviewNotes[app.uid] || ''}
                  onChange={(e) => setReviewNotes((prev) => ({ ...prev, [app.uid]: e.target.value }))}
                  placeholder="Optional review note sent to applicant…"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void handleApplicationDecision(app, 'approved')} className="px-3.5 py-1.5 rounded-xl bg-[#13B02D] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button type="button" onClick={() => void handleApplicationDecision(app, 'rejected')} className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer">
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                  <button type="button" onClick={() => void handleApplicationDecision(app, 'suspended')} className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer">
                    <Ban className="w-3.5 h-3.5" /> Suspend
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'live' && (
        <div className="space-y-3 text-slate-900">
          {liveBroadcasts.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 text-center text-xs text-slate-500">No stations are currently live.</div>
          ) : (
            liveBroadcasts.map((bc) => (
              <div key={bc.broadcastId} className="bg-white rounded-2xl border border-emerald-100 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FmStationLogo name={bc.stationName} logoUrl={bc.stationLogoUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2"><span className="text-sm font-extrabold truncate">{bc.stationName}</span><FmLiveBadge variant={bc.status === 'paused' ? 'paused' : 'live'} size="xs" /></div>
                    <div className="text-xs text-slate-600 truncate">{bc.title} · {bc.hostName} · {bc.listenerCount} listeners</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleEmergencyStop(bc)}
                  className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-white" /> STOP BROADCAST
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'stations' && (
        <div className="space-y-2.5 text-slate-900">
          {stations.map((st) => (
            <div key={st.stationId} className="bg-white rounded-2xl border border-emerald-100 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Radio className="w-4 h-4 text-[#044726]" />
                <div>
                  <div className="text-sm font-extrabold">{st.name} (@{st.username})</div>
                  <div className="text-xs text-slate-500">{st.ownerName} · {st.followersCount} followers · {st.status}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleStationStatus(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  st.status === 'active' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                {st.status === 'active' ? 'Suspend Station' : 'Restore Station'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'recordings' && (
        <div className="space-y-2.5 text-slate-900">
          {recordings.map((r) => (
            <div key={r.recordingId} className="bg-white rounded-2xl border border-emerald-100 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold">{r.title}</div>
                <div className="text-xs text-slate-500">{r.stationName} · {formatDurationShort(r.durationSeconds)} · {formatBytes(r.fileSizeBytes)} · {r.permission}</div>
              </div>
              <button type="button" onClick={() => void handleRemoveRecording(r.recordingId, r.title)} className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-2.5 text-slate-900">
          {reports.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 text-center text-xs text-slate-500">No abuse reports submitted.</div>
          ) : (
            reports.map((rep) => (
              <div key={rep.id} className="bg-white rounded-2xl border border-emerald-100 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-extrabold flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-rose-600" /> {rep.targetLabel}</div>
                  <span className="text-[11px] font-bold uppercase text-slate-500">{rep.status}</span>
                </div>
                <div className="text-xs text-slate-700">Reason: <strong>{rep.reason}</strong> {rep.details ? `— ${rep.details}` : ''}</div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => void handleResolveReport(rep, 'resolved')} className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold cursor-pointer">Mark Resolved</button>
                  <button type="button" onClick={() => void handleResolveReport(rep, 'dismissed')} className="px-3 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">Dismiss</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-4 space-y-3 text-slate-900">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#044726]" />
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name, @username, or email…"
              className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
            />
          </div>
          {profiles
            .filter((p) => {
              const q = userSearch.trim().toLowerCase();
              if (!q) return true;
              return `${p.fullName} ${p.username} ${p.email || ''} ${p.state}`.toLowerCase().includes(q);
            })
            .map((p) => (
              <div key={p.uid} className="p-3 rounded-xl border border-slate-100 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{p.fullName} (@{p.username})</div>
                  <div className="text-slate-500">{p.email || '—'} · {p.city}, {p.state}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleUserSuspend(p)}
                  className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${p.suspended ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-800'}`}
                >
                  {p.suspended ? 'Restore' : 'Suspend'}
                </button>
              </div>
            ))}
        </div>
      )}

      {tab === 'settings' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-3 text-slate-900">
          <div className="flex items-center gap-2 text-[#044726]"><Settings className="w-5 h-5" /><h3 className="text-base font-extrabold">Global FM Settings</h3></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1"><span className="text-xs font-bold">Max Recording (mins)</span><input type="number" value={settings.maxRecordingMinutes} onChange={(e) => setSettings((s) => ({ ...s, maxRecordingMinutes: Number(e.target.value) }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" /></label>
            <label className="block space-y-1"><span className="text-xs font-bold">Storage / Station (MB)</span><input type="number" value={settings.maxStorageMbPerStation} onChange={(e) => setSettings((s) => ({ ...s, maxStorageMbPerStation: Number(e.target.value) }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" /></label>
            <label className="block space-y-1"><span className="text-xs font-bold">Audio Bitrate (kbps)</span><input type="number" value={settings.defaultBitrateKbps} onChange={(e) => setSettings((s) => ({ ...s, defaultBitrateKbps: Number(e.target.value) }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" /></label>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={settings.allowNewApplications} onChange={(e) => setSettings((s) => ({ ...s, allowNewApplications: e.target.checked }))} className="accent-[#0B5D3B]" /> Allow New Broadcaster Applications</label>
            <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={settings.maintenanceMode} onChange={(e) => setSettings((s) => ({ ...s, maintenanceMode: e.target.checked }))} className="accent-[#0B5D3B]" /> Maintenance Mode</label>
          </div>
          <button type="button" onClick={() => void handleSaveSettings()} className="px-4 py-2 rounded-xl bg-[#044726] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"><Save className="w-4 h-4" /> Save Settings</button>
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-4 space-y-2 text-slate-900">
          <div className="flex items-center gap-2 text-[#044726]"><FileText className="w-4 h-4" /><h3 className="text-sm font-extrabold">Immutable Audit Logs</h3></div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No audit entries yet.</p>
          ) : (
            auditLogs.map((l) => (
              <div key={l.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <span className="font-extrabold text-[#044726]">{l.action}</span> · {l.target} {l.details ? `— ${l.details}` : ''}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
