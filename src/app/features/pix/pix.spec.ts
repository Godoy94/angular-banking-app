import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BankStore } from '../../core/services/bank-store.service';
import { byText, loginDemo, provideBankTesting, setValue, until } from '../../testing/test-utils';
import { Pix } from './pix';

describe('Pix', () => {
  let fixture: ComponentFixture<Pix>;
  let store: BankStore;

  const el = () => fixture.nativeElement as HTMLElement;
  const keyInput = () => el().querySelector<HTMLInputElement>('#pix-key')!;
  const amountInput = () => el().querySelector<HTMLInputElement>('#pix-amount')!;
  const submit = () => el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
  const text = () => (el().textContent ?? '').replace(/\s/g, ' ');
  const alerts = () => Array.from(el().querySelectorAll('[role="alert"]')).map((a) => a.textContent!.trim());
  const LABELS: Record<string, string> = { cpf: 'CPF', email: 'E-mail', phone: 'Celular', random: 'Chave aleatória' };
  const pickType = (value: string) => {
    byText(el(), 'label', LABELS[value])!.querySelector<HTMLInputElement>('input')!.click();
  };

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    await loginDemo();
    store = TestBed.inject(BankStore);
    store.load();
    await until(() => expect(store.loaded()).toBe(true));
    fixture = TestBed.createComponent(Pix);
    await fixture.whenStable();
  });

  async function fill(key: string, amount: string): Promise<void> {
    setValue(keyInput(), key);
    setValue(amountInput(), amount);
    await fixture.whenStable();
  }

  describe('validation', () => {
    it('requires key and amount', async () => {
      submit();
      await fixture.whenStable();
      expect(alerts()).toEqual(['Informe a chave Pix.', 'Informe o valor.']);
      expect(el().textContent).toContain('Dados');
      expect(el().querySelector('#confirm-title')).toBeNull();
    });

    it('validates each key type', async () => {
      const cases: [string, string, string][] = [
        ['cpf', '111.111.111-11', 'Informe um CPF válido.'],
        ['email', 'sem-arroba', 'Informe um e-mail válido.'],
        ['phone', '123', 'Informe um celular válido com DDD.'],
        ['random', 'abc', 'Informe uma chave aleatória válida (formato UUID).'],
      ];
      for (const [type, value, message] of cases) {
        pickType(type);
        await fixture.whenStable();
        setValue(keyInput(), value);
        await fixture.whenStable();
        expect(alerts()).toContain(message);
      }
    });

    it('clears the key when the key type changes', async () => {
      setValue(keyInput(), '529.982.247-25');
      pickType('email');
      await fixture.whenStable();
      expect(keyInput().value).toBe('');
    });

    it('rejects amounts above the balance and the Pix limit', async () => {
      await fill('111.444.777-35', String(store.balance() + 1));
      expect(alerts()).toContain('Saldo insuficiente para este valor.');

      await fill('111.444.777-35', '20001');
      expect(alerts()).toContain('O limite por transação é R$ 20.000,00.');

      await fill('111.444.777-35', '0');
      expect(alerts()).toContain('O valor mínimo é R$ 0,01.');
    });
  });

  describe('flow', () => {
    it('goes form → confirmation → receipt and updates the balance', async () => {
      const before = store.balance();
      await fill('111.444.777-35', '150.25');
      setValue(el().querySelector<HTMLInputElement>('#pix-description')!, 'Jantar');
      submit();

      await until(() => expect(el().querySelector('#confirm-title')).not.toBeNull(), () => fixture.detectChanges());
      expect(text()).toContain('R$ 150,25');
      expect(el().textContent).toContain('111.444.777-35');
      expect(el().textContent).toContain('Jantar');

      byText(el(), 'button', 'Confirmar Pix')!.click();
      await until(() => expect(el().querySelector('#receipt-title')).not.toBeNull(), () => fixture.detectChanges());

      expect(el().textContent).toContain('Pix enviado com sucesso!');
      expect(text()).toContain('R$ 150,25');
      expect(el().textContent).toContain('Ana Beatriz Lima');
      expect(el().querySelector('.pix-dl__mono')?.textContent).toMatch(/^E/);
      expect(store.balance()).toBeCloseTo(before - 150.25, 2);
    });

    it('lets the user go back and edit', async () => {
      await fill('111.444.777-35', '10');
      submit();
      await until(() => expect(el().querySelector('#confirm-title')).not.toBeNull(), () => fixture.detectChanges());

      byText(el(), 'button', 'Voltar e editar')!.click();
      await fixture.whenStable();
      expect(keyInput().value).toBe('111.444.777-35');
    });

    it('starts a new transfer from the receipt', async () => {
      await fill('111.444.777-35', '10');
      submit();
      await until(() => expect(el().querySelector('#confirm-title')).not.toBeNull(), () => fixture.detectChanges());
      byText(el(), 'button', 'Confirmar Pix')!.click();
      await until(() => expect(el().querySelector('#receipt-title')).not.toBeNull(), () => fixture.detectChanges());

      byText(el(), 'button', 'Fazer outro Pix')!.click();
      await fixture.whenStable();
      expect(keyInput().value).toBe('');
    });

    it('shows the API error for unknown keys and stays on the form', async () => {
      pickType('email');
      await fixture.whenStable();
      await fill('alguem@naoexiste.com', '10');
      submit();
      await until(() => expect(alerts()).toContain('Chave Pix não encontrada.'), () => fixture.detectChanges());
      expect(el().querySelector('#confirm-title')).toBeNull();
    });

    it('does not allow sending to the user own CPF', async () => {
      await fill('529.982.247-25', '10');
      submit();
      await until(() => expect(alerts().join(' ')).toContain('própria conta'), () => fixture.detectChanges());
    });
  });
});
