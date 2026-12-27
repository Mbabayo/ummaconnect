import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  Eye,
  Film,
  Flashlight,
  Image as ImageIcon,
  Layers,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Settings2,
  Square,
  Type,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { FbLiveStudioEngine } from '../../lib/fbLiveEngine';
import { saveLocalVideoRecording } from '../../lib/fbLiveStorage';
import { setPublicChannelActiveVideo } from '../../lib/fbPublicChannels';
import {
  DEFAULT_STUDIO_SCENES,
  FB_CATEGORIES,
  formatBytes,
  formatDuration,
  type BroadcastPrivacy,
  type FbEngagementData,
  type FbPageRecord,
  type FbStudioOverlays,
  type FbStudioScene,
  type VideoOrientation,
  type VideoQuality,
} from '../../lib/fbLiveTypes';

interface FbLiveStudioPanelProps {
  userUid: string | null;
  userName: string;
  isEmailVerified: boolean;
  pages: FbPageRecord[];
  selectedPageIds: string[];
  onToggleSelectPage: (pageId: string) => void;
  defaultOrientation: VideoOrientation;
  defaultQuality: VideoQuality;
  defaultRecordLocally: boolean;
  defaultCountdown: number;
  defaultLowerThirdName: string;
  defaultLowerThirdOrg: string;
  defaultWatermark: string;
  getToken: () => Promise<string>;
  onNotify: (msg: string) => void;
  onBroadcastFinished: () => void;
  onGoToPages: () => void;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
}

export function FbLiveStudioPanel({
  userUid,
  userName,
  isEmailVerified,
  pages,
  selectedPageIds,
  onToggleSelectPage,
  defaultOrientation,
  defaultQuality,
  defaultRecordLocally,
  defaultCountdown,
  defaultLowerThirdName,
  defaultLowerThirdOrg,
  defaultWatermark,
  getToken,
  onNotify,
  onBroadcastFinished,
  onGoToPages,
  isFullScreen = false,
  onToggleFullScreen,
}: FbLiveStudioPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FbLiveStudioEngine | null>(null);

  // Device & media states
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [micMuted, setMicMuted] = useState(false);
  const [micVolume, setMicVolume] = useState(1);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [videoPaused, setVideoPaused] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  // Background music
  const [musicName, setMusicName] = useState<string | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.28);

  // Broadcast config
  const [title, setTitle] = useState('Live Islamic Lecture — Ummah Connect');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(FB_CATEGORIES[0]);
  const [privacy, setPrivacy] = useState<BroadcastPrivacy>('EVERYONE');
  const [orientation, setOrientation] = useState<VideoOrientation>(defaultOrientation);
  const [quality, setQuality] = useState<VideoQuality>(defaultQuality);
  const [recordLocally, setRecordLocally] = useState(defaultRecordLocally);
  const [countdownSec, setCountdownSec] = useState(defaultCountdown);

  // Production scenes & overlays
  const [scenes, setScenes] = useState<FbStudioScene[]>(DEFAULT_STUDIO_SCENES);
  const [activeSceneId, setActiveSceneId] = useState<string>(DEFAULT_STUDIO_SCENES[0].id);
  const [newSceneName, setNewSceneName] = useState('');
  const [overlays, setOverlays] = useState<FbStudioOverlays>({
    textOverlay: '',
    textOverlayPosition: 'bottom',
    textOverlayColor: '#FFFFFF',
    imageOverlayUrl: null,
    imageOverlaySize: 0.14,
    watermarkText: defaultWatermark || 'UMMAH CONNECT',
    showWatermark: true,
    showLowerThird: true,
    lowerThirdPresenter: defaultLowerThirdName || userName,
    lowerThirdOrg: defaultLowerThirdOrg || 'UMMAH CONNECT',
    lowerThirdTitle: 'Live Islamic Lecture',
  });
  const [toolTab, setToolTab] = useState<'scenes' | 'overlays' | 'audio' | 'settings'>('settings');
  const [toolsDrawerOpen, setToolsDrawerOpen] = useState(false);

  // Live session lifecycle
  const [confirmStartOpen, setConfirmStartOpen] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [countdownActive, setCountdownActive] = useState<number | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [startingLive, setStartingLive] = useState(false);
  const [stoppingLive, setStoppingLive] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bitrateKbps, setBitrateKbps] = useState(0);
  const [bytesSent, setBytesSent] = useState(0);
  const [reconnects, setReconnects] = useState(0);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [relayTargets, setRelayTargets] = useState<{ pageId: string; pageName: string; status: string; lastError: string | null }[]>([]);
  const [engagement, setEngagement] = useState<FbEngagementData | null>(null);
  const [startedAtLabel, setStartedAtLabel] = useState<string>('');
  const [pipActive, setPipActive] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const activePageNamesRef = useRef<string[]>([]);
  const publishedVideoPageIdsRef = useRef<string[]>([]);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const selectedPages = pages.filter((p) => selectedPageIds.includes(p.pageId));
  const usesDirectRtmps = selectedPages.some((p) => p.connectionType !== 'meta_oauth');

  // Initialize Canvas Compositor Engine
  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new FbLiveStudioEngine(canvasRef.current, scenes[0], overlays);
    engine.setOrientation(orientation);
    engine.setQuality(quality);
    engine.setOnPiPChange((active) => setPipActive(active));
    engineRef.current = engine;

    const meter = window.setInterval(() => {
      setAudioLevel(engine.getAudioLevel());
    }, 100);

    return () => {
      window.clearInterval(meter);
      engine.setOnPiPChange(null);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setOrientation(orientation);
  }, [orientation]);

  useEffect(() => {
    engineRef.current?.setQuality(quality);
  }, [quality]);

  useEffect(() => {
    engineRef.current?.setOverlays(overlays);
  }, [overlays]);

  useEffect(() => {
    const sc = scenes.find((s) => s.id === activeSceneId);
    if (sc) engineRef.current?.setScene(sc);
  }, [scenes, activeSceneId]);

  useEffect(() => {
    setOverlays((prev) => ({ ...prev, lowerThirdTitle: title }));
  }, [title]);

  // Keep screen awake (Wake Lock) & show lock-screen live notification (Media Session) while broadcasting
  useEffect(() => {
    if (!isLive) {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      setWakeLockActive(false);
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        try {
          navigator.mediaSession.playbackState = 'none';
        } catch {
          // ignore
        }
      }
      return;
    }

    const requestWakeLock = async () => {
      const wl = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (!wl) return;
      try {
        const sentinel = await wl.request('screen');
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
      } catch {
        setWakeLockActive(false);
      }
    };

    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `LIVE: ${title.trim() || 'Broadcast'}`,
          artist: selectedPages.map((p) => p.pageName).join(', ') || 'UMMAH CONNECT',
          album: 'UMMAH CONNECT Live Studio',
          artwork: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
        });
        navigator.mediaSession.playbackState = 'playing';
        navigator.mediaSession.setActionHandler('pause', () => {
          setConfirmEndOpen(true);
        });
        navigator.mediaSession.setActionHandler('play', () => {
          // Broadcast already active
        });
      } catch {
        // ignore
      }
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      setWakeLockActive(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLive, title]);

  // Live timer & engagement poller
  useEffect(() => {
    if (!isLive || !activeSessionId) return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);

    const engPoller = window.setInterval(async () => {
      try {
        const token = await getToken();
        const resp = await fetch(`/api/fb-live/stream/${activeSessionId}/engagement`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (resp.ok) {
          setEngagement((await resp.json()) as FbEngagementData);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 8000);

    const healthPoller = window.setInterval(async () => {
      try {
        const token = await getToken();
        const resp = await fetch(`/api/fb-live/stream/${activeSessionId}/health`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          status?: string;
          lastError?: string | null;
          targets?: { pageId: string; pageName: string; status: string; lastError: string | null }[];
        };
        if (Array.isArray(data.targets)) {
          setRelayTargets(data.targets);
          const failed = data.targets.find((t) => t.status === 'error' && t.lastError);
          if (failed?.lastError) {
            setStreamError(`${failed.pageName}: ${failed.lastError}`);
          }
        }
        if (data.status === 'error' && data.lastError) {
          setStreamError(data.lastError);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 3000);

    return () => {
      window.clearInterval(timer);
      window.clearInterval(engPoller);
      window.clearInterval(healthPoller);
    };
  }, [isLive, activeSessionId, getToken]);

  const refreshDevices = async () => {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setMicDevices(list.filter((d) => d.kind === 'audioinput'));
    } catch {
      // ignore
    }
  };

  const startCameraPreview = async (mode: 'user' | 'environment' = facingMode, audioId?: string) => {
    if (!engineRef.current) return;
    setCameraError(null);
    const res = await engineRef.current.startCamera({
      facingMode: mode,
      audioDeviceId: audioId ?? (selectedMicId || undefined),
    });
    if (res.error) {
      setCameraReady(false);
      setCameraError(res.error);
    } else {
      setCameraReady(true);
      setFacingMode(mode);
      setTorchSupported(res.torchSupported);
      refreshDevices();
    }
  };

  const handleSwitchCamera = async (targetMode?: 'user' | 'environment') => {
    const next = targetMode || (facingMode === 'user' ? 'environment' : 'user');
    await startCameraPreview(next);
  };

  const handleToggleTorch = async () => {
    if (!engineRef.current) return;
    const next = !torchOn;
    const ok = await engineRef.current.setTorch(next);
    if (ok) setTorchOn(next);
    else onNotify('Flashlight is not supported on this camera.');
  };

  const handleToggleMicMute = () => {
    const next = !micMuted;
    setMicMuted(next);
    engineRef.current?.setMicMuted(next);
  };

  const handleToggleVideoPause = () => {
    const next = !videoPaused;
    setVideoPaused(next);
    engineRef.current?.setVideoPaused(next);
  };

  const handleToggleScreenShare = async () => {
    if (!engineRef.current) return;
    if (screenSharing) {
      engineRef.current.stopScreenShare();
      setScreenSharing(false);
      setActiveSceneId('scene-cam');
      return;
    }
    const res = await engineRef.current.startScreenShare();
    if (res.ok) {
      setScreenSharing(true);
      setActiveSceneId('scene-screen');
      onNotify('Screen sharing active.');
    } else if (res.error) {
      onNotify(res.error);
    }
  };

  const handleTogglePiP = async () => {
    if (!engineRef.current) return;
    const res = await engineRef.current.togglePictureInPicture();
    if (!res.ok && res.error) {
      onNotify(res.error);
    } else if (res.active) {
      onNotify('Floating window active — you can now open Facebook or another app alongside UMMAH CONNECT.');
    }
  };

  const handleOverlayImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setOverlays((prev) => ({ ...prev, imageOverlayUrl: String(reader.result) }));
      onNotify('Image overlay loaded.');
    };
    reader.readAsDataURL(file);
  };

  const handleMusicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !engineRef.current) return;
    await engineRef.current.loadBackgroundMusic(file);
    engineRef.current.setMusicVolume(musicVolume);
    setMusicName(file.name);
    setMusicPlaying(false);
    onNotify(`Background audio loaded: ${file.name}`);
  };

  const handleAddScene = () => {
    const name = newSceneName.trim();
    if (!name) return;
    const id = `scene_${Date.now()}`;
    setScenes((prev) => [
      ...prev,
      {
        id,
        name,
        mode: 'camera',
        bgColor: '#043D20',
        headline: name,
        showLowerThird: true,
        showWatermark: true,
        showTextOverlay: true,
        showImageOverlay: true,
      },
    ]);
    setActiveSceneId(id);
    setNewSceneName('');
  };

  const openGoLiveConfirmation = () => {
    setStreamError(null);
    if (!userUid || !isEmailVerified) {
      setStreamError('Please sign in with a verified UMMAH CONNECT account before going live.');
      return;
    }
    if (selectedPages.length === 0) {
      setStreamError('Please select at least one connected Facebook Page before going live.');
      return;
    }
    if (!title.trim()) {
      setStreamError('Please enter a broadcast title.');
      return;
    }
    setConfirmStartOpen(true);
  };

  const executeGoLive = async () => {
    setConfirmStartOpen(false);
    setStartingLive(true);
    setStreamError(null);

    try {
      // Ensure camera is active if on camera scene
      if (!cameraReady && scenes.find((s) => s.id === activeSceneId)?.mode === 'camera') {
        await startCameraPreview(facingMode);
      }

      // Run pre-broadcast countdown
      if (countdownSec > 0) {
        for (let i = countdownSec; i >= 1; i -= 1) {
          setCountdownActive(i);
          engineRef.current?.setCountdown(i);
          await new Promise((r) => setTimeout(r, 1000));
        }
        setCountdownActive(null);
        engineRef.current?.setCountdown(null);
      }

      const sessionId = `fblive_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const token = await getToken();
      const startResp = await fetch('/api/fb-live/stream/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId,
          title: title.trim(),
          description: description.trim(),
          privacy,
          quality,
          orientation,
          pageIds: selectedPages.map((p) => p.pageId),
        }),
      });
      const startData = (await startResp.json()) as {
        ok?: boolean;
        error?: string;
        destinations?: { pageId: string; pageName: string; method: string; fbVideoUrl?: string; error?: string }[];
      };
      if (!startResp.ok || !startData.ok) {
        throw new Error(startData.error || 'Could not start Facebook Live relay.');
      }

      const enc = engineRef.current?.startEncoding({
        sessionId,
        recordLocally,
        getToken,
        onStats: (st) => {
          setBitrateKbps(st.bitrateKbps);
          setBytesSent(st.bytesSent);
          if (typeof st.reconnects === 'number') setReconnects(st.reconnects);
          if (st.error) setStreamError(st.error);
        },
      });
      if (!enc?.ok) {
        await fetch(`/api/fb-live/stream/${sessionId}/stop`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
        throw new Error(enc?.error || 'Could not start browser video encoding.');
      }

      activePageNamesRef.current = selectedPages.map((p) => p.pageName);
      const publishedIds: string[] = [];
      for (const dest of startData.destinations || []) {
        if (dest.fbVideoUrl && dest.pageId) {
          publishedIds.push(dest.pageId);
          void setPublicChannelActiveVideo(dest.pageId, dest.fbVideoUrl);
        }
      }
      publishedVideoPageIdsRef.current = publishedIds;
      setActiveSessionId(sessionId);
      setElapsedSec(0);
      setBytesSent(0);
      setBitrateKbps(0);
      setReconnects(0);
      setRelayTargets(selectedPages.map((p) => ({ pageId: p.pageId, pageName: p.pageName, status: 'starting', lastError: null })));
      setStartedAtLabel(new Date().toLocaleString());
      setIsLive(true);
      onNotify(`Sending live video to ${selectedPages.map((p) => p.pageName).join(', ')}…`);

      // Record session metadata in Firestore (strictly non-secret)
      if (userUid) {
        setDoc(doc(db, 'streaming_sessions', sessionId), {
          sessionId,
          ownerUid: userUid,
          ownerName: userName.slice(0, 120) || 'Broadcaster',
          title: title.trim().slice(0, 160),
          description: description.trim().slice(0, 1200),
          category: category.slice(0, 80),
          privacy,
          orientation,
          quality,
          destinationPageIds: selectedPages.map((p) => p.pageId).slice(0, 10),
          status: 'live',
          bitrateKbps: 0,
          fps: 30,
          durationSeconds: 0,
          recordLocally,
          startedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    } catch (err) {
      setCountdownActive(null);
      engineRef.current?.setCountdown(null);
      setStreamError(err instanceof Error ? err.message : 'Unable to start live broadcast.');
    } finally {
      setStartingLive(false);
    }
  };

  const executeEndLive = async () => {
    setConfirmEndOpen(false);
    if (!activeSessionId) return;
    setStoppingLive(true);

    try {
      const sid = activeSessionId;
      const finalDuration = elapsedSec;
      const encResult = (await engineRef.current?.stopEncoding()) || {
        blob: null,
        mimeType: 'video/webm',
        bytesSent: 0,
        reconnectCount: 0,
      };

      const token = await getToken();
      await fetch(`/api/fb-live/stream/${sid}/stop`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});

      // Save local recording to IndexedDB
      let recordingId: string | undefined;
      if (recordLocally && encResult.blob && encResult.blob.size > 0) {
        recordingId = `rec_${Date.now()}`;
        await saveLocalVideoRecording(
          {
            recordingId,
            sessionId: sid,
            title: title.trim() || 'Facebook Live Broadcast',
            pageName: activePageNamesRef.current.join(', ') || 'Facebook Page',
            durationSeconds: finalDuration,
            fileSizeBytes: encResult.blob.size,
            mimeType: encResult.mimeType,
            storageLocation: 'local_indexeddb',
            createdAtMs: Date.now(),
          },
          encResult.blob,
        );
        if (userUid) {
          setDoc(doc(db, 'broadcast_recordings', recordingId), {
            recordingId,
            ownerUid: userUid,
            sessionId: sid,
            title: title.trim().slice(0, 160),
            pageName: activePageNamesRef.current.join(', ').slice(0, 140),
            durationSeconds: finalDuration,
            fileSizeBytes: encResult.blob.size,
            mimeType: encResult.mimeType.slice(0, 80),
            storageLocation: 'local_indexeddb',
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      }

      // Close session & log history in Firestore
      if (userUid) {
        updateDoc(doc(db, 'streaming_sessions', sid), {
          status: 'ended',
          durationSeconds: finalDuration,
          endedAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});

        const historyId = `hist_${sid}`;
        setDoc(doc(collection(db, 'broadcast_history'), historyId), {
          historyId,
          ownerUid: userUid,
          sessionId: sid,
          pageNames: activePageNamesRef.current.slice(0, 10),
          title: title.trim().slice(0, 160),
          description: description.trim().slice(0, 1200),
          category: category.slice(0, 80),
          orientation,
          quality,
          durationSeconds: finalDuration,
          status: 'completed',
          ...(recordingId ? { recordingId } : {}),
          peakViewers: engagement?.liveViews ?? 0,
          startedAtLabel,
          endedAtLabel: new Date().toLocaleString(),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }

      for (const pageId of publishedVideoPageIdsRef.current) {
        void setPublicChannelActiveVideo(pageId, null);
      }
      publishedVideoPageIdsRef.current = [];

      setIsLive(false);
      setActiveSessionId(null);
      setRelayTargets([]);
      setEngagement(null);
      onNotify(recordingId ? 'Broadcast ended & recording saved locally.' : 'Broadcast ended.');
      onBroadcastFinished();
    } finally {
      setStoppingLive(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Live Status Bar */}
      {isLive && (
        <div className="rounded-2xl bg-[#043D20] text-white p-3.5 sm:p-4 border-2 border-red-500 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-2.5 py-1 rounded-full bg-red-600 text-white text-xs font-extrabold tracking-wider animate-pulse inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" /> LIVE
            </span>
            <span className="font-mono text-sm font-bold text-[#FACC15]">{formatDuration(elapsedSec)}</span>
            <span className="text-xs text-emerald-100">
              {selectedPages.map((p) => p.pageName).join(', ')}
            </span>
            <span className="text-xs text-emerald-100/80 inline-flex items-center gap-1">
              <Wifi className="w-3.5 h-3.5 text-[#FACC15]" /> {bitrateKbps} kbps · {quality} · {formatBytes(bytesSent)}
            </span>
            {reconnects > 0 && (
              <span className="text-[11px] bg-amber-500/25 text-amber-200 px-2 py-0.5 rounded-full">
                Reconnects: {reconnects}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setConfirmEndOpen(true)}
            disabled={stoppingLive}
            className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-current" /> END LIVE
          </button>
          {relayTargets.length > 0 && (
            <div className="w-full pt-2 border-t border-white/15 flex flex-wrap items-center gap-2 text-[11px]">
              {relayTargets.map((t) => (
                <span
                  key={t.pageId}
                  className={`px-2 py-0.5 rounded-full font-bold ${
                    t.status === 'live'
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : t.status === 'error'
                        ? 'bg-rose-500/35 text-rose-100'
                        : 'bg-amber-500/25 text-amber-100'
                  }`}
                >
                  {t.pageName}: {t.status === 'live' ? 'Sending to Facebook' : t.status === 'error' ? 'Relay Error' : 'Connecting…'}
                </span>
              ))}
              {wakeLockActive && (
                <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-100">
                  Screen Awake
                </span>
              )}
              {pipActive && (
                <span className="px-2 py-0.5 rounded-full font-bold bg-blue-500/30 text-blue-100">
                  Floating Window On
                </span>
              )}
            </div>
          )}
          {usesDirectRtmps && (
            <div className="w-full text-[11px] text-amber-100 bg-amber-500/15 border border-amber-300/30 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Using another app?</strong> Tap <strong>FLOAT / PiP</strong> to keep a floating window on top while opening <strong>Facebook Live Producer</strong> (tap <strong>Go Live</strong> once your preview appears).
              </span>
              <button
                type="button"
                onClick={handleTogglePiP}
                className="px-2.5 py-1 rounded-lg bg-[#FACC15] text-emerald-950 font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
                {pipActive ? 'CLOSE PiP' : 'FLOAT / PiP'}
              </button>
            </div>
          )}
        </div>
      )}

      {streamError && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
          <span>{streamError}</span>
        </div>
      )}

      <div className={isFullScreen ? 'flex-1 min-h-0 flex flex-col gap-2 relative' : 'space-y-3 relative'}>
        {/* Large PRISM-Style Preview Canvas + Transport Controls */}
        <div className={isFullScreen ? 'flex-1 min-h-0 flex flex-col gap-2' : 'space-y-3'}>
          <div className={`rounded-2xl overflow-hidden bg-[#021F11] border-2 border-[#0B5D3B] shadow-xl flex items-center justify-center relative ${isFullScreen ? 'flex-1 min-h-[260px]' : ''}`}>
            <canvas
              ref={canvasRef}
              className={`block ${
                isFullScreen
                  ? orientation === 'portrait'
                    ? 'h-full max-h-[calc(100vh-195px)] w-auto max-w-full aspect-[9/16] mx-auto'
                    : 'w-full h-full max-h-[calc(100vh-195px)] object-contain aspect-video'
                  : orientation === 'portrait'
                    ? 'w-full max-h-[580px] max-w-[340px] mx-auto aspect-[9/16]'
                    : 'w-full aspect-video max-h-[600px]'
              }`}
            />

            {/* Floating Studio Drawer & Full-Screen Trigger Bar */}
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setToolsDrawerOpen((o) => !o)}
                aria-expanded={toolsDrawerOpen}
                className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 backdrop-blur-md shadow cursor-pointer transition-all ${
                  toolsDrawerOpen
                    ? 'bg-[#FACC15] text-emerald-950'
                    : 'bg-[#043D20]/85 hover:bg-[#0B5D3B] text-white border border-[#C99A2E]/60'
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Studio Tools</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${toolsDrawerOpen ? 'rotate-180' : ''}`} />
              </button>
              {onToggleFullScreen && (
                <button
                  type="button"
                  onClick={onToggleFullScreen}
                  className="p-2 rounded-xl bg-[#043D20]/85 hover:bg-[#0B5D3B] text-[#FACC15] border border-[#C99A2E]/60 backdrop-blur-md shadow cursor-pointer"
                  title={isFullScreen ? 'Exit full screen view' : 'Expand to full screen view'}
                  aria-label={isFullScreen ? 'Exit full screen view' : 'Expand to full screen view'}
                >
                  {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              )}
            </div>

            {!cameraReady && !isLive && scenes.find((s) => s.id === activeSceneId)?.mode === 'camera' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-white p-4 text-center gap-3">
                <Camera className="w-10 h-10 text-[#FACC15]" />
                <p className="text-sm font-bold">Enable Camera &amp; Microphone Preview</p>
                {cameraError && <p className="text-xs text-rose-300 max-w-sm">{cameraError}</p>}
                <button
                  type="button"
                  onClick={() => startCameraPreview(facingMode)}
                  className="px-5 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#084A2F] border border-[#FACC15] text-white text-xs font-extrabold cursor-pointer"
                >
                  Allow Camera &amp; Mic
                </button>
              </div>
            )}
          </div>

          {/* Primary Studio Control Bar */}
          <div className="uc-surface rounded-2xl p-3 border uc-border flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {!cameraReady ? (
                <button
                  type="button"
                  onClick={() => startCameraPreview(facingMode)}
                  className="px-3 py-2 rounded-xl bg-[#0B5D3B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Start Camera
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleToggleMicMute}
                    className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      micMuted ? 'bg-rose-600 text-white' : 'uc-surface-alt border uc-border'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {micMuted ? 'UNMUTE MIC' : 'MUTE MIC'}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleVideoPause}
                    className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      videoPaused ? 'bg-amber-500 text-white' : 'uc-surface-alt border uc-border'
                    }`}
                  >
                    {videoPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {videoPaused ? 'RESUME VIDEO' : 'PAUSE VIDEO'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchCamera()}
                    className="px-2.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    title="Switch camera"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> SWITCH
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchCamera('user')}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${facingMode === 'user' ? 'bg-emerald-100 text-emerald-950' : 'uc-surface-alt border uc-border'}`}
                  >
                    FRONT
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchCamera('environment')}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${facingMode === 'environment' ? 'bg-emerald-100 text-emerald-950' : 'uc-surface-alt border uc-border'}`}
                  >
                    REAR
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleTorch}
                    disabled={!torchSupported}
                    title={torchSupported ? 'Toggle Flashlight' : 'Flashlight unavailable on this camera'}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                      torchOn ? 'bg-[#FACC15] text-emerald-950' : 'uc-surface-alt border uc-border'
                    }`}
                  >
                    <Flashlight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleToggleScreenShare}
                className={`px-2.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  screenSharing ? 'bg-blue-600 text-white' : 'uc-surface-alt border uc-border'
                }`}
              >
                <MonitorUp className="w-3.5 h-3.5" /> {screenSharing ? 'STOP SHARE' : 'SCREEN SHARE'}
              </button>

              <button
                type="button"
                onClick={handleTogglePiP}
                className={`px-2.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  pipActive ? 'bg-[#FACC15] text-emerald-950' : 'uc-surface-alt border uc-border'
                }`}
                title="Keep live preview floating over other apps (Picture-in-Picture)"
              >
                <PictureInPicture2 className="w-3.5 h-3.5" /> {pipActive ? 'CLOSE PiP' : 'FLOAT / PiP'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !speakerMuted;
                  setSpeakerMuted(next);
                  engineRef.current?.setSpeakerMuted(next);
                }}
                className="px-2.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-bold cursor-pointer"
                title="Speaker monitor control"
              >
                {speakerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>

            {!isLive ? (
              <button
                type="button"
                onClick={openGoLiveConfirmation}
                disabled={startingLive || countdownActive !== null}
                className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                {countdownActive !== null ? `LIVE IN ${countdownActive}…` : startingLive ? 'CONNECTING…' : 'START LIVE'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmEndOpen(true)}
                className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" /> END LIVE
              </button>
            )}
          </div>

          {/* Live Audio VU Meter */}
          <div className="uc-surface rounded-xl px-4 py-2 border uc-border flex items-center gap-3">
            <span className="text-[11px] font-bold uc-text-muted shrink-0">MIC LEVEL</span>
            <div className="flex-1 h-2.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${audioLevel > 0.85 ? 'bg-red-500' : audioLevel > 0.55 ? 'bg-amber-400' : 'bg-[#0B5D3B]'}`}
                style={{ width: `${Math.round(audioLevel * 100)}%` }}
              />
            </div>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold shrink-0 cursor-pointer">
              <input
                type="checkbox"
                checked={recordLocally}
                onChange={(e) => setRecordLocally(e.target.checked)}
                disabled={isLive}
              />
              <Film className="w-3.5 h-3.5 text-[#0B5D3B]" /> Record Locally
            </label>
          </div>

          {/* Live Engagement Card (honestly gated if Direct RTMPS) */}
          {isLive && (
            <div className="uc-surface rounded-2xl p-4 border uc-border space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#044726] flex items-center gap-1.5">
                  <MessageCircle className="w-4 h-4 text-[#C99A2E]" /> Live Viewers &amp; Facebook Comments
                </h3>
                {engagement?.supported && engagement.liveViews !== null && (
                  <span className="text-xs font-bold inline-flex items-center gap-1 text-[#0B5D3B]">
                    <Eye className="w-3.5 h-3.5" /> {engagement.liveViews} viewers
                  </span>
                )}
              </div>
              {!engagement?.supported ? (
                <p className="text-xs uc-text-muted">
                  Live Facebook viewer counts, comments &amp; reactions require official Meta OAuth with approved <span className="font-mono">pages_read_engagement</span> permission. In Direct RTMPS mode, monitor comments directly inside Facebook Live Producer.
                </p>
              ) : engagement.comments.length === 0 ? (
                <p className="text-xs uc-text-muted">Waiting for live comments from Facebook…</p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {engagement.comments.map((c) => (
                    <div key={c.id} className="text-xs p-2 rounded-lg uc-surface-alt">
                      <span className="font-bold text-[#044726]">{c.author}: </span>
                      <span>{c.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* COLLAPSIBLE DROPDOWN DRAWER: Studio Production Tools */}
        {toolsDrawerOpen && (
          <>
            <div
              className="fixed inset-0 z-[43] bg-black/35 backdrop-blur-[1px]"
              onClick={() => setToolsDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed left-2 right-2 sm:left-auto sm:right-4 top-16 sm:top-20 sm:w-[390px] z-[44] uc-surface rounded-2xl border-2 border-[#C99A2E]/70 shadow-2xl overflow-hidden">
              <div className="bg-[#043D20] text-white px-4 py-2.5 flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#FACC15] inline-flex items-center gap-1.5">
                  <Settings2 className="w-3.5 h-3.5" /> Studio Tools Drawer
                </span>
                <button
                  type="button"
                  onClick={() => setToolsDrawerOpen(false)}
                  className="p-1 rounded-lg hover:bg-white/15 text-emerald-100 cursor-pointer"
                  aria-label="Close studio tools drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 border-b uc-border text-[11px] font-extrabold">
                {[
                  { id: 'settings', label: 'Setup', icon: Settings2 },
                  { id: 'scenes', label: 'Scenes', icon: Layers },
                  { id: 'overlays', label: 'Overlays', icon: Type },
                  { id: 'audio', label: 'Audio', icon: Music },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = toolTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setToolTab(t.id as typeof toolTab)}
                      className={`py-2.5 flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                        active ? 'bg-[#0B5D3B] text-[#FACC15]' : 'hover:bg-emerald-50 uc-text-muted'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="p-4 space-y-3.5 max-h-[65vh] overflow-y-auto">
            {toolTab === 'settings' && (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold text-[#044726]">Broadcast Destination</label>
                    <button type="button" onClick={onGoToPages} className="text-[11px] font-bold text-[#1877F2] hover:underline cursor-pointer">
                      Manage Pages
                    </button>
                  </div>
                  {pages.length === 0 ? (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      No Pages connected. Go to <strong>My Pages</strong> to add your Facebook Page destination.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {pages.map((p) => {
                        const checked = selectedPageIds.includes(p.pageId);
                        return (
                          <label
                            key={p.pageId}
                            className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer ${
                              checked ? 'border-[#0B5D3B] bg-emerald-50/70' : 'uc-border uc-surface-alt'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isLive}
                              onChange={() => onToggleSelectPage(p.pageId)}
                            />
                            <span className="font-bold truncate flex-1">{p.pageName}</span>
                            <span className="text-[10px] uc-text-muted">{p.connectionType === 'meta_oauth' ? 'OAuth' : 'RTMPS'}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Broadcast Title *</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={160}
                    className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    maxLength={1200}
                    className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                    placeholder="Programme details for Facebook viewers…"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                    >
                      {FB_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Privacy</label>
                    <select
                      value={privacy}
                      onChange={(e) => setPrivacy(e.target.value as BroadcastPrivacy)}
                      className="w-full px-2.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                    >
                      <option value="EVERYONE">Public</option>
                      <option value="ALL_FRIENDS">Friends</option>
                      <option value="SELF">Only Me (Test)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">Orientation</label>
                    <select
                      value={orientation}
                      disabled={isLive}
                      onChange={(e) => setOrientation(e.target.value as VideoOrientation)}
                      className="w-full px-2.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                    >
                      <option value="landscape">Landscape (16:9)</option>
                      <option value="portrait">Portrait (9:16)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Video Quality</label>
                    <select
                      value={quality}
                      disabled={isLive}
                      onChange={(e) => setQuality(e.target.value as VideoQuality)}
                      className="w-full px-2.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                    >
                      <option value="360p">360p (Data Saver)</option>
                      <option value="480p">480p (Standard)</option>
                      <option value="720p">720p (HD)</option>
                      <option value="1080p">1080p (Full HD)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Pre-Broadcast Countdown</label>
                  <select
                    value={countdownSec}
                    onChange={(e) => setCountdownSec(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                  >
                    <option value={0}>No Countdown</option>
                    <option value={3}>3 seconds</option>
                    <option value={5}>5 seconds</option>
                  </select>
                </div>
              </>
            )}

            {toolTab === 'scenes' && (
              <div className="space-y-3">
                <p className="text-xs uc-text-muted">Switch live between scenes cleanly during your broadcast.</p>
                <div className="grid grid-cols-2 gap-2">
                  {scenes.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setActiveSceneId(sc.id)}
                      className={`p-3 rounded-xl border-2 text-left text-xs font-bold cursor-pointer transition-all ${
                        activeSceneId === sc.id
                          ? 'border-[#0B5D3B] bg-[#043D20] text-[#FACC15]'
                          : 'uc-border uc-surface-alt hover:border-[#0B5D3B]'
                      }`}
                    >
                      <div className="truncate">{sc.name}</div>
                      <div className="text-[10px] opacity-75 capitalize mt-0.5">{sc.mode}</div>
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 pt-2 border-t uc-border">
                  <input
                    value={newSceneName}
                    onChange={(e) => setNewSceneName(e.target.value)}
                    placeholder="New scene name…"
                    className="flex-1 px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddScene}
                    className="px-3 py-1.5 rounded-xl bg-[#0B5D3B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>
            )}

            {toolTab === 'overlays' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold flex items-center justify-between">
                    <span>Lower Third Banner</span>
                    <input
                      type="checkbox"
                      checked={overlays.showLowerThird}
                      onChange={(e) => setOverlays((p) => ({ ...p, showLowerThird: e.target.checked }))}
                    />
                  </label>
                  <input
                    value={overlays.lowerThirdPresenter}
                    onChange={(e) => setOverlays((p) => ({ ...p, lowerThirdPresenter: e.target.value }))}
                    placeholder="Presenter Name"
                    className="w-full px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs"
                  />
                  <input
                    value={overlays.lowerThirdOrg}
                    onChange={(e) => setOverlays((p) => ({ ...p, lowerThirdOrg: e.target.value }))}
                    placeholder="Organization / Station"
                    className="w-full px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs"
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t uc-border">
                  <label className="text-xs font-extrabold flex items-center justify-between">
                    <span>Watermark</span>
                    <input
                      type="checkbox"
                      checked={overlays.showWatermark}
                      onChange={(e) => setOverlays((p) => ({ ...p, showWatermark: e.target.checked }))}
                    />
                  </label>
                  <input
                    value={overlays.watermarkText}
                    onChange={(e) => setOverlays((p) => ({ ...p, watermarkText: e.target.value }))}
                    maxLength={60}
                    className="w-full px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs"
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t uc-border">
                  <label className="text-xs font-extrabold block">Text Overlay Banner</label>
                  <input
                    value={overlays.textOverlay}
                    onChange={(e) => setOverlays((p) => ({ ...p, textOverlay: e.target.value }))}
                    placeholder="Announcement or Qur'an reference…"
                    className="w-full px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs"
                  />
                  <select
                    value={overlays.textOverlayPosition}
                    onChange={(e) =>
                      setOverlays((p) => ({ ...p, textOverlayPosition: e.target.value as 'top' | 'center' | 'bottom' }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs"
                  >
                    <option value="top">Top</option>
                    <option value="center">Center</option>
                    <option value="bottom">Bottom</option>
                  </select>
                </div>

                <div className="space-y-1.5 pt-2 border-t uc-border">
                  <label className="text-xs font-extrabold flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#C99A2E]" /> Image Overlay / Logo
                  </label>
                  <input type="file" accept="image/*" onChange={handleOverlayImageUpload} className="text-xs w-full" />
                  {overlays.imageOverlayUrl && (
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="range"
                        min={0.08}
                        max={0.32}
                        step={0.02}
                        value={overlays.imageOverlaySize}
                        onChange={(e) => setOverlays((p) => ({ ...p, imageOverlaySize: Number(e.target.value) }))}
                        className="flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => setOverlays((p) => ({ ...p, imageOverlayUrl: null }))}
                        className="text-xs text-rose-700 font-bold cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {toolTab === 'audio' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold mb-1">Microphone Source</label>
                  <select
                    value={selectedMicId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedMicId(id);
                      if (cameraReady) startCameraPreview(facingMode, id);
                    }}
                    className="w-full px-2.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                  >
                    <option value="">Default Microphone</option>
                    {micDevices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Microphone ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="flex items-center justify-between text-xs font-bold mb-1">
                    <span>Mic Gain</span>
                    <span>{Math.round(micVolume * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={micVolume}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setMicVolume(v);
                      engineRef.current?.setMicVolume(v);
                    }}
                    className="w-full"
                  />
                </div>

                <div className="pt-3 border-t uc-border space-y-2">
                  <label className="block text-xs font-extrabold">Background Nasheed / Audio Mixer</label>
                  <input type="file" accept="audio/*" onChange={handleMusicUpload} className="text-xs w-full" />
                  {musicName && (
                    <div className="p-2.5 rounded-xl uc-surface-alt border uc-border space-y-2">
                      <div className="text-xs font-semibold truncate">{musicName}</div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const next = !musicPlaying;
                            setMusicPlaying(next);
                            await engineRef.current?.toggleMusicPlay(next);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#0B5D3B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {musicPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          {musicPlaying ? 'Pause' : 'Play'}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={musicVolume}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setMusicVolume(v);
                            engineRef.current?.setMusicVolume(v);
                          }}
                          className="flex-1"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
              </div>
            </aside>
          </>
        )}
      </div>

      {/* Go Live Confirmation Modal */}
      {confirmStartOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border-2 border-[#0B5D3B]">
            <h3 className="text-lg font-extrabold text-[#044726] flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#0B5D3B]" /> Confirm Live Broadcast
            </h3>
            <div className="text-xs space-y-1.5 bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
              <div><strong>Title:</strong> {title}</div>
              <div><strong>Category:</strong> {category}</div>
              <div><strong>Destination(s):</strong> {selectedPages.map((p) => p.pageName).join(', ')}</div>
              <div><strong>Format:</strong> {quality} · {orientation} · Privacy: {privacy}</div>
              <div><strong>Local Recording:</strong> {recordLocally ? 'Enabled (IndexedDB)' : 'Off'}</div>
            </div>
            {usesDirectRtmps && (
              <div className="text-[11px] bg-amber-50 border border-amber-300 text-amber-950 p-3 rounded-xl">
                <strong>Important for Stream Key:</strong> Facebook will only show the stream publicly after you click the blue <strong>Go Live</strong> button inside <strong>Facebook Live Producer</strong> once the incoming preview appears (unless you turned on Auto-publish / Go live automatically).
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmStartOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeGoLive}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Confirm &amp; Go Live
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End Live Confirmation Modal */}
      {confirmEndOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl border-2 border-red-500">
            <h3 className="text-lg font-extrabold text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" /> End Live Broadcast?
            </h3>
            <p className="text-xs text-slate-600">
              This will stop broadcasting to {selectedPages.map((p) => p.pageName).join(', ')} after {formatDuration(elapsedSec)}
              {recordLocally ? ' and save your local video recording.' : '.'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmEndOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
              >
                Keep Broadcasting
              </button>
              <button
                type="button"
                onClick={executeEndLive}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Yes, End Live
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
