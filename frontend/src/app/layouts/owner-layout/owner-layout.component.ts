import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

interface OwnerMenuItem {
  label: string;
  route: string | null;
  icon: 'dashboard' | 'products' | 'transactions' | 'cashiers';
}

@Component({
  selector: 'app-owner-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LoadingSpinnerComponent],
  template: `
    <div class="min-h-screen bg-[#F8FAFC] text-[#0F172A] lg:flex">
      <!-- Mobile backdrop -->
      @if (mobileMenuOpen()) {
        <div
          class="fixed inset-0 z-30 bg-slate-900/20 backdrop-blur-[1px] lg:hidden"
          (click)="closeMobileMenu()"
        ></div>
      }

      <!-- Sidebar -->
      <aside
        class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#E2E8F0] bg-white transition-transform duration-200 lg:static lg:translate-x-0"
        [class.-translate-x-full]="!mobileMenuOpen()"
        [class.translate-x-0]="mobileMenuOpen()"
      >
        <!-- Brand Header -->
        <div class="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-5">
          <div class="flex items-center gap-2.5">
            <div
              class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#059669] text-sm font-bold text-white"
            >
              WI
            </div>
            <div>
              <p class="text-sm font-bold tracking-tight text-[#0F172A]">POS Wahyu Intan</p>
              <p class="text-[11px] font-medium text-slate-500">Owner Workspace</p>
            </div>
          </div>

          <button
            type="button"
            (click)="closeMobileMenu()"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            aria-label="Tutup menu"
          >
            <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path
                d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
              />
            </svg>
          </button>
        </div>

        <!-- Navigation Menu -->
        <nav class="flex-1 space-y-1 p-3" aria-label="Menu Owner">
          @for (item of menuItems; track item.label) {
            @if (item.route) {
              <a
                [routerLink]="item.route"
                routerLinkActive="bg-emerald-50/80 text-[#059669] border-emerald-200/70"
                (click)="closeMobileMenu()"
                class="flex items-center gap-3 rounded-xl border border-transparent px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F172A]"
              >
                <span class="shrink-0">
                  @switch (item.icon) {
                    @case ('dashboard') {
                      <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                        />
                      </svg>
                    }
                    @case ('products') {
                      <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                        />
                      </svg>
                    }
                  }
                </span>
                <span class="flex-1">{{ item.label }}</span>
              </a>
            } @else {
              <button
                type="button"
                (click)="notifyUpcoming(item.label)"
                class="flex w-full items-center gap-3 rounded-xl border border-transparent px-3.5 py-2.5 text-left text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-700"
              >
                <span class="shrink-0">
                  @switch (item.icon) {
                    @case ('products') {
                      <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                        />
                      </svg>
                    }
                    @case ('transactions') {
                      <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    }
                    @case ('cashiers') {
                      <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                        />
                      </svg>
                    }
                  }
                </span>
                <span class="flex-1">{{ item.label }}</span>
                <span
                  class="rounded-md border border-[#E2E8F0] bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400"
                >
                  Soon
                </span>
              </button>
            }
          }
        </nav>

        <!-- Sidebar Footer -->
        <div class="border-t border-[#E2E8F0] p-3">
          <a
            routerLink="/pos"
            (click)="closeMobileMenu()"
            class="mb-2.5 flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-[#059669]"
          >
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
              class="shrink-0 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              @if (isLoggingOut()) {
                <app-loading-spinner size="sm" />
              } @else {
                Keluar
              }
            </button>
          </div>
        </div>
      </aside>

      <!-- Main Area -->
      <div class="flex min-w-0 flex-1 flex-col">
        <!-- Mobile Header -->
        <header
          class="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 lg:hidden"
        >
          <button
            type="button"
            (click)="mobileMenuOpen.set(true)"
            class="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            aria-label="Buka menu navigasi"
          >
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            Menu
          </button>
          <span class="text-sm font-bold text-[#0F172A]">POS Wahyu Intan</span>
          <span class="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
            Owner
          </span>
        </header>

        <main class="flex-1 p-4 sm:p-6 lg:p-8">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class OwnerLayoutComponent {
  protected readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  protected readonly mobileMenuOpen = signal(false);
  protected readonly isLoggingOut = signal(false);

  protected readonly menuItems: OwnerMenuItem[] = [
    { label: 'Dashboard', route: '/owner/dashboard', icon: 'dashboard' },
    { label: 'Produk & Stok', route: '/owner/products', icon: 'products' },
    { label: 'Laporan Transaksi', route: null, icon: 'transactions' },
    { label: 'Manajemen Kasir', route: null, icon: 'cashiers' },
  ];

  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  protected notifyUpcoming(label: string): void {
    this.closeMobileMenu();
    this.toastService.info(`Halaman "${label}" sedang disiapkan pada tahap berikutnya.`);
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
