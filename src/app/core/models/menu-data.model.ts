export interface Category {
  id: string;
  nombre: string;
  icono: string;  // emoji o clase de icono
  orden: number;
}

export interface MenuItem {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  categoryId: string;
  disponible: boolean;
}

export interface MenuData {
  categories: Category[];
  items: MenuItem[];
}
