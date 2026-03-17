// src/app/shared/has-permission.directive.ts
import {
  Directive,
  Input,
  TemplateRef,
  ViewContainerRef,
  inject,
  effect,
  signal,
} from '@angular/core';
import { PermissionsService } from '../core/permissions.service';

type Mode = 'any' | 'all';

@Directive({
  selector: '[hasPermission]',
  standalone: true,
})
export class HasPermissionDirective {
  private tpl = inject(TemplateRef<any>);
  private vcr = inject(ViewContainerRef);
  private perms = inject(PermissionsService);

  private _required = signal<string[]>([]);
  private _mode = signal<Mode>('all');
  private isShown = false;

  /** Acepta string o string[] */
  @Input({ alias: 'hasPermission' })
  set setRequired(value: string | string[]) {
    this._required.set(Array.isArray(value) ? value : [value]);
  }

  /** Modo: 'all' (por defecto) o 'any' */
  @Input('hasPermissionMode') set setMode(mode: Mode) {
    this._mode.set(mode ?? 'all');
  }

  constructor() {
    effect(() => {
      const req = this._required();
      const mode = this._mode();
      const show = mode === 'all' ? this.perms.hasAll(req) : this.perms.hasAny(req);

      if (show && !this.isShown) {
        this.vcr.clear();
        this.vcr.createEmbeddedView(this.tpl);
        this.isShown = true;
      } else if (!show && this.isShown) {
        this.vcr.clear();
        this.isShown = false;
      }
    });
  }
}
