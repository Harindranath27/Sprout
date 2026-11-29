import type { AccountOpeningBalances, Transaction } from '../types/finance';
import {
  findDuplicateTransactionIds,
  inspectImportedTransactions,
  parseExcelRestoreSettings,
  resolveRestoreSettings,
  type ImportedRecordReview,
  type SproutBackupJSON,
} from './backupService';

export interface ParsedBackupPreview {
  txs: Transaction[];
  initialBalance: number;
  accountOpeningBalances: AccountOpeningBalances;
  accountTrackingStartedAt: number | null;
  settingsDefaults: string[];
  settingsErrors: string[];
  sourceName: string;
  duplicateCount: number;
  duplicateIdsInFile: string[];
  recordReviews: ImportedRecordReview[];
  sourceAccount?: SproutBackupJSON['sourceAccount'];
  balanceAdjustmentCount: number;
}

type BackupFileKind = 'json' | 'xlsx' | 'xls' | 'csv';

function detectBackupFileKind(file: File): BackupFileKind {
  const fileName = file.name.trim().toLowerCase();
  const mime = file.type.toLowerCase().split(';')[0].trim();
  if (fileName.endsWith('.json') || mime === 'application/json') return 'json';
  if (fileName.endsWith('.csv') || mime === 'text/csv' || mime === 'application/csv') return 'csv';
  if (fileName.endsWith('.xlsx')) return 'xlsx';
  if (fileName.endsWith('.xls')) return 'xls';
  if (mime.includes('spreadsheet') || mime.includes('excel') || mime.includes('ms-excel')) return 'xlsx';
  throw new Error('Unsupported file type. Choose a Sprout .json backup, .xlsx/.xls workbook, or .csv file.');
}

function hasSignature(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

async function readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  if (typeof FileReader === 'undefined') throw new Error('This browser cannot read the selected file.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('The browser could not read the selected file.'));
    reader.onload = () => reader.result instanceof ArrayBuffer
      ? resolve(reader.result)
      : reject(new Error('The browser returned an invalid file result.'));
    reader.readAsArrayBuffer(file);
  });
}

function makePreview(
  file: File,
  rawTransactions: unknown[],
  settings: ReturnType<typeof resolveRestoreSettings>,
  existingTransactions: Transaction[],
  options: { sourceAccount?: SproutBackupJSON['sourceAccount']; balanceAdjustmentCount?: number } = {},
): ParsedBackupPreview {
  const recordReviews = inspectImportedTransactions(rawTransactions);
  const txs = recordReviews.flatMap((item) => item.transaction ? [item.transaction] : []);
  const existingIds = new Set(existingTransactions.map((transaction) => transaction.id));
  return {
    txs,
    initialBalance: settings.initialBalance,
    accountOpeningBalances: settings.accountOpeningBalances,
    accountTrackingStartedAt: settings.accountTrackingStartedAt,
    settingsDefaults: settings.defaultsApplied,
    settingsErrors: settings.errors,
    sourceName: file.name,
    duplicateCount: txs.filter((transaction) => existingIds.has(transaction.id)).length,
    duplicateIdsInFile: findDuplicateTransactionIds(txs),
    recordReviews,
    ...(options.sourceAccount ? { sourceAccount: options.sourceAccount } : {}),
    balanceAdjustmentCount: options.balanceAdjustmentCount ?? 0,
  };
}

export async function parseBackupFile(file: File, existingTransactions: Transaction[]): Promise<ParsedBackupPreview> {
  if (file.size === 0) throw new Error('The selected file is empty. Choose a non-empty backup file.');
  const kind = detectBackupFileKind(file);

  if (kind === 'json') {
    let json: unknown;
    try {
      const text = await file.text();
      json = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch (error) {
      throw new Error(`Could not parse the JSON file: ${error instanceof Error ? error.message : 'invalid JSON'}`);
    }
    if (!json || typeof json !== 'object' || !('data' in json)
      || !json.data || typeof json.data !== 'object'
      || !('transactions' in json.data) || !Array.isArray(json.data.transactions)) {
      throw new Error('This JSON file is not a Sprout backup: data.transactions is missing.');
    }
    const backup = json as SproutBackupJSON;
    const settings = resolveRestoreSettings(backup.data as unknown as Record<string, unknown>);
    return makePreview(file, backup.data.transactions, settings, existingTransactions, {
      sourceAccount: backup.sourceAccount,
      balanceAdjustmentCount: Array.isArray(backup.data.balanceAdjustments) ? backup.data.balanceAdjustments.length : 0,
    });
  }

  let XLSX: typeof import('xlsx');
  let workbook: import('xlsx').WorkBook;
  try {
    XLSX = await import('xlsx');
    const bytes = new Uint8Array(await readAsArrayBuffer(file));
    if (kind === 'xlsx' && !hasSignature(bytes, [0x50, 0x4b, 0x03, 0x04])) {
      throw new Error('The file does not contain a valid .xlsx workbook signature.');
    }
    if (kind === 'xls' && !hasSignature(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
      throw new Error('The file does not contain a valid .xls workbook signature.');
    }
    // Explicit array input makes the browser byte representation unambiguous for XLSX and CSV.
    workbook = XLSX.read(bytes, { type: 'array' });
  } catch (error) {
    const description = error instanceof Error ? error.message : 'the spreadsheet parser rejected the file';
    throw new Error(`Could not read ${kind === 'csv' ? 'CSV' : 'Excel'} file: ${description}`);
  }

  if (!workbook.SheetNames.length) throw new Error('The workbook contains no readable sheets.');
  const transactionSheetName = workbook.SheetNames.includes('Transactions')
    ? 'Transactions'
    : workbook.SheetNames[0];
  const transactionSheet = workbook.Sheets[transactionSheetName];
  if (!transactionSheet) throw new Error(`The workbook sheet “${transactionSheetName}” could not be read.`);

  let rawTransactions: unknown[];
  try {
    rawTransactions = XLSX.utils.sheet_to_json(transactionSheet);
  } catch (error) {
    throw new Error(`Could not read transaction rows from “${transactionSheetName}”: ${error instanceof Error ? error.message : 'invalid sheet'}`);
  }

  const balanceRows = workbook.Sheets['Balance Overview']
    ? XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets['Balance Overview'])
    : [];
  const accountRows = workbook.Sheets.Accounts
    ? XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets.Accounts)
    : [];
  const settings = parseExcelRestoreSettings(balanceRows, accountRows);
  const balanceAdjustmentCount = workbook.Sheets['Balance Adjustments']
    ? XLSX.utils.sheet_to_json(workbook.Sheets['Balance Adjustments']).length
    : 0;
  return makePreview(file, rawTransactions, settings, existingTransactions, { balanceAdjustmentCount });
}
