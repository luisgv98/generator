export interface Permiso {
  id: number;
  tipo: string;
  enabled: boolean;
}

export interface Rol {
  id: number;
  nombre: string;
  descripcion: string;
  permisos: Permiso[];
}
export interface RolFormValue {
  nombre: string;
  descripcion: string;
}