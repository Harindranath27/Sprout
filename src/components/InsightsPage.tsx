import React, { useState, useMemo } from 'react';
import type { Transaction } from '../types/finance';
import { ALL_CATEGORY_META, INCOME_CATEGORIES } from '../constants/finance';
import { formatCurrency, getTodayDateString } from '../utils/formatters';
import { addDaysToDateKey, filterTransactionsByDateRange, getTransactionDateKey, getTransactionWeekday } from '../utils/dateUtils';
import { MoneyGarden } from './MoneyGarden';
import { SpendingTrendChart } from './SpendingTrendChart';
import { AnimatedCounter } from './AnimatedCounter';
import {
  Sparkles,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Wallet,
  Compass,
  ArrowDownRight,
  ArrowUpRight,
} from 'lucide-react';

interface InsightsPageProps {
  transactions: Transaction[];
  onGoToJournal: () => void;
  onSelectCategoryFilter?: (cat: string) => void;
}

type InsightPeriod = 'week' | 'month' | 'last_month' | 'all';

export const InsightsPage: React.FC<InsightsPageProps> = ({
  transactions,
  onGoToJournal,
}) => {
  const [period, setPeriod] = useState<InsightPeriod>('month');
  const [selectedInspectCategory, setSelectedInspectCategory] = useState<string | null>(null);
  const [categoryView, setCategoryView] = useState<'expense' | 'income'>('expense');

  // Helper date filtering for selected period & comparative prior period
  const { filteredTxs, periodLabel, prevPeriodTxs, prevPeriodLabel } = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth(); // 0-based

    if (period === 'all') {
      return {
        filteredTxs: transactions,
        periodLabel: 'All Recorded Time',
        prevPeriodTxs: [],
        prevPeriodLabel: '',
      };
    }

    if (period === 'week') {
      const todayStr = getTodayDateString();
      const weekStart = addDaysToDateKey(todayStr, -6);
      const prevStart = addDaysToDateKey(todayStr, -13);
      const prevEnd = addDaysToDateKey(todayStr, -7);
      const cur = filterTransactionsByDateRange(transactions, weekStart, todayStr);
      const prev = filterTransactionsByDateRange(transactions, prevStart, prevEnd);

      return {
        filteredTxs: cur,
        periodLabel: 'Last 7 Days',
        prevPeriodTxs: prev,
        prevPeriodLabel: 'Previous 7 Days',
      };
    }

    if (period === 'month') {
      const curMonthStr = `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
      const lastMonthDate = new Date(curYear, curMonth - 1, 1);
      const lastMonthStr = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

      const cur = transactions.filter((t) => getTransactionDateKey(t.date)?.startsWith(curMonthStr));
      const prev = transactions.filter((t) => getTransactionDateKey(t.date)?.startsWith(lastMonthStr));

      const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const lastMonthName = lastMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      return {
        filteredTxs: cur,
        periodLabel: monthName,
        prevPeriodTxs: prev,
        prevPeriodLabel: lastMonthName,
      };
    }

    if (period === 'last_month') {
      const lastMonthDate = new Date(curYear, curMonth - 1, 1);
      const lastMonthStr = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;
      const twoMonthsAgoDate = new Date(curYear, curMonth - 2, 1);
      const twoMonthsAgoStr = `${twoMonthsAgoDate.getFullYear()}-${String(twoMonthsAgoDate.getMonth() + 1).padStart(2, '0')}`;

      const cur = transactions.filter((t) => getTransactionDateKey(t.date)?.startsWith(lastMonthStr));
      const prev = transactions.filter((t) => getTransactionDateKey(t.date)?.startsWith(twoMonthsAgoStr));

      const monthName = lastMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const prevMonthName = twoMonthsAgoDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      return {
        filteredTxs: cur,
        periodLabel: monthName,
        prevPeriodTxs: prev,
        prevPeriodLabel: prevMonthName,
      };
    }

    return { filteredTxs: transactions, periodLabel: 'All Records', prevPeriodTxs: [], prevPeriodLabel: '' };
  }, [transactions, period]);

  // Insight 1: Money Story
  const totalIncome = filteredTxs
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);

  const totalExpense = filteredTxs
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  const netDifference = totalIncome - totalExpense;

  // Insight 2: Category Breakdown
  const categoryRanking = useMemo(() => {
    const expenses = filteredTxs.filter((t) => t.type === 'expense');
    const map: { [cat: string]: { total: number; count: number } } = {};

    expenses.forEach((t) => {
      if (!map[t.category]) map[t.category] = { total: 0, count: 0 };
      map[t.category].total += t.amount;
      map[t.category].count += 1;
    });

    return Object.entries(map)
      .map(([cat, data]) => {
        const found = ALL_CATEGORY_META.find((c) => c.label === cat);
        return {
          category: cat,
          total: data.total,
          count: data.count,
          percentage: totalExpense > 0 ? Math.round((data.total / totalExpense) * 100) : 0,
          emoji: found ? found.emoji : '🌱',
          bgLight: found ? found.bgLight : '#F4F2EB',
          textColor: found ? found.textColor : '#456B43',
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [filteredTxs, totalExpense]);

  const incomeCategoryRanking = useMemo(() => {
    const map: Record<string, { total: number; count: number }> = {};
    filteredTxs.filter((t) => t.type === 'income').forEach((t) => {
      if (!map[t.category]) map[t.category] = { total: 0, count: 0 };
      map[t.category].total += t.amount;
      map[t.category].count += 1;
    });
    const total = filteredTxs.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    return Object.entries(map).map(([category, data]) => {
      const found = [...INCOME_CATEGORIES, ...ALL_CATEGORY_META].find((item) => item.label === category);
      return { category, total: data.total, count: data.count, percentage: total > 0 ? Math.round((data.total / total) * 100) : 0, emoji: found?.emoji ?? '🌱', bgLight: found?.bgLight ?? '#F4F2EB', textColor: found?.textColor ?? '#456B43' };
    }).sort((a, b) => b.total - a.total);
  }, [filteredTxs]);
  const displayedCategoryRanking = categoryView === 'expense' ? categoryRanking : incomeCategoryRanking;
  const displayedCategoryTotal = categoryView === 'expense' ? totalExpense : totalIncome;

  // Insight 3: Period Comparison
  const prevPeriodExpense = prevPeriodTxs
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  const comparisonDiff = totalExpense - prevPeriodExpense;

  // Insight 4: Spending Rhythm by Day of Week
  const spendingRhythm = useMemo(() => {
    const days = [
      { name: 'Mon', total: 0, count: 0 },
      { name: 'Tue', total: 0, count: 0 },
      { name: 'Wed', total: 0, count: 0 },
      { name: 'Thu', total: 0, count: 0 },
      { name: 'Fri', total: 0, count: 0 },
      { name: 'Sat', total: 0, count: 0 },
      { name: 'Sun', total: 0, count: 0 },
    ];

    filteredTxs
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        const dayIdx = getTransactionWeekday(t.date);
        if (dayIdx === null) return;
        const adjustedIdx = dayIdx === 0 ? 6 : dayIdx - 1; // Mon=0..Sun=6
        days[adjustedIdx].total += t.amount;
        days[adjustedIdx].count += 1;
      });

    const maxDay = [...days].sort((a, b) => b.total - a.total)[0];
    return { days, maxDay };
  }, [filteredTxs]);

  // Insight 5: Little Discoveries
  const discoveries = useMemo(() => {
    const list: { title: string; desc: string; icon: string }[] = [];
    const expenses = filteredTxs.filter((t) => t.type === 'expense');

    if (expenses.length === 0) return list;

    // 1. Biggest category
    if (categoryRanking.length > 0) {
      const top = categoryRanking[0];
      list.push({
        title: 'Primary Flow',
        desc: `${top.category} is your highest spending focus, representing ${top.percentage}% of expenses in this period.`,
        icon: '🌱',
      });
    }

    // 2. Highest individual transaction
    const largest = [...expenses].sort((a, b) => b.amount - a.amount)[0];
    if (largest) {
      list.push({
        title: 'Largest Spend',
        desc: `₹${largest.amount.toLocaleString('en-IN')} for "${largest.description || largest.category}" on ${largest.date}.`,
        icon: '✨',
      });
    }

    // 3. Most frequent payment method
    const pmCounts: { [pm: string]: number } = {};
    expenses.forEach((t) => {
      pmCounts[t.paymentMethod] = (pmCounts[t.paymentMethod] || 0) + 1;
    });
    const topPM = Object.entries(pmCounts).sort((a, b) => b[1] - a[1])[0];
    if (topPM) {
      list.push({
        title: 'Payment Rhythm',
        desc: `${topPM[0]} was your preferred method across ${topPM[1]} transaction${topPM[1] === 1 ? '' : 's'}.`,
        icon: '💳',
      });
    }

    // 4. Rhythm observation
    if (spendingRhythm.maxDay && spendingRhythm.maxDay.total > 0) {
      list.push({
        title: 'Peak Spending Day',
        desc: `${spendingRhythm.maxDay.name} saw the highest spending activity (₹${spendingRhythm.maxDay.total.toLocaleString('en-IN')}).`,
        icon: '🌿',
      });
    }

    return list;
  }, [filteredTxs, categoryRanking, spendingRhythm]);

  const activeDaysCount = new Set(filteredTxs.filter((t) => t.type === 'expense').map((t) => getTransactionDateKey(t.date)).filter(Boolean)).size;
  const avgPerActiveDay = activeDaysCount > 0 ? Math.round(totalExpense / activeDaysCount) : 0;

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Hero Banner with Period Selector */}
      <div className="bg-gradient-to-r from-[#FAF6ED] via-[#F4F1E6] to-[#EAF2E4] rounded-3xl p-6 sm:p-8 border border-[#E3DEC9] flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sprout-soft-green text-sprout-primary text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5 text-sprout-gold" />
            <span>Mindful Financial Awareness</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-sprout-text">
            Your Money, in Perspective ✨
          </h2>
          <p className="text-xs sm:text-sm text-sprout-muted mt-1 max-w-md">
            "Small patterns can tell you a lot." Reflect gently on how your money moves without guilt or judgment.
          </p>
        </div>

        {/* Period Selector Pills */}
        <div className="flex items-center gap-1.5 p-1 bg-sprout-surface rounded-2xl border border-[#DED8C7] shadow-xs self-start md:self-auto overflow-x-auto">
          {(
            [
              { id: 'week', label: '7 Days' },
              { id: 'month', label: 'This Month' },
              { id: 'last_month', label: 'Last Month' },
              { id: 'all', label: 'All Time' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setPeriod(p.id);
                setSelectedInspectCategory(null);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                period === p.id
                  ? 'bg-sprout-primary text-white shadow-xs'
                  : 'text-sprout-muted hover:text-sprout-text hover:bg-sprout-bg/70'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Feature 1: The Interactive Money Garden */}
      <MoneyGarden transactions={transactions} />

      {/* Feature 2: 14-Day Spending Momentum Curve */}
      <SpendingTrendChart transactions={transactions} />

      {/* Feature 3: Insight 1 — Your Money Story Flow */}
      <div className="bg-sprout-surface rounded-3xl p-6 sm:p-7 border border-[#E3DEC9] shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-[#EAE5D8] mb-5">
          <div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-sprout-text">
              Your Money Story · {periodLabel}
            </h3>
            <p className="text-xs text-sprout-muted">
              How money flowed in and out during this period
            </p>
          </div>
          <span className="text-xs font-semibold text-sprout-muted bg-[#FAF6ED] px-3 py-1 rounded-xl border border-[#E3DEC9]">
            {filteredTxs.length} transactions
          </span>
        </div>

        {/* Visual Flow diagram: Inflow -> Spending -> Net Balance */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Income Received */}
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-100 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white text-emerald-700 flex items-center justify-center flex-shrink-0 shadow-2xs">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Total Received
              </span>
              <p className="text-2xl font-bold text-emerald-900 mt-1 font-sans">
                <AnimatedCounter value={totalIncome} prefix="₹" />
              </p>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                {totalIncome > 0 ? 'Recorded income added' : 'No income entries logged'}
              </p>
            </div>
          </div>

          {/* Outflow / Spending */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF6F3] border border-[#FAD7CC] flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white text-sprout-coral flex items-center justify-center flex-shrink-0 shadow-2xs">
              <TrendingDown className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">
                Total Spent
              </span>
              <p className="text-2xl font-bold text-rose-900 mt-1 font-sans">
                <AnimatedCounter value={totalExpense} prefix="₹" />
              </p>
              <p className="text-[11px] text-rose-700 mt-0.5">
                Across {filteredTxs.filter((t) => t.type === 'expense').length} expense entries
              </p>
            </div>
          </div>

          {/* Net Flow / Retained */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F4F9F2] border border-sprout-soft-green flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white text-sprout-primary flex items-center justify-center flex-shrink-0 shadow-2xs">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-sprout-primary">
                Net Difference
              </span>
              <p
                className={`text-2xl font-bold mt-1 font-sans ${
                  netDifference >= 0 ? 'text-sprout-primary' : 'text-sprout-text'
                }`}
              >
                <AnimatedCounter
                  value={Math.abs(netDifference)}
                  prefix={netDifference >= 0 ? '+₹' : '-₹'}
                />
              </p>
              <p className="text-[11px] text-sprout-muted mt-0.5">
                {totalIncome === 0
                  ? 'Spent from available base balance'
                  : netDifference >= 0
                  ? 'Retained surplus from income'
                  : 'Expenses exceeded recorded inflow'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Where Your Money Went (Categories) & Weekly Rhythm */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Where Your Money Went (7 cols) */}
        <div className="lg:col-span-7 bg-sprout-surface rounded-3xl p-6 sm:p-7 border border-[#E3DEC9] shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#EAE5D8]">
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-sprout-text">
                {categoryView === 'expense' ? 'Where Your Money Went' : 'Where Your Money Came From'}
              </h3>
              <p className="text-xs text-sprout-muted">
                Tap any category to inspect related transactions
              </p>
            </div>
            <span className="text-xs font-bold text-sprout-primary">
              {formatCurrency(displayedCategoryTotal)} total
            </span>
          </div>

          <div className="flex gap-1 rounded-xl bg-[#F4F1E8] p-1 w-fit">
            <button onClick={() => { setCategoryView('expense'); setSelectedInspectCategory(null); }} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${categoryView === 'expense' ? 'bg-white text-sprout-text shadow-xs' : 'text-sprout-muted'}`}>Expenses</button>
            <button onClick={() => { setCategoryView('income'); setSelectedInspectCategory(null); }} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${categoryView === 'income' ? 'bg-white text-sprout-text shadow-xs' : 'text-sprout-muted'}`}>Income</button>
          </div>

          {displayedCategoryRanking.length > 0 ? (
            <div className="space-y-3">
              {displayedCategoryRanking.map((cat) => (
                <div
                  key={cat.category}
                  onClick={() =>
                    setSelectedInspectCategory(
                      selectedInspectCategory === cat.category ? null : cat.category
                    )
                  }
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    selectedInspectCategory === cat.category
                      ? 'border-sprout-primary bg-sprout-soft-green/30 shadow-xs'
                      : 'border-[#EAE5D8] hover:border-sprout-soft-green hover:bg-[#FAF7EF]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg">{cat.emoji}</span>
                      <span className="font-semibold text-xs sm:text-sm text-sprout-text">
                        {cat.category}
                      </span>
                      <span className="text-[11px] text-sprout-muted">
                        ({cat.count} entry{cat.count === 1 ? '' : 'ies'})
                      </span>
                    </div>

                    <div className="text-right flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold text-sprout-text">
                        {formatCurrency(cat.total)}
                      </span>
                      <span className="text-xs font-bold text-sprout-primary bg-sprout-soft-green/60 px-2 py-0.5 rounded-md">
                        {cat.percentage}%
                      </span>
                    </div>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="h-2 w-full bg-[#EAE5D8] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sprout-primary rounded-full transition-all duration-500"
                      style={{ width: `${cat.percentage}%` }}
                    />
                  </div>

                  {/* Inline inspect drawer */}
                  {selectedInspectCategory === cat.category && (
                    <div className="mt-3 pt-3 border-t border-[#EAE5D8] space-y-2 animate-fade-in">
                      <div className="text-[11px] font-bold text-sprout-muted uppercase tracking-wider">
                        Transactions in {cat.category}:
                      </div>
                      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                        {filteredTxs
                          .filter((t) => t.category === cat.category && t.type === categoryView)
                          .map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between bg-white px-3 py-1.5 rounded-xl border border-[#EAE5D8] text-xs"
                            >
                              <span className="truncate">{t.description || t.category}</span>
                              <span className="font-semibold text-sprout-text ml-2">
                                {formatCurrency(t.amount)}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-sprout-muted border border-dashed rounded-2xl">
              No {categoryView === 'expense' ? 'expenses' : 'income'} recorded in {periodLabel}.
            </div>
          )}
        </div>

        {/* Right: Spending Rhythm & Period Comparison (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Spending Rhythm by Day of Week */}
          <div className="bg-sprout-surface rounded-3xl p-6 border border-[#E3DEC9] shadow-sm space-y-4">
            <div className="pb-3 border-b border-[#EAE5D8]">
              <h3 className="font-serif text-lg font-bold text-sprout-text">
                Weekly Spending Rhythm
              </h3>
              <p className="text-xs text-sprout-muted">
                Distribution across days of the week
              </p>
            </div>

            {/* Visual Bar chart for Mon..Sun */}
            <div className="grid grid-cols-7 gap-1.5 pt-2 items-end h-32">
              {spendingRhythm.days.map((d) => {
                const max = spendingRhythm.maxDay?.total || 1;
                const heightPct = max > 0 ? Math.max(12, Math.round((d.total / max) * 100)) : 12;
                const isPeak = d.total === max && d.total > 0;

                return (
                  <div key={d.name} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] text-sprout-muted font-medium">
                      {d.total > 0 ? `₹${Math.round(d.total / 1000)}k` : ''}
                    </span>
                    <div
                      className={`w-full rounded-xl transition-all duration-500 ${
                        isPeak
                          ? 'bg-sprout-primary shadow-xs'
                          : d.total > 0
                          ? 'bg-sprout-soft-green text-sprout-primary'
                          : 'bg-[#ECE7DA]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${d.name}: ₹${d.total.toLocaleString('en-IN')}`}
                    />
                    <span className={`text-[11px] font-bold ${isPeak ? 'text-sprout-primary' : 'text-sprout-muted'}`}>
                      {d.name}
                    </span>
                  </div>
                );
              })}
            </div>

            {spendingRhythm.maxDay && spendingRhythm.maxDay.total > 0 ? (
              <p className="text-xs text-sprout-muted pt-1">
                <strong className="text-sprout-text">{spendingRhythm.maxDay.name}</strong> was your peak spending day (₹{spendingRhythm.maxDay.total.toLocaleString('en-IN')}).
              </p>
            ) : (
              <p className="text-xs text-sprout-muted">
                Track for a few more days to discover your weekly peaks.
              </p>
            )}
          </div>

          {/* Period Comparison Card (supports week and month) */}
          {prevPeriodExpense > 0 ? (
            <div className="bg-sprout-surface rounded-3xl p-6 border border-[#E3DEC9] shadow-sm">
              <span className="text-[10px] font-bold uppercase tracking-widest text-sprout-primary bg-sprout-soft-green px-2 py-0.5 rounded-full inline-block mb-1.5">
                Comparison · vs {prevPeriodLabel}
              </span>
              <h4 className="font-serif text-base font-bold text-sprout-text flex items-center gap-1.5">
                {comparisonDiff <= 0 ? (
                  <>
                    <ArrowDownRight className="w-4 h-4 text-sprout-primary" />
                    <span>Spent ₹{Math.abs(comparisonDiff).toLocaleString('en-IN')} less than {prevPeriodLabel}</span>
                  </>
                ) : (
                  <>
                    <ArrowUpRight className="w-4 h-4 text-sprout-coral" />
                    <span>Spent ₹{comparisonDiff.toLocaleString('en-IN')} more than {prevPeriodLabel}</span>
                  </>
                )}
              </h4>
              <p className="text-xs text-sprout-muted mt-1 leading-relaxed">
                Prior: ₹{prevPeriodExpense.toLocaleString('en-IN')} · Current: ₹{totalExpense.toLocaleString('en-IN')}. Sprout observes patterns without judgment.
              </p>
            </div>
          ) : (
            <div className="bg-sprout-surface rounded-3xl p-5 border border-[#E3DEC9] shadow-xs text-xs text-sprout-muted">
              <span className="font-bold text-sprout-text block mb-1">Period Comparison</span>
              Keep tracking across weeks and months to unlock natural comparative rhythms.
            </div>
          )}

          {/* Spending Frequency Card */}
          <div className="bg-sprout-surface rounded-3xl p-5 border border-[#E3DEC9] shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-sprout-muted uppercase tracking-wider">
                Average Daily Spend
              </span>
              <p className="text-xl font-bold text-sprout-text mt-0.5 font-sans">
                {formatCurrency(avgPerActiveDay)}
              </p>
              <p className="text-[11px] text-sprout-muted">
                Per active tracking day ({activeDaysCount} days active)
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-sprout-soft-green/60 text-sprout-primary flex items-center justify-center text-xl">
              🌱
            </div>
          </div>
        </div>
      </div>

      {/* Feature 4: Little Discoveries Cards */}
      {discoveries.length > 0 && (
        <div className="bg-sprout-surface rounded-3xl p-6 sm:p-7 border border-[#E3DEC9] shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#EAE5D8]">
            <Compass className="w-5 h-5 text-sprout-primary" />
            <h3 className="font-serif text-lg sm:text-xl font-bold text-sprout-text">
              Little Discoveries & Observations
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {discoveries.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-gradient-to-b from-[#FAF6ED] to-[#F3F7EF] border border-[#E3DEC9] space-y-1.5"
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">{item.icon}</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-sprout-primary">
                    {item.title}
                  </span>
                </div>
                <p className="text-xs text-sprout-text leading-relaxed font-medium">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer link to Journal */}
      <div className="text-center pt-2">
        <button
          onClick={onGoToJournal}
          className="inline-flex items-center gap-2 text-xs font-bold text-sprout-primary hover:text-sprout-primary-hover bg-sprout-soft-green/50 hover:bg-sprout-soft-green px-4 py-2 rounded-xl transition-all cursor-pointer"
        >
          <span>Review all historical journal records</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
