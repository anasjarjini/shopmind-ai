import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Home } from './home';
import { ProductCard } from '../../../shared/models/product.model';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('requests three products per required category and renders no more than nine', () => {
    fixture.detectChanges();

    const requests = httpTesting.match(request => request.url === '/api/products');
    expect(requests).toHaveLength(3);
    expect(component.sections().every(section => section.status === 'loading')).toBe(true);

    for (const categoryId of [2, 3, 4]) {
      const request = requests.find(
        item => item.request.params.get('categoryId') === String(categoryId),
      );

      expect(request).toBeDefined();
      expect(request!.request.params.get('page')).toBe('0');
      expect(request!.request.params.get('size')).toBe('3');

      const products = Array.from({ length: 4 }, (_, index) =>
        createProduct(categoryId * 10 + index, categoryId),
      );
      request!.flush({ content: products });
    }

    expect(component).toBeTruthy();
    expect(component.sections().map(section => section.products.length)).toEqual([3, 3, 3]);
    expect(component.sections().reduce((total, section) => total + section.products.length, 0)).toBe(9);
  });

  it('shows an error for a failed category and retries only that category', () => {
    fixture.detectChanges();
    const requests = httpTesting.match(request => request.url === '/api/products');

    requests.find(item => item.request.params.get('categoryId') === '2')!
      .flush({ message: 'Unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    requests.find(item => item.request.params.get('categoryId') === '3')!
      .flush({ content: [] });
    requests.find(item => item.request.params.get('categoryId') === '4')!
      .flush({ content: [] });

    expect(component.sections().map(section => section.status)).toEqual([
      'error',
      'loaded',
      'loaded',
    ]);

    component.retrySection(2);
    const retry = httpTesting.expectOne(
      request => request.url === '/api/products' && request.params.get('categoryId') === '2',
    );
    expect(retry.request.params.get('size')).toBe('3');
    retry.flush({ content: [createProduct(21, 2)] });

    expect(component.sections()[0].status).toBe('loaded');
    expect(component.sections()[0].products).toHaveLength(1);
    expect(component.sections()[1].products).toHaveLength(0);
    expect(component.sections()[2].products).toHaveLength(0);
  });

  function createProduct(id: number, categoryId: number): ProductCard {
    return {
      id,
      name: `Product ${id}`,
      brand: 'Brand',
      price: 99,
      stock: 1,
      active: true,
      categoryId,
      categoryName: null,
      mainImageUrl: null,
      amazonRating: null,
      ratingCount: null,
    };
  }
});
