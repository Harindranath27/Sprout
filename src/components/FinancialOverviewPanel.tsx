import React, { useEffect, useState } from 'react';
import { AnimatedCounter } from './AnimatedCounter';
import { Wallet, TrendingDown, CalendarDays, Check, ArrowUpRight, ArrowDownRight, Banknote, Smartphone, Landmark, LoaderCircle } from 'lucide-react';
import type { AccountOpeningBalances } from '../types/finance';
import { TRACKED_ACCOUNTS } from '../constants/finance';
import { validateMoneyInput } from '../utils/moneyValidation';
import type { Transaction } from '../types/finance';
import { getSimpleModeInitialBalance } from '../utils/balanceEntry';

interface FinancialOverviewPanelProps {
  availableBalance: number;
  todaySpending: number;
  monthSpending: number;
  todayIncome?: number;
  recentDailyAverage?: number; // Calculated recent daily average
  accountBalances?: AccountOpeningBalances;
  initialBalance?: number;
  transactions: Transaction[];
  accountTrackingConfigured?: boolean;
  onSaveAccountOpeningBalances?: (balances: AccountOpeningBalances) => Promise<void>;
  onSaveSimpleModeBalance?: (baseBalance: number) => Promise<void>;
}

export const FinancialOverviewPanel: React.FC<FinancialOverviewPanelProps> = ({
  availableBalance,
  todaySpending,
  monthSpending,
  todayIncome = 0,
  recentDailyAverage = 0,
  accountBalances = { cash: 0, upi: 0, bank: 0 },
  initialBalance = 0,
  transactions,
  accountTrackingConfigured = false,
  onSaveAccountOpeningBalances,
  onSaveSimpleModeBalance,
}) => {
  const [balanceMode, setBalanceMode] = useState<'simple' | 'detailed'>(accountTrackingConfigured ? 'detailed' : 'simple');
  const [isEditingBalance, setIsEditingBalance] = useState(false);
  const [accountInputs, setAccountInputs] = useState<Record<keyof AccountOpeningBalances, string>>({ cash: '0', upi: '0', bank: '0' });
  const [accountInputError, setAccountInputError] = useState('');
  const [simpleTotalInput, setSimpleTotalInput] = useState('');
  const [isSavingBalance, setIsSavingBalance] = useState(false);

  useEffect(() => {
    if (!isEditingBalance) setBalanceMode(accountTrackingConfigured ? 'detailed' : 'simple');
  }, [accountTrackingConfigured, isEditingBalance]);

  const handleChooseMode = (mode: 'simple' | 'detailed') => {
    setBalanceMode(mode);
    setAccountInputError('');
    setSimpleTotalInput(String(availableBalance));
    setAccountInputs(accountTrackingConfigured
      ? { cash: String(accountBalances.cash), upi: String(accountBalances.upi), bank: String(accountBalances.bank) }
      : { cash: '0', upi: '0', bank: '0' });
    setIsEditingBalance(true);
  };

  const handleSaveBalance = async () => {
    setAccountInputError('');
    if (balanceMode === 'simple') {
      const parsedTotal = validateMoneyInput(simpleTotalInput, true);
      if (parsedTotal.value === null) {
        setAccountInputError(parsedTotal.error ?? 'Enter a valid total balance.');
        return;
      }
      const baseBalance = getSimpleModeInitialBalance(parsedTotal.value, transactions);
      const parsedBase = validateMoneyInput(String(baseBalance), true);
      if (parsedBase.value === null) {
        setAccountInputError('That total is outside the supported balance range.');
        return;
      }
      setIsSavingBalance(true);
      try {
        if (!onSaveSimpleModeBalance) throw new Error('Simple balance entry is unavailable.');
        await onSaveSimpleModeBalance(parsedBase.value);
        setIsEditingBalance(false);
      } catch (error) {
        setAccountInputError(error instanceof Error ? error.message : 'Could not save the total balance. Please try again.');
      } finally {
        setIsSavingBalance(false);
      }
      return;
    }

    const parsedValues = Object.entries(accountInputs).map(([key, value]) => [key, validateMoneyInput(value, true)] as const);
    if (parsedValues.some(([, result]) => result.value === null)) {
      setAccountInputError('Enter valid Cash, UPI / GPay, and Bank balances with no more than two decimal places.');
      return;
    }
    const values = Object.fromEntries(parsedValues.map(([key, result]) => [key, result.value])) as AccountOpeningBalances;
    setIsSavingBalance(true);
    try {
      if (!onSaveAccountOpeningBalances) throw new Error('Account balance entry is unavailable.');
      await onSaveAccountOpeningBalances(values);
      setIsEditingBalance(false);
    } catch (error) {
      setAccountInputError(error instanceof Error ? error.message : 'Could not save account balances. Please try again.');
    } finally {
      setIsSavingBalance(false);
    }
  };

  // Safe daily comparison (only if average is meaningful > 0 and user has spent)
  const spendingDiff = todaySpending - recentDailyAverage;

  return (
    <div id="money-available-panel" className="bg-sprout-surface rounded-3xl border border-[#E3DEC9] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
      {/* Top Banner / Money Available Card */}
      <div className="relative p-6 sm:p-7 bg-gradient-to-br from-[#FFFCF5] via-[#FAF6ED] to-[#F1F6EC] border-b border-[#E8E3D3]">
        {/* Subtle decorative leaf accent in background */}
        <div className="absolute top-4 right-5 pointer-events-none opacity-[0.12]" aria-hidden="true">
          <svg width="76" height="76" viewBox="0 0 100 100" fill="none">
            <path
              d="M20 80 C20 40 50 20 80 20 C80 50 60 80 20 80 Z"
              fill="#456B43"
            />
          </svg>
        </div>

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-sprout-soft-green/60 text-sprout-primary flex items-center justify-center">
                <Wallet className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold tracking-wider text-sprout-muted uppercase">
                Money Available
              </span>
            </div>

            {(onSaveAccountOpeningBalances || onSaveSimpleModeBalance) && <div role="group" aria-label="Balance entry mode" className="flex rounded-xl border border-[#DED8C7] bg-white p-0.5 text-[11px]">
              <button type="button" aria-pressed={balanceMode === 'simple'} onClick={() => handleChooseMode('simple')} className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors ${balanceMode === 'simple' ? 'bg-sprout-primary text-white' : 'text-sprout-muted hover:text-sprout-text'}`}>Simple total</button>
              <button type="button" aria-pressed={balanceMode === 'detailed'} onClick={() => handleChooseMode('detailed')} className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors ${balanceMode === 'detailed' ? 'bg-sprout-primary text-white' : 'text-sprout-muted hover:text-sprout-text'}`}>By account</button>
            </div>}
          </div>

          <div className="mt-3 flex items-baseline">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-sprout-text tracking-tight font-sans">
                <AnimatedCounter value={availableBalance} prefix="₹" />
              </h2>
          </div>

          <p className="mt-1.5 text-xs text-sprout-muted">{accountTrackingConfigured ? 'Total across Cash, UPI / GPay, and Bank Account.' : 'Your current total; enter it without an account breakdown.'}</p>
          {!accountTrackingConfigured && <p className="mt-2 text-[11px] text-sprout-muted">Starting balance: ₹{initialBalance.toLocaleString('en-IN')}</p>}
        </div>
      </div>

      <div className="p-4 sm:p-5 border-b border-[#EAE5D8]">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {TRACKED_ACCOUNTS.map((account) => {
            const Icon = account.id === 'cash' ? Banknote : account.id === 'upi' ? Smartphone : Landmark;
            return <div key={account.id} className="min-w-0 rounded-2xl bg-[#FAF7EF] border border-[#EAE5D8] p-2.5 sm:p-3">
              <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold text-sprout-muted truncate"><Icon className="w-3.5 h-3.5 text-sprout-primary shrink-0"/><span className="truncate">{account.label}</span></div>
              <div className="mt-1 text-sm sm:text-base font-bold text-sprout-text truncate">{accountTrackingConfigured ? `₹${accountBalances[account.id].toLocaleString('en-IN')}` : 'Not tracked'}</div>
            </div>;
          })}
        </div>

        {isEditingBalance && <div className="mt-3 space-y-3 rounded-2xl bg-[#FAF7EF] p-3 border border-[#EAE5D8]">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-sprout-text">{balanceMode === 'simple' ? 'Set your total available now' : 'Set balances for each account'}</p>
            <p className="text-[11px] text-sprout-muted leading-relaxed">{balanceMode === 'simple' ? `Your transaction history stays intact. Sprout adjusts the starting amount so this total matches, then future entries update it as usual.${accountTrackingConfigured ? ' Saved account opening amounts are kept but no longer drive the total; enter current account balances later to turn detailed tracking back on.' : ''}` : 'Enter each account’s current balance. Their sum becomes Money Available; earlier transaction history stays intact and is not counted again.'}</p>
          </div>
          {balanceMode === 'simple' ? <label className="block text-[11px] font-semibold text-sprout-muted">Total available<input type="number" step="0.01" inputMode="decimal" value={simpleTotalInput} onChange={(event) => setSimpleTotalInput(event.target.value)} placeholder="0.00" className="mt-1 w-full rounded-xl border border-[#DED8C7] bg-white px-3 py-2.5 text-base font-semibold text-sprout-text focus:outline-none focus:border-sprout-primary focus:ring-2 focus:ring-sprout-primary/15" /></label> : <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {TRACKED_ACCOUNTS.map((account) => <label key={account.id} className="text-[11px] font-semibold text-sprout-muted">{account.label}<input type="number" step="0.01" inputMode="decimal" value={accountInputs[account.id]} onChange={(event) => setAccountInputs((current) => ({ ...current, [account.id]: event.target.value }))} placeholder="0.00" className="mt-1 w-full rounded-xl border border-[#DED8C7] bg-white px-2.5 py-2.5 text-sm text-sprout-text focus:outline-none focus:border-sprout-primary focus:ring-2 focus:ring-sprout-primary/15" /></label>)}
          </div>}
          {accountInputError && <p role="alert" className="text-xs text-rose-700">{accountInputError}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {balanceMode === 'detailed' && <span className="text-xs font-semibold text-sprout-text">New total: ₹{Object.values(accountInputs).reduce((sum, value) => sum + (Number(value) || 0), 0).toLocaleString('en-IN')}</span>}
            <div className="ml-auto flex justify-end gap-2">
              <button type="button" onClick={() => { setIsEditingBalance(false); setBalanceMode(accountTrackingConfigured ? 'detailed' : 'simple'); }} disabled={isSavingBalance} className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-sprout-muted hover:bg-gray-100 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={() => void handleSaveBalance()} disabled={isSavingBalance} className="flex items-center gap-1.5 rounded-xl bg-sprout-primary px-3 py-2 text-xs font-bold text-white hover:bg-sprout-primary-hover disabled:opacity-60">{isSavingBalance ? <LoaderCircle className="h-4 w-4 animate-spin"/> : <Check className="w-4 h-4"/>}{isSavingBalance ? 'Saving…' : balanceMode === 'simple' ? 'Save total' : 'Save account balances'}</button>
            </div>
          </div>
        </div>}
      </div>

      {/* Bottom Subdivided Metrics: Today's Spending & This Month */}
      <div className="grid grid-cols-2 divide-x divide-[#EAE5D8] bg-sprout-surface">
        {/* Today's Spending with Recent Daily Average Comparison */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase text-sprout-muted mb-1">
            <TrendingDown className="w-3.5 h-3.5 text-sprout-coral" />
            <span>Today's Spending</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-sprout-text tracking-tight">
            <AnimatedCounter value={todaySpending} prefix="₹" />
          </div>

          <div className="text-[11px] text-sprout-muted mt-1 leading-snug">
            {todaySpending === 0 ? (
              <span>Nothing spent yet</span>
            ) : recentDailyAverage > 0 ? (
              <span className="flex items-center gap-1">
                {spendingDiff > 0 ? (
                  <>
                    <ArrowUpRight className="w-3 h-3 text-sprout-coral inline" />
                    <span>₹{Math.round(spendingDiff)} over 7-day avg</span>
                  </>
                ) : (
                  <>
                    <ArrowDownRight className="w-3 h-3 text-sprout-primary inline" />
                    <span>₹{Math.round(Math.abs(spendingDiff))} under 7-day avg</span>
                  </>
                )}
              </span>
            ) : todayIncome > 0 ? (
              <span>+₹{todayIncome.toLocaleString('en-IN')} in</span>
            ) : (
              <span>Logged for today</span>
            )}
          </div>
        </div>

        {/* This Month Spending */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase text-sprout-muted mb-1">
            <CalendarDays className="w-3.5 h-3.5 text-sprout-primary" />
            <span>This Month</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-sprout-text tracking-tight">
            <AnimatedCounter value={monthSpending} prefix="₹" />
          </div>
          <div className="text-[11px] text-sprout-muted mt-1">
            Current month total
          </div>
        </div>
      </div>
    </div>
  );
};
