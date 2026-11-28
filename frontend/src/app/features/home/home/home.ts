import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, map, catchError, of } from 'rxjs';
import { ProductCardComponent } from '../../../shared/components/product-card/product-card';
import { ProductCard } from '../../../shared/models/product.model';
import { ProductService } from '../../products/services/product.service';

type SectionStatus = 'loading' | 'loaded' | 'error';

interface ProductSection {
  id: number;
  title: string;
  subtitle: string;
  products: ProductCard[];
  status: SectionStatus;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  private readonly productService = inject(ProductService);

  readonly skeletonCards = [1, 2, 3];

  readonly categories = [
    {
      id: 2,
      name: 'Ordinateurs portables',
      image: '/pc.png',
    },
    {
      id: 3,
      name: 'Smartphones',
      image: '/smartphone.png',
    },
    {
      id: 4,
      name: 'Accessoires',
      image: '/OIP.png',
    },
    {
      id: 5,
      name: 'Composants PC',
      image: '/piece_pc.png',
    },
    {
      id: 6,
      name: 'Moniteurs',
      image: '/monitors.png',
    },
  ];

  readonly sections = signal<ProductSection[]>([
    {
      id: 4,
      title: 'Accessoires',
      subtitle: 'Complétez votre équipement high-tech',
      products: [],
      status: 'loading',
    },
    {
      id: 2,
      title: 'Ordinateurs portables',
      subtitle: 'Trouvez le PC adapté à vos besoins',
      products: [],
      status: 'loading',
    },
    {
      id: 3,
      title: 'Smartphones',
      subtitle: 'Découvrez notre sélection de téléphones',
      products: [],
      status: 'loading',
    },
  ]);

  ngOnInit(): void {
    this.loadSections();
  }

  loadSections(): void {
    this.sections.update((sections) =>
      sections.map((section) => ({ ...section, products: [], status: 'loading' })),
    );

    forkJoin(this.sections().map((section) => this.fetchSection(section.id))).subscribe(
      (results) => {
        this.sections.update((sections) =>
          sections.map((section) => {
            const result = results.find((item) => item.id === section.id);
            return result
              ? { ...section, products: result.products, status: result.status }
              : section;
          }),
        );
      },
    );
  }

  retrySection(sectionId: number): void {
    this.sections.update((sections) =>
      sections.map((section) =>
        section.id === sectionId ? { ...section, products: [], status: 'loading' } : section,
      ),
    );

    this.fetchSection(sectionId).subscribe((result) => {
      this.sections.update((sections) =>
        sections.map((section) =>
          section.id === sectionId
            ? { ...section, products: result.products, status: result.status }
            : section,
        ),
      );
    });
  }

  private fetchSection(sectionId: number) {
    return this.productService.getProducts({ categoryId: sectionId, page: 0, size: 3 }).pipe(
      map((response) => ({
        id: sectionId,
        products: response.content.slice(0, 3),
        status: 'loaded' as const,
      })),
      catchError((error: unknown) => {
        console.error(`Could not load products for category ${sectionId}.`, error);
        return of({ id: sectionId, products: [], status: 'error' as const });
      }),
    );
  }
}
