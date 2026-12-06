import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { DashboardRange, DashboardResponseData } from '../models/dashboard.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly api = inject(ApiService);

  getDashboard(
    range: DashboardRange = 'today',
    customDates?: { start_date?: string; end_date?: string },
  ): Observable<ApiResponse<DashboardResponseData>> {
    const params: Record<string, string | number | boolean> = {};

    if (customDates?.start_date && customDates?.end_date) {
      params['start_date'] = customDates.start_date;
      params['end_date'] = customDates.end_date;
    } else {
      params['range'] = range;
    }

    return this.api.get<ApiResponse<DashboardResponseData>>('/owner/dashboard', params);
  }
}
