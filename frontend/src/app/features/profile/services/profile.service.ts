import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthService } from '../../auth/services/auth.service';
import { UpdateProfileRequest, User } from '../../../shared/models/user.model';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  getProfile(): Observable<User> {
    return this.http.get<User>('/api/users/profile').pipe(
      tap((user) => this.authService.currentUser.set(user)),
    );
  }

  updateProfile(payload: UpdateProfileRequest): Observable<User> {
    return this.http.put<User>('/api/users/profile', payload).pipe(
      tap((user) => this.authService.currentUser.set(user)),
    );
  }
}
