import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({providedIn: 'root',})
export class UserInteractionService {
  private readonly http = inject(HttpClient);

  trackView(productId: number) {
    return this.http.post<void>('/api/interactions', {
      productId,
      eventType: 'VIEW',
    });
  }

  addFavorite(productId: number) {
    return this.http.post<void>('/api/interactions', {
      productId,
      eventType: 'FAVORITE',
    });
  }
}
