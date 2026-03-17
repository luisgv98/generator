/**
 * Archivo: src/app/layout/sidebar/sidebar.component.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
import { Component, Input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuItem } from '../../core/models/menu.model';
import { SidebarService } from '../../core/services/sidebar.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import pkg from 'packageJson';

// Decorador @Component: metadatos del componente (selector, plantilla, estilos).
@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css'],
})
// Clase principal: implementación del componente/servicio.
export class SidebarComponent {
  @Input() items: MenuItem[] = [];
  openSet = signal<Set<number>>(new Set<number>());
  appVersion = pkg.version;
  // Constructor: inyección de servicios y restauración de estado.
  constructor(public state: SidebarService) {}
  isOpen(i: number) {
    return this.openSet().has(i);
  }
  toggleSubmenu(i: number) {
    const next = new Set(this.openSet());
    if (next.has(i)) next.delete(i);
    else next.add(i);
    this.openSet.set(next);
  }
}
