import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  delay,
  mergeMap,
  of,
  tap,
  throwError,
  timer,
  shareReplay,
  finalize,
} from 'rxjs';
import { environment } from '../../../environments/environment';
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

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api: string = 'http://localhost:3000';
  private readonly apiLogin = environment.api + environment.login.login;
  private readonly apiRefresh = environment.api + environment.login.refresh;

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

  // 🔐 Refresh deduplicación
  private _refreshInProgress$: Observable<RefreshResponse> | null = null;

  constructor() {
    this.hydrateFromStorage();
  }

  /***BORRAR en proyectos */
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

  login(credentials: { usuarioId: string; password: string }) {
    this._setState({ loading: true, error: null });
    return this.http.post<LoginResponse>(this.apiLogin, credentials).pipe(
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
      }),
      catchError((err) => {
        const msg = this.readableError(err);
        this._setState({ loading: false, error: msg });
        return throwError(() => err);
      })
    );
  }

  logout(): void {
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

  /** 🔄 REFRESH DEDUPLICADO */
  refresh(): Observable<RefreshResponse> {
    if (this._refreshInProgress$) {
      return this._refreshInProgress$; // Ya en curso
    }

    const refreshToken = this._state().refreshToken;
    if (!refreshToken) return throwError(() => new Error('No refresh token'));

    const headers = new HttpHeaders({
      Authorization: `Bearer ${refreshToken}`,
    });

    this._refreshInProgress$ = this.http
      .post<RefreshResponse>(this.apiRefresh, null, { headers })
      .pipe(
        tap((res) => {
          this._setState({
            token: res.accessToken,
            refreshToken: res.refreshToken,
          });
          this.persist();
        }),
        catchError((err) => {
          this.logout();
          return throwError(() => err);
        }),
        finalize(() => {
          this._refreshInProgress$ = null; // Limpiamos
        }),
        shareReplay(1)
      );

    return this._refreshInProgress$;
  }

  hasRefreshToken(): boolean {
    return !!this._state().refreshToken;
  }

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

  /** DEMO (puedes borrar) */
  pruebasUsers() {
    const token = this._state().token;
    if (!token) {
      return throwError(() => new Error('Token no disponible'));
    }

    return this.http.get<any[]>(`${this.api}/usuarios`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
}
