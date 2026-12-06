import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { Category, Product } from '../../core/models/product.model';
import { Transaction } from '../../core/models/transaction.model';
import { CartService } from '../../core/services/cart.service';
import { CategoryService } from '../../core/services/category.service';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { ReceiptPrintComponent } from '../../shared/components/receipt-print/receipt-print.component';
import { PaymentModalComponent } from './payment-modal.component';

@Component({
  selector: 'app-pos',
  standalone: true,
  imports: [FormsModule, PaymentModalComponent, ReceiptPrintComponent],
  template: `
    <!-- Split-Screen ~68% Katalog / ~32% Keranjang -->
    <div class="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[68fr_32fr] print:hidden">
      <!-- Panel Kiri (~68%): Katalog Produk -->
      <section
        class="flex min-w-0 flex-col rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
        aria-label="Katalog Produk"
      >
        <!-- Top Search Bar -->
        <div class="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 class="text-base font-bold text-[#0F172A]">Katalog Kasir</h1>
            <p class="text-xs text-slate-500">
              Klik produk untuk menambahkan ke keranjang &middot; Tekan
              <kbd
                class="rounded border border-[#E2E8F0] bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600"
              >
                /
              </kbd>
              untuk cari cepat
            </p>
          </div>

          <div class="relative w-full sm:w-72">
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
              #searchInput
              type="search"
              [ngModel]="searchQuery()"
              (ngModelChange)="onSearchChange($event)"
              placeholder="Cari nama atau SKU produk..."
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3.5 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
            />
          </div>
        </div>

        <!-- Horizontal Scrollable Category Pills -->
        <div class="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1.5" role="tablist" aria-label="Filter kategori produk">
          <button
            type="button"
            (click)="selectCategory(null)"
            class="shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors"
            [class.border-[#0F172A]]="selectedCategoryId() === null"
            [class.bg-[#0F172A]]="selectedCategoryId() === null"
            [class.text-white]="selectedCategoryId() === null"
            [class.border-[#E2E8F0]]="selectedCategoryId() !== null"
            [class.bg-white]="selectedCategoryId() !== null"
            [class.text-slate-700]="selectedCategoryId() !== null"
          >
            Semua
          </button>

          @for (category of categories(); track category.id) {
            <button
              type="button"
              (click)="selectCategory(category.id)"
              class="shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors"
              [class.border-[#0F172A]]="selectedCategoryId() === category.id"
              [class.bg-[#0F172A]]="selectedCategoryId() === category.id"
              [class.text-white]="selectedCategoryId() === category.id"
              [class.border-[#E2E8F0]]="selectedCategoryId() !== category.id"
              [class.bg-white]="selectedCategoryId() !== category.id"
              [class.text-slate-700]="selectedCategoryId() !== category.id"
            >
              {{ category.name }}
            </button>
          }
        </div>

        <!-- Product Grid -->
        @if (isLoadingProducts()) {
          <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            @for (skeleton of skeletonCards; track skeleton) {
              <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div class="aspect-square w-full animate-pulse rounded-lg bg-slate-200"></div>
                <div class="mt-3 h-3.5 w-3/4 animate-pulse rounded bg-slate-200"></div>
                <div class="mt-2 h-4 w-1/2 animate-pulse rounded bg-slate-200"></div>
              </div>
            }
          </div>
        } @else if (filteredProducts().length === 0) {
          <div
            class="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-6 py-14 text-center"
          >
            <p class="text-sm font-bold text-[#0F172A]">Produk tidak ditemukan</p>
            <p class="mt-1 text-xs text-slate-500">
              Ubah kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        } @else {
          <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            @for (product of filteredProducts(); track product.id) {
              @let outOfStock = product.stock <= 0;
              @let inCartQty = cartService.getItemQuantity(product.id);
              <button
                type="button"
                [disabled]="outOfStock"
                (click)="onProductClick(product)"
                class="group relative flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-3 text-left transition-colors"
                [class.cursor-pointer]="!outOfStock"
                [class.hover:border-[#059669]]="!outOfStock"
                [class.border-[#059669]]="inCartQty > 0 && !outOfStock"
                [class.opacity-55]="outOfStock"
                [class.cursor-not-allowed]="outOfStock"
              >
                <!-- 1:1 Image Container -->
                <div
                  class="relative aspect-square w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
                >
                  @if (product.image_url) {
                    <img
                      [src]="product.image_url"
                      [alt]="product.name"
                      class="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  } @else {
                    <div class="flex h-full w-full items-center justify-center text-slate-300">
                      <svg class="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.3">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Z"
                        />
                      </svg>
                    </div>
                  }

                  @if (outOfStock) {
                    <span
                      class="absolute top-2 right-2 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white"
                    >
                      Habis
                    </span>
                  } @else if (inCartQty > 0) {
                    <span
                      class="tabular-nums absolute top-2 right-2 rounded-md bg-[#059669] px-2 py-0.5 text-[10px] font-bold text-white"
                    >
                      {{ inCartQty }} di keranjang
                    </span>
                  }
                </div>

                <!-- Product Info -->
                <div class="mt-2.5 flex flex-1 flex-col justify-between">
                  <div>
                    <p class="font-mono text-[10px] text-slate-400">{{ product.sku }}</p>
                    <p class="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug text-[#0F172A] sm:text-sm">
                      {{ product.name }}
                    </p>
                  </div>

                  <div class="mt-2.5 flex items-center justify-between gap-2 pt-1">
                    <span class="tabular-nums text-sm font-bold text-[#059669]">
                      {{ formatRupiah(product.price) }}
                    </span>
                    <span
                      class="tabular-nums text-[11px] font-medium"
                      [class.text-red-600]="product.stock > 0 && product.stock < 5"
                      [class.text-slate-400]="product.stock >= 5 || product.stock === 0"
                    >
                      Stok {{ product.stock }}
                    </span>
                  </div>
                </div>
              </button>
            }
          </div>
        }
      </section>

      <!-- Panel Kanan (~32%): Sticky Keranjang Belanja -->
      <aside
        class="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 lg:sticky lg:top-[4.5rem] lg:h-[calc(100vh-5.75rem)]"
        aria-label="Keranjang Belanja"
      >
        <!-- Cart Header -->
        <div class="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
          <div>
            <h2 class="text-base font-bold text-[#0F172A]">Keranjang</h2>
            <p class="text-xs text-slate-500">Daftar belanja pelanggan</p>
          </div>
          <div class="flex items-center gap-2">
            @if (cartService.items().length > 0) {
              <button
                type="button"
                (click)="cartService.clear()"
                class="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
              >
                Kosongkan
              </button>
            }
            <span
              class="tabular-nums rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              {{ cartService.totalItems() }} Item
            </span>
          </div>
        </div>

        <!-- Cart Items Scroll Area -->
        <div class="my-3 flex-1 overflow-y-auto pr-1">
          @if (cartService.items().length === 0) {
            <div
              class="flex h-full min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center"
            >
              <p class="text-sm font-semibold text-slate-600">Keranjang Masih Kosong</p>
              <p class="mt-1 text-xs text-slate-400">
                Pilih produk di panel kiri untuk memulai transaksi.
              </p>
            </div>
          } @else {
            <ul class="space-y-2.5">
              @for (item of cartService.items(); track item.product.id) {
                <li
                  class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                >
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0 flex-1">
                      <p class="truncate text-xs font-semibold text-[#0F172A] sm:text-sm">
                        {{ item.product.name }}
                      </p>
                      <p class="tabular-nums text-xs text-slate-500">
                        {{ formatRupiah(item.product.price) }} &middot; Maks {{ item.product.stock }}
                      </p>
                    </div>
                    <button
                      type="button"
                      (click)="cartService.removeItem(item.product.id)"
                      class="rounded-lg p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                      aria-label="Hapus item dari keranjang"
                    >
                      <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path
                          fill-rule="evenodd"
                          d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z"
                          clip-rule="evenodd"
                        />
                      </svg>
                    </button>
                  </div>

                  <div class="mt-2.5 flex items-center justify-between">
                    <div class="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white">
                      <button
                        type="button"
                        (click)="cartService.decrementItem(item.product.id)"
                        class="flex h-8 w-8 items-center justify-center text-sm font-bold text-slate-600 transition-colors hover:bg-slate-50"
                        aria-label="Kurangi jumlah"
                      >
                        -
                      </button>
                      <span
                        class="tabular-nums min-w-[2.25rem] text-center text-xs font-bold text-[#0F172A]"
                      >
                        {{ item.quantity }}
                      </span>
                      <button
                        type="button"
                        (click)="onIncrementCartItem(item.product.id)"
                        class="flex h-8 w-8 items-center justify-center text-sm font-bold text-slate-600 transition-colors hover:bg-slate-50"
                        aria-label="Tambah jumlah"
                      >
                        +
                      </button>
                    </div>

                    <span class="tabular-nums text-sm font-bold text-[#0F172A]">
                      {{ formatRupiah(item.product.price * item.quantity) }}
                    </span>
                  </div>
                </li>
              }
            </ul>
          }
        </div>

        <!-- Cart Bottom Summary & Pay Button -->
        <div class="border-t border-[#E2E8F0] pt-3.5">
          <div class="space-y-2.5 text-sm">
            <div class="flex items-center justify-between gap-3">
              <label for="cart-discount" class="text-xs font-semibold text-slate-600">
                Diskon (Rp)
              </label>
              <input
                id="cart-discount"
                type="number"
                min="0"
                [max]="cartService.subtotal()"
                [ngModel]="cartService.discount()"
                (ngModelChange)="onDiscountChange($event)"
                [disabled]="cartService.items().length === 0"
                class="tabular-nums w-36 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-right text-xs font-semibold text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none disabled:opacity-50"
              />
            </div>

            <div class="flex items-center justify-between text-xs text-slate-500">
              <span>Subtotal</span>
              <span class="tabular-nums font-semibold text-[#0F172A]">
                {{ formatRupiah(cartService.subtotal()) }}
              </span>
            </div>

            <div
              class="flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-base font-extrabold text-[#0F172A]"
            >
              <span>Grand Total</span>
              <span class="tabular-nums text-lg text-[#059669]">
                {{ formatRupiah(cartService.grandTotal()) }}
              </span>
            </div>
          </div>

          <button
            type="button"
            (click)="paymentModalOpen.set(true)"
            [disabled]="cartService.items().length === 0"
            class="mt-4 w-full rounded-xl bg-[#059669] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Bayar Sekarang
          </button>
        </div>
      </aside>
    </div>

    <!-- Payment Modal -->
    <app-payment-modal
      [open]="paymentModalOpen()"
      [items]="cartService.items()"
      [discount]="cartService.discount()"
      [tax]="cartService.tax()"
      [grandTotal]="cartService.grandTotal()"
      (closed)="paymentModalOpen.set(false)"
      (completed)="onTransactionCompleted($event)"
    />

    <!-- Transaction Success & Thermal Receipt Modal -->
    @if (completedTransaction(); as receiptTrx) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px] print:static print:block print:bg-transparent print:p-0"
      >
        <div
          class="flex max-h-[92vh] w-full max-w-md flex-col rounded-2xl border border-[#E2E8F0] bg-white print:max-h-none print:max-w-none print:border-0 print:bg-transparent"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-modal-title"
        >
          <!-- Modal Header (Hidden on Print) -->
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4 print:hidden">
            <div class="flex items-center gap-2.5">
              <span
                class="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-[#059669]"
              >
                <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fill-rule="evenodd"
                    d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                    clip-rule="evenodd"
                  />
                </svg>
              </span>
              <div>
                <h2 id="receipt-modal-title" class="text-sm font-bold text-[#0F172A]">
                  Transaksi Berhasil
                </h2>
                <p class="tabular-nums text-xs text-slate-500">{{ receiptTrx.invoice_number }}</p>
              </div>
            </div>
          </div>

          <!-- Thermal Receipt Preview & Print Area -->
          <div class="flex-1 overflow-y-auto bg-[#F8FAFC] p-5 print:overflow-visible print:bg-transparent print:p-0">
            <app-receipt-print [transaction]="receiptTrx" />
          </div>

          <!-- Modal Footer Actions (Hidden on Print) -->
          <div class="flex items-center gap-2.5 border-t border-[#E2E8F0] px-6 py-4 print:hidden">
            <button
              type="button"
              (click)="onPrintReceipt()"
              class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0 1 10.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0 .229 2.523a1.125 1.125 0 0 1-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0 0 21 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 0 0-1.913-.247M6.34 18H5.25A2.25 2.25 0 0 1 3 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 0 1 1.913-.247m10.5 0a48.536 48.536 0 0 0-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5Zm-3 0h.008v.008H15V10.5Z"
                />
              </svg>
              Cetak Struk
            </button>

            <button
              type="button"
              (click)="onNewTransaction()"
              class="flex-1 rounded-xl bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#047857]"
            >
              Transaksi Baru
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class PosComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly cartService = inject(CartService);

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly searchSubject = new Subject<string>();

  protected readonly skeletonCards = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly categories = signal<Category[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly isLoadingProducts = signal(true);

  protected readonly searchQuery = signal('');
  protected readonly selectedCategoryId = signal<number | null>(null);

  protected readonly paymentModalOpen = signal(false);
  protected readonly completedTransaction = signal<Transaction | null>(null);

  protected readonly filteredProducts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const categoryId = this.selectedCategoryId();

    return this.products().filter((product) => {
      const matchesCategory = categoryId === null || product.category_id === categoryId;
      const matchesSearch =
        query === '' ||
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  });

  constructor() {
    this.searchSubject
      .pipe(debounceTime(150), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        this.searchQuery.set(query);
      });
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadProducts();
  }

  @HostListener('window:keydown', ['$event'])
  protected onWindowKeydown(event: KeyboardEvent): void {
    if (event.key !== '/') {
      return;
    }

    const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
    if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
      return;
    }

    event.preventDefault();
    this.searchInput()?.nativeElement.focus();
  }

  protected onSearchChange(value: string): void {
    this.searchSubject.next(value);
  }

  protected selectCategory(categoryId: number | null): void {
    this.selectedCategoryId.set(categoryId);
  }

  protected onProductClick(product: Product): void {
    const result = this.cartService.addItem(product);
    if (!result.ok && result.reason === 'exceeds_stock') {
      this.toastService.error(`Stok ${product.name} hanya tersisa ${product.stock}.`);
    }
  }

  protected onIncrementCartItem(productId: number): void {
    const result = this.cartService.incrementItem(productId);
    if (!result.ok && result.reason === 'exceeds_stock') {
      const item = this.cartService.items().find((i) => i.product.id === productId);
      const name = item?.product.name ?? 'produk';
      const stock = item?.product.stock ?? 0;
      this.toastService.error(`Stok ${name} hanya tersisa ${stock}.`);
    }
  }

  protected onDiscountChange(value: number): void {
    this.cartService.setDiscount(Number(value));
  }

  protected onTransactionCompleted(transaction: Transaction): void {
    this.paymentModalOpen.set(false);
    this.completedTransaction.set(transaction);
    this.cartService.clear();
    this.loadProducts();
  }

  protected onPrintReceipt(): void {
    window.print();
  }

  protected onNewTransaction(): void {
    this.completedTransaction.set(null);
    this.cartService.clear();
    this.loadProducts();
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
        this.toastService.error('Gagal memuat kategori produk.');
      },
    });
  }

  private loadProducts(): void {
    this.isLoadingProducts.set(true);
    this.productService.getProducts({ status: 'active' }).subscribe({
      next: (response) => {
        this.products.set(response.data ?? []);
        this.isLoadingProducts.set(false);
      },
      error: () => {
        this.isLoadingProducts.set(false);
        this.toastService.error('Gagal memuat katalog produk.');
      },
    });
  }
}
