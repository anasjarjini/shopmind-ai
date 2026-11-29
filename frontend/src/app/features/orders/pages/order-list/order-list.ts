import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order, OrderStatus } from '../../../../shared/models/order.model';
import { formatPrice } from '../../../../shared/utils/format-price';
import { OrderService } from '../../services/order.service';

@Component({
  selector: 'app-order-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './order-list.html',
})
export class OrderListPage implements OnInit {
  private readonly orderService = inject(OrderService);
  readonly formatPrice = formatPrice;
  readonly productImages = this.orderService.productImages;

  readonly status = signal<'loading' | 'loaded' | 'error'>('loading');
  readonly orders = signal<Order[]>([]);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);

  ngOnInit(): void {
    this.loadOrders(0);
  }

  loadOrders(page: number): void {
    this.status.set('loading');
    this.orderService.getOrders(page, 10).subscribe({
      next: (res) => {
        this.orders.set(res.content);
        this.page.set(res.number);
        this.totalPages.set(res.totalPages);
        this.totalElements.set(res.totalElements);
        this.status.set('loaded');

        const productIds = res.content.flatMap((o) => o.items.map((i) => i.productId));
        this.orderService.loadProductImages(productIds);
      },
      error: () => this.status.set('error'),
    });
  }

  statusLabel(status: OrderStatus): string {
    const labels: Record<OrderStatus, string> = {
      PENDING: 'Pending payment',
      PAID: 'Paid',
      SHIPPED: 'Shipped',
      DELIVERED: 'Delivered',
      CANCELLED: 'Cancelled',
      REFUNDED: 'Refunded',
      RETURNED: 'Returned',
    };
    return labels[status] ?? status;
  }

  statusClass(status: OrderStatus): string {
    const classes: Record<OrderStatus, string> = {
      PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
      PAID: 'bg-blue-50 text-blue-800 border-blue-200',
      SHIPPED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      DELIVERED: 'bg-green-50 text-green-800 border-green-200',
      CANCELLED: 'bg-red-50 text-red-700 border-red-200',
      REFUNDED: 'bg-purple-50 text-purple-800 border-purple-200',
      RETURNED: 'bg-slate-100 text-slate-700 border-slate-200',
    };
    return classes[status] ?? 'bg-slate-100 text-slate-700';
  }

  formatDate(iso: string): string {
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  }
}
