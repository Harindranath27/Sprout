import React, { useState } from 'react';
import { AnimatedCounter } from './AnimatedCounter';
import { Wallet, TrendingDown, CalendarDays, Pencil, Check, X, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface FinancialOverviewPanelProps {
  availableBalance: number;
  todaySpending: number;
  monthSpending: number;
  todayIncome?: number;
  recentDailyAverage?: number; // Calculated recent daily average
  onUpdateInitialBalance?: (newInitial: number) => void;
}

export const FinancialOverviewPanel: React.FC<FinancialOverviewPanelProps> = ({
  availableBalance,
  todaySpending,
  monthSpending,
  todayIncome = 0,
  recentDailyAverage = 0,
  onUpdateInitialBalance,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState('');

  const handleStartEdit = () => {
    setEditValue(availableBalance.toString());
    setIsEditing(true);
  };

  const handleSave = () => {
    const parsed = parseFloat(editValue);
    if (!isNaN(parsed) && onUpdateInitialBalance) {
      const diff = parsed - availableBalance;
      onUpdateInitialBalance(diff);
    }
    setIsEditing(false);
  };

  // Safe daily comparison (only if average is meaningful > 0 and user has spent)
  const spendingDiff = todaySpending - recentDailyAverage;

  return (
    <div className="bg-sprout-surface rounded-3xl border border-[#E3DEC9] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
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
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-sprout-soft-green/60 text-sprout-primary flex items-center justify-center">
                <Wallet className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold tracking-wider text-sprout-muted uppercase">
                Money Available
              </span>
            </div>

            {!isEditing && onUpdateInitialBalance && (
              <button
                onClick={handleStartEdit}
                className="text-sprout-muted hover:text-sprout-primary text-xs flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-sprout-soft-green/40 transition-all cursor-pointer"
                title="Adjust base starting funds"
              >
                <Pencil className="w-3 h-3" />
                <span>Adjust</span>
              </button>
            )}
          </div>

          {isEditing ? (
            <div className="mt-3.5 flex items-center gap-2">
              <span className="text-2xl font-bold text-sprout-text">₹</span>
              <input
                type="number"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="w-full text-2xl sm:text-3xl font-bold bg-white border border-sprout-primary/40 rounded-xl px-3 py-1.5 text-sprout-text focus:outline-none focus:ring-2 focus:ring-sprout-primary/30"
                autoFocus
              />
              <button
                onClick={handleSave}
                className="p-2.5 rounded-xl bg-sprout-primary text-white hover:bg-sprout-primary-hover transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsEditing(false)}
                className="p-2.5 rounded-xl bg-gray-100 text-sprout-muted hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="mt-3 flex items-baseline">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-sprout-text tracking-tight font-sans">
                <AnimatedCounter value={availableBalance} prefix="₹" />
              </h2>
            </div>
          )}

          <p className="mt-1.5 text-xs text-sprout-muted">
            Your money, ready for today.
          </p>
        </div>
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
