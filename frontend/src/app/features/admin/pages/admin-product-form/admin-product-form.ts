import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of } from 'rxjs';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  AdminProductRequest,
  Category,
  ProductDetails,
} from '../../../../shared/models/product.model';
import { AdminProductService } from '../../services/admin-product.service';

function distinctImageUrlsValidator(control: AbstractControl): ValidationErrors | null {
  const array = control as FormArray;
  const urls = array.controls
    .map((group) => String(group.get('imageUrl')?.value ?? '').trim())
    .filter((url) => url.length > 0);
  if (urls.length < 3) return null;
  return new Set(urls).size === 3 ? null : { duplicateImages: true };
}

@Component({
  selector: 'app-admin-product-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './admin-product-form.html',
})
export class AdminProductFormPage {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly adminService = inject(AdminProductService);
  private readonly notification = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly productId = signal<number | null>(null);
  readonly isEditMode = computed(() => this.productId() !== null);
  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);

  readonly form = this.fb.group({
    name: ['', [Validators.required]],
    brand: ['', [Validators.required]],
    category: ['', [Validators.required]],
    price: [null as number | null, [Validators.required, Validators.min(0.01)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    active: [true],
    store: [''],
    description: [''],
    amazonAsin: ['', [Validators.pattern(/^[A-Za-z0-9]{10}$/)]],
    amazonRating: [null as number | null, [Validators.min(0), Validators.max(5)]],
    ratingCount: [null as number | null, [Validators.min(0)]],
    dateFirstAvailable: [''],
    images: this.fb.array(
      [1, 2, 3].map((position) => this.createImageGroup(position)),
      [distinctImageUrlsValidator],
    ),
  });

  get imagesArray(): FormArray<FormGroup> {
    return this.form.get('images') as FormArray<FormGroup>;
  }

  constructor() {
    const rawId = this.route.snapshot.paramMap.get('id');
    const parsedId = rawId !== null ? Number(rawId) : null;

    if (rawId !== null && (parsedId === null || !Number.isInteger(parsedId) || parsedId <= 0)) {
      this.loading.set(false);
      this.loadError.set('Invalid product ID.');
      return;
    }

    this.productId.set(parsedId);

    const categories$ = this.adminService.getCategories().pipe(
      catchError(() => of([] as Category[])),
    );
    const product$ = parsedId !== null ? this.adminService.getProduct(parsedId) : of(null);

    forkJoin({ categories: categories$, product: product$ })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ categories, product }) => {
          this.categories.set(categories);
          if (product) {
            this.patchForm(product);
          } else if (categories.length > 0) {
            this.form.patchValue({ category: categories[0].name });
          }
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loadError.set(this.extractMessage(err, 'Unable to load product details.'));
          this.loading.set(false);
        },
      });
  }

  onSubmit(): void {
    this.submitError.set(null);
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const asin = raw.amazonAsin?.trim();

    const payload: AdminProductRequest = {
      name: String(raw.name ?? '').trim(),
      brand: String(raw.brand ?? '').trim(),
      category: String(raw.category ?? '').trim(),
      price: Number(raw.price),
      stock: Number(raw.stock ?? 0),
      active: Boolean(raw.active),
      store: raw.store?.trim() || null,
      description: raw.description?.trim() || null,
      amazonAsin: asin ? asin.toUpperCase() : null,
      amazonRating:
        raw.amazonRating !== null && raw.amazonRating !== undefined && String(raw.amazonRating) !== ''
          ? Number(raw.amazonRating)
          : null,
      ratingCount:
        raw.ratingCount !== null && raw.ratingCount !== undefined && String(raw.ratingCount) !== ''
          ? Number(raw.ratingCount)
          : null,
      dateFirstAvailable: raw.dateFirstAvailable?.trim() || null,
      images: this.imagesArray.controls.map((group, idx) => ({
        position: idx + 1,
        imageUrl: String(group.get('imageUrl')?.value ?? '').trim(),
        variant: String(group.get('variant')?.value ?? '').trim() || null,
        sourceResolution: String(group.get('sourceResolution')?.value ?? '').trim() || null,
      })),
    };

    this.submitting.set(true);
    const id = this.productId();
    const request$ =
      id !== null
        ? this.adminService.updateProduct(id, payload)
        : this.adminService.createProduct(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.submitting.set(false);
        this.notification.success(
          id !== null ? 'Product updated successfully.' : 'Product created successfully.',
        );
        void this.router.navigate(['/admin/products']);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const message = this.extractMessage(err, 'Failed to save product.');
        this.submitError.set(message);
        this.notification.error(message);
      },
    });
  }

  hasError(controlName: string): boolean {
    const control = this.form.get(controlName);
    return Boolean(control && control.invalid && (control.touched || control.dirty));
  }

  hasImageError(index: number): boolean {
    const control = this.imagesArray.at(index).get('imageUrl');
    return Boolean(control && control.invalid && (control.touched || control.dirty));
  }

  private createImageGroup(position: number): FormGroup {
    return this.fb.group({
      position: [position],
      imageUrl: ['', [Validators.required]],
      variant: [''],
      sourceResolution: [''],
    });
  }

  private patchForm(product: ProductDetails): void {
    this.form.patchValue({
      name: product.name,
      brand: product.brand,
      category: product.categoryName ?? '',
      price: product.price,
      stock: product.stock ?? 0,
      active: product.active ?? true,
      store: product.store ?? '',
      description: product.description ?? '',
      amazonAsin: product.amazonAsin ?? '',
      amazonRating: product.amazonRating ?? null,
      ratingCount: product.ratingCount ?? null,
      dateFirstAvailable: product.dateFirstAvailable ?? '',
    });

    const sortedImages = [...(product.images ?? [])].sort((a, b) => a.position - b.position);
    this.imagesArray.controls.forEach((group, idx) => {
      const existing = sortedImages[idx];
      if (existing) {
        group.patchValue({
          position: idx + 1,
          imageUrl: existing.imageUrl,
          variant: existing.variant ?? '',
          sourceResolution: existing.sourceResolution ?? '',
        });
      }
    });
  }

  private extractMessage(err: any, fallback: string): string {
    if (!err?.error) return fallback;
    if (typeof err.error === 'string') return err.error;
    if (err.error.details && typeof err.error.details === 'object') {
      const firstDetail = Object.values(err.error.details)[0];
      if (typeof firstDetail === 'string') return firstDetail;
    }
    return err.error.error ?? err.error.message ?? fallback;
  }
}
