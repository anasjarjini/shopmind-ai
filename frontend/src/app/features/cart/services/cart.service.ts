import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { NotificationService } from '../../../core/services/notification.service';
import { CartResponse } from '../../../shared/models/cart.model';
import { AuthService } from '../../auth/services/auth.service';

const EMPTY_CART: CartResponse = { items: [], total: 0 };

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  readonly cart = signal<CartResponse>(EMPTY_CART);
  readonly loading = signal(false);
  readonly itemCount = computed(() =>
    this.cart().items.reduce((sum, item) => sum + item.quantity, 0),
  );

  constructor() {
    effect(() => {
      const loggedIn = this.auth.isLoggedIn();
      untracked(() => {
        if (loggedIn) {
          this.loadCart();
        } else {
          this.cart.set(EMPTY_CART);
        }
      });
    });
  }

  loadCart(): void {
    if (!this.auth.isLoggedIn() || this.loading()) {
      if (!this.auth.isLoggedIn()) {
        this.cart.set(EMPTY_CART);
      }
      return;
    }

    this.loading.set(true);
    this.http.get<CartResponse>('/api/cart').subscribe({
      next: (res) => {
        this.cart.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  addItem(productId: number, quantity = 1): Observable<CartResponse> {
    return this.http.post<CartResponse>('/api/cart/items', { productId, quantity }).pipe(
      tap((res) => {
        this.cart.set(res);
        this.notification.success('Product added to cart.');
      }),
      catchError((err) => {
        const msg = err?.error?.error ?? err?.error?.message ?? 'Could not add item to cart.';
        this.notification.error(msg);
        return throwError(() => err);
      }),
    );
  }

  updateQuantity(productId: number, quantity: number): Observable<CartResponse> {
    return this.http.put<CartResponse>(`/api/cart/items/${productId}`, { quantity }).pipe(
      tap((res) => this.cart.set(res)),
      catchError((err) => {
        const msg = err?.error?.error ?? err?.error?.message ?? 'Could not update quantity.';
        this.notification.error(msg);
        return throwError(() => err);
      }),
    );
  }

  removeItem(productId: number): Observable<CartResponse> {
    return this.http.delete<CartResponse>(`/api/cart/items/${productId}`).pipe(
      tap((res) => {
        this.cart.set(res);
        this.notification.info('Item removed from cart.');
      }),
      catchError((err) => {
        const msg = err?.error?.error ?? err?.error?.message ?? 'Could not remove item.';
        this.notification.error(msg);
        return throwError(() => err);
      }),
    );
  }

  clearCart(): Observable<void> {
    return this.http.delete<void>('/api/cart').pipe(
      tap(() => {
        this.cart.set(EMPTY_CART);
        this.notification.info('Cart cleared.');
      }),
    );
  }

  resetLocal(): void {
    this.cart.set(EMPTY_CART);
  }
}
