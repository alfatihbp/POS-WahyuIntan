import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiResponse } from '../../core/models/api-response.model';
import {
  CartItem,
  PaymentMethod,
  Transaction,
} from '../../core/models/transaction.model';
import { ToastService } from '../../core/services/toast.service';
import { TransactionService } from '../../core/services/transaction.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-payment-modal',
  standalone: true,
  imports: [FormsModule, LoadingSpinnerComponent],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[1px] print:hidden"
        (click)="onBackdropClick($event)"
      >
        <div
          class="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
        >
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h2 id="payment-modal-title" class="text-base font-bold text-[#0F172A]">
                Pembayaran Transaksi
              </h2>
              <p class="text-xs text-slate-500">Pilih metode bayar dan selesaikan transaksi</p>
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              [disabled]="isSubmitting()"
              class="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
              aria-label="Tutup modal pembayaran"
            >
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
                />
              </svg>
            </button>
          </div>

          <div class="space-y-5 p-6">
            <!-- Total Tagihan -->
            <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-4 text-center">
              <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Tagihan
              </p>
              <p class="tabular-nums mt-1 text-3xl font-extrabold text-[#0F172A]">
                {{ formatRupiah(grandTotal()) }}
              </p>
            </div>

            <!-- Payment Method Selection -->
            <div>
              <span class="mb-2 block text-xs font-semibold text-slate-700">
                Metode Pembayaran
              </span>
              <div class="grid grid-cols-3 gap-2.5">
                @for (method of paymentMethods; track method.value) {
                  <button
                    type="button"
                    (click)="selectMethod(method.value)"
                    class="flex flex-col items-center justify-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-semibold transition-colors"
                    [class.border-[#059669]]="paymentMethod() === method.value"
                    [class.bg-emerald-50/70]="paymentMethod() === method.value"
                    [class.text-[#059669]]="paymentMethod() === method.value"
                    [class.border-[#E2E8F0]]="paymentMethod() !== method.value"
                    [class.bg-white]="paymentMethod() !== method.value"
                    [class.text-slate-700]="paymentMethod() !== method.value"
                  >
                    <span>{{ method.label }}</span>
                  </button>
                }
              </div>
            </div>

            <!-- Cash Input & Quick Amounts -->
            @if (paymentMethod() === 'cash') {
              <div class="space-y-3">
                <div>
                  <label
                    for="amount-paid-input"
                    class="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Uang Diterima (Rp)
                  </label>
                  <input
                    id="amount-paid-input"
                    type="number"
                    min="0"
                    [ngModel]="amountPaid()"
                    (ngModelChange)="onAmountPaidChange($event)"
                    class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-base font-bold text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>

                <!-- Quick Nominal Buttons -->
                <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    type="button"
                    (click)="setQuickAmount(grandTotal())"
                    class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#059669] hover:text-[#059669]"
                  >
                    Uang Pas
                  </button>
                  <button
                    type="button"
                    (click)="setQuickAmount(20000)"
                    class="tabular-nums rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#059669] hover:text-[#059669]"
                  >
                    Rp20.000
                  </button>
                  <button
                    type="button"
                    (click)="setQuickAmount(50000)"
                    class="tabular-nums rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#059669] hover:text-[#059669]"
                  >
                    Rp50.000
                  </button>
                  <button
                    type="button"
                    (click)="setQuickAmount(100000)"
                    class="tabular-nums rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#059669] hover:text-[#059669]"
                  >
                    Rp100.000
                  </button>
                </div>

                <!-- Change Calculation -->
                <div
                  class="flex items-center justify-between rounded-xl border px-4 py-3"
                  [class.border-emerald-200]="changeAmount() >= 0"
                  [class.bg-emerald-50/50]="changeAmount() >= 0"
                  [class.border-red-200]="changeAmount() < 0"
                  [class.bg-red-50]="changeAmount() < 0"
                >
                  <span
                    class="text-xs font-semibold"
                    [class.text-slate-700]="changeAmount() >= 0"
                    [class.text-red-700]="changeAmount() < 0"
                  >
                    {{ changeAmount() >= 0 ? 'Kembalian' : 'Nominal Kurang' }}
                  </span>
                  <span
                    class="tabular-nums text-base font-bold"
                    [class.text-[#059669]]="changeAmount() >= 0"
                    [class.text-red-600]="changeAmount() < 0"
                  >
                    {{
                      changeAmount() >= 0
                        ? formatRupiah(changeAmount())
                        : formatRupiah(Math.abs(changeAmount()))
                    }}
                  </span>
                </div>
              </div>
            } @else {
              <div
                class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs leading-relaxed text-slate-600"
              >
                Pembayaran via
                <span class="font-semibold text-[#0F172A]">
                  {{ paymentMethod() === 'qris' ? 'QRIS' : 'Transfer Bank' }}
                </span>
                dicatat sesuai total tagihan (<span class="tabular-nums font-semibold">{{
                  formatRupiah(grandTotal())
                }}</span
                >) dengan kembalian <span class="tabular-nums font-semibold">Rp 0</span>.
              </div>
            }

            <!-- Actions -->
            <div class="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                (click)="closed.emit()"
                [disabled]="isSubmitting()"
                class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                (click)="onSubmit()"
                [disabled]="isSubmitting() || !canSubmit()"
                class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#059669] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-55"
              >
                @if (isSubmitting()) {
                  <app-loading-spinner size="sm" label="Memproses..." />
                } @else {
                  <span>Selesaikan Transaksi</span>
                }
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class PaymentModalComponent {
  private readonly transactionService = inject(TransactionService);
  private readonly toastService = inject(ToastService);

  readonly open = input<boolean>(false);
  readonly items = input<CartItem[]>([]);
  readonly discount = input<number>(0);
  readonly tax = input<number>(0);
  readonly grandTotal = input<number>(0);

  readonly closed = output<void>();
  readonly completed = output<Transaction>();

  protected readonly Math = Math;
  protected readonly paymentMethod = signal<PaymentMethod>('cash');
  protected readonly amountPaid = signal<number>(0);
  protected readonly isSubmitting = signal(false);

  protected readonly paymentMethods: Array<{ value: PaymentMethod; label: string }> = [
    { value: 'cash', label: 'Tunai (Cash)' },
    { value: 'qris', label: 'QRIS' },
    { value: 'transfer', label: 'Transfer' },
  ];

  protected readonly changeAmount = computed(() => {
    if (this.paymentMethod() !== 'cash') {
      return 0;
    }
    return this.amountPaid() - this.grandTotal();
  });

  protected readonly canSubmit = computed(
    () => this.items().length > 0 && this.amountPaid() >= this.grandTotal(),
  );

  constructor() {
    effect(() => {
      if (this.open()) {
        this.paymentMethod.set('cash');
        this.amountPaid.set(this.grandTotal());
      }
    });
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.isSubmitting()) {
      this.closed.emit();
    }
  }

  protected selectMethod(method: PaymentMethod): void {
    this.paymentMethod.set(method);
    if (method === 'qris' || method === 'transfer') {
      this.amountPaid.set(this.grandTotal());
    }
  }

  protected onAmountPaidChange(value: number): void {
    const parsed = Number(value);
    this.amountPaid.set(Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0);
  }

  protected setQuickAmount(amount: number): void {
    this.amountPaid.set(Math.max(0, Math.floor(amount)));
  }

  protected onSubmit(): void {
    if (!this.canSubmit() || this.isSubmitting()) {
      return;
    }

    this.isSubmitting.set(true);

    this.transactionService
      .createTransaction({
        items: this.items().map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
        })),
        discount: this.discount(),
        tax: this.tax(),
        payment_method: this.paymentMethod(),
        amount_paid:
          this.paymentMethod() === 'cash' ? this.amountPaid() : this.grandTotal(),
      })
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          this.toastService.success(
            `Transaksi ${response.data.invoice_number} berhasil diselesaikan.`,
          );
          this.completed.emit(response.data);
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          const message =
            err instanceof HttpErrorResponse
              ? ((err.error as Partial<ApiResponse> | null)?.message ??
                'Transaksi gagal diproses.')
              : 'Transaksi gagal diproses.';
          this.toastService.error(message);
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
}
