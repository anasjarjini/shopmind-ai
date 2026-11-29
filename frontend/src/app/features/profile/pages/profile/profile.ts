import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NotificationService } from '../../../../core/services/notification.service';
import { StorageService } from '../../../../core/services/storage.service';
import { UpdateProfileRequest, User } from '../../../../shared/models/user.model';
import { AuthService } from '../../../auth/services/auth.service';
import { ProfileService } from '../../services/profile.service';

type ProfileTab = 'info' | 'security';

export interface ActiveSessionView {
  id: string;
  device: string;
  browser: string;
  startedAt: string;
  current: boolean;
}

const SPECIAL_CHAR_REGEX = /[@$!%*?&#^()_+\-=\[\]{};':"\\|,.<>\/]/;

function passwordStrength(control: AbstractControl): ValidationErrors | null {
  const v = control.value as string;
  if (!v) return null;
  const ok = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_+\-=\[\]{};':"\\|,.<>\/]).{8,}$/.test(v);
  return ok ? null : { passwordStrength: true };
}

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('newPassword')?.value;
  const cpw = group.get('confirmPassword')?.value;
  return pw === cpw ? null : { passwordsMismatch: true };
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './profile.html',
})
export class Profile implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly profileService = inject(ProfileService);
  private readonly notification = inject(NotificationService);
  private readonly storage = inject(StorageService);
  readonly authService = inject(AuthService);

  readonly activeTab = signal<ProfileTab>('info');
  readonly status = signal<'loading' | 'loaded' | 'error'>('loading');
  readonly user = signal<User | null>(null);

  readonly savingProfile = signal(false);
  readonly savingPassword = signal(false);
  readonly passwordSuccess = signal<string | null>(null);
  readonly showCurrentPassword = signal(false);
  readonly showNewPassword = signal(false);
  readonly confirmLogoutAll = signal(false);
  readonly activeSessions = signal<ActiveSessionView[]>([]);

  readonly initials = computed(() => {
    const name = this.user()?.fullName?.trim() || this.authService.currentUser()?.fullName?.trim() || '';
    if (!name) return 'U';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  });

  readonly profileForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    phone: [''],
    city: [''],
    address: [''],
  });

  readonly passwordForm = this.fb.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8), passwordStrength]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  get fullName() {
    return this.profileForm.get('fullName')!;
  }
  get currentPassword() {
    return this.passwordForm.get('currentPassword')!;
  }
  get newPassword() {
    return this.passwordForm.get('newPassword')!;
  }
  get confirmPassword() {
    return this.passwordForm.get('confirmPassword')!;
  }

  get passwordRules() {
    const v = this.newPassword.value ?? '';
    return [
      { label: 'At least 8 characters', met: v.length >= 8 },
      { label: 'An uppercase letter (A-Z)', met: /[A-Z]/.test(v) },
      { label: 'A lowercase letter (a-z)', met: /[a-z]/.test(v) },
      { label: 'A digit (0-9)', met: /\d/.test(v) },
      { label: 'A special character (@$!%*?&#...)', met: SPECIAL_CHAR_REGEX.test(v) },
    ];
  }

  get strengthScore(): number {
    return this.passwordRules.filter((r) => r.met).length;
  }

  get strengthLabel(): string {
    const labels = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
    return labels[this.strengthScore] ?? '';
  }

  get strengthColor(): string {
    const colors = ['', 'bg-red-500', 'bg-orange-400', 'bg-yellow-400', 'bg-green-500', 'bg-green-600'];
    return colors[this.strengthScore] ?? '';
  }

  get showMismatchError(): boolean {
    const hasConfirmValue = Boolean(this.confirmPassword.value);
    return (
      (hasConfirmValue || this.confirmPassword.dirty || this.confirmPassword.touched) &&
      this.passwordForm.hasError('passwordsMismatch')
    );
  }

  get showMatchSuccess(): boolean {
    return (
      Boolean(this.newPassword.value) &&
      Boolean(this.confirmPassword.value) &&
      !this.passwordForm.hasError('passwordsMismatch')
    );
  }

  ngOnInit(): void {
    this.loadProfile();
    this.loadCurrentSessionInfo();
  }

  loadProfile(): void {
    this.status.set('loading');
    this.profileService.getProfile().subscribe({
      next: (user) => {
        this.user.set(user);
        this.profileForm.patchValue({
          fullName: user.fullName ?? '',
          phone: user.phone ?? '',
          city: user.city ?? '',
          address: user.address ?? '',
        });
        this.status.set('loaded');
      },
      error: () => {
        this.status.set('error');
      },
    });
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.savingProfile.set(true);
    const raw = this.profileForm.value;
    const payload: UpdateProfileRequest = {
      fullName: (raw.fullName ?? '').trim(),
      phone: raw.phone?.trim() || null,
      city: raw.city?.trim() || null,
      address: raw.address?.trim() || null,
    };

    this.profileService.updateProfile(payload).subscribe({
      next: (updated) => {
        this.user.set(updated);
        this.profileForm.patchValue({
          fullName: updated.fullName ?? '',
          phone: updated.phone ?? '',
          city: updated.city ?? '',
          address: updated.address ?? '',
        });
        this.savingProfile.set(false);
        this.notification.success('Profile updated successfully.');
      },
      error: (err) => {
        this.savingProfile.set(false);
        const msg = err?.error?.error ?? err?.error?.message ?? 'Could not update profile.';
        this.notification.error(msg);
      },
    });
  }

  onPasswordInput(): void {
    if (this.passwordSuccess()) {
      this.passwordSuccess.set(null);
    }
  }

  savePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.savingPassword.set(true);
    this.passwordSuccess.set(null);
    const currentPw = this.currentPassword.value ?? '';
    const newPw = this.newPassword.value ?? '';

    this.authService.changePassword(currentPw, newPw).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.passwordForm.reset();
        this.passwordSuccess.set('Your password has been updated successfully.');
      },
      error: () => {
        this.savingPassword.set(false);
      },
    });
  }

  logout(): void {
    this.authService.logout();
  }

  requestLogoutAll(): void {
    this.confirmLogoutAll.set(true);
  }

  cancelLogoutAll(): void {
    this.confirmLogoutAll.set(false);
  }

  confirmAndLogoutAll(): void {
    this.confirmLogoutAll.set(false);
    this.authService.logoutAll();
  }

  private loadCurrentSessionInfo(): void {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const startedIso = this.storage.get<string>('session_started_at') ?? new Date().toISOString();
    const formattedDate = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(startedIso));

    this.activeSessions.set([
      {
        id: 'current',
        device: this.detectDevice(ua),
        browser: this.detectBrowser(ua),
        startedAt: formattedDate,
        current: true,
      },
    ]);
  }

  private detectDevice(ua: string): string {
    if (/Android/i.test(ua)) return 'Android Mobile';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Device';
    if (/Windows/i.test(ua)) return 'Windows PC';
    if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac (macOS)';
    if (/Linux/i.test(ua)) return 'Linux Desktop';
    return 'Unknown Device';
  }

  private detectBrowser(ua: string): string {
    if (/Edg\//i.test(ua)) return 'Microsoft Edge';
    if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return 'Opera';
    if (/Firefox\//i.test(ua)) return 'Mozilla Firefox';
    if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) return 'Google Chrome';
    if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) return 'Apple Safari';
    return 'Web Browser';
  }
}
