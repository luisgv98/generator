import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonComponent, CheckboxComponent, InputComponent, LibDatePickerComponent, LibOption, SelectComponent } from '@defensa/ui';
import { CiudadFormValue } from '../interfaces/ciudad';

@Component({
  selector: 'form-ciudad',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ButtonComponent, CheckboxComponent, InputComponent, LibDatePickerComponent, SelectComponent],
  templateUrl: './form-ciudad.component.html',
  styleUrls: ['./form-ciudad.component.css']
})
export class FormCiudadComponent {
  @Input({ required: true }) form!: FormGroup;
  @Input() saving = false;
  @Input() mode: 'create' | 'edit' = 'create';
  @Input() showActions = true;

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
