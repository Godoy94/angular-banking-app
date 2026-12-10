import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MOCK_LATENCY } from '../config/tokens';
import { DEMO_EMAIL, DEMO_PASSWORD, MockApiService } from '../services/mock-api.service';
import { mockBackendInterceptor } from './mock-backend.interceptor';

describe('mockBackendInterceptor', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockBackendInterceptor])),
        provideHttpClientTesting(),
        { provide: MOCK_LATENCY, useValue: { min: 0, max: 0 } },
      ],
    });
  });

  it('answers /api calls with the mock API instead of reaching the network', async () => {
    const http = TestBed.inject(HttpClient);
    const controller = TestBed.inject(HttpTestingController);
    const handle = vi.spyOn(TestBed.inject(MockApiService), 'handle');

    const session = await firstValueFrom(
      http.post<{ token: string }>('/api/auth/login', { email: DEMO_EMAIL, password: DEMO_PASSWORD }),
    );

    expect(session.token).toBeTruthy();
    expect(handle).toHaveBeenCalledTimes(1);
    controller.expectNone('/api/auth/login');
  });

  it('lets non-API requests through to the next handler', () => {
    const http = TestBed.inject(HttpClient);
    const controller = TestBed.inject(HttpTestingController);

    http.get('https://example.com/ok').subscribe();

    controller.expectOne('https://example.com/ok').flush({});
  });

  it('simulates latency', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockBackendInterceptor])),
        provideHttpClientTesting(),
        { provide: MOCK_LATENCY, useValue: { min: 60, max: 60 } },
      ],
    });
    const started = performance.now();
    await firstValueFrom(
      TestBed.inject(HttpClient).post('/api/auth/login', { email: DEMO_EMAIL, password: DEMO_PASSWORD }),
    );
    expect(performance.now() - started).toBeGreaterThanOrEqual(50);
  });
});
