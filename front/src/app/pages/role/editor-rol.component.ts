import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonComponent, CardComponent, ColumnDef, LibOption, LibTableActionsDirective, LibTableCellDirective, LibTableComponent, SelectComponent } from '@defensa/ui';
import { FormRolComponent } from './ui/form-rol.component';
import { RolFormValue, Permiso } from './interfaces/rol';
import { RolService } from './data-access/rol.service';

@Component({
  selector: 'editor-rol',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormRolComponent,
    ButtonComponent,
    CardComponent,
    SelectComponent,
    LibTableComponent,
    LibTableActionsDirective,
    LibTableCellDirective
  ],
  templateUrl: './editor-rol.component.html',
  styleUrls: ['./editor-rol.component.css']
})
export class EditorRolComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly store = inject(RolService);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.group({
    nombre: ['', [Validators.required]],
    descripcion: ['', []]
  });

  readonly permisoToAdd = this.fb.control<number | null>(null);

  readonly permisosColumns: ColumnDef<Permiso>[] = [
    { key: 'tipo', header: 'Tipo', type: 'text', sortable: false, filterable: false },
    { key: 'enabled', header: 'Activo', type: 'text', sortable: false, filterable: false, format: (value: boolean) => value ? 'Sí' : 'No' }
  ];

  readonly permisosTableRows = computed(() => {
    const selectedMap = new Map(
      this.store.permisosSeleccionados().map(item => [item.id, item])
    );

    return this.store.permisosDisponibles().map(item => {
      const selected = selectedMap.get(item.id);
      return {
        ...item,
        ...(selected ?? {}),
        enabled: !!selected,
      };
    });
  });

  readonly permisosOptions = computed<LibOption<number>[]>(() => {
    const selectedIds = new Set(this.store.permisosSeleccionados().map(item => item.id));

    return this.store.permisosDisponibles()
      .filter(item => !selectedIds.has(item.id))
      .map(item => ({
        label: String(item.tipo),
        value: item.id,
      }));
  });

  constructor() {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam && idParam !== 'new' ? Number(idParam) : null;
    const current = id != null ? this.store.getById(id) : null;

    if (current) {
      this.store.selectedItem.set(current);
      this.store.setPermisosSeleccionados(current.permisos ?? []);
      this.form.patchValue({
        nombre: current.nombre,
        descripcion: current.descripcion
      });
      return;
    }

    this.store.selectedItem.set(null);
    this.store.setPermisosSeleccionados([]);
  }

  onAddPermiso(): void {
    const id = this.permisoToAdd.value;
    if (id == null) return;
    this.store.addPermisoById(id);
    this.permisoToAdd.setValue(null);
  }

  onRemovePermiso(row: Permiso): void {
    this.store.removePermiso(row.id);
  }

  onToggleDetailCheckbox(
    row: Permiso,
    field: keyof Permiso,
    checked: boolean
  ): void {
    this.store.updatePermiso(row.id, { [field]: checked } as Partial<Permiso>);
  }

  onTogglePermisoSelection(
    row: Permiso,
    checked: boolean
  ): void {
    this.store.togglePermisoSelection(
      row.id,
      checked,
      'enabled'
    );
  }

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.form.getRawValue() as RolFormValue;
    const current = this.store.selectedItem();
    this.store.save(payload, current?.id ?? null);
    this.router.navigate(['./../'], { relativeTo: this.route });
  }

  onCancel(): void {
    this.router.navigate(['./../'], { relativeTo: this.route });
  }
}
