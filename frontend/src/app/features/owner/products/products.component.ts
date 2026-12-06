import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  Boxes,
  Image as ImageIcon,
  LucideAngularModule,
  Package,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
} from 'lucide-angular';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { ApiResponse } from '../../../core/models/api-response.model';
import {
  Category,
  Product,
  ProductStatusFilter,
} from '../../../core/models/product.model';
import { CategoryService } from '../../../core/services/category.service';
import { ProductService } from '../../../core/services/product.service';
import { ToastService } from '../../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';
import { CategoryModalComponent } from './category-modal.component';
import { ProductFormDrawerComponent } from './product-form-drawer.component';
import { StockAdjustmentModalComponent } from './stock-adjustment-modal.component';

@Component({
  selector: 'app-owner-products',
  standalone: true,
  imports: [
    FormsModule,
    LucideAngularModule,
    LoadingSpinnerComponent,
    ProductFormDrawerComponent,
    CategoryModalComponent,
    StockAdjustmentModalComponent,
  ],
  template: `
    <div class="mx-auto max-w-7xl space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
            Produk &amp; Stok
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Kelola katalog produk, kategori, harga jual, dan penyesuaian stok toko.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            (click)="categoryModalOpen.set(true)"
            class="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
          >
            <lucide-icon [img]="TagsIcon" [size]="15" [strokeWidth]="1.75" class="text-slate-500" />
            Kelola Kategori
          </button>

          <button
            type="button"
            (click)="openCreateDrawer()"
            class="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98]"
          >
            <lucide-icon [img]="PlusIcon" [size]="16" [strokeWidth]="2" />
            Tambah Produk
          </button>
        </div>
      </div>

      <!-- Filter Bar -->
      <section
        class="rounded-xl border border-[#E2E8F0] bg-white p-4"
        aria-label="Filter Produk"
      >
        <div class="grid grid-cols-1 gap-3 md:grid-cols-12">
          <!-- Search -->
          <div class="relative md:col-span-5">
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
              placeholder="Cari nama produk atau SKU..."
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3.5 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
            />
          </div>

          <!-- Category Dropdown -->
          <div class="md:col-span-4">
            <select
              [ngModel]="selectedCategoryId()"
              (ngModelChange)="onCategoryChange($event)"
              aria-label="Filter kategori"
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] transition-colors focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
            >
              <option value="">Semua Kategori</option>
              @for (category of categories(); track category.id) {
                <option [value]="category.id">
                  {{ category.name }} ({{ category.products_count ?? 0 }})
                </option>
              }
            </select>
          </div>

          <!-- Status Stock Filter -->
          <div class="md:col-span-3">
            <select
              [ngModel]="selectedStatus()"
              (ngModelChange)="onStatusChange($event)"
              aria-label="Filter status stok"
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] transition-colors focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
            >
              <option value="all">Semua Stok</option>
              <option value="low_stock">Stok Menipis (&lt; 5)</option>
              <option value="active">Produk Aktif</option>
            </select>
          </div>
        </div>
      </section>

      <!-- Products Table Card -->
      <section class="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        @if (isLoading()) {
          <!-- Skeleton Loader -->
          <div class="divide-y divide-[#E2E8F0] p-4" aria-label="Memuat daftar produk">
            @for (row of skeletonRows; track row) {
              <div class="flex items-center gap-4 py-3.5">
                <div class="h-11 w-11 shrink-0 animate-pulse rounded-lg bg-slate-200"></div>
                <div class="flex-1 space-y-2">
                  <div class="h-3.5 w-44 animate-pulse rounded bg-slate-200"></div>
                  <div class="h-3 w-24 animate-pulse rounded bg-slate-100"></div>
                </div>
                <div class="hidden h-6 w-24 animate-pulse rounded-full bg-slate-100 sm:block"></div>
                <div class="hidden h-4 w-24 animate-pulse rounded bg-slate-200 md:block"></div>
                <div class="h-6 w-14 animate-pulse rounded-full bg-slate-100"></div>
              </div>
            }
          </div>
        } @else if (products().length === 0) {
          <!-- Empty State -->
          <div class="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div
              class="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] text-slate-400"
            >
              <lucide-icon [img]="PackageIcon" [size]="22" [strokeWidth]="1.5" />
            </div>
            <h2 class="text-sm font-bold text-[#0F172A]">
              {{ hasActiveFilters() ? 'Tidak ada produk yang cocok' : 'Belum ada produk terdaftar' }}
            </h2>
            <p class="mt-1 max-w-sm text-xs text-slate-500">
              {{
                hasActiveFilters()
                  ? 'Coba ubah kata kunci pencarian atau reset filter kategori dan stok.'
                  : 'Tambahkan produk pertama Anda untuk mulai mengelola stok dan transaksi kasir.'
              }}
            </p>
            <div class="mt-4 flex items-center gap-2.5">
              @if (hasActiveFilters()) {
                <button
                  type="button"
                  (click)="resetFilters()"
                  class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
                >
                  Reset Filter
                </button>
              } @else {
                <button
                  type="button"
                  (click)="openCreateDrawer()"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98]"
                >
                  <lucide-icon [img]="PlusIcon" [size]="14" [strokeWidth]="2" />
                  Tambah Produk
                </button>
              }
            </div>
          </div>
        } @else {
          <div class="thin-scrollbar overflow-x-auto">
            <table class="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" class="px-5 py-3.5">Produk</th>
                  <th scope="col" class="px-4 py-3.5">Kategori</th>
                  <th scope="col" class="px-4 py-3.5">Harga Modal / Jual</th>
                  <th scope="col" class="px-4 py-3.5">Stok</th>
                  <th scope="col" class="px-4 py-3.5">Status</th>
                  <th scope="col" class="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E2E8F0] bg-white">
                @for (product of products(); track product.id) {
                  <tr class="transition-colors hover:bg-slate-50/70">
                    <!-- Thumbnail + Name & SKU -->
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-3.5">
                        @if (product.image_url) {
                          <img
                            [src]="product.image_url"
                            [alt]="product.name"
                            class="h-11 w-11 shrink-0 rounded-lg border border-[#E2E8F0] bg-white object-cover"
                          />
                        } @else {
                          <div
                            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-slate-400"
                          >
                            <lucide-icon [img]="ImageIcon" [size]="18" [strokeWidth]="1.5" />
                          </div>
                        }

                        <div class="min-w-0">
                          <p class="truncate font-semibold text-[#0F172A]">{{ product.name }}</p>
                          <p class="font-mono text-xs text-slate-500">{{ product.sku }}</p>
                        </div>
                      </div>
                    </td>

                    <!-- Category Pill -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span
                        class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {{ product.category?.name ?? 'Tanpa Kategori' }}
                      </span>
                    </td>

                    <!-- Cost & Price -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <p class="tabular-nums font-semibold text-[#0F172A]">
                        {{ formatRupiah(product.price) }}
                      </p>
                      <p class="tabular-nums text-xs text-slate-500">
                        Modal: {{ formatRupiah(product.cost_price) }}
                      </p>
                    </td>

                    <!-- Stock -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      @if (product.stock < 5) {
                        <span
                          class="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20"
                        >
                          <span class="h-1.5 w-1.5 rounded-full bg-rose-600"></span>
                          {{ product.stock }} pcs
                        </span>
                      } @else {
                        <span
                          class="tabular-nums inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                        >
                          {{ product.stock }} pcs
                        </span>
                      }
                    </td>

                    <!-- Active Status -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      @if (product.is_active) {
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                        >
                          <span class="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                          Aktif
                        </span>
                      } @else {
                        <span
                          class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                        >
                          Nonaktif
                        </span>
                      }
                    </td>

                    <!-- Icon Actions with Tooltips -->
                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          (click)="openStockModal(product)"
                          title="Sesuaikan Stok"
                          aria-label="Sesuaikan Stok"
                          class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 transition-all duration-150 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 active:scale-[0.98]"
                        >
                          <lucide-icon [img]="BoxesIcon" [size]="15" [strokeWidth]="1.75" />
                        </button>
                        <button
                          type="button"
                          (click)="openEditDrawer(product)"
                          title="Edit Produk"
                          aria-label="Edit Produk"
                          class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 transition-all duration-150 hover:border-slate-300 hover:bg-slate-100 hover:text-[#0F172A] active:scale-[0.98]"
                        >
                          <lucide-icon [img]="PencilIcon" [size]="15" [strokeWidth]="1.75" />
                        </button>
                        <button
                          type="button"
                          (click)="confirmDeleteProduct.set(product)"
                          title="Hapus Produk"
                          aria-label="Hapus Produk"
                          class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-500 transition-all duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98]"
                        >
                          <lucide-icon [img]="Trash2Icon" [size]="15" [strokeWidth]="1.75" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>

    <!-- Product Add / Edit Slide-over Drawer -->
    <app-product-form-drawer
      [open]="drawerOpen()"
      [product]="editingProduct()"
      [categories]="categories()"
      (closed)="closeDrawer()"
      (saved)="onProductSaved()"
    />

    <!-- Category Management Modal -->
    <app-category-modal
      [open]="categoryModalOpen()"
      [categories]="categories()"
      (closed)="categoryModalOpen.set(false)"
      (changed)="onCategoriesChanged()"
    />

    <!-- Stock Adjustment Modal -->
    <app-stock-adjustment-modal
      [product]="stockProduct()"
      (closed)="stockProduct.set(null)"
      (adjusted)="onStockAdjusted($event)"
    />

    <!-- Delete Confirmation Modal -->
    @if (confirmDeleteProduct(); as target) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        (click)="onDeleteBackdropClick($event)"
      >
        <div
          class="animate-scale-in w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6"
          role="dialog"
          aria-modal="true"
        >
          <h3 class="text-base font-bold text-[#0F172A]">Hapus Produk?</h3>
          <p class="mt-2 text-xs leading-relaxed text-slate-500">
            Produk <span class="font-semibold text-[#0F172A]">{{ target.name }}</span> akan dihapus.
            Jika sudah memiliki riwayat transaksi atau mutasi stok, produk otomatis dinonaktifkan.
          </p>

          <div class="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              (click)="confirmDeleteProduct.set(null)"
              class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
            >
              Batal
            </button>
            <button
              type="button"
              (click)="executeDelete(target)"
              [disabled]="isDeleting()"
              class="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-rose-700 active:scale-[0.98] disabled:opacity-55"
            >
              @if (isDeleting()) {
                <app-loading-spinner size="sm" label="Memproses..." />
              } @else {
                <span>Ya, Lanjutkan</span>
              }
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ProductsComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly TagsIcon = Tags;
  protected readonly PlusIcon = Plus;
  protected readonly SearchIcon = Search;
  protected readonly PackageIcon = Package;
  protected readonly ImageIcon = ImageIcon;
  protected readonly BoxesIcon = Boxes;
  protected readonly PencilIcon = Pencil;
  protected readonly Trash2Icon = Trash2;

  private readonly searchSubject = new Subject<string>();

  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  protected readonly products = signal<Product[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly isLoading = signal(true);

  protected readonly searchQuery = signal('');
  protected readonly selectedCategoryId = signal<number | ''>('');
  protected readonly selectedStatus = signal<ProductStatusFilter>('all');

  protected readonly drawerOpen = signal(false);
  protected readonly editingProduct = signal<Product | null>(null);
  protected readonly categoryModalOpen = signal(false);
  protected readonly stockProduct = signal<Product | null>(null);
  protected readonly confirmDeleteProduct = signal<Product | null>(null);
  protected readonly isDeleting = signal(false);

  protected readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim() !== '' ||
      this.selectedCategoryId() !== '' ||
      this.selectedStatus() !== 'all',
  );

  constructor() {
    this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        this.searchQuery.set(query);
        this.loadProducts();
      });
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadProducts();
  }

  protected onSearchChange(value: string): void {
    this.searchSubject.next(value);
  }

  protected onCategoryChange(value: string): void {
    this.selectedCategoryId.set(value === '' ? '' : Number(value));
    this.loadProducts();
  }

  protected onStatusChange(value: ProductStatusFilter): void {
    this.selectedStatus.set(value);
    this.loadProducts();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedCategoryId.set('');
    this.selectedStatus.set('all');
    this.loadProducts();
  }

  protected openCreateDrawer(): void {
    this.editingProduct.set(null);
    this.drawerOpen.set(true);
  }

  protected openEditDrawer(product: Product): void {
    this.editingProduct.set(product);
    this.drawerOpen.set(true);
  }

  protected closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editingProduct.set(null);
  }

  protected openStockModal(product: Product): void {
    this.stockProduct.set(product);
  }

  protected onProductSaved(): void {
    this.closeDrawer();
    this.loadProducts();
    this.loadCategories();
  }

  protected onCategoriesChanged(): void {
    this.loadCategories();
    this.loadProducts();
  }

  protected onStockAdjusted(updatedProduct: Product): void {
    this.stockProduct.set(null);
    this.products.update((items) =>
      items.map((item) => (item.id === updatedProduct.id ? updatedProduct : item)),
    );
  }

  protected onDeleteBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.confirmDeleteProduct.set(null);
    }
  }

  protected executeDelete(product: Product): void {
    if (this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    this.productService.deleteProduct(product.id).subscribe({
      next: (response) => {
        this.isDeleting.set(false);
        this.confirmDeleteProduct.set(null);
        this.toastService.success(
          response.data
            ? 'Produk memiliki riwayat dan telah dinonaktifkan.'
            : 'Produk berhasil dihapus.',
        );
        this.loadProducts();
        this.loadCategories();
      },
      error: (err: unknown) => {
        this.isDeleting.set(false);
        const message =
          err instanceof HttpErrorResponse
            ? ((err.error as Partial<ApiResponse> | null)?.message ?? 'Gagal menghapus produk.')
            : 'Gagal menghapus produk.';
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

  private loadCategories(): void {
    this.categoryService.getCategories().subscribe({
      next: (response) => {
        this.categories.set(response.data ?? []);
      },
      error: () => {
        this.toastService.error('Gagal memuat daftar kategori.');
      },
    });
  }

  private loadProducts(): void {
    this.isLoading.set(true);
    this.productService
      .getProducts({
        search: this.searchQuery(),
        category_id: this.selectedCategoryId(),
        status: this.selectedStatus(),
      })
      .subscribe({
        next: (response) => {
          this.products.set(response.data ?? []);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.toastService.error('Gagal memuat daftar produk.');
        },
      });
  }
}
