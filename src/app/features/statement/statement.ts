import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { CATEGORY_LABELS, TransactionCategory } from '../../core/models/bank.models';
import { BankStore } from '../../core/services/bank-store.service';
import { TransactionList } from '../../shared/components/transaction-list';
import { BrlPipe } from '../../shared/pipes/formatting.pipes';
import { parseDateOnly, toDateOnly } from '../../shared/utils/format';
import {
  PeriodPreset,
  StatementFilters,
  filterTransactions,
  groupByDay,
  summarize,
} from '../../shared/utils/transactions';

const PAGE_SIZE = 15;

@Component({
  selector: 'app-statement',
  imports: [ReactiveFormsModule, DatePipe, BrlPipe, TransactionList],
  templateUrl: './statement.html',
  styleUrl: './statement.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Statement {
  protected readonly store = inject(BankStore);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly periods: { value: PeriodPreset; label: string }[] = [
    { value: '7', label: 'Últimos 7 dias' },
    { value: '15', label: 'Últimos 15 dias' },
    { value: '30', label: 'Últimos 30 dias' },
    { value: '90', label: 'Últimos 90 dias' },
    { value: 'custom', label: 'Personalizado' },
  ];

  protected readonly categories = (Object.keys(CATEGORY_LABELS) as TransactionCategory[]).map((value) => ({
    value,
    label: CATEGORY_LABELS[value],
  }));

  protected readonly today = toDateOnly(new Date());

  protected readonly form = this.fb.group({
    period: this.fb.control<PeriodPreset>('30'),
    from: this.fb.control(''),
    to: this.fb.control(''),
    type: this.fb.control<StatementFilters['type']>('all'),
    category: this.fb.control<StatementFilters['category']>('all'),
  });

  private readonly filters = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  private readonly visibleCount = signal(PAGE_SIZE);

  protected readonly isCustom = computed(() => this.filters().period === 'custom');

  protected readonly filtered = computed(() =>
    filterTransactions(this.store.transactions(), this.filters() as StatementFilters),
  );
  protected readonly summary = computed(() => summarize(this.filtered()));
  protected readonly visible = computed(() => this.filtered().slice(0, this.visibleCount()));
  protected readonly groups = computed(() => groupByDay(this.visible()));
  protected readonly hasMore = computed(() => this.filtered().length > this.visibleCount());

  protected readonly invalidRange = computed(() => {
    const { period, from, to } = this.filters();
    return period === 'custom' && !!from && !!to && from > to;
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.visibleCount.set(PAGE_SIZE));
  }

  protected showMore(): void {
    this.visibleCount.update((count) => count + PAGE_SIZE);
  }

  protected clear(): void {
    this.form.reset();
  }

  protected day(value: string): Date {
    return parseDateOnly(value);
  }
}
