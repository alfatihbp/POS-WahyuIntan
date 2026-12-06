import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { ApiResponse } from '../../../core/models/api-response.model';
import { PaymentMethod, Transaction } from '../../../core/models/transaction.model';
import { ToastService } from '../../../core/services/toast.service';
import { TransactionService } from '../../../core/services/transaction.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';
import { ReceiptPrintComponent } from '../../../shared/components/receipt-print/receipt-print.component';

@Component({
  selector: 'app-owner-transactions',
  standalone: true,
  imports: [FormsModule, LoadingSpinnerComponent, ReceiptPrintComponent],
  template: `
    <div class="mx-auto max-w-7xl space-y-6 print:hidden">
      <!-- Page Header -->
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
            Laporan Transaksi
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Riwayat penjualan, cetak ulang struk, pembatalan (void), dan ekspor laporan CSV.
          </p>
        </div>

        <button
          type="button"
          (click)="onExportCsv()"
          [disabled]="isExporting()"
          class="inline-flex w-fit items-center gap-2 rounded-xl bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#047857] disabled:opacity-60"
        >
          @if (isExporting()) {
            <app-loading-spinner size="sm" label="Mengunduh..." />
          } @else {
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <span>Export CSV</span>
          }
        </button>
      </div>

      <!-- Filters -->
      <section class="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div class="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div class="relative md:col-span-5">
            <svg
              class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="m21 21-4.35-4.35M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z"
              />
            </svg>
            <input
              type="search"
              [ngModel]="searchQuery()"
              (ngModelChange)="onSearchChange($event)"
              placeholder="Cari nomor invoice (contoh: INV-2026...)"
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3.5 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
            />
          </div>

          <div class="md:col-span-3">
            <input
              type="date"
              [ngModel]="startDate()"
              (ngModelChange)="onDateChange('start', $event)"
              aria-label="Tanggal mulai"
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none"
            />
          </div>

          <div class="md:col-span-3">
            <input
              type="date"
              [ngModel]="endDate()"
              (ngModelChange)="onDateChange('end', $event)"
              aria-label="Tanggal akhir"
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none"
            />
          </div>

          <div class="flex items-center md:col-span-1">
            @if (hasFilters()) {
              <button
                type="button"
                (click)="resetFilters()"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
            }
          </div>
        </div>
      </section>

      <!-- Transactions Table -->
      <section class="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        @if (isLoading()) {
          <div class="divide-y divide-[#E2E8F0] p-4">
            @for (row of [1, 2, 3, 4, 5]; track row) {
              <div class="flex items-center justify-between gap-4 py-3.5">
                <div class="space-y-2">
                  <div class="h-3.5 w-40 animate-pulse rounded bg-slate-200"></div>
                  <div class="h-3 w-24 animate-pulse rounded bg-slate-100"></div>
                </div>
                <div class="h-5 w-24 animate-pulse rounded bg-slate-200"></div>
                <div class="h-6 w-20 animate-pulse rounded-full bg-slate-100"></div>
              </div>
            }
          </div>
        } @else if (transactions().length === 0) {
          <div class="flex flex-col items-center justify-center px-6 py-16 text-center">
            <h2 class="text-sm font-bold text-[#0F172A]">Tidak ada data transaksi</h2>
            <p class="mt-1 text-xs text-slate-500">
              {{
                hasFilters()
                  ? 'Tidak ditemukan transaksi untuk filter tanggal atau invoice tersebut.'
                  : 'Belum ada transaksi yang tercatat di sistem.'
              }}
            </p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead class="bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" class="px-5 py-3.5">Invoice &amp; Waktu</th>
                  <th scope="col" class="px-4 py-3.5">Kasir</th>
                  <th scope="col" class="px-4 py-3.5">Metode</th>
                  <th scope="col" class="px-4 py-3.5">Total</th>
                  <th scope="col" class="px-4 py-3.5">Status</th>
                  <th scope="col" class="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E2E8F0] bg-white">
                @for (trx of transactions(); track trx.id) {
                  <tr class="transition-colors hover:bg-[#F8FAFC]/80">
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <p class="tabular-nums font-bold text-[#0F172A]">{{ trx.invoice_number }}</p>
                      <p class="tabular-nums text-xs text-slate-500">
                        {{ formatDateTime(trx.created_at) }}
                      </p>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap text-xs font-medium text-slate-700">
                      {{ trx.user?.name ?? '-' }}
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span
                        class="inline-flex rounded-full border border-[#E2E8F0] bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                      >
                        {{ formatPaymentMethod(trx.payment_method) }}
                      </span>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <p
                        class="tabular-nums font-bold"
                        [class.line-through]="trx.status === 'void'"
                        [class.text-slate-400]="trx.status === 'void'"
                        [class.text-[#0F172A]]="trx.status !== 'void'"
                      >
                        {{ formatRupiah(trx.grand_total) }}
                      </p>
                      @if (trx.discount > 0) {
                        <p class="tabular-nums text-[11px] text-slate-400">
                          Diskon: {{ formatRupiah(trx.discount) }}
                        </p>
                      }
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      @if (trx.status === 'completed') {
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#059669]"
                        >
                          <span class="h-1.5 w-1.5 rounded-full bg-[#059669]"></span>
                          Completed
                        </span>
                      } @else {
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700"
                        >
                          Void
                        </span>
                      }
                    </td>

                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="selectedReceipt.set(trx)"
                          class="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#059669] hover:text-[#059669]"
                        >
                          Detail / Struk
                        </button>
                        @if (trx.status === 'completed') {
                          <button
                            type="button"
                            (click)="confirmVoidTransaction.set(trx)"
                            class="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:border-red-200 hover:bg-red-50"
                          >
                            Void
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Pagination Footer -->
          <div class="flex flex-col gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="tabular-nums text-xs text-slate-500">
              Menampilkan halaman {{ currentPage() }} dari {{ lastPage() }} (Total {{ totalItems() }} transaksi)
            </p>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="goToPage(currentPage() - 1)"
                [disabled]="currentPage() <= 1"
                class="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                (click)="goToPage(currentPage() + 1)"
                [disabled]="currentPage() >= lastPage()"
                class="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
              >
                Berikutnya
              </button>
            </div>
          </div>
        }
      </section>
    </div>

    <!-- Detail / Re-print Receipt Modal -->
    @if (selectedReceipt(); as receiptTrx) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px] print:static print:block print:bg-transparent print:p-0"
        (click)="onModalBackdropClick($event, 'receipt')"
      >
        <div
          class="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl border border-[#E2E8F0] bg-white print:max-h-none print:max-w-none print:border-0 print:bg-transparent"
          role="dialog"
          aria-modal="true"
        >
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4 print:hidden">
            <div>
              <h3 class="text-sm font-bold text-[#0F172A]">Re-print Struk Transaksi</h3>
              <p class="tabular-nums text-xs text-slate-500">{{ receiptTrx.invoice_number }}</p>
            </div>
            <button
              type="button"
              (click)="selectedReceipt.set(null)"
              class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
                />
              </svg>
            </button>
          </div>

          <div class="flex-1 overflow-y-auto bg-[#F8FAFC] p-5 print:overflow-visible print:bg-transparent print:p-0">
            <app-receipt-print [transaction]="receiptTrx" />
          </div>

          <div class="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] px-6 py-4 print:hidden">
            <button
              type="button"
              (click)="selectedReceipt.set(null)"
              class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              type="button"
              (click)="printReceipt()"
              class="rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857]"
            >
              Cetak Struk
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Void Confirmation Modal -->
    @if (confirmVoidTransaction(); as voidTarget) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px] print:hidden"
        (click)="onModalBackdropClick($event, 'void')"
      >
        <div
          class="w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6"
          role="dialog"
          aria-modal="true"
        >
          <h3 class="text-base font-bold text-[#0F172A]">Void Transaksi?</h3>
          <p class="mt-2 text-xs leading-relaxed text-slate-500">
            Transaksi <span class="font-semibold text-[#0F172A]">{{ voidTarget.invoice_number }}</span>
            senilai <span class="tabular-nums font-semibold text-[#0F172A]">{{ formatRupiah(voidTarget.grand_total) }}</span>
            akan dibatalkan. Stok seluruh item akan dikembalikan otomatis ke inventori.
          </p>

          <div class="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              (click)="confirmVoidTransaction.set(null)"
              [disabled]="isVoiding()"
              class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              (click)="executeVoid(voidTarget)"
              [disabled]="isVoiding()"
              class="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-55"
            >
              @if (isVoiding()) {
                <app-loading-spinner size="sm" label="Memproses..." />
              } @else {
                <span>Ya, Void Transaksi</span>
              }
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class TransactionsComponent implements OnInit {
  private readonly transactionService = inject(TransactionService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly searchSubject = new Subject<string>();

  protected readonly transactions = signal<Transaction[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly isExporting = signal(false);
  protected readonly isVoiding = signal(false);

  protected readonly searchQuery = signal('');
  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly currentPage = signal(1);
  protected readonly lastPage = signal(1);
  protected readonly totalItems = signal(0);

  protected readonly selectedReceipt = signal<Transaction | null>(null);
  protected readonly confirmVoidTransaction = signal<Transaction | null>(null);

  protected readonly hasFilters = computed(
    () =>
      this.searchQuery().trim() !== '' ||
      this.startDate() !== '' ||
      this.endDate() !== '',
  );

  constructor() {
    this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        this.searchQuery.set(query);
        this.currentPage.set(1);
        this.loadTransactions();
      });
  }

  ngOnInit(): void {
    this.loadTransactions();
  }

  protected onSearchChange(value: string): void {
    this.searchSubject.next(value);
  }

  protected onDateChange(type: 'start' | 'end', value: string): void {
    if (type === 'start') {
      this.startDate.set(value);
    } else {
      this.endDate.set(value);
    }
    this.currentPage.set(1);
    this.loadTransactions();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.startDate.set('');
    this.endDate.set('');
    this.currentPage.set(1);
    this.loadTransactions();
  }

  protected goToPage(page: number): void {
    if (page < 1 || page > this.lastPage()) {
      return;
    }
    this.currentPage.set(page);
    this.loadTransactions();
  }

  protected onExportCsv(): void {
    if (this.isExporting()) {
      return;
    }

    this.isExporting.set(true);
    this.transactionService
      .exportTransactionsCsv({
        start_date: this.startDate() || undefined,
        end_date: this.endDate() || undefined,
        search: this.searchQuery() || undefined,
      })
      .subscribe({
        next: (blob) => {
          this.isExporting.set(false);
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `laporan-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          this.toastService.success('Laporan CSV berhasil diunduh.');
        },
        error: () => {
          this.isExporting.set(false);
          this.toastService.error('Gagal mengekspor laporan CSV.');
        },
      });
  }

  protected executeVoid(transaction: Transaction): void {
    if (this.isVoiding()) {
      return;
    }

    this.isVoiding.set(true);
    this.transactionService.voidTransaction(transaction.id).subscribe({
      next: (response) => {
        this.isVoiding.set(false);
        this.confirmVoidTransaction.set(null);
        this.transactions.update((items) =>
          items.map((item) => (item.id === response.data.id ? response.data : item)),
        );
        this.toastService.success(
          `Transaksi ${response.data.invoice_number} berhasil di-void dan stok dikembalikan.`,
        );
      },
      error: (err: unknown) => {
        this.isVoiding.set(false);
        const message =
          err instanceof HttpErrorResponse
            ? ((err.error as Partial<ApiResponse> | null)?.message ?? 'Gagal melakukan void.')
            : 'Gagal melakukan void.';
        this.toastService.error(message);
      },
    });
  }

  protected onModalBackdropClick(event: MouseEvent, modal: 'receipt' | 'void'): void {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (modal === 'receipt') {
      this.selectedReceipt.set(null);
    } else if (!this.isVoiding()) {
      this.confirmVoidTransaction.set(null);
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
      year: 'numeric',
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

  private loadTransactions(): void {
    this.isLoading.set(true);
    this.transactionService
      .getTransactions({
        search: this.searchQuery(),
        start_date: this.startDate() || undefined,
        end_date: this.endDate() || undefined,
        page: this.currentPage(),
        per_page: 15,
      })
      .subscribe({
        next: (response) => {
          const paged = response.data;
          this.transactions.set(paged.data ?? []);
          this.currentPage.set(paged.current_page ?? 1);
          this.lastPage.set(paged.last_page ?? 1);
          this.totalItems.set(paged.total ?? 0);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.toastService.error('Gagal memuat riwayat transaksi.');
        },
      });
  }
}
