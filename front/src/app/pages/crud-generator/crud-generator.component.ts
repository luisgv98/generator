import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ButtonComponent, InputComponent, LibOption, SelectComponent } from '@defensa/ui';
import { CrudGeneratorApiService } from './crud-generator-api.service';
import {
  CrudControlType,
  CrudDetailSelectionMode,
  CrudGeneratorSpec,
  CrudPattern,
} from './crud-generator.types';

@Component({
  selector: 'app-crud-generator',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    HttpClientModule,
    ButtonComponent,
    InputComponent,
    SelectComponent,
  ],
  templateUrl: './crud-generator.component.html',
  styleUrls: ['./crud-generator.component.css'],
})
export class CrudGeneratorComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CrudGeneratorApiService);

  readonly patternOptions: LibOption<CrudPattern>[] = [
    { label: 'Tabla + modal formulario', value: 'table-modal-form' },
    { label: 'Tabla + página', value: 'table-page' },
    { label: 'Tabla + página + detalle', value: 'table-page-detail' },
    { label: 'Tabla simple', value: 'table-simple' },
    { label: 'Formulario simple', value: 'form-simple' },
  ];

  readonly controlTypeOptions: LibOption<CrudControlType>[] = [
    { label: 'Texto', value: 'text' },
    { label: 'Email', value: 'email' },
    { label: 'Número', value: 'number' },
    { label: 'Password', value: 'password' },
    { label: 'Textarea', value: 'textarea' },
    { label: 'Checkbox', value: 'checkbox' },
    { label: 'Fecha', value: 'date' },
    { label: 'Select estático', value: 'select-static' },
    { label: 'Select endpoint', value: 'select-endpoint' },
  ];

  readonly detailSelectionModeOptions: LibOption<CrudDetailSelectionMode>[] = [
    { label: 'Select + añadir', value: 'select' },
    { label: 'Tabla completa + checkbox', value: 'table-checkbox' },
  ];

  readonly form = this.fb.group({
    featureName: ['gestor-roles', Validators.required],
    entityName: ['Rol', Validators.required],
    entityNamePlural: ['Roles', Validators.required],
    pattern: ['table-page-detail' as CrudPattern, Validators.required],
    route: ['/role'],
    libraryImportPath: ['@defensa/ui', Validators.required],
    create: [true],
    edit: [true],
    delete: [true],
    fields: this.fb.array([]),
    detail: this.fb.group({
      type: ['related-table'],
      name: ['permisos', Validators.required],
      title: ['Permisos del rol', Validators.required],
      entityName: ['Permiso', Validators.required],
      entityNamePlural: ['Permisos', Validators.required],
      editable: [true],
      selectionMode: ['table-checkbox' as CrudDetailSelectionMode],
      fields: this.fb.array([]),
    }),
  });

  loading = false;
  errorMessage = '';

  constructor() {
    this.addField({
      name: 'id',
      label: 'Id',
      tsType: 'number',
      controlType: 'number',
      inTable: false,
      inForm: false,
      sortable: false,
      filterable: false,
      editable: false,
    });

    this.addField({
      name: 'nombre',
      label: 'Nombre',
      tsType: 'string',
      controlType: 'text',
      required: true,
      inTable: true,
      inForm: true,
      sortable: true,
      filterable: true,
      editable: false,
    });

    this.addField({
      name: 'descripcion',
      label: 'Descripción',
      tsType: 'string',
      controlType: 'text',
      required: false,
      inTable: true,
      inForm: true,
      sortable: false,
      filterable: false,
      editable: false,
    });

    this.addDetailField({
      name: 'id',
      label: 'Id',
      tsType: 'number',
      controlType: 'number',
      inTable: false,
      inForm: false,
      sortable: false,
      filterable: false,
      editable: false,
    });

    this.addDetailField({
      name: 'tipo',
      label: 'Tipo',
      tsType: 'string',
      controlType: 'text',
      inTable: true,
      inForm: false,
      sortable: false,
      filterable: false,
      editable: false,
    });

    this.addDetailField({
      name: 'enabled',
      label: 'Activo',
      tsType: 'boolean',
      controlType: 'checkbox',
      inTable: true,
      inForm: false,
      sortable: false,
      filterable: false,
      editable: true,
      defaultValue: 'true',
    });
  }

  get fields(): FormArray<FormGroup> {
    return this.form.get('fields') as FormArray<FormGroup>;
  }

  get detailGroup(): FormGroup {
    return this.form.get('detail') as FormGroup;
  }

  get detailFields(): FormArray<FormGroup> {
    return this.detailGroup.get('fields') as FormArray<FormGroup>;
  }

  get isDetailPattern(): boolean {
    return this.form.get('pattern')?.value === 'table-page-detail';
  }

  addField(initial?: any): void {
    this.fields.push(this.createFieldGroup(initial));
  }

  removeField(index: number): void {
    this.fields.removeAt(index);
  }

  addDetailField(initial?: any): void {
    this.detailFields.push(this.createFieldGroup(initial));
  }

  removeDetailField(index: number): void {
    this.detailFields.removeAt(index);
  }

  getFieldUid(control: AbstractControl): string {
    return (control as FormGroup).get('__uid')?.value;
  }

  generate(): void {
    this.errorMessage = '';

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const actions: CrudGeneratorSpec['actions'] = [];

    if (raw.create) actions.push('create');
    if (raw.edit) actions.push('edit');
    if (raw.delete) actions.push('delete');

    const spec: CrudGeneratorSpec = {
      featureName: raw.featureName!,
      entityName: raw.entityName!,
      entityNamePlural: raw.entityNamePlural!,
      pattern: raw.pattern!,
      route: raw.route || '',
      libraryImportPath: raw.libraryImportPath!,
      actions,
      fields: raw.fields!.map((field: any) => this.mapField(field)),
    };

    if (raw.pattern === 'table-page-detail') {
      spec.detail = {
        type: 'related-table',
        name: raw.detail?.name || 'permisos',
        title: raw.detail?.title || 'Detalle relacionado',
        entityName: raw.detail?.entityName || 'Detalle',
        entityNamePlural: raw.detail?.entityNamePlural || 'Detalles',
        editable: !!raw.detail?.editable,
        selectionMode: raw.detail?.selectionMode || 'select',
        fields: (raw.detail?.fields || []).map((field: any) => this.mapField(field)),
      };
    }

    this.loading = true;

    this.api.generate(spec).subscribe({
      next: (blob) => {
        this.loading = false;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${raw.featureName}.zip`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error?.error?.message || 'No se pudo generar el zip.';
      },
    });
  }

  private createFieldGroup(initial?: any): FormGroup {
    return this.fb.group({
      __uid: [createUid()],
      name: [initial?.name ?? '', Validators.required],
      label: [initial?.label ?? '', Validators.required],
      tsType: [initial?.tsType ?? 'string', Validators.required],
      controlType: [initial?.controlType ?? 'text', Validators.required],
      required: [initial?.required ?? false],
      inTable: [initial?.inTable ?? true],
      inForm: [initial?.inForm ?? true],
      sortable: [initial?.sortable ?? false],
      filterable: [initial?.filterable ?? false],
      editable: [initial?.editable ?? false],
      defaultValue: [initial?.defaultValue ?? ''],
      optionsJson: [initial?.optionsJson ?? '[]'],
      optionsEndpoint: [initial?.optionsEndpoint ?? ''],
    });
  }

  private mapField(field: any) {
    return {
      name: field.name,
      label: field.label,
      tsType: field.tsType,
      controlType: field.controlType,
      required: field.required,
      inTable: field.inTable,
      inForm: field.inForm,
      sortable: field.sortable,
      filterable: field.filterable,
      editable: field.editable,
      defaultValue: normalizeDefaultValue(field.defaultValue),
      options: safeJson(field.optionsJson),
      optionsEndpoint: field.optionsEndpoint || undefined,
    };
  }
}

function safeJson(value: string) {
  try {
    return value ? JSON.parse(value) : [];
  } catch {
    return [];
  }
}

function normalizeDefaultValue(value: string) {
  if (value === '') return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (!Number.isNaN(Number(value)) && value.trim() !== '') return Number(value);
  return value;
}

function createUid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}