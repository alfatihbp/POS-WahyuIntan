import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { CashierService } from './cashier.service';
import { DashboardService } from './dashboard.service';
import { TransactionService } from './transaction.service';

describe('Owner Services (Dashboard, Cashiers, Void/Export)', () => {
  let dashboardService: DashboardService;
  let cashierService: CashierService;
  let transactionService: TransactionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    dashboardService = TestBed.inject(DashboardService);
    cashierService = TestBed.inject(CashierService);
    transactionService = TestBed.inject(TransactionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('requests dashboard data with range parameter', () => {
    dashboardService.getDashboard('7days').subscribe((res) => {
      expect(res.success).toBe(true);
    });

    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/owner/dashboard` && r.params.get('range') === '7days',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, message: 'OK', data: null });
  });

  it('performs cashier CRUD requests', () => {
    cashierService.getCashiers('rina').subscribe();
    const listReq = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/owner/cashiers` && r.params.get('search') === 'rina',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ success: true, message: 'OK', data: [] });

    cashierService
      .createCashier({
        name: 'Rina',
        email: 'rina@wahyuintan.com',
        password: 'password123',
        is_active: true,
      })
      .subscribe();
    const createReq = httpMock.expectOne(`${environment.apiUrl}/owner/cashiers`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ success: true, message: 'Created', data: null });
  });

  it('voids a transaction and downloads CSV export blob', () => {
    transactionService.voidTransaction(42).subscribe();
    const voidReq = httpMock.expectOne(`${environment.apiUrl}/transactions/42/void`);
    expect(voidReq.request.method).toBe('POST');
    voidReq.flush({ success: true, message: 'Voided', data: null });

    transactionService
      .exportTransactionsCsv({ start_date: '2026-12-01', end_date: '2026-12-06' })
      .subscribe((blob) => {
        expect(blob instanceof Blob).toBe(true);
      });

    const exportReq = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiUrl}/owner/transactions/export` &&
        r.params.get('start_date') === '2026-12-01' &&
        r.params.get('end_date') === '2026-12-06',
    );
    expect(exportReq.request.method).toBe('GET');
    exportReq.flush(new Blob(['Invoice,Tanggal\n'], { type: 'text/csv' }));
  });
});
