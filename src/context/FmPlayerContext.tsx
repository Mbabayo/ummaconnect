import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useApp } from './AppContext';
import { useAudioPlayer } from './AudioPlayerContext';
import {
  connectToLiveBroadcast,
  type ListenerConnection,
} from '../lib/fmBroadcastEngine';
import { resolveRecordingPlayableUrl, downloadRecordingToDevice } from '../lib/fmStorage';
import type {
  FmBroadcast,
  FmFollower,
  FmNotification,
  FmRecording,
} from '../lib/fmTypes';
import { toFirestoreSafeId } from '../lib/fmTypes';
import {
  clearRadioShortcutNotification,
  getRadioShortcutPinnedPref,
  requestRadioNotificationPermission,
  setRadioShortcutPinnedPref,
  showRadioShortcutNotification,
} from '../lib/radioNotificationShortcut';

export type ActiveFmMedia =
  | { kind: 'live'; broadcast: FmBroadcast }
  | { kind: 'recording'; recording: FmRecording };

interface FmPlayerContextValue {
  activeMedia: ActiveFmMedia | null;
  playerExpanded: boolean;
  setPlayerExpanded: (v: boolean) => void;
  playing: boolean;
  muted: boolean;
  volume: number;
  progress: number;
  duration: number;
  statusMessage: string | null;
  liveBroadcasts: FmBroadcast[];
  follows: FmFollower[];
  notifications: FmNotification[];
  unreadNotifCount: number;
  playLiveBroadcast: (broadcast: FmBroadcast, openExpanded?: boolean) => Promise<void>;
  playRecording: (recording: FmRecording, openExpanded?: boolean) => Promise<void>;
  downloadRecording: (recording: FmRecording) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  seekBy: (deltaSeconds: number) => void;
  seekTo: (time: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  stopAndClose: () => Promise<void>;
  isFollowingStation: (stationId: string) => boolean;
  toggleFollowStation: (stationId: string, stationName: string) => Promise<void>;
  updateFollowPrefs: (
    stationId: string,
    patch: Partial<Pick<FmFollower, 'notifyLive' | 'notifyRecordings' | 'notifySchedules'>>
  ) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  shareItem: (title: string, text: string, url?: string) => Promise<void>;
  shortcutPinned: boolean;
  toggleRadioShortcut: () => Promise<void>;
}

const FmPlayerContext = createContext<FmPlayerContextValue | null>(null);

export function FmPlayerProvider({ children }: { children: React.ReactNode }) {
  const { user, showToast, setRoute } = useApp();
  const quranPlayer = useAudioPlayer();

  const [activeMedia, setActiveMedia] = useState<ActiveFmMedia | null>(null);
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolumeState] = useState(0.9);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [liveBroadcasts, setLiveBroadcasts] = useState<FmBroadcast[]>([]);
  const [follows, setFollows] = useState<FmFollower[]>([]);
  const [notifications, setNotifications] = useState<FmNotification[]>([]);
  const [shortcutPinned, setShortcutPinned] = useState<boolean>(() => getRadioShortcutPinnedPref());

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const liveConnRef = useRef<ListenerConnection | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const liveTimerRef = useRef<number | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const sessionStartRef = useRef<number>(0);

  // Subscribe to all currently live/paused broadcasts in real time
  useEffect(() => {
    const q = query(
      collection(db, 'fmBroadcasts'),
      where('status', 'in', ['live', 'paused']),
      limit(40)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: FmBroadcast[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            broadcastId: dc.id,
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
            recordingPermission: (d.recordingPermission as FmBroadcast['recordingPermission']) || 'public_download',
            status: d.status === 'paused' ? 'paused' : d.status === 'ended' ? 'ended' : 'live',
            listenerCount: Number(d.listenerCount || 0),
            peakListeners: Number(d.peakListeners || 0),
            durationSeconds: Number(d.durationSeconds || 0),
            startedAt: d.startedAt,
            updatedAt: d.updatedAt,
          };
        });
        setLiveBroadcasts(rows);

        // Keep active live broadcast metadata synced (e.g., if broadcaster ends it)
        setActiveMedia((prev) => {
          if (!prev || prev.kind !== 'live') return prev;
          const match = rows.find((r) => r.broadcastId === prev.broadcast.broadcastId);
          if (!match) {
            setStatusMessage('This live broadcast has ended.');
            setPlaying(false);
            return {
              kind: 'live',
              broadcast: { ...prev.broadcast, status: 'ended' },
            };
          }
          return { kind: 'live', broadcast: match };
        });
      },
      () => undefined
    );
    return () => unsub();
  }, []);

  // Subscribe to current user's followed stations & notifications
  useEffect(() => {
    if (!user) {
      setFollows([]);
      setNotifications([]);
      return;
    }
    const fq = query(
      collection(db, 'fmFollowers'),
      where('followerUid', '==', user.uid),
      limit(100)
    );
    const unsubFollows = onSnapshot(
      fq,
      (snap) => {
        setFollows(
          snap.docs.map((dc) => {
            const d = dc.data();
            return {
              id: dc.id,
              stationId: String(d.stationId || ''),
              stationName: String(d.stationName || ''),
              followerUid: String(d.followerUid || ''),
              followerName: d.followerName ? String(d.followerName) : undefined,
              notifyLive: Boolean(d.notifyLive),
              notifyRecordings: Boolean(d.notifyRecordings),
              notifySchedules: Boolean(d.notifySchedules),
            };
          })
        );
      },
      () => undefined
    );

    const nq = query(
      collection(db, 'fmNotifications'),
      where('recipientUid', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubNotifs = onSnapshot(
      nq,
      (snap) => {
        setNotifications(
          snap.docs.map((dc) => {
            const d = dc.data();
            return {
              id: dc.id,
              recipientUid: String(d.recipientUid || ''),
              senderUid: String(d.senderUid || ''),
              type: (d.type as FmNotification['type']) || 'live',
              title: String(d.title || ''),
              body: String(d.body || ''),
              targetId: d.targetId ? String(d.targetId) : undefined,
              read: Boolean(d.read),
              createdAt: d.createdAt,
            };
          })
        );
      },
      () => undefined
    );

    return () => {
      unsubFollows();
      unsubNotifs();
    };
  }, [user]);

  const cleanupCurrentMedia = useCallback(async () => {
    if (liveTimerRef.current !== null) {
      window.clearInterval(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    if (liveConnRef.current) {
      const c = liveConnRef.current;
      liveConnRef.current = null;
      await c.disconnect().catch(() => undefined);
    }
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.srcObject = null;
      el.removeAttribute('src');
      el.load();
    }
    if (sessionIdRef.current && user && sessionStartRef.current > 0) {
      const dur = Math.max(1, Math.floor((Date.now() - sessionStartRef.current) / 1000));
      updateDoc(doc(db, 'fmListenerSessions', sessionIdRef.current), {
        durationSeconds: dur,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
    sessionIdRef.current = null;
    sessionStartRef.current = 0;
  }, [user]);

  useEffect(() => {
    return () => {
      void cleanupCurrentMedia();
    };
  }, [cleanupCurrentMedia]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.volume = muted ? 0 : volume;
      el.muted = muted;
    }
    if (liveConnRef.current) {
      liveConnRef.current.setVolume?.(volume);
      liveConnRef.current.setMuted?.(muted);
    }
  }, [volume, muted]);

  const pauseQuranIfPlaying = useCallback(() => {
    if (quranPlayer.playing) {
      void quranPlayer.togglePlay();
    }
  }, [quranPlayer]);

  const playLiveBroadcast = useCallback(
    async (broadcast: FmBroadcast, openExpanded = false) => {
      pauseQuranIfPlaying();
      await cleanupCurrentMedia();
      setActiveMedia({ kind: 'live', broadcast });
      if (openExpanded) setPlayerExpanded(true);
      setProgress(0);
      setDuration(0);
      setPlaying(true);
      setStatusMessage('Connecting to live broadcast…');

      if (user) {
        const sid = toFirestoreSafeId(`ls_${broadcast.broadcastId}_${user.uid}_${Date.now()}`);
        sessionIdRef.current = sid;
        sessionStartRef.current = Date.now();
        setDoc(doc(db, 'fmListenerSessions', sid), {
          listenerUid: user.uid,
          broadcastId: broadcast.broadcastId,
          stationId: broadcast.stationId,
          durationSeconds: 0,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }

      liveTimerRef.current = window.setInterval(() => {
        setProgress((p) => p + 1);
      }, 1000);

      const conn = await connectToLiveBroadcast({
        broadcastId: broadcast.broadcastId,
        roomName: broadcast.roomName,
        transport: broadcast.transport,
        listenerUid: user?.uid || `anon_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        listenerName: user?.displayName || 'Listener',
        initialVolume: volume,
        initialMuted: muted,
        onStream: (stream) => {
          const el = audioRef.current;
          if (!el) return;
          el.srcObject = stream;
          el.volume = muted ? 0 : volume;
          el.play()
            .then(() => {
              setPlaying(true);
              setStatusMessage(null);
            })
            .catch(() => {
              setPlaying(false);
              setStatusMessage('Tap Play to start live audio.');
            });
        },
        onStatus: (st, detail) => {
          if (st === 'connected') {
            setStatusMessage(null);
            setPlaying(true);
          } else if (st === 'ended') {
            setStatusMessage('This live broadcast has ended.');
            setPlaying(false);
          } else if (detail) {
            setStatusMessage(detail);
          }
        },
      });
      liveConnRef.current = conn;
    },
    [cleanupCurrentMedia, muted, pauseQuranIfPlaying, user, volume]
  );

  const playRecording = useCallback(
    async (recording: FmRecording, openExpanded = false) => {
      if (recording.permission === 'private' && recording.hostUid !== user?.uid) {
        showToast('This recording is private.');
        return;
      }
      if (recording.permission === 'approved_only' && !user?.emailVerified) {
        showToast('Sign in with a verified account to play this recording.');
        return;
      }

      pauseQuranIfPlaying();
      await cleanupCurrentMedia();
      setActiveMedia({ kind: 'recording', recording });
      if (openExpanded) setPlayerExpanded(true);
      setProgress(0);
      setDuration(recording.durationSeconds || 0);
      setStatusMessage('Loading recording…');

      const resolved = await resolveRecordingPlayableUrl(
        recording.recordingId,
        recording.storageUrl
      );
      if (!resolved) {
        setPlaying(false);
        setStatusMessage(
          recording.localOnly
            ? 'This recording is saved on the broadcaster device only. Ask them to enable cloud storage to stream globally.'
            : 'Audio file is currently unavailable.'
        );
        return;
      }

      if (resolved.revoke) activeBlobUrlRef.current = resolved.url;
      const el = audioRef.current;
      if (!el) return;
      el.src = resolved.url;
      el.load();
      el.volume = muted ? 0 : volume;
      try {
        await el.play();
        setPlaying(true);
        setStatusMessage(null);
        // Best-effort play count increment
        updateDoc(doc(db, 'fmRecordings', recording.recordingId), {
          playCount: increment(1),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } catch {
        setPlaying(false);
        setStatusMessage('Tap Play to start recording.');
      }
    },
    [cleanupCurrentMedia, muted, pauseQuranIfPlaying, showToast, user, volume]
  );

  const downloadRecording = useCallback(
    async (recording: FmRecording) => {
      if (recording.permission !== 'public_download' && recording.hostUid !== user?.uid) {
        showToast('Downloads are disabled for this recording by the broadcaster.');
        return;
      }
      const ok = await downloadRecordingToDevice(
        recording.recordingId,
        recording.title,
        recording.mimeType,
        recording.storageUrl
      );
      if (ok) {
        showToast(`Downloading "${recording.title}"`);
        updateDoc(doc(db, 'fmRecordings', recording.recordingId), {
          downloadCount: increment(1),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } else {
        showToast('Recording file not available for download on this device yet.');
      }
    },
    [showToast, user?.uid]
  );

  const togglePlayPause = useCallback(async () => {
    if (!activeMedia) return;
    if (activeMedia.kind === 'live' && liveConnRef.current?.mode === 'cloud_relay') {
      if (playing) {
        liveConnRef.current.setPaused?.(true);
        setPlaying(false);
      } else {
        pauseQuranIfPlaying();
        liveConnRef.current.setPaused?.(false);
        setPlaying(true);
        setStatusMessage(null);
      }
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      pauseQuranIfPlaying();
      try {
        await el.play();
        setPlaying(true);
        setStatusMessage(null);
      } catch {
        setPlaying(false);
        showToast('Audio stream is still connecting — please wait a moment.');
      }
    }
  }, [activeMedia, pauseQuranIfPlaying, playing, showToast]);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const el = audioRef.current;
      if (!el || !activeMedia || activeMedia.kind === 'live') return;
      const next = Math.max(0, Math.min(duration || el.duration || 0, el.currentTime + deltaSeconds));
      el.currentTime = next;
      setProgress(next);
    },
    [activeMedia, duration]
  );

  const seekTo = useCallback(
    (time: number) => {
      const el = audioRef.current;
      if (!el || !activeMedia || activeMedia.kind === 'live') return;
      el.currentTime = time;
      setProgress(time);
    },
    [activeMedia]
  );

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (clamped > 0 && muted) setMuted(false);
  }, [muted]);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const stopAndClose = useCallback(async () => {
    await cleanupCurrentMedia();
    setActiveMedia(null);
    setPlayerExpanded(false);
    setPlaying(false);
    setProgress(0);
    setDuration(0);
    setStatusMessage(null);
  }, [cleanupCurrentMedia]);

  const isFollowingStation = useCallback(
    (stationId: string) => follows.some((f) => f.stationId === stationId),
    [follows]
  );

  const toggleFollowStation = useCallback(
    async (stationId: string, stationName: string) => {
      if (!user) {
        showToast('Sign in to follow stations and get live alerts.');
        setRoute('profile');
        return;
      }
      if (!user.emailVerified) {
        showToast('Please verify your email address first.');
        return;
      }
      const fid = toFirestoreSafeId(`${stationId}_${user.uid}`);
      const existing = follows.find((f) => f.stationId === stationId);
      try {
        if (existing) {
          await deleteDoc(doc(db, 'fmFollowers', existing.id));
          updateDoc(doc(db, 'fmStations', stationId), {
            followersCount: increment(-1),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
          showToast(`Unfollowed ${stationName}`);
        } else {
          await setDoc(doc(db, 'fmFollowers', fid), {
            stationId,
            stationName: stationName.slice(0, 100),
            followerUid: user.uid,
            followerName: (user.displayName || 'Listener').slice(0, 100),
            notifyLive: true,
            notifyRecordings: true,
            notifySchedules: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          updateDoc(doc(db, 'fmStations', stationId), {
            followersCount: increment(1),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
          showToast(`Following ${stationName} — live alerts enabled!`);
        }
      } catch {
        showToast('Could not update follow status right now.');
      }
    },
    [follows, setRoute, showToast, user]
  );

  const updateFollowPrefs = useCallback(
    async (
      stationId: string,
      patch: Partial<Pick<FmFollower, 'notifyLive' | 'notifyRecordings' | 'notifySchedules'>>
    ) => {
      if (!user) return;
      const existing = follows.find((f) => f.stationId === stationId);
      if (!existing) return;
      try {
        await updateDoc(doc(db, 'fmFollowers', existing.id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
        showToast('Alert preferences updated');
      } catch {
        showToast('Could not save preferences.');
      }
    },
    [follows, showToast, user]
  );

  const markNotificationRead = useCallback(async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'fmNotifications', notifId), { read: true });
    } catch {
      // ignore
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(
      unread.map((n) =>
        updateDoc(doc(db, 'fmNotifications', n.id), { read: true }).catch(() => undefined)
      )
    );
  }, [notifications]);

  const shareItem = useCallback(
    async (title: string, text: string, url?: string) => {
      const shareUrl = url || window.location.href;
      try {
        if (navigator.share) {
          await navigator.share({ title, text, url: shareUrl });
          return;
        }
      } catch {
        // User cancelled or share failed — fallback to copy
      }
      try {
        await navigator.clipboard.writeText(`${title} — ${text} ${shareUrl}`);
        showToast('Link copied to clipboard');
      } catch {
        showToast('Ready to share: ' + title);
      }
    },
    [showToast]
  );

  // Pin / Unpin persistent Live Radio shortcut in phone notification bar drawer
  const buildShortcutCopy = useCallback(() => {
    if (activeMedia?.kind === 'live') {
      return {
        title: `LIVE: ${activeMedia.broadcast.title}`,
        body: `${activeMedia.broadcast.stationName} • Tap to open Live Radio`,
      };
    }
    if (liveBroadcasts.length > 0) {
      const top = liveBroadcasts[0];
      return {
        title: `UMMAH CONNECT Live Radio (${liveBroadcasts.length} live)`,
        body: `${top.stationName}: ${top.title} • Tap to listen`,
      };
    }
    return {
      title: 'UMMAH CONNECT Live Radio',
      body: 'Quick shortcut — tap anytime to open Live Audio & Stations',
    };
  }, [activeMedia, liveBroadcasts]);

  const toggleRadioShortcut = useCallback(async () => {
    if (shortcutPinned) {
      await clearRadioShortcutNotification();
      setRadioShortcutPinnedPref(false);
      setShortcutPinned(false);
      showToast('Live Radio shortcut removed from notification bar.');
      return;
    }

    const perm = await requestRadioNotificationPermission();
    if (perm === 'unsupported') {
      showToast('Notifications are not supported in this browser.');
      return;
    }
    if (perm !== 'granted') {
      showToast('Please allow notifications in browser settings to pin the Live Radio shortcut.');
      return;
    }

    const copy = buildShortcutCopy();
    const result = await showRadioShortcutNotification({
      title: copy.title,
      body: copy.body,
      onClick: () => setRoute('live-fm'),
    });
    if (result.ok) {
      setRadioShortcutPinnedPref(true);
      setShortcutPinned(true);
      showToast('Live Radio shortcut pinned to your phone notification bar.');
    } else {
      showToast(result.error || 'Could not show notification shortcut right now.');
    }
  }, [shortcutPinned, buildShortcutCopy, setRoute, showToast]);

  // Keep pinned notification bar shortcut updated in place while enabled
  useEffect(() => {
    if (!shortcutPinned) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const copy = buildShortcutCopy();
    void showRadioShortcutNotification({
      title: copy.title,
      body: copy.body,
      onClick: () => setRoute('live-fm'),
    });
  }, [shortcutPinned, buildShortcutCopy, setRoute]);

  // MediaSession API for lock-screen & notification bar media controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !activeMedia) return;
    try {
      const title =
        activeMedia.kind === 'live'
          ? `LIVE: ${activeMedia.broadcast.title}`
          : activeMedia.recording.title;
      const artist =
        activeMedia.kind === 'live'
          ? `${activeMedia.broadcast.stationName} · ${activeMedia.broadcast.hostName}`
          : `${activeMedia.recording.stationName} · ${activeMedia.recording.hostName}`;

      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist,
        album: 'UMMAH CONNECT LIVE FM',
        artwork: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => {
        void togglePlayPause();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        void togglePlayPause();
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        void stopAndClose();
      });
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch {
      // ignore unsupported MediaSession
    }
  }, [activeMedia, playing, togglePlayPause, stopAndClose]);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  return (
    <FmPlayerContext.Provider
      value={{
        activeMedia,
        playerExpanded,
        setPlayerExpanded,
        playing,
        muted,
        volume,
        progress,
        duration,
        statusMessage,
        liveBroadcasts,
        follows,
        notifications,
        unreadNotifCount,
        playLiveBroadcast,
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
        updateFollowPrefs,
        markNotificationRead,
        markAllNotificationsRead,
        shareItem,
        shortcutPinned,
        toggleRadioShortcut,
      }}
    >
      {/* Persistent root FM <audio> element stays alive across all app routes */}
      <audio
        ref={audioRef}
        playsInline
        preload="auto"
        onTimeUpdate={(e) => {
          if (activeMedia?.kind === 'recording') setProgress(e.currentTarget.currentTime);
        }}
        onLoadedMetadata={(e) => {
          if (activeMedia?.kind === 'recording' && Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => {
          if (activeMedia?.kind === 'recording') setPlaying(false);
        }}
      />
      {children}
    </FmPlayerContext.Provider>
  );
}

export function useFmPlayer() {
  const ctx = useContext(FmPlayerContext);
  if (!ctx) throw new Error('useFmPlayer must be used inside FmPlayerProvider');
  return ctx;
}
