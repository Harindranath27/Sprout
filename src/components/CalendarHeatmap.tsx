import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import type { Transaction } from '../types/finance';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getTransactionDateKey } from '../utils/dateUtils';
import { getTodayDateString } from '../utils/formatters';

interface CalendarHeatmapProps {
  transactions: Transaction[];
  selectedDate: string | null;
  onSelectDate: (dateStr: string | null) => void;
}

export const CalendarHeatmap: React.FC<CalendarHeatmapProps> = ({
  transactions,
  selectedDate,
  onSelectDate,
}) => {
  const [currentMonthOffset, setCurrentMonthOffset] = React.useState(0);

  const { year, month, days, monthLabel } = useMemo(() => {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() - currentMonthOffset, 1);
    const y = target.getFullYear();
    const m = target.getMonth();

    const totalDaysInMonth = new Date(y, m + 1, 0).getDate();

    const spendingMap: { [date: string]: { total: number; count: number } } = {};
    transactions.forEach((t) => {
      if (t.type === 'expense') {
        const dateKey = getTransactionDateKey(t.date);
        if (!dateKey) return;
        if (!spendingMap[dateKey]) spendingMap[dateKey] = { total: 0, count: 0 };
        spendingMap[dateKey].total += t.amount;
        spendingMap[dateKey].count += 1;
      }
    });

    const dayCells: {
      dateStr: string;
      dayNumber: number;
      spending: number;
      count: number;
      isToday: boolean;
    }[] = [];

    const todayStr = getTodayDateString();

    for (let d = 1; d <= totalDaysInMonth; d++) {
      const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const stats = spendingMap[dateStr] || { total: 0, count: 0 };
      dayCells.push({
        dateStr,
        dayNumber: d,
        spending: stats.total,
        count: stats.count,
        isToday: dateStr === todayStr,
      });
    }

    const label = target.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    return {
      year: y,
      month: m,
      days: dayCells,
      monthLabel: label,
    };
  }, [transactions, currentMonthOffset]);

  const maxDaySpend = useMemo(() => {
    return Math.max(1, ...days.map((d) => d.spending));
  }, [days]);

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="bg-sprout-surface rounded-3xl p-5 sm:p-6 border border-[#E3DEC9] shadow-xs space-y-4 overflow-hidden"
    >
      {/* Month Navigator Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#EAE5D8]">
        <div>
          <h4 className="font-serif text-base font-bold text-sprout-text">
            Activity Calendar Heatmap
          </h4>
          <p className="text-xs text-sprout-muted">
            Click any active date to focus on its entries
          </p>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => setCurrentMonthOffset((prev) => prev + 1)}
            className="p-1.5 rounded-xl hover:bg-sprout-soft-green/50 text-sprout-muted hover:text-sprout-text cursor-pointer"
            title="Previous Month"
          >
            <ChevronLeft className="w-4 h-4" />
          </motion.button>
          <span className="text-xs font-bold text-sprout-text min-w-[110px] text-center">
            {monthLabel}
          </span>
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => setCurrentMonthOffset((prev) => Math.max(0, prev - 1))}
            disabled={currentMonthOffset === 0}
            className={`p-1.5 rounded-xl transition-colors ${
              currentMonthOffset > 0
                ? 'hover:bg-sprout-soft-green/50 text-sprout-muted hover:text-sprout-text cursor-pointer'
                : 'text-gray-300 cursor-not-allowed'
            }`}
            title="Next Month"
          >
            <ChevronRight className="w-4 h-4" />
          </motion.button>
        </div>
      </div>

      {/* Weekday Labels Mon..Sun */}
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-sprout-muted">
        <span>Mon</span>
        <span>Tue</span>
        <span>Wed</span>
        <span>Thu</span>
        <span>Fri</span>
        <span>Sat</span>
        <span>Sun</span>
      </div>

      {/* Days Matrix */}
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({
          length: days[0]
            ? new Date(year, month, 1).getDay() === 0
              ? 6
              : new Date(year, month, 1).getDay() - 1
            : 0,
        }).map((_, i) => (
          <div key={`empty-${i}`} className="h-9 sm:h-11 rounded-xl bg-transparent" />
        ))}

        {days.map((item, idx) => {
          const isSelected = selectedDate === item.dateStr;
          const hasActivity = item.spending > 0 || item.count > 0;
          const intensity = hasActivity ? Math.min(1, item.spending / maxDaySpend) : 0;

          let bgStyle = '#FBF8F0';
          let borderStyle = '#EAE5D8';
          let textColor = '#26382C';

          if (hasActivity) {
            if (intensity > 0.6) {
              bgStyle = '#456B43';
              textColor = '#FFFFFF';
              borderStyle = '#385836';
            } else if (intensity > 0.25) {
              bgStyle = '#A8BE98';
              textColor = '#1E2B23';
              borderStyle = '#8DA57D';
            } else {
              bgStyle = '#DDE8D5';
              textColor = '#26382C';
              borderStyle = '#C8D6C0';
            }
          }

          return (
            <motion.button
              key={item.dateStr}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.008 }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onSelectDate(isSelected ? null : item.dateStr)}
              style={{
                backgroundColor: isSelected ? '#E7C56A' : bgStyle,
                borderColor: isSelected ? '#D1AB4A' : borderStyle,
                color: isSelected ? '#1E2B23' : textColor,
              }}
              className={`h-9 sm:h-11 rounded-xl border flex flex-col items-center justify-center p-1 cursor-pointer relative group ${
                isSelected
                  ? 'ring-2 ring-sprout-primary shadow-xs font-bold z-10'
                  : 'hover:shadow-2xs'
              }`}
              title={`${item.dateStr}: ₹${item.spending.toLocaleString('en-IN')} (${item.count} entries)`}
            >
              <span className="text-xs font-semibold leading-none">{item.dayNumber}</span>
              {hasActivity && (
                <span className="text-[9px] opacity-85 leading-none mt-1 hidden sm:block truncate max-w-full">
                  ₹{item.spending >= 1000 ? `${Math.round(item.spending / 1000)}k` : item.spending}
                </span>
              )}
              {item.isToday && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-rose-500" />
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Legend & Selected Date Filter Notice */}
      <div className="flex items-center justify-between text-[11px] text-sprout-muted pt-2 border-t border-[#EAE5D8]">
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <span className="w-3 h-3 rounded bg-[#DDE8D5] border border-[#C8D6C0]" />
          <span className="w-3 h-3 rounded bg-[#A8BE98] border border-[#8DA57D]" />
          <span className="w-3 h-3 rounded bg-[#456B43] border border-[#385836]" />
          <span>More</span>
        </div>

        {selectedDate && (
          <button
            onClick={() => onSelectDate(null)}
            className="text-xs font-bold text-sprout-primary hover:text-sprout-primary-hover underline cursor-pointer"
          >
            Clear Date Filter ({selectedDate})
          </button>
        )}
      </div>
    </motion.div>
  );
};
