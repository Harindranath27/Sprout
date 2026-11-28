import React, { useState } from 'react';
import type {
  TransactionType,
  Category,
  PaymentMethod,
  Transaction,
} from '../types/finance';
import { CATEGORIES, PAYMENT_METHODS } from '../constants/finance';
import { getTodayDateString } from '../utils/formatters';
import { X, ArrowDownRight, ArrowUpRight } from 'lucide-react';

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void;
}

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  isOpen,
  onClose,
  onAddTransaction,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<Category>('Food & Drinks');
  const [description, setDescription] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [date, setDate] = useState<string>(getTodayDateString());
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    onAddTransaction({
      amount: Math.round(parsedAmount * 100) / 100,
      type,
      category,
      description: description.trim() || category,
      paymentMethod,
      date: date || getTodayDateString(),
    });

    // Reset form
    setAmount('');
    setDescription('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-sprout-text/30 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Modal / Bottom Sheet */}
      <div className="relative w-full max-w-lg bg-sprout-surface rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#e8e4d8] p-6 sm:p-7 z-10 max-h-[92vh] overflow-y-auto animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-sprout-soft-green/40">
          <div>
            <h3 className="text-xl font-bold text-sprout-text">
              Log an entry
            </h3>
            <p className="text-xs text-sprout-muted mt-0.5">
              Keep it simple and natural.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-sprout-muted hover:text-sprout-text hover:bg-sprout-soft-green/30 transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Expense or Income Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-sprout-bg rounded-2xl border border-[#e6e2d5]">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`py-2 px-4 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                type === 'expense'
                  ? 'bg-sprout-surface text-sprout-text shadow-sm'
                  : 'text-sprout-muted hover:text-sprout-text'
              }`}
            >
              <ArrowDownRight className="w-4 h-4 text-sprout-coral" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`py-2 px-4 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                type === 'income'
                  ? 'bg-sprout-surface text-sprout-primary shadow-sm'
                  : 'text-sprout-muted hover:text-sprout-text'
              }`}
            >
              <ArrowUpRight className="w-4 h-4 text-sprout-primary" />
              Income
            </button>
          </div>

          {/* Amount Input */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-sprout-muted mb-1.5">
              Amount
            </label>
            <div className="relative rounded-2xl border border-[#ded8c7] bg-white overflow-hidden focus-within:border-sprout-primary focus-within:ring-2 focus-within:ring-sprout-primary/20 transition-all">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-sprout-text/60">
                ₹
              </span>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                autoFocus
                placeholder="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError('');
                }}
                className="w-full pl-10 pr-4 py-3.5 text-3xl font-bold text-sprout-text placeholder:text-gray-300 focus:outline-none"
              />
            </div>
            {error && <p className="text-xs text-rose-500 mt-1.5">{error}</p>}
          </div>

          {/* Category selection */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-sprout-muted mb-2">
              Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat.label;
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => setCategory(cat.label)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl text-left border text-xs font-medium transition-all ${
                      isSelected
                        ? 'border-sprout-primary bg-sprout-soft-green/60 text-sprout-text shadow-xs'
                        : 'border-[#eae5d8] bg-white hover:bg-sprout-bg/60 text-sprout-text'
                    }`}
                  >
                    <span className="text-base">{cat.emoji}</span>
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-sprout-muted mb-1.5">
              Description (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Morning Coffee, Groceries, Auto ride"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#ded8c7] bg-white text-sm text-sprout-text placeholder:text-gray-400 focus:outline-none focus:border-sprout-primary focus:ring-1 focus:ring-sprout-primary"
            />
          </div>

          {/* Payment Method & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-sprout-muted mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#ded8c7] bg-white text-sm text-sprout-text focus:outline-none focus:border-sprout-primary"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-sprout-muted mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#ded8c7] bg-white text-sm text-sprout-text focus:outline-none focus:border-sprout-primary"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3.5 px-6 rounded-2xl bg-sprout-primary hover:bg-sprout-primary-hover text-white font-semibold text-base shadow-md shadow-sprout-primary/20 transition-all active:scale-[0.99] flex items-center justify-center gap-2"
            >
              <span>Record {type === 'expense' ? 'Expense' : 'Income'}</span>
              <span>🌱</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
