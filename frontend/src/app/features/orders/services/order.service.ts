import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, forkJoin, of, tap } from 'rxjs';
import { CancelReason, Order, PaymentResponse } from '../../../shared/models/order.model';
import { PageResponse } from '../../../shared/models/product.model';
import { CartService } from '../../cart/services/cart.service';
import { ProductService } from '../../products/services/product.service';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly cartService = inject(CartService);
  private readonly productService = inject(ProductService);

  /** Cache local des images produits pour les commandes */
  readonly productImages = signal<Record<number, string | null>>({});
  private readonly requestedIds = new Set<number>();

  loadProductImages(productIds: number[]): void {
    const missing = [...new Set(productIds)].filter((id) => !this.requestedIds.has(id));
    if (missing.length === 0) {
      return;
    }

    missing.forEach((id) => this.requestedIds.add(id));

    forkJoin(
      missing.map((id) =>
        this.productService.getProduct(id).pipe(
          catchError(() => of(null)),
        ),
      ),
    ).subscribe((products) => {
      const updates: Record<number, string | null> = {};
      products.forEach((product, idx) => {
        const id = missing[idx];
        if (!product) {
          updates[id] = null;
          return;
        }
        const sorted = [...(product.images ?? [])]
          .filter((img) => Boolean(img.imageUrl))
          .sort((a, b) => a.position - b.position);
        updates[id] = sorted[0]?.imageUrl ?? null;
      });
      this.productImages.update((current) => ({ ...current, ...updates }));
    });
  }

  checkout(): Observable<Order> {
    return this.http.post<Order>('/api/orders', {}).pipe(
      tap(() => this.cartService.resetLocal()),
    );
  }

  getOrders(page = 0, size = 10): Observable<PageResponse<Order>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<Order>>('/api/orders', { params });
  }

  getOrder(id: string): Observable<Order> {
    return this.http.get<Order>(`/api/orders/${id}`);
  }

  cancelOrder(id: string, reason: CancelReason = 'CHANGED_MIND'): Observable<Order> {
    return this.http.post<Order>(`/api/orders/${id}/cancel`, { reason });
  }

  initiatePayment(orderId: string): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>('/api/payments', { orderId });
  }

  confirmMockPayment(paymentId: string, success = true): Observable<PaymentResponse> {
    const params = new HttpParams().set('success', success);
    return this.http.post<PaymentResponse>(`/api/payments/${paymentId}/mock-confirm`, {}, { params });
  }
}
