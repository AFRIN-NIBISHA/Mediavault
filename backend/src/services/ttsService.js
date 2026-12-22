import crypto from 'crypto';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const NEURAL_VOICES = {
  'en-IN': 'en-IN-NeerjaNeural',
  'ta-IN': 'ta-IN-PallaviNeural',
  'hi-IN': 'hi-IN-SwaraNeural',
  'ml-IN': 'ml-IN-SobhanaNeural',
  'te-IN': 'te-IN-ShrutiNeural',
  'fr-FR': 'fr-FR-DeniseNeural',
  'de-DE': 'de-DE-KatjaNeural',
  'es-ES': 'es-ES-ElviraNeural'
};

const SHORT_LANG_TO_LOCALE = {
  en: 'en-IN', eng: 'en-IN', 'en-in': 'en-IN', 'en-us': 'en-IN',
  ta: 'ta-IN', tam: 'ta-IN', 'ta-in': 'ta-IN',
  hi: 'hi-IN', hin: 'hi-IN', 'hi-in': 'hi-IN',
  ml: 'ml-IN', mal: 'ml-IN', 'ml-in': 'ml-IN',
  te: 'te-IN', tel: 'te-IN', 'te-in': 'te-IN',
  fr: 'fr-FR', fra: 'fr-FR', 'fr-fr': 'fr-FR',
  de: 'de-DE', deu: 'de-DE', 'de-de': 'de-DE',
  es: 'es-ES', spa: 'es-ES', 'es-es': 'es-ES'
};

const GOOGLE_TTS_LANG = {
  'en-IN': 'en-IN',
  'ta-IN': 'ta',
  'hi-IN': 'hi',
  'ml-IN': 'ml',
  'te-IN': 'te',
  'fr-FR': 'fr',
  'de-DE': 'de',
  'es-ES': 'es'
};

export function normalizeSpeedOption(speed = 'relaxed') {
  const s = String(speed || 'relaxed').toLowerCase().trim();
  if (s === 'slow' || s === '0.75') {
    return { id: 'slow', label: 'Slow & Clear', edgeRate: '-25%', sapiRate: -4, tempo: 0.78 };
  }
  if (s === 'normal' || s === 'natural' || s === '1' || s === '1.0') {
    return { id: 'normal', label: 'Natural', edgeRate: '-5%', sapiRate: -1, tempo: 1.0 };
  }
  if (s === 'fast' || s === '1.2' || s === '1.25') {
    return { id: 'fast', label: 'Fast', edgeRate: '+12%', sapiRate: 1, tempo: 1.18 };
  }
  // Default: calm, unhurried, easy-to-follow pace
  return { id: 'relaxed', label: 'Relaxed', edgeRate: '-15%', sapiRate: -2, tempo: 0.88 };
}

const MAX_CACHE_ENTRIES = 40;
const MAX_TTS_CHARS = 2500;
const audioCache = new Map();

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function cleanTextForSpeech(text = '') {
  return String(text || '')
    .replace(/\*\*|\*/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/\s*\/\s*/g, ' or ')
    .replace(/[—–]/g, ', ')
    .replace(/\n+/g, '. ')
    .replace(/[•●▪▸]/g, '. ')
    .replace(/([!?:;,])\s*\./g, '$1')
    .replace(/\)\s*:\s*\./g, '): ')
    .replace(/\.\s*\./g, '.')
    .replace(/,\s*\./g, '.')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TTS_CHARS);
}

function detectCharScript(ch) {
  const code = ch.codePointAt(0);
  if (code >= 0x0B80 && code <= 0x0BFF) return 'ta-IN';
  if (code >= 0x0900 && code <= 0x097F) return 'hi-IN';
  if (code >= 0x0D00 && code <= 0x0D7F) return 'ml-IN';
  if (code >= 0x0C00 && code <= 0x0C7F) return 'te-IN';
  if ((code >= 0x0041 && code <= 0x005A) || (code >= 0x0061 && code <= 0x007A)) return 'en-IN';
  return null;
}

export function splitTextByLanguage(cleanText, preferredLang = 'en-IN') {
  const defaultLang = NEURAL_VOICES[preferredLang] ? preferredLang : 'en-IN';
  const raw = [];
  let currentLang = null;
  let buf = '';

  for (const ch of cleanText) {
    const script = detectCharScript(ch);
    if (script && currentLang && script !== currentLang) {
      // Push trailing '(' or '[' onto the next segment instead of splitting oddly
      let left = buf;
      let carry = '';
      const trailingOpen = left.match(/([([{\s]+)$/);
      if (trailingOpen) {
        carry = trailingOpen[1];
        left = left.slice(0, -carry.length);
      }
      if (left.trim()) raw.push({ lang: currentLang, text: left.trim() });
      buf = carry.trimStart() + ch;
      currentLang = script;
    } else {
      if (script && !currentLang) currentLang = script;
      buf += ch;
    }
  }
  if (buf.trim()) {
    raw.push({ lang: currentLang || defaultLang, text: buf.trim() });
  }

  return raw
    .map((seg) => ({ lang: seg.lang, text: seg.text.trim() }))
    .filter((seg) => /[\p{L}\p{N}]/u.test(seg.text));
}

function chunkForFallback(text, maxLen = 170) {
  if (text.length <= maxLen) return [text];
  const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
  const chunks = [];
  let current = '';
  for (const part of parts) {
    const s = part.trim();
    if (!s) continue;
    if ((current + ' ' + s).trim().length <= maxLen) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        const words = s.split(/\s+/);
        let line = '';
        for (const w of words) {
          if ((line + ' ' + w).trim().length <= maxLen) {
            line = (line + ' ' + w).trim();
          } else {
            if (line) chunks.push(line);
            line = w;
          }
        }
        current = line;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function synthesizeSegmentEdge(text, lang, rateOverride = null) {
  const voice = NEURAL_VOICES[lang] || NEURAL_VOICES['en-IN'];
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 10000,
    synthesisTimeoutMs: 25000
  });
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXml(text), {
      rate: rateOverride || (lang === 'en-IN' ? '-8%' : '-10%'),
      pitch: '+0Hz'
    });
    const chunks = [];
    await new Promise((resolve, reject) => {
      audioStream.on('data', (chunk) => chunks.push(chunk));
      audioStream.on('end', resolve);
      audioStream.on('error', reject);
    });
    const buf = Buffer.concat(chunks);
    if (!buf.length) throw new Error(`Empty audio buffer from ${voice}`);
    return buf;
  } finally {
    try { tts.close(); } catch {}
  }
}

async function synthesizeSegmentGoogle(text, lang) {
  const tl = GOOGLE_TTS_LANG[lang] || 'en-IN';
  const chunks = chunkForFallback(text, 170);
  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${tl}&client=tw-ob`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
      });
      if (!res.ok) throw new Error(`Google TTS HTTP ${res.status}`);
      buffers.push(Buffer.from(await res.arrayBuffer()));
    } finally {
      clearTimeout(timer);
    }
  }
  return Buffer.concat(buffers);
}

/**
 * Synthesizes crystal-clear multi-language speech as a single MP3 buffer.
 * Primary: Microsoft Edge Neural Voices (en-IN-Neerja, ta-IN-Pallavi, hi-IN-Swara, ml-IN-Sobhana, te-IN-Shruti)
 * Fallback: Google Translate TTS
 */
export async function synthesizeSpeech(text, preferredLang = 'en-IN') {
  const clean = cleanTextForSpeech(text);
  if (!clean) {
    const err = new Error('No speakable text provided.');
    err.statusCode = 400;
    throw err;
  }

  const cacheKey = crypto
    .createHash('sha1')
    .update(`${preferredLang}::${clean}`)
    .digest('hex');

  if (audioCache.has(cacheKey)) {
    const hit = audioCache.get(cacheKey);
    // Refresh LRU order
    audioCache.delete(cacheKey);
    audioCache.set(cacheKey, hit);
    return hit;
  }

  const segments = splitTextByLanguage(clean, preferredLang);
  if (!segments.length) {
    const err = new Error('No readable text found for speech.');
    err.statusCode = 400;
    throw err;
  }

  // Synthesize all segments in parallel with bounded concurrency (Edge neural voices)
  const audioBuffers = new Array(segments.length);
  const usedVoices = new Set();

  // Group indices to run up to 4 segments concurrently for snappy latency
  const concurrency = 4;
  let nextIdx = 0;
  const worker = async () => {
    while (nextIdx < segments.length) {
      const i = nextIdx++;
      const seg = segments[i];
      try {
        audioBuffers[i] = await synthesizeSegmentEdge(seg.text, seg.lang);
        usedVoices.add(NEURAL_VOICES[seg.lang] || NEURAL_VOICES['en-IN']);
      } catch (edgeErr) {
        console.warn(`Edge TTS failed for ${seg.lang}:`, edgeErr.message);
        audioBuffers[i] = await synthesizeSegmentGoogle(seg.text, seg.lang);
        usedVoices.add(`google-${GOOGLE_TTS_LANG[seg.lang] || 'en-IN'}`);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, segments.length) }, worker));

  const finalBuffer = Buffer.concat(audioBuffers.filter(Boolean));
  if (!finalBuffer.length) {
    throw new Error('Failed to generate neural speech audio.');
  }

  const result = {
    buffer: finalBuffer,
    contentType: 'audio/mpeg',
    voices: Array.from(usedVoices),
    segments: segments.length
  };

  // Store in small LRU cache
  audioCache.set(cacheKey, result);
  if (audioCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    audioCache.delete(oldestKey);
  }

  return result;
}

/**
 * Synthesizes long-form narration (up to 10,000 chars) with Microsoft Edge Neural TTS,
 * preserving natural pauses and honoring the chosen speaking speed.
 */
export async function synthesizeLongNarration(text, options = {}) {
  const { language = 'en', speed = 'relaxed' } = options;
  const speedCfg = normalizeSpeedOption(speed);
  const locale = SHORT_LANG_TO_LOCALE[String(language || 'en').toLowerCase()] || 'en-IN';
  const safeText = String(text || '').trim().slice(0, 10000);
  if (!safeText) {
    throw new Error('No speakable text provided.');
  }

  // Chunk into natural ~550-character sentence blocks for reliable streaming & calm cadence
  const chunks = chunkForFallback(safeText, 550);
  if (!chunks.length) {
    throw new Error('No readable text found for narration.');
  }

  const audioBuffers = new Array(chunks.length);
  const concurrency = 3;
  let nextIdx = 0;

  const worker = async () => {
    while (nextIdx < chunks.length) {
      const i = nextIdx++;
      audioBuffers[i] = await synthesizeSegmentEdge(chunks[i], locale, speedCfg.edgeRate);
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, chunks.length) }, worker));

  const finalBuffer = Buffer.concat(audioBuffers.filter(Boolean));
  if (!finalBuffer.length) {
    throw new Error('Edge Neural TTS returned an empty narration buffer.');
  }

  return {
    buffer: finalBuffer,
    voice: NEURAL_VOICES[locale] || NEURAL_VOICES['en-IN'],
    locale,
    speed: speedCfg.id,
    chunks: chunks.length
  };
}
