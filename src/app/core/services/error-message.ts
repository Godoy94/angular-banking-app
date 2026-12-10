import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorBody } from '../models/bank.models';

/** Extrai uma mensagem amigável (pt-BR) de um erro da API. */
export function getErrorMessage(error: unknown, fallback = 'Não foi possível concluir a operação.'): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as Partial<ApiErrorBody> | null;
    if (body?.message) return body.message;
    if (error.status === 0) return 'Sem conexão com o servidor. Verifique sua internet.';
  }
  return fallback;
}
