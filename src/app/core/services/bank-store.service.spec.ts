import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { loginDemo, provideBankTesting, until } from '../../testing/test-utils';
import { toDateOnly } from '../../shared/utils/format';
import { BALANCE_VISIBLE_KEY } from '../config/tokens';
import { BankStore } from './bank-store.service';

describe('BankStore', () => {
  let store: BankStore;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    await loginDemo();
    store = TestBed.inject(BankStore);
  });

  async function load(): Promise<void> {
    store.load();
    await until(() => expect(store.loaded()).toBe(true));
  }

  it('loads account, card, transactions and scheduled payments', async () => {
    expect(store.loaded()).toBe(false);
    store.load();
    expect(store.loading()).toBe(true);
    await until(() => expect(store.loaded()).toBe(true));

    expect(store.loading()).toBe(false);
    expect(store.account()).not.toBeNull();
    expect(store.card()).not.toBeNull();
    expect(store.transactions().length).toBeGreaterThan(0);
    expect(store.balance()).toBe(store.account()!.balance);
  });

  it('exposes recent transactions sorted from newest to oldest', async () => {
    await load();
    const recent = store.recentTransactions();
    expect(recent).toHaveLength(5);
    const times = recent.map((t) => new Date(t.date).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('computes upcoming payments (sorted) and their total', async () => {
    await load();
    const upcoming = store.upcomingPayments();
    expect(upcoming.every((p) => p.status === 'scheduled')).toBe(true);
    expect(upcoming.map((p) => p.dueDate)).toEqual(upcoming.map((p) => p.dueDate).sort());
    const total = upcoming.reduce((sum, p) => sum + p.amount, 0);
    expect(store.upcomingTotal()).toBeCloseTo(total, 2);
  });

  it('computes card availability and usage', async () => {
    await load();
    const card = store.card()!;
    expect(store.cardAvailable()).toBe(card.limit - card.used);
    expect(store.cardUsage()).toBeCloseTo(card.used / card.limit, 5);
  });

  it('reports a friendly error when the session is invalid', async () => {
    // sem token, a API fake responde 401
    TestBed.inject(BankStore);
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    const fresh = TestBed.inject(BankStore);
    fresh.load();
    await until(() => expect(fresh.error()).toBeTruthy());
    expect(fresh.error()).toContain('Sessão expirada');
    expect(fresh.loaded()).toBe(false);
  });

  it('updates balance and statement after a Pix transfer', async () => {
    await load();
    const balance = store.balance();
    const count = store.transactions().length;

    const receipt = await firstValueFrom(
      store.transferPix({ keyType: 'cpf', key: '11144477735', amount: 250, description: '' }),
    );

    expect(receipt.amount).toBe(250);
    expect(store.balance()).toBeCloseTo(balance - 250, 2);
    expect(store.transactions()).toHaveLength(count + 1);
    expect(store.sortedTransactions()[0].description).toContain('Pix enviado');
  });

  it('propagates Pix errors without touching the balance', async () => {
    await load();
    const balance = store.balance();
    await expect(
      firstValueFrom(store.transferPix({ keyType: 'cpf', key: '11144477735', amount: balance + 1, description: '' })),
    ).rejects.toMatchObject({ status: 422 });
    expect(store.balance()).toBe(balance);
  });

  it('schedules, cancels and pays payments', async () => {
    await load();
    const due = new Date();
    due.setDate(due.getDate() + 3);
    const created = await firstValueFrom(
      store.schedulePayment({ description: 'Seguro', beneficiary: 'Porto', amount: 120, dueDate: toDateOnly(due) }),
    );
    expect(store.upcomingPayments().some((p) => p.id === created.id)).toBe(true);

    const balance = store.balance();
    await firstValueFrom(store.payNow(created.id));
    expect(store.scheduled().find((p) => p.id === created.id)?.status).toBe('paid');
    await until(() => expect(store.balance()).toBeCloseTo(balance - 120, 2));

    const other = store.upcomingPayments()[0];
    await firstValueFrom(store.cancelPayment(other.id));
    expect(store.scheduled().find((p) => p.id === other.id)?.status).toBe('cancelled');
    expect(store.upcomingPayments().some((p) => p.id === other.id)).toBe(false);
  });

  it('toggles and persists balance visibility', async () => {
    expect(store.balanceVisible()).toBe(true);
    store.toggleBalanceVisible();
    expect(store.balanceVisible()).toBe(false);
    TestBed.tick();
    expect(localStorage.getItem(BALANCE_VISIBLE_KEY)).toBe('false');
  });

  it('clears state on reset', async () => {
    await load();
    store.reset();
    expect(store.account()).toBeNull();
    expect(store.transactions()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });
});
