import { Product } from './product.model';
import { User } from './user.model';

export type PaymentMethod = 'cash' | 'qris' | 'transfer';
export type TransactionStatus = 'completed' | 'void';

export interface TransactionItem {
  id: number;
  transaction_id: number;
  product_id: number;
  product_name: string;
  price: number;
  quantity: number;
  subtotal: number;
  product?: Product;
  created_at?: string;
  updated_at?: string;
}

export interface Transaction {
  id: number;
  invoice_number: string;
  user_id: number;
  shift_id?: number | null;
  subtotal: number;
  discount: number;
  tax: number;
  grand_total: number;
  payment_method: PaymentMethod;
  amount_paid: number;
  change_amount: number;
  status: TransactionStatus;
  user?: User;
  items?: TransactionItem[];
  created_at?: string;
  updated_at?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CreateTransactionItemPayload {
  product_id: number;
  quantity: number;
}

export interface CreateTransactionPayload {
  items: CreateTransactionItemPayload[];
  discount: number;
  tax: number;
  payment_method: PaymentMethod;
  amount_paid: number;
}

export interface TransactionQueryParams {
  search?: string;
  date?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  per_page?: number;
}

export interface PaginatedResponse<T> {
  current_page: number;
  data: T[];
  last_page: number;
  per_page: number;
  total: number;
}
