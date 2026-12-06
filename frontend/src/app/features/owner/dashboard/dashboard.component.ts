import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertTriangle,
  ArrowUpRight,
  LucideAngularModule,
  Package,
  Printer,
  Receipt,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-angular';
import { DashboardRange, DashboardResponseData } from '../../../core/models/dashboard.model';
import { PaymentMethod, Transaction } from '../../../core/models/transaction.model';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { ToastService } from '../../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';
import { ReceiptPrintComponent } from '../../../shared/components/receipt-print/receipt-print.component';
import { SalesChartComponent } from './sales-chart.component';

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    LucideAngularModule,
    LoadingSpinnerComponent,
    SalesChartComponent,
    ReceiptPrintComponent,
  ],
  template: `
    <div class="mx-auto max-w-7xl space-y-6 print:hidden">
      <!-- Page Header & Controls -->
      <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
            Dashboard Monitoring
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Pantau omzet, laba, dan stok toko Wahyu Intan untuk {{ userName() }}.
            @if (lastUpdated()) {
              <span class="tabular-nums ml-1 text-xs text-slate-400">
                &middot; Diperbarui {{ lastUpdated() }}
              </span>
            }
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <!-- Period Pills -->
          <div class="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
            @for (option of rangeOptions; track option.value) {
              <button
                type="button"
                (click)="selectRange(option.value)"
                class="rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98]"
                [class.bg-[#059669]]="selectedRange() === option.value"
                [class.text-white]="selectedRange() === option.value"
                [class.text-slate-600]="selectedRange() !== option.value"
                [class.hover:text-[#0F172A]]="selectedRange() !== option.value"
              >
                {{ option.label }}
              </button>
            }
          </div>

          <button
            type="button"
            (click)="loadDashboard(true)"
            [disabled]="isRefreshing()"
            class="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60"
          >
            @if (isRefreshing()) {
              <app-loading-spinner size="sm" label="Memuat..." />
            } @else {
              <lucide-icon [img]="RefreshCwIcon" [size]="14" [strokeWidth]="1.75" class="text-slate-500" />
              <span>Refresh</span>
            }
          </button>
        </div>
      </div>

      <!-- KPI Summary Cards -->
      @if (isLoading()) {
        <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          @for (card of [1, 2, 3, 4]; track card) {
            <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div class="h-3 w-24 animate-pulse rounded bg-slate-200"></div>
              <div class="mt-3 h-7 w-36 animate-pulse rounded bg-slate-200"></div>
              <div class="mt-2 h-3 w-28 animate-pulse rounded bg-slate-100"></div>
            </div>
          }
        </section>
      } @else if (dashboard(); as data) {
        <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan KPI">
          <!-- KPI 1: Omzet -->
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300">
            <div class="flex items-start justify-between gap-3">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Omzet Penjualan
              </p>
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <lucide-icon [img]="WalletIcon" [size]="17" [strokeWidth]="1.75" />
              </span>
            </div>
            <p class="tabular-nums mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">
              {{ formatRupiah(data.kpi.total_revenue) }}
            </p>
            <p class="mt-1.5 text-xs text-slate-400">Transaksi selesai pada periode</p>
          </div>

          <!-- KPI 2: Profit -->
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300">
            <div class="flex items-start justify-between gap-3">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Estimasi Profit
              </p>
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
              >
                <lucide-icon [img]="TrendingUpIcon" [size]="17" [strokeWidth]="1.75" />
              </span>
            </div>
            <p class="tabular-nums mt-2 text-2xl font-bold tracking-tight text-[#059669]">
              {{ formatRupiah(data.kpi.estimated_profit) }}
            </p>
            <p class="mt-1.5 text-xs text-slate-400">Margin harga jual - modal - diskon</p>
          </div>

          <!-- KPI 3: Total Transaksi -->
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300">
            <div class="flex items-start justify-between gap-3">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Transaksi
              </p>
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <lucide-icon [img]="ShoppingBagIcon" [size]="17" [strokeWidth]="1.75" />
              </span>
            </div>
            <p class="tabular-nums mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">
              {{ data.kpi.total_transactions }}
            </p>
            <p class="mt-1.5 text-xs text-slate-400">Struk berstatus completed</p>
          </div>

          <!-- KPI 4: Average Order Value -->
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300">
            <div class="flex items-start justify-between gap-3">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Rata-rata Belanja
              </p>
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <lucide-icon [img]="ReceiptIcon" [size]="17" [strokeWidth]="1.75" />
              </span>
            </div>
            <p class="tabular-nums mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">
              {{ formatRupiah(data.kpi.average_order_value) }}
            </p>
            <p class="mt-1.5 text-xs text-slate-400">Nilai rata-rata per transaksi</p>
          </div>
        </section>

        <!-- Bento Row 1: Sales Chart + Top Products -->
        <section class="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 lg:col-span-8">
            <div class="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <div>
                <h2 class="text-base font-bold text-[#0F172A]">Grafik Penjualan</h2>
                <p class="mt-0.5 text-xs text-slate-500">
                  {{
                    data.period.group_by === 'hour'
                      ? 'Performa omzet per jam hari ini'
                      : 'Performa omzet harian pada rentang terpilih'
                  }}
                </p>
              </div>
              <span
                class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
              >
                {{ activeRangeLabel() }}
              </span>
            </div>

            <app-sales-chart
              [points]="data.sales_chart"
              [groupBy]="data.period.group_by"
            />
          </div>

          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 lg:col-span-4">
            <div class="border-b border-[#E2E8F0] pb-3.5">
              <h2 class="text-base font-bold text-[#0F172A]">Produk Terlaris</h2>
              <p class="mt-0.5 text-xs text-slate-500">Top 5 berdasarkan kuantitas terjual</p>
            </div>

            @if (data.top_products.length === 0) {
              <div
                class="mt-5 flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center"
              >
                <lucide-icon [img]="PackageIcon" [size]="22" [strokeWidth]="1.5" class="mb-2 text-slate-400" />
                <p class="text-xs font-semibold text-slate-600">Belum ada penjualan</p>
                <p class="mt-1 text-[11px] text-slate-400">
                  Produk terlaris muncul setelah ada transaksi selesai.
                </p>
              </div>
            } @else {
              <ul class="mt-4 space-y-2.5">
                @for (item of data.top_products; track item.product_id; let idx = $index) {
                  <li
                    class="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 transition-colors hover:border-slate-300"
                  >
                    <div class="flex min-w-0 items-center gap-2.5">
                      <span
                        class="tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold text-slate-600"
                      >
                        {{ idx + 1 }}
                      </span>
                      <div class="min-w-0">
                        <p class="truncate text-xs font-semibold text-[#0F172A]">
                          {{ item.product_name }}
                        </p>
                        <p class="tabular-nums text-[11px] text-slate-500">
                          {{ formatRupiah(item.total_revenue) }}
                        </p>
                      </div>
                    </div>
                    <span
                      class="tabular-nums shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                    >
                      {{ item.total_quantity }} terjual
                    </span>
                  </li>
                }
              </ul>
            }
          </div>
        </section>

        <!-- Bento Row 2: Live Transaction Feed + Low Stock Alerts -->
        <section class="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <!-- Live Transaction Feed -->
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 lg:col-span-7">
            <div class="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <div class="flex items-center gap-2.5">
                <span class="h-2 w-2 rounded-full bg-[#059669]"></span>
                <div>
                  <h2 class="text-base font-bold text-[#0F172A]">Live Transaction Feed</h2>
                  <p class="text-xs text-slate-500">10 transaksi terbaru (klik untuk detail struk)</p>
                </div>
              </div>

              <a
                routerLink="/owner/transactions"
                class="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] transition-colors hover:text-[#047857]"
              >
                <span>Lihat Semua</span>
                <lucide-icon [img]="ArrowUpRightIcon" [size]="13" [strokeWidth]="1.75" />
              </a>
            </div>

            @if (data.recent_transactions.length === 0) {
              <div
                class="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center"
              >
                <p class="text-xs font-semibold text-slate-600">Belum ada transaksi tercatat</p>
                <p class="mt-1 text-[11px] text-slate-400">
                  Transaksi dari kasir akan tampil secara real-time di sini.
                </p>
              </div>
            } @else {
              <div class="mt-3 divide-y divide-[#E2E8F0]">
                @for (trx of data.recent_transactions; track trx.id) {
                  <button
                    type="button"
                    (click)="selectedReceipt.set(trx)"
                    class="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-3 text-left transition-all duration-150 hover:bg-slate-50/70 active:scale-[0.99]"
                  >
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="tabular-nums text-xs font-bold text-[#0F172A]">
                          {{ trx.invoice_number }}
                        </span>
                        <span
                          class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700"
                        >
                          {{ formatPaymentMethod(trx.payment_method) }}
                        </span>
                        @if (trx.status === 'void') {
                          <span
                            class="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20"
                          >
                            Void
                          </span>
                        }
                      </div>
                      <p class="mt-0.5 text-xs text-slate-500">
                        {{ trx.user?.name ?? 'Kasir' }} &middot; {{ formatDateTime(trx.created_at) }}
                      </p>
                    </div>

                    <div class="shrink-0 text-right">
                      <p
                        class="tabular-nums text-sm font-bold"
                        [class.line-through]="trx.status === 'void'"
                        [class.text-slate-400]="trx.status === 'void'"
                        [class.text-[#0F172A]]="trx.status !== 'void'"
                      >
                        {{ formatRupiah(trx.grand_total) }}
                      </p>
                    </div>
                  </button>
                }
              </div>
            }
          </div>

          <!-- Low Stock Alerts -->
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 lg:col-span-5">
            <div class="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <div class="flex items-center gap-2">
                <lucide-icon [img]="AlertTriangleIcon" [size]="16" [strokeWidth]="1.75" class="text-rose-600" />
                <div>
                  <h2 class="text-base font-bold text-[#0F172A]">Peringatan Stok Menipis</h2>
                  <p class="text-xs text-slate-500">Produk aktif dengan stok &le; 5</p>
                </div>
              </div>
              <a
                routerLink="/owner/products"
                class="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-[#059669] hover:text-[#059669] active:scale-[0.98]"
              >
                Kelola Stok
              </a>
            </div>

            @if (data.low_stock_alerts.length === 0) {
              <div
                class="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center"
              >
                <p class="text-xs font-semibold text-emerald-700">Semua stok aman</p>
                <p class="mt-1 text-[11px] text-slate-400">
                  Tidak ada produk aktif dengan stok 5 atau kurang.
                </p>
              </div>
            } @else {
              <ul class="mt-4 space-y-2.5">
                @for (product of data.low_stock_alerts; track product.id) {
                  <li
                    class="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 transition-colors hover:border-slate-300"
                  >
                    <div class="min-w-0">
                      <p class="truncate text-xs font-semibold text-[#0F172A]">
                        {{ product.name }}
                      </p>
                      <p class="text-[11px] text-slate-500">
                        {{ product.sku }} &middot; {{ product.category?.name ?? '-' }}
                      </p>
                    </div>
                    <span
                      class="tabular-nums shrink-0 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20"
                    >
                      Sisa {{ product.stock }}
                    </span>
                  </li>
                }
              </ul>
            }
          </div>
        </section>
      }
    </div>

    <!-- Receipt Detail / Re-print Modal -->
    @if (selectedReceipt(); as trx) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] print:static print:block print:bg-transparent print:p-0"
        (click)="onReceiptBackdropClick($event)"
      >
        <div
          class="animate-scale-in flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl border border-[#E2E8F0] bg-white print:max-h-none print:max-w-none print:border-0 print:bg-transparent"
          role="dialog"
          aria-modal="true"
        >
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4 print:hidden">
            <div>
              <h3 class="text-sm font-bold text-[#0F172A]">Detail Struk Transaksi</h3>
              <p class="tabular-nums text-xs text-slate-500">{{ trx.invoice_number }}</p>
            </div>
            <button
              type="button"
              (click)="selectedReceipt.set(null)"
              class="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 active:scale-[0.98]"
            >
              <lucide-icon [img]="XIcon" [size]="18" [strokeWidth]="1.75" />
            </button>
          </div>

          <div class="thin-scrollbar flex-1 overflow-y-auto bg-[#F8FAFC] p-5 print:overflow-visible print:bg-transparent print:p-0">
            <app-receipt-print [transaction]="trx" />
          </div>

          <div class="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] px-6 py-4 print:hidden">
            <button
              type="button"
              (click)="selectedReceipt.set(null)"
              class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
            >
              Tutup
            </button>
            <button
              type="button"
              (click)="printReceipt()"
              class="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98]"
            >
              <lucide-icon [img]="PrinterIcon" [size]="14" [strokeWidth]="1.75" />
              Cetak Struk
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class DashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly RefreshCwIcon = RefreshCw;
  protected readonly WalletIcon = Wallet;
  protected readonly TrendingUpIcon = TrendingUp;
  protected readonly ShoppingBagIcon = ShoppingBag;
  protected readonly ReceiptIcon = Receipt;
  protected readonly PackageIcon = Package;
  protected readonly ArrowUpRightIcon = ArrowUpRight;
  protected readonly AlertTriangleIcon = AlertTriangle;
  protected readonly XIcon = X;
  protected readonly PrinterIcon = Printer;

  protected readonly rangeOptions: Array<{ value: DashboardRange; label: string }> = [
    { value: 'today', label: 'Hari Ini' },
    { value: '7days', label: '7 Hari' },
    { value: '30days', label: '30 Hari' },
  ];

  protected readonly userName = computed(() => this.authService.currentUser()?.name ?? 'Owner');
  protected readonly selectedRange = signal<DashboardRange>('today');
  protected readonly dashboard = signal<DashboardResponseData | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly isRefreshing = signal(false);
  protected readonly lastUpdated = signal<string>('');
  protected readonly selectedReceipt = signal<Transaction | null>(null);

  protected readonly activeRangeLabel = computed(() => {
    return (
      this.rangeOptions.find((option) => option.value === this.selectedRange())?.label ??
      'Hari Ini'
    );
  });

  constructor() {
    const pollingId = setInterval(() => {
      this.loadDashboard(true, true);
    }, 30000);

    this.destroyRef.onDestroy(() => clearInterval(pollingId));
  }

  ngOnInit(): void {
    this.loadDashboard(false);
  }

  protected selectRange(range: DashboardRange): void {
    if (this.selectedRange() === range) {
      return;
    }
    this.selectedRange.set(range);
    this.loadDashboard(false);
  }

  protected loadDashboard(isManualOrPollRefresh: boolean, silent = false): void {
    if (isManualOrPollRefresh) {
      if (!silent) {
        this.isRefreshing.set(true);
      }
    } else {
      this.isLoading.set(true);
    }

    this.dashboardService.getDashboard(this.selectedRange()).subscribe({
      next: (response) => {
        this.dashboard.set(response.data);
        this.isLoading.set(false);
        this.isRefreshing.set(false);
        this.lastUpdated.set(
          new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }).format(new Date()),
        );
      },
      error: () => {
        this.isLoading.set(false);
        this.isRefreshing.set(false);
        if (!silent) {
          this.toastService.error('Gagal memuat data dashboard monitoring.');
        }
      },
    });
  }

  protected onReceiptBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.selectedReceipt.set(null);
    }
  }

  protected printReceipt(): void {
    window.print();
  }

  protected formatRupiah(amount: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  protected formatDateTime(dateStr?: string): string {
    if (!dateStr) {
      return '-';
    }
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(dateStr));
  }

  protected formatPaymentMethod(method: PaymentMethod): string {
    switch (method) {
      case 'cash':
        return 'Tunai';
      case 'qris':
        return 'QRIS';
      case 'transfer':
        return 'Transfer';
    }
  }
}
