import { Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatPrice } from '../../utils/format-price';
import { ProductCard } from '../../models/product.model';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './product-card.html',
})
export class ProductCardComponent {
  readonly product = input.required<ProductCard>();
  readonly priority = input(false);
  readonly imageUnavailable = signal(false);

  formatPrice = formatPrice;
}
