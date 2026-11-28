import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type {
  TransactionType,
  Category,
  PaymentMethod,
  Transaction,
} from '../types/finance';
import { CATEGORIES, PAYMENT_METHODS } from '../constants/finance';
import { getTodayDateString } from '../utils/formatters';
import { X, ArrowDownRight, ArrowUpRight, Sparkles } from 'lucide-react';
import { modalVariants } from '../utils/motionTokens';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTransaction?: Transaction | null;
  onSave: (tx: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
}

const QUICK_AMOUNTS = [50, 100, 200, 500];
const LAST_PAYMENT_METHOD_KEY = 'sprout_last_pm_v1';

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  initialTransaction,
  onSave,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<Category>('Food & Drinks');
  const [description, setDescription] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => {
    try {
      const saved = localStorage.getItem(LAST_PAYMENT_METHOD_KEY);
      if (saved && (saved === 'UPI' || saved === 'Cash' || saved === 'Card' || saved === 'Bank Transfer')) {
        return saved as PaymentMethod;
      }
      return 'UPI';
    } catch {
      return 'UPI';
    }
  });
  const [date, setDate] = useState<string>(getTodayDateString());
  const [time, setTime] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSavedFeedback, setIsSavedFeedback] = useState(false);

  useEffect(() => {
    if (initialTransaction) {
      setType(initialTransaction.type);
      setAmount(initialTransaction.amount.toString());
      setCategory(initialTransaction.category);
      setDescription(initialTransaction.description);
      setPaymentMethod(initialTransaction.paymentMethod);
      setDate(initialTransaction.date);
      if (initialTransaction.createdAt) {
        const d = new Date(initialTransaction.createdAt);
        setTime(
          `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
        );
      }
      setError('');
    } else {
      setType('expense');
      setAmount('');
      setCategory('Food & Drinks');
      setDescription('');
      try {
        const saved = localStorage.getItem(LAST_PAYMENT_METHOD_KEY);
        if (saved && (saved === 'UPI' || saved === 'Cash' || saved === 'Card' || saved === 'Bank Transfer')) {
          setPaymentMethod(saved as PaymentMethod);
        }
      } catch {
        // default remains
      }
      setDate(getTodayDateString());
      const now = new Date();
      setTime(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
      setNotes('');
      setError('');
    }
    setIsSavedFeedback(false);
  }, [initialTransaction, isOpen]);

  const isEditing = Boolean(initialTransaction);

  const handleQuickAddAmount = (addVal: number) => {
    const cur = parseFloat(amount) || 0;
    setAmount((cur + addVal).toString());
    if (error) setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    try {
      localStorage.setItem(LAST_PAYMENT_METHOD_KEY, paymentMethod);
    } catch {
      // ignore
    }

    const finalDesc = notes.trim()
      ? `${description.trim() || category} · ${notes.trim()}`
      : description.trim() || category;

    setIsSavedFeedback(true);

    setTimeout(() => {
      onSave(
        {
          amount: Math.round(parsedAmount * 100) / 100,
          type,
          category,
          description: finalDesc,
          paymentMethod,
          date: date || getTodayDateString(),
        },
        initialTransaction ? initialTransaction.id : undefined
      );
      onClose();
    }, 280);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          {/* Backdrop */}
          <motion.div
            variants={modalVariants.backdrop}
            initial="initial"
            animate="animate"
            exit="exit"
            className="fixed inset-0 bg-[#26382C]/40 backdrop-blur-xs"
            onClick={onClose}
          />

          {/* Modal / Bottom Sheet */}
          <motion.div
            variants={modalVariants.dialog}
            initial="initial"
            animate="animate"
            exit="exit"
            className="relative w-full max-w-lg bg-sprout-surface rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E3DEC9] p-6 sm:p-7 z-10 max-h-[92vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-[#EAE5D8]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sprout-soft-green flex items-center justify-center text-sprout-primary text-base animate-sprout-grow">
                  🌱
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold text-sprout-text">
                    {isEditing ? 'Edit Entry' : 'Log an Entry'}
                  </h3>
                  <p className="text-xs text-sprout-muted">
                    {isEditing ? 'Update details anytime.' : 'Quick, mindful & effortless (under 10s).'}
                  </p>
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="p-2 rounded-xl text-sprout-muted hover:text-sprout-text hover:bg-sprout-soft-green/30 transition-colors cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {/* Expense or Income Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#F4F1E8] rounded-2xl border border-[#E3DEC9]">
                <button
                  type="button"
                  onClick={() => setType('expense')}
                  className={`py-2 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    type === 'expense'
                      ? 'bg-sprout-surface text-sprout-text shadow-xs scale-[1.02]'
                      : 'text-sprout-muted hover:text-sprout-text'
                  }`}
                >
                  <ArrowDownRight className="w-4 h-4 text-sprout-coral" />
                  <span>Expense</span>
                </button>
                <button
                  type="button"
                  onClick={() => setType('income')}
                  className={`py-2 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    type === 'income'
                      ? 'bg-sprout-surface text-sprout-primary shadow-xs scale-[1.02]'
                      : 'text-sprout-muted hover:text-sprout-text'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4 text-sprout-primary" />
                  <span>Income</span>
                </button>
              </div>

              {/* Amount Input with Quick Presets */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-sprout-muted">
                    Amount
                  </label>
                  {/* Quick Amount Presets */}
                  <div className="flex items-center gap-1.5">
                    {QUICK_AMOUNTS.map((val) => (
                      <motion.button
                        key={val}
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.92 }}
                        onClick={() => handleQuickAddAmount(val)}
                        className="px-2 py-0.5 rounded-lg bg-sprout-soft-green/60 hover:bg-sprout-soft-green text-sprout-primary font-bold text-[11px] cursor-pointer"
                      >
                        +{val}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="relative rounded-2xl border border-[#DED8C7] bg-white overflow-hidden focus-within:border-sprout-primary focus-within:ring-2 focus-within:ring-sprout-primary/20 transition-all shadow-2xs">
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
                    className="w-full pl-10 pr-4 py-3.5 text-3xl font-extrabold text-sprout-text placeholder:text-gray-300 focus:outline-none"
                  />
                </div>
                {error && <p className="text-xs text-rose-600 font-medium mt-1.5">{error}</p>}
              </div>

              {/* Expressive Category selection with soft individual colors */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-2">
                  Category
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                  {CATEGORIES.map((cat) => {
                    const isSelected = category === cat.label;
                    return (
                      <motion.button
                        key={cat.label}
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setCategory(cat.label)}
                        style={{
                          backgroundColor: isSelected ? cat.bgLight : '#FFFFFF',
                          borderColor: isSelected ? cat.borderColor : '#E8E4D8',
                        }}
                        className={`flex items-center gap-2 p-2.5 rounded-xl text-left border text-xs font-semibold transition-all cursor-pointer shadow-2xs ${
                          isSelected ? 'ring-2 ring-sprout-primary/30' : 'hover:bg-sprout-bg/60'
                        }`}
                      >
                        <span className="text-base">{cat.emoji}</span>
                        <span className="truncate" style={{ color: isSelected ? cat.textColor : '#26382C' }}>
                          {cat.label}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Description & Optional Tag */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">
                    Note / Description
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Morning Coffee, Fuel"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DED8C7] bg-white text-xs sm:text-sm text-sprout-text placeholder:text-gray-400 focus:outline-none focus:border-sprout-primary focus:ring-1 focus:ring-sprout-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">
                    Optional Tag / Location
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Cafe, Office, Metro"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DED8C7] bg-white text-xs sm:text-sm text-sprout-text placeholder:text-gray-400 focus:outline-none focus:border-sprout-primary focus:ring-1 focus:ring-sprout-primary"
                  />
                </div>
              </div>

              {/* Payment Method, Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DED8C7] bg-white text-xs sm:text-sm text-sprout-text font-medium focus:outline-none focus:border-sprout-primary cursor-pointer"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DED8C7] bg-white text-xs sm:text-sm text-sprout-text font-medium focus:outline-none focus:border-sprout-primary cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">
                    Time (optional)
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DED8C7] bg-white text-xs sm:text-sm text-sprout-text font-medium focus:outline-none focus:border-sprout-primary cursor-pointer"
                  />
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-2">
                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  disabled={isSavedFeedback}
                  className={`w-full py-4 px-6 rounded-2xl text-white font-bold text-sm sm:text-base shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    isSavedFeedback
                      ? 'bg-emerald-600'
                      : 'bg-sprout-primary hover:bg-sprout-primary-hover shadow-sprout-primary/20'
                  }`}
                >
                  {isSavedFeedback ? (
                    <motion.span
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="flex items-center gap-2"
                    >
                      <span>🌱 Recorded & Growing!</span>
                    </motion.span>
                  ) : (
                    <>
                      <span>{isEditing ? 'Save Changes' : `Record ${type === 'expense' ? 'Expense' : 'Income'}`}</span>
                      <Sparkles className="w-4 h-4 text-sprout-yellow" />
                    </>
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
