import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
const { CloudFinanceRepository, SessionExpiredError, SessionChangedError } = await vite.ssrLoadModule('/src/services/cloudFinanceRepository.ts');
after(() => vite.close());

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const tx = (id, extra = {}) => ({
  id,
  amount: 12.5,
  type: 'expense',
  category: 'Food & Dining',
  description: 'Lunch',
  paymentMethod: 'UPI / GPay',
  account: 'upi',
  date: '2026-01-05T12:30:00.000Z',
  createdAt: 1767616200000,
  ...extra,
});

class FakeQuery {
  constructor(database, table) {
    this.database = database;
    this.table = table;
    this.operation = 'select';
    this.filters = [];
    this.columns = '*';
    this.returnRows = false;
    this.values = null;
    this.options = {};
    this.offset = 0;
    this.limit = 1000;
  }
  select(columns = '*') { this.columns = columns; this.returnRows = true; return this; }
  upsert(values, options = {}) { this.operation = 'upsert'; this.values = values; this.options = options; return this; }
  update(values) { this.operation = 'update'; this.values = values; return this; }
  delete() { this.operation = 'delete'; return this; }
  eq(key, value) { this.filters.push([key, value]); return this; }
  in(key, values) { this.filters.push([key, values, 'in']); return this; }
  range(from, to) { this.offset = from; this.limit = to - from + 1; return this; }
  then(resolve, reject) { return Promise.resolve().then(() => this.execute()).then(resolve, reject); }
  matches(row) {
    return this.filters.every(([key, value, operator]) => operator === 'in' ? value.includes(row[key]) : row[key] === value);
  }
  project(row) {
    if (this.columns === '*') return { ...row };
    return Object.fromEntries(this.columns.split(',').map((column) => [column, row[column]]));
  }
  execute() {
    const { database, table } = this;
    database.calls.push({ table, operation: this.operation, filters: [...this.filters], values: this.values });
    if (database.failNextTable === table) {
      database.failNextTable = null;
      return { data: null, error: { message: 'simulated network failure', code: 'NETWORK' } };
    }
    const rows = database.tables[table];
    const ownerId = database.user?.id;
    const isVisible = (row) => row.user_id === ownerId && this.matches(row);
    if (this.operation === 'select') {
      const found = rows.filter(isVisible).slice(this.offset, this.offset + this.limit).map((row) => this.project(row));
      return { data: found, error: null };
    }
    if (this.operation === 'upsert') {
      const values = Array.isArray(this.values) ? this.values : [this.values];
      const returned = [];
      for (const value of values) {
        if (value.user_id !== ownerId) return { data: null, error: { message: 'row-level security violation', code: '42501' } };
        const keyFields = table === 'transactions' ? ['user_id', 'source_id']
          : table === 'account_opening_balances' ? ['user_id', 'account_id']
          : table === 'user_preferences' ? ['user_id', 'preference_key']
          : table === 'balance_adjustments' ? ['user_id', 'source_id'] : ['user_id'];
        const current = rows.find((row) => keyFields.every((key) => row[key] === value[key]));
        if (current && this.options.ignoreDuplicates) continue;
        if (current) Object.assign(current, value);
        else rows.push({ ...value });
        returned.push({ ...(current ?? value) });
      }
      return { data: this.returnRows ? returned.map((row) => this.project(row)) : null, error: null };
    }
    if (this.operation === 'update') {
      const changed = rows.filter(isVisible);
      if (this.values.user_id && this.values.user_id !== ownerId) return { data: null, error: { message: 'row-level security violation', code: '42501' } };
      for (const row of changed) Object.assign(row, this.values);
      return { data: this.returnRows ? changed.map((row) => this.project(row)) : null, error: null };
    }
    if (this.operation === 'delete') {
      const removed = rows.filter(isVisible);
      database.tables[table] = rows.filter((row) => !isVisible(row));
      return { data: this.returnRows ? removed.map((row) => this.project(row)) : null, error: null };
    }
    throw new Error('Unknown fake query operation: ' + this.operation);
  }
}

function createFakeClient(userId = USER_A) {
  const database = {
    user: userId ? { id: userId } : null,
    calls: [],
    rpcCalls: [],
    failNextTable: null,
    failNextRpc: null,
    signOutCount: 0,
    tables: Object.fromEntries(['profiles', 'transactions', 'account_opening_balances', 'financial_settings', 'balance_adjustments', 'user_preferences'].map((table) => [table, []])),
  };
  const client = {
    auth: {
      async getUser() { return database.authError ? { data: { user: null }, error: database.authError } : { data: { user: database.user }, error: null }; },
      async signOut() { database.signOutCount += 1; database.user = null; return { error: null }; },
    },
    async rpc(name, args) {
      database.rpcCalls.push({ name, args, userId: database.user?.id ?? null });
      if (!database.user) return { data: null, error: { message: 'Authentication required', code: '28000' } };
      if (args.p_expected_user_id !== database.user.id) return { data: null, error: { message: 'The signed-in account changed before replacement.', code: '42501' } };
      if (database.failNextRpc) {
        const error = database.failNextRpc;
        database.failNextRpc = null;
        return { data: null, error };
      }
      if (name !== 'replace_financial_dataset') return { data: null, error: { message: 'Unknown RPC' } };
      const before = structuredClone(database.tables);
      try {
        const payload = args.p_payload;
        const ids = payload.transactions.map((item) => item.id);
        if (new Set(ids).size !== ids.length) throw new Error('Duplicate transaction id');
        database.tables.transactions = database.tables.transactions.filter((row) => row.user_id !== database.user.id);
        for (const transaction of payload.transactions) database.tables.transactions.push({
          user_id: database.user.id,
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
        });
        database.tables.account_opening_balances = database.tables.account_opening_balances.filter((row) => row.user_id !== database.user.id);
        for (const [account_id, amount] of Object.entries(payload.accountOpeningBalances)) database.tables.account_opening_balances.push({ user_id: database.user.id, account_id, amount, tracking_started_at_ms: payload.accountTrackingStartedAt });
        const settings = database.tables.financial_settings.find((row) => row.user_id === database.user.id);
        if (settings) Object.assign(settings, { initial_balance: payload.initialBalance, tracking_started_at_ms: payload.accountTrackingStartedAt });
        else database.tables.financial_settings.push({ user_id: database.user.id, initial_balance: payload.initialBalance, tracking_started_at_ms: payload.accountTrackingStartedAt });
        return { data: null, error: null };
      } catch (error) {
        database.tables = before;
        return { data: null, error: { message: error.message, code: '22023' } };
      }
    },
    from(table) { return new FakeQuery(database, table); },
  };
  return { client, database };
}

test('empty account loads zero-valued data and every read is scoped to the authenticated user', async () => {
  const { client, database } = createFakeClient();
  const repository = new CloudFinanceRepository(client, USER_A);
  const snapshot = await repository.load();
  assert.equal(snapshot.userId, USER_A);
  assert.deepEqual(snapshot.transactions, []);
  assert.equal(snapshot.initialBalance, 0);
  assert.deepEqual(snapshot.accountOpeningBalances, { cash: 0, upi: 0, bank: 0 });
  assert.equal(snapshot.onboardingCompleted, false);
  assert.equal(database.calls.length, 6);
  assert.ok(database.calls.every((call) => call.filters.some(([key, value]) => key === 'user_id' && value === USER_A)));
});

test('transaction CRUD preserves the source id, timestamps, and exact date string', async () => {
  const { client, database } = createFakeClient();
  const repository = new CloudFinanceRepository(client, USER_A);
  const original = tx('local-source-id');
  const saved = await repository.addTransaction(original);
  assert.equal(saved.id, original.id);
  assert.equal(saved.date, original.date);
  assert.equal(saved.createdAt, original.createdAt);
  const updated = await repository.updateTransaction(original.id, { amount: 20, description: 'Dinner' });
  assert.equal(updated.amount, 20);
  assert.equal(updated.createdAt, original.createdAt);
  await repository.deleteTransaction(original.id);
  assert.equal(database.tables.transactions.length, 0);
  assert.ok(database.calls.every((call) => call.table !== 'transactions' || (call.operation === 'upsert'
    ? (Array.isArray(call.values) ? call.values : [call.values]).every((row) => row.user_id === USER_A)
    : call.filters.some(([key, value]) => key === 'user_id' && value === USER_A))));
});

test('repeated transaction imports skip duplicate ids without overwriting existing rows', async () => {
  const { client, database } = createFakeClient();
  const repository = new CloudFinanceRepository(client, USER_A);
  await repository.addTransaction(tx('already-there', { amount: 10 }));
  const inserted = await repository.importTransactions([tx('already-there', { amount: 900 }), tx('new-one')]);
  assert.deepEqual(inserted.map((item) => item.id), ['new-one']);
  assert.equal(database.tables.transactions.length, 2);
  assert.equal(database.tables.transactions.find((item) => item.source_id === 'already-there').amount, 10);
});

test('retrying a create with the same request id reuses the existing cloud row', async () => {
  const { client, database } = createFakeClient();
  const repository = new CloudFinanceRepository(client, USER_A);
  const first = await repository.addTransaction(tx('stable-retry-id'));
  const retry = await repository.addTransaction(tx('stable-retry-id', { amount: 999 }));
  assert.equal(database.tables.transactions.length, 1);
  assert.equal(retry.amount, first.amount);
  assert.equal(retry.description, first.description);
});

test('atomic replacement sends a complete payload through one owner-authenticated RPC and preserves other users', async () => {
  const { client, database } = createFakeClient();
  database.tables.transactions.push({ user_id: USER_A, source_id: 'old-row', amount: 5 });
  database.tables.transactions.push({ user_id: USER_B, source_id: 'other-user-row', amount: 99 });
  const repository = new CloudFinanceRepository(client, USER_A);
  const replacement = [tx('backup-row')];
  const openings = { cash: 100, upi: 200, bank: 300 };
  await repository.replaceFinancialDataset(replacement, 25, openings, 1767225600000);
  await repository.replaceFinancialDataset(replacement, 25, openings, 1767225600000);
  assert.deepEqual(database.tables.transactions.map((row) => [row.user_id, row.source_id]).sort(), [
    [USER_A, 'backup-row'],
    [USER_B, 'other-user-row'],
  ]);
  assert.equal(database.rpcCalls.length, 2);
  assert.ok(database.rpcCalls.every((call) => call.name === 'replace_financial_dataset' && call.userId === USER_A));
  assert.ok(database.rpcCalls.every((call) => call.args.p_expected_user_id === USER_A));
  assert.deepEqual(database.rpcCalls[0].args.p_payload, {
    transactions: replacement,
    initialBalance: 25,
    accountOpeningBalances: openings,
    accountTrackingStartedAt: 1767225600000,
  });
  assert.equal('user_id' in database.rpcCalls[0].args.p_payload, false);
});

test('replacement RPC errors reject without reporting success', async () => {
  const { client, database } = createFakeClient();
  const repository = new CloudFinanceRepository(client, USER_A);
  database.tables.transactions.push({ user_id: USER_A, source_id: 'keep-me', amount: 1 });
  database.failNextRpc = { message: 'atomic restore rejected', code: '22023' };
  await assert.rejects(repository.replaceFinancialDataset([tx('replacement')], 0, { cash: 0, upi: 0, bank: 0 }, null), /Could not replace financial dataset: atomic restore rejected/);
  assert.deepEqual(database.tables.transactions.map((row) => row.source_id), ['keep-me']);
});

test('transactions with unsupported precision are rejected before a cloud write', async () => {
  const { client, database } = createFakeClient();
  const repository = new CloudFinanceRepository(client, USER_A);
  await assert.rejects(repository.addTransaction(tx('too-precise', { amount: 1.234 })), /no more than two decimal places/);
  assert.equal(database.tables.transactions.length, 0);
});

test('User A repository operations cannot expose or mutate User B transactions', async () => {
  const { client, database } = createFakeClient();
  database.tables.transactions.push({
    user_id: USER_B,
    source_id: 'private-to-b',
    amount: 100,
    transaction_type: 'expense',
    category: 'Other',
    description: 'private',
    payment_method: 'Cash',
    account: 'cash',
    transfer_to_account: null,
    transaction_date: '2026-01-01',
    created_at_ms: 1767225600000,
  });
  const repository = new CloudFinanceRepository(client, USER_A);
  assert.deepEqual((await repository.load()).transactions, []);
  await assert.rejects(repository.updateTransaction('private-to-b', { description: 'changed' }), /no longer exists/);
  await assert.rejects(repository.deleteTransaction('private-to-b'), /no longer exists/);
  assert.equal(database.tables.transactions[0].description, 'private');
});

test('User B sees and updates only User B rows while User A data stays unchanged', async () => {
  const { client, database } = createFakeClient(USER_B);
  database.tables.transactions.push(
    { user_id: USER_A, source_id: 'a-private', amount: 10, transaction_type: 'expense', category: 'Other', description: 'A private', payment_method: 'Cash', account: 'cash', transfer_to_account: null, transaction_date: '2026-01-01', created_at_ms: 1 },
    { user_id: USER_B, source_id: 'b-private', amount: 20, transaction_type: 'expense', category: 'Other', description: 'B private', payment_method: 'Cash', account: 'cash', transfer_to_account: null, transaction_date: '2026-01-02', created_at_ms: 2 },
  );
  const repository = new CloudFinanceRepository(client, USER_B);
  assert.deepEqual((await repository.load()).transactions.map((item) => item.id), ['b-private']);
  await repository.updateTransaction('b-private', { description: 'B updated' });
  assert.equal(database.tables.transactions.find((row) => row.source_id === 'b-private').description, 'B updated');
  assert.equal(database.tables.transactions.find((row) => row.source_id === 'a-private').description, 'A private');
});

test('opening balances, financial settings, and user preferences round-trip through user-owned rows', async () => {
  const { client, database } = createFakeClient();
  const repository = new CloudFinanceRepository(client, USER_A);
  await repository.saveInitialBalance(1250, null);
  await repository.saveAccountOpeningBalances({ cash: 100, upi: 200, bank: 300 }, 1767225600000);
  await repository.setOnboardingCompleted(true);
  await repository.savePreference('last_account', 'bank');
  const snapshot = await repository.load();
  assert.equal(snapshot.initialBalance, 1250);
  assert.deepEqual(snapshot.accountOpeningBalances, { cash: 100, upi: 200, bank: 300 });
  assert.equal(snapshot.accountTrackingStartedAt, 1767225600000);
  assert.equal(snapshot.lastAccount, 'bank');
  assert.equal(snapshot.onboardingCompleted, true);
  for (const table of Object.keys(database.tables)) {
    assert.ok(database.tables[table].every((row) => row.user_id === USER_A), table + ' contains only current-user rows');
  }
});

test('switching to simple balance mode preserves account opening rows and clears only their tracking markers', async () => {
  const { client, database } = createFakeClient();
  database.tables.account_opening_balances.push(
    { user_id: USER_A, account_id: 'cash', amount: 100, tracking_started_at_ms: 10 },
    { user_id: USER_A, account_id: 'upi', amount: 200, tracking_started_at_ms: 10 },
    { user_id: USER_A, account_id: 'bank', amount: 300, tracking_started_at_ms: 10 },
    { user_id: USER_B, account_id: 'cash', amount: 999, tracking_started_at_ms: 10 },
  );
  const repository = new CloudFinanceRepository(client, USER_A);
  await repository.saveSimpleModeBalance(75.5, 25, 10);
  const ownRows = database.tables.account_opening_balances.filter((row) => row.user_id === USER_A);
  assert.deepEqual(ownRows.map(({ account_id, amount, tracking_started_at_ms }) => [account_id, amount, tracking_started_at_ms]), [
    ['cash', 100, null], ['upi', 200, null], ['bank', 300, null],
  ]);
  assert.equal(database.tables.account_opening_balances.find((row) => row.user_id === USER_B).tracking_started_at_ms, 10);
  assert.deepEqual(database.tables.financial_settings[0], { user_id: USER_A, initial_balance: 75.5, tracking_started_at_ms: null });
  assert.ok(database.calls.every((call) => call.table !== 'account_opening_balances' || call.filters.some(([key, value]) => key === 'user_id' && value === USER_A)));
});

test('failed simple-mode switch leaves detailed account tracking and initial balance intact', async () => {
  const { client, database } = createFakeClient();
  database.tables.account_opening_balances.push({ user_id: USER_A, account_id: 'cash', amount: 100, tracking_started_at_ms: 10 });
  database.failNextTable = 'account_opening_balances';
  const repository = new CloudFinanceRepository(client, USER_A);
  await assert.rejects(() => repository.saveSimpleModeBalance(75, 25, 10), /Could not switch account balances to simple mode/);
  assert.equal(database.tables.account_opening_balances[0].tracking_started_at_ms, 10);
  assert.deepEqual(database.tables.financial_settings[0], { user_id: USER_A, initial_balance: 25, tracking_started_at_ms: 10 });
});

test('an account switch is rejected before any table query can return stale data', async () => {
  const { client, database } = createFakeClient(USER_B);
  const repository = new CloudFinanceRepository(client, USER_A);
  await assert.rejects(repository.load(), SessionChangedError);
  assert.equal(database.calls.length, 0);
  assert.equal(database.signOutCount, 0);
});

test('expired sessions are surfaced to the auth gate for sign-in recovery', async () => {
  const { client, database } = createFakeClient();
  database.authError = { message: 'expired token', code: 'session_not_found', status: 401 };
  const repository = new CloudFinanceRepository(client, USER_A);
  await assert.rejects(repository.load(), SessionExpiredError);
  assert.equal(database.signOutCount, 0);
});

test('cloud read and write errors reject rather than reporting saved data', async () => {
  const { client, database } = createFakeClient();
  const repository = new CloudFinanceRepository(client, USER_A);
  database.failNextTable = 'transactions';
  await assert.rejects(repository.load(), /Could not load transactions: simulated network failure/);
  database.failNextTable = 'transactions';
  await assert.rejects(repository.addTransaction(tx('failed-save')), /Could not save transaction: simulated network failure/);
  assert.equal(database.tables.transactions.length, 0);
});

test('cloud data layer has no browser financial-storage or migration calls', () => {
  const cloudHook = readFileSync(new URL('../src/hooks/useCloudFinance.ts', import.meta.url), 'utf8');
  const repository = readFileSync(new URL('../src/services/cloudFinanceRepository.ts', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const authProvider = readFileSync(new URL('../src/auth/AuthProvider.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(cloudHook + repository + app, /localStorage|indexedDB|idbGetAllTransactions|sprout_transactions_v1/);
  assert.doesNotMatch(app, /useFinance\(/);
  assert.match(cloudHook, /SessionExpiredError\) await expireSession\(\)/);
  assert.match(authProvider, /Your session expired\. Sign in again to continue\./);
});

test('atomic restore SQL bounds payload work and checks duplicate IDs with a grouped set query', () => {
  const migration = readFileSync(new URL('../supabase/migrations/20261130000000_atomic_financial_restore.sql', import.meta.url), 'utf8');
  const pgTap = readFileSync(new URL('../supabase/tests/database/atomic_financial_restore.test.sql', import.meta.url), 'utf8');
  assert.match(migration, /c_max_payload_bytes constant integer := 10485760/);
  assert.match(migration, /c_max_transactions constant integer := 10000/);
  assert.match(migration, /octet_length\(p_payload::text\) > c_max_payload_bytes/);
  assert.match(migration, /jsonb_array_length\(v_transactions\) > c_max_transactions/);
  assert.match(migration, /group by entries\.value ->> 'id'\s+having count\(\*\) > 1/s);
  assert.doesNotMatch(migration, /v_seen_ids/);
  assert.ok(migration.indexOf('Validate every transaction') < migration.indexOf('delete from public.transactions'));
  const planned = Number(pgTap.match(/select plan\((\d+)\)/)?.[1]);
  const assertionCount = (pgTap.match(/select (?:throws_ok|is\(|lives_ok|ok\()/g) ?? []).length;
  assert.equal(assertionCount, planned);
});

test('sign-out only changes auth state and does not delete cloud financial data', () => {
  const authProvider = readFileSync(new URL('../src/auth/AuthProvider.tsx', import.meta.url), 'utf8');
  const signOutImplementation = authProvider.match(/const signOut = useCallback\(async \(\) => \{([\s\S]*?)\n  \}, \[client, configurationError\]\);/)?.[1];
  assert.ok(signOutImplementation);
  assert.match(signOutImplementation, /client\.auth\.signOut\(\)/);
  assert.doesNotMatch(signOutImplementation, /\.from\(|delete\(|clearFinancialData/);
});

test('transaction loading paginates beyond Supabase default result limits', async () => {
  const { client, database } = createFakeClient();
  database.tables.transactions = Array.from({ length: 1001 }, (_, index) => ({
    user_id: USER_A,
    source_id: 'tx-' + index,
    amount: 1,
    transaction_type: 'expense',
    category: 'Other',
    description: '',
    payment_method: 'Cash',
    account: 'cash',
    transfer_to_account: null,
    transaction_date: '2026-01-01',
    created_at_ms: index,
  }));
  const repository = new CloudFinanceRepository(client, USER_A);
  const snapshot = await repository.load();
  assert.equal(snapshot.transactions.length, 1001);
});
