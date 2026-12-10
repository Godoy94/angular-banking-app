import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { EnvironmentProviders, LOCALE_ID, Provider } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, Routes } from '@angular/router';
import { MOCK_LATENCY } from '../core/config/tokens';
import { authInterceptor } from '../core/interceptors/auth.interceptor';
import { mockBackendInterceptor } from '../core/interceptors/mock-backend.interceptor';
import { AuthService } from '../core/services/auth.service';
import { DEMO_EMAIL, DEMO_PASSWORD } from '../core/services/mock-api.service';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

registerLocaleData(localePt, 'pt-BR');

/** Providers equivalentes aos do app, mas sem latência simulada. */
export function provideBankTesting(routes: Routes = [{ path: 'login', children: [] }]): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor, mockBackendInterceptor])),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: MOCK_LATENCY, useValue: { min: 0, max: 0 } },
  ];
}

/** Faz login com a conta demo usando a cadeia HTTP real (interceptors + API fake). */
export async function loginDemo(): Promise<void> {
  await firstValueFrom(TestBed.inject(AuthService).login(DEMO_EMAIL, DEMO_PASSWORD));
}

/** Aguarda uma condição (re-renderizando o componente a cada tentativa). */
export async function until(check: () => void, detect?: () => void): Promise<void> {
  await vi.waitFor(
    () => {
      detect?.();
      check();
    },
    { timeout: 3000, interval: 5 },
  );
}

/** Preenche um input/select e dispara os eventos que o Angular escuta. */
export function setValue(element: HTMLInputElement | HTMLSelectElement, value: string): void {
  element.value = value;
  element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  element.dispatchEvent(new Event('blur'));
}

export function byText<T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string, text: string): T | null {
  return (
    (Array.from(root.querySelectorAll(selector)) as T[]).find((el) => (el.textContent ?? '').includes(text)) ?? null
  );
}
