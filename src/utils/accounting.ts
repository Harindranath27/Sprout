import type { AccountOpeningBalances, TrackedAccountId, Transaction } from '../types/finance';
const TRACKED_ACCOUNT_IDS = ['cash', 'upi', 'bank'] as const;

export const EMPTY_ACCOUNT_OPENINGS: AccountOpeningBalances = {
  cash: 0,
  upi: 0,
  bank: 0,
};

export function calculateAccountBalances(
  transactions: Transaction[],
  openingBalances: AccountOpeningBalances,
  trackingStartedAt?: number | null
): AccountOpeningBalances {
  const balances = { ...openingBalances };
  for (const transaction of transactions) {
    if (trackingStartedAt && transaction.createdAt < trackingStartedAt) continue;
    if (transaction.type === 'transfer') {
      const from = transaction.account;
      const to = transaction.transferToAccount;
      if (from && from !== 'unassigned') balances[from] -= transaction.amount;
      if (to) balances[to] += transaction.amount;
      continue;
    }
    const account = transaction.account;
    if (!account || account === 'unassigned') continue;
    balances[account] += transaction.type === 'income' ? transaction.amount : -transaction.amount;
  }
  return balances;
}

export function sumAccountBalances(balances: AccountOpeningBalances): number {
  return TRACKED_ACCOUNT_IDS.reduce((total, id) => total + balances[id], 0);
}

export function isTrackedAccount(value: unknown): value is TrackedAccountId {
  return value === 'cash' || value === 'upi' || value === 'bank';
}

export function normalizeAccountOpeningBalances(value: unknown): AccountOpeningBalances | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  if (!['cash', 'upi', 'bank'].every((key) => typeof candidate[key] === 'number' && Number.isFinite(candidate[key]))) return null;
  return { cash: candidate.cash as number, upi: candidate.upi as number, bank: candidate.bank as number };
}
