import type { QuranVerse } from '../data/quranMeta';

const DB_NAME = 'ummah_connect_offline_v1';
const DB_VERSION = 1;
const STORE_SURAH = 'surahs';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SURAH)) {
          db.createObjectStore(STORE_SURAH);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function getStoredSurah(surahNumber: number): Promise<QuranVerse[] | null> {
  try {
    const db = await openDb();
    if (!db) return null;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SURAH, 'readonly');
        const store = tx.objectStore(STORE_SURAH);
        const req = store.get(surahNumber);
        req.onsuccess = () => {
          const val = req.result;
          resolve(Array.isArray(val) && val.length > 0 ? (val as QuranVerse[]) : null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  } catch {
    return null;
  }
}

export async function putStoredSurah(surahNumber: number, verses: QuranVerse[]): Promise<boolean> {
  try {
    const db = await openDb();
    if (!db || verses.length === 0) return false;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SURAH, 'readwrite');
        tx.objectStore(STORE_SURAH).put(verses, surahNumber);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  } catch {
    return false;
  }
}

export async function listStoredSurahNumbers(): Promise<number[]> {
  try {
    const db = await openDb();
    if (!db) return [];
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SURAH, 'readonly');
        const req = tx.objectStore(STORE_SURAH).getAllKeys();
        req.onsuccess = () => {
          const keys = (req.result ?? [])
            .map((k) => Number(k))
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114);
          resolve(keys);
        };
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  } catch {
    return [];
  }
}
