import { compareTransactions, inspectTransactions, LEGACY_LOCAL_KEYS, stableStringify, verifyBackupCounts } from './legacyAudit.ts';

type ReadValue = { exists: boolean; value: unknown; error?: string };

export function databasePresence(supported: boolean, databases?: Array<{ name?: string }>) {
  if (!supported) return { supported: false, exists: false, safeToOpen: false };
  if (!databases) return { supported: true, exists: false, safeToOpen: false };
  const exists = databases.some((database) => database.name === 'sprout_db');
  return { supported: true, exists, safeToOpen: exists };
}

export function readExistingDatabase(databaseApi: IDBFactory, databaseName: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const request = databaseApi.open(databaseName);
    request.onupgradeneeded = (event) => {
      // The database disappeared between databases() and open(). Abort the upgrade
      // so inspection cannot leave a newly-created database behind.
      (event.target as IDBOpenDBRequest).transaction?.abort();
    };
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    request.onsuccess = () => {
      const db = request.result;
      const storeNames = Array.from(db.objectStoreNames);
      const stores: Record<string, any> = {};
      if (!storeNames.length) { db.close(); resolve({ version: db.version, storeNames, stores }); return; }
      const transaction = db.transaction(storeNames, 'readonly');
      let pending = storeNames.length;
      storeNames.forEach((name) => {
        const store = transaction.objectStore(name);
        const getAll = store.getAll();
        getAll.onsuccess = () => {
          stores[name] = { keyPath: store.keyPath, indexes: Array.from(store.indexNames), records: getAll.result };
          pending--;
          if (pending === 0) {
            const result = { version: db.version, storeNames, stores };
            db.close();
            resolve(result);
          }
        };
        getAll.onerror = () => transaction.abort();
      });
      transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('IndexedDB readonly transaction failed')); };
      transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('IndexedDB readonly transaction aborted')); };
    };
  });
}

export function readLegacyLocalStorage(storage: Pick<Storage, 'getItem'>) {
  const values: Record<string, ReadValue> = {};
  for (const key of LEGACY_LOCAL_KEYS) {
    try {
      const value = storage.getItem(key);
      values[key] = { exists: value !== null, value };
    } catch (error) {
      values[key] = { exists: false, value: null, error: error instanceof Error ? error.message : 'LocalStorage unavailable' };
    }
  }
  return values;
}

function parseLocalTransactions(raw: ReadValue): unknown[] {
  if (!raw.exists || typeof raw.value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(raw.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function metadataRecord(records: unknown[], key: string): unknown {
  const found = records.find((record) => record && typeof record === 'object' && (record as any).key === key) as any;
  return found ? found.value : null;
}

export async function collectLegacyAudit() {
  const localStorageValues = readLegacyLocalStorage(window.localStorage);
  const localReadable = Object.values(localStorageValues).every((item) => !item.error);

  let indexedDBSnapshot: any = { supported: typeof indexedDB !== 'undefined', exists: false, databaseName: 'sprout_db', version: null, storeNames: [], stores: {}, error: undefined };
  if (indexedDBSnapshot.supported) {
    if (typeof indexedDB.databases !== 'function') {
      indexedDBSnapshot.error = 'indexedDB.databases() is unavailable; database existence was not checked to avoid creating it.';
    } else {
      try {
        const databases = await indexedDB.databases();
        const presence = databasePresence(true, databases);
        if (presence.safeToOpen) {
          const read = await readExistingDatabase(indexedDB, 'sprout_db');
          indexedDBSnapshot = { ...indexedDBSnapshot, exists: true, version: read.version, storeNames: read.storeNames, stores: read.stores };
        }
      } catch (error) {
        indexedDBSnapshot.error = error instanceof Error ? error.message : 'IndexedDB inspection failed';
      }
    }
  } else indexedDBSnapshot.error = 'IndexedDB is unavailable in this browser context.';

  const localTransactions = parseLocalTransactions(localStorageValues.sprout_transactions_v1);
  const idbTransactions = indexedDBSnapshot.stores.transactions?.records ?? [];
  const metadata = indexedDBSnapshot.stores.metadata?.records ?? [];
  const localInventory = inspectTransactions(localTransactions);
  const idbInventory = inspectTransactions(idbTransactions);
  const comparison = compareTransactions(localTransactions, idbTransactions);
  const sourceErrors = Object.values(localStorageValues).some((item) => !!item.error) || !!indexedDBSnapshot.error;
  const localRaw = localStorageValues.sprout_transactions_v1;
  let transactionJsonReadable = !localRaw.exists || !localRaw.value;
  if (localRaw.exists && typeof localRaw.value === 'string') {
    try { transactionJsonReadable = Array.isArray(JSON.parse(localRaw.value)); } catch { transactionJsonReadable = false; }
  }
  const audit = {
    sources: {
      localStorage: { keys: localStorageValues, transactionCount: localTransactions.length, inventory: localInventory, readable: localReadable && transactionJsonReadable },
      indexedDB: { ...indexedDBSnapshot, inventory: idbInventory, stores: Object.fromEntries(Object.entries(indexedDBSnapshot.stores).map(([name, store]: [string, any]) => [name, { ...store, recordCount: store.records.length }])) },
    },
    comparison,
    settings: {
      localStorage: {
        initialBalance: localStorageValues.sprout_initial_balance_v1,
        accountOpeningBalances: localStorageValues.sprout_account_openings_v1,
        accountTrackingStartedAt: localStorageValues.sprout_account_tracking_started_at_v1,
        lastBackupDate: localStorageValues.sprout_last_backup_date_v1,
      },
      indexedDB: {
        initialBalance: metadataRecord(metadata, 'initialBalance'),
        accountOpeningBalances: metadataRecord(metadata, 'accountOpeningBalances'),
        accountTrackingStartedAt: metadataRecord(metadata, 'accountTrackingStartedAt'),
        lastBackupDate: metadataRecord(metadata, 'lastBackupDate'),
      },
    },
    verification: { sourcesReadable: localReadable && transactionJsonReadable && !sourceErrors },
  };
  return { localStorageValues, indexedDBSnapshot, localTransactions, idbTransactions, metadata, audit };
}

export async function buildRawBackup(snapshot: Awaited<ReturnType<typeof collectLegacyAudit>>) {
  const rawPayload = {
    backupFormat: 'sprout-legacy-storage-audit',
    backupFormatVersion: 1,
    createdAt: new Date().toISOString(),
    environment: {
      origin: window.location.origin,
      userAgent: navigator.userAgent,
      language: navigator.language,
      platform: navigator.platform,
    },
    sources: {
      localStorage: {
        keys: snapshot.localStorageValues,
        transactions: snapshot.localTransactions,
      },
      indexedDB: snapshot.indexedDBSnapshot,
    },
    audit: snapshot.audit,
  };
  const sourceFingerprint = stableStringify(rawPayload.sources);
  const serialized = JSON.stringify(rawPayload);
  const reparsed = JSON.parse(serialized);
  const verification = verifyBackupCounts(reparsed);
  const sourceValuesMatch = stableStringify(reparsed.sources) === sourceFingerprint;
  const checksum = await calculateSha256(stableStringify({
    sources: reparsed.sources,
    origin: reparsed.environment.origin,
  }));
  reparsed.audit.verification = {
    ...reparsed.audit.verification,
    backupStructureParsed: true,
    backupCountsMatch: verification.valid,
    sourceValuesMatch,
    backupErrors: verification.errors,
    checksum: checksum ?? 'unavailable',
    checksumAlgorithm: checksum ? 'SHA-256 of canonicalized sources and origin' : null,
    verified: verification.valid && sourceValuesMatch && reparsed.audit.verification.sourcesReadable,
  };
  return reparsed;
}

async function calculateSha256(value: string): Promise<string | null> {
  try {
    if (!globalThis.crypto?.subtle) return null;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

export function downloadRawBackup(backup: unknown): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Sprout_Legacy_Audit_${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
