// auth.interceptor.ts
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';
import { catchError, switchMap, throwError } from 'rxjs';
import { Router } from '@angular/router';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const isRefreshCall = req.url.endsWith('/refresh');
  const hasAuthHeader = req.headers.has('Authorization');

  // 1) No tocar /refresh y no tocar si ya viene Authorization (por ejemplo, refresh con refresh token)
  const access = auth.token();
  const authReq =
    isRefreshCall || hasAuthHeader
      ? req
      : access
        ? req.clone({ setHeaders: { Authorization: `Bearer ${access}` } })
        : req;

  return next(authReq).pipe(
    catchError((err) => {
      // Si falla la propia llamada a /refresh, no intentes refrescar otra vez
      if (isRefreshCall) {
        auth.logout();
        router.navigate(['/login']);
        return throwError(() => err);
      }

      if (err.status === 401) {
        // Red de seguridad: refresca y reintenta la request original con el nuevo access token
        return auth.refresh().pipe(
          switchMap(() => {
            const fresh = auth.token();
            if (!fresh) return throwError(() => err);
            const retryReq = req.clone({ setHeaders: { Authorization: `Bearer ${fresh}` } });
            return next(retryReq);
          }),
          catchError((e) => {
            auth.logout();
            router.navigate(['/login']);
            return throwError(() => e);
          })
        );
      }

      if (err.status === 403) {
        auth.logout();
        router.navigate(['/login']);
      }

      return throwError(() => err);
    })
  );
};
