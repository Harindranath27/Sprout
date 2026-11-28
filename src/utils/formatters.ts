export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

export const getTodayDateString = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatDisplayDate = (dateStr: string): string => {
  const [year, month, day] = dateStr.split('-').map(Number);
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
