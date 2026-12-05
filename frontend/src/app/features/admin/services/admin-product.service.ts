import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AdminProductQuery,
  AdminProductRequest,
  Category,
  ImportProductsResult,
  PageResponse,
  ProductCard,
  ProductDetails,
} from '../../../shared/models/product.model';

@Injectable({ providedIn: 'root' })
export class AdminProductService {
  private readonly http = inject(HttpClient);

  getAdminProducts(query: AdminProductQuery = {}): Observable<PageResponse<ProductCard>> {
    let params = new HttpParams()
      .set('page', query.page ?? 0)
      .set('size', query.size ?? 12);

    const name = query.name?.trim();
    if (name) {
      params = params.set('name', name);
    }
    if (query.categoryId !== undefined && query.categoryId !== null) {
      params = params.set('categoryId', query.categoryId);
    }
    if (query.active !== undefined && query.active !== null) {
      params = params.set('active', query.active);
    }

    return this.http.get<PageResponse<ProductCard>>('/api/products/admin', { params });
  }

  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>('/api/categories');
  }

  getProduct(id: number): Observable<ProductDetails> {
    return this.http.get<ProductDetails>(`/api/products/${id}`);
  }

  createProduct(payload: AdminProductRequest): Observable<ProductDetails> {
    return this.http.post<ProductDetails>('/api/products', payload);
  }

  updateProduct(id: number, payload: AdminProductRequest): Observable<ProductDetails> {
    return this.http.put<ProductDetails>(`/api/products/${id}`, payload);
  }

  updateProductStatus(id: number, active: boolean): Observable<ProductDetails> {
    return this.http.patch<ProductDetails>(`/api/products/${id}/status`, { active });
  }

  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(`/api/products/${id}`);
  }

  importProducts(file: File): Observable<ImportProductsResult> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ImportProductsResult>('/api/products/import', formData);
  }
}
