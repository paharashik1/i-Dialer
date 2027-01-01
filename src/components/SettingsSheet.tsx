import { useRef, useState } from 'react';
import {
  Code2,
  Disc,
  Download,
  FileDown,
  FileUp,
  Moon,
  Pause,
  Phone,
  Play,
  Smartphone,
  Sun,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { downloadAndroidProjectZip } from '../androidProject';
import {
  buildRecordingFileName,
  CALL_RECORD_FOLDER_NAME,
  formatFileSize,
  formatRecordingDuration,
  pickRecordingsFolder,
  supportsDirectorySave,
  writeRecordingToFolder,
  type CallRecordingItem,
} from '../callRecordings';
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
  autoCallRecord: boolean;
  onChangeAutoCallRecord: (enabled: boolean) => void;
  recordings: CallRecordingItem[];
  onDeleteRecording: (id: string) => void;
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
  autoCallRecord,
  onChangeAutoCallRecord,
  recordings,
  onDeleteRecording,
  contacts,
  onImportContacts,
  onClearRecents,
  onOpenAndroidCode,
  onSimulateIncomingCall,
}: SettingsSheetProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [selectedFolderName, setSelectedFolderName] = useState<string | null>(null);

  if (!open) return null;

  const stopAudioPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setPlayingId(null);
  };

  const handleTogglePlay = (item: CallRecordingItem) => {
    if (playingId === item.id) {
      stopAudioPlayback();
      return;
    }
    stopAudioPlayback();
    const url = URL.createObjectURL(item.blob);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingId(item.id);
    audio.onended = () => stopAudioPlayback();
    audio.onerror = () => stopAudioPlayback();
    void audio.play().catch(() => stopAudioPlayback());
  };

  const handleDownloadRecording = (item: CallRecordingItem) => {
    const url = URL.createObjectURL(item.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `i-dialer-record_${buildRecordingFileName(item)}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleChooseFolderAndExport = async () => {
    try {
      const folder = await pickRecordingsFolder();
      if (!folder) {
        setStatusMessage('Folder saving is not supported in this browser. Use Download instead.');
        return;
      }
      setSelectedFolderName(folder.name);
      if (recordings.length > 0) {
        for (const rec of recordings) {
          await writeRecordingToFolder(folder, rec);
        }
        setStatusMessage(`Saved ${recordings.length} recording(s) to the "${CALL_RECORD_FOLDER_NAME}" folder.`);
      } else {
        setStatusMessage(`Folder "${CALL_RECORD_FOLDER_NAME}" is ready for new recordings.`);
      }
    } catch {
      setStatusMessage('Folder selection was cancelled.');
    }
  };

  const handleCloseSheet = () => {
    stopAudioPlayback();
    onClose();
  };

  const canPickDeviceContacts = supportsDeviceContactPicker();

  const handleVcfFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVCardFile(text);
      if (parsed.length === 0) {
        setStatusMessage('No valid contacts were found in this file.');
      } else {
        const added = onImportContacts(parsed);
        setStatusMessage(`Imported ${added} new contact(s).`);
      }
    } catch {
      setStatusMessage('Could not read the vCard file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDevicePicker = async () => {
    try {
      const picked = await pickContactsFromDevice();
      if (picked.length > 0) {
        const added = onImportContacts(picked);
        setStatusMessage(`Added ${added} contact(s) from your phone.`);
      }
    } catch {
      setStatusMessage('Phone contact picker was cancelled or unavailable.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={handleCloseSheet}
    >
      <div
        className="max-h-[86vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#F2F2F7] pb-6 text-black shadow-2xl sm:rounded-3xl dark:bg-[#1C1C1E] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[#F2F2F7]/95 px-5 py-4 backdrop-blur-md dark:bg-[#1C1C1E]/95">
          <h2 className="text-xl font-bold">Settings</h2>
          <button
            type="button"
            onClick={handleCloseSheet}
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
                    Works offline like a full-screen phone app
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
                  1. Tap the <strong>Share</strong> icon in Safari below.<br />
                  2. Select <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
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
                ? 'Opens your phone’s native SIM dialer and logs the call in Recents.'
                : 'Opens the in-app call screen (ideal for desktop or preview without a SIM).'}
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
              Test Incoming Call
            </button>
          </div>

          {/* Optional Auto Call Recording */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold text-[#8E8E93]">
              Call Recording (Optional)
            </p>
            <div className="overflow-hidden rounded-2xl bg-white dark:bg-[#2C2C2E]">
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      autoCallRecord
                        ? 'bg-[#FF3B30]/15 text-[#FF3B30]'
                        : 'bg-[#8E8E93]/15 text-[#8E8E93]'
                    }`}
                  >
                    <Disc className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Auto Call Record</p>
                    <p className="truncate text-[11px] text-[#8E8E93]">
                      {autoCallRecord
                        ? 'Records automatically when a call connects'
                        : 'Off by default — enable anytime'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoCallRecord}
                  aria-label="Toggle automatic call recording"
                  onClick={() => onChangeAutoCallRecord(!autoCallRecord)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                    autoCallRecord ? 'bg-[#34C759]' : 'bg-[#D1D1D6] dark:bg-[#48484A]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                      autoCallRecord ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {recordings.length > 0 && (
                <div className="border-t border-[#E5E5EA] dark:border-[#3A3A3C]">
                  <p className="px-4 pt-2.5 pb-1 text-[11px] font-semibold text-[#8E8E93]">
                    Saved Recordings ({recordings.length})
                  </p>
                  <div className="max-h-44 overflow-y-auto">
                    {recordings.map((rec, idx) => (
                      <div key={rec.id}>
                        <div className="flex items-center gap-2.5 px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleTogglePlay(rec)}
                            aria-label={playingId === rec.id ? 'Pause recording' : 'Play recording'}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A84FF]/15 text-[#0A84FF]"
                          >
                            {playingId === rec.id ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5 fill-current" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold">
                              {rec.name || rec.number}
                            </p>
                            <p className="font-mono text-[10px] tabular-nums text-[#8E8E93]">
                              {formatRecordingDuration(rec.durationSec)} ·{' '}
                              {formatFileSize(rec.sizeBytes)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDownloadRecording(rec)}
                            aria-label="Download recording"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#0A84FF] hover:bg-[#0A84FF]/10"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (playingId === rec.id) stopAudioPlayback();
                              onDeleteRecording(rec.id);
                            }}
                            aria-label="Delete recording"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#FF3B30] hover:bg-[#FF3B30]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {idx < recordings.length - 1 && (
                          <div className="ml-14 h-px bg-[#E5E5EA] dark:bg-[#3A3A3C]" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {supportsDirectorySave() && (
                <div className="border-t border-[#E5E5EA] px-4 py-2.5 dark:border-[#3A3A3C]">
                  <button
                    type="button"
                    onClick={handleChooseFolderAndExport}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A84FF]/12 py-2 text-xs font-semibold text-[#0A84FF] hover:bg-[#0A84FF]/18"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {selectedFolderName
                      ? `Export to "${CALL_RECORD_FOLDER_NAME}"`
                      : `Save to "${CALL_RECORD_FOLDER_NAME}" Folder`}
                  </button>
                </div>
              )}
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-[#8E8E93]">
              Recordings are stored locally in the <strong>{CALL_RECORD_FOLDER_NAME}</strong> folder. On Android, toggle it anytime from <strong>Auto Rec</strong> in the Recents tab.
            </p>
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
              In Auto mode, the app automatically follows your phone’s Light/Dark setting.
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
                  setStatusMessage(`Exported ${contacts.length} contact(s) to .vcf file.`);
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
                  setStatusMessage('Recent call history cleared.');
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
