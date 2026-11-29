import type { AccountOpeningBalances, Transaction } from '../types/finance';
import { TRACKED_ACCOUNTS } from '../constants/finance';
import { EMPTY_ACCOUNT_OPENINGS, normalizeAccountOpeningBalances, sumAccountBalances } from './accounting';
import { getTodayDateString } from './formatters';
import { getTransactionDateKey } from './dateUtils';

export interface SproutBackupJSON {
  app: 'Sprout';
  backupVersion: number;
  createdAt: string;
  sourceAccount?: {
    userId: string;
    email?: string;
    displayName?: string;
  };
  data: {
    transactions: Transaction[];
    balanceAdjustments?: BackupBalanceAdjustment[];
    initialBalance: number;
    accountOpeningBalances?: AccountOpeningBalances;
    accountTrackingStartedAt?: number | null;
    accountBalances?: AccountOpeningBalances;
    settings: {
      currency: string;
    };
  };
}

export interface BackupBalanceAdjustment {
  id: string;
  source_id: string | null;
  amount: number;
  reason: string;
  effective_at_ms: number;
}

/**
 * Generates and downloads a multi-sheet Excel file adhering to Phase 3 requirements:
 * Sheet 1 — Transactions (numeric amounts, formatted dates)
 * Sheet 2 — Monthly Summary
 * Sheet 3 — Category Summary
 * Sheet 4 — Payment Methods
 * Sheet 5 — Balance History
 */
export async function createExcelWorkbook(
  transactions: Transaction[],
  initialBalance: number,
  availableBalance: number,
  accountOpeningBalances?: AccountOpeningBalances,
  accountTrackingStartedAt?: number | null,
  accountBalances?: AccountOpeningBalances,
  balanceAdjustments: BackupBalanceAdjustment[] = [],
): Promise<import('xlsx').WorkBook> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  // 1. Transactions Sheet
  const txRows = transactions.map((t) => ({
    'Transaction ID': t.id,
    Date: t.date,
    Type: t.type === 'expense' ? 'Expense' : t.type === 'income' ? 'Income' : 'Transfer',
    Description: t.description,
    Category: t.category,
    Amount: t.amount, // Numeric value, not string
    'Payment Method': t.paymentMethod,
    Account: t.account && t.account !== 'unassigned' ? TRACKED_ACCOUNTS.find((a) => a.id === t.account)?.label : 'Unassigned (historical)',
    'Account ID': t.account ?? '',
    'From Account': t.type === 'transfer' ? TRACKED_ACCOUNTS.find((a) => a.id === t.account)?.label : undefined,
    'To Account': t.type === 'transfer' ? TRACKED_ACCOUNTS.find((a) => a.id === t.transferToAccount)?.label : undefined,
    'Transfer To Account ID': t.transferToAccount ?? '',
    'Created At': new Date(t.createdAt).toISOString(),
  }));
  const wsTransactions = XLSX.utils.json_to_sheet(txRows);
  XLSX.utils.book_append_sheet(wb, wsTransactions, 'Transactions');

  // 2. Monthly Summary Sheet
  const monthsMap: {
    [m: string]: { income: number; expenses: number; count: number };
  } = {};

  transactions.forEach((t) => {
    const monthKey = (getTransactionDateKey(t.date) ?? t.date).substring(0, 7); // 'YYYY-MM'
    if (!monthsMap[monthKey]) {
      monthsMap[monthKey] = { income: 0, expenses: 0, count: 0 };
    }
    if (t.type === 'income') {
      monthsMap[monthKey].income += t.amount;
    } else if (t.type === 'expense') {
      monthsMap[monthKey].expenses += t.amount;
    }
    if (t.type !== 'transfer') monthsMap[monthKey].count += 1;
  });

  const monthlyRows = Object.entries(monthsMap)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, stats]) => ({
      Month: month,
      'Total Income': stats.income,
      'Total Expenses': stats.expenses,
      'Net Difference': stats.income - stats.expenses,
      'Transactions Count': stats.count,
    }));
  const wsMonthly = XLSX.utils.json_to_sheet(monthlyRows);
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Monthly Summary');

  // 3. Category Summary Sheet
  const catMap: { [cat: string]: { amount: number; count: number } } = {};
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  transactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      if (!catMap[t.category]) {
        catMap[t.category] = { amount: 0, count: 0 };
      }
      catMap[t.category].amount += t.amount;
      catMap[t.category].count += 1;
    });

  const catRows = Object.entries(catMap)
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([category, stats]) => ({
      Category: category,
      'Total Expenses': stats.amount,
      'Transaction Count': stats.count,
      'Average Amount': Math.round(stats.amount / stats.count),
      'Percentage of Expenses': totalExpense > 0 ? `${Math.round((stats.amount / totalExpense) * 100)}%` : '0%',
    }));
  const wsCategory = XLSX.utils.json_to_sheet(catRows);
  XLSX.utils.book_append_sheet(wb, wsCategory, 'Category Summary');

  const incomeByCategory: Record<string, { amount: number; count: number }> = {};
  transactions.filter((t) => t.type === 'income').forEach((t) => {
    if (!incomeByCategory[t.category]) incomeByCategory[t.category] = { amount: 0, count: 0 };
    incomeByCategory[t.category].amount += t.amount;
    incomeByCategory[t.category].count += 1;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(Object.entries(incomeByCategory).map(([category, stats]) => ({
    'Income Category': category,
    'Total Income': stats.amount,
    'Transaction Count': stats.count,
  }))), 'Income Sources');

  // 4. Payment Methods Sheet
  const pmMap: { [pm: string]: { amount: number; count: number } } = {};
  transactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      if (!pmMap[t.paymentMethod]) {
        pmMap[t.paymentMethod] = { amount: 0, count: 0 };
      }
      pmMap[t.paymentMethod].amount += t.amount;
      pmMap[t.paymentMethod].count += 1;
    });

  const pmRows = Object.entries(pmMap)
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([method, stats]) => ({
      'Payment Method': method,
      'Total Spending': stats.amount,
      'Transaction Count': stats.count,
      'Percentage of Expenses': totalExpense > 0 ? `${Math.round((stats.amount / totalExpense) * 100)}%` : '0%',
    }));
  const wsPayment = XLSX.utils.json_to_sheet(pmRows);
  XLSX.utils.book_append_sheet(wb, wsPayment, 'Payment Methods');

  // 5. Balance Overview Sheet
  const balanceRows = [
    {
      Metric: 'Base Starting Balance',
      Amount: initialBalance,
      Notes: 'Initial capital set by user',
    },
    {
      Metric: 'Current Available Balance',
      Amount: availableBalance,
      Notes: 'Account balances when configured; transfers do not change the total',
    },
    {
      Metric: 'Total Recorded Expenses',
      Amount: totalExpense,
      Notes: 'Sum of all historical expenses',
    },
    {
      Metric: 'Total Recorded Income',
      Amount: transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      Notes: 'Sum of all historical income',
    },
  ];
  const wsBalance = XLSX.utils.json_to_sheet(balanceRows);
  XLSX.utils.book_append_sheet(wb, wsBalance, 'Balance Overview');

  if (accountOpeningBalances) {
    const accountRows = TRACKED_ACCOUNTS.map((account) => ({
      Account: account.label,
      'Opening Balance': accountOpeningBalances[account.id],
      'Current Balance': accountBalances?.[account.id] ?? accountOpeningBalances[account.id],
      'Tracking Started At': accountTrackingStartedAt ? new Date(accountTrackingStartedAt).toISOString() : 'Not set',
    }));
    accountRows.push({ Account: 'Total', 'Opening Balance': sumAccountBalances(accountOpeningBalances), 'Current Balance': accountBalances ? sumAccountBalances(accountBalances) : sumAccountBalances(accountOpeningBalances), 'Tracking Started At': '' });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(accountRows), 'Accounts');
  }

  if (balanceAdjustments.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(balanceAdjustments.map((adjustment) => ({
      'Adjustment ID': adjustment.id,
      'Source ID': adjustment.source_id,
      Amount: adjustment.amount,
      Reason: adjustment.reason,
      'Effective At (ms)': adjustment.effective_at_ms,
    }))), 'Balance Adjustments');
  }

  return wb;
}

export async function exportToExcel(
  transactions: Transaction[],
  initialBalance: number,
  availableBalance: number,
  accountOpeningBalances?: AccountOpeningBalances,
  accountTrackingStartedAt?: number | null,
  accountBalances?: AccountOpeningBalances,
  balanceAdjustments: BackupBalanceAdjustment[] = [],
): Promise<void> {
  const workbook = await createExcelWorkbook(transactions, initialBalance, availableBalance, accountOpeningBalances, accountTrackingStartedAt, accountBalances, balanceAdjustments);
  const XLSX = await import('xlsx');
  const todayStr = getTodayDateString();
  XLSX.writeFile(workbook, `Sprout_Financial_Journal_${todayStr}.xlsx`);
}

/**
 * Export full JSON data for 100% complete restoration
 */
export function createBackupJSON(
  transactions: Transaction[],
  initialBalance: number,
  accountOpeningBalances?: AccountOpeningBalances,
  accountTrackingStartedAt?: number | null,
  accountBalances?: AccountOpeningBalances,
  sourceAccount?: SproutBackupJSON['sourceAccount'],
  balanceAdjustments: BackupBalanceAdjustment[] = [],
): SproutBackupJSON {
  return {
    app: 'Sprout',
    backupVersion: 2,
    createdAt: new Date().toISOString(),
    ...(sourceAccount ? { sourceAccount } : {}),
    data: {
      transactions,
      ...(balanceAdjustments.length ? { balanceAdjustments } : {}),
      initialBalance,
      ...(accountOpeningBalances && accountTrackingStartedAt !== undefined ? { accountOpeningBalances, accountTrackingStartedAt } : {}),
      ...(accountBalances && accountTrackingStartedAt !== undefined ? { accountBalances } : {}),
      settings: {
        currency: 'INR',
      },
    },
  };
}

export function exportToJSON(
  transactions: Transaction[],
  initialBalance: number,
  accountOpeningBalances?: AccountOpeningBalances,
  accountTrackingStartedAt?: number | null,
  accountBalances?: AccountOpeningBalances,
  sourceAccount?: SproutBackupJSON['sourceAccount'],
  balanceAdjustments: BackupBalanceAdjustment[] = [],
): void {
  const backup = createBackupJSON(transactions, initialBalance, accountOpeningBalances, accountTrackingStartedAt, accountBalances, sourceAccount, balanceAdjustments);

  const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(backup, null, 2))}`;
  const downloadAnchor = document.createElement('a');
  const todayStr = getTodayDateString();
  downloadAnchor.setAttribute('href', jsonString);
  downloadAnchor.setAttribute('download', `Sprout_Backup_${todayStr}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

/**
 * Validates parsed transactions before restoring or importing
 */
export function validateImportedTransactions(rawItems: any[]): {
  valid: Transaction[];
  errors: string[];
} {
  const valid: Transaction[] = [];
  const errors: string[] = [];

  const legacyCategories = new Set(['Food & Drinks', 'Travel', 'Friends & Social', 'Bills']);
  const expenseCategories = new Set(['Food & Dining', 'Transport', 'Shopping', 'Bills & Utilities', 'Entertainment', 'Health', 'Education', 'Personal', 'Other']);
  const incomeCategories = new Set(['Salary', 'Freelance', 'Business', 'Family', 'Gifts', 'Investments', 'Refunds', 'Other']);
  const validPaymentMethods = new Set(['UPI', 'UPI / GPay', 'Cash', 'Card', 'Bank Transfer', 'Bank Account']);

  rawItems.forEach((item, index) => {
    const rowNum = index + 1;
    if (!item || typeof item !== 'object') {
      errors.push(`Row ${rowNum}: Invalid record structure`);
      return;
    }

    const amount = Number(item.amount ?? item.Amount);
    if (isNaN(amount) || amount <= 0) {
      errors.push(`Row ${rowNum}: Invalid or zero amount`);
      return;
    }

    const rawType = String(item.type || item.Type || '').toLowerCase();
    const type = rawType.includes('transfer') ? 'transfer' : rawType.includes('income') ? 'income' : 'expense';

    let category = item.category || item.Category || 'Other';
    const typeCategories = type === 'income' ? incomeCategories : expenseCategories;
    if (type === 'transfer') {
      category = 'Other';
    } else if (!typeCategories.has(category) && !legacyCategories.has(category)) {
      category = 'Other';
    }

    let paymentMethod = item.paymentMethod || item['Payment Method'] || 'UPI';
    if (!validPaymentMethods.has(paymentMethod)) {
      paymentMethod = 'UPI';
    }

    let date = item.date ?? item.Date;
    if (!date || typeof date !== 'string' || !date.includes('-')) {
      date = getTodayDateString();
    }

    const descriptionValue = item.description ?? item.Description;
    const description = descriptionValue === undefined || descriptionValue === null ? String(category) : String(descriptionValue);
    const id = item.id ?? item['Transaction ID'] ?? `restored-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const rawCreatedAt = item.createdAt ?? item['Created At'];
    let createdAt = Date.now();
    if (rawCreatedAt !== undefined && rawCreatedAt !== null && rawCreatedAt !== '') {
      if (typeof rawCreatedAt === 'number' && Number.isSafeInteger(rawCreatedAt) && rawCreatedAt >= 0) {
        createdAt = rawCreatedAt;
      } else if (typeof rawCreatedAt === 'string') {
        const trimmed = rawCreatedAt.trim();
        const numericTimestamp = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
        const parsedTimestamp = Number.isSafeInteger(numericTimestamp) && numericTimestamp >= 0
          ? numericTimestamp
          : Date.parse(trimmed);
        if (!Number.isSafeInteger(parsedTimestamp) || parsedTimestamp < 0) {
          errors.push(`Row ${rowNum}: Created At must be a valid non-negative millisecond timestamp or date string`);
          return;
        }
        createdAt = parsedTimestamp;
      } else {
        errors.push(`Row ${rowNum}: Created At must be a valid non-negative millisecond timestamp or date string`);
        return;
      }
    }

    const accountMap: Record<string, 'cash' | 'upi' | 'bank' | 'unassigned'> = {
      cash: 'cash', Cash: 'cash', upi: 'upi', UPI: 'upi', 'UPI / GPay': 'upi', bank: 'bank', 'Bank Account': 'bank',
      unassigned: 'unassigned', 'Unassigned (historical)': 'unassigned',
    };
    const accountValue = Object.hasOwn(item, 'Account ID')
      ? item['Account ID']
      : item.account ?? item.Account ?? item['From Account'];
    const transferToAccountValue = Object.hasOwn(item, 'Transfer To Account ID')
      ? item['Transfer To Account ID']
      : item.transferToAccount ?? item['To Account'];
    const account = accountMap[String(accountValue ?? '')];
    const transferToAccount = accountMap[String(transferToAccountValue ?? '')];
    if (type === 'transfer' && (!account || account === 'unassigned' || !transferToAccount || transferToAccount === 'unassigned' || account === transferToAccount)) {
      errors.push(`Row ${rowNum}: Transfer must include two different accounts`);
      return;
    }
    const trackedTransferToAccount = transferToAccount === 'cash' || transferToAccount === 'upi' || transferToAccount === 'bank'
      ? transferToAccount
      : undefined;

    valid.push({
      id,
      amount,
      type,
      category,
      description,
      paymentMethod,
      ...(account ? { account } : {}),
      ...(type === 'transfer' && trackedTransferToAccount ? { transferToAccount: trackedTransferToAccount } : {}),
      date,
      createdAt,
    });
  });

  return { valid, errors };
}

export interface ImportedRecordReview {
  rowNumber: number;
  original: unknown;
  transaction?: Transaction;
  status: 'unchanged' | 'modified' | 'rejected';
  changes: Array<{ field: string; from: unknown; to: unknown }>;
  errors: string[];
}

export interface ResolvedRestoreSettings {
  initialBalance: number;
  accountOpeningBalances: AccountOpeningBalances;
  accountTrackingStartedAt: number | null;
  defaultsApplied: string[];
  errors: string[];
}

/** Missing replacement settings deliberately reset to zero / untracked; malformed values block replacement. */
export function resolveRestoreSettings(data: Record<string, unknown>): ResolvedRestoreSettings {
  const defaultsApplied: string[] = [];
  const errors: string[] = [];
  let initialBalance = 0;
  if (!Object.hasOwn(data, 'initialBalance')) defaultsApplied.push('Initial balance → ₹0');
  else if (typeof data.initialBalance !== 'number' || !Number.isFinite(data.initialBalance)
    || Math.abs(data.initialBalance) >= 1_000_000_000_000
    || Math.abs(data.initialBalance * 100 - Math.round(data.initialBalance * 100)) > 1e-7) {
    errors.push('Initial balance must be a finite amount with at most two decimal places and supported range.');
  } else initialBalance = data.initialBalance;

  let accountOpeningBalances = { ...EMPTY_ACCOUNT_OPENINGS };
  if (!Object.hasOwn(data, 'accountOpeningBalances')) {
    defaultsApplied.push('Cash, UPI, and Bank opening balances → ₹0');
  } else {
    const normalized = normalizeAccountOpeningBalances(data.accountOpeningBalances);
    if (!normalized) errors.push('Account openings must contain numeric cash, upi, and bank values.');
    else {
      accountOpeningBalances = normalized;
      for (const [name, value] of Object.entries(normalized)) {
        if (Math.abs(value) >= 1_000_000_000_000 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-7) {
          errors.push(`${name} opening balance exceeds the supported amount range or precision.`);
        }
      }
    }
  }

  let accountTrackingStartedAt: number | null = null;
  if (!Object.hasOwn(data, 'accountTrackingStartedAt')) defaultsApplied.push('Account tracking → not set');
  else if (data.accountTrackingStartedAt === null) accountTrackingStartedAt = null;
  else if (typeof data.accountTrackingStartedAt !== 'number' || !Number.isSafeInteger(data.accountTrackingStartedAt) || data.accountTrackingStartedAt <= 0) {
    errors.push('Account tracking timestamp must be a positive millisecond timestamp or null.');
  } else accountTrackingStartedAt = data.accountTrackingStartedAt;

  return { initialBalance, accountOpeningBalances, accountTrackingStartedAt, defaultsApplied, errors };
}

/** Creates a side-by-side review of every source row without hiding normalization or rejection. */
export function inspectImportedTransactions(rawItems: unknown[]): ImportedRecordReview[] {
  const recognizedFields = new Set([
    'id', 'Transaction ID', 'amount', 'Amount', 'type', 'Type', 'category', 'Category',
    'description', 'Description', 'paymentMethod', 'Payment Method', 'account', 'Account', 'Account ID', 'From Account',
    'transferToAccount', 'To Account', 'Transfer To Account ID', 'date', 'Date', 'createdAt', 'Created At',
  ]);
  return rawItems.map((original, index) => {
    const result = validateImportedTransactions([original]);
    if (!result.valid.length) {
      return { rowNumber: index + 1, original, status: 'rejected', changes: [], errors: result.errors };
    }
    const transaction = result.valid[0];
    const source = original as Record<string, unknown>;
    const changes: ImportedRecordReview['changes'] = [];
    const compare = (field: string, from: unknown, to: unknown, normalize: (value: unknown) => unknown = (value) => value) => {
      if (!Object.is(normalize(from), normalize(to))) changes.push({ field, from: from ?? '(missing)', to: to ?? '(missing)' });
    };
    const normalizeType = (value: unknown) => {
      const normalized = String(value ?? '').toLowerCase();
      if (normalized.includes('transfer')) return 'transfer';
      if (normalized.includes('income')) return 'income';
      if (normalized.includes('expense')) return 'expense';
      return value;
    };
    const normalizeAccount = (value: unknown) => {
      const normalized = String(value ?? '');
      const accountIds: Record<string, string> = {
        Cash: 'cash', UPI: 'upi', 'UPI / GPay': 'upi', 'Bank Account': 'bank',
        'Unassigned (historical)': 'unassigned',
      };
      return normalized === '' ? undefined : accountIds[normalized] ?? normalized;
    };
    const normalizeTimestamp = (value: unknown) => {
      if (typeof value === 'number') return value;
      if (typeof value === 'string') {
        const trimmed = value.trim();
        const numberValue = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
        return Number.isSafeInteger(numberValue) ? numberValue : Date.parse(trimmed);
      }
      return value;
    };
    compare('id', source.id ?? source['Transaction ID'], transaction.id);
    compare('amount', source.amount ?? source.Amount, transaction.amount);
    compare('type', source.type ?? source.Type, transaction.type, normalizeType);
    compare('category', source.category ?? source.Category, transaction.category);
    compare('description', source.description ?? source.Description, transaction.description);
    compare('payment method', source.paymentMethod ?? source['Payment Method'], transaction.paymentMethod);
    compare('account', Object.hasOwn(source, 'Account ID') ? source['Account ID'] : source.account ?? source.Account ?? source['From Account'], transaction.account, normalizeAccount);
    compare('transfer destination', Object.hasOwn(source, 'Transfer To Account ID') ? source['Transfer To Account ID'] : source.transferToAccount ?? source['To Account'], transaction.transferToAccount, normalizeAccount);
    compare('date', source.date ?? source.Date, transaction.date);
    compare('createdAt', source.createdAt ?? source['Created At'], transaction.createdAt, normalizeTimestamp);
    for (const field of Object.keys(source)) {
      if (!recognizedFields.has(field)) changes.push({ field, from: source[field], to: '(ignored)' });
    }
    return {
      rowNumber: index + 1,
      original,
      transaction,
      status: changes.length ? 'modified' : 'unchanged',
      changes,
      errors: result.errors,
    };
  });
}

/** Read the settings represented by Sprout's Balance Overview and Accounts sheets. */
export function parseExcelRestoreSettings(balanceRows: unknown[], accountRows: unknown[]): ResolvedRestoreSettings {
  const settings: Record<string, unknown> = {};
  const balanceRow = balanceRows.find((value) => value && typeof value === 'object'
    && (value as Record<string, unknown>).Metric === 'Base Starting Balance') as Record<string, unknown> | undefined;
  if (balanceRow) settings.initialBalance = balanceRow.Amount;

  const accountIds: Record<string, keyof AccountOpeningBalances> = {
    Cash: 'cash', 'UPI / GPay': 'upi', 'Bank Account': 'bank',
  };
  const openings: Partial<AccountOpeningBalances> = {};
  let trackingValue: unknown;
  let hasTrackingValue = false;
  const trackingErrors: string[] = [];
  for (const value of accountRows) {
    if (!value || typeof value !== 'object') continue;
    const row = value as Record<string, unknown>;
    const accountId = accountIds[String(row.Account ?? '')];
    if (!accountId) continue;
    openings[accountId] = row['Opening Balance'] as number;

    if (row['Tracking Started At'] !== undefined) {
      const rawTracking = row['Tracking Started At'];
      let parsedTracking: number | null;
      if (rawTracking === null || rawTracking === '' || rawTracking === 'Not set') {
        parsedTracking = null;
      } else if (typeof rawTracking === 'number' && Number.isSafeInteger(rawTracking)) {
        parsedTracking = rawTracking;
      } else if (typeof rawTracking === 'string') {
        const timestamp = Date.parse(rawTracking);
        parsedTracking = Number.isSafeInteger(timestamp) ? timestamp : NaN;
      } else {
        parsedTracking = NaN;
      }
      if (hasTrackingValue && !Object.is(trackingValue, parsedTracking)) {
        trackingErrors.push('Account rows contain conflicting tracking start dates.');
      } else {
        trackingValue = parsedTracking;
        hasTrackingValue = true;
      }
    }
  }
  if (Object.keys(openings).length > 0) settings.accountOpeningBalances = openings;
  if (hasTrackingValue) settings.accountTrackingStartedAt = trackingValue;

  const resolved = resolveRestoreSettings(settings);
  return { ...resolved, errors: [...resolved.errors, ...trackingErrors] };
}

export function findDuplicateTransactionIds(transactions: Transaction[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const transaction of transactions) {
    if (seen.has(transaction.id)) duplicates.add(transaction.id);
    seen.add(transaction.id);
  }
  return [...duplicates];
}
