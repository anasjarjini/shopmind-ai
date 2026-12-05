import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class StorageService {
  readonly accessToken = signal<string | null>(this.get<string>('access_token'));

  get<T>(key: string): T | null {
    try {
      const val = localStorage.getItem(key);
      return val !== null ? JSON.parse(val) : null;
    } catch {
      return null;
    }
  }

  set<T>(key: string, value: T): void {
    localStorage.setItem(key, JSON.stringify(value));
    if (key === 'access_token') {
      this.accessToken.set(typeof value === 'string' ? value : null);
    }
  }

  remove(key: string): void {
    localStorage.removeItem(key);
    if (key === 'access_token') {
      this.accessToken.set(null);
    }
  }
}
