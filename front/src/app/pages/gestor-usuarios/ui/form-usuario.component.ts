import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonComponent, CheckboxComponent, InputComponent, LibDatePickerComponent, LibOption, SelectComponent } from '@defensa/ui';
import { UsuarioFormValue } from '../interfaces/usuario';

@Component({
  selector: 'form-usuario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ButtonComponent, CheckboxComponent, InputComponent, LibDatePickerComponent, SelectComponent],
  templateUrl: './form-usuario.component.html',
  styleUrls: ['./form-usuario.component.css']
})
export class FormUsuarioComponent {
  @Input({ required: true }) form!: FormGroup;
  @Input() saving = false;
  @Input() mode: 'create' | 'edit' = 'create';

  @Output() save = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  // Sin opciones estáticas en esta spec.

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.save.emit();
  }
}
