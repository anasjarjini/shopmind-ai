import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin.guard';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { StorefrontLayout } from './features/layout/storefront-layout/storefront-layout';

export const routes: Routes = [
  {
    path: '',
    component: StorefrontLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./features/home/home/home').then((m) => m.Home),
        pathMatch: 'full',
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./features/products/pages/product-list/product-list').then((m) => m.ProductList),
      },
      {
        path: 'products/:id',
        loadComponent: () =>
          import('./features/products/pages/product-details/product-details').then(
            (m) => m.ProductDetails,
          ),
      },
      {
        path: 'best-seller',
        loadComponent: () => import('./features/best-seller/best-seller').then((m) => m.BestSeller),
      },
      {
        path: 'contact',
        loadComponent: () => import('./features/contact/contact').then((m) => m.ContactPage),
      },
      {
        path: 'profile',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/profile/pages/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'cart',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/cart/pages/cart/cart').then((m) => m.CartPage),
      },
      {
        path: 'checkout',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/orders/pages/checkout/checkout').then((m) => m.CheckoutPage),
      },
      {
        path: 'orders',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/orders/pages/order-list/order-list').then((m) => m.OrderListPage),
      },
      {
        path: 'orders/:id',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/orders/pages/order-details/order-details').then(
            (m) => m.OrderDetailsPage,
          ),
      },
      {
        path: 'admin/products',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/admin-products/admin-products').then(
            (m) => m.AdminProductsPage,
          ),
      },
      {
        path: 'admin/products/new',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/admin-product-form/admin-product-form').then(
            (m) => m.AdminProductFormPage,
          ),
      },
      {
        path: 'admin/products/:id/edit',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/admin-product-form/admin-product-form').then(
            (m) => m.AdminProductFormPage,
          ),
      },
    ],
  },
  {
    path: 'auth',
    canActivate: [guestGuard],
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
