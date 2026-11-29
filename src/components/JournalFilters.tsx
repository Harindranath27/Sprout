import React from 'react';
import type { Category, PaymentMethod, TransactionType } from '../types/finance';
import { CATEGORIES, INCOME_CATEGORIES, LEGACY_CATEGORY_META, PAYMENT_METHODS } from '../constants/finance';
import { Search, X, SlidersHorizontal } from 'lucide-react';

interface JournalFiltersProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedType: TransactionType | 'all';
  onTypeChange: (t: TransactionType | 'all') => void;
  selectedCategory: Category | 'all';
  onCategoryChange: (c: Category | 'all') => void;
  selectedPaymentMethod: PaymentMethod | 'all';
  onPaymentMethodChange: (p: PaymentMethod | 'all') => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
  onTypeSelection?: (t: TransactionType | 'all') => void;
}

export const JournalFilters: React.FC<JournalFiltersProps> = ({
  searchQuery,
  onSearchChange,
  selectedType,
  onTypeChange,
  selectedCategory,
  onCategoryChange,
  selectedPaymentMethod,
  onPaymentMethodChange,
  onResetFilters,
  hasActiveFilters,
  onTypeSelection,
}) => {
  const categoryGroups = selectedType === 'expense'
    ? [{ label: 'Expenses', items: [...CATEGORIES, ...LEGACY_CATEGORY_META] }]
    : selectedType === 'income'
    ? [{ label: 'Income', items: INCOME_CATEGORIES }]
    : selectedType === 'transfer'
    ? []
    : [
        { label: 'Expenses', items: [...CATEGORIES, ...LEGACY_CATEGORY_META] },
        { label: 'Income', items: INCOME_CATEGORIES },
      ];
  return (
    <div className="bg-sprout-surface rounded-3xl p-5 border border-[#E3DEC9] shadow-xs space-y-3.5">
      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-sprout-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          placeholder="Search entries by note or description (e.g., Coffee, Petrol, Lunch)..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-10 pr-9 py-2.5 rounded-2xl border border-[#DED8C7] bg-[#FAF7EF] text-xs sm:text-sm text-sprout-text placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-sprout-primary focus:ring-2 focus:ring-sprout-primary/20 transition-all"
        />
        {searchQuery && (
          <button
            onClick={() => onSearchChange('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-sprout-muted hover:text-sprout-text p-1 cursor-pointer"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter Selectors */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-sprout-muted mr-1">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Filter by:</span>
        </div>

        {/* Type Filter */}
        <select
          value={selectedType}
          onChange={(e) => (onTypeSelection ?? onTypeChange)(e.target.value as TransactionType | 'all')}
          className="text-xs bg-white border border-[#DED8C7] rounded-xl px-3 py-1.5 text-sprout-text font-medium focus:outline-none focus:border-sprout-primary cursor-pointer shadow-2xs"
        >
          <option value="all">All Types</option>
          <option value="expense">Expenses Only</option>
          <option value="income">Income Only</option>
          <option value="transfer">Transfers Only</option>
        </select>

        {/* Category Filter */}
        <select
          value={selectedCategory}
          onChange={(e) => onCategoryChange(e.target.value as Category | 'all')}
          className="text-xs bg-white border border-[#DED8C7] rounded-xl px-3 py-1.5 text-sprout-text font-medium focus:outline-none focus:border-sprout-primary max-w-[140px] sm:max-w-none cursor-pointer shadow-2xs"
        >
          <option value="all">All Categories</option>
          {categoryGroups.map((group) => <optgroup key={group.label} label={group.label}>
            {group.items.map((c) => <option key={`${group.label}-${c.label}`} value={c.label}>{c.emoji} {c.label}</option>)}
          </optgroup>)}
        </select>

        {/* Payment Method Filter */}
        <select
          value={selectedPaymentMethod}
          onChange={(e) =>
            onPaymentMethodChange(e.target.value as PaymentMethod | 'all')
          }
          className="text-xs bg-white border border-[#DED8C7] rounded-xl px-3 py-1.5 text-sprout-text font-medium focus:outline-none focus:border-sprout-primary cursor-pointer shadow-2xs"
        >
          <option value="all">All Payment Modes</option>
          {PAYMENT_METHODS.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </select>

        {/* Reset button if active */}
        {hasActiveFilters && (
          <button
            onClick={onResetFilters}
            className="text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-xl transition-colors ml-auto flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <X className="w-3.5 h-3.5" />
            <span>Reset filters</span>
          </button>
        )}
      </div>
    </div>
  );
};
