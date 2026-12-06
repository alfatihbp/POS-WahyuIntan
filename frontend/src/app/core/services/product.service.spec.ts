import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { CategoryService } from './category.service';
import { ProductService } from './product.service';

describe('CategoryService & ProductService', () => {
  let categoryService: CategoryService;
  let productService: ProductService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    categoryService = TestBed.inject(CategoryService);
    productService = TestBed.inject(ProductService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('requests categories and creates category via API', () => {
    categoryService.getCategories().subscribe((res) => {
      expect(res.success).toBe(true);
      expect(res.data.length).toBe(1);
    });

    const getReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush({
      success: true,
      message: 'OK',
      data: [{ id: 1, name: 'Minuman', slug: 'minuman', products_count: 3 }],
    });

    categoryService.createCategory('Snack').subscribe();
    const postReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ name: 'Snack' });
    postReq.flush({
      success: true,
      message: 'Created',
      data: { id: 2, name: 'Snack', slug: 'snack', products_count: 0 },
    });
  });

  it('queries products with filters and sends FormData when creating product', () => {
    productService
      .getProducts({ search: 'Aqua', category_id: 2, status: 'low_stock' })
      .subscribe();

    const listReq = httpMock.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/products` &&
        req.params.get('search') === 'Aqua' &&
        req.params.get('category_id') === '2' &&
        req.params.get('status') === 'low_stock',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ success: true, message: 'OK', data: [] });

    productService
      .createProduct({
        category_id: 2,
        sku: 'WI-001',
        name: 'Aqua 600ml',
        price: 4000,
        cost_price: 2700,
        stock: 50,
        is_active: true,
      })
      .subscribe();

    const createReq = httpMock.expectOne(`${environment.apiUrl}/products`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body instanceof FormData).toBe(true);
    const body = createReq.request.body as FormData;
    expect(body.get('sku')).toBe('WI-001');
    expect(body.get('is_active')).toBe('1');
    createReq.flush({ success: true, message: 'Created', data: null });
  });

  it('calls adjust-stock endpoint with type, quantity, and note', () => {
    productService
      .adjustStock(10, { type: 'in', quantity: 15, note: 'Restok pagi' })
      .subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/products/10/adjust-stock`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      type: 'in',
      quantity: 15,
      note: 'Restok pagi',
    });
    req.flush({ success: true, message: 'Adjusted', data: { product: null, mutation: null } });
  });
});
