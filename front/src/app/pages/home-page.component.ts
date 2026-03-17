/**
 * Archivo: src/app/pages/home-page.component.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
import { Component, inject } from '@angular/core';
import { AuthService } from '../auth/core/auth.service';
import { HasPermissionDirective } from '../core/permissions/shared/has-permission.directive';

// Decorador @Component: metadatos del componente (selector, plantilla, estilos).
@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [HasPermissionDirective],
  template: `<div class="page">
    <h2>Home</h2>
    <p>Contenido de ejemplo.</p>
    <button *hasPermission="['usuarios:leer']" (click)="getPruebas()">Pruebas</button>
  </div>`,
  styles: [
    `
      .page {
        padding: 24px;
      }
    `,
  ],
})
// Clase principal: implementación del componente/servicio.
export class HomePageComponent {
  auth = inject(AuthService);

  getPruebas() {
    this.auth.pruebasUsers().subscribe();
  }
}
