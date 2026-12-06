import { Component, inject } from '@angular/core';
import { CheckCircle2, Info, LucideAngularModule, X, XCircle } from 'lucide-angular';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <div
      class="pointer-events-none fixed top-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 print:hidden"
      aria-live="polite"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="animate-scale-in pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm text-[#0F172A] shadow-sm"
          role="alert"
        >
          <span
            class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
            [class.bg-emerald-50]="toast.type === 'success'"
            [class.text-emerald-700]="toast.type === 'success'"
            [class.bg-rose-50]="toast.type === 'error'"
            [class.text-rose-700]="toast.type === 'error'"
            [class.bg-slate-100]="toast.type === 'info'"
            [class.text-slate-600]="toast.type === 'info'"
          >
            @switch (toast.type) {
              @case ('success') {
                <lucide-icon [img]="CheckCircle2Icon" [size]="14" [strokeWidth]="1.75" />
              }
              @case ('error') {
                <lucide-icon [img]="XCircleIcon" [size]="14" [strokeWidth]="1.75" />
              }
              @default {
                <lucide-icon [img]="InfoIcon" [size]="14" [strokeWidth]="1.75" />
              }
            }
          </span>
          <p class="flex-1 text-xs leading-relaxed font-medium text-slate-700 sm:text-sm">
            {{ toast.message }}
          </p>
          <button
            type="button"
            (click)="toastService.dismiss(toast.id)"
            class="shrink-0 rounded-lg p-1 text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 active:scale-[0.98]"
            aria-label="Tutup notifikasi"
          >
            <lucide-icon [img]="XIcon" [size]="14" [strokeWidth]="1.75" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastComponent {
  protected readonly toastService = inject(ToastService);

  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly XCircleIcon = XCircle;
  protected readonly InfoIcon = Info;
  protected readonly XIcon = X;
}
