import { Injectable, signal } from '@angular/core';

export type AuthModalMode = 'login' | 'register' | 'forgot';

@Injectable({ providedIn: 'root' })
export class AuthModalService {
  readonly isOpen = signal(false);
  readonly mode = signal<AuthModalMode>('login');

  private redirectAfterAuth: string | null = null;

  open(mode: AuthModalMode = 'login', redirectTo: string | null = null): void {
    this.mode.set(mode);
    this.redirectAfterAuth = redirectTo;
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
    this.redirectAfterAuth = null;
  }

  consumeRedirect(): string | null {
    const target = this.redirectAfterAuth;
    this.redirectAfterAuth = null;
    return target;
  }
}
