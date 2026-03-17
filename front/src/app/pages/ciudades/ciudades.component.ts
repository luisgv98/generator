import { CommonModule } from '@angular/common';
import { Component, inject, computed, effect } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ColumnDef, LibTableComponent, ButtonComponent, LibTableActionsDirective } from '@defensa/ui';
import { FormCiudadComponent } from './ui/form-ciudad.component';
import { Ciudad, CiudadFormValue } from './interfaces/ciudad';
import { CiudadService } from './data-access/ciudad.service';

@Component({
  selector: 'ciudades',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormCiudadComponent, ButtonComponent, LibTableComponent, LibTableActionsDirective],
  templateUrl: './ciudades.component.html',
  styleUrls: ['./ciudades.component.css']
})
export class CiudadContainerComponent {
  readonly store = inject(CiudadService);
  private readonly fb = inject(FormBuilder);
  

  readonly items = this.store.items;

  readonly columns: ColumnDef<Ciudad>[] = [
    { key: 'nombre', header: 'Nombre', type: 'text', sortable: true, filterable: true },
    { key: 'descripcion', header: 'Descripción', type: 'text', sortable: false, filterable: false }
  ];
  readonly deleteMessage = computed(() => {
    const current = this.store.deletingItem();
    if (!current) return '';
    return '¿Seguro que quieres eliminar ' + current.nombre + '?';
  });
  readonly form = this.fb.group({
    nombre: ['', [Validators.required]],
    descripcion: ['', []]
  });

  constructor() {
    effect(() => {
      const current = this.store.selectedItem();

      if (current) {
        this.form.patchValue({
        nombre: current.nombre,
        descripcion: current.descripcion
        });
        return;
      }

      this.form.reset({
        nombre: this.store.createEmptyFormValue().nombre,
        descripcion: this.store.createEmptyFormValue().descripcion
      });
    });
  }

  onCreate(): void {
    this.store.openCreate();
  }

  onEdit(row: Ciudad): void {
    this.store.openEdit(row);
  }

  onDelete(row: Ciudad): void {
    this.store.openDelete(row);
  }

  confirmDelete(): void {
    const current = this.store.deletingItem();
    if (!current) return;
    this.store.remove(current.id);
  }

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.form.getRawValue() as CiudadFormValue;
    const current = this.store.selectedItem();
    this.store.save(payload, current?.id ?? null);
    this.store.closeFormModal();
  }
}
