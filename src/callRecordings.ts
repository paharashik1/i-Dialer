export const CALL_RECORD_FOLDER_NAME = 'i-dialer record';

export interface CallRecordingItem {
  id: string;
  name: string;
  number: string;
  createdAt: number;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  blob: Blob;
  fileName?: string;
}

const DB_NAME = 'idialer_recordings_db';
const STORE_NAME = 'recordings';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open recordings DB'));
  });
}

export async function saveCallRecording(item: CallRecordingItem): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save recording'));
  });
}

export async function loadCallRecordings(): Promise<CallRecordingItem[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as CallRecordingItem[]) ?? [];
        rows.sort((a, b) => b.createdAt - a.createdAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read recordings'));
    });
  } catch {
    return [];
  }
}

export async function deleteCallRecording(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete recording'));
  });
}

export function buildRecordingFileName(item: Pick<CallRecordingItem, 'name' | 'number' | 'createdAt' | 'mimeType'>): string {
  const safeName = (item.name || item.number || 'call').replace(/[^\w\-]+/g, '_');
  const ext = item.mimeType.includes('mp4') ? 'm4a' : 'webm';
  return `call_${safeName}_${item.createdAt}.${ext}`;
}

export function supportsDirectorySave(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickRecordingsFolder(): Promise<FileSystemDirectoryHandle | null> {
  if (!supportsDirectorySave()) return null;
  const picker = (window as unknown as {
    showDirectoryPicker: (options?: { mode?: 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;
  const baseHandle = await picker({ mode: 'readwrite' });
  if (baseHandle.name.toLowerCase() === CALL_RECORD_FOLDER_NAME.toLowerCase()) {
    return baseHandle;
  }
  return baseHandle.getDirectoryHandle(CALL_RECORD_FOLDER_NAME, { create: true });
}

export async function writeRecordingToFolder(
  folderHandle: FileSystemDirectoryHandle,
  item: CallRecordingItem
): Promise<string> {
  const fileName = item.fileName || buildRecordingFileName(item);
  const fileHandle = await folderHandle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(item.blob);
  await writable.close();
  return fileName;
}

export function formatRecordingDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
