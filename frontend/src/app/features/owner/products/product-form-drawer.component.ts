import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiResponse } from '../../../core/models/api-response.model';
import { Category, Product, ProductUpsertPayload } from '../../../core/models/product.model';
import { ProductService } from '../../../core/services/product.service';
import { ToastService } from '../../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

@Component({
  selector: 'app-product-form-drawer',
  standalone: true,
  imports: [ReactiveFormsModule, LoadingSpinnerComponent],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
        (click)="onBackdropClick($event)"
      >
        <div
          class="flex h-full w-full max-w-lg flex-col border-l border-[#E2E8F0] bg-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-drawer-title"
        >
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h2 id="product-drawer-title" class="text-base font-bold text-[#0F172A]">
                {{ isEditMode() ? 'Edit Produk' : 'Tambah Produk Baru' }}
              </h2>
              <p class="text-xs text-slate-500">
                {{
                  isEditMode()
                    ? 'Perbarui informasi, harga, atau gambar produk'
                    : 'Lengkapi detail produk untuk ditambahkan ke katalog'
                }}
              </p>
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              class="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tutup form produk"
            >
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
                />
              </svg>
            </button>
          </div>

          <!-- Form Body -->
          <form
            [formGroup]="form"
            (ngSubmit)="onSubmit()"
            class="flex flex-1 flex-col overflow-hidden"
            novalidate
          >
            <div class="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              @if (formError()) {
                <div
                  class="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                  role="alert"
                >
                  {{ formError() }}
                </div>
              }

              <!-- Image Drag & Drop Upload -->
              <div>
                <span class="mb-1.5 block text-xs font-semibold text-slate-700">
                  Foto Produk (Opsional)
                </span>
                <div
                  class="relative flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-4 text-center transition-colors"
                  [class.border-[#059669]]="isDragging()"
                  [class.bg-emerald-50/40]="isDragging()"
                  [class.border-[#E2E8F0]]="!isDragging()"
                  [class.bg-[#F8FAFC]]="!isDragging()"
                  (dragover)="onDragOver($event)"
                  (dragleave)="isDragging.set(false)"
                  (drop)="onDrop($event)"
                  (click)="fileInput.click()"
                >
                  <input
                    #fileInput
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    class="hidden"
                    (change)="onFileSelected($event)"
                  />

                  @if (previewUrl()) {
                    <div class="flex w-full items-center gap-4 text-left">
                      <img
                        [src]="previewUrl()"
                        alt="Preview produk"
                        class="h-16 w-16 shrink-0 rounded-lg border border-[#E2E8F0] bg-white object-cover"
                      />
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-xs font-semibold text-[#0F172A]">
                          {{ selectedFileName() || 'Gambar produk saat ini' }}
                        </p>
                        <p class="mt-0.5 text-[11px] text-slate-500">
                          Klik atau seret gambar baru untuk mengganti (maks 2MB)
                        </p>
                      </div>
                    </div>
                  } @else {
                    <svg
                      class="mb-2 h-7 w-7 text-slate-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      stroke-width="1.5"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
                      />
                    </svg>
                    <p class="text-xs font-semibold text-slate-700">
                      Klik atau seret foto ke area ini
                    </p>
                    <p class="mt-0.5 text-[11px] text-slate-400">
                      JPG, PNG, atau WEBP &middot; Maksimal 2MB
                    </p>
                  }
                </div>
              </div>

              <!-- Name -->
              <div>
                <label for="product-name" class="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nama Produk
                </label>
                <input
                  id="product-name"
                  type="text"
                  formControlName="name"
                  placeholder="Contoh: Teh Botol Sosro 450ml"
                  class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                />
                @if (form.controls.name.invalid && (form.controls.name.dirty || form.controls.name.touched)) {
                  <p class="mt-1 text-xs text-red-600">Nama produk wajib diisi.</p>
                }
              </div>

              <!-- SKU & Category -->
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label for="product-sku" class="mb-1.5 block text-xs font-semibold text-slate-700">
                    SKU / Kode Produk
                  </label>
                  <input
                    id="product-sku"
                    type="text"
                    formControlName="sku"
                    placeholder="Contoh: WI-MNM-004"
                    class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm uppercase text-[#0F172A] placeholder:normal-case placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                  />
                  @if (form.controls.sku.invalid && (form.controls.sku.dirty || form.controls.sku.touched)) {
                    <p class="mt-1 text-xs text-red-600">SKU wajib diisi.</p>
                  }
                </div>

                <div>
                  <label
                    for="product-category"
                    class="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Kategori
                  </label>
                  <select
                    id="product-category"
                    formControlName="category_id"
                    class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                  >
                    <option [ngValue]="0" disabled>Pilih kategori</option>
                    @for (cat of categories(); track cat.id) {
                      <option [ngValue]="cat.id">{{ cat.name }}</option>
                    }
                  </select>
                  @if (
                    form.controls.category_id.invalid &&
                    (form.controls.category_id.dirty || form.controls.category_id.touched)
                  ) {
                    <p class="mt-1 text-xs text-red-600">Kategori wajib dipilih.</p>
                  }
                </div>
              </div>

              <!-- Cost Price & Selling Price -->
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    for="product-cost-price"
                    class="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Harga Modal (Rp)
                  </label>
                  <input
                    id="product-cost-price"
                    type="number"
                    min="0"
                    formControlName="cost_price"
                    (input)="syncMarginPreview()"
                    class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>

                <div>
                  <label
                    for="product-price"
                    class="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Harga Jual (Rp)
                  </label>
                  <input
                    id="product-price"
                    type="number"
                    min="0"
                    formControlName="price"
                    (input)="syncMarginPreview()"
                    class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>
              </div>

              <!-- Margin Preview -->
              <div class="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                <span class="text-slate-500">Estimasi Margin per Unit</span>
                <span
                  class="tabular-nums font-bold"
                  [class.text-[#059669]]="estimatedMargin() >= 0"
                  [class.text-red-600]="estimatedMargin() < 0"
                >
                  {{ formatRupiah(estimatedMargin()) }}
                </span>
              </div>

              <!-- Stock & Active Toggle -->
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label for="product-stock" class="mb-1.5 block text-xs font-semibold text-slate-700">
                    {{ isEditMode() ? 'Stok Saat Ini' : 'Stok Awal' }}
                  </label>
                  <input
                    id="product-stock"
                    type="number"
                    min="0"
                    formControlName="stock"
                    class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>

                <div class="flex items-end pb-1">
                  <label
                    class="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5"
                  >
                    <span class="text-xs font-semibold text-slate-700">Produk Aktif</span>
                    <input
                      type="checkbox"
                      formControlName="is_active"
                      class="h-4 w-4 rounded border-slate-300 text-[#059669] focus:ring-[#059669]"
                    />
                  </label>
                </div>
              </div>
            </div>

            <!-- Footer -->
            <div class="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] px-6 py-4">
              <button
                type="button"
                (click)="closed.emit()"
                class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                [disabled]="isSubmitting()"
                class="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-55"
              >
                @if (isSubmitting()) {
                  <app-loading-spinner size="sm" label="Menyimpan..." />
                } @else {
                  <span>{{ isEditMode() ? 'Simpan Perubahan' : 'Simpan Produk' }}</span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class ProductFormDrawerComponent {
  private readonly fb = inject(FormBuilder);
  private readonly productService = inject(ProductService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input<boolean>(false);
  readonly product = input<Product | null>(null);
  readonly categories = input<Category[]>([]);

  readonly closed = output<void>();
  readonly saved = output<Product>();

  protected readonly isSubmitting = signal(false);
  protected readonly isDragging = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly selectedFileName = signal<string | null>(null);
  protected readonly marginPreviewPrice = signal(0);
  protected readonly marginPreviewCost = signal(0);

  private selectedFile: File | null = null;
  private objectUrlToRevoke: string | null = null;

  protected readonly isEditMode = computed(() => this.product() !== null);
  protected readonly estimatedMargin = computed(
    () => this.marginPreviewPrice() - this.marginPreviewCost(),
  );

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    sku: ['', [Validators.required, Validators.maxLength(100)]],
    category_id: [0, [Validators.required, Validators.min(1)]],
    cost_price: [0, [Validators.required, Validators.min(0)]],
    price: [0, [Validators.required, Validators.min(0)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    is_active: [true],
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.revokeObjectUrl());

    effect(() => {
      const isOpen = this.open();
      const target = this.product();

      if (!isOpen) {
        return;
      }

      this.formError.set(null);
      this.selectedFile = null;
      this.selectedFileName.set(null);
      this.revokeObjectUrl();

      if (target) {
        this.form.reset({
          name: target.name,
          sku: target.sku,
          category_id: target.category_id,
          cost_price: target.cost_price,
          price: target.price,
          stock: target.stock,
          is_active: target.is_active,
        });
        this.previewUrl.set(target.image_url);
      } else {
        const defaultCategoryId = this.categories()[0]?.id ?? 0;
        this.form.reset({
          name: '',
          sku: '',
          category_id: defaultCategoryId,
          cost_price: 0,
          price: 0,
          stock: 0,
          is_active: true,
        });
        this.previewUrl.set(null);
      }

      this.syncMarginPreview();
    });
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closed.emit();
    }
  }

  protected syncMarginPreview(): void {
    this.marginPreviewPrice.set(Number(this.form.controls.price.value || 0));
    this.marginPreviewCost.set(Number(this.form.controls.cost_price.value || 0));
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.handleFile(file);
    }
  }

  protected onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (file) {
      this.handleFile(file);
    }
    inputEl.value = '';
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.formError.set(null);
    this.isSubmitting.set(true);

    const raw = this.form.getRawValue();
    const payload: ProductUpsertPayload = {
      category_id: Number(raw.category_id),
      sku: raw.sku.trim().toUpperCase(),
      name: raw.name.trim(),
      price: Number(raw.price),
      cost_price: Number(raw.cost_price),
      stock: Number(raw.stock),
      is_active: raw.is_active,
      image: this.selectedFile,
    };

    const existing = this.product();
    const request$ = existing
      ? this.productService.updateProduct(existing.id, payload)
      : this.productService.createProduct(payload);

    request$.subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        this.toastService.success(
          existing ? 'Produk berhasil diperbarui.' : 'Produk baru berhasil ditambahkan.',
        );
        this.saved.emit(response.data);
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        const message = this.extractErrorMessage(err, 'Gagal menyimpan data produk.');
        this.formError.set(message);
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

  private handleFile(file: File): void {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      this.toastService.error('Format gambar harus JPG, PNG, atau WEBP.');
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      this.toastService.error('Ukuran gambar maksimal 2MB.');
      return;
    }

    this.selectedFile = file;
    this.selectedFileName.set(file.name);
    this.revokeObjectUrl();

    this.objectUrlToRevoke = URL.createObjectURL(file);
    this.previewUrl.set(this.objectUrlToRevoke);
  }

  private revokeObjectUrl(): void {
    if (this.objectUrlToRevoke) {
      URL.revokeObjectURL(this.objectUrlToRevoke);
      this.objectUrlToRevoke = null;
    }
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as Partial<ApiResponse<Record<string, string[]>>> | null;
      if (body?.data && typeof body.data === 'object') {
        const firstFieldErrors = Object.values(body.data)[0];
        if (Array.isArray(firstFieldErrors) && firstFieldErrors[0]) {
          return firstFieldErrors[0];
        }
      }
      if (body?.message) {
        return body.message;
      }
    }
    return fallback;
  }
}
