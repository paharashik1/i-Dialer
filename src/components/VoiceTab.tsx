import { useEffect, useRef, useState } from 'react';
import { Mic, Phone, RotateCcw, Send, Volume2, X } from 'lucide-react';
import {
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

// Unlock browser speechSynthesis synchronously inside a direct user tap
export function unlockVoiceSpeech(): void {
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
  | 'listening_confirm'
  | 'calling';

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
  const [typedInput, setTypedInput] = useState('');

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const sessionIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const confirmRetryRef = useRef(0);
  const pendingRef = useRef<VoiceResult | null>(null);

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

  const stopAll = () => {
    sessionIdRef.current += 1;
    clearTimers();
    try {
      recRef.current?.stop();
    } catch {
      // Ignore
    }
    recRef.current = null;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore
    }
  };

  const resetUiState = () => {
    confirmRetryRef.current = 0;
    setPendingResult(null);
    pendingRef.current = null;
    setHeardEnglish('');
    setInterimEnglish('');
    setReplyEnglish('');
    setPromptText('');
    setCallingBanner(null);
    setStatusNote(null);
    setTypedInput('');
  };

  // Start listening immediately whenever opened via the glowing mic button
  useEffect(() => {
    if (open && listenToken > 0) {
      resetUiState();
      startListening('command');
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

  const speakThen = (
    message: string,
    expectedSession: number,
    nextStage: 'speaking_prompt' | 'calling',
    onDone: () => void
  ) => {
    setPromptText(message);
    setStage(nextStage);

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      schedule(() => {
        if (sessionIdRef.current === expectedSession) onDone();
      }, nextStage === 'calling' ? 700 : 850);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();

      const utter = new SpeechSynthesisUtterance(message);
      utter.lang = 'en-IN';
      utter.rate = 0.98;
      utter.volume = 1;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (sessionIdRef.current !== expectedSession) return;
        const postDelay = nextStage === 'calling' ? 160 : 260;
        schedule(() => {
          if (sessionIdRef.current === expectedSession) onDone();
        }, postDelay);
      };

      const fallbackMs =
        nextStage === 'calling'
          ? Math.min(2800, Math.max(1200, message.length * 80 + 500))
          : Math.min(9000, Math.max(2200, message.length * 85 + 900));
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

  const announceAndCall = (number: string, name: string | null, expectedSession: number) => {
    const label = name ? toEnglishScript(name) : number;
    const callMsg = `Calling ${label}`;
    setPendingResult(null);
    pendingRef.current = null;
    setCallingBanner(callMsg);
    speakThen(callMsg, expectedSession, 'calling', () => {
      setStage('idle');
      setCallingBanner(null);
      onClose();
      onCall(number, name, true);
    });
  };

  const startListening = (mode: 'command' | 'confirm') => {
    const mySession = ++sessionIdRef.current;
    clearTimers();
    try {
      recRef.current?.stop();
    } catch {
      // Ignore
    }
    recRef.current = null;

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
          try {
            rec.stop();
          } catch {
            // Ignore
          }
          schedule(() => {
            if (mySession !== sessionIdRef.current) return;
            if (mode === 'command') {
              handleInitialAlternatives(alts, mySession);
            } else {
              handleConfirmAlternatives(alts, mySession);
            }
          }, 240);
        }
      };

      rec.onerror = (ev) => {
        if (mySession !== sessionIdRef.current || handled) return;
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
        const cleaned = lastTranscript.trim();
        if (cleaned) {
          handled = true;
          schedule(() => {
            if (mySession !== sessionIdRef.current) return;
            if (mode === 'command') {
              handleInitialAlternatives([cleaned], mySession);
            } else {
              handleConfirmAlternatives([cleaned], mySession);
            }
          }, 220);
        } else {
          setStage('idle');
        }
      };

      recRef.current = rec;
      setStage(mode === 'command' ? 'listening_command' : 'listening_confirm');
      rec.start();
    } catch {
      setStage('idle');
      setStatusNote('Mic start nahi ho paaya — Mic tap karo ya neeche likho.');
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
      speakThen('No match found.', expectedSession, 'speaking_prompt', () => {
        setStage('idle');
      });
      return;
    }

    if (parsed.kind === 'number') {
      speakThen(`${parsed.number}.`, expectedSession, 'speaking_prompt', () => {
        startListening('confirm');
      });
      return;
    }

    // Speak ONLY the matched names (position + name when multiple, just the name when 1)
    if (parsed.contacts.length === 1) {
      const targetName = toEnglishScript(parsed.contacts[0].name);
      speakThen(`${targetName}.`, expectedSession, 'speaking_prompt', () => {
        startListening('confirm');
      });
      return;
    }

    const namesOnlySpeech = parsed.contacts
      .map((c, idx) => `${idx + 1}, ${toEnglishScript(c.name)}`)
      .join('. ');
    speakThen(`${namesOnlySpeech}.`, expectedSession, 'speaking_prompt', () => {
      startListening('confirm');
    });
  };

  const handleConfirmAlternatives = (alts: string[], expectedSession: number) => {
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
      announceAndCall(outcome.number, outcome.name, expectedSession);
      return;
    }

    if (confirmRetryRef.current < 1) {
      confirmRetryRef.current += 1;
      setStatusNote(
        `Reply clear nahi tha ("${outcome.heardEnglish || 'nothing'}"). Dobara sun raha hoon…`
      );
      speakThen('Please say the name or number.', expectedSession, 'speaking_prompt', () => {
        startListening('confirm');
      });
      return;
    }

    setStage('idle');
    setStatusNote(
      `Reply clear nahi tha ("${outcome.heardEnglish || 'nothing heard'}"). Mic tap karke naam ya position number bolo.`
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
    const mySession = ++sessionIdRef.current;
    if (pendingRef.current && pendingRef.current.kind !== 'no_match') {
      handleConfirmAlternatives([cleaned], mySession);
    } else {
      handleInitialAlternatives([cleaned], mySession);
    }
  };

  if (!open) return null;

  const isListening = stage === 'listening_command' || stage === 'listening_confirm';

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
                  startListening('command');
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
                      : 'bg-[#0A84FF]'
                  }`}
                />
              )}
              <button
                type="button"
                onClick={() => {
                  unlockVoiceSpeech();
                  if (stage === 'calling') return;
                  if (isListening || stage === 'speaking_prompt') {
                    stopAll();
                    setStage('idle');
                  } else if (pendingResult && pendingResult.kind !== 'no_match') {
                    startListening('confirm');
                  } else {
                    startListening('command');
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
              {stage === 'speaking_prompt' && 'Naam bol raha hoon…'}
              {stage === 'listening_confirm' && 'Confirm karo… naam ya position number bolo'}
              {stage === 'calling' && (callingBanner ?? 'Calling…')}
              {stage === 'idle' &&
                (pendingResult && pendingResult.kind !== 'no_match'
                  ? 'Mic tap karke naam ya number confirm karo'
                  : 'Mic tap karke dobara bolo')}
            </p>

            {interimEnglish && isListening && (
              <p className="mt-2 rounded-lg bg-[#0A84FF]/12 px-3 py-1 text-sm font-medium text-[#0A84FF]">
                &ldquo;{interimEnglish}&rdquo;
              </p>
            )}

            {heardEnglish && !isListening && stage !== 'calling' && (
              <p className="mt-1.5 text-xs text-[#8E8E93]">
                Heard:{' '}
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
                          const s = ++sessionIdRef.current;
                          announceAndCall(pendingResult.number, null, s);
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
                    const rowContent = (
                      <>
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A84FF]/15 font-mono text-sm font-bold text-[#0A84FF]">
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
                      <div key={c.id}>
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
                              const s = ++sessionIdRef.current;
                              announceAndCall(c.number, c.name, s);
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
