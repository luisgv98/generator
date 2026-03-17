/**
 * Archivo: src/app/app.component.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './layout/navbar/navbar.component';
import { SidebarService } from './core/services/sidebar.service';
import { PrefsService } from './core/services/prefs.service';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { MenuItem } from './core/models/menu.model';
import { SpinnerComponent } from './core/components/spinner/spinner.component';
import { SpinnerService } from './core/components/spinner/spinner.service';
import { CardComponent } from '@defensa/ui';

// Decorador @Component: metadatos del componente (selector, plantilla, estilos).
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, SidebarComponent, SpinnerComponent, CardComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
// Clase principal: implementación del componente/servicio.
export class AppComponent {
  // Constructor: inyección de servicios y restauración de estado.
  loading = inject(SpinnerService).loading;
  constructor(
    public sidebarState: SidebarService,
    _prefs: PrefsService
  ) {}
  menu: MenuItem[] = [
    {
      label: 'menu.home',
      icon: '⌂',
      route: '',
    },
    { label: 'menu.settings', icon: '⚙︎', route: 'settings' },
    { label: 'login', icon: '⤷', route: 'login' },
    { label: 'generador', icon: '⤷', route: 'generador' },
    { label: 'pruebas', icon: '⤷', route: 'pruebas' },
  ];
}
