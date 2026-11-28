import type { Transaction } from '../types/finance';

export interface SproutBackupJSON {
  app: 'Sprout';
  backupVersion: number;
  createdAt: string;
  data: {
    transactions: Transaction[];
    initialBalance: number;
    settings: {
      currency: string;
    };
  };
}

/**
 * Generates and downloads a multi-sheet Excel file adhering to Phase 3 requirements:
 * Sheet 1 — Transactions (numeric amounts, formatted dates)
 * Sheet 2 — Monthly Summary
 * Sheet 3 — Category Summary
 * Sheet 4 — Payment Methods
 * Sheet 5 — Balance History
 */
export function exportToExcel(
  transactions: Transaction[],
  initialBalance: number,
  availableBalance: number
): void {
  void import('xlsx').then((XLSX) => {
  const wb = XLSX.utils.book_new();

  // 1. Transactions Sheet
  const txRows = transactions.map((t) => ({
    'Transaction ID': t.id,
    Date: t.date,
    Type: t.type === 'expense' ? 'Expense' : 'Income',
    Description: t.description || t.category,
    Category: t.category,
    Amount: t.amount, // Numeric value, not string
    'Payment Method': t.paymentMethod,
    'Created At': new Date(t.createdAt).toISOString(),
  }));
  const wsTransactions = XLSX.utils.json_to_sheet(txRows);
  XLSX.utils.book_append_sheet(wb, wsTransactions, 'Transactions');

  // 2. Monthly Summary Sheet
  const monthsMap: {
    [m: string]: { income: number; expenses: number; count: number };
  } = {};

  transactions.forEach((t) => {
    const monthKey = t.date.substring(0, 7); // 'YYYY-MM'
    if (!monthsMap[monthKey]) {
      monthsMap[monthKey] = { income: 0, expenses: 0, count: 0 };
    }
    if (t.type === 'income') {
      monthsMap[monthKey].income += t.amount;
    } else {
      monthsMap[monthKey].expenses += t.amount;
    }
    monthsMap[monthKey].count += 1;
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
      Notes: 'Initial + All Income - All Expenses',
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

  const todayStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `Sprout_Financial_Journal_${todayStr}.xlsx`);
  });
}

/**
 * Export full JSON data for 100% complete restoration
 */
export function exportToJSON(transactions: Transaction[], initialBalance: number): void {
  const backup: SproutBackupJSON = {
    app: 'Sprout',
    backupVersion: 1,
    createdAt: new Date().toISOString(),
    data: {
      transactions,
      initialBalance,
      settings: {
        currency: 'INR',
      },
    },
  };

  const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(backup, null, 2))}`;
  const downloadAnchor = document.createElement('a');
  const todayStr = new Date().toISOString().split('T')[0];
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

  const validCategories = new Set([
    'Food & Drinks',
    'Travel',
    'Shopping',
    'Entertainment',
    'Friends & Social',
    'Personal',
    'Bills',
    'Health',
    'Education',
    'Other',
  ]);
  const validPaymentMethods = new Set(['UPI', 'Cash', 'Card', 'Bank Transfer']);

  rawItems.forEach((item, index) => {
    const rowNum = index + 1;
    if (!item || typeof item !== 'object') {
      errors.push(`Row ${rowNum}: Invalid record structure`);
      return;
    }

    const amount = Number(item.amount || item.Amount);
    if (isNaN(amount) || amount <= 0) {
      errors.push(`Row ${rowNum}: Invalid or zero amount`);
      return;
    }

    const rawType = String(item.type || item.Type || '').toLowerCase();
    const type = rawType.includes('income') ? 'income' : 'expense';

    let category = item.category || item.Category || 'Other';
    if (!validCategories.has(category)) {
      category = 'Other';
    }

    let paymentMethod = item.paymentMethod || item['Payment Method'] || 'UPI';
    if (!validPaymentMethods.has(paymentMethod)) {
      paymentMethod = 'UPI';
    }

    let date = item.date || item.Date;
    if (!date || typeof date !== 'string' || !date.includes('-')) {
      date = new Date().toISOString().split('T')[0];
    }

    const description = String(item.description || item.Description || category).trim();
    const id = item.id || item['Transaction ID'] || `restored-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const createdAt = typeof item.createdAt === 'number' ? item.createdAt : Date.now();

    valid.push({
      id,
      amount,
      type,
      category,
      description,
      paymentMethod,
      date,
      createdAt,
    });
  });

  return { valid, errors };
}
