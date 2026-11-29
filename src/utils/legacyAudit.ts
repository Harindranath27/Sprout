export const LEGACY_LOCAL_KEYS = [
  'sprout_transactions_v1',
  'sprout_initial_balance_v1',
  'sprout_account_openings_v1',
  'sprout_account_tracking_started_at_v1',
  'sprout_last_backup_date_v1',
] as const;

export type AuditIssue = { id: string | null; issues: string[] };
export type TransactionInventory = {
  recordCount: number;
  uniqueIdCount: number;
  duplicateIds: string[];
  income: { count: number; total: number };
  expense: { count: number; total: number };
  transfer: { count: number; total: number };
  missingIds: number;
  invalidAmounts: AuditIssue[];
  excessPrecision: AuditIssue[];
  unsupportedMoney: AuditIssue[];
  invalidDates: AuditIssue[];
  missingTypes: AuditIssue[];
  missingAccounts: AuditIssue[];
  unmappableRecords: AuditIssue[];
};

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
}

const supportedAccounts = new Set(['cash', 'upi', 'bank', 'unassigned']);
const supportedTypes = new Set(['income', 'expense', 'transfer']);
const supportedCategories = new Set(['Food & Dining', 'Transport', 'Shopping', 'Bills & Utilities', 'Entertainment', 'Health', 'Education', 'Personal', 'Other', 'Salary', 'Freelance', 'Business', 'Family', 'Gifts', 'Investments', 'Refunds', 'Food & Drinks', 'Travel', 'Friends & Social', 'Bills']);
const supportedPayment = new Set(['UPI', 'UPI / GPay', 'Cash', 'Card', 'Bank Transfer', 'Bank Account']);

export function inspectTransactions(records: unknown[]): TransactionInventory {
  const ids = records.map((record) => record && typeof record === 'object' ? (record as Record<string, unknown>).id : undefined);
  const idCounts = new Map<string, number>();
  ids.forEach((id) => { if (typeof id === 'string' && id.length > 0) idCounts.set(id, (idCounts.get(id) ?? 0) + 1); });
  const inventory: TransactionInventory = {
    recordCount: records.length, uniqueIdCount: idCounts.size,
    duplicateIds: [...idCounts].filter(([, count]) => count > 1).map(([id]) => id),
    income: { count: 0, total: 0 }, expense: { count: 0, total: 0 }, transfer: { count: 0, total: 0 },
    missingIds: 0, invalidAmounts: [], excessPrecision: [], unsupportedMoney: [], invalidDates: [], missingTypes: [], missingAccounts: [], unmappableRecords: [],
  };
  records.forEach((raw) => {
    const record = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    const id = typeof record.id === 'string' && record.id.length ? record.id : null;
    const issues: string[] = [];
    if (!id) { inventory.missingIds++; issues.push('missing ID'); }
    const amount = record.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      inventory.invalidAmounts.push({ id, issues: ['amount must be a finite positive number'] });
      issues.push('invalid amount');
    } else {
      const type = record.type;
      if (type === 'income' || type === 'expense' || type === 'transfer') {
        inventory[type].count++;
        inventory[type].total += amount;
      }
      if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-7) {
        inventory.excessPrecision.push({ id, issues: ['amount has more than two decimal places'] });
        issues.push('amount precision exceeds cloud schema');
      }
      if (amount >= 1_000_000_000_000) {
        inventory.unsupportedMoney.push({ id, issues: ['amount exceeds numeric(14,2) supported range'] });
        issues.push('amount exceeds cloud schema range');
      }
    }
    if (typeof record.type !== 'string' || !record.type.trim()) {
      inventory.missingTypes.push({ id, issues: ['missing transaction type'] });
      issues.push('missing type');
    } else if (!supportedTypes.has(record.type)) issues.push('unsupported transaction type');
    if (typeof record.date !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(record.date) || !Number.isFinite(Date.parse(record.date))) {
      inventory.invalidDates.push({ id, issues: ['missing or invalid date'] });
      issues.push('missing or invalid date');
    }
    if (!record.account || record.account === 'unassigned') inventory.missingAccounts.push({ id, issues: ['account is absent or unassigned'] });
    const unsupported = typeof record.type !== 'string' || !supportedTypes.has(record.type)
      || typeof record.category !== 'string' || !supportedCategories.has(record.category)
      || typeof record.paymentMethod !== 'string' || !supportedPayment.has(record.paymentMethod)
      || (record.account !== undefined && !supportedAccounts.has(String(record.account)))
      || (record.type === 'transfer' && (!['cash', 'upi', 'bank'].includes(String(record.transferToAccount)) || record.transferToAccount === record.account));
    if (unsupported && !issues.includes('unsupported transaction type')) issues.push('one or more fields may not map to current cloud schema');
    if (issues.length) inventory.unmappableRecords.push({ id, issues });
  });
  return inventory;
}

export function compareTransactions(local: unknown[], indexedDb: unknown[]) {
  const byId = (rows: unknown[]) => {
    const map = new Map<string, unknown[]>();
    rows.forEach((row) => {
      const id = row && typeof row === 'object' ? (row as Record<string, unknown>).id : undefined;
      if (typeof id !== 'string' || !id) return;
      map.set(id, [...(map.get(id) ?? []), row]);
    });
    return map;
  };
  const localMap = byId(local), dbMap = byId(indexedDb);
  const localOnly = [...localMap.keys()].filter((id) => !dbMap.has(id));
  const indexedDbOnly = [...dbMap.keys()].filter((id) => !localMap.has(id));
  const identical: string[] = [], differing: string[] = [];
  for (const id of localMap.keys()) {
    if (!dbMap.has(id)) continue;
    const left = localMap.get(id)!, right = dbMap.get(id)!;
    if (left.length === 1 && right.length === 1 && stableStringify(left[0]) === stableStringify(right[0])) identical.push(id);
    else differing.push(id);
  }
  return { localOnly, indexedDbOnly, identical, differing, localCount: local.length, indexedDbCount: indexedDb.length };
}

export function verifyBackupCounts(backup: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const localExpected = backup?.audit?.sources?.localStorage?.transactionCount;
  const idbExpected = backup?.audit?.sources?.indexedDB?.stores?.transactions?.recordCount;
  if (!Array.isArray(backup?.sources?.localStorage?.transactions)) errors.push('LocalStorage transaction snapshot missing or unreadable');
  else if (backup.sources.localStorage.transactions.length !== localExpected) errors.push('LocalStorage transaction count mismatch');
  if (backup?.sources?.indexedDB?.exists && !Array.isArray(backup?.sources?.indexedDB?.stores?.transactions?.records)) errors.push('IndexedDB transaction snapshot missing or unreadable');
  else if (backup?.sources?.indexedDB?.exists && backup.sources.indexedDB.stores.transactions.records.length !== idbExpected) errors.push('IndexedDB transaction count mismatch');
  if (backup?.audit?.verification?.sourcesReadable !== true) errors.push('One or more sources were not fully readable');
  return { valid: errors.length === 0, errors };
}
