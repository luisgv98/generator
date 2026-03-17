import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { AuthService } from '../../auth/core/auth.service';

@Injectable({ providedIn: 'root' })
export class SidebarService {
  private auth = inject(AuthService);

  /**
   * Colapsado por defecto para evitar parpadeos en arranque sin sesión.
   * Si estás logueado al entrar, el efecto lo abrirá inmediatamente.
   */
  readonly isCollapsed = signal<boolean>(true);

  /**
   * Estado de autenticación REACTIVO.
   * Asumo que tu AuthService expone un signal-like `state()` (lo usas en plantillas: state().error).
   * Considero autenticado si hay user y token.
   */
  readonly isAuthed = computed(() => {
    const s = (this.auth as any).state?.(); // <- signal del AuthService
    if (s) return !!s.usuarioId && !!s.token;
    // Fallback (no reactivo): no debería usarse, pero por si acaso.
    return this.auth.isAuthenticated?.() ?? false;
  });

  /** Se puede abrir sólo con sesión */
  readonly canToggle = this.isAuthed;

  /** Para detectar transiciones y no estar forzando el estado siempre */
  private lastAuthed = this.isAuthed();

  constructor() {
    this.expand();

    effect(
      () => {
        const authed = this.isAuthed();

        // Transición no-logueado -> logueado: abre una vez
        if (!this.lastAuthed && authed) {
          this.isCollapsed.set(false); // abrir al hacer login
        }

        // Transición logueado -> no-logueado: colapsa
        if (this.lastAuthed && !authed) {
          this.isCollapsed.set(true);
        }

        this.lastAuthed = authed;
      },
      { allowSignalWrites: true }
    );
  }

  /** Toggle manual (sólo con sesión) */
  toggle() {
    if (!this.isAuthed()) return;
    this.isCollapsed.update((v) => !v);
  }

  /** Forzar colapsado (siempre permitido) */
  collapse() {
    this.isCollapsed.set(true);
  }

  /** Forzar expandido (sólo con sesión) */
  expand() {
    console.log(this.isAuthed());
    console.log(this.auth.isAuthenticated());

    if (!this.isAuthed()) return;
    this.isCollapsed.set(false);
  }
}
