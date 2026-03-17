/**
 * Archivo: src/app/core/services/theme.service.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
import { Injectable, signal, effect } from '@angular/core';

// Decorador @Injectable: servicio inyectable en el árbol de dependencias.
@Injectable({ providedIn: 'root' })
// Clase principal: implementación del componente/servicio.
export class ThemeService {
  // Signal del modo de tema (light/dark).
  readonly mode = signal<'light' | 'dark'>(
    (localStorage.getItem('theme.mode') as 'light' | 'dark') || 'light'
  );

  // Constructor: inyección de servicios y restauración de estado.
  constructor() {
    effect(() => {
      const m = this.mode();
      document.body.classList.remove('light', 'dark');
      document.body.classList.add(m);
      localStorage.setItem('theme.mode', m);
    });
  }

  // Cambia el estado booleano (ej. colapsar/expandir).
  toggle() {
    this.mode.update((m) => (m === 'light' ? 'dark' : 'light'));
  }
  set(m: 'light' | 'dark') {
    this.mode.set(m);
  }
}
