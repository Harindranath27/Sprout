import React, { useState } from 'react';
import type { Transaction } from '../types/finance';
import { ALL_CATEGORY_META, TRACKED_ACCOUNTS } from '../constants/finance';
import { Trash2, Edit3 } from 'lucide-react';
import { getTransactionTimeInput } from '../utils/dateUtils';

interface TransactionItemProps {
  transaction: Transaction;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void | Promise<void>;
}

export const TransactionItem: React.FC<TransactionItemProps> = ({
  transaction,
  onEdit,
  onDelete,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const isExpense = transaction.type === 'expense';
  const foundCategory = ALL_CATEGORY_META.find((c) => c.label === transaction.category);
  const emoji = foundCategory ? foundCategory.emoji : '🌱';
  const accountName = TRACKED_ACCOUNTS.find((account) => account.id === transaction.account)?.label;
  const transferToName = TRACKED_ACCOUNTS.find((account) => account.id === transaction.transferToAccount)?.label;

  const formattedTime = React.useMemo(() => {
    const time = getTransactionTimeInput(transaction.date, transaction.createdAt);
    if (!time) return null;
    const [hours, minutes] = time.split(':').map(Number);
    const displayTime = new Date(2000, 0, 1, hours, minutes).toLocaleTimeString('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true,
    });
    return displayTime;
  }, [transaction.date, transaction.createdAt]);

  const handleDeleteClick = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    await new Promise((resolve) => setTimeout(resolve, 280));
    try {
      await onDelete(transaction.id);
    } catch {
      setIsDeleting(false);
    }
  };

  return (
    <div
      style={{
        transition: 'all 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        opacity: isDeleting ? 0 : 1,
        transform: isDeleting ? 'scale(0.94) translateY(-8px)' : 'scale(1) translateY(0)',
      }}
      className="group bg-sprout-surface rounded-2xl p-4 sm:p-4.5 border border-[#E3DEC9] shadow-[0_1px_3px_rgba(38,56,44,0.04)] hover:shadow-md hover:border-sprout-primary/30 flex items-center justify-between gap-3 animate-fade-in"
    >
      {/* Icon + Title & Category details */}
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          style={{
            backgroundColor: isExpense ? foundCategory?.bgLight || '#DDE8D5' : '#D1FAE5',
            borderColor: isExpense ? foundCategory?.borderColor || '#C9D9BE' : '#A7F3D0',
          }}
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center text-xl flex-shrink-0 transition-transform group-hover:scale-105 border shadow-2xs"
        >
          {emoji}
        </div>

        <div className="min-w-0">
          <p className="font-semibold text-sprout-text text-sm sm:text-base leading-snug truncate">
            {transaction.description || transaction.category}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-sprout-muted mt-1 flex-wrap">
            <span
              className="font-medium"
              style={{ color: isExpense ? foundCategory?.textColor || '#456B43' : '#065F46' }}
            >
              {transaction.category}
            </span>
            <span>·</span>
              <span className="bg-[#EFEAE0] px-2 py-0.5 rounded-md text-[11px] text-sprout-text font-medium">
              {transaction.type === 'transfer' ? `${accountName ?? 'Unassigned'} → ${transferToName ?? 'Unassigned'}` : accountName ?? transaction.paymentMethod}
            </span>
            {formattedTime && (
              <>
                <span>·</span>
                <span className="text-[11px] text-sprout-muted">{formattedTime}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Amount + Actions */}
      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        <div className="text-right">
          <span
            className={`text-base sm:text-lg font-bold font-sans tracking-tight ${
              isExpense ? 'text-sprout-text' : 'text-sprout-primary'
            }`}
          >
            {transaction.type === 'transfer' ? '↔₹' : isExpense ? '−₹' : '+₹'}
            {transaction.amount.toLocaleString('en-IN')}
          </span>
        </div>

        {/* Edit & Delete Actions */}
        <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
          <button
            onClick={() => onEdit(transaction)}
            disabled={isDeleting}
            className="text-sprout-muted hover:text-sprout-primary p-2 rounded-xl hover:bg-sprout-soft-green/40 transition-colors cursor-pointer"
            title="Edit entry"
            aria-label="Edit entry"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleDeleteClick}
            disabled={isDeleting}
            className="text-sprout-muted hover:text-rose-600 p-2 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer"
            title="Delete entry"
            aria-label="Delete entry"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
