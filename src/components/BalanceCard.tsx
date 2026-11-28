import React, { useState } from 'react';
import { formatCurrency } from '../utils/formatters';
import { Pencil, Check, X } from 'lucide-react';

interface BalanceCardProps {
  availableBalance: number;
  onUpdateInitialBalance?: (newInitial: number) => void;
}

export const BalanceCard: React.FC<BalanceCardProps> = ({
  availableBalance,
  onUpdateInitialBalance,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState('');

  const handleStartEdit = () => {
    setEditValue(availableBalance.toString());
    setIsEditing(true);
  };

  const handleSave = () => {
    const parsed = parseFloat(editValue);
    if (!isNaN(parsed) && onUpdateInitialBalance) {
      // Calculate what initial balance needs to be to make available balance equal parsed
      const diff = parsed - availableBalance;
      onUpdateInitialBalance(diff); // diff will be applied relative or we pass new calculated base
    }
    setIsEditing(false);
  };

  return (
    <div className="bg-sprout-surface rounded-3xl p-6 sm:p-7 border border-[#e8e4d8] shadow-sm relative overflow-hidden transition-all duration-200 hover:shadow-md">
      {/* Subtle organic background glow decoration */}
      <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-sprout-soft-green/35 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute top-0 right-0 p-5 pointer-events-none opacity-20">
        <span className="text-4xl">🌱</span>
      </div>

      <div className="relative z-10">
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm font-medium tracking-wide text-sprout-muted uppercase">
            Money available
          </span>
          {!isEditing && onUpdateInitialBalance && (
            <button
              onClick={handleStartEdit}
              className="text-sprout-muted hover:text-sprout-primary text-xs flex items-center gap-1 opacity-60 hover:opacity-100 transition-opacity"
              title="Adjust base balance"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit base</span>
            </button>
          )}
        </div>

        {isEditing ? (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-2xl font-bold text-sprout-text">₹</span>
            <input
              type="number"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="w-full text-2xl sm:text-3xl font-bold bg-white/80 border border-sprout-primary/30 rounded-xl px-3 py-1 text-sprout-text focus:outline-none focus:ring-2 focus:ring-sprout-primary/30"
              autoFocus
            />
            <button
              onClick={handleSave}
              className="p-2 rounded-xl bg-sprout-primary text-white hover:bg-sprout-primary-hover transition-colors"
            >
              <Check className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsEditing(false)}
              className="p-2 rounded-xl bg-gray-100 text-sprout-muted hover:bg-gray-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="mt-2.5 flex items-baseline">
            <h2 className="text-3xl sm:text-4xl font-bold text-sprout-text tracking-tight font-sans">
              {formatCurrency(availableBalance)}
            </h2>
          </div>
        )}

        <p className="mt-2 text-xs text-sprout-muted">
          Your current available cash, ready for mindful decisions.
        </p>
      </div>
    </div>
  );
};
