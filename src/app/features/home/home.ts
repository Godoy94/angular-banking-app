import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BankStore } from '../../core/services/bank-store.service';
import { BrlPipe } from '../../shared/pipes/formatting.pipes';
import { TransactionList } from '../../shared/components/transaction-list';
import { parseDateOnly } from '../../shared/utils/format';

@Component({
  selector: 'app-home',
  imports: [RouterLink, DatePipe, BrlPipe, TransactionList],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  protected readonly store = inject(BankStore);

  protected readonly nextPayments = computed(() => this.store.upcomingPayments().slice(0, 3));
  protected readonly cardDueDate = computed(() => {
    const card = this.store.card();
    return card ? parseDateOnly(card.dueDate) : null;
  });
  protected readonly usagePercent = computed(() => Math.round(this.store.cardUsage() * 100));

  protected dueDate(value: string): Date {
    return parseDateOnly(value);
  }
}
