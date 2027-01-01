import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ClipboardPaste,
  Download,
  FileUp,
  Info,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { playDtmfTone } from '../dtmfAudio';
import { supportsDeviceContactPicker } from '../phoneActions';
import {
  transliterateWordToLatin,
  type Contact,
  type RecentCall,
} from '../voiceCommand';

function formatExactDateTime(dateMillis: number): string {
  if (!dateMillis) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(dateMillis));
  } catch {
    return new Date(dateMillis).toLocaleString();
  }
}

interface MergedRecentGroup {
  key: string;
  displayName: string;
  hasSavedName: boolean;
  primaryNumber: string;
  latestCall: RecentCall;
  calls: RecentCall[];
}

function sanitizeTelHref(raw: string): string {
  return `tel:${raw.replace(/[^\d+*#]/g, '')}`;
}

interface RecentsTabProps {
  recents: RecentCall[];
  contacts: Contact[];
  useRealTelLinks: boolean;
  selectedGroupKey?: string | null;
  onSelectedGroupKeyChange?: (key: string | null) => void;
  onCall: (number: string, name?: string | null) => void;
  onDeleteRecent: (id: string) => void;
  onInspectNumber: (number: string, name?: string | null) => void;
  onQuickSaveContact: (name: string, number: string, label: string) => void;
  onDownloadAndroidZip: () => void;
}

export function RecentsTab({
  recents,
  contacts,
  useRealTelLinks,
  selectedGroupKey: controlledGroupKey,
  onSelectedGroupKeyChange,
  onCall,
  onDeleteRecent,
  onInspectNumber,
  onQuickSaveContact,
  onDownloadAndroidZip,
}: RecentsTabProps) {
  const [filter, setFilter] = useState<'all' | 'missed'>('all');
  const [editing, setEditing] = useState(false);
  const [internalGroupKey, setInternalGroupKey] = useState<string | null>(null);
  const [saveModalNumber, setSaveModalNumber] = useState<string | null>(null);
  const [saveName, setSaveName] = useState('');
  const [saveLabel, setSaveLabel] = useState<'mobile' | 'home' | 'work'>('mobile');

  const selectedGroupKey =
    controlledGroupKey !== undefined ? controlledGroupKey : internalGroupKey;
  const setSelectedGroupKey = (next: string | null) => {
    if (onSelectedGroupKeyChange) {
      onSelectedGroupKeyChange(next);
    } else {
      setInternalGroupKey(next);
    }
  };

  const openQuickSaveModal = (rawNumber: string) => {
    setSaveModalNumber(rawNumber.trim());
    setSaveName('');
    setSaveLabel('mobile');
  };

  const handleQuickSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveModalNumber || !saveName.trim()) return;
    onQuickSaveContact(saveName.trim(), saveModalNumber, saveLabel);
    setSaveModalNumber(null);
    setSaveName('');
    setSelectedGroupKey(null);
  };

  const visible = useMemo(
    () => (filter === 'missed' ? recents.filter((r) => r.type === 'missed') : recents),
    [recents, filter]
  );

  const mergedGroups = useMemo<MergedRecentGroup[]>(() => {
    const resolveName = (item: RecentCall): { title: string; hasSavedName: boolean } => {
      const tail = item.number.replace(/\D/g, '').slice(-10);
      if (tail.length >= 7) {
        const found = contacts.find((c) => c.number.replace(/\D/g, '').endsWith(tail));
        if (found?.name?.trim()) return { title: found.name.trim(), hasSavedName: true };
      }
      const trimmedName = item.name?.trim();
      if (
        trimmedName &&
        trimmedName.replace(/\D/g, '') !== item.number.replace(/\D/g, '')
      ) {
        return { title: trimmedName, hasSavedName: true };
      }
      return { title: item.number || 'Unknown', hasSavedName: false };
    };

    const sorted = [...visible].sort((a, b) => b.dateMillis - a.dateMillis);
    const map = new Map<string, MergedRecentGroup>();

    for (const item of sorted) {
      const { title, hasSavedName } = resolveName(item);
      const digitsTail = item.number.replace(/\D/g, '').slice(-10);
      const key = hasSavedName
        ? `name:${title.toLowerCase()}`
        : `num:${digitsTail.length >= 7 ? digitsTail : item.number.trim() || item.id}`;

      const existing = map.get(key);
      if (existing) {
        existing.calls.push(item);
      } else {
        map.set(key, {
          key,
          displayName: title,
          hasSavedName,
          primaryNumber: item.number,
          latestCall: item,
          calls: [item],
        });
      }
    }

    return Array.from(map.values());
  }, [visible, contacts]);

  const selectedGroup = useMemo(
    () => (selectedGroupKey ? mergedGroups.find((g) => g.key === selectedGroupKey) ?? null : null),
    [mergedGroups, selectedGroupKey]
  );

  const renderCallTypeLabel = (type: RecentCall['type']) =>
    type === 'missed' ? 'Missed' : type === 'incoming' ? 'Incoming' : 'Outgoing';

  return (
    <div className="flex h-full flex-col px-4 pt-3">
      <div className="flex items-center justify-between pb-2">
        <div className="inline-flex rounded-lg bg-[#E5E5EA] p-0.5 dark:bg-[#1C1C1E]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-md px-3.5 py-1 text-xs font-semibold transition-colors ${
              filter === 'all'
                ? 'bg-white text-black shadow-xs dark:bg-[#3A3A3C] dark:text-white'
                : 'text-[#636366] dark:text-[#AEAEB2]'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setFilter('missed')}
            className={`rounded-md px-3.5 py-1 text-xs font-semibold transition-colors ${
              filter === 'missed'
                ? 'bg-white text-black shadow-xs dark:bg-[#3A3A3C] dark:text-white'
                : 'text-[#636366] dark:text-[#AEAEB2]'
            }`}
          >
            Missed
          </button>
        </div>

        {recents.length > 0 && (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="min-h-[36px] px-2 text-sm font-medium text-[#0A84FF]"
          >
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </div>

      <h1 className="pb-3 text-[34px] font-bold leading-tight tracking-tight text-black dark:text-white">
        Recents
      </h1>

      {mergedGroups.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 pb-20 text-center">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 dark:bg-[#1C1C1E]">
            <p className="text-base font-semibold text-black dark:text-white">
              {filter === 'missed' ? 'No missed calls' : 'No recent calls yet'}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8E8E93]">
              Calls made in this app are saved here. Due to browser restrictions, only the native Android APK can read your system call log.
            </p>
            <button
              type="button"
              onClick={onDownloadAndroidZip}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0A84FF] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" />
              Native Android APK Project (.zip)
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pb-24 lg:pb-8">
          <div className="overflow-hidden rounded-[12px] bg-white dark:bg-[#1C1C1E]">
            {mergedGroups.map((group, idx) => {
              const latest = group.latestCall;
              const isMissed = latest.type === 'missed';
              const callCount = group.calls.length;
              const callNameArg = group.hasSavedName ? group.displayName : null;

              return (
                <div key={group.key}>
                  <div className="flex min-h-[64px] items-center">
                    {editing && (
                      <button
                        type="button"
                        onClick={() => {
                          for (const c of group.calls) onDeleteRecent(c.id);
                        }}
                        aria-label={`Delete history for ${group.displayName}`}
                        className="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#FF3B30] hover:bg-[#FF3B30]/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}

                    {/* Tapping the merged contact row opens full call history */}
                    <button
                      type="button"
                      onClick={() => setSelectedGroupKey(group.key)}
                      className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-black/[0.03] active:bg-black/[0.06] dark:hover:bg-white/[0.04] dark:active:bg-white/[0.08]"
                    >
                      <span
                        className={`shrink-0 ${
                          isMissed ? 'text-[#FF3B30]' : 'text-[#8E8E93]'
                        }`}
                        aria-hidden="true"
                      >
                        {latest.type === 'missed' ? (
                          <PhoneMissed className="h-4 w-4" />
                        ) : latest.type === 'incoming' ? (
                          <PhoneIncoming className="h-4 w-4" />
                        ) : (
                          <PhoneOutgoing className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p
                            className={`truncate text-[16px] font-medium ${
                              isMissed ? 'text-[#FF3B30]' : 'text-black dark:text-white'
                            }`}
                          >
                            {group.displayName}
                          </p>
                          {callCount > 1 && (
                            <span className="shrink-0 text-[13px] font-medium text-[#8E8E93]">
                              ({callCount})
                            </span>
                          )}
                        </div>
                        <p
                          className={`truncate font-mono text-[12px] tabular-nums ${
                            isMissed ? 'text-[#FF3B30]/85' : 'text-[#8E8E93]'
                          }`}
                        >
                          {renderCallTypeLabel(latest.type)} · {formatExactDateTime(latest.dateMillis)}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#C7C7CC] dark:text-[#48484A]" />
                    </button>

                    {/* Direct Add-to-Contacts & Quick-Call buttons on the right */}
                    {!editing && (
                      <div className="mr-3 flex shrink-0 items-center gap-2">
                        {!group.hasSavedName && group.primaryNumber.trim() && (
                          <button
                            type="button"
                            onClick={() => openQuickSaveModal(group.primaryNumber)}
                            aria-label={`Add ${group.primaryNumber} to contacts`}
                            title="Add to Contacts"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0A84FF]/15 text-[#0A84FF] transition-colors hover:bg-[#0A84FF]/25"
                          >
                            <UserPlus className="h-4 w-4" />
                          </button>
                        )}
                        {useRealTelLinks ? (
                          <a
                            href={sanitizeTelHref(group.primaryNumber)}
                            onClick={() => onCall(group.primaryNumber, callNameArg)}
                            aria-label={`Call ${group.displayName}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#34C759]/15 text-[#34C759] transition-colors hover:bg-[#34C759]/25"
                          >
                            <Phone className="h-4 w-4 fill-current" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onCall(group.primaryNumber, callNameArg)}
                            aria-label={`Call ${group.displayName}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#34C759]/15 text-[#34C759] transition-colors hover:bg-[#34C759]/25"
                          >
                            <Phone className="h-4 w-4 fill-current" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {idx < mergedGroups.length - 1 && (
                    <div className="ml-11 h-px bg-[#E5E5EA] dark:bg-[#2C2C2E]" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Call History Modal for Selected Merged Contact */}
      {selectedGroup && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => setSelectedGroupKey(null)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#F2F2F7] shadow-2xl sm:rounded-3xl dark:bg-[#1C1C1E]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E5EA] px-5 py-4 dark:border-[#2C2C2E]">
              <div className="min-w-0 pr-3">
                <h2 className="truncate text-lg font-bold text-black dark:text-white">
                  {selectedGroup.displayName}
                </h2>
                <p className="truncate font-mono text-xs text-[#8E8E93]">
                  {selectedGroup.primaryNumber} · {selectedGroup.calls.length}{' '}
                  {selectedGroup.calls.length === 1 ? 'call' : 'calls'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onInspectNumber(
                      selectedGroup.primaryNumber,
                      selectedGroup.hasSavedName ? selectedGroup.displayName : null
                    );
                    setSelectedGroupKey(null);
                  }}
                  aria-label="Contact info"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-black/5 text-[#0A84FF] hover:bg-black/10 dark:bg-white/10"
                >
                  <Info className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedGroupKey(null)}
                  aria-label="Close history"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-black/5 text-[#636366] hover:bg-black/10 dark:bg-white/10 dark:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              <div className="overflow-hidden rounded-2xl bg-white dark:bg-[#2C2C2E]">
                {selectedGroup.calls.map((entry, idx) => {
                  const isMissed = entry.type === 'missed';
                  return (
                    <div key={entry.id}>
                      <div className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`shrink-0 ${
                              isMissed ? 'text-[#FF3B30]' : 'text-[#8E8E93]'
                            }`}
                          >
                            {entry.type === 'missed' ? (
                              <PhoneMissed className="h-4 w-4" />
                            ) : entry.type === 'incoming' ? (
                              <PhoneIncoming className="h-4 w-4" />
                            ) : (
                              <PhoneOutgoing className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold ${
                                isMissed ? 'text-[#FF3B30]' : 'text-black dark:text-white'
                              }`}
                            >
                              {renderCallTypeLabel(entry.type)} Call
                            </p>
                            <p className="font-mono text-xs tabular-nums text-[#8E8E93]">
                              {formatExactDateTime(entry.dateMillis)}
                            </p>
                            {entry.number && entry.number !== selectedGroup.displayName && (
                              <p className="font-mono text-[11px] text-[#8E8E93]/80">
                                {entry.number}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteRecent(entry.id)}
                          aria-label="Delete call entry"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#8E8E93] hover:bg-[#FF3B30]/10 hover:text-[#FF3B30]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {idx < selectedGroup.calls.length - 1 && (
                        <div className="ml-11 h-px bg-[#E5E5EA] dark:bg-[#3A3A3C]" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#E5E5EA] p-4 dark:border-[#2C2C2E]">
              {!selectedGroup.hasSavedName && selectedGroup.primaryNumber.trim() && (
                <button
                  type="button"
                  onClick={() => openQuickSaveModal(selectedGroup.primaryNumber)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0A84FF] py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95"
                >
                  <UserPlus className="h-4 w-4" />
                  Add to Contacts
                </button>
              )}
              {useRealTelLinks ? (
                <a
                  href={sanitizeTelHref(selectedGroup.primaryNumber)}
                  onClick={() => {
                    onCall(
                      selectedGroup.primaryNumber,
                      selectedGroup.hasSavedName ? selectedGroup.displayName : null
                    );
                    setSelectedGroupKey(null);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#34C759] py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95"
                >
                  <Phone className="h-4 w-4 fill-current" />
                  Call {selectedGroup.displayName}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onCall(
                      selectedGroup.primaryNumber,
                      selectedGroup.hasSavedName ? selectedGroup.displayName : null
                    );
                    setSelectedGroupKey(null);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#34C759] py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95"
                >
                  <Phone className="h-4 w-4 fill-current" />
                  Call {selectedGroup.displayName}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Save to Contacts Modal directly from Recents */}
      {saveModalNumber && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
          onClick={() => setSaveModalNumber(null)}
        >
          <form
            onSubmit={handleQuickSaveSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3.5 rounded-t-3xl bg-[#F2F2F7] p-5 shadow-2xl sm:rounded-3xl dark:bg-[#1C1C1E]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A84FF]/15 text-[#0A84FF]">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-black dark:text-white">
                    Add to Contacts
                  </h2>
                  <p className="font-mono text-xs tabular-nums text-[#8E8E93]">
                    {saveModalNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveModalNumber(null)}
                aria-label="Close add contact"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-[#636366] hover:bg-black/10 dark:bg-white/10 dark:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Contact name (e.g. Rahul, Papa)"
                autoFocus
                required
                className="w-full rounded-xl bg-white px-3.5 py-3 text-sm text-black placeholder:text-[#8E8E93] focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#2C2C2E] dark:text-white"
              />
              <input
                type="tel"
                value={saveModalNumber}
                onChange={(e) => setSaveModalNumber(e.target.value)}
                placeholder="Phone number"
                required
                className="w-full rounded-xl bg-white px-3.5 py-3 font-mono text-sm text-black placeholder:text-[#8E8E93] focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#2C2C2E] dark:text-white"
              />
              <div className="flex items-center gap-2">
                {(['mobile', 'home', 'work'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSaveLabel(opt)}
                    className={`flex-1 rounded-xl py-2 text-xs font-semibold capitalize ${
                      saveLabel === opt
                        ? 'bg-[#0A84FF] text-white'
                        : 'bg-white text-[#636366] dark:bg-[#2C2C2E] dark:text-[#AEAEB2]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-[#34C759] py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95"
            >
              Save Contact
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

interface ContactsTabProps {
  contacts: Contact[];
  useRealTelLinks: boolean;
  prefillNewNumber?: string | null;
  onClearPrefillNewNumber?: () => void;
  onCall: (number: string, name?: string | null) => void;
  onAddContact: (name: string, number: string, label: string) => void;
  onSelectContact: (contact: Contact) => void;
  onPickPhoneContacts: () => void;
  onImportVcfClick: () => void;
}

export function ContactsTab({
  contacts,
  useRealTelLinks,
  prefillNewNumber,
  onClearPrefillNewNumber,
  onCall,
  onAddContact,
  onSelectContact,
  onPickPhoneContacts,
  onImportVcfClick,
}: ContactsTabProps) {
  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNumber, setNewNumber] = useState('');
  const [newLabel, setNewLabel] = useState('mobile');
  const canPickFromPhone = supportsDeviceContactPicker();

  useEffect(() => {
    if (prefillNewNumber) {
      setNewNumber(prefillNewNumber);
      setNewName('');
      setShowAddForm(true);
      onClearPrefillNewNumber?.();
    }
  }, [prefillNewNumber, onClearPrefillNewNumber]);

  const favorites = useMemo(() => contacts.filter((c) => c.favorite), [contacts]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return contacts;
    const qLower = q.toLowerCase();
    const qLatin = q
      .split(/\s+/)
      .map((w) => transliterateWordToLatin(w))
      .join(' ');
    const qDigits = q.replace(/\D/g, '');

    return contacts.filter((c) => {
      const nameLower = c.name.toLowerCase();
      return (
        nameLower.includes(qLower) ||
        (qLatin.length > 0 && nameLower.includes(qLatin)) ||
        c.number.toLowerCase().includes(qLower) ||
        (qDigits.length > 0 && c.number.replace(/\D/g, '').includes(qDigits))
      );
    });
  }, [contacts, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Contact[]>();
    for (const c of filtered) {
      const first = c.name.trim()[0]?.toUpperCase() ?? '#';
      const key = /[A-Z]/.test(first) ? first : '#';
      const list = map.get(key) ?? [];
      list.push(c);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newNumber.trim()) return;
    onAddContact(newName.trim(), newNumber.trim(), newLabel);
    setNewName('');
    setNewNumber('');
    setNewLabel('mobile');
    setShowAddForm(false);
  };

  return (
    <div className="flex h-full flex-col px-4 pt-3">
      <div className="flex items-center justify-between pb-2">
        <h1 className="text-[34px] font-bold leading-tight tracking-tight text-black dark:text-white">
          Contacts
        </h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={canPickFromPhone ? onPickPhoneContacts : onImportVcfClick}
            aria-label="Import phone contacts"
            className="flex h-10 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[#0A84FF] hover:bg-[#0A84FF]/10"
          >
            <UserPlus className="h-4 w-4" />
            Import
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            aria-label="Add contact"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#0A84FF] transition-colors hover:bg-[#0A84FF]/10"
          >
            {showAddForm ? <X className="h-5 w-5" /> : <Plus className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSave}
          className="mb-3 space-y-2.5 rounded-[12px] bg-white p-3.5 dark:bg-[#1C1C1E]"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Contact name (e.g. Papa, Rahul)"
            autoFocus
            className="w-full rounded-lg bg-[#F2F2F7] px-3 py-2.5 text-sm text-black placeholder:text-[#8E8E93] focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#2C2C2E] dark:text-white"
            required
          />
          <input
            type="tel"
            value={newNumber}
            onChange={(e) => setNewNumber(e.target.value)}
            placeholder="Phone number (e.g. +91 98765 43210)"
            className="w-full rounded-lg bg-[#F2F2F7] px-3 py-2.5 font-mono text-sm text-black placeholder:text-[#8E8E93] focus:outline-2 focus:outline-[#0A84FF] dark:bg-[#2C2C2E] dark:text-white"
            required
          />
          <div className="flex items-center gap-2">
            {(['mobile', 'home', 'work'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setNewLabel(opt)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold capitalize ${
                  newLabel === opt
                    ? 'bg-[#0A84FF] text-white'
                    : 'bg-[#F2F2F7] text-[#636366] dark:bg-[#2C2C2E] dark:text-[#AEAEB2]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#34C759] py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Save Contact
          </button>
        </form>
      )}

      {contacts.length > 0 && (
        <div className="mb-3 flex items-center gap-2 rounded-[10px] bg-[#E5E5EA] px-3 py-2.5 dark:bg-[#1C1C1E]">
          <Search className="h-4 w-4 shrink-0 text-[#8E8E93]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, Hindi, or number"
            aria-label="Search contacts"
            className="w-full bg-transparent text-[15px] text-black placeholder:text-[#8E8E93] focus:outline-none dark:text-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-[#8E8E93] hover:text-black dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto pb-24 lg:pb-8">
        {contacts.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-2 pb-12 text-center">
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 dark:bg-[#1C1C1E]">
              <p className="text-base font-semibold text-black dark:text-white">
                Import Your Phone Contacts
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8E8E93]">
                Browser apps cannot read contacts automatically without permission. Bring in your contacts in one tap:
              </p>
              <div className="mt-4 flex flex-col gap-2.5">
                {canPickFromPhone && (
                  <button
                    type="button"
                    onClick={onPickPhoneContacts}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#34C759] py-2.5 text-sm font-semibold text-white hover:opacity-90"
                  >
                    <UserPlus className="h-4 w-4" />
                    Choose from Phone Contacts
                  </button>
                )}
                <button
                  type="button"
                  onClick={onImportVcfClick}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A84FF] py-2.5 text-sm font-semibold text-white hover:opacity-90"
                >
                  <FileUp className="h-4 w-4" />
                  Import .vcf Contact File
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F2F2F7] py-2.5 text-sm font-medium text-black hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:text-white"
                >
                  <Plus className="h-4 w-4" />
                  Add New Contact
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {!query && favorites.length > 0 && (
              <div className="mb-4">
                <p className="mb-2 px-1 text-xs font-semibold text-[#8E8E93]">Favorites</p>
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {favorites.map((fav) =>
                    useRealTelLinks ? (
                      <a
                        key={fav.id}
                        href={sanitizeTelHref(fav.number)}
                        onClick={() => onCall(fav.number, fav.name)}
                        className="flex min-w-[92px] flex-col items-center rounded-[12px] bg-white px-3 py-2.5 text-center transition-colors hover:bg-black/5 dark:bg-[#1C1C1E] dark:hover:bg-white/10"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#34C759]/15 text-sm font-bold text-[#34C759]">
                          {fav.name[0]?.toUpperCase() ?? '?'}
                        </div>
                        <span className="mt-1.5 max-w-[80px] truncate text-xs font-medium text-black dark:text-white">
                          {fav.name.split(' ')[0]}
                        </span>
                      </a>
                    ) : (
                      <button
                        key={fav.id}
                        type="button"
                        onClick={() => onCall(fav.number, fav.name)}
                        className="flex min-w-[92px] flex-col items-center rounded-[12px] bg-white px-3 py-2.5 text-center transition-colors hover:bg-black/5 dark:bg-[#1C1C1E] dark:hover:bg-white/10"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#34C759]/15 text-sm font-bold text-[#34C759]">
                          {fav.name[0]?.toUpperCase() ?? '?'}
                        </div>
                        <span className="mt-1.5 max-w-[80px] truncate text-xs font-medium text-black dark:text-white">
                          {fav.name.split(' ')[0]}
                        </span>
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {grouped.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-sm text-[#8E8E93]">
                No contacts found
              </div>
            ) : (
              <div className="space-y-4">
                {grouped.map(([letter, list]) => (
                  <div key={letter}>
                    <p className="mb-1.5 px-1 text-xs font-semibold text-[#8E8E93]">{letter}</p>
                    <div className="overflow-hidden rounded-[12px] bg-white dark:bg-[#1C1C1E]">
                      {list.map((contact, idx) => {
                        const rowBody = (
                          <>
                            <span className="flex items-center gap-1.5 truncate text-[16px] font-medium text-black dark:text-white">
                              {contact.name}
                              {contact.favorite && (
                                <Star className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500" />
                              )}
                            </span>
                            <span className="font-mono text-[13px] tabular-nums text-[#8E8E93]">
                              {contact.number}
                            </span>
                          </>
                        );
                        return (
                          <div key={contact.id}>
                            <div className="flex min-h-[58px] items-center">
                              {useRealTelLinks ? (
                                <a
                                  href={sanitizeTelHref(contact.number)}
                                  onClick={() => onCall(contact.number, contact.name)}
                                  className="flex min-w-0 flex-1 flex-col justify-center px-4 py-2.5 text-left transition-colors duration-150 hover:bg-black/[0.03] active:bg-black/[0.06] dark:hover:bg-white/[0.04] dark:active:bg-white/[0.08]"
                                >
                                  {rowBody}
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onCall(contact.number, contact.name)}
                                  className="flex min-w-0 flex-1 flex-col justify-center px-4 py-2.5 text-left transition-colors duration-150 hover:bg-black/[0.03] active:bg-black/[0.06] dark:hover:bg-white/[0.04] dark:active:bg-white/[0.08]"
                                >
                                  {rowBody}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSelectContact(contact)}
                                aria-label={`Contact info for ${contact.name}`}
                                className="mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#0A84FF] hover:bg-[#0A84FF]/10"
                              >
                                <Info className="h-4 w-4" />
                              </button>
                            </div>
                            {idx < list.length - 1 && (
                              <div className="ml-4 h-px bg-[#E5E5EA] dark:bg-[#2C2C2E]" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface KeypadTabProps {
  number: string;
  contacts: Contact[];
  useRealTelLinks: boolean;
  copiedNumber?: string | null;
  onPasteCopiedNumber?: () => void;
  onDismissCopiedNumber?: () => void;
  onManualPasteFromClipboard?: () => void;
  onNumberChange: (next: string) => void;
  onCall: (number: string, name?: string | null) => void;
  onSaveTypedNumber: (number: string) => void;
  onOpenSettings?: () => void;
}

const KEYPAD_ROWS: Array<Array<{ digit: string; letters: string }>> = [
  [
    { digit: '1', letters: '' },
    { digit: '2', letters: 'ABC' },
    { digit: '3', letters: 'DEF' },
  ],
  [
    { digit: '4', letters: 'GHI' },
    { digit: '5', letters: 'JKL' },
    { digit: '6', letters: 'MNO' },
  ],
  [
    { digit: '7', letters: 'PQRS' },
    { digit: '8', letters: 'TUV' },
    { digit: '9', letters: 'WXYZ' },
  ],
  [
    { digit: '*', letters: '' },
    { digit: '0', letters: '+' },
    { digit: '#', letters: '' },
  ],
];

export function KeypadTab({
  number,
  contacts,
  useRealTelLinks,
  copiedNumber,
  onPasteCopiedNumber,
  onDismissCopiedNumber,
  onManualPasteFromClipboard,
  onNumberChange,
  onCall,
  onSaveTypedNumber,
  onOpenSettings,
}: KeypadTabProps) {
  const zeroHoldTimer = useRef<number | null>(null);
  const longPressedZero = useRef(false);
  const backHoldTimer = useRef<number | null>(null);

  const smartMatch = useMemo(() => {
    const digits = number.replace(/\D/g, '');
    if (digits.length < 3) return null;
    return contacts.find((c) => c.number.replace(/\D/g, '').includes(digits)) ?? null;
  }, [number, contacts]);

  const pressDigit = (digit: string) => {
    playDtmfTone(digit);
    onNumberChange(number + digit);
  };

  const hasNumber = number.trim().length > 0;
  const showCopiedBanner = Boolean(copiedNumber && copiedNumber !== number.trim());

  return (
    <div className="flex h-full flex-col justify-between px-6 pt-3 pb-20 lg:pb-20 select-none">
      <div className="flex min-h-[36px] items-center justify-end">
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            title="Settings"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/5 transition-colors hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"
          >
            <Settings className="h-[18px] w-[18px] text-[#0A84FF]" />
          </button>
        )}
      </div>

      <div className="flex min-h-[82px] flex-col items-center justify-center px-2 text-center">
        <span className="max-w-full truncate font-mono text-[36px] font-normal tracking-tight tabular-nums text-black dark:text-white">
          {number || '\u00A0'}
        </span>
        <div className="mt-1 min-h-[28px]">
          {smartMatch ? (
            useRealTelLinks ? (
              <a
                href={sanitizeTelHref(smartMatch.number)}
                onClick={() => onCall(smartMatch.number, smartMatch.name)}
                className="text-sm font-medium text-[#0A84FF] hover:underline"
              >
                {smartMatch.name} · {smartMatch.number}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onCall(smartMatch.number, smartMatch.name)}
                className="text-sm font-medium text-[#0A84FF] hover:underline"
              >
                {smartMatch.name} · {smartMatch.number}
              </button>
            )
          ) : number.length >= 4 ? (
            <button
              type="button"
              onClick={() => onSaveTypedNumber(number)}
              className="text-sm font-medium text-[#0A84FF] hover:underline"
            >
              Add Number
            </button>
          ) : showCopiedBanner ? (
            <div className="inline-flex max-w-full items-center gap-2 rounded-xl bg-[#0A84FF]/12 px-3 py-1.5 text-left">
              <button
                type="button"
                onClick={() => onPasteCopiedNumber?.()}
                className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#0A84FF]"
              >
                <ClipboardPaste className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate font-mono tabular-nums">Paste {copiedNumber}</span>
              </button>
              <button
                type="button"
                onClick={() => onDismissCopiedNumber?.()}
                aria-label="Dismiss copied number"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#8E8E93] hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : !hasNumber && onManualPasteFromClipboard ? (
            <button
              type="button"
              onClick={onManualPasteFromClipboard}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-[#0A84FF] hover:bg-[#0A84FF]/10"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste Number
            </button>
          ) : null}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[280px] flex-col items-center gap-3.5">
        {KEYPAD_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="grid w-full grid-cols-3 place-items-center gap-4">
            {row.map(({ digit, letters }) => (
              <button
                key={digit}
                type="button"
                onPointerDown={() => {
                  if (digit === '0') {
                    longPressedZero.current = false;
                    zeroHoldTimer.current = window.setTimeout(() => {
                      longPressedZero.current = true;
                      playDtmfTone('+');
                      onNumberChange(`${number}+`);
                    }, 480);
                  }
                }}
                onPointerUp={() => {
                  if (digit === '0' && zeroHoldTimer.current) {
                    window.clearTimeout(zeroHoldTimer.current);
                    zeroHoldTimer.current = null;
                  }
                }}
                onPointerLeave={() => {
                  if (digit === '0' && zeroHoldTimer.current) {
                    window.clearTimeout(zeroHoldTimer.current);
                    zeroHoldTimer.current = null;
                  }
                }}
                onClick={() => {
                  if (digit === '0' && longPressedZero.current) {
                    longPressedZero.current = false;
                    return;
                  }
                  pressDigit(digit);
                }}
                className="flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full bg-[#E5E5EA] text-black transition-transform duration-100 hover:brightness-95 active:scale-95 dark:bg-[#333333] dark:text-white dark:hover:brightness-110"
              >
                <span className="text-[30px] font-normal leading-none">{digit}</span>
                {letters && (
                  <span className="mt-0.5 text-[9.5px] font-semibold tracking-[1.5px] text-black/65 dark:text-white/70">
                    {letters}
                  </span>
                )}
              </button>
            ))}
          </div>
        ))}

        <div className="mt-1 grid w-full grid-cols-3 place-items-center gap-4">
          <div className="h-[76px] w-[76px]" />

          {useRealTelLinks && hasNumber ? (
            <a
              href={sanitizeTelHref(number)}
              onClick={() => onCall(number.trim(), smartMatch?.name ?? null)}
              aria-label="Place call"
              className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#34C759] text-white transition-transform duration-100 hover:brightness-105 active:scale-95"
            >
              <Phone className="h-8 w-8 fill-current" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (hasNumber) onCall(number.trim(), smartMatch?.name ?? null);
              }}
              aria-label="Place call"
              className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#34C759] text-white transition-transform duration-100 hover:brightness-105 active:scale-95"
            >
              <Phone className="h-8 w-8 fill-current" />
            </button>
          )}

          <div className="flex h-[76px] w-[76px] items-center justify-center">
            {number.length > 0 && (
              <button
                type="button"
                aria-label="Backspace"
                onPointerDown={() => {
                  backHoldTimer.current = window.setTimeout(() => {
                    onNumberChange('');
                  }, 520);
                }}
                onPointerUp={() => {
                  if (backHoldTimer.current) {
                    window.clearTimeout(backHoldTimer.current);
                    backHoldTimer.current = null;
                  }
                }}
                onPointerLeave={() => {
                  if (backHoldTimer.current) {
                    window.clearTimeout(backHoldTimer.current);
                    backHoldTimer.current = null;
                  }
                }}
                onClick={() => onNumberChange(number.slice(0, -1))}
                className="flex h-12 w-12 items-center justify-center rounded-full text-2xl text-[#8E8E93] transition-colors hover:bg-black/5 active:scale-95 dark:hover:bg-white/10"
              >
                ⌫
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
