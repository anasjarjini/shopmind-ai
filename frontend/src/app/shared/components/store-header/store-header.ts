import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../features/auth/services/auth.service';

@Component({
  selector: 'app-store-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './store-header.html',
})


export class StoreHeader {

  private readonly router = inject(Router);

  readonly auth = inject(AuthService);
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
      this.router.navigate(['/auth/login']);
    }

    this.menuOpen.set(false);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
