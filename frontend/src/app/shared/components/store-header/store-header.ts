import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthModalService } from '../../../core/services/auth-modal.service';
import { AuthService } from '../../../features/auth/services/auth.service';
import { CartService } from '../../../features/cart/services/cart.service';

@Component({
  selector: 'app-store-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './store-header.html',
})


export class StoreHeader {

  private readonly router = inject(Router);
  private readonly authModal = inject(AuthModalService);

  readonly auth = inject(AuthService);
  readonly cartService = inject(CartService);
  readonly menuOpen = signal(false);

  searchProducts(value: string): void {
    const name = value.trim();

    if (!name) {
      return;
    }

    this.router.navigate(['/products'], { queryParams: { name },});
    this.menuOpen.set(false);
  }

  openCart(): void {
    if (this.auth.isLoggedIn()) {
      this.router.navigate(['/cart']);
    } else {
      this.authModal.open('login', '/cart');
    }

    this.menuOpen.set(false);
  }

  openAuthModal(): void {
    this.authModal.open('login');
    this.menuOpen.set(false);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
