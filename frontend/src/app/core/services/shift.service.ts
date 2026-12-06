import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { CashierShift, CurrentShiftData, ShiftQueryParams } from '../models/shift.model';
import { PaginatedResponse } from '../models/transaction.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class ShiftService {
  private readonly api = inject(ApiService);

  private readonly _currentShiftData = signal<CurrentShiftData | null>(null);
  private readonly _isShiftLoaded = signal<boolean>(false);
  private readonly _closeModalOpen = signal<boolean>(false);

  readonly currentShiftData = this._currentShiftData.asReadonly();
  readonly activeShift = computed(() => this._currentShiftData()?.shift ?? null);
  readonly activeSummary = computed(() => this._currentShiftData()?.summary ?? null);
  readonly isShiftLoaded = this._isShiftLoaded.asReadonly();
  readonly closeModalOpen = this._closeModalOpen.asReadonly();

  fetchCurrentShift(): Observable<ApiResponse<CurrentShiftData | null>> {
    return this.api.get<ApiResponse<CurrentShiftData | null>>('/shifts/current').pipe(
      tap((response) => {
        this._currentShiftData.set(response.data ?? null);
        this._isShiftLoaded.set(true);
      }),
    );
  }

  openShift(startingCash: number): Observable<ApiResponse<CurrentShiftData>> {
    return this.api
      .post<ApiResponse<CurrentShiftData>>('/shifts/open', {
        starting_cash: startingCash,
      })
      .pipe(
        tap((response) => {
          if (response.success && response.data) {
            this._currentShiftData.set(response.data);
            this._isShiftLoaded.set(true);
          }
        }),
      );
  }

  closeShift(actualCash: number, notes?: string | null): Observable<ApiResponse<CashierShift>> {
    return this.api
      .post<ApiResponse<CashierShift>>('/shifts/close', {
        actual_cash: actualCash,
        notes: notes?.trim() || null,
      })
      .pipe(
        tap((response) => {
          if (response.success) {
            this._currentShiftData.set(null);
            this._closeModalOpen.set(false);
          }
        }),
      );
  }

  getOwnerShifts(
    filters?: ShiftQueryParams,
  ): Observable<ApiResponse<PaginatedResponse<CashierShift>>> {
    const params: Record<string, string | number | boolean> = {};

    if (filters?.search && filters.search.trim() !== '') {
      params['search'] = filters.search.trim();
    }
    if (filters?.status && filters.status !== 'all') {
      params['status'] = filters.status;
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

    return this.api.get<ApiResponse<PaginatedResponse<CashierShift>>>('/owner/shifts', params);
  }

  openCloseShiftModal(): void {
    this._closeModalOpen.set(true);
  }

  dismissCloseShiftModal(): void {
    this._closeModalOpen.set(false);
  }

  clearShiftState(): void {
    this._currentShiftData.set(null);
    this._isShiftLoaded.set(false);
    this._closeModalOpen.set(false);
  }
}
