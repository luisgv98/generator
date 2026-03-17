import { Injectable, signal } from '@angular/core';
import { Ciudad, CiudadFormValue } from '../interfaces/ciudad';

@Injectable({ providedIn: 'root' })
export class CiudadService {
  private nextId = 2;
  readonly items = signal<Ciudad[]>([
    {
      id: 1,
      nombre: 'Nombre 1',
      descripcion: 'Descripcion 1',
    }
  ]);

  readonly selectedItem = signal<Ciudad | null>(null);
  readonly deletingItem = signal<Ciudad | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly isFormModalOpen = signal(false);
  readonly isDeleteModalOpen = signal(false);

  createEmptyFormValue(): CiudadFormValue {
    return {
      nombre: '',
      descripcion: '',
    };
  }

  getById(id: number): Ciudad | null {
    return this.items().find(item => item.id === id) ?? null;
  }

  openCreate(): void {
    this.selectedItem.set(null);
    this.isFormModalOpen.set(true);
  }

  openEdit(item: Ciudad): void {
    this.selectedItem.set(item);
    this.isFormModalOpen.set(true);
  }

  closeFormModal(): void {
    this.selectedItem.set(null);
    this.isFormModalOpen.set(false);
    this.saving.set(false);
    this.error.set(null);
  }

  openDelete(item: Ciudad): void {
    this.deletingItem.set(item);
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    this.deletingItem.set(null);
    this.isDeleteModalOpen.set(false);
  }

  save(payload: CiudadFormValue, id?: number | null): Ciudad {
    this.saving.set(true);

    if (id != null) {
      let updated: Ciudad | null = null;

      this.items.update(list =>
        list.map(item => {
          if (item.id !== id) return item;

          const updatedItem: Ciudad = {
            id: item.id,
            nombre: payload.nombre,
            descripcion: payload.descripcion,
          };

          updated = updatedItem;
          return updatedItem;
        })
      );

      this.saving.set(false);
      if (!updated) {
        throw new Error('Ciudad no encontrado para editar.');
      }
      return updated;
    }

    const created: Ciudad = {
      id: this.nextId++,
      nombre: payload.nombre,
      descripcion: payload.descripcion,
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
