import { Component, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { NotificationService } from '../../../../core/services/notification.service';
import { formatPrice } from '../../../../shared/utils/format-price';
import { CartService } from '../../../cart/services/cart.service';
import { ProfileService } from '../../../profile/services/profile.service';
import { PaymentCardForm } from '../../components/payment-card-form/payment-card-form';
import { OrderService } from '../../services/order.service';

type PaymentChoice = 'MOCK_SUCCESS' | 'PAY_LATER';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PaymentCardForm],
  templateUrl: './checkout.html',
})
export class CheckoutPage implements OnInit {
  @ViewChild(PaymentCardForm) cardForm?: PaymentCardForm;

  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly profileService = inject(ProfileService);
  private readonly orderService = inject(OrderService);
  private readonly notification = inject(NotificationService);
  readonly cartService = inject(CartService);
  readonly formatPrice = formatPrice;

  readonly submitting = signal(false);
  readonly paymentChoice = signal<PaymentChoice>('MOCK_SUCCESS');
  readonly cardValid = signal(false);

  readonly shippingForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required]],
    city: ['', [Validators.required]],
    address: ['', [Validators.required]],
  });

  get fullName() {
    return this.shippingForm.get('fullName')!;
  }
  get phone() {
    return this.shippingForm.get('phone')!;
  }
  get city() {
    return this.shippingForm.get('city')!;
  }
  get address() {
    return this.shippingForm.get('address')!;
  }

  ngOnInit(): void {
    this.cartService.loadCart();
    this.profileService.getProfile().subscribe({
      next: (user) => {
        this.shippingForm.patchValue({
          fullName: user.fullName ?? '',
          phone: user.phone ?? '',
          city: user.city ?? '',
          address: user.address ?? '',
        });
      },
    });
  }

  placeOrder(): void {
    if (this.shippingForm.invalid) {
      this.shippingForm.markAllAsTouched();
      return;
    }

    if (this.paymentChoice() === 'MOCK_SUCCESS' && !this.cardValid()) {
      this.cardForm?.markAllAsTouched();
      return;
    }

    if (this.cartService.cart().items.length === 0) {
      this.notification.error('Your cart is empty.');
      this.router.navigate(['/cart']);
      return;
    }

    this.submitting.set(true);

    // Save shipping details to profile if updated, then create order
    const shipping = this.shippingForm.value;
    this.profileService
      .updateProfile({
        fullName: (shipping.fullName ?? '').trim(),
        phone: shipping.phone?.trim() || null,
        city: shipping.city?.trim() || null,
        address: shipping.address?.trim() || null,
      })
      .pipe(switchMap(() => this.orderService.checkout()))
      .subscribe({
        next: (order) => {
          if (this.paymentChoice() === 'MOCK_SUCCESS') {
            this.orderService
              .initiatePayment(order.id)
              .pipe(switchMap((payment) => this.orderService.confirmMockPayment(payment.id, true)))
              .subscribe({
                next: () => {
                  this.submitting.set(false);
                  this.notification.success('Order confirmed and paid successfully!');
                  this.router.navigate(['/orders', order.id]);
                },
                error: () => {
                  this.submitting.set(false);
                  this.notification.info('Order created, but payment is still pending.');
                  this.router.navigate(['/orders', order.id]);
                },
              });
          } else {
            this.submitting.set(false);
            this.notification.success('Order placed (pending payment).');
            this.router.navigate(['/orders', order.id]);
          }
        },
        error: (err) => {
          this.submitting.set(false);
          const msg = err?.error?.error ?? err?.error?.message ?? 'Error placing your order.';
          this.notification.error(msg);
        },
      });
  }
}
