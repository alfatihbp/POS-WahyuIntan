import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Pencil, Plus, Trash2, X } from 'lucide-angular';
import { ApiResponse } from '../../../core/models/api-response.model';
import { Category } from '../../../core/models/product.model';
import { CategoryService } from '../../../core/services/category.service';
import { ToastService } from '../../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-category-modal',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, LoadingSpinnerComponent],
  template: `
    @if (open()) {
      <div
        class="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        (click)="onBackdropClick($event)"
      >
        <div
          class="animate-scale-in flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-[#E2E8F0] bg-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h2 id="category-modal-title" class="text-base font-bold text-[#0F172A]">
                Kelola Kategori
              </h2>
              <p class="text-xs text-slate-500">
                Tambah, ubah, atau hapus kategori produk toko
              </p>
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              class="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 active:scale-[0.98]"
              aria-label="Tutup modal kategori"
            >
              <lucide-icon [img]="XIcon" [size]="18" [strokeWidth]="1.75" />
            </button>
          </div>

          <!-- Quick Add Form -->
          <form (ngSubmit)="onCreate()" class="border-b border-[#E2E8F0] px-6 py-4">
            <label for="new-category-name" class="mb-1.5 block text-xs font-semibold text-slate-700">
              Tambah Kategori Baru
            </label>
            <div class="flex gap-2">
              <input
                id="new-category-name"
                type="text"
                [(ngModel)]="newCategoryName"
                name="newCategoryName"
                placeholder="Contoh: Minuman Dingin"
                class="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15"
              />
              <button
                type="submit"
                [disabled]="isCreating() || !newCategoryName.trim()"
                class="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#047857] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
              >
                @if (isCreating()) {
                  <app-loading-spinner size="sm" />
                } @else {
                  <lucide-icon [img]="PlusIcon" [size]="15" [strokeWidth]="2" />
                  <span>Tambah</span>
                }
              </button>
            </div>
          </form>

          <!-- Category List -->
          <div class="flex-1 overflow-y-auto px-6 py-4">
            @if (categories().length === 0) {
              <div class="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
                <p class="text-sm font-semibold text-slate-600">Belum ada kategori</p>
                <p class="mt-1 text-xs text-slate-400">
                  Tambahkan kategori pertama Anda menggunakan form di atas.
                </p>
              </div>
            } @else {
              <ul class="space-y-2.5">
                @for (category of categories(); track category.id) {
                  <li
                    class="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5"
                  >
                    @if (editingId() === category.id) {
                      <div class="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          [(ngModel)]="editingName"
                          name="editingCategoryName"
                          class="flex-1 rounded-lg border border-[#059669] bg-white px-2.5 py-1.5 text-sm text-[#0F172A] focus:outline-none"
                        />
                        <button
                          type="button"
                          (click)="onSaveEdit(category)"
                          [disabled]="busyCategoryId() === category.id || !editingName.trim()"
                          class="rounded-lg bg-[#059669] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-50"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          (click)="cancelEdit()"
                          class="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </div>
                    } @else {
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-sm font-semibold text-[#0F172A]">
                          {{ category.name }}
                        </p>
                        <p class="tabular-nums text-xs text-slate-500">
                          {{ category.products_count ?? 0 }} produk &middot; {{ category.slug }}
                        </p>
                      </div>

                      <div class="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          (click)="startEdit(category)"
                          title="Edit kategori"
                          aria-label="Edit kategori"
                          class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 transition-all duration-150 hover:border-slate-300 hover:bg-slate-100 hover:text-[#0F172A] active:scale-[0.98]"
                        >
                          <lucide-icon [img]="PencilIcon" [size]="14" [strokeWidth]="1.75" />
                        </button>
                        <button
                          type="button"
                          (click)="onDelete(category)"
                          [disabled]="busyCategoryId() === category.id || (category.products_count ?? 0) > 0"
                          [title]="
                            (category.products_count ?? 0) > 0
                              ? 'Kategori masih memiliki produk'
                              : 'Hapus kategori'
                          "
                          aria-label="Hapus kategori"
                          class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-500 transition-all duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:border-[#E2E8F0] disabled:hover:bg-white"
                        >
                          @if (busyCategoryId() === category.id) {
                            <app-loading-spinner size="sm" />
                          } @else {
                            <lucide-icon [img]="Trash2Icon" [size]="14" [strokeWidth]="1.75" />
                          }
                        </button>
                      </div>
                    }
                  </li>
                }
              </ul>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class CategoryModalComponent {
  private readonly categoryService = inject(CategoryService);
  private readonly toastService = inject(ToastService);

  protected readonly XIcon = X;
  protected readonly PlusIcon = Plus;
  protected readonly PencilIcon = Pencil;
  protected readonly Trash2Icon = Trash2;

  readonly open = input<boolean>(false);
  readonly categories = input<Category[]>([]);

  readonly closed = output<void>();
  readonly changed = output<void>();

  protected newCategoryName = '';
  protected editingName = '';
  protected readonly editingId = signal<number | null>(null);
  protected readonly isCreating = signal(false);
  protected readonly busyCategoryId = signal<number | null>(null);

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closed.emit();
    }
  }

  protected onCreate(): void {
    const trimmed = this.newCategoryName.trim();
    if (!trimmed || this.isCreating()) {
      return;
    }

    this.isCreating.set(true);
    this.categoryService.createCategory(trimmed).subscribe({
      next: () => {
        this.isCreating.set(false);
        this.newCategoryName = '';
        this.toastService.success('Kategori berhasil ditambahkan.');
        this.changed.emit();
      },
      error: (err: unknown) => {
        this.isCreating.set(false);
        this.toastService.error(this.extractErrorMessage(err, 'Gagal menambahkan kategori.'));
      },
    });
  }

  protected startEdit(category: Category): void {
    this.editingId.set(category.id);
    this.editingName = category.name;
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.editingName = '';
  }

  protected onSaveEdit(category: Category): void {
    const trimmed = this.editingName.trim();
    if (!trimmed || this.busyCategoryId() !== null) {
      return;
    }

    this.busyCategoryId.set(category.id);
    this.categoryService.updateCategory(category.id, trimmed).subscribe({
      next: () => {
        this.busyCategoryId.set(null);
        this.cancelEdit();
        this.toastService.success('Kategori berhasil diperbarui.');
        this.changed.emit();
      },
      error: (err: unknown) => {
        this.busyCategoryId.set(null);
        this.toastService.error(this.extractErrorMessage(err, 'Gagal memperbarui kategori.'));
      },
    });
  }

  protected onDelete(category: Category): void {
    if (this.busyCategoryId() !== null) {
      return;
    }

    this.busyCategoryId.set(category.id);
    this.categoryService.deleteCategory(category.id).subscribe({
      next: () => {
        this.busyCategoryId.set(null);
        this.toastService.success('Kategori berhasil dihapus.');
        this.changed.emit();
      },
      error: (err: unknown) => {
        this.busyCategoryId.set(null);
        this.toastService.error(this.extractErrorMessage(err, 'Gagal menghapus kategori.'));
      },
    });
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as Partial<ApiResponse> | null;
      if (body?.message) {
        return body.message;
      }
    }
    return fallback;
  }
}
