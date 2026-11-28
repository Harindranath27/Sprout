import React, { useMemo } from 'react';
import { formatCurrency } from '../utils/formatters';
import { Sparkles, ArrowRight } from 'lucide-react';
import type { Transaction } from '../types/finance';

interface InsightsPreviewProps {
  transactions: Transaction[];
  onGoToJournal: () => void;
}

export const InsightsPreview: React.FC<InsightsPreviewProps> = ({
  transactions,
  onGoToJournal,
}) => {
  // Compute top category spending
  const categoryBreakdown = useMemo(() => {
    const expenses = transactions.filter((t) => t.type === 'expense');
    const map: { [cat: string]: number } = {};
    expenses.forEach((t) => {
      map[t.category] = (map[t.category] || 0) + t.amount;
    });

    const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
    const total = expenses.reduce((s, t) => s + t.amount, 0);

    return {
      topCategories: entries.slice(0, 4),
      totalExpense: total,
    };
  }, [transactions]);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="bg-gradient-to-r from-[#FAF6ED] via-[#F4F1E6] to-[#EAF2E4] rounded-3xl p-6 sm:p-8 border border-[#E3DEC9]">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sprout-yellow/40 text-[#825c0e] text-xs font-bold mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Mindful Insights</span>
        </div>
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-sprout-text">
          Spending Patterns & Reflections 🌿
        </h2>
        <p className="text-xs sm:text-sm text-sprout-muted mt-1 max-w-lg leading-relaxed">
          Sprout observes your habits gently without judgment. Here is a preview of where your money naturally flows.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top Spending Categories */}
        <div className="bg-sprout-surface rounded-3xl p-6 border border-[#E3DEC9] shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#EAE5D8]">
            <h3 className="font-serif text-lg font-bold text-sprout-text">
              Where Your Money Went
            </h3>
            <span className="text-xs font-semibold text-sprout-muted">
              Total {formatCurrency(categoryBreakdown.totalExpense)}
            </span>
          </div>

          {categoryBreakdown.topCategories.length > 0 ? (
            <div className="space-y-3">
              {categoryBreakdown.topCategories.map(([category, amount]) => {
                const percent =
                  categoryBreakdown.totalExpense > 0
                    ? Math.round((amount / categoryBreakdown.totalExpense) * 100)
                    : 0;

                return (
                  <div key={category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-sprout-text">{category}</span>
                      <span className="text-sprout-muted font-medium">
                        {formatCurrency(amount)} ({percent}%)
                      </span>
                    </div>
                    {/* Organic progress bar */}
                    <div className="h-2 w-full bg-[#ECE7DA] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sprout-primary rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-sprout-muted">
              No expenses recorded yet to show category distribution.
            </p>
          )}
        </div>

        {/* Gentle Habit Reflection */}
        <div className="bg-sprout-surface rounded-3xl p-6 border border-[#E3DEC9] shadow-xs flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-2xl bg-sprout-soft-green/80 text-sprout-primary flex items-center justify-center mb-3">
              🌱
            </div>
            <h3 className="font-serif text-lg font-bold text-sprout-text">
              "Know your money. Grow at your own pace."
            </h3>
            <p className="text-xs text-sprout-muted mt-2 leading-relaxed">
              Tracking your everyday spending shouldn't induce anxiety or guilt. As you continue to capture your days, Sprout helps you build natural awareness without restrictive rules.
            </p>
          </div>

          <div className="pt-6 border-t border-[#EAE5D8] mt-6">
            <button
              onClick={onGoToJournal}
              className="inline-flex items-center gap-2 text-xs font-bold text-sprout-primary hover:text-sprout-primary-hover transition-colors cursor-pointer"
            >
              <span>Explore full journal history</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
