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
  const submittedRef = useRef(false);
  const stageRef = useRef<VoiceStage>('idle');
  const pendingRef = useRef<VoiceResult | null>(null);

  stageRef.current = stage;
  pendingRef.current = pendingResult;

  const stopAll = () => {
    try {
      recRef.current?.stop();
    } catch {
      // Ignore
    }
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
  }, []);

  const speakThen = (message: string, onDone: () => void) => {
    setPromptText(message);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onDone();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(message);
      utter.lang = 'en-IN';
      utter.rate = 0.98;
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        onDone();
      };
      utter.onend = finish;
      utter.onerror = finish;
      // Safety fallback timer in case browser suppresses speechSynthesis events
      const fallbackMs = Math.min(9000, Math.max(2200, message.length * 85));
      const timer = window.setTimeout(finish, fallbackMs);
      utter.onend = () => {
        window.clearTimeout(timer);
        finish();
      };
      utter.onerror = () => {
        window.clearTimeout(timer);
        finish();
      };
      window.speechSynthesis.speak(utter);
    } catch {
      onDone();
    }
  };

  const startListening = (mode: 'command' | 'confirm') => {
    setStatusNote(null);
    setInterimEnglish('');
    submittedRef.current = false;

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStage('idle');
      setStatusNote('Is browser me mic voice API nahi hai — neeche text me jawab likho.');
      return;
    }

    try {
      recRef.current?.stop();
      const rec = new Ctor();
      rec.lang = 'hi-IN';
      rec.maxAlternatives = 5;
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        const latest = event.results[event.results.length - 1];
        if (!latest) return;
        const alts: string[] = [];
        for (let i = 0; i < latest.length; i++) {
          const t = latest[i]?.transcript?.trim();
          if (t) alts.push(t);
        }
        if (alts[0]) {
          setInterimEnglish(toEnglishScript(alts[0]));
        }
        if (latest.isFinal && alts.length > 0 && !submittedRef.current) {
          submittedRef.current = true;
          if (mode === 'command') {
            handleInitialAlternatives(alts);
          } else {
            handleConfirmAlternatives(alts);
          }
        }
      };

      rec.onerror = (ev) => {
        setStage('idle');
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setStatusNote('Microphone permission allow karo, ya neeche type karo.');
        } else if (ev.error === 'no-speech') {
          setStatusNote('Kuch sunai nahi diya — Mic par tap karke dobara bolo.');
        } else {
          setStatusNote('Voice sunne me dikkat aayi — dobara tap karo.');
        }
      };

      rec.onend = () => {
        setInterimEnglish((curr) => {
          const cleaned = curr.trim();
          if (cleaned && !submittedRef.current) {
            submittedRef.current = true;
            window.setTimeout(() => {
              if (mode === 'command') {
                handleInitialAlternatives([cleaned]);
              } else {
                handleConfirmAlternatives([cleaned]);
              }
            }, 0);
          } else if (!submittedRef.current) {
            setStage('idle');
          }
          return curr;
        });
      };

      recRef.current = rec;
      setStage(mode === 'command' ? 'listening_command' : 'listening_confirm');
      rec.start();
    } catch {
      setStage('idle');
      setStatusNote('Mic start nahi ho paaya — neeche likh kar bhejo.');
    }
  };

  const handleInitialAlternatives = (alts: string[]) => {
    const englishHeard = toEnglishScript(alts[0] ?? '');
    setHeardEnglish(englishHeard);
    setReplyEnglish('');
    setStatusNote(null);

    const parsed = parseVoiceCommand(alts, contacts);
    setPendingResult(parsed);

    if (parsed.kind === 'no_match') {
      setStage('speaking_prompt');
      speakThen('No matching contact found. Please try again.', () => {
        setStage('idle');
      });
      return;
    }

    if (parsed.kind === 'number') {
      const spokenPrompt = `Call ${parsed.number}? Say yes or no.`;
      setStage('speaking_prompt');
      speakThen(spokenPrompt, () => {
        startListening('confirm');
      });
      return;
    }

    if (parsed.contacts.length === 1) {
      const targetName = toEnglishScript(parsed.contacts[0].name);
      const spokenPrompt = `Do you want to call ${targetName}? Say yes or no.`;
      setStage('speaking_prompt');
      speakThen(spokenPrompt, () => {
        startListening('confirm');
      });
      return;
    }

    const choicesSpeech = parsed.contacts
      .map((c, idx) => `Number ${idx + 1}, ${toEnglishScript(c.name)}`)
      .join('. ');
    const spokenPrompt = `Who do you want to call? ${choicesSpeech}. Say the number or name.`;
    setStage('speaking_prompt');
    speakThen(spokenPrompt, () => {
      startListening('confirm');
    });
  };

  const handleConfirmAlternatives = (alts: string[]) => {
    const currentPending = pendingRef.current;
    if (!currentPending) {
      setStage('idle');
      return;
    }

    const outcome = parseVoiceConfirmation(alts, currentPending);
    setReplyEnglish(outcome.heardEnglish);

    if (outcome.kind === 'cancel') {
      setPendingResult(null);
      setStage('speaking_prompt');
      speakThen('Call cancelled.', () => {
        setStage('idle');
      });
      return;
    }

    if (outcome.kind === 'call') {
      const label = outcome.name ? toEnglishScript(outcome.name) : outcome.number;
      setStage('speaking_prompt');
      setPendingResult(null);
      speakThen(`Calling ${label}.`, () => {
        setStage('idle');
        onCall(outcome.number, outcome.name, true);
      });
      return;
    }

    setStage('idle');
    setStatusNote(
      `Reply clear nahi tha ("${outcome.heardEnglish || 'nothing heard'}"). Dobara bolo ya neeche contact tap karo.`
    );
  };

  const handleReset = () => {
    stopAll();
    setStage('idle');
    setPendingResult(null);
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
    setTypedInput('');
    stopAll();
    if (pendingResult && pendingResult.kind !== 'no_match') {
      handleConfirmAlternatives([cleaned]);
    } else {
      handleInitialAlternatives([cleaned]);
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
              Heard (English): <span className="font-medium text-black dark:text-white">&ldquo;{heardEnglish}&rdquo;</span>
            </p>
          )}

          {promptText && (
            <p className="mt-2 max-w-sm rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-black dark:bg-[#1C1C1E] dark:text-white">
              {promptText}
            </p>
          )}

          {replyEnglish && (
            <p className="mt-1.5 text-xs text-[#8E8E93]">
              Your reply: <span className="font-medium text-black dark:text-white">&ldquo;{replyEnglish}&rdquo;</span>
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
