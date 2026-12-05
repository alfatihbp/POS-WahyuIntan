import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { AuthService } from './auth.service';

describe('AuthService & AuthInterceptor', () => {
  let authService: AuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', children: [] },
          { path: 'owner/dashboard', children: [] },
          { path: 'pos', children: [] },
        ]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    authService = TestBed.inject(AuthService);
    authService.clearSession();
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    authService.clearSession();
  });

  it('stores token and updates signals on successful login', () => {
    authService
      .login({ email: 'owner@wahyuintan.com', password: 'password123' })
      .subscribe((res) => {
        expect(res.success).toBe(true);
        expect(res.data.user.role).toBe('owner');
      });

    const req = httpMock.expectOne(`${environment.apiUrl}/login`);
    expect(req.request.method).toBe('POST');
    req.flush({
      success: true,
      message: 'Login successful.',
      data: {
        token: 'test-sanctum-token',
        token_type: 'Bearer',
        user: {
          id: 1,
          name: 'Owner Wahyu Intan',
          email: 'owner@wahyuintan.com',
          role: 'owner',
          is_active: true,
        },
      },
    });

    expect(authService.isAuthenticated()).toBe(true);
    expect(authService.currentUser()?.role).toBe('owner');
    expect(authService.getToken()).toBe('test-sanctum-token');
    expect(authService.getDefaultRouteForRole('owner')).toBe('/owner/dashboard');
    expect(authService.getDefaultRouteForRole('cashier')).toBe('/pos');
  });

  it('attaches Bearer token and clears session on 401 response', () => {
    authService
      .login({ email: 'kasir@wahyuintan.com', password: 'password123' })
      .subscribe();

    const loginReq = httpMock.expectOne(`${environment.apiUrl}/login`);
    loginReq.flush({
      success: true,
      message: 'Login successful.',
      data: {
        token: 'expired-token',
        token_type: 'Bearer',
        user: {
          id: 2,
          name: 'Kasir Wahyu Intan',
          email: 'kasir@wahyuintan.com',
          role: 'cashier',
          is_active: true,
        },
      },
    });

    let navigatedToLogin = false;
    const origNavigate = router.navigate.bind(router);
    router.navigate = ((commands: unknown[]) => {
      if (commands[0] === '/login') {
        navigatedToLogin = true;
      }
      return origNavigate(commands);
    }) as typeof router.navigate;

    authService.fetchMe().subscribe({
      error: (err) => {
        expect(err.status).toBe(401);
      },
    });

    const meReq = httpMock.expectOne(`${environment.apiUrl}/me`);
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer expired-token');
    meReq.flush(
      { success: false, message: 'Unauthenticated.', data: null },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(authService.isAuthenticated()).toBe(false);
    expect(authService.getToken()).toBeNull();
    expect(navigatedToLogin).toBe(true);
  });
});
