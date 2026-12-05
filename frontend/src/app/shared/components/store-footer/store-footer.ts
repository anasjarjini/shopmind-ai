import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthModalService } from '../../../core/services/auth-modal.service';

@Component({
  selector: 'app-store-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './store-footer.html',
})
export class StoreFooter {
  private readonly authModal = inject(AuthModalService);
  readonly currentYear = new Date().getFullYear();

  openAuth(mode: 'login' | 'register'): void {
    this.authModal.open(mode);
  }
}
