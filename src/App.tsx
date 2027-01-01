import { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Download,
  Grid3x3,
  Mic,
  Settings,
  UserRound,
  WifiOff,
} from 'lucide-react';
import { downloadAndroidProjectZip } from './androidProject';
import {
  deleteCallRecording,
  loadCallRecordings,
  saveCallRecording,
  type CallRecordingItem,
} from './callRecordings';
import { AndroidCodeModal } from './components/AndroidCodeModal';
import { ContactSheet } from './components/ContactSheet';
import {
  ContactsTab,
  KeypadTab,
  RecentsTab,
} from './components/DialerTabs';
import {
  InCallOverlay,
  type ActiveCallSession,
} from './components/InCallOverlay';
import {
  SettingsSheet,
  type CallBehavior,
  type ThemeMode,
} from './components/SettingsSheet';
import { VoiceOverlay, unlockVoiceSpeech } from './components/VoiceTab';
import { playDtmfTone } from './dtmfAudio';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  parseVCardFile,
  pickContactsFromDevice,
  triggerSystemPhoneCall,
} from './phoneActions';
import {
  extractClipboardPhoneNumber,
  type Contact,
  type RecentCall,
} from './voiceCommand';

type TabKey = 'recents' | 'contacts' | 'keypad';

// Clean v3 keys so old sample/demo contacts are never shown
const CONTACTS_STORAGE_KEY = 'idialer_contacts_v3';
const RECENTS_STORAGE_KEY = 'idialer_recents_v3';
const THEME_STORAGE_KEY = 'idialer_theme_mode_v2';
const CALL_MODE_STORAGE_KEY = 'idialer_call_mode_v1';
const AUTO_RECORD_STORAGE_KEY = 'idialer_auto_record_v1';

export default function App() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'system' || saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'system';
  });

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const darkMode = themeMode === 'system' ? systemPrefersDark : themeMode === 'dark';

  const [callBehavior, setCallBehavior] = useState<CallBehavior>(() => {
    try {
      const saved = localStorage.getItem(CALL_MODE_STORAGE_KEY);
      if (saved === 'in_app_screen' || saved === 'real_tel') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'real_tel';
  });

  const [autoCallRecord, setAutoCallRecord] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_RECORD_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [recordings, setRecordings] = useState<CallRecordingItem[]>([]);

  const [contacts, setContacts] = useState<Contact[]>(() => {
    try {
      const raw = localStorage.getItem(CONTACTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Contact[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [recents, setRecents] = useState<RecentCall[]>(() => {
    try {
      const raw = localStorage.getItem(RECENTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RecentCall[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [mobileTab, setMobileTab] = useState<TabKey>('keypad');
  const [tabHistory, setTabHistory] = useState<TabKey[]>([]);
  const [recentsHistoryKey, setRecentsHistoryKey] = useState<string | null>(null);
  const [desktopListTab, setDesktopListTab] = useState<'recents' | 'contacts'>('contacts');
  const [dialNumber, setDialNumber] = useState('');
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);
  const dismissedCopiedRef = useRef<string | null>(null);
  const [prefillNewNumber, setPrefillNewNumber] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceListenToken, setVoiceListenToken] = useState(0);
  const [callSession, setCallSession] = useState<ActiveCallSession | null>(null);

  const dialingTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const vcfInputRef = useRef<HTMLInputElement | null>(null);
  const lastPosterThemeRef = useRef<number>(-1);
  const backGuardPushedRef = useRef(false);

  const navigateMobileTab = (next: TabKey) => {
    setMobileTab((curr) => {
      if (curr === next) return curr;
      if (next === 'keypad') {
        setTabHistory([]);
      } else {
        setTabHistory((hist) => {
          const withoutDup = hist[hist.length - 1] === curr ? hist : [...hist, curr];
          return withoutDup.slice(-6);
        });
      }
      return next;
    });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3200);
  };

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', darkMode ? '#000000' : '#F2F2F7');
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore storage errors
    }
  }, [themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem(CALL_MODE_STORAGE_KEY, callBehavior);
    } catch {
      // Ignore storage errors
    }
  }, [callBehavior]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_RECORD_STORAGE_KEY, String(autoCallRecord));
    } catch {
      // Ignore storage errors
    }
  }, [autoCallRecord]);

  useEffect(() => {
    void loadCallRecordings().then(setRecordings);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
    } catch {
      // Ignore storage errors
    }
  }, [contacts]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(recents));
    } catch {
      // Ignore storage errors
    }
  }, [recents]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tel = params.get('tel');
    if (tel) {
      const cleaned = tel.replace(/[^\d+*#]/g, '');
      if (cleaned) {
        setDialNumber(cleaned);
        setMobileTab('keypad');
      }
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        settingsOpen ||
        selectedContact ||
        voiceOpen
      ) {
        return;
      }
      if (/^[0-9*#+]$/.test(e.key)) {
        playDtmfTone(e.key);
        setDialNumber((prev) => prev + e.key);
      } else if (e.key === 'Backspace') {
        setDialNumber((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && dialNumber.trim()) {
        handleCall(dialNumber.trim(), null, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialNumber, settingsOpen, selectedContact, voiceOpen, callBehavior, contacts]);

  useEffect(() => {
    return () => {
      if (dialingTimerRef.current) window.clearTimeout(dialingTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auto-detect recently copied phone number whenever user focuses/opens the dialer
  const checkClipboardForPhoneNumber = async (silent: boolean) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      if (!silent) showToast('Clipboard paste is not supported in this browser');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      const extracted = extractClipboardPhoneNumber(text);
      if (extracted) {
        if (!silent) {
          dismissedCopiedRef.current = extracted;
          setCopiedNumber(null);
          setDialNumber(extracted);
          showToast('Number pasted');
        } else if (extracted !== dismissedCopiedRef.current) {
          setCopiedNumber(extracted);
        }
      } else if (!silent) {
        showToast('No phone number found in clipboard');
      } else {
        setCopiedNumber(null);
      }
    } catch {
      if (!silent) showToast('Allow clipboard access or press Ctrl+V');
    }
  };

  useEffect(() => {
    checkClipboardForPhoneNumber(true);
    const onFocus = () => {
      checkClipboardForPhoneNumber(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkClipboardForPhoneNumber(true);
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const text = e.clipboardData?.getData('text') ?? '';
      const extracted = extractClipboardPhoneNumber(text);
      if (extracted) {
        setDialNumber(extracted);
        setCopiedNumber(null);
        dismissedCopiedRef.current = extracted;
        showToast('Number paste ho gaya');
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('paste', onPaste);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Step-by-step Back navigation ending at Keypad tab (then exits cleanly)
  const hasStepBackState =
    voiceOpen ||
    settingsOpen ||
    showCodeModal ||
    Boolean(selectedContact) ||
    Boolean(recentsHistoryKey) ||
    mobileTab !== 'keypad';

  useEffect(() => {
    if (hasStepBackState && !backGuardPushedRef.current) {
      window.history.pushState({ idialerStep: true }, '');
      backGuardPushedRef.current = true;
    }
  }, [hasStepBackState]);

  useEffect(() => {
    const onPopState = () => {
      backGuardPushedRef.current = false;
      if (voiceOpen) {
        setVoiceOpen(false);
        return;
      }
      if (showCodeModal) {
        setShowCodeModal(false);
        return;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (selectedContact) {
        setSelectedContact(null);
        return;
      }
      if (recentsHistoryKey) {
        setRecentsHistoryKey(null);
        return;
      }
      if (mobileTab !== 'keypad') {
        if (tabHistory.length > 0) {
          const prevTab = tabHistory[tabHistory.length - 1];
          setTabHistory((h) => h.slice(0, -1));
          setMobileTab(prevTab);
        } else {
          setMobileTab('keypad');
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [voiceOpen, showCodeModal, settingsOpen, selectedContact, recentsHistoryKey, mobileTab, tabHistory]);

  const lookupContact = (rawNumber: string): Contact | undefined => {
    const cleanDigits = rawNumber.replace(/\D/g, '');
    if (!cleanDigits) return undefined;
    const tail = cleanDigits.slice(-10);
    return contacts.find((c) => {
      const cDigits = c.number.replace(/\D/g, '');
      return cDigits === cleanDigits || (tail.length >= 7 && cDigits.endsWith(tail));
    });
  };

  // When triggered from a native <a href="tel:..."> link, the browser already handles dialing;
  // programmaticTrigger=true is only used for keyboard Enter or ContactSheet button fallback.
  const handleCall = (
    rawNumber: string,
    explicitName?: string | null,
    programmaticTrigger = false
  ) => {
    const trimmed = rawNumber.trim();
    if (!trimmed) return;

    const matched = lookupContact(trimmed);
    const resolvedName = explicitName?.trim() || matched?.name || null;

    setRecents((prev) =>
      [
        {
          id: `r_${Date.now()}`,
          name: resolvedName,
          number: trimmed,
          type: 'outgoing' as const,
          dateMillis: Date.now(),
        },
        ...prev,
      ].slice(0, 100)
    );

    if (callBehavior === 'real_tel') {
      if (programmaticTrigger) {
        triggerSystemPhoneCall(trimmed);
      }
      return;
    }

    if (dialingTimerRef.current) {
      window.clearTimeout(dialingTimerRef.current);
    }

    const nextPoster =
      lastPosterThemeRef.current < 0
        ? Math.floor(Math.random() * 8)
        : (lastPosterThemeRef.current + 1 + Math.floor(Math.random() * 7)) % 8;
    lastPosterThemeRef.current = nextPoster;

    setCallSession({
      displayName: resolvedName || trimmed,
      number: trimmed,
      status: 'dialing',
      connectedAt: null,
      posterThemeIndex: nextPoster,
    });

    dialingTimerRef.current = window.setTimeout(() => {
      setCallSession((curr) =>
        curr && curr.status === 'dialing'
          ? { ...curr, status: 'active', connectedAt: Date.now() }
          : curr
      );
    }, 1800);
  };

  const handleSimulateIncomingCall = () => {
    if (dialingTimerRef.current) {
      window.clearTimeout(dialingTimerRef.current);
      dialingTimerRef.current = null;
    }
    const nextPoster =
      lastPosterThemeRef.current < 0
        ? Math.floor(Math.random() * 8)
        : (lastPosterThemeRef.current + 1 + Math.floor(Math.random() * 7)) % 8;
    lastPosterThemeRef.current = nextPoster;

    const sampleContact = contacts[0];
    setCallSession({
      displayName: sampleContact?.name || 'Incoming Caller',
      number: sampleContact?.number || '+91 98765 43210',
      status: 'ringing',
      connectedAt: null,
      posterThemeIndex: nextPoster,
    });
  };

  const handleEndCall = () => {
    if (dialingTimerRef.current) {
      window.clearTimeout(dialingTimerRef.current);
      dialingTimerRef.current = null;
    }
    setCallSession(null);
  };

  const handleAddContact = (name: string, number: string, label: string) => {
    const cleanDigits = number.replace(/\D/g, '');
    const dedupeKey = `${name.toLowerCase()}|${cleanDigits}`;

    setContacts((prev) => {
      const exists = prev.some(
        (c) => `${c.name.toLowerCase()}|${c.number.replace(/\D/g, '')}` === dedupeKey
      );
      if (exists) return prev;
      return [...prev, { id: `c_${Date.now()}`, name, number, label, favorite: false }].sort(
        (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())
      );
    });
    showToast(`${name} save ho gaya`);
  };

  const handleImportContacts = (
    items: Array<{ name: string; number: string; label?: string }>
  ): number => {
    let addedCount = 0;
    setContacts((prev) => {
      const seen = new Set(
        prev.map((c) => `${c.name.toLowerCase()}|${c.number.replace(/\D/g, '')}`)
      );
      const next = [...prev];
      items.forEach((item, idx) => {
        const cleanName = item.name.trim();
        const cleanNum = item.number.trim();
        if (!cleanNum) return;
        const key = `${(cleanName || cleanNum).toLowerCase()}|${cleanNum.replace(/\D/g, '')}`;
        if (!seen.has(key)) {
          seen.add(key);
          addedCount++;
          next.push({
            id: `c_imp_${Date.now()}_${idx}`,
            name: cleanName || cleanNum,
            number: cleanNum,
            label: item.label || 'mobile',
            favorite: false,
          });
        }
      });
      return next.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    });
    return addedCount;
  };

  const handlePickPhoneContacts = async () => {
    try {
      const picked = await pickContactsFromDevice();
      if (picked.length > 0) {
        const added = handleImportContacts(picked);
        showToast(`Imported ${added} phone contact(s)`);
      }
    } catch {
      showToast('Phone picker is unavailable — try importing a .vcf file');
    }
  };

  const handleVcfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVCardFile(text);
      if (parsed.length === 0) {
        showToast('No contacts found in this .vcf file');
      } else {
        const added = handleImportContacts(parsed);
        showToast(`Imported ${added} contact(s)`);
      }
    } catch {
      showToast('Could not read the .vcf file');
    } finally {
      e.target.value = '';
    }
  };

  const handleToggleFavorite = (id: string) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, favorite: !c.favorite } : c))
    );
    setSelectedContact((curr) =>
      curr && curr.id === id ? { ...curr, favorite: !curr.favorite } : curr
    );
  };

  const handleUpdateContact = (id: string, name: string, number: string, label: string) => {
    setContacts((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, name, number, label } : c))
        .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
    );
    setSelectedContact((curr) =>
      curr && curr.id === id ? { ...curr, name, number, label } : curr
    );
  };

  const handleDeleteContact = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleInspectNumber = (number: string, name?: string | null) => {
    const existing = lookupContact(number);
    if (existing) {
      setSelectedContact(existing);
    } else {
      setPrefillNewNumber(number);
      setMobileTab('contacts');
      setDesktopListTab('contacts');
      if (name && name !== number) {
        setDialNumber(number);
      }
    }
  };

  const handleSaveTypedNumber = (num: string) => {
    setPrefillNewNumber(num);
    setMobileTab('contacts');
    setDesktopListTab('contacts');
  };

  const openInstantVoice = () => {
    unlockVoiceSpeech();
    setVoiceOpen(true);
    setVoiceListenToken((t) => t + 1);
  };

  const useRealTelLinks = callBehavior === 'real_tel';

  return (
    <div className="flex h-[100dvh] flex-col bg-[#F2F2F7] text-black transition-colors duration-200 dark:bg-black dark:text-white">
      <input
        ref={vcfInputRef}
        type="file"
        accept=".vcf,text/vcard,text/x-vcard"
        onChange={handleVcfUpload}
        className="hidden"
      />

      {/* Top Bar */}
      <header className="shrink-0 border-b border-black/10 bg-white/85 backdrop-blur-md dark:border-white/10 dark:bg-[#1C1C1E]/85">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setMobileTab('keypad');
              setDesktopListTab('contacts');
            }}
            className="text-lg font-bold tracking-tight text-black whitespace-nowrap shrink-0 dark:text-white"
          >
            iDialer
          </button>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#636366] lg:flex dark:text-[#AEAEB2]">
            <button
              type="button"
              onClick={() => setDesktopListTab('recents')}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-black dark:hover:text-white ${
                desktopListTab === 'recents' ? 'text-[#0A84FF] dark:text-[#0A84FF]' : ''
              }`}
            >
              Recents
            </button>
            <button
              type="button"
              onClick={() => setDesktopListTab('contacts')}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-black dark:hover:text-white ${
                desktopListTab === 'contacts' ? 'text-[#0A84FF] dark:text-[#0A84FF]' : ''
              }`}
            >
              Contacts
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="transition-colors whitespace-nowrap shrink-0 hover:text-black dark:hover:text-white"
            >
              Settings
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && isInstallable ? (
              <button
                type="button"
                onClick={() => install()}
                className="flex items-center gap-1.5 rounded-lg bg-[#34C759] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            ) : !isInstalled && isIOS ? (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="rounded-lg bg-[#0A84FF] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              >
                Install
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open settings"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#636366] transition-colors hover:bg-black/5 dark:text-[#AEAEB2] dark:hover:bg-white/10"
              >
                <Settings className="h-5 w-5" />
              </button>
            )}
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open settings"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#636366] transition-colors hover:bg-black/5 lg:hidden dark:text-[#AEAEB2] dark:hover:bg-white/10"
              >
                <Settings className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {/* Mobile 3-Tab Layout */}
        <div className="relative h-full lg:hidden">
          {mobileTab === 'recents' && (
            <RecentsTab
              recents={recents}
              contacts={contacts}
              useRealTelLinks={useRealTelLinks}
              selectedGroupKey={recentsHistoryKey}
              onSelectedGroupKeyChange={setRecentsHistoryKey}
              onCall={(num, name) => handleCall(num, name, false)}
              onDeleteRecent={(id) => setRecents((prev) => prev.filter((r) => r.id !== id))}
              onInspectNumber={handleInspectNumber}
              onQuickSaveContact={handleAddContact}
              onDownloadAndroidZip={downloadAndroidProjectZip}
            />
          )}
          {mobileTab === 'contacts' && (
            <ContactsTab
              contacts={contacts}
              useRealTelLinks={useRealTelLinks}
              prefillNewNumber={prefillNewNumber}
              onClearPrefillNewNumber={() => setPrefillNewNumber(null)}
              onCall={(num, name) => handleCall(num, name, false)}
              onAddContact={handleAddContact}
              onSelectContact={setSelectedContact}
              onPickPhoneContacts={handlePickPhoneContacts}
              onImportVcfClick={() => vcfInputRef.current?.click()}
            />
          )}
          {mobileTab === 'keypad' && (
            <KeypadTab
              number={dialNumber}
              contacts={contacts}
              useRealTelLinks={useRealTelLinks}
              copiedNumber={copiedNumber}
              onPasteCopiedNumber={() => {
                if (!copiedNumber) return;
                setDialNumber(copiedNumber);
                dismissedCopiedRef.current = copiedNumber;
                setCopiedNumber(null);
              }}
              onDismissCopiedNumber={() => {
                dismissedCopiedRef.current = copiedNumber;
                setCopiedNumber(null);
              }}
              onManualPasteFromClipboard={() => checkClipboardForPhoneNumber(false)}
              onNumberChange={setDialNumber}
              onCall={(num, name) => handleCall(num, name, false)}
              onSaveTypedNumber={handleSaveTypedNumber}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {/* Glowing Voice Mic Icon Floating Directly Above Keypad Tab */}
          <div className="pointer-events-none fixed right-[calc(16.666%-28px)] bottom-[76px] z-30">
            <div className="relative flex items-center justify-center">
              <span
                aria-hidden="true"
                className="voice-mic-glow-ring pointer-events-none absolute -inset-1.5 rounded-full bg-[#0A84FF] blur-md"
              />
              <button
                type="button"
                onClick={openInstantVoice}
                aria-label="Voice dial"
                className="pointer-events-auto relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#0A84FF] to-[#32ADE6] text-white shadow-[0_0_24px_rgba(10,132,255,0.65)] transition-transform duration-150 hover:scale-105 active:scale-95"
              >
                <Mic className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop 2-Column Layout */}
        <div className="mx-auto hidden h-full max-w-6xl grid-cols-[1fr_390px] gap-6 px-6 py-5 lg:grid">
          <section className="relative min-h-0 overflow-hidden rounded-2xl bg-[#F2F2F7] dark:bg-black">
            {desktopListTab === 'recents' ? (
              <RecentsTab
                recents={recents}
                contacts={contacts}
                useRealTelLinks={useRealTelLinks}
                selectedGroupKey={recentsHistoryKey}
                onSelectedGroupKeyChange={setRecentsHistoryKey}
                onCall={(num, name) => handleCall(num, name, false)}
                onDeleteRecent={(id) => setRecents((prev) => prev.filter((r) => r.id !== id))}
                onInspectNumber={handleInspectNumber}
                onQuickSaveContact={handleAddContact}
                onDownloadAndroidZip={downloadAndroidProjectZip}
              />
            ) : (
              <ContactsTab
                contacts={contacts}
                useRealTelLinks={useRealTelLinks}
                prefillNewNumber={prefillNewNumber}
                onClearPrefillNewNumber={() => setPrefillNewNumber(null)}
                onCall={(num, name) => handleCall(num, name, false)}
                onAddContact={handleAddContact}
                onSelectContact={setSelectedContact}
                onPickPhoneContacts={handlePickPhoneContacts}
                onImportVcfClick={() => vcfInputRef.current?.click()}
              />
            )}
          </section>

          <aside className="relative flex min-h-0 flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#1C1C1E]">
            <div className="min-h-0 flex-1 overflow-hidden">
              <KeypadTab
                number={dialNumber}
                contacts={contacts}
                useRealTelLinks={useRealTelLinks}
                copiedNumber={copiedNumber}
                onPasteCopiedNumber={() => {
                  if (!copiedNumber) return;
                  setDialNumber(copiedNumber);
                  dismissedCopiedRef.current = copiedNumber;
                  setCopiedNumber(null);
                }}
                onDismissCopiedNumber={() => {
                  dismissedCopiedRef.current = copiedNumber;
                  setCopiedNumber(null);
                }}
                onManualPasteFromClipboard={() => checkClipboardForPhoneNumber(false)}
                onNumberChange={setDialNumber}
                onCall={(num, name) => handleCall(num, name, false)}
                onSaveTypedNumber={handleSaveTypedNumber}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            </div>

            {/* Glowing Voice Mic Icon Floating Above Keypad */}
            <div className="pointer-events-none absolute right-5 bottom-5 z-20">
              <div className="relative flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="voice-mic-glow-ring pointer-events-none absolute -inset-1.5 rounded-full bg-[#0A84FF] blur-md"
                />
                <button
                  type="button"
                  onClick={openInstantVoice}
                  aria-label="Voice dial"
                  className="pointer-events-auto relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#0A84FF] to-[#32ADE6] text-white shadow-[0_0_24px_rgba(10,132,255,0.65)] transition-transform duration-150 hover:scale-105 active:scale-95"
                >
                  <Mic className="h-6 w-6" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Bottom Navigation (3 Tabs Only) */}
      <nav
        aria-label="Phone navigation"
        className="grid h-16 shrink-0 grid-cols-3 border-t border-black/10 bg-white/95 backdrop-blur-md lg:hidden dark:border-white/10 dark:bg-[#1C1C1E]/95"
      >
        <MobileTabButton
          active={mobileTab === 'recents'}
          onClick={() => navigateMobileTab('recents')}
          label="Recents"
          icon={<Clock className="h-5 w-5" />}
        />
        <MobileTabButton
          active={mobileTab === 'contacts'}
          onClick={() => navigateMobileTab('contacts')}
          label="Contacts"
          icon={<UserRound className="h-5 w-5" />}
        />
        <MobileTabButton
          active={mobileTab === 'keypad'}
          onClick={() => navigateMobileTab('keypad')}
          label="Keypad"
          icon={<Grid3x3 className="h-5 w-5" />}
        />
      </nav>

      {/* Toast feedback */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-black/85 px-4 py-2 text-xs font-medium text-white shadow-lg dark:bg-white/90 dark:text-black">
          {toastMessage}
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg lg:bottom-5">
          <WifiOff className="h-3.5 w-3.5" />
          Offline — Saved contacts &amp; dialing active
        </div>
      )}

      {/* Contact Detail Sheet */}
      <ContactSheet
        contact={selectedContact}
        useRealTelLinks={useRealTelLinks}
        onClose={() => setSelectedContact(null)}
        onCall={(num, name) => handleCall(num, name, false)}
        onToggleFavorite={handleToggleFavorite}
        onUpdate={handleUpdateContact}
        onDelete={handleDeleteContact}
      />

      {/* Settings Sheet */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        themeMode={themeMode}
        onChangeThemeMode={setThemeMode}
        callBehavior={callBehavior}
        onChangeCallBehavior={setCallBehavior}
        autoCallRecord={autoCallRecord}
        onChangeAutoCallRecord={(enabled) => {
          setAutoCallRecord(enabled);
          showToast(
            enabled
              ? 'Auto Call Record ON ho gaya'
              : 'Auto Call Record OFF kar diya'
          );
        }}
        recordings={recordings}
        onDeleteRecording={(id) => {
          setRecordings((prev) => prev.filter((r) => r.id !== id));
          void deleteCallRecording(id);
          showToast('Recording delete ho gayi');
        }}
        contacts={contacts}
        onImportContacts={handleImportContacts}
        onClearRecents={() => setRecents([])}
        onOpenAndroidCode={() => setShowCodeModal(true)}
        onSimulateIncomingCall={handleSimulateIncomingCall}
      />

      {/* Android Studio Project Viewer */}
      <AndroidCodeModal
        open={showCodeModal}
        onClose={() => setShowCodeModal(false)}
      />

      {/* Instant Voice Dialer Overlay */}
      <VoiceOverlay
        open={voiceOpen}
        listenToken={voiceListenToken}
        contacts={contacts}
        useRealTelLinks={useRealTelLinks}
        onCall={handleCall}
        onClose={() => setVoiceOpen(false)}
      />

      {/* Optional In-App Call Screen */}
      {callSession && (
        <InCallOverlay
          session={callSession}
          contacts={contacts}
          autoRecordEnabled={autoCallRecord}
          onSaveRecording={(item) => {
            setRecordings((prev) => [item, ...prev].slice(0, 50));
            void saveCallRecording(item);
            showToast('Call recording save ho gayi');
          }}
          onAccept={() =>
            setCallSession((curr) =>
              curr ? { ...curr, status: 'active', connectedAt: Date.now() } : null
            )
          }
          onDecline={handleEndCall}
          onEndCall={handleEndCall}
        />
      )}
    </div>
  );
}

interface MobileTabButtonProps {
  active: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
}

function MobileTabButton({ active, onClick, label, icon }: MobileTabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
        active
          ? 'text-[#0A84FF]'
          : 'text-[#8E8E93] hover:text-black dark:hover:text-white'
      }`}
    >
      {icon}
      <span className="text-[11px] font-medium leading-none">{label}</span>
    </button>
  );
}
