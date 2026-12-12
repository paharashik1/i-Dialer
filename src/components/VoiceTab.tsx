import { useEffect, useRef, useState } from 'react';
import { Phone, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import {
  formatNumberForSpeech,
  isLikelyTtsPromptEcho,
  parseVoiceCommand,
  parseVoiceConfirmation,
  toEnglishScript,
  type Contact,
  type VoiceResult,
} from '../voiceCommand';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  maxAlternatives: number;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type VoicePersonaId = 'Zephyr' | 'Kore' | 'Puck';

const VOICE_PERSONA_STORAGE_KEY = 'idialer_chatgpt_voice_persona_v1';

const VOICE_PERSONAS: Array<{ id: VoicePersonaId; label: string; desc: string }> = [
  { id: 'Zephyr', label: 'Breeze', desc: 'Warm' },
  { id: 'Kore', label: 'Sol', desc: 'Calm' },
  { id: 'Puck', label: 'Cove', desc: 'Bright' },
];

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

let speechSynthesisUnlocked = false;
let cachedBestVoice: SpeechSynthesisVoice | null = null;
let sharedAudioEl: HTMLAudioElement | null = null;

// Client-side WAV Blob URL cache so repeated prompts play with zero delay
const clientTtsUrlCache = new Map<string, string>();
const MAX_CLIENT_TTS_CACHE = 40;

function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
  }
  return sharedAudioEl;
}

function cacheBlobUrl(key: string, url: string): void {
  if (clientTtsUrlCache.has(key)) return;
  clientTtsUrlCache.set(key, url);
  while (clientTtsUrlCache.size > MAX_CLIENT_TTS_CACHE) {
    const oldestKey = clientTtsUrlCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldUrl = clientTtsUrlCache.get(oldestKey);
    clientTtsUrlCache.delete(oldestKey);
    if (oldUrl) {
      try {
        URL.revokeObjectURL(oldUrl);
      } catch {
        // Ignore
      }
    }
  }
}

function pickBestNaturalWebVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return cachedBestVoice;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const v of voices) {
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    if (!lang.startsWith('en')) continue;

    let score = 0;
    if (lang === 'en-in' || lang.startsWith('en-in')) score += 110;
    else if (lang === 'en-gb') score += 30;
    else if (lang === 'en-us') score += 20;
    else score += 10;

    if (name.includes('india')) score += 45;
    if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 45;
    if (name.includes('neerja') || name.includes('prabhat') || name.includes('rishi') || name.includes('isha') || name.includes('kavya') || name.includes('veena')) score += 50;
    if (name.includes('google')) score += 34;
    if (name.includes('enhanced') || name.includes('premium')) score += 24;
    if (name.includes('espeak') || name.includes('compact') || name.includes('legacy')) score -= 45;

    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }

  if (best) cachedBestVoice = best;
  return best;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickBestNaturalWebVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    pickBestNaturalWebVoice();
  };
}

// Unlock HTML5 Audio + speechSynthesis synchronously inside a direct user tap
export function unlockVoiceSpeech(): void {
  pickBestNaturalWebVoice();
  const audio = getSharedAudioElement();
  if (audio && !speechSynthesisUnlocked) {
    try {
      // Tiny silent WAV data URI unlocks iOS/Android Chrome HTML5 audio playback
      audio.src =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      audio.volume = 0;
      void audio.play().then(() => {
        audio.pause();
        audio.volume = 1;
      }).catch(() => {
        audio.volume = 1;
      });
    } catch {
      // Ignore
    }
  }
  if (speechSynthesisUnlocked) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.resume();
    const primer = new SpeechSynthesisUtterance(' ');
    primer.volume = 0;
    primer.rate = 2;
    window.speechSynthesis.speak(primer);
    speechSynthesisUnlocked = true;
  } catch {
    // Ignore browser quirks
  }
}

type VoiceStage =
  | 'idle'
  | 'listening_command'
  | 'speaking_prompt'
  | 'speaking_and_listening'
  | 'listening_confirm'
  | 'calling';

type SpeechTone = 'prompt' | 'calling' | 'calm';

interface SpeechChunk {
  text: string;
  contactIndex: number; // -1 for question/prompt chunk
}

interface VoiceOverlayProps {
  open: boolean;
  listenToken: number;
  contacts: Contact[];
  useRealTelLinks: boolean;
  onCall: (number: string, name?: string | null, programmatic?: boolean) => void;
  onClose: () => void;
}

export function VoiceOverlay({
  open,
  listenToken,
  contacts,
  useRealTelLinks,
  onCall,
  onClose,
}: VoiceOverlayProps) {
  const [stage, setStage] = useState<VoiceStage>('idle');
  const [voicePersona, setVoicePersona] = useState<VoicePersonaId>(() => {
    try {
      const saved = localStorage.getItem(VOICE_PERSONA_STORAGE_KEY);
      if (saved === 'Zephyr' || saved === 'Kore' || saved === 'Puck') return saved;
    } catch {
      // Ignore
    }
    return 'Zephyr';
  });
  const [heardEnglish, setHeardEnglish] = useState('');
  const [interimEnglish, setInterimEnglish] = useState('');
  const [promptText, setPromptText] = useState('');
  const [replyEnglish, setReplyEnglish] = useState('');
  const [callingBanner, setCallingBanner] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [pendingResult, setPendingResult] = useState<VoiceResult | null>(null);
  const [speakingIndex, setSpeakingIndex] = useState<number>(-1);
  const [bgListeningActive, setBgListeningActive] = useState(false);
  const [typedInput, setTypedInput] = useState('');

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const sessionIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const confirmRetryRef = useRef(0);
  const bgRestartCountRef = useRef(0);
  const pendingRef = useRef<VoiceResult | null>(null);
  const isTtsSpeakingRef = useRef(false);
  const activeSpokenIndexRef = useRef(-1);
  const activeChunkStartedAtRef = useRef(0);
  const activeTtsAbortRef = useRef<AbortController | null>(null);
  const voicePersonaRef = useRef<VoicePersonaId>(voicePersona);

  pendingRef.current = pendingResult;
  voicePersonaRef.current = voicePersona;

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_PERSONA_STORAGE_KEY, voicePersona);
    } catch {
      // Ignore
    }
  }, [voicePersona]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  };

  const stopRecognitionOnly = () => {
    const rec = recRef.current;
    recRef.current = null;
    setBgListeningActive(false);
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
  };

  const stopTtsOnly = () => {
    isTtsSpeakingRef.current = false;
    activeSpokenIndexRef.current = -1;
    setSpeakingIndex(-1);
    if (activeTtsAbortRef.current) {
      try {
        activeTtsAbortRef.current.abort();
      } catch {
        // Ignore
      }
      activeTtsAbortRef.current = null;
    }
    const audio = getSharedAudioElement();
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore
    }
  };

  const stopAll = () => {
    sessionIdRef.current += 1;
    clearTimers();
    stopRecognitionOnly();
    stopTtsOnly();
  };

  const resetUiState = () => {
    confirmRetryRef.current = 0;
    bgRestartCountRef.current = 0;
    setPendingResult(null);
    pendingRef.current = null;
    setHeardEnglish('');
    setInterimEnglish('');
    setReplyEnglish('');
    setPromptText('');
    setCallingBanner(null);
    setStatusNote(null);
    setSpeakingIndex(-1);
    setBgListeningActive(false);
    setTypedInput('');
  };

  // Start listening immediately whenever opened via the glowing mic button
  useEffect(() => {
    if (open && listenToken > 0) {
      resetUiState();
      startCommandListening();
    } else if (!open) {
      stopAll();
      setStage('idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, listenToken]);

  useEffect(() => {
    return () => {
      stopAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetches ChatGPT-grade neural WAV audio from our Gemini 3.8 TTS server route (with client cache)
  const fetchNeuralTtsUrl = async (
    text: string,
    tone: SpeechTone,
    signal: AbortSignal
  ): Promise<string | null> => {
    const voice = voicePersonaRef.current;
    const key = `${voice}|${tone}|${text}`;
    const cached = clientTtsUrlCache.get(key);
    if (cached) return cached;

    try {
      const resp = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice, tone }),
        signal,
      });
      if (!resp.ok) return null;
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('audio')) return null;
      const blob = await resp.blob();
      if (blob.size < 100) return null;
      const url = URL.createObjectURL(blob);
      cacheBlobUrl(key, url);
      return url;
    } catch {
      return null;
    }
  };

  const playAudioUrl = (
    url: string,
    expectedSession: number,
    isCallingAnnouncement: boolean,
    onDone: () => void
  ): boolean => {
    const audio = getSharedAudioElement();
    if (!audio) return false;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      audio.onended = null;
      audio.onerror = null;
      if (sessionIdRef.current !== expectedSession) return;
      schedule(() => {
        if (sessionIdRef.current === expectedSession) onDone();
      }, isCallingAnnouncement ? 140 : 120);
    };

    const fallbackId = schedule(finish, isCallingAnnouncement ? 4200 : 7500);
    audio.onended = () => {
      window.clearTimeout(fallbackId);
      finish();
    };
    audio.onerror = () => {
      window.clearTimeout(fallbackId);
      finish();
    };
    audio.volume = 1;
    audio.src = url;
    void audio.play().catch(() => {
      window.clearTimeout(fallbackId);
      finish();
    });
    return true;
  };

  const speakBrowserFallback = (
    message: string,
    expectedSession: number,
    isCallingAnnouncement: boolean,
    onDone: () => void
  ) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      schedule(() => {
        if (sessionIdRef.current === expectedSession) onDone();
      }, isCallingAnnouncement ? 700 : 850);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();

      const utter = new SpeechSynthesisUtterance(message);
      const naturalVoice = pickBestNaturalWebVoice();
      if (naturalVoice) {
        utter.voice = naturalVoice;
        utter.lang = naturalVoice.lang;
      } else {
        utter.lang = 'en-IN';
      }
      utter.rate = 0.98;
      utter.pitch = 1.0;
      utter.volume = 1;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (sessionIdRef.current !== expectedSession) return;
        schedule(() => {
          if (sessionIdRef.current === expectedSession) onDone();
        }, isCallingAnnouncement ? 160 : 140);
      };

      const fallbackMs = isCallingAnnouncement
        ? Math.min(2800, Math.max(1100, message.length * 80 + 450))
        : Math.min(4500, Math.max(1100, message.length * 88 + 650));
      const fallbackId = schedule(finish, fallbackMs);

      utter.onend = () => {
        window.clearTimeout(fallbackId);
        finish();
      };
      utter.onerror = () => {
        window.clearTimeout(fallbackId);
        finish();
      };

      window.speechSynthesis.speak(utter);
    } catch {
      schedule(() => {
        if (sessionIdRef.current === expectedSession) onDone();
      }, 600);
    }
  };

  const speakSingleUtterance = (
    message: string,
    expectedSession: number,
    tone: SpeechTone,
    onDone: () => void,
    prefetchedPromise?: Promise<string | null>
  ) => {
    const isCallingAnnouncement = tone === 'calling';
    const controller = new AbortController();
    activeTtsAbortRef.current = controller;

    const audioPromise =
      prefetchedPromise ?? fetchNeuralTtsUrl(message, tone, controller.signal);

    void audioPromise.then((url) => {
      if (sessionIdRef.current !== expectedSession || controller.signal.aborted) return;
      if (url && playAudioUrl(url, expectedSession, isCallingAnnouncement, onDone)) {
        return;
      }
      speakBrowserFallback(message, expectedSession, isCallingAnnouncement, onDone);
    });
  };

  const speakThen = (
    message: string,
    expectedSession: number,
    nextStage: 'speaking_prompt' | 'calling',
    tone: SpeechTone,
    onDone: () => void
  ) => {
    stopRecognitionOnly();
    setPromptText(message);
    setStage(nextStage);
    isTtsSpeakingRef.current = true;
    activeSpokenIndexRef.current = -1;
    setSpeakingIndex(-1);

    speakSingleUtterance(message, expectedSession, tone, () => {
      isTtsSpeakingRef.current = false;
      onDone();
    });
  };

  const announceAndCall = (number: string, name: string | null) => {
    stopAll();
    const mySession = sessionIdRef.current;
    const label = name ? toEnglishScript(name) : number;
    const spokenLabel = name ? label : formatNumberForSpeech(number);
    const callMsg = `Calling ${label}`;
    setPendingResult(null);
    pendingRef.current = null;
    setInterimEnglish('');
    setStatusNote(null);
    setCallingBanner(callMsg);
    speakThen(`Calling ${spokenLabel} now.`, mySession, 'calling', 'calling', () => {
      setStage('idle');
      setCallingBanner(null);
      onClose();
      onCall(number, name, true);
    });
  };

  // Speaks each result name one by one + asks who to call, while pre-fetching all neural audio chunks in parallel
  // and keeping Background Listening ON for instant ChatGPT-style barge-in
  const speakChunksWithBackgroundListening = (
    chunks: SpeechChunk[],
    displayPrompt: string,
    expectedSession: number
  ) => {
    setPromptText(displayPrompt);
    setStage('speaking_and_listening');
    bgRestartCountRef.current = 0;
    isTtsSpeakingRef.current = true;

    const batchAbort = new AbortController();
    activeTtsAbortRef.current = batchAbort;

    // Pre-fetch every chunk's Gemini neural TTS audio concurrently for seamless zero-gap speech
    const prefetched = chunks.map((chunk) =>
      fetchNeuralTtsUrl(chunk.text, 'prompt', batchAbort.signal)
    );

    // Start background listening concurrently so user can speak mid-speech ("bolte bolte") or after
    startBackgroundConfirmListening(expectedSession);

    const playChunk = (idx: number) => {
      if (sessionIdRef.current !== expectedSession || batchAbort.signal.aborted) return;
      if (idx >= chunks.length) {
        isTtsSpeakingRef.current = false;
        activeSpokenIndexRef.current = -1;
        setSpeakingIndex(-1);
        setStage('listening_confirm');
        if (!recRef.current) {
          startBackgroundConfirmListening(expectedSession);
        }
        return;
      }

      const chunk = chunks[idx];
      activeSpokenIndexRef.current = chunk.contactIndex;
      activeChunkStartedAtRef.current = Date.now();
      setSpeakingIndex(chunk.contactIndex);

      void prefetched[idx].then((url) => {
        if (sessionIdRef.current !== expectedSession || batchAbort.signal.aborted) return;
        const advance = () => {
          if (sessionIdRef.current !== expectedSession || batchAbort.signal.aborted) return;
          playChunk(idx + 1);
        };
        if (url && playAudioUrl(url, expectedSession, false, advance)) {
          return;
        }
        speakBrowserFallback(chunk.text, expectedSession, false, advance);
      });
    };

    playChunk(0);
  };

  const startCommandListening = () => {
    stopAll();
    const mySession = sessionIdRef.current;
    setStatusNote(null);
    setInterimEnglish('');

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStage('idle');
      setStatusNote('Is browser me mic voice API nahi hai — neeche naam ya number likho.');
      return;
    }

    let handled = false;
    let lastTranscript = '';

    try {
      const rec = new Ctor();
      rec.lang = 'hi-IN';
      rec.maxAlternatives = 5;
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        if (mySession !== sessionIdRef.current) return;
        const latest = event.results[event.results.length - 1];
        if (!latest) return;
        const alts: string[] = [];
        for (let i = 0; i < latest.length; i++) {
          const t = latest[i]?.transcript?.trim();
          if (t) alts.push(t);
        }
        if (alts[0]) {
          lastTranscript = alts[0];
          setInterimEnglish(toEnglishScript(alts[0]));
        }
        if (latest.isFinal && alts.length > 0 && !handled) {
          handled = true;
          stopRecognitionOnly();
          schedule(() => {
            if (mySession !== sessionIdRef.current) return;
            handleInitialAlternatives(alts, mySession);
          }, 180);
        }
      };

      rec.onerror = (ev) => {
        if (mySession !== sessionIdRef.current || handled) return;
        stopRecognitionOnly();
        setStage('idle');
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setStatusNote('Microphone permission allow karo, ya neeche type karo.');
        } else if (ev.error === 'no-speech') {
          setStatusNote('Kuch sunai nahi diya — orb par tap karke dobara bolo.');
        } else {
          setStatusNote('Voice sunne me dikkat aayi — orb par tap karo.');
        }
      };

      rec.onend = () => {
        if (mySession !== sessionIdRef.current || handled) return;
        stopRecognitionOnly();
        const cleaned = lastTranscript.trim();
        if (cleaned) {
          handled = true;
          schedule(() => {
            if (mySession !== sessionIdRef.current) return;
            handleInitialAlternatives([cleaned], mySession);
          }, 160);
        } else {
          setStage('idle');
        }
      };

      recRef.current = rec;
      setStage('listening_command');
      rec.start();
    } catch {
      setStage('idle');
      setStatusNote('Mic start nahi ho paaya — orb tap karo ya neeche likho.');
    }
  };

  const startBackgroundConfirmListening = (expectedSession: number) => {
    if (sessionIdRef.current !== expectedSession) return;
    stopRecognitionOnly();

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      if (!isTtsSpeakingRef.current) {
        setStage('idle');
        setStatusNote('Is browser me mic voice API nahi hai — neeche naam likh kar confirm karo.');
      }
      return;
    }

    let resolved = false;
    let lastTranscript = '';

    try {
      const rec = new Ctor();
      rec.lang = 'hi-IN';
      rec.maxAlternatives = 5;
      rec.interimResults = true;
      rec.continuous = true;

      const evaluateCandidate = (alts: string[], isFinal: boolean) => {
        if (resolved || sessionIdRef.current !== expectedSession) return;
        const currentPending = pendingRef.current;
        if (!currentPending || currentPending.kind === 'no_match') return;

        const outcome = parseVoiceConfirmation(alts, currentPending);
        const speakingNow = isTtsSpeakingRef.current;

        if (outcome.kind === 'cancel') {
          if (speakingNow && isLikelyTtsPromptEcho(alts, currentPending, -1, 0, -1)) return;
          resolved = true;
          stopAll();
          const nextSession = sessionIdRef.current;
          setReplyEnglish(outcome.heardEnglish);
          setPendingResult(null);
          pendingRef.current = null;
          speakThen('Alright, cancelled.', nextSession, 'speaking_prompt', 'calm', () => {
            setStage('idle');
            onClose();
          });
          return;
        }

        if (outcome.kind === 'call') {
          if (speakingNow) {
            const ageMs = Date.now() - activeChunkStartedAtRef.current;
            if (
              isLikelyTtsPromptEcho(
                alts,
                currentPending,
                activeSpokenIndexRef.current,
                ageMs,
                outcome.matchedIndex
              )
            ) {
              return;
            }
          }
          resolved = true;
          setReplyEnglish(outcome.heardEnglish);
          announceAndCall(outcome.number, outcome.name);
          return;
        }

        if (isFinal && !speakingNow) {
          const lower = alts.join(' ').toLowerCase();
          if (
            lower.includes('who would you like') ||
            lower.includes('would you like to call') ||
            lower.includes('would you like me to call') ||
            lower.includes('should i call') ||
            lower.includes('should i dial') ||
            lower.includes('i found') ||
            lower.includes('call this number')
          ) {
            return;
          }
          setReplyEnglish(outcome.heardEnglish);
          if (confirmRetryRef.current < 1) {
            confirmRetryRef.current += 1;
            setStatusNote(
              `Samajh nahi aaya ("${outcome.heardEnglish || 'nothing'}"). Kisko call karna hai? Naam bolo…`
            );
          }
        }
      };

      rec.onresult = (event) => {
        if (sessionIdRef.current !== expectedSession || resolved) return;
        const latest = event.results[event.results.length - 1];
        if (!latest) return;
        const alts: string[] = [];
        for (let i = 0; i < latest.length; i++) {
          const t = latest[i]?.transcript?.trim();
          if (t) alts.push(t);
        }
        if (alts[0]) {
          lastTranscript = alts[0];
          setInterimEnglish(toEnglishScript(alts[0]));
        }
        if (alts.length > 0) {
          evaluateCandidate(alts, latest.isFinal);
        }
      };

      rec.onerror = (ev) => {
        if (sessionIdRef.current !== expectedSession || resolved) return;
        stopRecognitionOnly();
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          if (!isTtsSpeakingRef.current) setStage('idle');
          setStatusNote('Microphone permission allow karo, ya contact par tap karo.');
          return;
        }
        if (
          (isTtsSpeakingRef.current || bgRestartCountRef.current < 3) &&
          pendingRef.current &&
          pendingRef.current.kind !== 'no_match'
        ) {
          if (!isTtsSpeakingRef.current) bgRestartCountRef.current += 1;
          schedule(() => {
            if (sessionIdRef.current === expectedSession && !resolved) {
              startBackgroundConfirmListening(expectedSession);
            }
          }, 260);
        } else if (!isTtsSpeakingRef.current) {
          setStage('idle');
          setStatusNote('Orb par tap karke naam bolo ya contact par tap karo.');
        }
      };

      rec.onend = () => {
        if (sessionIdRef.current !== expectedSession || resolved) return;
        stopRecognitionOnly();
        const cleaned = lastTranscript.trim();
        if (cleaned) {
          lastTranscript = '';
          evaluateCandidate([cleaned], true);
          if (resolved || sessionIdRef.current !== expectedSession) return;
        }
        if (
          (isTtsSpeakingRef.current || bgRestartCountRef.current < 3) &&
          pendingRef.current &&
          pendingRef.current.kind !== 'no_match'
        ) {
          if (!isTtsSpeakingRef.current) bgRestartCountRef.current += 1;
          schedule(() => {
            if (sessionIdRef.current === expectedSession && !resolved) {
              startBackgroundConfirmListening(expectedSession);
            }
          }, 220);
        } else if (!isTtsSpeakingRef.current) {
          setStage('idle');
        }
      };

      recRef.current = rec;
      setBgListeningActive(true);
      if (!isTtsSpeakingRef.current) {
        setStage('listening_confirm');
      }
      rec.start();
    } catch {
      setBgListeningActive(false);
      if (!isTtsSpeakingRef.current) {
        setStage('idle');
      }
    }
  };

  const handleInitialAlternatives = (alts: string[], expectedSession: number) => {
    const englishHeard = toEnglishScript(alts[0] ?? '');
    setHeardEnglish(englishHeard);
    setInterimEnglish('');
    setReplyEnglish('');
    setCallingBanner(null);
    setStatusNote(null);
    confirmRetryRef.current = 0;

    const parsed = parseVoiceCommand(alts, contacts);
    setPendingResult(parsed);
    pendingRef.current = parsed;

    if (parsed.kind === 'no_match') {
      speakThen(
        "Sorry, I couldn't find that contact. Please say the name once more.",
        expectedSession,
        'speaking_prompt',
        'calm',
        () => {
          setStage('idle');
        }
      );
      return;
    }

    if (parsed.kind === 'number') {
      const chunks: SpeechChunk[] = [
        { text: formatNumberForSpeech(parsed.number), contactIndex: 0 },
        { text: 'Should I dial this number?', contactIndex: -1 },
      ];
      speakChunksWithBackgroundListening(
        chunks,
        `${parsed.number} — Kya is number par call karna hai?`,
        expectedSession
      );
      return;
    }

    if (parsed.contacts.length === 1) {
      const targetName = toEnglishScript(parsed.contacts[0].name);
      const chunks: SpeechChunk[] = [
        { text: `I found ${targetName}.`, contactIndex: 0 },
        { text: `Should I call ${targetName}?`, contactIndex: -1 },
      ];
      speakChunksWithBackgroundListening(
        chunks,
        `I found ${targetName} — Kya inhe call karoon?`,
        expectedSession
      );
      return;
    }

    // Multiple matches: speak every contact name naturally in Indian English tone, then ask who to call
    const nameList = parsed.contacts.map((c) => toEnglishScript(c.name));
    const chunks: SpeechChunk[] = [
      ...nameList.map((n, idx) => ({
        text:
          idx === 0
            ? `I found ${n}`
            : idx === nameList.length - 1
              ? `and ${n}.`
              : n,
        contactIndex: idx,
      })),
      { text: 'Who would you like to call?', contactIndex: -1 },
    ];
    speakChunksWithBackgroundListening(
      chunks,
      `${nameList.join(', ')} — Aap kisko call karna chahte hain?`,
      expectedSession
    );
  };

  const handleManualConfirmAlternatives = (alts: string[], expectedSession: number) => {
    const currentPending = pendingRef.current;
    if (!currentPending || currentPending.kind === 'no_match') {
      setStage('idle');
      return;
    }

    setInterimEnglish('');
    const outcome = parseVoiceConfirmation(alts, currentPending);
    setReplyEnglish(outcome.heardEnglish);

    if (outcome.kind === 'cancel') {
      setPendingResult(null);
      pendingRef.current = null;
      speakThen('Alright, cancelled.', expectedSession, 'speaking_prompt', 'calm', () => {
        setStage('idle');
        onClose();
      });
      return;
    }

    if (outcome.kind === 'call') {
      announceAndCall(outcome.number, outcome.name);
      return;
    }

    setStage('idle');
    setStatusNote(
      `Samajh nahi aaya ("${outcome.heardEnglish || 'nothing'}"). Contact ka naam ya number (1, 2…) bolo.`
    );
  };

  const handleReset = () => {
    stopAll();
    resetUiState();
    setStage('idle');
  };

  const handleClose = () => {
    stopAll();
    resetUiState();
    setStage('idle');
    onClose();
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedInput.trim();
    if (!cleaned) return;
    unlockVoiceSpeech();
    setTypedInput('');
    stopAll();
    const mySession = sessionIdRef.current;
    if (pendingRef.current && pendingRef.current.kind !== 'no_match') {
      handleManualConfirmAlternatives([cleaned], mySession);
    } else {
      handleInitialAlternatives([cleaned], mySession);
    }
  };

  const handleOrbTap = () => {
    unlockVoiceSpeech();
    if (stage === 'calling') return;
    if (stage === 'speaking_and_listening') {
      // Interrupt AI speech right away (just like ChatGPT Voice Mode tap-to-interrupt)
      stopTtsOnly();
      setStage('listening_confirm');
      if (!recRef.current) {
        bgRestartCountRef.current = 0;
        startBackgroundConfirmListening(sessionIdRef.current);
      }
      return;
    }
    if (isListening || stage === 'speaking_prompt') {
      stopAll();
      setStage('idle');
    } else if (pendingResult && pendingResult.kind !== 'no_match') {
      bgRestartCountRef.current = 0;
      const s = ++sessionIdRef.current;
      startBackgroundConfirmListening(s);
    } else {
      startCommandListening();
    }
  };

  if (!open) return null;

  const isListening =
    stage === 'listening_command' ||
    stage === 'listening_confirm' ||
    stage === 'speaking_and_listening';
  const isSpeaking =
    stage === 'speaking_prompt' ||
    stage === 'speaking_and_listening' ||
    stage === 'calling';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI Voice Assistant"
      onClick={(e) => {
        if (e.target === e.currentTarget && stage !== 'calling') handleClose();
      }}
    >
      <div className="relative flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[32px] border border-white/10 bg-[#090B10] px-5 pt-3 pb-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:rounded-[32px]">
        {/* Ambient ChatGPT radial backdrop glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full blur-3xl transition-colors duration-700"
          style={{
            background:
              stage === 'calling'
                ? 'radial-gradient(circle, rgba(52,199,89,0.28) 0%, rgba(52,199,89,0) 70%)'
                : isSpeaking
                  ? 'radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(14,165,233,0) 72%)'
                  : 'radial-gradient(circle, rgba(59,130,246,0.26) 0%, rgba(59,130,246,0) 72%)',
          }}
        />

        {/* Top grab handle & minimal controls */}
        <div className="relative z-10 mx-auto mb-2 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
        <div className="relative z-10 flex items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-1.5">
            {(pendingResult || heardEnglish) && stage !== 'calling' ? (
              <button
                type="button"
                onClick={() => {
                  unlockVoiceSpeech();
                  resetUiState();
                  startCommandListening();
                }}
                className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 transition-colors hover:bg-white/15"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-1 text-xs font-medium text-sky-300/90">
                <Sparkles className="h-3.5 w-3.5" />
                Voice Mode
              </span>
            )}
          </div>

          {/* ChatGPT-style Voice Persona Picker */}
          {stage !== 'calling' && (
            <div className="inline-flex items-center rounded-full bg-white/8 p-0.5">
              {VOICE_PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setVoicePersona(p.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    voicePersona === p.id
                      ? 'bg-sky-400/25 text-sky-200'
                      : 'text-white/55 hover:text-white/85'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close voice"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto py-2">
          {/* Calling Confirmation Banner */}
          {callingBanner && (
            <div className="mb-4 flex items-center justify-center gap-2.5 rounded-2xl bg-[#34C759]/20 px-4 py-3 text-emerald-300 ring-1 ring-[#34C759]/40">
              <Phone className="h-4 w-4 fill-current" />
              <span className="text-base font-semibold tracking-tight">{callingBanner}</span>
            </div>
          )}

          {/* ChatGPT Iconic Fluid Sky-Blue Breathing Voice Orb */}
          <div className="flex flex-col items-center py-5 text-center">
            <div className="relative flex h-40 w-40 items-center justify-center">
              {(isListening || isSpeaking) && (
                <>
                  <span
                    aria-hidden="true"
                    className="chatgpt-orb-ripple pointer-events-none absolute inset-4 rounded-full border border-sky-300/35"
                    style={{
                      borderColor:
                        stage === 'calling'
                          ? 'rgba(52, 199, 89, 0.45)'
                          : 'rgba(125, 211, 252, 0.38)',
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="chatgpt-orb-ripple pointer-events-none absolute inset-4 rounded-full border"
                    style={{
                      animationDelay: '0.9s',
                      borderColor:
                        stage === 'calling'
                          ? 'rgba(52, 199, 89, 0.30)'
                          : 'rgba(56, 189, 248, 0.25)',
                    }}
                  />
                </>
              )}

              <button
                type="button"
                onClick={handleOrbTap}
                aria-label={isListening ? 'Tap to interrupt or pause' : 'Tap to speak'}
                className={`relative h-32 w-32 overflow-hidden rounded-full shadow-[0_0_50px_rgba(56,189,248,0.45)] transition-transform duration-300 active:scale-95 ${
                  isSpeaking
                    ? 'chatgpt-orb-speak'
                    : isListening
                      ? 'chatgpt-orb-breathe'
                      : ''
                }`}
                style={{
                  background:
                    stage === 'calling'
                      ? 'radial-gradient(circle at 35% 30%, #bbf7d0 0%, #34c759 48%, #047857 100%)'
                      : 'radial-gradient(circle at 32% 28%, #f8fafc 0%, #bae6fd 28%, #38bdf8 60%, #1d4ed8 100%)',
                  boxShadow:
                    stage === 'calling'
                      ? '0 0 55px rgba(52,199,89,0.52), inset 0 0 28px rgba(255,255,255,0.45)'
                      : '0 0 58px rgba(56,189,248,0.46), inset 0 0 30px rgba(255,255,255,0.55)',
                }}
              >
                {/* Swirling internal ChatGPT-like cloud layer */}
                <span
                  aria-hidden="true"
                  className="chatgpt-orb-cloud pointer-events-none absolute -inset-4 opacity-75 blur-md"
                  style={{
                    background:
                      stage === 'calling'
                        ? 'conic-gradient(from 0deg, rgba(255,255,255,0.7), rgba(16,185,129,0.2), rgba(187,247,208,0.75), rgba(5,150,105,0.25), rgba(255,255,255,0.7))'
                        : 'conic-gradient(from 0deg, rgba(255,255,255,0.82), rgba(14,165,233,0.18), rgba(186,230,253,0.78), rgba(37,99,235,0.28), rgba(255,255,255,0.82))',
                  }}
                />
                {stage === 'calling' && (
                  <span className="relative z-10 flex h-full w-full items-center justify-center">
                    <Phone className="h-9 w-9 fill-current text-white drop-shadow" />
                  </span>
                )}
              </button>
            </div>

            <p className="mt-2 text-base font-medium tracking-tight text-white/95">
              {stage === 'listening_command' && 'Listening… say a name or number'}
              {stage === 'speaking_prompt' && 'Speaking…'}
              {stage === 'speaking_and_listening' && 'Speaking · interrupt anytime'}
              {stage === 'listening_confirm' && 'Who would you like to call?'}
              {stage === 'calling' && (callingBanner ?? 'Calling…')}
              {stage === 'idle' &&
                (pendingResult && pendingResult.kind !== 'no_match'
                  ? 'Tap orb & say a name'
                  : 'Tap orb to speak')}
            </p>

            {bgListeningActive &&
              (stage === 'speaking_and_listening' || stage === 'listening_confirm') && (
                <p className="mt-1 text-[11px] font-medium text-sky-300/80">
                  Live listening active
                </p>
              )}

            {interimEnglish && isListening && (
              <p className="mt-2.5 rounded-full bg-sky-400/15 px-3.5 py-1 text-sm font-medium text-sky-200">
                &ldquo;{interimEnglish}&rdquo;
              </p>
            )}

            {promptText && stage !== 'calling' && (
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/75">
                {promptText}
              </p>
            )}

            {heardEnglish && stage !== 'listening_command' && stage !== 'calling' && (
              <p className="mt-1.5 text-xs text-white/45">
                Heard: <span className="text-white/80">&ldquo;{heardEnglish}&rdquo;</span>
                {replyEnglish ? (
                  <>
                    {' · '}You: <span className="text-white/80">&ldquo;{replyEnglish}&rdquo;</span>
                  </>
                ) : null}
              </p>
            )}

            {statusNote && (
              <p className="mt-2 max-w-xs text-xs text-amber-300/90">{statusNote}</p>
            )}
          </div>

          {/* Sleek Dark Glass Match Cards */}
          {pendingResult && stage !== 'calling' && (
            <div className="my-2 space-y-2.5">
              {pendingResult.kind === 'number' && (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                  <p className="text-xs font-medium text-white/50">Detected Number</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
                    {pendingResult.number}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-sm font-semibold text-white/85 hover:bg-white/15"
                    >
                      <X className="h-4 w-4" />
                      Cancel
                    </button>
                    {useRealTelLinks ? (
                      <a
                        href={`tel:${pendingResult.number.replace(/[^\d+*#]/g, '')}`}
                        onClick={() => {
                          onCall(pendingResult.number, null, false);
                          handleClose();
                        }}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-[#34C759] py-2.5 text-sm font-semibold text-white"
                      >
                        <Phone className="h-4 w-4 fill-current" />
                        Call
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          unlockVoiceSpeech();
                          announceAndCall(pendingResult.number, null);
                        }}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-[#34C759] py-2.5 text-sm font-semibold text-white"
                      >
                        <Phone className="h-4 w-4 fill-current" />
                        Call
                      </button>
                    )}
                  </div>
                </div>
              )}

              {pendingResult.kind === 'matches' && (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06]">
                  {pendingResult.contacts.map((c, idx) => {
                    const engName = toEnglishScript(c.name);
                    const isBeingSpoken = speakingIndex === idx;
                    const rowContent = (
                      <>
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-sm font-bold transition-colors ${
                            isBeingSpoken
                              ? 'bg-sky-400 text-[#090B10]'
                              : 'bg-white/12 text-sky-300'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-semibold text-white">
                            {engName}
                          </p>
                          <p className="font-mono text-xs tabular-nums text-white/55">
                            {c.number}
                          </p>
                        </div>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#34C759] text-white">
                          <Phone className="h-4 w-4 fill-current" />
                        </span>
                      </>
                    );

                    return (
                      <div
                        key={c.id}
                        className={isBeingSpoken ? 'bg-sky-400/15' : undefined}
                      >
                        {useRealTelLinks ? (
                          <a
                            href={`tel:${c.number.replace(/[^\d+*#]/g, '')}`}
                            onClick={() => {
                              onCall(c.number, c.name, false);
                              handleClose();
                            }}
                            className="flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.06]"
                          >
                            {rowContent}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              unlockVoiceSpeech();
                              announceAndCall(c.number, c.name);
                            }}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.06]"
                          >
                            {rowContent}
                          </button>
                        )}
                        {idx < pendingResult.contacts.length - 1 && (
                          <div className="ml-14 h-px bg-white/10" />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {pendingResult.kind === 'no_match' && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 text-center">
                  <p className="text-sm font-semibold text-white">No matching contact found</p>
                  <p className="mt-1 text-xs text-white/55">
                    Heard: &ldquo;{heardEnglish || 'nothing'}&rdquo; · Tap the orb to try again
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Minimal text fallback input */}
        {stage !== 'calling' && (
          <form onSubmit={handleManualSubmit} className="relative z-10 mt-2 flex items-center gap-2">
            <input
              type="text"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder={
                pendingResult && pendingResult.kind !== 'no_match'
                  ? 'Say or type name, 1, 2, yes…'
                  : 'Or type name / number…'
              }
              className="flex-1 rounded-full border border-white/10 bg-white/[0.08] px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400/60 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send voice command"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white transition-opacity hover:opacity-90"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
