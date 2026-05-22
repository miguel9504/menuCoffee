import { Component, inject, computed } from '@angular/core';
import { MenuService } from '../../core/services/menu.service';
import { MenuItem } from '../../core/models/menu-data.model';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-public-menu',
  imports: [RouterLink],
  templateUrl: './public-menu.component.html',
  styleUrl: './public-menu.component.scss',
})
export class PublicMenuComponent {
  private menuService = inject(MenuService);

  categories = this.menuService.categories;

  getItems(categoryId: string): MenuItem[] {
    return this.menuService.getAvailableItemsByCategory(categoryId);
  }

  formatPrice(precio: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(precio);
  }
}
