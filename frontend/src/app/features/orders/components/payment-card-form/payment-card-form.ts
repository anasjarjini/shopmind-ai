import { Component, DestroyRef, OnInit, inject, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

function cardNumberValidator(control: AbstractControl): ValidationErrors | null {
  const digits = String(control.value ?? '').replace(/\s+/g, '');
  if (!digits) return null;
  return /^\d{16}$/.test(digits) ? null : { cardDigits: true };
}

function expiryValidator(control: AbstractControl): ValidationErrors | null {
  const val = String(control.value ?? '').trim();
  if (!val) return null;
  return /^\d{2}\/\d{2}$/.test(val) ? null : { expiryFormat: true };
}

@Component({
  selector: 'app-payment-card-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './payment-card-form.html',
})
export class PaymentCardForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly validChange = output<boolean>();

  readonly form = this.fb.group({
    cardHolder: ['', [Validators.required, Validators.minLength(2)]],
    cardNumber: ['', [Validators.required, cardNumberValidator]],
    expiry: ['', [Validators.required, expiryValidator]],
    cvv: ['', [Validators.required, Validators.pattern(/^\d{3,4}$/)]],
  });

  get cardHolder() {
    return this.form.get('cardHolder')!;
  }
  get cardNumber() {
    return this.form.get('cardNumber')!;
  }
  get expiry() {
    return this.form.get('expiry')!;
  }
  get cvv() {
    return this.form.get('cvv')!;
  }

  ngOnInit(): void {
    this.validChange.emit(this.form.valid);
    this.form.statusChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.validChange.emit(this.form.valid));
  }

  onCardNumberInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, 16);
    const formatted = digitsOnly.replace(/(.{4})/g, '$1 ').trim();
    if (this.cardNumber.value !== formatted) {
      this.cardNumber.setValue(formatted);
    }
    if (input.value !== formatted) {
      input.value = formatted;
    }
  }

  onExpiryInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, 4);
    const formatted =
      digitsOnly.length > 2 ? `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}` : digitsOnly;
    if (this.expiry.value !== formatted) {
      this.expiry.setValue(formatted);
    }
    if (input.value !== formatted) {
      input.value = formatted;
    }
  }

  onCvvInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, 4);
    if (this.cvv.value !== digitsOnly) {
      this.cvv.setValue(digitsOnly);
    }
    if (input.value !== digitsOnly) {
      input.value = digitsOnly;
    }
  }

  markAllAsTouched(): void {
    this.form.markAllAsTouched();
  }

  isValid(): boolean {
    return this.form.valid;
  }
}
