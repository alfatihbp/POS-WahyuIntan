import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  template: `
    <div class="mx-auto max-w-7xl space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
            Dashboard Owner
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Ringkasan performa toko Wahyu Intan untuk {{ userName() }}.
          </p>
        </div>

        <span
          class="inline-flex w-fit items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-slate-600"
        >
          <span class="h-2 w-2 rounded-full bg-[#059669]"></span>
          Fondasi Frontend Siap
        </span>
      </div>

      <!-- Bento Grid: Top KPI Cards -->
      <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan Metrik">
        <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Omzet Hari Ini
          </p>
          <p class="tabular-nums mt-3 text-2xl font-bold text-[#0F172A]">Rp 0</p>
          <p class="mt-2 text-xs text-slate-400">Menunggu integrasi modul transaksi</p>
        </div>

        <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Transaksi
          </p>
          <p class="tabular-nums mt-3 text-2xl font-bold text-[#0F172A]">0</p>
          <p class="mt-2 text-xs text-slate-400">Transaksi selesai hari ini</p>
        </div>

        <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Estimasi Laba Kotor
          </p>
          <p class="tabular-nums mt-3 text-2xl font-bold text-[#059669]">Rp 0</p>
          <p class="mt-2 text-xs text-slate-400">Selisih harga jual dan harga modal</p>
        </div>

        <div class="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Stok Menipis
          </p>
          <p class="tabular-nums mt-3 text-2xl font-bold text-[#0F172A]">0 Item</p>
          <p class="mt-2 text-xs text-slate-400">Monitoring inventori otomatis</p>
        </div>
      </section>

      <!-- Bento Grid: Main Content Row -->
      <section class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div class="rounded-2xl border border-[#E2E8F0] bg-white p-6 lg:col-span-8">
          <div class="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
            <div>
              <h2 class="text-base font-bold text-[#0F172A]">Grafik Penjualan 7 Hari Terakhir</h2>
              <p class="mt-0.5 text-xs text-slate-500">Placeholder area visualisasi omzet harian</p>
            </div>
            <span
              class="rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600"
            >
              7 Hari
            </span>
          </div>

          <div
            class="mt-5 flex h-64 items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center"
          >
            <div>
              <p class="text-sm font-semibold text-slate-600">Area Grafik Penjualan</p>
              <p class="mt-1 text-xs text-slate-400">
                Data penjualan akan ditampilkan di sini setelah modul laporan aktif.
              </p>
            </div>
          </div>
        </div>

        <div class="rounded-2xl border border-[#E2E8F0] bg-white p-6 lg:col-span-4">
          <div class="border-b border-[#E2E8F0] pb-4">
            <h2 class="text-base font-bold text-[#0F172A]">Aktivitas Terbaru</h2>
            <p class="mt-0.5 text-xs text-slate-500">Log transaksi & mutasi stok</p>
          </div>

          <div class="mt-5 space-y-3">
            <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-[#0F172A]">Sistem Autentikasi</span>
                <span class="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                  Aktif
                </span>
              </div>
              <p class="mt-1 text-xs text-slate-500">
                Sanctum token & role guard owner aktif.
              </p>
            </div>

            <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p class="text-xs font-semibold text-[#0F172A]">Riwayat Transaksi</p>
              <p class="mt-1 text-xs text-slate-500">
                Belum ada transaksi tercatat pada sesi ini.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class DashboardComponent {
  private readonly authService = inject(AuthService);

  protected readonly userName = computed(() => this.authService.currentUser()?.name ?? 'Owner');
}
