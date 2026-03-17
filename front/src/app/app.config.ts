/**
 * src/app/app.config.ts
 */
import { ApplicationConfig } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { authInterceptor } from './auth/core/auth.interceptor';
import { provideAnimations } from '@angular/platform-browser/animations';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    // HttpClient + interceptor de auth (añade Authorization y reintenta tras 401)
    // Animaciones
    provideAnimations(),
    provideHttpClient(
      withInterceptors([authInterceptor])
      // opcional: withFetch(), si quieres que HttpClient use fetch en lugar de XHR
      // withFetch()
    ),
  ],
};
