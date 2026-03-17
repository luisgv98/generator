/**
 * Archivo: src/app/core/services/prefs.service.ts
 * PrefsService (v2):
 * - Persiste y aplica TODOS los tokens del CSS global
 * - Añadido: fieldHeight -> --field-height
 */
import { Injectable, effect, signal, OnDestroy } from '@angular/core';

export type ThemeModeVars = {
  bg: string;
  surface: string;
  surface2: string;
  borderColor: string;
  textColor: string;
  muted: string;

  primaryColor: string;
  primaryColorStrong: string;

  colorDanger: string;
  hoverBg: string;

  secondaryColor: string;
  successColor: string;
  infoColor: string;
  warnColor: string;
  helpColor: string;
  dangerColor: string;
  contrastColor: string;
};

export type ThemePrefs = {
  // :root
  fontFamily: string;
  fontSize: number; // px
  radius: number; // px
  radiusSm: number; // px
  shadowSm: string;
  shadowMd: string;

  fieldHeight: number; // ✅ px -> --field-height
  fieldFontSize: string; // ej "0.875rem"
  fieldLineHeight: number; // ej 1.25
  fieldPy: number; // px
  fieldPx: number; // px
  fieldAffordance: number; // px

  // palettes
  light: ThemeModeVars;
  dark: ThemeModeVars;
};

const STORE_KEY = 'theme.tokens.v2';
const LEGACY_KEY = 'theme.font+primaryDual.v1';

const DEFAULTS: ThemePrefs = {
  fontFamily: 'Poppins',
  fontSize: 14,
  radius: 12,
  radiusSm: 10,
  shadowSm: '0 4px 14px rgba(2, 6, 23, 0.08)',
  shadowMd: '0 10px 30px rgba(2, 6, 23, 0.12)',

  fieldHeight: 38, // ✅ default (px)
  fieldFontSize: '0.875rem',
  fieldLineHeight: 1.25,
  fieldPy: 8,
  fieldPx: 12,
  fieldAffordance: 48,

  light: {
    bg: '#f9fafb',
    surface: '#ffffff',
    surface2: '#f3f4f6',
    borderColor: '#e5e7eb',
    textColor: '#111827',
    muted: '#6b7280',

    primaryColor: '#6366f1',
    primaryColorStrong: '#4f46e5',

    colorDanger: '#d32f2f',
    hoverBg: 'rgba(99, 102, 241, 0.08)',

    secondaryColor: '#e5e7eb',
    successColor: '#28a745',
    infoColor: '#17a2b8',
    warnColor: '#fd7e14',
    helpColor: '#6f42c1',
    dangerColor: '#d32f2f',
    contrastColor: '#212529',
  },

  dark: {
    bg: '#0f172a',
    surface: '#111827',
    surface2: '#0b1220',
    borderColor: 'rgba(148, 163, 184, 0.22)',
    textColor: '#e5e7eb',
    muted: '#a3b2c7',

    primaryColor: '#6366f1',
    primaryColorStrong: '#4f46e5',

    colorDanger: '#d32f2f',
    hoverBg: 'rgba(99, 102, 241, 0.08)',

    secondaryColor: '#6c757d',
    successColor: '#28a745',
    infoColor: '#17a2b8',
    warnColor: '#fd7e14',
    helpColor: '#6f42c1',
    dangerColor: '#d32f2f',
    contrastColor: '#212529',
  },
};

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {}
}

function normalizeFontFamily(v: unknown): string {
  const s = String(v ?? '').trim();
  if (!s) return DEFAULTS.fontFamily;
  const first = s.split(',')[0].replace(/['"]/g, '').trim();
  return first || DEFAULTS.fontFamily;
}

function normalizePx(v: unknown, fallback: number, min = 0, max = 200): number {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function normalizeNum(v: unknown, fallback: number, min = 0, max = 10): number {
  const n = typeof v === 'number' ? v : Number(String(v ?? ''));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeStr(v: unknown, fallback: string): string {
  const s = String(v ?? '').trim();
  return s || fallback;
}

function normalizeMode(partial: Partial<ThemeModeVars>, base: ThemeModeVars): ThemeModeVars {
  return {
    bg: normalizeStr(partial.bg, base.bg),
    surface: normalizeStr(partial.surface, base.surface),
    surface2: normalizeStr(partial.surface2, base.surface2),
    borderColor: normalizeStr(partial.borderColor, base.borderColor),
    textColor: normalizeStr(partial.textColor, base.textColor),
    muted: normalizeStr(partial.muted, base.muted),

    primaryColor: normalizeStr(partial.primaryColor, base.primaryColor),
    primaryColorStrong: normalizeStr(partial.primaryColorStrong, base.primaryColorStrong),

    colorDanger: normalizeStr(partial.colorDanger, base.colorDanger),
    hoverBg: normalizeStr(partial.hoverBg, base.hoverBg),

    secondaryColor: normalizeStr(partial.secondaryColor, base.secondaryColor),
    successColor: normalizeStr(partial.successColor, base.successColor),
    infoColor: normalizeStr(partial.infoColor, base.infoColor),
    warnColor: normalizeStr(partial.warnColor, base.warnColor),
    helpColor: normalizeStr(partial.helpColor, base.helpColor),
    dangerColor: normalizeStr(partial.dangerColor, base.dangerColor),
    contrastColor: normalizeStr(partial.contrastColor, base.contrastColor),
  };
}

function normalizePrefs(p: Partial<ThemePrefs>): ThemePrefs {
  return {
    fontFamily: normalizeFontFamily(p.fontFamily ?? DEFAULTS.fontFamily),
    fontSize: normalizePx(p.fontSize, DEFAULTS.fontSize, 10, 28),
    radius: normalizePx(p.radius, DEFAULTS.radius, 0, 40),
    radiusSm: normalizePx(p.radiusSm, DEFAULTS.radiusSm, 0, 40),
    shadowSm: normalizeStr(p.shadowSm, DEFAULTS.shadowSm),
    shadowMd: normalizeStr(p.shadowMd, DEFAULTS.shadowMd),

    // ✅ nuevo
    fieldHeight: normalizePx(p.fieldHeight, DEFAULTS.fieldHeight, 28, 60),

    fieldFontSize: normalizeStr(p.fieldFontSize, DEFAULTS.fieldFontSize),
    fieldLineHeight: normalizeNum(p.fieldLineHeight, DEFAULTS.fieldLineHeight, 0.8, 2.2),
    fieldPy: normalizePx(p.fieldPy, DEFAULTS.fieldPy, 0, 40),
    fieldPx: normalizePx(p.fieldPx, DEFAULTS.fieldPx, 0, 60),
    fieldAffordance: normalizePx(p.fieldAffordance, DEFAULTS.fieldAffordance, 24, 120),

    light: normalizeMode((p.light ?? {}) as Partial<ThemeModeVars>, DEFAULTS.light),
    dark: normalizeMode((p.dark ?? {}) as Partial<ThemeModeVars>, DEFAULTS.dark),
  };
}

function migrateLegacy(raw: any): Partial<ThemePrefs> | null {
  if (!raw || typeof raw !== 'object') return null;

  const out: Partial<ThemePrefs> = {};

  if ('fontFamily' in raw) out.fontFamily = raw.fontFamily;
  if ('fontSize' in raw) out.fontSize = raw.fontSize;

  if ('primaryLight' in raw) {
    out.light = {
      ...DEFAULTS.light,
      primaryColor: String(raw.primaryLight),
      primaryColorStrong: String(raw.primaryLight),
    };
  }

  if ('primaryDark' in raw) {
    out.dark = {
      ...DEFAULTS.dark,
      primaryColor: String(raw.primaryDark),
      primaryColorStrong: String(raw.primaryDark),
    };
  }

  return out;
}

@Injectable({ providedIn: 'root' })
export class PrefsService implements OnDestroy {
  prefs = signal<ThemePrefs>({ ...DEFAULTS });
  private mo?: MutationObserver;

  constructor() {
    const rawV2 = safeGetItem(STORE_KEY);
    if (rawV2) {
      try {
        const parsed = JSON.parse(rawV2) as Partial<ThemePrefs>;
        this.prefs.set(normalizePrefs(parsed));
      } catch {
        this.prefs.set({ ...DEFAULTS });
      }
    } else {
      const rawV1 = safeGetItem(LEGACY_KEY);
      if (rawV1) {
        try {
          const legacy = JSON.parse(rawV1);
          const migrated = migrateLegacy(legacy);
          if (migrated) {
            this.prefs.set(normalizePrefs(migrated));
            safeSetItem(STORE_KEY, JSON.stringify(this.prefs()));
          } else {
            this.prefs.set({ ...DEFAULTS });
          }
        } catch {
          this.prefs.set({ ...DEFAULTS });
        }
      }
    }

    let link = document.getElementById('dynamic-font') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.id = 'dynamic-font';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }

    this.mo = new MutationObserver(() => this.apply());
    this.mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    this.apply();

    effect(() => {
      const p0 = this.prefs();
      const p = normalizePrefs(p0);

      if (JSON.stringify(p) !== JSON.stringify(p0)) {
        this.prefs.set(p);
      }

      safeSetItem(STORE_KEY, JSON.stringify(p));
      this.apply();
    });
  }

  ngOnDestroy(): void {
    this.mo?.disconnect();
  }

  setPrefs(next: ThemePrefs): void {
    this.prefs.set(normalizePrefs(next));
  }

  reset(): void {
    safeRemoveItem(STORE_KEY);
    this.prefs.set({ ...DEFAULTS });
  }

  private googleFontHref(fam: string): string {
    const GOOGLE: Record<string, string> = {
      Inter: 'Inter:wght@400;500;600',
      Roboto: 'Roboto:wght@400;500;700',
      Poppins: 'Poppins:wght@400;500;600',
      Montserrat: 'Montserrat:wght@400;500;600',
      'Open Sans': 'Open+Sans:wght@400;600',
      'IBM Plex Sans': 'IBM+Plex+Sans:wght@400;600',
      'Source Sans 3': 'Source+Sans+3:wght@400;600',
      Nunito: 'Nunito:wght@400;600',
    };
    const key = normalizeFontFamily(fam);
    return GOOGLE[key]
      ? `https://fonts.googleapis.com/css2?family=${GOOGLE[key]}&display=swap`
      : '';
  }

  apply(): void {
    const p = this.prefs();
    const root = document.documentElement;

    root.style.setProperty(
      '--font-family',
      `${normalizeFontFamily(p.fontFamily)}, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif`
    );
    root.style.setProperty('--font-size', `${p.fontSize}px`);
    root.style.setProperty('--radius', `${p.radius}px`);
    root.style.setProperty('--radius-sm', `${p.radiusSm}px`);
    root.style.setProperty('--shadow-sm', p.shadowSm);
    root.style.setProperty('--shadow-md', p.shadowMd);

    // ✅ nuevo
    root.style.setProperty('--field-height', `${p.fieldHeight}px`);

    root.style.setProperty('--field-font-size', p.fieldFontSize);
    root.style.setProperty('--field-line-height', String(p.fieldLineHeight));
    root.style.setProperty('--field-py', `${p.fieldPy}px`);
    root.style.setProperty('--field-px', `${p.fieldPx}px`);
    root.style.setProperty('--field-affordance', `${p.fieldAffordance}px`);

    const isDark = document.body.classList.contains('dark');
    const m = isDark ? p.dark : p.light;
    const body = document.body;

    body.style.setProperty('--bg', m.bg);
    body.style.setProperty('--surface', m.surface);
    body.style.setProperty('--surface-2', m.surface2);
    body.style.setProperty('--border-color', m.borderColor);
    body.style.setProperty('--text-color', m.textColor);
    body.style.setProperty('--muted', m.muted);

    body.style.setProperty('--primary-color', m.primaryColor);
    body.style.setProperty('--primary-color-strong', m.primaryColorStrong);
    root.style.setProperty('--primary-color', m.primaryColor);
    root.style.setProperty('--primary-color-strong', m.primaryColorStrong);

    body.style.setProperty('--color-danger', m.colorDanger);
    body.style.setProperty('--hover-bg', m.hoverBg);

    body.style.setProperty('--secondary-color', m.secondaryColor);
    body.style.setProperty('--success-color', m.successColor);
    body.style.setProperty('--info-color', m.infoColor);
    body.style.setProperty('--warn-color', m.warnColor);
    body.style.setProperty('--help-color', m.helpColor);
    body.style.setProperty('--danger-color', m.dangerColor);
    body.style.setProperty('--contrast-color', m.contrastColor);

    const href = this.googleFontHref(p.fontFamily);
    const link = document.getElementById('dynamic-font') as HTMLLinkElement | null;
    if (link) link.href = href || '';
  }
}
