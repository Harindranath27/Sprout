import React from 'react';
import { formatCurrency } from '../utils/formatters';
import { TrendingDown, ArrowDownLeft } from 'lucide-react';

interface TodaySpendingCardProps {
  todaySpending: number;
  todayIncome?: number;
}

export const TodaySpendingCard: React.FC<TodaySpendingCardProps> = ({
  todaySpending,
  todayIncome = 0,
}) => {
  return (
    <div className="bg-sprout-surface rounded-3xl p-6 sm:p-7 border border-[#e8e4d8] shadow-sm relative overflow-hidden transition-all duration-200 hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className="text-xs sm:text-sm font-medium tracking-wide text-sprout-muted uppercase">
          Today's spending
        </span>
        <div className="w-7 h-7 rounded-full bg-sprout-soft-green/50 flex items-center justify-center text-sprout-primary">
          <TrendingDown className="w-3.5 h-3.5" />
        </div>
      </div>

      <div className="mt-2.5 flex items-baseline gap-3">
        <h3 className="text-3xl sm:text-4xl font-bold text-sprout-text tracking-tight font-sans">
          {formatCurrency(todaySpending)}
        </h3>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-sprout-muted">
        <span>
          {todaySpending === 0
            ? "No expenses logged today yet."
            : "Logged for today"}
        </span>
        {todayIncome > 0 && (
          <span className="text-sprout-primary font-medium flex items-center gap-1">
            <ArrowDownLeft className="w-3 h-3" /> +{formatCurrency(todayIncome)} received
          </span>
        )}
      </div>
    </div>
  );
};
