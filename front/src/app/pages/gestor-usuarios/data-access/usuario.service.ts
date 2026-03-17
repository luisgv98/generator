import { Injectable, signal } from '@angular/core';
import { Usuario, UsuarioFormValue } from '../interfaces/usuario';

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private nextId = 2;
  readonly items = signal<Usuario[]>([
    {
      id: 1,
      nombre: 'Nombre',
      email: 'demo@demo.com',
    }
  ]);

  readonly selectedItem = signal<Usuario | null>(null);
  readonly deletingItem = signal<Usuario | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly isFormModalOpen = signal(false);
  readonly isDeleteModalOpen = signal(false);

  createEmptyFormValue(): UsuarioFormValue {
    return {
      nombre: '',
      email: '',
    };
  }

  getById(id: number): Usuario | null {
    return this.items().find(item => item.id === id) ?? null;
  }

  openCreate(): void {
    this.selectedItem.set(null);
    this.isFormModalOpen.set(true);
  }

  openEdit(item: Usuario): void {
    this.selectedItem.set(item);
    this.isFormModalOpen.set(true);
  }

  closeFormModal(): void {
    this.selectedItem.set(null);
    this.isFormModalOpen.set(false);
    this.saving.set(false);
    this.error.set(null);
  }

  openDelete(item: Usuario): void {
    this.deletingItem.set(item);
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    this.deletingItem.set(null);
    this.isDeleteModalOpen.set(false);
  }

  save(payload: UsuarioFormValue, id?: number | null): Usuario {
    this.saving.set(true);

    if (id != null) {
      let updated = null as Usuario | null;

      this.items.update(list =>
        list.map(item => {
          if (item.id !== id) return item;

          updated = {
            id: item.id,
            nombre: payload.nombre,
            email: payload.email,
          };

          return updated;
        })
      );

      this.saving.set(false);
      if (!updated) {
        throw new Error('Usuario no encontrado para editar.');
      }
      return updated;
    }

    const created: Usuario = {
      id: this.nextId++,
      nombre: payload.nombre,
      email: payload.email,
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
