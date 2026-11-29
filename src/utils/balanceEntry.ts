import type { Transaction } from '../types/finance';

/** Derive the legacy starting amount that produces the user's entered current total. */
export function getSimpleModeInitialBalance(targetTotal: number, transactions: Transaction[]): number {
  const transactionNetCents = transactions.reduce((total, transaction) => {
    const cents = Math.round(transaction.amount * 100);
    if (transaction.type === 'income') return total + cents;
    if (transaction.type === 'expense') return total - cents;
    return total;
  }, 0);
  return (Math.round(targetTotal * 100) - transactionNetCents) / 100;
}
