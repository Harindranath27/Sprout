import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Transaction } from '../types/finance';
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

const STORAGE_KEYS = {
  TRANSACTIONS: 'sprout_transactions_v1',
  INITIAL_BALANCE: 'sprout_initial_balance_v1',
  LAST_BACKUP: 'sprout_last_backup_date_v1',
};

export type StorageSaveStatus = 'saved' | 'saving' | 'error';

export function useFinance() {
  const [storageInitialized, setStorageInitialized] = useState(false);
  const [indexedDbReady, setIndexedDbReady] = useState(false);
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
  const availableBalance = transactions.reduce((acc, curr) => {
    if (curr.type === 'income') {
      return acc + curr.amount;
    } else {
      return acc - curr.amount;
    }
  }, initialBalance);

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
  };

  const updateInitialBalance = (newBalance: number) => {
    setInitialBalance(newBalance);
  };

  const restoreFullDataset = (
    restoredTransactions: Transaction[],
    restoredBalance?: number
  ) => {
    setTransactions(restoredTransactions);
    if (typeof restoredBalance === 'number' && !isNaN(restoredBalance)) {
      setInitialBalance(restoredBalance);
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
    saveStatus,
    lastBackupDate,
    recordBackupTimestamp,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    resetToSampleData,
    clearAllData,
    updateInitialBalance,
    restoreFullDataset,
    importAdditionalTransactions,
  };
}
