export function generateCrudFiles(spec) {
  spec = normalizedSpec(spec);

  const names = getNames(spec);
  const root = names.featureKebab;
  const files = [];

  files.push({
    path: `${root}/interfaces/${names.entityKebab}.ts`,
    content: buildInterfaces(spec, names),
  });

  files.push({
    path: `${root}/data-access/${names.entityKebab}.service.ts`,
    content: buildService(spec, names),
  });

  if (spec.pattern !== 'table-simple') {
    files.push({
      path: `${root}/ui/form-${names.entityKebab}.component.ts`,
      content: buildFormTs(spec, names),
    });
    files.push({
      path: `${root}/ui/form-${names.entityKebab}.component.html`,
      content: buildFormHtml(spec, names),
    });
    files.push({
      path: `${root}/ui/form-${names.entityKebab}.component.css`,
      content: baseFormCss(),
    });
  }

  files.push({
    path: `${root}/${names.featureKebab}.component.ts`,
    content: buildContainerTs(spec, names),
  });

  files.push({
    path: `${root}/${names.featureKebab}.component.html`,
    content: buildContainerHtml(spec, names),
  });

  files.push({
    path: `${root}/${names.featureKebab}.component.css`,
    content: baseContainerCss(),
  });

  if (spec.pattern === 'table-page' || spec.pattern === 'table-page-detail') {
    files.push({
      path: `${root}/editor-${names.entityKebab}.component.ts`,
      content: buildEditorTs(spec, names),
    });
    files.push({
      path: `${root}/editor-${names.entityKebab}.component.html`,
      content: buildEditorHtml(spec, names),
    });
    files.push({
      path: `${root}/editor-${names.entityKebab}.component.css`,
      content: baseEditorCss(),
    });
  }

  files.push({
    path: `${root}/README.generated.md`,
    content: buildReadme(spec, names),
  });

  return files;
}

function normalizedSpec(spec) {
  const next = { ...spec };

  if (!next.fields.some((field) => field.name === 'id')) {
    next.fields = [
      {
        name: 'id',
        label: 'Id',
        tsType: 'number',
        controlType: 'number',
        required: false,
        inTable: false,
        inForm: false,
        sortable: false,
        filterable: false,
        editable: false,
        options: [],
      },
      ...next.fields,
    ];
  }

  if (next.detail && !next.detail.fields.some((field) => field.name === 'id')) {
    next.detail = {
      ...next.detail,
      fields: [
        {
          name: 'id',
          label: 'Id',
          tsType: 'number',
          controlType: 'number',
          required: false,
          inTable: false,
          inForm: false,
          sortable: false,
          filterable: false,
          editable: false,
          options: [],
        },
        ...next.detail.fields,
      ],
    };
  }

  return next;
}

function getNames(spec) {
  const featureKebab = toKebab(spec.featureName);
  const entityKebab = toKebab(spec.entityName);
  const entityPascal = toPascal(spec.entityName);
  const entityCamel = toCamel(spec.entityName);
  const entityPluralCamel = toCamel(spec.entityNamePlural);

  const detail = spec.detail
    ? {
        detailNameKebab: toKebab(spec.detail.name),
        detailNameCamel: toCamel(spec.detail.name),
        detailNamePascal: toPascal(spec.detail.name),
        detailEntityKebab: toKebab(spec.detail.entityName),
        detailEntityPascal: toPascal(spec.detail.entityName),
        detailEntityCamel: toCamel(spec.detail.entityName),
        detailEntityPluralCamel: toCamel(spec.detail.entityNamePlural),
        detailEntityPluralPascal: toPascal(spec.detail.entityNamePlural),
      }
    : null;

  return {
    featureKebab,
    entityKebab,
    entityPascal,
    entityCamel,
    entityPluralCamel,
    libraryImportPath: spec.libraryImportPath || '@defensa/ui',
    detail,
  };
}

function buildInterfaces(spec, names) {
  const aliases = spec.fields
    .filter((f) => f.controlType === 'select-static' && f.options?.length)
    .map(
      (f) =>
        `export type ${names.entityPascal}${cap(f.name)} = ${f.options
          .map((o) => literal(o.value))
          .join(' | ')};`
    )
    .join('\n');

  const ifaceFields = spec.fields
    .map((f) => `  ${f.name}: ${fieldTsType(spec, names, f)};`)
    .join('\n');

  const detailInterface = spec.detail
    ? [
        `export interface ${names.detail.detailEntityPascal} {`,
        spec.detail.fields
          .map((f) => `  ${f.name}: ${detailFieldTsType(names, f)};`)
          .join('\n'),
        `}`,
        ``,
      ].join('\n')
    : '';

  const detailArrayLine = spec.detail
    ? `  ${spec.detail.name}: ${names.detail.detailEntityPascal}[];`
    : '';

  const formFields = formFieldsOnly(spec)
    .map((f) => `  ${f.name}: ${fieldTsType(spec, names, f)};`)
    .join('\n');

  return [
    detailInterface,
    `export interface ${names.entityPascal} {`,
    ifaceFields,
    detailArrayLine,
    `}`,
    ``,
    aliases,
    aliases ? `` : ``,
    `export interface ${names.entityPascal}FormValue {`,
    formFields,
    `}`,
    ``,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildService(spec, names) {
  const entityType = names.entityPascal;
  const formType = `${names.entityPascal}FormValue`;

  const hasCreate = spec.actions.includes('create');
  const hasEdit = spec.actions.includes('edit');
  const hasDelete = spec.actions.includes('delete');
  const withForm = spec.pattern !== 'table-simple';
  const usesId =
    hasCreate ||
    hasEdit ||
    hasDelete ||
    spec.pattern === 'table-page' ||
    spec.pattern === 'table-page-detail';

  const hasDetail = spec.pattern === 'table-page-detail' && !!spec.detail;

  const mainMock = spec.fields
    .map((f) => `      ${f.name}: ${sampleValue(spec, names, f)},`)
    .join('\n');

  const detailMock = hasDetail
    ? `      ${spec.detail.name}: [${sampleDetailItem(spec, names, 1)}],`
    : '';

  const mock = [mainMock, detailMock].filter(Boolean).join('\n');

  const defaults = formFieldsOnly(spec)
    .map((f) => `      ${f.name}: ${defaultValue(spec, names, f)},`)
    .join('\n');

  const mainCreateFields = spec.fields
    .map((f) => {
      if (f.name === 'id') return `      id: this.nextId++,`;
      if (formFieldsOnly(spec).some((x) => x.name === f.name)) {
        return `      ${f.name}: payload.${f.name},`;
      }
      return `      ${f.name}: ${sampleValue(spec, names, f)},`;
    })
    .join('\n');

  const detailCreateField = hasDetail
    ? `      ${spec.detail.name}: [...this.${names.detail.detailNameCamel}Seleccionados()],`
    : '';

  const createFields = [mainCreateFields, detailCreateField].filter(Boolean).join('\n');

  const mainUpdateFields = spec.fields
    .map((f) => {
      if (f.name === 'id') return `            id: item.id,`;
      if (formFieldsOnly(spec).some((x) => x.name === f.name)) {
        return `            ${f.name}: payload.${f.name},`;
      }
      return `            ${f.name}: item.${f.name},`;
    })
    .join('\n');

  const detailUpdateField = hasDetail
    ? `            ${spec.detail.name}: [...this.${names.detail.detailNameCamel}Seleccionados()],`
    : '';

  const updateFields = [mainUpdateFields, detailUpdateField].filter(Boolean).join('\n');

  const detailSignals = hasDetail
    ? `
  readonly ${names.detail.detailNameCamel}Disponibles = signal<${names.detail.detailEntityPascal}[]>([
${indent(sampleDetailItems(spec, names), 4)}
  ]);
  readonly ${names.detail.detailNameCamel}Seleccionados = signal<${names.detail.detailEntityPascal}[]>([]);
`
    : '';

  const detailMethods = hasDetail
    ? `
  add${names.detail.detailEntityPascal}ById(id: number): void {
    const item = this.${names.detail.detailNameCamel}Disponibles().find(detail => detail.id === id);
    if (!item) return;

    const exists = this.${names.detail.detailNameCamel}Seleccionados().some(detail => detail.id === id);
    if (exists) return;

    this.${names.detail.detailNameCamel}Seleccionados.update(list => [...list, item]);
  }

  remove${names.detail.detailEntityPascal}(id: number): void {
    this.${names.detail.detailNameCamel}Seleccionados.update(list => list.filter(detail => detail.id !== id));
  }

  update${names.detail.detailEntityPascal}(id: number, patch: Partial<${names.detail.detailEntityPascal}>): void {
    this.${names.detail.detailNameCamel}Seleccionados.update(list =>
      list.map(detail => detail.id === id ? ({ ...detail, ...patch }) : detail)
    );
  }

  toggle${names.detail.detailEntityPascal}Selection(
    id: number,
    selected: boolean,
    selectionField?: keyof ${names.detail.detailEntityPascal}
  ): void {
    const source = this.${names.detail.detailNameCamel}Disponibles().find(detail => detail.id === id);
    if (!source) return;

    if (!selected) {
      this.${names.detail.detailNameCamel}Seleccionados.update(list =>
        list.filter(detail => detail.id !== id)
      );
      return;
    }

    const exists = this.${names.detail.detailNameCamel}Seleccionados().some(detail => detail.id === id);
    if (exists) {
      if (selectionField) {
        this.update${names.detail.detailEntityPascal}(id, { [selectionField]: true } as Partial<${names.detail.detailEntityPascal}>);
      }
      return;
    }

    const created = selectionField
      ? ({ ...source, [selectionField]: true } as ${names.detail.detailEntityPascal})
      : ({ ...source } as ${names.detail.detailEntityPascal});

    this.${names.detail.detailNameCamel}Seleccionados.update(list => [...list, created]);
  }

  set${names.detail.detailNamePascal}Seleccionados(items: ${names.detail.detailEntityPascal}[]): void {
    this.${names.detail.detailNameCamel}Seleccionados.set(items ?? []);
  }
`
    : '';

  const closeFormModal =
    withForm && spec.pattern === 'table-modal-form'
      ? `
  closeFormModal(): void {
${hasEdit || hasCreate ? `    this.selectedItem.set(null);\n` : ''}    this.isFormModalOpen.set(false);
    this.saving.set(false);
    this.error.set(null);
  }
`
      : '';

  return `import { Injectable, signal } from '@angular/core';
import { ${entityType}${withForm ? `, ${formType}` : ''}${hasDetail ? `, ${names.detail.detailEntityPascal}` : ''} } from '../interfaces/${names.entityKebab}';

@Injectable({ providedIn: 'root' })
export class ${entityType}Service {
${hasCreate ? `  private nextId = 2;\n` : ''}  readonly items = signal<${entityType}[]>([
    {
${mock}
    }
  ]);

${hasEdit || hasCreate || spec.pattern === 'table-page' || spec.pattern === 'table-page-detail' ? `  readonly selectedItem = signal<${entityType} | null>(null);\n` : ''}${hasDelete ? `  readonly deletingItem = signal<${entityType} | null>(null);\n` : ''}  readonly loading = signal(false);
${withForm ? `  readonly saving = signal(false);\n` : ''}  readonly error = signal<string | null>(null);
${withForm && spec.pattern === 'table-modal-form' ? `  readonly isFormModalOpen = signal(false);\n` : ''}${hasDelete ? `  readonly isDeleteModalOpen = signal(false);\n` : ''}${detailSignals}${withForm ? `
  createEmptyFormValue(): ${formType} {
    return {
${defaults}
    };
  }
` : ''}${usesId ? `
  getById(id: number): ${entityType} | null {
    return this.items().find(item => item.id === id) ?? null;
  }
` : ''}${hasCreate && spec.pattern === 'table-modal-form' ? `
  openCreate(): void {
    this.selectedItem.set(null);
    this.isFormModalOpen.set(true);
  }
` : ''}${hasEdit && spec.pattern === 'table-modal-form' ? `
  openEdit(item: ${entityType}): void {
    this.selectedItem.set(item);
    this.isFormModalOpen.set(true);
  }
` : ''}${closeFormModal}${hasDelete ? `
  openDelete(item: ${entityType}): void {
    this.deletingItem.set(item);
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    this.deletingItem.set(null);
    this.isDeleteModalOpen.set(false);
  }
` : ''}${detailMethods}${hasCreate || hasEdit ? `
  save(payload: ${formType}, id?: number | null): ${entityType} {
${withForm ? `    this.saving.set(true);\n` : ''}${hasEdit ? `
    if (id != null) {
      let updated: ${entityType} | null = null;

      this.items.update(list =>
        list.map(item => {
          if (item.id !== id) return item;

          const updatedItem: ${entityType} = {
${updateFields}
          };

          updated = updatedItem;
          return updatedItem;
        })
      );
${withForm ? `
      this.saving.set(false);` : ''}
      if (!updated) {
        throw new Error('${entityType} no encontrado para editar.');
      }
      return updated;
    }
` : ''}${hasCreate ? `
    const created: ${entityType} = {
${createFields}
    };

    this.items.update(list => [created, ...list]);
${withForm ? `
    this.saving.set(false);` : ''}
    return created;
` : ''}

    throw new Error('La operación save no está soportada por esta spec.');
  }
` : ''}${hasDelete ? `
  remove(id: number): void {
    this.items.update(list => list.filter(item => item.id !== id));
    this.closeDeleteModal();
  }
` : ''}
}
`;
}

function buildFormTs(spec, names) {
  const aliasImports = spec.fields
    .filter((f) => f.controlType === 'select-static' && f.options?.length)
    .map((f) => `${names.entityPascal}${cap(f.name)}`)
    .join(', ');

  const extraImports = aliasImports ? `, ${aliasImports}` : '';

  const optionProps = spec.fields
    .filter((f) => f.controlType === 'select-static' && f.options?.length)
    .map((f) => {
      const alias = `${names.entityPascal}${cap(f.name)}`;
      const propName = `${f.name}Options`;
      const options = f.options
        .map(
          (o) =>
            `    { label: '${escapeSingle(o.label)}', value: ${literal(o.value)} as ${alias} }`
        )
        .join(',\n');

      return `  readonly ${propName}: LibOption<${alias}>[] = [\n${options}\n  ];`;
    })
    .join('\n\n');

  return `import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonComponent, CheckboxComponent, InputComponent, LibDatePickerComponent, LibOption, SelectComponent } from '${names.libraryImportPath}';
import { ${names.entityPascal}FormValue${extraImports} } from '../interfaces/${names.entityKebab}';

@Component({
  selector: 'form-${names.entityKebab}',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ButtonComponent, CheckboxComponent, InputComponent, LibDatePickerComponent, SelectComponent],
  templateUrl: './form-${names.entityKebab}.component.html',
  styleUrls: ['./form-${names.entityKebab}.component.css']
})
export class Form${names.entityPascal}Component {
  @Input({ required: true }) form!: FormGroup;
  @Input() saving = false;
  @Input() mode: 'create' | 'edit' = 'create';
  @Input() showActions = true;

  @Output() save = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

${optionProps || '  // Sin opciones estáticas en esta spec.'}

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.save.emit();
  }
}
`;
}

function buildFormHtml(spec) {
  const rows = formFieldsOnly(spec).map(buildControlHtml).join('\n\n');

  return `<form class="crud-form" [formGroup]="form" (ngSubmit)="submit()">
${indent(rows, 2)}

  @if (showActions) {
    <div class="crud-form__actions">
      <lib-button variant="neutral" label="Cancelar" (clicked)="cancel.emit()"></lib-button>
      <lib-button type="submit" variant="primary" [loading]="saving" label="Guardar"></lib-button>
    </div>
  }
</form>
`;
}

function buildContainerTs(spec, names) {
  const withForm = spec.pattern !== 'table-simple';
  const hasTable = spec.pattern !== 'form-simple';
  const hasCreate = spec.actions.includes('create');
  const hasEdit = spec.actions.includes('edit');
  const hasDelete = spec.actions.includes('delete');
  const hasRowActions = hasEdit || hasDelete;
  const pageLike = spec.pattern === 'table-page' || spec.pattern === 'table-page-detail';
  const needsFormInContainer = spec.pattern !== 'table-simple' && !pageLike;

  const angularCoreImports = ['Component', 'inject'];
  if (hasDelete) angularCoreImports.push('computed');
  if (needsFormInContainer) angularCoreImports.push('effect');

  const interfaceImports = [`${names.entityPascal}`];
  if (needsFormInContainer) interfaceImports.push(`${names.entityPascal}FormValue`);

  const libraryImports = [];
  if (hasTable) libraryImports.push('ColumnDef', 'LibTableComponent');
  if (hasCreate || hasDelete || hasEdit) libraryImports.push('ButtonComponent');
  if (hasRowActions) libraryImports.push('LibTableActionsDirective');

  const imports = [
    `import { CommonModule } from '@angular/common';`,
    `import { ${angularCoreImports.join(', ')} } from '@angular/core';`,
    needsFormInContainer
      ? `import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';`
      : '',
    pageLike ? `import { Router } from '@angular/router';` : '',
    libraryImports.length
      ? `import { ${libraryImports.join(', ')} } from '${names.libraryImportPath}';`
      : '',
    needsFormInContainer
      ? `import { Form${names.entityPascal}Component } from './ui/form-${names.entityKebab}.component';`
      : '',
    `import { ${interfaceImports.join(', ')} } from './interfaces/${names.entityKebab}';`,
    `import { ${names.entityPascal}Service } from './data-access/${names.entityKebab}.service';`,
  ]
    .filter(Boolean)
    .join('\n');

  const componentImports = ['CommonModule'];
  if (needsFormInContainer) {
    componentImports.push('ReactiveFormsModule', `Form${names.entityPascal}Component`);
  }
  if (hasCreate || hasDelete || hasEdit) {
    componentImports.push('ButtonComponent');
  }
  if (hasTable) {
    componentImports.push('LibTableComponent');
  }
  if (hasRowActions) {
    componentImports.push('LibTableActionsDirective');
  }

  const columns = hasTable
    ? tableFieldsOnly(spec)
        .map((field) => {
          const parts = [
            `key: '${field.name}'`,
            `header: '${escapeSingle(field.label)}'`,
            `type: '${columnType(field)}'`,
            `sortable: ${field.sortable === true}`,
            `filterable: ${field.filterable === true}`,
          ];

          if (isBoolean(field)) {
            parts.push(`format: (value: boolean) => value ? 'Sí' : 'No'`);
          }

          if (field.controlType === 'select-static' && field.options?.length) {
            parts.push(
              `options: [${field.options
                .map(
                  (o) => `{ label: '${escapeSingle(o.label)}', value: ${literal(o.value)} }`
                )
                .join(', ')}]`
            );
          }

          return `    { ${parts.join(', ')} }`;
        })
        .join(',\n')
    : '';

  const formControls = needsFormInContainer
    ? formFieldsOnly(spec)
        .map(
          (field) =>
            `    ${field.name}: [${defaultValue(spec, names, field)}, [${validators(field).join(', ')}]]`
        )
        .join(',\n')
    : '';

  const patch = needsFormInContainer
    ? formFieldsOnly(spec)
        .map((field) => `        ${field.name}: current.${field.name}`)
        .join(',\n')
    : '';

  const reset = needsFormInContainer
    ? formFieldsOnly(spec)
        .map((field) => `        ${field.name}: this.store.createEmptyFormValue().${field.name}`)
        .join(',\n')
    : '';

  return `${imports}

@Component({
  selector: '${names.featureKebab}',
  standalone: true,
  imports: [${componentImports.join(', ')}],
  templateUrl: './${names.featureKebab}.component.html',
  styleUrls: ['./${names.featureKebab}.component.css']
})
export class ${names.entityPascal}ContainerComponent {
  readonly store = inject(${names.entityPascal}Service);
  ${needsFormInContainer ? 'private readonly fb = inject(FormBuilder);' : ''}
  ${pageLike ? 'private readonly router = inject(Router);' : ''}

  readonly items = this.store.items;
${hasTable ? `
  readonly columns: ColumnDef<${names.entityPascal}>[] = [
${columns}
  ];` : ''}${hasDelete ? `
  readonly deleteMessage = computed(() => {
    const current = this.store.deletingItem();
    if (!current) return '';
    return '¿Seguro que quieres eliminar ' + current.${primaryTextField(spec)} + '?';
  });` : ''}${needsFormInContainer ? `
  readonly form = this.fb.group({
${formControls}
  });

  constructor() {
    effect(() => {
      const current = this.store.selectedItem();

      if (current) {
        this.form.patchValue({
${patch}
        });
        return;
      }

      this.form.reset({
${reset}
      });
    });
  }` : ''}${hasCreate ? `

  onCreate(): void {
    ${pageLike ? `this.router.navigate(['${spec.route || '/' + names.featureKebab}/new']);` : `this.store.openCreate();`}
  }` : ''}${hasEdit ? `

  onEdit(row: ${names.entityPascal}): void {
    ${pageLike ? `this.router.navigate(['${spec.route || '/' + names.featureKebab}', row.id]);` : `this.store.openEdit(row);`}
  }` : ''}${hasDelete ? `

  onDelete(row: ${names.entityPascal}): void {
    this.store.openDelete(row);
  }

  confirmDelete(): void {
    const current = this.store.deletingItem();
    if (!current) return;
    this.store.remove(current.id);
  }` : ''}${needsFormInContainer ? `

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.form.getRawValue() as ${names.entityPascal}FormValue;
    const current = this.store.selectedItem();
    this.store.save(payload, current?.id ?? null);
    this.store.closeFormModal();
  }` : ''}
}
`;
}

function buildContainerHtml(spec, names) {
  const hasCreate = spec.actions.includes('create');
  const hasEdit = spec.actions.includes('edit');
  const hasDelete = spec.actions.includes('delete');
  const hasRowActions = hasEdit || hasDelete;
  const hasTable = spec.pattern !== 'form-simple';

  const headerButton = hasCreate
    ? `
    <lib-button variant="primary" icon="+" label="Nuevo" (clicked)="onCreate()"></lib-button>`
    : '';

  const formModal =
    spec.pattern === 'table-modal-form'
      ? `
@if (store.isFormModalOpen()) {
  <div class="ui_modal" role="dialog" aria-modal="true">
    <div class="ui_modal__backdrop" (click)="store.closeFormModal()"></div>
    <div class="ui_modal__panel">
      <div class="ui_modal__header">
        <div class="ui_modal__title">{{ store.selectedItem() ? 'Editar ${escapeSingle(spec.entityName)}' : 'Nuevo ${escapeSingle(spec.entityName)}' }}</div>
        <button type="button" class="ui_modal__close" (click)="store.closeFormModal()">✕</button>
      </div>
      <div class="ui_modal__body">
        <form-${names.entityKebab}
          [form]="form"
          [saving]="store.saving()"
          [mode]="store.selectedItem() ? 'edit' : 'create'"
          [showActions]="true"
          (save)="onSave()"
          (cancel)="store.closeFormModal()"
        ></form-${names.entityKebab}>
      </div>
    </div>
  </div>
}`
      : '';

  const deleteModal = hasDelete
    ? `
@if (store.isDeleteModalOpen()) {
  <div class="ui_modal" role="dialog" aria-modal="true">
    <div class="ui_modal__backdrop" (click)="store.closeDeleteModal()"></div>
    <div class="ui_modal__panel ui_modal__panel--sm">
      <div class="ui_modal__header">
        <div class="ui_modal__title">Confirmar eliminación</div>
        <button type="button" class="ui_modal__close" (click)="store.closeDeleteModal()">✕</button>
      </div>
      <div class="ui_modal__body">
        <p>{{ deleteMessage() }}</p>
      </div>
      <div class="ui_modal__footer">
        <lib-button variant="neutral" label="Cancelar" (clicked)="store.closeDeleteModal()"></lib-button>
        <lib-button variant="danger" label="Eliminar" (clicked)="confirmDelete()"></lib-button>
      </div>
    </div>
  </div>
}`
    : '';

  const content = [];
  content.push(`<div class="crud">`);
  content.push(`  <header class="crud__header">`);
  content.push(`    <div>`);
  content.push(`      <h1 class="crud__title">${escapeSingle(spec.featureName)}</h1>`);
  content.push(`      <p class="crud__subtitle">Generado desde spec por el CRUD generator.</p>`);
  content.push(`    </div>`);
  content.push(`    <div class="crud__toolbar">${headerButton}`);
  content.push(`    </div>`);
  content.push(`  </header>`);

  if (hasTable) {
    content.push(`  <div class="crud__table">`);
    content.push(`    <lib-table`);
    content.push(`      [data]="items()"`);
    content.push(`      [columns]="columns"`);
    content.push(`      [columnPicker]="false"`);
    content.push(`      [actionsEnabled]="${hasRowActions}"`);
    content.push(`      [paginationEnabled]="true"`);
    content.push(`    >`);

    if (hasRowActions) {
      content.push(`      <ng-template libTableActions let-row>`);
      content.push(`        <div class="crud__row-actions">`);
      if (hasEdit) {
        content.push(
          `          <lib-button variant="secondary" label="Editar" (clicked)="onEdit(row)"></lib-button>`
        );
      }
      if (hasDelete) {
        content.push(
          `          <lib-button variant="danger" label="Eliminar" (clicked)="onDelete(row)"></lib-button>`
        );
      }
      content.push(`        </div>`);
      content.push(`      </ng-template>`);
    }

    content.push(`    </lib-table>`);
    content.push(`  </div>`);
  }

  content.push(`</div>`);
  content.push(formModal);
  content.push(deleteModal);

  return content.join('\n');
}

function buildEditorTs(spec, names) {
  if (spec.pattern === 'table-page-detail') {
    return buildDetailEditorTs(spec, names);
  }

  return buildSimpleEditorTs(spec, names);
}

function buildSimpleEditorTs(spec, names) {
  const formControls = formFieldsOnly(spec)
    .map(
      (field) =>
        `    ${field.name}: [${defaultValue(spec, names, field)}, [${validators(field).join(', ')}]]`
    )
    .join(',\n');

  const patch = formFieldsOnly(spec)
    .map((field) => `        ${field.name}: current.${field.name}`)
    .join(',\n');

  return `import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonComponent, CardComponent } from '${names.libraryImportPath}';
import { Form${names.entityPascal}Component } from './ui/form-${names.entityKebab}.component';
import { ${names.entityPascal}FormValue } from './interfaces/${names.entityKebab}';
import { ${names.entityPascal}Service } from './data-access/${names.entityKebab}.service';

@Component({
  selector: 'editor-${names.entityKebab}',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, Form${names.entityPascal}Component, ButtonComponent, CardComponent],
  templateUrl: './editor-${names.entityKebab}.component.html',
  styleUrls: ['./editor-${names.entityKebab}.component.css']
})
export class Editor${names.entityPascal}Component {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly store = inject(${names.entityPascal}Service);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.group({
${formControls}
  });

  constructor() {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam && idParam !== 'new' ? Number(idParam) : null;
    const current = id != null ? this.store.getById(id) : null;

    if (current) {
      this.store.selectedItem.set(current);
      this.form.patchValue({
${patch}
      });
      return;
    }

    this.store.selectedItem.set(null);
  }

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.form.getRawValue() as ${names.entityPascal}FormValue;
    const current = this.store.selectedItem();
    this.store.save(payload, current?.id ?? null);
    this.router.navigate(['./../'], { relativeTo: this.route });
  }

  onCancel(): void {
    this.router.navigate(['./../'], { relativeTo: this.route });
  }
}
`;
}

function buildDetailEditorTs(spec, names) {
  const formControls = formFieldsOnly(spec)
    .map(
      (field) =>
        `    ${field.name}: [${defaultValue(spec, names, field)}, [${validators(field).join(', ')}]]`
    )
    .join(',\n');

  const patch = formFieldsOnly(spec)
    .map((field) => `        ${field.name}: current.${field.name}`)
    .join(',\n');

  const detailColumns = spec.detail.fields
    .filter((field) => field.inTable)
    .map((field) => {
      const parts = [
        `key: '${field.name}'`,
        `header: '${escapeSingle(field.label)}'`,
        `type: '${columnType(field)}'`,
        `sortable: false`,
        `filterable: false`,
      ];

      if (isBoolean(field)) {
        parts.push(`format: (value: boolean) => value ? 'Sí' : 'No'`);
      }

      return `    { ${parts.join(', ')} }`;
    })
    .join(',\n');

  const selectionMode = getDetailSelectionMode(spec);
  const selectionField = getDetailSelectionField(spec);

  const selectionRowsComputed =
    selectionMode === 'table-checkbox' && selectionField
      ? `
  readonly ${names.detail.detailNameCamel}TableRows = computed(() => {
    const selectedMap = new Map(
      this.store.${names.detail.detailNameCamel}Seleccionados().map(item => [item.id, item])
    );

    return this.store.${names.detail.detailNameCamel}Disponibles().map(item => {
      const selected = selectedMap.get(item.id);
      return {
        ...item,
        ...(selected ?? {}),
        ${selectionField.name}: !!selected,
      };
    });
  });
`
      : '';

  return `import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonComponent, CardComponent, ColumnDef, LibOption, LibTableActionsDirective, LibTableCellDirective, LibTableComponent, SelectComponent } from '${names.libraryImportPath}';
import { Form${names.entityPascal}Component } from './ui/form-${names.entityKebab}.component';
import { ${names.entityPascal}FormValue, ${names.detail.detailEntityPascal} } from './interfaces/${names.entityKebab}';
import { ${names.entityPascal}Service } from './data-access/${names.entityKebab}.service';

@Component({
  selector: 'editor-${names.entityKebab}',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    Form${names.entityPascal}Component,
    ButtonComponent,
    CardComponent,
    SelectComponent,
    LibTableComponent,
    LibTableActionsDirective,
    LibTableCellDirective
  ],
  templateUrl: './editor-${names.entityKebab}.component.html',
  styleUrls: ['./editor-${names.entityKebab}.component.css']
})
export class Editor${names.entityPascal}Component {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly store = inject(${names.entityPascal}Service);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.group({
${formControls}
  });

  readonly ${names.detail.detailEntityCamel}ToAdd = this.fb.control<number | null>(null);

  readonly ${names.detail.detailNameCamel}Columns: ColumnDef<${names.detail.detailEntityPascal}>[] = [
${detailColumns}
  ];
${selectionRowsComputed}
  readonly ${names.detail.detailNameCamel}Options = computed<LibOption<number>[]>(() => {
    const selectedIds = new Set(this.store.${names.detail.detailNameCamel}Seleccionados().map(item => item.id));

    return this.store.${names.detail.detailNameCamel}Disponibles()
      .filter(item => !selectedIds.has(item.id))
      .map(item => ({
        label: String(item.${primaryTextField({ fields: spec.detail.fields })}),
        value: item.id,
      }));
  });

  constructor() {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam && idParam !== 'new' ? Number(idParam) : null;
    const current = id != null ? this.store.getById(id) : null;

    if (current) {
      this.store.selectedItem.set(current);
      this.store.set${names.detail.detailNamePascal}Seleccionados(current.${spec.detail.name} ?? []);
      this.form.patchValue({
${patch}
      });
      return;
    }

    this.store.selectedItem.set(null);
    this.store.set${names.detail.detailNamePascal}Seleccionados([]);
  }

  onAdd${names.detail.detailEntityPascal}(): void {
    const id = this.${names.detail.detailEntityCamel}ToAdd.value;
    if (id == null) return;
    this.store.add${names.detail.detailEntityPascal}ById(id);
    this.${names.detail.detailEntityCamel}ToAdd.setValue(null);
  }

  onRemove${names.detail.detailEntityPascal}(row: ${names.detail.detailEntityPascal}): void {
    this.store.remove${names.detail.detailEntityPascal}(row.id);
  }

  onToggleDetailCheckbox(
    row: ${names.detail.detailEntityPascal},
    field: keyof ${names.detail.detailEntityPascal},
    checked: boolean
  ): void {
    this.store.update${names.detail.detailEntityPascal}(row.id, { [field]: checked } as Partial<${names.detail.detailEntityPascal}>);
  }

  onToggle${names.detail.detailEntityPascal}Selection(
    row: ${names.detail.detailEntityPascal},
    checked: boolean
  ): void {
    this.store.toggle${names.detail.detailEntityPascal}Selection(
      row.id,
      checked,
      '${selectionField?.name || 'enabled'}'
    );
  }

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.form.getRawValue() as ${names.entityPascal}FormValue;
    const current = this.store.selectedItem();
    this.store.save(payload, current?.id ?? null);
    this.router.navigate(['./../'], { relativeTo: this.route });
  }

  onCancel(): void {
    this.router.navigate(['./../'], { relativeTo: this.route });
  }
}
`;
}

function buildEditorHtml(spec, names) {
  if (spec.pattern === 'table-page-detail') {
    const selectionMode = getDetailSelectionMode(spec);
    const selectionField = getDetailSelectionField(spec);
    const editableCheckboxFields = detailEditableCheckboxFields(spec);

    const cellTemplatesSelectMode =
      spec.detail.editable
        ? editableCheckboxFields
            .map(
              (field) => `      <ng-template [libTableCell]="'${field.name}'" let-row>
        <label class="editor-page__detail-checkbox">
          <input
            type="checkbox"
            [checked]="!!row.${field.name}"
            (change)="onToggleDetailCheckbox(row, '${field.name}', $any($event.target).checked)"
          />
        </label>
      </ng-template>`
            )
            .join('\n')
        : '';

    const cellTemplatesTableCheckbox =
      selectionMode === 'table-checkbox' && selectionField
        ? `      <ng-template [libTableCell]="'${selectionField.name}'" let-row>
        <label class="editor-page__detail-checkbox">
          <input
            type="checkbox"
            [checked]="!!row.${selectionField.name}"
            (change)="onToggle${names.detail.detailEntityPascal}Selection(row, $any($event.target).checked)"
          />
        </label>
      </ng-template>`
        : '';

    const detailBlock =
      selectionMode === 'table-checkbox'
        ? `<lib-card [title]="'${escapeSingle(spec.detail.title)}'" [padding]="20">
    <lib-table
      [data]="${names.detail.detailNameCamel}TableRows()"
      [columns]="${names.detail.detailNameCamel}Columns"
      [columnPicker]="false"
      [actionsEnabled]="false"
      [paginationEnabled]="true"
    >
${cellTemplatesTableCheckbox}
    </lib-table>
  </lib-card>`
        : `<lib-card [title]="'${escapeSingle(spec.detail.title)}'" [padding]="20">
    <div class="editor-page__detail-toolbar">
      <lib-select
        [label]="'${escapeSingle(spec.detail.entityName)} disponible'"
        [options]="${names.detail.detailNameCamel}Options()"
        [formControl]="${names.detail.detailEntityCamel}ToAdd"
      ></lib-select>
      <lib-button variant="primary" label="Añadir" (clicked)="onAdd${names.detail.detailEntityPascal}()"></lib-button>
    </div>

    <lib-table
      [data]="store.${names.detail.detailNameCamel}Seleccionados()"
      [columns]="${names.detail.detailNameCamel}Columns"
      [columnPicker]="false"
      [actionsEnabled]="true"
      [paginationEnabled]="true"
    >
${cellTemplatesSelectMode ? `${cellTemplatesSelectMode}\n` : ''}      <ng-template libTableActions let-row>
        <div class="crud__row-actions">
          <lib-button variant="danger" label="Quitar" (clicked)="onRemove${names.detail.detailEntityPascal}(row)"></lib-button>
        </div>
      </ng-template>
    </lib-table>
  </lib-card>`;

    return `<div class="editor-page editor-page--detail">
  <lib-card [title]="'${escapeSingle(spec.entityName)} - edición'" [padding]="20">
    <form-${names.entityKebab}
      [form]="form"
      [saving]="store.saving()"
      [mode]="store.selectedItem() ? 'edit' : 'create'"
      [showActions]="false"
      (save)="onSave()"
      (cancel)="onCancel()"
    ></form-${names.entityKebab}>
  </lib-card>

  ${detailBlock}

  <div class="editor-page__footer-actions">
    <lib-button variant="neutral" label="Cancelar" (clicked)="onCancel()"></lib-button>
    <lib-button variant="primary" label="Guardar" [loading]="store.saving()" (clicked)="onSave()"></lib-button>
  </div>
</div>
`;
  }

  return `<div class="editor-page">
  <lib-card [title]="'${escapeSingle(spec.entityName)} - edición'" [padding]="20">
    <form-${names.entityKebab}
      [form]="form"
      [saving]="store.saving()"
      [mode]="store.selectedItem() ? 'edit' : 'create'"
      [showActions]="false"
      (save)="onSave()"
      (cancel)="onCancel()"
    ></form-${names.entityKebab}>
  </lib-card>

  <div class="editor-page__footer-actions">
    <lib-button variant="neutral" label="Cancelar" (clicked)="onCancel()"></lib-button>
    <lib-button variant="primary" label="Guardar" [loading]="store.saving()" (clicked)="onSave()"></lib-button>
  </div>
</div>
`;
}

function buildReadme(spec, names) {
  const fieldList = spec.fields.map((f) => `- ${f.name} (${f.tsType})`).join('\n');
  const detailBlock = spec.detail
    ? `\n## Detalle\n- Tipo: ${spec.detail.type}\n- Nombre: ${spec.detail.name}\n- Entidad: ${spec.detail.entityName}\n- Editable: ${spec.detail.editable ? 'sí' : 'no'}\n- Modo selección: ${getDetailSelectionMode(spec)}`
    : '';

  return `# ${spec.featureName}

Generado automáticamente.

## Datos de la spec
- Entidad: ${spec.entityName}
- Patrón: ${spec.pattern}
- Ruta sugerida: ${spec.route || '/' + names.featureKebab}

## Campos
${fieldList}${detailBlock}
`;
}

function baseFormCss() {
  return `.crud-form {
  display: grid;
  gap: 16px;
}

.crud-form__field {
  display: grid;
  gap: 6px;
}

.crud-form__error {
  color: #b42318;
  font-size: 12px;
}

.crud-form__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}`;
}

function baseContainerCss() {
  return `.crud {
  display: grid;
  gap: 16px;
}

.crud__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.crud__title {
  margin: 0;
}

.crud__subtitle {
  margin: 4px 0 0;
  color: #666;
}

.crud__toolbar {
  display: flex;
  gap: 8px;
}

.crud__row-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.ui_modal {
  position: fixed;
  inset: 0;
  z-index: 1000;
}

.ui_modal__backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
}

.ui_modal__panel {
  position: relative;
  width: min(720px, calc(100vw - 32px));
  margin: 48px auto;
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
}

.ui_modal__panel--sm {
  width: min(420px, calc(100vw - 32px));
}

.ui_modal__header,
.ui_modal__footer {
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ui_modal__body {
  padding: 16px;
}

.ui_modal__title {
  font-weight: 600;
}

.ui_modal__close {
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 18px;
}`;
}

function baseEditorCss() {
  return `.editor-page {
  display: grid;
  gap: 16px;
}

.editor-page--detail {
  grid-template-columns: 1fr;
}

.editor-page__detail-toolbar {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  align-items: end;
  margin-bottom: 16px;
}

.editor-page__detail-checkbox {
  display: flex;
  justify-content: center;
  align-items: center;
}

.editor-page__footer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  position: sticky;
  bottom: 0;
  background: #fff;
  padding-top: 8px;
}`;
}

function formFieldsOnly(spec) {
  return spec.fields.filter((f) => f.inForm);
}

function tableFieldsOnly(spec) {
  return spec.fields.filter((f) => f.inTable);
}

function detailEditableCheckboxFields(spec) {
  if (!spec.detail) return [];
  return spec.detail.fields.filter(
    (field) => field.inTable && field.controlType === 'checkbox' && field.editable
  );
}

function getDetailSelectionMode(spec) {
  return spec.detail?.selectionMode || 'select';
}

function getDetailSelectionField(spec) {
  if (!spec.detail) return null;

  return (
    spec.detail.fields.find(
      (field) => field.inTable && field.controlType === 'checkbox' && field.editable
    ) || null
  );
}

function isBoolean(field) {
  return field.tsType === 'boolean' || field.controlType === 'checkbox';
}

function fieldTsType(spec, names, field) {
  if (field.controlType === 'select-static' && field.options?.length) {
    return `${names.entityPascal}${cap(field.name)}`;
  }

  if (field.tsType === 'date') {
    return 'string';
  }

  return field.tsType;
}

function detailFieldTsType(names, field) {
  if (field.tsType === 'date') return 'string';
  return field.tsType;
}

function defaultValue(spec, names, field) {
  if (field.defaultValue !== undefined) {
    return literal(field.defaultValue);
  }

  switch (field.controlType) {
    case 'checkbox':
      return 'false';
    case 'number':
      return '0';
    case 'select-static':
      return field.options?.length ? literal(field.options[0].value) : `''`;
    default:
      return `''`;
  }
}

function sampleValue(spec, names, field, index = 1) {
  if (field.name === 'id') {
    return String(index);
  }

  if (field.defaultValue !== undefined) {
    return literal(field.defaultValue);
  }

  switch (field.controlType) {
    case 'email':
      return `'demo${index}@demo.com'`;
    case 'number':
      return String(index);
    case 'checkbox':
      return index % 2 === 0 ? 'false' : 'true';
    case 'date':
      return `'2026-01-0${Math.min(index, 9)}'`;
    case 'select-static':
      return field.options?.length ? literal(field.options[0].value) : `''`;
    default:
      return `'${escapeSingle(cap(field.name))} ${index}'`;
  }
}

function sampleDetailItem(spec, names, index) {
  return `{ ${spec.detail.fields
    .map((field) => `${field.name}: ${sampleValue(spec, names, field, index)}`)
    .join(', ')} }`;
}

function sampleDetailItems(spec, names) {
  return [1, 2, 3].map((index) => sampleDetailItem(spec, names, index)).join(',\n');
}

function columnType(field) {
  switch (field.controlType) {
    case 'number':
      return 'number';
    case 'date':
      return 'date';
    default:
      return 'text';
  }
}

function validators(field) {
  const list = [];

  if (field.required) list.push('Validators.required');
  if (field.controlType === 'email') list.push('Validators.email');
  if (field.validations?.minLength) list.push(`Validators.minLength(${field.validations.minLength})`);
  if (field.validations?.maxLength) list.push(`Validators.maxLength(${field.validations.maxLength})`);
  if (field.validations?.min !== undefined) list.push(`Validators.min(${field.validations.min})`);
  if (field.validations?.max !== undefined) list.push(`Validators.max(${field.validations.max})`);
  if (field.validations?.pattern) list.push(`Validators.pattern(${literal(field.validations.pattern)})`);

  return list;
}

function buildControlHtml(field) {
  const label = escapeSingle(field.label);
  const errorBlock = buildErrorHtml(field);

  if (field.controlType === 'select-static' || field.controlType === 'select-endpoint') {
    const optionsProp = `${field.name}Options`;

    return `<div class="crud-form__field">
  <lib-select
    [label]="'${label}'"
    [options]="${optionsProp}"
    formControlName="${field.name}"
  ></lib-select>
${indent(errorBlock, 2)}
</div>`;
  }

  if (field.controlType === 'checkbox') {
    return `<div class="crud-form__field">
  <lib-checkbox
    [label]="'${label}'"
    formControlName="${field.name}"
  ></lib-checkbox>
${indent(errorBlock, 2)}
</div>`;
  }

  if (field.controlType === 'date') {
    return `<div class="crud-form__field">
  <lib-date-picker
    [label]="'${label}'"
    formControlName="${field.name}"
  ></lib-date-picker>
${indent(errorBlock, 2)}
</div>`;
  }

  const inputType = field.controlType === 'textarea' ? 'text' : field.controlType;

  return `<div class="crud-form__field">
  <lib-input
    [label]="'${label}'"
    type="${inputType}"
    formControlName="${field.name}"
  ></lib-input>
${indent(errorBlock, 2)}
</div>`;
}

function buildErrorHtml(field) {
  const checks = [];

  if (field.required) {
    checks.push(`@if (form.get('${field.name}')?.touched && form.get('${field.name}')?.hasError('required')) {
  <small class="crud-form__error">${escapeSingle(field.label)} es obligatorio.</small>
}`);
  }

  if (field.controlType === 'email') {
    checks.push(`@if (form.get('${field.name}')?.touched && form.get('${field.name}')?.hasError('email')) {
  <small class="crud-form__error">El formato de ${escapeSingle(field.label)} no es válido.</small>
}`);
  }

  if (field.validations?.minLength) {
    checks.push(`@if (form.get('${field.name}')?.touched && form.get('${field.name}')?.hasError('minlength')) {
  <small class="crud-form__error">${escapeSingle(field.label)} debe tener al menos ${field.validations.minLength} caracteres.</small>
}`);
  }

  if (field.validations?.maxLength) {
    checks.push(`@if (form.get('${field.name}')?.touched && form.get('${field.name}')?.hasError('maxlength')) {
  <small class="crud-form__error">${escapeSingle(field.label)} no puede superar ${field.validations.maxLength} caracteres.</small>
}`);
  }

  if (field.validations?.min !== undefined) {
    checks.push(`@if (form.get('${field.name}')?.touched && form.get('${field.name}')?.hasError('min')) {
  <small class="crud-form__error">${escapeSingle(field.label)} debe ser mayor o igual que ${field.validations.min}.</small>
}`);
  }

  if (field.validations?.max !== undefined) {
    checks.push(`@if (form.get('${field.name}')?.touched && form.get('${field.name}')?.hasError('max')) {
  <small class="crud-form__error">${escapeSingle(field.label)} debe ser menor o igual que ${field.validations.max}.</small>
}`);
  }

  if (field.validations?.pattern) {
    checks.push(`@if (form.get('${field.name}')?.touched && form.get('${field.name}')?.hasError('pattern')) {
  <small class="crud-form__error">${escapeSingle(field.label)} no tiene el formato esperado.</small>
}`);
  }

  return checks.join('\n');
}

function primaryTextField(spec) {
  const preferred = ['name', 'nombre', 'title', 'titulo', 'username', 'email'];
  const foundPreferred = preferred.find((name) => spec.fields.some((field) => field.name === name));

  if (foundPreferred) {
    return foundPreferred;
  }

  const firstStringField = spec.fields.find(
    (field) =>
      field.name !== 'id' &&
      (field.tsType === 'string' ||
        field.controlType === 'text' ||
        field.controlType === 'email')
  );

  return firstStringField?.name || 'id';
}

function toKebab(value) {
  return String(value)
    .trim()
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .toLowerCase();
}

function toPascal(value) {
  return String(value)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => cap(part.toLowerCase()))
    .join('');
}

function toCamel(value) {
  const pascal = toPascal(value);
  return pascal ? pascal.charAt(0).toLowerCase() + pascal.slice(1) : '';
}

function cap(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function literal(value) {
  if (value === null) return 'null';
  if (typeof value === 'string') return `'${escapeSingle(value)}'`;
  return String(value);
}

function escapeSingle(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, `\\'`);
}

function indent(text, spaces) {
  const pad = ' '.repeat(spaces);
  return text
    .split('\n')
    .map((line) => (line ? `${pad}${line}` : line))
    .join('\n');
}