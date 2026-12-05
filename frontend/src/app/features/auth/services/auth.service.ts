import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of, tap, catchError, finalize, shareReplay, throwError } from 'rxjs';
import { StorageService } from '../../../core/services/storage.service';
import { NotificationService } from '../../../core/services/notification.service';
import { User, AuthResponse, LoginRequest, RegisterRequest } from '../../../shared/models/user.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http         = inject(HttpClient);
  private readonly storage      = inject(StorageService);
  private readonly router       = inject(Router);
  private readonly notification = inject(NotificationService);

  /** JWT access token (synced with StorageService). */
  readonly token       = this.storage.accessToken;
  /** Currently authenticated user. */
  readonly currentUser = signal<User | null>(null);
  /** True when a valid token is present. */
  readonly isLoggedIn  = computed(() => !!this.token());
  /** True when the authenticated user has the ADMIN role. */
  readonly isAdmin     = computed(() => this.currentUser()?.role === 'ADMIN');

  private meRequest$: Observable<User | null> | null = null;

  constructor() {
    // On app init, if a token exists, verify it with /me
    if (this.token()) {
      this.loadMe();
    }
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  login(request: LoginRequest) {
    return this.http.post<AuthResponse>('/api/auth/login', request).pipe(
      tap(res => this.applyAuth(res)),
      catchError(err => {
        const msg = this.extractError(err, 'Invalid email or password.');
        this.notification.error(msg);
        return throwError(() => err);
      })
    );
  }

  register(request: RegisterRequest) {
    return this.http.post<AuthResponse>('/api/auth/register', request).pipe(
      tap(res => this.applyAuth(res)),
      catchError(err => {
        const msg = this.extractError(err, 'Registration failed. Please try again.');
        this.notification.error(msg);
        return throwError(() => err);
      })
    );
  }

  logout(): void {
    // fire-and-forget: clear client-side immediately
    this.http.post('/api/auth/logout', {}).subscribe();
    this.clearAuth();
    this.notification.info('You have been logged out.');
  }

  logoutAll(): void {
    this.http.post('/api/auth/logout-all', {}).subscribe({
      next: () => {
        this.clearAuth();
        this.notification.info('All active sessions have been logged out.');
      },
      error: () => {
        this.clearAuth();
      }
    });
  }

  changePassword(currentPassword: string, newPassword: string) {
    return this.http.put<{ message: string }>('/api/users/password', { currentPassword, newPassword }).pipe(
      tap(() => this.notification.success('Password changed successfully.')),
      catchError(err => {
        const msg = this.extractError(err, 'Could not change password.');
        this.notification.error(msg);
        return throwError(() => err);
      })
    );
  }

  forgotPassword(email: string) {
    return this.http.post<{ message: string }>('/api/auth/forgot-password', { email }).pipe(
      catchError(err => {
        const msg = this.extractError(err, 'Could not send reset email. Please try again.');
        this.notification.error(msg);
        return throwError(() => err);
      })
    );
  }

  validateResetToken(token: string) {
    return this.http.get<{ valid: boolean }>('/api/auth/reset-password/validate', {
      params: { token }
    });
  }

  resetPassword(token: string, newPassword: string) {
    return this.http.post<{ message: string }>('/api/auth/reset-password', { token, newPassword }).pipe(
      tap(() => this.notification.success('Password reset successfully! You can now sign in.')),
      catchError(err => {
        const msg = this.extractError(err, 'Reset link is invalid or expired.');
        this.notification.error(msg);
        return throwError(() => err);
      })
    );
  }

  loadMe(): void {
    this.ensureUserLoaded().subscribe();
  }

  ensureUserLoaded(): Observable<User | null> {
    if (!this.token()) {
      return of(null);
    }
    const existing = this.currentUser();
    if (existing) {
      return of(existing);
    }
    if (!this.meRequest$) {
      this.meRequest$ = this.http.get<User>('/api/auth/me').pipe(
        tap(user => this.currentUser.set(user)),
        catchError(() => {
          this.clearSessionState();
          return of(null);
        }),
        finalize(() => {
          this.meRequest$ = null;
        }),
        shareReplay(1),
      );
    }
    return this.meRequest$;
  }

  // ─── Private helpers ────────────────────────────────────────────────────────

  private extractError(err: any, fallback: string): string {
    if (!err.error) return fallback;                          // Network error
    if (typeof err.error === 'string') return err.error;     // Plain text
    if (err.error.details && typeof err.error.details === 'object') {
      const firstDetail = Object.values(err.error.details)[0];
      if (typeof firstDetail === 'string') return firstDetail;
    }
    return err.error.message ?? err.error.error ?? fallback; // JSON body
  }

  private applyAuth(res: AuthResponse): void {
    this.storage.set('access_token', res.token);
    this.storage.set('session_started_at', new Date().toISOString());
    this.currentUser.set({
      id: '',                              // updated by loadMe()
      fullName: res.fullName,
      email:    res.email,
      role:     res.role as 'USER' | 'ADMIN'
    });
    this.loadMe();
  }

  private clearSessionState(): void {
    this.storage.remove('access_token');
    this.storage.remove('session_started_at');
    this.currentUser.set(null);
  }

  private clearAuth(): void {
    this.clearSessionState();
    this.router.navigate(['/']);
  }
}
