import { User } from './user.model';

export interface Category {
  id: number;
  name: string;
  slug: string;
  products_count?: number;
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

export type ProductStatusFilter = 'all' | 'active' | 'low_stock';

export interface ProductFilterParams {
  search?: string;
  category_id?: number | '';
  status?: ProductStatusFilter;
}

export interface ProductUpsertPayload {
  category_id: number;
  sku: string;
  name: string;
  price: number;
  cost_price: number;
  stock: number;
  is_active: boolean;
  image?: File | null;
}

export interface AdjustStockPayload {
  type: StockMutationType;
  quantity: number;
  note?: string | null;
}

export interface AdjustStockResponseData {
  product: Product;
  mutation: StockMutation;
}
