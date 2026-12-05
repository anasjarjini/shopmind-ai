import { Component, HostListener, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { AuthModalMode, AuthModalService } from '../../../../core/services/auth-modal.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuthService } from '../../services/auth.service';

const SPECIAL_CHAR_REGEX = /[@$!%*?&#^()_+\-=\[\]{};':"\\|,.<>\/]/;

function passwordStrength(control: AbstractControl): ValidationErrors | null {
  const v = control.value as string;
  if (!v) return null;
  const ok = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_+\-=\[\]{};':"\\|,.<>\/]).{8,}$/.test(v);
  return ok ? null : { passwordStrength: true };
}

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('password')?.value;
  const cpw = group.get('confirmPassword')?.value;
  return pw === cpw ? null : { passwordsMismatch: true };
}

@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './auth-modal.html',
})
export class AuthModal {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);
  readonly authModal = inject(AuthModalService);

  readonly loading = signal(false);
  readonly showLoginPassword = signal(false);
  readonly showRegisterPassword = signal(false);
  readonly forgotSent = signal(false);

  readonly loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  readonly registerForm = this.fb.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8), passwordStrength]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  readonly forgotForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  get loginEmail() {
    return this.loginForm.get('email')!;
  }
  get loginPassword() {
    return this.loginForm.get('password')!;
  }
  get regFullName() {
    return this.registerForm.get('fullName')!;
  }
  get regEmail() {
    return this.registerForm.get('email')!;
  }
  get regPassword() {
    return this.registerForm.get('password')!;
  }
  get regConfirmPassword() {
    return this.registerForm.get('confirmPassword')!;
  }
  get forgotEmail() {
    return this.forgotForm.get('email')!;
  }

  get passwordRules() {
    const v = this.regPassword.value ?? '';
    return [
      { label: '8+ characters', met: v.length >= 8 },
      { label: 'Uppercase', met: /[A-Z]/.test(v) },
      { label: 'Lowercase', met: /[a-z]/.test(v) },
      { label: 'Digit', met: /\d/.test(v) },
      { label: 'Special character', met: SPECIAL_CHAR_REGEX.test(v) },
    ];
  }

  get strengthScore(): number {
    return this.passwordRules.filter((r) => r.met).length;
  }

  get showRegisterMismatch(): boolean {
    const hasValue = Boolean(this.regConfirmPassword.value);
    return (
      (hasValue || this.regConfirmPassword.dirty || this.regConfirmPassword.touched) &&
      this.registerForm.hasError('passwordsMismatch')
    );
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.authModal.isOpen()) {
      this.close();
    }
  }

  switchMode(mode: AuthModalMode): void {
    this.authModal.mode.set(mode);
    this.forgotSent.set(false);
    this.loading.set(false);
  }

  close(): void {
    this.forgotSent.set(false);
    this.loading.set(false);
    this.authModal.close();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  submitLogin(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.authService
      .login(this.loginForm.value as { email: string; password: string })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.notification.success('Welcome back! Signed in successfully.');
          const redirect = this.authModal.consumeRedirect();
          this.authModal.close();
          if (redirect) {
            this.router.navigateByUrl(redirect);
          }
        },
        error: () => this.loading.set(false),
      });
  }

  submitRegister(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    const { fullName, email, password } = this.registerForm.value as {
      fullName: string;
      email: string;
      password: string;
    };

    this.authService.register({ fullName: fullName.trim(), email: email.trim(), password }).subscribe({
      next: () => {
        this.loading.set(false);
        this.notification.success('Account created! Welcome to ShopMind.');
        const redirect = this.authModal.consumeRedirect();
        this.authModal.close();
        if (redirect) {
          this.router.navigateByUrl(redirect);
        }
      },
      error: () => this.loading.set(false),
    });
  }

  submitForgot(): void {
    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    const email = (this.forgotEmail.value ?? '').trim();
    this.authService.forgotPassword(email).subscribe({
      next: () => {
        this.loading.set(false);
        this.forgotSent.set(true);
        this.notification.success('If an account exists, a reset link has been sent.');
      },
      error: () => this.loading.set(false),
    });
  }
}
