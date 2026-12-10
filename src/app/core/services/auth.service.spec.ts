import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { provideBankTesting } from '../../testing/test-utils';
import { SESSION_KEY } from '../config/tokens';
import { AuthService } from './auth.service';
import { DEMO_EMAIL, DEMO_PASSWORD, createFakeToken } from './mock-api.service';

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
  });

  it('starts unauthenticated', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.user()).toBeNull();
  });

  it('logs in, exposes user/token and persists the session', async () => {
    const auth = TestBed.inject(AuthService);
    await firstValueFrom(auth.login(DEMO_EMAIL, DEMO_PASSWORD));

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.user()?.name).toBe('Ana Beatriz Lima');
    expect(JSON.parse(localStorage.getItem(SESSION_KEY) ?? '{}').token).toBe(auth.token());
  });

  it('keeps the state unauthenticated when the login fails', async () => {
    const auth = TestBed.inject(AuthService);
    await expect(firstValueFrom(auth.login(DEMO_EMAIL, 'errada'))).rejects.toMatchObject({ status: 401 });
    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('logs out, clears storage and redirects to /login', async () => {
    const auth = TestBed.inject(AuthService);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await firstValueFrom(auth.login(DEMO_EMAIL, DEMO_PASSWORD));

    auth.logout();

    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('does not redirect when asked not to', () => {
    const auth = TestBed.inject(AuthService);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    auth.logout(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('restores a valid session from storage', () => {
    const session = { token: createFakeToken('u1'), user: { id: 'u1', name: 'Ana', email: DEMO_EMAIL, cpf: '1' } };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(true);
  });

  it('ignores an expired or corrupted session', () => {
    const expired = createFakeToken('u1', Date.now() - 60 * 60 * 1000);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token: expired, user: {} }));
    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(false);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    localStorage.setItem(SESSION_KEY, '{not json');
    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(false);
  });
});
