import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { SESSION_KEY } from '../config/tokens';
import { Session, User } from '../models/bank.models';
import { isFakeTokenValid } from './mock-api.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly session = signal<Session | null>(this.restore());

  readonly user = computed<User | null>(() => this.session()?.user ?? null);
  readonly token = computed<string | null>(() => this.session()?.token ?? null);
  /** Considera o token expirado como sessão inválida. */
  readonly isAuthenticated = computed(() => isFakeTokenValid(this.token()));

  login(email: string, password: string): Observable<Session> {
    return this.http
      .post<Session>('/api/auth/login', { email, password })
      .pipe(tap((session) => this.start(session)));
  }

  logout(redirect = true): void {
    this.session.set(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignora falhas de armazenamento
    }
    if (redirect) void this.router.navigate(['/login']);
  }

  private start(session: Session): void {
    this.session.set(session);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // a sessão fica apenas em memória
    }
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as Session;
      return isFakeTokenValid(session.token) ? session : null;
    } catch {
      return null;
    }
  }
}
