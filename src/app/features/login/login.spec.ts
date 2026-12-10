import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DEMO_EMAIL, DEMO_PASSWORD } from '../../core/services/mock-api.service';
import { byText, provideBankTesting, setValue, until } from '../../testing/test-utils';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let navigate: ReturnType<typeof vi.spyOn>;

  const el = () => fixture.nativeElement as HTMLElement;
  const input = (id: string) => el().querySelector<HTMLInputElement>(`#${id}`)!;
  const submit = () => el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
  });

  it('shows validation messages when submitting an empty form', async () => {
    submit();
    await fixture.whenStable();
    expect(el().textContent).toContain('Informe seu e-mail.');
    expect(el().textContent).toContain('Informe sua senha.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('validates e-mail format and password length', async () => {
    setValue(input('email'), 'sem-arroba');
    setValue(input('password'), '123');
    submit();
    await fixture.whenStable();
    expect(el().textContent).toContain('Informe um e-mail válido.');
    expect(el().textContent).toContain('pelo menos 6 caracteres');
  });

  it('fills the demo credentials', async () => {
    byText(el(), 'button', 'Preencher automaticamente')!.click();
    await fixture.whenStable();
    expect(input('email').value).toBe(DEMO_EMAIL);
    expect(input('password').value).toBe(DEMO_PASSWORD);
  });

  it('toggles password visibility', async () => {
    expect(input('password').type).toBe('password');
    byText(el(), 'button', 'Mostrar')!.click();
    await fixture.whenStable();
    expect(input('password').type).toBe('text');
  });

  it('logs in and navigates to /inicio', async () => {
    setValue(input('email'), DEMO_EMAIL);
    setValue(input('password'), DEMO_PASSWORD);
    submit();

    await until(() => expect(navigate).toHaveBeenCalledWith('/inicio'));
    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(true);
  });

  it('shows the API error on invalid credentials', async () => {
    setValue(input('email'), DEMO_EMAIL);
    setValue(input('password'), 'senha-errada');
    submit();

    await until(
      () => expect(el().querySelector('[role="alert"]')?.textContent).toContain('E-mail ou senha inválidos.'),
      () => fixture.detectChanges(),
    );
    expect(navigate).not.toHaveBeenCalled();
    expect(byText<HTMLButtonElement>(el(), 'button', 'Entrar')!.disabled).toBe(false);
  });
});
