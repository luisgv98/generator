/**
 * Archivo: src/app/shared/models/menu.model.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
export interface MenuItem {
  label: string;
  icon?: string;
  route?: string;
  children?: MenuItem[];
  badge?: string;
}
