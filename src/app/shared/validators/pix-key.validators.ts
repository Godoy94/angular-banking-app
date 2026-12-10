import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { PixKeyType } from '../../core/models/bank.models';

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Valida CPF pelos dígitos verificadores. Aceita com ou sem máscara. */
export function isValidCpf(value: string): boolean {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const check = (length: number): number => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10]);
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string): boolean {
  return value.length <= 77 && EMAIL_REGEX.test(value.trim());
}

/** Remove o código do país (+55) quando presente. */
export function normalizePhone(value: string): string {
  const digits = onlyDigits(value);
  return (digits.length === 12 || digits.length === 13) && digits.startsWith('55')
    ? digits.slice(2)
    : digits;
}

/** Celular ou fixo brasileiro com DDD (10 ou 11 dígitos). Celulares começam com 9. */
export function isValidPhone(value: string): boolean {
  const digits = normalizePhone(value);
  if (digits.length !== 10 && digits.length !== 11) return false;
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99 || digits[1] === '0') return false;
  return digits.length === 10 || digits[2] === '9';
}

const RANDOM_KEY_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidRandomKey(value: string): boolean {
  return RANDOM_KEY_REGEX.test(value.trim());
}

export function isValidPixKey(type: PixKeyType, value: string): boolean {
  switch (type) {
    case 'cpf':
      return isValidCpf(value);
    case 'email':
      return isValidEmail(value);
    case 'phone':
      return isValidPhone(value);
    case 'random':
      return isValidRandomKey(value);
  }
}

/** Forma canônica da chave, enviada à API (CPF e celular só com dígitos; e-mail em minúsculas). */
export function normalizePixKey(type: PixKeyType, value: string): string {
  const trimmed = value.trim();
  switch (type) {
    case 'cpf':
      return onlyDigits(trimmed);
    case 'phone':
      return `+55${normalizePhone(trimmed)}`;
    case 'email':
    case 'random':
      return trimmed.toLowerCase();
  }
}

export const PIX_KEY_ERROR_MESSAGES: Record<PixKeyType, string> = {
  cpf: 'Informe um CPF válido.',
  email: 'Informe um e-mail válido.',
  phone: 'Informe um celular válido com DDD.',
  random: 'Informe uma chave aleatória válida (formato UUID).',
};

/**
 * Validador do campo "chave". Lê o tipo de chave do controle irmão `keyType`
 * no mesmo FormGroup, então deve ser aplicado a um controle filho de um grupo.
 */
export function pixKeyValidator(typeControlName = 'keyType'): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '').trim();
    if (!value) return null; // `required` cuida do campo vazio
    const type = control.parent?.get(typeControlName)?.value as PixKeyType | undefined;
    if (!type) return null;
    return isValidPixKey(type, value) ? null : { pixKey: PIX_KEY_ERROR_MESSAGES[type] };
  };
}

/** Garante que o valor não ultrapasse o limite (ex.: saldo). `getMax` é avaliado a cada validação. */
export function maxAmountValidator(getMax: () => number, errorKey = 'insufficientFunds'): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = Number(control.value);
    if (!Number.isFinite(value) || control.value === null || control.value === '') return null;
    return value > getMax() ? { [errorKey]: true } : null;
  };
}
