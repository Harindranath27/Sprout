import { formatLocalDateKey, getTransactionDateKey } from './dateUtils';

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

export const getTodayDateString = (): string => formatLocalDateKey(new Date());

export const formatDisplayDate = (dateStr: string): string => {
  const key = getTransactionDateKey(dateStr);
  if (!key) return 'Unknown date';
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
};

export const getGreeting = (): { greeting: string; icon: string } => {
  const hour = new Date().getHours();
  if (hour < 12) {
    return { greeting: 'Good morning', icon: '🌱' };
  } else if (hour < 17) {
    return { greeting: 'Good afternoon', icon: '☀️' };
  } else if (hour < 21) {
    return { greeting: 'Good evening', icon: '🌿' };
  } else {
    return { greeting: 'Good night', icon: '🌙' };
  }
};
