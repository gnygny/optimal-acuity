import type { AssetItem } from '../types';

const DB_NAME = 'optimal_acuity_assets_v1';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const KEY_FULL_STATE = 'library_v1';

export interface StoredLibraryState {
  assets: AssetItem[];
  savedAt: number;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadAssetsFromIdb(): Promise<StoredLibraryState | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(KEY_FULL_STATE);
      req.onsuccess = () => {
        const value = req.result as StoredLibraryState | undefined;
        db.close();
        if (value && Array.isArray(value.assets)) {
          const cleaned = value.assets.map((a) => {
            const mediaUrl =
              a.mediaUrl && a.mediaUrl.startsWith('blob:') ? undefined : a.mediaUrl;
            const previewUrl =
              a.previewUrl && a.previewUrl.startsWith('blob:') ? undefined : a.previewUrl;
            return mediaUrl !== a.mediaUrl || previewUrl !== a.previewUrl
              ? { ...a, mediaUrl, previewUrl }
              : a;
          });
          resolve({ assets: cleaned, savedAt: value.savedAt ?? 0 });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveAssetsToIdb(assets: AssetItem[]): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({ assets, savedAt: Date.now() } satisfies StoredLibraryState, KEY_FULL_STATE);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearAssetsFromIdb(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY_FULL_STATE);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Strip oversized inline data URLs when falling back to localStorage after a quota error
 * so every added file record still persists synchronously even past the ~5 MB cap.
 */
export function buildCompactAssetsForStorage(assets: AssetItem[]): AssetItem[] {
  return assets.map((a) => {
    const tooBigPreview =
      typeof a.previewUrl === 'string' &&
      a.previewUrl.startsWith('data:') &&
      a.previewUrl.length > 40_000;
    const tooBigMedia =
      typeof a.mediaUrl === 'string' &&
      a.mediaUrl.startsWith('data:') &&
      a.mediaUrl.length > 40_000;
    if (!tooBigPreview && !tooBigMedia) return a;
    return {
      ...a,
      previewUrl: tooBigPreview ? undefined : a.previewUrl,
      mediaUrl: tooBigMedia ? undefined : a.mediaUrl,
    };
  });
}
