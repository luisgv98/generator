/**
 * Archivo: src/app/shared/i18n/translate.pipe.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
import { Pipe, PipeTransform, inject, Signal } from '@angular/core';
import { TranslationService } from './translation.service';

@Pipe({ name: 't', standalone: true, pure: false })
// Clase principal: implementación del componente/servicio.
export class TranslatePipe implements PipeTransform {
  private i18n = inject(TranslationService);
  transform(key: string): string {
    // re-evaluate when language changes
    this.i18n.lang();
    return this.i18n.t(key);
  }
}
