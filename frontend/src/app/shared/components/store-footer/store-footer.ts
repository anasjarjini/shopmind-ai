import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-store-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './store-footer.html',
})
export class StoreFooter {
  readonly currentYear = new Date().getFullYear();
}
