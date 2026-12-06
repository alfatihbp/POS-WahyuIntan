import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import {
  Clock,
  LayoutDashboard,
  Lock,
  LogOut,
  LucideAngularModule,
  PauseCircle,
  Store,
} from 'lucide-angular';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { SettingService } from '../../core/services/setting.service';
import { ShiftService } from '../../core/services/shift.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-pos-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, LucideAngularModule, LoadingSpinnerComponent],
  template: `
    <div class="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <!-- Minimalist Topbar -->
      <header class="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white print:hidden">
        <div class="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <!-- Left: Brand -->
          <div class="flex items-center gap-2.5 sm:gap-3">
            <div
              class="flex h-8 w-8 items-center justify-center rounded-xl bg-[#059669] text-white"
            >
              <lucide-icon [img]="StoreIcon" [size]="16" [strokeWidth]="1.75" />
            </div>
            <div class="flex items-center gap-2">
              <span class="text-sm font-bold tracking-tight text-[#0F172A]">
                {{ settingService.setting()?.store_name || 'POS Wahyu Intan' }}
              </span>
              @if (shiftService.activeShift()) {
                <span
                  class="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 sm:inline-flex"
                >
                  <span class="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                  Shift Aktif
                </span>
              } @else {
                <span
                  class="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 sm:inline-flex"
                >
                  Kasir
                </span>
              }
            </div>

            @if (authService.currentUser()?.role === 'owner') {
              <a
                routerLink="/owner/dashboard"
                title="Kembali ke Dashboard Owner"
                class="ml-1 inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-[#059669] active:scale-[0.98]"
              >
                <lucide-icon [img]="LayoutDashboardIcon" [size]="13" [strokeWidth]="1.75" />
                <span class="hidden sm:inline">Kembali ke Dashboard</span>
                <span class="sm:hidden">Dashboard</span>
              </a>
            }
          </div>

          <!-- Right: Held Orders, Shift Controls, Cashier Info, Clock & Logout -->
          <div class="flex items-center gap-2 sm:gap-2.5">
            @if (shiftService.activeShift()) {
              <button
                type="button"
                (click)="onOpenCloseShift()"
                class="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 active:scale-[0.98]"
              >
                <lucide-icon [img]="LockIcon" [size]="13" [strokeWidth]="1.75" />
                <span class="hidden sm:inline">Tutup Shift</span>
              </button>
            }

            <button
              type="button"
              (click)="cartService.openHeldDrawer()"
              class="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98]"
              [class.border-amber-200]="cartService.heldOrdersCount() > 0"
              [class.bg-amber-50]="cartService.heldOrdersCount() > 0"
              [class.text-amber-800]="cartService.heldOrdersCount() > 0"
              [class.border-[#E2E8F0]]="cartService.heldOrdersCount() === 0"
              [class.bg-white]="cartService.heldOrdersCount() === 0"
              [class.text-slate-600]="cartService.heldOrdersCount() === 0"
              [class.hover:bg-slate-50]="cartService.heldOrdersCount() === 0"
            >
              <lucide-icon [img]="PauseCircleIcon" [size]="14" [strokeWidth]="1.75" />
              <span class="hidden md:inline">Ditahan</span>
              <span
                class="tabular-nums inline-flex h-4 min-w-[1.125rem] items-center justify-center rounded-full px-1 text-[10px] font-bold"
                [class.bg-amber-600]="cartService.heldOrdersCount() > 0"
                [class.text-white]="cartService.heldOrdersCount() > 0"
                [class.bg-slate-100]="cartService.heldOrdersCount() === 0"
                [class.text-slate-600]="cartService.heldOrdersCount() === 0"
              >
                {{ cartService.heldOrdersCount() }}
              </span>
            </button>

            <div class="hidden items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 lg:flex">
              <span class="h-1.5 w-1.5 rounded-full bg-[#059669]"></span>
              <span class="text-xs font-semibold text-[#0F172A]">
                {{ authService.currentUser()?.name ?? 'Kasir' }}
              </span>
            </div>

            <div
              class="tabular-nums hidden items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 xl:inline-flex"
              aria-label="Waktu saat ini"
            >
              <lucide-icon [img]="ClockIcon" [size]="13" [strokeWidth]="1.75" class="text-slate-400" />
              {{ currentTime() }}
            </div>

            <button
              type="button"
              (click)="onLogout()"
              [disabled]="isLoggingOut()"
              title="Keluar"
              class="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98] disabled:opacity-50"
            >
              @if (isLoggingOut()) {
                <app-loading-spinner size="sm" />
              } @else {
                <lucide-icon [img]="LogOutIcon" [size]="14" [strokeWidth]="1.75" />
                <span class="hidden sm:inline">Keluar</span>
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
  protected readonly cartService = inject(CartService);
  protected readonly shiftService = inject(ShiftService);
  protected readonly settingService = inject(SettingService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly StoreIcon = Store;
  protected readonly LayoutDashboardIcon = LayoutDashboard;
  protected readonly LockIcon = Lock;
  protected readonly PauseCircleIcon = PauseCircle;
  protected readonly ClockIcon = Clock;
  protected readonly LogOutIcon = LogOut;

  protected readonly currentTime = signal(this.formatCurrentTime());
  protected readonly isLoggingOut = signal(false);

  constructor() {
    const timerId = setInterval(() => {
      this.currentTime.set(this.formatCurrentTime());
    }, 1000);

    this.destroyRef.onDestroy(() => clearInterval(timerId));
  }

  protected onOpenCloseShift(): void {
    this.shiftService.fetchCurrentShift().subscribe({
      next: () => {
        this.shiftService.openCloseShiftModal();
      },
      error: () => {
        this.shiftService.openCloseShiftModal();
      },
    });
  }

  protected onLogout(): void {
    if (this.isLoggingOut()) {
      return;
    }

    this.isLoggingOut.set(true);
    this.authService.logout().subscribe({
      complete: () => {
        this.isLoggingOut.set(false);
        this.shiftService.clearShiftState();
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
