import { Injectable, signal } from '@angular/core';
import { Rol, RolFormValue, Permiso } from '../interfaces/rol';

@Injectable({ providedIn: 'root' })
export class RolService {
  private nextId = 2;
  readonly items = signal<Rol[]>([
    {
      id: 1,
      nombre: 'Nombre 1',
      descripcion: 'Descripcion 1',
      permisos: [{ id: 1, tipo: 'Tipo 1', enabled: true }],
    }
  ]);

  readonly selectedItem = signal<Rol | null>(null);
  readonly deletingItem = signal<Rol | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly isDeleteModalOpen = signal(false);

  readonly permisosDisponibles = signal<Permiso[]>([
    { id: 1, tipo: 'Tipo 1', enabled: true },
    { id: 2, tipo: 'Tipo 2', enabled: true },
    { id: 3, tipo: 'Tipo 3', enabled: true }
  ]);
  readonly permisosSeleccionados = signal<Permiso[]>([]);

  createEmptyFormValue(): RolFormValue {
    return {
      nombre: '',
      descripcion: '',
    };
  }

  getById(id: number): Rol | null {
    return this.items().find(item => item.id === id) ?? null;
  }

  openDelete(item: Rol): void {
    this.deletingItem.set(item);
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    this.deletingItem.set(null);
    this.isDeleteModalOpen.set(false);
  }

  addPermisoById(id: number): void {
    const item = this.permisosDisponibles().find(detail => detail.id === id);
    if (!item) return;

    const exists = this.permisosSeleccionados().some(detail => detail.id === id);
    if (exists) return;

    this.permisosSeleccionados.update(list => [...list, item]);
  }

  removePermiso(id: number): void {
    this.permisosSeleccionados.update(list => list.filter(detail => detail.id !== id));
  }

  updatePermiso(id: number, patch: Partial<Permiso>): void {
    this.permisosSeleccionados.update(list =>
      list.map(detail => detail.id === id ? ({ ...detail, ...patch }) : detail)
    );
  }

  togglePermisoSelection(
    id: number,
    selected: boolean,
    selectionField?: keyof Permiso
  ): void {
    const source = this.permisosDisponibles().find(detail => detail.id === id);
    if (!source) return;

    if (!selected) {
      this.permisosSeleccionados.update(list =>
        list.filter(detail => detail.id !== id)
      );
      return;
    }

    const exists = this.permisosSeleccionados().some(detail => detail.id === id);
    if (exists) {
      if (selectionField) {
        this.updatePermiso(id, { [selectionField]: true } as Partial<Permiso>);
      }
      return;
    }

    const created = selectionField
      ? ({ ...source, [selectionField]: true } as Permiso)
      : ({ ...source } as Permiso);

    this.permisosSeleccionados.update(list => [...list, created]);
  }

  setPermisosSeleccionados(items: Permiso[]): void {
    this.permisosSeleccionados.set(items ?? []);
  }

  save(payload: RolFormValue, id?: number | null): Rol {
    this.saving.set(true);

    if (id != null) {
      let updated: Rol | null = null;

      this.items.update(list =>
        list.map(item => {
          if (item.id !== id) return item;

          const updatedItem: Rol = {
            id: item.id,
            nombre: payload.nombre,
            descripcion: payload.descripcion,
            permisos: [...this.permisosSeleccionados()],
          };

          updated = updatedItem;
          return updatedItem;
        })
      );

      this.saving.set(false);
      if (!updated) {
        throw new Error('Rol no encontrado para editar.');
      }
      return updated;
    }

    const created: Rol = {
      id: this.nextId++,
      nombre: payload.nombre,
      descripcion: payload.descripcion,
      permisos: [...this.permisosSeleccionados()],
    };

    this.items.update(list => [created, ...list]);

    this.saving.set(false);
    return created;


    throw new Error('La operación save no está soportada por esta spec.');
  }

  remove(id: number): void {
    this.items.update(list => list.filter(item => item.id !== id));
    this.closeDeleteModal();
  }

}
