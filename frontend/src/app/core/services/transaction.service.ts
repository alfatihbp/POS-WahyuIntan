import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import {
  CreateTransactionPayload,
  PaginatedResponse,
  Transaction,
  TransactionQueryParams,
} from '../models/transaction.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class TransactionService {
  private readonly api = inject(ApiService);

  createTransaction(payload: CreateTransactionPayload): Observable<ApiResponse<Transaction>> {
    return this.api.post<ApiResponse<Transaction>>('/transactions', payload);
  }

  getTransactions(
    filters?: TransactionQueryParams,
  ): Observable<ApiResponse<PaginatedResponse<Transaction>>> {
    const params: Record<string, string | number | boolean> = {};

    if (filters?.search && filters.search.trim() !== '') {
      params['search'] = filters.search.trim();
    }
    if (filters?.date) {
      params['date'] = filters.date;
    }
    if (filters?.start_date) {
      params['start_date'] = filters.start_date;
    }
    if (filters?.end_date) {
      params['end_date'] = filters.end_date;
    }
    if (filters?.page) {
      params['page'] = filters.page;
    }
    if (filters?.per_page) {
      params['per_page'] = filters.per_page;
    }

    return this.api.get<ApiResponse<PaginatedResponse<Transaction>>>('/transactions', params);
  }

  getTransaction(id: number): Observable<ApiResponse<Transaction>> {
    return this.api.get<ApiResponse<Transaction>>(`/transactions/${id}`);
  }
}
