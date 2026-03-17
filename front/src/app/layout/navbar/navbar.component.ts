/**
 * Archivo: src/app/layout/navbar/navbar.component.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
import { Component, inject } from '@angular/core';
import { SidebarService } from '../../core/services/sidebar.service';
import { ThemeService } from '../../core/services/theme.service';
import { TranslationService } from '../../core/i18n/translation.service';
import { AuthService } from '../../auth/core/auth.service';
import { RounderBtnComponent } from '@defensa/ui';
import { Router } from '@angular/router';

// Type alias: agrupación de tipos para claridad.
type Notif = {
  id: number;
  title: string;
  time: string;
  unread?: boolean;
  type?: 'info' | 'warn' | 'success';
};

// Decorador @Component: metadatos del componente (selector, plantilla, estilos).
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RounderBtnComponent],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css'],
})
// Clase principal: implementación del componente/servicio.
export class NavbarComponent {
  //Auth authentication?
  auth = inject(AuthService);
  private router = inject(Router);

  // Lista de notificaciones (estado en memoria; se persiste en localStorage).
  notifications: Notif[] = [
    { id: 1, title: 'Login fallido repetido', time: 'hace 2 min', unread: true, type: 'success' },
    { id: 2, title: 'Servicio caído', time: 'hace 1 h', unread: true, type: 'info' },
    { id: 3, title: 'Conexión restablecida', time: 'ayer' },
  ];

  // Flag UI: panel de notificaciones abierto/cerrado.
  notifOpen = false;

  // Constructor: inyección de servicios y restauración de estado.
  constructor(
    public sidebar: SidebarService,
    public theme: ThemeService,
    public i18n: TranslationService
  ) {
    // Restaura el estado desde localStorage si existe.
    this.restore();
  }

  // counters
  // Derivado: número de notificaciones no leídas.
  get notifUnread() {
    return this.notifications.filter((n) => n.unread).length;
  }
  // Derivado: total de notificaciones.
  get notifTotal() {
    return this.notifications.length;
  }

  // toggles
  // Flag UI: panel de notificaciones abierto/cerrado.
  // Flag UI: panel de mensajes abierto/cerrado.
  toggleNotif() {
    this.notifOpen = !this.notifOpen;
  }
  // Flag UI: panel de notificaciones abierto/cerrado.
  // Flag UI: panel de notificaciones abierto/cerrado.
  // Flag UI: panel de mensajes abierto/cerrado.
  closePanels() {
    this.notifOpen = false;
  }

  logout() {
    this.auth.logout();
  }

  // theme/lang
  // Cambia el modo de tema (light/dark).
  // Cambia el estado booleano (ej. colapsar/expandir).
  toggleTheme() {
    this.theme.toggle();
  }
  // Cambia el idioma entre ES/EN y lo persiste.
  toggleLang() {
    const next = this.i18n.lang() === 'es' ? 'en' : 'es';
    this.i18n.setLang(next);
    try {
      localStorage.setItem('lang', next);
    } catch {}
  }

  // actions notifs
  // Marca como leído(s).
  // Persiste el estado en localStorage.
  markAsRead(id: number) {
    const it = this.notifications.find((n) => n.id === id);
    if (it) {
      it.unread = false;
      this.persist('notifications', this.notifications);
    }
  }
  // Elimina elemento(s) de la lista.
  // Persiste el estado en localStorage.
  deleteNotif(id: number) {
    this.notifications = this.notifications.filter((n) => n.id !== id);
    this.persist('notifications', this.notifications);
  }
  // Marca como leído(s).
  // Persiste el estado en localStorage.
  markAllNotifsRead() {
    // this.notifications = this.notifications.map((n) => ({ ...n, unread: false }));
    // this.persist('notifications', this.notifications);
    this.router.navigate(['/alertas']);
  }
  // Vacía la lista por completo.
  // Persiste el estado en localStorage.
  clearAllNotifs() {
    this.notifications = [];
    this.persist('notifications', this.notifications);
  }

  // storage
  // Persiste el estado en localStorage.
  private persist(key: 'notifications', data: any) {
    try {
      localStorage.setItem('navbar.' + key, JSON.stringify(data));
    } catch {}
  }
  // Restaura el estado desde localStorage si existe.
  private restore() {
    try {
      const a = localStorage.getItem('navbar.notifications');
      if (a) {
        this.notifications = JSON.parse(a);
      }
      // Seed defaults if not present
      if (!a) {
        this.notifications = [
          {
            id: 1,
            title: 'Login fallido repetido',
            time: 'hace 2 min',
            unread: true,
            type: 'success',
          },
          {
            id: 2,
            title: 'Servicio caído',
            time: 'hace 1 h',
            unread: true,
            type: 'info',
          },
          { id: 3, title: 'Conexión restablecida', time: 'ayer' },
        ];
        // Persiste el estado en localStorage.
        this.persist('notifications', this.notifications);
      }
    } catch {}
  }
}
