import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, Observable, of, tap } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { LoginPayload, LoginResponseData, User, UserRole } from '../models/user.model';
import { ApiService } from './api.service';

const TOKEN_STORAGE_KEY = 'pos_wahyuintan_token';
const USER_STORAGE_KEY = 'pos_wahyuintan_user';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly memoryFallback = new Map<string, string>();

  private readonly _currentUser = signal<User | null>(this.loadStoredUser());
  private readonly _token = signal<string | null>(this.loadStoredToken());

  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(
    () => this._currentUser() !== null && this._token() !== null,
  );
  readonly userRole = computed<UserRole | null>(() => this._currentUser()?.role ?? null);

  login(payload: LoginPayload): Observable<ApiResponse<LoginResponseData>> {
    return this.api.post<ApiResponse<LoginResponseData>>('/login', payload).pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.setSession(response.data.token, response.data.user);
        }
      }),
    );
  }

  fetchMe(): Observable<ApiResponse<User>> {
    return this.api.get<ApiResponse<User>>('/me').pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.updateStoredUser(response.data);
        }
      }),
    );
  }

  logout(): Observable<ApiResponse<null> | null> {
    return this.api.post<ApiResponse<null>>('/logout').pipe(
      catchError(() => of(null)),
      finalize(() => {
        this.clearSession();
        void this.router.navigate(['/login']);
      }),
    );
  }

  getToken(): string | null {
    return this._token();
  }

  clearSession(): void {
    this.removeItem(TOKEN_STORAGE_KEY);
    this.removeItem(USER_STORAGE_KEY);
    this._token.set(null);
    this._currentUser.set(null);
  }

  getDefaultRouteForRole(role?: UserRole | null): string {
    if (role === 'owner') {
      return '/owner/dashboard';
    }
    if (role === 'cashier') {
      return '/pos';
    }
    return '/login';
  }

  private setSession(token: string, user: User): void {
    this.setItem(TOKEN_STORAGE_KEY, token);
    this.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    this._token.set(token);
    this._currentUser.set(user);
  }

  private updateStoredUser(user: User): void {
    this.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    this._currentUser.set(user);
  }

  private loadStoredToken(): string | null {
    return this.getItem(TOKEN_STORAGE_KEY);
  }

  private loadStoredUser(): User | null {
    const raw = this.getItem(USER_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as User;
    } catch {
      this.removeItem(USER_STORAGE_KEY);
      return null;
    }
  }

  private getStorage(): Storage | null {
    try {
      if (
        typeof globalThis.localStorage !== 'undefined' &&
        typeof globalThis.localStorage.getItem === 'function'
      ) {
        return globalThis.localStorage;
      }
    } catch {
      return null;
    }
    return null;
  }

  private getItem(key: string): string | null {
    const storage = this.getStorage();
    return storage ? storage.getItem(key) : (this.memoryFallback.get(key) ?? null);
  }

  private setItem(key: string, value: string): void {
    const storage = this.getStorage();
    if (storage) {
      storage.setItem(key, value);
    } else {
      this.memoryFallback.set(key, value);
    }
  }

  private removeItem(key: string): void {
    const storage = this.getStorage();
    if (storage) {
      storage.removeItem(key);
    } else {
      this.memoryFallback.delete(key);
    }
  }
}
