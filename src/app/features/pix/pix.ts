import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  PIX_KEY_TYPES,
  PixKeyType,
  PixReceipt,
  PixRecipient,
  PixTransferRequest,
} from '../../core/models/bank.models';
import { BankApiService } from '../../core/services/bank-api.service';
import { BankStore } from '../../core/services/bank-store.service';
import { getErrorMessage } from '../../core/services/error-message';
import { PIX_LIMIT } from '../../core/services/mock-api.service';
import { BrlPipe, PixKeyPipe } from '../../shared/pipes/formatting.pipes';
import {
  maxAmountValidator,
  normalizePixKey,
  pixKeyValidator,
} from '../../shared/validators/pix-key.validators';

export type PixStep = 'form' | 'confirm' | 'receipt';

@Component({
  selector: 'app-pix',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, BrlPipe, PixKeyPipe],
  templateUrl: './pix.html',
  styleUrl: './pix.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pix {
  protected readonly store = inject(BankStore);
  private readonly api = inject(BankApiService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly keyTypes = PIX_KEY_TYPES;
  protected readonly limit = PIX_LIMIT;

  protected readonly form = this.fb.group({
    keyType: this.fb.control<PixKeyType>('cpf'),
    key: this.fb.control('', [Validators.required, pixKeyValidator()]),
    amount: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.max(PIX_LIMIT),
      maxAmountValidator(() => this.store.balance()),
    ]),
    description: this.fb.control('', Validators.maxLength(140)),
  });

  protected readonly step = signal<PixStep>('form');
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly recipient = signal<PixRecipient | null>(null);
  protected readonly receipt = signal<PixReceipt | null>(null);
  protected readonly request = signal<PixTransferRequest | null>(null);

  private readonly keyType = toSignal(this.form.controls.keyType.valueChanges, {
    initialValue: this.form.controls.keyType.value,
  });
  protected readonly keyTypeInfo = computed(
    () => PIX_KEY_TYPES.find((type) => type.value === this.keyType()) ?? PIX_KEY_TYPES[0],
  );

  protected readonly steps: { id: PixStep; label: string }[] = [
    { id: 'form', label: 'Dados' },
    { id: 'confirm', label: 'Confirmação' },
    { id: 'receipt', label: 'Comprovante' },
  ];

  constructor() {
    // Ao trocar o tipo da chave, limpa o campo e revalida (o validador depende do tipo).
    this.form.controls.keyType.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.form.controls.key.reset('');
    });
  }

  protected stepIndex(step: PixStep): number {
    return this.steps.findIndex((s) => s.id === step);
  }

  protected keyError(): string | null {
    const control = this.form.controls.key;
    if (!control.touched || !control.errors) return null;
    if (control.hasError('required')) return 'Informe a chave Pix.';
    return (control.getError('pixKey') as string | undefined) ?? 'Chave inválida.';
  }

  protected amountError(): string | null {
    const control = this.form.controls.amount;
    if (!control.touched || !control.errors) return null;
    if (control.hasError('required')) return 'Informe o valor.';
    if (control.hasError('min')) return 'O valor mínimo é R$ 0,01.';
    if (control.hasError('max')) return 'O limite por transação é R$ 20.000,00.';
    if (control.hasError('insufficientFunds')) return 'Saldo insuficiente para este valor.';
    return null;
  }

  /** Etapa 1 -> 2: valida o formulário e consulta o favorecido. */
  protected continue(): void {
    // O saldo pode ter mudado desde a última validação.
    this.form.controls.amount.updateValueAndValidity();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { keyType, key, amount, description } = this.form.getRawValue();
    const request: PixTransferRequest = {
      keyType,
      key: normalizePixKey(keyType, key),
      amount: amount ?? 0,
      description: description.trim(),
    };

    this.loading.set(true);
    this.errorMessage.set(null);
    this.api.lookupPixKey({ keyType: request.keyType, key: request.key }).subscribe({
      next: (recipient) => {
        this.request.set(request);
        this.recipient.set(recipient);
        this.step.set('confirm');
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(getErrorMessage(error, 'Não foi possível consultar a chave Pix.'));
        this.loading.set(false);
      },
    });
  }

  /** Etapa 2 -> 3: efetiva a transferência. */
  protected confirm(): void {
    const request = this.request();
    if (!request) return;

    this.loading.set(true);
    this.errorMessage.set(null);
    this.store.transferPix(request).subscribe({
      next: (receipt) => {
        this.receipt.set(receipt);
        this.step.set('receipt');
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(getErrorMessage(error, 'Não foi possível concluir o Pix.'));
        this.loading.set(false);
      },
    });
  }

  protected back(): void {
    this.errorMessage.set(null);
    this.step.set('form');
  }

  protected newTransfer(): void {
    this.form.reset({ keyType: 'cpf', key: '', amount: null, description: '' });
    this.request.set(null);
    this.recipient.set(null);
    this.receipt.set(null);
    this.errorMessage.set(null);
    this.step.set('form');
  }
}
