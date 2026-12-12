import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  GitMerge,
  Grid3x3,
  Mic,
  MicOff,
  Pause,
  Phone,
  Plus,
  Search,
  UserRound,
  Volume2,
  X,
} from 'lucide-react';
import { playDtmfTone, playRingPulse } from '../dtmfAudio';
import { transliterateWordToLatin, type Contact } from '../voiceCommand';

export type ActiveCallStatus = 'dialing' | 'ringing' | 'active';

export interface ActiveCallSession {
  displayName: string;
  number: string;
  status: ActiveCallStatus;
  connectedAt: number | null;
  posterThemeIndex: number;
}

const IOS_CALL_POSTER_THEMES: Array<{
  top: string;
  mid: string;
  bottom: string;
  glow: string;
}> = [
  { top: '#2C2C2E', mid: '#1C1C1E', bottom: '#000000', glow: 'rgba(142, 142, 147, 0.28)' },
  { top: '#1B4965', mid: '#0F2A43', bottom: '#06121F', glow: 'rgba(95, 168, 211, 0.34)' },
  { top: '#2D2A5E', mid: '#1A183B', bottom: '#090817', glow: 'rgba(125, 118, 255, 0.34)' },
  { top: '#1D4D3E', mid: '#113026', bottom: '#061410', glow: 'rgba(52, 199, 89, 0.30)' },
  { top: '#5C2A4D', mid: '#33152B', bottom: '#12060F', glow: 'rgba(191, 90, 242, 0.32)' },
  { top: '#6E3524', mid: '#3D1C12', bottom: '#140906', glow: 'rgba(255, 159, 10, 0.30)' },
  { top: '#5E2438', mid: '#35121F', bottom: '#12050A', glow: 'rgba(255, 55, 95, 0.30)' },
  { top: '#1E4D56', mid: '#102B31', bottom: '#051114', glow: 'rgba(90, 200, 250, 0.32)' },
];

function getCallerInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => /[a-zA-Z]/.test(p));
  if (parts.length === 0) return '#';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

interface CallLeg {
  displayName: string;
  number: string;
  onHold: boolean;
}

interface InCallOverlayProps {
  session: ActiveCallSession;
  contacts: Contact[];
  onAccept: () => void;
  onDecline: () => void;
  onEndCall: () => void;
}

const IN_CALL_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

const INCOMING_ACCEPT_WORDS = new Set([
  'accept', 'accepted', 'accepts', 'except', 'answer', 'receive', 'pickup',
  'utha', 'uthao', 'uthalo', 'एक्सेप्ट', 'उठाओ', 'उठा',
]);

const INCOMING_REJECT_WORDS = new Set([
  'reject', 'rejected', 'rejects', 'decline', 'cancel', 'cut', 'kaat', 'kat',
  'kaato', 'disconnect', 'drop', 'hangup', 'रिजेक्ट', 'काट', 'काटो',
]);

function parseIncomingVoiceCommand(texts: string[]): 'accept' | 'reject' | null {
  const tokens = texts
    .flatMap((t) => t.toLowerCase().split(/[\s,.;:!?"'()-]+/))
    .map((t) => t.trim())
    .filter(Boolean);
  const latin = tokens.map((t) => transliterateWordToLatin(t));

  if (
    tokens.some((t) => INCOMING_REJECT_WORDS.has(t)) ||
    latin.some((t) => INCOMING_REJECT_WORDS.has(t))
  ) {
    return 'reject';
  }
  if (
    tokens.some((t) => INCOMING_ACCEPT_WORDS.has(t)) ||
    latin.some((t) => INCOMING_ACCEPT_WORDS.has(t))
  ) {
    return 'accept';
  }
  return null;
}

interface IncomingSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<{ length: number; [i: number]: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function InCallOverlay({
  session,
  contacts,
  onAccept,
  onDecline,
  onEndCall,
}: InCallOverlayProps) {
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false);
  const [isOnHold, setIsOnHold] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);

  // Conference / 2nd call state
  const [secondaryCall, setSecondaryCall] = useState<CallLeg | null>(null);
  const [isConference, setIsConference] = useState(false);
  const [conferenceParticipants, setConferenceParticipants] = useState<string[]>([]);

  // In-call drawers
  const [showKeypad, setShowKeypad] = useState(false);
  const [dtmfTyped, setDtmfTyped] = useState('');
  const [showAddCallSheet, setShowAddCallSheet] = useState(false);
  const [addCallMode, setAddCallMode] = useState<'contacts' | 'keypad'>('contacts');
  const [addSearch, setAddSearch] = useState('');
  const [addNumber, setAddNumber] = useState('');

  const [primaryDisplay, setPrimaryDisplay] = useState(session.displayName);
  const [primaryNumber, setPrimaryNumber] = useState(session.number);
  const [voiceAnswerEnabled, setVoiceAnswerEnabled] = useState(true);
  const [voiceStatusLabel, setVoiceStatusLabel] = useState('Say "Accept" or "Reject"');
  const acceptRef = useRef(onAccept);
  const declineRef = useRef(onDecline);
  acceptRef.current = onAccept;
  declineRef.current = onDecline;

  useEffect(() => {
    setPrimaryDisplay(session.displayName);
    setPrimaryNumber(session.number);
  }, [session.displayName, session.number]);

  // Hands-free incoming call voice recognition: say "Accept" or "Reject"
  useEffect(() => {
    if (session.status !== 'ringing' || !voiceAnswerEnabled) {
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => IncomingSpeechRecognition;
      webkitSpeechRecognition?: new () => IncomingSpeechRecognition;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceStatusLabel('Tap Accept or Decline');
      return;
    }

    let cancelled = false;
    let acted = false;
    let restartTimer: number | null = null;
    let rec: IncomingSpeechRecognition | null = null;

    const startRec = () => {
      if (cancelled || acted) return;
      try {
        rec = new Ctor();
        rec.lang = 'en-IN';
        rec.interimResults = true;
        rec.continuous = true;
        rec.maxAlternatives = 5;

        rec.onresult = (event) => {
          if (cancelled || acted) return;
          const texts: string[] = [];
          for (let i = 0; i < event.results.length; i++) {
            const r = event.results[i];
            for (let j = 0; j < r.length; j++) {
              const tr = r[j]?.transcript?.trim();
              if (tr) texts.push(tr);
            }
          }
          const action = parseIncomingVoiceCommand(texts);
          if (action === 'accept') {
            acted = true;
            setVoiceStatusLabel('Accepting…');
            try {
              rec?.stop();
            } catch {
              // Ignore
            }
            acceptRef.current();
          } else if (action === 'reject') {
            acted = true;
            setVoiceStatusLabel('Rejecting…');
            try {
              rec?.stop();
            } catch {
              // Ignore
            }
            declineRef.current();
          }
        };

        rec.onerror = (ev) => {
          if (cancelled || acted) return;
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setVoiceStatusLabel('Allow mic for voice Accept/Reject');
            cancelled = true;
            return;
          }
          restartTimer = window.setTimeout(startRec, 500);
        };

        rec.onend = () => {
          if (cancelled || acted) return;
          restartTimer = window.setTimeout(startRec, 350);
        };

        setVoiceStatusLabel('Say "Accept" or "Reject"');
        rec.start();
      } catch {
        restartTimer = window.setTimeout(startRec, 700);
      }
    };

    startRec();

    return () => {
      cancelled = true;
      if (restartTimer) window.clearTimeout(restartTimer);
      try {
        rec?.stop();
      } catch {
        // Ignore
      }
    };
  }, [session.status, voiceAnswerEnabled]);

  // Subtle dial / ring pulse audio while dialing or ringing
  useEffect(() => {
    if (session.status !== 'dialing' && session.status !== 'ringing') return;
    playRingPulse();
    const id = window.setInterval(() => {
      playRingPulse();
    }, 1800);
    return () => window.clearInterval(id);
  }, [session.status]);

  // Live m:ss timer when call is active
  useEffect(() => {
    if (session.status !== 'active' || !session.connectedAt) {
      setElapsedSec(0);
      return;
    }
    const update = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - session.connectedAt!) / 1000)));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [session.status, session.connectedAt]);

  const mins = Math.floor(elapsedSec / 60);
  const secs = String(elapsedSec % 60).padStart(2, '0');
  const statusLine =
    session.status === 'ringing'
      ? 'mobile'
      : isOnHold
        ? 'on hold'
        : session.status === 'active'
          ? `${mins}:${secs}`
          : 'calling…';

  const handleStartSecondCall = (num: string, name?: string) => {
    const clean = num.trim();
    if (!clean) return;
    const label = name?.trim() || clean;
    setSecondaryCall({
      displayName: primaryDisplay,
      number: primaryNumber,
      onHold: true,
    });
    setPrimaryDisplay(label);
    setPrimaryNumber(clean);
    setIsOnHold(false);
    setShowAddCallSheet(false);
    setAddNumber('');
    setAddSearch('');
  };

  const handleSwapCalls = () => {
    if (!secondaryCall) return;
    const prevPrimary = { displayName: primaryDisplay, number: primaryNumber, onHold: true };
    setPrimaryDisplay(secondaryCall.displayName);
    setPrimaryNumber(secondaryCall.number);
    setSecondaryCall(prevPrimary);
    setIsOnHold(false);
  };

  const handleMergeConference = () => {
    if (!secondaryCall) return;
    const names = Array.from(
      new Set([
        ...(isConference ? conferenceParticipants : [primaryDisplay]),
        secondaryCall.displayName,
      ])
    );
    setConferenceParticipants(names);
    setIsConference(true);
    setSecondaryCall(null);
    setIsOnHold(false);
  };

  const handleEndCurrentLeg = () => {
    if (secondaryCall) {
      setPrimaryDisplay(secondaryCall.displayName);
      setPrimaryNumber(secondaryCall.number);
      setSecondaryCall(null);
      setIsOnHold(false);
      return;
    }
    onEndCall();
  };

  const filteredContacts = contacts.filter((c) => {
    const q = addSearch.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.number.includes(q);
  });

  const canMerge = Boolean(secondaryCall);
  const poster =
    IOS_CALL_POSTER_THEMES[
      Math.abs(session.posterThemeIndex) % IOS_CALL_POSTER_THEMES.length
    ];

  if (isMinimized) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsMinimized(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setIsMinimized(false);
        }}
        aria-label="Return to main call screen"
        className="fixed top-2.5 left-1/2 z-50 flex w-[min(92vw,340px)] -translate-x-1/2 cursor-pointer items-center justify-between gap-3 rounded-full border border-white/15 bg-[#121214]/95 px-3.5 py-2 text-white shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#34C759] text-white shadow-[0_0_12px_rgba(52,199,89,0.55)]">
            <Phone className="h-3.5 w-3.5 fill-current" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight text-white">
              {isConference ? 'Conference Call' : primaryDisplay}
            </p>
            <p className="font-mono text-[11px] leading-tight tabular-nums text-[#34C759]">
              {statusLine}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (session.status === 'ringing') {
              onDecline();
            } else {
              handleEndCurrentLeg();
            }
          }}
          aria-label="End call"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FF3B30] text-white transition-transform active:scale-95"
        >
          <Phone className="h-3.5 w-3.5 rotate-[135deg] fill-current" />
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between px-7 py-10 text-white select-none"
      style={{
        background: `radial-gradient(circle at 50% 18%, ${poster.glow} 0%, transparent 52%), linear-gradient(180deg, ${poster.top} 0%, ${poster.mid} 48%, ${poster.bottom} 100%)`,
      }}
      role="dialog"
      aria-label="In-call screen"
    >
      {/* Top Minimize to Origin Island */}
      <button
        type="button"
        onClick={() => setIsMinimized(true)}
        aria-label="Minimize call to Origin Island"
        className="absolute top-4 left-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-white backdrop-blur-md transition-colors hover:bg-white/20 active:scale-95"
      >
        <ChevronDown className="h-5 w-5" />
      </button>

      {/* Caller name & status */}
      <div className="mt-5 flex w-full max-w-sm flex-col items-center text-center">
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-white/15 text-2xl font-semibold tracking-tight text-white backdrop-blur-md">
          {isConference ? 'C' : getCallerInitials(primaryDisplay)}
        </div>
        <h2 className="max-w-full truncate text-[30px] font-semibold leading-tight tracking-tight text-white">
          {isConference ? 'Conference Call' : primaryDisplay}
        </h2>
        <p className="mt-1.5 font-mono text-lg tabular-nums text-[#AEAEB2]">
          {isConference
            ? `${conferenceParticipants.length} callers · ${statusLine}`
            : statusLine}
        </p>
        {isConference ? (
          <p className="mt-1 max-w-full truncate text-xs text-white/60">
            {conferenceParticipants.join(', ')}
          </p>
        ) : (
          primaryDisplay !== primaryNumber && (
            <p className="mt-1 font-mono text-xs tabular-nums text-white/50">
              {primaryNumber}
            </p>
          )
        )}

        {/* Secondary / Held Call Banner */}
        {secondaryCall && (
          <div className="mt-4 flex w-full items-center justify-between rounded-2xl bg-white/12 px-4 py-2.5 backdrop-blur-xs">
            <div className="min-w-0 text-left">
              <p className="truncate text-sm font-semibold text-white">
                {secondaryCall.displayName}
              </p>
              <p className="text-xs text-[#AEAEB2]">On Hold</p>
            </div>
            <button
              type="button"
              onClick={handleSwapCalls}
              className="ml-3 shrink-0 rounded-xl bg-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/30"
            >
              Swap
            </button>
          </div>
        )}
      </div>

      {/* Incoming vs Active controls */}
      {session.status === 'ringing' ? (
        <div className="mb-6 flex w-full max-w-xs flex-col items-center gap-6">
          <button
            type="button"
            onClick={() => setVoiceAnswerEnabled((v) => !v)}
            className="flex items-center gap-2 rounded-full bg-white/14 px-4 py-2 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/22"
          >
            {voiceAnswerEnabled ? (
              <Mic className="h-3.5 w-3.5 text-[#34C759]" />
            ) : (
              <MicOff className="h-3.5 w-3.5 text-white/60" />
            )}
            <span>{voiceAnswerEnabled ? voiceStatusLabel : 'Voice Accept/Reject paused'}</span>
          </button>

          <div className="flex w-full items-center justify-between px-5">
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={onDecline}
                aria-label="Decline call"
                className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FF3B30] text-white transition-transform duration-150 hover:brightness-110 active:scale-95"
              >
                <Phone className="h-8 w-8 rotate-[135deg] fill-current" />
              </button>
              <span className="text-sm text-white/90">Decline</span>
            </div>

            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={onAccept}
                aria-label="Accept call"
                className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#34C759] text-white transition-transform duration-150 hover:brightness-110 active:scale-95"
              >
                <Phone className="h-8 w-8 fill-current" />
              </button>
              <span className="text-sm text-white/90">Accept</span>
            </div>
          </div>
        </div>
      ) : showKeypad ? (
        <div className="mb-4 flex w-full max-w-[270px] flex-col items-center">
          <p className="mb-4 min-h-[28px] font-mono text-2xl tracking-wider text-white">
            {dtmfTyped || '\u00A0'}
          </p>
          <div className="grid w-full grid-cols-3 place-items-center gap-3.5">
            {IN_CALL_DIGITS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  playDtmfTone(d);
                  setDtmfTyped((prev) => prev + d);
                }}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-white/15 text-2xl font-normal text-white active:bg-white/30"
              >
                {d}
              </button>
            ))}
          </div>
          <div className="mt-6 flex w-full items-center justify-between px-4">
            <div className="w-12" />
            <button
              type="button"
              onClick={handleEndCurrentLeg}
              aria-label="End call"
              className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#FF3B30] text-white active:scale-95"
            >
              <Phone className="h-7 w-7 rotate-[135deg] fill-current" />
            </button>
            <button
              type="button"
              onClick={() => setShowKeypad(false)}
              className="w-12 text-right text-sm font-medium text-white/90"
            >
              Hide
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-4 flex flex-col items-center">
          {/* 2x3 action buttons grid */}
          <div className="grid w-full max-w-[290px] grid-cols-3 gap-x-5 gap-y-6">
            <InCallAction
              label="mute"
              active={isMuted}
              enabled
              onClick={() => setIsMuted((v) => !v)}
              icon={<MicOff className="h-7 w-7" />}
            />
            <InCallAction
              label="keypad"
              active={false}
              enabled
              onClick={() => setShowKeypad(true)}
              icon={<Grid3x3 className="h-7 w-7" />}
            />
            <InCallAction
              label="speaker"
              active={isSpeaker}
              enabled
              onClick={() => setIsSpeaker((v) => !v)}
              icon={<Volume2 className="h-7 w-7" />}
            />
            {canMerge ? (
              <InCallAction
                label="merge calls"
                active
                enabled
                onClick={handleMergeConference}
                icon={<GitMerge className="h-7 w-7" />}
              />
            ) : (
              <InCallAction
                label="add call"
                active={false}
                enabled
                onClick={() => {
                  setAddCallMode('keypad');
                  setShowAddCallSheet(true);
                }}
                icon={<Plus className="h-7 w-7" />}
              />
            )}
            {secondaryCall ? (
              <InCallAction
                label="swap"
                active={false}
                enabled
                onClick={handleSwapCalls}
                icon={<ArrowLeftRight className="h-7 w-7" />}
              />
            ) : (
              <InCallAction
                label="hold"
                active={isOnHold}
                enabled
                onClick={() => setIsOnHold((v) => !v)}
                icon={<Pause className="h-7 w-7" />}
              />
            )}
            <InCallAction
              label="contacts"
              active={false}
              enabled
              onClick={() => {
                setAddCallMode('contacts');
                setShowAddCallSheet(true);
              }}
              icon={<UserRound className="h-7 w-7" />}
            />
          </div>

          {/* End Call Button */}
          <button
            type="button"
            onClick={handleEndCurrentLeg}
            aria-label="End call"
            className="mt-10 flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FF3B30] text-white transition-transform duration-150 hover:brightness-110 active:scale-95"
          >
            <Phone className="h-8 w-8 rotate-[135deg] fill-current" />
          </button>
        </div>
      )}

      {/* Add Call / Conference Picker Modal */}
      {showAddCallSheet && (
        <div className="fixed inset-0 z-60 flex items-end justify-center bg-black/60 sm:items-center sm:p-4">
          <div className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#1C1C1E] text-white sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h3 className="text-base font-semibold">Add Call (Conference)</h3>
              <button
                type="button"
                onClick={() => setShowAddCallSheet(false)}
                aria-label="Close"
                className="rounded-full p-1 text-[#AEAEB2] hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 px-4 pt-3">
              <button
                type="button"
                onClick={() => setAddCallMode('contacts')}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  addCallMode === 'contacts'
                    ? 'bg-[#0A84FF] text-white'
                    : 'bg-white/10 text-[#AEAEB2]'
                }`}
              >
                Contacts
              </button>
              <button
                type="button"
                onClick={() => setAddCallMode('keypad')}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  addCallMode === 'keypad'
                    ? 'bg-[#0A84FF] text-white'
                    : 'bg-white/10 text-[#AEAEB2]'
                }`}
              >
                Dial Number
              </button>
            </div>

            {addCallMode === 'contacts' ? (
              <div className="flex min-h-0 flex-1 flex-col p-4">
                <div className="mb-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2">
                  <Search className="h-4 w-4 text-[#AEAEB2]" />
                  <input
                    type="text"
                    value={addSearch}
                    onChange={(e) => setAddSearch(e.target.value)}
                    placeholder="Search contact to add"
                    className="w-full bg-transparent text-sm text-white placeholder:text-[#AEAEB2] focus:outline-none"
                  />
                </div>
                <div className="flex-1 overflow-y-auto">
                  {filteredContacts.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#AEAEB2]">
                      Koi contact nahi mila — Dial Number tab se number dial karo.
                    </p>
                  ) : (
                    filteredContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleStartSecondCall(c.number, c.name)}
                        className="flex w-full items-center justify-between border-b border-white/10 px-2 py-3 text-left hover:bg-white/5"
                      >
                        <div>
                          <p className="text-sm font-medium text-white">{c.name}</p>
                          <p className="font-mono text-xs text-[#AEAEB2]">{c.number}</p>
                        </div>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#34C759] text-white">
                          <Phone className="h-4 w-4 fill-current" />
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleStartSecondCall(addNumber);
                }}
                className="space-y-4 p-5"
              >
                <input
                  type="tel"
                  value={addNumber}
                  onChange={(e) => setAddNumber(e.target.value)}
                  placeholder="Enter 2nd phone number"
                  autoFocus
                  className="w-full rounded-xl bg-white/10 px-4 py-3 font-mono text-lg text-white placeholder:text-[#AEAEB2] focus:outline-2 focus:outline-[#0A84FF]"
                />
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#34C759] py-3 text-sm font-semibold text-white"
                >
                  <Phone className="h-4 w-4 fill-current" />
                  Call &amp; Hold Current Call
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface InCallActionProps {
  label: string;
  active: boolean;
  enabled: boolean;
  onClick?: () => void;
  icon: React.ReactNode;
}

function InCallAction({ label, active, enabled, onClick, icon }: InCallActionProps) {
  return (
    <div className={`flex flex-col items-center gap-2 ${enabled ? '' : 'opacity-35'}`}>
      <button
        type="button"
        disabled={!enabled}
        onClick={enabled ? onClick : undefined}
        aria-pressed={enabled ? active : undefined}
        aria-label={label}
        className={`flex h-[68px] w-[68px] items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
          active
            ? 'bg-white text-black'
            : 'bg-white/15 text-white hover:bg-white/25 disabled:hover:bg-white/15'
        } ${enabled ? 'cursor-pointer active:scale-95' : 'cursor-not-allowed'}`}
      >
        {icon}
      </button>
      <span className="text-xs font-medium text-white/90">{label}</span>
    </div>
  );
}
