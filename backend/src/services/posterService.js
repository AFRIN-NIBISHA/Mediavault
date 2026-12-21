import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';

const POSTER_THEMES = {
  // === DARK PROFESSIONAL THEMES ===
  techDark: {
    name: 'Tech Midnight Dark',
    mode: 'dark',
    pairTheme: 'techLight',
    bgStart: '#050b18',
    bgMid: '#0b1730',
    bgEnd: '#091124',
    accent: '#38bdf8',
    accentSecondary: '#818cf8',
    accentBright: '#e0f2fe',
    badgeBg: 'rgba(56, 189, 248, 0.12)',
    badgeBorder: 'rgba(56, 189, 248, 0.55)',
    badgeText: '#bae6fd',
    titleColor: '#ffffff',
    subtitleColor: '#cbd5e1',
    ctaBg: '#38bdf8',
    ctaText: '#051226',
    cardBg: 'rgba(15, 29, 58, 0.56)',
    cardBorder: 'rgba(56, 189, 248, 0.34)',
    frameColor: 'rgba(56, 189, 248, 0.48)',
    gridColor: 'rgba(56, 189, 248, 0.08)',
    pillBg: 'rgba(129, 140, 248, 0.14)',
    pillBorder: 'rgba(129, 140, 248, 0.38)',
    pillText: '#e0e7ff',
    decoration: 'tech',
    fontStyle: 'sans'
  },
  obsidian: {
    name: 'Obsidian Executive Dark',
    mode: 'dark',
    pairTheme: 'minimal',
    bgStart: '#090914',
    bgMid: '#181033',
    bgEnd: '#0d0c1d',
    accent: '#a78bfa',
    accentSecondary: '#38bdf8',
    accentBright: '#ede9fe',
    badgeBg: 'rgba(167, 139, 250, 0.14)',
    badgeBorder: 'rgba(167, 139, 250, 0.55)',
    badgeText: '#ddd6fe',
    titleColor: '#ffffff',
    subtitleColor: '#cbd5e1',
    ctaBg: '#8b5cf6',
    ctaText: '#ffffff',
    cardBg: 'rgba(20, 16, 42, 0.55)',
    cardBorder: 'rgba(167, 139, 250, 0.34)',
    frameColor: 'rgba(167, 139, 250, 0.46)',
    gridColor: 'rgba(167, 139, 250, 0.07)',
    pillBg: 'rgba(167, 139, 250, 0.13)',
    pillBorder: 'rgba(167, 139, 250, 0.35)',
    pillText: '#ede9fe',
    decoration: 'tech',
    fontStyle: 'sans'
  },
  royal: {
    name: 'Royal Navy & Gold',
    mode: 'dark',
    pairTheme: 'minimal',
    bgStart: '#060e21',
    bgMid: '#0e1d3f',
    bgEnd: '#071124',
    accent: '#e8c166',
    accentSecondary: '#f5d98e',
    accentBright: '#fef0c3',
    badgeBg: 'rgba(232, 193, 102, 0.13)',
    badgeBorder: 'rgba(232, 193, 102, 0.6)',
    badgeText: '#fde8a8',
    titleColor: '#fffdf7',
    subtitleColor: '#d7e1f2',
    ctaBg: '#e8c166',
    ctaText: '#0a142d',
    cardBg: 'rgba(10, 19, 40, 0.56)',
    cardBorder: 'rgba(232, 193, 102, 0.38)',
    frameColor: 'rgba(232, 193, 102, 0.52)',
    gridColor: 'rgba(232, 193, 102, 0.06)',
    pillBg: 'rgba(232, 193, 102, 0.12)',
    pillBorder: 'rgba(232, 193, 102, 0.36)',
    pillText: '#fef0c3',
    decoration: 'editorial',
    fontStyle: 'serif'
  },
  christmas: {
    name: 'Festive Crimson & Gold',
    mode: 'dark',
    pairTheme: 'christmasLight',
    bgStart: '#3d0712',
    bgMid: '#680f1b',
    bgEnd: '#192920',
    accent: '#e6c16d',
    accentSecondary: '#f8e3a8',
    accentBright: '#f8e3a8',
    badgeBg: 'rgba(230, 193, 109, 0.14)',
    badgeBorder: 'rgba(230, 193, 109, 0.65)',
    badgeText: '#f8e3a8',
    titleColor: '#fffaf0',
    subtitleColor: '#f1e5d1',
    ctaBg: '#e6c16d',
    ctaText: '#2b070e',
    cardBg: 'rgba(20, 8, 12, 0.46)',
    cardBorder: 'rgba(230, 193, 109, 0.42)',
    frameColor: 'rgba(230, 193, 109, 0.56)',
    gridColor: 'rgba(230, 193, 109, 0.05)',
    pillBg: 'rgba(230, 193, 109, 0.14)',
    pillBorder: 'rgba(230, 193, 109, 0.38)',
    pillText: '#f8e3a8',
    decoration: 'christmas',
    fontStyle: 'serif'
  },
  crimson: {
    name: 'Crimson Charcoal Dark',
    mode: 'dark',
    pairTheme: 'minimal',
    bgStart: '#14070a',
    bgMid: '#450c18',
    bgEnd: '#151519',
    accent: '#f87171',
    accentSecondary: '#fbbf24',
    accentBright: '#fee2e2',
    badgeBg: 'rgba(248, 113, 113, 0.15)',
    badgeBorder: 'rgba(248, 113, 113, 0.55)',
    badgeText: '#fecaca',
    titleColor: '#ffffff',
    subtitleColor: '#e7e5e4',
    ctaBg: '#dc2626',
    ctaText: '#ffffff',
    cardBg: 'rgba(24, 10, 14, 0.54)',
    cardBorder: 'rgba(248, 113, 113, 0.34)',
    frameColor: 'rgba(248, 113, 113, 0.44)',
    gridColor: 'rgba(255, 255, 255, 0.05)',
    pillBg: 'rgba(248, 113, 113, 0.12)',
    pillBorder: 'rgba(248, 113, 113, 0.36)',
    pillText: '#fee2e2',
    decoration: 'editorial',
    fontStyle: 'sans'
  },
  emerald: {
    name: 'Emerald Executive Dark',
    mode: 'dark',
    pairTheme: 'minimal',
    bgStart: '#021b14',
    bgMid: '#063d2d',
    bgEnd: '#041d17',
    accent: '#34d399',
    accentSecondary: '#e2c275',
    accentBright: '#d1fae5',
    badgeBg: 'rgba(52, 211, 153, 0.14)',
    badgeBorder: 'rgba(52, 211, 153, 0.55)',
    badgeText: '#a7f3d0',
    titleColor: '#f8fafc',
    subtitleColor: '#d1fae5',
    ctaBg: '#e2c275',
    ctaText: '#03241a',
    cardBg: 'rgba(2, 24, 18, 0.54)',
    cardBorder: 'rgba(52, 211, 153, 0.34)',
    frameColor: 'rgba(226, 194, 117, 0.48)',
    gridColor: 'rgba(52, 211, 153, 0.06)',
    pillBg: 'rgba(52, 211, 153, 0.13)',
    pillBorder: 'rgba(52, 211, 153, 0.36)',
    pillText: '#d1fae5',
    decoration: 'tech',
    fontStyle: 'sans'
  },
  sunset: {
    name: 'Sunset Rose & Gold',
    mode: 'dark',
    pairTheme: 'minimal',
    bgStart: '#460f24',
    bgMid: '#881f44',
    bgEnd: '#351226',
    accent: '#fbbf24',
    accentSecondary: '#fb7185',
    accentBright: '#fef3c7',
    badgeBg: 'rgba(251, 191, 36, 0.16)',
    badgeBorder: 'rgba(251, 191, 36, 0.58)',
    badgeText: '#fef3c7',
    titleColor: '#fffaf5',
    subtitleColor: '#fce7f3',
    ctaBg: '#fbbf24',
    ctaText: '#45121d',
    cardBg: 'rgba(40, 10, 22, 0.48)',
    cardBorder: 'rgba(251, 191, 36, 0.38)',
    frameColor: 'rgba(251, 191, 36, 0.48)',
    gridColor: 'rgba(255, 255, 255, 0.05)',
    pillBg: 'rgba(251, 191, 36, 0.14)',
    pillBorder: 'rgba(251, 191, 36, 0.36)',
    pillText: '#fef3c7',
    decoration: 'editorial',
    fontStyle: 'serif'
  },
  ocean: {
    name: 'Ocean Sapphire Dark',
    mode: 'dark',
    pairTheme: 'techLight',
    bgStart: '#061a2e',
    bgMid: '#0b385a',
    bgEnd: '#0d1b38',
    accent: '#38bdf8',
    accentSecondary: '#818cf8',
    accentBright: '#e0f2fe',
    badgeBg: 'rgba(56, 189, 248, 0.15)',
    badgeBorder: 'rgba(56, 189, 248, 0.55)',
    badgeText: '#bae6fd',
    titleColor: '#f8fafc',
    subtitleColor: '#dbeafe',
    ctaBg: '#38bdf8',
    ctaText: '#082f49',
    cardBg: 'rgba(7, 25, 46, 0.54)',
    cardBorder: 'rgba(125, 211, 252, 0.34)',
    frameColor: 'rgba(56, 189, 248, 0.45)',
    gridColor: 'rgba(56, 189, 248, 0.07)',
    pillBg: 'rgba(56, 189, 248, 0.13)',
    pillBorder: 'rgba(56, 189, 248, 0.35)',
    pillText: '#e0f2fe',
    decoration: 'tech',
    fontStyle: 'sans'
  },
  neon: {
    name: 'Neon Cyber Dark',
    mode: 'dark',
    pairTheme: 'techLight',
    bgStart: '#07070d',
    bgMid: '#180f3c',
    bgEnd: '#09192b',
    accent: '#f472b6',
    accentSecondary: '#22d3ee',
    accentBright: '#fbcfe8',
    badgeBg: 'rgba(244, 114, 182, 0.16)',
    badgeBorder: 'rgba(34, 211, 238, 0.55)',
    badgeText: '#f9a8d4',
    titleColor: '#ffffff',
    subtitleColor: '#cffafe',
    ctaBg: '#ec4899',
    ctaText: '#ffffff',
    cardBg: 'rgba(10, 10, 20, 0.62)',
    cardBorder: 'rgba(34, 211, 238, 0.4)',
    frameColor: 'rgba(34, 211, 238, 0.48)',
    gridColor: 'rgba(34, 211, 238, 0.08)',
    pillBg: 'rgba(244, 114, 182, 0.14)',
    pillBorder: 'rgba(244, 114, 182, 0.4)',
    pillText: '#fbcfe8',
    decoration: 'tech',
    fontStyle: 'sans'
  },

  // === LIGHT ELEGANT THEMES ===
  techLight: {
    name: 'Swiss Tech Light',
    mode: 'light',
    pairTheme: 'techDark',
    bgStart: '#ffffff',
    bgMid: '#f4f7fc',
    bgEnd: '#e8eef8',
    accent: '#2563eb',
    accentSecondary: '#6366f1',
    accentBright: '#1d4ed8',
    badgeBg: 'rgba(37, 99, 235, 0.08)',
    badgeBorder: 'rgba(37, 99, 235, 0.35)',
    badgeText: '#1d4ed8',
    titleColor: '#0f172a',
    subtitleColor: '#475569',
    ctaBg: '#0f172a',
    ctaText: '#ffffff',
    cardBg: 'rgba(255, 255, 255, 0.88)',
    cardBorder: 'rgba(15, 23, 42, 0.14)',
    frameColor: 'rgba(37, 99, 235, 0.28)',
    gridColor: 'rgba(37, 99, 235, 0.055)',
    pillBg: 'rgba(37, 99, 235, 0.07)',
    pillBorder: 'rgba(37, 99, 235, 0.22)',
    pillText: '#1e3a8a',
    decoration: 'tech',
    fontStyle: 'sans'
  },
  minimal: {
    name: 'Ivory Editorial Light',
    mode: 'light',
    pairTheme: 'royal',
    bgStart: '#fdfbf7',
    bgMid: '#f6f1e8',
    bgEnd: '#ece4d4',
    accent: '#8c5a18',
    accentSecondary: '#475569',
    accentBright: '#78480d',
    badgeBg: 'rgba(140, 90, 24, 0.08)',
    badgeBorder: 'rgba(140, 90, 24, 0.38)',
    badgeText: '#78480d',
    titleColor: '#1a1714',
    subtitleColor: '#57534e',
    ctaBg: '#1a1714',
    ctaText: '#fdfbf7',
    cardBg: 'rgba(255, 255, 255, 0.82)',
    cardBorder: 'rgba(140, 90, 24, 0.24)',
    frameColor: 'rgba(140, 90, 24, 0.38)',
    gridColor: 'rgba(140, 90, 24, 0.045)',
    pillBg: 'rgba(140, 90, 24, 0.07)',
    pillBorder: 'rgba(140, 90, 24, 0.24)',
    pillText: '#5c370b',
    decoration: 'editorial',
    fontStyle: 'serif'
  },
  christmasLight: {
    name: 'Festive Ivory & Crimson Light',
    mode: 'light',
    pairTheme: 'christmas',
    bgStart: '#fffdf9',
    bgMid: '#faf3e9',
    bgEnd: '#f1e4d4',
    accent: '#991b1b',
    accentSecondary: '#b48222',
    accentBright: '#991b1b',
    badgeBg: 'rgba(153, 27, 27, 0.08)',
    badgeBorder: 'rgba(153, 27, 27, 0.38)',
    badgeText: '#7f1d1d',
    titleColor: '#450a0a',
    subtitleColor: '#574842',
    ctaBg: '#7f1d1d',
    ctaText: '#fffaf0',
    cardBg: 'rgba(255, 255, 255, 0.82)',
    cardBorder: 'rgba(180, 130, 34, 0.35)',
    frameColor: 'rgba(180, 130, 34, 0.5)',
    gridColor: 'rgba(153, 27, 27, 0.04)',
    pillBg: 'rgba(180, 130, 34, 0.1)',
    pillBorder: 'rgba(180, 130, 34, 0.35)',
    pillText: '#78350f',
    decoration: 'christmas',
    fontStyle: 'serif'
  }
};

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeCommonTypos(text = '') {
  return String(text || '')
    .replace(/\bchirstmas\b/gi, 'Christmas')
    .replace(/\bcristmas\b/gi, 'Christmas')
    .replace(/\bchrisms\b/gi, 'Christmas')
    .replace(/\bx-?mas\b/gi, 'Christmas')
    .replace(/\bcelebraton\b/gi, 'Celebration')
    .replace(/\bcelebrationn\b/gi, 'Celebration')
    .replace(/\bcolleg\b/gi, 'College')
    .replace(/\bcollage\b/gi, 'College')
    .replace(/\bsymposim\b/gi, 'Symposium')
    .replace(/\bsymposiam\b/gi, 'Symposium')
    .replace(/\bhackthon\b/gi, 'Hackathon')
    .replace(/\bhackaton\b/gi, 'Hackathon')
    .replace(/\bworkshp\b/gi, 'Workshop')
    .replace(/\bannul\b/gi, 'Annual')
    .replace(/\banual\b/gi, 'Annual')
    .replace(/\bfarewel\b/gi, 'Farewell')
    .replace(/\bwelcom\b/gi, 'Welcome')
    .replace(/\binvitaion\b/gi, 'Invitation')
    .replace(/\bbday\b/gi, 'Birthday')
    .replace(/\bbirthdy\b/gi, 'Birthday')
    .replace(/\bdiwalii\b/gi, 'Diwali')
    .replace(/\bnew\s+yar\b/gi, 'New Year')
    .replace(/\bgraduatn\b/gi, 'Graduation');
}

function toTitleCase(str = '') {
  return String(str || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (/^[A-Z0-9&/+]{2,6}$/.test(word)) return word;
      if (/^\d+$/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function wrapLines(text = '', maxChars = 22, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Determine if the prompt is asking for a BRAND-NEW poster vs editing an existing active poster.
 * This fixes the critical bug where "Tech Symposium 2027 poster ready panni tha" accidentally edited an old Christmas poster!
 */
export function isNewPosterCreation(message = '', hasActivePoster = false) {
  const lower = normalizeCommonTypos(message).toLowerCase().trim();
  if (!hasActivePoster) return true;

  // Explicit fresh/new creation phrases
  const freshPhrases = [
    'new poster', 'fresh poster', 'another poster', 'different poster',
    'poster ready panni tha', 'poster ready pannu', 'poster create pannu',
    'poster create panni', 'poster make pannu', 'poster design pannu',
    'poster panni tha', 'poster venum', 'poster kudu', 'poster tha',
    'create a poster', 'create poster', 'make a poster', 'make poster',
    'generate a poster', 'generate poster', 'design a poster', 'design poster',
    'build a poster', 'build poster', 'create a banner', 'make a banner',
    'create a flyer', 'make a flyer', 'ready panni tha', 'create pannu',
    'போஸ்டர் உருவாக்கு', 'புதிய போஸ்டர்', 'போஸ்டர் தயார்',
    'पोस्टर बनाओ', 'पोस्टर तैयार', 'नया पोस्टर', 'पोस्टर बनाएं',
    'പോസ്റ്റർ ഉണ്ടാക്കൂ', 'പുതിയ പോസ്റ്റർ', 'പോസ്റ്റർ തയ്യാറാക്കൂ',
    'పోస్టర్ చేయి', 'పోస్టర్ తయారు', 'కొత్త పోస్టర్', 'పోస్టర్ రూపొందించు'
  ];
  if (freshPhrases.some(p => lower.includes(p))) {
    return true;
  }

  // Explicitly editing a single field or theme keeps the active poster
  const explicitFieldEdit =
    /\b(change|update|edit|replace|modify|set|switch|flip|toggle|make it|mathu|maathu|podu|vai)\b/i.test(lower) ||
    /\b(title|heading|headline|subtitle|tagline|date|time|venue|location|place|badge|tag|button|cta|footer|college name|highlights|tracks|theme|color|colour|size|font|square|landscape|portrait|bigger|smaller|light mode|dark mode)\b/i.test(lower);

  if (explicitFieldEdit && !lower.includes('poster')) {
    return false;
  }

  // Switching occasion/topic clearly means a new poster
  if (/\b(symposium|hackathon|workshop|seminar|conference|christmas|diwali|pongal|birthday|new year|farewell|graduation|annual day|webinar|expo|concert|sports day)\b/i.test(lower) && lower.includes('poster')) {
    return true;
  }

  return false;
}

export function isPosterRequest(message = '', hasActivePoster = false, hasImageAttachment = false) {
  const lower = normalizeCommonTypos(message).toLowerCase().trim();
  if (!lower) return false;

  const explicitPosterKeywords = [
    'poster', 'banner', 'flyer', 'pamphlet', 'invitation', 'invite',
    'event card', 'promo card', 'thumbnail', 'social post',
    'christmas day', 'christmas celebration', 'tech symposium', 'symposium',
    'diwali', 'pongal', 'new year',
    'போஸ்டர்', 'பேனர்', 'அழைப்பிதழ்',
    'पोस्टर', 'बैनर', 'निमंत्रण',
    'പോസ്റ്റർ', 'ബാനർ', 'ക്ഷണക്കത്ത്',
    'పోస్టర్', 'బ్యానర్', 'ఆహ్వాన'
  ];

  if (explicitPosterKeywords.some(k => lower.includes(k))) {
    // Avoid hijacking "create PPT presentation on Tech Symposium"
    if (/\b(ppt|pptx|slides|presentation|pdf report|word report|docx|excel|xlsx|resume|cv)\b/i.test(lower) && !lower.includes('poster')) {
      return false;
    }
    return true;
  }

  if (
    hasImageAttachment &&
    (lower.includes('logo') || lower.includes('emblem')) &&
    (lower.includes('celebration') || lower.includes('event') || lower.includes('fest') || lower.includes('day') || lower.includes('party') || lower.includes('symposium') || lower.includes('workshop'))
  ) {
    return true;
  }

  if (hasActivePoster) {
    const unrelatedKeywords = [
      'resume', 'report', 'excel', 'sheet', 'pptx', 'slides', 'presentation',
      'zip', 'transcript', 'audio', 'mp3', 'video', 'gif', 'pdf to', 'word to'
    ];
    if (unrelatedKeywords.some(k => lower.includes(k))) {
      return false;
    }

    const editKeywords = [
      'title', 'heading', 'headline', 'subtitle', 'tagline', 'desc', 'description',
      'date', 'time', 'venue', 'location', 'place', 'badge', 'tag', 'label',
      'button', 'cta', 'footer', 'organizer', 'college name', 'highlights', 'tracks',
      'theme', 'color', 'colour', 'background', 'bg', 'logo', 'size', 'square',
      'portrait', 'landscape', 'font', 'serif', 'sans', 'red', 'blue', 'green',
      'gold', 'orange', 'purple', 'pink', 'neon', 'dark', 'light', 'minimal',
      'sunset', 'ocean', 'emerald', 'royal', 'crimson', 'christmas', 'festive',
      'swiss', 'ivory', 'mathu', 'maathu', 'change', 'edit', 'update', 'podu',
      'vai', 'replace', 'bigger', 'smaller', 'தலைப்பு', 'நிறம்', 'தேதி', 'இடம்',
      'शीर्षक', 'रंग', 'तारीख', 'स्थान', 'लाइट थीम', 'डार्क थीम',
      'ശീർഷകം', 'നിറം', 'തീയതി', 'സ്ഥലം',
      'శీర్షిక', 'రంగు', 'తేదీ', 'వేదిక'
    ];
    if (editKeywords.some(k => lower.includes(k))) {
      return true;
    }
  }

  return false;
}

export function detectImageUsageMode(message = '', existingState = null) {
  const lower = String(message || '').toLowerCase();
  if (lower.includes('background') || lower.includes('backdrop') || lower.includes('wallpaper') || lower.includes('cover photo')) {
    return 'background';
  }
  if (lower.includes('logo') || lower.includes('emblem') || lower.includes('icon') || lower.includes('crest') || lower.includes('seal')) {
    return 'logo';
  }
  if (!existingState && (lower.includes('college') || lower.includes('school') || lower.includes('company') || lower.includes('university') || lower.includes('christmas') || lower.includes('chirstmas') || lower.includes('symposium'))) {
    return 'logo';
  }
  return 'background';
}

function extractFieldValue(message, fieldAliases) {
  const aliasGroup = fieldAliases.join('|');

  const quotedRe = new RegExp(`(?:${aliasGroup})[^"'\\n]{0,25}["']([^"']+)["']`, 'i');
  const qm = message.match(quotedRe);
  if (qm) return qm[1].trim();

  const tanglishRe = new RegExp(
    `(?:${aliasGroup})(?:\\s+(?:ah|a|text|ku|la|to|as|is|:|=))+\\s+(.+?)(?:\\s+(?:nu|na|ah|a)?\\s*(?:mathu|maathu|podu|vai|change|update|set|pannu|kudu|tha)\\b|$)`,
    'i'
  );
  const tm = message.match(tanglishRe);
  if (tm && tm[1]) {
    const cleaned = tm[1].replace(/^["']|["']$/g, '').replace(/\s+(nu|na)$/i, '').trim();
    if (cleaned.length > 0 && cleaned.length <= 140) return cleaned;
  }

  const engRe = new RegExp(`(?:change|update|set|edit)\\s+(?:the\\s+)?(?:${aliasGroup})\\s+(?:to|as|=)\\s+(.+?)$`, 'i');
  const em = message.match(engRe);
  if (em && em[1]) {
    const cleaned = em[1].replace(/^["']|["']$/g, '').trim();
    if (cleaned.length > 0 && cleaned.length <= 140) return cleaned;
  }

  return null;
}

function detectThemeKey(lower, currentTheme = null) {
  // Explicit light/dark switching preserves occasion style!
  const wantsLight = /\b(light\s*theme|light\s*mode|white\s*theme|bright\s*theme|minimal\s*light|swiss\s*light)\b/i.test(lower) || (/\blight\b/i.test(lower) && /\b(theme|mode|mathu|podu|make|switch|change)\b/i.test(lower));
  const wantsDark = /\b(dark\s*theme|dark\s*mode|night\s*theme)\b/i.test(lower) || (/\bdark\b/i.test(lower) && /\b(theme|mode|mathu|podu|make|switch|change)\b/i.test(lower));

  if (lower.includes('christmas') || lower.includes('festive') || lower.includes('xmas') || lower.includes('கிறிஸ்துமஸ்') || lower.includes('क्रिसमस') || lower.includes('ക്രിസ്മസ്') || lower.includes('క్రిస్మస్')) {
    return wantsLight ? 'christmasLight' : 'christmas';
  }
  if (lower.includes('swiss') || (wantsLight && currentTheme && ['techDark', 'obsidian', 'ocean', 'neon'].includes(currentTheme))) {
    return 'techLight';
  }
  if (wantsLight && (currentTheme === 'christmas' || currentTheme === 'christmasLight')) {
    return 'christmasLight';
  }
  if (wantsLight) {
    return (lower.includes('tech') || lower.includes('blue') || lower.includes('symposium') || lower.includes('hackathon')) ? 'techLight' : 'minimal';
  }
  if (wantsDark && currentTheme && POSTER_THEMES[currentTheme]?.mode === 'light') {
    return POSTER_THEMES[currentTheme].pairTheme || 'techDark';
  }

  if (lower.includes('crimson') || lower.includes('maroon') || lower.includes('burgundy') || (lower.includes('red') && !lower.includes('already')) || lower.includes('சிகப்பு') || lower.includes('लाल') || lower.includes('ചുവപ്പ്') || lower.includes('ఎరుపు')) return 'crimson';
  if (lower.includes('gold') || lower.includes('royal') || lower.includes('navy') || lower.includes('தங்க') || lower.includes('गोल्ड') || lower.includes('സ്വർണ്ണ') || lower.includes('బంగారు')) return 'royal';
  if (lower.includes('emerald') || lower.includes('green') || lower.includes('பச்சை') || lower.includes('हरा') || lower.includes('പച്ച') || lower.includes('ఆకుపచ్చ')) return 'emerald';
  if (lower.includes('sunset') || lower.includes('orange') || lower.includes('pink') || lower.includes('rose')) return 'sunset';
  if (lower.includes('ocean') || lower.includes('blue') || lower.includes('cyan') || lower.includes('நீலம்') || lower.includes('नीला') || lower.includes('നീല') || lower.includes('నీలం')) return wantsLight ? 'techLight' : 'ocean';
  if (lower.includes('neon') || lower.includes('cyber')) return 'neon';
  if (lower.includes('ivory') || lower.includes('minimal') || lower.includes('white') || lower.includes('வெள்ளை') || lower.includes('सफेद') || lower.includes('വെള്ള') || lower.includes('తెలుపు')) return 'minimal';
  if (lower.includes('obsidian') || lower.includes('purple') || lower.includes('violet')) return 'obsidian';
  if (wantsDark) return 'techDark';
  return null;
}

function extractYear(text = '', fallback = '2027') {
  const m = text.match(/\b(202[5-9]|203\d)\b/);
  return m ? m[1] : fallback;
}

function createDefaultPosterState(rawMessage) {
  const message = normalizeCommonTypos(rawMessage);
  const lower = message.toLowerCase();
  const hasCollege = lower.includes('college') || lower.includes('campus') || lower.includes('university') || lower.includes('institute');
  const wantsLight = /\b(light|white|ivory|swiss|minimal|bright)\b/i.test(lower);
  const year = extractYear(message, '2027');

  // 1. Tech Symposium / Technical Fest / Conference
  if (lower.includes('symposium') || lower.includes('tech fest') || lower.includes('conference') || lower.includes('summit')) {
    const title = lower.includes('symposium')
      ? `Tech Symposium ${year}`
      : (lower.includes('conference') ? `Tech Conference ${year}` : `Innovation Summit ${year}`);
    return {
      title,
      kicker: 'DEPARTMENT OF COMPUTER SCIENCE & ENGINEERING',
      badge: 'NATIONAL LEVEL SYMPOSIUM',
      subtitle: 'Empowering next-generation engineers through innovation, research excellence, and hands-on technical competitions.',
      highlights: ['Coding', 'AI & ML', 'Paper Presentation', 'Tech Quiz'],
      dateText: `18 March ${year}`,
      timeText: '09:30 AM – 04:30 PM',
      venueText: 'Main Auditorium • Engineering Block',
      ctaText: 'Register Now',
      footerText: 'CASH PRIZES  •  CERTIFICATES  •  REFRESHMENTS PROVIDED',
      theme: wantsLight ? 'techLight' : 'techDark',
      fontStyle: 'sans',
      width: 1080,
      height: 1350,
      titleScale: 1.0,
      showBadge: true,
      showHighlights: true,
      showCta: true,
      showMeta: true,
      bgImagePath: null,
      bgFileId: null,
      logoImagePath: null,
      logoFileId: null
    };
  }

  // 2. Hackathon
  if (lower.includes('hackathon') || lower.includes('codathon') || lower.includes('ideathon')) {
    const label = lower.includes('ideathon') ? 'Ideathon' : (lower.includes('codathon') ? 'Codathon' : 'Hackathon');
    return {
      title: `AI ${label} ${year}`,
      kicker: hasCollege ? 'OUR COLLEGE PRESENTS' : '24-HOUR BUILD CHALLENGE',
      badge: 'INNOVATION MARATHON',
      subtitle: 'Collaborate, prototype, and pitch real-world software solutions for prizes, mentorship, and recognition.',
      highlights: ['24-Hr Sprint', 'Mentorship', 'Live Demo', 'Cash Prizes'],
      dateText: `22 February ${year}`,
      timeText: '09:00 AM Kickoff',
      venueText: 'Innovation Hub & Seminar Hall',
      ctaText: 'Register Your Team',
      footerText: 'OPEN TO ALL DEPARTMENTS  •  TEAMS OF 2–4 MEMBERS',
      theme: wantsLight ? 'techLight' : 'obsidian',
      fontStyle: 'sans',
      width: 1080,
      height: 1350,
      titleScale: 1.0,
      showBadge: true,
      showHighlights: true,
      showCta: true,
      showMeta: true,
      bgImagePath: null,
      bgFileId: null,
      logoImagePath: null,
      logoFileId: null
    };
  }

  // 3. Workshop / Seminar / Bootcamp / Webinar
  if (lower.includes('workshop') || lower.includes('seminar') || lower.includes('bootcamp') || lower.includes('webinar')) {
    const topicClean = message
      .replace(/["']/g, '')
      .replace(/\b(create|make|generate|design|ready|panni|pannu|kudu|tha|me|a|an|the|for|in|at|on|poster|banner|flyer|please|la|ah|nu|oru)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const title = topicClean.length >= 4 && topicClean.length <= 42 ? toTitleCase(topicClean) : `Hands-On Workshop ${year}`;
    return {
      title,
      kicker: 'EXPERT TRAINING SERIES',
      badge: 'HANDS-ON SESSION',
      subtitle: 'Learn practical industry workflows through guided demonstrations, live projects, and expert Q&A.',
      highlights: ['Live Demos', 'Guided Lab', 'E-Certificate', 'Networking'],
      dateText: `12 February ${year}`,
      timeText: '10:00 AM – 01:00 PM',
      venueText: lower.includes('webinar') ? 'Live Online • Zoom / Meet' : 'CSE Seminar Hall',
      ctaText: 'Reserve Your Seat',
      footerText: 'LIMITED SEATS AVAILABLE  •  REGISTER EARLY',
      theme: wantsLight ? 'techLight' : 'ocean',
      fontStyle: 'sans',
      width: 1080,
      height: 1350,
      titleScale: 1.0,
      showBadge: true,
      showHighlights: true,
      showCta: true,
      showMeta: true,
      bgImagePath: null,
      bgFileId: null,
      logoImagePath: null,
      logoFileId: null
    };
  }

  // 4. Christmas Day Celebration
  if (lower.includes('christmas') || lower.includes('கிறிஸ்துமஸ்')) {
    return {
      title: 'Christmas Day Celebration',
      kicker: hasCollege ? 'OUR COLLEGE PRESENTS' : 'SEASON’S GREETINGS',
      badge: 'FESTIVE CELEBRATION',
      subtitle: 'Celebrating the spirit of joy, peace, togetherness, and goodwill with carols, cultural performances, and festive cheer.',
      highlights: ['Carols', 'Cultural Show', 'Gift Exchange', 'Fellowship'],
      dateText: '25 December 2026',
      timeText: '10:00 AM Onwards',
      venueText: hasCollege ? 'College Main Auditorium' : 'Main Celebration Hall',
      ctaText: 'Merry Christmas & Warm Wishes',
      footerText: hasCollege ? 'ALL STUDENTS, FACULTY & GUESTS ARE CORDIALLY INVITED' : 'ALL ARE CORDIALLY INVITED',
      theme: wantsLight ? 'christmasLight' : 'christmas',
      fontStyle: 'serif',
      width: 1080,
      height: 1350,
      titleScale: 1.0,
      showBadge: true,
      showHighlights: false,
      showCta: true,
      showMeta: true,
      bgImagePath: null,
      bgFileId: null,
      logoImagePath: null,
      logoFileId: null
    };
  }

  // 5. Diwali
  if (lower.includes('diwali') || lower.includes('deepavali') || lower.includes('தீபாவளி')) {
    return {
      title: 'Diwali Celebration',
      kicker: hasCollege ? 'OUR COLLEGE PRESENTS' : 'FESTIVAL OF LIGHTS',
      badge: 'FESTIVE CELEBRATION',
      subtitle: 'Wishing everyone warmth, prosperity, and joy as we come together to celebrate the Festival of Lights.',
      highlights: ['Cultural Night', 'Rangoli', 'Traditional Wear', 'Sweets'],
      dateText: 'Festival Evening',
      timeText: '05:30 PM Onwards',
      venueText: hasCollege ? 'College Courtyard' : 'Main Hall',
      ctaText: 'Happy Diwali • Warm Wishes',
      footerText: 'ALL ARE CORDIALLY INVITED',
      theme: wantsLight ? 'minimal' : 'royal',
      fontStyle: 'serif',
      width: 1080,
      height: 1350,
      titleScale: 1.0,
      showBadge: true,
      showHighlights: false,
      showCta: true,
      showMeta: true,
      bgImagePath: null,
      bgFileId: null,
      logoImagePath: null,
      logoFileId: null
    };
  }

  // 6. Pongal
  if (lower.includes('pongal') || lower.includes('பொங்கல்')) {
    return {
      title: 'Pongal Celebration',
      kicker: hasCollege ? 'OUR COLLEGE PRESENTS' : 'HARVEST FESTIVAL',
      badge: 'TRADITIONAL FEST',
      subtitle: 'Celebrating abundance, gratitude, and vibrant Tamil tradition with cultural events and festive spirit.',
      highlights: ['Traditional Games', 'Folk Dance', 'Pongal Feast'],
      dateText: `14 January ${year}`,
      timeText: '09:30 AM Onwards',
      venueText: hasCollege ? 'College Open Ground' : 'Cultural Arena',
      ctaText: 'Happy Pongal',
      footerText: 'ALL ARE CORDIALLY INVITED',
      theme: wantsLight ? 'minimal' : 'emerald',
      fontStyle: 'serif',
      width: 1080,
      height: 1350,
      titleScale: 1.0,
      showBadge: true,
      showHighlights: true,
      showCta: true,
      showMeta: true,
      bgImagePath: null,
      bgFileId: null,
      logoImagePath: null,
      logoFileId: null
    };
  }

  // 7. New Year
  if (lower.includes('new year') || lower.includes('புத்தாண்டு')) {
    return {
      title: `New Year Celebration ${year}`,
      kicker: hasCollege ? 'OUR COLLEGE PRESENTS' : `WELCOME ${year}`,
      badge: 'GRAND CELEBRATION',
      subtitle: 'Stepping into a bright new chapter filled with ambition, excellence, and shared success.',
      highlights: [],
      dateText: `01 January ${year}`,
      timeText: '10:00 AM Onwards',
      venueText: hasCollege ? 'College Main Auditorium' : 'Grand Hall',
      ctaText: `Happy New Year ${year}`,
      footerText: 'ALL ARE CORDIALLY INVITED',
      theme: wantsLight ? 'minimal' : 'royal',
      fontStyle: 'serif',
      width: 1080,
      height: 1350,
      titleScale: 1.0,
      showBadge: true,
      showHighlights: false,
      showCta: true,
      showMeta: true,
      bgImagePath: null,
      bgFileId: null,
      logoImagePath: null,
      logoFileId: null
    };
  }

  // 8. Birthday
  if (lower.includes('birthday') || lower.includes('பிறந்தநாள்')) {
    return {
      title: 'Birthday Celebration',
      kicker: 'YOU ARE INVITED',
      badge: 'SPECIAL OCCASION',
      subtitle: 'Come celebrate laughter, music, great food, and unforgettable memories together!',
      highlights: ['Music', 'Cake Cutting', 'Dinner'],
      dateText: 'Save The Date',
      timeText: '06:30 PM Onwards',
      venueText: 'Grand Celebration Hall',
      ctaText: 'Join The Celebration',
      footerText: 'WE LOOK FORWARD TO SEEING YOU',
      theme: wantsLight ? 'minimal' : 'sunset',
      fontStyle: 'serif',
      width: 1080,
      height: 1350,
      titleScale: 1.0,
      showBadge: true,
      showHighlights: true,
      showCta: true,
      showMeta: true,
      bgImagePath: null,
      bgFileId: null,
      logoImagePath: null,
      logoFileId: null
    };
  }

  // 9. Smart generic poster extraction
  let topic = message
    .replace(/["']/g, '')
    .replace(/\b(using\s+this|with\s+this|this|our|my|the|a|an|for|in|at|on|of|to|with|from|into|and)\b/gi, ' ')
    .replace(/\b(college\s+logo|brand\s+logo|company\s+logo|logo|emblem|background|bg|photo|image)\b/gi, ' ')
    .replace(/\b(create|make|generate|design|build|prepare|ready|panni|pannu|kudu|tha|thanga|please|kindly|enaku|oru|la|ah|nu|na|poster|banner|flyer|card|light|dark|theme|mode|professional|elegant)\b/gi, ' ')
    .replace(/போஸ்டர்|உருவாக்கு|தயார்|செய்|பண்ணு/g, ' ')
    .replace(/\b(college|school|company)\s*$/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!topic || topic.length < 3) {
    topic = `Annual Event ${year}`;
  } else {
    topic = toTitleCase(topic.split(' ').slice(0, 6).join(' '));
  }

  const themeKey = detectThemeKey(lower) || (wantsLight ? 'minimal' : 'royal');

  return {
    title: topic,
    kicker: hasCollege ? 'OUR COLLEGE PRESENTS' : 'OFFICIAL INVITATION',
    badge: 'FEATURED EVENT',
    subtitle: 'Join us for an inspiring gathering of creativity, excellence, and community spirit.',
    highlights: [],
    dateText: `25 January ${year}`,
    timeText: '10:00 AM Onwards',
    venueText: hasCollege ? 'College Main Auditorium' : 'Main Auditorium',
    ctaText: 'Register Now',
    footerText: hasCollege ? 'ALL STUDENTS, FACULTY & GUESTS ARE CORDIALLY INVITED' : 'ALL ARE CORDIALLY INVITED',
    theme: themeKey,
    fontStyle: POSTER_THEMES[themeKey].fontStyle || 'sans',
    width: 1080,
    height: 1350,
    titleScale: 1.0,
    showBadge: true,
    showHighlights: false,
    showCta: true,
    showMeta: true,
    bgImagePath: null,
    bgFileId: null,
    logoImagePath: null,
    logoFileId: null
  };
}

export function buildOrEditPosterState(message, existingState = null, imageInfo = null) {
  const normalized = normalizeCommonTypos(message);
  const lower = normalized.toLowerCase();
  const hasExisting = Boolean(existingState && typeof existingState === 'object' && existingState.title);
  const isNew = isNewPosterCreation(message, hasExisting);
  const isEditing = hasExisting && !isNew;

  const state = isEditing ? { ...existingState } : createDefaultPosterState(message);
  const changes = [];

  if (!isEditing) {
    changes.push(`Created "${state.title}"`);
  }

  // Size / Aspect Ratio
  if (lower.includes('square') || lower.includes('1:1') || lower.includes('instagram post')) {
    state.width = 1080;
    state.height = 1080;
    changes.push('Size → Square (1080×1080)');
  } else if (lower.includes('landscape') || lower.includes('wide') || lower.includes('16:9') || lower.includes('youtube') || lower.includes('banner')) {
    state.width = 1280;
    state.height = 720;
    changes.push('Size → Landscape Banner (1280×720)');
  } else if (lower.includes('portrait') || lower.includes('vertical') || lower.includes('story')) {
    state.width = 1080;
    state.height = lower.includes('story') ? 1920 : 1350;
    changes.push(`Size → Portrait (${state.width}×${state.height})`);
  }

  // Theme / Light & Dark Mode
  const detectedTheme = detectThemeKey(lower, state.theme);
  if (detectedTheme) {
    if (!isEditing || detectedTheme !== existingState.theme || lower.includes('theme') || lower.includes('mode') || lower.includes('color') || lower.includes('colour')) {
      state.theme = detectedTheme;
      state.fontStyle = POSTER_THEMES[detectedTheme].fontStyle || state.fontStyle;
      if (isEditing) changes.push(`Theme → ${POSTER_THEMES[detectedTheme].name}`);
    }
  }

  // Font style toggle
  if (lower.includes('serif') && !lower.includes('sans')) {
    state.fontStyle = 'serif';
    changes.push('Font → Classic Serif');
  } else if (lower.includes('sans') || lower.includes('modern font')) {
    state.fontStyle = 'sans';
    changes.push('Font → Modern Sans');
  }

  // Attach image as Logo Emblem or Background
  if (imageInfo?.filePath && fs.existsSync(imageInfo.filePath)) {
    const mode = imageInfo.mode || detectImageUsageMode(message, isEditing ? existingState : null);
    if (mode === 'logo') {
      state.logoImagePath = imageInfo.filePath;
      if (imageInfo.fileId) state.logoFileId = imageInfo.fileId;
      changes.push('Placed image as circular logo emblem');
    } else {
      state.bgImagePath = imageInfo.filePath;
      if (imageInfo.fileId) state.bgFileId = imageInfo.fileId;
      changes.push('Applied image as poster background');
    }
  }

  // Field-level conversational edits (only override when user explicitly targets a field!)
  const newTitle = extractFieldValue(normalized, ['title', 'heading', 'headline', 'தலைப்பு', 'शीर्षक', 'ശീർഷകം', 'శీర్షిక']);
  if (newTitle) {
    state.title = newTitle;
    changes.push(`Title → "${state.title}"`);
  }

  const newKicker = extractFieldValue(normalized, ['college name', 'department', 'dept', 'institution', 'kicker', 'header', 'presents']);
  if (newKicker) {
    state.kicker = newKicker.toUpperCase();
    changes.push(`Header → "${state.kicker}"`);
  }

  const newSubtitle = extractFieldValue(normalized, ['subtitle', 'tagline', 'subheading', 'desc', 'description', 'message']);
  if (newSubtitle) {
    state.subtitle = newSubtitle;
    changes.push(`Subtitle → "${state.subtitle}"`);
  }

  const newHighlights = extractFieldValue(normalized, ['highlights', 'events', 'tracks', 'topics']);
  if (newHighlights) {
    state.highlights = newHighlights.split(/[,•|;]+/).map(s => s.trim()).filter(Boolean).slice(0, 5);
    state.showHighlights = state.highlights.length > 0;
    changes.push(`Highlights → ${state.highlights.join(', ')}`);
  }

  const newBadge = extractFieldValue(normalized, ['badge', 'tag', 'label']);
  if (newBadge) {
    state.badge = newBadge.toUpperCase();
    state.showBadge = true;
    changes.push(`Badge → "${state.badge}"`);
  }

  const newDate = extractFieldValue(normalized, ['date', 'when', 'schedule', 'தேதி', 'तारीख', 'തീയതി', 'తేదీ']);
  if (newDate) {
    state.dateText = newDate;
    state.showMeta = true;
    changes.push(`Date → "${state.dateText}"`);
  }

  const newTime = extractFieldValue(normalized, ['time', 'timing', 'நேரம்', 'समय', 'സമയം', 'సమయం']);
  if (newTime) {
    state.timeText = newTime;
    state.showMeta = true;
    changes.push(`Time → "${state.timeText}"`);
  }

  const newVenue = extractFieldValue(normalized, ['venue', 'location', 'place', 'address', 'where', 'இடம்', 'स्थान', 'സ്ഥലം', 'వేదిక']);
  if (newVenue) {
    state.venueText = newVenue;
    state.showMeta = true;
    changes.push(`Venue → "${state.venueText}"`);
  }

  const newCta = extractFieldValue(normalized, ['button', 'cta', 'btn', 'wishes']);
  if (newCta) {
    state.ctaText = newCta;
    state.showCta = true;
    changes.push(`CTA → "${state.ctaText}"`);
  }

  const newFooter = extractFieldValue(normalized, ['footer', 'credit', 'organizer', 'invite']);
  if (newFooter) {
    state.footerText = newFooter.toUpperCase();
    changes.push(`Footer → "${state.footerText}"`);
  }

  if (lower.includes('remove logo') || lower.includes('hide logo')) {
    state.logoImagePath = null;
    state.logoFileId = null;
    changes.push('Removed logo emblem');
  }
  if (lower.includes('remove bg') || lower.includes('remove background')) {
    state.bgImagePath = null;
    state.bgFileId = null;
    changes.push('Removed background image');
  }
  if (lower.includes('remove badge') || lower.includes('hide badge')) {
    state.showBadge = false;
    changes.push('Hid badge label');
  }
  if (lower.includes('remove button') || lower.includes('hide button') || lower.includes('remove cta')) {
    state.showCta = false;
    changes.push('Hid CTA button');
  }
  if (lower.includes('bigger') || lower.includes('large font') || lower.includes('title big')) {
    state.titleScale = Math.min(1.28, Number(((state.titleScale || 1) + 0.12).toFixed(2)));
    changes.push('Increased title size');
  } else if (lower.includes('smaller') || lower.includes('small font') || lower.includes('title small')) {
    state.titleScale = Math.max(0.76, Number(((state.titleScale || 1) - 0.12).toFixed(2)));
    changes.push('Decreased title size');
  }

  // Ensure dateText never carries redundant "• time" string
  if (state.dateText && state.dateText.includes('•')) {
    const parts = state.dateText.split('•').map(s => s.trim()).filter(Boolean);
    state.dateText = parts[0];
    if (!state.timeText && parts[1]) state.timeText = parts[1];
  }

  return { state, changes, isEditing, isNew };
}

/**
 * Crisp architectural line-art, geometric grid, or festive SVG decorations
 */
function buildDecorationsSvg(W, H, theme) {
  const accent = theme.accent;
  const secondary = theme.accentSecondary || theme.accentBright;

  if (theme.decoration === 'christmas') {
    const snowflakes = [
      [0.09, 0.22, 16, 0.36], [0.91, 0.24, 18, 0.38], [0.14, 0.44, 11, 0.25],
      [0.86, 0.48, 12, 0.27], [0.08, 0.72, 14, 0.24], [0.92, 0.70, 15, 0.26],
      [0.24, 0.13, 9, 0.30], [0.76, 0.12, 10, 0.32]
    ].map(([rx, ry, r, op]) => {
      const cx = Math.round(W * rx);
      const cy = Math.round(H * ry);
      return `<g transform="translate(${cx},${cy})" opacity="${op}" stroke="${accent}" stroke-width="1.5" stroke-linecap="round">
        <line x1="0" y1="${-r}" x2="0" y2="${r}"/>
        <line x1="${-r}" y1="0" x2="${r}" y2="0"/>
        <line x1="${-r * 0.7}" y1="${-r * 0.7}" x2="${r * 0.7}" y2="${r * 0.7}"/>
        <line x1="${r * 0.7}" y1="${-r * 0.7}" x2="${-r * 0.7}" y2="${r * 0.7}"/>
      </g>`;
    }).join('');

    const b1x = Math.round(W * 0.14);
    const b2x = Math.round(W * 0.22);
    const b3x = Math.round(W * 0.86);
    const b4x = Math.round(W * 0.78);

    return `
      <circle cx="${Math.round(W * 0.5)}" cy="${Math.round(H * 0.2)}" r="${Math.round(W * 0.42)}" fill="url(#topGlow)"/>
      <circle cx="${Math.round(W * 0.12)}" cy="${Math.round(H * 0.9)}" r="${Math.round(W * 0.3)}" fill="url(#secGlow)"/>
      <g opacity="0.78">
        <line x1="${b1x}" y1="0" x2="${b1x}" y2="108" stroke="${accent}" stroke-width="1.6"/>
        <rect x="${b1x - 6}" y="106" width="12" height="8" rx="2" fill="${accent}"/>
        <circle cx="${b1x}" cy="140" r="26" fill="url(#baubleGold)" stroke="${secondary}" stroke-width="1.2"/>
        <line x1="${b2x}" y1="0" x2="${b2x}" y2="66" stroke="${accent}" stroke-width="1.3"/>
        <circle cx="${b2x}" cy="87" r="18" fill="${theme.mode === 'light' ? '#991b1b' : '#0f3d2e'}" stroke="${accent}" stroke-width="1.5"/>
        <line x1="${b3x}" y1="0" x2="${b3x}" y2="104" stroke="${accent}" stroke-width="1.6"/>
        <rect x="${b3x - 6}" y="102" width="12" height="8" rx="2" fill="${accent}"/>
        <circle cx="${b3x}" cy="136" r="26" fill="url(#baubleGold)" stroke="${secondary}" stroke-width="1.2"/>
        <line x1="${b4x}" y1="0" x2="${b4x}" y2="68" stroke="${accent}" stroke-width="1.3"/>
        <circle cx="${b4x}" cy="89" r="18" fill="${theme.mode === 'light' ? '#991b1b' : '#0f3d2e'}" stroke="${accent}" stroke-width="1.5"/>
      </g>
      ${snowflakes}
    `;
  }

  if (theme.decoration === 'tech') {
    // Crisp architectural gridlines + subtle circuit trace lines
    const gridLines = [];
    const step = 68;
    for (let x = step; x < W; x += step) {
      gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${theme.gridColor}" stroke-width="1"/>`);
    }
    for (let y = step; y < H; y += step) {
      gridLines.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${theme.gridColor}" stroke-width="1"/>`);
    }

    return `
      <!-- Subtle Architectural Blueprint Grid -->
      ${gridLines.join('\n')}
      <!-- Soft Ambient Glows -->
      <circle cx="${Math.round(W * 0.82)}" cy="${Math.round(H * 0.14)}" r="${Math.round(W * 0.38)}" fill="url(#topGlow)"/>
      <circle cx="${Math.round(W * 0.18)}" cy="${Math.round(H * 0.86)}" r="${Math.round(W * 0.36)}" fill="url(#secGlow)"/>
      <!-- Crisp Diagonal & Circuit Accent Lines -->
      <g stroke="${accent}" stroke-opacity="0.32" stroke-width="1.5" fill="none">
        <path d="M 48 ${Math.round(H * 0.19)} L 128 ${Math.round(H * 0.19)} L 154 ${Math.round(H * 0.17)}"/>
        <circle cx="158" cy="${Math.round(H * 0.17)}" r="3.5" fill="${accent}"/>
        <path d="M ${W - 48} ${Math.round(H * 0.24)} L ${W - 134} ${Math.round(H * 0.24)} L ${W - 160} ${Math.round(H * 0.26)}"/>
        <circle cx="${W - 164}" cy="${Math.round(H * 0.26)}" r="3.5" fill="${secondary}"/>
        <path d="M 48 ${Math.round(H * 0.78)} L 106 ${Math.round(H * 0.78)} L 128 ${Math.round(H * 0.76)}"/>
        <circle cx="132" cy="${Math.round(H * 0.76)}" r="3" fill="${secondary}"/>
        <path d="M ${W - 48} ${Math.round(H * 0.81)} L ${W - 118} ${Math.round(H * 0.81)} L ${W - 140} ${Math.round(H * 0.83)}"/>
        <circle cx="${W - 144}" cy="${Math.round(H * 0.83)}" r="3" fill="${accent}"/>
      </g>
      <!-- Subtle Concentric Tech Arcs -->
      <circle cx="${Math.round(W / 2)}" cy="${Math.round(H * 0.35)}" r="${Math.round(W * 0.34)}" fill="none" stroke="${accent}" stroke-opacity="0.09" stroke-width="1.2" stroke-dasharray="6 10"/>
      <circle cx="${Math.round(W / 2)}" cy="${Math.round(H * 0.35)}" r="${Math.round(W * 0.43)}" fill="none" stroke="${secondary}" stroke-opacity="0.07" stroke-width="1"/>
    `;
  }

  // Editorial minimal sparkle accents
  return `
    <circle cx="${Math.round(W * 0.5)}" cy="${Math.round(H * 0.22)}" r="${Math.round(W * 0.4)}" fill="url(#topGlow)"/>
    <circle cx="${Math.round(W * 0.14)}" cy="${Math.round(H * 0.86)}" r="${Math.round(W * 0.28)}" fill="url(#secGlow)"/>
  `;
}

function cornerFlourishes(W, H, inset, color, isTech = false) {
  const s = isTech ? 40 : 34;
  return `
    <g stroke="${color}" stroke-width="${isTech ? 2.5 : 2}" fill="none" opacity="${isTech ? 0.85 : 0.78}">
      <path d="M ${inset} ${inset + s} L ${inset} ${inset} L ${inset + s} ${inset}"/>
      <path d="M ${W - inset - s} ${inset} L ${W - inset} ${inset} L ${W - inset} ${inset + s}"/>
      <path d="M ${inset} ${H - inset - s} L ${inset} ${H - inset} L ${inset + s} ${H - inset}"/>
      <path d="M ${W - inset - s} ${H - inset} L ${W - inset} ${H - inset} L ${W - inset} ${H - inset - s}"/>
    </g>`;
}

function vectorCalendarIcon(cx, cy, color) {
  return `<g transform="translate(${cx - 11},${cy - 11})" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect x="2" y="4" width="18" height="16" rx="3"/>
    <line x1="2" y1="9" x2="20" y2="9"/>
    <line x1="6.5" y1="2" x2="6.5" y2="6"/>
    <line x1="15.5" y1="2" x2="15.5" y2="6"/>
  </g>`;
}

function vectorClockIcon(cx, cy, color) {
  return `<g transform="translate(${cx - 11},${cy - 11})" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="11" cy="11" r="8.5"/>
    <polyline points="11 6 11 11 14.5 13"/>
  </g>`;
}

function vectorPinIcon(cx, cy, color) {
  return `<g transform="translate(${cx - 11},${cy - 11})" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M11 20s-6.5-5.8-6.5-10.5a6.5 6.5 0 1 1 13 0C17.5 14.2 11 20 11 20z"/>
    <circle cx="11" cy="9.5" r="2.3"/>
  </g>`;
}

async function buildCircularLogoBuffer(logoPath, size = 186, ringColor = '#38bdf8') {
  const innerSize = Math.round(size * 0.80);
  const logoImg = await sharp(logoPath)
    .resize(innerSize, innerSize, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    })
    .png()
    .toBuffer();

  const maskSize = Math.round(size * 0.86);
  const circleMask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${maskSize}" height="${maskSize}">
      <circle cx="${maskSize / 2}" cy="${maskSize / 2}" r="${maskSize / 2}" fill="#ffffff"/>
    </svg>`
  );

  const whiteDisc = await sharp({
    create: { width: maskSize, height: maskSize, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } }
  })
    .composite([{ input: logoImg, gravity: 'center' }])
    .png()
    .toBuffer();

  const maskedDisc = await sharp(whiteDisc)
    .composite([{ input: circleMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const ringSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 3}" fill="none" stroke="${ringColor}" stroke-width="3.5"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 10}" fill="none" stroke="${ringColor}" stroke-width="1" stroke-opacity="0.55"/>
    </svg>`
  );

  return sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  })
    .composite([
      { input: maskedDisc, gravity: 'center' },
      { input: ringSvg, gravity: 'center' }
    ])
    .png()
    .toBuffer();
}

export async function renderPoster(state, uploadsDir) {
  const theme = POSTER_THEMES[state.theme] || POSTER_THEMES.techDark;
  const W = state.width || 1080;
  const H = state.height || 1350;
  const isLandscape = W > H;
  const isSquare = W === H;
  const cx = Math.round(W / 2);
  const frameOuter = isLandscape ? 30 : 42;
  const frameInner = frameOuter + 14;
  const isTech = theme.decoration === 'tech';
  const hasLogo = Boolean(state.logoImagePath && fs.existsSync(state.logoImagePath));
  const hasPhotoBg = Boolean(state.bgImagePath && fs.existsSync(state.bgImagePath));
  const titleScale = Number(state.titleScale) || 1;
  const fontFamilyHeadline = (state.fontStyle || theme.fontStyle) === 'serif'
    ? 'Georgia, Palatino Linotype, Times New Roman, Nirmala UI, serif'
    : 'Segoe UI, Calibri, Nirmala UI, Arial, sans-serif';

  const logoSize = hasLogo ? (isLandscape ? 114 : (isSquare ? 150 : 186)) : 0;
  const logoTopY = isLandscape ? 48 : (isSquare ? 72 : 90);

  let cursorY = hasLogo
    ? logoTopY + logoSize + (isLandscape ? 26 : 38)
    : (isLandscape ? 82 : (isSquare ? 128 : 168));

  // Accent top bar above kicker
  const topBarY = cursorY - (isLandscape ? 22 : 28);
  const kickerY = cursorY;
  cursorY += isLandscape ? 36 : 48;

  // Badge pill
  const badgeH = 42;
  const badgeY = cursorY;
  const badgeLabel = state.badge || 'FEATURED EVENT';
  const badgeW = Math.min(W - 180, Math.max(250, badgeLabel.length * 13.5 + 78));
  if (state.showBadge) {
    cursorY += badgeH + (isLandscape ? 42 : 60);
  } else {
    cursorY += 20;
  }

  // Hero Headline
  const baseTitleSize = isLandscape ? 60 : (isSquare ? 72 : 84);
  const titleFontSize = Math.round(baseTitleSize * titleScale);
  const titleMaxChars = isLandscape ? 26 : (isTech ? 18 : 16);
  const titleLines = wrapLines(state.title, titleMaxChars, 3);
  const titleLineHeight = Math.round(titleFontSize * 1.14);
  const titleStartY = cursorY + Math.round(titleFontSize * 0.45);
  cursorY = titleStartY + (titleLines.length - 1) * titleLineHeight + Math.round(titleFontSize * 0.56);

  // Clean divider line with center diamond/node
  const dividerY = cursorY + (isLandscape ? 12 : 22);
  cursorY = dividerY + (isLandscape ? 34 : 52);

  // Subtitle
  const subFontSize = isLandscape ? 21 : (isSquare ? 24 : 26);
  const subMaxChars = isLandscape ? 64 : 44;
  const subtitleLines = wrapLines(state.subtitle, subMaxChars, 3);
  const subLineHeight = Math.round(subFontSize * 1.48);
  const subtitleStartY = cursorY;
  cursorY = subtitleStartY + subtitleLines.length * subLineHeight + (isLandscape ? 14 : 24);

  // Optional Highlights Pill Row (e.g. Coding | AI & ML | Paper Presentation | Tech Quiz)
  const highlights = (state.showHighlights && Array.isArray(state.highlights)) ? state.highlights.slice(0, 4) : [];
  let highlightsSvg = '';
  if (highlights.length > 0 && !isLandscape) {
    const gap = 14;
    const pillH = 42;
    const pillWidths = highlights.map(h => Math.max(122, h.length * 11 + 42));
    const totalW = pillWidths.reduce((a, b) => a + b, 0) + gap * (highlights.length - 1);
    let px = Math.round((W - totalW) / 2);
    const py = cursorY;
    highlightsSvg = highlights.map((h, idx) => {
      const pw = pillWidths[idx];
      const svgChunk = `<rect x="${px}" y="${py}" width="${pw}" height="${pillH}" rx="21" fill="${theme.pillBg}" stroke="${theme.pillBorder}" stroke-width="1.2"/>
        <text x="${px + Math.round(pw / 2)}" y="${py + Math.round(pillH / 2)}" fill="${theme.pillText}" font-size="16" font-weight="700" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(h)}</text>`;
      px += pw + gap;
      return svgChunk;
    }).join('\n');
    cursorY += pillH + 34;
  }

  // Details Card (Date | Time | Venue)
  const cardW = Math.min(W - frameInner * 2 - (isLandscape ? 100 : 92), isLandscape ? 980 : 830);
  const cardX = Math.round((W - cardW) / 2);
  const cardH = isLandscape ? 74 : 158;
  const maxCardY = H - frameInner - (state.showCta ? 168 : 90);
  const cardY = Math.min(Math.max(cursorY, isLandscape ? 390 : 0), maxCardY);

  // CTA Button
  const ctaH = isLandscape ? 52 : 60;
  const ctaTextStr = state.ctaText || 'Register Now';
  const ctaW = Math.min(cardW, Math.max(280, ctaTextStr.length * 13.5 + 88));
  const ctaX = Math.round((W - ctaW) / 2);
  const ctaY = state.showMeta ? cardY + cardH + (isLandscape ? 24 : 38) : cardY + 18;
  const footerY = H - frameInner - (isLandscape ? 20 : 30);

  const timeVal = state.timeText || '10:00 AM Onwards';

  const titleSvg = titleLines
    .map((line, i) => `<text x="${cx}" y="${titleStartY + i * titleLineHeight}" fill="${theme.titleColor}" font-size="${titleFontSize}" font-weight="${isTech ? 800 : 700}" letter-spacing="${isTech ? -1 : 0}" font-family="${fontFamilyHeadline}" text-anchor="middle" dominant-baseline="central">${escapeXml(line)}</text>`)
    .join('\n');

  const subtitleSvg = subtitleLines
    .map((line, i) => `<text x="${cx}" y="${subtitleStartY + i * subLineHeight}" fill="${theme.subtitleColor}" font-size="${subFontSize}" font-weight="400" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(line)}</text>`)
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${theme.bgStart}" stop-opacity="${hasPhotoBg ? '0.88' : '1'}"/>
        <stop offset="50%" stop-color="${theme.bgMid}" stop-opacity="${hasPhotoBg ? '0.82' : '1'}"/>
        <stop offset="100%" stop-color="${theme.bgEnd}" stop-opacity="${hasPhotoBg ? '0.90' : '1'}"/>
      </linearGradient>
      <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${theme.accent}"/>
        <stop offset="100%" stop-color="${theme.accentSecondary || theme.accentBright}"/>
      </linearGradient>
      <radialGradient id="topGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${theme.accent}" stop-opacity="${theme.mode === 'light' ? '0.12' : '0.24'}"/>
        <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="secGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${theme.accentSecondary || theme.accent}" stop-opacity="${theme.mode === 'light' ? '0.10' : '0.22'}"/>
        <stop offset="100%" stop-color="${theme.accentSecondary || theme.accent}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="baubleGold" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#f8e3a8"/>
        <stop offset="55%" stop-color="#e6c16d"/>
        <stop offset="100%" stop-color="#8a6518"/>
      </radialGradient>
    </defs>

    <!-- Background Gradient / Scrim -->
    <rect width="${W}" height="${H}" fill="url(#bgGrad)"/>

    <!-- Grid / Architectural Lines / Festive Decorations -->
    ${buildDecorationsSvg(W, H, theme)}

    <!-- Double Hairline Outer Frame -->
    <rect x="${frameOuter}" y="${frameOuter}" width="${W - frameOuter * 2}" height="${H - frameOuter * 2}" rx="${isTech ? 18 : 28}" fill="none" stroke="${theme.frameColor}" stroke-width="${isTech ? 1.8 : 2}"/>
    <rect x="${frameInner}" y="${frameInner}" width="${W - frameInner * 2}" height="${H - frameInner * 2}" rx="${isTech ? 12 : 20}" fill="none" stroke="${theme.frameColor}" stroke-width="0.9" stroke-opacity="0.5"/>
    ${cornerFlourishes(W, H, frameOuter + 22, theme.accent, isTech)}

    <!-- Accent Bar -->
    <rect x="${cx - 42}" y="${topBarY}" width="84" height="4" rx="2" fill="url(#accentGrad)"/>

    <!-- Institution / Department Kicker -->
    <text x="${cx}" y="${kickerY}" fill="${theme.accentBright}" font-size="${isLandscape ? 14 : 16}" font-weight="700" letter-spacing="4" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(state.kicker || 'OFFICIAL INVITATION')}</text>

    ${state.showBadge ? `
    <rect x="${Math.round(cx - badgeW / 2)}" y="${badgeY}" width="${badgeW}" height="${badgeH}" rx="21" fill="${theme.badgeBg}" stroke="${theme.badgeBorder}" stroke-width="1.3"/>
    <text x="${cx}" y="${badgeY + Math.round(badgeH / 2)}" fill="${theme.badgeText}" font-size="14.5" font-weight="700" letter-spacing="3" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(badgeLabel)}</text>
    ` : ''}

    <!-- Headline -->
    ${titleSvg}

    <!-- Clean Architectural Line Divider -->
    <line x1="${cx - 210}" y1="${dividerY}" x2="${cx - 30}" y2="${dividerY}" stroke="${theme.accent}" stroke-width="1.6" stroke-opacity="0.65"/>
    ${isTech
      ? `<rect x="${cx - 7}" y="${dividerY - 7}" width="14" height="14" transform="rotate(45 ${cx} ${dividerY})" fill="url(#accentGrad)"/>`
      : `<path d="M ${cx} ${dividerY - 12} L ${cx + 3.5} ${dividerY - 3.5} L ${cx + 12} ${dividerY} L ${cx + 3.5} ${dividerY + 3.5} L ${cx} ${dividerY + 12} L ${cx - 3.5} ${dividerY + 3.5} L ${cx - 12} ${dividerY} L ${cx - 3.5} ${dividerY - 3.5} Z" fill="${theme.accentBright}"/>`}
    <line x1="${cx + 30}" y1="${dividerY}" x2="${cx + 210}" y2="${dividerY}" stroke="${theme.accent}" stroke-width="1.6" stroke-opacity="0.65"/>

    <!-- Subtitle -->
    ${subtitleSvg}

    <!-- Event Highlights Chips -->
    ${highlightsSvg}

    ${state.showMeta ? `
    <!-- Details Card -->
    <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="20" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.5"/>
    ${isLandscape ? `
      ${vectorCalendarIcon(cardX + 44, cardY + cardH / 2, theme.accentBright)}
      <text x="${cardX + 68}" y="${cardY + cardH / 2}" fill="${theme.titleColor}" font-size="19" font-weight="700" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" dominant-baseline="central">${escapeXml(state.dateText)}</text>
      <line x1="${cardX + Math.round(cardW * 0.34)}" y1="${cardY + 16}" x2="${cardX + Math.round(cardW * 0.34)}" y2="${cardY + cardH - 16}" stroke="${theme.cardBorder}" stroke-width="1.2"/>
      ${vectorClockIcon(cardX + Math.round(cardW * 0.34) + 34, cardY + cardH / 2, theme.accentBright)}
      <text x="${cardX + Math.round(cardW * 0.34) + 58}" y="${cardY + cardH / 2}" fill="${theme.titleColor}" font-size="19" font-weight="600" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" dominant-baseline="central">${escapeXml(timeVal)}</text>
      <line x1="${cardX + Math.round(cardW * 0.65)}" y1="${cardY + 16}" x2="${cardX + Math.round(cardW * 0.65)}" y2="${cardY + cardH - 16}" stroke="${theme.cardBorder}" stroke-width="1.2"/>
      ${vectorPinIcon(cardX + Math.round(cardW * 0.65) + 34, cardY + cardH / 2, theme.accentBright)}
      <text x="${cardX + Math.round(cardW * 0.65) + 58}" y="${cardY + cardH / 2}" fill="${theme.subtitleColor}" font-size="18" font-weight="600" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" dominant-baseline="central">${escapeXml(state.venueText)}</text>
    ` : `
      <!-- Top Row: Date | Time -->
      ${vectorCalendarIcon(cardX + Math.round(cardW * 0.25) - Math.min(130, Math.round((state.dateText || '').length * 6.2)) - 14, cardY + 45, theme.accentBright)}
      <text x="${cardX + Math.round(cardW * 0.25) + 12}" y="${cardY + 46}" fill="${theme.titleColor}" font-size="22" font-weight="700" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(state.dateText)}</text>
      <line x1="${cx}" y1="${cardY + 22}" x2="${cx}" y2="${cardY + 68}" stroke="${theme.cardBorder}" stroke-width="1.2"/>
      ${vectorClockIcon(cardX + Math.round(cardW * 0.75) - Math.min(132, Math.round((timeVal || '').length * 5.8)) - 14, cardY + 45, theme.accentBright)}
      <text x="${cardX + Math.round(cardW * 0.75) + 12}" y="${cardY + 46}" fill="${theme.titleColor}" font-size="21" font-weight="600" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(timeVal)}</text>
      <!-- Divider -->
      <line x1="${cardX + 36}" y1="${cardY + 84}" x2="${cardX + cardW - 36}" y2="${cardY + 84}" stroke="${theme.cardBorder}" stroke-width="1.1"/>
      <!-- Bottom Row: Venue -->
      ${vectorPinIcon(cx - Math.min(cardW / 2 - 48, Math.round((state.venueText || '').length * 5.7)) - 14, cardY + 120, theme.accentBright)}
      <text x="${cx + 12}" y="${cardY + 122}" fill="${theme.subtitleColor}" font-size="22" font-weight="600" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(state.venueText)}</text>
    `}
    ` : ''}

    ${state.showCta ? `
    <rect x="${ctaX}" y="${ctaY}" width="${ctaW}" height="${ctaH}" rx="${Math.round(ctaH / 2)}" fill="${theme.ctaBg}"/>
    <text x="${cx}" y="${ctaY + Math.round(ctaH / 2)}" fill="${theme.ctaText}" font-size="${isLandscape ? 19 : 21}" font-weight="700" letter-spacing="0.8" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(ctaTextStr)}</text>
    ` : ''}

    <!-- Footer Line -->
    <line x1="${frameInner + 80}" y1="${footerY - 22}" x2="${W - frameInner - 80}" y2="${footerY - 22}" stroke="${theme.cardBorder}" stroke-width="0.9" stroke-opacity="0.7"/>
    <text x="${cx}" y="${footerY}" fill="${theme.accentBright}" font-size="${isLandscape ? 12 : 13.5}" font-weight="700" letter-spacing="3.2" opacity="0.82" font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(state.footerText || 'ALL ARE CORDIALLY INVITED')}</text>
  </svg>`;

  const outputPath = path.join(uploadsDir, `poster-${Date.now()}-${uuidv4()}.png`);
  const composites = [];
  if (hasPhotoBg) composites.push({ input: Buffer.from(svg), top: 0, left: 0 });
  if (hasLogo) {
    const logoPng = await buildCircularLogoBuffer(state.logoImagePath, logoSize, theme.accent);
    composites.push({ input: logoPng, top: logoTopY, left: Math.round((W - logoSize) / 2) });
  }

  if (hasPhotoBg) {
    const basePhoto = await sharp(state.bgImagePath).resize(W, H, { fit: 'cover', position: 'center' }).toBuffer();
    await sharp(basePhoto).composite(composites).png().toFile(outputPath);
  } else if (composites.length > 0) {
    await sharp(Buffer.from(svg)).composite(composites).png().toFile(outputPath);
  } else {
    await sharp(Buffer.from(svg)).png().toFile(outputPath);
  }

  const studioTemplate = {
    name: state.title.slice(0, 48),
    width: W,
    height: H,
    template_data: {
      backgroundColor: theme.bgStart,
      layers: [
        { id: 'poster-backdrop', type: 'rect', name: 'Backdrop Frame', x: frameOuter, y: frameOuter, width: W - frameOuter * 2, height: H - frameOuter * 2, fill: theme.bgMid, stroke: theme.accent, strokeWidth: 2, cornerRadius: 20 },
        { id: 'poster-kicker', type: 'text', name: 'Header Kicker', x: 80, y: kickerY - 12, width: W - 160, text: state.kicker || 'OFFICIAL INVITATION', fontSize: 16, fontFamily: 'Inter', fontStyle: 'bold', fill: theme.accentBright },
        { id: 'poster-title', type: 'text', name: 'Poster Title', x: 80, y: titleStartY - Math.round(titleFontSize * 0.5), width: W - 160, text: state.title, fontSize: titleFontSize, fontFamily: (state.fontStyle || theme.fontStyle) === 'serif' ? 'Georgia' : 'Inter', fontStyle: 'bold', fill: theme.titleColor },
        { id: 'poster-subtitle', type: 'text', name: 'Poster Subtitle', x: 100, y: subtitleStartY - 14, width: W - 200, text: state.subtitle, fontSize: subFontSize, fontFamily: 'Inter', fontStyle: 'normal', fill: theme.subtitleColor },
        ...(state.showMeta ? [{ id: 'poster-meta', type: 'text', name: 'Date, Time & Venue', x: cardX + 24, y: cardY + 34, width: cardW - 48, text: `${state.dateText}  |  ${timeVal}\n${state.venueText}`, fontSize: 21, fontFamily: 'Inter', fontStyle: 'bold', fill: theme.titleColor }] : []),
        ...(state.showCta ? [{ id: 'poster-cta-bg', type: 'rect', name: 'CTA Button', x: ctaX, y: ctaY, width: ctaW, height: ctaH, fill: theme.ctaBg, cornerRadius: Math.round(ctaH / 2) }, { id: 'poster-cta-text', type: 'text', name: 'CTA Label', x: ctaX + 24, y: ctaY + 18, width: ctaW - 48, text: ctaTextStr, fontSize: 20, fontFamily: 'Inter', fontStyle: 'bold', fill: theme.ctaText }] : [])
      ]
    }
  };

  return {
    outputPath,
    outFilename: path.basename(outputPath),
    themeName: theme.name,
    themeMode: theme.mode,
    width: W,
    height: H,
    studioTemplate
  };
}

export function getAvailablePosterThemes() {
  return Object.entries(POSTER_THEMES).map(([key, val]) => ({
    key,
    name: val.name,
    mode: val.mode,
    accent: val.accent
  }));
}
