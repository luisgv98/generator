import { CommonModule } from '@angular/common';
import { Component, inject, computed, effect } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ColumnDef, LibTableComponent, ButtonComponent, LibTableActionsDirective } from '@defensa/ui';
import { FormUsuarioComponent } from './ui/form-usuario.component';
import { Usuario, UsuarioFormValue } from './interfaces/usuario';
import { UsuarioService } from './data-access/usuario.service';

@Component({
  selector: 'gestor-usuarios',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormUsuarioComponent, ButtonComponent, LibTableComponent, LibTableActionsDirective],
  templateUrl: './gestor-usuarios.component.html',
  styleUrls: ['./gestor-usuarios.component.css']
})
export class UsuarioContainerComponent {
  readonly store = inject(UsuarioService);
  private readonly fb = inject(FormBuilder);
  

  readonly items = this.store.items;

  readonly columns: ColumnDef<Usuario>[] = [
    { key: 'nombre', header: 'nombre', type: 'text', sortable: true, filterable: true },
    { key: 'email', header: 'email', type: 'text', sortable: true, filterable: true }
  ];
  readonly deleteMessage = computed(() => {
    const current = this.store.deletingItem();
    if (!current) return '';
    return '¿Seguro que quieres eliminar ' + current.nombre + '?';
  });
  readonly form = this.fb.group({
    nombre: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]]
  });

  constructor() {
    effect(() => {
      const current = this.store.selectedItem();

      if (current) {
        this.form.patchValue({
        nombre: current.nombre,
        email: current.email
        });
        return;
      }

      this.form.reset({
        nombre: this.store.createEmptyFormValue().nombre,
        email: this.store.createEmptyFormValue().email
      });
    });
  }

  onCreate(): void {
    this.store.openCreate();
  }

  onEdit(row: Usuario): void {
    this.store.openEdit(row);
  }

  onDelete(row: Usuario): void {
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

    const payload = this.form.getRawValue() as UsuarioFormValue;
    const current = this.store.selectedItem();
    this.store.save(payload, current?.id ?? null);
    this.store.closeFormModal();
  }
}
