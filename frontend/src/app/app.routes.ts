import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { defaultRedirectGuard, roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [defaultRedirectGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'owner',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['owner'] },
    loadComponent: () =>
      import('./layouts/owner-layout/owner-layout.component').then(
        (m) => m.OwnerLayoutComponent,
      ),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/owner/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./features/owner/products/products.component').then(
            (m) => m.ProductsComponent,
          ),
      },
      {
        path: 'transactions',
        loadComponent: () =>
          import('./features/owner/transactions/transactions.component').then(
            (m) => m.TransactionsComponent,
          ),
      },
      {
        path: 'cashiers',
        loadComponent: () =>
          import('./features/owner/cashiers/cashiers.component').then(
            (m) => m.CashiersComponent,
          ),
      },
      {
        path: 'shifts',
        loadComponent: () =>
          import('./features/owner/shifts/shifts.component').then(
            (m) => m.ShiftsComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/owner/settings/settings.component').then(
            (m) => m.SettingsComponent,
          ),
      },
    ],
  },
  {
    path: 'pos',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['cashier', 'owner'] },
    loadComponent: () =>
      import('./layouts/pos-layout/pos-layout.component').then((m) => m.PosLayoutComponent),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/pos/pos.component').then((m) => m.PosComponent),
      },
    ],
  },
  {
    path: '**',
    canActivate: [defaultRedirectGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
];
