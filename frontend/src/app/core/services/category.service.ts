import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { Category } from '../models/product.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class CategoryService {
  private readonly api = inject(ApiService);

  getCategories(): Observable<ApiResponse<Category[]>> {
    return this.api.get<ApiResponse<Category[]>>('/categories');
  }

  createCategory(name: string): Observable<ApiResponse<Category>> {
    return this.api.post<ApiResponse<Category>>('/categories', { name });
  }

  updateCategory(id: number, name: string): Observable<ApiResponse<Category>> {
    return this.api.put<ApiResponse<Category>>(`/categories/${id}`, { name });
  }

  deleteCategory(id: number): Observable<ApiResponse<null>> {
    return this.api.delete<ApiResponse<null>>(`/categories/${id}`);
  }
}
