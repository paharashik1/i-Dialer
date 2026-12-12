import { useEffect, useRef, useState } from 'react';
import { Mic, Send, X } from 'lucide-react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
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

interface VoiceSheetProps {
  open: boolean;
  onClose: () => void;
  onResult: (alternatives: string[]) => void;
}

export function VoiceSheet({ open, onClose, onResult }: VoiceSheetProps) {
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorNote, setErrorNote] = useState<string | null>(null);
  const [typedCommand, setTypedCommand] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const submittedRef = useRef(false);

  const stopMic = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    setListening(false);
  };

  const startMic = () => {
    setErrorNote(null);
    setInterimText('');
    submittedRef.current = false;

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setListening(false);
      setErrorNote('Is browser me Speech Recognition nahi hai — neeche naam ya number likho.');
      return;
    }

    try {
      recognitionRef.current?.stop();
      const rec = new Ctor();
      rec.lang = 'hi-IN';
      rec.maxAlternatives = 5;
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        const latestIdx = event.results.length - 1;
        const latest = event.results[latestIdx];
        if (!latest) return;

        const alts: string[] = [];
        for (let i = 0; i < latest.length; i++) {
          const t = latest[i]?.transcript?.trim();
          if (t) alts.push(t);
        }

        if (alts[0]) {
          setInterimText(alts[0]);
        }

        if (latest.isFinal && alts.length > 0 && !submittedRef.current) {
          submittedRef.current = true;
          setListening(false);
          onClose();
          onResult(alts);
        }
      };

      rec.onerror = (event) => {
        setListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorNote('Browser ko Microphone permission allow karo, ya neeche command likho.');
        } else if (event.error === 'no-speech') {
          setErrorNote('Kuch sunai nahi diya — mic par tap karke dobara bolo.');
        } else {
          setErrorNote('Voice recognition fail hua — dobara tap karo ya neeche likho.');
        }
      };

      rec.onend = () => {
        setListening(false);
        // If browser ended without marking isFinal but captured interim text, still use it!
        setInterimText((current) => {
          const cleaned = current.trim();
          if (cleaned && !submittedRef.current) {
            submittedRef.current = true;
            window.setTimeout(() => {
              onClose();
              onResult([cleaned]);
            }, 0);
          }
          return current;
        });
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setErrorNote('Mic start nahi ho paaya — neeche command likh kar Call karo.');
    }
  };

  useEffect(() => {
    if (open) {
      setTypedCommand('');
      setInterimText('');
      startMic();
    } else {
      stopMic();
    }
    return () => {
      stopMic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedCommand.trim();
    if (!cleaned) return;
    submittedRef.current = true;
    stopMic();
    onClose();
    onResult([cleaned]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Voice Command"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-t-3xl bg-white p-6 text-black shadow-2xl sm:rounded-3xl dark:bg-[#1C1C1E] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">Voice Call (Hindi / English)</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice sheet"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-[#8E8E93] dark:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center py-6 text-center">
          <button
            type="button"
            onClick={listening ? stopMic : startMic}
            aria-label={listening ? 'Stop listening' : 'Start listening'}
            className={`flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg transition-transform duration-150 active:scale-95 ${
              listening ? 'bg-[#FF3B30]' : 'bg-[#0A84FF]'
            }`}
          >
            <Mic className="h-9 w-9" />
          </button>
          <p className="mt-4 text-base font-semibold">
            {listening ? 'Sun raha hoon…' : 'Mic tap karke bolo'}
          </p>
          {interimText ? (
            <p className="mt-2 rounded-lg bg-[#0A84FF]/10 px-3 py-1.5 text-sm font-medium text-[#0A84FF]">
              &ldquo;{interimText}&rdquo;
            </p>
          ) : (
            <p className="mt-1 text-xs text-[#8E8E93]">
              Bolo: &ldquo;Papa ko call karo&rdquo; ya &ldquo;call 9876543210&rdquo;
            </p>
          )}
          {errorNote && (
            <p className="mt-3 text-xs text-[#FF3B30]">{errorNote}</p>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={typedCommand}
            onChange={(e) => setTypedCommand(e.target.value)}
            placeholder="Ya yahan likho: naam ya number"
            className="flex-1 rounded-xl bg-[#F2F2F7] px-3.5 py-2.5 text-sm text-black placeholder:text-[#8E8E93] focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#2C2C2E] dark:text-white"
          />
          <button
            type="submit"
            aria-label="Submit voice command"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A84FF] text-white hover:opacity-90"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
