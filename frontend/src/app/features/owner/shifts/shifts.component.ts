import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Clock, LucideAngularModule, Search } from 'lucide-angular';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { CashierShift } from '../../../core/models/shift.model';
import { ShiftService } from '../../../core/services/shift.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-owner-shifts',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  template: `
    <div class="mx-auto max-w-7xl space-y-6">
      <!-- Page Header -->
      <div>
        <h1 class="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
          Riwayat Shift Kasir
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Pantau pembukaan laci kas, total penjualan tunai, dan rekonsiliasi selisih kasir.
        </p>
      </div>

      <!-- Filter Bar -->
      <section class="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div class="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div class="relative md:col-span-4">
            <lucide-icon
              [img]="SearchIcon"
              [size]="16"
              [strokeWidth]="1.75"
              class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              [ngModel]="searchQuery()"
              (ngModelChange)="onSearchChange($event)"
              placeholder="Cari nama atau email kasir..."
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3.5 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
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

          <div class="md:col-span-2">
            <select
              [ngModel]="selectedStatus()"
              (ngModelChange)="onStatusChange($event)"
              aria-label="Filter status shift"
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>
      </section>

      <!-- Shifts Table -->
      <section class="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        @if (isLoading()) {
          <div class="divide-y divide-[#E2E8F0] p-4">
            @for (row of [1, 2, 3, 4, 5]; track row) {
              <div class="flex items-center justify-between gap-4 py-3.5">
                <div class="space-y-2">
                  <div class="h-3.5 w-36 animate-pulse rounded bg-slate-200"></div>
                  <div class="h-3 w-48 animate-pulse rounded bg-slate-100"></div>
                </div>
                <div class="h-5 w-24 animate-pulse rounded bg-slate-200"></div>
                <div class="h-6 w-20 animate-pulse rounded-full bg-slate-100"></div>
              </div>
            }
          </div>
        } @else if (shifts().length === 0) {
          <div class="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div
              class="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] text-slate-400"
            >
              <lucide-icon [img]="ClockIcon" [size]="22" [strokeWidth]="1.5" />
            </div>
            <h2 class="text-sm font-bold text-[#0F172A]">Belum ada riwayat shift</h2>
            <p class="mt-1 text-xs text-slate-500">
              {{
                hasFilters()
                  ? 'Tidak ada shift yang sesuai dengan filter pencarian.'
                  : 'Riwayat shift akan muncul setelah kasir membuka laci kas di POS.'
              }}
            </p>
            @if (hasFilters()) {
              <button
                type="button"
                (click)="resetFilters()"
                class="mt-4 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
              >
                Reset Filter
              </button>
            }
          </div>
        } @else {
          <div class="thin-scrollbar overflow-x-auto">
            <table class="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" class="px-5 py-3.5">Kasir</th>
                  <th scope="col" class="px-4 py-3.5">Waktu Buka &amp; Tutup</th>
                  <th scope="col" class="px-4 py-3.5">Modal Awal</th>
                  <th scope="col" class="px-4 py-3.5">Expected Cash</th>
                  <th scope="col" class="px-4 py-3.5">Actual Cash</th>
                  <th scope="col" class="px-4 py-3.5">Selisih</th>
                  <th scope="col" class="px-5 py-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E2E8F0] bg-white">
                @for (shift of shifts(); track shift.id) {
                  <tr class="transition-colors hover:bg-slate-50/70">
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <p class="font-semibold text-[#0F172A]">
                        {{ shift.user?.name ?? 'Kasir' }}
                      </p>
                      <p class="tabular-nums text-xs text-slate-500">
                        {{ shift.transactions_count ?? 0 }} transaksi
                      </p>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap text-xs">
                      <p class="tabular-nums font-medium text-[#0F172A]">
                        Buka: {{ formatDateTime(shift.opened_at) }}
                      </p>
                      <p class="tabular-nums text-slate-500">
                        Tutup: {{ shift.closed_at ? formatDateTime(shift.closed_at) : '-' }}
                      </p>
                    </td>

                    <td class="tabular-nums px-4 py-3.5 whitespace-nowrap font-medium text-[#0F172A]">
                      {{ formatRupiah(shift.starting_cash) }}
                    </td>

                    <td class="tabular-nums px-4 py-3.5 whitespace-nowrap font-medium text-[#0F172A]">
                      {{
                        shift.expected_cash !== null ? formatRupiah(shift.expected_cash) : '-'
                      }}
                    </td>

                    <td class="tabular-nums px-4 py-3.5 whitespace-nowrap font-semibold text-[#0F172A]">
                      {{ shift.actual_cash !== null ? formatRupiah(shift.actual_cash) : '-' }}
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      @if (shift.difference === null) {
                        <span class="text-xs text-slate-400">-</span>
                      } @else if (shift.difference === 0) {
                        <span
                          class="tabular-nums inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                        >
                          Pas (Rp 0)
                        </span>
                      } @else if (shift.difference < 0) {
                        <span
                          class="tabular-nums inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20"
                        >
                          -{{ formatRupiah(Math.abs(shift.difference)) }}
                        </span>
                      } @else {
                        <span
                          class="tabular-nums inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20"
                        >
                          +{{ formatRupiah(shift.difference) }}
                        </span>
                      }
                    </td>

                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      @if (shift.status === 'open') {
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                        >
                          <span class="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                          Open
                        </span>
                      } @else {
                        <span
                          class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                        >
                          Closed
                        </span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Pagination Footer -->
          <div class="flex flex-col gap-2 border-t border-[#E2E8F0] bg-slate-50/80 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="tabular-nums text-xs text-slate-500">
              Menampilkan halaman {{ currentPage() }} dari {{ lastPage() }} (Total {{ totalItems() }} shift)
            </p>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="goToPage(currentPage() - 1)"
                [disabled]="currentPage() <= 1"
                class="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-45"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                (click)="goToPage(currentPage() + 1)"
                [disabled]="currentPage() >= lastPage()"
                class="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-45"
              >
                Berikutnya
              </button>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class ShiftsComponent implements OnInit {
  private readonly shiftService = inject(ShiftService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly SearchIcon = Search;
  protected readonly ClockIcon = Clock;
  protected readonly Math = Math;

  private readonly searchSubject = new Subject<string>();

  protected readonly shifts = signal<CashierShift[]>([]);
  protected readonly isLoading = signal(true);

  protected readonly searchQuery = signal('');
  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly selectedStatus = signal<'all' | 'open' | 'closed'>('all');

  protected readonly currentPage = signal(1);
  protected readonly lastPage = signal(1);
  protected readonly totalItems = signal(0);

  protected readonly hasFilters = computed(
    () =>
      this.searchQuery().trim() !== '' ||
      this.startDate() !== '' ||
      this.endDate() !== '' ||
      this.selectedStatus() !== 'all',
  );

  constructor() {
    this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        this.searchQuery.set(query);
        this.currentPage.set(1);
        this.loadShifts();
      });
  }

  ngOnInit(): void {
    this.loadShifts();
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
    this.loadShifts();
  }

  protected onStatusChange(status: 'all' | 'open' | 'closed'): void {
    this.selectedStatus.set(status);
    this.currentPage.set(1);
    this.loadShifts();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.startDate.set('');
    this.endDate.set('');
    this.selectedStatus.set('all');
    this.currentPage.set(1);
    this.loadShifts();
  }

  protected goToPage(page: number): void {
    if (page < 1 || page > this.lastPage()) {
      return;
    }
    this.currentPage.set(page);
    this.loadShifts();
  }

  protected formatRupiah(amount: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  protected formatDateTime(dateStr: string): string {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(dateStr));
  }

  private loadShifts(): void {
    this.isLoading.set(true);
    this.shiftService
      .getOwnerShifts({
        search: this.searchQuery(),
        start_date: this.startDate() || undefined,
        end_date: this.endDate() || undefined,
        status: this.selectedStatus(),
        page: this.currentPage(),
        per_page: 15,
      })
      .subscribe({
        next: (response) => {
          const paged = response.data;
          this.shifts.set(paged.data ?? []);
          this.currentPage.set(paged.current_page ?? 1);
          this.lastPage.set(paged.last_page ?? 1);
          this.totalItems.set(paged.total ?? 0);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.toastService.error('Gagal memuat riwayat shift kasir.');
        },
      });
  }
}
