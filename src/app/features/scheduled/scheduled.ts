import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ScheduledPayment, ScheduledStatus } from '../../core/models/bank.models';
import { BankStore } from '../../core/services/bank-store.service';
import { getErrorMessage } from '../../core/services/error-message';
import { BrlPipe } from '../../shared/pipes/formatting.pipes';
import { parseDateOnly, toDateOnly } from '../../shared/utils/format';
import { onlyDigits } from '../../shared/validators/pix-key.validators';

/** Código de barras opcional: 44 a 48 dígitos (espaços e pontos são ignorados). */
export function barcodeValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '').trim();
  if (!value) return null;
  const length = onlyDigits(value).length;
  return length >= 44 && length <= 48 ? null : { barcode: true };
}

/** A data de vencimento não pode ser anterior a hoje. */
export function futureDateValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (!value) return null;
  return value < toDateOnly(new Date()) ? { pastDate: true } : null;
}

const STATUS_LABELS: Record<ScheduledStatus, string> = {
  scheduled: 'Agendado',
  paid: 'Pago',
  cancelled: 'Cancelado',
};

@Component({
  selector: 'app-scheduled',
  imports: [ReactiveFormsModule, DatePipe, BrlPipe],
  templateUrl: './scheduled.html',
  styleUrl: './scheduled.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Scheduled {
  protected readonly store = inject(BankStore);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly today = toDateOnly(new Date());

  protected readonly form = this.fb.group({
    description: ['', [Validators.required, Validators.maxLength(60)]],
    beneficiary: ['', [Validators.required, Validators.maxLength(80)]],
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    dueDate: ['', [Validators.required, futureDateValidator]],
    barcode: ['', barcodeValidator],
  });

  protected readonly showForm = signal(false);
  protected readonly submitting = signal(false);
  protected readonly busyId = signal<string | null>(null);
  protected readonly message = signal<{ kind: 'success' | 'error'; text: string } | null>(null);

  protected readonly upcoming = this.store.upcomingPayments;
  protected readonly history = computed(() =>
    this.store
      .scheduled()
      .filter((p) => p.status !== 'scheduled')
      .sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
  );

  protected statusLabel(status: ScheduledStatus): string {
    return STATUS_LABELS[status];
  }

  protected statusClass(status: ScheduledStatus): string {
    return status === 'paid' ? 'badge--green' : status === 'cancelled' ? 'badge--gray' : '';
  }

  protected due(value: string): Date {
    return parseDateOnly(value);
  }

  protected daysUntil(value: string): number {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return Math.round((parseDateOnly(value).getTime() - start.getTime()) / 86_400_000);
  }

  protected dueLabel(value: string): string {
    const days = this.daysUntil(value);
    if (days === 0) return 'vence hoje';
    if (days === 1) return 'vence amanhã';
    return days > 1 ? `vence em ${days} dias` : 'vencido';
  }

  protected toggleForm(): void {
    this.showForm.update((v) => !v);
    this.message.set(null);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { description, beneficiary, amount, dueDate, barcode } = this.form.getRawValue();
    this.submitting.set(true);
    this.message.set(null);

    this.store
      .schedulePayment({
        description: description.trim(),
        beneficiary: beneficiary.trim(),
        amount: amount ?? 0,
        dueDate,
        barcode: barcode.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.form.reset();
          this.showForm.set(false);
          this.submitting.set(false);
          this.message.set({ kind: 'success', text: 'Pagamento agendado com sucesso.' });
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.message.set({ kind: 'error', text: getErrorMessage(error) });
        },
      });
  }

  protected cancel(payment: ScheduledPayment): void {
    this.run(payment.id, this.store.cancelPayment(payment.id), `Agendamento "${payment.description}" cancelado.`);
  }

  protected payNow(payment: ScheduledPayment): void {
    this.run(payment.id, this.store.payNow(payment.id), `"${payment.description}" pago com sucesso.`);
  }

  private run(id: string, request: ReturnType<BankStore['cancelPayment']>, success: string): void {
    this.busyId.set(id);
    this.message.set(null);
    request.subscribe({
      next: () => {
        this.busyId.set(null);
        this.message.set({ kind: 'success', text: success });
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.message.set({ kind: 'error', text: getErrorMessage(error) });
      },
    });
  }
}
