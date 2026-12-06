import { User } from './user.model';

export type ShiftStatus = 'open' | 'closed';

export interface CashierShift {
  id: number;
  user_id: number;
  opened_at: string;
  closed_at: string | null;
  starting_cash: number;
  expected_cash: number | null;
  actual_cash: number | null;
  difference: number | null;
  notes: string | null;
  status: ShiftStatus;
  transactions_count?: number;
  user?: User;
  created_at?: string;
  updated_at?: string;
}

export interface ShiftLiveSummary {
  cash_sales: number;
  qris_sales: number;
  transfer_sales: number;
  non_cash_sales: number;
  total_sales: number;
  transactions_count: number;
  expected_cash: number;
}

export interface CurrentShiftData {
  shift: CashierShift;
  summary: ShiftLiveSummary;
}

export interface ShiftQueryParams {
  start_date?: string;
  end_date?: string;
  status?: 'all' | 'open' | 'closed';
  search?: string;
  page?: number;
  per_page?: number;
}
