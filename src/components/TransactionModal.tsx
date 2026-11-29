import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type {
  TransactionType,
  Category,
  PaymentMethod,
  Transaction,
  AccountId,
} from '../types/finance';
import { ALL_CATEGORY_META, CATEGORIES, INCOME_CATEGORIES, TRACKED_ACCOUNTS } from '../constants/finance';
import { getTodayDateString } from '../utils/formatters';
import { getDateTimeInputDate, getTransactionTimeInput, withDateAndTime } from '../utils/dateUtils';
import { validateMoneyInput } from '../utils/moneyValidation';
import { X, ArrowDownRight, ArrowUpRight, Sparkles } from 'lucide-react';
import { modalVariants } from '../utils/motionTokens';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTransaction?: Transaction | null;
  onSave: (tx: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string, requestId?: string) => Promise<void>;
  preferredAccount?: Exclude<AccountId, 'unassigned'> | null;
}

const QUICK_AMOUNTS = [50, 100, 200, 500];

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  initialTransaction,
  onSave,
  preferredAccount,
}) => {
  useModalScrollLock(isOpen);
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<Category>('Food & Dining');
  const [description, setDescription] = useState<string>('');
  const [account, setAccount] = useState<AccountId>(preferredAccount ?? 'upi');
  const [transferToAccount, setTransferToAccount] = useState<Exclude<AccountId, 'unassigned'>>('cash');
  const [date, setDate] = useState<string>(getTodayDateString());
  const [time, setTime] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSavedFeedback, setIsSavedFeedback] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const pendingTransactionId = useRef<string | null>(null);
  const originalDateTime = useRef<{ raw: string; date: string; time: string } | null>(null);

  useEffect(() => {
    if (!isOpen) pendingTransactionId.current = null;
    if (initialTransaction) {
      setType(initialTransaction.type);
      setAmount(initialTransaction.amount.toString());
      setCategory(initialTransaction.category);
      setDescription(initialTransaction.description);
      setAccount(initialTransaction.account ?? 'unassigned');
      if (initialTransaction.type === 'transfer') {
        setTransferToAccount(initialTransaction.transferToAccount ?? 'cash');
      }
      const editDate = getDateTimeInputDate(initialTransaction.date);
      const editTime = getTransactionTimeInput(initialTransaction.date, initialTransaction.createdAt);
      setDate(editDate);
      setTime(editTime);
      originalDateTime.current = { raw: initialTransaction.date, date: editDate, time: editTime };
      setError('');
    } else {
      setType('expense');
      setAmount('');
      setCategory('Food & Dining');
      setDescription('');
      setAccount(preferredAccount ?? 'upi');
      setDate(getTodayDateString());
      const now = new Date();
      setTime(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
      originalDateTime.current = null;
      setNotes('');
      setError('');
    }
    setIsSavedFeedback(false);
  }, [initialTransaction, isOpen, preferredAccount]);

  const isEditing = Boolean(initialTransaction);
  const activeCategories = type === 'income' ? INCOME_CATEGORIES : CATEGORIES;
  const categoryOptions = initialTransaction?.type === type && !activeCategories.some((item) => item.label === initialTransaction.category)
    ? [...activeCategories, ...ALL_CATEGORY_META.filter((item) => item.label === initialTransaction.category)]
    : activeCategories;

  const handleQuickAddAmount = (addVal: number) => {
    const cur = parseFloat(amount) || 0;
    setAmount((cur + addVal).toString());
    if (error) setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = validateMoneyInput(amount);
    if (parsed.value === null) {
      setError(parsed.error ?? 'Please enter a valid amount');
      return;
    }
    const parsedAmount = parsed.value;

    if (type === 'transfer' && (account === 'unassigned' || account === transferToAccount)) {
      setError('Choose two different accounts for a transfer');
      return;
    }
    if (type !== 'transfer' && account === 'unassigned' && !initialTransaction) {
      setError('Choose an account for this transaction');
      return;
    }

    const paymentMethod: PaymentMethod = account === 'cash' ? 'Cash' : account === 'upi' ? 'UPI / GPay' : account === 'bank' ? 'Bank Account' : initialTransaction?.paymentMethod ?? 'UPI';
    const fromLabel = TRACKED_ACCOUNTS.find((item) => item.id === account)?.label ?? 'account';
    const toLabel = TRACKED_ACCOUNTS.find((item) => item.id === transferToAccount)?.label ?? 'account';
    const finalDesc = type === 'transfer'
      ? description.trim() || `Transfer · ${fromLabel} to ${toLabel}`
      : notes.trim()
      ? `${description.trim() || category} · ${notes.trim()}`
      : description.trim() || category;

    setError('');
    setIsSaving(true);
    if (!initialTransaction && !pendingTransactionId.current) {
      pendingTransactionId.current = 'tx-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    }
    try {
      await onSave(
        {
          amount: parsedAmount,
          type,
          category: type === 'transfer' ? 'Other' : category,
          description: finalDesc,
          paymentMethod,
          account,
          ...(type === 'transfer' ? { transferToAccount } : {}),
          date: initialTransaction
            && originalDateTime.current?.date === date
            && originalDateTime.current?.time === time
            ? originalDateTime.current.raw
            : withDateAndTime(date || getTodayDateString(), time),
        },
        initialTransaction ? initialTransaction.id : undefined,
        pendingTransactionId.current ?? undefined
      );
      setIsSavedFeedback(true);
      await new Promise((resolve) => setTimeout(resolve, 280));
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this transaction. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none">
          {/* Backdrop */}
          <motion.div
            variants={modalVariants.backdrop}
            initial="initial"
            animate="animate"
            exit="exit"
            className="fixed inset-0 bg-[#26382C]/40 backdrop-blur-xs"
            onClick={() => { if (!isSaving) onClose(); }}
          />

          {/* Modal / Bottom Sheet */}
          <motion.div
            variants={modalVariants.dialog}
            initial="initial"
            animate="animate"
            exit="exit"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-modal-title"
            className="sprout-modal-panel relative w-full max-w-lg bg-sprout-surface rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E3DEC9] p-5 sm:p-7 z-10"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-[#EAE5D8]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sprout-soft-green flex items-center justify-center text-sprout-primary text-base animate-sprout-grow">
                  🌱
                </div>
                <div>
                  <h3 id="transaction-modal-title" className="font-serif text-xl font-bold text-sprout-text">
                    {isEditing ? 'Edit Entry' : 'Log an Entry'}
                  </h3>
                  <p className="text-xs text-sprout-muted">
                    {isEditing ? 'Update details anytime.' : 'Quick, mindful & effortless (under 10s).'}
                  </p>
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => { if (!isSaving) onClose(); }}
                className="p-2 rounded-xl text-sprout-muted hover:text-sprout-text hover:bg-sprout-soft-green/30 transition-colors cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {/* Expense or Income Toggle */}
              <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#F4F1E8] rounded-2xl border border-[#E3DEC9]">
                <button
                  type="button"
                  onClick={() => { setType('expense'); setCategory('Food & Dining'); }}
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
                  onClick={() => { setType('income'); setCategory('Salary'); }}
                  className={`py-2 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    type === 'income'
                      ? 'bg-sprout-surface text-sprout-primary shadow-xs scale-[1.02]'
                      : 'text-sprout-muted hover:text-sprout-text'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4 text-sprout-primary" />
                  <span>Income</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setType('transfer'); if (account === 'unassigned') setAccount('upi'); }}
                  className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    type === 'transfer' ? 'bg-sprout-surface text-sprout-primary shadow-xs' : 'text-sprout-muted hover:text-sprout-text'
                  }`}
                >
                  <span>⇄</span><span>Transfer</span>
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
              {type !== 'transfer' && <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-2">
                  {type === 'expense' ? 'Where did you spend this money?' : 'Where did this money come from?'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pr-1">
                  {categoryOptions.map((cat) => {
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
              </div>}

              {/* Description & Optional Tag */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">
                    {type === 'income' ? 'Source / Description' : type === 'transfer' ? 'Transfer note (optional)' : 'Note / Description'}
                  </label>
                  <input
                    type="text"
                    placeholder={type === 'income' ? 'e.g. Monthly salary' : type === 'transfer' ? 'e.g. Move savings to cash' : 'e.g. Morning Coffee, Fuel'}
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

              {/* Account source/destination, Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">
                    {type === 'income' ? 'Received into' : type === 'transfer' ? 'From account' : 'Paid from'}
                  </label>
                  <select
                    value={account}
                    onChange={(e) => setAccount(e.target.value as AccountId)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DED8C7] bg-white text-xs sm:text-sm text-sprout-text font-medium focus:outline-none focus:border-sprout-primary cursor-pointer"
                  >
                    {account === 'unassigned' && type !== 'transfer' && <option value="unassigned">Unassigned (historical)</option>}
                    {TRACKED_ACCOUNTS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                {type === 'transfer' && <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">To account</label>
                  <select value={transferToAccount} onChange={(e) => setTransferToAccount(e.target.value as typeof transferToAccount)} className="w-full px-3 py-2 rounded-xl border border-[#DED8C7] bg-white text-xs sm:text-sm text-sprout-text font-medium focus:outline-none focus:border-sprout-primary cursor-pointer">
                    {TRACKED_ACCOUNTS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                </div>}

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sprout-muted mb-1.5">Date</label>
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DED8C7] bg-white text-xs sm:text-sm text-sprout-text font-medium focus:outline-none focus:border-sprout-primary cursor-pointer" />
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
                  disabled={isSavedFeedback || isSaving}
                  className={`w-full py-4 px-6 rounded-2xl text-white font-bold text-sm sm:text-base shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    isSavedFeedback
                      ? 'bg-emerald-600'
                      : 'bg-sprout-primary hover:bg-sprout-primary-hover shadow-sprout-primary/20'
                  }`}
                >
                  {isSaving ? (
                    <span>Saving securely…</span>
                  ) : isSavedFeedback ? (
                    <motion.span
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="flex items-center gap-2"
                    >
                      <span>🌱 Recorded & Growing!</span>
                    </motion.span>
                  ) : (
                    <>
                      <span>{isEditing ? 'Save Changes' : `Record ${type === 'expense' ? 'Expense' : type === 'income' ? 'Income' : 'Transfer'}`}</span>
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
