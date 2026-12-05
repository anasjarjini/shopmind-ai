import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminProductService } from './admin-product.service';

describe('AdminProductService', () => {
  let service: AdminProductService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminProductService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('requests admin products with optional search, category, and active filters', () => {
    service.getAdminProducts({ name: 'mouse', categoryId: 4, active: false, page: 1, size: 12 }).subscribe();

    const req = httpTesting.expectOne(
      (r) =>
        r.url === '/api/products/admin' &&
        r.params.get('name') === 'mouse' &&
        r.params.get('categoryId') === '4' &&
        r.params.get('active') === 'false' &&
        r.params.get('page') === '1' &&
        r.params.get('size') === '12',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ content: [], totalElements: 0, totalPages: 0, number: 1, size: 12, numberOfElements: 0, first: false, last: true, empty: true });
  });

  it('toggles active status via PATCH /api/products/:id/status', () => {
    service.updateProductStatus(42, false).subscribe();

    const req = httpTesting.expectOne('/api/products/42/status');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ active: false });
    req.flush({});
  });

  it('uploads JSON file via multipart POST /api/products/import', () => {
    const file = new File(['{"products":[]}'], 'products.json', { type: 'application/json' });
    service.importProducts(file).subscribe();

    const req = httpTesting.expectOne('/api/products/import');
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    req.flush({ totalInFile: 0, imported: 0, skippedExisting: 0, skippedDuplicatesInFile: 0, message: 'ok' });
  });
});
