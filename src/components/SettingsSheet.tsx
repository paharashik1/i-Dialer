import { useRef, useState } from 'react';
import {
  Code2,
  Download,
  FileDown,
  FileUp,
  Moon,
  Phone,
  Smartphone,
  Sun,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { downloadAndroidProjectZip } from '../androidProject';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  exportContactsToVCard,
  parseVCardFile,
  pickContactsFromDevice,
  supportsDeviceContactPicker,
} from '../phoneActions';
import type { Contact } from '../voiceCommand';

export type CallBehavior = 'real_tel' | 'in_app_screen';
export type ThemeMode = 'system' | 'light' | 'dark';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  callBehavior: CallBehavior;
  onChangeCallBehavior: (mode: CallBehavior) => void;
  contacts: Contact[];
  onImportContacts: (items: Array<{ name: string; number: string; label?: string }>) => number;
  onClearRecents: () => void;
  onOpenAndroidCode: () => void;
  onSimulateIncomingCall: () => void;
}

export function SettingsSheet({
  open,
  onClose,
  themeMode,
  onChangeThemeMode,
  callBehavior,
  onChangeCallBehavior,
  contacts,
  onImportContacts,
  onClearRecents,
  onOpenAndroidCode,
  onSimulateIncomingCall,
}: SettingsSheetProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!open) return null;

  const canPickDeviceContacts = supportsDeviceContactPicker();

  const handleVcfFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVCardFile(text);
      if (parsed.length === 0) {
        setStatusMessage('Is file me koi valid contact nahi mila.');
      } else {
        const added = onImportContacts(parsed);
        setStatusMessage(`${added} naye contacts import ho gaye.`);
      }
    } catch {
      setStatusMessage('vCard file padhne me dikkat aayi.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDevicePicker = async () => {
    try {
      const picked = await pickContactsFromDevice();
      if (picked.length > 0) {
        const added = onImportContacts(picked);
        setStatusMessage(`${added} contacts phone se add ho gaye.`);
      }
    } catch {
      setStatusMessage('Phone contact picker cancel hua ya unavailable hai.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <div
        className="max-h-[86vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#F2F2F7] pb-6 text-black shadow-2xl sm:rounded-3xl dark:bg-[#1C1C1E] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[#F2F2F7]/95 px-5 py-4 backdrop-blur-md dark:bg-[#1C1C1E]/95">
          <h2 className="text-xl font-bold">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/5 text-[#636366] hover:bg-black/10 dark:bg-white/10 dark:text-[#AEAEB2]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-5">
          {statusMessage && (
            <div className="rounded-xl bg-[#0A84FF]/12 px-4 py-2.5 text-xs font-medium text-[#0A84FF]">
              {statusMessage}
            </div>
          )}

          {/* Install on Home Screen (PWA) */}
          {!isInstalled && (isInstallable || isIOS) && (
            <div className="rounded-2xl bg-white p-4 dark:bg-[#2C2C2E]">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Install iDialer on Home Screen</p>
                  <p className="mt-0.5 text-xs text-[#8E8E93]">
                    Full-screen phone app ki tarah offline chalega
                  </p>
                </div>
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={() => install()}
                    className="flex items-center gap-1.5 rounded-xl bg-[#34C759] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Install
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide((v) => !v)}
                    className="rounded-xl bg-[#0A84FF] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    How to Install
                  </button>
                )}
              </div>
              {showIOSGuide && (
                <p className="mt-3 border-t border-black/10 pt-3 text-xs leading-relaxed text-[#636366] dark:border-white/10 dark:text-[#AEAEB2]">
                  1. Safari me neeche <strong>Share</strong> icon tap karo.<br />
                  2. <strong>Add to Home Screen</strong> select karo aur <strong>Add</strong> dabao.
                </p>
              )}
            </div>
          )}

          {/* Call Mode */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold text-[#8E8E93]">Calling Mode</p>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-1.5 dark:bg-[#2C2C2E]">
              <button
                type="button"
                onClick={() => onChangeCallBehavior('real_tel')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                  callBehavior === 'real_tel'
                    ? 'bg-[#34C759] text-white'
                    : 'text-[#636366] hover:text-black dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                <Phone className="h-3.5 w-3.5" />
                Real SIM Call
              </button>
              <button
                type="button"
                onClick={() => onChangeCallBehavior('in_app_screen')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                  callBehavior === 'in_app_screen'
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-[#636366] hover:text-black dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                In-App Screen
              </button>
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-[#8E8E93]">
              {callBehavior === 'real_tel'
                ? 'Call tap karne par phone ka asli dialer/SIM call open hoga aur Recents me save hoga.'
                : 'In-app iPhone-style call screen khulegi (desktop ya bina SIM preview ke liye).'}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSimulateIncomingCall();
              }}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-xs font-semibold text-[#0A84FF] transition-colors hover:bg-black/5 dark:bg-[#2C2C2E] dark:hover:bg-white/10"
            >
              <Phone className="h-3.5 w-3.5" />
              Test Incoming Call (Say &ldquo;Accept&rdquo; / &ldquo;Reject&rdquo;)
            </button>
          </div>

          {/* Appearance (Day-Night follows mobile default by default) */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold text-[#8E8E93]">Day-Night Mode</p>
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1.5 dark:bg-[#2C2C2E]">
              <button
                type="button"
                onClick={() => onChangeThemeMode('system')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                  themeMode === 'system'
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-[#636366] hover:text-black dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Auto
              </button>
              <button
                type="button"
                onClick={() => onChangeThemeMode('light')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                  themeMode === 'light'
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-[#636366] hover:text-black dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Day
              </button>
              <button
                type="button"
                onClick={() => onChangeThemeMode('dark')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                  themeMode === 'dark'
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-[#636366] hover:text-black dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Night
              </button>
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-[#8E8E93]">
              Auto mode me app mobile ke default Day/Night setting ke hisab se apne aap badlega.
            </p>
          </div>

          {/* Real Contacts Sync / Import / Export */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold text-[#8E8E93]">Contacts &amp; History</p>
            <div className="overflow-hidden rounded-2xl bg-white dark:bg-[#2C2C2E]">
              {canPickDeviceContacts && (
                <>
                  <button
                    type="button"
                    onClick={handleDevicePicker}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-[#0A84FF] hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <UserPlus className="h-4 w-4" />
                    Import from Phone Contacts
                  </button>
                  <div className="ml-4 h-px bg-[#E5E5EA] dark:bg-[#3A3A3C]" />
                </>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".vcf,text/vcard,text/x-vcard"
                onChange={handleVcfFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
              >
                <FileUp className="h-4 w-4 text-[#0A84FF]" />
                Import Contacts (.vcf vCard)
              </button>
              <div className="ml-4 h-px bg-[#E5E5EA] dark:bg-[#3A3A3C]" />

              <button
                type="button"
                onClick={() => {
                  exportContactsToVCard(contacts);
                  setStatusMessage(`${contacts.length} contacts .vcf file me export ho gaye.`);
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
              >
                <FileDown className="h-4 w-4 text-[#34C759]" />
                Export Contacts Backup (.vcf)
              </button>
              <div className="ml-4 h-px bg-[#E5E5EA] dark:bg-[#3A3A3C]" />

              <button
                type="button"
                onClick={() => {
                  onClearRecents();
                  setStatusMessage('Recent call history clear ho gayi.');
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-[#FF3B30] hover:bg-[#FF3B30]/10"
              >
                <Trash2 className="h-4 w-4" />
                Clear Call History
              </button>
            </div>
          </div>

          {/* Native Android Studio Export */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold text-[#8E8E93]">Android Studio Project</p>
            <div className="overflow-hidden rounded-2xl bg-white dark:bg-[#2C2C2E]">
              <button
                type="button"
                onClick={downloadAndroidProjectZip}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Download className="h-4 w-4 text-[#0A84FF]" />
                Download Kotlin Android Project (.zip)
              </button>
              <div className="ml-4 h-px bg-[#E5E5EA] dark:bg-[#3A3A3C]" />
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAndroidCode();
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Code2 className="h-4 w-4 text-[#8E8E93]" />
                View Android Source Files
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
