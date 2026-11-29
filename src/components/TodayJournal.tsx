import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { Transaction } from '../types/finance';
import { TransactionItem } from './TransactionItem';
import { Plus, Coffee, Sprout } from 'lucide-react';

interface TodayJournalProps {
  transactions: Transaction[];
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void | Promise<void>;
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

        {/* Action Button inside Journal Header */}
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={onOpenAddModal}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sprout-soft-green/70 text-sprout-primary hover:bg-sprout-primary hover:text-white text-xs font-bold transition-all shadow-2xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add expense</span>
        </motion.button>
      </div>

      {transactions.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl p-8 sm:p-10 text-center border-2 border-dashed border-[#E3DEC9] bg-[#FAF7EF]"
        >
        <div className="w-14 h-14 mx-auto bg-sprout-soft-green/70 rounded-2xl flex items-center justify-center mb-3 text-sprout-primary">
          <Sprout className="w-7 h-7" strokeWidth={1.8} />
          </div>
          <h3 className="text-base font-bold text-sprout-text">
            A fresh page for today
          </h3>
          <p className="text-xs text-sprout-muted mt-1 max-w-sm mx-auto leading-relaxed">
            Whenever you spend—whether on morning coffee, a ride, or a shared lunch—capture it right away.
          </p>
          <div className="mt-5">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sprout-primary text-white text-xs font-semibold hover:bg-sprout-primary-hover shadow-sm transition-all cursor-pointer"
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>Log first spend</span>
            </motion.button>
          </div>
        </motion.div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {transactions.map((tx) => (
              <motion.div
                key={tx.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92, y: -8 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <TransactionItem
                  transaction={tx}
                  onEdit={onEditTransaction}
                  onDelete={onDeleteTransaction}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
};
