import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Disc3,
  Download,
  Headphones,
  History,
  Mic,
  MicOff,
  Pause,
  Play,
  Radio,
  Save,
  Settings,
  Share2,
  Square,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { useFmPlayer } from '../../context/FmPlayerContext';
import {
  fetchFmServerConfig,
  listAudioInputDevices,
  startBroadcasterSession,
  type ActiveBroadcastController,
} from '../../lib/fmBroadcastEngine';
import {
  deleteRecordingFile,
  syncRecordingStoragePermission,
  uploadRecordingWithFallback,
} from '../../lib/fmStorage';
import {
  DEFAULT_BROADCASTING_RULES,
  FM_CATEGORIES,
  FM_PERMISSION_OPTIONS,
  formatBytes,
  formatDateTimeLabel,
  formatDuration,
  formatDurationShort,
  sanitizeSafeHttpUrl,
  toFirestoreSafeId,
  type FmBroadcast,
  type FmRecording,
  type FmRecordingPermission,
  type FmSchedule,
  type FmServerConfig,
  type FmStation,
} from '../../lib/fmTypes';
import { FmEqualizerBars, FmLiveBadge, FmStationLogo } from './FmVisualHelpers';

type StudioTab =
  | 'studio'
  | 'station'
  | 'history'
  | 'recordings'
  | 'schedule'
  | 'stats'
  | 'followers'
  | 'notifications';

export function FmBroadcasterStudioView({
  station,
  onStationUpdated,
}: {
  station: FmStation;
  onStationUpdated: (next: FmStation) => void;
}) {
  const { user, showToast } = useApp();
  const { playRecording, downloadRecording, shareItem, notifications, markNotificationRead } = useFmPlayer();

  const [tab, setTab] = useState<StudioTab>('studio');
  const [serverConfig, setServerConfig] = useState<FmServerConfig | null>(null);

  // Pre-broadcast form
  const [title, setTitle] = useState('LIVE ISLAMIC LECTURE');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(station.category || 'islamic_lectures');
  const [coverUrl, setCoverUrl] = useState('');
  const [recordEnabled, setRecordEnabled] = useState(true);
  const [recordingPermission, setRecordingPermission] = useState<FmRecordingPermission>('public_download');
  const [rulesChecked, setRulesChecked] = useState(true);

  // Audio device & live state
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [liveState, setLiveState] = useState<'idle' | 'connecting' | 'live' | 'paused' | 'reconnecting' | 'saving'>('idle');
  const [muted, setMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [activeBroadcastId, setActiveBroadcastId] = useState<string | null>(null);
  const [activeRoomName, setActiveRoomName] = useState<string>('');
  const [liveTransport, setLiveTransport] = useState<'cloud_relay' | 'webrtc'>('cloud_relay');
  const [liveListeners, setLiveListeners] = useState<{ uid: string; name: string; status: string }[]>([]);
  const [showListenersModal, setShowListenersModal] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [peakListeners, setPeakListeners] = useState(0);

  const controllerRef = useRef<ActiveBroadcastController | null>(null);
  const timerRef = useRef<number | null>(null);
  const startDateRef = useRef<Date | null>(null);
  const elapsedRef = useRef(0);

  // Station editor state
  const [stName, setStName] = useState(station.name);
  const [stDesc, setStDesc] = useState(station.description);
  const [stCategory, setStCategory] = useState(station.category);
  const [stLogo, setStLogo] = useState(station.logoUrl || '');
  const [stCover, setStCover] = useState(station.coverUrl || '');
  const [stContact, setStContact] = useState(station.contactInfo || '');
  const [stSocial, setStSocial] = useState(station.socialUrl || '');
  const [savingStation, setSavingStation] = useState(false);

  // Dashboard lists
  const [history, setHistory] = useState<FmBroadcast[]>([]);
  const [recordings, setRecordings] = useState<FmRecording[]>([]);
  const [schedules, setSchedules] = useState<FmSchedule[]>([]);
  const [followerRows, setFollowerRows] = useState<{ id: string; name: string; notifyLive: boolean }[]>([]);

  // Scheduler form
  const [schTitle, setSchTitle] = useState('');
  const [schDesc, setSchDesc] = useState('');
  const [schCategory, setSchCategory] = useState(station.category || 'islamic_lectures');
  const [schFor, setSchFor] = useState('');
  const [schMinutes, setSchMinutes] = useState(60);

  useEffect(() => {
    void fetchFmServerConfig().then(setServerConfig);
    void listAudioInputDevices().then(setAudioDevices);
  }, []);

  const refreshLists = useCallback(async () => {
    try {
      const hq = query(
        collection(db, 'fmBroadcasts'),
        where('stationId', '==', station.stationId),
        orderBy('startedAt', 'desc'),
        limit(30)
      );
      const hs = await getDocs(hq);
      setHistory(
        hs.docs.map((dc) => {
          const d = dc.data();
          return {
            broadcastId: dc.id,
            stationId: String(d.stationId || ''),
            stationName: String(d.stationName || ''),
            stationUsername: String(d.stationUsername || ''),
            hostUid: String(d.hostUid || ''),
            hostName: String(d.hostName || ''),
            title: String(d.title || ''),
            description: String(d.description || ''),
            category: String(d.category || 'other'),
            country: String(d.country || ''),
            state: String(d.state || ''),
            city: String(d.city || ''),
            roomName: String(d.roomName || ''),
            transport:
              d.transport === 'cloud_relay'
                ? 'cloud_relay'
                : d.transport === 'livekit'
                ? 'livekit'
                : 'webrtc',
            recordEnabled: Boolean(d.recordEnabled),
            recordingPermission: (d.recordingPermission as FmRecordingPermission) || 'public_download',
            status: (d.status as FmBroadcast['status']) || 'ended',
            listenerCount: Number(d.listenerCount || 0),
            peakListeners: Number(d.peakListeners || 0),
            durationSeconds: Number(d.durationSeconds || 0),
          };
        })
      );
    } catch {
      // ignore
    }

    try {
      const rq = query(
        collection(db, 'fmRecordings'),
        where('stationId', '==', station.stationId),
        orderBy('createdAt', 'desc'),
        limit(40)
      );
      const rs = await getDocs(rq);
      setRecordings(
        rs.docs.map((dc) => {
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
            permission: (d.permission as FmRecordingPermission) || 'public_download',
            playCount: Number(d.playCount || 0),
            downloadCount: Number(d.downloadCount || 0),
            status: d.status === 'hidden' ? 'hidden' : 'active',
          };
        })
      );
    } catch {
      // ignore
    }

    try {
      const sq = query(
        collection(db, 'fmSchedules'),
        where('stationId', '==', station.stationId),
        limit(25)
      );
      const ss = await getDocs(sq);
      setSchedules(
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
            status: (d.status as FmSchedule['status']) || 'scheduled',
          };
        })
      );
    } catch {
      // ignore
    }

    try {
      const fq = query(
        collection(db, 'fmFollowers'),
        where('stationId', '==', station.stationId),
        limit(50)
      );
      const fs = await getDocs(fq);
      setFollowerRows(
        fs.docs.map((dc) => ({
          id: dc.id,
          name: String(dc.data().followerName || 'Listener'),
          notifyLive: Boolean(dc.data().notifyLive),
        }))
      );
    } catch {
      // ignore
    }
  }, [station.stationId]);

  useEffect(() => {
    void refreshLists();
  }, [refreshLists]);

  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (controllerRef.current) {
        void controllerRef.current.stop();
      }
    };
  }, []);

  const handleStartBroadcast = async () => {
    if (!user) return;
    if (!title.trim() || title.trim().length < 2) {
      showToast('Enter a programme title before going live.');
      return;
    }
    if (!rulesChecked) {
      showToast('Please accept the broadcasting rules before going live.');
      return;
    }

    const broadcastId = toFirestoreSafeId(`bc_${station.stationId}_${Date.now()}`);
    const roomName = `fm_${broadcastId.slice(0, 50)}`;

    try {
      setLiveState('connecting');
      const ctrl = await startBroadcasterSession({
        broadcastId,
        roomName,
        displayName: station.ownerName || user.displayName || station.name,
        deviceId: selectedDeviceId || undefined,
        recordEnabled,
        bitrateKbps: serverConfig?.defaultBitrateKbps || 64,
        callbacks: {
          onLevel: (lv) => setMicLevel(lv),
          onListenersChange: (list) => {
            setLiveListeners(list);
            setPeakListeners((p) => Math.max(p, list.length));
            updateDoc(doc(db, 'fmBroadcasts', broadcastId), {
              listenerCount: list.length,
              peakListeners: Math.max(peakListeners, list.length),
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          },
          onStateChange: (st) => {
            if (st === 'live') setLiveState('live');
            if (st === 'paused') setLiveState('paused');
            if (st === 'reconnecting') setLiveState('reconnecting');
          },
          onError: (msg) => showToast(msg),
        },
      });

      controllerRef.current = ctrl;
      setLiveTransport(ctrl.transport);
      setActiveBroadcastId(broadcastId);
      setActiveRoomName(roomName);
      setMuted(false);
      setElapsedSec(0);
      setPeakListeners(0);
      startDateRef.current = new Date();

      await setDoc(doc(db, 'fmBroadcasts', broadcastId), {
        broadcastId,
        stationId: station.stationId,
        stationName: station.name,
        stationUsername: station.username,
        stationLogoUrl: sanitizeSafeHttpUrl(station.logoUrl),
        hostUid: user.uid,
        hostName: station.ownerName || user.displayName || 'Broadcaster',
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 1000),
        category,
        coverUrl: sanitizeSafeHttpUrl(coverUrl),
        country: station.country,
        state: station.state,
        city: station.city,
        roomName,
        transport: ctrl.transport,
        recordEnabled,
        recordingPermission,
        status: 'live',
        listenerCount: 0,
        peakListeners: 0,
        durationSeconds: 0,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'fmStations', station.stationId), {
        isLive: true,
        activeBroadcastId: broadcastId,
        totalBroadcasts: increment(1),
        updatedAt: serverTimestamp(),
      });
      onStationUpdated({ ...station, isLive: true, activeBroadcastId: broadcastId, totalBroadcasts: station.totalBroadcasts + 1 });

      // Refresh device labels after permission grant
      void listAudioInputDevices().then(setAudioDevices);

      // Notify followers subscribed to live alerts (best-effort, capped to 25)
      followerRows
        .filter((f) => f.notifyLive)
        .slice(0, 25)
        .forEach((f) => {
          // Extract follower UID if stored; doc id is stationId_uid
          const suffix = f.id.startsWith(`${station.stationId}_`)
            ? f.id.slice(station.stationId.length + 1)
            : '';
          if (suffix) {
            const nid = toFirestoreSafeId(`nl_${broadcastId}_${suffix}`);
            setDoc(doc(db, 'fmNotifications', nid), {
              recipientUid: suffix,
              senderUid: user.uid,
              type: 'live',
              title: `${station.name} IS NOW LIVE!`,
              body: title.trim().slice(0, 140),
              targetId: broadcastId,
              read: false,
              createdAt: serverTimestamp(),
            }).catch(() => undefined);
          }
        });

      timerRef.current = window.setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);

      setLiveState('live');
      showToast('YOU ARE LIVE! Published to Live Audio worldwide.');
    } catch (err) {
      setLiveState('idle');
      showToast(err instanceof Error ? err.message : 'Unable to start live broadcast.');
    }
  };

  const handleTogglePause = () => {
    const ctrl = controllerRef.current;
    if (!ctrl || !activeBroadcastId) return;
    if (liveState === 'live') {
      ctrl.setPaused(true);
      setLiveState('paused');
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      updateDoc(doc(db, 'fmBroadcasts', activeBroadcastId), {
        status: 'paused',
        durationSeconds: elapsedRef.current,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
      showToast('Broadcast paused');
    } else if (liveState === 'paused') {
      ctrl.setPaused(false);
      setLiveState('live');
      timerRef.current = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
      updateDoc(doc(db, 'fmBroadcasts', activeBroadcastId), {
        status: 'live',
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
      showToast('Broadcast resumed');
    }
  };

  const handleToggleMute = () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const next = !muted;
    ctrl.setMuted(next);
    setMuted(next);
    showToast(next ? 'Microphone muted' : 'Microphone unmuted');
  };

  const handleSwitchDevice = async (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    if (controllerRef.current) {
      try {
        await controllerRef.current.switchInputDevice(deviceId);
        showToast('Audio input switched');
      } catch {
        showToast('Could not switch microphone device.');
      }
    }
  };

  const handleEndBroadcast = async () => {
    const ctrl = controllerRef.current;
    const bcId = activeBroadcastId;
    if (!ctrl || !bcId || !user) return;

    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setLiveState('saving');
    const finalSeconds = Math.max(1, elapsedRef.current);
    const startDt = startDateRef.current ?? new Date(Date.now() - finalSeconds * 1000);
    const endDt = new Date();

    const recordedBlob = await ctrl.stop();
    controllerRef.current = null;

    try {
      await updateDoc(doc(db, 'fmBroadcasts', bcId), {
        status: 'ended',
        listenerCount: 0,
        peakListeners,
        durationSeconds: finalSeconds,
        endedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'fmStations', station.stationId), {
        isLive: false,
        activeBroadcastId: '',
        totalListeners: increment(peakListeners),
        totalListeningMinutes: increment(Number((finalSeconds / 60).toFixed(2))),
        updatedAt: serverTimestamp(),
      });
      onStationUpdated({ ...station, isLive: false, activeBroadcastId: '' });
    } catch {
      // ignore
    }

    if (recordEnabled && recordedBlob && recordedBlob.size > 0) {
      const recId = toFirestoreSafeId(`rec_${bcId}`);
      setUploadPct(10);
      const uploaded = await uploadRecordingWithFallback(
        station.stationId,
        recId,
        recordedBlob,
        (pct) => setUploadPct(pct),
        { hostUid: user.uid, permission: recordingPermission }
      );
      const startLabels = formatDateTimeLabel(startDt);
      const endLabels = formatDateTimeLabel(endDt);

      await setDoc(doc(db, 'fmRecordings', recId), {
        recordingId: recId,
        broadcastId: bcId,
        stationId: station.stationId,
        stationName: station.name,
        stationUsername: station.username,
        stationLogoUrl: sanitizeSafeHttpUrl(station.logoUrl),
        hostUid: user.uid,
        hostName: station.ownerName || user.displayName || 'Broadcaster',
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 1000),
        category,
        coverUrl: sanitizeSafeHttpUrl(coverUrl),
        dateLabel: startLabels.dateLabel,
        startTimeLabel: startLabels.timeLabel,
        endTimeLabel: endLabels.timeLabel,
        durationSeconds: finalSeconds,
        fileSizeBytes: uploaded.fileSizeBytes,
        mimeType: uploaded.mimeType,
        storagePath: uploaded.storagePath || '',
        storageUrl: uploaded.storageUrl || '',
        localOnly: uploaded.localOnly,
        permission: recordingPermission,
        playCount: 0,
        downloadCount: 0,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(
        doc(db, 'fmStorageUsage', station.stationId),
        {
          stationId: station.stationId,
          ownerUid: user.uid,
          totalBytes: uploaded.fileSizeBytes,
          recordingsCount: recordings.length + 1,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => undefined);

      showToast(
        uploaded.localOnly
          ? 'Broadcast ended & recording saved locally (ready to play/download).'
          : 'Broadcast ended & recording archived to cloud storage!'
      );
    } else {
      showToast('Broadcast ended.');
    }

    setUploadPct(0);
    setLiveState('idle');
    setActiveBroadcastId(null);
    setLiveListeners([]);
    setMicLevel(0);
    void refreshLists();
  };

  const handleSaveStation = async () => {
    if (!stName.trim()) {
      showToast('Station name is required.');
      return;
    }
    setSavingStation(true);
    try {
      const cleanLogo = sanitizeSafeHttpUrl(stLogo);
      const cleanCover = sanitizeSafeHttpUrl(stCover);
      const cleanSocial = sanitizeSafeHttpUrl(stSocial);
      await updateDoc(doc(db, 'fmStations', station.stationId), {
        name: stName.trim().slice(0, 100),
        description: stDesc.trim().slice(0, 1200),
        category: stCategory,
        logoUrl: cleanLogo,
        coverUrl: cleanCover,
        contactInfo: stContact.trim().slice(0, 200),
        socialUrl: cleanSocial,
        updatedAt: serverTimestamp(),
      });
      onStationUpdated({
        ...station,
        name: stName.trim(),
        description: stDesc.trim(),
        category: stCategory,
        logoUrl: cleanLogo,
        coverUrl: cleanCover,
        contactInfo: stContact.trim(),
        socialUrl: cleanSocial,
      });
      showToast('Station profile saved');
    } catch {
      showToast('Unable to update station profile.');
    } finally {
      setSavingStation(false);
    }
  };

  const handleUpdateRecordingPermission = async (recId: string, perm: FmRecordingPermission) => {
    try {
      await updateDoc(doc(db, 'fmRecordings', recId), {
        permission: perm,
        updatedAt: serverTimestamp(),
      });
      const target = recordings.find((r) => r.recordingId === recId);
      if (target?.storagePath) {
        await syncRecordingStoragePermission(target.storagePath, perm);
      }
      setRecordings((prev) => prev.map((r) => (r.recordingId === recId ? { ...r, permission: perm } : r)));
      showToast('Recording permission updated');
    } catch {
      showToast('Could not update permission.');
    }
  };

  const handleDeleteRecording = async (rec: FmRecording) => {
    try {
      await deleteDoc(doc(db, 'fmRecordings', rec.recordingId));
      await deleteRecordingFile(rec.recordingId, rec.storagePath);
      setRecordings((prev) => prev.filter((r) => r.recordingId !== rec.recordingId));
      showToast('Recording deleted');
    } catch {
      showToast('Could not delete recording.');
    }
  };

  const handleCreateSchedule = async () => {
    if (!user || !schTitle.trim() || !schFor.trim()) {
      showToast('Enter title and date/time for the programme.');
      return;
    }
    const sid = toFirestoreSafeId(`sch_${station.stationId}_${Date.now()}`);
    try {
      await setDoc(doc(db, 'fmSchedules', sid), {
        scheduleId: sid,
        stationId: station.stationId,
        stationName: station.name,
        ownerUid: user.uid,
        title: schTitle.trim().slice(0, 140),
        description: schDesc.trim().slice(0, 800),
        category: schCategory,
        scheduledFor: schFor.trim().slice(0, 40),
        durationMinutes: Math.max(5, Math.min(720, Number(schMinutes) || 60)),
        status: 'scheduled',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSchTitle('');
      setSchDesc('');
      setSchFor('');
      showToast('Programme scheduled');
      void refreshLists();
    } catch {
      showToast('Failed to schedule programme.');
    }
  };

  const handleCancelSchedule = async (scheduleId: string) => {
    try {
      await updateDoc(doc(db, 'fmSchedules', scheduleId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setSchedules((prev) => prev.map((s) => (s.scheduleId === scheduleId ? { ...s, status: 'cancelled' } : s)));
      showToast('Schedule cancelled');
    } catch {
      showToast('Unable to cancel schedule.');
    }
  };

  const totalStorageBytes = recordings.reduce((acc, r) => acc + r.fileSizeBytes, 0);
  const topRecording = [...recordings].sort((a, b) => b.playCount - a.playCount)[0];
  const isBroadcasting = liveState === 'live' || liveState === 'paused' || liveState === 'reconnecting';

  const navItems: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'studio', label: 'Live Studio', icon: Mic },
    { id: 'station', label: 'My Station', icon: Radio },
    { id: 'recordings', label: 'Recordings', icon: Disc3 },
    { id: 'history', label: 'History', icon: History },
    { id: 'schedule', label: 'Schedule', icon: CalendarPlus },
    { id: 'stats', label: 'Statistics', icon: BarChart3 },
    { id: 'followers', label: 'Followers', icon: Users },
    { id: 'notifications', label: 'Alerts', icon: Bell },
  ];

  return (
    <div className="space-y-4">
      {/* Studio KPI Strip */}
      <div className="bg-gradient-to-r from-[#044726] via-[#0A5C32] to-[#044726] text-white rounded-3xl p-4 sm:p-5 border-2 border-[#FACC15]/70 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <FmStationLogo name={station.name} logoUrl={station.logoUrl} shape="circle" size="md" ring />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold truncate">{station.name}</h2>
                {isBroadcasting && <FmLiveBadge variant={liveState === 'paused' ? 'paused' : 'live'} size="xs" />}
              </div>
              <p className="text-xs text-[#FACC15] font-semibold">@{station.username} · Broadcaster Dashboard</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-black/30 border border-white/20 text-[11px] font-bold">
            Engine: {serverConfig?.cloudRelayEnabled !== false ? 'Free Cloud Live Relay' : 'Built-in WebRTC Live'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          {[
            { label: 'Total Broadcasts', val: station.totalBroadcasts },
            { label: 'Listening Hours', val: (station.totalListeningMinutes / 60).toFixed(1) },
            { label: 'Live Listeners', val: isBroadcasting ? liveListeners.length : 0 },
            { label: 'Followers', val: station.followersCount },
          ].map((k) => (
            <div key={k.label} className="bg-black/25 rounded-2xl p-2.5 border border-white/10">
              <div className="text-lg font-extrabold text-[#FACC15]">{k.val}</div>
              <div className="text-[11px] text-emerald-100">{k.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex overflow-x-auto gap-1.5 pb-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#044726] text-white border border-[#FACC15]/70 shadow-sm'
                  : 'bg-white text-slate-700 border border-emerald-100 hover:bg-emerald-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 1. LIVE AUDIO BROADCASTING STUDIO */}
      {tab === 'studio' && (
        <div className="bg-white rounded-3xl border border-emerald-100 shadow-sm p-4 sm:p-6 space-y-5 text-slate-900">
          {isBroadcasting ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#043D20] via-[#065A2E] to-[#022A15] text-white p-5 space-y-4 border border-[#FACC15]/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <FmLiveBadge variant={liveState === 'paused' ? 'paused' : 'live'} size="md" />
                  <div className="flex items-center gap-3 text-xs font-bold">
                    <span className="font-mono text-base text-[#FACC15]">{formatDuration(elapsedSec)}</span>
                    <button
                      type="button"
                      onClick={() => setShowListenersModal(true)}
                      className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" /> {liveListeners.length} Listeners
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-extrabold">{title}</h3>
                  <p className="text-xs text-emerald-100/90 mt-0.5">
                    {description || 'Live microphone broadcast'} · {liveTransport === 'cloud_relay' ? 'Free Cloud Live Relay' : 'WebRTC P2P Direct'}
                  </p>
                </div>

                {/* Live Microphone Level VU Meter */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-emerald-100">
                    <span className="inline-flex items-center gap-1.5">
                      <FmEqualizerBars playing={liveState === 'live' && !muted} count={6} />
                      {muted ? 'MICROPHONE MUTED' : liveState === 'paused' ? 'BROADCAST PAUSED' : 'ON AIR — MICROPHONE LIVE'}
                    </span>
                    <span>{recordEnabled ? '● RECORDING ON' : 'Recording Off'}</span>
                  </div>
                  <div className="h-3 w-full bg-black/40 rounded-full overflow-hidden border border-white/15">
                    <div
                      className="h-full bg-gradient-to-r from-[#22C55E] via-[#FACC15] to-[#EF4444] transition-all duration-75"
                      style={{ width: `${muted || liveState === 'paused' ? 0 : Math.max(4, Math.round(micLevel * 100))}%` }}
                    />
                  </div>
                </div>

                {/* All 9 Required Broadcasting Controls */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="py-3 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-emerald-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {liveState === 'paused' ? <Play className="w-4 h-4 fill-emerald-950" /> : <Pause className="w-4 h-4 fill-emerald-950" />}
                    {liveState === 'paused' ? 'RESUME BROADCAST' : 'PAUSE BROADCAST'}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className={`py-3 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      muted ? 'bg-slate-600 text-white hover:bg-slate-500' : 'bg-[#16A34A] text-white hover:bg-[#22C55E]'
                    }`}
                  >
                    {muted ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    {muted ? 'UNMUTE MICROPHONE' : 'MUTE MICROPHONE'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowListenersModal(true)}
                    className="py-3 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Users className="w-4 h-4" /> VIEW LISTENERS
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      shareItem(
                        `LIVE: ${station.name} — ${title}`,
                        'Tune in live on UMMAH CONNECT LIVE FM!'
                      )
                    }
                    className="py-3 px-3 rounded-xl bg-[#1D63D8] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" /> SHARE LIVE BROADCAST
                  </button>

                  <select
                    value={selectedDeviceId}
                    onChange={(e) => void handleSwitchDevice(e.target.value)}
                    aria-label="Switch audio input"
                    className="py-2.5 px-3 rounded-xl bg-black/35 border border-white/25 text-white text-xs font-bold cursor-pointer"
                  >
                    <option value="" className="text-slate-900">SWITCH AUDIO INPUT</option>
                    {audioDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId} className="text-slate-900">
                        {d.label || `Microphone ${idx + 1}`}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => void handleEndBroadcast()}
                    className="py-3 px-3 rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-white" /> END BROADCAST
                  </button>
                </div>

                {activeRoomName && (
                  <p className="text-[11px] text-emerald-200/80 text-center">
                    Room ID: {activeRoomName} · Keep this screen open (or audio backgrounded) for uninterrupted microphone capture.
                  </p>
                )}
              </div>
            </div>
          ) : liveState === 'saving' ? (
            <div className="p-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#16A34A] mx-auto animate-pulse" />
              <div className="text-sm font-extrabold">Archiving your broadcast recording… {uploadPct > 0 ? `${uploadPct}%` : ''}</div>
              <p className="text-xs text-slate-500">Do not close this page until archiving completes.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-[#044726]">Go Live From Your Device Microphone</h3>
                <p className="text-xs text-slate-500">
                  Enter your programme details below. Once you press START LIVE BROADCAST, your station publishes immediately on the public LIVE AUDIO page.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700">Programme Title *</span>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., LIVE ISLAMIC LECTURE"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0B5D3B] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700">Programme Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-[#0B5D3B] focus:outline-none"
                  >
                    {FM_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">Programme Description</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Understanding Islamic Knowledge — brief overview for listeners…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0B5D3B] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700">Audio Input Microphone</span>
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => setSelectedDeviceId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Default Device Microphone</option>
                    {audioDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Microphone ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700">Programme Cover URL (optional)</span>
                  <input
                    value={coverUrl}
                    onChange={(e) => setCoverUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </label>
              </div>

              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-2.5">
                <label className="flex items-center justify-between text-xs font-bold text-slate-800 cursor-pointer">
                  <span>Automatically record this live broadcast</span>
                  <input
                    type="checkbox"
                    checked={recordEnabled}
                    onChange={(e) => setRecordEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#0B5D3B]"
                  />
                </label>

                {recordEnabled && (
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-emerald-900">Archived Recording Permission</span>
                    <select
                      value={recordingPermission}
                      onChange={(e) => setRecordingPermission(e.target.value as FmRecordingPermission)}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 text-xs bg-white"
                    >
                      {FM_PERMISSION_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label} — {p.desc}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rulesChecked}
                  onChange={(e) => setRulesChecked(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#0B5D3B]"
                />
                <span>{DEFAULT_BROADCASTING_RULES}</span>
              </label>

              <button
                type="button"
                disabled={liveState === 'connecting'}
                onClick={() => void handleStartBroadcast()}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#22D63B] to-[#0E9A27] hover:brightness-105 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-60"
              >
                <Mic className="w-5 h-5" />
                {liveState === 'connecting' ? 'CONNECTING MICROPHONE…' : 'START LIVE BROADCAST'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. STATION SETTINGS */}
      {tab === 'station' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-4 text-slate-900">
          <div className="flex items-center gap-2 text-[#044726]">
            <Settings className="w-5 h-5" />
            <h3 className="text-base font-extrabold">Station Profile &amp; Appearance</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-bold">Station Name</span>
              <input value={stName} onChange={(e) => setStName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold">Category</span>
              <select value={stCategory} onChange={(e) => setStCategory(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                {FM_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold">Logo Image URL</span>
              <input value={stLogo} onChange={(e) => setStLogo(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold">Cover Image URL</span>
              <input value={stCover} onChange={(e) => setStCover(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold">Contact Info</span>
              <input value={stContact} onChange={(e) => setStContact(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold">Social / Website URL</span>
              <input value={stSocial} onChange={(e) => setStSocial(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-bold">Station Description</span>
            <textarea value={stDesc} onChange={(e) => setStDesc(e.target.value)} rows={3} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </label>
          <button
            type="button"
            disabled={savingStation}
            onClick={() => void handleSaveStation()}
            className="px-5 py-2.5 rounded-xl bg-[#044726] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" /> {savingStation ? 'Saving…' : 'Save Station Settings'}
          </button>
        </div>
      )}

      {/* 3. MY RECORDINGS MANAGER */}
      {tab === 'recordings' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-3 text-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-[#044726]">My Archived Recordings ({recordings.length})</h3>
            <span className="text-xs font-bold text-slate-500">Storage Used: {formatBytes(totalStorageBytes)}</span>
          </div>
          {recordings.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No recordings yet. Enable recording before starting a live broadcast.</p>
          ) : (
            recordings.map((rec) => (
              <div key={rec.recordingId} className="rounded-2xl border border-emerald-100 bg-[#F8FAF6] p-3 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold truncate">{rec.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {rec.dateLabel} · {formatDurationShort(rec.durationSeconds)} · {formatBytes(rec.fileSizeBytes)} · {rec.playCount} plays · {rec.downloadCount} downloads
                    </div>
                  </div>
                  <select
                    value={rec.permission}
                    onChange={(e) => void handleUpdateRecordingPermission(rec.recordingId, e.target.value as FmRecordingPermission)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-bold"
                  >
                    {FM_PERMISSION_OPTIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void playRecording(rec, true)}
                    className="px-3 py-1 rounded-full bg-[#13B02D] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-white" /> Play
                  </button>
                  <button
                    type="button"
                    onClick={() => void downloadRecording(rec)}
                    className="px-3 py-1 rounded-full bg-[#1D63D8] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRecording(rec)}
                    className="px-3 py-1 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 4. BROADCAST HISTORY */}
      {tab === 'history' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-2.5 text-slate-900">
          <h3 className="text-base font-extrabold text-[#044726]">Broadcast History ({history.length})</h3>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Your past live broadcasts will appear here.</p>
          ) : (
            history.map((b) => (
              <div key={b.broadcastId} className="p-3 rounded-2xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{b.title}</div>
                  <div className="text-[11px] text-slate-500">
                    Peak {b.peakListeners} listeners · {formatDurationShort(b.durationSeconds)} · {b.transport === 'cloud_relay' ? 'Cloud Relay' : b.transport === 'livekit' ? 'Legacy SFU' : 'WebRTC'}
                  </div>
                </div>
                <FmLiveBadge variant={b.status === 'live' ? 'live' : b.status === 'paused' ? 'paused' : 'ended'} size="xs" />
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. PROGRAMME SCHEDULER */}
      {tab === 'schedule' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-4 text-slate-900">
          <h3 className="text-base font-extrabold text-[#044726]">Schedule Upcoming Programme</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input value={schTitle} onChange={(e) => setSchTitle(e.target.value)} placeholder="Programme title" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <input value={schFor} onChange={(e) => setSchFor(e.target.value)} placeholder="e.g., Friday 1:00 PM WAT" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <select value={schCategory} onChange={(e) => setSchCategory(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              {FM_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <input type="number" min={5} max={720} value={schMinutes} onChange={(e) => setSchMinutes(Number(e.target.value))} placeholder="Duration (mins)" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <textarea value={schDesc} onChange={(e) => setSchDesc(e.target.value)} rows={2} placeholder="Brief description" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          <button type="button" onClick={() => void handleCreateSchedule()} className="px-4 py-2 rounded-xl bg-[#044726] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
            <CalendarPlus className="w-4 h-4" /> Publish Schedule
          </button>

          <div className="space-y-2 pt-3 border-t border-slate-100">
            {schedules.filter((s) => s.status !== 'cancelled').map((s) => (
              <div key={s.scheduleId} className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold">{s.title}</div>
                  <div className="text-[11px] text-emerald-800"><Clock className="w-3 h-3 inline mr-1" />{s.scheduledFor} ({s.durationMinutes}m)</div>
                </div>
                <button type="button" onClick={() => void handleCancelSchedule(s.scheduleId)} className="text-[11px] font-bold text-rose-700 hover:underline cursor-pointer">
                  Cancel
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. LISTENER STATISTICS */}
      {tab === 'stats' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-4 text-slate-900">
          <h3 className="text-base font-extrabold text-[#044726]">Station Analytics</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-emerald-50"><div className="text-xs text-slate-500">Total Listeners</div><div className="text-xl font-extrabold text-[#044726]">{station.totalListeners}</div></div>
            <div className="p-3 rounded-2xl bg-emerald-50"><div className="text-xs text-slate-500">Archived Shows</div><div className="text-xl font-extrabold text-[#044726]">{recordings.length}</div></div>
            <div className="p-3 rounded-2xl bg-emerald-50"><div className="text-xs text-slate-500">Storage Used</div><div className="text-xl font-extrabold text-[#044726]">{formatBytes(totalStorageBytes)}</div></div>
            <div className="p-3 rounded-2xl bg-emerald-50"><div className="text-xs text-slate-500">Total Hours</div><div className="text-xl font-extrabold text-[#044726]">{(station.totalListeningMinutes / 60).toFixed(1)}h</div></div>
          </div>
          {topRecording && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3">
              <Headphones className="w-6 h-6 text-amber-700 shrink-0" />
              <div>
                <div className="text-[11px] font-bold text-amber-800 uppercase">Most Popular Programme</div>
                <div className="text-sm font-extrabold">{topRecording.title} ({topRecording.playCount} plays)</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. FOLLOWERS */}
      {tab === 'followers' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-2.5 text-slate-900">
          <h3 className="text-base font-extrabold text-[#044726]">Station Followers ({station.followersCount})</h3>
          {followerRows.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Listeners who follow your station will appear here.</p>
          ) : (
            followerRows.map((f) => (
              <div key={f.id} className="p-2.5 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                <span className="font-bold">{f.name}</span>
                <span className={f.notifyLive ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                  {f.notifyLive ? 'Live Alerts ON' : 'Alerts Off'}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* 8. NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-2.5 text-slate-900">
          <h3 className="text-base font-extrabold text-[#044726]">Notifications</h3>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No notifications right now.</p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => void markNotificationRead(n.id)}
                className={`w-full text-left p-3 rounded-xl border cursor-pointer ${
                  n.read ? 'bg-white border-slate-100' : 'bg-emerald-50 border-emerald-200'
                }`}
              >
                <div className="text-xs font-extrabold">{n.title}</div>
                <div className="text-[11px] text-slate-600">{n.body}</div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Live Listeners Modal */}
      {showListenersModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-label="Active Listeners">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 space-y-3 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-extrabold text-[#044726] flex items-center gap-2">
                <Volume2 className="w-5 h-5" /> Active Listeners ({liveListeners.length})
              </h4>
              <button type="button" onClick={() => setShowListenersModal(false)} className="text-xs font-bold text-slate-500 cursor-pointer">Close</button>
            </div>
            {liveListeners.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Waiting for listeners to tune in…</p>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-1.5">
                {liveListeners.map((l) => (
                  <div key={l.uid} className="p-2 rounded-xl bg-emerald-50 flex items-center justify-between text-xs">
                    <span className="font-bold">{l.name}</span>
                    <span className="text-emerald-700 font-semibold capitalize">{l.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
