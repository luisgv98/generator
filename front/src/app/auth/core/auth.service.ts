// auth.service.ts
import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, Subject, of, throwError, timer } from 'rxjs';
import { catchError, delay, finalize, mergeMap, shareReplay, switchMap, tap } from 'rxjs/operators';
import { SpinnerService } from '../../core/components/spinner/spinner.service';

/** Interfaces reales del backend */
export interface LoginResponse {
  usuarioId: string;
  accessToken: string;
  refreshToken: string;
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

interface AuthState {
  usuarioId: string | null;
  token: string | null;
  refreshToken: string | null;
  loading: boolean;
  error: string | null;
}

const STORAGE_KEY = 'app.auth.v1';
const REFRESH_SKEW_MS = 15_000; // refrescar 15s antes de expirar
const MIN_DELAY_MS = 500; // evitar disparo inmediato por relojes/latencia

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api: string = 'http://localhost:3000';
  private http = inject(HttpClient);
  private router = inject(Router);
  private spinerService = inject(SpinnerService);

  private readonly _state = signal<AuthState>({
    usuarioId: null,
    token: null,
    refreshToken: null,
    loading: false,
    error: null,
  });

  readonly state = this._state.asReadonly();
  readonly usuarioId = computed(() => this._state().usuarioId);
  readonly token = computed(() => this._state().token);
  readonly isAuthenticated = computed(() => !!this._state().token);

  // Timer de refresco proactivo
  private refreshTimerRef: any | undefined;

  // Evitar refrescos concurrentes
  private refreshing$: Observable<RefreshResponse> | null = null;

  // Señal para cancelar flujos en logout (por si la necesitas)
  private readonly logout$ = new Subject<void>();

  constructor() {
    this.hydrateFromStorage();
    // Si ya había token persistido, programa el refresco
    const t = this._state().token;
    if (t) this.scheduleProactiveRefresh(t);
  }

  // -------------------- Auth pública --------------------

  login(credentials: { usuarioId: string; password: string }) {
    this._setState({ loading: true, error: null });
    return this.http.post<LoginResponse>(`${this.api}/login`, credentials).pipe(
      this.spinerService.withLoading(),
      tap((res) => {
        this._setState({
          usuarioId: res.usuarioId,
          token: res.accessToken,
          refreshToken: res.refreshToken,
          loading: false,
          error: null,
        });
        this.persist();
        this.scheduleProactiveRefresh(res.accessToken);
      }),
      catchError((err) => {
        const msg = this.readableError(err);
        this._setState({ loading: false, error: msg });
        return throwError(() => err);
      })
    );
  }

  /***BORRAR en proyectos: demo simple con user/user */
  loginDEMO(credentials: { usuarioId: string; password: string }) {
    this.spinerService.show();

    this._setState({ loading: true, error: null });

    const u = (credentials.usuarioId ?? '').toLowerCase().trim();
    const p = credentials.password ?? '';
    const ok = p === 'user' && u === 'user';

    if (!ok) {
      const message = 'Credenciales invÃ¡lidas (DEMO)';
      return timer(500).pipe(
        mergeMap(() => {
          this.spinerService.hide();
          this._setState({ loading: false, error: message });
          return throwError(
            () =>
              new HttpErrorResponse({
                status: 401,
                statusText: 'Unauthorized',
                url: '/login',
                error: { message },
              })
          );
        })
      );
    }

    const now = Date.now();
    const res: LoginResponse = {
      usuarioId: 'demo',
      accessToken: `demo-access-${now}`,
      refreshToken: `demo-refresh-${now}`,
    };

    return of(res).pipe(
      delay(1000),
      tap((r) => {
        this.spinerService.hide();
        this._setState({
          usuarioId: r.usuarioId,
          token: r.accessToken,
          refreshToken: r.refreshToken,
          loading: false,
          error: null,
        });
        this.persist();
      })
    );
  }

  logout(): void {
    this.clearRefreshTimer();
    this.refreshing$ = null;
    this.logout$.next();

    this._setState({
      usuarioId: null,
      token: null,
      refreshToken: null,
      loading: false,
      error: null,
    });
    localStorage.removeItem(STORAGE_KEY);
    this.router.navigate(['/login']);
  }

  /**
   * Refresca usando el refresh token en Authorization: Bearer <refreshToken>.
   * Single-flight: comparte la misma llamada si ya hay una en curso.
   */
  refresh(): Observable<RefreshResponse> {
    const refreshToken = this._state().refreshToken;
    if (!refreshToken) return throwError(() => new Error('No refresh token'));

    if (!this.refreshing$) {
      const headers = new HttpHeaders({ Authorization: `Bearer ${refreshToken}` });
      this.refreshing$ = this.http
        .post<RefreshResponse>(`${this.api}/refresh`, null, { headers })
        .pipe(
          tap((res) => {
            // rotación de tokens
            this._setState({ token: res.accessToken, refreshToken: res.refreshToken });
            this.persist();
            this.scheduleProactiveRefresh(res.accessToken);
          }),
          catchError((err) => {
            // ante fallo de refresh, cerramos sesión
            this.logout();
            return throwError(() => err);
          }),
          finalize(() => {
            this.refreshing$ = null;
          }),
          shareReplay(1)
        );
    }

    return this.refreshing$;
  }

  hasRefreshToken(): boolean {
    return !!this._state().refreshToken;
  }

  /***BORRAR en proyectos */
  pruebasUsers() {
    const token = this._state().token;
    if (!token) return throwError(() => new Error('Token no disponible'));
    return this.http.get<any[]>(`${this.api}/usuarios`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  // -------------------- Estado / Storage --------------------

  private _setState(patch: Partial<AuthState>) {
    this._state.update((s) => ({ ...s, ...patch }));
  }

  private hydrateFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AuthState>;
      this._state.update((s) => ({ ...s, ...parsed }));
    } catch {}
  }

  private persist() {
    const { usuarioId, token, refreshToken } = this._state();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ usuarioId, token, refreshToken }));
  }

  private readableError(err: any): string {
    return err?.error?.message || err?.message || 'Error de autenticación';
  }

  // -------------------- Refresh proactivo --------------------

  private decodeJwtExp(token: string): number | null {
    try {
      const [, payloadB64] = token.split('.');
      if (!payloadB64) return null;
      const json = JSON.parse(atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/')));
      return typeof json.exp === 'number' ? json.exp : null; // segundos desde epoch
    } catch {
      return null;
    }
  }

  private scheduleProactiveRefresh(accessToken: string) {
    this.clearRefreshTimer();

    const expSec = this.decodeJwtExp(accessToken);
    if (!expSec) return; // si no hay exp, no programamos

    const expMs = expSec * 1000;
    const now = Date.now();

    let delay = expMs - now - REFRESH_SKEW_MS;
    if (delay < MIN_DELAY_MS) delay = MIN_DELAY_MS;

    this.refreshTimerRef = setTimeout(() => {
      // Evitar correr tras logout
      if (!this._state().refreshToken) return;

      this.refresh().subscribe({
        next: () => {},
        error: () => {
          // el interceptor actuará como red de seguridad para peticiones en curso
        },
      });
    }, delay);
  }

  private clearRefreshTimer() {
    if (this.refreshTimerRef) {
      clearTimeout(this.refreshTimerRef);
      this.refreshTimerRef = undefined;
    }
  }
}
