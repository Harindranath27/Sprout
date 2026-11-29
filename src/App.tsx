import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { pageVariants } from './utils/motionTokens';
import { useCloudFinance } from './hooks/useCloudFinance';
import { useAuth } from './auth/AuthProvider';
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
import { addDaysToDateKey, getTransactionDateKey } from './utils/dateUtils';
import { getTodayDateString } from './utils/formatters';
import { hasSeenWelcomeIntro, WELCOME_INTRO_PREFERENCE } from './utils/welcomeIntro';

export const App: React.FC = () => {
  const {
    isLoading: isCloudLoading,
    isReady: isCloudReady,
    userId,
    preferences,
    error: cloudError,
    refresh: refreshCloudData,
    transactions,
    todayTransactions,
    availableBalance,
    todaySpending,
    todayIncome,
    monthSpending,
    initialBalance,
    balanceAdjustments,
    accountBalances,
    accountOpeningBalances,
    accountTrackingStartedAt,
    saveStatus,
    lastBackupDate,
    lastAccount,
    onboardingCompleted,
    recordBackupTimestamp,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    resetToSampleData,
    clearAllData,
    establishAccountOpeningBalances,
    saveSimpleModeBalance,
    setOnboardingCompleted,
    completeOnboarding,
    restoreFullDataset,
    importAdditionalTransactions,
    savePreference,
  } = useCloudFinance();
  const { session, signOut, isSigningOut, error: authError } = useAuth();

  const [currentTab, setCurrentTab] = useState<NavTab>('today');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBackupCenterOpen, setIsBackupCenterOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [welcomeIntro, setWelcomeIntro] = useState<{ userId: string; visible: boolean } | null>(null);
  const [welcomeReplayKey, setWelcomeReplayKey] = useState(0);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dismissedReminder, setDismissedReminder] = useState(false);
  const [dataAction, setDataAction] = useState<'sample' | 'clear' | null>(null);
  const [dataActionError, setDataActionError] = useState<string | null>(null);
  const dataActionLock = useRef(false);
  const settingsScrollPending = useRef(false);
  const prefersReducedMotion = useReducedMotion();
  const processedIntroUser = useRef<string | null>(null);
  const introFinishLock = useRef(false);
  const welcomeVideoRef = useRef<HTMLVideoElement | null>(null);
  const showWelcomeIntro = Boolean(userId && welcomeIntro?.userId === userId && welcomeIntro.visible);

  // The preference is loaded with this user's cloud snapshot, so accounts never share intro state.
  useLayoutEffect(() => {
    if (!isCloudReady || !userId || processedIntroUser.current === userId) return;
    processedIntroUser.current = userId;
    introFinishLock.current = false;
    setWelcomeIntro({ userId, visible: !hasSeenWelcomeIntro(preferences) });
  }, [isCloudReady, userId, preferences]);

  const finishWelcomeIntro = () => {
    if (!userId || introFinishLock.current) return;
    introFinishLock.current = true;
    welcomeVideoRef.current?.pause();
    setWelcomeIntro({ userId, visible: false });
    void savePreference(WELCOME_INTRO_PREFERENCE, true)
      .catch(() => showToast('You can continue to Sprout. The welcome intro may appear again next time if this preference could not be saved.'))
      .finally(() => { introFinishLock.current = false; });
  };

  const replayWelcomeIntro = () => {
    if (!userId) return;
    introFinishLock.current = false;
    setWelcomeReplayKey((key) => key + 1);
    setWelcomeIntro({ userId, visible: true });
  };

  useEffect(() => {
    if (!showWelcomeIntro) return;
    const video = welcomeVideoRef.current;
    if (!video) return;
    void video.play().catch(finishWelcomeIntro);
  }, [showWelcomeIntro, welcomeReplayKey]);

  useEffect(() => {
    if (currentTab !== 'today' || !settingsScrollPending.current) return;
    settingsScrollPending.current = false;
    requestAnimationFrame(() => document.getElementById('money-available-panel')?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    }));
  }, [currentTab, prefersReducedMotion]);

  useEffect(() => {
    if (!isCloudReady) return;
    setIsOnboardingOpen(!onboardingCompleted && transactions.length === 0);
  }, [isCloudReady, onboardingCompleted, transactions.length]);

  const handleCompleteOnboarding = async (customStartingBalance?: number) => {
    await completeOnboarding(customStartingBalance);
    setIsOnboardingOpen(false);
    showToast('Welcome to Sprout 🌱 Grow better money habits, one day at a time.');
  };

  const handleSkipOnboarding = async () => {
    await setOnboardingCompleted(true);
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

  const handleOpenFinancialSettings = () => {
    if (currentTab === 'today') {
      document.getElementById('money-available-panel')?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
      return;
    }
    settingsScrollPending.current = true;
    setCurrentTab('today');
  };

  const handleSaveTransaction = async (
    txData: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string,
    requestId?: string
  ) => {
    if (existingId) {
      await updateTransaction(existingId, txData);
      showToast(`Updated "${txData.description || txData.category}" ✨`);
    } else {
      await addTransaction(txData, requestId);
      showToast(
        txData.type === 'expense'
          ? `Logged ₹${txData.amount.toLocaleString('en-IN')} for ${txData.category} 🌱`
          : `Added ₹${txData.amount.toLocaleString('en-IN')} to balance 🌿`
      );
    }
    if (txData.account && txData.account !== 'unassigned') {
      try { await savePreference('last_account', txData.account); } catch { /* Cloud error remains visible in the sync banner. */ }
    }
  };

  const handleDeleteWithFeedback = async (id: string) => {
    try {
      await deleteTransaction(id);
      showToast('Entry removed');
    } catch (error) {
      showToast(error instanceof Error ? `Could not delete entry: ${error.message}` : 'Could not delete entry. Please try again.');
      throw error;
    }
  };

  const handleSaveAccountOpeningBalances = async (balances: import('./types/finance').AccountOpeningBalances) => {
    await establishAccountOpeningBalances(balances);
    showToast('Account balances set. Older entries remain unchanged.');
  };

  const handleSaveSimpleModeBalance = async (baseBalance: number) => {
    await saveSimpleModeBalance(baseBalance);
    showToast('Simple total balance updated.');
  };

  const handleResetToSampleData = async () => {
    if (dataActionLock.current || !window.confirm('Replace all transactions and the starting balance in this signed-in account with Sprout sample data? Existing financial data will be replaced.')) return;
    dataActionLock.current = true;
    setDataAction('sample');
    setDataActionError(null);
    try {
      await resetToSampleData();
      showToast('Sample journal entries restored 🌱');
    } catch (error) {
      setDataActionError(`Sample data was not confirmed as restored. Reload your account before continuing. ${error instanceof Error ? error.message : ''}`);
      await refreshCloudData();
    } finally {
      dataActionLock.current = false;
      setDataAction(null);
    }
  };

  const handleClearAllData = async () => {
    if (dataActionLock.current || !window.confirm('Clear this signed-in account’s transactions, account openings, balance adjustments, and initial balance?')) return;
    dataActionLock.current = true;
    setDataAction('clear');
    setDataActionError(null);
    try {
      await clearAllData();
      showToast('Fresh clean slate ready ✨');
    } catch (error) {
      const failure = error instanceof Error ? error.message : 'A cloud operation failed.';
      await refreshCloudData();
      setDataActionError(`Clearing may have completed only partially. The app attempted to reload cloud state; verify it before retrying. ${failure}`);
    } finally {
      dataActionLock.current = false;
      setDataAction(null);
    }
  };

  // Calculate 7-day average daily spending for comparison
  const recentDailyAverage = useMemo(() => {
    const todayKey = getTodayDateString();
    const past7Days: string[] = [];
    for (let i = 1; i <= 7; i++) {
      past7Days.push(addDaysToDateKey(todayKey, -i));
    }

    const pastWeekExpenses = transactions
      .filter((t) => t.type === 'expense' && past7Days.includes(getTransactionDateKey(t.date) ?? ''))
      .reduce((sum, t) => sum + t.amount, 0);

    return pastWeekExpenses > 0 ? Math.round(pastWeekExpenses / 7) : 0;
  }, [transactions]);

  const showBackupReminder =
    !dismissedReminder &&
    !lastBackupDate &&
    transactions.length >= 8;

  if (isCloudLoading) {
    return <main className="nature-grain flex min-h-screen items-center justify-center bg-sprout-bg p-5"><div role="status" className="rounded-3xl border border-[#E3DEC9] bg-sprout-surface px-8 py-7 text-center shadow-sm"><div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-sprout-soft-green border-t-sprout-primary" /><p className="text-sm font-semibold text-sprout-muted">Loading your private Sprout data…</p></div></main>;
  }

  if (!isCloudReady) {
    return <main className="nature-grain flex min-h-screen items-center justify-center bg-sprout-bg p-5"><section className="max-w-lg space-y-4 rounded-3xl border border-[#E3DEC9] bg-sprout-surface p-7 shadow-sm"><h1 className="font-serif text-2xl font-semibold text-sprout-text">Your cloud journal didn’t load</h1><p role="alert" className="text-sm leading-relaxed text-sprout-muted">{cloudError || authError || 'We could not verify your private account data.'}</p><div className="flex flex-wrap gap-3"><button type="button" onClick={() => void refreshCloudData()} className="rounded-xl bg-sprout-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-sprout-primary-hover">Try again</button><button type="button" onClick={() => void signOut()} disabled={isSigningOut} className="rounded-xl border border-[#DED8C7] bg-white px-4 py-2.5 text-sm font-bold text-sprout-text disabled:opacity-60">{isSigningOut ? 'Signing out…' : 'Sign out'}</button></div></section></main>;
  }

  return (
    <div
      className="min-h-screen bg-sprout-bg text-sprout-text selection:bg-sprout-soft-green selection:text-sprout-primary font-sans pb-20"
    >
      {/* Permanent Integrated Navigation */}
      <Navigation
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        saveStatus={saveStatus}
        onOpenSettings={handleOpenFinancialSettings}
        onReplayIntro={replayWelcomeIntro}
        accountName={String(session?.user.user_metadata?.full_name ?? session?.user.user_metadata?.name ?? '')}
        accountEmail={session?.user.email ?? ''}
        accountAvatarUrl={typeof session?.user.user_metadata?.avatar_url === 'string' ? session.user.user_metadata.avatar_url : typeof session?.user.user_metadata?.picture === 'string' ? session.user.user_metadata.picture : null}
        onSignOut={() => { void signOut(); }}
        isSigningOut={isSigningOut}
        onOpenBackupCenter={() => setIsBackupCenterOpen(true)}
        onResetData={() => { void handleResetToSampleData(); }}
        onClearData={() => { void handleClearAllData(); }}
        isDataActionInProgress={dataAction !== null}
      />

      {dataAction && <div role="status" className="mx-auto mt-3 max-w-5xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{dataAction === 'clear' ? 'Clearing this account’s financial data…' : 'Replacing this account’s data with sample entries…'}</div>}
      {dataActionError && <div role="alert" className="mx-auto mt-3 max-w-5xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{dataActionError}<button type="button" onClick={() => { setDataActionError(null); void refreshCloudData(); }} className="ml-3 rounded-lg border border-rose-300 bg-white px-2 py-1 text-xs font-bold">Reload account data</button></div>}

      {(cloudError || authError) && <div role="alert" className="mx-auto mt-3 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>Account or cloud issue: {cloudError || authError}. Changes are not marked saved until the cloud confirms them.</span><button type="button" onClick={() => void refreshCloudData()} className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-800">Reload from cloud</button></div>}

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
                    accountBalances={accountBalances}
                    initialBalance={initialBalance}
                    transactions={transactions}
                    accountTrackingConfigured={accountTrackingStartedAt !== null}
                    onSaveAccountOpeningBalances={handleSaveAccountOpeningBalances}
                    onSaveSimpleModeBalance={handleSaveSimpleModeBalance}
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
                  accountBalances={accountBalances}
                  initialBalance={initialBalance}
                  transactions={transactions}
                  accountTrackingConfigured={accountTrackingStartedAt !== null}
                  onSaveAccountOpeningBalances={handleSaveAccountOpeningBalances}
                  onSaveSimpleModeBalance={handleSaveSimpleModeBalance}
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
        preferredAccount={lastAccount}
      />

      {/* Data Safety & Backup Center Modal */}
      <BackupCenterModal
        isOpen={isBackupCenterOpen}
        onClose={() => setIsBackupCenterOpen(false)}
        transactions={transactions}
        initialBalance={initialBalance}
        availableBalance={availableBalance}
        accountOpeningBalances={accountOpeningBalances}
        accountBalances={accountBalances}
        balanceAdjustments={balanceAdjustments}
        accountTrackingStartedAt={accountTrackingStartedAt}
        lastBackupDate={lastBackupDate}
        accountIdentity={`${session?.user.email ?? 'Signed-in account'} (user ID ${session?.user.id ?? 'unavailable'})`}
        sourceAccount={{
          userId: session?.user.id ?? 'unavailable',
          ...(session?.user.email ? { email: session.user.email } : {}),
          ...(typeof session?.user.user_metadata?.full_name === 'string' ? { displayName: session.user.user_metadata.full_name } : {}),
        }}
        onRecordBackup={async (dateStr) => {
          await recordBackupTimestamp(dateStr);
          showToast(`Backup created · ${dateStr} 🛡️`);
        }}
        onRestoreFull={async (restoredTxs, baseBal, openings, trackingStartedAt) => {
          await restoreFullDataset(restoredTxs, baseBal, openings, trackingStartedAt);
          showToast(`Full dataset restored (${restoredTxs.length} entries) 🌱`);
        }}
        onImportAdditional={async (newTxs) => {
          const count = await importAdditionalTransactions(newTxs);
          showToast(`Imported ${count} records into journal ✨`);
          return count;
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
        {showWelcomeIntro && (
          <motion.div
            key={`${userId}-${welcomeReplayKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.08 : 0.48, ease: 'easeInOut' }}
            className="fixed inset-0 z-[60] flex min-h-screen items-center justify-center overflow-y-auto bg-[#F5F2E9] px-4 py-8 sm:px-8"
          >
            <section className="w-full max-w-5xl text-center" aria-label="Sprout welcome intro">
              <p className="mb-4 font-serif text-xl font-semibold tracking-wide text-[#163E2B] sm:text-2xl">Welcome to Sprout</p>
              <div className="mx-auto aspect-video w-full overflow-hidden rounded-2xl border border-[#E3DEC9] bg-[#EFEADB] shadow-[0_24px_80px_rgba(38,56,44,0.16)] sm:rounded-3xl">
                <video
                  ref={welcomeVideoRef}
                  src="/sprout-welcome-intro.mp4"
                  autoPlay
                  muted
                  playsInline
                  preload="auto"
                  aria-label="Sprout logo animation"
                  onEnded={finishWelcomeIntro}
                  onError={finishWelcomeIntro}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="mt-5 flex flex-col items-center gap-2 sm:mt-6">
                <p className="text-sm text-[#456B43] sm:text-base">Grow better money habits, one day at a time.</p>
                <button type="button" onClick={finishWelcomeIntro} className="mt-2 min-h-11 rounded-full border border-[#BFCDB7] bg-white/80 px-6 text-sm font-semibold text-[#254E35] shadow-sm transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#254E35]">
                  Skip intro
                </button>
              </div>
            </section>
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
