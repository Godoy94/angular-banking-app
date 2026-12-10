import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CATEGORY_LABELS, Transaction, TransactionCategory } from '../../core/models/bank.models';
import { BrlPipe } from '../pipes/formatting.pipes';

const CATEGORY_ICONS: Record<TransactionCategory, string> = {
  pix: '⚡',
  card: '💳',
  bill: '🧾',
  salary: '💼',
  transfer: '🔁',
  other: '•',
};

@Component({
  selector: 'app-transaction-list',
  imports: [DatePipe, BrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="tx-list" [attr.aria-label]="label()">
      @for (tx of transactions(); track tx.id) {
        <li class="tx">
          <span class="tx__icon" aria-hidden="true">{{ icon(tx.category) }}</span>
          <div class="tx__body">
            <div class="tx__title">{{ tx.description }}</div>
            <div class="tx__meta">
              {{ categoryLabel(tx.category) }} ·
              @if (showDate()) {
                {{ tx.date | date: "dd/MM/yyyy 'às' HH:mm" }}
              } @else {
                {{ tx.date | date: 'HH:mm' }}
              }
            </div>
          </div>
          <span class="amount" [class.amount--credit]="tx.type === 'credit'" [class.amount--debit]="tx.type === 'debit'">
            <span class="sr-only">{{ tx.type === 'credit' ? 'Entrada de' : 'Saída de' }}</span>
            {{ tx.type === 'credit' ? '+' : '−' }} {{ tx.amount | brl }}
          </span>
        </li>
      } @empty {
        <li class="muted tx__empty">Nenhuma movimentação encontrada.</li>
      }
    </ul>
  `,
  styles: `
    .tx__empty {
      padding: 1.5rem 0;
      text-align: center;
    }
  `,
})
export class TransactionList {
  readonly transactions = input.required<readonly Transaction[]>();
  readonly showDate = input(true);
  readonly label = input('Movimentações');

  protected icon(category: TransactionCategory): string {
    return CATEGORY_ICONS[category];
  }

  protected categoryLabel(category: TransactionCategory): string {
    return CATEGORY_LABELS[category];
  }
}
