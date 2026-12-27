/**
 * Compact, self-contained 4-bit IMA-ADPCM audio codec for UMMAH CONNECT LIVE FM.
 *
 * Why IMA-ADPCM:
 * - Only ~8 KB/sec (16 kHz mono) or ~12 KB/sec (24 kHz mono) — comfortable on 3G/4G/Wi-Fi.
 * - Zero ffmpeg, zero external API keys, zero codec mismatch between Android, iOS, and desktop.
 * - Every encoded chunk embeds its own predictor header so late-joining listeners start
 *   playing live audio immediately within ~1 second with clean audio continuity.
 */

const INDEX_TABLE = new Int8Array([
  -1, -1, -1, -1, 2, 4, 6, 8,
  -1, -1, -1, -1, 2, 4, 6, 8,
]);

const STEP_TABLE = new Int16Array([
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17,
  19, 21, 23, 25, 28, 31, 34, 37, 41, 45,
  50, 55, 60, 66, 73, 80, 88, 97, 107, 118,
  130, 143, 157, 173, 190, 209, 230, 253, 279, 307,
  337, 371, 408, 449, 494, 544, 598, 658, 724, 796,
  876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066,
  2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358,
  5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899,
  15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
]);

/** Header layout (8 bytes):
 *  [0..1] Int16LE  initial predictor sample
 *  [2]    Uint8    initial stepIndex (0..88)
 *  [3]    Uint8    flags (reserved = 0)
 *  [4..5] Uint16LE sampleRate (e.g. 16000 or 24000)
 *  [6..7] Uint16LE sampleCount (number of PCM samples encoded in this chunk)
 */
const HEADER_BYTES = 8;

function clampInt16(n: number): number {
  if (n > 32767) return 32767;
  if (n < -32768) return -32768;
  return n;
}

function clampIndex(idx: number): number {
  if (idx < 0) return 0;
  if (idx > 88) return 88;
  return idx;
}

/**
 * Downsample Float32 mono audio from srcRate to dstRate using averaging box filter
 * (prevents aliasing hiss on voice & Qur'an recitation).
 */
export function resampleToTargetRate(
  input: Float32Array,
  srcRate: number,
  dstRate: number
): Float32Array {
  if (srcRate === dstRate || input.length === 0) return input;
  const ratio = srcRate / dstRate;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = start; j < end; j += 1) sum += input[j];
    out[i] = sum / (end - start);
  }
  return out;
}

/**
 * Encode a mono Float32 PCM buffer into a self-contained IMA-ADPCM packet.
 */
export function encodeAdpcmPacket(samples: Float32Array, sampleRate: number): Uint8Array {
  const count = Math.min(65535, samples.length);
  const dataBytes = Math.ceil(count / 2);
  const packet = new Uint8Array(HEADER_BYTES + dataBytes);
  const view = new DataView(packet.buffer);

  let predictor = count > 0 ? clampInt16(Math.round(Math.max(-1, Math.min(1, samples[0])) * 32767)) : 0;
  let stepIndex = 0;

  view.setInt16(0, predictor, true);
  view.setUint8(2, stepIndex);
  view.setUint8(3, 0);
  view.setUint16(4, Math.min(65535, Math.max(8000, Math.round(sampleRate))), true);
  view.setUint16(6, count, true);

  let outIdx = HEADER_BYTES;
  let lowNibble = true;
  let packedByte = 0;

  for (let i = 0; i < count; i += 1) {
    const pcm = clampInt16(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767));
    const step = STEP_TABLE[stepIndex];
    let diff = pcm - predictor;
    let nibble = 0;

    if (diff < 0) {
      nibble = 8;
      diff = -diff;
    }

    let delta = step >> 3;
    if (diff >= step) {
      nibble |= 4;
      diff -= step;
      delta += step;
    }
    if (diff >= step >> 1) {
      nibble |= 2;
      diff -= step >> 1;
      delta += step >> 1;
    }
    if (diff >= step >> 2) {
      nibble |= 1;
      delta += step >> 2;
    }

    if (nibble & 8) {
      predictor = clampInt16(predictor - delta);
    } else {
      predictor = clampInt16(predictor + delta);
    }

    stepIndex = clampIndex(stepIndex + INDEX_TABLE[nibble]);

    if (lowNibble) {
      packedByte = nibble & 0x0f;
      lowNibble = false;
    } else {
      packet[outIdx++] = packedByte | ((nibble & 0x0f) << 4);
      lowNibble = true;
    }
  }

  if (!lowNibble && outIdx < packet.length) {
    packet[outIdx] = packedByte;
  }

  return packet;
}

/**
 * Decode a self-contained IMA-ADPCM packet back to Float32 PCM + sampleRate.
 */
export function decodeAdpcmPacket(packet: Uint8Array): { samples: Float32Array; sampleRate: number } | null {
  if (packet.byteLength < HEADER_BYTES) return null;
  const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);

  let predictor = view.getInt16(0, true);
  let stepIndex = clampIndex(view.getUint8(2));
  const sampleRate = view.getUint16(4, true);
  const sampleCount = view.getUint16(6, true);

  if (sampleRate < 8000 || sampleRate > 48000 || sampleCount === 0) return null;
  const maxAvailableSamples = (packet.byteLength - HEADER_BYTES) * 2;
  const count = Math.min(sampleCount, maxAvailableSamples);
  const out = new Float32Array(count);

  let byteIdx = HEADER_BYTES;
  let lowNibble = true;
  let currentByte = 0;

  for (let i = 0; i < count; i += 1) {
    let nibble: number;
    if (lowNibble) {
      currentByte = packet[byteIdx++];
      nibble = currentByte & 0x0f;
      lowNibble = false;
    } else {
      nibble = (currentByte >> 4) & 0x0f;
      lowNibble = true;
    }

    const step = STEP_TABLE[stepIndex];
    let delta = step >> 3;
    if (nibble & 4) delta += step;
    if (nibble & 2) delta += step >> 1;
    if (nibble & 1) delta += step >> 2;

    if (nibble & 8) {
      predictor = clampInt16(predictor - delta);
    } else {
      predictor = clampInt16(predictor + delta);
    }

    stepIndex = clampIndex(stepIndex + INDEX_TABLE[nibble]);
    out[i] = predictor / 32768;
  }

  return { samples: out, sampleRate };
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

export function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}
