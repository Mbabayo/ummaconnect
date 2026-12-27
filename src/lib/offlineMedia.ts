import { AZKAR_ITEMS, type AzkarItem } from '../data/islamicContent';
import { fetchSurahWithTranslations, SURAHS } from '../data/quranMeta';
import type { Reciter } from '../data/reciters';

export const QURAN_AUDIO_CACHE = 'uc-quran-audio-v1';
export const QURAN_VIDEO_AYAH_CACHE = 'uc-quran-video-ayahs-v1';
export const AZKAR_AUDIO_CACHE = 'uc-azkar-audio-v1';
export const AZAN_AUDIO_CACHE = 'uc-azan-audio-v1';

const ALL_MEDIA_CACHES = [
  QURAN_AUDIO_CACHE,
  QURAN_VIDEO_AYAH_CACHE,
  AZKAR_AUDIO_CACHE,
  AZAN_AUDIO_CACHE,
] as const;

const pad3 = (n: number) => String(n).padStart(3, '0');

export const getVideoAyahAudioUrl = (folder: string, surah: number, ayah: number) =>
  `https://everyayah.com/data/${folder}/${pad3(surah)}${pad3(ayah)}.mp3`;

export const getAzkarAudioKey = (id: string) =>
  `https://ummah-connect.offline/azkar-audio/${encodeURIComponent(id)}`;

export const SHORT_SURAHS_PACK: number[] = [
  1,
  ...Array.from({ length: 114 - 78 + 1 }, (_, i) => 78 + i),
];

export const ESSENTIAL_SURAHS_PACK: number[] = [
  1, 18, 36, 55, 56, 67, 108, 109, 110, 111, 112, 113, 114,
];

export const ALL_SURAHS_PACK: number[] = SURAHS.map((s) => s.number);

export function supportsOfflineCache(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

let persistRequested = false;
export async function requestPersistentStorage(): Promise<boolean> {
  if (persistRequested) return true;
  persistRequested = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore permission errors
  }
  return false;
}

export async function getStorageEstimate(): Promise<{ usedBytes: number; quotaBytes: number }> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usedBytes: est.usage ?? 0,
        quotaBytes: est.quota ?? 0,
      };
    }
  } catch {
    // ignore
  }
  return { usedBytes: 0, quotaBytes: 0 };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// Track active Blob URLs safely so callers can reuse or revoke them
const inFlightCacheOps = new Map<string, Promise<boolean>>();

async function openCacheSafe(name: string): Promise<Cache | null> {
  if (!supportsOfflineCache()) return null;
  try {
    return await caches.open(name);
  } catch {
    return null;
  }
}

export async function isUrlCached(cacheName: string, keyUrl: string): Promise<boolean> {
  const cache = await openCacheSafe(cacheName);
  if (!cache) return false;
  try {
    const match = await cache.match(keyUrl);
    return Boolean(match);
  } catch {
    return false;
  }
}

const MAX_SILENT_CACHE_BYTES = 20 * 1024 * 1024; // 20 MB cap for automatic background caching
const MAX_DECODE_AUDIO_BYTES = 4 * 1024 * 1024; // 4 MB cap per ayah MP3 (longer verses stream via HTML <audio>)
const MAX_ONLINE_BLOB_BYTES = 20 * 1024 * 1024; // Avoid materializing giant MP3 blobs in RAM while online

/**
 * Returns a local Blob URL from Cache API for instant zero-network playback
 * with full seeking/duration support (bypasses Range-request SW quirks offline).
 * Caller should call URL.revokeObjectURL when done if holding many blobs.
 */
export async function getCachedBlobUrl(
  cacheName: string,
  keyUrl: string
): Promise<string | null> {
  const cache = await openCacheSafe(cacheName);
  if (!cache) return null;
  try {
    const match = await cache.match(keyUrl);
    if (!match) return null;
    const lenHeader = match.headers.get('content-length');
    const len = lenHeader ? Number(lenHeader) : 0;
    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (isOnline && Number.isFinite(len) && len > MAX_ONLINE_BLOB_BYTES) {
      return null;
    }
    const blob = await match.blob();
    if (!blob || blob.size === 0) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function cacheUrl(
  cacheName: string,
  url: string,
  signal?: AbortSignal,
  maxBytes?: number
): Promise<boolean> {
  if (!supportsOfflineCache() || !url) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  const flightKey = `${cacheName}::${url}`;
  const existing = inFlightCacheOps.get(flightKey);
  if (existing) return existing;

  const task = (async () => {
    try {
      const cache = await openCacheSafe(cacheName);
      if (!cache) return false;

      const already = await cache.match(url);
      if (already) return true;

      const res = await fetch(url, { mode: 'cors', signal });
      if (!res.ok || res.status !== 200) return false;

      const contentLengthHeader = res.headers.get('content-length');
      const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
      if (maxBytes && Number.isFinite(contentLength) && contentLength > maxBytes) {
        // Cancel unused stream promptly so browser frees socket/buffer memory
        void res.body?.cancel().catch(() => undefined);
        return false;
      }

      const contentType = res.headers.get('content-type') || 'audio/mpeg';
      const headers = new Headers();
      headers.set('Content-Type', contentType.includes('audio') ? contentType : 'audio/mpeg');
      if (contentLengthHeader) {
        headers.set('Content-Length', contentLengthHeader);
      }
      headers.set('X-UC-Cached-At', String(Date.now()));

      // Stream directly into Cache API without buffering the full MP3 in JS heap memory
      if (res.body) {
        await cache.put(url, new Response(res.body, { status: 200, headers }));
      } else {
        await cache.put(url, res);
      }
      void requestPersistentStorage();
      return true;
    } catch {
      return false;
    } finally {
      inFlightCacheOps.delete(flightKey);
    }
  })();

  inFlightCacheOps.set(flightKey, task);
  return task;
}

export function cacheUrlSilently(cacheName: string, url: string): void {
  void cacheUrl(cacheName, url, undefined, MAX_SILENT_CACHE_BYTES);
}

/**
 * Fetches raw audio bytes for Web Audio API decoding.
 * Always checks Cache API first (zero network when offline), otherwise fetches via CORS
 * and stores a full 200 OK copy in Cache API for future offline playback.
 */
export async function fetchAudioArrayBufferOfflineFirst(
  cacheName: string,
  url: string,
  signal?: AbortSignal
): Promise<ArrayBuffer | null> {
  if (!url) return null;

  // 1) Local Cache API first (works 100% offline)
  const cache = await openCacheSafe(cacheName);
  if (cache) {
    try {
      const match = await cache.match(url);
      if (match) {
        const lenHeader = match.headers.get('content-length');
        if (lenHeader && Number(lenHeader) > MAX_DECODE_AUDIO_BYTES) {
          return null;
        }
        const buf = await match.arrayBuffer();
        if (buf.byteLength > 128 && buf.byteLength <= MAX_DECODE_AUDIO_BYTES) return buf;
        return null;
      }
    } catch {
      // fall through to network
    }
  }

  // 2) Live network CORS fetch (when online)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  try {
    const res = await fetch(url, { mode: 'cors', signal });
    if (!res.ok || res.status !== 200) return null;
    const lenHeader = res.headers.get('content-length');
    if (lenHeader && Number(lenHeader) > MAX_DECODE_AUDIO_BYTES) {
      void res.body?.cancel().catch(() => undefined);
      return null;
    }
    const contentType = res.headers.get('content-type') || 'audio/mpeg';
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 128 || buf.byteLength > MAX_DECODE_AUDIO_BYTES) return null;

    if (cache) {
      const headers = new Headers();
      headers.set('Content-Type', contentType.includes('audio') ? contentType : 'audio/mpeg');
      headers.set('Content-Length', String(buf.byteLength));
      headers.set('X-UC-Cached-At', String(Date.now()));
      try {
        await cache.put(url, new Response(buf.slice(0), { status: 200, headers }));
        void requestPersistentStorage();
      } catch {
        // ignore cache write quota errors
      }
    }
    return buf;
  } catch {
    return null;
  }
}

export async function deleteCachedUrl(cacheName: string, keyUrl: string): Promise<boolean> {
  const cache = await openCacheSafe(cacheName);
  if (!cache) return false;
  try {
    return await cache.delete(keyUrl);
  } catch {
    return false;
  }
}

/* ==================== QUR'AN FULL SURAH AUDIO ==================== */

export async function getCachedSurahsForReciter(reciter: Reciter): Promise<number[]> {
  const cache = await openCacheSafe(QURAN_AUDIO_CACHE);
  if (!cache) return [];
  try {
    const keys = await cache.keys();
    const urlSet = new Set(keys.map((k) => k.url));
    const found: number[] = [];
    for (const s of SURAHS) {
      if (urlSet.has(reciter.surahUrl(s.number))) {
        found.push(s.number);
      }
    }
    return found;
  } catch {
    return [];
  }
}

export async function downloadSurahAudio(
  reciter: Reciter,
  surahNumber: number,
  signal?: AbortSignal
): Promise<boolean> {
  const url = reciter.surahUrl(surahNumber);
  return cacheUrl(QURAN_AUDIO_CACHE, url, signal);
}

export async function deleteReciterSurahAudio(
  reciter: Reciter,
  surahNumber: number
): Promise<boolean> {
  return deleteCachedUrl(QURAN_AUDIO_CACHE, reciter.surahUrl(surahNumber));
}

export async function downloadReciterSurahsBatch(
  reciter: Reciter,
  surahNumbers: number[],
  onProgress?: (done: number, total: number, currentName: string) => void,
  signal?: AbortSignal
): Promise<{ downloaded: number; skipped: number; failed: number }> {
  const existing = new Set(await getCachedSurahsForReciter(reciter));
  const unique = Array.from(new Set(surahNumbers)).filter((n) => n >= 1 && n <= 114);
  const total = unique.length;
  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  let done = 0;

  const queue = [...unique];
  const concurrency = 2;

  const worker = async () => {
    while (queue.length > 0) {
      if (signal?.aborted) return;
      const num = queue.shift();
      if (!num) return;
      const name = SURAHS.find((s) => s.number === num)?.name ?? `Surah ${num}`;

      if (existing.has(num)) {
        skipped++;
        done++;
        onProgress?.(done, total, name);
        continue;
      }

      const ok = await downloadSurahAudio(reciter, num, signal);
      if (ok) downloaded++;
      else failed++;
      done++;
      onProgress?.(done, total, name);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return { downloaded, skipped, failed };
}

/* ==================== VIDEO QUR'AN AYAH AUDIO + TEXT ==================== */

export async function getAllCachedVideoSurahs(folder: string): Promise<Record<number, number>> {
  const cache = await openCacheSafe(QURAN_VIDEO_AYAH_CACHE);
  if (!cache) return {};
  try {
    const keys = await cache.keys();
    const prefix = `https://everyayah.com/data/${folder}/`;
    const counts: Record<number, number> = {};
    for (const req of keys) {
      if (!req.url.startsWith(prefix)) continue;
      const file = req.url.slice(prefix.length);
      const match = /^(\d{3})(\d{3})\.mp3$/i.exec(file);
      if (!match) continue;
      const sNum = Number(match[1]);
      if (sNum >= 1 && sNum <= 114) {
        counts[sNum] = (counts[sNum] ?? 0) + 1;
      }
    }
    return counts;
  } catch {
    return {};
  }
}

export async function downloadVideoSurahOffline(
  folder: string,
  surahNumber: number,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<{ cached: number; total: number; textReady: boolean }> {
  const meta = SURAHS.find((s) => s.number === surahNumber);
  const totalAyahs = meta?.ayahs ?? 0;
  if (totalAyahs === 0) return { cached: 0, total: 0, textReady: false };

  // 1) Cache Arabic + English + Hausa verses in IndexedDB
  let textReady = false;
  try {
    const res = await fetchSurahWithTranslations(surahNumber, { signal });
    textReady = res.verses.length > 0;
  } catch {
    textReady = false;
  }

  // 2) Cache every verse MP3 for this reciter & Surah
  const cache = await openCacheSafe(QURAN_VIDEO_AYAH_CACHE);
  const existingKeys = new Set<string>();
  if (cache) {
    try {
      const keys = await cache.keys();
      for (const k of keys) existingKeys.add(k.url);
    } catch {
      // ignore
    }
  }

  const ayahs = Array.from({ length: totalAyahs }, (_, i) => i + 1);
  let done = 0;
  let cached = 0;
  const queue = [...ayahs];
  const concurrency = 4;

  const worker = async () => {
    while (queue.length > 0) {
      if (signal?.aborted) return;
      const aNum = queue.shift();
      if (!aNum) return;
      const url = getVideoAyahAudioUrl(folder, surahNumber, aNum);
      if (existingKeys.has(url)) {
        cached++;
      } else {
        const ok = await cacheUrl(QURAN_VIDEO_AYAH_CACHE, url, signal);
        if (ok) cached++;
      }
      done++;
      onProgress?.(done, totalAyahs);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return { cached, total: totalAyahs, textReady };
}

export async function downloadVideoSurahsBatch(
  folder: string,
  surahNumbers: number[],
  onProgress?: (
    surahDone: number,
    surahTotal: number,
    currentSurahName: string,
    ayahDone: number,
    ayahTotal: number
  ) => void,
  signal?: AbortSignal
): Promise<{ completedSurahs: number; totalSurahs: number }> {
  const unique = Array.from(new Set(surahNumbers)).filter((n) => n >= 1 && n <= 114);
  let completedSurahs = 0;

  for (let i = 0; i < unique.length; i++) {
    if (signal?.aborted) break;
    const sNum = unique[i];
    const meta = SURAHS.find((s) => s.number === sNum);
    const name = meta?.name ?? `Surah ${sNum}`;
    const totalAyahs = meta?.ayahs ?? 0;

    onProgress?.(i, unique.length, name, 0, totalAyahs);
    const res = await downloadVideoSurahOffline(
      folder,
      sNum,
      (ad, at) => onProgress?.(i, unique.length, name, ad, at),
      signal
    );
    if (res.cached >= res.total && res.total > 0) {
      completedSurahs++;
    }
    onProgress?.(i + 1, unique.length, name, res.total, res.total);
  }

  return { completedSurahs, totalSurahs: unique.length };
}

export async function deleteVideoSurahOffline(
  folder: string,
  surahNumber: number,
  totalAyahs: number
): Promise<void> {
  const cache = await openCacheSafe(QURAN_VIDEO_AYAH_CACHE);
  if (!cache) return;
  for (let a = 1; a <= totalAyahs; a++) {
    try {
      await cache.delete(getVideoAyahAudioUrl(folder, surahNumber, a));
    } catch {
      // ignore
    }
  }
}

/* ==================== AZKAR OFFLINE AUDIO ==================== */

function base64ToBlob(base64: string, mimeType: string): Blob {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'audio/wav' });
}

export async function storeAzkarAudioBase64(
  id: string,
  audioBase64: string,
  mimeType = 'audio/wav'
): Promise<boolean> {
  const cache = await openCacheSafe(AZKAR_AUDIO_CACHE);
  if (!cache || !audioBase64) return false;
  try {
    const blob = base64ToBlob(audioBase64, mimeType);
    if (blob.size < 128) return false;
    const headers = new Headers({
      'Content-Type': mimeType || 'audio/wav',
      'Content-Length': String(blob.size),
      'X-UC-Cached-At': String(Date.now()),
    });
    await cache.put(getAzkarAudioKey(id), new Response(blob, { status: 200, headers }));
    void requestPersistentStorage();
    return true;
  } catch {
    return false;
  }
}

export async function getCachedAzkarAudioUrl(id: string): Promise<string | null> {
  return getCachedBlobUrl(AZKAR_AUDIO_CACHE, getAzkarAudioKey(id));
}

export async function getCachedAzkarIds(): Promise<Set<string>> {
  const cache = await openCacheSafe(AZKAR_AUDIO_CACHE);
  const set = new Set<string>();
  if (!cache) return set;
  try {
    const prefix = 'https://ummah-connect.offline/azkar-audio/';
    const keys = await cache.keys();
    for (const req of keys) {
      if (req.url.startsWith(prefix)) {
        set.add(decodeURIComponent(req.url.slice(prefix.length)));
      }
    }
  } catch {
    // ignore
  }
  return set;
}

export async function fetchAndCacheAzkarItem(
  item: AzkarItem,
  signal?: AbortSignal
): Promise<'cached' | 'downloaded' | 'failed'> {
  const key = getAzkarAudioKey(item.id);
  if (await isUrlCached(AZKAR_AUDIO_CACHE, key)) {
    return 'cached';
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'failed';
  }
  try {
    const res = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: item.arabic,
        style: 'Calm, reverent, clear Arabic daily Azkar recitation',
      }),
      signal,
    });
    if (!res.ok) return 'failed';
    const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
    if (!data.audioBase64) return 'failed';
    const saved = await storeAzkarAudioBase64(
      item.id,
      data.audioBase64,
      data.mimeType || 'audio/wav'
    );
    return saved ? 'downloaded' : 'failed';
  } catch {
    return 'failed';
  }
}

export async function downloadAllAzkarAudio(
  items: AzkarItem[] = AZKAR_ITEMS,
  onProgress?: (done: number, total: number, currentCategory: string) => void,
  signal?: AbortSignal
): Promise<{ downloaded: number; skipped: number; failed: number }> {
  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  let done = 0;
  const total = items.length;
  const queue = [...items];
  const concurrency = 2;

  const worker = async () => {
    while (queue.length > 0) {
      if (signal?.aborted) return;
      const item = queue.shift();
      if (!item) return;
      const status = await fetchAndCacheAzkarItem(item, signal);
      if (status === 'downloaded') downloaded++;
      else if (status === 'cached') skipped++;
      else failed++;
      done++;
      onProgress?.(done, total, item.category);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return { downloaded, skipped, failed };
}

export async function deleteAllAzkarAudio(): Promise<boolean> {
  if (!supportsOfflineCache()) return false;
  try {
    return await caches.delete(AZKAR_AUDIO_CACHE);
  } catch {
    return false;
  }
}

/* ==================== ADHAN OFFLINE AUDIO ==================== */

export async function downloadAzanAudio(url: string, signal?: AbortSignal): Promise<boolean> {
  return cacheUrl(AZAN_AUDIO_CACHE, url, signal);
}

export async function isAzanCached(url: string): Promise<boolean> {
  return isUrlCached(AZAN_AUDIO_CACHE, url);
}

/* ==================== STORAGE SUMMARY ==================== */

export interface OfflineMediaSummary {
  quranAudioCount: number;
  quranAudioBytes: number;
  videoAyahCount: number;
  videoAyahBytes: number;
  azkarAudioCount: number;
  azkarAudioBytes: number;
  azanAudioCount: number;
  azanAudioBytes: number;
}

async function measureCache(name: string): Promise<{ count: number; bytes: number }> {
  const cache = await openCacheSafe(name);
  if (!cache) return { count: 0, bytes: 0 };
  try {
    const keys = await cache.keys();
    let bytes = 0;
    for (const req of keys) {
      const res = await cache.match(req);
      const len = Number(res?.headers.get('content-length') || '0');
      if (Number.isFinite(len) && len > 0) bytes += len;
    }
    return { count: keys.length, bytes };
  } catch {
    return { count: 0, bytes: 0 };
  }
}

export async function getOfflineMediaSummary(): Promise<OfflineMediaSummary> {
  const [audio, video, azkar, azan] = await Promise.all([
    measureCache(QURAN_AUDIO_CACHE),
    measureCache(QURAN_VIDEO_AYAH_CACHE),
    measureCache(AZKAR_AUDIO_CACHE),
    measureCache(AZAN_AUDIO_CACHE),
  ]);
  return {
    quranAudioCount: audio.count,
    quranAudioBytes: audio.bytes,
    videoAyahCount: video.count,
    videoAyahBytes: video.bytes,
    azkarAudioCount: azkar.count,
    azkarAudioBytes: azkar.bytes,
    azanAudioCount: azan.count,
    azanAudioBytes: azan.bytes,
  };
}

export async function clearAllOfflineMedia(): Promise<void> {
  if (!supportsOfflineCache()) return;
  await Promise.all(ALL_MEDIA_CACHES.map((c) => caches.delete(c).catch(() => false)));
}

/**
 * Browser SpeechSynthesis Arabic fallback for offline Azkar recitation
 * when an item has not yet been pre-downloaded.
 */
export function speakArabicOfflineFallback(
  text: string,
  volume = 0.85,
  onEnd?: () => void,
  onError?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ar-SA';
    utter.rate = 0.85;
    utter.volume = Math.max(0.2, Math.min(1, volume));
    const voices = window.speechSynthesis.getVoices();
    const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arVoice) utter.voice = arVoice;
    if (onEnd) utter.onend = onEnd;
    if (onError) utter.onerror = onError;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

/* ==================== GENERIC STREAMING DOWNLOAD WITH PROGRESS ==================== */

export interface StreamDownloadProgress {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  speedBps: number;
}

export async function getCachedAudioUrlSet(): Promise<Set<string>> {
  const cache = await openCacheSafe(QURAN_AUDIO_CACHE);
  const set = new Set<string>();
  if (!cache) return set;
  try {
    const keys = await cache.keys();
    for (const k of keys) set.add(k.url);
  } catch {
    // ignore
  }
  return set;
}

export async function getCachedAudioFileSize(url: string): Promise<number> {
  const cache = await openCacheSafe(QURAN_AUDIO_CACHE);
  if (!cache) return 0;
  try {
    const match = await cache.match(url);
    if (!match) return 0;
    const len = Number(match.headers.get('content-length') || '0');
    return Number.isFinite(len) && len > 0 ? len : 0;
  } catch {
    return 0;
  }
}

/**
 * Downloads an audio URL into QURAN_AUDIO_CACHE while reporting live loaded bytes,
 * total bytes, percentage, and bytes/sec download speed.
 */
export async function downloadAudioWithProgress(
  url: string,
  onProgress?: (p: StreamDownloadProgress) => void,
  signal?: AbortSignal
): Promise<{ ok: boolean; alreadyCached: boolean; totalBytes: number }> {
  if (!supportsOfflineCache() || !url) {
    return { ok: false, alreadyCached: false, totalBytes: 0 };
  }
  const cache = await openCacheSafe(QURAN_AUDIO_CACHE);
  if (!cache) return { ok: false, alreadyCached: false, totalBytes: 0 };

  try {
    const existing = await cache.match(url);
    if (existing) {
      const len = Number(existing.headers.get('content-length') || '0');
      const total = Number.isFinite(len) ? len : 0;
      onProgress?.({ loadedBytes: total, totalBytes: total, percent: 100, speedBps: 0 });
      return { ok: true, alreadyCached: true, totalBytes: total };
    }
  } catch {
    // proceed to network
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, alreadyCached: false, totalBytes: 0 };
  }

  try {
    const res = await fetch(url, { mode: 'cors', signal });
    if (!res.ok || res.status !== 200) {
      return { ok: false, alreadyCached: false, totalBytes: 0 };
    }
    const contentLengthHeader = res.headers.get('content-length');
    const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;
    const contentType = res.headers.get('content-type') || 'audio/mpeg';

    if (!res.body) {
      await cache.put(url, res);
      onProgress?.({ loadedBytes: totalBytes, totalBytes, percent: 100, speedBps: 0 });
      void requestPersistentStorage();
      return { ok: true, alreadyCached: false, totalBytes };
    }

    const reader = res.body.getReader();
    let loadedBytes = 0;
    const startedAt = performance.now();
    let lastReportAt = 0;

    const trackedStream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          if (value) {
            loadedBytes += value.byteLength;
            const now = performance.now();
            if (now - lastReportAt >= 180) {
              lastReportAt = now;
              const elapsedSec = Math.max(0.1, (now - startedAt) / 1000);
              const speedBps = loadedBytes / elapsedSec;
              const percent =
                totalBytes > 0 ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100)) : 50;
              onProgress?.({ loadedBytes, totalBytes, percent, speedBps });
            }
            controller.enqueue(value);
          }
        } catch (err) {
          controller.error(err);
        }
      },
      cancel(reason) {
        return reader.cancel(reason);
      },
    });

    const headers = new Headers();
    headers.set('Content-Type', contentType.includes('audio') ? contentType : 'audio/mpeg');
    if (contentLengthHeader) headers.set('Content-Length', contentLengthHeader);
    headers.set('X-UC-Cached-At', String(Date.now()));

    await cache.put(url, new Response(trackedStream, { status: 200, headers }));
    const elapsedSec = Math.max(0.1, (performance.now() - startedAt) / 1000);
    onProgress?.({
      loadedBytes,
      totalBytes: totalBytes || loadedBytes,
      percent: 100,
      speedBps: loadedBytes / elapsedSec,
    });
    void requestPersistentStorage();
    return { ok: true, alreadyCached: false, totalBytes: totalBytes || loadedBytes };
  } catch {
    return { ok: false, alreadyCached: false, totalBytes: 0 };
  }
}

