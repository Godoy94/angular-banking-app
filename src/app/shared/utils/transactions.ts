import { Transaction, TransactionCategory, TransactionType } from '../../core/models/bank.models';
import { parseDateOnly, toDateOnly } from './format';

export type PeriodPreset = '7' | '15' | '30' | '90' | 'custom';
export type TypeFilter = 'all' | TransactionType;
export type CategoryFilter = 'all' | TransactionCategory;

export interface StatementFilters {
  period: PeriodPreset;
  /** AAAA-MM-DD; usado quando period = custom. */
  from: string;
  to: string;
  type: TypeFilter;
  category: CategoryFilter;
}

export interface DateRange {
  start: Date;
  end: Date;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

/** Intervalo (inclusive) correspondente ao filtro de período. */
export function resolvePeriod(filters: StatementFilters, now: Date = new Date()): DateRange {
  if (filters.period === 'custom') {
    const from = filters.from ? parseDateOnly(filters.from) : new Date(0);
    const to = filters.to ? parseDateOnly(filters.to) : now;
    return { start: startOfDay(from), end: endOfDay(to) };
  }
  const days = Number(filters.period);
  const start = startOfDay(now);
  start.setDate(start.getDate() - (days - 1));
  return { start, end: endOfDay(now) };
}

export function filterTransactions(
  transactions: readonly Transaction[],
  filters: StatementFilters,
  now: Date = new Date(),
): Transaction[] {
  const { start, end } = resolvePeriod(filters, now);
  return transactions
    .filter((t) => {
      const date = new Date(t.date);
      return (
        date >= start &&
        date <= end &&
        (filters.type === 'all' || t.type === filters.type) &&
        (filters.category === 'all' || t.category === filters.category)
      );
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export interface StatementSummary {
  income: number;
  expenses: number;
  net: number;
  count: number;
}

export function summarize(transactions: readonly Transaction[]): StatementSummary {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const t of transactions) {
    const cents = Math.round(t.amount * 100);
    if (t.type === 'credit') incomeCents += cents;
    else expenseCents += cents;
  }
  return {
    income: incomeCents / 100,
    expenses: expenseCents / 100,
    net: (incomeCents - expenseCents) / 100,
    count: transactions.length,
  };
}

export interface TransactionGroup {
  /** AAAA-MM-DD */
  day: string;
  transactions: Transaction[];
}

/** Agrupa por dia, mantendo a ordem recebida (use após filterTransactions). */
export function groupByDay(transactions: readonly Transaction[]): TransactionGroup[] {
  const groups: TransactionGroup[] = [];
  for (const transaction of transactions) {
    const day = toDateOnly(new Date(transaction.date));
    const last = groups.at(-1);
    if (last && last.day === day) last.transactions.push(transaction);
    else groups.push({ day, transactions: [transaction] });
  }
  return groups;
}
