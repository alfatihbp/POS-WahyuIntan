import { User } from './user.model';

export interface Category {
  id: number;
  name: string;
  slug: string;
  created_at?: string;
  updated_at?: string;
}

export interface Product {
  id: number;
  category_id: number;
  sku: string;
  name: string;
  price: number;
  cost_price: number;
  stock: number;
  image_url: string | null;
  is_active: boolean;
  category?: Category;
  created_at?: string;
  updated_at?: string;
}

export type StockMutationType = 'in' | 'out' | 'adjustment';

export interface StockMutation {
  id: number;
  product_id: number;
  user_id: number;
  type: StockMutationType;
  quantity: number;
  note: string | null;
  product?: Product;
  user?: User;
  created_at?: string;
  updated_at?: string;
}
