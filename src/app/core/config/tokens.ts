import { InjectionToken } from '@angular/core';

export interface MockLatency {
  min: number;
  max: number;
}

/** Latência simulada (ms) das respostas da API fake. Nos testes use { min: 0, max: 0 }. */
export const MOCK_LATENCY = new InjectionToken<MockLatency>('MOCK_LATENCY', {
  providedIn: 'root',
  factory: () => ({ min: 350, max: 800 }),
});

/** Chave de armazenamento do "banco de dados" fake. */
export const MOCK_DB_KEY = 'novabank:mock-db';
export const SESSION_KEY = 'novabank:session';
export const BALANCE_VISIBLE_KEY = 'novabank:balance-visible';
