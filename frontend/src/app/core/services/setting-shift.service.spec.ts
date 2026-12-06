import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Product } from '../models/product.model';
import { CartService } from './cart.service';
import { SettingService } from './setting.service';
import { ShiftService } from './shift.service';

describe('SettingService, ShiftService & Cart Tax', () => {
  let settingService: SettingService;
  let shiftService: ShiftService;
  let cartService: CartService;
  let httpMock: HttpTestingController;

  const sampleProduct: Product = {
    id: 1,
    category_id: 1,
    sku: 'WI-001',
    name: 'Kopi',
    price: 10000,
    cost_price: 7000,
    stock: 10,
    image_url: null,
    is_active: true,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    settingService = TestBed.inject(SettingService);
    shiftService = TestBed.inject(ShiftService);
    cartService = TestBed.inject(CartService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    cartService.clear();
    cartService.setTaxPercentage(0);
    shiftService.clearShiftState();
  });

  it('loads and updates store settings and computes default cart tax percentage', () => {
    settingService.loadSettings().subscribe((res) => {
      expect(res.data.store_name).toBe('POS Wahyu Intan');
    });

    const getReq = httpMock.expectOne(`${environment.apiUrl}/settings`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush({
      success: true,
      message: 'OK',
      data: {
        id: 1,
        store_name: 'POS Wahyu Intan',
        address: null,
        phone: null,
        receipt_footer: 'Terima kasih telah berbelanja!',
        tax_percentage: 11,
        logo_url: null,
      },
    });

    expect(settingService.setting()?.tax_percentage).toBe(11);

    cartService.setTaxPercentage(settingService.setting()!.tax_percentage);
    cartService.addItem(sampleProduct);
    expect(cartService.subtotal()).toBe(10000);
    expect(cartService.tax()).toBe(1100);
    expect(cartService.grandTotal()).toBe(11100);

    settingService
      .updateSettings({
        store_name: 'Toko Baru',
        tax_percentage: 10,
      })
      .subscribe();

    const postReq = httpMock.expectOne(`${environment.apiUrl}/settings`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body instanceof FormData).toBe(true);
    postReq.flush({
      success: true,
      message: 'Updated',
      data: {
        id: 1,
        store_name: 'Toko Baru',
        address: null,
        phone: null,
        receipt_footer: 'Terima kasih!',
        tax_percentage: 10,
        logo_url: null,
      },
    });

    expect(settingService.setting()?.store_name).toBe('Toko Baru');
  });

  it('opens, fetches, and closes cashier shift and lists owner shifts', () => {
    shiftService.openShift(150000).subscribe();
    const openReq = httpMock.expectOne(`${environment.apiUrl}/shifts/open`);
    expect(openReq.request.method).toBe('POST');
    expect(openReq.request.body).toEqual({ starting_cash: 150000 });
    openReq.flush({
      success: true,
      message: 'Opened',
      data: {
        shift: {
          id: 5,
          user_id: 2,
          opened_at: '2026-12-07T01:30:00Z',
          closed_at: null,
          starting_cash: 150000,
          expected_cash: null,
          actual_cash: null,
          difference: null,
          notes: null,
          status: 'open',
        },
        summary: {
          cash_sales: 0,
          qris_sales: 0,
          transfer_sales: 0,
          non_cash_sales: 0,
          total_sales: 0,
          transactions_count: 0,
          expected_cash: 150000,
        },
      },
    });

    expect(shiftService.activeShift()?.id).toBe(5);

    shiftService.closeShift(150000, 'Pas').subscribe();
    const closeReq = httpMock.expectOne(`${environment.apiUrl}/shifts/close`);
    expect(closeReq.request.method).toBe('POST');
    expect(closeReq.request.body).toEqual({ actual_cash: 150000, notes: 'Pas' });
    closeReq.flush({
      success: true,
      message: 'Closed',
      data: {
        id: 5,
        user_id: 2,
        opened_at: '2026-12-07T01:30:00Z',
        closed_at: '2026-12-07T09:00:00Z',
        starting_cash: 150000,
        expected_cash: 150000,
        actual_cash: 150000,
        difference: 0,
        notes: 'Pas',
        status: 'closed',
      },
    });

    expect(shiftService.activeShift()).toBeNull();

    shiftService.getOwnerShifts({ status: 'closed', page: 1 }).subscribe();
    const listReq = httpMock.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/owner/shifts` &&
        req.params.get('status') === 'closed' &&
        req.params.get('page') === '1',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({
      success: true,
      message: 'OK',
      data: { current_page: 1, data: [], last_page: 1, per_page: 15, total: 0 },
    });
  });
});
