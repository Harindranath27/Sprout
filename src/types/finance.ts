export type TransactionType = 'expense' | 'income' | 'transfer';

export type ExpenseCategory =
  | 'Food & Dining'
  | 'Transport'
  | 'Shopping'
  | 'Bills & Utilities'
  | 'Entertainment'
  | 'Health'
  | 'Education'
  | 'Personal'
  | 'Other';

export type IncomeCategory =
  | 'Salary'
  | 'Freelance'
  | 'Business'
  | 'Family'
  | 'Gifts'
  | 'Investments'
  | 'Refunds'
  | 'Other';

// Legacy labels remain valid so older records and backups are preserved verbatim.
export type LegacyCategory =
  | 'Food & Drinks'
  | 'Travel'
  | 'Friends & Social'
  | 'Bills';

export type Category = ExpenseCategory | IncomeCategory | LegacyCategory;

export type AccountId = 'cash' | 'upi' | 'bank' | 'unassigned';
export type TrackedAccountId = Exclude<AccountId, 'unassigned'>;
export type AccountOpeningBalances = Record<TrackedAccountId, number>;
export type PaymentMethod = 'UPI' | 'UPI / GPay' | 'Cash' | 'Card' | 'Bank Transfer' | 'Bank Account';

export interface Transaction {
  id: string;
  amount: number;
  type: TransactionType;
  category: Category;
  description: string;
  paymentMethod: PaymentMethod;
  /** Missing on historical records; those remain unassigned until the user assigns them. */
  account?: AccountId;
  /** Used only by transfers. */
  transferToAccount?: TrackedAccountId;
  date: string; // ISO date string 'YYYY-MM-DD' or timestamp
  createdAt: number;
}
