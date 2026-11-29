import type { Transaction } from '../types/finance';

export function formatLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getTransactionDateKey(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[Tt ])/.exec(value.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day) {
      return `${match[1]}-${match[2]}-${match[3]}`;
    }
    return null;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? formatLocalDateKey(new Date(parsed)) : null;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + days);
  return formatLocalDateKey(date);
}

export function filterTransactionsByDateRange<T extends { date: string }>(
  transactions: T[],
  startDate: string | null,
  endDate: string | null,
): T[] {
  return transactions.filter((transaction) => {
    const day = getTransactionDateKey(transaction.date);
    if (!day) return startDate === null && endDate === null;
    return (!startDate || day >= startDate) && (!endDate || day <= endDate);
  });
}

export function transactionsForDate<T extends { date: string }>(transactions: T[], dateKey: string): T[] {
  return transactions.filter((transaction) => getTransactionDateKey(transaction.date) === dateKey);
}

export function groupTransactionsByDate(transactions: Transaction[]): Array<{ date: string; transactions: Transaction[] }> {
  const groups = new Map<string, Transaction[]>();
  for (const transaction of transactions) {
    const dateKey = getTransactionDateKey(transaction.date) ?? 'Unknown date';
    const group = groups.get(dateKey) ?? [];
    group.push(transaction);
    groups.set(dateKey, group);
  }
  return [...groups.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, rows]) => ({
      date,
      transactions: rows.sort((a, b) => getTransactionSortTime(b) - getTransactionSortTime(a)),
    }));
}

export function getTransactionSortTime(transaction: Transaction): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(transaction.date);
  if (match) {
    if (match[8]) {
      const parsed = Date.parse(transaction.date);
      if (Number.isFinite(parsed)) return parsed;
    } else {
      const millis = Number((match[7] ?? '').padEnd(3, '0').slice(0, 3) || 0);
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6] ?? 0), millis).getTime();
    }
  }
  return transaction.createdAt;
}

export function getTransactionTimeInput(date: string, createdAt: number): string {
  const match = /[Tt ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(date);
  if (match && !match[3]) return `${match[1]}:${match[2]}`;
  const timestamp = match?.[3] ? Date.parse(date) : createdAt;
  if (!Number.isFinite(timestamp)) return '';
  const value = new Date(timestamp);
  return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
}

export function withDateAndTime(dateKey: string, time: string): string {
  return /^\d{2}:\d{2}$/.test(time) ? `${dateKey}T${time}:00` : dateKey;
}

export function getDateTimeInputDate(date: string): string {
  return getTransactionDateKey(date) ?? date;
}

export function getTransactionWeekday(date: string): number | null {
  const key = getTransactionDateKey(date);
  if (!key) return null;
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12).getDay();
}
