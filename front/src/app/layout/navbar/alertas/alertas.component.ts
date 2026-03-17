import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LibTableComponent, ColumnDef } from '@defensa/ui';

export interface Alerta {
  id: string;
  timestamp: string;
  mensaje: string;
  severidad: string;
}

@Component({
  selector: 'app-gestor-alertas',
  standalone: true,
  imports: [CommonModule, LibTableComponent],
  templateUrl: './alertas.component.html',
})
export class GestorAlertasComponent {
  // Mock para demo
  alertas = signal<Alerta[]>([
    {
      id: 'a1',
      timestamp: new Date().toISOString(),
      mensaje: 'Login fallido repetido',
      severidad: 'WARN',
    },
    {
      id: 'a2',
      timestamp: new Date(Date.now() - 5 * 60_000).toISOString(),
      mensaje: 'Servicio caído',
      severidad: 'ERROR',
    },
    {
      id: 'a3',
      timestamp: new Date(Date.now() - 60 * 60_000).toISOString(),
      mensaje: 'Conexión restablecida',
      severidad: 'INFO',
    },
  ]);

  columns: ColumnDef<Alerta>[] = [
    {
      key: 'timestamp',
      header: 'Fecha',
      type: 'date',
      sortable: true,
      width: '220px',
      filterable: true,
    },
    {
      key: 'mensaje',
      header: 'Mensaje',
      type: 'text',
      sortable: true,
      width: '220px',
      filterable: true,
    },
    {
      key: 'severidad',
      header: 'Severidad',
      type: 'text',
      sortable: true,
      filterable: true,
    },
  ];
}
