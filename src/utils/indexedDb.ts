import type { Transaction } from '../types/finance';

const DB_NAME = 'sprout_db';
const DB_VERSION = 1;
const STORE_TRANSACTIONS = 'transactions';
const STORE_METADATA = 'metadata';

let dbPromise: Promise<IDBDatabase> | null = null;

export function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported in this environment'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_TRANSACTIONS)) {
        const txStore = db.createObjectStore(STORE_TRANSACTIONS, { keyPath: 'id' });
        txStore.createIndex('date', 'date', { unique: false });
        txStore.createIndex('category', 'category', { unique: false });
        txStore.createIndex('type', 'type', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_METADATA)) {
        db.createObjectStore(STORE_METADATA, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });

  return dbPromise;
}

export async function idbSaveTransactions(transactions: Transaction[]): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction([STORE_TRANSACTIONS], 'readwrite');
    const store = tx.objectStore(STORE_TRANSACTIONS);

    // Clear and put all to keep exact sync
    await new Promise<void>((resolve, reject) => {
      const clearReq = store.clear();
      clearReq.onsuccess = () => resolve();
      clearReq.onerror = () => reject(clearReq.error);
    });

    for (const item of transactions) {
      store.put(item);
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB write warning:', err);
  }
}

export async function idbGetAllTransactions(): Promise<Transaction[]> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_TRANSACTIONS], 'readonly');
      const store = tx.objectStore(STORE_TRANSACTIONS);
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result as Transaction[]);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn('IndexedDB read warning:', err);
    return [];
  }
}

export async function idbSetMetadata(key: string, value: any): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction([STORE_METADATA], 'readwrite');
    const store = tx.objectStore(STORE_METADATA);
    store.put({ key, value });
  } catch (err) {
    console.warn('IndexedDB metadata write error:', err);
  }
}

export async function idbGetMetadata<T>(key: string): Promise<T | null> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const tx = db.transaction([STORE_METADATA], 'readonly');
      const store = tx.objectStore(STORE_METADATA);
      const req = store.get(key);
      req.onsuccess = () => {
        resolve(req.result ? req.result.value : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}
