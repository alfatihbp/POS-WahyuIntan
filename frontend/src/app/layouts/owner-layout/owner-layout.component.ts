import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  Clock,
  LayoutDashboard,
  LogOut,
  LucideAngularModule,
  Menu,
  Package,
  ReceiptText,
  Settings,
  Store,
  Users,
  X,
} from 'lucide-angular';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

interface OwnerMenuItem {
  label: string;
  route: string;
  icon: typeof LayoutDashboard;
}

@Component({
  selector: 'app-owner-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule, LoadingSpinnerComponent],
  template: `
    <div class="min-h-screen bg-[#F8FAFC] text-[#0F172A] lg:flex print:block print:bg-white">
      <!-- Mobile Slide-Over Backdrop -->
      @if (mobileMenuOpen()) {
        <div
          class="animate-fade-in fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[2px] lg:hidden print:hidden"
          (click)="closeMobileMenu()"
        ></div>
      }

      <!-- Sidebar -->
      <aside
        class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#E2E8F0] bg-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 print:hidden"
        [class.-translate-x-full]="!mobileMenuOpen()"
        [class.translate-x-0]="mobileMenuOpen()"
      >
        <!-- Brand Header -->
        <div class="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-5">
          <div class="flex items-center gap-2.5">
            <div
              class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#059669] text-white"
            >
              <lucide-icon [img]="StoreIcon" [size]="18" [strokeWidth]="1.75" />
            </div>
            <div>
              <p class="text-sm font-bold tracking-tight text-[#0F172A]">POS Wahyu Intan</p>
              <p class="text-[11px] font-medium text-slate-500">Owner Console</p>
            </div>
          </div>

          <button
            type="button"
            (click)="closeMobileMenu()"
            class="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 active:scale-[0.98] lg:hidden"
            aria-label="Tutup menu"
          >
            <lucide-icon [img]="XIcon" [size]="18" [strokeWidth]="1.75" />
          </button>
        </div>

        <!-- Navigation Menu -->
        <nav class="thin-scrollbar flex-1 space-y-1 overflow-y-auto p-3" aria-label="Menu Owner">
          @for (item of menuItems; track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="bg-emerald-50/90 text-emerald-700 ring-1 ring-inset ring-emerald-600/15"
              (click)="closeMobileMenu()"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-all duration-150 hover:bg-slate-50 hover:text-[#0F172A] active:scale-[0.98]"
            >
              <lucide-icon [img]="item.icon" [size]="17" [strokeWidth]="1.75" class="shrink-0" />
              <span class="flex-1">{{ item.label }}</span>
            </a>
          }
        </nav>

        <!-- Sidebar Footer -->
        <div class="border-t border-[#E2E8F0] p-3">
          <a
            routerLink="/pos"
            (click)="closeMobileMenu()"
            class="mb-2.5 flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-[#059669] active:scale-[0.98]"
          >
            <lucide-icon [img]="StoreIcon" [size]="14" [strokeWidth]="1.75" />
            Buka Layar Kasir (POS)
          </a>

          <div class="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5">
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-[#0F172A]">
                {{ authService.currentUser()?.name ?? 'Owner' }}
              </p>
              <p class="truncate text-[11px] text-slate-500">
                {{ authService.currentUser()?.email ?? '' }}
              </p>
            </div>
            <button
              type="button"
              (click)="onLogout()"
              [disabled]="isLoggingOut()"
              title="Keluar dari sistem"
              aria-label="Keluar dari sistem"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-slate-500 transition-all duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98] disabled:opacity-50"
            >
              @if (isLoggingOut()) {
                <app-loading-spinner size="sm" />
              } @else {
                <lucide-icon [img]="LogOutIcon" [size]="15" [strokeWidth]="1.75" />
              }
            </button>
          </div>
        </div>
      </aside>

      <!-- Main Area -->
      <div class="flex min-w-0 flex-1 flex-col">
        <!-- Mobile Header -->
        <header
          class="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-sm lg:hidden print:hidden"
        >
          <button
            type="button"
            (click)="mobileMenuOpen.set(true)"
            class="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
            aria-label="Buka menu navigasi"
          >
            <lucide-icon [img]="MenuIcon" [size]="15" [strokeWidth]="1.75" />
            Menu
          </button>
          <span class="text-sm font-bold tracking-tight text-[#0F172A]">POS Wahyu Intan</span>
          <span
            class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
          >
            Owner
          </span>
        </header>

        <main class="flex-1 p-4 sm:p-6 lg:p-8 print:p-0">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class OwnerLayoutComponent {
  protected readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  protected readonly StoreIcon = Store;
  protected readonly MenuIcon = Menu;
  protected readonly XIcon = X;
  protected readonly LogOutIcon = LogOut;

  protected readonly mobileMenuOpen = signal(false);
  protected readonly isLoggingOut = signal(false);

  protected readonly menuItems: OwnerMenuItem[] = [
    { label: 'Dashboard', route: '/owner/dashboard', icon: LayoutDashboard },
    { label: 'Produk & Stok', route: '/owner/products', icon: Package },
    { label: 'Laporan Transaksi', route: '/owner/transactions', icon: ReceiptText },
    { label: 'Riwayat Shift', route: '/owner/shifts', icon: Clock },
    { label: 'Manajemen Kasir', route: '/owner/cashiers', icon: Users },
    { label: 'Pengaturan', route: '/owner/settings', icon: Settings },
  ];

  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  protected onLogout(): void {
    if (this.isLoggingOut()) {
      return;
    }

    this.isLoggingOut.set(true);
    this.authService.logout().subscribe({
      complete: () => {
        this.isLoggingOut.set(false);
        this.toastService.info('Anda telah keluar dari sistem.');
      },
    });
  }
}
