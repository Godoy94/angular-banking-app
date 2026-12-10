import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MockApiService } from '../services/mock-api.service';

/** Último interceptor da cadeia: responde às chamadas /api/* com o back-end fake em vez de ir à rede. */
export const mockBackendInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  return inject(MockApiService).handle(req);
};
