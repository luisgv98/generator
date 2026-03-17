/**
 * Archivo: src/app/app.routes.ts
 * Descripción: Comentado automáticamente para explicar responsabilidades, propiedades y métodos.
 * NOTA: Comentarios en español para facilitar el mantenimiento.
 */
import { Routes } from '@angular/router';
import { HomePageComponent } from './pages/home-page.component';
import { SettingsPageComponent } from './pages/settings/settings-page.component';
import { LoginPageComponent } from './auth/login-page.component';
import { authGuard } from './auth/core/auth.guard';

import { GestorAlertasComponent } from './layout/navbar/alertas/alertas.component';
import { CrudGeneratorComponent } from './pages/crud-generator/crud-generator.component';
import { UsuarioContainerComponent } from './pages/gestor-usuarios/gestor-usuarios.component';
import { RolContainerComponent } from './pages/role/role.component';
import { EditorRolComponent } from './pages/role/editor-rol.component';
import { CiudadContainerComponent } from './pages/ciudades/ciudades.component';
import { PuebloContainerComponent } from './pages/pruebo/pruebo.component';




export const routes: Routes = [
  { path: '', component: HomePageComponent, title: 'Home', canActivate: [authGuard] },
  {
    path: 'settings',
    component: SettingsPageComponent,
    title: 'Settings',
    canActivate: [authGuard],
  },
  { path: 'login', component: LoginPageComponent, title: 'Login' },

  { path: 'alertas', component: GestorAlertasComponent, title: 'Alertas' },
  { path: 'generador', component: CrudGeneratorComponent, title: 'generador' },
   { path: 'pruebas', component: RolContainerComponent, title: 'pruebas' },
  {
    path: 'role/new',
    component: EditorRolComponent,
    title: 'Nuevo rol'
  },
  {
    path: 'role/:id',
    component: EditorRolComponent,
    title: 'Editar rol'
  },
  { path: '**', redirectTo: '' },
];
