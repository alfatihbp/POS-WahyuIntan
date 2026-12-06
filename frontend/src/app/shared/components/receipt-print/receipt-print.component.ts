import { Component, inject, input, OnInit } from '@angular/core';
import { PaymentMethod, Transaction } from '../../../core/models/transaction.model';
import { SettingService } from '../../../core/services/setting.service';

@Component({
  selector: 'app-receipt-print',
  standalone: true,
  template: `
    @if (transaction(); as trx) {
      @let store = settingService.setting();
      <div
        id="thermal-receipt-print-area"
        class="mx-auto w-full max-w-[300px] rounded-xl border border-[#E2E8F0] bg-white p-4 font-mono text-[12px] leading-relaxed text-[#0F172A]"
      >
        <!-- Store Header -->
        <div class="border-b border-dashed border-slate-300 pb-3 text-center">
          @if (store?.logo_url) {
            <img
              [src]="store?.logo_url"
              [alt]="store?.store_name ?? 'Logo Toko'"
              class="mx-auto mb-2 h-11 w-11 rounded-lg object-contain"
            />
          }
          <p class="text-sm font-bold tracking-wide uppercase">
            {{ store?.store_name || 'POS Wahyu Intan' }}
          </p>
          @if (store?.address) {
            <p class="mt-0.5 text-[11px] text-slate-500 print:text-black">
              {{ store?.address }}
            </p>
          }
          @if (store?.phone) {
            <p class="tabular-nums text-[11px] text-slate-500 print:text-black">
              Telp: {{ store?.phone }}
            </p>
          }
        </div>

        <!-- Transaction Metadata -->
        <div class="space-y-0.5 border-b border-dashed border-slate-300 py-2.5 text-[11px]">
          <div class="flex justify-between gap-2">
            <span class="text-slate-500 print:text-black">Invoice</span>
            <span class="tabular-nums font-semibold">{{ trx.invoice_number }}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-500 print:text-black">Tanggal</span>
            <span class="tabular-nums">{{ formatDateTime(trx.created_at) }}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-500 print:text-black">Kasir</span>
            <span class="truncate">{{ trx.user?.name ?? 'Kasir' }}</span>
          </div>
        </div>

        <!-- Line Items -->
        <div class="space-y-2 border-b border-dashed border-slate-300 py-2.5">
          @for (item of trx.items ?? []; track item.id) {
            <div>
              <p class="font-semibold">{{ item.product_name }}</p>
              <div class="flex justify-between gap-2 text-[11px] text-slate-600 print:text-black">
                <span class="tabular-nums">
                  {{ item.quantity }} x {{ formatRupiah(item.price) }}
                </span>
                <span class="tabular-nums font-semibold text-[#0F172A] print:text-black">
                  {{ formatRupiah(item.subtotal) }}
                </span>
              </div>
            </div>
          }
        </div>

        <!-- Totals -->
        <div class="space-y-1 border-b border-dashed border-slate-300 py-2.5 text-[11px]">
          <div class="flex justify-between gap-2">
            <span>Subtotal</span>
            <span class="tabular-nums">{{ formatRupiah(trx.subtotal) }}</span>
          </div>
          @if (trx.discount > 0) {
            <div class="flex justify-between gap-2">
              <span>Diskon</span>
              <span class="tabular-nums">-{{ formatRupiah(trx.discount) }}</span>
            </div>
          }
          @if (trx.tax > 0) {
            <div class="flex justify-between gap-2">
              <span>Pajak</span>
              <span class="tabular-nums">{{ formatRupiah(trx.tax) }}</span>
            </div>
          }
          <div class="flex justify-between gap-2 pt-1 text-[13px] font-bold">
            <span>TOTAL</span>
            <span class="tabular-nums">{{ formatRupiah(trx.grand_total) }}</span>
          </div>
        </div>

        <!-- Payment Details -->
        <div class="space-y-1 border-b border-dashed border-slate-300 py-2.5 text-[11px]">
          <div class="flex justify-between gap-2">
            <span>Metode Bayar</span>
            <span class="font-semibold">{{ formatPaymentMethod(trx.payment_method) }}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span>Dibayar</span>
            <span class="tabular-nums">{{ formatRupiah(trx.amount_paid) }}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span>Kembalian</span>
            <span class="tabular-nums font-semibold">{{ formatRupiah(trx.change_amount) }}</span>
          </div>
        </div>

        <!-- Footer -->
        <div class="pt-3 text-center text-[11px] text-slate-500 print:text-black">
          <p class="font-semibold">
            {{ store?.receipt_footer || 'Terima kasih telah berbelanja!' }}
          </p>
        </div>
      </div>
    }
  `,
})
export class ReceiptPrintComponent implements OnInit {
  protected readonly settingService = inject(SettingService);
  readonly transaction = input<Transaction | null>(null);

  ngOnInit(): void {
    if (!this.settingService.setting()) {
      this.settingService.loadSettings().subscribe({ error: () => undefined });
    }
  }

  protected formatRupiah(amount: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  protected formatDateTime(dateStr?: string): string {
    const date = dateStr ? new Date(dateStr) : new Date();
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }

  protected formatPaymentMethod(method: PaymentMethod): string {
    switch (method) {
      case 'cash':
        return 'Tunai (Cash)';
      case 'qris':
        return 'QRIS';
      case 'transfer':
        return 'Transfer Bank';
    }
  }
}
