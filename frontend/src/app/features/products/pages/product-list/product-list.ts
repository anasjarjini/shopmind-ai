import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Observable,
  Subject,
  catchError,
  distinctUntilChanged,
  forkJoin,
  map,
  merge,
  of,
  switchMap,
  tap,
} from 'rxjs';

import { ProductCard } from '../../../../shared/models/product.model';
import { formatPrice } from '../../../../shared/utils/format-price';
import { ProductService } from '../../services/product.service';

type CatalogStatus = 'loading' | 'loaded' | 'error';
type SortOption = 'default' | 'price-asc' | 'price-desc' | 'name-asc';
type ViewMode = 'grid' | 'list';

interface CatalogQuery {
  categoryId: number | null;
  name: string | null;
}

interface CatalogState {
  status: CatalogStatus;
  products: ProductCard[];
}

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './product-list.html',
})
export class ProductList {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly retryRequest = new Subject<void>();

  /** API: getProductCards() / searchProductCards() limitent size à 48. */
  private readonly apiPageSize = 48;
  readonly pageSize = 12;
  readonly formatPrice = formatPrice;

  readonly categories = [
    { id: 2, label: 'Ordinateurs portables' },
    { id: 3, label: 'Smartphones' },
    { id: 4, label: 'Accessoires' },
    { id: 5, label: 'Composants PC' },
    { id: 6, label: 'Moniteurs' },
  ];

  readonly state = signal<CatalogState>({ status: 'loading', products: [] });
  readonly activeQuery = signal<CatalogQuery>({ categoryId: null, name: null });
  readonly searchText = signal('');
  readonly mobileFiltersOpen = signal(false);
  readonly showAllBrands = signal(false);

  readonly selectedBrands = signal<string[]>([]);
  readonly minPrice = signal<number | null>(null);
  readonly maxPrice = signal<number | null>(null);
  readonly sortBy = signal<SortOption>('default');
  readonly viewMode = signal<ViewMode>('grid');
  readonly page = signal(1);

  readonly title = computed(() => {
    const query = this.activeQuery();
    if (query.name) return 'Résultats de recherche';
    if (query.categoryId !== null) {
      return (
        this.categories.find((c) => c.id === query.categoryId)?.label ?? 'Produits de la catégorie'
      );
    }
    return 'Tous les produits';
  });

  readonly subtitle = computed(() => {
    const query = this.activeQuery();
    return query.name
      ? `Résultats pour « ${query.name} »`
      : 'Explorez notre sélection high-tech et trouvez votre prochain équipement.';
  });

  /** Facettes calculées sur TOUS les produits de la catégorie/recherche chargée. */
  readonly brands = computed(() => {
    const counts = new Map<string, number>();
    for (const product of this.state().products) {
      const brand = product.brand?.trim() || 'Autre';
      counts.set(brand, (counts.get(brand) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
  });

  readonly visibleBrands = computed(() =>
    this.showAllBrands() ? this.brands() : this.brands().slice(0, 6),
  );

  readonly maxAvailablePrice = computed(() => {
    const highest = this.state().products.reduce(
      (max, product) => Math.max(max, Number(product.price) || 0),
      0,
    );
    return Math.max(1, Math.ceil(highest / 100) * 100);
  });

  readonly sliderValue = computed(() => this.maxPrice() ?? this.maxAvailablePrice());

  readonly filteredProducts = computed(() => {
    const brands = new Set(this.selectedBrands());
    const minimum = this.minPrice();
    const maximum = this.maxPrice();

    const result = this.state().products.filter((product) => {
      const price = Number(product.price);
      const brand = product.brand?.trim() || 'Autre';
      return (
        (brands.size === 0 || brands.has(brand)) &&
        (minimum === null || price >= minimum) &&
        (maximum === null || price <= maximum)
      );
    });

    switch (this.sortBy()) {
      case 'price-asc':
        return result.sort((a, b) => Number(a.price) - Number(b.price));
      case 'price-desc':
        return result.sort((a, b) => Number(b.price) - Number(a.price));
      case 'name-asc':
        return result.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      default:
        return result; // Ordre renvoyé par Spring Boot
    }
  });

  readonly resultCount = computed(() => this.filteredProducts().length);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.resultCount() / this.pageSize)));
  readonly visibleProducts = computed(() => {
    const offset = (this.page() - 1) * this.pageSize;
    return this.filteredProducts().slice(offset, offset + this.pageSize);
  });
  readonly resultStart = computed(() =>
    this.resultCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1,
  );
  readonly resultEnd = computed(() => Math.min(this.page() * this.pageSize, this.resultCount()));

  readonly pageNumbers = computed(() => {
    const total = this.totalPages();
    const start = Math.max(1, Math.min(this.page() - 2, total - 4));
    return Array.from({ length: Math.min(5, total) }, (_, i) => start + i);
  });

  readonly localFilterCount = computed(
    () =>
      this.selectedBrands().length +
      (this.minPrice() !== null ? 1 : 0) +
      (this.maxPrice() !== null ? 1 : 0),
  );

  constructor() {
    const routeChanges = this.route.queryParamMap.pipe(
      map((params) => {
        const rawCategory = params.get('categoryId');
        const parsedCategory = rawCategory === null ? null : Number(rawCategory);
        const name = params.get('name')?.trim() || null;
        return {
          // La recherche prend la priorité si les deux paramètres sont présents.
          categoryId:
            name === null &&
            parsedCategory !== null &&
            Number.isSafeInteger(parsedCategory) &&
            parsedCategory > 0
              ? parsedCategory
              : null,
          name,
        } satisfies CatalogQuery;
      }),
      distinctUntilChanged((a, b) => a.categoryId === b.categoryId && a.name === b.name),
      map((query) => ({ query, resetFilters: true })),
    );

    const retries = this.retryRequest.pipe(
      map(() => ({ query: this.activeQuery(), resetFilters: false })),
    );

    merge(routeChanges, retries)
      .pipe(
        tap(({ query, resetFilters }) => {
          this.activeQuery.set(query);
          this.state.set({ status: 'loading', products: [] });
          if (resetFilters) {
            this.searchText.set(query.name ?? '');
            this.resetLocalFilters();
            this.mobileFiltersOpen.set(false);
          }
        }),
        switchMap(({ query }) =>
          this.loadEntireResult(query).pipe(
            map((products) => ({ status: 'loaded' as const, products })),
            catchError((error: unknown) => {
              console.error('Impossible de charger le catalogue ShopMind.', error);
              return of({ status: 'error' as const, products: [] as ProductCard[] });
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => this.state.set(state));
  }

  /** Charge toutes les pages de l'API afin que filtres/tri soient globaux, pas limités aux 12 premiers. */
  private loadEntireResult(query: CatalogQuery): Observable<ProductCard[]> {
    const loadPage = (page: number) =>
      query.name
        ? this.productService.searchProducts(query.name, page, this.apiPageSize)
        : this.productService.getProducts({
            categoryId: query.categoryId,
            page,
            size: this.apiPageSize,
          });

    return loadPage(0).pipe(
      switchMap((first) => {
        const totalPages = Math.max(1, first.totalPages);
        if (totalPages === 1) return of(first.content);
        const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => loadPage(i + 1));
        return forkJoin(remainingPages).pipe(
          map((pages) => [first.content, ...pages.map((p) => p.content)].flat()),
        );
      }),
    );
  }

  toggleBrand(brand: string): void {
    this.selectedBrands.update((current) =>
      current.includes(brand) ? current.filter((item) => item !== brand) : [...current, brand],
    );
    this.page.set(1);
  }

  setMinPrice(raw: string): void {
    this.minPrice.set(this.parsePrice(raw));
    this.page.set(1);
  }

  setMaxPrice(raw: string): void {
    this.maxPrice.set(this.parsePrice(raw));
    this.page.set(1);
  }

  setSliderMax(raw: string): void {
    const value = Number(raw);
    this.maxPrice.set(value >= this.maxAvailablePrice() ? null : value);
    this.page.set(1);
  }

  private parsePrice(raw: string): number | null {
    if (raw.trim() === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  setSort(raw: string): void {
    const options: SortOption[] = ['default', 'price-asc', 'price-desc', 'name-asc'];
    if (options.includes(raw as SortOption)) this.sortBy.set(raw as SortOption);
    this.page.set(1);
  }

  setView(mode: ViewMode): void {
    this.viewMode.set(mode);
  }

  goToPage(value: number): void {
    const page = Math.max(1, Math.min(value, this.totalPages()));
    this.page.set(page);
    document
      .getElementById('catalog-results')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  retry(): void {
    this.retryRequest.next();
  }

  resetLocalFilters(): void {
    this.selectedBrands.set([]);
    this.minPrice.set(null);
    this.maxPrice.set(null);
    this.sortBy.set('default');
    this.page.set(1);
    this.showAllBrands.set(false);
  }

  clearAll(): void {
    this.resetLocalFilters();
    void this.router.navigate(['/products']);
  }

  submitSearch(event: Event): void {
    event.preventDefault();
    const name = this.searchText().trim();
    void this.router.navigate(['/products'], {
      queryParams: name ? { name } : {},
    });
  }
}
