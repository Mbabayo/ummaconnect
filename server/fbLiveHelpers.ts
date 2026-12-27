import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';

// ============================================================
// UMMAH CONNECT – FACEBOOK LIVE SERVER-SIDE HELPERS
// ============================================================
// Provides:
// 1. CSRF-safe OAuth 2.0 state/nonce binding & exact-origin checks
// 2. AES-256-GCM encrypted server-side credential vault (no raw tokens/keys in client or Firestore)
// 3. Strict RTMPS destination allowlist (SSRF & command-injection protection)
// 4. Multi-destination FFmpeg RTMPS live relay manager (parallel fan-out, shell: false)

export const FB_STATE_COOKIE_NAME = 'uc_fb_oauth_state_nonce';
export const FB_SESSION_COOKIE_NAME = 'uc_fb_oauth_session';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const MAX_ACTIVE_STREAMS = 10;
const MAX_STREAM_DURATION_MS = 4 * 60 * 60 * 1000;
const STREAM_IDLE_TIMEOUT_MS = 60 * 1000;
const VIEWER_TTL_MS = 20 * 1000;
const HLS_ROOT = path.resolve('/tmp', 'uc-fb-hls');

export const ALLOWED_RTMPS_HOST_SUFFIXES = [
  'facebook.com',
  'fbcdn.net',
  'restream.io',
  'castr.io',
  'streamshark.io',
  'live-video.net',
];

export type FbProviderMode = 'meta_oauth' | 'direct_rtmps' | 'restream' | 'castr' | 'streamshark';

interface PendingStateEntry {
  nonceHash: string;
  ownerUid: string;
  provider: FbProviderMode;
  expiresAt: number;
}

interface EncryptedBlob {
  iv: string;
  tag: string;
  ct: string;
}

export interface StoredOAuthAccount {
  ownerUid: string;
  provider: FbProviderMode;
  accountId: string;
  accountName: string;
  profilePhotoUrl?: string;
  accessToken: string;
  refreshToken?: string;
  grantedScopes: string[];
  connectedAt: string;
  expiresAt?: string;
}

export interface StoredPageSecret {
  pageId: string;
  ownerUid: string;
  connectionType: FbProviderMode;
  fbPageId?: string;
  pageName: string;
  pageUsername?: string;
  pageCategory?: string;
  photoUrl?: string;
  rtmpsUrl: string; // e.g., rtmps://live-api-s.facebook.com:443/rtmp/
  streamKey?: string; // for direct_rtmps
  pageAccessToken?: string; // for meta_oauth
  keyMask: string;
  lastConnectedAt: string;
}

interface VaultFileShape {
  oauthAccounts: Record<string, EncryptedBlob>;
  pageSecrets: Record<string, EncryptedBlob>;
}

const globalStore = globalThis as typeof globalThis & {
  __ucFbPendingStates?: Map<string, PendingStateEntry>;
  __ucFbVaultKey?: Buffer;
  __ucFbActiveStreams?: Map<string, ActiveStreamSession>;
};

const pendingStates: Map<string, PendingStateEntry> =
  globalStore.__ucFbPendingStates ?? (globalStore.__ucFbPendingStates = new Map<string, PendingStateEntry>());
const activeStreams: Map<string, ActiveStreamSession> =
  globalStore.__ucFbActiveStreams ?? (globalStore.__ucFbActiveStreams = new Map<string, ActiveStreamSession>());

const VAULT_PATH = path.resolve(process.cwd(), '.fb-live-vault.json');

function getVaultKey(): Buffer {
  if (globalStore.__ucFbVaultKey) return globalStore.__ucFbVaultKey;
  const envKey = process.env['FB_TOKEN_ENCRYPTION_KEY'];
  if (envKey && envKey.trim().length > 0) {
    globalStore.__ucFbVaultKey = crypto.createHash('sha256').update(envKey.trim(), 'utf8').digest();
  } else {
    // Ephemeral strong random key when env var is not yet configured
    globalStore.__ucFbVaultKey = crypto.randomBytes(32);
  }
  return globalStore.__ucFbVaultKey;
}

export function isPersistentVaultKeyConfigured(): boolean {
  return Boolean(process.env['FB_TOKEN_ENCRYPTION_KEY'] && process.env['FB_TOKEN_ENCRYPTION_KEY']!.trim().length > 0);
}

function encryptJson(value: unknown): EncryptedBlob {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(value), 'utf8');
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: ct.toString('base64'),
  };
}

function decryptJson<T>(blob: EncryptedBlob): T | null {
  try {
    const key = getVaultKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(blob.ct, 'base64')),
      decipher.final(),
    ]);
    return JSON.parse(plain.toString('utf8')) as T;
  } catch {
    return null;
  }
}

function loadVault(): VaultFileShape {
  try {
    if (!fs.existsSync(VAULT_PATH)) {
      return { oauthAccounts: {}, pageSecrets: {} };
    }
    const raw = JSON.parse(fs.readFileSync(VAULT_PATH, 'utf8')) as Partial<VaultFileShape>;
    return {
      oauthAccounts: raw.oauthAccounts && typeof raw.oauthAccounts === 'object' ? raw.oauthAccounts : {},
      pageSecrets: raw.pageSecrets && typeof raw.pageSecrets === 'object' ? raw.pageSecrets : {},
    };
  } catch {
    return { oauthAccounts: {}, pageSecrets: {} };
  }
}

function saveVault(vault: VaultFileShape): void {
  try {
    fs.writeFileSync(VAULT_PATH, JSON.stringify(vault), { encoding: 'utf8', mode: 0o600 });
  } catch (err) {
    console.error('[fb-live] Unable to persist encrypted vault:', err);
  }
}

export function saveOAuthAccount(account: StoredOAuthAccount): void {
  const vault = loadVault();
  vault.oauthAccounts[account.ownerUid] = encryptJson(account);
  saveVault(vault);
}

export function getOAuthAccount(ownerUid: string): StoredOAuthAccount | null {
  const vault = loadVault();
  const blob = vault.oauthAccounts[ownerUid];
  if (!blob) return null;
  return decryptJson<StoredOAuthAccount>(blob);
}

export function deleteOAuthAccount(ownerUid: string): void {
  const vault = loadVault();
  delete vault.oauthAccounts[ownerUid];
  saveVault(vault);
}

export function savePageSecret(secret: StoredPageSecret): void {
  const vault = loadVault();
  vault.pageSecrets[secret.pageId] = encryptJson(secret);
  saveVault(vault);
}

export function getPageSecret(pageId: string): StoredPageSecret | null {
  const vault = loadVault();
  const blob = vault.pageSecrets[pageId];
  if (!blob) return null;
  return decryptJson<StoredPageSecret>(blob);
}

export function listPageSecretsForOwner(ownerUid: string): StoredPageSecret[] {
  const vault = loadVault();
  const out: StoredPageSecret[] = [];
  for (const blob of Object.values(vault.pageSecrets)) {
    const dec = decryptJson<StoredPageSecret>(blob);
    if (dec && dec.ownerUid === ownerUid) {
      out.push(dec);
    }
  }
  return out;
}

export function deletePageSecret(pageId: string, ownerUid: string): boolean {
  const vault = loadVault();
  const blob = vault.pageSecrets[pageId];
  if (!blob) return false;
  const dec = decryptJson<StoredPageSecret>(blob);
  if (dec && dec.ownerUid !== ownerUid) return false;
  delete vault.pageSecrets[pageId];
  saveVault(vault);
  return true;
}

export function listAllConnectedPageSecrets(): StoredPageSecret[] {
  const vault = loadVault();
  const out: StoredPageSecret[] = [];
  for (const blob of Object.values(vault.pageSecrets)) {
    const dec = decryptJson<StoredPageSecret>(blob);
    if (dec) {
      out.push(dec);
    }
  }
  return out;
}

export function maskStreamKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.length <= 4) return '••••';
  return `••••••••${trimmed.slice(-4)}`;
}

// ============================================================
// Cookie, Origin & OAuth State Helpers
// ============================================================

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(ownerUid: string, provider: FbProviderMode): { state: string; nonce: string } {
  const now = Date.now();
  for (const [k, v] of pendingStates.entries()) {
    if (v.expiresAt <= now) pendingStates.delete(k);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldest = pendingStates.keys().next().value;
    if (!oldest) break;
    pendingStates.delete(oldest);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    ownerUid,
    provider,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): { ownerUid: string; provider: FbProviderMode } | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return null;
  return { ownerUid: entry.ownerUid, provider: entry.provider };
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'FB_OAUTH_AUTH_SUCCESS' }
    : { type: 'FB_OAUTH_AUTH_ERROR', error: (errorMessage || 'Authentication failed').slice(0, 240) };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Facebook account connected successfully. This window will close automatically.'
    : 'Connection could not be completed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>UMMAH CONNECT — Account Connection</title></head>
  <body style="font-family:system-ui,sans-serif;background:#043D20;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;">
    <div>
      <h2 style="margin:0 0 8px;color:#FACC15;">UMMAH CONNECT</h2>
      <p style="margin:0;font-size:14px;opacity:0.9;">${statusText}</p>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

// ============================================================
// Strict RTMPS URL Validation (SSRF & Shell-Injection Guard)
// ============================================================

export function validateRtmpsUrl(rawUrl: string): { ok: true; normalizedUrl: string; host: string } | { ok: false; error: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 300) {
    return { ok: false, error: 'Please provide a valid RTMPS server URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid RTMPS URL format.' };
  }
  if (parsed.protocol !== 'rtmps:' && parsed.protocol !== 'rtmp:') {
    return { ok: false, error: 'Only rtmps:// or rtmp:// streaming URLs are permitted.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Credentials must not be embedded in the server URL.' };
  }
  const host = parsed.hostname.toLowerCase();
  // Reject IP literals and localhost
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
    host.includes(':')
  ) {
    return { ok: false, error: 'Private or IP-literal streaming hosts are not allowed.' };
  }
  const allowed = ALLOWED_RTMPS_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
  if (!allowed) {
    return {
      ok: false,
      error: `Host "${host}" is not on the approved live-streaming host list (Facebook Live, Restream, Castr, StreamShark).`,
    };
  }
  const normalizedUrl = trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
  return { ok: true, normalizedUrl, host };
}

export function isValidStreamKey(key: string): boolean {
  const trimmed = String(key || '').trim();
  return trimmed.length >= 6 && trimmed.length <= 256 && /^[a-zA-Z0-9_\-?=&#.:]+$/.test(trimmed);
}

// ============================================================
// FFmpeg Availability Check
// ============================================================

export function isFfmpegAvailable(): boolean {
  return fs.existsSync('/usr/bin/ffmpeg') || fs.existsSync('/usr/local/bin/ffmpeg');
}

function getFfmpegBinary(): string {
  if (fs.existsSync('/usr/bin/ffmpeg')) return '/usr/bin/ffmpeg';
  return 'ffmpeg';
}

// ============================================================
// Multi-Destination Live FFmpeg Relay Manager
// ============================================================

interface RelayTargetProcess {
  pageId: string;
  pageName: string;
  proc: ChildProcessWithoutNullStreams;
  status: 'starting' | 'live' | 'error' | 'ended';
  lastError?: string;
  stderrBuffer: string[];
}

export interface ActiveStreamSession {
  sessionId: string;
  ownerUid: string;
  ownerName: string;
  title: string;
  description: string;
  pageNames: string[];
  isPublic: boolean;
  fbVideoUrl?: string;
  quality: '360p' | '480p' | '720p' | '1080p';
  orientation: 'landscape' | 'portrait';
  targetBitrateKbps: number;
  targets: RelayTargetProcess[];
  hlsTarget?: RelayTargetProcess;
  hlsDir?: string;
  viewers: Map<string, number>;
  startedAt: number;
  lastChunkAt: number;
  bytesReceived: number;
  chunksReceived: number;
  status: 'live' | 'reconnecting' | 'ended' | 'error';
  lastError?: string;
  recentBitrateSamples: { ts: number; bytes: number }[];
  secretRedactions: string[];
}

function sanitizeStderr(raw: string, redactions: string[]): string {
  let clean = raw.replace(/\s+/g, ' ').trim();
  for (const secret of redactions) {
    if (secret && secret.length >= 4) {
      clean = clean.split(secret).join('***');
    }
  }
  return clean.slice(-260);
}

function qualityToVideoArgs(quality: '360p' | '480p' | '720p' | '1080p'): { bitrate: string; maxrate: string; bufsize: string; targetKbps: number } {
  switch (quality) {
    case '360p':
      return { bitrate: '900k', maxrate: '1100k', bufsize: '1800k', targetKbps: 900 };
    case '480p':
      return { bitrate: '1500k', maxrate: '1800k', bufsize: '3000k', targetKbps: 1500 };
    case '1080p':
      return { bitrate: '4500k', maxrate: '5200k', bufsize: '9000k', targetKbps: 4500 };
    case '720p':
    default:
      return { bitrate: '2800k', maxrate: '3400k', bufsize: '5600k', targetKbps: 2800 };
  }
}

export function startFfmpegRelaySession(params: {
  sessionId: string;
  ownerUid: string;
  ownerName?: string;
  title: string;
  description?: string;
  isPublic?: boolean;
  fbVideoUrl?: string;
  quality: '360p' | '480p' | '720p' | '1080p';
  orientation: 'landscape' | 'portrait';
  destinations: { pageId: string; pageName: string; fullRtmpsUrl: string; secretToRedact: string }[];
}): { ok: true; session: ActiveStreamSession } | { ok: false; error: string } {
  cleanupStaleStreamSessions();

  if (activeStreams.size >= MAX_ACTIVE_STREAMS) {
    return { ok: false, error: 'Maximum concurrent live broadcasts reached on this server. Please retry shortly.' };
  }
  if (!isFfmpegAvailable()) {
    return { ok: false, error: 'Server video encoder (FFmpeg) is not available.' };
  }
  if (params.destinations.length === 0) {
    return { ok: false, error: 'No authorized broadcast destinations were provided.' };
  }

  // Stop any existing session with same ID belonging to same user
  const prev = activeStreams.get(params.sessionId);
  if (prev) {
    if (prev.ownerUid !== params.ownerUid) {
      return { ok: false, error: 'Session ID collision.' };
    }
    stopFfmpegRelaySession(params.sessionId, params.ownerUid);
  }

  const q = qualityToVideoArgs(params.quality);
  const redactions = params.destinations.map((d) => d.secretToRedact).filter(Boolean);
  const targets: RelayTargetProcess[] = [];

  for (const dest of params.destinations) {
    const args = [
      '-loglevel', 'warning',
      '-fflags', '+genpts',
      '-thread_queue_size', '1024',
      '-i', 'pipe:0',
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-c:v', 'libx264',
      '-profile:v', 'main',
      '-level', '4.0',
      '-preset', 'veryfast',
      '-tune', 'zerolatency',
      '-pix_fmt', 'yuv420p',
      '-vsync', 'cfr',
      '-r', '30',
      '-b:v', q.bitrate,
      '-maxrate', q.maxrate,
      '-bufsize', q.bufsize,
      '-g', '60',
      '-keyint_min', '60',
      '-sc_threshold', '0',
      '-max_muxing_queue_size', '1024',
      '-af', 'aresample=async=1',
      '-c:a', 'aac',
      '-profile:a', 'aac_low',
      '-b:a', '128k',
      '-ar', '44100',
      '-ac', '2',
      '-flvflags', 'no_duration_filesize',
      '-f', 'flv',
      dest.fullRtmpsUrl.trim(),
    ];

    const proc = spawn(getFfmpegBinary(), args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false,
    });

    const target: RelayTargetProcess = {
      pageId: dest.pageId,
      pageName: dest.pageName,
      proc,
      status: 'starting',
      stderrBuffer: [],
    };

    const formatRelayError = (): string => {
      const joined = target.stderrBuffer.join(' | ');
      if (/Error writing trailer.*End of file|Stream ends prematurely|Input\/output error/i.test(joined)) {
        return `Facebook closed the stream (${joined.slice(-180)}). This usually means the Stream Key expired, was already used once, or Live Producer wasn't open with a Persistent Stream Key.`;
      }
      return joined.slice(-320);
    };

    proc.stderr.on('data', (buf: Buffer) => {
      const msg = sanitizeStderr(buf.toString('utf8'), redactions);
      if (msg) {
        target.stderrBuffer.push(msg);
        while (target.stderrBuffer.join(' | ').length > 520 && target.stderrBuffer.length > 1) {
          target.stderrBuffer.shift();
        }
        target.lastError = formatRelayError();
      }
    });

    proc.on('error', (err) => {
      target.status = 'error';
      target.stderrBuffer.push(sanitizeStderr(err.message, redactions));
      target.lastError = formatRelayError();
    });

    proc.on('close', (code) => {
      if (target.status !== 'ended') {
        target.status = code === 0 ? 'ended' : 'error';
        if (code !== 0 && !target.lastError) {
          target.lastError = `Stream encoder exited with code ${code}. Verify your Facebook Page Stream Key is active.`;
        }
      }
    });

    proc.stdin.on('error', () => {
      // Prevent EPIPE crash when target disconnects early
    });

    targets.push(target);
  }

  // Spawn local HLS viewer packager so guests & in-app viewers can watch live directly inside UMMAH CONNECT
  let hlsTarget: RelayTargetProcess | undefined;
  let hlsDir: string | undefined;
  const isPublic = params.isPublic !== false;
  if (isPublic) {
    try {
      hlsDir = path.join(HLS_ROOT, params.sessionId);
      fs.mkdirSync(hlsDir, { recursive: true });
      const playlistPath = path.join(hlsDir, 'index.m3u8');
      const segmentPattern = path.join(hlsDir, 'seg_%d.ts');
      const hlsArgs = [
        '-loglevel', 'warning',
        '-fflags', '+genpts',
        '-thread_queue_size', '1024',
        '-i', 'pipe:0',
        '-map', '0:v:0',
        '-map', '0:a:0?',
        '-c:v', 'libx264',
        '-profile:v', 'main',
        '-level', '4.0',
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-pix_fmt', 'yuv420p',
        '-vsync', 'cfr',
        '-r', '30',
        '-b:v', params.quality === '1080p' ? '2200k' : q.bitrate,
        '-maxrate', params.quality === '1080p' ? '2600k' : q.maxrate,
        '-bufsize', params.quality === '1080p' ? '4400k' : q.bufsize,
        '-g', '60',
        '-keyint_min', '60',
        '-sc_threshold', '0',
        '-max_muxing_queue_size', '1024',
        '-af', 'aresample=async=1',
        '-c:a', 'aac',
        '-profile:a', 'aac_low',
        '-b:a', '96k',
        '-ar', '44100',
        '-ac', '2',
        '-f', 'hls',
        '-hls_time', '2',
        '-hls_list_size', '6',
        '-hls_flags', 'delete_segments+append_list+omit_endlist',
        '-hls_segment_filename', segmentPattern,
        playlistPath,
      ];
      const hlsProc = spawn(getFfmpegBinary(), hlsArgs, {
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: false,
      });
      hlsTarget = {
        pageId: '_in_app_hls',
        pageName: 'In-App Live Viewers',
        proc: hlsProc,
        status: 'starting',
        stderrBuffer: [],
      };
      hlsProc.stdin.on('error', () => {});
      hlsProc.on('error', () => {
        if (hlsTarget) hlsTarget.status = 'error';
      });
      hlsProc.on('close', () => {
        if (hlsTarget && hlsTarget.status !== 'ended') hlsTarget.status = 'ended';
      });
    } catch {
      hlsTarget = undefined;
      hlsDir = undefined;
    }
  }

  const now = Date.now();
  const session: ActiveStreamSession = {
    sessionId: params.sessionId,
    ownerUid: params.ownerUid,
    ownerName: (params.ownerName || 'Broadcaster').slice(0, 100),
    title: params.title,
    description: (params.description || '').slice(0, 600),
    pageNames: params.destinations.map((d) => d.pageName).slice(0, 5),
    isPublic,
    fbVideoUrl: params.fbVideoUrl,
    quality: params.quality,
    orientation: params.orientation,
    targetBitrateKbps: q.targetKbps,
    targets,
    hlsTarget,
    hlsDir,
    viewers: new Map<string, number>(),
    startedAt: now,
    lastChunkAt: now,
    bytesReceived: 0,
    chunksReceived: 0,
    status: 'live',
    recentBitrateSamples: [],
    secretRedactions: redactions,
  };

  activeStreams.set(params.sessionId, session);
  return { ok: true, session };
}

export function pushChunkToRelaySession(
  sessionId: string,
  ownerUid: string,
  chunk: Buffer,
): { ok: true; aliveTargets: number; bitrateKbps: number } | { ok: false; status: number; error: string } {
  const session = activeStreams.get(sessionId);
  if (!session || session.status === 'ended') {
    return { ok: false, status: 404, error: 'Live streaming session not found or already ended.' };
  }
  if (session.ownerUid !== ownerUid) {
    return { ok: false, status: 403, error: 'Not authorized to publish to this streaming session.' };
  }

  const now = Date.now();
  session.lastChunkAt = now;
  session.bytesReceived += chunk.length;
  session.chunksReceived += 1;
  session.recentBitrateSamples.push({ ts: now, bytes: chunk.length });
  const windowStart = now - 5000;
  session.recentBitrateSamples = session.recentBitrateSamples.filter((s) => s.ts >= windowStart);

  // Feed local in-app HLS viewer packager (non-blocking, independent of FB RTMPS errors)
  if (session.hlsTarget && session.hlsTarget.status !== 'error' && session.hlsTarget.status !== 'ended') {
    const hp = session.hlsTarget.proc;
    if (hp.stdin.writable && !hp.killed && hp.exitCode === null) {
      try {
        hp.stdin.write(chunk);
        if (session.hlsTarget.status === 'starting' && session.chunksReceived >= 2) {
          session.hlsTarget.status = 'live';
        }
      } catch {
        session.hlsTarget.status = 'error';
      }
    }
  }

  let aliveTargets = 0;
  for (const t of session.targets) {
    if (t.status === 'error' || t.status === 'ended') continue;
    if (t.proc.stdin.writable && !t.proc.killed && t.proc.exitCode === null) {
      try {
        t.proc.stdin.write(chunk);
        if (t.status === 'starting' && session.chunksReceived >= 2) t.status = 'live';
        aliveTargets += 1;
      } catch {
        t.status = 'error';
      }
    } else if (t.proc.exitCode !== null) {
      t.status = 'error';
    }
  }

  const hlsAlive = Boolean(session.hlsTarget && session.hlsTarget.status !== 'error' && session.hlsTarget.status !== 'ended');
  if (aliveTargets === 0 && !hlsAlive) {
    const firstErr = session.targets.find((t) => t.lastError)?.lastError;
    session.status = 'error';
    session.lastError = firstErr || 'All destination RTMPS connections closed.';
    return { ok: false, status: 502, error: session.lastError };
  }

  const bytesInWindow = session.recentBitrateSamples.reduce((acc, s) => acc + s.bytes, 0);
  const windowSec = Math.max(1, (now - (session.recentBitrateSamples[0]?.ts ?? now - 1000)) / 1000);
  const bitrateKbps = Math.round((bytesInWindow * 8) / (windowSec * 1000));

  return { ok: true, aliveTargets, bitrateKbps };
}

export function getRelaySessionHealth(sessionId: string, ownerUid: string, isAdmin = false) {
  const session = activeStreams.get(sessionId);
  if (!session) return null;
  if (session.ownerUid !== ownerUid && !isAdmin) return null;

  const now = Date.now();
  const uptimeSeconds = Math.max(0, Math.floor((now - session.startedAt) / 1000));
  const windowStart = now - 5000;
  const recent = session.recentBitrateSamples.filter((s) => s.ts >= windowStart);
  const bytesInWindow = recent.reduce((acc, s) => acc + s.bytes, 0);
  const bitrateKbps = recent.length > 0 ? Math.round((bytesInWindow * 8) / (5 * 1000)) : 0;

  return {
    sessionId: session.sessionId,
    status: session.status,
    quality: session.quality,
    orientation: session.orientation,
    uptimeSeconds,
    bytesReceived: session.bytesReceived,
    chunksReceived: session.chunksReceived,
    bitrateKbps,
    targetBitrateKbps: session.targetBitrateKbps,
    lastError: session.lastError || null,
    targets: session.targets.map((t) => ({
      pageId: t.pageId,
      pageName: t.pageName,
      status: t.status,
      lastError: t.lastError || null,
    })),
  };
}

export function stopFfmpegRelaySession(sessionId: string, ownerUid: string, isAdmin = false): boolean {
  const session = activeStreams.get(sessionId);
  if (!session) return false;
  if (session.ownerUid !== ownerUid && !isAdmin) return false;

  session.status = 'ended';
  const allTargets = session.hlsTarget ? [...session.targets, session.hlsTarget] : session.targets;
  for (const t of allTargets) {
    t.status = 'ended';
    try {
      if (t.proc.stdin.writable) t.proc.stdin.end();
    } catch {
      // ignore
    }
    setTimeout(() => {
      try {
        if (!t.proc.killed) t.proc.kill('SIGTERM');
      } catch {
        // ignore
      }
    }, 1500).unref();
  }
  if (session.hlsDir) {
    const dirToClean = session.hlsDir;
    setTimeout(() => {
      try {
        fs.rmSync(dirToClean, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }, 3000).unref();
  }
  activeStreams.delete(sessionId);
  return true;
}

function pruneAndCountViewers(session: ActiveStreamSession): number {
  const cutoff = Date.now() - VIEWER_TTL_MS;
  for (const [vid, ts] of session.viewers.entries()) {
    if (ts < cutoff) session.viewers.delete(vid);
  }
  return session.viewers.size;
}

export function listPublicLiveBroadcasts() {
  cleanupStaleStreamSessions();
  const now = Date.now();
  return Array.from(activeStreams.values())
    .filter((s) => s.isPublic && s.status !== 'ended' && s.status !== 'error')
    .map((s) => {
      const playlistPath = s.hlsDir ? path.join(s.hlsDir, 'index.m3u8') : null;
      const hlsReady = Boolean(playlistPath && fs.existsSync(playlistPath));
      return {
        sessionId: s.sessionId,
        title: s.title,
        description: s.description,
        ownerName: s.ownerName,
        pageNames: s.pageNames,
        orientation: s.orientation,
        quality: s.quality,
        uptimeSeconds: Math.max(0, Math.floor((now - s.startedAt) / 1000)),
        viewerCount: pruneAndCountViewers(s),
        fbVideoUrl: s.fbVideoUrl || null,
        hlsReady,
        status: s.status,
      };
    });
}

export function recordPublicViewerHeartbeat(sessionId: string, viewerId: string): number | null {
  const session = activeStreams.get(sessionId);
  if (!session || !session.isPublic || session.status === 'ended') return null;
  if (viewerId && viewerId.length <= 80 && /^[a-zA-Z0-9_-]+$/.test(viewerId)) {
    session.viewers.set(viewerId, Date.now());
  }
  return pruneAndCountViewers(session);
}

export function resolvePublicHlsFile(sessionId: string, filename: string): string | null {
  const session = activeStreams.get(sessionId);
  if (!session || !session.isPublic || !session.hlsDir || session.status === 'ended') return null;
  if (filename !== 'index.m3u8' && !/^seg_\d{1,6}\.ts$/.test(filename)) return null;
  const base = path.resolve(session.hlsDir);
  const full = path.resolve(base, filename);
  if (!full.startsWith(`${base}${path.sep}`)) return null;
  if (!fs.existsSync(full)) return null;
  return full;
}

export function listActiveStreamSummariesForAdmin() {
  cleanupStaleStreamSessions();
  const now = Date.now();
  return Array.from(activeStreams.values()).map((s) => ({
    sessionId: s.sessionId,
    ownerUid: s.ownerUid,
    title: s.title,
    quality: s.quality,
    orientation: s.orientation,
    status: s.status,
    uptimeSeconds: Math.max(0, Math.floor((now - s.startedAt) / 1000)),
    bytesReceived: s.bytesReceived,
    destinationCount: s.targets.length,
    targets: s.targets.map((t) => ({ pageName: t.pageName, status: t.status })),
  }));
}

export function cleanupStaleStreamSessions(): void {
  const now = Date.now();
  for (const [id, session] of activeStreams.entries()) {
    const idleTooLong = now - session.lastChunkAt > STREAM_IDLE_TIMEOUT_MS;
    const tooLong = now - session.startedAt > MAX_STREAM_DURATION_MS;
    if (idleTooLong || tooLong) {
      stopFfmpegRelaySession(id, session.ownerUid, true);
    }
  }
}

setInterval(cleanupStaleStreamSessions, 25_000).unref();
