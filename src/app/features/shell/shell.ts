import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { BankStore } from '../../core/services/bank-store.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(BankStore);

  protected readonly links = [
    { path: '/inicio', label: 'Início', icon: '🏠' },
    { path: '/extrato', label: 'Extrato', icon: '🧾' },
    { path: '/pix', label: 'Pix', icon: '⚡' },
    { path: '/agendamentos', label: 'Agendados', icon: '📅' },
  ];

  ngOnInit(): void {
    if (!this.store.loaded()) this.store.load();
  }

  protected firstName(): string {
    return this.auth.user()?.name.split(' ')[0] ?? '';
  }

  protected initials(): string {
    const parts = (this.auth.user()?.name ?? '').split(' ').filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts.at(-1)?.[0] ?? '')).toUpperCase();
  }

  protected logout(): void {
    this.store.reset();
    this.auth.logout();
  }
}
