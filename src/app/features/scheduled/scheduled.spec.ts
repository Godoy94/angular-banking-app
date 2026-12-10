import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { BankStore } from '../../core/services/bank-store.service';
import { toDateOnly } from '../../shared/utils/format';
import { byText, loginDemo, provideBankTesting, setValue, until } from '../../testing/test-utils';
import { Scheduled, barcodeValidator, futureDateValidator } from './scheduled';

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateOnly(d);
}

describe('scheduled validators', () => {
  it('accepts an empty barcode and 44-48 digits (ignoring separators)', () => {
    expect(barcodeValidator(new FormControl(''))).toBeNull();
    expect(barcodeValidator(new FormControl('1'.repeat(44)))).toBeNull();
    expect(barcodeValidator(new FormControl('83640000001 3 92700138000 2 03000241123 7 00000000000 1'))).toBeNull();
    expect(barcodeValidator(new FormControl('123'))).toEqual({ barcode: true });
    expect(barcodeValidator(new FormControl('1'.repeat(49)))).toEqual({ barcode: true });
  });

  it('rejects past dates', () => {
    expect(futureDateValidator(new FormControl(daysFromNow(-1)))).toEqual({ pastDate: true });
    expect(futureDateValidator(new FormControl(daysFromNow(0)))).toBeNull();
    expect(futureDateValidator(new FormControl(daysFromNow(3)))).toBeNull();
    expect(futureDateValidator(new FormControl(''))).toBeNull();
  });
});

describe('Scheduled', () => {
  let fixture: ComponentFixture<Scheduled>;
  let store: BankStore;

  const el = () => fixture.nativeElement as HTMLElement;
  const field = (id: string) => el().querySelector<HTMLInputElement>(`#${id}`)!;
  const submit = () => el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
  const upcomingCount = () => el().querySelectorAll('section[aria-labelledby="upcoming-title"] li.tx').length;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    await loginDemo();
    store = TestBed.inject(BankStore);
    store.load();
    await until(() => expect(store.loaded()).toBe(true));
    fixture = TestBed.createComponent(Scheduled);
    await fixture.whenStable();
  });

  async function openForm(): Promise<void> {
    byText(el(), 'button', 'Agendar pagamento')!.click();
    await fixture.whenStable();
  }

  it('lists upcoming payments with total and history', () => {
    expect(upcomingCount()).toBe(store.upcomingPayments().length);
    expect(el().textContent).toContain('Total:');
    expect(el().textContent).toContain('Histórico');
    expect(el().textContent).toContain('Pago');
  });

  it('validates the form', async () => {
    await openForm();
    submit();
    await fixture.whenStable();
    expect(el().textContent).toContain('Informe uma descrição.');
    expect(el().textContent).toContain('Informe o beneficiário.');
    expect(el().textContent).toContain('Informe um valor maior que zero.');
    expect(el().textContent).toContain('Informe a data de vencimento.');

    setValue(field('sch-date'), daysFromNow(-2));
    setValue(field('sch-barcode'), '123');
    await fixture.whenStable();
    expect(el().textContent).toContain('A data não pode ser anterior a hoje.');
    expect(el().textContent).toContain('entre 44 e 48 dígitos');
  });

  it('schedules a new payment', async () => {
    const before = upcomingCount();
    await openForm();
    setValue(field('sch-description'), 'Academia');
    setValue(field('sch-beneficiary'), 'Smart Fit');
    setValue(field('sch-amount'), '99.9');
    setValue(field('sch-date'), daysFromNow(4));
    submit();

    await until(() => expect(el().textContent).toContain('Pagamento agendado com sucesso.'), () => fixture.detectChanges());
    expect(upcomingCount()).toBe(before + 1);
    expect(el().textContent).toContain('Academia');
    expect(el().querySelector('form')).toBeNull();
  });

  it('pays a payment now, debiting the balance', async () => {
    const balance = store.balance();
    const target = store.upcomingPayments()[0];
    byText(el(), 'button', 'Pagar agora')!.click();

    await until(() => expect(el().textContent).toContain('pago com sucesso'), () => fixture.detectChanges());
    expect(store.scheduled().find((p) => p.id === target.id)?.status).toBe('paid');
    await until(() => expect(store.balance()).toBeCloseTo(balance - target.amount, 2));
  });

  it('cancels a payment and moves it to the history', async () => {
    const before = upcomingCount();
    byText(el(), 'button', 'Cancelar')!.click();

    await until(() => expect(el().textContent).toContain('cancelado.'), () => fixture.detectChanges());
    expect(upcomingCount()).toBe(before - 1);
    expect(el().textContent).toContain('Cancelado');
  });

  it('shows an empty state without scheduled payments', async () => {
    store.scheduled.set([]);
    await fixture.whenStable();
    expect(el().textContent).toContain('Você não tem pagamentos agendados.');
  });
});
