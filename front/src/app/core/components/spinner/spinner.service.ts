import { computed, Injectable, signal } from '@angular/core';
import { finalize, MonoTypeOperatorFunction } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class SpinnerService {
  private readonly _requests = signal(0);

  // Estado público: true si hay alguna activa
  readonly loading = computed(() => this._requests() > 0);

  // Manual: activar loading
  show() {
    this._requests.update((n) => n + 1);
  }

  // Manual: desactivar loading
  hide() {
    this._requests.update((n) => Math.max(0, n - 1));
  }

  /**
   * Operador RxJS para usar directamente en un `.pipe()`
   *
   * Ejemplo:
   * ```ts
   * this.http.get(...).pipe(this.loadingService.withLoading()).subscribe(...)
   * ```
   */
  withLoading<T>(): MonoTypeOperatorFunction<T> {
    this.show();
    return finalize(() => this.hide());
  }
}
