// src/app/core/permission.guard.ts
import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { PermissionsService } from './permissions.service';
import { AuthService } from '../../../auth/core/auth.service';

export const permissionGuard: CanActivateFn = (route) => {
  const perms = inject(PermissionsService);
  const auth = inject(AuthService);
  const router = inject(Router);

  const required = (route.data?.['requiredRoles'] as string[]) ?? [];
  const mode = (route.data?.['mode'] as 'any' | 'all') ?? 'all';

  if (!auth.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }

  const ok = mode === 'all' ? perms.hasAll(required) : perms.hasAny(required);
  if (!ok) {
    router.navigate(['/forbidden']);
    return false;
  }
  return true;
};
