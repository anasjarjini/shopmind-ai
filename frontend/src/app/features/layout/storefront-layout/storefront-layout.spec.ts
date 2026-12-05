import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { StorefrontLayout } from './storefront-layout';

describe('StorefrontLayout', () => {
  let component: StorefrontLayout;
  let fixture: ComponentFixture<StorefrontLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StorefrontLayout],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(StorefrontLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
