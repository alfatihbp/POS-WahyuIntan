export type UserRole = 'owner' | 'cashier';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  email_verified_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponseData {
  token: string;
  token_type: string;
  user: User;
}

export interface CashierUpsertPayload {
  name: string;
  email: string;
  password?: string;
  is_active: boolean;
}
