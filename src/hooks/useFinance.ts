import { useState, useEffect, useMemo, useCallback } from 'react';
import type { AccountOpeningBalances, Transaction } from '../types/finance';
import {
  INITIAL_SAMPLE_BALANCE,
  INITIAL_SAMPLE_TRANSACTIONS,
} from '../constants/finance';
import { getTodayDateString } from '../utils/formatters';
import {
  idbSaveTransactions,
  idbGetAllTransactions,
  idbSetMetadata,
  idbGetMetadata,
} from '../utils/indexedDb';
import { calculateAccountBalances, EMPTY_ACCOUNT_OPENINGS, normalizeAccountOpeningBalances, sumAccountBalances } from '../utils/accounting';

const STORAGE_KEYS = {
  TRANSACTIONS: 'sprout_transactions_v1',
  INITIAL_BALANCE: 'sprout_initial_balance_v1',
  LAST_BACKUP: 'sprout_last_backup_date_v1',
  ACCOUNT_OPENINGS: 'sprout_account_openings_v1',
  ACCOUNT_TRACKING_STARTED_AT: 'sprout_account_tracking_started_at_v1',
};

export type StorageSaveStatus = 'saved' | 'saving' | 'error';

export function useFinance() {
  const [storageInitialized, setStorageInitialized] = useState(false);
  const [indexedDbReady, setIndexedDbReady] = useState(false);
  const [accountOpeningBalances, setAccountOpeningBalances] = useState<AccountOpeningBalances>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.ACCOUNT_OPENINGS);
      if (stored) return normalizeAccountOpeningBalances(JSON.parse(stored)) ?? { ...EMPTY_ACCOUNT_OPENINGS };
    } catch { /* use empty values until the user establishes balances */ }
    return { ...EMPTY_ACCOUNT_OPENINGS };
  });
  const [accountTrackingStartedAt, setAccountTrackingStartedAt] = useState<number | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.ACCOUNT_TRACKING_STARTED_AT);
      const timestamp = stored ? Number(stored) : NaN;
      return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : null;
    } catch { return null; }
  });
  const [saveStatus, setSaveStatus] = useState<StorageSaveStatus>('saved');
  const [lastBackupDate, setLastBackupDate] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.LAST_BACKUP);
    } catch {
      return null;
    }
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      if (saved) {
        return JSON.parse(saved);
      }
      return [];
    } catch {
      return [];
    }
  });

  const [initialBalance, setInitialBalance] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.INITIAL_BALANCE);
      if (saved !== null) {
        return Number(saved);
      }
      return 0;
    } catch {
      return 0;
    }
  });

  // Dual-persistence migration check on startup
  useEffect(() => {
    let isMounted = true;
    async function initIndexedDBStorage() {
      try {
        const idbTxs = await idbGetAllTransactions();
        const [idbInitialBalance, idbBackupDate] = await Promise.all([
          idbGetMetadata<number>('initialBalance'),
          idbGetMetadata<string>('lastBackupDate'),
        ]);
        const lsData = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
        const localBalance = localStorage.getItem(STORAGE_KEYS.INITIAL_BALANCE);
        if (idbTxs.length > 0) {
          // Existing local data is authoritative; restore from IndexedDB only when absent.
          if (lsData === null && isMounted) {
            setTransactions(idbTxs);
          }
        } else if (lsData === null && isMounted) {
          setTransactions([]);
        }
        if (localBalance === null && typeof idbInitialBalance === 'number' && isMounted) {
          setInitialBalance(idbInitialBalance);
        }

        const localAccountOpenings = localStorage.getItem(STORAGE_KEYS.ACCOUNT_OPENINGS);
        const localTrackingStartedAt = localStorage.getItem(STORAGE_KEYS.ACCOUNT_TRACKING_STARTED_AT);
        if (localAccountOpenings === null) {
          const storedOpenings = await idbGetMetadata<AccountOpeningBalances>('accountOpeningBalances');
          const normalized = normalizeAccountOpeningBalances(storedOpenings);
          if (normalized && isMounted) setAccountOpeningBalances(normalized);
        }
        if (localTrackingStartedAt === null) {
          const storedStart = await idbGetMetadata<number>('accountTrackingStartedAt');
          if (typeof storedStart === 'number' && Number.isFinite(storedStart) && storedStart > 0 && isMounted) setAccountTrackingStartedAt(storedStart);
        }

        if (idbBackupDate && isMounted && !lastBackupDate) {
          setLastBackupDate(idbBackupDate);
        }
        if (isMounted) setIndexedDbReady(true);
      } catch (err) {
        console.warn('Initial storage check notice:', err);
      } finally {
        if (isMounted) setStorageInitialized(true);
      }
    }
    initIndexedDBStorage();
    return () => {
      isMounted = false;
    };
  }, []);

  // Save to both LocalStorage AND IndexedDB whenever transactions change
  useEffect(() => {
    if (!storageInitialized) return;
    setSaveStatus('saving');
    const timer = setTimeout(async () => {
      try {
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
        if (indexedDbReady) await idbSaveTransactions(transactions);
        setSaveStatus('saved');
      } catch (e) {
        console.error('Failed to persist transactions', e);
        setSaveStatus('error');
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [transactions, storageInitialized, indexedDbReady]);

  // Save initial balance to both
  useEffect(() => {
    if (!storageInitialized) return;
    try {
      localStorage.setItem(STORAGE_KEYS.INITIAL_BALANCE, initialBalance.toString());
      if (indexedDbReady) void idbSetMetadata('initialBalance', initialBalance);
    } catch (e) {
      console.error('Failed to save initial balance to localStorage', e);
    }
  }, [initialBalance, storageInitialized, indexedDbReady]);

  useEffect(() => {
    if (!storageInitialized || !accountTrackingStartedAt) return;
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNT_OPENINGS, JSON.stringify(accountOpeningBalances));
      localStorage.setItem(STORAGE_KEYS.ACCOUNT_TRACKING_STARTED_AT, String(accountTrackingStartedAt));
      if (indexedDbReady) {
        void idbSetMetadata('accountOpeningBalances', accountOpeningBalances);
        void idbSetMetadata('accountTrackingStartedAt', accountTrackingStartedAt);
      }
    } catch (err) {
      console.error('Failed to save account balances', err);
    }
  }, [accountOpeningBalances, accountTrackingStartedAt, storageInitialized, indexedDbReady]);

  const recordBackupTimestamp = useCallback((dateStr: string) => {
    setLastBackupDate(dateStr);
    try {
      localStorage.setItem(STORAGE_KEYS.LAST_BACKUP, dateStr);
      idbSetMetadata('lastBackupDate', dateStr);
    } catch (err) {
      console.warn('Could not record backup timestamp:', err);
    }
  }, []);

  // Derived metrics
  const accountBalances = useMemo(
    () => calculateAccountBalances(transactions, accountOpeningBalances, accountTrackingStartedAt),
    [transactions, accountOpeningBalances, accountTrackingStartedAt]
  );
  const legacyBalance = transactions.reduce((acc, curr) => {
    if (curr.type === 'income') return acc + curr.amount;
    if (curr.type === 'expense') return acc - curr.amount;
    return acc;
  }, initialBalance);
  const availableBalance = accountTrackingStartedAt ? sumAccountBalances(accountBalances) : legacyBalance;

  const todayStr = getTodayDateString();

  const todayTransactions = transactions
    .filter((tx) => tx.date === todayStr)
    .sort((a, b) => b.createdAt - a.createdAt);

  const todaySpending = todayTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const todayIncome = todayTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const monthSpending = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    const monthPrefix = `${currentYear}-${currentMonth}`;

    return transactions
      .filter((tx) => tx.date.startsWith(monthPrefix) && tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [transactions]);

  const addTransaction = (newTx: Omit<Transaction, 'id' | 'createdAt'>) => {
    const tx: Transaction = {
      ...newTx,
      id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: Date.now(),
    };
    setTransactions((prev) => [tx, ...prev]);
  };

  const updateTransaction = (
    id: string,
    updatedFields: Partial<Omit<Transaction, 'id' | 'createdAt'>>
  ) => {
    setTransactions((prev) =>
      prev.map((tx) => (tx.id === id ? { ...tx, ...updatedFields } : tx))
    );
  };

  const deleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  const resetToSampleData = () => {
    setTransactions(INITIAL_SAMPLE_TRANSACTIONS);
    setInitialBalance(INITIAL_SAMPLE_BALANCE + 620);
  };

  const clearAllData = () => {
    setTransactions([]);
    setInitialBalance(0);
    setAccountOpeningBalances({ ...EMPTY_ACCOUNT_OPENINGS });
    setAccountTrackingStartedAt(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.ACCOUNT_OPENINGS);
      localStorage.removeItem(STORAGE_KEYS.ACCOUNT_TRACKING_STARTED_AT);
    } catch { /* storage remains best-effort */ }
    void idbSetMetadata('accountOpeningBalances', null);
    void idbSetMetadata('accountTrackingStartedAt', null);
  };

  const updateInitialBalance = (newBalance: number) => {
    setInitialBalance(newBalance);
  };

  const establishAccountOpeningBalances = (balances: AccountOpeningBalances) => {
    setAccountOpeningBalances(balances);
    setAccountTrackingStartedAt(Date.now());
  };

  const restoreFullDataset = (
    restoredTransactions: Transaction[],
    restoredBalance?: number,
    restoredAccountOpeningBalances?: AccountOpeningBalances,
    restoredAccountTrackingStartedAt?: number | null
  ) => {
    setTransactions(restoredTransactions);
    if (typeof restoredBalance === 'number' && !isNaN(restoredBalance)) {
      setInitialBalance(restoredBalance);
    }
    // Backups made before account tracking are still restorable without erasing current account setup.
    const normalizedOpenings = normalizeAccountOpeningBalances(restoredAccountOpeningBalances);
    if (normalizedOpenings && typeof restoredAccountTrackingStartedAt === 'number') {
      setAccountOpeningBalances(normalizedOpenings);
      setAccountTrackingStartedAt(restoredAccountTrackingStartedAt);
    }
  };

  const importAdditionalTransactions = (newTxs: Transaction[]) => {
    setTransactions((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const deduplicatedNew = newTxs.filter((t) => !existingIds.has(t.id));
      return [...deduplicatedNew, ...prev];
    });
  };

  return {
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
    saveStatus,
    lastBackupDate,
    recordBackupTimestamp,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    resetToSampleData,
    clearAllData,
    updateInitialBalance,
    establishAccountOpeningBalances,
    restoreFullDataset,
    importAdditionalTransactions,
  };
}
