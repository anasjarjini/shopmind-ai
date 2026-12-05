import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterOutlet,
} from '@angular/router';
import { AuthModal } from './features/auth/components/auth-modal/auth-modal';
import { ToastComponent } from './shared/components/toast/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AuthModal, ToastComponent],
  template: `
    @if (navigating()) {
      <div
        aria-hidden="true"
        class="fixed inset-x-0 top-0 z-[70] h-1 overflow-hidden bg-orange-100"
      >
        <div class="h-full w-1/2 animate-[pulse_0.8s_ease-in-out_infinite] bg-primary"></div>
      </div>
    }
    <router-outlet />
    <app-auth-modal />
    <app-toast />
  `,
})
export class App {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly navigating = signal(false);

  constructor() {
    this.router.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event instanceof NavigationStart) {
          this.navigating.set(true);
        } else if (
          event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError
        ) {
          this.navigating.set(false);
        }
      });
  }
}
