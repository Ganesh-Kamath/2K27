import type {
  FinanceAccountRecord,
  FinanceTransactionRecord,
  RecurringFrequency,
} from '@/types/records';
import { addDaysToIsoDate } from '@/utils/date';

export function computeAccountBalance(
  account: FinanceAccountRecord,
  transactions: FinanceTransactionRecord[]
): number {
  let balance = account.openingBalance;

  for (const tx of transactions) {
    if (tx.accountId === account.id) {
      if (tx.type === 'income') balance += tx.amount;
      else if (tx.type === 'expense' || tx.type === 'savings') balance -= tx.amount;
      else if (tx.type === 'transfer') balance -= tx.amount;
    }
    if (tx.type === 'transfer' && tx.toAccountId === account.id) {
      balance += tx.amount;
    }
  }

  return Number(balance.toFixed(2));
}

export interface FinancialSummary {
  income: number;
  expenses: number;
  savings: number;
  net: number;
}

/**
 * Computes income, expenses, and savings while strictly excluding transfers
 * so internal account transfers never cause double-counting.
 */
export function computeFinancialSummary(
  transactions: FinanceTransactionRecord[]
): FinancialSummary {
  let income = 0;
  let expenses = 0;
  let savings = 0;

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    if (tx.type === 'income') income += tx.amount;
    else if (tx.type === 'expense') expenses += tx.amount;
    else if (tx.type === 'savings') savings += tx.amount;
  }

  return {
    income: Number(income.toFixed(2)),
    expenses: Number(expenses.toFixed(2)),
    savings: Number(savings.toFixed(2)),
    net: Number((income - expenses - savings).toFixed(2)),
  };
}

export function computeCategoryBreakdown(
  transactions: FinanceTransactionRecord[],
  type: 'expense' | 'income' = 'expense'
): { category: string; total: number }[] {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== type) continue;
    map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
  }
  return Array.from(map.entries())
    .map(([category, total]) => ({ category, total: Number(total.toFixed(2)) }))
    .sort((a, b) => b.total - a.total);
}

export function advanceRecurringDate(
  currentDate: string,
  frequency: RecurringFrequency,
  customIntervalDays?: number
): string {
  if (frequency === 'daily') return addDaysToIsoDate(currentDate, 1);
  if (frequency === 'weekly') return addDaysToIsoDate(currentDate, 7);
  if (frequency === 'custom_days') {
    return addDaysToIsoDate(currentDate, Math.max(1, customIntervalDays ?? 1));
  }
  const [y, m, d] = currentDate.split('-').map(Number);
  if (!y || !m || !d) return currentDate;
  if (frequency === 'monthly') {
    const next = new Date(y, m, d);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
      next.getDate()
    ).padStart(2, '0')}`;
  }
  // yearly
  return `${y + 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
