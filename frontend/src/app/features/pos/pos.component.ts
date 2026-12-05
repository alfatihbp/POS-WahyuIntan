import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-pos',
  standalone: true,
  template: `
    <!-- Split-Screen 70% Katalog / 30% Keranjang -->
    <div class="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[7fr_3fr]">
      <!-- 70% Katalog Produk -->
      <section
        class="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
        aria-label="Katalog Produk"
      >
        <div class="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 class="text-base font-bold text-[#0F172A]">Katalog Produk</h1>
            <p class="text-xs text-slate-500">Pilih produk untuk ditambahkan ke keranjang kasir</p>
          </div>

          <div class="w-full sm:w-64">
            <input
              type="search"
              placeholder="Cari nama produk atau SKU..."
              class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
            />
          </div>
        </div>

        <!-- Category Filter Pills -->
        <div class="mt-4 flex flex-wrap gap-2">
          @for (category of categories; track category) {
            <button
              type="button"
              (click)="selectedCategory.set(category)"
              class="rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors"
              [class.border-[#059669]]="selectedCategory() === category"
              [class.bg-[#059669]]="selectedCategory() === category"
              [class.text-white]="selectedCategory() === category"
              [class.border-[#E2E8F0]]="selectedCategory() !== category"
              [class.bg-white]="selectedCategory() !== category"
              [class.text-slate-600]="selectedCategory() !== category"
            >
              {{ category }}
            </button>
          }
        </div>

        <!-- Placeholder Product Grid -->
        <div class="mt-4 grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          @for (item of placeholderItems; track item.sku) {
            <div
              class="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 transition-colors hover:border-[#059669]/50 hover:bg-white"
            >
              <div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px] font-medium text-slate-400">{{ item.sku }}</span>
                  <span
                    class="tabular-nums rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                  >
                    Stok {{ item.stock }}
                  </span>
                </div>
                <p class="mt-2 line-clamp-2 text-sm font-semibold text-[#0F172A]">
                  {{ item.name }}
                </p>
              </div>

              <div class="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-2.5">
                <span class="tabular-nums text-sm font-bold text-[#059669]">
                  {{ item.priceLabel }}
                </span>
                <span class="text-[11px] font-semibold text-slate-400">Placeholder</span>
              </div>
            </div>
          }
        </div>
      </section>

      <!-- 30% Keranjang Transaksi -->
      <aside
        class="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
        aria-label="Keranjang Belanja"
      >
        <div>
          <div class="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
            <div>
              <h2 class="text-base font-bold text-[#0F172A]">Keranjang</h2>
              <p class="text-xs text-slate-500">Ringkasan pesanan pelanggan</p>
            </div>
            <span
              class="tabular-nums rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600"
            >
              0 Item
            </span>
          </div>

          <div
            class="mt-6 flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center"
          >
            <p class="text-sm font-semibold text-slate-600">Keranjang Masih Kosong</p>
            <p class="mt-1 text-xs text-slate-400">
              Item yang dipilih dari katalog akan tampil di sini.
            </p>
          </div>
        </div>

        <div class="mt-6 border-t border-[#E2E8F0] pt-4">
          <div class="space-y-2 text-sm">
            <div class="flex items-center justify-between text-slate-500">
              <span>Subtotal</span>
              <span class="tabular-nums font-medium text-[#0F172A]">Rp 0</span>
            </div>
            <div class="flex items-center justify-between text-slate-500">
              <span>Diskon</span>
              <span class="tabular-nums font-medium text-[#0F172A]">Rp 0</span>
            </div>
            <div class="flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-base font-bold">
              <span>Grand Total</span>
              <span class="tabular-nums text-[#059669]">Rp 0</span>
            </div>
          </div>

          <button
            type="button"
            disabled
            class="mt-4 w-full rounded-xl bg-[#059669] px-4 py-3 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            Proses Pembayaran
          </button>
        </div>
      </aside>
    </div>
  `,
})
export class PosComponent {
  protected readonly categories = ['Semua', 'Makanan & Snack', 'Minuman', 'Kebutuhan Harian'];
  protected readonly selectedCategory = signal('Semua');

  protected readonly placeholderItems = [
    { sku: 'WI-MKN-001', name: 'Indomie Goreng Original', priceLabel: 'Rp 3.500', stock: 120 },
    { sku: 'WI-MNM-001', name: 'Aqua Air Mineral 600ml', priceLabel: 'Rp 4.000', stock: 96 },
    { sku: 'WI-MNM-002', name: 'Teh Botol Sosro 450ml', priceLabel: 'Rp 6.000', stock: 60 },
    { sku: 'WI-KBH-001', name: 'Minyak Goreng Bimoli 1L', priceLabel: 'Rp 21.000', stock: 40 },
  ];
}
