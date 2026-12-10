import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Entrar · NovaBank',
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Início · NovaBank',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'extrato',
        title: 'Extrato · NovaBank',
        loadComponent: () => import('./features/statement/statement').then((m) => m.Statement),
      },
      {
        path: 'pix',
        title: 'Pix · NovaBank',
        loadComponent: () => import('./features/pix/pix').then((m) => m.Pix),
      },
      {
        path: 'agendamentos',
        title: 'Pagamentos agendados · NovaBank',
        loadComponent: () => import('./features/scheduled/scheduled').then((m) => m.Scheduled),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
