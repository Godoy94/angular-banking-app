import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BankStore } from '../../core/services/bank-store.service';
import { byText, loginDemo, provideBankTesting, setValue, until } from '../../testing/test-utils';
import { Statement } from './statement';

describe('Statement', () => {
  let fixture: ComponentFixture<Statement>;
  let store: BankStore;

  const el = () => fixture.nativeElement as HTMLElement;
  const count = () => Number(/^\d+/.exec(el().querySelector('[data-testid="count"]')!.textContent!.trim())![0]);
  const money = (id: string) => el().querySelector(`[data-testid="${id}"]`)!.textContent!.replace(/\s/g, ' ').trim();
  const radio = (name: string, value: string) =>
    el().querySelector<HTMLInputElement>(`input[type="radio"][formControlName="${name}"][value="${value}"]`)!;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    await loginDemo();
    store = TestBed.inject(BankStore);
    fixture = TestBed.createComponent(Statement);
    store.load();
    await until(() => expect(store.loaded()).toBe(true));
    await fixture.whenStable();
  });

  async function choose(name: string, value: string): Promise<void> {
    radio(name, value).click();
    await fixture.whenStable();
  }

  it('lists the last 30 days grouped by day, with a summary', async () => {
    expect(count()).toBeGreaterThan(5);
    expect(el().querySelectorAll('section.day').length).toBeGreaterThan(1);
    expect(money('income')).toMatch(/^R\$ [\d.]+,\d{2}$/);
    expect(money('expenses')).toMatch(/^R\$ [\d.]+,\d{2}$/);
  });

  it('filters by period', async () => {
    const month = count();
    setValue(el().querySelector<HTMLSelectElement>('#period')!, '7');
    await fixture.whenStable();
    const week = count();
    expect(week).toBeLessThan(month);

    setValue(el().querySelector<HTMLSelectElement>('#period')!, '90');
    await fixture.whenStable();
    expect(count()).toBeGreaterThanOrEqual(month);
  });

  it('filters by type (entradas / saídas)', async () => {
    const all = count();
    await choose('type', 'credit');
    const credits = count();
    expect(el().querySelectorAll('.amount--debit')).toHaveLength(0);
    expect(el().querySelectorAll('.amount--credit').length).toBeGreaterThan(0);

    await choose('type', 'debit');
    const debits = count();
    expect(el().querySelectorAll('.tx .amount--credit')).toHaveLength(0);
    expect(credits + debits).toBe(all);
    expect(money('income')).toBe('R$ 0,00');
  });

  it('filters by category and clears the filters', async () => {
    const all = count();
    setValue(el().querySelector<HTMLSelectElement>('#category')!, 'pix');
    await fixture.whenStable();
    expect(count()).toBeLessThan(all);
    expect(el().textContent).toContain('Pix');

    byText(el(), 'button', 'Limpar filtros')!.click();
    await fixture.whenStable();
    expect(count()).toBe(all);
  });

  it('shows custom date fields and flags an invalid range', async () => {
    expect(el().querySelector('#from')).toBeNull();
    setValue(el().querySelector<HTMLSelectElement>('#period')!, 'custom');
    await fixture.whenStable();

    setValue(el().querySelector<HTMLInputElement>('#from')!, '2026-12-10');
    setValue(el().querySelector<HTMLInputElement>('#to')!, '2026-12-01');
    await fixture.whenStable();
    expect(el().textContent).toContain('A data inicial não pode ser posterior');
  });

  it('shows an empty state when nothing matches', async () => {
    setValue(el().querySelector<HTMLSelectElement>('#period')!, 'custom');
    await fixture.whenStable();
    setValue(el().querySelector<HTMLInputElement>('#from')!, '2020-01-01');
    setValue(el().querySelector<HTMLInputElement>('#to')!, '2020-01-31');
    await fixture.whenStable();
    expect(el().textContent).toContain('Nenhuma movimentação encontrada');
  });

  it('paginates with "Mostrar mais"', async () => {
    setValue(el().querySelector<HTMLSelectElement>('#period')!, '90');
    await fixture.whenStable();
    const total = count();
    expect(total).toBeGreaterThan(15);
    expect(el().querySelectorAll('li.tx')).toHaveLength(15);

    byText(el(), 'button', 'Mostrar mais')!.click();
    await fixture.whenStable();
    expect(el().querySelectorAll('li.tx').length).toBe(Math.min(30, total));
  });
});
