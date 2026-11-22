/**
 * Procedural PCM WAV sound synthesizer for IPL Auction Simulator broadcast audio cues.
 * Generates self-contained data:audio/wav;base64 URIs loaded directly into Howler.js (Howl)
 * so every sound cue works reliably offline and in hermetic preview environments with zero
 * broken external audio URLs.
 */

export type AuctionCueName =
  | 'bid'
  | 'outbid'
  | 'timerBell'
  | 'timerTick'
  | 'antiSnipe'
  | 'sold'
  | 'unsold';

const SAMPLE_RATE = 22050;

function encodeWavDataUri(samples: Float32Array, sampleRate = SAMPLE_RATE): string {
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

// Deterministic pseudo-random generator for wooden gavel impact transients
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function addGavelKnock(
  buf: Float32Array,
  startSec: number,
  gain: number,
  rng: () => number
) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const durSamples = Math.floor(0.14 * SAMPLE_RATE);
  for (let i = 0; i < durSamples; i++) {
    const idx = startIdx + i;
    if (idx >= buf.length) break;
    const t = i / SAMPLE_RATE;

    // Sharp wooden crack transient + resonant oak block body (175Hz, 345Hz, 690Hz)
    const transientEnv = Math.exp(-t * 115);
    const bodyEnv = Math.exp(-t * 28);
    const noise = (rng() * 2 - 1) * transientEnv * 0.65;
    const wood =
      (Math.sin(2 * Math.PI * 175 * t) * 0.55 +
        Math.sin(2 * Math.PI * 345 * t) * 0.35 +
        Math.sin(2 * Math.PI * 690 * t) * 0.18) *
      bodyEnv;

    buf[idx] += (noise + wood) * gain;
  }
}

function addTone(
  buf: Float32Array,
  startSec: number,
  durationSec: number,
  freqHz: number,
  gain: number,
  decayRate: number,
  harmonics: Array<{ mult: number; amp: number }> = []
) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durationSec * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= buf.length) break;
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.006);
    const env = attack * Math.exp(-t * decayRate);

    let sample = Math.sin(2 * Math.PI * freqHz * t);
    for (const h of harmonics) {
      sample += Math.sin(2 * Math.PI * freqHz * h.mult * t) * h.amp;
    }
    buf[idx] += sample * env * gain;
  }
}

function buildBidWav(): string {
  const buf = new Float32Array(Math.floor(0.22 * SAMPLE_RATE));
  // Bright ascending two-note broadcast bid chime (G5 -> B5)
  addTone(buf, 0.0, 0.12, 783.99, 0.38, 22, [{ mult: 2, amp: 0.25 }]);
  addTone(buf, 0.065, 0.15, 987.77, 0.42, 18, [{ mult: 2, amp: 0.2 }]);
  return encodeWavDataUri(buf);
}

function buildOutbidWav(): string {
  const buf = new Float32Array(Math.floor(0.32 * SAMPLE_RATE));
  // Alert descending double-pulse (F#5 -> D5)
  addTone(buf, 0.0, 0.14, 739.99, 0.4, 16, [{ mult: 1.5, amp: 0.18 }]);
  addTone(buf, 0.11, 0.2, 587.33, 0.42, 14, [{ mult: 2, amp: 0.15 }]);
  return encodeWavDataUri(buf);
}

function buildTimerBellWav(): string {
  const buf = new Float32Array(Math.floor(0.62 * SAMPLE_RATE));
  // Crisp brass broadcast bell when countdown hits 3 seconds
  // Classic bell inharmonic overtones (1x, 2.01x, 2.98x, 4.12x)
  addTone(buf, 0.0, 0.6, 1046.5, 0.44, 6.2, [
    { mult: 2.01, amp: 0.42 },
    { mult: 2.98, amp: 0.22 },
    { mult: 4.12, amp: 0.12 },
  ]);
  // Subtle metallic strike click
  const rng = createRng(9012);
  for (let i = 0; i < Math.floor(0.015 * SAMPLE_RATE); i++) {
    const t = i / SAMPLE_RATE;
    buf[i] += (rng() * 2 - 1) * Math.exp(-t * 220) * 0.25;
  }
  return encodeWavDataUri(buf);
}

function buildTimerTickWav(): string {
  const buf = new Float32Array(Math.floor(0.12 * SAMPLE_RATE));
  // Crisp broadcast countdown pulse for final 2s & 1s
  addTone(buf, 0.0, 0.1, 880, 0.34, 34, [{ mult: 2.0, amp: 0.2 }]);
  return encodeWavDataUri(buf);
}

function buildAntiSnipeWav(): string {
  const buf = new Float32Array(Math.floor(0.3 * SAMPLE_RATE));
  // Rapid upward electric arpeggio (+3s extension)
  addTone(buf, 0.0, 0.1, 659.25, 0.3, 24);
  addTone(buf, 0.06, 0.12, 880.0, 0.32, 22);
  addTone(buf, 0.12, 0.16, 1318.5, 0.35, 16);
  return encodeWavDataUri(buf);
}

function buildSoldGavelWav(): string {
  const buf = new Float32Array(Math.floor(0.95 * SAMPLE_RATE));
  const rng = createRng(4207);

  // Double wooden gavel strike ("Going once, SOLD!")
  addGavelKnock(buf, 0.0, 0.72, rng);
  addGavelKnock(buf, 0.17, 0.92, rng);

  // Celebratory broadcast gold chord shimmer (C5 - E5 - G5 - C6)
  addTone(buf, 0.28, 0.62, 523.25, 0.22, 4.5, [{ mult: 2, amp: 0.18 }]);
  addTone(buf, 0.31, 0.6, 659.25, 0.22, 4.8, [{ mult: 2, amp: 0.15 }]);
  addTone(buf, 0.34, 0.58, 783.99, 0.24, 5.0, [{ mult: 2, amp: 0.15 }]);
  addTone(buf, 0.38, 0.55, 1046.5, 0.2, 5.2);

  return encodeWavDataUri(buf);
}

function buildUnsoldWav(): string {
  const buf = new Float32Array(Math.floor(0.42 * SAMPLE_RATE));
  const rng = createRng(1337);
  // Single muted gavel knock + low descending pass tone
  addGavelKnock(buf, 0.0, 0.5, rng);
  addTone(buf, 0.08, 0.24, 329.63, 0.28, 12);
  addTone(buf, 0.19, 0.22, 246.94, 0.28, 11);
  return encodeWavDataUri(buf);
}

let cachedSources: Record<AuctionCueName, string> | null = null;

export function getAuctionSoundSources(): Record<AuctionCueName, string> {
  if (!cachedSources) {
    cachedSources = {
      bid: buildBidWav(),
      outbid: buildOutbidWav(),
      timerBell: buildTimerBellWav(),
      timerTick: buildTimerTickWav(),
      antiSnipe: buildAntiSnipeWav(),
      sold: buildSoldGavelWav(),
      unsold: buildUnsoldWav(),
    };
  }
  return cachedSources;
}
