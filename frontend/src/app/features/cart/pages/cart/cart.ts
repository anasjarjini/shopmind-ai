import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatPrice } from '../../../../shared/utils/format-price';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './cart.html',
})
export class CartPage implements OnInit {
  readonly cartService = inject(CartService);
  readonly formatPrice = formatPrice;

  readonly busyProductId = signal<number | null>(null);
  readonly confirmClear = signal(false);

  ngOnInit(): void {
    this.cartService.loadCart();
  }

  updateQuantity(productId: number, quantity: number): void {
    if (quantity < 0 || quantity > 99 || this.busyProductId() !== null) {
      return;
    }
    this.busyProductId.set(productId);
    this.cartService.updateQuantity(productId, quantity).subscribe({
      next: () => this.busyProductId.set(null),
      error: () => this.busyProductId.set(null),
    });
  }

  removeItem(productId: number): void {
    if (this.busyProductId() !== null) {
      return;
    }
    this.busyProductId.set(productId);
    this.cartService.removeItem(productId).subscribe({
      next: () => this.busyProductId.set(null),
      error: () => this.busyProductId.set(null),
    });
  }

  clearCart(): void {
    this.confirmClear.set(false);
    this.cartService.clearCart().subscribe();
  }
}
