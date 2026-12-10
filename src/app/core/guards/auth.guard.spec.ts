import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { loginDemo, provideBankTesting } from '../../testing/test-utils';
import { authGuard, guestGuard } from './auth.guard';

function run(guard: typeof authGuard, url = '/extrato') {
  return TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
}

describe('route guards', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
  });

  describe('authGuard', () => {
    it('redirects anonymous users to /login keeping the return URL', () => {
      const result = run(authGuard, '/extrato') as UrlTree;
      const router = TestBed.inject(Router);
      expect(router.serializeUrl(result)).toBe('/login?returnUrl=%2Fextrato');
    });

    it('allows authenticated users', async () => {
      await loginDemo();
      expect(run(authGuard)).toBe(true);
    });
  });

  describe('guestGuard', () => {
    it('allows anonymous users', () => {
      expect(run(guestGuard)).toBe(true);
    });

    it('sends authenticated users to /inicio', async () => {
      await loginDemo();
      const result = run(guestGuard) as UrlTree;
      expect(TestBed.inject(Router).serializeUrl(result)).toBe('/inicio');
    });
  });
});
