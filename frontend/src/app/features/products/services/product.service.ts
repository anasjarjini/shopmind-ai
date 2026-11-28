import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PageResponse, ProductCard, ProductDetails, RecommendedProduct } from '../../../shared/models/product.model';

export interface ProductQuery {
  categoryId?: number | null;
  page?: number;
  size?: number;
}


@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);

  getProducts(query: ProductQuery = {}): Observable<PageResponse<ProductCard>> {
    let params = new HttpParams().set('page', query.page ?? 0).set('size', query.size ?? 12);

    if (query.categoryId !== undefined && query.categoryId !== null) {
      params = params.set('categoryId', query.categoryId);
    }

    return this.http.get<PageResponse<ProductCard>>('/api/products', { params });
  }

  searchProducts(name: string, page = 0, size = 12): Observable<PageResponse<ProductCard>> {
    const params = new HttpParams().set('name', name).set('page', page).set('size', size);
    return this.http.get<PageResponse<ProductCard>>('/api/products/search', { params });
  }

  getProduct(id: number): Observable<ProductDetails> {
    return this.http.get<ProductDetails>(`/api/products/${id}`);
  }

  getRecommendations(productId: number,limit = 5,sameCategory = true,): Observable<RecommendedProduct[]> {
    const params = new HttpParams().set('limit', limit).set('sameCategory', sameCategory);
    return this.http.get<RecommendedProduct[]>(`/api/products/${productId}/recommendations`, {params,});
  }
  
}
