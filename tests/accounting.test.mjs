import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after } from 'node:test';
import { createServer } from 'vite';
import { calculateAccountBalances, sumAccountBalances } from '../src/utils/accounting.ts';
import { EMPTY_ACCOUNT_OPENINGS } from '../src/utils/accounting.ts';
import { CATEGORIES, INCOME_CATEGORIES } from '../src/constants/finance.ts';
import { buildReplaceConfirmation, acquireRestoreLock } from '../src/utils/restoreSafety.ts';

const vite = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
const { validateImportedTransactions, inspectImportedTransactions, findDuplicateTransactionIds, resolveRestoreSettings, parseExcelRestoreSettings, createExcelWorkbook, createBackupJSON } = await vite.ssrLoadModule('/src/utils/backupService.ts');
const { addDaysToDateKey, filterTransactionsByDateRange, formatLocalDateKey, getTransactionDateKey, getTransactionTimeInput, withDateAndTime } = await vite.ssrLoadModule('/src/utils/dateUtils.ts');
const { validateMoneyInput } = await vite.ssrLoadModule('/src/utils/moneyValidation.ts');
const { parseBackupFile } = await vite.ssrLoadModule('/src/utils/backupImport.ts');
const { getSimpleModeInitialBalance } = await vite.ssrLoadModule('/src/utils/balanceEntry.ts');
after(() => vite.close());

const makeTransaction = (id, type, amount, account, extra = {}) => ({
  id,
  amount,
  type,
  account,
  category: type === 'income' ? 'Salary' : 'Food & Dining',
  description: id,
  paymentMethod: account === 'cash' ? 'Cash' : account === 'bank' ? 'Bank Account' : 'UPI / GPay',
  date: '2026-01-01',
  createdAt: extra.createdAt ?? 2_000,
  ...extra,
});

test('expense and income category lists stay distinct and complete', () => {
  assert.deepEqual(CATEGORIES.map(({ label }) => label), [
    'Food & Dining', 'Transport', 'Shopping', 'Bills & Utilities', 'Entertainment', 'Health', 'Education', 'Personal', 'Other',
  ]);
  assert.deepEqual(INCOME_CATEGORIES.map(({ label }) => label), [
    'Salary', 'Freelance', 'Business', 'Family', 'Gifts', 'Investments', 'Refunds', 'Other',
  ]);
});

test('expenses debit each account and incomes credit each account', () => {
  const transactions = [
    makeTransaction('cash-expense', 'expense', 250, 'cash'),
    makeTransaction('upi-expense', 'expense', 250, 'upi'),
    makeTransaction('bank-expense', 'expense', 250, 'bank'),
    makeTransaction('cash-income', 'income', 5_000, 'cash'),
    makeTransaction('upi-income', 'income', 5_000, 'upi'),
    makeTransaction('bank-income', 'income', 5_000, 'bank'),
  ];
  assert.deepEqual(calculateAccountBalances(transactions, EMPTY_ACCOUNT_OPENINGS), { cash: 4_750, upi: 4_750, bank: 4_750 });
  assert.equal(sumAccountBalances(calculateAccountBalances(transactions, EMPTY_ACCOUNT_OPENINGS)), 14_250);
});

test('transfers move value between accounts without changing the total', () => {
  const transaction = makeTransaction('transfer', 'transfer', 2_000, 'bank', { transferToAccount: 'cash' });
  const result = calculateAccountBalances([transaction], { cash: 100, upi: 200, bank: 5_000 });
  assert.deepEqual(result, { cash: 2_100, upi: 200, bank: 3_000 });
  assert.equal(sumAccountBalances(result), 5_300);
});

test('unassigned history is preserved outside account balances; tracking starts at opening-balance setup', () => {
  const transactions = [
    makeTransaction('old-history', 'expense', 900, undefined, { createdAt: 1_000 }),
    makeTransaction('before-opening', 'income', 700, 'upi', { createdAt: 1_500 }),
    makeTransaction('after-opening', 'expense', 100, 'upi', { createdAt: 2_500 }),
  ];
  assert.deepEqual(calculateAccountBalances(transactions, { cash: 1_000, upi: 2_000, bank: 3_000 }, 2_000), {
    cash: 1_000, upi: 1_900, bank: 3_000,
  });
});

test('editing and deleting use the same balance calculation without database access', () => {
  const original = makeTransaction('editable', 'expense', 500, 'cash');
  const edited = { ...original, amount: 350 };
  assert.equal(calculateAccountBalances([edited], { cash: 1_000, upi: 0, bank: 0 }).cash, 650);
  assert.equal(calculateAccountBalances([], { cash: 1_000, upi: 0, bank: 0 }).cash, 1_000);
});

test('older backup rows remain intact and unassigned; income categories and accounts import safely', () => {
  const old = {
    id: 'legacy-keep-id', amount: 123.45, type: 'Expense', category: 'Food & Drinks',
    description: '  old note  ', paymentMethod: 'Card', date: '2025-10-03', createdAt: 1_700,
  };
  const income = {
    id: 'income-id', amount: 5_000, type: 'Income', category: 'Freelance',
    description: 'Client payment', paymentMethod: 'Bank Account', Account: 'Bank Account', date: '2026-01-02', createdAt: 1_800,
  };
  const transfer = {
    id: 'transfer-id', amount: 2_000, type: 'Transfer', category: 'Other',
    description: 'Move funds', paymentMethod: 'Bank Account', Account: 'Bank Account', 'To Account': 'Cash', date: '2026-01-03', createdAt: 1_900,
  };
  const { valid, errors } = validateImportedTransactions([old, income, transfer]);
  assert.equal(errors.length, 0);
  assert.equal(valid[0].id, old.id);
  assert.equal(valid[0].amount, old.amount);
  assert.equal(valid[0].date, old.date);
  assert.equal(valid[0].category, old.category);
  assert.equal(valid[0].description, old.description);
  assert.equal(valid[0].paymentMethod, old.paymentMethod);
  assert.equal(valid[0].account, undefined);
  assert.equal(valid[1].category, 'Freelance');
  assert.equal(valid[1].account, 'bank');
  assert.equal(valid[2].type, 'transfer');
  assert.equal(valid[2].account, 'bank');
  assert.equal(valid[2].transferToAccount, 'cash');
});

test('import rejects a category from the opposite transaction type', () => {
  const { valid } = validateImportedTransactions([{
    id: 'wrong-category', amount: 100, type: 'Expense', category: 'Salary',
    description: 'entry', paymentMethod: 'Cash', date: '2026-01-04', createdAt: 2_000,
  }]);
  assert.equal(valid[0].category, 'Other');
});

test('JSON backups retain accounts, opening balances, and transfers while remaining additive', () => {
  const transfer = makeTransaction('backup-transfer', 'transfer', 200, 'bank', { transferToAccount: 'cash' });
  const openings = { cash: 1_000, upi: 2_000, bank: 3_000 };
  const snapshot = createBackupJSON([transfer], 600, openings, 1_000, { cash: 1_200, upi: 2_000, bank: 2_800 });
  assert.equal(snapshot.data.transactions[0].transferToAccount, 'cash');
  assert.deepEqual(snapshot.data.accountOpeningBalances, openings);
  assert.deepEqual(snapshot.data.accountBalances, { cash: 1_200, upi: 2_000, bank: 2_800 });
  assert.equal(snapshot.data.initialBalance, 600);
});

test('new JSON backups identify their signed-in source account', () => {
  const backup = createBackupJSON([], 0, undefined, null, undefined, { userId: 'user-a', email: 'a@example.test' });
  assert.deepEqual(backup.sourceAccount, { userId: 'user-a', email: 'a@example.test' });
});

test('import preview marks unchanged, modified, and rejected source rows instead of hiding them', () => {
  const unchanged = makeTransaction('same', 'expense', 5, 'cash');
  const modified = { id: 'changed', amount: '12.50', type: 'Expense', category: 'Other', description: 'x', paymentMethod: 'Cash', date: '2026-01-01', createdAt: 2_000 };
  const rejected = { id: 'bad', amount: 0, type: 'Expense', category: 'Other', description: 'x', paymentMethod: 'Cash', date: '2026-01-01', createdAt: 2_000 };
  const review = inspectImportedTransactions([unchanged, modified, rejected]);
  assert.equal(review[0].status, 'unchanged');
  assert.equal(review[1].status, 'modified');
  assert.ok(review[1].changes.some((change) => change.field === 'amount'));
  assert.equal(review[2].status, 'rejected');
  assert.equal(review[2].original, rejected);
});

test('duplicate IDs in the imported file are detected', () => {
  assert.deepEqual(findDuplicateTransactionIds([makeTransaction('same', 'expense', 1, 'cash'), makeTransaction('same', 'income', 2, 'bank')]), ['same']);
});

test('missing replacement settings explicitly reset balances and tracking', () => {
  const settings = resolveRestoreSettings({});
  assert.equal(settings.initialBalance, 0);
  assert.deepEqual(settings.accountOpeningBalances, { cash: 0, upi: 0, bank: 0 });
  assert.equal(settings.accountTrackingStartedAt, null);
  assert.equal(settings.defaultsApplied.length, 3);
  assert.deepEqual(settings.errors, []);
});

test('malformed replacement settings block replacement', () => {
  const settings = resolveRestoreSettings({ initialBalance: '10', accountOpeningBalances: { cash: 1 }, accountTrackingStartedAt: -1 });
  assert.equal(settings.errors.length, 3);
});

test('replacement confirmation names the destination account and missing-setting resets', () => {
  const message = buildReplaceConfirmation('a@example.test (user ID user-a)', 2, 0, { cash: 0, upi: 0, bank: 0 }, null, ['Initial balance → ₹0']);
  assert.match(message, /a@example\.test \(user ID user-a\)/);
  assert.match(message, /Initial balance → ₹0/);
  assert.match(message, /Only this signed-in account will be affected/);
});

test('restore lock prevents concurrent and repeated submissions', () => {
  const lock = { current: false };
  assert.equal(acquireRestoreLock(lock), true);
  assert.equal(acquireRestoreLock(lock), false);
  lock.current = false;
  assert.equal(acquireRestoreLock(lock), true);
});

test('restore UI confirms the destination account and disables both actions while working', async () => {
  const source = await readFile(new URL('../src/components/BackupCenterModal.tsx', import.meta.url), 'utf8');
  assert.match(source, /window\.confirm\(confirmation\)/);
  assert.match(source, /acquireRestoreLock\(restoreInFlight\)/);
  assert.match(source, /Merge imports transactions only and keeps your current settings/);
  const mergeStart = source.indexOf("executeRestore\('merge'\)");
  const replaceStart = source.indexOf('onClick={confirmReplace}');
  assert.ok(mergeStart >= 0 && replaceStart > mergeStart);
  assert.match(source.slice(mergeStart, replaceStart), /disabled=\{isWorking/);
  assert.match(source.slice(replaceStart, source.indexOf('Replace All Data', replaceStart)), /disabled=\{isWorking/);
});

test('Excel workbook separates expense and income summaries and carries transfer/account data', async () => {
  const entries = [
    makeTransaction('expense-cash', 'expense', 250, 'cash'),
    makeTransaction('income-bank', 'income', 5_000, 'bank', { category: 'Freelance' }),
    makeTransaction('move', 'transfer', 1_000, 'bank', { transferToAccount: 'cash' }),
  ];
  const workbook = await createExcelWorkbook(entries, 0, 4_000, { cash: 500, upi: 0, bank: 4_500 }, 1_000, { cash: 1_250, upi: 0, bank: 8_500 });
  const XLSX = await import('xlsx');
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets.Transactions);
  assert.equal(rows.find((row) => row['Transaction ID'] === 'move').Type, 'Transfer');
  assert.equal(rows.find((row) => row['Transaction ID'] === 'move')['To Account'], 'Cash');
  assert.equal(rows.find((row) => row['Transaction ID'] === 'expense-cash').Account, 'Cash');
  assert.ok(workbook.Sheets['Category Summary']);
  assert.ok(workbook.Sheets['Income Sources']);
  const accounts = XLSX.utils.sheet_to_json(workbook.Sheets.Accounts);
  assert.equal(accounts.find((row) => row.Account === 'Total')['Current Balance'], 9_750);
});

test('Excel export to import round-trip preserves transactions and replacement settings', async () => {
  const unassignedHistory = makeTransaction('unassigned-history', 'expense', 10.5, undefined, {
    category: 'Other', description: '', date: '2020-06-15', createdAt: 1_592_179_200_123,
  });
  delete unassignedHistory.account;
  const entries = [
    makeTransaction('income-bank', 'income', 5_000.75, 'bank', {
      category: 'Freelance', description: 'Consulting', paymentMethod: 'Bank Account',
      date: '2024-03-05T14:22:31.456Z', createdAt: 1_709_652_151_234,
    }),
    makeTransaction('expense-cash', 'expense', 123.45, 'cash', {
      category: 'Food & Drinks', description: '  lunch  ', date: '2023-12-31', createdAt: 1_704_000_000_987,
    }),
    makeTransaction('transfer-bank-cash', 'transfer', 250.25, 'bank', {
      category: 'Other', transferToAccount: 'cash', description: 'Move funds',
      date: '2024-01-01T00:00:00.000Z', createdAt: 1_704_067_200_000,
    }),
    unassignedHistory,
    makeTransaction('explicit-unassigned', 'expense', 20, 'unassigned', {
      category: 'Bills', description: 'old utility', date: '2020-06-16', createdAt: 1_592_265_600_456,
    }),
  ];
  const openings = { cash: 1_000.25, upi: 2_000.5, bank: 3_000.75 };
  const trackingStartedAt = 1_704_067_200_987;
  const workbook = await createExcelWorkbook(entries, 750.65, 5_000, openings, trackingStartedAt, { cash: 1_123.7, upi: 2_000.5, bank: 2_876.8 });
  const XLSX = await import('xlsx');
  const transactionRows = XLSX.utils.sheet_to_json(workbook.Sheets.Transactions);
  const reviews = inspectImportedTransactions(transactionRows);

  assert.deepEqual(reviews.map((review) => review.status), entries.map(() => 'unchanged'));
  assert.deepEqual(reviews.map((review) => review.transaction), entries);
  assert.equal(transactionRows[0]['Created At'], new Date(entries[0].createdAt).toISOString());
  assert.equal(transactionRows[0]['Account ID'], 'bank');
  assert.equal(transactionRows[2]['Transfer To Account ID'], 'cash');
  assert.equal(transactionRows[3]['Account ID'], '');
  assert.equal(transactionRows[4]['Account ID'], 'unassigned');

  const settings = parseExcelRestoreSettings(
    XLSX.utils.sheet_to_json(workbook.Sheets['Balance Overview']),
    XLSX.utils.sheet_to_json(workbook.Sheets.Accounts),
  );
  assert.equal(settings.initialBalance, 750.65);
  assert.deepEqual(settings.accountOpeningBalances, openings);
  assert.equal(settings.accountTrackingStartedAt, trackingStartedAt);
  assert.deepEqual(settings.errors, []);
});

test('invalid Excel Created At values are rejected and shown instead of replaced with the current time', () => {
  const review = inspectImportedTransactions([{
    'Transaction ID': 'bad-created-at', Amount: 20, Type: 'Expense', Category: 'Other',
    Description: 'Historical row', 'Payment Method': 'Cash', Account: 'Cash',
    Date: '2020-01-01', 'Created At': 'not a timestamp',
  }]);
  assert.equal(review[0].status, 'rejected');
  assert.match(review[0].errors.join(' '), /Created At must be a valid/);
});

test('Excel settings parser flags missing or invalid balance-sheet values for preview', () => {
  const missing = parseExcelRestoreSettings([], []);
  assert.equal(missing.initialBalance, 0);
  assert.ok(missing.defaultsApplied.includes('Initial balance → ₹0'));
  const invalid = parseExcelRestoreSettings([{ Metric: 'Base Starting Balance', Amount: 'unknown' }], []);
  assert.ok(invalid.errors.some((error) => /Initial balance/.test(error)));
});

test('local date keys and inclusive ranges handle date-only and timestamp transactions consistently', () => {
  const transactions = [
    { id: 'before', date: '2024-03-09T23:59:00', amount: 1 },
    { id: 'start', date: '2024-03-10', amount: 2 },
    { id: 'end', date: '2024-03-11T23:59:59', amount: 3 },
    { id: 'after', date: '2024-03-12T00:00:00', amount: 4 },
  ];
  assert.deepEqual(filterTransactionsByDateRange(transactions, '2024-03-10', '2024-03-11').map(({ id }) => id), ['start', 'end']);
  assert.equal(getTransactionDateKey('2024-03-11T23:59:59.123Z'), '2024-03-11');
  assert.equal(addDaysToDateKey('2024-03-10', 1), '2024-03-11');
  assert.equal(formatLocalDateKey(new Date(2024, 2, 10, 0, 15)), '2024-03-10');
});

test('transaction wall time round-trips without replacing the record creation timestamp', () => {
  const originalDate = '2021-07-04T09:37:45';
  const originalCreatedAt = 1_720_000_123_456;
  const inputTime = getTransactionTimeInput(originalDate, originalCreatedAt);
  assert.equal(inputTime, '09:37');
  assert.equal(withDateAndTime('2021-07-04', inputTime), '2021-07-04T09:37:00');
  const offsetDate = '2021-07-04T09:37:00+05:30';
  assert.match(getTransactionTimeInput(offsetDate, originalCreatedAt), /^\d{2}:\d{2}$/);
  assert.equal(originalCreatedAt, 1_720_000_123_456);
});

test('transaction amount validation rejects precision beyond paise without rounding', () => {
  assert.equal(validateMoneyInput('12').value, 12);
  assert.equal(validateMoneyInput('12.3').value, 12.3);
  assert.equal(validateMoneyInput('12.30').value, 12.3);
  assert.equal(validateMoneyInput('12.301').value, null);
  assert.equal(validateMoneyInput('0').value, null);
});

test('JSON and Excel exports preserve persisted balance adjustment records', async () => {
  const adjustment = { id: 'adjustment-1', source_id: null, amount: -12.5, reason: 'Correction', effective_at_ms: 1_700_000_000_000 };
  const json = createBackupJSON([], 25, undefined, null, undefined, undefined, [adjustment]);
  assert.deepEqual(json.data.balanceAdjustments, [adjustment]);

  const workbook = await createExcelWorkbook([], 25, 25, undefined, null, undefined, [adjustment]);
  const XLSX = await import('xlsx');
  assert.deepEqual(XLSX.utils.sheet_to_json(workbook.Sheets['Balance Adjustments']), [{
    'Adjustment ID': 'adjustment-1', 'Source ID': null, Amount: -12.5,
    Reason: 'Correction', 'Effective At (ms)': 1_700_000_000_000,
  }]);
});

test('backup preview explicitly warns that adjustment records are exported but not imported', async () => {
  const source = await readFile(new URL('../src/components/BackupCenterModal.tsx', import.meta.url), 'utf8');
  assert.match(source, /does not import them; replacement will leave current cloud adjustments unchanged/);
  assert.match(source, /balanceAdjustmentCount/);
});

test('export status is recorded only after Excel generation and download initiation resolve', async () => {
  const service = await readFile(new URL('../src/utils/backupService.ts', import.meta.url), 'utf8');
  const modal = await readFile(new URL('../src/components/BackupCenterModal.tsx', import.meta.url), 'utf8');
  assert.match(service, /export async function exportToExcel/);
  assert.match(modal, /await exportToExcel\(/);
  assert.ok(modal.indexOf('await exportToExcel(') < modal.indexOf('await onRecordBackup(dateFormatted)', modal.indexOf('await exportToExcel(')));
});

test('transaction editor saves selected wall time and preserves the original timestamp when unchanged', async () => {
  const source = await readFile(new URL('../src/components/TransactionModal.tsx', import.meta.url), 'utf8');
  assert.match(source, /originalDateTime\.current\.raw/);
  assert.match(source, /withDateAndTime\(date \|\| getTodayDateString\(\), time\)/);
  assert.match(source, /validateMoneyInput\(amount\)/);
  assert.doesNotMatch(source, /Math\.round\(parsedAmount/);
});

test('failed transaction deletion restores the row and prevents repeated clicks while pending', async () => {
  const item = await readFile(new URL('../src/components/TransactionItem.tsx', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(item, /if \(isDeleting\) return/);
  assert.match(item, /catch \{\s*setIsDeleting\(false\)/);
  assert.match(item, /disabled=\{isDeleting\}/);
  assert.match(app, /await deleteTransaction\(id\)/);
  assert.match(app, /throw error/);
});

test('simple and detailed balance modes expose persistence and precision validation', async () => {
  const panel = await readFile(new URL('../src/components/FinancialOverviewPanel.tsx', import.meta.url), 'utf8');
  assert.match(panel, /onSaveSimpleModeBalance\(parsedBase\.value\)/);
  assert.match(panel, /aria-label="Balance entry mode"/);
  assert.match(panel, /Total available/);
  assert.match(panel, /New total:/);
  assert.match(panel, /validateMoneyInput\(value, true\)/);
});

test('actual Excel export bytes pass through File.arrayBuffer and reach the import preview', async () => {
  const XLSX = await import('xlsx');
  const transaction = makeTransaction('browser-xlsx', 'expense', 42.5, 'cash', {
    date: '2024-02-03T10:15:00', createdAt: 1_707_000_000_000,
  });
  const workbook = await createExcelWorkbook([transaction], 100, 142.5, { cash: 100, upi: 0, bank: 0 }, null);
  const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
  const file = new File([bytes], 'Sprout_Financial_Journal.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const preview = await parseBackupFile(file, []);
  assert.equal(preview.sourceName, file.name);
  assert.deepEqual(preview.txs, [transaction]);
  assert.equal(preview.initialBalance, 100);
  assert.deepEqual(preview.settingsErrors, []);
});

test('simple balance entry derives a cents-precise starting amount while transfers remain neutral', () => {
  const transactions = [
    makeTransaction('simple-income', 'income', 10.01, 'bank'),
    makeTransaction('simple-expense', 'expense', 2.5, 'cash'),
    makeTransaction('simple-transfer', 'transfer', 3.33, 'cash', { transferToAccount: 'upi' }),
  ];
  assert.equal(getSimpleModeInitialBalance(100, transactions), 92.49);
});

test('shared modal scroll lock and profile entry points are wired to major overlays', async () => {
  const files = [
    '../src/components/TransactionModal.tsx',
    '../src/components/AddTransactionModal.tsx',
    '../src/components/BackupCenterModal.tsx',
    '../src/components/OnboardingModal.tsx',
    '../src/components/MoneyGarden.tsx',
  ];
  for (const file of files) {
    const source = await readFile(new URL(file, import.meta.url), 'utf8');
    assert.match(source, /useModalScrollLock\(/, `${file} should use the shared page scroll lock`);
  }
  const styles = await readFile(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.match(styles, /scrollbar-gutter: stable/);
  assert.match(styles, /overscroll-behavior: contain/);
  const navigation = await readFile(new URL('../src/components/Navigation.tsx', import.meta.url), 'utf8');
  assert.match(navigation, /aria-label="Open profile menu"/);
  assert.match(navigation, /Financial settings/);
  assert.match(navigation, /Data & Backup/);
  assert.match(navigation, /Sign out/);
});

test('actual JSON backup files, including a UTF-8 BOM, reach the import preview', async () => {
  const transaction = makeTransaction('browser-json', 'income', 150, 'bank', { category: 'Salary' });
  const backup = createBackupJSON([transaction], 25);
  const file = new File([`\uFEFF${JSON.stringify(backup)}`], 'sprout-backup.json', { type: 'application/json' });
  const preview = await parseBackupFile(file, []);
  assert.deepEqual(preview.txs, [transaction]);
  assert.equal(preview.initialBalance, 25);
});

test('actual CSV bytes reach the import preview and malformed files get actionable errors', async () => {
  const csv = [
    'Transaction ID,Date,Type,Description,Category,Amount,Payment Method,Account,Created At',
    'csv-transaction,2025-01-02T09:30:00,Expense,Coffee,Food & Dining,12.50,Cash,Cash,2025-01-02T10:00:00.000Z',
  ].join('\r\n');
  const file = new File([csv], 'transactions.csv', { type: 'text/csv' });
  const preview = await parseBackupFile(file, []);
  assert.equal(preview.txs.length, 1);
  assert.equal(preview.txs[0].id, 'csv-transaction');
  assert.equal(preview.txs[0].date, '2025-01-02T09:30:00');

  await assert.rejects(() => parseBackupFile(new File(['{broken'], 'bad.json'), []), /Could not parse the JSON file/);
  await assert.rejects(() => parseBackupFile(new File(['not a workbook'], 'bad.xlsx'), []), /Could not read Excel file/);
  await assert.rejects(() => parseBackupFile(new File(['x'], 'notes.txt'), []), /Unsupported file type/);
});

test('file selection uses the tested parser and renders specific errors in the import panel', async () => {
  const source = await readFile(new URL('../src/components/BackupCenterModal.tsx', import.meta.url), 'utf8');
  assert.match(source, /parseBackupFile\(file, transactions\)/);
  assert.match(source, /setImportError\(err instanceof Error \? err\.message/);
  assert.match(source, /if \(fileInputRef\.current\) fileInputRef\.current\.value = ''/);
});
