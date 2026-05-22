import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Category, MenuItem, MenuData } from '../models/menu-data.model';
import { forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';

// DTOs del backend POS (misma estructura que kepplerCoffeShop)
interface ProductDTO {
  id: number;
  code: string;
  name: string;
  price: number;
  stock: number;
  minStock: number;
  taxId: number | null;
  categoryId: number | null;
  active: boolean;
}

interface CategoryDTO {
  id: number;
  name: string;
  description: string | null;
}

interface TaxDTO {
  id: number;
  name: string;
  percentage: number;
}

// Iconos por defecto para categorías conocidas
const CATEGORY_ICONS: Record<string, string> = {
  'cold brew': '🧊',
  'bebidas calientes': '☕',
  'bebidas calientes con espresso': '☕',
  'bebidas frias': '🥤',
  'bebidas frías': '🥤',
  'bebidas frias con espresso': '❄️',
  'bebidas frías con espresso': '❄️',
  'infusiones calientes': '🍵',
  'tes': '🍵',
  'pasteleria': '🥐',
  'pastelería': '🥐',
  'reposteria': '🍰',
  'repostería': '🍰',
  'waffles': '🧇',
  'tortas': '🎂',
  'empanadas': '🥟',
  'sanduches': '🥪',
  'combos calientes': '☕',
  'combos frios': '🧊',
  'combos fríos': '🧊',
  'frapeados y smoothies': '🍹',
  'bebidas especiales': '🍹',
  'cervezas': '🍺',
  'otras bebidas': '🥛',
  'licores y otros': '🍷',
  'adicionales': '➕',
  'para acompañar': '🍽️',
  'para compartir': '🍽️',
  'postres': '🍮',
};

const STORAGE_KEY = 'menuCoffeeData';
const CACHE_KEY = 'menuCoffeeAPICache';
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutos

@Injectable({
  providedIn: 'root'
})
export class MenuService {
  private readonly API_URL = '/api/v1';
  private http = inject(HttpClient);

  // Signals para reactividad
  private _data = signal<MenuData>({ categories: [], items: [] });
  private _isLoading = signal<boolean>(true);

  // Computed signals públicos
  readonly categories = computed(() =>
    [...this._data().categories].sort((a, b) => a.orden - b.orden)
  );

  readonly allItems = computed(() => this._data().items);
  readonly isLoading = computed(() => this._isLoading());

  constructor() {
    // Cargar caché inmediatamente si existe
    const cached = this.getFromCache();
    if (cached) {
      this._data.set(cached);
      this._isLoading.set(false);
    }

    // Siempre intentar refrescar desde la API
    this.loadFromAPI();
  }

  // --- Lectura ---
  getItemsByCategory(categoryId: string): MenuItem[] {
    return this._data().items.filter(item => item.categoryId === categoryId);
  }

  getAvailableItemsByCategory(categoryId: string): MenuItem[] {
    return this._data().items.filter(
      item => item.categoryId === categoryId && item.disponible
    );
  }

  getCategoryById(id: string): Category | undefined {
    return this._data().categories.find(c => c.id === id);
  }

  // --- Carga desde API POS ---
  loadFromAPI(): void {
    this._isLoading.set(true);

    forkJoin({
      products: this.http.get<ProductDTO[]>(`${this.API_URL}/products`),
      categories: this.http.get<CategoryDTO[]>(`${this.API_URL}/categories`),
      taxes: this.http.get<TaxDTO[]>(`${this.API_URL}/taxes`),
    }).pipe(
      map(({ products, categories, taxes }) =>
        this.buildMenuData(products, categories, taxes)
      )
    ).subscribe({
      next: (menuData) => {
        this._data.set(menuData);
        this.saveToCache(menuData);
        this._isLoading.set(false);
        console.info('✅ Menú cargado desde API POS');
      },
      error: (err) => {
        console.error('❌ Error cargando menú desde API POS:', err);
        // Si no hay caché cargado, intentar localStorage legacy
        if (this._data().categories.length === 0) {
          const legacy = this.loadLegacyData();
          if (legacy) {
            this._data.set(legacy);
          }
        }
        this._isLoading.set(false);
      },
    });
  }

  // --- Construir MenuData desde respuesta del backend ---
  private buildMenuData(
    products: ProductDTO[],
    categories: CategoryDTO[],
    taxes: TaxDTO[]
  ): MenuData {
    // Mapas
    const categoryMap = new Map<number, string>();
    for (const cat of categories) {
      categoryMap.set(cat.id, cat.name);
    }

    const taxMap = new Map<number, number>();
    for (const tax of taxes) {
      taxMap.set(tax.id, tax.percentage);
    }

    // Solo productos activos
    const activeProducts = products.filter(p => p.active);

    // Agrupar por categoría
    const catOrder = new Map<string, number>();
    const catItems = new Map<string, MenuItem[]>();
    let orderCounter = 1;

    for (const product of activeProducts) {
      const categoryName = product.categoryId
        ? categoryMap.get(product.categoryId) || 'Otros'
        : 'Otros';

      const slug = this.generateSlug(categoryName);

      if (!catOrder.has(slug)) {
        catOrder.set(slug, orderCounter++);
        catItems.set(slug, []);
      }

      catItems.get(slug)!.push({
        id: `pos-${product.id}`,
        nombre: product.name,
        descripcion: '',
        precio: this.getPriceWithTax(product.price, product.taxId, taxMap),
        categoryId: slug,
        disponible: true,
      });
    }

    // Construir categorías
    const menuCategories: Category[] = [];
    for (const [slug, orden] of catOrder.entries()) {
      const originalName = this.findOriginalName(slug, categories, categoryMap);
      menuCategories.push({
        id: slug,
        nombre: originalName.toUpperCase(),
        icono: this.getIconForCategory(originalName),
        orden,
      });
    }

    // Construir items
    const menuItems: MenuItem[] = [];
    for (const items of catItems.values()) {
      menuItems.push(...items);
    }

    return { categories: menuCategories, items: menuItems };
  }

  private findOriginalName(
    slug: string,
    dtoCategories: CategoryDTO[],
    categoryMap: Map<number, string>
  ): string {
    for (const cat of dtoCategories) {
      if (this.generateSlug(cat.name) === slug) {
        return cat.name;
      }
    }
    return slug;
  }

  private getPriceWithTax(
    price: number,
    taxId: number | null,
    taxMap: Map<number, number>
  ): number {
    if (!taxId) return price;
    const percentage = taxMap.get(taxId);
    if (!percentage) return price;
    return Math.round(price * (1 + percentage / 100));
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }

  private getIconForCategory(name: string): string {
    const lower = name.toLowerCase().trim();
    return CATEGORY_ICONS[lower] || '🍽️';
  }

  // --- Caché API ---
  private getFromCache(): MenuData | null {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const cached = JSON.parse(raw);
      const age = Date.now() - cached.timestamp;
      if (age > CACHE_DURATION_MS) {
        localStorage.removeItem(CACHE_KEY);
        return null;
      }
      return cached.data as MenuData;
    } catch {
      return null;
    }
  }

  private saveToCache(data: MenuData): void {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ timestamp: Date.now(), data })
      );
    } catch {
      // localStorage lleno
    }
  }

  // Fallback: datos de localStorage legacy (del admin viejo)
  private loadLegacyData(): MenuData | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as MenuData;
    } catch {}
    return null;
  }
}
