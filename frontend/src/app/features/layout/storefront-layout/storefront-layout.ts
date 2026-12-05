import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { StoreHeader } from '../../../shared/components/store-header/store-header';
import { StoreFooter } from '../../../shared/components/store-footer/store-footer';


@Component({
  selector: 'app-storefront-layout',
  standalone: true,
  imports: [RouterOutlet, StoreHeader, StoreFooter],
  templateUrl: './storefront-layout.html',
})


export class StorefrontLayout {}
