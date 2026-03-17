import { CommonModule } from '@angular/common';
import { Component, inject, computed } from '@angular/core';
import { Router } from '@angular/router';
import { ColumnDef, LibTableComponent, ButtonComponent, LibTableActionsDirective } from '@defensa/ui';
import { Rol } from './interfaces/rol';
import { RolService } from './data-access/rol.service';

@Component({
  selector: 'role',
  standalone: true,
  imports: [CommonModule, ButtonComponent, LibTableComponent, LibTableActionsDirective],
  templateUrl: './role.component.html',
  styleUrls: ['./role.component.css']
})
export class RolContainerComponent {
  readonly store = inject(RolService);
  
  private readonly router = inject(Router);

  readonly items = this.store.items;

  readonly columns: ColumnDef<Rol>[] = [
    { key: 'nombre', header: 'Nombre', type: 'text', sortable: true, filterable: true },
    { key: 'descripcion', header: 'Descripción', type: 'text', sortable: false, filterable: false }
  ];
  readonly deleteMessage = computed(() => {
    const current = this.store.deletingItem();
    if (!current) return '';
    return '¿Seguro que quieres eliminar ' + current.nombre + '?';
  });

  onCreate(): void {
    this.router.navigate(['/role/new']);
  }

  onEdit(row: Rol): void {
    this.router.navigate(['/role', row.id]);
  }

  onDelete(row: Rol): void {
    this.store.openDelete(row);
  }

  confirmDelete(): void {
    const current = this.store.deletingItem();
    if (!current) return;
    this.store.remove(current.id);
  }
}
