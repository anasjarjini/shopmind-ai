import { Component, DestroyRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { distinctUntilChanged, map, switchMap } from 'rxjs';
import { NotificationService } from '../../../../core/services/notification.service';
import { CancelReason, Order, OrderStatus } from '../../../../shared/models/order.model';
import { formatPrice } from '../../../../shared/utils/format-price';
import { PaymentCardForm } from '../../components/payment-card-form/payment-card-form';
import { OrderService } from '../../services/order.service';

@Component({
  selector: 'app-order-details',
  standalone: true,
  imports: [RouterLink, FormsModule, PaymentCardForm],
  templateUrl: './order-details.html',
})
export class OrderDetailsPage implements OnInit {
  @ViewChild(PaymentCardForm) cardForm?: PaymentCardForm;

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly orderService = inject(OrderService);
  private readonly notification = inject(NotificationService);
  readonly formatPrice = formatPrice;
  readonly productImages = this.orderService.productImages;

  readonly status = signal<'loading' | 'loaded' | 'error'>('loading');
  readonly order = signal<Order | null>(null);
  readonly busy = signal(false);
  readonly cardValid = signal(false);
  readonly confirmCancel = signal(false);
  cancelReason: CancelReason = 'CHANGED_MIND';

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((id) => {
        if (!id) {
          this.status.set('error');
          return;
        }
        this.loadOrder(id);
      });
  }

  loadOrder(id: string): void {
    this.status.set('loading');
    this.orderService.getOrder(id).subscribe({
      next: (order) => {
        this.order.set(order);
        this.status.set('loaded');
        this.orderService.loadProductImages(order.items.map((i) => i.productId));
      },
      error: () => this.status.set('error'),
    });
  }

  payNow(): void {
    const current = this.order();
    if (!current || current.status !== 'PENDING' || this.busy()) {
      return;
    }

    if (!this.cardValid()) {
      this.cardForm?.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.orderService
      .initiatePayment(current.id)
      .pipe(switchMap((payment) => this.orderService.confirmMockPayment(payment.id, true)))
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.notification.success('Payment confirmed successfully!');
          this.loadOrder(current.id);
        },
        error: (err) => {
          this.busy.set(false);
          const msg = err?.error?.error ?? err?.error?.message ?? 'Payment failed.';
          this.notification.error(msg);
        },
      });
  }

  cancelOrder(): void {
    const current = this.order();
    if (!current || current.status !== 'PENDING' || this.busy()) {
      return;
    }

    this.busy.set(true);
    this.confirmCancel.set(false);
    this.orderService.cancelOrder(current.id, this.cancelReason).subscribe({
      next: (updated) => {
        this.order.set(updated);
        this.busy.set(false);
        this.notification.info('Order cancelled.');
      },
      error: (err) => {
        this.busy.set(false);
        const msg = err?.error?.error ?? err?.error?.message ?? 'Could not cancel order.';
        this.notification.error(msg);
      },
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
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date(iso));
  }
}
