export interface MoneyInputResult {
  value: number | null;
  error: string | null;
}

export function validateMoneyInput(raw: string, allowNegative = false): MoneyInputResult {
  const valueText = raw.trim();
  const pattern = allowNegative ? /^-?(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/ : /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/;
  if (!valueText || !pattern.test(valueText)) {
    return { value: null, error: 'Enter an amount with no more than two decimal places.' };
  }
  const value = Number(valueText);
  if (!Number.isFinite(value) || Math.abs(value) >= 1_000_000_000_000) {
    return { value: null, error: 'Enter a finite amount below ₹1,000,000,000,000.' };
  }
  if (!allowNegative && value <= 0) {
    return { value: null, error: 'Please enter an amount greater than zero.' };
  }
  return { value, error: null };
}
