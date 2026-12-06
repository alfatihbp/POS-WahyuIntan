import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ArrowLeft,
  Lock,
  LogOut,
  LucideAngularModule,
  Unlock,
  Wallet,
  X,
} from 'lucide-angular';
import { ApiResponse } from '../../core/models/api-response.model';
import { AuthService } from '../../core/services/auth.service';
import { ShiftService } from '../../core/services/shift.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-shift-modals',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule, LoadingSpinnerComponent],
  template: `
    <!-- Buka Shift Overlay (blocks POS until an open shift exists) -->
    @if (shiftService.isShiftLoaded() && !shiftService.activeShift()) {
      <div
        class="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px] print:hidden"
      >
        <div
          class="animate-scale-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-7"
          role="dialog"
          aria-modal="true"
          aria-labelledby="open-shift-title"
        >
          <div class="mb-5 flex items-center gap-3">
            <div
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
            >
              <lucide-icon [img]="UnlockIcon" [size]="20" [strokeWidth]="1.75" />
            </div>
            <div>
              <h2 id="open-shift-title" class="text-base font-bold text-[#0F172A]">
                Buka Shift Kasir
              </h2>
              <p class="text-xs text-slate-500">
                Masukkan modal awal laci sebelum memulai transaksi
              </p>
            </div>
          </div>

          <form (ngSubmit)="onOpenShift()" class="space-y-4">
            <div>
              <label
                for="starting-cash-input"
                class="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Modal Awal Laci (Rp)
              </label>
              <input
                id="starting-cash-input"
                type="number"
                min="0"
                [ngModel]="startingCash()"
                (ngModelChange)="onStartingCashChange($event)"
                name="startingCash"
                class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-base font-bold text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
            </div>

            <!-- Quick Starting Cash Pills -->
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
              @for (preset of startingPresets; track preset) {
                <button
                  type="button"
                  (click)="startingCash.set(preset)"
                  class="tabular-nums rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-[#059669] hover:text-[#059669] active:scale-[0.98]"
                >
                  {{ formatRupiah(preset) }}
                </button>
              }
            </div>

            <div class="border-t border-[#E2E8F0] pt-4">
              <button
                type="submit"
                [disabled]="isOpening() || isLoggingOut()"
                class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98] disabled:opacity-55"
              >
                @if (isOpening()) {
                  <app-loading-spinner size="sm" label="Membuka..." />
                } @else {
                  <lucide-icon [img]="WalletIcon" [size]="15" [strokeWidth]="1.75" />
                  <span>Buka Shift Kasir</span>
                }
              </button>

              <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
                @if (authService.currentUser()?.role === 'owner') {
                  <a
                    routerLink="/owner/dashboard"
                    class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
                  >
                    <lucide-icon [img]="ArrowLeftIcon" [size]="14" [strokeWidth]="1.75" />
                    <span>Kembali ke Dashboard</span>
                  </a>

                  <button
                    type="button"
                    (click)="onLogout()"
                    [disabled]="isLoggingOut() || isOpening()"
                    class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 transition-all duration-150 hover:border-rose-200 hover:bg-rose-50 active:scale-[0.98] disabled:opacity-55"
                  >
                    @if (isLoggingOut()) {
                      <app-loading-spinner size="sm" />
                    } @else {
                      <lucide-icon [img]="LogOutIcon" [size]="14" [strokeWidth]="1.75" />
                      <span>Logout</span>
                    }
                  </button>
                } @else {
                  <button
                    type="button"
                    (click)="onLogout()"
                    [disabled]="isLoggingOut() || isOpening()"
                    class="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98] disabled:opacity-55"
                  >
                    @if (isLoggingOut()) {
                      <app-loading-spinner size="sm" label="Keluar..." />
                    } @else {
                      <lucide-icon [img]="LogOutIcon" [size]="14" [strokeWidth]="1.75" />
                      <span>Logout / Ganti Akun</span>
                    }
                  </button>
                }
              </div>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Tutup Shift Modal -->
    @if (shiftService.closeModalOpen() && shiftService.currentShiftData(); as data) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] print:hidden"
        (click)="onCloseBackdrop($event)"
      >
        <div
          class="animate-scale-in w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-shift-title"
        >
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div class="flex items-center gap-2.5">
              <span
                class="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20"
              >
                <lucide-icon [img]="LockIcon" [size]="15" [strokeWidth]="1.75" />
              </span>
              <div>
                <h2 id="close-shift-title" class="text-base font-bold text-[#0F172A]">
                  Tutup Shift Kasir
                </h2>
                <p class="text-xs text-slate-500">Rekonsiliasi uang fisik di laci kas</p>
              </div>
            </div>

            <button
              type="button"
              (click)="shiftService.dismissCloseShiftModal()"
              [disabled]="isClosing()"
              class="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 active:scale-[0.98]"
            >
              <lucide-icon [img]="XIcon" [size]="18" [strokeWidth]="1.75" />
            </button>
          </div>

          <form (ngSubmit)="onCloseShift()" class="space-y-4 p-6">
            <!-- Shift Summary Grid -->
            <div class="grid grid-cols-2 gap-2.5">
              <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p class="text-[11px] font-medium text-slate-500">Modal Awal</p>
                <p class="tabular-nums mt-0.5 text-sm font-bold text-[#0F172A]">
                  {{ formatRupiah(data.shift.starting_cash) }}
                </p>
              </div>
              <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p class="text-[11px] font-medium text-slate-500">Penjualan Tunai</p>
                <p class="tabular-nums mt-0.5 text-sm font-bold text-[#0F172A]">
                  {{ formatRupiah(data.summary.cash_sales) }}
                </p>
              </div>
              <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p class="text-[11px] font-medium text-slate-500">QRIS &amp; Transfer</p>
                <p class="tabular-nums mt-0.5 text-sm font-bold text-[#0F172A]">
                  {{ formatRupiah(data.summary.non_cash_sales) }}
                </p>
              </div>
              <div class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <p class="text-[11px] font-semibold text-emerald-800">Uang Tunai Seharusnya</p>
                <p class="tabular-nums mt-0.5 text-sm font-extrabold text-emerald-700">
                  {{ formatRupiah(data.summary.expected_cash) }}
                </p>
              </div>
            </div>

            <!-- Actual Cash Input -->
            <div>
              <label
                for="actual-cash-input"
                class="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Uang Fisik di Laci (Rp)
              </label>
              <input
                id="actual-cash-input"
                type="number"
                min="0"
                [ngModel]="actualCash()"
                (ngModelChange)="onActualCashChange($event)"
                name="actualCash"
                class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-base font-bold text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
            </div>

            <!-- Live Difference Preview -->
            <div
              class="flex items-center justify-between rounded-xl px-4 py-3 ring-1 ring-inset"
              [class.bg-emerald-50]="difference() === 0"
              [class.text-emerald-700]="difference() === 0"
              [class.ring-emerald-600/20]="difference() === 0"
              [class.bg-rose-50]="difference() < 0"
              [class.text-rose-700]="difference() < 0"
              [class.ring-rose-600/20]="difference() < 0"
              [class.bg-amber-50]="difference() > 0"
              [class.text-amber-800]="difference() > 0"
              [class.ring-amber-600/20]="difference() > 0"
            >
              <span class="text-xs font-semibold">
                @if (difference() === 0) {
                  Selisih (Pas)
                } @else if (difference() < 0) {
                  Selisih (Kurang)
                } @else {
                  Selisih (Lebih)
                }
              </span>
              <span class="tabular-nums text-sm font-bold">
                @if (difference() > 0) {
                  +{{ formatRupiah(difference()) }}
                } @else if (difference() < 0) {
                  -{{ formatRupiah(Math.abs(difference())) }}
                } @else {
                  {{ formatRupiah(0) }}
                }
              </span>
            </div>

            <!-- Notes -->
            <div>
              <label for="shift-notes" class="mb-1.5 block text-xs font-semibold text-slate-700">
                Catatan Penutupan Shift (Opsional)
              </label>
              <textarea
                id="shift-notes"
                rows="2"
                [(ngModel)]="closeNotes"
                name="closeNotes"
                placeholder="Contoh: Setoran tunai sudah dimasukkan ke brankas"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              ></textarea>
            </div>

            <div class="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                (click)="shiftService.dismissCloseShiftModal()"
                [disabled]="isClosing()"
                class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
              >
                Batal
              </button>
              <button
                type="submit"
                [disabled]="isClosing()"
                class="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98] disabled:opacity-55"
              >
                @if (isClosing()) {
                  <app-loading-spinner size="sm" label="Menutup..." />
                } @else {
                  <span>Tutup Shift &amp; Simpan</span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class ShiftModalsComponent {
  protected readonly authService = inject(AuthService);
  protected readonly shiftService = inject(ShiftService);
  private readonly toastService = inject(ToastService);

  protected readonly UnlockIcon = Unlock;
  protected readonly LockIcon = Lock;
  protected readonly WalletIcon = Wallet;
  protected readonly ArrowLeftIcon = ArrowLeft;
  protected readonly LogOutIcon = LogOut;
  protected readonly XIcon = X;
  protected readonly Math = Math;

  protected readonly startingPresets = [0, 100000, 200000, 500000];
  protected readonly startingCash = signal<number>(100000);
  protected readonly isOpening = signal(false);
  protected readonly isLoggingOut = signal(false);

  protected readonly actualCash = signal<number>(0);
  protected readonly isClosing = signal(false);
  protected closeNotes = '';

  protected readonly difference = computed(() => {
    const expected = this.shiftService.activeSummary()?.expected_cash ?? 0;
    return this.actualCash() - expected;
  });

  constructor() {
    effect(() => {
      if (this.shiftService.closeModalOpen()) {
        const expected = this.shiftService.activeSummary()?.expected_cash ?? 0;
        this.actualCash.set(expected);
        this.closeNotes = '';
      }
    });
  }

  protected onStartingCashChange(value: number): void {
    const num = Number(value);
    this.startingCash.set(Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0);
  }

  protected onActualCashChange(value: number): void {
    const num = Number(value);
    this.actualCash.set(Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0);
  }

  protected onOpenShift(): void {
    if (this.isOpening()) {
      return;
    }

    this.isOpening.set(true);
    this.shiftService.openShift(this.startingCash()).subscribe({
      next: () => {
        this.isOpening.set(false);
        this.toastService.success('Shift kasir berhasil dibuka. Selamat bertugas!');
      },
      error: (err: unknown) => {
        this.isOpening.set(false);
        this.toastService.error(this.extractErrorMessage(err, 'Gagal membuka shift kasir.'));
      },
    });
  }

  protected onCloseShift(): void {
    if (this.isClosing()) {
      return;
    }

    this.isClosing.set(true);
    this.shiftService.closeShift(this.actualCash(), this.closeNotes).subscribe({
      next: () => {
        this.isClosing.set(false);
        this.toastService.success('Shift kasir telah ditutup dan direkonsiliasi.');
      },
      error: (err: unknown) => {
        this.isClosing.set(false);
        this.toastService.error(this.extractErrorMessage(err, 'Gagal menutup shift kasir.'));
      },
    });
  }

  protected onCloseBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.isClosing()) {
      this.shiftService.dismissCloseShiftModal();
    }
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
        this.toastService.info('Sesi berakhir. Silakan login kembali.');
      },
    });
  }

  protected formatRupiah(amount: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as Partial<ApiResponse> | null;
      if (body?.message) {
        return body.message;
      }
    }
    return fallback;
  }
}
