/**
 * Archivo: src/app/shared/i18n/translation.service.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
import { Injectable, signal } from '@angular/core';

// Type alias: agrupación de tipos para claridad.
type Dict = Record<string, string>;

const ES: Dict = {
  'menu.home': 'Inicio',
  'menu.settings': 'Ajustes',
  'setting.name': 'Ajustes',
};

const EN: Dict = {
  'menu.home': 'Home',
  'menu.settings': 'Settings',
  'setting.name': 'Setting',
};

// Decorador @Injectable: servicio inyectable en el árbol de dependencias.
@Injectable({ providedIn: 'root' })
// Clase principal: implementación del componente/servicio.
export class TranslationService {
  lang = signal<'es' | 'en'>((localStorage.getItem('lang') as 'es' | 'en') || 'es');

  setLang(code: 'es' | 'en') {
    this.lang.set(code);
    localStorage.setItem('lang', code);
  }

  t(key: string): string {
    const l = this.lang();
    const dict = l === 'es' ? ES : EN;
    return dict[key] ?? key;
  }
}
