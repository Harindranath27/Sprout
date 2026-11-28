import React, { useState, useMemo } from 'react';
import type {
  Transaction,
  Category,
  PaymentMethod,
  TransactionType,
} from '../types/finance';
import { DateRangeSelector } from './DateRangeSelector';
import type { DateRangePreset } from './DateRangeSelector';
import { JournalFilters } from './JournalFilters';
import { TransactionGroup } from './TransactionGroup';
import { CalendarHeatmap } from './CalendarHeatmap';
import { Plus, BookOpen, SearchX, Calendar } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';

interface JournalPageProps {
  transactions: Transaction[];
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onOpenAddModal: () => void;
}

export const JournalPage: React.FC<JournalPageProps> = ({
  transactions,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAddModal,
}) => {
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [periodOffset, setPeriodOffset] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedType, setSelectedType] = useState<TransactionType | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>('all');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod | 'all'>('all');
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [showCalendarView, setShowCalendarView] = useState(false);

  const handlePresetChange = (newPreset: DateRangePreset) => {
    setDatePreset(newPreset);
    setPeriodOffset(0);
    setSelectedCalendarDate(null);
  };

  const { startDate, endDate, periodLabel, canNavigateNext } = useMemo(() => {
    const now = new Date();

    if (selectedCalendarDate) {
      return {
        startDate: selectedCalendarDate,
        endDate: selectedCalendarDate,
        periodLabel: `Selected: ${selectedCalendarDate}`,
        canNavigateNext: false,
      };
    }

    if (datePreset === 'all') {
      return {
        startDate: null,
        endDate: null,
        periodLabel: 'All Records',
        canNavigateNext: false,
      };
    }

    if (datePreset === 'today') {
      const target = new Date();
      target.setDate(now.getDate() - periodOffset);
      const year = target.getFullYear();
      const month = String(target.getMonth() + 1).padStart(2, '0');
      const day = String(target.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      const label =
        periodOffset === 0
          ? 'Today'
          : periodOffset === 1
          ? 'Yesterday'
          : target.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

      return {
        startDate: dateStr,
        endDate: dateStr,
        periodLabel: label,
        canNavigateNext: periodOffset > 0,
      };
    }

    if (datePreset === 'week') {
      const target = new Date();
      target.setDate(now.getDate() - periodOffset * 7);

      const currentDay = target.getDay();
      const diffToMonday = target.getDate() - currentDay + (currentDay === 0 ? -6 : 1);

      const monday = new Date(target);
      monday.setDate(diffToMonday);

      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);

      const fmt = (d: Date) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      };

      const label =
        periodOffset === 0
          ? 'Current Week'
          : `${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${sunday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

      return {
        startDate: fmt(monday),
        endDate: fmt(sunday),
        periodLabel: label,
        canNavigateNext: periodOffset > 0,
      };
    }

    if (datePreset === 'month') {
      const targetMonth = new Date(now.getFullYear(), now.getMonth() - periodOffset, 1);
      const year = targetMonth.getFullYear();
      const month = targetMonth.getMonth();

      const firstDay = `${year}-${String(month + 1).padStart(2, '0')}-01`;
      const lastDate = new Date(year, month + 1, 0).getDate();
      const lastDay = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDate).padStart(2, '0')}`;

      const label = targetMonth.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });

      return {
        startDate: firstDay,
        endDate: lastDay,
        periodLabel: label,
        canNavigateNext: periodOffset > 0,
      };
    }

    return {
      startDate: null,
      endDate: null,
      periodLabel: 'All Records',
      canNavigateNext: false,
    };
  }, [datePreset, periodOffset, selectedCalendarDate]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (startDate && endDate) {
        if (tx.date < startDate || tx.date > endDate) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesDesc = tx.description.toLowerCase().includes(query);
        const matchesCat = tx.category.toLowerCase().includes(query);
        if (!matchesDesc && !matchesCat) {
          return false;
        }
      }

      if (selectedType !== 'all' && tx.type !== selectedType) {
        return false;
      }

      if (selectedCategory !== 'all' && tx.category !== selectedCategory) {
        return false;
      }

      if (selectedPaymentMethod !== 'all' && tx.paymentMethod !== selectedPaymentMethod) {
        return false;
      }

      return true;
    });
  }, [
    transactions,
    startDate,
    endDate,
    searchQuery,
    selectedType,
    selectedCategory,
    selectedPaymentMethod,
  ]);

  const groupedTransactions = useMemo(() => {
    const groups: { [date: string]: Transaction[] } = {};

    const sorted = [...filteredTransactions].sort((a, b) => {
      if (b.date !== a.date) {
        return b.date.localeCompare(a.date);
      }
      return b.createdAt - a.createdAt;
    });

    sorted.forEach((tx) => {
      if (!groups[tx.date]) {
        groups[tx.date] = [];
      }
      groups[tx.date].push(tx);
    });

    return Object.entries(groups).map(([date, txs]) => ({
      date,
      transactions: txs,
    }));
  }, [filteredTransactions]);

  const totalExpenses = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
  }, [filteredTransactions]);

  const totalIncome = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
  }, [filteredTransactions]);

  const hasActiveFilters =
    searchQuery !== '' ||
    selectedType !== 'all' ||
    selectedCategory !== 'all' ||
    selectedPaymentMethod !== 'all' ||
    selectedCalendarDate !== null;

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedType('all');
    setSelectedCategory('all');
    setSelectedPaymentMethod('all');
    setSelectedCalendarDate(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Journal Header Banner */}
      <div className="bg-gradient-to-r from-[#FAF6ED] via-[#F4F1E6] to-[#EAF2E4] rounded-3xl p-6 sm:p-7 border border-[#E3DEC9] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-sprout-primary bg-sprout-soft-green/70 px-2.5 py-0.5 rounded-full inline-block mb-1.5">
            Financial Diary
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-sprout-text">
            Your Money Journal 📖
          </h2>
          <p className="text-xs sm:text-sm text-sprout-muted mt-1">
            "Your spending, one day at a time."
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Toggle Calendar Heatmap Mode */}
          <button
            onClick={() => setShowCalendarView(!showCalendarView)}
            className={`px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-2xs ${
              showCalendarView
                ? 'bg-sprout-primary text-white border-sprout-primary'
                : 'bg-white text-sprout-text border-[#DED8C7] hover:bg-sprout-bg/60'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>{showCalendarView ? 'Hide Heatmap' : 'Calendar View'}</span>
          </button>

          <button
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-sprout-primary hover:bg-sprout-primary-hover text-white text-xs font-bold shadow-sm shadow-sprout-primary/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add</span>
          </button>
        </div>
      </div>

      {/* Calendar Heatmap Section (if toggled) */}
      {showCalendarView && (
        <CalendarHeatmap
          transactions={transactions}
          selectedDate={selectedCalendarDate}
          onSelectDate={(d) => setSelectedCalendarDate(d)}
        />
      )}

      {/* Date Range Selector */}
      <DateRangeSelector
        preset={datePreset}
        onPresetChange={handlePresetChange}
        currentPeriodLabel={periodLabel}
        onNavigatePrevious={() => {
          setSelectedCalendarDate(null);
          setPeriodOffset((prev) => prev + 1);
        }}
        onNavigateNext={() => {
          setSelectedCalendarDate(null);
          setPeriodOffset((prev) => Math.max(0, prev - 1));
        }}
        canNavigateNext={canNavigateNext}
      />

      {/* Compact Filters */}
      <JournalFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedType={selectedType}
        onTypeChange={setSelectedType}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedPaymentMethod={selectedPaymentMethod}
        onPaymentMethodChange={setSelectedPaymentMethod}
        onResetFilters={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {/* Summary Indicator Bar */}
      <div className="flex flex-wrap items-center justify-between px-4 py-2 text-xs text-sprout-muted bg-[#ECE7DA]/50 rounded-2xl border border-[#E3DEC9]">
        <div>
          <span>Showing </span>
          <strong className="text-sprout-text font-bold">
            {filteredTransactions.length}
          </strong>{' '}
          {filteredTransactions.length === 1 ? 'entry' : 'entries'}
        </div>
        <div className="flex items-center gap-3">
          <span>
            Total Spent:{' '}
            <strong className="text-sprout-text font-bold">
              {formatCurrency(totalExpenses)}
            </strong>
          </span>
          {totalIncome > 0 && (
            <span>
              Total Income:{' '}
              <strong className="text-sprout-primary font-bold">
                +{formatCurrency(totalIncome)}
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* Transactions List */}
      {groupedTransactions.length > 0 ? (
        <div className="space-y-6">
          {groupedTransactions.map((group) => (
            <TransactionGroup
              key={group.date}
              dateStr={group.date}
              transactions={group.transactions}
              onEdit={onEditTransaction}
              onDelete={onDeleteTransaction}
            />
          ))}
        </div>
      ) : (
        /* Themed Empty State */
        <div className="bg-sprout-surface rounded-3xl p-10 text-center border-2 border-dashed border-[#E3DEC9] space-y-3">
          {transactions.length === 0 ? (
            <>
              <div className="w-14 h-14 mx-auto bg-sprout-soft-green/60 text-2xl rounded-2xl flex items-center justify-center text-sprout-primary">
                🌱
              </div>
              <h4 className="font-serif text-lg font-bold text-sprout-text">
                Your money journal starts here 🌱
              </h4>
              <p className="text-sprout-muted text-xs max-w-sm mx-auto">
                Every entry gives you a little more awareness. Begin by logging your first expense or income.
              </p>
              <div className="pt-2">
                <button
                  onClick={onOpenAddModal}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sprout-primary text-white text-xs font-semibold hover:bg-sprout-primary-hover shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add First Entry</span>
                </button>
              </div>
            </>
          ) : hasActiveFilters ? (
            <>
              <div className="w-14 h-14 mx-auto bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center p-3">
                <SearchX className="w-7 h-7" />
              </div>
              <h4 className="font-serif text-lg font-bold text-sprout-text">
                No transactions found
              </h4>
              <p className="text-sprout-muted text-xs max-w-sm mx-auto">
                Try a different search word or remove some of your active filters.
              </p>
              <div className="pt-2">
                <button
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-sprout-bg text-sprout-text border border-[#DED8C7] text-xs font-semibold hover:bg-[#EAE5D8] transition-colors cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="w-14 h-14 mx-auto bg-sprout-soft-green/60 text-sprout-primary rounded-2xl flex items-center justify-center">
                <BookOpen className="w-6 h-6" />
              </div>
              <h4 className="font-serif text-lg font-bold text-sprout-text">
                Nothing recorded for this period
              </h4>
              <p className="text-sprout-muted text-xs max-w-sm mx-auto">
                Enjoy the quiet—or add something if you spent during this time.
              </p>
              <div className="pt-2">
                <button
                  onClick={onOpenAddModal}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sprout-primary text-white text-xs font-semibold hover:bg-sprout-primary-hover transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Add expense</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
