import {
  fetchAudioArrayBufferOfflineFirst,
  getVideoAyahAudioUrl,
  QURAN_VIDEO_AYAH_CACHE,
} from './offlineMedia';

export interface AyahRef {
  surah: number;
  ayahIndex: number;
  ayahNumber: number;
}

export interface DecodedAyahEntry {
  url: string;
  buffer: AudioBuffer;
  byteSize: number;
  trimStart: number; // seconds
  trimEnd: number; // seconds
  trimmedDuration: number; // seconds
}

export interface GaplessPlaybackSnapshot {
  surah: number;
  ayahIndex: number;
  ayahNumber: number;
  elapsed: number; // seconds within trimmed ayah
  duration: number; // trimmed duration in seconds
  ratio: number; // 0..1 within trimmed ayah
}

interface ActiveVoiceNode {
  ref: AyahRef;
  entry: DecodedAyahEntry;
  source: AudioBufferSourceNode;
  gain: GainNode;
  startCtxTime: number;
  offsetInEntry: number; // seconds from trimStart
  playbackRate: number;
  endCtxTime: number;
}

const MAX_BUFFER_CACHE = 2;
const MAX_CACHE_BYTES = 12 * 1024 * 1024; // ~12 MB decoded PCM budget prevents mobile/Firefox OOM
const SILENCE_THRESHOLD = 0.0045; // ~ -47 dBFS: strips dead LAME padding & quiet tail without clipping Tajweed
const LEAD_PAD_SEC = 0.028; // preserves subtle opening consonant / breath
const TAIL_PAD_SEC = 0.048; // preserves madd / qalqalah resonance naturally
const CROSSFADE_SEC = 0.06; // 60ms equal-power cosine crossfade for imperceptible verse joins

function buildEqualPowerFadeOut(steps = 48): Float32Array<ArrayBuffer> {
  const arr = new Float32Array(new ArrayBuffer(steps * 4));
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    arr[i] = Math.cos(t * Math.PI * 0.5);
  }
  return arr;
}

function buildEqualPowerFadeIn(steps = 48): Float32Array<ArrayBuffer> {
  const arr = new Float32Array(new ArrayBuffer(steps * 4));
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    arr[i] = Math.sin(t * Math.PI * 0.5);
  }
  return arr;
}

const FADE_OUT_CURVE = buildEqualPowerFadeOut();
const FADE_IN_CURVE = buildEqualPowerFadeIn();

/**
 * Finds the true spoken/recited start and end timestamps inside an MP3 AudioBuffer
 * so dead encoder padding & blank gaps between verses are completely eliminated.
 */
function findAudibleBounds(buffer: AudioBuffer): { trimStart: number; trimEnd: number } {
  const len = buffer.length;
  const sr = buffer.sampleRate;
  const chCount = Math.min(buffer.numberOfChannels, 2);
  if (len === 0 || sr === 0) return { trimStart: 0, trimEnd: buffer.duration };

  const channels: Float32Array[] = [];
  for (let c = 0; c < chCount; c++) {
    channels.push(buffer.getChannelData(c));
  }

  // Scan in 2ms hops for fast performance even on long ayahs like Ayat al-Kursi
  const hop = Math.max(1, Math.floor(sr * 0.002));
  let firstActive = 0;
  let foundStart = false;

  for (let i = 0; i < len; i += hop) {
    let peak = 0;
    for (let c = 0; c < chCount; c++) {
      const v = Math.abs(channels[c][i]);
      if (v > peak) peak = v;
    }
    if (peak >= SILENCE_THRESHOLD) {
      firstActive = i;
      foundStart = true;
      break;
    }
  }

  if (!foundStart) {
    return { trimStart: 0, trimEnd: buffer.duration };
  }

  let lastActive = len - 1;
  for (let i = len - 1; i >= firstActive; i -= hop) {
    let peak = 0;
    for (let c = 0; c < chCount; c++) {
      const v = Math.abs(channels[c][i]);
      if (v > peak) peak = v;
    }
    if (peak >= SILENCE_THRESHOLD) {
      lastActive = i;
      break;
    }
  }

  const trimStart = Math.max(0, firstActive / sr - LEAD_PAD_SEC);
  const trimEnd = Math.min(buffer.duration, lastActive / sr + TAIL_PAD_SEC);
  // Safety guard so tiny ayahs never invert bounds
  if (trimEnd - trimStart < 0.25) {
    return { trimStart: 0, trimEnd: buffer.duration };
  }
  return { trimStart, trimEnd };
}

/**
 * Sample-accurate Web Audio gapless sequencer for continuous Qur'an verse playback.
 * Pre-decodes upcoming ayahs into PCM, trims encoder padding/dead silence, and
 * schedules exact hardware-clock equal-power crossfades so verse boundaries disappear.
 */
export type QuranRepeatMode = 'off' | 'all' | 'one';

export class GaplessQuranAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bufferCache = new Map<string, DecodedAyahEntry>();
  private inFlight = new Map<string, Promise<DecodedAyahEntry | null>>();

  private folder = 'Alafasy_128kbps';
  private playbackRate = 1;
  private volume = 0.9;
  private muted = false;
  private repeatMode: QuranRepeatMode = 'off';
  private isPlaying = false;

  private active: ActiveVoiceNode | null = null;
  private queued: ActiveVoiceNode | null = null;
  private resolveNextRef: (cur: AyahRef, mode: QuranRepeatMode) => AyahRef | null;
  private onBoundary: (ref: AyahRef, entry: DecodedAyahEntry) => void;
  private onPlaybackComplete?: () => void;
  private scheduleToken = 0;
  private queueTimer: number | null = null;
  private endTimer: number | null = null;

  constructor(options: {
    resolveNextRef: (cur: AyahRef, mode: QuranRepeatMode) => AyahRef | null;
    onBoundary: (ref: AyahRef, entry: DecodedAyahEntry) => void;
    onPlaybackComplete?: () => void;
  }) {
    this.resolveNextRef = options.resolveNextRef;
    this.onBoundary = options.onBoundary;
    this.onPlaybackComplete = options.onPlaybackComplete;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx({ latencyHint: 'playback' });
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private cachedBytes = 0;
  private decodeChain: Promise<unknown> = Promise.resolve();

  public setFolder(folder: string): void {
    if (this.folder === folder) return;
    this.folder = folder;
    this.bufferCache.clear();
    this.inFlight.clear();
    this.cachedBytes = 0;
  }

  public setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.9));
    this.volume = clamped;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : clamped, this.ctx.currentTime, 0.018);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.018);
    }
  }

  public setRepeatMode(mode: QuranRepeatMode): void {
    if (this.repeatMode === mode) return;
    this.repeatMode = mode;
    if (this.isPlaying && this.active) {
      this.clearQueued();
      void this.scheduleUpcoming(this.active, this.scheduleToken);
    }
  }

  public setRepeat(repeat: boolean): void {
    this.setRepeatMode(repeat ? 'one' : 'off');
  }

  public setSpeed(rate: number): void {
    const safe = Math.max(0.5, Math.min(2, rate));
    if (this.playbackRate === safe) return;
    this.playbackRate = safe;

    if (!this.ctx || !this.active || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const elapsedInEntry =
      this.active.offsetInEntry + Math.max(0, now - this.active.startCtxTime) * this.active.playbackRate;
    const remaining = Math.max(0.05, this.active.entry.trimmedDuration - elapsedInEntry);

    this.active.playbackRate = safe;
    this.active.offsetInEntry = elapsedInEntry;
    this.active.startCtxTime = now;
    this.active.endCtxTime = now + remaining / safe;
    this.active.source.playbackRate.setValueAtTime(safe, now);

    // Reschedule queued next ayah with exact new boundary
    this.clearQueued();
    void this.scheduleUpcoming(this.active, this.scheduleToken);
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getCurrentRef(): AyahRef | null {
    return this.active?.ref ?? null;
  }

  public async loadDecoded(ref: AyahRef): Promise<DecodedAyahEntry | null> {
    const url = getVideoAyahAudioUrl(this.folder, ref.surah, ref.ayahNumber);
    const cached = this.bufferCache.get(url);
    if (cached) {
      // Refresh LRU order
      this.bufferCache.delete(url);
      this.bufferCache.set(url, cached);
      return cached;
    }

    const inflight = this.inFlight.get(url);
    if (inflight) return inflight;

    const promise = (async (): Promise<DecodedAyahEntry | null> => {
      const ctx = this.ensureContext();
      if (!ctx) return null;
      try {
        const rawBytes = await fetchAudioArrayBufferOfflineFirst(QURAN_VIDEO_AYAH_CACHE, url);
        if (!rawBytes) return null;
        // Serialize decodeAudioData so only one PCM buffer allocates at a time
        const decodeTask = this.decodeChain.then(async () => {
          if (!this.ctx) return null;
          return this.ctx.decodeAudioData(rawBytes);
        });
        this.decodeChain = decodeTask.catch(() => null);
        const decoded = await decodeTask;
        if (!decoded) return null;
        const { trimStart, trimEnd } = findAudibleBounds(decoded);
        const byteSize = decoded.length * decoded.numberOfChannels * 4;
        const entry: DecodedAyahEntry = {
          url,
          buffer: decoded,
          byteSize,
          trimStart,
          trimEnd,
          trimmedDuration: Math.max(0.2, trimEnd - trimStart),
        };
        // Avoid holding oversized single entries beyond budget if multiple are cached
        this.bufferCache.set(url, entry);
        this.cachedBytes += byteSize;
        // Evict oldest LRU entries when exceeding count or byte budget
        while (
          this.bufferCache.size > 1 &&
          (this.bufferCache.size > MAX_BUFFER_CACHE || this.cachedBytes > MAX_CACHE_BYTES)
        ) {
          const oldestKey = this.bufferCache.keys().next().value;
          if (!oldestKey || oldestKey === url) break;
          const evicted = this.bufferCache.get(oldestKey);
          this.bufferCache.delete(oldestKey);
          if (evicted) this.cachedBytes = Math.max(0, this.cachedBytes - evicted.byteSize);
        }
        return entry;
      } catch {
        return null;
      } finally {
        this.inFlight.delete(url);
      }
    })();

    this.inFlight.set(url, promise);
    return promise;
  }

  public prefetch(ref: AyahRef | null): void {
    if (!ref) return;
    void this.loadDecoded(ref);
  }

  private clearQueued(): void {
    if (this.queueTimer !== null) {
      window.clearTimeout(this.queueTimer);
      this.queueTimer = null;
    }
    if (this.endTimer !== null) {
      window.clearTimeout(this.endTimer);
      this.endTimer = null;
    }
    if (this.queued) {
      try {
        this.queued.source.stop();
        this.queued.source.disconnect();
        this.queued.gain.disconnect();
      } catch {
        // already stopped
      }
      this.queued = null;
    }
  }

  private stopActive(): void {
    if (this.active) {
      try {
        this.active.source.stop();
        this.active.source.disconnect();
        this.active.gain.disconnect();
      } catch {
        // already stopped
      }
      this.active = null;
    }
  }

  private buildVoiceNode(
    ref: AyahRef,
    entry: DecodedAyahEntry,
    offsetSec: number,
    startAtCtxTime: number,
    fadeIn: boolean
  ): ActiveVoiceNode | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;

    const source = ctx.createBufferSource();
    source.buffer = entry.buffer;
    source.playbackRate.value = this.playbackRate;

    const gain = ctx.createGain();
    source.connect(gain);
    gain.connect(this.masterGain);

    const safeOffset = Math.max(0, Math.min(entry.trimmedDuration - 0.05, offsetSec));
    const bufferStart = entry.trimStart + safeOffset;
    const playLen = Math.max(0.05, entry.trimmedDuration - safeOffset);
    const endCtxTime = startAtCtxTime + playLen / this.playbackRate;

    if (fadeIn) {
      const fadeDur = Math.min(CROSSFADE_SEC, playLen / (2 * this.playbackRate));
      gain.gain.setValueAtTime(0.0001, startAtCtxTime);
      gain.gain.setValueCurveAtTime(FADE_IN_CURVE, startAtCtxTime, Math.max(0.015, fadeDur));
    } else {
      // Gentle 18ms anti-click attack on manual start/seek
      gain.gain.setValueAtTime(0.0001, startAtCtxTime);
      gain.gain.linearRampToValueAtTime(1, startAtCtxTime + 0.018);
    }

    // Start exact trimmed audio slice on hardware clock
    source.start(startAtCtxTime, bufferStart, playLen);

    return {
      ref,
      entry,
      source,
      gain,
      startCtxTime: startAtCtxTime,
      offsetInEntry: safeOffset,
      playbackRate: this.playbackRate,
      endCtxTime,
    };
  }

  private async scheduleUpcoming(current: ActiveVoiceNode, token: number): Promise<void> {
    if (!this.ctx || !this.isPlaying || token !== this.scheduleToken) return;

    const nextRef =
      this.repeatMode === 'one'
        ? current.ref
        : this.resolveNextRef(current.ref, this.repeatMode);
    if (!nextRef) {
      const remainMs = Math.max(0, (current.endCtxTime - this.ctx.currentTime) * 1000);
      if (this.endTimer !== null) window.clearTimeout(this.endTimer);
      this.endTimer = window.setTimeout(() => {
        if (token === this.scheduleToken && this.isPlaying && this.active === current) {
          this.isPlaying = false;
          this.endTimer = null;
          this.stopActive();
          this.onPlaybackComplete?.();
        }
      }, remainMs + 40);
      return;
    }

    // Pre-decode next verse immediately (avoid N+2 concurrent decode spikes)
    const nextEntry = await this.loadDecoded(nextRef);
    if (!nextEntry || !this.ctx || !this.isPlaying || token !== this.scheduleToken) return;

    // Verify we are still on the same active verse
    if (this.active !== current) return;

    const now = this.ctx.currentTime;
    const rawRemain = current.endCtxTime - now;
    if (rawRemain <= 0.01) {
      // Already right at end — start immediately with micro-fade
      const node = this.buildVoiceNode(nextRef, nextEntry, 0, now + 0.005, true);
      if (!node) return;
      this.queued = node;
      return;
    }

    const xfade = Math.min(CROSSFADE_SEC, rawRemain * 0.45, nextEntry.trimmedDuration * 0.25);
    const nextStartAt = current.endCtxTime - xfade;

    // Smooth equal-power cosine fade-out on the tail of the current verse
    if (nextStartAt > now + 0.005) {
      try {
        current.gain.gain.cancelScheduledValues(nextStartAt);
        current.gain.gain.setValueAtTime(1, nextStartAt);
        current.gain.gain.setValueCurveAtTime(
          FADE_OUT_CURVE,
          nextStartAt,
          Math.max(0.015, xfade)
        );
      } catch {
        // ignore if curve overlaps previous ramp
      }
    }

    const nextNode = this.buildVoiceNode(nextRef, nextEntry, 0, Math.max(now + 0.005, nextStartAt), true);
    if (!nextNode) return;
    this.queued = nextNode;

    // Schedule backup timer so even if tab RAF is throttled, state stays in sync
    const delayMs = Math.max(0, (nextNode.startCtxTime - now) * 1000);
    if (this.queueTimer !== null) window.clearTimeout(this.queueTimer);
    this.queueTimer = window.setTimeout(() => {
      if (token === this.scheduleToken && this.isPlaying) {
        this.promoteQueuedIfDue();
      }
    }, delayMs + 8);
  }

  private promoteQueuedIfDue(): boolean {
    if (!this.ctx || !this.queued) return false;
    if (this.ctx.currentTime + 0.004 < this.queued.startCtxTime) return false;

    const old = this.active;
    const next = this.queued;
    this.active = next;
    this.queued = null;

    if (this.queueTimer !== null) {
      window.clearTimeout(this.queueTimer);
      this.queueTimer = null;
    }

    // Let old node finish its 60ms fade-out cleanly before GC
    if (old) {
      const disposeDelay = Math.max(120, (CROSSFADE_SEC + 0.08) * 1000);
      window.setTimeout(() => {
        try {
          old.source.disconnect();
          old.gain.disconnect();
        } catch {
          // ignore
        }
      }, disposeDelay);
    }

    this.onBoundary(next.ref, next.entry);
    void this.scheduleUpcoming(next, this.scheduleToken);
    return true;
  }

  /**
   * Starts playing a specific verse at an optional normalized offset (0..1).
   * Returns false if decoding failed so caller can fall back to HTML <audio>.
   */
  public async playVerse(ref: AyahRef, offsetRatio = 0): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // continue
      }
    }

    const token = ++this.scheduleToken;
    this.clearQueued();
    this.stopActive();

    const entry = await this.loadDecoded(ref);
    if (!entry || token !== this.scheduleToken) return false;

    const offsetSec = Math.max(0, Math.min(0.99, offsetRatio)) * entry.trimmedDuration;
    const startAt = ctx.currentTime + 0.015;
    const node = this.buildVoiceNode(ref, entry, offsetSec, startAt, false);
    if (!node) return false;

    this.active = node;
    this.isPlaying = true;
    this.onBoundary(ref, entry);
    void this.scheduleUpcoming(node, token);
    return true;
  }

  public pause(): void {
    this.scheduleToken += 1;
    this.isPlaying = false;
    this.clearQueued();

    // Soft 25ms fade-out on pause so audio never clicks
    if (this.ctx && this.active) {
      const node = this.active;
      const now = this.ctx.currentTime;
      try {
        node.gain.gain.cancelScheduledValues(now);
        node.gain.gain.setValueAtTime(node.gain.gain.value, now);
        node.gain.gain.linearRampToValueAtTime(0.0001, now + 0.025);
        window.setTimeout(() => {
          try {
            node.source.stop();
            node.source.disconnect();
            node.gain.disconnect();
          } catch {
            // ignore
          }
        }, 40);
      } catch {
        this.stopActive();
      }
      this.active = null;
    }
  }

  public seekRatio(ratio: number): void {
    if (!this.active) return;
    const clamped = Math.max(0, Math.min(0.99, ratio));
    void this.playVerse(this.active.ref, clamped);
  }

  /**
   * Called every animation frame (~60fps) for sample-accurate word highlight sync
   * and frame-locked verse transitions.
   */
  public tick(): GaplessPlaybackSnapshot | null {
    if (!this.ctx || !this.isPlaying) return null;

    this.promoteQueuedIfDue();

    const cur = this.active;
    if (!cur) return null;

    const now = this.ctx.currentTime;
    const elapsed = Math.max(
      0,
      Math.min(
        cur.entry.trimmedDuration,
        cur.offsetInEntry + Math.max(0, now - cur.startCtxTime) * cur.playbackRate
      )
    );
    const dur = cur.entry.trimmedDuration;
    const ratio = dur > 0 ? Math.min(1, Math.max(0, elapsed / dur)) : 0;

    return {
      surah: cur.ref.surah,
      ayahIndex: cur.ref.ayahIndex,
      ayahNumber: cur.ref.ayahNumber,
      elapsed,
      duration: dur,
      ratio,
    };
  }

  public dispose(): void {
    this.pause();
    this.bufferCache.clear();
    this.inFlight.clear();
    this.cachedBytes = 0;
    if (this.ctx) {
      this.ctx.close().catch(() => null);
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
