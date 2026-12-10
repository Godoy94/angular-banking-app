export interface User {
  id: string;
  name: string;
  email: string;
  cpf: string;
}

export interface Session {
  token: string;
  user: User;
}

export interface Account {
  agency: string;
  number: string;
  type: string;
  balance: number;
}

export interface CreditCard {
  brand: string;
  holder: string;
  last4: string;
  limit: number;
  used: number;
  invoiceAmount: number;
  closingDay: number;
  dueDate: string;
}

export type TransactionType = 'credit' | 'debit';
export type TransactionCategory = 'pix' | 'card' | 'bill' | 'salary' | 'transfer' | 'other';

export const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  pix: 'Pix',
  card: 'Cartão',
  bill: 'Contas',
  salary: 'Salário',
  transfer: 'Transferência',
  other: 'Outros',
};

export interface Transaction {
  id: string;
  /** Data e hora no formato ISO 8601. */
  date: string;
  description: string;
  /** Valor sempre positivo; o sinal vem do tipo. */
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
}

export type PixKeyType = 'cpf' | 'email' | 'phone' | 'random';

export const PIX_KEY_TYPES: { value: PixKeyType; label: string; placeholder: string }[] = [
  { value: 'cpf', label: 'CPF', placeholder: '000.000.000-00' },
  { value: 'email', label: 'E-mail', placeholder: 'nome@exemplo.com' },
  { value: 'phone', label: 'Celular', placeholder: '(11) 91234-5678' },
  { value: 'random', label: 'Chave aleatória', placeholder: '123e4567-e89b-12d3-a456-426614174000' },
];

export interface PixLookupRequest {
  keyType: PixKeyType;
  key: string;
}

export interface PixRecipient {
  name: string;
  document: string;
  bank: string;
}

export interface PixTransferRequest extends PixLookupRequest {
  amount: number;
  description: string;
}

export interface PixReceipt {
  id: string;
  endToEndId: string;
  date: string;
  amount: number;
  description: string;
  keyType: PixKeyType;
  key: string;
  recipient: PixRecipient;
  payerName: string;
  payerAccount: string;
}

export type ScheduledStatus = 'scheduled' | 'paid' | 'cancelled';

export interface ScheduledPayment {
  id: string;
  description: string;
  beneficiary: string;
  amount: number;
  /** Data de vencimento no formato AAAA-MM-DD. */
  dueDate: string;
  barcode?: string;
  status: ScheduledStatus;
}

export type NewScheduledPayment = Omit<ScheduledPayment, 'id' | 'status'>;

export interface ApiErrorBody {
  message: string;
}
