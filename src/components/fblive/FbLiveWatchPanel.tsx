import { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ExternalLink,
  Eye,
  Maximize2,
  Minimize2,
  Play,
  Radio,
  RefreshCw,
  Share2,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatDuration } from '../../lib/fbLiveTypes';
import {
  listPersistentPublicFbChannels,
  subscribePersistentPublicFbChannels,
  type PersistentPublicChannel,
} from '../../lib/fbPublicChannels';

export interface PublicLiveBroadcast {
  sessionId: string;
  source?: 'app_studio' | 'facebook_page';
  title: string;
  description: string;
  ownerName: string;
  pageNames: string[];
  pagePhotoUrl?: string | null;
  orientation: 'landscape' | 'portrait';
  quality: string;
  uptimeSeconds: number;
  viewerCount: number;
  fbVideoUrl: string | null;
  embedUrl?: string | null;
  hlsReady: boolean;
  status: string;
}

export interface PublicConnectedChannel {
  channelId: string;
  pageName: string;
  pageCategory: string;
  photoUrl: string | null;
  livePageUrl: string | null;
  activeVideoUrl?: string | null;
  embedUrl: string | null;
  autoDetectSupported: boolean;
  isLiveNow: boolean;
  activeSessionId: string | null;
}

interface FbLiveWatchPanelProps {
  onNotify: (msg: string) => void;
  onGoToStudio?: () => void;
  isBroadcaster?: boolean;
}

function getOrCreateViewerId(): string {
  try {
    const existing = sessionStorage.getItem('uc_live_viewer_id');
    if (existing) return existing;
    const id = `vw_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    sessionStorage.setItem('uc_live_viewer_id', id);
    return id;
  } catch {
    return `vw_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function FbLiveWatchPanel({ onNotify, onGoToStudio, isBroadcaster = false }: FbLiveWatchPanelProps) {
  const [broadcasts, setBroadcasts] = useState<PublicLiveBroadcast[]>([]);
  const [channels, setChannels] = useState<PublicConnectedChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [viewerCount, setViewerCount] = useState<number>(0);
  const [muted, setMuted] = useState(true);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [fullScreenPlayer, setFullScreenPlayer] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const viewerIdRef = useRef<string>(getOrCreateViewerId());
  const apiBroadcastsRef = useRef<PublicLiveBroadcast[]>([]);
  const apiChannelsRef = useRef<PublicConnectedChannel[]>([]);
  const persistedChannelsRef = useRef<PersistentPublicChannel[]>([]);
  const selectedIdRef = useRef<string | null>(null);
  const selectedChannelIdRef = useRef<string | null>(null);
  const prevBroadcastIdsRef = useRef<Set<string>>(new Set());
  const prevChannelEmbedsRef = useRef<Map<string, string | null>>(new Map());

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    selectedChannelIdRef.current = selectedChannelId;
  }, [selectedChannelId]);

  const reconcileState = useCallback(() => {
    const liveList = apiBroadcastsRef.current;
    const apiChannels = apiChannelsRef.current;
    const persistedChannels = persistedChannelsRef.current;

    // Merge server vault channels with persistent Firestore channels (preferring live activeVideoUrl/embedUrl from Firestore)
    const mergedByKey = new Map<string, PublicConnectedChannel>();
    for (const ac of apiChannels) {
      const key = (ac.livePageUrl || ac.pageName).toLowerCase();
      mergedByKey.set(key, ac);
    }
    for (const pc of persistedChannels) {
      const key = (pc.livePageUrl || pc.pageName).toLowerCase();
      const existing = mergedByKey.get(key);
      if (!existing) {
        mergedByKey.set(key, pc);
      } else if (pc.embedUrl) {
        mergedByKey.set(key, {
          ...existing,
          activeVideoUrl: pc.activeVideoUrl,
          embedUrl: pc.embedUrl,
          isLiveNow: existing.isLiveNow || pc.isLiveNow,
        });
      }
    }
    const mergedChannels = Array.from(mergedByKey.values());

    setBroadcasts(liveList);
    setChannels(mergedChannels);

    // Detect genuinely new live broadcasts and newly published Facebook video links
    const prevBroadcastIds = prevBroadcastIdsRef.current;
    const newBroadcast = liveList.find((b) => !prevBroadcastIds.has(b.sessionId)) ?? null;
    prevBroadcastIdsRef.current = new Set(liveList.map((b) => b.sessionId));

    const prevEmbeds = prevChannelEmbedsRef.current;
    const newlyLiveChannel =
      mergedChannels.find((ch) => Boolean(ch.embedUrl) && prevEmbeds.get(ch.channelId) !== ch.embedUrl) ??
      null;
    const nextEmbeds = new Map<string, string | null>();
    for (const ch of mergedChannels) {
      nextEmbeds.set(ch.channelId, ch.embedUrl ?? null);
    }
    prevChannelEmbedsRef.current = nextEmbeds;

    const currentBroadcastId = selectedIdRef.current;
    const currentChannelId = selectedChannelIdRef.current;
    const currentChannel =
      currentChannelId !== null
        ? mergedChannels.find((c) => c.channelId === currentChannelId) ?? null
        : null;
    const isCurrentlyWatchingLiveBroadcast =
      currentChannelId === null &&
      currentBroadcastId !== null &&
      liveList.some((b) => b.sessionId === currentBroadcastId);
    const isCurrentlyWatchingLiveChannel = Boolean(currentChannel?.embedUrl);

    // Auto-connect immediately when a new live broadcast starts or when currently parked on standby
    if (liveList.length > 0 && (newBroadcast || (!isCurrentlyWatchingLiveBroadcast && !isCurrentlyWatchingLiveChannel))) {
      const target = newBroadcast ?? liveList[0];
      selectedChannelIdRef.current = null;
      selectedIdRef.current = target.sessionId;
      setSelectedChannelId(null);
      setSelectedId(target.sessionId);
      return;
    }

    // Auto-connect immediately when a connected channel gets a playable Facebook video link
    if (newlyLiveChannel && !isCurrentlyWatchingLiveBroadcast) {
      selectedChannelIdRef.current = newlyLiveChannel.channelId;
      setSelectedChannelId(newlyLiveChannel.channelId);
      return;
    }

    setSelectedId((prev) => {
      if (prev && liveList.some((b) => b.sessionId === prev)) return prev;
      return liveList[0]?.sessionId ?? null;
    });

    if (liveList.length === 0) {
      const firstLiveChannel = mergedChannels.find((c) => Boolean(c.embedUrl));
      const firstAnyChannel = firstLiveChannel ?? mergedChannels.find((c) => Boolean(c.livePageUrl));
      setSelectedChannelId((prev) => {
        if (prev && mergedChannels.some((c) => c.channelId === prev)) {
          const prevCh = mergedChannels.find((c) => c.channelId === prev);
          if (firstLiveChannel && !prevCh?.embedUrl) {
            return firstLiveChannel.channelId;
          }
          return prev;
        }
        return firstAnyChannel?.channelId ?? null;
      });
    }
  }, []);

  const fetchLiveList = useCallback(async () => {
    try {
      const [apiResp, persistedChannels] = await Promise.all([
        fetch('/api/fb-live/public/live', { cache: 'no-store' }).catch(() => null),
        listPersistentPublicFbChannels(),
      ]);

      if (apiResp && apiResp.ok) {
        const data = (await apiResp.json()) as {
          broadcasts?: PublicLiveBroadcast[];
          channels?: PublicConnectedChannel[];
        };
        apiBroadcastsRef.current = data.broadcasts || [];
        apiChannelsRef.current = data.channels || [];
      }
      if (persistedChannels.length > 0 || persistedChannelsRef.current.length === 0) {
        persistedChannelsRef.current = persistedChannels;
      }

      reconcileState();
    } catch {
      // ignore transient poll errors
    } finally {
      setLoading(false);
    }
  }, [reconcileState]);

  useEffect(() => {
    void fetchLiveList();

    // Real-time Firestore listener: switches Watch TV instantaneously when a video link is published or cleared
    const unsubscribe = subscribePersistentPublicFbChannels((livePersisted) => {
      persistedChannelsRef.current = livePersisted;
      reconcileState();
      setLoading(false);
    });

    const timer = window.setInterval(() => {
      void fetchLiveList();
    }, 6000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [fetchLiveList, reconcileState]);

  const activeBroadcast =
    selectedChannelId === null ? broadcasts.find((b) => b.sessionId === selectedId) ?? null : null;
  const activeChannel =
    selectedChannelId !== null
      ? channels.find((c) => c.channelId === selectedChannelId) ?? null
      : null;

  const isFacebookEmbed = Boolean(
    activeBroadcast?.source === 'facebook_page' && activeBroadcast.embedUrl,
  );
  const isStudioHls = Boolean(activeBroadcast && activeBroadcast.source !== 'facebook_page');

  // Send viewer presence heartbeat for in-app HLS studio broadcasts; use Graph API count for FB Page lives
  useEffect(() => {
    if (!activeBroadcast) {
      setViewerCount(0);
      return;
    }
    setViewerCount(activeBroadcast.viewerCount);
    if (activeBroadcast.source === 'facebook_page') return;

    const ping = async () => {
      try {
        const resp = await fetch(`/api/fb-live/public/${activeBroadcast.sessionId}/heartbeat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ viewerId: viewerIdRef.current }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { viewerCount?: number };
          if (typeof data.viewerCount === 'number') setViewerCount(data.viewerCount);
        }
      } catch {
        // ignore
      }
    };

    void ping();
    const interval = window.setInterval(() => {
      void ping();
    }, 8000);
    return () => window.clearInterval(interval);
  }, [activeBroadcast?.sessionId, activeBroadcast?.source, activeBroadcast?.viewerCount]);

  // Attach HLS player for app-studio live streams
  useEffect(() => {
    const video = videoRef.current;
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    setPlayerError(null);

    if (!video || !isStudioHls || !activeBroadcast || !activeBroadcast.hlsReady) return;

    const src = `/api/fb-live/public/${activeBroadcast.sessionId}/hls/index.m3u8`;

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      video.muted = muted;
      video.play().catch(() => {});
      return () => {
        video.removeAttribute('src');
        video.load();
      };
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        liveSyncDurationCount: 2,
        liveMaxLatencyDurationCount: 5,
        lowLatencyMode: false,
        backBufferLength: 10,
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setPlayerError(null);
        video.muted = muted;
        video.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            setPlayerError('Waiting for live video stream from broadcaster…');
          }
        }
      });
      hlsRef.current = hls;
      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    setPlayerError('Live video playback is not supported in this browser.');
    return undefined;
  }, [isStudioHls, activeBroadcast?.sessionId, activeBroadcast?.hlsReady]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
    }
  }, [muted]);

  const handleSelectBroadcast = (sessionId: string) => {
    setSelectedChannelId(null);
    setSelectedId(sessionId);
  };

  const handleSelectChannel = (channel: PublicConnectedChannel) => {
    if (channel.activeSessionId) {
      setSelectedChannelId(null);
      setSelectedId(channel.activeSessionId);
      return;
    }
    setSelectedChannelId(channel.channelId);
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?route=fb-live`;
    const shareTitle = activeBroadcast
      ? `LIVE: ${activeBroadcast.title}`
      : activeChannel
        ? `${activeChannel.pageName} Live`
        : 'UMMAH CONNECT Live TV';
    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: 'Watch live Islamic broadcasts right now on UMMAH CONNECT TV.',
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        onNotify('Live TV link copied!');
      }
    } catch {
      // user cancelled share
    }
  };

  const stageTitle = activeBroadcast
    ? activeBroadcast.title
    : activeChannel
      ? activeChannel.pageName
      : 'UMMAH CONNECT Live TV';
  const stageSubtitle = activeBroadcast
    ? `${activeBroadcast.ownerName}${
        activeBroadcast.source === 'facebook_page'
          ? ' · Direct from Facebook Page'
          : activeBroadcast.pageNames.length > 0
            ? ` · ${activeBroadcast.pageNames.join(', ')}`
            : ''
      }${activeBroadcast.quality ? ` · ${activeBroadcast.quality}` : ''}`
    : activeChannel
      ? `${activeChannel.pageCategory} · Connected Facebook Page`
      : 'Live streams from connected Facebook Pages appear automatically on screen.';

  const externalWatchUrl =
    activeBroadcast?.fbVideoUrl ||
    activeChannel?.activeVideoUrl ||
    activeChannel?.livePageUrl ||
    null;
  const activeEmbedUrl = isFacebookEmbed
    ? activeBroadcast?.embedUrl ?? null
    : activeChannel?.embedUrl ?? null;

  const embeddableChannels = channels.filter((c) => Boolean(c.livePageUrl));

  return (
    <div className={fullScreenPlayer ? 'fixed inset-0 z-50 bg-black flex flex-col' : 'space-y-4'}>
      {/* Pure TV Screen Stage */}
      <section
        className={
          fullScreenPlayer
            ? 'flex-1 flex flex-col bg-black'
            : 'rounded-2xl overflow-hidden bg-[#021F11] border-2 border-[#C99A2E]/75 shadow-2xl'
        }
      >
        <div
          className={`relative bg-black flex items-center justify-center ${
            fullScreenPlayer
              ? 'flex-1'
              : activeBroadcast?.orientation === 'portrait' && isStudioHls
                ? 'max-h-[600px] aspect-[9/16] mx-auto w-full max-w-[360px]'
                : 'aspect-video w-full max-h-[620px]'
          }`}
        >
          {/* Mode 1: In-app Studio HLS Live Video */}
          {isStudioHls && activeBroadcast && (
            <video
              ref={videoRef}
              playsInline
              autoPlay
              controls={false}
              className="w-full h-full object-contain bg-black"
            />
          )}

          {/* Mode 2: Official Facebook Live Video / Connected Page Embed */}
          {!isStudioHls && activeEmbedUrl && (
            <iframe
              key={activeEmbedUrl}
              src={activeEmbedUrl}
              title={stageTitle}
              className="w-full h-full border-0 bg-black"
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}

          {/* Mode 3: Branded TV Channel Stage (when no playable embed URL is available yet — avoids Facebook's broken /live iframe error) */}
          {!isStudioHls && !activeEmbedUrl && (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white bg-[radial-gradient(circle_at_center,_#0B5D3B_0%,_#021F11_65%,_#000000_100%)] space-y-3.5">
              {activeChannel?.photoUrl ? (
                <img
                  src={activeChannel.photoUrl}
                  alt={activeChannel.pageName}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-[#FACC15] shadow-lg"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-black/40 border-2 border-[#C99A2E]/80 flex items-center justify-center shadow-lg">
                  {loading ? (
                    <Radio className="w-8 h-8 text-[#FACC15] animate-pulse" />
                  ) : activeChannel ? (
                    <span className="text-2xl font-extrabold text-[#FACC15]">
                      {activeChannel.pageName.slice(0, 1).toUpperCase()}
                    </span>
                  ) : (
                    <Tv className="w-8 h-8 text-[#FACC15]" />
                  )}
                </div>
              )}
              <div className="space-y-1 max-w-md">
                <h2 className="text-base sm:text-xl font-extrabold text-[#FACC15]">
                  {loading
                    ? 'Tuning Live Channels…'
                    : activeChannel
                      ? activeChannel.pageName
                      : 'UMMAH CONNECT Live TV'}
                </h2>
                <p className="text-xs sm:text-sm text-emerald-50/90">
                  {loading
                    ? 'Checking connected Facebook Pages for live broadcasts…'
                    : activeChannel
                      ? 'Tap below to watch this Page live directly on Facebook, or refresh once the live video link is published on screen.'
                      : 'Live broadcasts from connected Facebook Pages will play automatically right here.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {activeChannel?.livePageUrl && (
                  <a
                    href={activeChannel.livePageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-lg"
                  >
                    <ExternalLink className="w-4 h-4" /> Watch Live on Facebook
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void fetchLiveList()}
                  className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 border border-white/20 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh TV
                </button>
                {isBroadcaster && onGoToStudio && (
                  <button
                    type="button"
                    onClick={onGoToStudio}
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5" /> Go Live
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Top TV Screen Overlay Bar (compact when Facebook embed is active so native controls stay unobstructed) */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="flex flex-wrap items-center gap-1.5">
              {activeBroadcast ? (
                activeBroadcast.source === 'facebook_page' ? null : (
                  <>
                    <span className="px-2.5 py-1 rounded-full bg-red-600 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow animate-pulse">
                      <Radio className="w-3 h-3" /> LIVE
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/70 text-[#FACC15] text-[11px] font-bold inline-flex items-center gap-1 backdrop-blur-sm">
                      <Eye className="w-3 h-3" /> {viewerCount}
                    </span>
                    {activeBroadcast.uptimeSeconds > 0 && (
                      <span className="px-2 py-1 rounded-full bg-black/70 text-white text-[11px] font-mono backdrop-blur-sm">
                        {formatDuration(activeBroadcast.uptimeSeconds)}
                      </span>
                    )}
                  </>
                )
              ) : activeChannel ? null : (
                <span className="px-2.5 py-1 rounded-full bg-black/60 text-emerald-100 border border-white/15 text-[11px] font-bold inline-flex items-center gap-1 backdrop-blur-sm">
                  <Tv className="w-3 h-3 text-[#FACC15]" /> LIVE TV
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 pointer-events-auto">
              {isStudioHls && activeBroadcast && (
                <button
                  type="button"
                  onClick={() => {
                    setMuted((m) => !m);
                    if (videoRef.current) videoRef.current.play().catch(() => {});
                  }}
                  className="p-2 rounded-xl bg-black/65 hover:bg-black/85 text-white border border-white/20 backdrop-blur-sm cursor-pointer"
                  aria-label={muted ? 'Unmute stream' : 'Mute stream'}
                >
                  {muted ? <VolumeX className="w-4 h-4 text-[#FACC15]" /> : <Volume2 className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => void fetchLiveList()}
                className="p-2 rounded-xl bg-black/65 hover:bg-black/85 text-white border border-white/20 backdrop-blur-sm cursor-pointer"
                aria-label="Refresh live streams"
                title="Refresh live streams"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFullScreenPlayer((f) => !f)}
                className="p-2 rounded-xl bg-black/65 hover:bg-black/85 text-[#FACC15] border border-white/20 backdrop-blur-sm cursor-pointer"
                aria-label={fullScreenPlayer ? 'Exit full screen' : 'Full screen TV'}
                title={fullScreenPlayer ? 'Exit full screen' : 'Full screen TV'}
              >
                {fullScreenPlayer ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Tap to Unmute Hint for Studio HLS */}
          {isStudioHls && activeBroadcast?.hlsReady && muted && (
            <button
              type="button"
              onClick={() => {
                setMuted(false);
                if (videoRef.current) videoRef.current.play().catch(() => {});
              }}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-[#043D20]/90 hover:bg-[#0B5D3B] text-[#FACC15] border border-[#FACC15]/70 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> Tap for Sound
            </button>
          )}

          {/* Connecting / Buffering Overlay for Studio HLS */}
          {isStudioHls && activeBroadcast && (!activeBroadcast.hlsReady || playerError) && (
            <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center p-4 text-center text-white gap-2">
              <Radio className="w-8 h-8 text-[#FACC15] animate-pulse" />
              <p className="text-sm font-bold">{playerError || 'Preparing live video stream…'}</p>
              <p className="text-[11px] text-emerald-100/80 max-w-xs">
                The broadcast just started. Video appears automatically within a few seconds.
              </p>
            </div>
          )}
        </div>

        {/* Minimal TV Lower Bar */}
        {!fullScreenPlayer && (
          <div className="bg-[#043D20] text-white p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">{stageTitle}</h2>
              <p className="text-xs text-emerald-100/85 truncate">{stageSubtitle}</p>
              {activeBroadcast?.description && (
                <p className="text-xs text-emerald-50/75 line-clamp-2 pt-0.5">
                  {activeBroadcast.description}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleShare()}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" /> Share
              </button>
              {externalWatchUrl && (
                <a
                  href={externalWatchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open on Facebook
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Active Live Broadcasts Switcher */}
      {!fullScreenPlayer && broadcasts.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#044726]">
            On Air Now ({broadcasts.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {broadcasts.map((b) => {
              const isSelected = selectedChannelId === null && b.sessionId === selectedId;
              return (
                <button
                  key={b.sessionId}
                  type="button"
                  onClick={() => handleSelectBroadcast(b.sessionId)}
                  className={`uc-surface rounded-2xl p-3.5 border-2 text-left transition-all cursor-pointer ${
                    isSelected ? 'border-red-500 bg-red-50/40' : 'uc-border hover:border-[#0B5D3B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-red-600 text-white inline-flex items-center gap-1">
                      <Play className="w-2.5 h-2.5 fill-current" /> LIVE
                    </span>
                    <span className="text-[11px] uc-text-muted inline-flex items-center gap-1">
                      <Eye className="w-3 h-3" /> {b.viewerCount}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold truncate">{b.title}</div>
                  <div className="text-xs uc-text-muted truncate">
                    {b.ownerName}
                    {b.source === 'facebook_page' ? ' · Facebook Page' : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Connected Facebook Page Channels (lets viewers tune directly into connected Pages even if they went live on Facebook) */}
      {!fullScreenPlayer && embeddableChannels.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#044726]">
            Connected Facebook Channels ({embeddableChannels.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {embeddableChannels.map((ch) => {
              const isSelected =
                (activeChannel?.channelId === ch.channelId) ||
                (ch.activeSessionId !== null && selectedChannelId === null && selectedId === ch.activeSessionId);
              return (
                <button
                  key={ch.channelId}
                  type="button"
                  onClick={() => handleSelectChannel(ch)}
                  className={`uc-surface rounded-2xl p-3 border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
                    isSelected ? 'border-[#0B5D3B] bg-emerald-50/50' : 'uc-border hover:border-[#0B5D3B]'
                  }`}
                >
                  {ch.photoUrl ? (
                    <img
                      src={ch.photoUrl}
                      alt={ch.pageName}
                      className="w-11 h-11 rounded-xl object-cover border border-[#C99A2E]/40 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-[#0B5D3B] text-[#FACC15] flex items-center justify-center font-extrabold text-base shrink-0">
                      {ch.pageName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold truncate">{ch.pageName}</span>
                      {ch.isLiveNow ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-600 text-white shrink-0 animate-pulse">
                          LIVE
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#044726] shrink-0">
                          Watch
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] uc-text-muted truncate">{ch.pageCategory}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
