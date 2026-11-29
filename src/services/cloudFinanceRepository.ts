import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { AccountOpeningBalances, Category, PaymentMethod, Transaction, TransactionType } from '../types/finance';
import { EMPTY_ACCOUNT_OPENINGS, isTrackedAccount } from '../utils/accounting';

type TableName = 'profiles' | 'transactions' | 'account_opening_balances' | 'financial_settings' | 'balance_adjustments' | 'user_preferences';

export interface CloudBalanceAdjustment {
  id: string;
  source_id: string | null;
  amount: number;
  reason: string;
  effective_at_ms: number;
}

export interface CloudFinanceSnapshot {
  userId: string;
  transactions: Transaction[];
  initialBalance: number;
  accountOpeningBalances: AccountOpeningBalances;
  accountTrackingStartedAt: number | null;
  lastBackupDate: string | null;
  lastAccount: 'cash' | 'upi' | 'bank' | null;
  preferences: Record<string, unknown>;
  balanceAdjustments: CloudBalanceAdjustment[];
  onboardingCompleted: boolean;
}

interface TransactionRow {
  source_id: string;
  amount: number | string;
  transaction_type: string;
  category: string;
  description: string;
  payment_method: string;
  account: string | null;
  transfer_to_account: string | null;
  transaction_date: string;
  created_at_ms: number | string;
  source_payload?: Record<string, unknown>;
}

export class SessionExpiredError extends Error {
  readonly code = 'SESSION_EXPIRED';
}

export class SessionChangedError extends Error {
  readonly code = 'SESSION_CHANGED';
}

function assertSuccess(result: { error: { message: string; code?: string; status?: number } | null }, operation: string): void {
  if (result.error) {
    if (result.error.status === 401 || result.error.code === 'session_not_found') {
      throw new SessionExpiredError('Your session has expired. Sign in again to continue.');
    }
    throw new Error(operation + ': ' + result.error.message);
  }
}

function assertData<T>(result: { data: T | null; error: { message: string; code?: string; status?: number } | null }, operation: string): T {
  assertSuccess(result, operation);
  if (result.data === null) throw new Error(operation + ': Supabase returned no data.');
  return result.data;
}

function assertSupportedMoney(value: number, label: string): void {
  if (!Number.isFinite(value) || Math.abs(value) >= 1_000_000_000_000 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-7) {
    throw new Error(label + ' must be a finite amount with no more than two decimal places.');
  }
}

function toRow(transaction: Transaction, userId: string): Record<string, unknown> {
  assertSupportedMoney(transaction.amount, 'Transaction amount');
  if (transaction.amount <= 0) throw new Error('Transaction amount must be greater than zero.');
  return {
    user_id: userId,
    source_id: transaction.id,
    amount: transaction.amount,
    transaction_type: transaction.type,
    category: transaction.category,
    description: transaction.description,
    payment_method: transaction.paymentMethod,
    account: transaction.account ?? null,
    transfer_to_account: transaction.transferToAccount ?? null,
    transaction_date: transaction.date,
    created_at_ms: transaction.createdAt,
    source_payload: transaction,
  };
}

function fromRow(row: TransactionRow): Transaction {
  const account = row.account === 'cash' || row.account === 'upi' || row.account === 'bank' || row.account === 'unassigned'
    ? row.account
    : undefined;
  const transferToAccount = isTrackedAccount(row.transfer_to_account) ? row.transfer_to_account : undefined;
  return {
    id: row.source_id,
    amount: Number(row.amount),
    type: row.transaction_type as TransactionType,
    category: row.category as Category,
    description: row.description ?? '',
    paymentMethod: row.payment_method as PaymentMethod,
    ...(account ? { account } : {}),
    ...(transferToAccount ? { transferToAccount } : {}),
    date: row.transaction_date,
    createdAt: Number(row.created_at_ms),
  };
}

function chunks<T>(values: T[], size = 400): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

export class CloudFinanceRepository {
  private readonly client: SupabaseClient;
  private readonly expectedUserId: string;

  constructor(client: SupabaseClient, expectedUserId: string) {
    this.client = client;
    this.expectedUserId = expectedUserId;
  }

  private async owner(): Promise<User> {
    const { data, error } = await this.client.auth.getUser();
    if (error || !data.user) {
      if (error?.status === 401 || error?.code === 'session_not_found') {
        throw new SessionExpiredError('Your session has expired. Sign in again to continue.');
      }
      throw new Error('Could not verify the signed-in account: ' + (error?.message ?? 'No active user.'));
    }
    if (data.user.id !== this.expectedUserId) {
      throw new SessionChangedError('The signed-in account changed. Refresh to load its private data.');
    }
    return data.user;
  }

  private async rows<T>(table: TableName, userId: string, columns = '*'): Promise<T[]> {
    const allRows: T[] = [];
    for (let offset = 0; ; offset += 1000) {
      const result = await this.client.from(table).select(columns).eq('user_id', userId).range(offset, offset + 999);
      const page = assertData(result, 'Could not load ' + table) as T[];
      allRows.push(...page);
      if (page.length < 1000) return allRows;
    }
  }

  async load(): Promise<CloudFinanceSnapshot> {
    const user = await this.owner();
    const [profiles, transactions, accountRows, settingsRows, adjustments, preferenceRows] = await Promise.all([
      this.rows<{ setup_completed: boolean }>('profiles', user.id, 'setup_completed'),
      this.rows<TransactionRow>('transactions', user.id),
      this.rows<{ account_id: string; amount: number | string; tracking_started_at_ms: number | string | null }>('account_opening_balances', user.id),
      this.rows<{ initial_balance: number | string; tracking_started_at_ms: number | string | null }>('financial_settings', user.id),
      this.rows<CloudBalanceAdjustment>('balance_adjustments', user.id, 'id,source_id,amount,reason,effective_at_ms'),
      this.rows<{ preference_key: string; preference_value: unknown }>('user_preferences', user.id, 'preference_key,preference_value'),
    ]);

    const openings = { ...EMPTY_ACCOUNT_OPENINGS };
    let trackingStart: number | null = null;
    for (const row of accountRows) {
      if (!isTrackedAccount(row.account_id)) continue;
      openings[row.account_id] = Number(row.amount);
      if (row.tracking_started_at_ms !== null) trackingStart = Number(row.tracking_started_at_ms);
    }
    const settings = settingsRows[0];
    if (trackingStart === null && settings?.tracking_started_at_ms !== null && settings?.tracking_started_at_ms !== undefined) {
      trackingStart = Number(settings.tracking_started_at_ms);
    }
    const preferences = Object.fromEntries(preferenceRows.map(({ preference_key, preference_value }) => [preference_key, preference_value]));
    const storedLastAccount = preferences.last_account;

    return {
      userId: user.id,
      transactions: transactions.map(fromRow).sort((a, b) => b.createdAt - a.createdAt),
      initialBalance: settings ? Number(settings.initial_balance) : 0,
      accountOpeningBalances: openings,
      accountTrackingStartedAt: trackingStart,
      lastBackupDate: typeof preferences.last_backup_date === 'string' ? preferences.last_backup_date : null,
      lastAccount: isTrackedAccount(storedLastAccount) ? storedLastAccount : null,
      preferences,
      balanceAdjustments: adjustments.map((adjustment) => ({ ...adjustment, amount: Number(adjustment.amount), effective_at_ms: Number(adjustment.effective_at_ms) })),
      onboardingCompleted: profiles[0]?.setup_completed ?? false,
    };
  }

  async addTransaction(transaction: Transaction): Promise<Transaction> {
    const user = await this.owner();
    const result = await this.client.from('transactions')
      .upsert(toRow(transaction, user.id), { onConflict: 'user_id,source_id', ignoreDuplicates: true })
      .select('*');
    const saved = assertData(result, 'Could not save transaction') as TransactionRow[];
    if (saved[0]) return fromRow(saved[0]);
    const existing = await this.client.from('transactions').select('*').eq('user_id', user.id).eq('source_id', transaction.id);
    const matching = assertData(existing, 'Could not verify transaction save') as TransactionRow[];
    if (!matching[0]) throw new Error('The transaction was not saved. Please try again.');
    return fromRow(matching[0]);
  }

  async updateTransaction(id: string, fields: Partial<Omit<Transaction, 'id' | 'createdAt'>>): Promise<Transaction> {
    const user = await this.owner();
    const existingResult = await this.client.from('transactions').select('*').eq('user_id', user.id).eq('source_id', id);
    const existingRows = assertData(existingResult, 'Could not find transaction') as TransactionRow[];
    if (!existingRows[0]) throw new Error('This transaction no longer exists in your account.');
    const next = { ...fromRow(existingRows[0]), ...fields, id };
    const result = await this.client.from('transactions').update(toRow(next, user.id)).eq('user_id', user.id).eq('source_id', id).select('*');
    const updated = assertData(result, 'Could not update transaction') as TransactionRow[];
    if (!updated[0]) throw new Error('The transaction could not be updated. Please refresh and try again.');
    return fromRow(updated[0]);
  }

  async deleteTransaction(id: string): Promise<void> {
    const user = await this.owner();
    const result = await this.client.from('transactions').delete().eq('user_id', user.id).eq('source_id', id).select('source_id');
    const deleted = assertData(result, 'Could not delete transaction') as { source_id: string }[];
    if (!deleted.length) throw new Error('This transaction no longer exists in your account.');
  }

  async importTransactions(transactions: Transaction[]): Promise<Transaction[]> {
    if (transactions.length === 0) return [];
    const user = await this.owner();
    const inserted: Transaction[] = [];
    for (const batch of chunks(transactions)) {
      const result = await this.client.from('transactions')
        .upsert(batch.map((transaction) => toRow(transaction, user.id)), { onConflict: 'user_id,source_id', ignoreDuplicates: true })
        .select('*');
      inserted.push(...(assertData(result, 'Could not import transactions') as TransactionRow[]).map(fromRow));
    }
    return inserted;
  }

  async replaceFinancialDataset(
    transactions: Transaction[],
    initialBalance: number,
    accountOpeningBalances: AccountOpeningBalances,
    accountTrackingStartedAt: number | null
  ): Promise<void> {
    await this.owner();
    Object.values(accountOpeningBalances).forEach((value) => assertSupportedMoney(value, 'Account opening balance'));
    assertSupportedMoney(initialBalance, 'Starting balance');
    const result = await this.client.rpc('replace_financial_dataset', {
      p_expected_user_id: this.expectedUserId,
      p_payload: {
        transactions,
        initialBalance,
        accountOpeningBalances,
        accountTrackingStartedAt,
      },
    });
    assertSuccess(result, 'Could not replace financial dataset');
  }

  async saveInitialBalance(value: number, trackingStartedAt: number | null): Promise<void> {
    assertSupportedMoney(value, 'Starting balance');
    const user = await this.owner();
    const result = await this.client.from('financial_settings').upsert({
      user_id: user.id,
      initial_balance: value,
      tracking_started_at_ms: trackingStartedAt,
    }, { onConflict: 'user_id' });
    assertSuccess(result, 'Could not save financial settings');
  }

  async saveSimpleModeBalance(initialBalance: number, previousInitialBalance: number, trackingStartedAt: number | null): Promise<void> {
    assertSupportedMoney(initialBalance, 'Starting balance');
    assertSupportedMoney(previousInitialBalance, 'Previous starting balance');
    const user = await this.owner();
    if (!trackingStartedAt) {
      await this.saveInitialBalance(initialBalance, null);
      return;
    }

    // Preserve the current detailed-mode basis before nulling account-row markers. If a later
    // request fails, this settings timestamp keeps the existing account balance calculation active.
    const keepDetailed = await this.client.from('financial_settings').upsert({
      user_id: user.id,
      initial_balance: previousInitialBalance,
      tracking_started_at_ms: trackingStartedAt,
    }, { onConflict: 'user_id' });
    assertSuccess(keepDetailed, 'Could not prepare the balance mode change');

    const accountRows = await this.client.from('account_opening_balances')
      .update({ tracking_started_at_ms: null })
      .eq('user_id', user.id);
    assertSuccess(accountRows, 'Could not switch account balances to simple mode');

    // This final write switches the account to the existing simple-balance calculation path.
    const settings = await this.client.from('financial_settings').upsert({
      user_id: user.id,
      initial_balance: initialBalance,
      tracking_started_at_ms: null,
    }, { onConflict: 'user_id' });
    assertSuccess(settings, 'Could not save simple balance settings');
  }

  async saveAccountOpeningBalances(balances: AccountOpeningBalances, trackingStartedAt: number): Promise<void> {
    Object.values(balances).forEach((value) => assertSupportedMoney(value, 'Account opening balance'));
    const user = await this.owner();
    const rows = (Object.entries(balances) as [keyof AccountOpeningBalances, number][]).map(([account_id, amount]) => ({
      user_id: user.id,
      account_id,
      amount,
      tracking_started_at_ms: trackingStartedAt,
    }));
    const result = await this.client.from('account_opening_balances').upsert(rows, { onConflict: 'user_id,account_id' });
    assertSuccess(result, 'Could not save account opening balances');
  }

  async setOnboardingCompleted(completed: boolean): Promise<void> {
    const user = await this.owner();
    const result = await this.client.from('profiles').upsert({ user_id: user.id, setup_completed: completed }, { onConflict: 'user_id' });
    assertSuccess(result, 'Could not save account setup');
  }

  async savePreference(key: string, value: unknown): Promise<void> {
    const user = await this.owner();
    const result = await this.client.from('user_preferences').upsert({
      user_id: user.id,
      preference_key: key,
      preference_value: value,
    }, { onConflict: 'user_id,preference_key' });
    assertSuccess(result, 'Could not save preference "' + key + '"');
  }

  async clearFinancialData(): Promise<void> {
    const user = await this.owner();
    const transactions = await this.client.from('transactions').delete().eq('user_id', user.id);
    assertSuccess(transactions, 'Could not clear transactions');
    const openings = await this.client.from('account_opening_balances').delete().eq('user_id', user.id);
    assertSuccess(openings, 'Could not clear account openings');
    const adjustments = await this.client.from('balance_adjustments').delete().eq('user_id', user.id);
    assertSuccess(adjustments, 'Could not clear balance adjustments');
    await this.saveInitialBalance(0, null);
  }
}
