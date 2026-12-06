import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { CashierUpsertPayload, User } from '../models/user.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class CashierService {
  private readonly api = inject(ApiService);

  getCashiers(search?: string): Observable<ApiResponse<User[]>> {
    const params: Record<string, string | number | boolean> = {};
    if (search && search.trim() !== '') {
      params['search'] = search.trim();
    }
    return this.api.get<ApiResponse<User[]>>('/owner/cashiers', params);
  }

  createCashier(payload: CashierUpsertPayload): Observable<ApiResponse<User>> {
    return this.api.post<ApiResponse<User>>('/owner/cashiers', payload);
  }

  updateCashier(id: number, payload: CashierUpsertPayload): Observable<ApiResponse<User>> {
    return this.api.put<ApiResponse<User>>(`/owner/cashiers/${id}`, payload);
  }

  deleteCashier(id: number): Observable<ApiResponse<User | null>> {
    return this.api.delete<ApiResponse<User | null>>(`/owner/cashiers/${id}`);
  }
}
