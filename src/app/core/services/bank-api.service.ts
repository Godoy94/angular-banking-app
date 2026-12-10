import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Account,
  CreditCard,
  NewScheduledPayment,
  PixLookupRequest,
  PixReceipt,
  PixRecipient,
  PixTransferRequest,
  ScheduledPayment,
  Transaction,
} from '../models/bank.models';

/** Camada fina sobre o HttpClient: um método por endpoint da API. */
@Injectable({ providedIn: 'root' })
export class BankApiService {
  private readonly http = inject(HttpClient);

  getAccount(): Observable<Account> {
    return this.http.get<Account>('/api/account');
  }

  getCard(): Observable<CreditCard> {
    return this.http.get<CreditCard>('/api/card');
  }

  getTransactions(): Observable<Transaction[]> {
    return this.http.get<Transaction[]>('/api/transactions');
  }

  lookupPixKey(request: PixLookupRequest): Observable<PixRecipient> {
    return this.http.post<PixRecipient>('/api/pix/lookup', request);
  }

  transferPix(request: PixTransferRequest): Observable<PixReceipt> {
    return this.http.post<PixReceipt>('/api/pix/transfer', request);
  }

  getScheduled(): Observable<ScheduledPayment[]> {
    return this.http.get<ScheduledPayment[]>('/api/scheduled');
  }

  createScheduled(payment: NewScheduledPayment): Observable<ScheduledPayment> {
    return this.http.post<ScheduledPayment>('/api/scheduled', payment);
  }

  cancelScheduled(id: string): Observable<ScheduledPayment> {
    return this.http.delete<ScheduledPayment>(`/api/scheduled/${id}`);
  }

  payScheduled(id: string): Observable<ScheduledPayment> {
    return this.http.post<ScheduledPayment>(`/api/scheduled/${id}/pay`, {});
  }
}
