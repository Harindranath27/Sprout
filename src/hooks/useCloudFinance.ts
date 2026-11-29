import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AccountOpeningBalances, Transaction } from '../types/finance';
import { INITIAL_SAMPLE_BALANCE, INITIAL_SAMPLE_TRANSACTIONS } from '../constants/finance';
import { getTodayDateString } from '../utils/formatters';
import { getTransactionDateKey, getTransactionSortTime, transactionsForDate } from '../utils/dateUtils';
import { calculateAccountBalances, EMPTY_ACCOUNT_OPENINGS, normalizeAccountOpeningBalances, sumAccountBalances } from '../utils/accounting';
import { getSupabaseClient } from '../lib/supabase';
import { CloudFinanceRepository, SessionExpiredError, type CloudBalanceAdjustment, type CloudFinanceSnapshot } from '../services/cloudFinanceRepository';
import { useAuth } from '../auth/AuthProvider';

export type CloudSaveStatus = 'saved' | 'saving' | 'error';

export function useCloudFinance() {
  const { session, expireSession } = useAuth();
  const userId = session?.user.id ?? null;
  const { client, error: configurationError } = getSupabaseClient();
  const repository = useMemo(
    () => client && userId ? new CloudFinanceRepository(client, userId) : null,
    [client, userId]
  );
  const [snapshot, setSnapshot] = useState<CloudFinanceSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<CloudSaveStatus>('saved');
  const loadVersion = useRef(0);

  const refresh = useCallback(async () => {
    const version = ++loadVersion.current;
    setIsLoading(true);
    setError(null);
    setSnapshot(null);
    if (!repository) {
      setError(configurationError ?? 'Your cloud account is not available. Sign in again.');
      setIsLoading(false);
      return;
    }
    try {
      const loaded = await repository.load();
      if (loadVersion.current !== version) return;
      setSnapshot(loaded);
      setError(null);
    } catch (loadError) {
      if (loadVersion.current !== version) return;
      if (loadError instanceof SessionExpiredError) await expireSession();
      setError(loadError instanceof Error ? loadError.message : 'Could not load your cloud data. Check your connection and try again.');
    } finally {
      if (loadVersion.current === version) setIsLoading(false);
    }
  }, [repository, client, configurationError, expireSession]);

  useEffect(() => {
    void refresh();
    return () => { loadVersion.current += 1; };
  }, [refresh]);

  const performSave = useCallback(async <T,>(action: () => Promise<T>): Promise<T> => {
    setSaveStatus('saving');
    setError(null);
    try {
      const result = await action();
      setSaveStatus('saved');
      return result;
    } catch (saveError) {
      if (saveError instanceof SessionExpiredError) await expireSession();
      setError(saveError instanceof Error ? saveError.message : 'The cloud save failed. Please try again.');
      setSaveStatus('error');
      throw saveError;
    }
  }, [client, expireSession]);

  const requireRepository = useCallback(() => {
    if (!repository) throw new Error(configurationError ?? 'Your cloud account is not available. Sign in again.');
    if (!snapshot || snapshot.userId !== userId) throw new Error('Your account data is still loading. Please try again.');
    return repository;
  }, [repository, configurationError, snapshot, userId]);

  const addTransaction = useCallback(async (newTx: Omit<Transaction, 'id' | 'createdAt'>, requestId?: string) => {
    const repo = requireRepository();
    const transaction: Transaction = {
      ...newTx,
      id: requestId ?? 'tx-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      createdAt: Date.now(),
    };
    const saved = await performSave(() => repo.addTransaction(transaction));
    setSnapshot((current) => current && current.userId === userId
      ? { ...current, transactions: [saved, ...current.transactions.filter((item) => item.id !== saved.id)] }
      : current);
    return saved;
  }, [requireRepository, performSave, userId]);

  const updateTransaction = useCallback(async (id: string, fields: Partial<Omit<Transaction, 'id' | 'createdAt'>>) => {
    const repo = requireRepository();
    const saved = await performSave(() => repo.updateTransaction(id, fields));
    setSnapshot((current) => current && current.userId === userId
      ? { ...current, transactions: current.transactions.map((item) => item.id === id ? saved : item) }
      : current);
    return saved;
  }, [requireRepository, performSave, userId]);

  const deleteTransaction = useCallback(async (id: string) => {
    const repo = requireRepository();
    await performSave(() => repo.deleteTransaction(id));
    setSnapshot((current) => current && current.userId === userId
      ? { ...current, transactions: current.transactions.filter((item) => item.id !== id) }
      : current);
  }, [requireRepository, performSave, userId]);

  const updateInitialBalance = useCallback(async (value: number) => {
    const repo = requireRepository();
    await performSave(() => repo.saveInitialBalance(value, snapshot?.accountTrackingStartedAt ?? null));
    setSnapshot((current) => current && current.userId === userId ? { ...current, initialBalance: value } : current);
  }, [requireRepository, performSave, snapshot, userId]);

  const saveSimpleModeBalance = useCallback(async (value: number) => {
    const repo = requireRepository();
    try {
      await performSave(() => repo.saveSimpleModeBalance(
        value,
        snapshot?.initialBalance ?? 0,
        snapshot?.accountTrackingStartedAt ?? null,
      ));
    } catch (error) {
      await refresh();
      throw error;
    }
    setSnapshot((current) => current && current.userId === userId ? {
      ...current,
      initialBalance: value,
      accountTrackingStartedAt: null,
    } : current);
  }, [requireRepository, performSave, refresh, snapshot, userId]);

  const establishAccountOpeningBalances = useCallback(async (balances: AccountOpeningBalances) => {
    const repo = requireRepository();
    const startedAt = Date.now();
    await performSave(() => repo.saveAccountOpeningBalances(balances, startedAt));
    setSnapshot((current) => current && current.userId === userId
      ? { ...current, accountOpeningBalances: balances, accountTrackingStartedAt: startedAt }
      : current);
  }, [requireRepository, performSave, userId]);

  const setOnboardingCompleted = useCallback(async (completed: boolean) => {
    const repo = requireRepository();
    await performSave(() => repo.setOnboardingCompleted(completed));
    setSnapshot((current) => current && current.userId === userId ? { ...current, onboardingCompleted: completed } : current);
  }, [requireRepository, performSave, userId]);

  const completeOnboarding = useCallback(async (balance?: number) => {
    const repo = requireRepository();
    await performSave(async () => {
      if (typeof balance === 'number' && Number.isFinite(balance)) {
        await repo.saveInitialBalance(balance, snapshot?.accountTrackingStartedAt ?? null);
      }
      await repo.setOnboardingCompleted(true);
    });
    setSnapshot((current) => current && current.userId === userId
      ? { ...current, initialBalance: typeof balance === 'number' && Number.isFinite(balance) ? balance : current.initialBalance, onboardingCompleted: true }
      : current);
  }, [requireRepository, performSave, snapshot, userId]);

  const recordBackupTimestamp = useCallback(async (date: string) => {
    const repo = requireRepository();
    await performSave(() => repo.savePreference('last_backup_date', date));
    setSnapshot((current) => current && current.userId === userId ? { ...current, lastBackupDate: date } : current);
  }, [requireRepository, performSave, userId]);

  const savePreference = useCallback(async (key: string, value: unknown) => {
    const repo = requireRepository();
    await performSave(() => repo.savePreference(key, value));
    setSnapshot((current) => {
      if (!current || current.userId !== userId) return current;
      return {
        ...current,
        preferences: { ...current.preferences, [key]: value },
        ...(key === 'last_account' && (value === 'cash' || value === 'upi' || value === 'bank') ? { lastAccount: value } : {}),
      };
    });
  }, [requireRepository, performSave, userId]);

  const importAdditionalTransactions = useCallback(async (newTransactions: Transaction[]) => {
    const repo = requireRepository();
    const existingIds = new Set((snapshot?.transactions ?? []).map((transaction) => transaction.id));
    const candidates = newTransactions.filter((transaction) => !existingIds.has(transaction.id));
    const inserted = await performSave(() => repo.importTransactions(candidates));
    setSnapshot((current) => current && current.userId === userId
      ? { ...current, transactions: [...inserted, ...current.transactions] }
      : current);
    return inserted.length;
  }, [requireRepository, performSave, snapshot, userId]);

  const restoreFullDataset = useCallback(async (
    restoredTransactions: Transaction[],
    restoredBalance?: number,
    restoredAccountOpeningBalances?: AccountOpeningBalances,
    restoredAccountTrackingStartedAt?: number | null
  ) => {
    const repo = requireRepository();
    const openings = normalizeAccountOpeningBalances(restoredAccountOpeningBalances) ?? { ...EMPTY_ACCOUNT_OPENINGS };
    const balance = typeof restoredBalance === 'number' && Number.isFinite(restoredBalance) ? restoredBalance : 0;
    const trackingStartedAt = typeof restoredAccountTrackingStartedAt === 'number' && Number.isFinite(restoredAccountTrackingStartedAt) && restoredAccountTrackingStartedAt > 0
      ? restoredAccountTrackingStartedAt
      : null;
    await performSave(() => repo.replaceFinancialDataset(restoredTransactions, balance, openings, trackingStartedAt));
    setSnapshot((current) => current && current.userId === userId ? {
      ...current,
      transactions: [...restoredTransactions],
      initialBalance: balance,
      accountOpeningBalances: openings,
      accountTrackingStartedAt: trackingStartedAt,
    } : current);
  }, [requireRepository, performSave, snapshot, userId]);

  const resetToSampleData = useCallback(async () => {
    const repo = requireRepository();
    const balance = INITIAL_SAMPLE_BALANCE + 620;
    await performSave(async () => {
      await repo.replaceFinancialDataset(
        INITIAL_SAMPLE_TRANSACTIONS,
        balance,
        snapshot?.accountOpeningBalances ?? { ...EMPTY_ACCOUNT_OPENINGS },
        snapshot?.accountTrackingStartedAt ?? null
      );
    });
    setSnapshot((current) => current && current.userId === userId
      ? { ...current, transactions: [...INITIAL_SAMPLE_TRANSACTIONS], initialBalance: balance }
      : current);
  }, [requireRepository, performSave, snapshot, userId]);

  const clearAllData = useCallback(async () => {
    const repo = requireRepository();
    await performSave(() => repo.clearFinancialData());
    setSnapshot((current) => current && current.userId === userId ? {
      ...current,
      transactions: [],
      initialBalance: 0,
      accountOpeningBalances: { ...EMPTY_ACCOUNT_OPENINGS },
      accountTrackingStartedAt: null,
      balanceAdjustments: [],
    } : current);
  }, [requireRepository, performSave, userId]);

  const transactions = snapshot?.userId === userId ? snapshot.transactions : [];
  const initialBalance = snapshot?.userId === userId ? snapshot.initialBalance : 0;
  const accountOpeningBalances = snapshot?.userId === userId ? snapshot.accountOpeningBalances : { ...EMPTY_ACCOUNT_OPENINGS };
  const accountTrackingStartedAt = snapshot?.userId === userId ? snapshot.accountTrackingStartedAt : null;
  const accountBalances = useMemo(
    () => calculateAccountBalances(transactions, accountOpeningBalances, accountTrackingStartedAt),
    [transactions, accountOpeningBalances, accountTrackingStartedAt]
  );
  const legacyBalance = transactions.reduce((total, item) => {
    if (item.type === 'income') return total + item.amount;
    if (item.type === 'expense') return total - item.amount;
    return total;
  }, initialBalance);
  const availableBalance = accountTrackingStartedAt ? sumAccountBalances(accountBalances) : legacyBalance;
  const today = getTodayDateString();
  const todayTransactions = transactionsForDate(transactions, today).sort((a, b) => getTransactionSortTime(b) - getTransactionSortTime(a));
  const todaySpending = todayTransactions.filter((transaction) => transaction.type === 'expense').reduce((total, transaction) => total + transaction.amount, 0);
  const todayIncome = todayTransactions.filter((transaction) => transaction.type === 'income').reduce((total, transaction) => total + transaction.amount, 0);
  const monthSpending = useMemo(() => {
    const now = new Date();
    const monthPrefix = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    return transactions.filter((transaction) => getTransactionDateKey(transaction.date)?.startsWith(monthPrefix) && transaction.type === 'expense')
      .reduce((total, transaction) => total + transaction.amount, 0);
  }, [transactions]);

  return {
    userId,
    isLoading,
    isReady: !isLoading && Boolean(snapshot && snapshot.userId === userId),
    error,
    refresh,
    saveStatus,
    transactions,
    todayTransactions,
    availableBalance,
    todaySpending,
    todayIncome,
    monthSpending,
    initialBalance,
    accountBalances,
    accountOpeningBalances,
    accountTrackingStartedAt,
    lastBackupDate: snapshot?.userId === userId ? snapshot.lastBackupDate : null,
    lastAccount: snapshot?.userId === userId ? snapshot.lastAccount : null,
    preferences: snapshot?.userId === userId ? snapshot.preferences : {},
    balanceAdjustments: (snapshot?.userId === userId ? snapshot.balanceAdjustments : []) as CloudBalanceAdjustment[],
    onboardingCompleted: snapshot?.userId === userId ? snapshot.onboardingCompleted : false,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    resetToSampleData,
    clearAllData,
    updateInitialBalance,
    saveSimpleModeBalance,
    establishAccountOpeningBalances,
    setOnboardingCompleted,
    completeOnboarding,
    recordBackupTimestamp,
    savePreference,
    restoreFullDataset,
    importAdditionalTransactions,
  };
}
