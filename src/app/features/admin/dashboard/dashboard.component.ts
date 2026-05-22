import { Component, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { MenuService } from '../../../core/services/menu.service';
import { Category, MenuItem } from '../../../core/models/menu-data.model';

@Component({
  selector: 'app-dashboard',
  imports: [FormsModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private authService = inject(AuthService);
  private menuService = inject(MenuService);
  private router = inject(Router);

  categories = this.menuService.categories;
  activeTab = signal<string>('');

  // Formulario para nuevo producto
  newItemNombre = signal('');
  newItemDescripcion = signal('');
  newItemPrecio = signal<number>(0);

  // Formulario para nueva categoría
  showNewCategoryForm = signal(false);
  newCatNombre = signal('');
  newCatIcono = signal('🍽️');

  // Edición inline
  editingItemId = signal<string | null>(null);
  editNombre = signal('');
  editDescripcion = signal('');
  editPrecio = signal<number>(0);

  // Toast
  toastMessage = signal('');
  toastVisible = signal(false);

  currentItems = computed(() => {
    const catId = this.activeTab();
    if (!catId) return [];
    return this.menuService.getItemsByCategory(catId);
  });

  constructor() {
    const cats = this.categories();
    if (cats.length > 0) {
      this.activeTab.set(cats[0].id);
    }
  }

  selectTab(id: string): void {
    this.activeTab.set(id);
    this.cancelEdit();
  }

  // --- CRUD Productos ---
  addItem(): void {
    const nombre = this.newItemNombre().trim();
    const precio = this.newItemPrecio();
    if (!nombre || precio <= 0) return;

    this.menuService.addItem({
      nombre,
      descripcion: this.newItemDescripcion().trim(),
      precio,
      categoryId: this.activeTab(),
      disponible: true,
    });

    this.newItemNombre.set('');
    this.newItemDescripcion.set('');
    this.newItemPrecio.set(0);
    this.showToast('Producto agregado ✅');
  }

  startEdit(item: MenuItem): void {
    this.editingItemId.set(item.id);
    this.editNombre.set(item.nombre);
    this.editDescripcion.set(item.descripcion);
    this.editPrecio.set(item.precio);
  }

  saveEdit(): void {
    const id = this.editingItemId();
    if (!id) return;

    this.menuService.updateItem(id, {
      nombre: this.editNombre().trim(),
      descripcion: this.editDescripcion().trim(),
      precio: this.editPrecio(),
    });

    this.cancelEdit();
    this.showToast('Producto actualizado ✅');
  }

  cancelEdit(): void {
    this.editingItemId.set(null);
  }

  deleteItem(id: string): void {
    this.menuService.deleteItem(id);
    if (this.editingItemId() === id) {
      this.cancelEdit();
    }
    this.showToast('Producto eliminado 🗑️');
  }

  toggleDisponible(item: MenuItem): void {
    this.menuService.updateItem(item.id, { disponible: !item.disponible });
  }

  // --- CRUD Categorías ---
  openNewCategoryForm(): void {
    this.showNewCategoryForm.set(true);
  }

  addCategory(): void {
    const nombre = this.newCatNombre().trim();
    if (!nombre) return;

    this.menuService.addCategory({
      nombre,
      icono: this.newCatIcono().trim() || '🍽️',
    });

    this.newCatNombre.set('');
    this.newCatIcono.set('🍽️');
    this.showNewCategoryForm.set(false);
    this.showToast('Categoría creada ✅');
  }

  cancelNewCategory(): void {
    this.showNewCategoryForm.set(false);
    this.newCatNombre.set('');
    this.newCatIcono.set('🍽️');
  }

  deleteCategory(id: string): void {
    const items = this.menuService.getItemsByCategory(id);
    const msg = items.length > 0
      ? `¿Eliminar esta categoría y sus ${items.length} productos?`
      : '¿Eliminar esta categoría vacía?';

    if (confirm(msg)) {
      this.menuService.deleteCategory(id);
      const cats = this.categories();
      if (cats.length > 0) {
        this.activeTab.set(cats[0].id);
      } else {
        this.activeTab.set('');
      }
      this.showToast('Categoría eliminada 🗑️');
    }
  }

  // --- Utilidades ---
  formatPrice(precio: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(precio);
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  private showToast(message: string): void {
    this.toastMessage.set(message);
    this.toastVisible.set(true);
    setTimeout(() => this.toastVisible.set(false), 2500);
  }
}
