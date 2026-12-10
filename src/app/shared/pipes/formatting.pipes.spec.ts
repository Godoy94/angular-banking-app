import { TestBed } from '@angular/core/testing';
import { provideBankTesting } from '../../testing/test-utils';
import { BrlPipe, CpfPipe, PhonePipe, PixKeyPipe } from './formatting.pipes';

describe('formatting pipes', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideBankTesting() }));

  describe('BrlPipe (pt-BR)', () => {
    it('formats currency with pt-BR separators', () => {
      const pipe = TestBed.runInInjectionContext(() => new BrlPipe());
      // O Angular usa espaço não separável entre o símbolo e o valor.
      expect(pipe.transform(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50');
      expect(pipe.transform(0).replace(/\s/g, ' ')).toBe('R$ 0,00');
      expect(pipe.transform(-85).replace(/\s/g, ' ')).toBe('-R$ 85,00');
    });

    it('hides the amount when not visible', () => {
      const pipe = TestBed.runInInjectionContext(() => new BrlPipe());
      expect(pipe.transform(1234.5, false)).toBe('R$ ••••••');
    });

    it('returns an empty string for null/undefined', () => {
      const pipe = TestBed.runInInjectionContext(() => new BrlPipe());
      expect(pipe.transform(null)).toBe('');
      expect(pipe.transform(undefined)).toBe('');
    });
  });

  describe('CpfPipe', () => {
    const pipe = new CpfPipe();

    it('formats and masks', () => {
      expect(pipe.transform('52998224725')).toBe('529.982.247-25');
      expect(pipe.transform('52998224725', true)).toBe('***.982.247-**');
    });

    it('keeps invalid values and handles empty', () => {
      expect(pipe.transform('123')).toBe('123');
      expect(pipe.transform(null)).toBe('');
    });
  });

  describe('PhonePipe', () => {
    const pipe = new PhonePipe();

    it('formats mobile and landline numbers', () => {
      expect(pipe.transform('11912345678')).toBe('(11) 91234-5678');
      expect(pipe.transform('+5511912345678')).toBe('(11) 91234-5678');
      expect(pipe.transform('1134567890')).toBe('(11) 3456-7890');
    });
  });

  describe('PixKeyPipe', () => {
    const pipe = new PixKeyPipe();

    it('formats according to the key type', () => {
      expect(pipe.transform('52998224725', 'cpf')).toBe('529.982.247-25');
      expect(pipe.transform('+5511912345678', 'phone')).toBe('(11) 91234-5678');
      expect(pipe.transform('ana@email.com', 'email')).toBe('ana@email.com');
      expect(pipe.transform(null, 'cpf')).toBe('');
    });
  });
});
