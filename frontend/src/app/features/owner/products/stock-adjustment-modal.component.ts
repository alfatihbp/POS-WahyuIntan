import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiResponse } from '../../../core/models/api-response.model';
import { Product, StockMutationType } from '../../../core/models/product.model';
import { ProductService } from '../../../core/services/product.service';
import { ToastService } from '../../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-stock-adjustment-modal',
  standalone: true,
  imports: [ReactiveFormsModule, LoadingSpinnerComponent],
  template: `
    @if (product(); as targetProduct) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[1px]"
        (click)="onBackdropClick($event)"
      >
        <div
          class="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stock-modal-title"
        >
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h2 id="stock-modal-title" class="text-base font-bold text-[#0F172A]">
                Sesuaikan Stok
              </h2>
              <p class="text-xs text-slate-500">Catat mutasi stok masuk, keluar, atau opname</p>
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              class="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tutup modal penyesuaian stok"
            >
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
                />
              </svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit(targetProduct)" class="space-y-4 p-6">
            <!-- Product Summary -->
            <div class="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-[#0F172A]">
                  {{ targetProduct.name }}
                </p>
                <p class="text-xs text-slate-500">{{ targetProduct.sku }}</p>
              </div>
              <div class="text-right">
                <p class="text-[11px] font-medium text-slate-500">Stok Saat Ini</p>
                <p class="tabular-nums text-base font-bold text-[#0F172A]">
                  {{ targetProduct.stock }}
                </p>
              </div>
            </div>

            <!-- Mutation Type -->
            <div>
              <span class="mb-1.5 block text-xs font-semibold text-slate-700">
                Tipe Penyesuaian
              </span>
              <div class="grid grid-cols-3 gap-2">
                @for (option of typeOptions; track option.value) {
                  <button
                    type="button"
                    (click)="selectType(option.value)"
                    class="rounded-xl border px-3 py-2 text-xs font-semibold transition-colors"
                    [class.border-[#059669]]="selectedType() === option.value"
                    [class.bg-emerald-50]="selectedType() === option.value"
                    [class.text-[#059669]]="selectedType() === option.value"
                    [class.border-[#E2E8F0]]="selectedType() !== option.value"
                    [class.bg-white]="selectedType() !== option.value"
                    [class.text-slate-600]="selectedType() !== option.value"
                  >
                    {{ option.label }}
                  </button>
                }
              </div>
            </div>

            <!-- Quantity -->
            <div>
              <label for="adjust-quantity" class="mb-1.5 block text-xs font-semibold text-slate-700">
                {{ quantityLabel() }}
              </label>
              <input
                id="adjust-quantity"
                type="number"
                [min]="selectedType() === 'adjustment' ? 0 : 1"
                formControlName="quantity"
                (input)="quantityPreviewValue.set(form.controls.quantity.value)"
                class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
              <p class="tabular-nums mt-1.5 text-xs" [class.text-red-600]="projectedStock() < 0" [class.text-slate-500]="projectedStock() >= 0">
                Estimasi stok akhir:
                <span class="font-semibold">{{ projectedStock() }}</span>
              </p>
            </div>

            <!-- Note -->
            <div>
              <label for="adjust-note" class="mb-1.5 block text-xs font-semibold text-slate-700">
                Catatan (Opsional)
              </label>
              <textarea
                id="adjust-note"
                rows="2"
                formControlName="note"
                placeholder="Contoh: Restok dari distributor / barang rusak / hasil opname"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              ></textarea>
            </div>

            <!-- Actions -->
            <div class="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                (click)="closed.emit()"
                class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                [disabled]="isSubmitting() || projectedStock() < 0"
                class="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-55"
              >
                @if (isSubmitting()) {
                  <app-loading-spinner size="sm" label="Menyimpan..." />
                } @else {
                  <span>Simpan Penyesuaian</span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class StockAdjustmentModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly productService = inject(ProductService);
  private readonly toastService = inject(ToastService);

  readonly product = input<Product | null>(null);
  readonly closed = output<void>();
  readonly adjusted = output<Product>();

  protected readonly isSubmitting = signal(false);
  protected readonly selectedType = signal<StockMutationType>('in');
  protected readonly quantityPreviewValue = signal<number>(1);

  protected readonly typeOptions: Array<{ value: StockMutationType; label: string }> = [
    { value: 'in', label: 'Stok Masuk' },
    { value: 'out', label: 'Stok Keluar' },
    { value: 'adjustment', label: 'Opname' },
  ];

  protected readonly form = this.fb.nonNullable.group({
    type: ['in' as StockMutationType, [Validators.required]],
    quantity: [1, [Validators.required, Validators.min(0)]],
    note: [''],
  });

  protected readonly quantityLabel = computed(() => {
    switch (this.selectedType()) {
      case 'in':
        return 'Jumlah Stok Masuk';
      case 'out':
        return 'Jumlah Stok Keluar';
      case 'adjustment':
        return 'Stok Fisik Aktual (Hasil Opname)';
    }
  });

  protected readonly projectedStock = computed(() => {
    const current = this.product()?.stock ?? 0;
    const qty = Number(this.quantityPreviewValue() ?? 0);
    if (Number.isNaN(qty)) {
      return current;
    }

    switch (this.selectedType()) {
      case 'in':
        return current + qty;
      case 'out':
        return current - qty;
      case 'adjustment':
        return qty;
    }
  });

  constructor() {
    effect(() => {
      const target = this.product();
      if (target) {
        this.selectedType.set('in');
        this.form.reset({
          type: 'in',
          quantity: 1,
          note: '',
        });
        this.quantityPreviewValue.set(1);
      }
    });
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closed.emit();
    }
  }

  protected selectType(type: StockMutationType): void {
    this.selectedType.set(type);
    this.form.controls.type.setValue(type);

    const defaultQty = type === 'adjustment' ? (this.product()?.stock ?? 0) : 1;
    this.form.controls.quantity.setValue(defaultQty);
    this.quantityPreviewValue.set(defaultQty);
  }

  protected onSubmit(targetProduct: Product): void {
    const type = this.selectedType();
    const quantity = Number(this.form.controls.quantity.value);

    if (type !== 'adjustment' && quantity < 1) {
      this.toastService.error('Jumlah stok masuk atau keluar minimal 1.');
      return;
    }

    if (quantity < 0 || Number.isNaN(quantity)) {
      this.toastService.error('Jumlah stok tidak valid.');
      return;
    }

    if (type === 'out' && quantity > targetProduct.stock) {
      this.toastService.error('Stok keluar tidak boleh melebihi stok saat ini.');
      return;
    }

    this.isSubmitting.set(true);
    this.productService
      .adjustStock(targetProduct.id, {
        type,
        quantity,
        note: this.form.controls.note.value.trim() || null,
      })
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          this.toastService.success('Stok produk berhasil disesuaikan.');
          this.adjusted.emit(response.data.product);
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          const message =
            err instanceof HttpErrorResponse
              ? ((err.error as Partial<ApiResponse> | null)?.message ??
                'Gagal menyesuaikan stok.')
              : 'Gagal menyesuaikan stok.';
          this.toastService.error(message);
        },
      });
  }
}
