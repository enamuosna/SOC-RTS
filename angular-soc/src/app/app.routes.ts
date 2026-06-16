import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },

  // ── Publique ──────────────────────────────────────────────────
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/login.component').then(m => m.LoginComponent)
  },

  // ── Protégées (tout utilisateur connecté) ─────────────────────
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
  },
  {
    path: 'alerts',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/alerts/alerts.component').then(m => m.AlertsComponent)
  },
  {
    path: 'sequences',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/sequences/sequences.component').then(m => m.SequencesComponent)
  },

  // ── ADMIN seulement ───────────────────────────────────────────
  {
    path: 'users',
    canActivate: [authGuard, adminGuard],
    loadComponent: () =>
      import('./features/users/users.component').then(m => m.UsersComponent)
  },

  { path: '**', redirectTo: 'dashboard' }
];
