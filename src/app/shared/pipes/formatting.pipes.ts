import { formatCurrency } from '@angular/common';
import { LOCALE_ID, Pipe, PipeTransform, inject } from '@angular/core';
import { PixKeyType } from '../../core/models/bank.models';
import { formatCpf, formatPhone, maskCpf } from '../utils/format';

/** 52998224725 -> 529.982.247-25 (ou ***.982.247-** com mask). */
@Pipe({ name: 'cpf' })
export class CpfPipe implements PipeTransform {
  transform(value: string | null | undefined, mask = false): string {
    if (!value) return '';
    return mask ? maskCpf(value) : formatCpf(value);
  }
}

/** 11912345678 -> (11) 91234-5678 */
@Pipe({ name: 'phone' })
export class PhonePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return value ? formatPhone(value) : '';
  }
}

/** Formata a chave Pix de acordo com o tipo. */
@Pipe({ name: 'pixKey' })
export class PixKeyPipe implements PipeTransform {
  transform(value: string | null | undefined, type: PixKeyType | null | undefined): string {
    if (!value) return '';
    if (type === 'cpf') return formatCpf(value);
    if (type === 'phone') return formatPhone(value);
    return value;
  }
}

/** Valor em reais (R$ 1.234,56) ou oculto (R$ ••••) quando `visible` é falso. */
@Pipe({ name: 'brl' })
export class BrlPipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);

  transform(value: number | null | undefined, visible = true): string {
    if (value === null || value === undefined) return '';
    if (!visible) return 'R$ ••••••';
    return formatCurrency(value, this.locale, 'R$', 'BRL', '1.2-2');
  }
}
