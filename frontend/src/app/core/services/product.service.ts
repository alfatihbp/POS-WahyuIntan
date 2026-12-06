import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import {
  AdjustStockPayload,
  AdjustStockResponseData,
  Product,
  ProductFilterParams,
  ProductUpsertPayload,
} from '../models/product.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private readonly api = inject(ApiService);

  getProducts(filters?: ProductFilterParams): Observable<ApiResponse<Product[]>> {
    const params: Record<string, string | number | boolean> = {};

    if (filters?.search && filters.search.trim() !== '') {
      params['search'] = filters.search.trim();
    }
    if (filters?.category_id !== undefined && filters.category_id !== '') {
      params['category_id'] = filters.category_id;
    }
    if (filters?.status && filters.status !== 'all') {
      params['status'] = filters.status;
    }

    return this.api.get<ApiResponse<Product[]>>('/products', params);
  }

  createProduct(payload: ProductUpsertPayload): Observable<ApiResponse<Product>> {
    return this.api.post<ApiResponse<Product>>('/products', this.buildFormData(payload));
  }

  updateProduct(id: number, payload: ProductUpsertPayload): Observable<ApiResponse<Product>> {
    return this.api.post<ApiResponse<Product>>(`/products/${id}`, this.buildFormData(payload));
  }

  deleteProduct(id: number): Observable<ApiResponse<Product | null>> {
    return this.api.delete<ApiResponse<Product | null>>(`/products/${id}`);
  }

  adjustStock(
    id: number,
    payload: AdjustStockPayload,
  ): Observable<ApiResponse<AdjustStockResponseData>> {
    return this.api.post<ApiResponse<AdjustStockResponseData>>(
      `/products/${id}/adjust-stock`,
      payload,
    );
  }

  private buildFormData(payload: ProductUpsertPayload): FormData {
    const formData = new FormData();
    formData.append('category_id', String(payload.category_id));
    formData.append('sku', payload.sku.trim());
    formData.append('name', payload.name.trim());
    formData.append('price', String(payload.price));
    formData.append('cost_price', String(payload.cost_price));
    formData.append('stock', String(payload.stock));
    formData.append('is_active', payload.is_active ? '1' : '0');

    if (payload.image) {
      formData.append('image', payload.image);
    }

    return formData;
  }
}
