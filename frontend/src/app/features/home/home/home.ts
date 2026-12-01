
import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal
} from '@angular/core';

import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';

import {
  Observable,
  Subscription,
  forkJoin,
  of,
  map,
  switchMap,
  catchError
} from 'rxjs';

import { ProductCardComponent } from '../../../shared/components/product-card/product-card';
import { ProductCard } from '../../../shared/models/product.model';
import { ProductService } from '../../products/services/product.service';


type SectionStatus = 'loading' | 'loaded' | 'error';

type FeedMode = 'discovery' | 'personalized';

interface ProductSection {
  id: number;
  title: string;
  subtitle: string;
  products: ProductCard[];
  status: SectionStatus;
}

interface AiProduct {
  id: number;
  name: string;
  brand: string;
  price: number;
  stock: number;
  categoryId: number;
  categoryName: string;

  images?: {
    imageUrl: string;
    position: number;
  }[];
}

interface PersonalizedRecommendation {
  productId: number;
  similarityScore: number;
  reason: string;
  product: AiProduct;
}

interface HomeFeedResult {
  products: ProductCard[];
  mode: FeedMode;
}


@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    RouterLink,
    ProductCardComponent
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit, OnDestroy {

  private readonly productService = inject(ProductService);
  private readonly http = inject(HttpClient);

  private feedSubscription?: Subscription;
  private sectionsSubscription?: Subscription;

  private readonly FEED_LIMIT = 12;
  private readonly PAGE_SIZE = 48;


  readonly skeletonCards = [1, 2, 3];

  readonly feedSkeletonCards = [
    1, 2, 3, 4,
    5, 6, 7, 8,
    9, 10, 11, 12
  ];


  readonly categories = [
    {
      id: 2,
      name: 'Laptops',
      image: '/pc.png',
    },
    {
      id: 3,
      name: 'Smartphones',
      image: '/smartphone.png',
    },
    {
      id: 4,
      name: 'Accessories',
      image: '/OIP.png',
    },
    {
      id: 5,
      name: 'PC Components',
      image: '/piece_pc.png',
    },
    {
      id: 6,
      name: 'Monitors',
      image: '/monitors.png',
    },
  ];


  readonly sections = signal<ProductSection[]>([
    {
      id: 3,
      title: 'Smartphones',
      subtitle: 'Discover our selection of phones',
      products: [],
      status: 'loading',
    },
  ]);

  readonly feedProducts = signal<ProductCard[]>([]);

  readonly feedStatus = signal<SectionStatus>('loading');

  readonly feedMode = signal<FeedMode>('discovery');

  ngOnInit(): void {
    this.loadSections();
    this.loadHomeFeed();
  }


  ngOnDestroy(): void {
    this.feedSubscription?.unsubscribe();
    this.sectionsSubscription?.unsubscribe();
  }


  loadSections(): void {
    this.sectionsSubscription?.unsubscribe();
    this.sections.update(sections =>
      sections.map(section => ({
        ...section,
        products: [],
        status: 'loading' as const
      }))
    );

    this.sectionsSubscription = forkJoin(
      this.sections().map(section =>
        this.fetchSection(section.id)
      )
    ).subscribe(results => {

      this.sections.update(sections =>
        sections.map(section => {

          const result = results.find(
            item => item.id === section.id
          );

          return result
            ? {
                ...section,
                products: result.products,
                status: result.status
              }
            : section;
        })
      );

    });
  }


  // ==========================================
  // EXISTING — RETRY SECTION
  // ==========================================

  retrySection(sectionId: number): void {

    this.sections.update(sections =>
      sections.map(section =>
        section.id === sectionId
          ? {
              ...section,
              products: [],
              status: 'loading'
            }
          : section
      )
    );

    this.fetchSection(sectionId)
      .subscribe(result => {

        this.sections.update(sections =>
          sections.map(section =>
            section.id === sectionId
              ? {
                  ...section,
                  products: result.products,
                  status: result.status
                }
              : section
          )
        );

      });
  }


  // ==========================================
  // EXISTING — FETCH CATEGORY PRODUCTS
  // ==========================================

  private fetchSection(sectionId: number) {

    return this.productService.getProducts({categoryId: sectionId,page: 0,size: 4}).pipe(
      map(response => ({
        id: sectionId,
        products: response.content.slice(0, 4),
        status: 'loaded' as const
      })),

      catchError((error: unknown) => {
        console.error(`Could not load category ${sectionId}`,error);

        return of({
          id: sectionId,
          products: [] as ProductCard[],
          status: 'error' as const
        });
      })
    );
  }



  loadHomeFeed(): void {
    this.feedSubscription?.unsubscribe();
    this.feedStatus.set('loading');
    this.feedProducts.set([]);
    this.feedSubscription = this.getHomeFeed()
      .subscribe({
        next: result => {
          this.feedProducts.set(result.products);
          this.feedMode.set(result.mode);
          this.feedStatus.set('loaded');
        },

        error: error => {
          console.error('Unable to load Home recommendations',error);
          this.feedStatus.set('error');
        }

      });
  }


  // ==========================================
  // PERSONALIZED OR PUBLIC FEED
  // ==========================================

  private getHomeFeed(): Observable<HomeFeedResult> {

    // Try personalized recommendations.
    // If the visitor is not authenticated,
    // fall back to public discovery products.

    return this.http.get<PersonalizedRecommendation[]>(
      '/api/recommendations/for-you',
      {
        params: {
          limit: this.FEED_LIMIT.toString()
        }
      }
    ).pipe(

      switchMap(recommendations => {

        // No recommendations returned
        if (recommendations.length === 0) {

          return this.getDiscoveryFeed();
        }

        // No useful user history yet
        const coldStart = recommendations.every(
          recommendation =>
            recommendation.reason === 'Découverte du catalogue'
        );

        if (coldStart) {

          return this.getDiscoveryFeed();
        }

        // Personalized recommendations:
        // Keep the ranking calculated by FastAPI.
        const products = recommendations
          .slice(0, this.FEED_LIMIT)
          .map(recommendation =>
            this.toProductCard(recommendation.product)
          );

        return of({
          products,
          mode: 'personalized' as const
        });

      }),

      catchError(error => {

        // 401/403: anonymous visitor or invalid session.
        // Other errors: AI temporarily unavailable.
        // The public catalog is still available.

        if (error.status !== 401 && error.status !== 403) {
          console.warn(
            'AI unavailable. Using public selection.',
            error
          );
        }

        return this.getDiscoveryFeed();
      })
    );
  }


  // ==========================================
  // DISCOVERY — RANDOM PUBLIC PRODUCTS
  // ==========================================

  private getDiscoveryFeed(): Observable<HomeFeedResult> {

    return this.getRandomProducts().pipe(

      map(products => ({
        products,
        mode: 'discovery' as const
      }))

    );
  }


  // ==========================================
  // GET PRODUCTS FROM ENTIRE CATALOG
  // ==========================================

  private getRandomProducts(): Observable<ProductCard[]> {

    return this.productService.getProducts({
      page: 0,
      size: this.PAGE_SIZE
    }).pipe(

      switchMap(firstPage => {

        const totalPages = firstPage.totalPages;

        // Only one page
        if (totalPages <= 1) {

          return of(firstPage.content);
        }

        // Fetch remaining pages
        const requests = Array.from(
          { length: totalPages - 1 },
          (_, index) =>
            this.productService.getProducts({
              page: index + 1,
              size: this.PAGE_SIZE
            })
        );

        return forkJoin(requests).pipe(

          map(otherPages => [

            ...firstPage.content,

            ...otherPages.flatMap(page =>
              page.content
            )

          ])

        );

      }),

      map(products => {

        // Remove unavailable products
        const available = products.filter(
          product => product.stock > 0
        );

        // Random selection
        return this.shuffle(available)
          .slice(0, this.FEED_LIMIT);

      })

    );
  }


  // ==========================================
  // FISHER-YATES SHUFFLE
  // ==========================================

  private shuffle<T>(items: T[]): T[] {

    const result = [...items];

    for (
      let index = result.length - 1;
      index > 0;
      index--
    ) {

      const randomIndex = Math.floor(
        Math.random() * (index + 1)
      );

      [
        result[index],
        result[randomIndex]
      ] = [
        result[randomIndex],
        result[index]
      ];
    }

    return result;
  }


  // ==========================================
  // CONVERT AI PRODUCT TO PRODUCT CARD
  // ==========================================

  private toProductCard(
    product: AiProduct
  ): ProductCard {

    // Your AI response contains the images array.
    // ProductCard uses mainImageUrl instead.

    const sortedImages = [
      ...(product.images ?? [])
    ].sort(
      (a, b) => a.position - b.position
    );

    const mainImageUrl =
      sortedImages[0]?.imageUrl ?? null;

    return {
      ...product,
      mainImageUrl
    } as ProductCard;
  }

}
