import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertCircle, Eye, EyeOff, LucideAngularModule, Store } from 'lucide-angular';
import { ApiResponse } from '../../../core/models/api-response.model';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, LoadingSpinnerComponent],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div class="animate-scale-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-7 sm:p-8">
        <!-- Brand Header -->
        <div class="mb-7 text-center">
          <div
            class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#059669] text-white"
          >
            <lucide-icon [img]="StoreIcon" [size]="22" [strokeWidth]="1.75" />
          </div>
          <h1 class="text-xl font-bold tracking-tight text-[#0F172A]">POS Wahyu Intan</h1>
          <p class="mt-1.5 text-sm text-slate-500">
            Masuk untuk mengakses kasir dan manajemen toko
          </p>
        </div>

        <!-- Error Message -->
        @if (errorMessage()) {
          <div
            class="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20 sm:text-sm"
            role="alert"
          >
            <lucide-icon
              [img]="AlertCircleIcon"
              [size]="16"
              [strokeWidth]="1.75"
              class="mt-0.5 shrink-0 text-rose-600"
            />
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <!-- Login Form -->
        <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
          <div>
            <label for="email" class="mb-1.5 block text-xs font-semibold text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              formControlName="email"
              autocomplete="email"
              placeholder="nama@wahyuintan.com"
              class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
            />
            @if (emailControl.invalid && (emailControl.dirty || emailControl.touched)) {
              <p class="mt-1.5 text-xs text-rose-600">
                @if (emailControl.hasError('required')) {
                  Email wajib diisi.
                } @else if (emailControl.hasError('email')) {
                  Format email tidak valid.
                }
              </p>
            }
          </div>

          <div>
            <label for="password" class="mb-1.5 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <div class="relative">
              <input
                id="password"
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
                autocomplete="current-password"
                placeholder="Masukkan password"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 pr-11 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
              <button
                type="button"
                (click)="togglePasswordVisibility()"
                [attr.aria-label]="showPassword() ? 'Sembunyikan password' : 'Lihat password'"
                class="absolute inset-y-0 right-2 my-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 active:scale-[0.98]"
              >
                <lucide-icon
                  [img]="showPassword() ? EyeOffIcon : EyeIcon"
                  [size]="16"
                  [strokeWidth]="1.75"
                />
              </button>
            </div>
            @if (passwordControl.invalid && (passwordControl.dirty || passwordControl.touched)) {
              <p class="mt-1.5 text-xs text-rose-600">Password wajib diisi.</p>
            }
          </div>

          <button
            type="submit"
            [disabled]="isSubmitting()"
            class="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] focus:outline-none focus:ring-2 focus:ring-[#059669]/30 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
          >
            @if (isSubmitting()) {
              <app-loading-spinner size="sm" label="Memproses..." />
            } @else {
              <span>Masuk</span>
            }
          </button>
        </form>

        <div class="mt-6 border-t border-[#E2E8F0] pt-4 text-center text-xs text-slate-400">
          POS Wahyu Intan &copy; 2026
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly StoreIcon = Store;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly EyeIcon = Eye;
  protected readonly EyeOffIcon = EyeOff;

  protected readonly isSubmitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected get emailControl() {
    return this.loginForm.controls.email;
  }

  protected get passwordControl() {
    return this.loginForm.controls.password;
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    const payload = this.loginForm.getRawValue();

    this.authService.login(payload).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.success && response.data) {
          this.toastService.success(`Selamat datang, ${response.data.user.name}.`);
          const targetRoute = this.authService.getDefaultRouteForRole(response.data.user.role);
          void this.router.navigate([targetRoute]);
          return;
        }

        this.errorMessage.set(response.message || 'Gagal masuk ke sistem.');
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        if (err instanceof HttpErrorResponse) {
          const body = err.error as Partial<ApiResponse> | null;
          if (body?.message) {
            this.errorMessage.set(body.message);
            return;
          }
          if (err.status === 0) {
            this.errorMessage.set(
              'Tidak dapat terhubung ke server API (http://localhost:8000). Pastikan backend berjalan.',
            );
            return;
          }
        }

        this.errorMessage.set('Terjadi kesalahan saat memproses login.');
      },
    });
  }
}
