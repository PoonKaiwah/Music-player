import { openDB, type IDBPDatabase } from 'idb';

const DB_NAME = 'sonora-music-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> | null {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }
  return dbPromise;
}

export async function dbGet<T>(key: string, fallback: T): Promise<T> {
  try {
    const db = await getDb();
    if (!db) return fallback;
    const val = await db.get(STORE_NAME, key);
    return val === undefined ? fallback : (val as T);
  } catch {
    return fallback;
  }
}

export async function dbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put(STORE_NAME, value, key);
  } catch {
    // Ignore storage quota errors gracefully
  }
}
