import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import {
  ANDROID_PROJECT_FILES,
  downloadAndroidProjectZip,
} from '../androidProject';

interface AndroidCodeModalProps {
  open: boolean;
  onClose: () => void;
}

export function AndroidCodeModal({ open, onClose }: AndroidCodeModalProps) {
  const [selectedPath, setSelectedPath] = useState(ANDROID_PROJECT_FILES[0].path);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const activeFile =
    ANDROID_PROJECT_FILES.find((f) => f.path === selectedPath) ?? ANDROID_PROJECT_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Android Studio Project Files"
    >
      <div className="flex h-[82vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-black/10 bg-white text-black shadow-2xl dark:border-white/10 dark:bg-[#1C1C1E] dark:text-white">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-black/10 px-5 py-3.5 dark:border-white/10">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold">
              iDialer Android Studio Project
            </h2>
            <p className="text-xs text-[#8E8E93]">
              12 files · Kotlin 1.9.24 · Compose BOM 2024.09.00 · AGP 8.5.2
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={downloadAndroidProjectZip}
              className="flex items-center gap-2 rounded-lg bg-[#0A84FF] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download ZIP
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8E8E93] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* File explorer + code viewer */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[260px_1fr]">
          <nav className="overflow-y-auto border-b border-black/10 bg-[#F2F2F7] p-2 md:border-r md:border-b-0 dark:border-white/10 dark:bg-black/40">
            {ANDROID_PROJECT_FILES.map((file) => {
              const shortName = file.path.split('/').pop() ?? file.path;
              const isSelected = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`mb-0.5 flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#0A84FF] text-white'
                      : 'text-black hover:bg-black/5 dark:text-white dark:hover:bg-white/5'
                  }`}
                >
                  <span className="truncate text-xs font-semibold">{shortName}</span>
                  <span
                    className={`truncate font-mono text-[10px] ${
                      isSelected ? 'text-white/80' : 'text-[#8E8E93]'
                    }`}
                  >
                    {file.path}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex min-h-0 flex-col bg-[#111214] text-[#E5E7EB]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="truncate font-mono text-xs text-white/75">
                {activeFile.path}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/15 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#34C759]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#E5E7EB]">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
