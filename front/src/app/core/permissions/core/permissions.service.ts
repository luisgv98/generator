// src/app/core/permissions.service.ts
import { Injectable, computed, inject } from '@angular/core';

import { decodeJwt } from './token.util';
import { AuthService } from '../../../auth/core/auth.service';

type JwtPayload = { usuarioId: string; permisos?: string[]; exp?: number; iat?: number };

@Injectable({ providedIn: 'root' })
export class PermissionsService {
  private auth = inject(AuthService);

  /** roles actuales (derivados del accessToken) */
  readonly permisos = computed<string[]>(() => {
    const token = this.auth.token();
    const payload = decodeJwt<JwtPayload>(token);
    return Array.isArray(payload?.permisos) ? payload!.permisos : [];
  });

  has(role: string): boolean {
    return this.permisos().includes(role);
  }

  hasAny(required: string[]): boolean {
    const set = new Set(this.permisos());
    return required.some((r) => set.has(r));
  }

  hasAll(required: string[]): boolean {
    const set = new Set(this.permisos());
    return required.every((r) => set.has(r));
  }
}
