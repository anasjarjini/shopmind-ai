import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ProductService } from '../products/services/product.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card';
import { ProductCard } from '../../shared/models/product.model';

@Component({
  selector: 'app-best-seller',
  standalone: true,
  imports: [ProductCardComponent, RouterLink],
  templateUrl: './best-seller.html',
  styleUrl: './best-seller.css',
})


export class BestSeller implements OnInit {
  private readonly productService = inject(ProductService);

  readonly products = signal<ProductCard[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading.set(true);
    this.error.set(false);

    this.productService.getProducts({page: 0,size: 12,})
      .subscribe({
        next: (response) => {
          this.products.set(response.content);
          this.loading.set(false);
        },
        error: (err) => {
          console.error('Failed to load best sellers', err);
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }
}


