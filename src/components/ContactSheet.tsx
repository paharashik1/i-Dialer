import { useEffect, useState } from 'react';
import {
  MessageCircle,
  MessageSquare,
  Pencil,
  Phone,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { buildWhatsAppUrl, triggerSystemSms } from '../phoneActions';
import type { Contact } from '../voiceCommand';

interface ContactSheetProps {
  contact: Contact | null;
  useRealTelLinks: boolean;
  onClose: () => void;
  onCall: (number: string, name?: string | null) => void;
  onToggleFavorite: (id: string) => void;
  onUpdate: (id: string, name: string, number: string, label: string) => void;
  onDelete: (id: string) => void;
}

export function ContactSheet({
  contact,
  useRealTelLinks,
  onClose,
  onCall,
  onToggleFavorite,
  onUpdate,
  onDelete,
}: ContactSheetProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [label, setLabel] = useState('mobile');

  useEffect(() => {
    if (contact) {
      setName(contact.name);
      setNumber(contact.number);
      setLabel(contact.label || 'mobile');
      setEditing(false);
    }
  }, [contact]);

  if (!contact) return null;

  const telHref = `tel:${contact.number.replace(/[^\d+*#]/g, '')}`;
  const initials = contact.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !number.trim()) return;
    onUpdate(contact.id, name.trim(), number.trim(), label);
    setEditing(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={contact.name}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-[#F2F2F7] pb-6 text-black shadow-2xl sm:rounded-3xl dark:bg-[#1C1C1E] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[#0A84FF]"
          >
            <Pencil className="h-4 w-4" />
            {editing ? 'Cancel' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/5 text-[#636366] hover:bg-black/10 dark:bg-white/10 dark:text-[#AEAEB2]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="space-y-3 px-5 pt-2">
            <h3 className="text-lg font-semibold">Edit Contact</h3>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name"
              required
              className="w-full rounded-xl bg-white px-4 py-3 text-sm text-black focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#2C2C2E] dark:text-white"
            />
            <input
              type="tel"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="Phone number"
              required
              className="w-full rounded-xl bg-white px-4 py-3 font-mono text-sm text-black focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#2C2C2E] dark:text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              {(['mobile', 'home', 'work'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setLabel(opt)}
                  className={`rounded-xl py-2.5 text-xs font-semibold capitalize transition-colors ${
                    label === opt
                      ? 'bg-[#0A84FF] text-white'
                      : 'bg-white text-[#636366] dark:bg-[#2C2C2E] dark:text-[#AEAEB2]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0A84FF] py-3 text-sm font-semibold text-white hover:opacity-90"
            >
              Save Changes
            </button>
          </form>
        ) : (
          <div className="px-5">
            <div className="flex flex-col items-center pt-1 pb-5 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#8E8E93]/25 text-2xl font-bold text-black dark:bg-[#3A3A3C] dark:text-white">
                {initials || '?'}
              </div>
              <h3 className="mt-3 text-2xl font-bold tracking-tight">{contact.name}</h3>
              <p className="mt-1 font-mono text-sm tabular-nums text-[#8E8E93]">
                {contact.number}
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {useRealTelLinks ? (
                <a
                  href={telHref}
                  onClick={() => {
                    onClose();
                    onCall(contact.number, contact.name);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-[#34C759] transition-colors hover:bg-black/5 dark:bg-[#2C2C2E] dark:hover:bg-white/10"
                >
                  <Phone className="h-5 w-5 fill-current" />
                  <span className="text-xs font-medium">call</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCall(contact.number, contact.name);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-[#34C759] transition-colors hover:bg-black/5 dark:bg-[#2C2C2E] dark:hover:bg-white/10"
                >
                  <Phone className="h-5 w-5 fill-current" />
                  <span className="text-xs font-medium">call</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => triggerSystemSms(contact.number)}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-[#0A84FF] transition-colors hover:bg-black/5 dark:bg-[#2C2C2E] dark:hover:bg-white/10"
              >
                <MessageSquare className="h-5 w-5" />
                <span className="text-xs font-medium">message</span>
              </button>

              <a
                href={buildWhatsAppUrl(contact.number)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-[#25D366] transition-colors hover:bg-black/5 dark:bg-[#2C2C2E] dark:hover:bg-white/10"
              >
                <MessageCircle className="h-5 w-5" />
                <span className="text-xs font-medium">whatsapp</span>
              </a>

              <button
                type="button"
                onClick={() => onToggleFavorite(contact.id)}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white py-3 transition-colors hover:bg-black/5 dark:bg-[#2C2C2E] dark:hover:bg-white/10 ${
                  contact.favorite ? 'text-amber-500' : 'text-[#8E8E93]'
                }`}
              >
                <Star className={`h-5 w-5 ${contact.favorite ? 'fill-current' : ''}`} />
                <span className="text-xs font-medium">
                  {contact.favorite ? 'starred' : 'favorite'}
                </span>
              </button>
            </div>

            <div className="mt-4 rounded-2xl bg-white p-4 dark:bg-[#2C2C2E]">
              <p className="text-xs text-[#8E8E93]">{contact.label || 'mobile'}</p>
              {useRealTelLinks ? (
                <a
                  href={telHref}
                  onClick={() => {
                    onClose();
                    onCall(contact.number, contact.name);
                  }}
                  className="mt-1 inline-block font-mono text-base font-medium tabular-nums text-[#0A84FF] hover:underline"
                >
                  {contact.number}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCall(contact.number, contact.name);
                  }}
                  className="mt-1 font-mono text-base font-medium tabular-nums text-[#0A84FF] hover:underline"
                >
                  {contact.number}
                </button>
              )}
            </div>

            {/* Delete */}
            <button
              type="button"
              onClick={() => {
                onDelete(contact.id);
                onClose();
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-semibold text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/10 dark:bg-[#2C2C2E]"
            >
              <Trash2 className="h-4 w-4" />
              Delete Contact
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
