import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { pageVariants } from './utils/motionTokens';
import { useFinance } from './hooks/useFinance';
import { Navigation } from './components/Navigation';
import type { NavTab } from './components/Navigation';
import { TodayHero } from './components/TodayHero';
import { FinancialOverviewPanel } from './components/FinancialOverviewPanel';
import { WeeklyConsistency } from './components/WeeklyConsistency';
import { TodayJournal } from './components/TodayJournal';
import { JournalPage } from './components/JournalPage';
import { InsightsPage } from './components/InsightsPage';
import { Reflection } from './components/Reflection';
import { TransactionModal } from './components/TransactionModal';
import { BackupCenterModal } from './components/BackupCenterModal';
import { OnboardingModal } from './components/OnboardingModal';
import { useReducedMotion } from 'motion/react';
import { Plus, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { Transaction } from './types/finance';

const ONBOARDING_COMPLETED_KEY = 'sprout_onboarding_completed_v1';

export const App: React.FC = () => {
  const {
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
  } = useFinance();

  const [currentTab, setCurrentTab] = useState<NavTab>('today');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBackupCenterOpen, setIsBackupCenterOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [showOpening, setShowOpening] = useState(true);
  const [openingReady, setOpeningReady] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dismissedReminder, setDismissedReminder] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  // Short text-only brand intro, followed by the dashboard. It runs on app load, not tab changes.
  useEffect(() => {
    let readyTimer: ReturnType<typeof setTimeout> | undefined;
    let closeTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      const hasCompletedOnboarding = localStorage.getItem(ONBOARDING_COMPLETED_KEY);
      if (!hasCompletedOnboarding && transactions.length === 0) setIsOnboardingOpen(true);
    } catch {
      // Storage restrictions should not block startup.
    }

    if (prefersReducedMotion) {
      setOpeningReady(true);
      setShowOpening(false);
    } else {
      readyTimer = setTimeout(() => setOpeningReady(true), 850);
      closeTimer = setTimeout(() => setShowOpening(false), 1200);
    }
    return () => {
      if (readyTimer) clearTimeout(readyTimer);
      if (closeTimer) clearTimeout(closeTimer);
    };
  }, [prefersReducedMotion]);

  const handleCompleteOnboarding = (customStartingBalance?: number) => {
    try {
      localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
    } catch {
      // ignore
    }
    if (typeof customStartingBalance === 'number' && !isNaN(customStartingBalance)) {
      updateInitialBalance(customStartingBalance);
    }
    setIsOnboardingOpen(false);
    showToast('Welcome to Sprout 🌱 Grow better money habits, one day at a time.');
  };

  const handleSkipOnboarding = () => {
    try {
      localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
    } catch {
      // ignore
    }
    setIsOnboardingOpen(false);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const handleOpenAddModal = () => {
    setEditingTransaction(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (tx: Transaction) => {
    setEditingTransaction(tx);
    setIsModalOpen(true);
  };

  const handleSaveTransaction = (
    txData: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      updateTransaction(existingId, txData);
      showToast(`Updated "${txData.description || txData.category}" ✨`);
    } else {
      addTransaction(txData);
      showToast(
        txData.type === 'expense'
          ? `Logged ₹${txData.amount.toLocaleString('en-IN')} for ${txData.category} 🌱`
          : `Added ₹${txData.amount.toLocaleString('en-IN')} to balance 🌿`
      );
    }
  };

  const handleDeleteWithFeedback = (id: string) => {
    deleteTransaction(id);
    showToast('Entry removed');
  };

  // Calculate 7-day average daily spending for comparison
  const recentDailyAverage = useMemo(() => {
    const now = new Date();
    const past7Days: string[] = [];
    for (let i = 1; i <= 7; i++) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      past7Days.push(d.toISOString().split('T')[0]);
    }

    const pastWeekExpenses = transactions
      .filter((t) => t.type === 'expense' && past7Days.includes(t.date))
      .reduce((sum, t) => sum + t.amount, 0);

    return pastWeekExpenses > 0 ? Math.round(pastWeekExpenses / 7) : 0;
  }, [transactions]);

  const showBackupReminder =
    !dismissedReminder &&
    !lastBackupDate &&
    transactions.length >= 8;

  return (
    <div
      className={`min-h-screen bg-sprout-bg text-sprout-text selection:bg-sprout-soft-green selection:text-sprout-primary font-sans pb-20 transition-opacity duration-300 ${openingReady ? 'opacity-100' : 'opacity-0'}`}
    >
      {/* Permanent Integrated Navigation */}
      <Navigation
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        saveStatus={saveStatus}
        onOpenBackupCenter={() => setIsBackupCenterOpen(true)}
        onResetData={() => {
          resetToSampleData();
          showToast('Sample journal entries restored 🌱');
        }}
        onClearData={() => {
          clearAllData();
          showToast('Fresh clean slate ready ✨');
        }}
      />

      {/* Gentle Non-intrusive Backup Reminder Banner */}
      {showBackupReminder && (
        <div className="max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="p-3.5 sm:px-5 rounded-2xl bg-amber-50/90 border border-amber-200/80 flex items-center justify-between gap-3 text-xs text-amber-900 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>
                You have {transactions.length} transactions recorded. Create a quick backup to keep your money journal safe.
              </span>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setIsBackupCenterOpen(true)}
                className="px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition-colors cursor-pointer"
              >
                Back up now
              </button>
              <button
                onClick={() => setDismissedReminder(true)}
                className="text-amber-700 hover:text-amber-900 px-1.5 py-1 text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Viewport Container */}
      <main className="max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-7">
        <AnimatePresence mode="wait">
          {/* VIEW 1: TODAY HOME */}
          {currentTab === 'today' && (
            <motion.div
              key="today"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-7"
            >
              {/* Expressive Hero Banner with Dynamic Context */}
              <TodayHero
                transactionCount={todayTransactions.length}
                todaySpending={todaySpending}
              />

              {/* Desktop Two-Column Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                {/* PRIMARY MAIN COLUMN: Today's Journal & Contextual Reflection */}
                <div className="lg:col-span-8 space-y-7 order-2 lg:order-1">
                  <TodayJournal
                    transactions={todayTransactions}
                    onEditTransaction={handleOpenEditModal}
                    onDeleteTransaction={handleDeleteWithFeedback}
                    onOpenAddModal={handleOpenAddModal}
                  />

                  <Reflection
                    todaySpending={todaySpending}
                    transactionCount={todayTransactions.length}
                    todayTransactions={todayTransactions}
                  />
                </div>

                {/* SECONDARY COLUMN: Overview Panel, Add Action & Consistency */}
                <div className="lg:col-span-4 space-y-5 order-1 lg:order-2">
                  <FinancialOverviewPanel
                    availableBalance={availableBalance}
                    todaySpending={todaySpending}
                    monthSpending={monthSpending}
                    todayIncome={todayIncome}
                    recentDailyAverage={recentDailyAverage}
                    onUpdateInitialBalance={(diff) => {
                      updateInitialBalance(initialBalance + diff);
                      showToast('Available balance updated');
                    }}
                  />

                  <button
                    onClick={handleOpenAddModal}
                    className="w-full min-h-[72px] py-4 px-6 rounded-2xl bg-sprout-primary hover:bg-sprout-primary-hover text-white font-bold text-base shadow-sm shadow-sprout-primary/20 hover:shadow-md transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-3 cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                      <Plus className="w-5 h-5 text-white" />
                    </div>
                    <span>Add transaction</span>
                  </button>

                  <WeeklyConsistency transactions={transactions} />
                </div>
              </div>
            </motion.div>
          )}

          {/* VIEW 2: DEDICATED JOURNAL */}
          {currentTab === 'journal' && (
            <motion.div
              key="journal"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              <div className="lg:col-span-8 order-2 lg:order-1">
                <JournalPage
                  transactions={transactions}
                  onEditTransaction={handleOpenEditModal}
                  onDeleteTransaction={handleDeleteWithFeedback}
                  onOpenAddModal={handleOpenAddModal}
                />
              </div>

              <div className="lg:col-span-4 space-y-5 order-1 lg:order-2">
                <button
                  onClick={handleOpenAddModal}
                  className="w-full py-4 px-6 rounded-2xl bg-sprout-primary hover:bg-sprout-primary-hover text-white font-bold text-base shadow-sm shadow-sprout-primary/20 hover:shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                  <span>Log new transaction</span>
                </button>

                <FinancialOverviewPanel
                  availableBalance={availableBalance}
                  todaySpending={todaySpending}
                  monthSpending={monthSpending}
                  todayIncome={todayIncome}
                  recentDailyAverage={recentDailyAverage}
                  onUpdateInitialBalance={(diff) => {
                    updateInitialBalance(initialBalance + diff);
                    showToast('Available balance updated');
                  }}
                />

                <WeeklyConsistency transactions={transactions} />
              </div>
            </motion.div>
          )}

          {/* VIEW 3: DEDICATED INSIGHTS & MONEY GARDEN */}
          {currentTab === 'insights' && (
            <motion.div
              key="insights"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <InsightsPage
                transactions={transactions}
                onGoToJournal={() => setCurrentTab('journal')}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Transaction Add / Edit Modal */}
      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTransaction(null);
        }}
        initialTransaction={editingTransaction}
        onSave={handleSaveTransaction}
      />

      {/* Data Safety & Backup Center Modal */}
      <BackupCenterModal
        isOpen={isBackupCenterOpen}
        onClose={() => setIsBackupCenterOpen(false)}
        transactions={transactions}
        initialBalance={initialBalance}
        availableBalance={availableBalance}
        lastBackupDate={lastBackupDate}
        onRecordBackup={(dateStr) => {
          recordBackupTimestamp(dateStr);
          showToast(`Backup created · ${dateStr} 🛡️`);
        }}
        onRestoreFull={(restoredTxs, baseBal) => {
          restoreFullDataset(restoredTxs, baseBal);
          showToast(`Full dataset restored (${restoredTxs.length} entries) 🌱`);
        }}
        onImportAdditional={(newTxs) => {
          importAdditionalTransactions(newTxs);
          showToast(`Imported ${newTxs.length} records into journal ✨`);
        }}
      />

      {/* First-Time Gentle Onboarding Modal */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
        currentInitialBalance={initialBalance}
      />

      <AnimatePresence>
        {showOpening && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-sprout-bg px-5"
            aria-label="Sprout. Grow better money habits."
          >
            <div className="text-center">
              <div className="flex justify-center font-serif text-3xl sm:text-4xl font-semibold tracking-[0.34em] text-[#163E2B]" aria-label="SPROUT">
                {'SPROUT'.split('').map((letter, index) => (
                  <motion.span
                    key={`${letter}-${index}`}
                    aria-hidden="true"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.16, delay: index * 0.075 }}
                  >
                    {letter}
                  </motion.span>
                ))}
              </div>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.28, delay: 0.62 }}
                className="mt-4 font-sans text-sm sm:text-base tracking-wide text-[#456B43]"
              >
                Grow better money habits.
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#26382C] text-white text-xs sm:text-sm font-medium px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 animate-fade-in border border-sprout-soft-green/20">
          <CheckCircle2 className="w-4 h-4 text-[#9BD997]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default App;
