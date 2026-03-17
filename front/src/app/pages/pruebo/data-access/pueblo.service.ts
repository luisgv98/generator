import { Injectable, signal } from '@angular/core';
import { Pueblo, PuebloFormValue } from '../interfaces/pueblo';

@Injectable({ providedIn: 'root' })
export class PuebloService {
  private nextId = 2;
  readonly items = signal<Pueblo[]>([
    {
      id: 1,
      nombre: 'Nombre 1',
      descripcion: 'Descripcion 1',
      habitantes: 1,
    }
  ]);

  readonly selectedItem = signal<Pueblo | null>(null);
  readonly deletingItem = signal<Pueblo | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly isFormModalOpen = signal(false);
  readonly isDeleteModalOpen = signal(false);

  createEmptyFormValue(): PuebloFormValue {
    return {
      nombre: '',
      descripcion: '',
      habitantes: 0,
    };
  }

  getById(id: number): Pueblo | null {
    return this.items().find(item => item.id === id) ?? null;
  }

  openCreate(): void {
    this.selectedItem.set(null);
    this.isFormModalOpen.set(true);
  }

  openEdit(item: Pueblo): void {
    this.selectedItem.set(item);
    this.isFormModalOpen.set(true);
  }

  closeFormModal(): void {
    this.selectedItem.set(null);
    this.isFormModalOpen.set(false);
    this.saving.set(false);
    this.error.set(null);
  }

  openDelete(item: Pueblo): void {
    this.deletingItem.set(item);
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    this.deletingItem.set(null);
    this.isDeleteModalOpen.set(false);
  }

  save(payload: PuebloFormValue, id?: number | null): Pueblo {
    this.saving.set(true);

    if (id != null) {
      let updated: Pueblo | null = null;

      this.items.update(list =>
        list.map(item => {
          if (item.id !== id) return item;

          const updatedItem: Pueblo = {
            id: item.id,
            nombre: payload.nombre,
            descripcion: payload.descripcion,
            habitantes: payload.habitantes,
          };

          updated = updatedItem;
          return updatedItem;
        })
      );

      this.saving.set(false);
      if (!updated) {
        throw new Error('Pueblo no encontrado para editar.');
      }
      return updated;
    }

    const created: Pueblo = {
      id: this.nextId++,
      nombre: payload.nombre,
      descripcion: payload.descripcion,
      habitantes: payload.habitantes,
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
