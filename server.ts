import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { registerFacebookLiveRoutes, type VerifiedUser } from './server/fbLiveRoutes.ts';
import { registerPaystackWebhookRoutes } from './server/paystackWebhookRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// Required behind Nginx TLS proxy so SameSite=None; Secure cookies persist properly
app.set('trust proxy', 1);
const jsonParser = express.json({ limit: '15mb' });
app.use((req, res, next) => {
  if (
    req.path === '/api/fb-live/webhook' ||
    req.path === '/api/webhooks/paystack' ||
    (req.path.startsWith('/api/fb-live/stream/') && req.path.endsWith('/chunk'))
  ) {
    next();
    return;
  }
  jsonParser(req, res, next);
});

// Shared Gemini clients (server-side only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function hasApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ummah-connect' });
});

// ASK THE UMMAH AI — Structured Islamic Research Q&A
app.post('/api/ai/ask', async (req, res) => {
  try {
    if (!hasApiKey()) {
      res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      return;
    }
    const { question, language = 'en', topic = 'general', history = [] } = req.body ?? {};
    if (!question || typeof question !== 'string' || question.trim().length < 2) {
      res.status(400).json({ error: 'Please enter a valid Islamic question.' });
      return;
    }

    const langLabel =
      language === 'ha' ? 'Hausa' : language === 'ar' ? 'Arabic' : 'English';
    const topicHint =
      topic === 'inheritance'
        ? 'Focus especially on Ilm al-Faraid (Islamic inheritance law), Surah An-Nisa 4:11, 4:12, and 4:176, Hijab, Awl, Radd, and differences among the recognized madhhabs.'
        : topic === 'zakat'
          ? 'Focus especially on Zakat eligibility, Nisab (gold 85g / silver 595g), Hawl, 2.5% cash/trade rules, agricultural ushr/half-ushr, livestock thresholds, and debt rules.'
          : 'Provide balanced, authentic, reference-grounded Islamic guidance.';

    const priorContext = Array.isArray(history)
      ? history
          .slice(-4)
          .map((h: { question?: string; ruling?: string }) =>
            `Previous Q: ${String(h?.question ?? '').slice(0, 300)}\nPrevious A summary: ${String(h?.ruling ?? '').slice(0, 400)}`
          )
          .join('\n\n')
      : '';

    const systemInstruction = `You are "Ask the Ummah AI", a careful Islamic research assistant for UMMAH CONNECT.
Respond in ${langLabel}. Arabic script must ALWAYS be preserved accurately for Qur'anic verses and Hadith quotes.
${topicHint}

Strict authenticity rules:
1. Prioritize the Noble Qur'an, Sahih al-Bukhari, Sahih Muslim, Sunan Abu Dawud, Jami' at-Tirmidhi, Sunan an-Nasa'i, Sunan Ibn Majah, and recognized Ijma' and Madhhab works.
2. NEVER fabricate Qur'anic verses, Surah:Ayah numbers, Hadith text, Hadith numbers, or claims of Ijma'. If unsure of an exact Hadith number, state the collection and note that the exact numbering should be verified rather than inventing a number.
3. Clearly distinguish authentic (Sahih/Hasan), weak (Da'if), or disputed matters.
4. Present legitimate scholarly differences fairly across the four recognized Sunni madhhabs (Maliki — widely practiced in Nigeria — Hanafi, Shafi'i, Hanbali) where relevant.
5. Never issue an authoritative Fatwa or claim to replace qualified Islamic scholars; explicitly advise consulting a qualified local scholar for personal, legal, or complex rulings.
6. Return strictly valid JSON matching the requested schema.`;

    const promptText = priorContext
      ? `${priorContext}\n\nCurrent Question: ${question.trim()}`
      : question.trim();

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptText,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            question: { type: 'string' },
            ruling: { type: 'string', description: 'Clear Islamic ruling or explanation in the selected language.' },
            quranEvidence: {
              type: 'object',
              properties: {
                arabic: { type: 'string' },
                translation: { type: 'string' },
                reference: { type: 'string' },
              },
              required: ['arabic', 'translation', 'reference'],
            },
            hadithEvidence: {
              type: 'object',
              properties: {
                arabic: { type: 'string' },
                translation: { type: 'string' },
                collection: { type: 'string' },
                reference: { type: 'string' },
                grading: { type: 'string' },
              },
              required: ['arabic', 'translation', 'collection', 'reference', 'grading'],
            },
            ijma: { type: 'string', description: 'Established scholarly consensus if applicable and verifiable, otherwise note none or not established.' },
            scholarlyOpinions: { type: 'string', description: 'Fair summary of recognized madhhab positions where differences exist.' },
            conclusion: { type: 'string', description: 'Concise summary including reminder to consult a qualified scholar when needed.' },
            needsScholarConsultation: { type: 'boolean' },
          },
          required: ['question', 'ruling', 'quranEvidence', 'hadithEvidence', 'ijma', 'scholarlyOpinions', 'conclusion', 'needsScholarConsultation'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'No response generated by the Islamic research model.' });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json({ result: parsed });
  } catch (err) {
    console.error('[/api/ai/ask] error:', err);
    const message = err instanceof Error ? err.message : 'Unable to process Islamic AI request.';
    res.status(500).json({ error: message });
  }
});

// AI QUR'AN RECITATION CORRECTION
app.post('/api/ai/recitation-analyze', async (req, res) => {
  try {
    if (!hasApiKey()) {
      res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      return;
    }

    const {
      expectedArabic,
      surahName = '',
      ayahNumber = 1,
      language = 'en',
      audioBase64,
      mimeType = 'audio/webm',
      recitedText,
    } = req.body ?? {};

    if (!expectedArabic || typeof expectedArabic !== 'string') {
      res.status(400).json({ error: 'Expected Qur\'anic Arabic verse text is required.' });
      return;
    }

    let transcription = typeof recitedText === 'string' ? recitedText.trim() : '';

    if (audioBase64 && typeof audioBase64 === 'string') {
      const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
      const transResult = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: cleanBase64,
            mime_type: typeof mimeType === 'string' ? mimeType : 'audio/webm',
          },
          {
            type: 'text',
            text: `Transcribe this Arabic Qur'an recitation verbatim (${surahName} ${ayahNumber}). Output only Arabic words.`,
          },
        ],
        store: false,
      });
      transcription = transResult.output_text?.trim() || transcription;
    }

    if (!transcription) {
      res.status(400).json({ error: 'No recitation audio or Arabic text was detected. Please recite clearly closer to the microphone and try again.' });
      return;
    }

    const langLabel = language === 'ha' ? 'Hausa' : language === 'ar' ? 'Arabic' : 'English';
    const expectedWords = expectedArabic.trim().split(/\s+/).filter(Boolean);

    const comparisonPrompt = `Compare Arabic recitation vs expected Uthmani verse (${surahName} ${ayahNumber}).
Expected (${expectedWords.length}): ${JSON.stringify(expectedWords)}
Recited: ${transcription}

Return JSON with status per expected word: "correct", "attention" (harakat/Tajweed/ASR uncertainty), or "mistake" (substitution/omission/order). Include addedWords, confidence ("high"|"medium"|"low"), and concise feedback in ${langLabel}. Distinguish definite errors from acoustic uncertainty; remind learner to verify with a qualified Qur'an teacher.`;

    const analysis = await ai.interactions.create({
      model: 'gemini-helium',
      input: comparisonPrompt,
      system_instruction: 'Careful Qur\'an recitation feedback assistant. Be concise, honest about ASR uncertainty, and encourage verification with a qualified teacher. Return strictly valid JSON.',
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            transcription: { type: 'string' },
            score: { type: 'number', description: 'Estimated accuracy score 0 to 100' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            summary: { type: 'string' },
            teacherNotice: { type: 'string' },
            addedWords: { type: 'array', items: { type: 'string' } },
            words: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  expected: { type: 'string' },
                  heard: { type: 'string' },
                  status: { type: 'string', enum: ['correct', 'attention', 'mistake'] },
                  errorType: { type: 'string', description: 'none, substitution, missing, order, harakat, madd, ghunnah, qalqalah, or pronunciation' },
                  pronunciationTip: { type: 'string' },
                  explanation: { type: 'string' },
                },
                required: ['expected', 'heard', 'status', 'errorType', 'pronunciationTip', 'explanation'],
              },
            },
          },
          required: ['transcription', 'score', 'confidence', 'summary', 'teacherNotice', 'addedWords', 'words'],
        },
      },
    });

    const raw = analysis.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Recitation comparison returned no result.' });
      return;
    }

    res.json({ result: JSON.parse(raw) });
  } catch (err) {
    console.error('[/api/ai/recitation-analyze] error:', err);
    const message = err instanceof Error ? err.message : 'Unable to analyze recitation.';
    res.status(500).json({ error: message });
  }
});

// TTS Pronunciation Helper for Arabic words & explanations
app.post('/api/ai/tts', async (req, res) => {
  try {
    if (!hasApiKey()) {
      res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      return;
    }
    const { text, style = 'Clear, slow, measured Arabic pronunciation teacher' } = req.body ?? {};
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      res.status(400).json({ error: 'Text is required for audio pronunciation.' });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: text.trim().slice(0, 600),
          annotations: [{ type: 'speech_metadata', style }],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ language: 'ar-EG', voice: 'Charon' }],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'TTS did not return audio data.' });
      return;
    }

    res.json({ audioBase64: audio.data, mimeType: 'audio/wav' });
  } catch (err) {
    console.error('[/api/ai/tts] error:', err);
    const message = err instanceof Error ? err.message : 'Unable to synthesize speech.';
    res.status(500).json({ error: message });
  }
});

// Live gold & silver price reference endpoint for Zakat calculator (Nigerian Naira & USD reference)
app.get('/api/zakat/metals', (_req, res) => {
  // Transparent reference spot benchmarks (users can always override with local dealer prices in NGN/USD)
  res.json({
    updatedAt: new Date().toISOString(),
    source: 'Configurable reference benchmark (override with local jeweler spot price)',
    USD: { goldPerGram: 95.0, silverPerGram: 1.12 },
    NGN: { goldPerGram: 152000, silverPerGram: 1800 },
    GBP: { goldPerGram: 75.0, silverPerGram: 0.89 },
    EUR: { goldPerGram: 88.0, silverPerGram: 1.04 },
    SAR: { goldPerGram: 356.0, silverPerGram: 4.2 },
  });
});

// ============================================================
// UMMAH CONNECT LIVE FM — Secure Streaming Config & Token API
// ============================================================

const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedFirebaseCerts: Record<string, string> = {};
let cachedCertsExpiry = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < cachedCertsExpiry && Object.keys(cachedFirebaseCerts).length > 0) {
    return cachedFirebaseCerts;
  }
  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Unable to retrieve Firebase verification certificates.');
  }
  const data = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(3600, Number(maxAgeMatch[1])) : 1800;
  cachedFirebaseCerts = data;
  cachedCertsExpiry = now + maxAgeSec * 1000;
  return data;
}

interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

function decodeBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Malformed token.');
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm.');
  }
  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Signing certificate not found.');
  }
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = decodeBase64Url(sigB64);
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid token signature.');
  }
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) throw new Error('Invalid token audience.');
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Invalid token issuer.');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Invalid token subject.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Token issued-at invalid.');
  }
  return {
    uid: payload.sub,
    email: payload.email,
    emailVerified: Boolean(payload.email_verified),
    name: payload.name,
  };
}

// Lightweight sliding-window rate limiter for token minting
const fmRateBuckets = new Map<string, number[]>();
function checkFmRateLimit(ip: string, maxPerMin = 30): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const arr = (fmRateBuckets.get(ip) ?? []).filter((t) => t > windowStart);
  if (arr.length >= maxPerMin) {
    fmRateBuckets.set(ip, arr);
    return false;
  }
  arr.push(now);
  fmRateBuckets.set(ip, arr);
  if (fmRateBuckets.size > 500) {
    for (const [k, v] of fmRateBuckets) {
      if (v.length === 0 || v[v.length - 1] < windowStart) fmRateBuckets.delete(k);
    }
  }
  return true;
}

// ============================================================
// FREE CLOUD LIVE AUDIO RELAY (Zero-Config SFU-Style Fan-Out)
// ============================================================
// Replaces external paid LiveKit servers: a single broadcaster upload feeds
// unlimited concurrent listeners over standard HTTPS with instant long-poll
// wake-ups, bounded ring buffering, and automatic cleanup.

interface RelayChunk {
  seq: number;
  ts: number;
  data: string; // base64 IMA-ADPCM packet
}

interface RelayListener {
  name: string;
  lastSeen: number;
}

interface RelayRoom {
  roomName: string;
  hostUid: string;
  hostName: string;
  sampleRate: number;
  lastSeq: number;
  chunks: RelayChunk[];
  listeners: Map<string, RelayListener>;
  waiters: Set<() => void>;
  createdAt: number;
  lastChunkAt: number;
  ended: boolean;
  endedAt?: number;
}

const RELAY_MAX_ROOMS = 40;
const RELAY_MAX_CHUNKS = 28; // ~21 seconds of rolling live audio
const RELAY_LISTENER_TTL_MS = 16_000;
const RELAY_ROOM_IDLE_TTL_MS = 95_000;
const RELAY_ENDED_TTL_MS = 60_000;
const RELAY_ROOM_RE = /^fm_[a-zA-Z0-9_-]{3,80}$/;

const relayRooms = new Map<string, RelayRoom>();

function pruneRelayRoomListeners(room: RelayRoom, now = Date.now()) {
  for (const [id, info] of room.listeners) {
    if (now - info.lastSeen > RELAY_LISTENER_TTL_MS) {
      room.listeners.delete(id);
    }
  }
}

function wakeRelayWaiters(room: RelayRoom) {
  if (room.waiters.size === 0) return;
  const list = Array.from(room.waiters);
  room.waiters.clear();
  for (const fn of list) {
    try {
      fn();
    } catch {
      // ignore
    }
  }
}

function cleanupStaleRelayRooms() {
  const now = Date.now();
  for (const [name, room] of relayRooms) {
    pruneRelayRoomListeners(room, now);
    const expiredEnded = room.ended && room.endedAt && now - room.endedAt > RELAY_ENDED_TTL_MS;
    const expiredIdle = !room.ended && now - room.lastChunkAt > RELAY_ROOM_IDLE_TTL_MS;
    if (expiredEnded || expiredIdle) {
      room.ended = true;
      wakeRelayWaiters(room);
      relayRooms.delete(name);
    }
  }
}

setInterval(cleanupStaleRelayRooms, 20_000).unref();

function getClientIp(req: express.Request): string {
  return (
    String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'unknown')
      .split(',')[0]
      .trim() || 'unknown'
  );
}

async function requireVerifiedBroadcaster(req: express.Request, res: express.Response): Promise<VerifiedFirebaseToken | null> {
  const authHeader = String(req.headers.authorization ?? '');
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sign-in is required to broadcast live.' });
    return null;
  }
  try {
    const verified = await verifyFirebaseIdToken(authHeader.slice(7).trim());
    if (!verified.emailVerified) {
      res.status(403).json({ error: 'Verified email is required before broadcasting live.' });
      return null;
    }
    return verified;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid auth token.';
    res.status(401).json({ error: msg });
    return null;
  }
}

// Public non-secret FM streaming capability check
app.get('/api/fm/config', (_req, res) => {
  cleanupStaleRelayRooms();
  const activeCount = Array.from(relayRooms.values()).filter((r) => !r.ended).length;
  res.json({
    cloudRelayEnabled: true,
    transportDefault: 'cloud_relay',
    storageBucketConfigured: Boolean(firebaseConfig.storageBucket),
    defaultBitrateKbps: 64,
    maxAudioBitrateKbps: 96,
    lowBandwidthBitrateKbps: 64,
    activeRoomsCount: activeCount,
    serverTime: new Date().toISOString(),
  });
});

// Broadcaster opens a new Free Cloud Live Relay channel
app.post('/api/fm/relay/:roomName/open', async (req, res) => {
  if (!checkFmRateLimit(`open:${getClientIp(req)}`, 30)) {
    res.status(429).json({ error: 'Too many broadcast open requests. Please wait a moment.' });
    return;
  }
  const roomName = String(req.params.roomName ?? '');
  if (!RELAY_ROOM_RE.test(roomName)) {
    res.status(400).json({ error: 'Invalid broadcast room identifier.' });
    return;
  }

  const verified = await requireVerifiedBroadcaster(req, res);
  if (!verified) return;

  cleanupStaleRelayRooms();
  const existing = relayRooms.get(roomName);
  if (existing && !existing.ended && existing.hostUid !== verified.uid) {
    res.status(403).json({ error: 'This broadcast room is already owned by another broadcaster.' });
    return;
  }
  if (!existing && relayRooms.size >= RELAY_MAX_ROOMS) {
    res.status(503).json({ error: 'Relay capacity reached. Please retry shortly.' });
    return;
  }

  const rawRate = Number(req.body?.sampleRate);
  const sampleRate = rawRate === 24000 ? 24000 : 16000;
  const hostName =
    typeof req.body?.hostName === 'string' && req.body.hostName.trim()
      ? req.body.hostName.trim().slice(0, 80)
      : (verified.name || 'Broadcaster').slice(0, 80);

  const now = Date.now();
  const room: RelayRoom = {
    roomName,
    hostUid: verified.uid,
    hostName,
    sampleRate,
    lastSeq: 0,
    chunks: [],
    listeners: new Map(),
    waiters: new Set(),
    createdAt: now,
    lastChunkAt: now,
    ended: false,
  };
  relayRooms.set(roomName, room);

  res.json({
    ok: true,
    roomName,
    sampleRate,
    transport: 'cloud_relay',
  });
});

// Broadcaster pushes a self-contained IMA-ADPCM audio chunk (~750ms)
app.post('/api/fm/relay/:roomName/push', async (req, res) => {
  const roomName = String(req.params.roomName ?? '');
  if (!RELAY_ROOM_RE.test(roomName)) {
    res.status(400).json({ error: 'Invalid broadcast room identifier.' });
    return;
  }

  const verified = await requireVerifiedBroadcaster(req, res);
  if (!verified) return;

  const room = relayRooms.get(roomName);
  if (!room || room.ended) {
    res.status(404).json({ error: 'Broadcast relay room is not active.' });
    return;
  }
  if (room.hostUid !== verified.uid) {
    res.status(403).json({ error: 'You do not own this broadcast relay room.' });
    return;
  }

  const data = typeof req.body?.data === 'string' ? req.body.data : '';
  if (!data || data.length > 180_000) {
    res.status(400).json({ error: 'Audio chunk missing or exceeds maximum size.' });
    return;
  }

  const now = Date.now();
  const nextSeq = room.lastSeq + 1;
  room.lastSeq = nextSeq;
  room.lastChunkAt = now;
  room.chunks.push({ seq: nextSeq, ts: now, data });
  if (room.chunks.length > RELAY_MAX_CHUNKS) {
    room.chunks.splice(0, room.chunks.length - RELAY_MAX_CHUNKS);
  }

  if (typeof req.body?.sampleRate === 'number' && (req.body.sampleRate === 16000 || req.body.sampleRate === 24000)) {
    room.sampleRate = req.body.sampleRate;
  }

  pruneRelayRoomListeners(room, now);
  wakeRelayWaiters(room);

  const listeners = Array.from(room.listeners.entries())
    .slice(0, 100)
    .map(([uid, info]) => ({ uid, name: info.name, status: 'connected' }));

  res.json({
    ok: true,
    seq: nextSeq,
    listenerCount: room.listeners.size,
    listeners,
  });
});

// Public listener long-poll stream pull (works for both signed-in and guest listeners!)
app.get('/api/fm/relay/:roomName/pull', (req, res) => {
  const roomName = String(req.params.roomName ?? '');
  if (!RELAY_ROOM_RE.test(roomName)) {
    res.status(400).json({ error: 'Invalid broadcast room identifier.' });
    return;
  }

  const room = relayRooms.get(roomName);
  if (!room) {
    res.json({ ended: true, seq: 0, sampleRate: 16000, listenerCount: 0, chunks: [] });
    return;
  }

  const now = Date.now();
  const listenerIdRaw = typeof req.query.lid === 'string' ? req.query.lid : '';
  const listenerId = listenerIdRaw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const listenerName =
    typeof req.query.name === 'string' && req.query.name.trim()
      ? req.query.name.trim().slice(0, 60)
      : 'Listener';

  if (listenerId) {
    room.listeners.set(listenerId, { name: listenerName, lastSeen: now });
  }
  pruneRelayRoomListeners(room, now);

  const sinceRaw = Number(req.query.since);
  const isInitialJoin = !Number.isFinite(sinceRaw) || sinceRaw < 0;
  const since = isInitialJoin ? Math.max(0, room.lastSeq - 2) : Math.floor(sinceRaw);
  const waitMs = Math.max(0, Math.min(4500, Number(req.query.wait) || 3500));

  const sendReply = () => {
    if (res.headersSent) return;
    pruneRelayRoomListeners(room, Date.now());
    const freshChunks = room.chunks.filter((c) => c.seq > since);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ended: room.ended,
      seq: room.lastSeq,
      sampleRate: room.sampleRate,
      listenerCount: room.listeners.size,
      chunks: freshChunks,
    });
  };

  if (room.ended || room.chunks.some((c) => c.seq > since) || waitMs === 0) {
    sendReply();
    return;
  }

  let settled = false;
  const onWake = () => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    room.waiters.delete(onWake);
    sendReply();
  };

  const timer = setTimeout(onWake, waitMs);
  room.waiters.add(onWake);

  req.on('close', () => {
    if (!settled) {
      settled = true;
      clearTimeout(timer);
      room.waiters.delete(onWake);
    }
  });
});

// Listener voluntarily leaves so live count updates quickly
app.post('/api/fm/relay/:roomName/leave', (req, res) => {
  const roomName = String(req.params.roomName ?? '');
  const room = relayRooms.get(roomName);
  const listenerId = typeof req.body?.lid === 'string'
    ? req.body.lid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)
    : '';
  if (room && listenerId) {
    room.listeners.delete(listenerId);
  }
  res.json({ ok: true });
});

// Broadcaster closes the relay room when ending the broadcast
app.post('/api/fm/relay/:roomName/close', async (req, res) => {
  const roomName = String(req.params.roomName ?? '');
  if (!RELAY_ROOM_RE.test(roomName)) {
    res.status(400).json({ error: 'Invalid broadcast room identifier.' });
    return;
  }
  const verified = await requireVerifiedBroadcaster(req, res);
  if (!verified) return;

  const room = relayRooms.get(roomName);
  if (room && room.hostUid === verified.uid) {
    room.ended = true;
    room.endedAt = Date.now();
    wakeRelayWaiters(room);
  }
  res.json({ ok: true });
});

// ============================================================
// UMMAH CONNECT – FACEBOOK LIVE STREAMING STUDIO ROUTES
// ============================================================
async function verifyFbLiveUser(
  req: express.Request,
  res: express.Response,
  requireVerified = true,
): Promise<VerifiedUser | null> {
  const authHeader = String(req.headers.authorization ?? '');
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to your UMMAH CONNECT account first.' });
    return null;
  }
  try {
    const verified = await verifyFirebaseIdToken(authHeader.slice(7).trim());
    if (requireVerified && !verified.emailVerified) {
      res.status(403).json({ error: 'Please verify your email address before performing this action.' });
      return null;
    }
    return verified;
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : 'Invalid auth token.' });
    return null;
  }
}

registerFacebookLiveRoutes(app, verifyFbLiveUser);
registerPaystackWebhookRoutes(app);

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  const isBuiltServer = path.basename(__dirname) === 'dist';
  const isProd = process.env.NODE_ENV === 'production' || isBuiltServer;

  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    // Prevent Vite 8's dev client from opening a failing ws://...:24678 HMR socket
    // in proxied environments where HMR is intentionally disabled, while preserving CSS injection.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url) {
  return url;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const staticRoot = isBuiltServer ? __dirname : path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(staticRoot, 'index.html');

    app.use(
      '/assets',
      express.static(path.join(staticRoot, 'assets'), {
        maxAge: '1y',
        immutable: true,
        fallthrough: true,
      })
    );
    app.use('/assets', (_req, res) => {
      res.status(404).type('text/plain').send('Asset not found');
    });

    app.use(
      express.static(staticRoot, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );

    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API route not found' });
    });

    app.get('*', (_req, res) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(500).type('text/plain').send('Production build missing index.html. Run npm run build.');
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(indexHtmlPath);
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`UMMAH CONNECT server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
