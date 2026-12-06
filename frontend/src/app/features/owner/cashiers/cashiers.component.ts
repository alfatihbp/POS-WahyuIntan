import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  LucideAngularModule,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-angular';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { ApiResponse } from '../../../core/models/api-response.model';
import { CashierUpsertPayload, User } from '../../../core/models/user.model';
import { CashierService } from '../../../core/services/cashier.service';
import { ToastService } from '../../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-owner-cashiers',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, LucideAngularModule, LoadingSpinnerComponent],
  template: `
    <div class="mx-auto max-w-6xl space-y-6">
      <!-- Header -->
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
            Manajemen Kasir
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Kelola akun kasir, kata sandi akses, dan status aktif operator POS.
          </p>
        </div>

        <button
          type="button"
          (click)="openCreateModal()"
          class="inline-flex w-fit items-center gap-2 rounded-xl bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98]"
        >
          <lucide-icon [img]="PlusIcon" [size]="16" [strokeWidth]="2" />
          Tambah Kasir
        </button>
      </div>

      <!-- Search Bar -->
      <section class="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div class="relative max-w-md">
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
            placeholder="Cari nama atau email kasir..."
            class="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3.5 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
          />
        </div>
      </section>

      <!-- Cashiers Table -->
      <section class="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        @if (isLoading()) {
          <div class="divide-y divide-[#E2E8F0] p-4">
            @for (row of [1, 2, 3, 4]; track row) {
              <div class="flex items-center justify-between gap-4 py-3.5">
                <div class="space-y-2">
                  <div class="h-3.5 w-36 animate-pulse rounded bg-slate-200"></div>
                  <div class="h-3 w-48 animate-pulse rounded bg-slate-100"></div>
                </div>
                <div class="h-6 w-12 animate-pulse rounded-full bg-slate-200"></div>
              </div>
            }
          </div>
        } @else if (cashiers().length === 0) {
          <div class="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div
              class="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] text-slate-400"
            >
              <lucide-icon [img]="UsersIcon" [size]="22" [strokeWidth]="1.5" />
            </div>
            <h2 class="text-sm font-bold text-[#0F172A]">Belum ada akun kasir</h2>
            <p class="mt-1 text-xs text-slate-500">
              Tambahkan akun kasir baru agar staff dapat login ke layar POS.
            </p>
            <button
              type="button"
              (click)="openCreateModal()"
              class="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98]"
            >
              <lucide-icon [img]="PlusIcon" [size]="14" [strokeWidth]="2" />
              Tambah Kasir
            </button>
          </div>
        } @else {
          <div class="thin-scrollbar overflow-x-auto">
            <table class="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead class="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" class="px-5 py-3.5">Nama Kasir</th>
                  <th scope="col" class="px-4 py-3.5">Email</th>
                  <th scope="col" class="px-4 py-3.5">Status Akun</th>
                  <th scope="col" class="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E2E8F0] bg-white">
                @for (cashier of cashiers(); track cashier.id) {
                  <tr class="transition-colors hover:bg-slate-50/70">
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <div class="flex items-center gap-3">
                        <div
                          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-slate-700"
                        >
                          {{ getInitials(cashier.name) }}
                        </div>
                        <div>
                          <p class="font-semibold text-[#0F172A]">{{ cashier.name }}</p>
                          <p class="text-[11px] font-medium uppercase text-slate-400">Cashier</p>
                        </div>
                      </div>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                      {{ cashier.email }}
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <div class="flex items-center gap-2.5">
                        <button
                          type="button"
                          role="switch"
                          [attr.aria-checked]="cashier.is_active"
                          [disabled]="togglingId() === cashier.id"
                          (click)="onToggleActive(cashier)"
                          class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-all duration-150 focus:outline-none active:scale-[0.98] disabled:opacity-50"
                          [class.bg-[#059669]]="cashier.is_active"
                          [class.bg-slate-200]="!cashier.is_active"
                          aria-label="Toggle status aktif kasir"
                        >
                          <span
                            class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
                            [class.translate-x-6]="cashier.is_active"
                            [class.translate-x-1]="!cashier.is_active"
                          ></span>
                        </button>
                        @if (cashier.is_active) {
                          <span
                            class="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                          >
                            Aktif
                          </span>
                        } @else {
                          <span
                            class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                          >
                            Nonaktif
                          </span>
                        }
                      </div>
                    </td>

                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="openEditModal(cashier)"
                          title="Edit Akun Kasir"
                          aria-label="Edit Akun Kasir"
                          class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 transition-all duration-150 hover:border-slate-300 hover:bg-slate-100 hover:text-[#0F172A] active:scale-[0.98]"
                        >
                          <lucide-icon [img]="PencilIcon" [size]="15" [strokeWidth]="1.75" />
                        </button>
                        <button
                          type="button"
                          (click)="confirmDeleteCashier.set(cashier)"
                          title="Hapus Akun Kasir"
                          aria-label="Hapus Akun Kasir"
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

    <!-- Add / Edit Cashier Modal -->
    @if (modalOpen()) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        (click)="onModalBackdropClick($event, 'form')"
      >
        <div
          class="animate-scale-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cashier-modal-title"
        >
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h2 id="cashier-modal-title" class="text-base font-bold text-[#0F172A]">
                {{ editingCashier() ? 'Edit Akun Kasir' : 'Tambah Kasir Baru' }}
              </h2>
              <p class="text-xs text-slate-500">
                {{
                  editingCashier()
                    ? 'Kosongkan password jika tidak ingin menggantinya'
                    : 'Isi data login untuk akun kasir baru'
                }}
              </p>
            </div>
            <button
              type="button"
              (click)="closeModal()"
              class="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 active:scale-[0.98]"
            >
              <lucide-icon [img]="XIcon" [size]="18" [strokeWidth]="1.75" />
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4 p-6" novalidate>
            @if (formError()) {
              <div
                class="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20"
                role="alert"
              >
                {{ formError() }}
              </div>
            }

            <div>
              <label for="cashier-name" class="mb-1.5 block text-xs font-semibold text-slate-700">
                Nama Lengkap
              </label>
              <input
                id="cashier-name"
                type="text"
                formControlName="name"
                placeholder="Contoh: Rina Sari"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
            </div>

            <div>
              <label for="cashier-email" class="mb-1.5 block text-xs font-semibold text-slate-700">
                Email
              </label>
              <input
                id="cashier-email"
                type="email"
                formControlName="email"
                placeholder="kasir2@wahyuintan.com"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
            </div>

            <div>
              <label
                for="cashier-password"
                class="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                {{ editingCashier() ? 'Password Baru (Opsional)' : 'Password' }}
              </label>
              <input
                id="cashier-password"
                type="password"
                formControlName="password"
                placeholder="Minimal 6 karakter"
                class="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
            </div>

            <label
              class="flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5"
            >
              <span class="text-xs font-semibold text-slate-700">Akun Aktif</span>
              <input
                type="checkbox"
                formControlName="is_active"
                class="h-4 w-4 rounded border-slate-300 text-[#059669] focus:ring-[#059669]"
              />
            </label>

            <div class="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                (click)="closeModal()"
                class="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
              >
                Batal
              </button>
              <button
                type="submit"
                [disabled]="isSubmitting()"
                class="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-4 py-2 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98] disabled:opacity-55"
              >
                @if (isSubmitting()) {
                  <app-loading-spinner size="sm" label="Menyimpan..." />
                } @else {
                  <span>{{ editingCashier() ? 'Simpan Perubahan' : 'Tambah Kasir' }}</span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Delete Confirmation Modal -->
    @if (confirmDeleteCashier(); as target) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        (click)="onModalBackdropClick($event, 'delete')"
      >
        <div
          class="animate-scale-in w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6"
          role="dialog"
          aria-modal="true"
        >
          <h3 class="text-base font-bold text-[#0F172A]">Hapus Akun Kasir?</h3>
          <p class="mt-2 text-xs leading-relaxed text-slate-500">
            Akun <span class="font-semibold text-[#0F172A]">{{ target.name }}</span> akan dihapus.
            Jika sudah memiliki riwayat transaksi, akun otomatis dinonaktifkan.
          </p>

          <div class="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              (click)="confirmDeleteCashier.set(null)"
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
export class CashiersComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly cashierService = inject(CashierService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly PlusIcon = Plus;
  protected readonly SearchIcon = Search;
  protected readonly UsersIcon = Users;
  protected readonly PencilIcon = Pencil;
  protected readonly Trash2Icon = Trash2;
  protected readonly XIcon = X;

  private readonly searchSubject = new Subject<string>();

  protected readonly cashiers = signal<User[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly searchQuery = signal('');

  protected readonly modalOpen = signal(false);
  protected readonly editingCashier = signal<User | null>(null);
  protected readonly isSubmitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly togglingId = signal<number | null>(null);
  protected readonly confirmDeleteCashier = signal<User | null>(null);
  protected readonly isDeleting = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    email: ['', [Validators.required, Validators.email]],
    password: [''],
    is_active: [true],
  });

  constructor() {
    this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        this.searchQuery.set(query);
        this.loadCashiers();
      });
  }

  ngOnInit(): void {
    this.loadCashiers();
  }

  protected onSearchChange(value: string): void {
    this.searchSubject.next(value);
  }

  protected openCreateModal(): void {
    this.editingCashier.set(null);
    this.formError.set(null);
    this.form.controls.password.setValidators([Validators.required, Validators.minLength(6)]);
    this.form.controls.password.updateValueAndValidity();
    this.form.reset({
      name: '',
      email: '',
      password: '',
      is_active: true,
    });
    this.modalOpen.set(true);
  }

  protected openEditModal(cashier: User): void {
    this.editingCashier.set(cashier);
    this.formError.set(null);
    this.form.controls.password.setValidators([Validators.minLength(6)]);
    this.form.controls.password.updateValueAndValidity();
    this.form.reset({
      name: cashier.name,
      email: cashier.email,
      password: '',
      is_active: cashier.is_active,
    });
    this.modalOpen.set(true);
  }

  protected closeModal(): void {
    this.modalOpen.set(false);
    this.editingCashier.set(null);
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formError.set('Periksa kembali nama, email, dan password minimal 6 karakter.');
      return;
    }

    this.formError.set(null);
    this.isSubmitting.set(true);

    const raw = this.form.getRawValue();
    const payload: CashierUpsertPayload = {
      name: raw.name.trim(),
      email: raw.email.trim(),
      is_active: raw.is_active,
    };
    if (raw.password.trim() !== '') {
      payload.password = raw.password;
    }

    const existing = this.editingCashier();
    const request$ = existing
      ? this.cashierService.updateCashier(existing.id, payload)
      : this.cashierService.createCashier(payload);

    request$.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.closeModal();
        this.toastService.success(
          existing ? 'Data kasir berhasil diperbarui.' : 'Akun kasir baru berhasil dibuat.',
        );
        this.loadCashiers();
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        const message = this.extractErrorMessage(err, 'Gagal menyimpan akun kasir.');
        this.formError.set(message);
        this.toastService.error(message);
      },
    });
  }

  protected onToggleActive(cashier: User): void {
    if (this.togglingId() !== null) {
      return;
    }

    const nextActive = !cashier.is_active;
    this.togglingId.set(cashier.id);

    this.cashierService
      .updateCashier(cashier.id, {
        name: cashier.name,
        email: cashier.email,
        is_active: nextActive,
      })
      .subscribe({
        next: (response) => {
          this.togglingId.set(null);
          this.cashiers.update((items) =>
            items.map((item) => (item.id === response.data.id ? response.data : item)),
          );
          this.toastService.success(
            `Akun ${cashier.name} sekarang ${nextActive ? 'Aktif' : 'Nonaktif'}.`,
          );
        },
        error: (err: unknown) => {
          this.togglingId.set(null);
          this.toastService.error(this.extractErrorMessage(err, 'Gagal mengubah status kasir.'));
        },
      });
  }

  protected executeDelete(cashier: User): void {
    if (this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    this.cashierService.deleteCashier(cashier.id).subscribe({
      next: (response) => {
        this.isDeleting.set(false);
        this.confirmDeleteCashier.set(null);
        this.toastService.success(
          response.data
            ? 'Kasir memiliki riwayat transaksi dan telah dinonaktifkan.'
            : 'Akun kasir berhasil dihapus.',
        );
        this.loadCashiers();
      },
      error: (err: unknown) => {
        this.isDeleting.set(false);
        this.toastService.error(this.extractErrorMessage(err, 'Gagal menghapus akun kasir.'));
      },
    });
  }

  protected onModalBackdropClick(event: MouseEvent, modal: 'form' | 'delete'): void {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (modal === 'form') {
      this.closeModal();
    } else if (!this.isDeleting()) {
      this.confirmDeleteCashier.set(null);
    }
  }

  protected getInitials(name: string): string {
    return name
      .split(' ')
      .filter((part) => part.length > 0)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  private loadCashiers(): void {
    this.isLoading.set(true);
    this.cashierService.getCashiers(this.searchQuery()).subscribe({
      next: (response) => {
        this.cashiers.set(response.data ?? []);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toastService.error('Gagal memuat daftar kasir.');
      },
    });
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
