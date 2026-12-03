import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';
import { adminGuard } from './admin.guard';
import { StorageService } from '../services/storage.service';
import { NotificationService } from '../services/notification.service';
import { AuthService } from '../../features/auth/services/auth.service';
import { User } from '../../shared/models/user.model';

describe('adminGuard', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/admin/products' } as RouterStateSnapshot;

  function setup(token: string | null, user: User | null) {
    const storageMock = { get: () => token };
    const authMock = { ensureUserLoaded: () => of(user) };
    const notificationMock = { error: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: StorageService, useValue: storageMock },
        { provide: AuthService, useValue: authMock },
        { provide: NotificationService, useValue: notificationMock },
      ],
    });

    return { router: TestBed.inject(Router), notificationMock };
  }

  it('redirects to /auth/login when no token is present', () => {
    const { router } = setup(null, null);
    const result = TestBed.runInInjectionContext(() => adminGuard(route, state));
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/auth/login');
  });

  it('allows activation when user role is ADMIN', async () => {
    setup('jwt-token', { id: '1', fullName: 'Admin', email: 'a@b.com', role: 'ADMIN' });
    const result$ = TestBed.runInInjectionContext(() => adminGuard(route, state)) as Observable<boolean | UrlTree>;
    const allowed = await firstValueFrom(result$);
    expect(allowed).toBe(true);
  });

  it('redirects non-admin users to / with an error notification', async () => {
    const { router, notificationMock } = setup('jwt-token', {
      id: '2',
      fullName: 'User',
      email: 'u@b.com',
      role: 'USER',
    });
    const result$ = TestBed.runInInjectionContext(() => adminGuard(route, state)) as Observable<boolean | UrlTree>;
    const result = await firstValueFrom(result$);
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
    expect(notificationMock.error).toHaveBeenCalledWith('Administrator access required.');
  });
});
