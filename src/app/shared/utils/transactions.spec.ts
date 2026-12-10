import { Transaction } from '../../core/models/bank.models';
import { parseDateOnly, toDateOnly } from './format';
import { StatementFilters, filterTransactions, groupByDay, resolvePeriod, summarize } from './transactions';

const NOW = new Date(2026, 11, 10, 15, 0, 0);

function tx(id: string, date: Date, amount: number, type: Transaction['type'], category: Transaction['category'] = 'other'): Transaction {
  return { id, date: date.toISOString(), description: id, amount, type, category };
}

const TRANSACTIONS: Transaction[] = [
  tx('today-debit', new Date(2026, 11, 10, 9, 0), 50, 'debit', 'card'),
  tx('today-credit', new Date(2026, 11, 10, 8, 0), 200, 'credit', 'pix'),
  tx('3d-debit', new Date(2026, 11, 7, 12, 0), 30, 'debit', 'bill'),
  tx('20d-credit', new Date(2026, 10, 20, 12, 0), 1000, 'credit', 'salary'),
  tx('60d-debit', new Date(2026, 9, 11, 12, 0), 75, 'debit', 'card'),
];

const base: StatementFilters = { period: '30', from: '', to: '', type: 'all', category: 'all' };

describe('date helpers', () => {
  it('round-trips date-only strings without timezone shifts', () => {
    expect(toDateOnly(parseDateOnly('2026-12-01'))).toBe('2026-12-01');
    expect(parseDateOnly('2026-02-28').getDate()).toBe(28);
  });
});

describe('transactions utils', () => {
  it('resolves preset periods inclusively', () => {
    const { start, end } = resolvePeriod({ ...base, period: '7' }, NOW);
    expect(toDateOnly(start)).toBe('2026-12-04');
    expect(toDateOnly(end)).toBe('2026-12-10');
  });

  it('resolves custom periods', () => {
    const { start, end } = resolvePeriod({ ...base, period: 'custom', from: '2026-11-01', to: '2026-11-30' }, NOW);
    expect(toDateOnly(start)).toBe('2026-11-01');
    expect(toDateOnly(end)).toBe('2026-11-30');
  });

  it('filters by period, newest first', () => {
    expect(filterTransactions(TRANSACTIONS, { ...base, period: '7' }, NOW).map((t) => t.id)).toEqual([
      'today-debit',
      'today-credit',
      '3d-debit',
    ]);
    expect(filterTransactions(TRANSACTIONS, { ...base, period: '30' }, NOW)).toHaveLength(4);
    expect(filterTransactions(TRANSACTIONS, { ...base, period: '90' }, NOW)).toHaveLength(5);
  });

  it('filters by type and category', () => {
    expect(filterTransactions(TRANSACTIONS, { ...base, period: '90', type: 'credit' }, NOW)).toHaveLength(2);
    expect(filterTransactions(TRANSACTIONS, { ...base, period: '90', category: 'card' }, NOW)).toHaveLength(2);
    expect(
      filterTransactions(TRANSACTIONS, { ...base, period: '90', type: 'debit', category: 'card' }, NOW),
    ).toHaveLength(2);
  });

  it('filters by a custom range', () => {
    const result = filterTransactions(
      TRANSACTIONS,
      { ...base, period: 'custom', from: '2026-11-15', to: '2026-11-25' },
      NOW,
    );
    expect(result.map((t) => t.id)).toEqual(['20d-credit']);
  });

  it('summarizes income, expenses and balance', () => {
    expect(summarize(TRANSACTIONS.slice(0, 3))).toEqual({ income: 200, expenses: 80, net: 120, count: 3 });
    expect(summarize([])).toEqual({ income: 0, expenses: 0, net: 0, count: 0 });
  });

  it('groups consecutive transactions by day', () => {
    const groups = groupByDay(filterTransactions(TRANSACTIONS, { ...base, period: '7' }, NOW));
    expect(groups.map((g) => [g.day, g.transactions.length])).toEqual([
      ['2026-12-10', 2],
      ['2026-12-07', 1],
    ]);
  });
});
