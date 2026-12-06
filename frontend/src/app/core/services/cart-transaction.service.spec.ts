import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Product } from '../models/product.model';
import { CartService } from './cart.service';
import { TransactionService } from './transaction.service';

describe('CartService & TransactionService', () => {
  let cartService: CartService;
  let transactionService: TransactionService;
  let httpMock: HttpTestingController;

  const sampleProduct: Product = {
    id: 1,
    category_id: 1,
    sku: 'WI-001',
    name: 'Teh Botol',
    price: 6000,
    cost_price: 4500,
    stock: 2,
    image_url: null,
    is_active: true,
  };

  const emptyStockProduct: Product = {
    ...sampleProduct,
    id: 2,
    sku: 'WI-002',
    name: 'Snack Habis',
    stock: 0,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    cartService = TestBed.inject(CartService);
    transactionService = TestBed.inject(TransactionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    cartService.clear();
    cartService.clearHeldOrders();
  });

  it('holds and resumes orders with discount and latest stock clamping', () => {
    expect(cartService.holdCurrentOrder('Empty')).toBeNull();

    cartService.addItem(sampleProduct);
    cartService.addItem(sampleProduct);
    cartService.setDiscount(1000);

    const held = cartService.holdCurrentOrder('Ibu Ani');
    expect(held).not.toBeNull();
    expect(held?.label).toBe('Ibu Ani');
    expect(cartService.heldOrdersCount()).toBe(1);
    expect(cartService.items().length).toBe(0);

    // Resume with updated stock (stock dropped from 2 to 1)
    const updatedProduct: Product = { ...sampleProduct, stock: 1 };
    cartService.resumeHeldOrder(held!.id, [updatedProduct]);

    expect(cartService.heldOrdersCount()).toBe(0);
    expect(cartService.totalItems()).toBe(1);
    expect(cartService.discount()).toBe(1000);
    expect(cartService.grandTotal()).toBe(5000);
  });

  it('tracks items, totals, discount clamping, and prevents exceeding stock', () => {
    expect(cartService.addItem(emptyStockProduct)).toEqual({
      ok: false,
      reason: 'out_of_stock',
    });

    expect(cartService.addItem(sampleProduct)).toEqual({ ok: true });
    expect(cartService.addItem(sampleProduct)).toEqual({ ok: true });
    expect(cartService.addItem(sampleProduct)).toEqual({
      ok: false,
      reason: 'exceeds_stock',
    });

    expect(cartService.totalItems()).toBe(2);
    expect(cartService.subtotal()).toBe(12000);

    cartService.setDiscount(20000);
    expect(cartService.discount()).toBe(12000);
    expect(cartService.grandTotal()).toBe(0);

    cartService.setDiscount(2000);
    expect(cartService.grandTotal()).toBe(10000);

    cartService.decrementItem(sampleProduct.id);
    expect(cartService.totalItems()).toBe(1);
    expect(cartService.subtotal()).toBe(6000);
    expect(cartService.grandTotal()).toBe(4000);

    cartService.clear();
    expect(cartService.items().length).toBe(0);
    expect(cartService.grandTotal()).toBe(0);
  });

  it('creates and queries transactions via TransactionService', () => {
    transactionService
      .createTransaction({
        items: [{ product_id: 1, quantity: 2 }],
        discount: 0,
        tax: 0,
        payment_method: 'cash',
        amount_paid: 20000,
      })
      .subscribe((res) => {
        expect(res.success).toBe(true);
      });

    const createReq = httpMock.expectOne(`${environment.apiUrl}/transactions`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body.payment_method).toBe('cash');
    createReq.flush({ success: true, message: 'OK', data: null });

    transactionService.getTransactions({ search: 'INV-2026', page: 1 }).subscribe();
    const listReq = httpMock.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/transactions` &&
        req.params.get('search') === 'INV-2026' &&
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
