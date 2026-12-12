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

type VoiceStage =
  | 'idle'
  | 'listening_command'
  | 'speaking_prompt'
  | 'listening_confirm';

interface VoiceTabProps {
  contacts: Contact[];
  useRealTelLinks: boolean;
  onCall: (number: string, name?: string | null, programmatic?: boolean) => void;
}

export function VoiceTab({ contacts, useRealTelLinks, onCall }: VoiceTabProps) {
  const [stage, setStage] = useState<VoiceStage>('idle');
  const [heardEnglish, setHeardEnglish] = useState('');
  const [interimEnglish, setInterimEnglish] = useState('');
  const [promptText, setPromptText] = useState('');
  const [replyEnglish, setReplyEnglish] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [pendingResult, setPendingResult] = useState<VoiceResult | null>(null);
  const [typedInput, setTypedInput] = useState('');

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const sessionIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const ttsUnlockedRef = useRef(false);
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

  // Unlock browser speechSynthesis inside a direct user tap so async TTS after speech recognition is never blocked
  const unlockSpeechSynthesis = () => {
    if (ttsUnlockedRef.current) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.resume();
      const primer = new SpeechSynthesisUtterance(' ');
      primer.volume = 0;
      primer.rate = 2;
      window.speechSynthesis.speak(primer);
      ttsUnlockedRef.current = true;
    } catch {
      // Ignore browser quirks
    }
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

  useEffect(() => {
    return () => {
      stopAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speakThen = (message: string, expectedSession: number, onDone: () => void) => {
    setPromptText(message);
    setStage('speaking_prompt');

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      schedule(() => {
        if (sessionIdRef.current === expectedSession) onDone();
      }, 900);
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
        // Brief pause after TTS finishes before reopening mic so speaker audio does not echo into mic
        schedule(() => {
          if (sessionIdRef.current === expectedSession) onDone();
        }, 260);
      };

      const fallbackMs = Math.min(9500, Math.max(2600, message.length * 90 + 1000));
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
      }, 700);
    }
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
      setStatusNote('Is browser me mic voice API nahi hai — neeche text me jawab likho.');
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
          // Let browser release mic audio focus cleanly before speaking confirmation
          schedule(() => {
            if (mySession !== sessionIdRef.current) return;
            if (mode === 'command') {
              handleInitialAlternatives(alts, mySession);
            } else {
              handleConfirmAlternatives(alts, mySession);
            }
          }, 260);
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
    setStatusNote(null);
    confirmRetryRef.current = 0;

    const parsed = parseVoiceCommand(alts, contacts);
    setPendingResult(parsed);
    pendingRef.current = parsed;

    if (parsed.kind === 'no_match') {
      speakThen('No matching contact found. Please try again.', expectedSession, () => {
        setStage('idle');
      });
      return;
    }

    if (parsed.kind === 'number') {
      const spokenPrompt = `Do you want to call ${parsed.number}? Say yes or no.`;
      speakThen(spokenPrompt, expectedSession, () => {
        startListening('confirm');
      });
      return;
    }

    if (parsed.contacts.length === 1) {
      const targetName = toEnglishScript(parsed.contacts[0].name);
      const spokenPrompt = `Do you want to call ${targetName}? Say yes or no.`;
      speakThen(spokenPrompt, expectedSession, () => {
        startListening('confirm');
      });
      return;
    }

    const choicesSpeech = parsed.contacts
      .map((c, idx) => `Number ${idx + 1}, ${toEnglishScript(c.name)}`)
      .join('. ');
    const spokenPrompt = `Who do you want to call? ${choicesSpeech}. Say the number or name.`;
    speakThen(spokenPrompt, expectedSession, () => {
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
      speakThen('Call cancelled.', expectedSession, () => {
        setStage('idle');
      });
      return;
    }

    if (outcome.kind === 'call') {
      const label = outcome.name ? toEnglishScript(outcome.name) : outcome.number;
      setPendingResult(null);
      pendingRef.current = null;
      speakThen(`Calling ${label}.`, expectedSession, () => {
        setStage('idle');
        onCall(outcome.number, outcome.name, true);
      });
      return;
    }

    if (confirmRetryRef.current < 1) {
      confirmRetryRef.current += 1;
      setStatusNote(
        `Reply clear nahi tha ("${outcome.heardEnglish || 'nothing'}"). Dobara sun raha hoon…`
      );
      speakThen(
        'I did not catch that. Please say yes, no, or the number.',
        expectedSession,
        () => {
          startListening('confirm');
        }
      );
      return;
    }

    setStage('idle');
    setStatusNote(
      `Reply clear nahi tha ("${outcome.heardEnglish || 'nothing heard'}"). Mic tap karke bolo ya neeche contact tap karo.`
    );
  };

  const handleReset = () => {
    stopAll();
    confirmRetryRef.current = 0;
    setStage('idle');
    setPendingResult(null);
    pendingRef.current = null;
    setHeardEnglish('');
    setInterimEnglish('');
    setReplyEnglish('');
    setPromptText('');
    setStatusNote(null);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedInput.trim();
    if (!cleaned) return;
    unlockSpeechSynthesis();
    setTypedInput('');
    stopAll();
    const mySession = ++sessionIdRef.current;
    if (pendingRef.current && pendingRef.current.kind !== 'no_match') {
      handleConfirmAlternatives([cleaned], mySession);
    } else {
      handleInitialAlternatives([cleaned], mySession);
    }
  };

  const isListening = stage === 'listening_command' || stage === 'listening_confirm';

  return (
    <div className="flex h-full flex-col px-4 pt-3 pb-6">
      <div className="flex items-center justify-between pb-2">
        <h1 className="text-[34px] font-bold leading-tight tracking-tight text-black dark:text-white">
          Voice
        </h1>
        {(pendingResult || heardEnglish) && (
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[#0A84FF] hover:bg-[#0A84FF]/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between overflow-y-auto pb-4">
        {/* Mic Trigger & Live Status */}
        <div className="flex flex-col items-center py-4 text-center">
          <button
            type="button"
            onClick={() => {
              unlockSpeechSynthesis();
              if (isListening || stage === 'speaking_prompt') {
                stopAll();
                setStage('idle');
              } else if (pendingResult && pendingResult.kind !== 'no_match') {
                startListening('confirm');
              } else {
                startListening('command');
              }
            }}
            aria-label={isListening ? 'Stop listening' : 'Start voice command'}
            className={`flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition-transform duration-150 active:scale-95 ${
              isListening
                ? 'bg-[#FF3B30]'
                : stage === 'speaking_prompt'
                  ? 'bg-[#34C759]'
                  : 'bg-[#0A84FF]'
            }`}
          >
            {stage === 'speaking_prompt' ? (
              <Volume2 className="h-10 w-10" />
            ) : (
              <Mic className="h-10 w-10" />
            )}
          </button>

          <p className="mt-4 text-base font-semibold text-black dark:text-white">
            {stage === 'listening_command' && 'Listening… speak name or number'}
            {stage === 'speaking_prompt' && 'Asking confirmation…'}
            {stage === 'listening_confirm' && 'Listening for your confirmation…'}
            {stage === 'idle' &&
              (pendingResult && pendingResult.kind !== 'no_match'
                ? 'Tap mic to confirm by voice'
                : 'Tap mic & say "Rahul ko call karo"')}
          </p>

          {interimEnglish && isListening && (
            <p className="mt-2 rounded-lg bg-[#0A84FF]/12 px-3 py-1.5 text-sm font-medium text-[#0A84FF]">
              &ldquo;{interimEnglish}&rdquo;
            </p>
          )}

          {heardEnglish && !isListening && (
            <p className="mt-2 text-xs text-[#8E8E93]">
              Heard (English):{' '}
              <span className="font-medium text-black dark:text-white">
                &ldquo;{heardEnglish}&rdquo;
              </span>
            </p>
          )}

          {promptText && (
            <p className="mt-2 max-w-sm rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-black dark:bg-[#1C1C1E] dark:text-white">
              {promptText}
            </p>
          )}

          {replyEnglish && (
            <p className="mt-1.5 text-xs text-[#8E8E93]">
              Your reply:{' '}
              <span className="font-medium text-black dark:text-white">
                &ldquo;{replyEnglish}&rdquo;
              </span>
            </p>
          )}

          {statusNote && (
            <p className="mt-2 max-w-sm text-xs text-[#FF3B30]">{statusNote}</p>
          )}
        </div>

        {/* English-Script Matched Result Cards */}
        {pendingResult && (
          <div className="my-2 space-y-2.5">
            {pendingResult.kind === 'number' && (
              <div className="overflow-hidden rounded-[12px] bg-white p-4 dark:bg-[#1C1C1E]">
                <p className="text-xs font-medium text-[#8E8E93]">Detected Number</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-black dark:text-white">
                  {pendingResult.number}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#F2F2F7] py-2.5 text-sm font-semibold text-[#FF3B30] dark:bg-[#2C2C2E]"
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </button>
                  {useRealTelLinks ? (
                    <a
                      href={`tel:${pendingResult.number.replace(/[^\d+*#]/g, '')}`}
                      onClick={() => {
                        onCall(pendingResult.number, null, false);
                        handleReset();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#34C759] py-2.5 text-sm font-semibold text-white"
                    >
                      <Phone className="h-4 w-4 fill-current" />
                      Call Now
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onCall(pendingResult.number, null, false);
                        handleReset();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#34C759] py-2.5 text-sm font-semibold text-white"
                    >
                      <Phone className="h-4 w-4 fill-current" />
                      Call Now
                    </button>
                  )}
                </div>
              </div>
            )}

            {pendingResult.kind === 'matches' && (
              <div className="overflow-hidden rounded-[12px] bg-white dark:bg-[#1C1C1E]">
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
                            handleReset();
                          }}
                          className="flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          {rowContent}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onCall(c.number, c.name, false);
                            handleReset();
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          {rowContent}
                        </button>
                      )}
                      {idx < pendingResult.contacts.length - 1 && (
                        <div className="ml-14 h-px bg-[#E5E5EA] dark:bg-[#2C2C2E]" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {pendingResult.kind === 'no_match' && (
              <div className="rounded-[12px] bg-white p-4 text-center dark:bg-[#1C1C1E]">
                <p className="text-sm font-semibold text-black dark:text-white">
                  No matching contact found
                </p>
                <p className="mt-1 text-xs text-[#8E8E93]">
                  Heard: &ldquo;{heardEnglish || 'nothing'}&rdquo; · Try saying a contact name or phone number
                </p>
              </div>
            )}
          </div>
        )}

        {/* Quick text fallback input */}
        <form onSubmit={handleManualSubmit} className="mt-3 flex items-center gap-2">
          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            placeholder={
              pendingResult && pendingResult.kind !== 'no_match'
                ? 'Type reply: Yes / No / 1 / 2'
                : 'Or type command: Rahul ko call karo'
            }
            className="flex-1 rounded-xl bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-[#8E8E93] focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#1C1C1E] dark:text-white"
          />
          <button
            type="submit"
            aria-label="Send voice command"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A84FF] text-white hover:opacity-90"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
