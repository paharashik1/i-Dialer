import { useEffect, useState } from 'react';
import {
  Grid3x3,
  MicOff,
  Phone,
  Plus,
  UserRound,
  Video,
  Volume2,
} from 'lucide-react';
import { playRingPulse } from '../dtmfAudio';

export type ActiveCallStatus = 'dialing' | 'ringing' | 'active';

export interface ActiveCallSession {
  displayName: string;
  number: string;
  status: ActiveCallStatus;
  connectedAt: number | null;
}

interface InCallOverlayProps {
  session: ActiveCallSession;
  onAccept: () => void;
  onDecline: () => void;
  onEndCall: () => void;
}

export function InCallOverlay({
  session,
  onAccept,
  onDecline,
  onEndCall,
}: InCallOverlayProps) {
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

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
      : session.status === 'active'
        ? `${mins}:${secs}`
        : 'calling…';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between px-7 py-10 text-white select-none"
      style={{
        background: 'linear-gradient(180deg, #3A3A3C 0%, #1C1C1E 50%, #000000 100%)',
      }}
      role="dialog"
      aria-label="In-call screen"
    >
      {/* Caller name & status */}
      <div className="mt-10 flex w-full max-w-sm flex-col items-center text-center">
        <h2 className="max-w-full truncate text-[32px] font-semibold leading-tight tracking-tight text-white">
          {session.displayName}
        </h2>
        <p className="mt-2 font-mono text-lg tabular-nums text-[#AEAEB2]">
          {statusLine}
        </p>
        {session.displayName !== session.number && (
          <p className="mt-1 font-mono text-xs tabular-nums text-white/50">
            {session.number}
          </p>
        )}
      </div>

      {/* Incoming vs Active controls */}
      {session.status === 'ringing' ? (
        <div className="mb-6 flex items-center justify-between px-5">
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={onDecline}
              aria-label="Decline call"
              className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FF3B30] text-white transition-transform duration-150 hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
              className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#34C759] text-white transition-transform duration-150 hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Phone className="h-8 w-8 fill-current" />
            </button>
            <span className="text-sm text-white/90">Accept</span>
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
              enabled={false}
              icon={<Grid3x3 className="h-7 w-7" />}
            />
            <InCallAction
              label="speaker"
              active={isSpeaker}
              enabled
              onClick={() => setIsSpeaker((v) => !v)}
              icon={<Volume2 className="h-7 w-7" />}
            />
            <InCallAction
              label="add call"
              active={false}
              enabled={false}
              icon={<Plus className="h-7 w-7" />}
            />
            <InCallAction
              label="video"
              active={false}
              enabled={false}
              icon={<Video className="h-7 w-7" />}
            />
            <InCallAction
              label="contacts"
              active={false}
              enabled={false}
              icon={<UserRound className="h-7 w-7" />}
            />
          </div>

          {/* End Call Button */}
          <button
            type="button"
            onClick={onEndCall}
            aria-label="End call"
            className="mt-10 flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FF3B30] text-white transition-transform duration-150 hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Phone className="h-8 w-8 rotate-[135deg] fill-current" />
          </button>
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
