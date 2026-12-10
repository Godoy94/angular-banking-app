import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { provideBankTesting } from '../../testing/test-utils';
import {
  Account,
  PixReceipt,
  PixRecipient,
  ScheduledPayment,
  Session,
  Transaction,
} from '../models/bank.models';
import { toDateOnly } from '../../shared/utils/format';
import {
  DEMO_CPF,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  TOKEN_TTL_MS,
  createFakeToken,
  decodeFakeToken,
  isFakeTokenValid,
} from './mock-api.service';

describe('fake token', () => {
  it('creates a JWT-like token that expires after the TTL', () => {
    const now = 1_000_000;
    const token = createFakeToken('user-1', now);
    expect(token.split('.')).toHaveLength(3);
    expect(decodeFakeToken(token)).toEqual({ sub: 'user-1', exp: now + TOKEN_TTL_MS });
    expect(isFakeTokenValid(token, now + TOKEN_TTL_MS - 1)).toBe(true);
    expect(isFakeTokenValid(token, now + TOKEN_TTL_MS + 1)).toBe(false);
  });

  it('rejects garbage', () => {
    expect(decodeFakeToken('abc')).toBeNull();
    expect(isFakeTokenValid('abc')).toBe(false);
    expect(isFakeTokenValid(null)).toBe(false);
    expect(isFakeTokenValid('')).toBe(false);
  });
});

describe('MockApiService (through the HTTP chain)', () => {
  let http: HttpClient;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    http = TestBed.inject(HttpClient);
  });

  async function login(): Promise<void> {
    const session = await firstValueFrom(
      http.post<Session>('/api/auth/login', { email: DEMO_EMAIL, password: DEMO_PASSWORD }),
    );
    // grava a sessão para que o authInterceptor anexe o token nas próximas chamadas
    localStorage.setItem('novabank:session', JSON.stringify(session));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    http = TestBed.inject(HttpClient);
  }

  async function status(request: Promise<unknown>): Promise<number> {
    try {
      await request;
      return 200;
    } catch (error) {
      return (error as HttpErrorResponse).status;
    }
  }

  it('logs in with the demo credentials and returns a valid token', async () => {
    const session = await firstValueFrom(
      http.post<Session>('/api/auth/login', { email: DEMO_EMAIL.toUpperCase(), password: DEMO_PASSWORD }),
    );
    expect(isFakeTokenValid(session.token)).toBe(true);
    expect(session.user.email).toBe(DEMO_EMAIL);
  });

  it('rejects wrong credentials with 401', async () => {
    const result = status(firstValueFrom(http.post('/api/auth/login', { email: DEMO_EMAIL, password: 'errada' })));
    expect(await result).toBe(401);
  });

  it('rejects protected calls without a token with 401', async () => {
    expect(await status(firstValueFrom(http.get('/api/account')))).toBe(401);
  });

  it('serves account, card, transactions and scheduled payments', async () => {
    await login();
    const account = await firstValueFrom(http.get<Account>('/api/account'));
    expect(account.balance).toBeGreaterThan(0);
    const transactions = await firstValueFrom(http.get<Transaction[]>('/api/transactions'));
    expect(transactions.length).toBeGreaterThan(20);
    const scheduled = await firstValueFrom(http.get<ScheduledPayment[]>('/api/scheduled'));
    expect(scheduled.some((p) => p.status === 'scheduled')).toBe(true);
    expect(await status(firstValueFrom(http.get('/api/card')))).toBe(200);
  });

  it('returns 404 for unknown routes', async () => {
    await login();
    expect(await status(firstValueFrom(http.get('/api/nao-existe')))).toBe(404);
  });

  describe('Pix', () => {
    beforeEach(login);

    it('looks up a key and returns a recipient', async () => {
      const recipient = await firstValueFrom(
        http.post<PixRecipient>('/api/pix/lookup', { keyType: 'email', key: 'maria@email.com' }),
      );
      expect(recipient.name).toBeTruthy();
      expect(recipient.document).toMatch(/^\*\*\*\.\d{3}\.\d{3}-\*\*$/);
    });

    it('is deterministic for the same key', async () => {
      const lookup = () =>
        firstValueFrom(http.post<PixRecipient>('/api/pix/lookup', { keyType: 'phone', key: '11912345678' }));
      expect(await lookup()).toEqual(await lookup());
    });

    it('rejects invalid keys, own CPF and unknown keys', async () => {
      const lookup = (keyType: string, key: string) =>
        status(firstValueFrom(http.post('/api/pix/lookup', { keyType, key })));
      expect(await lookup('cpf', '123')).toBe(422);
      expect(await lookup('cpf', DEMO_CPF)).toBe(422);
      expect(await lookup('email', 'alguem@naoexiste.com')).toBe(404);
    });

    it('transfers money, debits the balance and records the transaction', async () => {
      const before = await firstValueFrom(http.get<Account>('/api/account'));
      const receipt = await firstValueFrom(
        http.post<PixReceipt>('/api/pix/transfer', {
          keyType: 'cpf',
          key: '111.444.777-35',
          amount: 100.5,
          description: 'Almoço',
        }),
      );
      expect(receipt.amount).toBe(100.5);
      expect(receipt.key).toBe('11144477735');
      expect(receipt.endToEndId).toMatch(/^E/);

      const after = await firstValueFrom(http.get<Account>('/api/account'));
      expect(after.balance).toBeCloseTo(before.balance - 100.5, 2);
      const transactions = await firstValueFrom(http.get<Transaction[]>('/api/transactions'));
      expect(transactions.some((t) => t.category === 'pix' && t.description.includes(receipt.recipient.name) && t.amount === 100.5)).toBe(true);
    });

    it('refuses invalid amounts, limit overflow and insufficient funds', async () => {
      const transfer = (amount: number) =>
        status(firstValueFrom(http.post('/api/pix/transfer', { keyType: 'cpf', key: '111.444.777-35', amount })));
      expect(await transfer(0)).toBe(422);
      expect(await transfer(20_001)).toBe(422);
      const { balance } = await firstValueFrom(http.get<Account>('/api/account'));
      expect(await transfer(balance + 1)).toBe(422);
    });
  });

  describe('scheduled payments', () => {
    beforeEach(login);

    const future = () => {
      const d = new Date();
      d.setDate(d.getDate() + 5);
      return toDateOnly(d);
    };

    it('creates, pays and cancels', async () => {
      const created = await firstValueFrom(
        http.post<ScheduledPayment>('/api/scheduled', {
          description: 'Academia',
          beneficiary: 'Smart Fit',
          amount: 99.9,
          dueDate: future(),
        }),
      );
      expect(created.status).toBe('scheduled');

      const before = await firstValueFrom(http.get<Account>('/api/account'));
      const paid = await firstValueFrom(http.post<ScheduledPayment>(`/api/scheduled/${created.id}/pay`, {}));
      expect(paid.status).toBe('paid');
      const after = await firstValueFrom(http.get<Account>('/api/account'));
      expect(after.balance).toBeCloseTo(before.balance - 99.9, 2);

      // não pode pagar nem cancelar de novo
      expect(await status(firstValueFrom(http.post(`/api/scheduled/${created.id}/pay`, {})))).toBe(409);
      expect(await status(firstValueFrom(http.delete(`/api/scheduled/${created.id}`)))).toBe(409);
    });

    it('cancels a scheduled payment', async () => {
      const [first] = (await firstValueFrom(http.get<ScheduledPayment[]>('/api/scheduled'))).filter(
        (p) => p.status === 'scheduled',
      );
      const cancelled = await firstValueFrom(http.delete<ScheduledPayment>(`/api/scheduled/${first.id}`));
      expect(cancelled.status).toBe('cancelled');
    });

    it('validates the payload', async () => {
      const create = (body: object) => status(firstValueFrom(http.post('/api/scheduled', body)));
      expect(await create({ description: '', beneficiary: 'x', amount: 10, dueDate: future() })).toBe(422);
      expect(await create({ description: 'x', beneficiary: 'x', amount: 0, dueDate: future() })).toBe(422);
      expect(await create({ description: 'x', beneficiary: 'x', amount: 10, dueDate: '2000-01-01' })).toBe(422);
      expect(await create({ description: 'x', beneficiary: 'x', amount: 10, dueDate: 'amanhã' })).toBe(422);
    });

    it('returns 404 for unknown ids', async () => {
      expect(await status(firstValueFrom(http.delete('/api/scheduled/nope')))).toBe(404);
    });
  });

  it('persists data in localStorage between instances', async () => {
    await login();
    await firstValueFrom(
      http.post('/api/pix/transfer', { keyType: 'cpf', key: '111.444.777-35', amount: 10 }),
    );
    const balance = (await firstValueFrom(http.get<Account>('/api/account'))).balance;

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: provideBankTesting() });
    const fresh = TestBed.inject(HttpClient);
    expect((await firstValueFrom(fresh.get<Account>('/api/account'))).balance).toBe(balance);
  });
});
