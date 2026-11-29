import type { AccountId, Category, PaymentMethod, Transaction } from '../types/finance';

export interface CategoryMeta {
  label: Category;
  icon: string;
  emoji: string;
  bgLight: string;
  textColor: string;
  borderColor: string;
  colorName: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { label: 'Food & Dining', icon: 'Utensils', emoji: '☕', bgLight: '#FFF2E5', textColor: '#A04E15', borderColor: '#FED7AA', colorName: 'amber-orange' },
  { label: 'Transport', icon: 'Car', emoji: '🚕', bgLight: '#E8F3FC', textColor: '#1A6199', borderColor: '#BAE0FD', colorName: 'sky-blue' },
  { label: 'Shopping', icon: 'ShoppingBag', emoji: '🛍️', bgLight: '#FDECE7', textColor: '#A83A20', borderColor: '#F9C2B4', colorName: 'soft-coral' },
  { label: 'Bills & Utilities', icon: 'Receipt', emoji: '🧾', bgLight: '#FFF8E6', textColor: '#8C6514', borderColor: '#FCE7A6', colorName: 'warm-amber' },
  { label: 'Entertainment', icon: 'Film', emoji: '🎬', bgLight: '#F0EFF9', textColor: '#4F469B', borderColor: '#D4D0F3', colorName: 'lavender' },
  { label: 'Health', icon: 'HeartPulse', emoji: '🌿', bgLight: '#E6F8F3', textColor: '#16735E', borderColor: '#B0EFE0', colorName: 'fresh-mint' },
  { label: 'Education', icon: 'GraduationCap', emoji: '📚', bgLight: '#EAF0FD', textColor: '#2654A8', borderColor: '#C0D5FA', colorName: 'soft-blue' },
  { label: 'Personal', icon: 'Sparkles', emoji: '✨', bgLight: '#EDF5EB', textColor: '#3A6A34', borderColor: '#C7E4C0', colorName: 'sage-green' },
  { label: 'Other', icon: 'CircleEllipsis', emoji: '🌱', bgLight: '#F4F2EB', textColor: '#4A5243', borderColor: '#DFDCCE', colorName: 'neutral-earth' },
];

export const INCOME_CATEGORIES: CategoryMeta[] = [
  { label: 'Salary', icon: 'BriefcaseBusiness', emoji: '💼', bgLight: '#EDF5EB', textColor: '#3A6A34', borderColor: '#C7E4C0', colorName: 'sage-green' },
  { label: 'Freelance', icon: 'Laptop', emoji: '💻', bgLight: '#EAF0FD', textColor: '#2654A8', borderColor: '#C0D5FA', colorName: 'soft-blue' },
  { label: 'Business', icon: 'Store', emoji: '🏪', bgLight: '#FFF2E5', textColor: '#A04E15', borderColor: '#FED7AA', colorName: 'amber-orange' },
  { label: 'Family', icon: 'Users', emoji: '🏡', bgLight: '#FDF0F5', textColor: '#9E2A5B', borderColor: '#F8CADC', colorName: 'pink-rose' },
  { label: 'Gifts', icon: 'Gift', emoji: '🎁', bgLight: '#F0EFF9', textColor: '#4F469B', borderColor: '#D4D0F3', colorName: 'lavender' },
  { label: 'Investments', icon: 'ChartNoAxesCombined', emoji: '📈', bgLight: '#E6F8F3', textColor: '#16735E', borderColor: '#B0EFE0', colorName: 'fresh-mint' },
  { label: 'Refunds', icon: 'Undo2', emoji: '↩️', bgLight: '#FFF8E6', textColor: '#8C6514', borderColor: '#FCE7A6', colorName: 'warm-amber' },
  { label: 'Other', icon: 'CircleEllipsis', emoji: '🌱', bgLight: '#F4F2EB', textColor: '#4A5243', borderColor: '#DFDCCE', colorName: 'neutral-earth' },
];

export const LEGACY_CATEGORY_META: CategoryMeta[] = [
  { label: 'Food & Drinks', icon: 'Utensils', emoji: '☕', bgLight: '#FFF2E5', textColor: '#A04E15', borderColor: '#FED7AA', colorName: 'amber-orange' },
  { label: 'Travel', icon: 'Car', emoji: '🚕', bgLight: '#E8F3FC', textColor: '#1A6199', borderColor: '#BAE0FD', colorName: 'sky-blue' },
  { label: 'Friends & Social', icon: 'Users', emoji: '🌻', bgLight: '#FDF0F5', textColor: '#9E2A5B', borderColor: '#F8CADC', colorName: 'pink-rose' },
  { label: 'Bills', icon: 'Receipt', emoji: '🧾', bgLight: '#FFF8E6', textColor: '#8C6514', borderColor: '#FCE7A6', colorName: 'warm-amber' },
];

export const ALL_CATEGORY_META: CategoryMeta[] = [...CATEGORIES, ...INCOME_CATEGORIES.filter((item) => item.label !== 'Other'), ...LEGACY_CATEGORY_META];

export const TRACKED_ACCOUNTS: { id: Exclude<AccountId, 'unassigned'>; label: string }[] = [
  { id: 'cash', label: 'Cash' },
  { id: 'upi', label: 'UPI / GPay' },
  { id: 'bank', label: 'Bank Account' },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'UPI / GPay',
  'Cash',
  'Card',
  'Bank Transfer',
  'Bank Account',
];

export const INITIAL_SAMPLE_BALANCE = 12450;

const getDateOffset = (daysAgo: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const INITIAL_SAMPLE_TRANSACTIONS: Transaction[] = [
  {
    id: 'sample-1',
    amount: 120,
    type: 'expense',
    category: 'Food & Drinks',
    description: 'Morning Coffee',
    paymentMethod: 'UPI',
    date: getDateOffset(0),
    createdAt: Date.now() - 1000 * 60 * 180,
  },
  {
    id: 'sample-2',
    amount: 180,
    type: 'expense',
    category: 'Travel',
    description: 'Auto Ride',
    paymentMethod: 'UPI',
    date: getDateOffset(0),
    createdAt: Date.now() - 1000 * 60 * 120,
  },
  {
    id: 'sample-3',
    amount: 320,
    type: 'expense',
    category: 'Food & Drinks',
    description: 'Lunch with Friends',
    paymentMethod: 'Card',
    date: getDateOffset(0),
    createdAt: Date.now() - 1000 * 60 * 45,
  },
  {
    id: 'sample-4',
    amount: 500,
    type: 'expense',
    category: 'Travel',
    description: 'Petrol',
    paymentMethod: 'UPI',
    date: getDateOffset(1),
    createdAt: Date.now() - 1000 * 60 * 60 * 28,
  },
  {
    id: 'sample-5',
    amount: 350,
    type: 'expense',
    category: 'Entertainment',
    description: 'Movie Night',
    paymentMethod: 'Card',
    date: getDateOffset(1),
    createdAt: Date.now() - 1000 * 60 * 60 * 24,
  },
  {
    id: 'sample-6',
    amount: 1450,
    type: 'expense',
    category: 'Shopping',
    description: 'Weekend Organic Groceries',
    paymentMethod: 'UPI',
    date: getDateOffset(3),
    createdAt: Date.now() - 1000 * 60 * 60 * 75,
  },
  {
    id: 'sample-7',
    amount: 2500,
    type: 'income',
    category: 'Other',
    description: 'Freelance Design Retainer',
    paymentMethod: 'Bank Transfer',
    date: getDateOffset(3),
    createdAt: Date.now() - 1000 * 60 * 60 * 78,
  },
  {
    id: 'sample-8',
    amount: 450,
    type: 'expense',
    category: 'Health',
    description: 'Vitamin Supplements',
    paymentMethod: 'UPI',
    date: getDateOffset(5),
    createdAt: Date.now() - 1000 * 60 * 60 * 125,
  },
];
