import { HttpErrorResponse, HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, defer, mergeMap, of, throwError, timer } from 'rxjs';
import { isValidPixKey, normalizePixKey } from '../../shared/validators/pix-key.validators';
import { maskCpf, toDateOnly } from '../../shared/utils/format';
import { MOCK_DB_KEY, MOCK_LATENCY } from '../config/tokens';
import {
  Account,
  CreditCard,
  NewScheduledPayment,
  PixLookupRequest,
  PixReceipt,
  PixRecipient,
  PixTransferRequest,
  ScheduledPayment,
  Session,
  Transaction,
  TransactionCategory,
  User,
} from '../models/bank.models';

export const DEMO_EMAIL = 'demo@novabank.com';
export const DEMO_PASSWORD = '123456';
export const DEMO_CPF = '52998224725';
export const TOKEN_TTL_MS = 30 * 60 * 1000;
export const PIX_LIMIT = 20_000;

interface Database {
  user: User;
  account: Account;
  card: CreditCard;
  transactions: Transaction[];
  scheduled: ScheduledPayment[];
}

interface TokenPayload {
  sub: string;
  exp: number;
}

const RECIPIENT_NAMES = [
  'Mariana Costa Ribeiro',
  'Rafael Almeida Santos',
  'Camila Ferreira Lima',
  'Bruno Carvalho Rocha',
  'Juliana Martins Oliveira',
  'Pedro Henrique Gomes',
  'Fernanda Barbosa Dias',
  'Lucas Pereira Nunes',
];

const BANKS = ['Banco do Brasil', 'Itaú Unibanco', 'Bradesco', 'Caixa Econômica', 'Nubank', 'Inter'];

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): string {
  return atob(value.replace(/-/g, '+').replace(/_/g, '/'));
}

/** Gera um token que imita um JWT (cabeçalho.payload.assinatura), apenas para a demonstração. */
export function createFakeToken(userId: string, now = Date.now()): string {
  const payload: TokenPayload = { sub: userId, exp: now + TOKEN_TTL_MS };
  return `${base64Url('{"alg":"none","typ":"JWT"}')}.${base64Url(JSON.stringify(payload))}.mock-signature`;
}

export function decodeFakeToken(token: string): TokenPayload | null {
  try {
    const [, payload] = token.split('.');
    const parsed = JSON.parse(fromBase64Url(payload)) as TokenPayload;
    return typeof parsed.exp === 'number' && typeof parsed.sub === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function isFakeTokenValid(token: string | null | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const payload = decodeFakeToken(token);
  return !!payload && payload.exp > now;
}

let idCounter = 0;
function newId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}${idCounter}${Math.random().toString(36).slice(2, 6)}`;
}

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * "Back-end" fake: guarda os dados em memória (persistidos no localStorage), valida o token
 * enviado pelo interceptor e responde com latência simulada.
 */
@Injectable({ providedIn: 'root' })
export class MockApiService {
  private readonly latency = inject(MOCK_LATENCY);
  private db: Database = this.load() ?? this.seed();

  /** Reinicia os dados fictícios (útil em testes e para "resetar" a demo). */
  reset(): void {
    this.db = this.seed();
    this.save();
  }

  handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    return defer(() => {
      try {
        return this.respond(this.route(req));
      } catch (error) {
        if (error instanceof HttpErrorResponse) return this.delayed(() => throwError(() => error));
        throw error;
      }
    });
  }

  // ---------------------------------------------------------------- roteamento

  private route(req: HttpRequest<unknown>): { status: number; body: unknown } {
    const path = req.url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const method = req.method;

    if (method === 'POST' && path === '/api/auth/login') return this.login(req.body);

    this.assertAuthenticated(req);

    if (method === 'GET' && path === '/api/account') return ok(this.db.account);
    if (method === 'GET' && path === '/api/card') return ok(this.db.card);
    if (method === 'GET' && path === '/api/transactions') return ok(this.db.transactions);
    if (method === 'POST' && path === '/api/pix/lookup') return this.pixLookup(req.body);
    if (method === 'POST' && path === '/api/pix/transfer') return this.pixTransfer(req.body);
    if (method === 'GET' && path === '/api/scheduled') return ok(this.db.scheduled);
    if (method === 'POST' && path === '/api/scheduled') return this.createScheduled(req.body);

    const action = path.match(/^\/api\/scheduled\/([^/]+)(?:\/(pay))?$/);
    if (action && method === 'DELETE') return this.cancelScheduled(action[1]);
    if (action && action[2] === 'pay' && method === 'POST') return this.payScheduled(action[1]);

    throw fail(404, 'Recurso não encontrado.', req.url);
  }

  private assertAuthenticated(req: HttpRequest<unknown>): void {
    const header = req.headers.get('Authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!isFakeTokenValid(token)) {
      throw fail(401, 'Sessão expirada. Faça login novamente.', req.url);
    }
  }

  private respond(result: { status: number; body: unknown }): Observable<HttpEvent<unknown>> {
    // clona o corpo: um back-end real nunca devolve referências ao estado interno
    return this.delayed(() => of(new HttpResponse({ status: result.status, body: structuredClone(result.body) })));
  }

  private delayed<T>(factory: () => Observable<T>): Observable<T> {
    const { min, max } = this.latency;
    const ms = max <= 0 ? 0 : Math.round(min + Math.random() * (max - min));
    return timer(ms).pipe(mergeMap(factory));
  }

  // ---------------------------------------------------------------- autenticação

  private login(body: unknown): { status: number; body: Session } {
    const { email, password } = (body ?? {}) as { email?: string; password?: string };
    if (email?.trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
      throw fail(401, 'E-mail ou senha inválidos.');
    }
    return ok({ token: createFakeToken(this.db.user.id), user: this.db.user });
  }

  // ---------------------------------------------------------------- Pix

  private resolveRecipient(body: unknown): { request: PixLookupRequest; recipient: PixRecipient } {
    const request = (body ?? {}) as PixLookupRequest;
    if (!request.keyType || !request.key || !isValidPixKey(request.keyType, request.key)) {
      throw fail(422, 'Chave Pix inválida.');
    }
    const key = normalizePixKey(request.keyType, request.key);
    if (request.keyType === 'cpf' && key === this.db.user.cpf) {
      throw fail(422, 'Não é possível enviar um Pix para a sua própria conta.');
    }
    if (request.keyType === 'email' && key.endsWith('@naoexiste.com')) {
      throw fail(404, 'Chave Pix não encontrada.');
    }

    const h = hash(key);
    const documentDigits = String(h % 1_000_000_000).padStart(9, '0') + '00';
    const recipient: PixRecipient = {
      name: RECIPIENT_NAMES[h % RECIPIENT_NAMES.length],
      document: maskCpf(documentDigits),
      bank: BANKS[h % BANKS.length],
    };
    return { request: { keyType: request.keyType, key }, recipient };
  }

  private pixLookup(body: unknown): { status: number; body: PixRecipient } {
    return ok(this.resolveRecipient(body).recipient);
  }

  private pixTransfer(body: unknown): { status: number; body: PixReceipt } {
    const { request, recipient } = this.resolveRecipient(body);
    const { amount, description } = body as PixTransferRequest;

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      throw fail(422, 'Informe um valor maior que zero.');
    }
    if (amount > PIX_LIMIT) {
      throw fail(422, 'O valor excede o limite de R$ 20.000,00 por transação.');
    }
    if (amount > this.db.account.balance) {
      throw fail(422, 'Saldo insuficiente para realizar o Pix.');
    }

    const now = new Date();
    this.db.account.balance = round2(this.db.account.balance - amount);
    this.db.transactions.push({
      id: newId('tx'),
      date: now.toISOString(),
      description: `Pix enviado - ${recipient.name}`,
      amount,
      type: 'debit',
      category: 'pix',
    });
    this.save();

    const stamp = now.toISOString().replace(/\D/g, '').slice(0, 12);
    const receipt: PixReceipt = {
      id: newId('pix'),
      endToEndId: `E18236120${stamp}${Math.random().toString(36).slice(2, 13).padEnd(11, '0')}`,
      date: now.toISOString(),
      amount,
      description: (description ?? '').trim(),
      keyType: request.keyType,
      key: request.key,
      recipient,
      payerName: this.db.user.name,
      payerAccount: `Ag. ${this.db.account.agency} · Conta ${this.db.account.number}`,
    };
    return ok(receipt);
  }

  // ---------------------------------------------------------------- pagamentos agendados

  private createScheduled(body: unknown): { status: number; body: ScheduledPayment } {
    const input = (body ?? {}) as NewScheduledPayment;
    if (!input.description?.trim() || !input.beneficiary?.trim()) {
      throw fail(422, 'Informe a descrição e o beneficiário.');
    }
    if (typeof input.amount !== 'number' || !(input.amount > 0)) {
      throw fail(422, 'Informe um valor maior que zero.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate ?? '')) {
      throw fail(422, 'Data de vencimento inválida.');
    }
    if (input.dueDate < toDateOnly(new Date())) {
      throw fail(422, 'A data de vencimento não pode ser anterior a hoje.');
    }

    const payment: ScheduledPayment = {
      id: newId('sch'),
      description: input.description.trim(),
      beneficiary: input.beneficiary.trim(),
      amount: round2(input.amount),
      dueDate: input.dueDate,
      barcode: input.barcode?.trim() || undefined,
      status: 'scheduled',
    };
    this.db.scheduled.push(payment);
    this.save();
    return { status: 201, body: payment };
  }

  private findScheduled(id: string): ScheduledPayment {
    const payment = this.db.scheduled.find((p) => p.id === id);
    if (!payment) throw fail(404, 'Pagamento agendado não encontrado.');
    return payment;
  }

  private cancelScheduled(id: string): { status: number; body: ScheduledPayment } {
    const payment = this.findScheduled(id);
    if (payment.status !== 'scheduled') {
      throw fail(409, 'Apenas pagamentos agendados podem ser cancelados.');
    }
    payment.status = 'cancelled';
    this.save();
    return ok(payment);
  }

  private payScheduled(id: string): { status: number; body: ScheduledPayment } {
    const payment = this.findScheduled(id);
    if (payment.status !== 'scheduled') {
      throw fail(409, 'Este pagamento não está mais agendado.');
    }
    if (payment.amount > this.db.account.balance) {
      throw fail(422, 'Saldo insuficiente para pagar agora.');
    }
    payment.status = 'paid';
    this.db.account.balance = round2(this.db.account.balance - payment.amount);
    this.db.transactions.push({
      id: newId('tx'),
      date: new Date().toISOString(),
      description: `Pagamento - ${payment.description}`,
      amount: payment.amount,
      type: 'debit',
      category: 'bill',
    });
    this.save();
    return ok(payment);
  }

  // ---------------------------------------------------------------- persistência e dados iniciais

  private load(): Database | null {
    try {
      const raw = localStorage.getItem(MOCK_DB_KEY);
      return raw ? (JSON.parse(raw) as Database) : null;
    } catch {
      return null;
    }
  }

  private save(): void {
    try {
      localStorage.setItem(MOCK_DB_KEY, JSON.stringify(this.db));
    } catch {
      // armazenamento indisponível: os dados ficam apenas em memória
    }
  }

  private seed(): Database {
    const now = new Date();
    const at = (daysAgo: number, hour: number, minute = 0): string => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, minute);
      return d.toISOString();
    };
    const tx = (
      daysAgo: number,
      hour: number,
      description: string,
      amount: number,
      type: 'credit' | 'debit',
      category: TransactionCategory,
    ): Transaction => ({
      id: newId('tx'),
      date: at(daysAgo, hour, (hour * 7 + daysAgo * 3) % 60),
      description,
      amount,
      type,
      category,
    });

    const transactions: Transaction[] = [
      tx(0, 9, 'Café Central', 18.5, 'debit', 'card'),
      tx(0, 8, 'Pix recebido - Rafael Almeida', 150, 'credit', 'pix'),
      tx(1, 19, 'Mercado Bom Preço', 236.9, 'debit', 'card'),
      tx(1, 12, 'Pix enviado - Camila Ferreira', 85, 'debit', 'pix'),
      tx(2, 21, 'Streaming Plus', 39.9, 'debit', 'card'),
      tx(3, 10, 'Farmácia Saúde', 74.35, 'debit', 'card'),
      tx(4, 14, 'Pix recebido - Juliana Martins', 420, 'credit', 'pix'),
      tx(5, 18, 'Posto Ipiranga', 210, 'debit', 'card'),
      tx(6, 11, 'Transferência recebida - Pedro Gomes', 600, 'credit', 'transfer'),
      tx(7, 20, 'Restaurante Sabor & Arte', 142.8, 'debit', 'card'),
      tx(8, 9, 'Pagamento - Conta de luz', 187.45, 'debit', 'bill'),
      tx(10, 13, 'Pix enviado - Bruno Carvalho', 300, 'debit', 'pix'),
      tx(11, 17, 'Livraria Cultura', 129.9, 'debit', 'card'),
      tx(13, 15, 'Pix recebido - Fernanda Dias', 95, 'credit', 'pix'),
      tx(14, 8, 'Pagamento - Internet fibra', 119.9, 'debit', 'bill'),
      tx(15, 10, 'Salário - Empresa Horizonte', 6850, 'credit', 'salary'),
      tx(17, 19, 'Cinema Premium', 64, 'debit', 'card'),
      tx(19, 12, 'Pix enviado - Lucas Pereira', 50, 'debit', 'pix'),
      tx(21, 16, 'Mercado Bom Preço', 312.4, 'debit', 'card'),
      tx(24, 9, 'Pagamento - Condomínio', 540, 'debit', 'bill'),
      tx(26, 14, 'Pix recebido - Mariana Costa', 230, 'credit', 'pix'),
      tx(28, 20, 'Academia Fit', 109.9, 'debit', 'card'),
      tx(31, 11, 'Pagamento - Aluguel', 1850, 'debit', 'bill'),
      tx(36, 10, 'Salário - Empresa Horizonte', 6850, 'credit', 'salary'),
      tx(40, 18, 'Posto Ipiranga', 190, 'debit', 'card'),
      tx(45, 13, 'Pix enviado - Rafael Almeida', 120, 'debit', 'pix'),
      tx(52, 15, 'Eletrônicos Max', 899, 'debit', 'card'),
      tx(58, 9, 'Pagamento - Conta de luz', 201.3, 'debit', 'bill'),
      tx(66, 10, 'Salário - Empresa Horizonte', 6850, 'credit', 'salary'),
      tx(72, 17, 'Pix recebido - Camila Ferreira', 310, 'credit', 'pix'),
      tx(80, 12, 'Pagamento - Aluguel', 1850, 'debit', 'bill'),
      tx(88, 19, 'Restaurante Sabor & Arte', 168.5, 'debit', 'card'),
    ];

    const inDays = (days: number): string => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
      return toDateOnly(d);
    };

    const dueMonth = new Date(now.getFullYear(), now.getMonth() + (now.getDate() > 10 ? 1 : 0), 10);

    return {
      user: {
        id: 'usr-1',
        name: 'Ana Beatriz Lima',
        email: DEMO_EMAIL,
        cpf: DEMO_CPF,
      },
      account: { agency: '0001', number: '48271-3', type: 'Conta corrente', balance: 8452.37 },
      card: {
        brand: 'Mastercard',
        holder: 'ANA B LIMA',
        last4: '4821',
        limit: 12000,
        used: 3187.62,
        invoiceAmount: 1642.18,
        closingDay: 3,
        dueDate: toDateOnly(dueMonth),
      },
      transactions,
      scheduled: [
        {
          id: newId('sch'),
          description: 'Aluguel',
          beneficiary: 'Imobiliária Central',
          amount: 1850,
          dueDate: inDays(5),
          status: 'scheduled',
        },
        {
          id: newId('sch'),
          description: 'Conta de luz',
          beneficiary: 'Companhia de Energia',
          amount: 192.7,
          dueDate: inDays(9),
          barcode: '83640000001 3 92700138000 2 03000241123 7 00000000000 1',
          status: 'scheduled',
        },
        {
          id: newId('sch'),
          description: 'Internet fibra',
          beneficiary: 'Fibra Telecom',
          amount: 119.9,
          dueDate: inDays(14),
          status: 'scheduled',
        },
        {
          id: newId('sch'),
          description: 'Condomínio',
          beneficiary: 'Condomínio Jardim das Flores',
          amount: 540,
          dueDate: inDays(-16),
          status: 'paid',
        },
      ],
    };
  }
}

function ok<T>(body: T): { status: number; body: T } {
  return { status: 200, body };
}

function fail(status: number, message: string, url?: string): HttpErrorResponse {
  return new HttpErrorResponse({ status, statusText: message, error: { message }, url: url ?? undefined });
}
