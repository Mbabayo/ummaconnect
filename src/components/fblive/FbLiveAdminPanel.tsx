import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Activity,
  Ban,
  CheckCircle2,
  Radio,
  RefreshCw,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { db } from '../../lib/firebase';
import { formatBytes, formatDuration } from '../../lib/fbLiveTypes';

interface ActiveRelaySummary {
  sessionId: string;
  ownerUid: string;
  title: string;
  quality: string;
  orientation: string;
  status: string;
  uptimeSeconds: number;
  bytesReceived: number;
  destinationCount: number;
  targets: { pageName: string; status: string }[];
}

interface AdminAuditRow {
  id: string;
  actorUid: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}

interface StreamingUserRow {
  ownerUid: string;
  defaultQuality: string;
  defaultOrientation: string;
  suspended: boolean;
}

export function FbLiveAdminPanel() {
  const { user, isAdmin, showToast } = useApp();
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    connections: 0,
    pages: 0,
    totalBroadcasts: 0,
    recordingsCount: 0,
    storageBytes: 0,
    activeCount: 0,
  });
  const [activeRelays, setActiveRelays] = useState<ActiveRelaySummary[]>([]);
  const [userSettings, setUserSettings] = useState<StreamingUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditRow[]>([]);

  const loadAdminFbData = useCallback(async () => {
    if (!isAdmin || !user) return;
    setLoading(true);
    try {
      const [connSnap, pageSnap, histSnap, recSnap, settingsSnap, auditSnap] = await Promise.all([
        getDocs(query(collection(db, 'facebook_connections'), limit(100))),
        getDocs(query(collection(db, 'connected_facebook_pages'), limit(100))),
        getDocs(query(collection(db, 'broadcast_history'), limit(100))),
        getDocs(query(collection(db, 'broadcast_recordings'), limit(100))),
        getDocs(query(collection(db, 'user_streaming_settings'), limit(100))),
        getDocs(query(collection(db, 'admin_audit_logs'), orderBy('createdAt', 'desc'), limit(25))),
      ]);

      const storageBytes = recSnap.docs.reduce((acc, dc) => acc + Number(dc.data().fileSizeBytes || 0), 0);

      let relays: ActiveRelaySummary[] = [];
      try {
        const token = await user.getIdToken();
        const resp = await fetch('/api/fb-live/admin/active-streams', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (resp.ok) {
          const data = (await resp.json()) as { streams?: ActiveRelaySummary[] };
          relays = data.streams || [];
        }
      } catch {
        // ignore
      }

      setActiveRelays(relays);
      setStats({
        connections: connSnap.size,
        pages: pageSnap.size,
        totalBroadcasts: histSnap.size,
        recordingsCount: recSnap.size,
        storageBytes,
        activeCount: relays.length,
      });

      setUserSettings(
        settingsSnap.docs.map((dc) => {
          const d = dc.data();
          return {
            ownerUid: dc.id,
            defaultQuality: String(d.defaultQuality || '720p'),
            defaultOrientation: String(d.defaultOrientation || 'landscape'),
            suspended: Boolean(d.suspended),
          };
        }),
      );

      setAuditLogs(
        auditSnap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            actorUid: String(d.actorUid || ''),
            action: String(d.action || ''),
            targetType: String(d.targetType || ''),
            targetId: String(d.targetId || ''),
            details: String(d.details || ''),
          };
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, user]);

  useEffect(() => {
    loadAdminFbData();
  }, [loadAdminFbData]);

  const logAudit = async (action: string, targetType: 'user' | 'session', targetId: string, details: string) => {
    if (!user) return;
    const logId = `fbaudit_${Date.now()}`;
    await setDoc(doc(db, 'admin_audit_logs', logId), {
      actorUid: user.uid,
      action: action.slice(0, 120),
      targetType,
      targetId: targetId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
      details: details.slice(0, 800),
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  const handleStopStream = async (sessionId: string) => {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      await fetch(`/api/fb-live/stream/${sessionId}/stop`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      await logAudit('FORCE_STOP_STREAM', 'session', sessionId, 'Administrator stopped active live stream.');
      showToast('Live stream stopped.');
      loadAdminFbData();
    } catch {
      showToast('Could not stop live stream.');
    }
  };

  const handleToggleSuspend = async (ownerUid: string, nextSuspended: boolean) => {
    try {
      await updateDoc(doc(db, 'user_streaming_settings', ownerUid), {
        suspended: nextSuspended,
        updatedAt: serverTimestamp(),
      });
      await logAudit(
        nextSuspended ? 'SUSPEND_STREAMER' : 'RESTORE_STREAMER',
        'user',
        ownerUid,
        nextSuspended ? 'Streaming privileges suspended by admin.' : 'Streaming privileges restored by admin.',
      );
      showToast(nextSuspended ? 'User streaming suspended.' : 'User streaming restored.');
      loadAdminFbData();
    } catch {
      showToast('Unable to update user status.');
    }
  };

  if (!isAdmin) return null;

  return (
    <section className="uc-surface rounded-2xl p-6 border-2 border-[#0B5D3B]/30 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#044726] flex items-center gap-2">
            <Radio className="w-4 h-4 text-red-600" /> Facebook Live Studio Administration
          </h2>
          <p className="text-xs uc-text-muted">
            Monitor live broadcasts, manage streaming access, storage usage &amp; security audit logs. Private stream keys and passwords are never visible.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAdminFbData}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Active Live', val: stats.activeCount },
          { label: 'FB Connections', val: stats.connections },
          { label: 'Connected Pages', val: stats.pages },
          { label: 'Total Broadcasts', val: stats.totalBroadcasts },
          { label: 'Recordings', val: stats.recordingsCount },
          { label: 'Storage Used', val: formatBytes(stats.storageBytes) },
        ].map((k) => (
          <div key={k.label} className="rounded-xl p-3 uc-surface-alt border uc-border">
            <div className="text-[11px] uc-text-muted font-semibold">{k.label}</div>
            <div className="text-lg font-extrabold text-[#044726] mt-0.5">{k.val}</div>
          </div>
        ))}
      </div>

      {/* Live Relay Monitor */}
      <div className="space-y-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider uc-text-muted flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-red-600" /> Active Live Broadcasts
        </h3>
        {activeRelays.length === 0 ? (
          <p className="text-xs uc-text-muted">No live Facebook broadcasts running on the relay right now.</p>
        ) : (
          <div className="space-y-2">
            {activeRelays.map((s) => (
              <div key={s.sessionId} className="p-3 rounded-xl bg-red-50/70 border border-red-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-red-700 mr-2">● LIVE</span>
                  <span className="font-bold">{s.title}</span>
                  <span className="uc-text-muted ml-2">
                    {s.quality} ({s.orientation}) · {formatDuration(s.uptimeSeconds)} · {formatBytes(s.bytesReceived)} · {s.destinationCount} target(s)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleStopStream(s.sessionId)}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" /> Stop
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* User Streaming Controls */}
      {userSettings.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider uc-text-muted">Registered Streamers</h3>
          <div className="divide-y uc-border border uc-border rounded-xl overflow-hidden">
            {userSettings.map((u) => (
              <div key={u.ownerUid} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs uc-surface-alt">
                <div>
                  <span className="font-mono font-bold">{u.ownerUid.slice(0, 12)}…</span>
                  <span className="uc-text-muted ml-2">{u.defaultQuality} · {u.defaultOrientation}</span>
                  {u.suspended && (
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                      Suspended
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleSuspend(u.ownerUid, !u.suspended)}
                  className={`px-3 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer ${
                    u.suspended ? 'bg-emerald-600 text-white' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {u.suspended ? <CheckCircle2 className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                  {u.suspended ? 'Restore' : 'Suspend'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Security Audit Logs */}
      <div className="space-y-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider uc-text-muted flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-[#C99A2E]" /> Recent Facebook Live Audit Logs
        </h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs uc-text-muted">No moderation or security events recorded yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-2.5 rounded-lg uc-surface-alt border uc-border text-[11px]">
                <span className="font-bold text-[#044726]">{log.action}</span>
                <span className="uc-text-muted"> · {log.targetType}:{log.targetId} — {log.details}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
