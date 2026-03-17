export interface Alerta1 {
  id: string;
  nombre: string;
  descripcion: string;
}

export interface Alerta {
  id: string;
  vista_por_usuarioId: string;
  vista: boolean;
  tipoId: number;
  timestamp: string;
  mensaje: string;
  severidad: string;
  protocolo: string;
  metadatos: string;
}

export type Protocol = 'AMQP' | 'WEBSOCKET' | 'EMAIL';
export type Severity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';

export interface Alert {
  id: string;
  vista_por_usuarioId: string | null;
  vista: boolean;
  tipoId: number;
  timestamp: string; // ISO string
  mensaje: string;
  severidad: Severity;
  protocolo: Protocol;
  metadatos: Record<string, unknown>;
}

export interface AlertsPage {
  items: Alert[];
  totalItems: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface GetAlertsParams {
  vistaPorUsuarioId?: string;
  vista?: boolean;
  protocol?: Protocol;
  severity?: Severity;
  cursor?: string | null;
  pageNumber?: number;
  pageSize?: number; // int32
}

export type SocketInbound =
  | { type: 'alert.created'; payload: Alert }
  | { type: 'alert.updated'; payload: Alert }
  | { type: 'ping' }
  | { type: string; payload?: unknown };

export type SocketOutbound =
  | { type: 'ping' }
  | { type: 'subscribe'; channel?: string }
  | { type: 'ack'; id: string }
  | { type: string; payload?: unknown };
