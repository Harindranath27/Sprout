import type { AccountOpeningBalances } from '../types/finance';

export function buildReplaceConfirmation(
  accountIdentity: string,
  transactionCount: number,
  initialBalance: number,
  openings: AccountOpeningBalances,
  trackingStartedAt: number | null,
  defaults: string[]
): string {
  const defaultSummary = defaults.length ? `\n\nMissing settings will be reset:\n• ${defaults.join('\n• ')}` : '';
  return `Replace this account's full financial dataset?\n\nDestination account: ${accountIdentity}\nTransactions: ${transactionCount}${defaultSummary}\n\nSettings to apply:\n• Initial balance: ₹${initialBalance}\n• Cash: ₹${openings.cash}\n• UPI: ₹${openings.upi}\n• Bank: ₹${openings.bank}\n• Tracking: ${trackingStartedAt ?? 'not set'}\n\nOnly this signed-in account will be affected. This cannot be undone from Sprout.`;
}

export function acquireRestoreLock(lock: { current: boolean }): boolean {
  if (lock.current) return false;
  lock.current = true;
  return true;
}
