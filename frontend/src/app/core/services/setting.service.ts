import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { StoreSetting, StoreSettingUpdatePayload } from '../models/setting.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class SettingService {
  private readonly api = inject(ApiService);
  private readonly _setting = signal<StoreSetting | null>(null);

  readonly setting = this._setting.asReadonly();

  loadSettings(): Observable<ApiResponse<StoreSetting>> {
    return this.api.get<ApiResponse<StoreSetting>>('/settings').pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._setting.set(response.data);
        }
      }),
    );
  }

  updateSettings(payload: StoreSettingUpdatePayload): Observable<ApiResponse<StoreSetting>> {
    const formData = new FormData();
    formData.append('store_name', payload.store_name.trim());
    formData.append('address', payload.address?.trim() ?? '');
    formData.append('phone', payload.phone?.trim() ?? '');
    formData.append('receipt_footer', payload.receipt_footer?.trim() ?? '');
    formData.append('tax_percentage', String(payload.tax_percentage));

    if (payload.logo) {
      formData.append('logo', payload.logo);
    }

    return this.api.post<ApiResponse<StoreSetting>>('/settings', formData).pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._setting.set(response.data);
        }
      }),
    );
  }
}
