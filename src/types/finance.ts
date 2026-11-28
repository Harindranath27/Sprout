export type TransactionType = 'expense' | 'income';

export type Category = 
  | 'Food & Drinks'
  | 'Travel'
  | 'Shopping'
  | 'Entertainment'
  | 'Friends & Social'
  | 'Personal'
  | 'Bills'
  | 'Health'
  | 'Education'
  | 'Other';

export type PaymentMethod = 'UPI' | 'Cash' | 'Card' | 'Bank Transfer';

export interface Transaction {
  id: string;
  amount: number;
  type: TransactionType;
  category: Category;
  description: string;
  paymentMethod: PaymentMethod;
  date: string; // ISO date string 'YYYY-MM-DD' or timestamp
  createdAt: number;
}
