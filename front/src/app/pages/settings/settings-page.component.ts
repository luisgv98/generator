import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { PrefsService, ThemeModeVars, ThemePrefs } from '../../core/services/prefs.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { InputComponent, SelectComponent, ButtonComponent, LibOption } from '@defensa/ui';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    InputComponent,
    SelectComponent,
    ButtonComponent,
  ],
  templateUrl: './settings-page.component.html',
  styleUrls: ['./settings-page.component.css'],
})
export class SettingsPageComponent {
  private prefsSvc = inject(PrefsService);

  fuentes: LibOption<string>[] = [
    { label: 'Poppins', value: 'Poppins' },
    { label: 'Inter', value: 'Inter' },
    { label: 'Roboto', value: 'Roboto' },
    { label: 'Nunito', value: 'Nunito' },
    { label: 'Georgia', value: 'Georgia' },
    { label: 'Comic Sans MS', value: 'Comic Sans MS' },
  ];

  // Copiamos prefs actuales a la UI
  settings = signal<ThemePrefs>({ ...this.prefsSvc.prefs() });

  // Patch root
  patch(partial: Partial<ThemePrefs>) {
    this.settings.update((s) => ({
      ...s,
      ...partial,
      light: { ...s.light, ...(partial.light ?? {}) },
      dark: { ...s.dark, ...(partial.dark ?? {}) },
    }));
  }

  // Patch light/dark
  patchMode(mode: 'light' | 'dark', partial: Partial<ThemeModeVars>) {
    this.settings.update((s) => ({
      ...s,
      [mode]: { ...s[mode], ...partial },
    }));
  }

  apply(): void {
    this.prefsSvc.setPrefs(this.settings());
  }

  reset(): void {
    this.prefsSvc.reset();
    this.settings.set({ ...this.prefsSvc.prefs() });
  }
}
