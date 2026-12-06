export interface StoreSetting {
  id: number;
  store_name: string;
  address: string | null;
  phone: string | null;
  receipt_footer: string;
  tax_percentage: number;
  logo_url: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface StoreSettingUpdatePayload {
  store_name: string;
  address?: string | null;
  phone?: string | null;
  receipt_footer?: string | null;
  tax_percentage: number;
  logo?: File | null;
}
