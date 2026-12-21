import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Globe,
  MessageSquare,
  Sparkles,
  Bot,
  X,
  Maximize2,
  Minimize2,
  Paperclip,
  FolderOpen,
  Send,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Scissors,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Zap,
  RotateCw,
  Sun,
  Layers,
  ChevronDown,
  Trash2,
  RefreshCw,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Square,
  Palette,
  Music,
  Film,
  Archive
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatBytes } from '../../utils/formatters';
import { convertImageOffline } from '../../utils/offlineConverter';

const WELCOME_MESSAGE = {
  id: 'welcome',
  sender: 'assistant',
  text: `Vanakkam! Namaste! Namaskaram! Hello! 🤖✨\nI am your **MediaVault AI Copilot** — supporting **6 Languages**: English, Tanglish, தமிழ், हिन्दी, മലയാളം, and తెలుగు!\n\n**Create & Edit Posters (Dark / Light Themes):**\n• Tech Symposium 2027 poster ready panni tha\n• Tech Symposium 2027 पोस्टर बनाओ (Hindi)\n• Tech Symposium 2027 പോസ്റ്റർ ഉണ്ടാക്കൂ (Malayalam)\n• Tech Symposium 2027 పోస్టర్ చేయి (Telugu)\n• Light theme ah mathu / Dark theme ah mathu\n\n**Documents & Media Tools:**\n• Resume ready panni tha PDF-la\n• Project report Word-la create pannu\n• Background remove pannu, Transparent sticker, Word to PDF\n• Click the **Mic** icon to speak commands in any of the 6 languages!`,
  timestamp: ''
};

function sanitizeMessagesForCache(list = []) {
  return list
    .filter((m) => m && m.id !== 'welcome')
    .slice(-200)
    .map((m) => {
      const copy = { ...m };
      // Replace huge data URLs in localStorage cache with persistent vault download URL
      if (copy.downloadUrl && typeof copy.previewUrl === 'string' && copy.previewUrl.startsWith('data:')) {
        copy.previewUrl = copy.downloadUrl;
      }
      if (copy.attachment && typeof copy.attachment.previewUrl === 'string' && (copy.attachment.previewUrl.startsWith('blob:') || copy.attachment.previewUrl.startsWith('data:'))) {
        copy.attachment = {
          ...copy.attachment,
          previewUrl: copy.attachment.fileId ? `/api/files/${copy.attachment.fileId}/download` : null
        };
      }
      return copy;
    });
}

function renderFormattedText(text = '') {
  const lines = String(text || '').split('\n');
  return lines.map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    const nodes = tokens.map((tok, i) => {
      if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
        return (
          <strong key={i} className="font-bold">
            {tok.slice(2, -2)}
          </strong>
        );
      }
      if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
        const inner = tok.slice(1, -1).replace(/^["'“”]+|["'“”]+$/g, '');
        return (
          <span key={i} className="font-medium text-purple-800">
            {inner}
          </span>
        );
      }
      return tok.replace(/\*/g, '');
    });

    return (
      <React.Fragment key={lineIdx}>
        {nodes}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

const VOICE_LANGUAGES = [
  { id: 'en-IN', label: 'English', glyph: 'EN', full: 'English', sub: 'Indian English', badge: 'from-violet-600 to-purple-600' },
  { id: 'tanglish', label: 'Tanglish', glyph: 'Tg', full: 'Tanglish', sub: 'Tamil + English', badge: 'from-fuchsia-600 to-pink-600', speechCode: 'en-IN' },
  { id: 'ta-IN', label: 'தமிழ்', glyph: 'த', full: 'Tamil', sub: 'தமிழ் · HD Voice', badge: 'from-indigo-600 to-violet-600' },
  { id: 'hi-IN', label: 'हिन्दी', glyph: 'हि', full: 'Hindi', sub: 'हिन्दी · HD Voice', badge: 'from-amber-500 to-orange-600' },
  { id: 'ml-IN', label: 'മലയാളം', glyph: 'മ', full: 'Malayalam', sub: 'മലയാളം · HD Voice', badge: 'from-emerald-500 to-teal-600' },
  { id: 'te-IN', label: 'తెలుగు', glyph: 'తె', full: 'Telugu', sub: 'తెలుగు · HD Voice', badge: 'from-sky-500 to-blue-600' }
];

export function AICopilotChatbox({ initialOpen = false, standalone = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const historyStorageKey = user?.id ? `mediavault_copilot_history_${user.id}` : null;
  const [isOpen, setIsOpen] = useState(initialOpen || standalone);
  const [isMaximized, setIsMaximized] = useState(standalone);
  const [inputMessage, setInputMessage] = useState('');
  const [attachedFile, setAttachedFile] = useState(null); // { type: 'local', file, previewUrl, name, size } or { type: 'vault', fileId, name, size }
  const [isProcessing, setIsProcessing] = useState(false);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [vaultFiles, setVaultFiles] = useState([]);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [vaultCategory, setVaultCategory] = useState('all');

  // Voice Input (STT) & Voice Reply (TTS) — 6 Languages
  const [voiceLang, setVoiceLang] = useState(() => {
    try {
      const saved = localStorage.getItem('mediavault_voice_lang');
      return VOICE_LANGUAGES.some(l => l.id === saved) ? saved : 'en-IN';
    } catch {
      return 'en-IN';
    }
  });
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [loadingTtsMsgId, setLoadingTtsMsgId] = useState(null);
  const [voiceNotice, setVoiceNotice] = useState('');
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const voicesRef = useRef([]);
  const speechSessionRef = useRef(0);
  const speechTimerRef = useRef(null);
  const audioRef = useRef(null);
  const ttsAbortRef = useRef(null);
  const audioBlobCacheRef = useRef(new Map());

  // Active Poster State for multi-turn conversational editing
  const [activePosterState, setActivePosterState] = useState(null);
  const [activePosterTemplate, setActivePosterTemplate] = useState(null);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);

  const [messages, setMessages] = useState(() => [
    { ...WELCOME_MESSAGE, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
  ]);
  const [historyLoadedForUser, setHistoryLoadedForUser] = useState(null);

  // Load permanent per-user chat & poster history (instant localStorage + authoritative DB sync)
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    const welcome = {
      ...WELCOME_MESSAGE,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // 1. Instant local cache hydrate (0ms flicker on refresh/desktop restart)
    let hasCached = false;
    if (historyStorageKey) {
      try {
        const cachedRaw = localStorage.getItem(historyStorageKey);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (Array.isArray(cached.messages) && cached.messages.length > 0) {
            setMessages([welcome, ...cached.messages]);
            hasCached = true;
          }
          setActivePosterState(cached.posterState || null);
          setActivePosterTemplate(cached.posterTemplate || null);
        }
      } catch {}
    }
    if (!hasCached) {
      setMessages([welcome]);
      setActivePosterState(null);
      setActivePosterTemplate(null);
    }

    // 2. Authoritative database sync (survives cache clears, updates, and re-logins)
    (async () => {
      try {
        const res = await api.get('/assistant/history');
        if (cancelled || !res.data?.success) return;
        const dbMsgs = Array.isArray(res.data.messages) ? res.data.messages : [];
        setMessages(dbMsgs.length > 0 ? [welcome, ...dbMsgs] : [welcome]);
        setActivePosterState(res.data.posterState || null);
        setActivePosterTemplate(res.data.posterTemplate || null);
      } catch (err) {
        console.warn('Could not load AI Copilot DB history:', err?.message);
      } finally {
        if (!cancelled) setHistoryLoadedForUser(user.id);
      }
    })();

    return () => { cancelled = true; };
  }, [user?.id, historyStorageKey]);

  // Mirror chat & poster state to localStorage cache so nothing is lost even offline
  useEffect(() => {
    if (!historyStorageKey || !user?.id || historyLoadedForUser !== user.id) return;
    try {
      const payload = {
        messages: sanitizeMessagesForCache(messages),
        posterState: activePosterState || null,
        posterTemplate: activePosterTemplate || null,
        updatedAt: Date.now()
      };
      localStorage.setItem(historyStorageKey, JSON.stringify(payload));
    } catch {}
  }, [messages, activePosterState, activePosterTemplate, historyStorageKey, user?.id, historyLoadedForUser]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  // Persist selected voice language & close custom language popover on outside click / Escape
  useEffect(() => {
    try { localStorage.setItem('mediavault_voice_lang', voiceLang); } catch {}
  }, [voiceLang]);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleOutside = (e) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [langMenuOpen]);

  // Preload browser speech voices & cleanup speech synthesis / mic on unmount
  useEffect(() => {
    const loadVoices = () => {
      try {
        const list = window.speechSynthesis?.getVoices() || [];
        if (list.length) voicesRef.current = list;
      } catch {}
    };
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    }
    return () => {
      speechSessionRef.current += 1;
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
      try { ttsAbortRef.current?.abort(); } catch {}
      try {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
      } catch {}
      for (const url of audioBlobCacheRef.current.values()) {
        try { URL.revokeObjectURL(url); } catch {}
      }
      audioBlobCacheRef.current.clear();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
        try { window.speechSynthesis.cancel(); } catch {}
      }
      try { recognitionRef.current?.stop(); } catch {}
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      try {
        mediaStreamRef.current?.getTracks()?.forEach((t) => t.stop());
      } catch {}
    };
  }, []);

  const detectCharScript = (ch) => {
    const code = ch.codePointAt(0);
    if (code >= 0x0B80 && code <= 0x0BFF) return 'ta-IN';
    if (code >= 0x0900 && code <= 0x097F) return 'hi-IN';
    if (code >= 0x0D00 && code <= 0x0D7F) return 'ml-IN';
    if (code >= 0x0C00 && code <= 0x0C7F) return 'te-IN';
    if ((code >= 0x0041 && code <= 0x005A) || (code >= 0x0061 && code <= 0x007A)) return 'en-IN';
    return null; // neutral (space, digit, punctuation)
  };

  const cleanTextForSpeech = (text = '') =>
    String(text)
      .replace(/\*\*|\*/g, '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '')
      .replace(/\s*\/\s*/g, ' or ')
      .replace(/[—–]/g, ', ')
      .replace(/\n+/g, '. ')
      .replace(/[•●▪▸]/g, '. ')
      .replace(/([!?:;,])\s*\./g, '$1')
      .replace(/\.\s*\./g, '.')
      .replace(/,\s*\./g, '.')
      .replace(/\s+([.,!?;:])/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();

  const findBestVoice = (voices, langCode) => {
    const target = langCode.toLowerCase();
    const prefix = target.slice(0, 2);
    if (prefix === 'en') {
      return (
        voices.find(v => v.lang?.toLowerCase() === 'en-in') ||
        voices.find(v => v.lang?.toLowerCase() === 'en-us') ||
        voices.find(v => v.lang?.toLowerCase() === 'en-gb') ||
        voices.find(v => v.lang?.toLowerCase().startsWith('en')) ||
        null
      );
    }
    return (
      voices.find(v => v.lang?.toLowerCase() === target) ||
      voices.find(v => v.lang?.toLowerCase().startsWith(prefix)) ||
      null
    );
  };

  const chunkText = (str, maxLen = 170) => {
    const text = str.trim();
    if (!text) return [];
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
          // Split overly long sentence cleanly on commas/spaces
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
  };

  const splitIntoSpeechSegments = (clean) => {
    const rawSegments = [];
    let currentLang = null;
    let buf = '';

    for (const ch of clean) {
      const script = detectCharScript(ch);
      if (script && currentLang && script !== currentLang) {
        if (buf.trim()) rawSegments.push({ lang: currentLang, text: buf.trim() });
        buf = ch;
        currentLang = script;
      } else {
        if (script && !currentLang) currentLang = script;
        buf += ch;
      }
    }
    if (buf.trim()) {
      rawSegments.push({ lang: currentLang || 'en-IN', text: buf.trim() });
    }

    // Remove empty punctuation-only segments and chunk long runs cleanly
    const result = [];
    for (const seg of rawSegments) {
      const hasReadable = /[\p{L}\p{N}]/u.test(seg.text);
      if (!hasReadable) continue;
      for (const chunk of chunkText(seg.text)) {
        result.push({ lang: seg.lang, text: chunk });
      }
    }
    return result;
  };

  const stopSpeaking = () => {
    speechSessionRef.current += 1;
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    try { ttsAbortRef.current?.abort(); } catch {}
    ttsAbortRef.current = null;
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current = null;
      }
    } catch {}
    try { window.speechSynthesis?.cancel(); } catch {}
    setLoadingTtsMsgId(null);
    setSpeakingMsgId(null);
  };

  const speakWithBrowserFallback = (clean, msgId, sessionId) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNotice('Voice playback is not supported in this browser.');
      setSpeakingMsgId(null);
      return;
    }

    const run = () => {
      if (sessionId !== speechSessionRef.current) return;
      const liveVoices = window.speechSynthesis.getVoices() || [];
      const voices = liveVoices.length ? liveVoices : voicesRef.current;
      if (liveVoices.length) voicesRef.current = liveVoices;

      const segments = splitIntoSpeechSegments(clean);
      const missingLangs = new Set();
      const queue = [];

      for (const seg of segments) {
        const voice = findBestVoice(voices, seg.lang);
        if (voice) {
          queue.push({ text: seg.text, voice, lang: voice.lang || seg.lang });
        } else if (seg.lang === 'en-IN') {
          queue.push({ text: seg.text, voice: null, lang: 'en-IN' });
        } else {
          const langNames = { 'ta-IN': 'Tamil', 'hi-IN': 'Hindi', 'ml-IN': 'Malayalam', 'te-IN': 'Telugu' };
          missingLangs.add(langNames[seg.lang] || seg.lang);
        }
      }

      if (!queue.length) {
        const missingList = Array.from(missingLangs).join(', ') || 'this language';
        setVoiceNotice(`No ${missingList} voice is available offline.`);
        setTimeout(() => setVoiceNotice(''), 4500);
        setSpeakingMsgId(null);
        return;
      }

      setSpeakingMsgId(msgId);
      let idx = 0;
      const speakNext = () => {
        if (sessionId !== speechSessionRef.current) return;
        if (idx >= queue.length) {
          setSpeakingMsgId(null);
          return;
        }
        const item = queue[idx++];
        const utterance = new SpeechSynthesisUtterance(item.text);
        if (item.voice) {
          utterance.voice = item.voice;
          utterance.lang = item.voice.lang;
        } else {
          utterance.lang = item.lang;
        }
        utterance.rate = 0.98;
        utterance.pitch = 1.0;
        utterance.onend = () => { if (sessionId === speechSessionRef.current) speakNext(); };
        utterance.onerror = () => { if (sessionId === speechSessionRef.current) speakNext(); };
        try { window.speechSynthesis.speak(utterance); } catch { setSpeakingMsgId(null); }
      };
      speakNext();
    };
    speechTimerRef.current = setTimeout(run, 60);
  };

  const speakText = async (text, msgId = null) => {
    if ((speakingMsgId && msgId && speakingMsgId === msgId) || (loadingTtsMsgId && msgId && loadingTtsMsgId === msgId)) {
      stopSpeaking();
      return;
    }

    const clean = cleanTextForSpeech(text);
    if (!clean) return;

    stopSpeaking();
    const sessionId = speechSessionRef.current;
    const preferredLang = voiceLang === 'tanglish' ? 'en-IN' : voiceLang;
    const cacheKey = `${preferredLang}::${clean}`;

    // 1. Primary: Studio-grade Microsoft Edge Neural TTS via backend (/api/assistant/tts)
    try {
      let audioUrl = audioBlobCacheRef.current.get(cacheKey);
      if (!audioUrl) {
        setLoadingTtsMsgId(msgId);
        const controller = new AbortController();
        ttsAbortRef.current = controller;
        const res = await api.post(
          '/assistant/tts',
          { text, lang: preferredLang },
          { responseType: 'blob', signal: controller.signal, timeout: 25000 }
        );
        if (sessionId !== speechSessionRef.current) return;
        const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'audio/mpeg' });
        if (!blob.size) throw new Error('Empty neural audio response');
        audioUrl = URL.createObjectURL(blob);
        audioBlobCacheRef.current.set(cacheKey, audioUrl);
        if (audioBlobCacheRef.current.size > 20) {
          const oldestKey = audioBlobCacheRef.current.keys().next().value;
          try { URL.revokeObjectURL(audioBlobCacheRef.current.get(oldestKey)); } catch {}
          audioBlobCacheRef.current.delete(oldestKey);
        }
      }

      if (sessionId !== speechSessionRef.current) return;
      setLoadingTtsMsgId(null);
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      audio.onended = () => {
        if (sessionId === speechSessionRef.current) {
          audioRef.current = null;
          setSpeakingMsgId(null);
        }
      };
      audio.onerror = () => {
        if (sessionId === speechSessionRef.current) {
          audioRef.current = null;
          setSpeakingMsgId(null);
        }
      };
      setSpeakingMsgId(msgId);
      await audio.play();
      return;
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'AbortError' || err?.name === 'CanceledError') {
        return;
      }
      if (sessionId !== speechSessionRef.current) return;
      setLoadingTtsMsgId(null);
      // 2. Graceful offline fallback: per-script browser SpeechSynthesis
      speakWithBrowserFallback(clean, msgId, sessionId);
    }
  };

  const startLocalWhisperRecording = async () => {
    if (!navigator?.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceNotice('Microphone recording is not supported on this device.');
      setTimeout(() => setVoiceNotice(''), 4000);
      return;
    }

    try {
      setVoiceNotice('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '');
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      mediaRecorderRef.current = recorder;

      // Collect audio chunks cleanly every 200ms so stop() finalizes immediately
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        setIsListening(false);
        try { stream.getTracks().forEach((t) => t.stop()); } catch {}
        mediaStreamRef.current = null;

        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        audioChunksRef.current = [];
        if (blob.size < 800) {
          setVoiceNotice('No speech captured. Please speak and click Stop.');
          setTimeout(() => setVoiceNotice(''), 3500);
          return;
        }

        const activeLangLabel = VOICE_LANGUAGES.find(l => l.id === voiceLang)?.full || 'English';
        setVoiceNotice(`Transcribing ${activeLangLabel} with local AI...`);
        try {
          const fd = new FormData();
          fd.append('file', blob, `voice-${Date.now()}.webm`);
          fd.append('lang', voiceLang);
          const res = await api.post('/assistant/stt', fd, { timeout: 60000 });
          if (res.data?.success && res.data.transcript) {
            setInputMessage((prev) => `${prev ? prev.trim() + ' ' : ''}${res.data.transcript}`.trimStart());
            setVoiceNotice('');
          } else {
            setVoiceNotice(res.data?.message || 'Could not understand speech. Try again.');
            setTimeout(() => setVoiceNotice(''), 4000);
          }
        } catch (err) {
          const msg = err?.response?.data?.message || 'Local voice transcription failed. Please try again.';
          setVoiceNotice(msg);
          setTimeout(() => setVoiceNotice(''), 4500);
        }
      };

      recorder.start(200);
      setIsListening(true);
    } catch (err) {
      setIsListening(false);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setVoiceNotice('Microphone permission denied. Please allow mic access in Windows/app settings.');
      } else {
        setVoiceNotice('Could not start microphone. Please check your mic device.');
      }
      setTimeout(() => setVoiceNotice(''), 4500);
    }
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      try { recognitionRef.current?.stop(); } catch {}
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      setIsListening(false);
      return;
    }

    const isElectron = typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent || '');
    const SpeechRecognition = typeof window !== 'undefined'
      ? (window.SpeechRecognition || window.webkitSpeechRecognition)
      : null;

    // Electron/Desktop lacks Google's proprietary cloud Speech API key — use local Whisper AI directly!
    if (isElectron || !SpeechRecognition) {
      startLocalWhisperRecording();
      return;
    }

    try {
      setVoiceNotice('');
      const selectedVoiceObj = VOICE_LANGUAGES.find(l => l.id === voiceLang) || VOICE_LANGUAGES[0];
      const recognition = new SpeechRecognition();
      recognition.lang = selectedVoiceObj.speechCode || selectedVoiceObj.id;
      recognition.interimResults = true;
      recognition.continuous = false;
      const baseInput = inputMessage ? `${inputMessage.trim()} ` : '';

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInputMessage(`${baseInput}${transcript}`.trimStart());
      };
      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'network') {
          // Seamless fallback to local offline Whisper AI when browser cloud STT is blocked/offline
          setVoiceNotice('Switching to local AI microphone...');
          startLocalWhisperRecording();
          return;
        }
        if (event.error === 'not-allowed') {
          setVoiceNotice('Microphone permission denied. Please allow mic access in browser settings.');
        } else if (event.error !== 'no-speech') {
          setVoiceNotice(`Voice input error: ${event.error}`);
        }
        setTimeout(() => setVoiceNotice(''), 4000);
      };
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      startLocalWhisperRecording();
    }
  };

  const handleOpenPosterInDesignStudio = (studioTemplate) => {
    const tmpl = studioTemplate || activePosterTemplate;
    if (!tmpl) return;
    sessionStorage.setItem('active_studio_template', JSON.stringify(tmpl));
    if (!standalone) setIsOpen(false);
    navigate('/image-editor');
  };

  // Load vault files for picker
  const loadVaultFiles = async () => {
    setVaultLoading(true);
    try {
      const res = await api.get('/files', { params: { limit: 50 } });
      if (res.data?.success) {
        setVaultFiles(res.data.files || []);
      }
    } catch (err) {
      console.error('Failed to load vault files:', err);
    } finally {
      setVaultLoading(false);
    }
  };

  const handleOpenVaultPicker = () => {
    loadVaultFiles();
    setVaultModalOpen(true);
  };

  const handleSelectVaultFile = (file) => {
    setAttachedFile({
      type: 'vault',
      fileId: file.id,
      name: file.original_name,
      size: file.file_size,
      category: file.file_category,
      previewUrl: `/api/files/${file.id}/download`
    });
    setVaultModalOpen(false);
  };

  // Local file selection
  const handleLocalFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const previewUrl = isImage ? URL.createObjectURL(file) : null;

    setAttachedFile({
      type: 'local',
      file,
      previewUrl,
      name: file.name,
      size: file.size
    });

    e.target.value = '';
  };

  const removeAttachment = () => {
    if (attachedFile?.previewUrl && attachedFile.type === 'local') {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }
    setAttachedFile(null);
  };

  const handleSendMessage = async (customPrompt) => {
    const msgText = (customPrompt || inputMessage).trim();
    if (!msgText && !attachedFile) return;

    const userMsgId = 'msg-' + Date.now();
    const currentAttachment = attachedFile;

    const userMessage = {
      id: userMsgId,
      sender: 'user',
      text: msgText || (currentAttachment ? `Edit attached file: ${currentAttachment.name}` : ''),
      attachment: currentAttachment,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputMessage('');
    setIsProcessing(true);

    try {
      const formData = new FormData();
      formData.append('message', msgText);

      if (activePosterState) {
        formData.append('posterState', JSON.stringify(activePosterState));
      }

      if (currentAttachment?.type === 'local' && currentAttachment.file) {
        formData.append('file', currentAttachment.file);
      } else if (currentAttachment?.type === 'vault' && currentAttachment.fileId) {
        formData.append('fileId', currentAttachment.fileId);
      }

      const res = await api.post('/assistant/chat', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      const assistantReply = {
        id: 'reply-' + Date.now(),
        sender: 'assistant',
        text: res.data.reply,
        operation: res.data.operation,
        previewUrl: res.data.previewUrl,
        downloadUrl: res.data.downloadUrl,
        outFilename: res.data.outFilename,
        outExt: res.data.outExt,
        size: res.data.size,
        metadata: res.data.metadata,
        studioTemplate: res.data.studioTemplate || null,
        posterState: res.data.posterState || null,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages((prev) => [...prev, assistantReply]);

      if (voiceReplyEnabled && res.data.reply) {
        speakText(res.data.reply, assistantReply.id);
      }

      if (res.data.posterState) {
        setActivePosterState(res.data.posterState);
        if (res.data.studioTemplate) {
          setActivePosterTemplate(res.data.studioTemplate);
        }
      }

      // If output is generated (and not a poster edit flow), offer to use it as the next active attachment
      if (res.data.file) {
        window.dispatchEvent(new CustomEvent('files-uploaded'));
        if (!res.data.posterState) {
          setAttachedFile({
            type: 'vault',
            fileId: res.data.file.id,
            name: res.data.outFilename,
            size: res.data.size,
            category: res.data.file.file_category,
            previewUrl: res.data.previewUrl || `/api/files/${res.data.file.id}/download`
          });
        }
      }
    } catch (err) {
      console.warn('AI Copilot network request failed, checking offline in-browser fallback:', err);

      // Offline In-Browser Canvas / Blob Fallback
      if (currentAttachment?.file && currentAttachment.file instanceof File) {
        const lower = msgText.toLowerCase();
        const isSticker = lower.includes('sticker') || lower.includes('ஸ்டிக்கர்');
        const isBw = lower.includes('black and white') || lower.includes('grayscale') || lower.includes('karupu');
        const isPng = lower.includes('png');
        const isJpg = lower.includes('jpg') || lower.includes('jpeg');
        const isWebp = lower.includes('webp');

        if (isSticker || isBw || isPng || isJpg || isWebp) {
          try {
            const targetFormat = isSticker ? 'webp' : (isPng ? 'png' : (isJpg ? 'jpg' : 'webp'));
            const offlineRes = await convertImageOffline(currentAttachment.file, targetFormat, {
              asSticker: isSticker,
              grayscale: isBw
            });

            const offlineReply = {
              id: 'reply-' + Date.now(),
              sender: 'assistant',
              text: `⚡ [Offline Mode Active] Internet connection illama in-browser engine use panni unga request-ah successfully process panniten! Keela iruka preview pathutu download pannikonga! ✨`,
              operation: isSticker ? 'Offline Transparent Sticker' : (isBw ? 'Offline Grayscale' : `Offline Convert to ${targetFormat.toUpperCase()}`),
              previewUrl: offlineRes.previewUrl,
              downloadUrl: offlineRes.downloadUrl,
              outFilename: offlineRes.filename,
              outExt: targetFormat,
              size: offlineRes.size,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };

            setMessages((prev) => [...prev, offlineReply]);
            return;
          } catch (offlineErr) {
            console.warn('Offline chat processing failed:', offlineErr);
          }
        }
      }

      const errorMsg = {
        id: 'err-' + Date.now(),
        sender: 'assistant',
        isError: true,
        text: err.response?.data?.message || err.message || 'Operation failed. Please try again with a valid file or clear instruction.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // If collapsed in floating mode, show launcher button anchored to the bottom-right corner
  if (!isOpen && !standalone) {
    const launcherNode = (
      <div
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[9999]"
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          left: 'auto',
          zIndex: 9999
        }}
      >
        <button
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center gap-2.5 sm:gap-3 px-4 sm:px-5 py-3 sm:py-3.5 rounded-full bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 text-white shadow-xl shadow-purple-600/30 hover:shadow-purple-600/50 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer border border-white/20"
        >
          <span className="relative flex h-2.5 w-2.5 sm:h-3 sm:w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 sm:h-3 sm:w-3 bg-emerald-400"></span>
          </span>
          <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-white animate-bounce" style={{ animationDuration: '3s' }} />
          <span className="font-bold text-xs sm:text-sm tracking-wide">AI Copilot</span>
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-200 group-hover:rotate-12 transition-transform" />
        </button>
      </div>
    );

    return typeof document !== 'undefined' ? createPortal(launcherNode, document.body) : launcherNode;
  }

  const containerClasses = standalone
    ? 'w-full h-full flex flex-col bg-white rounded-2xl sm:rounded-3xl border border-surface-200 shadow-xl overflow-hidden'
    : isMaximized
      ? 'fixed inset-2 sm:inset-10 z-[9999] flex flex-col bg-white rounded-2xl sm:rounded-3xl border border-surface-200 shadow-2xl overflow-hidden'
      : 'fixed bottom-3 sm:bottom-6 right-2.5 sm:right-6 z-[9999] w-[calc(100vw-20px)] sm:w-[440px] max-w-[440px] h-[580px] sm:h-[640px] max-h-[calc(100dvh-24px)] sm:max-h-[88vh] flex flex-col bg-white rounded-2xl sm:rounded-3xl border border-surface-200 shadow-2xl shadow-purple-950/15 overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200';

  const containerStyles = !standalone
    ? isMaximized
      ? { zIndex: 9999 }
      : {
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          left: 'auto',
          zIndex: 9999
        }
    : undefined;

  const chatboxContent = (
    <>
      <div className={containerClasses} style={containerStyles}>
        {/* Chatbox Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 bg-gradient-to-r from-purple-700 via-indigo-600 to-purple-800 text-white select-none">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-inner shrink-0">
              <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-xs sm:text-sm leading-tight truncate">MediaVault AI Copilot</h3>
              </div>
              <p className="text-[10px] sm:text-[11px] text-purple-200/90 leading-tight mt-0.5 truncate">
                EN • Tanglish • தமிழ் • हिन्दी • മലയാളം • తెలుగు
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                const next = !voiceReplyEnabled;
                setVoiceReplyEnabled(next);
                if (!next) stopSpeaking();
              }}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                voiceReplyEnabled
                  ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-300/40'
                  : 'text-purple-200 hover:text-white hover:bg-white/10'
              }`}
              title={voiceReplyEnabled ? 'Voice replies ON (click to mute)' : 'Enable voice replies (TTS)'}
            >
              {voiceReplyEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            {!standalone && (
              <button
                onClick={() => setIsMaximized(!isMaximized)}
                className="p-1.5 rounded-lg text-purple-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title={isMaximized ? 'Restore size' : 'Maximize'}
              >
                {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
            {!standalone && (
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-purple-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Active Poster Editing Bar */}
        {activePosterState && (
          <div className="px-4 py-2 bg-indigo-50/90 border-b border-indigo-100 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 text-indigo-600 shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-indigo-950 truncate leading-tight">
                  Editing Poster: {activePosterState.title}
                </p>
                <p className="text-[10px] text-indigo-600 truncate">
                  {activePosterState.width}×{activePosterState.height} • Say "title mathu", "red theme podu", "date podu"
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleSendMessage('Light theme ah mathu')}
                disabled={isProcessing}
                className="px-2 py-1 rounded-lg bg-white hover:bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[10px] cursor-pointer"
                title="Switch poster to Light Theme"
              >
                Light
              </button>
              <button
                type="button"
                onClick={() => handleSendMessage('Dark theme ah mathu')}
                disabled={isProcessing}
                className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] cursor-pointer"
                title="Switch poster to Dark Theme"
              >
                Dark
              </button>
              <button
                type="button"
                onClick={() => handleOpenPosterInDesignStudio(activePosterTemplate)}
                className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] cursor-pointer"
              >
                Canvas
              </button>
              <button
                type="button"
                onClick={() => { setActivePosterState(null); setActivePosterTemplate(null); }}
                className="p-1 rounded-md text-indigo-400 hover:text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                title="Stop editing this poster"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Attached Active File Bar (if any) */}
        {attachedFile && (
          <div className="px-4 py-2.5 bg-purple-50/80 border-b border-purple-100 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-purple-200 text-purple-700 flex items-center justify-center shrink-0 overflow-hidden">
                {attachedFile.previewUrl && attachedFile.name.match(/\.(jpg|jpeg|png|webp)$/i) ? (
                  <img src={attachedFile.previewUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
              </div>
              <div className="min-w-0 truncate">
                <p className="font-bold text-purple-950 truncate leading-tight">{attachedFile.name}</p>
                <p className="text-[10px] text-purple-600 leading-tight">
                  {attachedFile.size ? formatBytes(attachedFile.size) : 'Ready'} • Active for next command
                </p>
              </div>
            </div>
            <button
              onClick={removeAttachment}
              className="p-1 rounded-md text-purple-400 hover:text-purple-700 hover:bg-purple-200/50 transition-colors cursor-pointer"
              title="Remove attachment"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Message Feed Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-surface-50/60">
          {messages.map((m) => {
            const isUser = m.sender === 'user';
            return (
              <div
                key={m.id}
                className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                )}

                <div className={`max-w-[85%] space-y-2 ${isUser ? 'items-end' : 'items-start'}`}>
                  {/* Message Bubble */}
                  <div
                    className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-sm ${isUser
                        ? 'bg-purple-600 text-white rounded-br-none'
                        : m.isError
                          ? 'bg-red-50 text-red-700 border border-red-200 rounded-bl-none'
                          : 'bg-white text-surface-900 border border-surface-200/80 rounded-bl-none'
                      }`}
                  >
                    {/* User attachment pill */}
                    {isUser && m.attachment && (
                      <div className="mb-2 p-2 rounded-xl bg-white/15 border border-white/20 flex items-center gap-2 text-xs">
                        <div className="w-6 h-6 rounded bg-white/20 flex items-center justify-center text-white shrink-0 overflow-hidden">
                          {m.attachment.previewUrl && m.attachment.name.match(/\.(jpg|jpeg|png|webp)$/i) ? (
                            <img src={m.attachment.previewUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <FileText className="w-3 h-3" />
                          )}
                        </div>
                        <span className="truncate font-semibold text-[11px]">{m.attachment.name}</span>
                      </div>
                    )}

                    <div className="leading-relaxed">
                      {isUser ? m.text : renderFormattedText(m.text)}
                    </div>

                    {/* Assistant Result Card (if operation generated output) */}
                    {!isUser && m.previewUrl && (
                      <div className="mt-3 p-3 bg-surface-50 rounded-xl border border-surface-200 space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-surface-700">
                          <span className="flex items-center gap-1.5 text-purple-700">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            {m.operation || 'Result Output'}
                          </span>
                          {m.size && <span className="text-surface-500">{formatBytes(m.size)}</span>}
                        </div>

                        {/* ATS Score Meter Card for Resume Outputs */}
                        {typeof m.metadata?.atsScore === 'number' && (
                          <div className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 border border-emerald-200/80 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                                  ATS Compatibility Score
                                </p>
                                <p className="text-[11px] font-semibold text-surface-700">
                                  {m.metadata.templateName} • {m.metadata.atsGrade}
                                </p>
                              </div>
                              <div className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-extrabold text-sm shadow-sm shrink-0">
                                {m.metadata.atsScore}/100
                              </div>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-emerald-200/70 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all"
                                style={{ width: `${Math.min(100, Math.max(0, m.metadata.atsScore))}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Visual Media Preview */}
                        {m.outExt && ['webp', 'png', 'jpg', 'jpeg', 'gif'].includes(m.outExt.toLowerCase()) ? (
                          <div className="p-3 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:10px_10px] rounded-lg border border-surface-200 flex items-center justify-center min-h-[140px] max-h-[220px]">
                            <img
                              src={m.previewUrl}
                              alt="Output Preview"
                              className="max-h-[200px] max-w-full object-contain rounded-md drop-shadow-md"
                            />
                          </div>
                        ) : m.outExt && ['mp4', 'mov', 'webm'].includes(m.outExt.toLowerCase()) ? (
                          <div className="p-3 bg-white rounded-lg border border-purple-200 space-y-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                                <Film className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-xs text-surface-900 truncate">{m.outFilename}</p>
                                <p className="text-[10px] text-surface-500 uppercase">{m.outExt} Video Stream</p>
                              </div>
                            </div>
                            <video controls src={m.previewUrl || m.downloadUrl} className="w-full max-h-56 rounded-lg bg-black" />
                          </div>
                        ) : m.outExt && ['mp3', 'wav', 'ogg', 'aac'].includes(m.outExt.toLowerCase()) ? (
                          <div className="p-3 bg-white rounded-lg border border-purple-200 space-y-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                <Volume2 className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-xs text-surface-900 truncate">{m.outFilename}</p>
                                <p className="text-[10px] text-surface-500 uppercase">Spoken MP3 Audio Narration</p>
                              </div>
                            </div>
                            <audio controls src={m.previewUrl || m.downloadUrl} className="w-full h-8 rounded" />
                          </div>
                        ) : m.outExt && ['zip', 'rar', 'tar', 'gz'].includes(m.outExt.toLowerCase()) ? (
                          <div className="p-3 bg-white rounded-lg border border-amber-200 flex items-center gap-3">
                            <Archive className="w-8 h-8 text-amber-600" />
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-surface-900 truncate">{m.outFilename}</p>
                              <p className="text-[10px] text-surface-500 uppercase">Compressed ZIP Archive</p>
                            </div>
                          </div>
                        ) : m.outExt && ['xlsx', 'xls', 'csv'].includes(m.outExt.toLowerCase()) ? (
                          <div className="p-3 bg-white rounded-lg border border-emerald-200 flex items-center gap-3">
                            <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-surface-900 truncate">{m.outFilename}</p>
                              <p className="text-[10px] text-surface-500 uppercase">{m.outExt} Spreadsheet</p>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 bg-white rounded-lg border border-surface-200 flex items-center gap-3">
                            <FileText className="w-8 h-8 text-purple-600" />
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-surface-900 truncate">{m.outFilename}</p>
                              <p className="text-[10px] text-surface-500 uppercase">{m.outExt} Document</p>
                            </div>
                          </div>
                        )}

                        {/* Download & Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {m.downloadUrl && (
                            <a
                              href={m.downloadUrl}
                              download={m.outFilename || true}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-colors shadow-sm cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download File
                            </a>
                          )}
                          {m.studioTemplate && (
                            <button
                              type="button"
                              onClick={() => handleOpenPosterInDesignStudio(m.studioTemplate)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-colors shadow-sm cursor-pointer"
                            >
                              <Palette className="w-3.5 h-3.5" />
                              Edit in Design Studio
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 px-1">
                    <span className="text-[10px] text-surface-400">{m.timestamp}</span>
                    {!isUser && m.text && (
                      <button
                        type="button"
                        onClick={() => speakText(m.text, m.id)}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-surface-400 hover:text-purple-600 transition-colors cursor-pointer"
                        title={
                          loadingTtsMsgId === m.id
                            ? 'Generating voice...'
                            : speakingMsgId === m.id
                              ? 'Stop speaking'
                              : 'Listen in natural HD voice'
                        }
                      >
                        {loadingTtsMsgId === m.id ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin text-purple-600" />
                            <span className="text-purple-600">Loading...</span>
                          </>
                        ) : speakingMsgId === m.id ? (
                          <>
                            <Square className="w-2.5 h-2.5 fill-current text-purple-600" />
                            <span className="text-purple-600">Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Typing / Processing Indicator */}
          {isProcessing && (
            <div className="flex items-center gap-2 text-xs text-purple-600 bg-purple-50/80 p-3 rounded-2xl border border-purple-100 w-fit">
              <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
              <span className="font-semibold">Processing instruction & editing file...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3 bg-white border-t border-surface-200 space-y-1.5">
          {(isListening || voiceNotice) && (
            <div className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-[11px] font-semibold ${
              isListening
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}>
              <span className="flex items-center gap-2">
                {isListening && <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />}
                {isListening
                  ? `Listening (${VOICE_LANGUAGES.find(l => l.id === voiceLang)?.label || 'EN'})... Speak now`
                  : voiceNotice}
              </span>
              {isListening && (
                <button type="button" onClick={toggleVoiceInput} className="underline cursor-pointer">
                  Stop
                </button>
              )}
            </div>
          )}

          <div className="flex items-end gap-1.5 bg-surface-50 rounded-2xl p-2 border border-surface-200 focus-within:border-purple-500 focus-within:ring-2 focus-within:ring-purple-500/20 transition-all">
            {/* Attachment & Voice Language buttons */}
            <div className="flex items-center gap-0.5 pb-1">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleLocalFileChange}
                className="hidden"
                accept="*/*"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 rounded-xl text-surface-500 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
                title="Attach file from computer"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleOpenVaultPicker}
                className="p-1.5 rounded-xl text-surface-500 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
                title="Select from MediaVault"
              >
                <FolderOpen className="w-4 h-4" />
              </button>
              {/* Unique Custom Language Dropdown Popover */}
              <div ref={langMenuRef} className="relative">
                {(() => {
                  const activeLang = VOICE_LANGUAGES.find(l => l.id === voiceLang) || VOICE_LANGUAGES[0];
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => setLangMenuOpen(prev => !prev)}
                        aria-haspopup="listbox"
                        aria-expanded={langMenuOpen}
                        aria-label="Voice input language"
                        data-testid="language-dropdown-trigger"
                        className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border shadow-sm ${
                          langMenuOpen
                            ? 'bg-purple-50 border-purple-400 text-purple-800 ring-2 ring-purple-200'
                            : 'bg-white hover:bg-purple-50/70 border-surface-200 hover:border-purple-300 text-surface-800'
                        }`}
                        title="Select voice & chat language"
                      >
                        <span className={`w-5 h-5 rounded-full bg-gradient-to-br ${activeLang.badge} text-white text-[9px] font-extrabold flex items-center justify-center shadow-sm`}>
                          {activeLang.glyph}
                        </span>
                        <span className="max-w-[66px] truncate">{activeLang.label}</span>
                        <ChevronDown className={`w-3 h-3 text-purple-500 transition-transform duration-200 ${langMenuOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {langMenuOpen && (
                        <div
                          role="listbox"
                          aria-label="Choose language"
                          className="absolute bottom-full left-0 mb-2.5 w-[330px] sm:w-[388px] rounded-2xl bg-white/95 backdrop-blur-xl border border-purple-200/80 shadow-2xl shadow-purple-900/15 p-2.5 z-[10000]"
                        >
                          <div className="flex items-center justify-between px-2 pb-2 mb-1.5 border-b border-surface-100">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-surface-600">
                              <Globe className="w-3.5 h-3.5 text-purple-600" />
                              Voice &amp; Chat Language
                            </span>
                            <span className="text-[10px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                              6 Languages
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            {VOICE_LANGUAGES.map((l) => {
                              const selected = l.id === voiceLang;
                              return (
                                <button
                                  key={l.id}
                                  type="button"
                                  role="option"
                                  aria-selected={selected}
                                  onClick={() => {
                                    setVoiceLang(l.id);
                                    setLangMenuOpen(false);
                                  }}
                                  className={`group flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                                    selected
                                      ? 'bg-gradient-to-br from-purple-50 to-indigo-50 border-purple-400 shadow-sm ring-1 ring-purple-200'
                                      : 'bg-surface-50/70 hover:bg-purple-50/60 border-transparent hover:border-purple-200'
                                  }`}
                                >
                                  <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${l.badge} text-white text-xs font-extrabold flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-105`}>
                                    {l.glyph}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className={`text-xs font-bold truncate ${selected ? 'text-purple-900' : 'text-surface-800'}`}>
                                      {l.full}
                                    </p>
                                    <p className="text-[9.5px] text-surface-500 truncate">
                                      {l.sub}
                                    </p>
                                  </div>
                                  {selected && (
                                    <span className="w-4 h-4 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">
                                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Message input */}
            <textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type or click Mic: 'Poster ready pannu', 'Title mathu', 'Resume PDF-la tha'..."
              rows={1}
              className="flex-1 bg-transparent text-xs sm:text-sm text-surface-900 placeholder:text-surface-400 focus:outline-none resize-none max-h-24 py-1.5"
            />

            {/* Voice Microphone button */}
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={isProcessing}
              className={`p-2 rounded-xl transition-all cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse shadow-md shadow-red-500/30'
                  : 'bg-surface-200/80 hover:bg-purple-100 text-surface-700 hover:text-purple-700'
              }`}
              title={isListening ? 'Stop voice recording' : `Speak command (${VOICE_LANGUAGES.find(l => l.id === voiceLang)?.full || 'English'})`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {/* Send button */}
            <button
              type="button"
              onClick={() => handleSendMessage()}
              disabled={isProcessing || (!inputMessage.trim() && !attachedFile)}
              className="p-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:hover:bg-purple-600 text-white transition-all shadow-md shadow-purple-600/20 cursor-pointer shrink-0"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Select from Vault Modal */}
      {vaultModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-950/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[80vh] flex flex-col shadow-2xl border border-surface-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-surface-200">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-purple-600" />
                <h3 className="font-bold text-base text-surface-900">Select File from MediaVault</h3>
              </div>
              <button
                onClick={() => setVaultModalOpen(false)}
                className="p-1.5 rounded-xl text-surface-400 hover:text-surface-700 hover:bg-surface-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter categories */}
            <div className="flex items-center gap-2 px-6 py-2.5 bg-surface-50 border-b border-surface-200 overflow-x-auto text-xs">
              {['all', 'photos', 'documents'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setVaultCategory(cat)}
                  className={`px-3 py-1 rounded-full font-bold capitalize transition-all cursor-pointer ${vaultCategory === cat
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'bg-white text-surface-600 hover:bg-surface-100'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Files List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {vaultLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2 text-surface-400">
                  <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
                  <span className="text-xs font-semibold">Loading your vault files...</span>
                </div>
              ) : vaultFiles.length === 0 ? (
                <div className="text-center py-12 text-surface-400 text-xs">
                  No files found in MediaVault. Upload one to get started!
                </div>
              ) : (
                vaultFiles
                  .filter((f) => {
                    if (vaultCategory === 'photos') return f.file_category === 'photos';
                    if (vaultCategory === 'documents') return f.file_category === 'documents';
                    return true;
                  })
                  .map((f) => (
                    <div
                      key={f.id}
                      onClick={() => handleSelectVaultFile(f)}
                      className="flex items-center justify-between p-3 rounded-2xl border border-surface-200 hover:border-purple-300 hover:bg-purple-50/50 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                          {f.file_category === 'photos' ? (
                            <ImageIcon className="w-4 h-4" />
                          ) : f.original_name.endsWith('.pdf') ? (
                            <FileText className="w-4 h-4 text-red-500" />
                          ) : (
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-surface-900 group-hover:text-purple-700 truncate">
                            {f.original_name}
                          </p>
                          <p className="text-[10px] text-surface-400">
                            {formatBytes(f.file_size)} • {f.extension?.toUpperCase() || 'FILE'}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-purple-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        Select →
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );

  return (!standalone && typeof document !== 'undefined')
    ? createPortal(chatboxContent, document.body)
    : chatboxContent;
}

