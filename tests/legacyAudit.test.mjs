import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compareTransactions, inspectTransactions, LEGACY_LOCAL_KEYS, verifyBackupCounts } from '../src/utils/legacyAudit.ts';
import { buildRawBackup, databasePresence, readExistingDatabase, readLegacyLocalStorage } from '../src/utils/browserLegacyAudit.ts';

const tx = (id, fields = {}) => ({ id, amount: 10, type: 'expense', category: 'Food & Dining', description: 'meal', paymentMethod: 'Cash', date: '2025-01-02', createdAt: 1, account: 'cash', ...fields });

test('all expected LocalStorage keys are independently read and missing keys are reported', () => {
  const calls = [];
  const values = readLegacyLocalStorage({ getItem(key) { calls.push(key); return key === 'sprout_initial_balance_v1' ? '125.50' : null; } });
  assert.deepEqual(calls, [...LEGACY_LOCAL_KEYS]);
  assert.equal(values.sprout_initial_balance_v1.exists, true);
  assert.equal(values.sprout_initial_balance_v1.value, '125.50');
  assert.equal(values.sprout_transactions_v1.exists, false);
});

test('empty transaction list has zero counts and totals', () => {
  const result = inspectTransactions([]);
  assert.equal(result.recordCount, 0);
  assert.equal(result.uniqueIdCount, 0);
  assert.equal(result.expense.total, 0);
});

test('missing IndexedDB is not opened and existing database may be inspected', () => {
  assert.deepEqual(databasePresence(true, []), { supported: true, exists: false, safeToOpen: false });
  assert.equal(databasePresence(true, [{ name: 'sprout_db' }]).safeToOpen, true);
  assert.equal(databasePresence(false).safeToOpen, false);
});

test('duplicate transaction IDs are counted and reported', () => {
  const result = inspectTransactions([tx('dup'), tx('dup'), tx('other')]);
  assert.deepEqual(result.duplicateIds, ['dup']);
  assert.equal(result.uniqueIdCount, 2);
});

test('same ID with changed contents is a disagreement', () => {
  const result = compareTransactions([tx('a')], [tx('a', { amount: 11 })]);
  assert.deepEqual(result.differing, ['a']);
});

test('transaction source differences are separated by ID', () => {
  const result = compareTransactions([tx('local')], [tx('db')]);
  assert.deepEqual(result.localOnly, ['local']);
  assert.deepEqual(result.indexedDbOnly, ['db']);
});

test('invalid monetary values and unsupported amounts are reported', () => {
  const result = inspectTransactions([tx('nan', { amount: NaN }), tx('zero', { amount: 0 }), tx('huge', { amount: 1_000_000_000_000 })]);
  assert.equal(result.invalidAmounts.length, 2);
  assert.equal(result.unsupportedMoney.length, 1);
});

test('amounts with more than two decimal places are reported', () => {
  const result = inspectTransactions([tx('precision', { amount: 10.123 })]);
  assert.deepEqual(result.excessPrecision.map((item) => item.id), ['precision']);
});

test('missing IDs, type, account, and dates are left intact and flagged', () => {
  const result = inspectTransactions([{ amount: 3, date: '', type: '', account: null }]);
  assert.equal(result.missingIds, 1);
  assert.equal(result.missingTypes.length, 1);
  assert.equal(result.missingAccounts.length, 1);
  assert.equal(result.invalidDates.length, 1);
});

test('backup structure passes count verification only when source counts match and sources are readable', () => {
  const backup = {
    sources: { localStorage: { transactions: [tx('a')] }, indexedDB: { exists: true, stores: { transactions: { records: [tx('a')] } } } },
    audit: { sources: { localStorage: { transactionCount: 1 }, indexedDB: { stores: { transactions: { recordCount: 1 } } } }, verification: { sourcesReadable: true } },
  };
  assert.deepEqual(verifyBackupCounts(backup), { valid: true, errors: [] });
  backup.audit.sources.indexedDB.stores.transactions.recordCount = 2;
  assert.equal(verifyBackupCounts(backup).valid, false);
});

test('raw backup contains origin, raw values, all IndexedDB stores, counts, and verification', async () => {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'https://sprout.test' } } });
  const transaction = tx('source-id');
  const localStorageValues = Object.fromEntries(LEGACY_LOCAL_KEYS.map((key) => [key, { exists: key === 'sprout_transactions_v1', value: key === 'sprout_transactions_v1' ? JSON.stringify([transaction]) : null }]));
  const audit = {
    sources: {
      localStorage: { keys: localStorageValues, transactionCount: 1, readable: true },
      indexedDB: { supported: true, exists: true, databaseName: 'sprout_db', version: 1, storeNames: ['transactions', 'metadata'], stores: { transactions: { keyPath: 'id', indexes: [], records: [transaction], recordCount: 1 }, metadata: { keyPath: 'key', indexes: [], records: [], recordCount: 0 } }, inventory: inspectTransactions([transaction]) },
    },
    comparison: compareTransactions([transaction], [transaction]),
    verification: { sourcesReadable: true },
  };
  const backup = await buildRawBackup({
    localStorageValues,
    indexedDBSnapshot: { supported: true, exists: true, databaseName: 'sprout_db', version: 1, storeNames: ['transactions', 'metadata'], stores: { transactions: { keyPath: 'id', indexes: [], records: [transaction] }, metadata: { keyPath: 'key', indexes: [], records: [] } } },
    localTransactions: [transaction], idbTransactions: [transaction], metadata: [], audit,
  });
  assert.equal(backup.environment.origin, 'https://sprout.test');
  assert.equal(backup.sources.localStorage.keys.sprout_transactions_v1.value, JSON.stringify([transaction]));
  assert.equal(backup.sources.indexedDB.stores.metadata.records.length, 0);
  assert.equal(backup.audit.verification.backupCountsMatch, true);
  assert.equal(backup.audit.verification.sourceValuesMatch, true);
  assert.equal(backup.audit.verification.verified, true);
});

test('IndexedDB read requests use readonly transactions and never expose mutation methods', async () => {
  const modes = [];
  const db = {
    version: 1,
    objectStoreNames: ['transactions'],
    close() {},
    transaction(_stores, mode) {
      modes.push(mode);
      const transaction = { error: null, abort() {}, objectStore() { return { keyPath: 'id', indexNames: [], getAll() { const request = {}; queueMicrotask(() => request.onsuccess?.()); request.result = [tx('safe')]; return request; } }; } };
      return transaction;
    },
  };
  const request = { result: db, onerror: null, onsuccess: null, onupgradeneeded: null };
  const api = { open() { queueMicrotask(() => request.onsuccess?.()); return request; } };
  const result = await readExistingDatabase(api, 'sprout_db');
  assert.deepEqual(modes, ['readonly']);
  assert.equal(result.stores.transactions.records.length, 1);
  assert.equal('put' in result, false);
});

test('audit implementation contains no browser storage or IndexedDB writes', async () => {
  const [collector, hook] = await Promise.all([
    readFile(new URL('../src/utils/browserLegacyAudit.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/hooks/useFinance.ts', import.meta.url), 'utf8'),
  ]);
  const auditOnly = collector.slice(0, collector.indexOf('export function downloadRawBackup'));
  assert.doesNotMatch(auditOnly, /localStorage\.(?:setItem|removeItem|clear)\s*\(/);
  assert.doesNotMatch(auditOnly, /\.objectStore\([^)]*\)\.(?:put|add|delete|clear)\s*\(/);
  assert.doesNotMatch(collector, /useFinance\s*\(/);
  assert.match(hook, /localStorage\.setItem/); // legacy writer remains isolated and is not imported here
});
