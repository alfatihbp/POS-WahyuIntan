import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { User } from '../../core/models/user.model';
import { AuthService } from '../../core/services/auth.service';
import { ShiftService } from '../../core/services/shift.service';
import { ShiftModalsComponent } from './shift-modals.component';

describe('ShiftModalsComponent', () => {
  const currentUserSignal = signal<User | null>(null);
  const logoutSpy = vi.fn(() => of(null));

  beforeEach(async () => {
    logoutSpy.mockClear();

    await TestBed.configureTestingModule({
      imports: [ShiftModalsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            currentUser: currentUserSignal.asReadonly(),
            userRole: () => currentUserSignal()?.role ?? null,
            logout: logoutSpy,
          },
        },
        {
          provide: ShiftService,
          useValue: {
            isShiftLoaded: signal(true).asReadonly(),
            activeShift: signal(null).asReadonly(),
            activeSummary: signal(null).asReadonly(),
            currentShiftData: signal(null).asReadonly(),
            closeModalOpen: signal(false).asReadonly(),
            clearShiftState: vi.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  it('shows Kembali ke Dashboard and Logout buttons for owner role', async () => {
    currentUserSignal.set({
      id: 1,
      name: 'Owner',
      email: 'owner@wahyuintan.com',
      role: 'owner',
      is_active: true,
    });

    const fixture = TestBed.createComponent(ShiftModalsComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Kembali ke Dashboard');
    expect(el.textContent).toContain('Logout');
    expect(el.textContent).not.toContain('Logout / Ganti Akun');
  });

  it('shows Logout / Ganti Akun button and triggers logout for cashier role', async () => {
    currentUserSignal.set({
      id: 2,
      name: 'Kasir',
      email: 'kasir@wahyuintan.com',
      role: 'cashier',
      is_active: true,
    });

    const fixture = TestBed.createComponent(ShiftModalsComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Logout / Ganti Akun');
    expect(el.textContent).not.toContain('Kembali ke Dashboard');

    const logoutBtn = Array.from(el.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Logout / Ganti Akun'),
    );
    expect(logoutBtn).toBeTruthy();
    logoutBtn?.click();

    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});
