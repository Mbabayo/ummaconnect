import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  base64ToUint8,
  decodeAdpcmPacket,
  encodeAdpcmPacket,
  resampleToTargetRate,
  uint8ToBase64,
} from './fmAdpcmCodec';
import type { FmServerConfig } from './fmTypes';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

// Target mono sample rate for live streaming (~8 KB/sec with 4-bit IMA-ADPCM = comfortable on 3G/4G/Wi-Fi)
const DEFAULT_RELAY_SAMPLE_RATE = 16000;
const CHUNK_DURATION_SEC = 0.75;

let cachedConfig: FmServerConfig | null = null;

export async function fetchFmServerConfig(): Promise<FmServerConfig> {
  if (cachedConfig) return cachedConfig;
  try {
    const res = await fetch('/api/fm/config');
    if (res.ok) {
      const data = (await res.json()) as Partial<FmServerConfig>;
      cachedConfig = {
        cloudRelayEnabled: data.cloudRelayEnabled !== false,
        transportDefault: data.transportDefault === 'webrtc' ? 'webrtc' : 'cloud_relay',
        storageBucketConfigured: Boolean(data.storageBucketConfigured),
        defaultBitrateKbps: Number(data.defaultBitrateKbps) || 64,
        lowBandwidthBitrateKbps: Number(data.lowBandwidthBitrateKbps) || 64,
        activeRoomsCount: Number(data.activeRoomsCount) || 0,
      };
      return cachedConfig;
    }
  } catch {
    // Fallback to built-in WebRTC P2P signaling if server config is unreachable
  }
  return {
    cloudRelayEnabled: false,
    transportDefault: 'webrtc',
    storageBucketConfigured: false,
    defaultBitrateKbps: 64,
  };
}

export async function listAudioInputDevices(): Promise<MediaDeviceInfo[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === 'audioinput');
  } catch {
    return [];
  }
}

export function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

export interface BroadcasterSessionCallbacks {
  onLevel?: (level01: number) => void;
  onListenersChange?: (listeners: { uid: string; name: string; status: string }[]) => void;
  onStateChange?: (state: 'connecting' | 'live' | 'paused' | 'reconnecting' | 'ended') => void;
  onError?: (msg: string) => void;
}

export interface ActiveBroadcastController {
  transport: 'cloud_relay' | 'webrtc';
  roomName: string;
  setMuted: (muted: boolean) => void;
  setPaused: (paused: boolean) => void;
  switchInputDevice: (deviceId: string) => Promise<void>;
  stop: () => Promise<Blob | null>;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${idToken}`;
    } catch {
      // ignore
    }
  }
  return headers;
}

async function openCloudRelayRoom(
  roomName: string,
  hostName: string,
  sampleRate: number
): Promise<boolean> {
  try {
    const headers = await getAuthHeaders();
    if (!headers.Authorization) return false;
    const res = await fetch(`/api/fm/relay/${encodeURIComponent(roomName)}/open`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ hostName, sampleRate }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function startBroadcasterSession(opts: {
  broadcastId: string;
  roomName: string;
  displayName: string;
  deviceId?: string;
  recordEnabled: boolean;
  bitrateKbps?: number;
  callbacks: BroadcasterSessionCallbacks;
}): Promise<ActiveBroadcastController> {
  const { broadcastId, roomName, displayName, deviceId, recordEnabled, bitrateKbps, callbacks } = opts;
  callbacks.onStateChange?.('connecting');

  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser does not support microphone broadcasting. Please use Chrome, Safari, Edge, or Android/iOS browser.');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
      video: false,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Microphone permission denied.';
    throw new Error(`Unable to access microphone: ${message}. Allow microphone permission and retry.`);
  }

  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let sourceNode: MediaStreamAudioSourceNode | null = null;
  let processorNode: ScriptProcessorNode | null = null;
  let silentGainNode: GainNode | null = null;
  let levelRaf = 0;
  let stopped = false;
  let isMuted = false;
  let isPaused = false;

  const targetSampleRate = (bitrateKbps || 64) >= 96 ? 24000 : DEFAULT_RELAY_SAMPLE_RATE;

  // Attempt Free Cloud Live Relay first (zero-config SFU-style fan-out)
  const cfg = await fetchFmServerConfig();
  let transport: 'cloud_relay' | 'webrtc' = 'webrtc';
  if (cfg.cloudRelayEnabled) {
    const opened = await openCloudRelayRoom(roomName, displayName, targetSampleRate);
    if (opened) {
      transport = 'cloud_relay';
    }
  }

  // Rolling PCM buffer for live chunk encoding
  let pcmChunks: Float32Array[] = [];
  let pcmSampleCount = 0;
  let pushInFlight = false;
  let pushQueue: string[] = [];
  let consecutiveFailures = 0;
  let relayListeners: { uid: string; name: string; status: string }[] = [];
  let firestoreListeners: { uid: string; name: string; status: string }[] = [];

  const emitMergedListeners = () => {
    const merged = new Map<string, { uid: string; name: string; status: string }>();
    for (const l of firestoreListeners) merged.set(l.uid, l);
    for (const l of relayListeners) merged.set(l.uid, l);
    callbacks.onListenersChange?.(Array.from(merged.values()));
  };

  const flushPushQueue = async () => {
    if (stopped || pushInFlight || pushQueue.length === 0) return;
    pushInFlight = true;
    while (!stopped && pushQueue.length > 0) {
      // Drop stale backlog if mobile upload stalls briefly so listeners stay near real-time
      if (pushQueue.length > 4) {
        pushQueue = pushQueue.slice(pushQueue.length - 2);
      }
      const b64 = pushQueue.shift()!;
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/fm/relay/${encodeURIComponent(roomName)}/push`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ data: b64, sampleRate: targetSampleRate }),
        });
        if (res.status === 404) {
          // Server restarted or room expired — re-open seamlessly and keep streaming!
          await openCloudRelayRoom(roomName, displayName, targetSampleRate);
        } else if (res.ok) {
          if (consecutiveFailures >= 3) {
            callbacks.onStateChange?.(isPaused ? 'paused' : 'live');
          }
          consecutiveFailures = 0;
          const body = (await res.json()) as {
            listeners?: { uid: string; name: string; status: string }[];
          };
          if (Array.isArray(body.listeners)) {
            relayListeners = body.listeners;
            emitMergedListeners();
          }
        } else {
          consecutiveFailures += 1;
          if (consecutiveFailures === 3) {
            callbacks.onStateChange?.('reconnecting');
          }
        }
      } catch {
        consecutiveFailures += 1;
        if (consecutiveFailures === 3) {
          callbacks.onStateChange?.('reconnecting');
        }
      }
    }
    pushInFlight = false;
  };

  const sendCurrentPcmBuffer = () => {
    if (stopped || transport !== 'cloud_relay' || pcmSampleCount === 0) {
      pcmChunks = [];
      pcmSampleCount = 0;
      return;
    }
    const merged = new Float32Array(pcmSampleCount);
    let offset = 0;
    for (const part of pcmChunks) {
      merged.set(part, offset);
      offset += part.length;
    }
    pcmChunks = [];
    pcmSampleCount = 0;

    // Encode silence cleanly if muted so listeners keep a steady live heartbeat
    if (isMuted) merged.fill(0);

    const packet = encodeAdpcmPacket(merged, targetSampleRate);
    pushQueue.push(uint8ToBase64(packet));
    void flushPushQueue();
  };

  const setupAudioPipeline = (ms: MediaStream) => {
    try {
      if (!audioCtx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => undefined);
      }

      sourceNode?.disconnect();
      analyser?.disconnect();
      processorNode?.disconnect();
      silentGainNode?.disconnect();

      sourceNode = audioCtx.createMediaStreamSource(ms);

      // 1. Live VU meter analyser
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      sourceNode.connect(analyser);

      const freqData = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (stopped || !analyser) return;
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < freqData.length; i += 1) sum += freqData[i];
        const avg = sum / freqData.length / 180;
        callbacks.onLevel?.(isMuted || isPaused ? 0 : Math.min(1, avg));
        levelRaf = requestAnimationFrame(tick);
      };
      if (levelRaf) cancelAnimationFrame(levelRaf);
      levelRaf = requestAnimationFrame(tick);

      // 2. Cloud Live Relay PCM capture & IMA-ADPCM encoding
      if (transport === 'cloud_relay') {
        const srcRate = audioCtx.sampleRate;
        const targetChunkSamples = Math.round(targetSampleRate * CHUNK_DURATION_SEC);
        processorNode = audioCtx.createScriptProcessor(4096, 1, 1);
        silentGainNode = audioCtx.createGain();
        silentGainNode.gain.value = 0;

        processorNode.onaudioprocess = (ev) => {
          if (stopped || isPaused) return;
          const input = ev.inputBuffer.getChannelData(0);
          const resampled = resampleToTargetRate(input, srcRate, targetSampleRate);
          // Copy because AudioBuffer backing memory is reused across callbacks
          pcmChunks.push(new Float32Array(resampled));
          pcmSampleCount += resampled.length;
          if (pcmSampleCount >= targetChunkSamples) {
            sendCurrentPcmBuffer();
          }
        };

        sourceNode.connect(processorNode);
        processorNode.connect(silentGainNode);
        silentGainNode.connect(audioCtx.destination);
      }
    } catch {
      // Ignore if AudioContext is restricted
    }
  };
  setupAudioPipeline(stream);

  // Heartbeat keep-alive while paused so the room stays open cleanly
  const pausedHeartbeat = window.setInterval(() => {
    if (!stopped && transport === 'cloud_relay' && isPaused) {
      const silence = new Float32Array(Math.round(targetSampleRate * 0.25));
      pushQueue.push(uint8ToBase64(encodeAdpcmPacket(silence, targetSampleRate)));
      void flushPushQueue();
    }
  }, 8000);

  // Parallel high-quality MediaRecorder capture for permanent Firebase Cloud Storage archive
  let recorder: MediaRecorder | null = null;
  const recordedChunks: BlobPart[] = [];
  if (recordEnabled && typeof MediaRecorder !== 'undefined') {
    try {
      const mimeType = pickSupportedRecorderMime();
      recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: (bitrateKbps || 64) * 1000,
      });
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
      };
      recorder.start(1000);
    } catch {
      callbacks.onError?.('Live recording could not start on this device; audio broadcast is still live.');
    }
  }

  // Firestore signaling listener table (used for WebRTC P2P fallback & presence sync)
  const peers = new Map<string, RTCPeerConnection>();
  const addedCandidates = new Map<string, Set<string>>();
  const listenersCol = collection(db, 'fmBroadcasts', broadcastId, 'listeners');

  const unsubListeners = onSnapshot(
    listenersCol,
    (snap) => {
      if (stopped) return;
      const activeList: { uid: string; name: string; status: string }[] = [];

      snap.docs.forEach((dc) => {
        const data = dc.data();
        const uid = dc.id;
        const name = String(data.listenerName || 'Listener');
        const status = String(data.status || 'joining');

        if (status !== 'left') {
          activeList.push({ uid, name, status });
        }

        if (transport === 'webrtc') {
          if (status === 'left') {
            const pc = peers.get(uid);
            if (pc) {
              pc.close();
              peers.delete(uid);
            }
            return;
          }

          let pc = peers.get(uid);
          if (!pc && status === 'joining' && !data.offer) {
            pc = new RTCPeerConnection(RTC_CONFIG);
            peers.set(uid, pc);
            addedCandidates.set(uid, new Set());
            stream.getTracks().forEach((tr) => pc!.addTrack(tr, stream));

            pc.onicecandidate = (ev) => {
              if (ev.candidate) {
                updateDoc(doc(db, 'fmBroadcasts', broadcastId, 'listeners', uid), {
                  hostCandidates: arrayUnion(JSON.stringify(ev.candidate.toJSON())),
                  updatedAt: serverTimestamp(),
                }).catch(() => undefined);
              }
            };

            pc.onconnectionstatechange = () => {
              if (pc?.connectionState === 'connected') {
                updateDoc(doc(db, 'fmBroadcasts', broadcastId, 'listeners', uid), {
                  status: 'connected',
                  updatedAt: serverTimestamp(),
                }).catch(() => undefined);
              }
            };

            pc.createOffer({ offerToReceiveAudio: false, offerToReceiveVideo: false })
              .then((offer) => pc!.setLocalDescription(offer).then(() => offer))
              .then((offer) =>
                updateDoc(doc(db, 'fmBroadcasts', broadcastId, 'listeners', uid), {
                  offer: JSON.stringify(offer),
                  updatedAt: serverTimestamp(),
                })
              )
              .catch(() => undefined);
          }

          if (pc && typeof data.answer === 'string' && !pc.remoteDescription) {
            try {
              const ans = JSON.parse(data.answer) as RTCSessionDescriptionInit;
              pc.setRemoteDescription(new RTCSessionDescription(ans)).catch(() => undefined);
            } catch {
              // ignore malformed SDP
            }
          }

          if (pc && Array.isArray(data.viewerCandidates)) {
            const seen = addedCandidates.get(uid) ?? new Set<string>();
            addedCandidates.set(uid, seen);
            data.viewerCandidates.forEach((raw: unknown) => {
              if (typeof raw === 'string' && !seen.has(raw)) {
                seen.add(raw);
                try {
                  pc!.addIceCandidate(new RTCIceCandidate(JSON.parse(raw))).catch(() => undefined);
                } catch {
                  // ignore
                }
              }
            });
          }
        }
      });

      firestoreListeners = activeList;
      emitMergedListeners();
    },
    () => undefined
  );

  callbacks.onStateChange?.('live');

  return {
    transport,
    roomName,
    setMuted(muted: boolean) {
      isMuted = muted;
      stream.getAudioTracks().forEach((tr) => {
        tr.enabled = !muted;
      });
    },
    setPaused(paused: boolean) {
      isPaused = paused;
      stream.getAudioTracks().forEach((tr) => {
        tr.enabled = !paused && !isMuted;
      });
      if (recorder) {
        try {
          if (paused && recorder.state === 'recording') recorder.pause();
          if (!paused && recorder.state === 'paused') recorder.resume();
        } catch {
          // ignore
        }
      }
      callbacks.onStateChange?.(paused ? 'paused' : 'live');
    },
    async switchInputDevice(nextDeviceId: string) {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: { exact: nextDeviceId },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });
      const newTrack = nextStream.getAudioTracks()[0];
      if (!newTrack) return;

      const oldTracks = stream.getAudioTracks();
      oldTracks.forEach((t) => {
        stream.removeTrack(t);
        t.stop();
      });
      newTrack.enabled = !isMuted && !isPaused;
      stream.addTrack(newTrack);
      setupAudioPipeline(stream);

      peers.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
        if (sender) sender.replaceTrack(newTrack).catch(() => undefined);
      });
    },
    async stop(): Promise<Blob | null> {
      stopped = true;
      window.clearInterval(pausedHeartbeat);
      if (levelRaf) cancelAnimationFrame(levelRaf);
      unsubListeners();
      callbacks.onStateChange?.('ended');

      if (transport === 'cloud_relay') {
        try {
          const headers = await getAuthHeaders();
          await fetch(`/api/fm/relay/${encodeURIComponent(roomName)}/close`, {
            method: 'POST',
            headers,
          });
        } catch {
          // ignore close error
        }
      }

      let finalBlob: Blob | null = null;
      if (recorder && recorder.state !== 'inactive') {
        finalBlob = await new Promise<Blob | null>((resolve) => {
          const timeout = setTimeout(() => {
            resolve(
              recordedChunks.length
                ? new Blob(recordedChunks, { type: recorder?.mimeType || 'audio/webm' })
                : null
            );
          }, 2500);
          recorder!.onstop = () => {
            clearTimeout(timeout);
            const mime = recorder?.mimeType || 'audio/webm';
            resolve(recordedChunks.length ? new Blob(recordedChunks, { type: mime }) : null);
          };
          try {
            recorder!.stop();
          } catch {
            clearTimeout(timeout);
            resolve(
              recordedChunks.length
                ? new Blob(recordedChunks, { type: 'audio/webm' })
                : null
            );
          }
        });
      }

      peers.forEach((pc) => pc.close());
      peers.clear();

      stream.getTracks().forEach((tr) => tr.stop());
      try {
        sourceNode?.disconnect();
        analyser?.disconnect();
        processorNode?.disconnect();
        silentGainNode?.disconnect();
        await audioCtx?.close();
      } catch {
        // ignore
      }

      return finalBlob;
    },
  };
}

export interface ListenerConnection {
  mode: 'cloud_relay' | 'webrtc';
  setVolume?: (volume01: number) => void;
  setMuted?: (muted: boolean) => void;
  setPaused?: (paused: boolean) => void;
  disconnect: () => Promise<void>;
}

export async function connectToLiveBroadcast(opts: {
  broadcastId: string;
  roomName: string;
  transport: 'cloud_relay' | 'webrtc' | 'livekit';
  listenerUid: string;
  listenerName: string;
  initialVolume?: number;
  initialMuted?: boolean;
  onStream: (stream: MediaStream) => void;
  onStatus?: (status: 'connecting' | 'connected' | 'waiting' | 'ended' | 'error', detail?: string) => void;
}): Promise<ListenerConnection> {
  const {
    broadcastId,
    roomName,
    transport,
    listenerUid,
    listenerName,
    initialVolume = 0.9,
    initialMuted = false,
    onStream,
    onStatus,
  } = opts;
  onStatus?.('connecting');

  // 1. Free Cloud Live Relay path (primary — works for ALL listeners, signed-in or guest!)
  if (transport === 'cloud_relay' || transport === 'livekit') {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new Ctx();
    const gainNode = audioCtx.createGain();
    let currentVolume = Math.max(0, Math.min(1, initialVolume));
    let isMuted = initialMuted;
    let isPaused = false;
    gainNode.gain.value = isMuted ? 0 : currentVolume;
    gainNode.connect(audioCtx.destination);

    // Ensure AudioContext unlocks cleanly on mobile browsers
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => undefined);
    }

    let closed = false;
    let lastSeq = -1;
    let nextPlayTime = 0;
    let gotFirstAudio = false;
    let emptyPolls = 0;
    let abortCtrl: AbortController | null = null;

    const scheduleChunk = (b64: string) => {
      if (closed || isPaused) return;
      try {
        const packet = base64ToUint8(b64);
        const decoded = decodeAdpcmPacket(packet);
        if (!decoded || decoded.samples.length === 0) return;

        const buffer = audioCtx.createBuffer(1, decoded.samples.length, decoded.sampleRate);
        buffer.copyToChannel(new Float32Array(decoded.samples), 0);

        const source = audioCtx.createBufferSource();
        source.buffer = buffer;
        source.connect(gainNode);

        const now = audioCtx.currentTime;
        // Smooth jitter buffer: start 0.35s ahead if we're behind or just joining
        if (nextPlayTime < now + 0.05) {
          nextPlayTime = now + 0.35;
        }
        // Prevent runaway latency accumulation (>4s behind live)
        if (nextPlayTime - now > 4.0) {
          nextPlayTime = now + 0.4;
        }

        source.start(nextPlayTime);
        nextPlayTime += buffer.duration;

        if (!gotFirstAudio) {
          gotFirstAudio = true;
          onStatus?.('connected');
        }
      } catch {
        // Skip corrupt chunk cleanly
      }
    };

    const runPullLoop = async () => {
      while (!closed) {
        abortCtrl = new AbortController();
        try {
          const params = new URLSearchParams({
            since: String(lastSeq),
            wait: '3500',
            lid: listenerUid,
            name: listenerName.slice(0, 60),
          });
          const res = await fetch(
            `/api/fm/relay/${encodeURIComponent(roomName)}/pull?${params.toString()}`,
            { signal: abortCtrl.signal, cache: 'no-store' }
          );

          if (!res.ok) {
            await new Promise((r) => setTimeout(r, 1200));
            continue;
          }

          const payload = (await res.json()) as {
            ended?: boolean;
            seq?: number;
            chunks?: { seq: number; data: string }[];
          };

          if (closed) break;

          if (payload.ended) {
            if (Array.isArray(payload.chunks)) {
              for (const c of payload.chunks) scheduleChunk(c.data);
            }
            onStatus?.('ended', 'This live broadcast has ended.');
            break;
          }

          const chunks = Array.isArray(payload.chunks) ? payload.chunks : [];
          if (chunks.length > 0) {
            emptyPolls = 0;
            for (const c of chunks) {
              if (c.seq > lastSeq) {
                lastSeq = c.seq;
                scheduleChunk(c.data);
              }
            }
            if (typeof payload.seq === 'number' && payload.seq > lastSeq) {
              lastSeq = payload.seq;
            }
          } else {
            emptyPolls += 1;
            if (!gotFirstAudio && emptyPolls >= 1) {
              onStatus?.('waiting', 'Connected to live cloud stream — waiting for broadcaster audio…');
            }
          }
        } catch {
          if (closed) break;
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    };

    onStatus?.('waiting', 'Tuning into free cloud live stream…');
    void runPullLoop();

    return {
      mode: 'cloud_relay',
      setVolume(v: number) {
        currentVolume = Math.max(0, Math.min(1, v));
        gainNode.gain.value = isMuted ? 0 : currentVolume;
      },
      setMuted(m: boolean) {
        isMuted = m;
        gainNode.gain.value = isMuted ? 0 : currentVolume;
      },
      setPaused(p: boolean) {
        isPaused = p;
        if (p) {
          audioCtx.suspend().catch(() => undefined);
        } else {
          // Resync to live edge on resume
          nextPlayTime = 0;
          lastSeq = -1;
          audioCtx.resume().catch(() => undefined);
        }
      },
      async disconnect() {
        closed = true;
        try {
          abortCtrl?.abort();
        } catch {
          // ignore
        }
        fetch(`/api/fm/relay/${encodeURIComponent(roomName)}/leave`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lid: listenerUid }),
        }).catch(() => undefined);
        try {
          gainNode.disconnect();
          await audioCtx.close();
        } catch {
          // ignore
        }
      },
    };
  }

  // 2. Legacy WebRTC P2P signaling fallback
  if (!auth.currentUser) {
    onStatus?.('waiting', 'Sign in to listen to this legacy peer-to-peer broadcast.');
    return { mode: 'webrtc', disconnect: async () => undefined };
  }

  const listenerRef = doc(db, 'fmBroadcasts', broadcastId, 'listeners', listenerUid);
  const pc = new RTCPeerConnection(RTC_CONFIG);
  const seenHostCandidates = new Set<string>();
  let closed = false;

  pc.ontrack = (ev) => {
    const ms = ev.streams[0] || new MediaStream([ev.track]);
    onStream(ms);
    onStatus?.('connected');
  };

  pc.onicecandidate = (ev) => {
    if (ev.candidate && !closed) {
      updateDoc(listenerRef, {
        viewerCandidates: arrayUnion(JSON.stringify(ev.candidate.toJSON())),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') onStatus?.('connected');
    if (pc.connectionState === 'failed') onStatus?.('error', 'Live stream connection interrupted.');
  };

  await setDoc(listenerRef, {
    listenerUid,
    listenerName: listenerName.slice(0, 100),
    hostCandidates: [],
    viewerCandidates: [],
    status: 'joining',
    updatedAt: serverTimestamp(),
  });

  const unsub = onSnapshot(
    listenerRef,
    (snap) => {
      if (closed || !snap.exists()) return;
      const data = snap.data();

      if (typeof data.offer === 'string' && !pc.remoteDescription) {
        try {
          const offer = JSON.parse(data.offer) as RTCSessionDescriptionInit;
          pc.setRemoteDescription(new RTCSessionDescription(offer))
            .then(() => pc.createAnswer())
            .then((answer) => pc.setLocalDescription(answer).then(() => answer))
            .then((answer) =>
              updateDoc(listenerRef, {
                answer: JSON.stringify(answer),
                status: 'connected',
                updatedAt: serverTimestamp(),
              })
            )
            .catch(() => undefined);
        } catch {
          // ignore
        }
      }

      if (Array.isArray(data.hostCandidates)) {
        data.hostCandidates.forEach((raw: unknown) => {
          if (typeof raw === 'string' && !seenHostCandidates.has(raw)) {
            seenHostCandidates.add(raw);
            try {
              pc.addIceCandidate(new RTCIceCandidate(JSON.parse(raw))).catch(() => undefined);
            } catch {
              // ignore
            }
          }
        });
      }
    },
    () => {
      onStatus?.('waiting', 'Connecting to broadcaster…');
    }
  );

  onStatus?.('waiting', 'Tuning into live studio microphone…');

  return {
    mode: 'webrtc',
    disconnect: async () => {
      closed = true;
      unsub();
      pc.close();
      await deleteDoc(listenerRef).catch(() => undefined);
    },
  };
}
