import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { NotificationService } from '../services/notification.service';
import { StorageService } from '../services/storage.service';
import { AuthService } from '../../features/auth/services/auth.service';

export const adminGuard: CanActivateFn = () => {
  const storage = inject(StorageService);
  const auth = inject(AuthService);
  const router = inject(Router);
  const notification = inject(NotificationService);

  if (!storage.get<string>('access_token')) {
    return router.createUrlTree(['/auth/login']);
  }

  return auth.ensureUserLoaded().pipe(
    map((user) => {
      if (user?.role === 'ADMIN') {
        return true;
      }
      if (!user) {
        return router.createUrlTree(['/auth/login']);
      }
      notification.error('Administrator access required.');
      return router.createUrlTree(['/']);
    }),
  );
};
