import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-pos-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <!-- Minimalist Topbar -->
      <header class="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white print:hidden">
        <div class="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          <!-- Left: Brand -->
          <div class="flex items-center gap-3">
            <div
              class="flex h-8 w-8 items-center justify-center rounded-lg bg-[#059669] text-xs font-bold text-white"
            >
              WI
            </div>
            <div>
              <span class="text-sm font-bold tracking-tight text-[#0F172A]">POS Wahyu Intan</span>
              <span
                class="ml-2 hidden rounded-md border border-[#E2E8F0] bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block"
              >
                Mode Kasir
              </span>
            </div>

            @if (authService.userRole() === 'owner') {
              <a
                routerLink="/owner/dashboard"
                class="ml-2 hidden rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-emerald-300 hover:text-[#059669] md:inline-flex"
              >
                Dashboard Owner
              </a>
            }
          </div>

          <!-- Right: Cashier Info, Real-time Clock & Logout -->
          <div class="flex items-center gap-3 sm:gap-4">
            <div class="hidden items-center gap-2 text-right sm:flex">
              <span class="h-2 w-2 rounded-full bg-[#059669]"></span>
              <span class="text-xs font-semibold text-[#0F172A]">
                {{ authService.currentUser()?.name ?? 'Kasir' }}
              </span>
            </div>

            <div
              class="tabular-nums rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
              aria-label="Waktu saat ini"
            >
              {{ currentTime() }}
            </div>

            <button
              type="button"
              (click)="onLogout()"
              [disabled]="isLoggingOut()"
              class="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              @if (isLoggingOut()) {
                <app-loading-spinner size="sm" />
              } @else {
                <span>Keluar</span>
              }
            </button>
          </div>
        </div>
      </header>

      <main class="mx-auto flex w-full max-w-[1600px] flex-1 flex-col p-4 sm:p-5 print:max-w-none print:p-0">
        <router-outlet />
      </main>
    </div>
  `,
})
export class PosLayoutComponent {
  protected readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currentTime = signal(this.formatCurrentTime());
  protected readonly isLoggingOut = signal(false);

  constructor() {
    const timerId = setInterval(() => {
      this.currentTime.set(this.formatCurrentTime());
    }, 1000);

    this.destroyRef.onDestroy(() => clearInterval(timerId));
  }

  protected onLogout(): void {
    if (this.isLoggingOut()) {
      return;
    }

    this.isLoggingOut.set(true);
    this.authService.logout().subscribe({
      complete: () => {
        this.isLoggingOut.set(false);
        this.toastService.info('Sesi kasir telah berakhir.');
      },
    });
  }

  private formatCurrentTime(): string {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  }
}
