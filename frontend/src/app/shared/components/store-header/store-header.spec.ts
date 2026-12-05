import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { StoreHeader } from './store-header';

describe('StoreHeader', () => {
  let component: StoreHeader;
  let fixture: ComponentFixture<StoreHeader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StoreHeader],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(StoreHeader);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
