import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Observable, forkJoin, tap } from 'rxjs';
import { BALANCE_VISIBLE_KEY } from '../config/tokens';
import {
  Account,
  CreditCard,
  NewScheduledPayment,
  PixReceipt,
  PixTransferRequest,
  ScheduledPayment,
  Transaction,
} from '../models/bank.models';
import { BankApiService } from './bank-api.service';
import { getErrorMessage } from './error-message';

function readBalanceVisible(): boolean {
  try {
    return localStorage.getItem(BALANCE_VISIBLE_KEY) !== 'false';
  } catch {
    return true;
  }
}

/** Estado global do app (conta, cartão, extrato e agendamentos) mantido com Signals. */
@Injectable({ providedIn: 'root' })
export class BankStore {
  private readonly api = inject(BankApiService);

  readonly account = signal<Account | null>(null);
  readonly card = signal<CreditCard | null>(null);
  readonly transactions = signal<Transaction[]>([]);
  readonly scheduled = signal<ScheduledPayment[]>([]);

  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  readonly balanceVisible = signal(readBalanceVisible());

  readonly balance = computed(() => this.account()?.balance ?? 0);

  /** Movimentações mais recentes primeiro. */
  readonly sortedTransactions = computed(() =>
    [...this.transactions()].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
  );
  readonly recentTransactions = computed(() => this.sortedTransactions().slice(0, 5));

  readonly upcomingPayments = computed(() =>
    this.scheduled()
      .filter((p) => p.status === 'scheduled')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
  );
  readonly upcomingTotal = computed(
    () => this.upcomingPayments().reduce((sum, p) => sum + Math.round(p.amount * 100), 0) / 100,
  );

  readonly cardAvailable = computed(() => {
    const card = this.card();
    return card ? card.limit - card.used : 0;
  });
  readonly cardUsage = computed(() => {
    const card = this.card();
    return card && card.limit > 0 ? Math.min(card.used / card.limit, 1) : 0;
  });

  constructor() {
    effect(() => {
      const visible = this.balanceVisible();
      try {
        localStorage.setItem(BALANCE_VISIBLE_KEY, String(visible));
      } catch {
        // preferência não persistida
      }
    });
  }

  toggleBalanceVisible(): void {
    this.balanceVisible.update((v) => !v);
  }

  /** Carrega conta, cartão, extrato e agendamentos em paralelo. */
  load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      account: this.api.getAccount(),
      card: this.api.getCard(),
      transactions: this.api.getTransactions(),
      scheduled: this.api.getScheduled(),
    }).subscribe({
      next: ({ account, card, transactions, scheduled }) => {
        this.account.set(account);
        this.card.set(card);
        this.transactions.set(transactions);
        this.scheduled.set(scheduled);
        this.loading.set(false);
        this.loaded.set(true);
      },
      error: (error: unknown) => {
        this.error.set(getErrorMessage(error, 'Não foi possível carregar seus dados.'));
        this.loading.set(false);
      },
    });
  }

  /** Atualiza saldo e extrato (após movimentações). */
  refreshAccount(): Observable<unknown> {
    return forkJoin({
      account: this.api.getAccount(),
      transactions: this.api.getTransactions(),
    }).pipe(
      tap(({ account, transactions }) => {
        this.account.set(account);
        this.transactions.set(transactions);
      }),
    );
  }

  /** Executa o Pix e atualiza saldo e extrato. */
  transferPix(request: PixTransferRequest): Observable<PixReceipt> {
    return new Observable<PixReceipt>((subscriber) => {
      this.api.transferPix(request).subscribe({
        next: (receipt) => {
          this.refreshAccount().subscribe({
            next: () => {
              subscriber.next(receipt);
              subscriber.complete();
            },
            error: () => {
              // o Pix foi concluído; apenas sinaliza o recibo
              subscriber.next(receipt);
              subscriber.complete();
            },
          });
        },
        error: (error: unknown) => subscriber.error(error),
      });
    });
  }

  schedulePayment(payment: NewScheduledPayment): Observable<ScheduledPayment> {
    return this.api
      .createScheduled(payment)
      .pipe(tap((created) => this.scheduled.update((list) => [...list, created])));
  }

  cancelPayment(id: string): Observable<ScheduledPayment> {
    return this.api.cancelScheduled(id).pipe(tap((updated) => this.replaceScheduled(updated)));
  }

  payNow(id: string): Observable<ScheduledPayment> {
    return this.api.payScheduled(id).pipe(
      tap((updated) => {
        this.replaceScheduled(updated);
        this.refreshAccount().subscribe();
      }),
    );
  }

  /** Limpa o estado ao sair da conta. */
  reset(): void {
    this.account.set(null);
    this.card.set(null);
    this.transactions.set([]);
    this.scheduled.set([]);
    this.loaded.set(false);
    this.error.set(null);
  }

  private replaceScheduled(updated: ScheduledPayment): void {
    this.scheduled.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
  }
}
