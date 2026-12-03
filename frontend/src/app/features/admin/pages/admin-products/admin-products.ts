import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, merge, of, switchMap, tap } from 'rxjs';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  Category,
  ImportProductsResult,
  PageResponse,
  ProductCard,
} from '../../../../shared/models/product.model';
import { formatPrice } from '../../../../shared/utils/format-price';
import { AdminProductService } from '../../services/admin-product.service';

type StatusFilter = 'all' | 'active' | 'inactive';

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [RouterLink, FormsModule],
  templateUrl: './admin-products.html',
})
export class AdminProductsPage {
  private readonly adminService = inject(AdminProductService);
  private readonly notification = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadTrigger = new Subject<void>();

  readonly pageSize = 12;
  readonly formatPrice = formatPrice;

  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly pageData = signal<PageResponse<ProductCard> | null>(null);

  readonly searchInput = signal('');
  readonly appliedSearch = signal('');
  readonly selectedCategoryId = signal<number | null>(null);
  readonly statusFilter = signal<StatusFilter>('all');
  readonly page = signal(0);

  readonly togglingId = signal<number | null>(null);
  readonly deleteTarget = signal<ProductCard | null>(null);
  readonly deleting = signal(false);
  readonly deleteConflictMessage = signal<string | null>(null);

  readonly importOpen = signal(false);
  readonly selectedFile = signal<File | null>(null);
  readonly importing = signal(false);
  readonly importResult = signal<ImportProductsResult | null>(null);
  readonly importError = signal<string | null>(null);

  readonly products = computed(() => this.pageData()?.content ?? []);
  readonly totalElements = computed(() => this.pageData()?.totalElements ?? 0);
  readonly totalPages = computed(() => Math.max(1, this.pageData()?.totalPages ?? 1));

  readonly pageNumbers = computed(() => {
    const total = this.totalPages();
    const current = this.page() + 1;
    const start = Math.max(1, Math.min(current - 2, total - 4));
    return Array.from({ length: Math.min(5, total) }, (_, i) => start + i);
  });

  readonly resultStart = computed(() => {
    const total = this.totalElements();
    if (total === 0) return 0;
    return this.page() * this.pageSize + 1;
  });

  readonly resultEnd = computed(() =>
    Math.min((this.page() + 1) * this.pageSize, this.totalElements()),
  );

  constructor() {
    this.adminService
      .getCategories()
      .pipe(
        catchError(() => of([] as Category[])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((categories) => this.categories.set(categories));

    merge(of(undefined), this.reloadTrigger)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.loadError.set(null);
        }),
        switchMap(() => {
          const status = this.statusFilter();
          const active = status === 'all' ? null : status === 'active';
          return this.adminService
            .getAdminProducts({
              name: this.appliedSearch() || null,
              categoryId: this.selectedCategoryId(),
              active,
              page: this.page(),
              size: this.pageSize,
            })
            .pipe(
              catchError((err: unknown) => {
                this.loadError.set(this.extractMessage(err, 'Unable to load products.'));
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((response) => {
        if (response) {
          this.pageData.set(response);
        }
        this.loading.set(false);
      });
  }

  applySearch(): void {
    this.appliedSearch.set(this.searchInput().trim());
    this.page.set(0);
    this.reloadTrigger.next();
  }

  onCategoryChange(rawValue: string): void {
    const parsed = rawValue === '' ? null : Number(rawValue);
    this.selectedCategoryId.set(parsed !== null && Number.isFinite(parsed) ? parsed : null);
    this.page.set(0);
    this.reloadTrigger.next();
  }

  onStatusChange(value: StatusFilter): void {
    this.statusFilter.set(value);
    this.page.set(0);
    this.reloadTrigger.next();
  }

  resetFilters(): void {
    this.searchInput.set('');
    this.appliedSearch.set('');
    this.selectedCategoryId.set(null);
    this.statusFilter.set('all');
    this.page.set(0);
    this.reloadTrigger.next();
  }

  goToPage(zeroBasedPage: number): void {
    const clamped = Math.max(0, Math.min(zeroBasedPage, this.totalPages() - 1));
    if (clamped === this.page()) return;
    this.page.set(clamped);
    this.reloadTrigger.next();
  }

  toggleActive(product: ProductCard): void {
    if (this.togglingId() !== null) return;
    this.togglingId.set(product.id);
    const nextActive = !product.active;

    this.adminService
      .updateProductStatus(product.id, nextActive)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.togglingId.set(null);
          this.notification.success(
            nextActive ? 'Product activated.' : 'Product deactivated.',
          );
          this.reloadTrigger.next();
        },
        error: (err: unknown) => {
          this.togglingId.set(null);
          this.notification.error(this.extractMessage(err, 'Could not update product status.'));
        },
      });
  }

  openDeleteModal(product: ProductCard): void {
    this.deleteTarget.set(product);
    this.deleteConflictMessage.set(null);
  }

  closeDeleteModal(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
    this.deleteConflictMessage.set(null);
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteConflictMessage.set(null);

    this.adminService
      .deleteProduct(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deleting.set(false);
          this.deleteTarget.set(null);
          this.notification.success(`"${target.name}" was deleted.`);
          if (this.products().length === 1 && this.page() > 0) {
            this.page.update((p) => p - 1);
          }
          this.reloadTrigger.next();
        },
        error: (err: any) => {
          this.deleting.set(false);
          const msg = this.extractMessage(err, 'Could not delete this product.');
          if (err?.status === 409) {
            this.deleteConflictMessage.set(msg);
          } else {
            this.notification.error(msg);
          }
        },
      });
  }

  deactivateFromConflict(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.adminService
      .updateProductStatus(target.id, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deleting.set(false);
          this.deleteTarget.set(null);
          this.deleteConflictMessage.set(null);
          this.notification.success(`"${target.name}" was deactivated.`);
          this.reloadTrigger.next();
        },
        error: (err: unknown) => {
          this.deleting.set(false);
          this.notification.error(this.extractMessage(err, 'Could not deactivate product.'));
        },
      });
  }

  toggleImportPanel(): void {
    this.importOpen.update((open) => !open);
    this.importError.set(null);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.selectedFile.set(file);
    this.importError.set(null);
    this.importResult.set(null);
  }

  submitImport(): void {
    const file = this.selectedFile();
    if (!file || this.importing()) return;

    this.importing.set(true);
    this.importError.set(null);
    this.importResult.set(null);

    this.adminService
      .importProducts(file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.importing.set(false);
          this.importResult.set(result);
          this.selectedFile.set(null);
          this.notification.success(`${result.imported} product(s) imported.`);
          this.page.set(0);
          this.reloadTrigger.next();
        },
        error: (err: unknown) => {
          this.importing.set(false);
          const msg = this.extractMessage(err, 'JSON import failed.');
          this.importError.set(msg);
          this.notification.error(msg);
        },
      });
  }

  reload(): void {
    this.reloadTrigger.next();
  }

  private extractMessage(err: any, fallback: string): string {
    if (!err?.error) return fallback;
    if (typeof err.error === 'string') return err.error;
    return err.error.error ?? err.error.message ?? fallback;
  }
}
