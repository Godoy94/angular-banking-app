import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BankStore } from '../../core/services/bank-store.service';
import { loginDemo, provideBankTesting, until } from '../../testing/test-utils';
import { Home } from './home';

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let store: BankStore;

  const el = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) => el().querySelector(selector)?.textContent?.replace(/\s/g, ' ').trim();

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    await loginDemo();
    store = TestBed.inject(BankStore);
    fixture = TestBed.createComponent(Home);
    await fixture.whenStable();
  });

  async function loaded(): Promise<void> {
    store.load();
    await until(() => expect(store.loaded()).toBe(true));
    await fixture.whenStable();
  }

  it('shows a loading skeleton until the data arrives', () => {
    expect(el().querySelector('[aria-label="Carregando seus dados"]')).not.toBeNull();
  });

  it('shows the balance in BRL, the credit card and recent transactions', async () => {
    await loaded();
    expect(text('[data-testid="balance"]')).toBe('R$ 8.452,37');
    expect(el().querySelector('.credit-card__number')?.textContent).toContain('4821');
    expect(el().querySelectorAll('app-transaction-list').length).toBeGreaterThan(0);
    expect(el().querySelectorAll('li.tx').length).toBeGreaterThanOrEqual(5);
    expect(el().textContent).toContain('Próximos pagamentos');
  });

  it('hides and shows the balance', async () => {
    await loaded();
    const toggle = () => el().querySelector<HTMLButtonElement>('.balance__toggle')!;

    expect(toggle().getAttribute('aria-label')).toBe('Ocultar saldo');
    toggle().click();
    await fixture.whenStable();
    expect(text('[data-testid="balance"]')).toBe('R$ ••••••');
    expect(toggle().getAttribute('aria-label')).toBe('Mostrar saldo');
    expect(toggle().getAttribute('aria-pressed')).toBe('true');

    toggle().click();
    await fixture.whenStable();
    expect(text('[data-testid="balance"]')).toBe('R$ 8.452,37');
  });

  it('shows an error with retry when loading fails', async () => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    store = TestBed.inject(BankStore);
    fixture = TestBed.createComponent(Home);
    store.load();
    await until(() => expect(el().textContent).toContain('Tentar novamente'), () => fixture.detectChanges());
  });
});
