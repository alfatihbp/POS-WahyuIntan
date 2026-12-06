import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ImagePlus, LucideAngularModule, Save } from 'lucide-angular';
import { ApiResponse } from '../../../core/models/api-response.model';
import { SettingService } from '../../../core/services/setting.service';
import { ToastService } from '../../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

@Component({
  selector: 'app-owner-settings',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, LoadingSpinnerComponent],
  template: `
    <div class="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
          Pengaturan Toko
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Atur identitas toko, pajak default kasir, logo, dan catatan footer pada struk belanja.
        </p>
      </div>

      <section class="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
        @if (isLoading()) {
          <div class="space-y-5">
            <div class="h-16 w-16 animate-pulse rounded-xl bg-slate-200"></div>
            <div class="h-10 w-full animate-pulse rounded-xl bg-slate-200"></div>
            <div class="h-10 w-full animate-pulse rounded-xl bg-slate-100"></div>
            <div class="h-20 w-full animate-pulse rounded-xl bg-slate-100"></div>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-5" novalidate>
            <!-- Logo Upload -->
            <div>
              <span class="mb-2 block text-xs font-semibold text-slate-700">
                Logo Toko (Opsional)
              </span>
              <div
                class="flex cursor-pointer items-center gap-4 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-4 transition-colors hover:border-[#059669]"
                (click)="logoInput.click()"
              >
                <input
                  #logoInput
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  class="hidden"
                  (change)="onLogoSelected($event)"
                />

                @if (logoPreviewUrl()) {
                  <img
                    [src]="logoPreviewUrl()"
                    alt="Logo toko"
                    class="h-16 w-16 shrink-0 rounded-xl border border-[#E2E8F0] bg-white object-contain p-1"
                  />
                } @else {
                  <div
                    class="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-400"
                  >
                    <lucide-icon [img]="ImagePlusIcon" [size]="22" [strokeWidth]="1.5" />
                  </div>
                }

                <div class="min-w-0 flex-1">
                  <p class="truncate text-xs font-semibold text-[#0F172A]">
                    {{ selectedLogoName() || 'Klik untuk unggah atau ganti logo toko' }}
                  </p>
                  <p class="mt-0.5 text-[11px] text-slate-500">
                    JPG, PNG, atau WEBP &middot; Maksimal 2MB (ditampilkan pada struk thermal)
                  </p>
                </div>
              </div>
            </div>

            <!-- Store Name -->
            <div>
              <label for="store-name" class="mb-1.5 block text-xs font-semibold text-slate-700">
                Nama Toko
              </label>
              <input
                id="store-name"
                type="text"
                formControlName="store_name"
                placeholder="POS Wahyu Intan"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
              @if (form.controls.store_name.invalid && form.controls.store_name.touched) {
                <p class="mt-1 text-xs text-rose-600">Nama toko wajib diisi.</p>
              }
            </div>

            <!-- Phone & Tax Percentage -->
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label for="store-phone" class="mb-1.5 block text-xs font-semibold text-slate-700">
                  No. Telepon
                </label>
                <input
                  id="store-phone"
                  type="text"
                  formControlName="phone"
                  placeholder="Contoh: 0812-3456-7890"
                  class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                />
              </div>

              <div>
                <label
                  for="tax-percentage"
                  class="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Pajak Default Kasir (%)
                </label>
                <div class="relative">
                  <input
                    id="tax-percentage"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    formControlName="tax_percentage"
                    class="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-white py-2.5 pr-9 pl-3.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
                  />
                  <span
                    class="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-semibold text-slate-400"
                  >
                    %
                  </span>
                </div>
              </div>
            </div>

            <!-- Address -->
            <div>
              <label for="store-address" class="mb-1.5 block text-xs font-semibold text-slate-700">
                Alamat Toko
              </label>
              <textarea
                id="store-address"
                rows="2"
                formControlName="address"
                placeholder="Jl. Contoh No. 123, Kota"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              ></textarea>
            </div>

            <!-- Receipt Footer -->
            <div>
              <label
                for="receipt-footer"
                class="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Pesan Footer Struk
              </label>
              <input
                id="receipt-footer"
                type="text"
                formControlName="receipt_footer"
                placeholder="Terima kasih telah berbelanja!"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
            </div>

            <!-- Submit -->
            <div class="flex justify-end border-t border-[#E2E8F0] pt-5">
              <button
                type="submit"
                [disabled]="isSaving()"
                class="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98] disabled:opacity-55"
              >
                @if (isSaving()) {
                  <app-loading-spinner size="sm" label="Menyimpan..." />
                } @else {
                  <lucide-icon [img]="SaveIcon" [size]="15" [strokeWidth]="1.75" />
                  <span>Simpan Pengaturan</span>
                }
              </button>
            </div>
          </form>
        }
      </section>
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly settingService = inject(SettingService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly ImagePlusIcon = ImagePlus;
  protected readonly SaveIcon = Save;

  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly logoPreviewUrl = signal<string | null>(null);
  protected readonly selectedLogoName = signal<string | null>(null);

  private selectedLogoFile: File | null = null;
  private objectUrlToRevoke: string | null = null;

  protected readonly form = this.fb.nonNullable.group({
    store_name: ['', [Validators.required, Validators.maxLength(255)]],
    address: [''],
    phone: [''],
    receipt_footer: [''],
    tax_percentage: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.revokeObjectUrl());
  }

  ngOnInit(): void {
    this.loadSettings();
  }

  protected onLogoSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';

    if (!file) {
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      this.toastService.error('Format logo harus JPG, PNG, atau WEBP.');
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      this.toastService.error('Ukuran logo maksimal 2MB.');
      return;
    }

    this.selectedLogoFile = file;
    this.selectedLogoName.set(file.name);
    this.revokeObjectUrl();

    this.objectUrlToRevoke = URL.createObjectURL(file);
    this.logoPreviewUrl.set(this.objectUrlToRevoke);
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    const raw = this.form.getRawValue();

    this.settingService
      .updateSettings({
        store_name: raw.store_name,
        address: raw.address || null,
        phone: raw.phone || null,
        receipt_footer: raw.receipt_footer || null,
        tax_percentage: Number(raw.tax_percentage ?? 0),
        logo: this.selectedLogoFile,
      })
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          this.selectedLogoFile = null;
          this.selectedLogoName.set(null);
          this.logoPreviewUrl.set(response.data.logo_url);
          this.toastService.success('Pengaturan toko berhasil disimpan.');
        },
        error: (err: unknown) => {
          this.isSaving.set(false);
          const message =
            err instanceof HttpErrorResponse
              ? ((err.error as Partial<ApiResponse> | null)?.message ??
                'Gagal menyimpan pengaturan toko.')
              : 'Gagal menyimpan pengaturan toko.';
          this.toastService.error(message);
        },
      });
  }

  private loadSettings(): void {
    this.isLoading.set(true);
    this.settingService.loadSettings().subscribe({
      next: (response) => {
        const data = response.data;
        this.form.reset({
          store_name: data.store_name,
          address: data.address ?? '',
          phone: data.phone ?? '',
          receipt_footer: data.receipt_footer ?? '',
          tax_percentage: data.tax_percentage ?? 0,
        });
        this.logoPreviewUrl.set(data.logo_url);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toastService.error('Gagal memuat pengaturan toko.');
      },
    });
  }

  private revokeObjectUrl(): void {
    if (this.objectUrlToRevoke) {
      URL.revokeObjectURL(this.objectUrlToRevoke);
      this.objectUrlToRevoke = null;
    }
  }
}
