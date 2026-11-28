import React from 'react';
import type { Transaction } from '../types/finance';
import { TransactionItem } from './TransactionItem';
import { Plus, Coffee } from 'lucide-react';

interface TodayJournalProps {
  transactions: Transaction[];
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onOpenAddModal: () => void;
}

export const TodayJournal: React.FC<TodayJournalProps> = ({
  transactions,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAddModal,
}) => {
  return (
    <section className="bg-sprout-surface rounded-3xl p-6 sm:p-7 border border-[#E3DEC9] shadow-sm">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#EAE5D8]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-sprout-text tracking-tight">
              Today's Journal
            </h2>
            <span className="text-xs font-bold text-sprout-primary bg-sprout-soft-green px-2.5 py-0.5 rounded-full">
              {transactions.length}
            </span>
          </div>
          <p className="text-xs text-sprout-muted mt-0.5">
            Your mindful daily spending diary
          </p>
        </div>

        {/* Action Button inside Journal Header for quick access */}
        <button
          onClick={onOpenAddModal}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sprout-soft-green/70 text-sprout-primary hover:bg-sprout-primary hover:text-white text-xs font-bold transition-all shadow-2xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Add expense</span>
        </button>
      </div>

      {transactions.length === 0 ? (
        <div className="rounded-2xl p-8 sm:p-10 text-center border-2 border-dashed border-[#E3DEC9] bg-[#FAF7EF]">
          <div className="w-14 h-14 mx-auto bg-sprout-soft-green/70 text-2xl rounded-2xl flex items-center justify-center mb-3 text-sprout-primary">
            🌱
          </div>
          <h3 className="text-base font-bold text-sprout-text">
            A fresh page for today
          </h3>
          <p className="text-xs text-sprout-muted mt-1 max-w-sm mx-auto leading-relaxed">
            Whenever you spend—whether on morning coffee, a ride, or a shared lunch—capture it right away.
          </p>
          <div className="mt-5">
            <button
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sprout-primary text-white text-xs font-semibold hover:bg-sprout-primary-hover shadow-sm transition-all cursor-pointer"
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>Log first spend</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {transactions.map((tx) => (
            <TransactionItem
              key={tx.id}
              transaction={tx}
              onEdit={onEditTransaction}
              onDelete={onDeleteTransaction}
            />
          ))}
        </div>
      )}
    </section>
  );
};
