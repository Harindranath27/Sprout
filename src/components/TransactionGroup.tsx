import React from 'react';
import type { Transaction } from '../types/finance';
import { TransactionItem } from './TransactionItem';
import { formatCurrency } from '../utils/formatters';
import { getTransactionDateKey } from '../utils/dateUtils';

interface TransactionGroupProps {
  dateStr: string;
  transactions: Transaction[];
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void | Promise<void>;
}

export const TransactionGroup: React.FC<TransactionGroupProps> = ({
  dateStr,
  transactions,
  onEdit,
  onDelete,
}) => {
  const getReadableDateLabel = (dateString: string): string => {
    const dateKey = getTransactionDateKey(dateString);
    if (!dateKey) return 'Unknown date';
    const today = new Date();
    const [y, m, d] = dateKey.split('-').map(Number);
    const target = new Date(y, m - 1, d);

    const todayPure = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const diffDays = Math.round(
      (todayPure.getTime() - target.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) {
      return `Today · ${target.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      })}`;
    }
    if (diffDays === 1) {
      return `Yesterday · ${target.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      })}`;
    }

    return target.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  };

  const dailyExpenses = transactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const dailyIncome = transactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);

  return (
    <div className="bg-sprout-surface rounded-3xl p-5 sm:p-6 border border-[#E3DEC9] shadow-xs space-y-3.5">
      {/* Date Header + Subtle Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#EAE5D8] gap-1.5">
        <h3 className="font-serif text-base sm:text-lg font-bold text-sprout-text">
          {getReadableDateLabel(dateStr)}
        </h3>
        <div className="flex items-center gap-2 text-xs font-medium text-sprout-muted">
          <span className="bg-sprout-soft-green/60 text-sprout-primary font-bold px-2 py-0.5 rounded-md">
            Spent {formatCurrency(dailyExpenses)}
          </span>
          {dailyIncome > 0 && (
            <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md">
              Received {formatCurrency(dailyIncome)}
            </span>
          )}
        </div>
      </div>

      {/* Transactions */}
      <div className="space-y-2.5">
        {transactions.map((tx) => (
          <TransactionItem
            key={tx.id}
            transaction={tx}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </div>
  );
};
