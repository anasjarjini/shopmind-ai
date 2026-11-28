import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, map, merge, of, switchMap, tap } from 'rxjs';
import { formatPrice } from '../../../../shared/utils/format-price';

import {ProductDetails as ProductDetailsModel,RecommendedProduct,} from '../../../../shared/models/product.model';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './product-details.html',
})
export class ProductDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);

  private currentId: number | null = null;

  // Produit et état de chargement
  readonly product = signal<ProductDetailsModel | null>(null);
  readonly status = signal<'loading' | 'loaded' | 'error'>('loading');

  // Galerie photos
  readonly selectedImageIndex = signal(0);
  readonly imageUnavailable = signal(false);

  readonly secondaryImages = computed(() =>
    this.images()
      .map((image, index) => ({ image, index }))
      .filter((item) => item.index !== this.selectedImageIndex()),
  );

  readonly images = computed(() =>
    [...(this.product()?.images ?? [])]
      .filter((image) => Boolean(image.imageUrl))
      .sort((a, b) => a.position - b.position),
  );

  readonly selectedImage = computed(() => this.images()[this.selectedImageIndex()] ?? null);

  // Recommandations IA
  readonly recommendations = signal<RecommendedProduct[]>([]);
  readonly recommendationsStatus = signal<'loading' | 'loaded' | 'error'>('loading');

  readonly formatPrice = formatPrice;

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => {
          const rawId = params.get('id');

          if (rawId === null) {
            return null;
          }

          const id = Number(rawId);

          return Number.isSafeInteger(id) && id > 0 ? id : null;
        }),

        distinctUntilChanged(),

        // Réinitialiser la page quand le produit change
        tap((id) => {
          this.currentId = id;

          this.product.set(null);
          this.status.set('loading');

          this.selectedImageIndex.set(0);
          this.imageUnavailable.set(false);

          this.recommendations.set([]);
          this.recommendationsStatus.set(id === null ? 'error' : 'loading');
        }),

        // Lancer les appels HTTP
        switchMap((id) => {
          if (id === null) {
            return of({ kind: 'product' as const, product: null });
          }

          return merge(
            this.productService.getProduct(id).pipe(
              map((product) => ({
                kind: 'product' as const,
                product,
              })),

              catchError((error: unknown) => {
                console.error('Erreur de chargement du produit', error);

                return of({
                  kind: 'product' as const,
                  product: null,
                });
              }),
            ),

            // 2. Charger les recommandations IA
            this.productService.getRecommendations(id, 6, true).pipe(
              map((recommendations) => ({
                kind: 'recommendations' as const,
                recommendations,
                failed: false,
              })),

              catchError((error: unknown) => {
                console.error('Erreur des recommandations IA', error);

                return of({
                  kind: 'recommendations' as const,
                  recommendations: [] as RecommendedProduct[],
                  failed: true,
                });
              }),
            ),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )

      .subscribe((result) => {
        if (result.kind === 'product') {
          this.product.set(result.product);

          this.status.set(result.product ? 'loaded' : 'error');
        } else {
          this.recommendations.set(result.recommendations);

          this.recommendationsStatus.set(result.failed ? 'error' : 'loaded');
        }
      });
  }

  // Choisir une miniature
  selectImage(index: number): void {
    if (!this.images()[index]) {
      return;
    }

    this.selectedImageIndex.set(index);
    this.imageUnavailable.set(false);
  }

  // Image précédente
  previousImage(): void {
    const count = this.images().length;

    if (count <= 1) {
      return;
    }

    const previous = (this.selectedImageIndex() - 1 + count) % count;

    this.selectImage(previous);
  }

  // Image suivante
  nextImage(): void {
    const count = this.images().length;

    if (count <= 1) {
      return;
    }

    const next = (this.selectedImageIndex() + 1) % count;

    this.selectImage(next);
  }

  // Réessayer le chargement du produit
  retry(): void {
    const id = this.currentId;

    if (id === null) {
      return;
    }

    this.status.set('loading');
    this.imageUnavailable.set(false);

    this.productService
      .getProduct(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (product) => {
          if (this.currentId !== id) {
            return;
          }

          this.product.set(product);
          this.selectedImageIndex.set(0);
          this.status.set('loaded');
        },

        error: (error: unknown) => {
          if (this.currentId !== id) {
            return;
          }

          console.error('Erreur du produit', error);
          this.status.set('error');
        },
      });
  }

  // Réessayer uniquement les recommandations IA
  retryRecommendations(): void {
    const id = this.currentId;

    if (id === null) {
      return;
    }

    this.recommendationsStatus.set('loading');

    this.productService
      .getRecommendations(id, 5, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (recommendations) => {
          if (this.currentId !== id) {
            return;
          }

          this.recommendations.set(recommendations);
          this.recommendationsStatus.set('loaded');
        },

        error: (error: unknown) => {
          if (this.currentId !== id) {
            return;
          }

          console.error('Erreur des recommandations', error);
          this.recommendationsStatus.set('error');
        },
      });
  }
}
