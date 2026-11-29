import React from 'react';
import type { Transaction } from '../types/finance';
import { Sparkles } from 'lucide-react';
import { transactionsForDate } from '../utils/dateUtils';

interface WeeklyConsistencyProps {
  transactions: Transaction[];
}

export const WeeklyConsistency: React.FC<WeeklyConsistencyProps> = ({ transactions }) => {
  // Compute past 7 days (including today)
  const days = React.useMemo(() => {
    const list: {
      dayLabel: string;
      dateStr: string;
      hasTracked: boolean;
      isToday: boolean;
      count: number;
    }[] = [];

    const now = new Date();
    const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      const dayTxs = transactionsForDate(transactions, dateStr);
      list.push({
        dayLabel: dayNames[d.getDay()],
        dateStr,
        hasTracked: dayTxs.length > 0,
        isToday: i === 0,
        count: dayTxs.length,
      });
    }

    return list;
  }, [transactions]);

  const trackedDaysCount = days.filter((d) => d.hasTracked).length;

  return (
    <div className="bg-sprout-surface rounded-3xl p-5 sm:p-6 border border-[#E3DEC9] shadow-xs relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-base">🌱</span>
          <h4 className="text-xs font-bold uppercase tracking-wider text-sprout-text">
            Your Week in Awareness
          </h4>
        </div>
        <span className="text-[11px] font-semibold text-sprout-primary bg-sprout-soft-green/70 px-2.5 py-0.5 rounded-full">
          {trackedDaysCount} of 7 days
        </span>
      </div>

      <p className="text-xs text-sprout-muted mb-4 leading-relaxed">
        {trackedDaysCount >= 5
          ? "Wonderful consistency! You've checked in on most days this week."
          : trackedDaysCount >= 2
          ? "Great momentum. Each recorded moment builds a clearer financial picture."
          : "Start your streak today. Recording one transaction is all it takes."}
      </p>

      {/* 7-Day Visual Matrix */}
      <div className="grid grid-cols-7 gap-2">
        {days.map((item) => (
          <div
            key={item.dateStr}
            className="flex flex-col items-center gap-1.5"
            title={`${item.dateStr}: ${item.count} transaction(s)`}
          >
            <span
              className={`text-[11px] font-semibold ${
                item.isToday ? 'text-sprout-primary font-bold' : 'text-sprout-muted'
              }`}
            >
              {item.dayLabel}
            </span>
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                item.hasTracked
                  ? 'bg-sprout-primary text-white shadow-xs font-bold text-xs'
                  : item.isToday
                  ? 'border-2 border-dashed border-sprout-primary/50 bg-sprout-soft-green/30 text-sprout-primary'
                  : 'bg-[#ECE7DA]/70 text-gray-300'
              }`}
            >
              {item.hasTracked ? (
                <span>✓</span>
              ) : item.isToday ? (
                <span className="text-[10px]">•</span>
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-gray-300" />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Small mindful footnote */}
      <div className="mt-4 pt-3 border-t border-[#EAE5D8] flex items-center gap-1.5 text-[11px] text-sprout-muted">
        <Sparkles className="w-3.5 h-3.5 text-sprout-yellow flex-shrink-0" />
        <span>Tracking isn't about restriction—it's celebrating clarity.</span>
      </div>
    </div>
  );
};
