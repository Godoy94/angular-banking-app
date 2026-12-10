import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Transaction } from '../../core/models/bank.models';
import { provideBankTesting } from '../../testing/test-utils';
import { TransactionList } from './transaction-list';

const TRANSACTIONS: Transaction[] = [
  { id: '1', date: new Date(2026, 11, 10, 9, 30).toISOString(), description: 'Café Central', amount: 18.5, type: 'debit', category: 'card' },
  { id: '2', date: new Date(2026, 11, 9, 8, 0).toISOString(), description: 'Salário', amount: 5000, type: 'credit', category: 'salary' },
];

describe('TransactionList', () => {
  let fixture: ComponentFixture<TransactionList>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    fixture = TestBed.createComponent(TransactionList);
  });

  const el = () => fixture.nativeElement as HTMLElement;

  it('renders each transaction with sign, BRL amount and category', async () => {
    fixture.componentRef.setInput('transactions', TRANSACTIONS);
    await fixture.whenStable();

    const items = el().querySelectorAll('li.tx');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Café Central');
    expect(items[0].textContent).toContain('Cartão');
    expect(items[0].textContent?.replace(/\s/g, ' ')).toContain('− R$ 18,50');
    expect(items[1].textContent?.replace(/\s/g, ' ')).toContain('+ R$ 5.000,00');
    expect(items[1].querySelector('.amount--credit')).not.toBeNull();
  });

  it('announces the direction to screen readers', async () => {
    fixture.componentRef.setInput('transactions', TRANSACTIONS);
    await fixture.whenStable();
    const hints = Array.from(el().querySelectorAll('.sr-only')).map((n) => n.textContent?.trim());
    expect(hints).toEqual(['Saída de', 'Entrada de']);
  });

  it('shows the full date by default and only the time when showDate is false', async () => {
    fixture.componentRef.setInput('transactions', TRANSACTIONS.slice(0, 1));
    await fixture.whenStable();
    expect(el().textContent).toContain('10/12/2026');

    fixture.componentRef.setInput('showDate', false);
    await fixture.whenStable();
    expect(el().textContent).not.toContain('10/12/2026');
    expect(el().textContent).toContain('09:30');
  });

  it('shows an empty state', async () => {
    fixture.componentRef.setInput('transactions', []);
    await fixture.whenStable();
    expect(el().textContent).toContain('Nenhuma movimentação encontrada.');
  });
});
