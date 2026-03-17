import { CommonModule } from '@angular/common';
import { Component, inject, computed, effect } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ColumnDef, LibTableComponent, ButtonComponent, LibTableActionsDirective } from '@defensa/ui';
import { FormPuebloComponent } from './ui/form-pueblo.component';
import { Pueblo, PuebloFormValue } from './interfaces/pueblo';
import { PuebloService } from './data-access/pueblo.service';

@Component({
  selector: 'pruebo',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormPuebloComponent, ButtonComponent, LibTableComponent, LibTableActionsDirective],
  templateUrl: './pruebo.component.html',
  styleUrls: ['./pruebo.component.css']
})
export class PuebloContainerComponent {
  readonly store = inject(PuebloService);
  private readonly fb = inject(FormBuilder);
  

  readonly items = this.store.items;

  readonly columns: ColumnDef<Pueblo>[] = [
    { key: 'nombre', header: 'Nombre', type: 'text', sortable: true, filterable: true },
    { key: 'descripcion', header: 'Descripción', type: 'text', sortable: false, filterable: true },
    { key: 'habitantes', header: 'Habitantes', type: 'number', sortable: false, filterable: true }
  ];
  readonly deleteMessage = computed(() => {
    const current = this.store.deletingItem();
    if (!current) return '';
    return '¿Seguro que quieres eliminar ' + current.nombre + '?';
  });
  readonly form = this.fb.group({
    nombre: ['', [Validators.required]],
    descripcion: ['', [Validators.required]],
    habitantes: [0, []]
  });

  constructor() {
    effect(() => {
      const current = this.store.selectedItem();

      if (current) {
        this.form.patchValue({
        nombre: current.nombre,
        descripcion: current.descripcion,
        habitantes: current.habitantes
        });
        return;
      }

      this.form.reset({
        nombre: this.store.createEmptyFormValue().nombre,
        descripcion: this.store.createEmptyFormValue().descripcion,
        habitantes: this.store.createEmptyFormValue().habitantes
      });
    });
  }

  onCreate(): void {
    this.store.openCreate();
  }

  onEdit(row: Pueblo): void {
    this.store.openEdit(row);
  }

  onDelete(row: Pueblo): void {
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

    const payload = this.form.getRawValue() as PuebloFormValue;
    const current = this.store.selectedItem();
    this.store.save(payload, current?.id ?? null);
    this.store.closeFormModal();
  }
}
