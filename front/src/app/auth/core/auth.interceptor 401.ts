import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const apiRefresh = environment.api + environment.login.url + environment.login.refresh;

  // Si es la llamada al endpoint de refresh, la dejamos pasar sin modificar ni interceptar
  if (req.url.includes(apiRefresh)) {
    return next(req);
  }

  const token = auth.token(); // Tu signal o getter del access token
  const authReq = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authReq).pipe(
    catchError((err) => {
      // Si es 401, intentamos refrescar el token
      if (err.status === 401) {
        return auth.refresh().pipe(
          switchMap(() => {
            const freshToken = auth.token(); // token recién refrescado
            if (!freshToken) {
              // No hay token nuevo, redirigimos al login
              auth.logout();
              router.navigate(['/login']);
              return throwError(() => err);
            }

            // Reintentamos la petición original con el nuevo token
            const retryReq = req.clone({
              setHeaders: { Authorization: `Bearer ${freshToken}` },
            });
            return next(retryReq);
          }),
          catchError((e) => {
            // Si falla también el refresh, cerramos sesión y redirigimos
            auth.logout();
            router.navigate(['/login']);
            return throwError(() => e);
          })
        );
      }

      // Si es 403 o cualquier otro error no recuperable, cerramos sesión
      if (err.status === 403) {
        auth.logout();
        router.navigate(['/login']);
      }

      return throwError(() => err);
    })
  );
};
