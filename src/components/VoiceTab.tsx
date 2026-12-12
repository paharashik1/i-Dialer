import { useEffect, useRef, useState } from 'react';
import { Mic, Phone, RotateCcw, Send, Volume2, X } from 'lucide-react';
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
    if (lang === 'en-in' || lang.startsWith('en-in')) score += 50;
    else if (lang === 'en-gb') score += 30;
    else if (lang === 'en-us') score += 25;
    else score += 10;

    if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 45;
    if (name.includes('neerja') || name.includes('prabhat') || name.includes('rishi') || name.includes('isha')) score += 40;
    if (name.includes('google')) score += 32;
    if (name.includes('samantha') || name.includes('aria') || name.includes('jenny') || name.includes('enhanced') || name.includes('premium')) score += 28;
    if (name.includes('espeak') || name.includes('compact') || name.includes('legacy')) score -= 35;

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

// Unlock browser speechSynthesis synchronously inside a direct user tap
export function unlockVoiceSpeech(): void {
  pickBestNaturalWebVoice();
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

  pendingRef.current = pendingResult;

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

  const speakSingleUtterance = (
    message: string,
    expectedSession: number,
    isCallingAnnouncement: boolean,
    onDone: () => void
  ) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      schedule(() => {
        if (sessionIdRef.current === expectedSession) onDone();
      }, isCallingAnnouncement ? 750 : 900);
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
      utter.rate = 0.94;
      utter.pitch = 1.03;
      utter.volume = 1;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (sessionIdRef.current !== expectedSession) return;
        schedule(() => {
          if (sessionIdRef.current === expectedSession) onDone();
        }, isCallingAnnouncement ? 180 : 160);
      };

      const fallbackMs = isCallingAnnouncement
        ? Math.min(2800, Math.max(1200, message.length * 80 + 500))
        : Math.min(4500, Math.max(1200, message.length * 90 + 700));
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
      }, 650);
    }
  };

  const speakThen = (
    message: string,
    expectedSession: number,
    nextStage: 'speaking_prompt' | 'calling',
    onDone: () => void
  ) => {
    stopRecognitionOnly();
    setPromptText(message);
    setStage(nextStage);
    isTtsSpeakingRef.current = true;
    activeSpokenIndexRef.current = -1;
    setSpeakingIndex(-1);

    speakSingleUtterance(message, expectedSession, nextStage === 'calling', () => {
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
    speakThen(`Calling ${spokenLabel}`, mySession, 'calling', () => {
      setStage('idle');
      setCallingBanner(null);
      onClose();
      onCall(number, name, true);
    });
  };

  // Speaks each result name one by one + asks who to call, while background listening stays ON for barge-in
  const speakChunksWithBackgroundListening = (
    chunks: SpeechChunk[],
    displayPrompt: string,
    expectedSession: number
  ) => {
    setPromptText(displayPrompt);
    setStage('speaking_and_listening');
    bgRestartCountRef.current = 0;
    isTtsSpeakingRef.current = true;

    // Start background listening concurrently so user can speak mid-speech ("bolte bolte") or after
    startBackgroundConfirmListening(expectedSession);

    const playChunk = (idx: number) => {
      if (sessionIdRef.current !== expectedSession) return;
      if (idx >= chunks.length) {
        isTtsSpeakingRef.current = false;
        activeSpokenIndexRef.current = -1;
        setSpeakingIndex(-1);
        setStage('listening_confirm');
        // Ensure background listening is still running after TTS completes
        if (!recRef.current) {
          startBackgroundConfirmListening(expectedSession);
        }
        return;
      }

      const chunk = chunks[idx];
      activeSpokenIndexRef.current = chunk.contactIndex;
      activeChunkStartedAtRef.current = Date.now();
      setSpeakingIndex(chunk.contactIndex);

      speakSingleUtterance(chunk.text, expectedSession, false, () => {
        if (sessionIdRef.current !== expectedSession) return;
        playChunk(idx + 1);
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
      setStatusNote('Is browser me mic voice API nahi hai — neeche text me bolo ya likho.');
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
          }, 200);
        }
      };

      rec.onerror = (ev) => {
        if (mySession !== sessionIdRef.current || handled) return;
        stopRecognitionOnly();
        setStage('idle');
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setStatusNote('Microphone permission allow karo, ya neeche type karo.');
        } else if (ev.error === 'no-speech') {
          setStatusNote('Kuch sunai nahi diya — Mic par tap karke dobara bolo.');
        } else {
          setStatusNote('Voice sunne me dikkat aayi — Mic par dobara tap karo.');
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
          }, 180);
        } else {
          setStage('idle');
        }
      };

      recRef.current = rec;
      setStage('listening_command');
      rec.start();
    } catch {
      setStage('idle');
      setStatusNote('Mic start nahi ho paaya — Mic tap karo ya neeche likho.');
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
          speakThen('Okay, cancelled.', nextSession, 'speaking_prompt', () => {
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
          // Immediate barge-in or post-speech match! Stop TTS, show "Calling <Name>" and dial.
          resolved = true;
          setReplyEnglish(outcome.heardEnglish);
          announceAndCall(outcome.number, outcome.name);
          return;
        }

        // Only complain about unclear reply once TTS has finished and user gave a final utterance
        if (isFinal && !speakingNow) {
          const lower = alts.join(' ').toLowerCase();
          if (
            lower.includes('who would you like') ||
            lower.includes('would you like to call') ||
            lower.includes('would you like me to call') ||
            lower.includes('should i call') ||
            lower.includes('should i dial') ||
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
        // Auto-restart background listening seamlessly if TTS is still speaking or user hasn't replied yet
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
          setStatusNote('Mic tap karke naam bolo ya contact par tap karo.');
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
        "Sorry, I couldn't find a matching contact. Please try saying the name again.",
        expectedSession,
        'speaking_prompt',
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
        `${parsed.number} — Kya is number par call karna chahte hain?`,
        expectedSession
      );
      return;
    }

    if (parsed.contacts.length === 1) {
      const targetName = toEnglishScript(parsed.contacts[0].name);
      const chunks: SpeechChunk[] = [
        { text: targetName, contactIndex: 0 },
        { text: `Should I call ${targetName} now?`, contactIndex: -1 },
      ];
      speakChunksWithBackgroundListening(
        chunks,
        `${targetName} — Kya inhe call karna chahte hain? Naam ya "Haan" bolo`,
        expectedSession
      );
      return;
    }

    // Multiple matches: speak every contact name naturally ("..., and ..."), then ask who to call
    const nameList = parsed.contacts.map((c) => toEnglishScript(c.name));
    const chunks: SpeechChunk[] = [
      ...nameList.map((n, idx) => ({
        text: idx === nameList.length - 1 ? `and ${n}` : n,
        contactIndex: idx,
      })),
      { text: 'Who would you like me to call?', contactIndex: -1 },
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
      speakThen('Cancelled.', expectedSession, 'speaking_prompt', () => {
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
      `Reply clear nahi tha ("${outcome.heardEnglish || 'nothing'}"). Contact ka naam ya number (1, 2…) bolo.`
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

  if (!open) return null;

  const isListening =
    stage === 'listening_command' ||
    stage === 'listening_confirm' ||
    stage === 'speaking_and_listening';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Voice dialer"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#F2F2F7] px-5 pt-3 pb-5 shadow-2xl sm:rounded-3xl dark:bg-[#1C1C1E]">
        {/* Grab handle & header */}
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-black/15 sm:hidden dark:bg-white/20" />
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2">
            {(pendingResult || heardEnglish) && stage !== 'calling' && (
              <button
                type="button"
                onClick={() => {
                  unlockVoiceSpeech();
                  resetUiState();
                  startCommandListening();
                }}
                className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-[#0A84FF] hover:bg-[#0A84FF]/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close voice"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/5 text-[#636366] hover:bg-black/10 dark:bg-white/10 dark:text-[#AEAEB2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-2">
          {/* Calling Confirmation Banner */}
          {callingBanner && (
            <div className="mb-3 flex items-center justify-center gap-2.5 rounded-2xl bg-[#34C759] px-4 py-3.5 text-white shadow-md">
              <Phone className="h-5 w-5 fill-current" />
              <span className="text-base font-bold tracking-tight">{callingBanner}</span>
            </div>
          )}

          {/* Glowing Mic Indicator */}
          <div className="flex flex-col items-center py-3 text-center">
            <div className="relative flex items-center justify-center">
              {(isListening || stage === 'speaking_prompt' || stage === 'calling') && (
                <span
                  aria-hidden="true"
                  className={`voice-mic-glow-ring pointer-events-none absolute inset-0 rounded-full blur-md ${
                    stage === 'calling' || stage === 'speaking_prompt'
                      ? 'bg-[#34C759]'
                      : stage === 'speaking_and_listening'
                        ? 'bg-[#FF3B30]'
                        : 'bg-[#0A84FF]'
                  }`}
                />
              )}
              <button
                type="button"
                onClick={() => {
                  unlockVoiceSpeech();
                  if (stage === 'calling') return;
                  if (stage === 'speaking_and_listening') {
                    // Stop reading out names and keep listening right away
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
                }}
                aria-label={isListening ? 'Stop listening' : 'Listen now'}
                className={`relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg transition-transform duration-150 active:scale-95 ${
                  stage === 'calling' || stage === 'speaking_prompt'
                    ? 'bg-[#34C759]'
                    : isListening
                      ? 'bg-[#FF3B30]'
                      : 'bg-gradient-to-br from-[#0A84FF] to-[#32ADE6]'
                }`}
              >
                {stage === 'calling' ? (
                  <Phone className="h-8 w-8 fill-current" />
                ) : stage === 'speaking_prompt' ? (
                  <Volume2 className="h-8 w-8" />
                ) : (
                  <Mic className="h-8 w-8" />
                )}
              </button>
            </div>

            <p className="mt-3.5 text-base font-semibold text-black dark:text-white">
              {stage === 'listening_command' && 'Sun raha hoon… naam ya number bolo'}
              {stage === 'speaking_prompt' && 'Bol raha hoon…'}
              {stage === 'speaking_and_listening' &&
                'Naam bol raha hoon · Mic ON hai, beech me bhi naam bolo'}
              {stage === 'listening_confirm' && 'Kisko call karna hai? Naam bolo…'}
              {stage === 'calling' && (callingBanner ?? 'Calling…')}
              {stage === 'idle' &&
                (pendingResult && pendingResult.kind !== 'no_match'
                  ? 'Mic tap karke contact ka naam bolo'
                  : 'Mic tap karke dobara bolo')}
            </p>

            {bgListeningActive &&
              (stage === 'speaking_and_listening' || stage === 'listening_confirm') && (
                <p className="mt-1 text-xs font-semibold text-[#FF3B30]">
                  Background Listening ON
                </p>
              )}

            {interimEnglish && isListening && (
              <p className="mt-2 rounded-lg bg-[#0A84FF]/12 px-3 py-1 text-sm font-medium text-[#0A84FF]">
                &ldquo;{interimEnglish}&rdquo;
              </p>
            )}

            {heardEnglish && stage !== 'listening_command' && stage !== 'calling' && (
              <p className="mt-1.5 text-xs text-[#8E8E93]">
                Searched:{' '}
                <span className="font-medium text-black dark:text-white">
                  &ldquo;{heardEnglish}&rdquo;
                </span>
              </p>
            )}

            {promptText && stage !== 'calling' && (
              <p className="mt-2 max-w-sm rounded-xl bg-white px-3.5 py-2 text-sm font-medium text-black dark:bg-[#2C2C2E] dark:text-white">
                {promptText}
              </p>
            )}

            {replyEnglish && stage !== 'calling' && (
              <p className="mt-1.5 text-xs text-[#8E8E93]">
                Reply:{' '}
                <span className="font-medium text-black dark:text-white">
                  &ldquo;{replyEnglish}&rdquo;
                </span>
              </p>
            )}

            {statusNote && (
              <p className="mt-2 max-w-sm text-xs text-[#FF3B30]">{statusNote}</p>
            )}
          </div>

          {/* English-Script Numbered Match Cards */}
          {pendingResult && stage !== 'calling' && (
            <div className="my-2 space-y-2.5">
              {pendingResult.kind === 'number' && (
                <div className="overflow-hidden rounded-2xl bg-white p-4 dark:bg-[#2C2C2E]">
                  <p className="text-xs font-medium text-[#8E8E93]">Detected Number</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-black dark:text-white">
                    {pendingResult.number}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#F2F2F7] py-2.5 text-sm font-semibold text-[#FF3B30] dark:bg-[#3A3A3C]"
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
                <div className="overflow-hidden rounded-2xl bg-white dark:bg-[#2C2C2E]">
                  {pendingResult.contacts.map((c, idx) => {
                    const engName = toEnglishScript(c.name);
                    const isBeingSpoken = speakingIndex === idx;
                    const rowContent = (
                      <>
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-sm font-bold transition-colors ${
                            isBeingSpoken
                              ? 'bg-[#34C759] text-white'
                              : 'bg-[#0A84FF]/15 text-[#0A84FF]'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[16px] font-semibold text-black dark:text-white">
                            {engName}
                          </p>
                          <p className="font-mono text-xs tabular-nums text-[#8E8E93]">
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
                        className={
                          isBeingSpoken ? 'bg-[#34C759]/10 dark:bg-[#34C759]/15' : undefined
                        }
                      >
                        {useRealTelLinks ? (
                          <a
                            href={`tel:${c.number.replace(/[^\d+*#]/g, '')}`}
                            onClick={() => {
                              onCall(c.number, c.name, false);
                              handleClose();
                            }}
                            className="flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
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
                            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                          >
                            {rowContent}
                          </button>
                        )}
                        {idx < pendingResult.contacts.length - 1 && (
                          <div className="ml-14 h-px bg-[#E5E5EA] dark:bg-[#3A3A3C]" />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {pendingResult.kind === 'no_match' && (
                <div className="rounded-2xl bg-white p-4 text-center dark:bg-[#2C2C2E]">
                  <p className="text-sm font-semibold text-black dark:text-white">
                    No matching contact found
                  </p>
                  <p className="mt-1 text-xs text-[#8E8E93]">
                    Heard: &ldquo;{heardEnglish || 'nothing'}&rdquo; · Naam ya number dobara bolo
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick text fallback input */}
        {stage !== 'calling' && (
          <form onSubmit={handleManualSubmit} className="mt-2 flex items-center gap-2">
            <input
              type="text"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder={
                pendingResult && pendingResult.kind !== 'no_match'
                  ? 'Confirm: name, 1, 2, yes…'
                  : 'Or type name / number…'
              }
              className="flex-1 rounded-xl bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-[#8E8E93] focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#2C2C2E] dark:text-white"
            />
            <button
              type="submit"
              aria-label="Send voice command"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A84FF] text-white hover:opacity-90"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
