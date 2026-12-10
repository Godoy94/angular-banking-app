import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SESSION_KEY } from '../config/tokens';
import { AuthService } from '../services/auth.service';
import { createFakeToken } from '../services/mock-api.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let token: string;

  beforeEach(() => {
    localStorage.clear();
    token = createFakeToken('u1');
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ token, user: { id: 'u1', name: 'Ana', email: 'a@a.com', cpf: '1' } }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('adds the Bearer token to API calls', () => {
    http.get('/api/account').subscribe();
    const req = controller.expectOne('/api/account');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    req.flush({});
  });

  it('does not add the token to the login endpoint', () => {
    http.post('/api/auth/login', {}).subscribe();
    const req = controller.expectOne('/api/auth/login');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('does not add the token to external URLs', () => {
    http.get('https://example.com/data').subscribe();
    const req = controller.expectOne('https://example.com/data');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('logs out on a 401 from a protected route and rethrows the error', () => {
    const auth = TestBed.inject(AuthService);
    const logout = vi.spyOn(auth, 'logout').mockImplementation(() => undefined);
    const onError = vi.fn();

    http.get('/api/account').subscribe({ error: onError });
    controller.expectOne('/api/account').flush({ message: 'x' }, { status: 401, statusText: 'Unauthorized' });

    expect(logout).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('does not log out on a 401 from the login endpoint', () => {
    const logout = vi.spyOn(TestBed.inject(AuthService), 'logout').mockImplementation(() => undefined);
    http.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    controller.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(logout).not.toHaveBeenCalled();
  });

  it('does not log out on other errors', () => {
    const logout = vi.spyOn(TestBed.inject(AuthService), 'logout').mockImplementation(() => undefined);
    http.get('/api/account').subscribe({ error: () => undefined });
    controller.expectOne('/api/account').flush({}, { status: 500, statusText: 'Server Error' });
    expect(logout).not.toHaveBeenCalled();
  });
});
