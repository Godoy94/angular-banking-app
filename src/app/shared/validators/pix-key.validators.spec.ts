import { FormControl, FormGroup } from '@angular/forms';
import {
  isValidCpf,
  isValidEmail,
  isValidPhone,
  isValidPixKey,
  isValidRandomKey,
  maxAmountValidator,
  normalizePhone,
  normalizePixKey,
  onlyDigits,
  pixKeyValidator,
} from './pix-key.validators';
import { PixKeyType } from '../../core/models/bank.models';

describe('pix key validators', () => {
  it('removes non-digits', () => {
    expect(onlyDigits('529.982.247-25')).toBe('52998224725');
  });

  describe('CPF', () => {
    it('accepts valid CPFs with or without mask', () => {
      expect(isValidCpf('529.982.247-25')).toBe(true);
      expect(isValidCpf('52998224725')).toBe(true);
      expect(isValidCpf('111.444.777-35')).toBe(true);
    });

    it('rejects wrong check digits, repeated digits and wrong length', () => {
      expect(isValidCpf('529.982.247-24')).toBe(false);
      expect(isValidCpf('111.111.111-11')).toBe(false);
      expect(isValidCpf('123')).toBe(false);
      expect(isValidCpf('')).toBe(false);
    });
  });

  describe('email', () => {
    it('validates addresses', () => {
      expect(isValidEmail('ana@email.com')).toBe(true);
      expect(isValidEmail('ana@email')).toBe(false);
      expect(isValidEmail('ana email@x.com')).toBe(false);
    });
  });

  describe('phone', () => {
    it('accepts mobile numbers with DDD in several formats', () => {
      expect(isValidPhone('(11) 91234-5678')).toBe(true);
      expect(isValidPhone('11912345678')).toBe(true);
      expect(isValidPhone('+55 11 91234-5678')).toBe(true);
    });

    it('rejects short numbers and invalid DDD', () => {
      expect(isValidPhone('91234-5678')).toBe(false);
      expect(isValidPhone('(00) 91234-5678')).toBe(false);
    });

    it('normalizes by dropping the country code', () => {
      expect(normalizePhone('+55 (11) 91234-5678')).toBe('11912345678');
    });
  });

  describe('random key', () => {
    it('accepts a UUID', () => {
      expect(isValidRandomKey('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
    });

    it('rejects other strings', () => {
      expect(isValidRandomKey('abc')).toBe(false);
    });
  });

  it('dispatches by key type', () => {
    const cases: [PixKeyType, string, boolean][] = [
      ['cpf', '529.982.247-25', true],
      ['email', 'x@y.com', true],
      ['phone', '11912345678', true],
      ['random', '123e4567-e89b-12d3-a456-426614174000', true],
      ['cpf', 'x@y.com', false],
    ];
    for (const [type, value, expected] of cases) {
      expect(isValidPixKey(type, value)).toBe(expected);
    }
  });

  it('normalizes keys to their canonical form', () => {
    expect(normalizePixKey('cpf', '529.982.247-25')).toBe('52998224725');
    expect(normalizePixKey('phone', '(11) 91234-5678')).toBe('+5511912345678');
    expect(normalizePixKey('email', ' Ana@Email.COM ')).toBe('ana@email.com');
    expect(normalizePixKey('random', '123E4567-E89B-12D3-A456-426614174000')).toBe(
      '123e4567-e89b-12d3-a456-426614174000',
    );
  });

  describe('pixKeyValidator', () => {
    const build = (keyType: PixKeyType, key: string) => {
      const group = new FormGroup({
        keyType: new FormControl(keyType),
        key: new FormControl(key, pixKeyValidator()),
      });
      // O validador precisa do controle pai, que só existe depois de montar o grupo.
      group.controls['key'].updateValueAndValidity();
      return group;
    };

    it('is valid for empty values (required handles that)', () => {
      expect(build('cpf', '').controls['key'].errors).toBeNull();
    });

    it('validates according to the sibling key type', () => {
      expect(build('cpf', '529.982.247-25').controls['key'].errors).toBeNull();
      expect(build('cpf', 'ana@email.com').controls['key'].errors).toHaveProperty('pixKey');
      expect(build('email', 'ana@email.com').controls['key'].errors).toBeNull();
    });

    it('re-validates when the type changes', () => {
      const group = build('email', 'ana@email.com');
      group.controls['keyType'].setValue('cpf');
      group.controls['key'].updateValueAndValidity();
      expect(group.controls['key'].errors).toHaveProperty('pixKey');
    });
  });

  describe('maxAmountValidator', () => {
    it('flags values above the (lazy) maximum', () => {
      let max = 100;
      const control = new FormControl(150, maxAmountValidator(() => max));
      expect(control.errors).toEqual({ insufficientFunds: true });
      max = 200;
      control.updateValueAndValidity();
      expect(control.errors).toBeNull();
    });

    it('ignores empty values', () => {
      expect(new FormControl(null, maxAmountValidator(() => 1)).errors).toBeNull();
    });
  });
});
