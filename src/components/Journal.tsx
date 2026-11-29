import React from 'react';
import type { Transaction } from '../types/finance';
import { ALL_CATEGORY_META, TRACKED_ACCOUNTS } from '../constants/finance';
import { Trash2 } from 'lucide-react';

interface JournalProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: string) => void;
}

export const Journal: React.FC<JournalProps> = ({
  transactions,
  onDeleteTransaction,
}) => {
  const getCategoryEmoji = (categoryName: string) => {
    const found = ALL_CATEGORY_META.find((c) => c.label === categoryName);
    return found ? found.emoji : '🌱';
  };

  return (
    <section className="mt-8">
      <div className="flex items-center justify-between mb-4 px-1">
        <h2 className="text-lg font-semibold text-sprout-text tracking-tight flex items-center gap-2">
          <span>Today's Journal</span>
          <span className="text-xs font-normal text-sprout-muted bg-[#ece7da] px-2 py-0.5 rounded-full">
            {transactions.length}
          </span>
        </h2>
      </div>

      {transactions.length === 0 ? (
        <div className="bg-sprout-surface rounded-3xl p-8 text-center border border-[#ece7da] border-dashed">
          <div className="w-12 h-12 mx-auto bg-sprout-soft-green/50 text-2xl rounded-2xl flex items-center justify-center mb-3">
            🌱
          </div>
          <p className="text-sprout-text font-medium text-sm">A blank page for today</p>
          <p className="text-sprout-muted text-xs mt-1 max-w-xs mx-auto">
            Log your first coffee, travel, or any small spend to start building your daily journal.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((tx) => {
            const isExpense = tx.type === 'expense';
            const accountName = TRACKED_ACCOUNTS.find((account) => account.id === tx.account)?.label;
            const transferToName = TRACKED_ACCOUNTS.find((account) => account.id === tx.transferToAccount)?.label;
            return (
              <div
                key={tx.id}
                className="group bg-sprout-surface rounded-2xl p-4 sm:p-4.5 border border-[#e8e4d8] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-sm transition-all duration-150 flex items-center justify-between gap-3 animate-fade-in"
              >
                {/* Left side: Icon + Title & Category */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl flex-shrink-0 transition-colors ${
                      isExpense
                        ? 'bg-sprout-soft-green/40 text-sprout-text'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {getCategoryEmoji(tx.category)}
                  </div>

                  <div className="min-w-0">
                    <p className="font-semibold text-sprout-text text-sm sm:text-base leading-snug truncate">
                      {tx.description || tx.category}
                    </p>
                    <div className="flex items-center gap-1.5 text-xs text-sprout-muted mt-0.5">
                      <span className="truncate">{tx.category}</span>
                      <span>·</span>
                      <span className="bg-[#ede9dc] px-1.5 py-0.2 rounded text-[11px] text-sprout-muted font-medium">
                        {tx.type === 'transfer' ? `${accountName ?? 'Unassigned'} → ${transferToName ?? 'Unassigned'}` : accountName ?? tx.paymentMethod}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right side: Amount + Delete Action */}
                <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                  <div className="text-right">
                    <span
                      className={`text-base sm:text-lg font-bold font-sans tracking-tight ${
                        isExpense
                          ? 'text-sprout-text'
                          : 'text-sprout-primary'
                      }`}
                    >
                          {tx.type === 'transfer' ? '↔₹' : isExpense ? '−₹' : '+₹'}
                      {tx.amount.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <button
                    onClick={() => onDeleteTransaction(tx.id)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-sprout-muted hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 transition-all"
                    title="Delete entry"
                    aria-label="Delete entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
