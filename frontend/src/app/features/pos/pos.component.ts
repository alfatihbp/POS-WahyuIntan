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
import {
  Check,
  Clock,
  Image as ImageIcon,
  LucideAngularModule,
  Minus,
  PauseCircle,
  Play,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-angular';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { Category, Product } from '../../core/models/product.model';
import { Transaction } from '../../core/models/transaction.model';
import { CartService, HeldOrder } from '../../core/services/cart.service';
import { CategoryService } from '../../core/services/category.service';
import { ProductService } from '../../core/services/product.service';
import { SettingService } from '../../core/services/setting.service';
import { ShiftService } from '../../core/services/shift.service';
import { ToastService } from '../../core/services/toast.service';
import { ReceiptPrintComponent } from '../../shared/components/receipt-print/receipt-print.component';
import { PaymentModalComponent } from './payment-modal.component';
import { ShiftModalsComponent } from './shift-modals.component';

@Component({
  selector: 'app-pos',
  standalone: true,
  imports: [
    FormsModule,
    LucideAngularModule,
    PaymentModalComponent,
    ReceiptPrintComponent,
    ShiftModalsComponent,
  ],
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
            <h1 class="text-base font-bold tracking-tight text-[#0F172A]">Katalog Kasir</h1>
            <p class="mt-0.5 text-xs text-slate-500">
              Pilih produk untuk masuk ke keranjang belanja
            </p>
          </div>

          <div class="relative w-full sm:w-80">
            <lucide-icon
              [img]="SearchIcon"
              [size]="16"
              [strokeWidth]="1.75"
              class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              #searchInput
              type="search"
              [ngModel]="searchQuery()"
              (ngModelChange)="onSearchChange($event)"
              placeholder="Cari nama atau SKU produk..."
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-10 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
            />
            <kbd
              class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400"
              title="Tekan / untuk cari cepat"
            >
              /
            </kbd>
          </div>
        </div>

        <!-- Horizontal Scrollable Category Pills -->
        <div
          class="thin-scrollbar mt-3.5 flex items-center gap-2 overflow-x-auto pb-1.5"
          role="tablist"
          aria-label="Filter kategori produk"
        >
          <button
            type="button"
            (click)="selectCategory(null)"
            class="shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98]"
            [class.border-[#0F172A]]="selectedCategoryId() === null"
            [class.bg-[#0F172A]]="selectedCategoryId() === null"
            [class.text-white]="selectedCategoryId() === null"
            [class.border-[#E2E8F0]]="selectedCategoryId() !== null"
            [class.bg-white]="selectedCategoryId() !== null"
            [class.text-slate-700]="selectedCategoryId() !== null"
            [class.hover:bg-slate-50]="selectedCategoryId() !== null"
          >
            Semua
          </button>

          @for (category of categories(); track category.id) {
            <button
              type="button"
              (click)="selectCategory(category.id)"
              class="shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98]"
              [class.border-[#0F172A]]="selectedCategoryId() === category.id"
              [class.bg-[#0F172A]]="selectedCategoryId() === category.id"
              [class.text-white]="selectedCategoryId() === category.id"
              [class.border-[#E2E8F0]]="selectedCategoryId() !== category.id"
              [class.bg-white]="selectedCategoryId() !== category.id"
              [class.text-slate-700]="selectedCategoryId() !== category.id"
              [class.hover:bg-slate-50]="selectedCategoryId() !== category.id"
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
            <div
              class="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-slate-400"
            >
              <lucide-icon [img]="SearchIcon" [size]="20" [strokeWidth]="1.75" />
            </div>
            <p class="text-sm font-bold text-[#0F172A]">Produk tidak ditemukan</p>
            <p class="mt-1 text-xs text-slate-500">
              Ubah kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        } @else {
          <div class="thin-scrollbar mt-4 grid grid-cols-2 gap-3 overflow-y-auto pr-0.5 sm:grid-cols-3 xl:grid-cols-4">
            @for (product of filteredProducts(); track product.id) {
              @let outOfStock = product.stock <= 0;
              @let inCartQty = cartService.getItemQuantity(product.id);
              <button
                type="button"
                [disabled]="outOfStock"
                (click)="onProductClick(product)"
                class="group relative flex flex-col rounded-xl border bg-white p-3 text-left transition-all duration-150"
                [class.cursor-pointer]="!outOfStock"
                [class.active:scale-[0.98]]="!outOfStock"
                [class.hover:border-slate-300]="!outOfStock && inCartQty === 0"
                [class.border-[#E2E8F0]]="inCartQty === 0 || outOfStock"
                [class.border-emerald-600/80]="inCartQty > 0 && !outOfStock"
                [class.ring-2]="inCartQty > 0 && !outOfStock"
                [class.ring-emerald-600/80]="inCartQty > 0 && !outOfStock"
                [class.opacity-50]="outOfStock"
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
                      <lucide-icon [img]="ImageIcon" [size]="32" [strokeWidth]="1.5" />
                    </div>
                  }

                  @if (outOfStock) {
                    <span
                      class="absolute top-2 right-2 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20"
                    >
                      Habis
                    </span>
                  } @else if (inCartQty > 0) {
                    <span
                      class="tabular-nums absolute top-2 right-2 inline-flex items-center rounded-full bg-[#059669] px-2 py-0.5 text-[11px] font-bold text-white"
                    >
                      {{ inCartQty }}x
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
                      class="tabular-nums rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      [class.bg-rose-50]="product.stock > 0 && product.stock < 5"
                      [class.text-rose-700]="product.stock > 0 && product.stock < 5"
                      [class.ring-1]="product.stock > 0 && product.stock < 5"
                      [class.ring-inset]="product.stock > 0 && product.stock < 5"
                      [class.ring-rose-600/20]="product.stock > 0 && product.stock < 5"
                      [class.bg-slate-100]="product.stock >= 5 || product.stock === 0"
                      [class.text-slate-600]="product.stock >= 5 || product.stock === 0"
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
            <h2 class="text-base font-bold tracking-tight text-[#0F172A]">Keranjang</h2>
            <p class="text-xs text-slate-500">Daftar belanja pelanggan</p>
          </div>
          <div class="flex items-center gap-2">
            @if (cartService.items().length > 0) {
              <button
                type="button"
                (click)="cartService.clear()"
                class="rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition-all duration-150 hover:bg-rose-50 active:scale-[0.98]"
              >
                Kosongkan
              </button>
            }
            <span
              class="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
            >
              {{ cartService.totalItems() }} Item
            </span>
          </div>
        </div>

        <!-- Cart Items Scroll Area -->
        <div class="thin-scrollbar my-3 flex-1 overflow-y-auto pr-1">
          @if (cartService.items().length === 0) {
            <div
              class="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center"
            >
              <div
                class="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-slate-400"
              >
                <lucide-icon [img]="ShoppingBagIcon" [size]="20" [strokeWidth]="1.5" />
              </div>
              <p class="text-sm font-semibold text-[#0F172A]">Keranjang Masih Kosong</p>
              <p class="mt-1 max-w-[230px] text-xs text-slate-500">
                Ketuk kartu produk di sebelah kiri untuk mulai mencatat pesanan.
              </p>

              <!-- Shortcut Cheatsheet -->
              <div class="mt-5 w-full max-w-[240px] space-y-1.5 border-t border-[#E2E8F0] pt-4 text-left text-[11px] text-slate-500">
                <div class="flex items-center justify-between">
                  <span>Fokus cari produk</span>
                  <kbd class="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">/</kbd>
                </div>
                <div class="flex items-center justify-between">
                  <span>Buka pembayaran</span>
                  <kbd class="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">F2</kbd>
                </div>
                <div class="flex items-center justify-between">
                  <span>Tutup modal / drawer</span>
                  <kbd class="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">Esc</kbd>
                </div>
              </div>
            </div>
          } @else {
            <ul class="space-y-2.5">
              @for (item of cartService.items(); track item.product.id) {
                <li class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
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
                      title="Hapus item"
                      aria-label="Hapus item dari keranjang"
                      class="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98]"
                    >
                      <lucide-icon [img]="Trash2Icon" [size]="14" [strokeWidth]="1.75" />
                    </button>
                  </div>

                  <div class="mt-2.5 flex items-center justify-between">
                    <div class="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-white">
                      <button
                        type="button"
                        (click)="cartService.decrementItem(item.product.id)"
                        class="flex h-8 w-8 items-center justify-center rounded-l-xl text-slate-600 transition-all duration-150 hover:bg-slate-50 active:scale-[0.95]"
                        aria-label="Kurangi jumlah"
                      >
                        <lucide-icon [img]="MinusIcon" [size]="14" [strokeWidth]="1.75" />
                      </button>
                      <span
                        class="tabular-nums min-w-[2.25rem] text-center text-xs font-bold text-[#0F172A]"
                      >
                        {{ item.quantity }}
                      </span>
                      <button
                        type="button"
                        (click)="onIncrementCartItem(item.product.id)"
                        class="flex h-8 w-8 items-center justify-center rounded-r-xl text-slate-600 transition-all duration-150 hover:bg-slate-50 active:scale-[0.95]"
                        aria-label="Tambah jumlah"
                      >
                        <lucide-icon [img]="PlusIcon" [size]="14" [strokeWidth]="1.75" />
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

        <!-- Cart Bottom Summary & Actions -->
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
                class="tabular-nums w-36 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-right text-xs font-semibold text-[#0F172A] transition-colors focus:border-[#059669] focus:bg-white focus:outline-none disabled:opacity-50"
              />
            </div>

            <div class="flex items-center justify-between text-xs text-slate-500">
              <span>Subtotal</span>
              <span class="tabular-nums font-semibold text-[#0F172A]">
                {{ formatRupiah(cartService.subtotal()) }}
              </span>
            </div>

            @if (cartService.taxPercentage() > 0 || cartService.tax() > 0) {
              <div class="flex items-center justify-between text-xs text-slate-500">
                <span>Pajak ({{ cartService.taxPercentage() }}%)</span>
                <span class="tabular-nums font-semibold text-[#0F172A]">
                  {{ formatRupiah(cartService.tax()) }}
                </span>
              </div>
            }

            <div
              class="flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-base font-extrabold text-[#0F172A]"
            >
              <span>Grand Total</span>
              <span class="tabular-nums text-lg text-[#059669]">
                {{ formatRupiah(cartService.grandTotal()) }}
              </span>
            </div>
          </div>

          <div class="mt-4 flex items-center gap-2">
            <button
              type="button"
              (click)="openHoldPrompt()"
              [disabled]="cartService.items().length === 0"
              title="Tahan pesanan sementara"
              class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-3 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <lucide-icon [img]="PauseCircleIcon" [size]="15" [strokeWidth]="1.75" />
              <span>Tahan</span>
            </button>

            <button
              type="button"
              (click)="paymentModalOpen.set(true)"
              [disabled]="cartService.items().length === 0"
              class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Bayar Sekarang</span>
              <kbd
                class="hidden rounded border border-white/30 bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white sm:inline-block"
              >
                F2
              </kbd>
            </button>
          </div>
        </div>
      </aside>
    </div>

    <!-- Hold Order Prompt Modal -->
    @if (holdPromptOpen()) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] print:hidden"
        (click)="onHoldPromptBackdrop($event)"
      >
        <div
          class="animate-scale-in w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hold-modal-title"
        >
          <div class="flex items-center justify-between">
            <h3 id="hold-modal-title" class="text-base font-bold text-[#0F172A]">
              Tahan Pesanan
            </h3>
            <button
              type="button"
              (click)="holdPromptOpen.set(false)"
              class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <lucide-icon [img]="XIcon" [size]="16" [strokeWidth]="1.75" />
            </button>
          </div>
          <p class="mt-1 text-xs text-slate-500">
            Simpan keranjang sementara agar kasir bisa melayani pelanggan lain.
          </p>

          <form (ngSubmit)="confirmHoldOrder()" class="mt-4 space-y-4">
            <div>
              <label for="hold-label" class="mb-1.5 block text-xs font-semibold text-slate-700">
                Label / Catatan (Opsional)
              </label>
              <input
                id="hold-label"
                type="text"
                [(ngModel)]="holdLabelInput"
                name="holdLabelInput"
                placeholder="Contoh: Ibu Ani / Meja 3"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
            </div>

            <div class="flex items-center justify-end gap-2">
              <button
                type="button"
                (click)="holdPromptOpen.set(false)"
                class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
              >
                Batal
              </button>
              <button
                type="submit"
                class="rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98]"
              >
                Simpan Pesanan
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Held Orders Slide-Over Drawer -->
    @if (cartService.heldDrawerOpen()) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px] print:hidden"
        (click)="onHeldDrawerBackdrop($event)"
      >
        <div
          class="animate-slide-in-right flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="held-drawer-title"
        >
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h2 id="held-drawer-title" class="text-base font-bold text-[#0F172A]">
                Pesanan Ditahan ({{ cartService.heldOrdersCount() }})
              </h2>
              <p class="text-xs text-slate-500">Panggil kembali pesanan yang disimpan sementara</p>
            </div>
            <button
              type="button"
              (click)="cartService.closeHeldDrawer()"
              class="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 active:scale-[0.98]"
              aria-label="Tutup daftar pesanan ditahan"
            >
              <lucide-icon [img]="XIcon" [size]="18" [strokeWidth]="1.75" />
            </button>
          </div>

          <div class="thin-scrollbar flex-1 overflow-y-auto p-5">
            @if (cartService.heldOrders().length === 0) {
              <div
                class="flex h-full min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center"
              >
                <div
                  class="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-slate-400"
                >
                  <lucide-icon [img]="PauseCircleIcon" [size]="20" [strokeWidth]="1.5" />
                </div>
                <p class="text-sm font-semibold text-[#0F172A]">Tidak ada pesanan ditahan</p>
                <p class="mt-1 text-xs text-slate-500">
                  Gunakan tombol "Tahan" di keranjang untuk menyimpan transaksi sementara.
                </p>
              </div>
            } @else {
              <ul class="space-y-3">
                @for (order of cartService.heldOrders(); track order.id) {
                  <li class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="text-sm font-bold text-[#0F172A]">{{ order.label }}</p>
                        <p class="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                          <lucide-icon [img]="ClockIcon" [size]="12" [strokeWidth]="1.75" />
                          <span class="tabular-nums">{{ formatHeldTime(order.createdAt) }}</span>
                          <span>&middot;</span>
                          <span class="tabular-nums">{{ order.totalItems }} item</span>
                        </p>
                      </div>
                      <span class="tabular-nums text-sm font-bold text-[#059669]">
                        {{ formatRupiah(order.grandTotal) }}
                      </span>
                    </div>

                    <div class="mt-2.5 space-y-0.5 border-t border-[#E2E8F0] pt-2 text-[11px] text-slate-500">
                      @for (item of order.items.slice(0, 3); track item.product.id) {
                        <p class="truncate">
                          {{ item.quantity }}x {{ item.product.name }}
                        </p>
                      }
                      @if (order.items.length > 3) {
                        <p class="text-slate-400">+{{ order.items.length - 3 }} item lainnya</p>
                      }
                    </div>

                    <div class="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        (click)="onResumeHeldOrder(order)"
                        class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98]"
                      >
                        <lucide-icon [img]="PlayIcon" [size]="13" [strokeWidth]="1.75" />
                        Lanjutkan
                      </button>
                      <button
                        type="button"
                        (click)="onDeleteHeldOrder(order)"
                        title="Hapus pesanan ditahan"
                        aria-label="Hapus pesanan ditahan"
                        class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-400 transition-all duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98]"
                      >
                        <lucide-icon [img]="Trash2Icon" [size]="14" [strokeWidth]="1.75" />
                      </button>
                    </div>
                  </li>
                }
              </ul>
            }
          </div>
        </div>
      </div>
    }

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

    <!-- Shift Open & Close Modals -->
    <app-shift-modals />

    <!-- Transaction Success & Thermal Receipt Modal -->
    @if (completedTransaction(); as receiptTrx) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] print:static print:block print:bg-transparent print:p-0"
      >
        <div
          class="animate-scale-in flex max-h-[92vh] w-full max-w-md flex-col rounded-2xl border border-[#E2E8F0] bg-white print:max-h-none print:max-w-none print:border-0 print:bg-transparent"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-modal-title"
        >
          <!-- Modal Header (Hidden on Print) -->
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4 print:hidden">
            <div class="flex items-center gap-2.5">
              <span
                class="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
              >
                <lucide-icon [img]="CheckIcon" [size]="15" [strokeWidth]="2" />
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
          <div class="thin-scrollbar flex-1 overflow-y-auto bg-[#F8FAFC] p-5 print:overflow-visible print:bg-transparent print:p-0">
            <app-receipt-print [transaction]="receiptTrx" />
          </div>

          <!-- Modal Footer Actions (Hidden on Print) -->
          <div class="flex items-center gap-2.5 border-t border-[#E2E8F0] px-6 py-4 print:hidden">
            <button
              type="button"
              (click)="onPrintReceipt()"
              class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
            >
              <lucide-icon [img]="PrinterIcon" [size]="16" [strokeWidth]="1.75" />
              Cetak Struk
            </button>

            <button
              type="button"
              (click)="onNewTransaction()"
              class="flex-1 rounded-xl bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98]"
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
  private readonly settingService = inject(SettingService);
  private readonly shiftService = inject(ShiftService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly cartService = inject(CartService);

  protected readonly SearchIcon = Search;
  protected readonly ImageIcon = ImageIcon;
  protected readonly ShoppingBagIcon = ShoppingBag;
  protected readonly Trash2Icon = Trash2;
  protected readonly MinusIcon = Minus;
  protected readonly PlusIcon = Plus;
  protected readonly PauseCircleIcon = PauseCircle;
  protected readonly PlayIcon = Play;
  protected readonly ClockIcon = Clock;
  protected readonly XIcon = X;
  protected readonly CheckIcon = Check;
  protected readonly PrinterIcon = Printer;

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly searchSubject = new Subject<string>();

  protected readonly skeletonCards = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly categories = signal<Category[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly isLoadingProducts = signal(true);

  protected readonly searchQuery = signal('');
  protected readonly selectedCategoryId = signal<number | null>(null);

  protected readonly paymentModalOpen = signal(false);
  protected readonly holdPromptOpen = signal(false);
  protected readonly completedTransaction = signal<Transaction | null>(null);
  protected holdLabelInput = '';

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
    this.loadStoreSettings();
    this.loadCurrentShift();
    this.loadCategories();
    this.loadProducts();
  }

  @HostListener('window:keydown', ['$event'])
  protected onWindowKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.paymentModalOpen()) {
        this.paymentModalOpen.set(false);
        return;
      }
      if (this.shiftService.closeModalOpen()) {
        this.shiftService.dismissCloseShiftModal();
        return;
      }
      if (this.holdPromptOpen()) {
        this.holdPromptOpen.set(false);
        return;
      }
      if (this.cartService.heldDrawerOpen()) {
        this.cartService.closeHeldDrawer();
        return;
      }
      if (this.completedTransaction()) {
        this.onNewTransaction();
      }
      return;
    }

    if (event.key === 'F2') {
      if (
        this.shiftService.activeShift() &&
        this.cartService.items().length > 0 &&
        !this.paymentModalOpen() &&
        !this.shiftService.closeModalOpen() &&
        !this.holdPromptOpen() &&
        !this.cartService.heldDrawerOpen() &&
        !this.completedTransaction()
      ) {
        event.preventDefault();
        this.paymentModalOpen.set(true);
      }
      return;
    }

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

  protected openHoldPrompt(): void {
    if (this.cartService.items().length === 0) {
      return;
    }
    this.holdLabelInput = '';
    this.holdPromptOpen.set(true);
  }

  protected confirmHoldOrder(): void {
    const held = this.cartService.holdCurrentOrder(this.holdLabelInput);
    this.holdPromptOpen.set(false);
    this.holdLabelInput = '';

    if (held) {
      this.toastService.info(`Pesanan "${held.label}" disimpan sementara.`);
    }
  }

  protected onResumeHeldOrder(order: HeldOrder): void {
    const hadActiveItems = this.cartService.items().length > 0;
    if (hadActiveItems) {
      this.cartService.holdCurrentOrder('Pesanan Sebelumnya');
    }

    const resumed = this.cartService.resumeHeldOrder(order.id, this.products());
    this.cartService.closeHeldDrawer();

    if (resumed) {
      this.toastService.success(
        hadActiveItems
          ? `Pesanan aktif ditahan otomatis. Melanjutkan "${resumed.label}".`
          : `Melanjutkan pesanan "${resumed.label}".`,
      );
    }
  }

  protected onDeleteHeldOrder(order: HeldOrder): void {
    this.cartService.removeHeldOrder(order.id);
    this.toastService.info(`Pesanan "${order.label}" dihapus.`);
  }

  protected onHoldPromptBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.holdPromptOpen.set(false);
    }
  }

  protected onHeldDrawerBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cartService.closeHeldDrawer();
    }
  }

  protected onTransactionCompleted(transaction: Transaction): void {
    this.paymentModalOpen.set(false);
    this.completedTransaction.set(transaction);
    this.cartService.clear();
    this.loadProducts();
    this.shiftService.fetchCurrentShift().subscribe({ error: () => undefined });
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

  protected formatHeldTime(isoString: string): string {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(isoString));
  }

  private loadStoreSettings(): void {
    this.settingService.loadSettings().subscribe({
      next: (response) => {
        this.cartService.setTaxPercentage(response.data?.tax_percentage ?? 0);
      },
      error: () => undefined,
    });
  }

  private loadCurrentShift(): void {
    this.shiftService.fetchCurrentShift().subscribe({
      error: () => {
        this.toastService.error('Gagal memeriksa status shift kasir.');
      },
    });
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
