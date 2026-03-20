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
import { AiSpecAssistantService } from './ai-spec-assistant.service';
import { AiWizardResponse, AiWizardSuggestion } from './ai-spec-assistant.types';
import {
  CrudControlType,
  CrudDetailSelectionMode,
  CrudFieldSpec,
  CrudGeneratorSpec,
  CrudPattern,
} from './crud-generator.types';
import { LearningAdminService } from './learning-admin.service';
import {
  AiSession,
  AiSessionDetailResponse,
  ApprovedExample,
} from './learning-admin.types';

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
  private readonly ai = inject(AiSpecAssistantService);
  private readonly learningAdmin = inject(LearningAdminService);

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
      name: ['permisos'],
      title: ['Permisos del rol'],
      entityName: ['Permiso'],
      entityNamePlural: ['Permisos'],
      editable: [true],
      selectionMode: ['table-checkbox' as CrudDetailSelectionMode],
      fields: this.fb.array([]),
    }),
  });

  readonly wizardForm = this.fb.group({
    description: ['', Validators.required],
    answer: [''],
  });

  loading = false;
  wizardLoading = false;
  wizardGenerateLoading = false;
  errorMessage = '';
  wizardErrorMessage = '';

  wizardResult: AiWizardResponse | null = null;

  showManualEditor = false;
  showWizardJson = false;
  showLearningPanel = true;

  sessionsLoading = false;
  sessionsError = '';
  sessions: AiSession[] = [];
  selectedSessionDetail: AiSessionDetailResponse | null = null;
  selectedSessionId: number | null = null;

  examplesLoading = false;
  examplesError = '';
  approvedExamples: ApprovedExample[] = [];

  approvingExample = false;
  learningMessage = '';

  constructor() {
    this.resetToDefaultExample();
    this.refreshLearningData();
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

  get wizardDraftSpecJson(): string {
    if (!this.wizardResult?.draftSpec) return '';
    return JSON.stringify(this.wizardResult.draftSpec, null, 2);
  }

  get wizardIsReady(): boolean {
    return this.wizardResult?.status === 'ready' && !!this.wizardResult.draftSpec;
  }

  get wizardCurrentQuestion(): string {
    return this.wizardResult?.ui.currentQuestion || '';
  }

  get wizardSuggestedAnswers(): string[] {
    return this.wizardResult?.ui.suggestedAnswers || [];
  }

  get wizardSummary(): string {
    return this.wizardResult?.ui.summary || '';
  }

  get wizardTitle(): string {
    return this.wizardResult?.ui.title || 'Asistente IA';
  }

  get wizardEntityName(): string {
    return this.wizardResult?.state.entityName || '-';
  }

  get wizardEntityNamePlural(): string {
    return this.wizardResult?.state.entityNamePlural || '-';
  }

  get wizardGoalLabel(): string {
    const goal = this.wizardResult?.state.goal;
    if (goal === 'crud') return 'CRUD';
    if (goal === 'read-only') return 'Solo consulta';
    return 'Pendiente';
  }

  get wizardEditingModeLabel(): string {
    const mode = this.wizardResult?.state.editingMode;
    if (mode === 'modal') return 'Modal';
    if (mode === 'page') return 'Página';
    return 'Pendiente';
  }

  get wizardRouteLabel(): string {
    return this.wizardResult?.state.route || 'Pendiente';
  }

  get wizardSuggestions(): AiWizardSuggestion[] {
    return this.wizardResult?.suggestions || [];
  }

  addField(initial?: Partial<CrudFieldSpec>): void {
    this.fields.push(this.createFieldGroup(initial));
  }

  removeField(index: number): void {
    this.fields.removeAt(index);
  }

  addDetailField(initial?: Partial<CrudFieldSpec>): void {
    this.detailFields.push(this.createFieldGroup(initial));
  }

  removeDetailField(index: number): void {
    this.detailFields.removeAt(index);
  }

  getFieldUid(control: AbstractControl): string {
    return (control as FormGroup).get('__uid')?.value;
  }

  isIdField(control: AbstractControl): boolean {
    return (control as FormGroup).get('name')?.value === 'id';
  }

  isSelectStaticField(control: AbstractControl): boolean {
    return (control as FormGroup).get('controlType')?.value === 'select-static';
  }

  getSelectStaticHelp(): string {
    return `[
  { "label": "Madrid", "value": 1 },
  { "label": "Toledo", "value": 2 }
]`;
  }

  startWizard(): void {
    this.wizardErrorMessage = '';

    if (this.wizardForm.get('description')?.invalid) {
      this.wizardForm.markAllAsTouched();
      return;
    }

    const description = this.wizardForm.get('description')?.value || '';

    this.wizardLoading = true;
    this.wizardResult = null;
    this.wizardForm.get('answer')?.setValue('');
    this.showWizardJson = false;

    this.ai.startWizard(description).subscribe({
      next: (result) => {
        this.wizardLoading = false;
        this.wizardResult = result;
        this.refreshSessions();
      },
      error: (error) => {
        this.wizardLoading = false;
        this.wizardErrorMessage =
          error?.error?.message || 'No se pudo iniciar el asistente.';
      },
    });
  }

  answerWizard(answer?: string): void {
    this.wizardErrorMessage = '';

    if (!this.wizardResult) return;

    const finalAnswer = (answer ?? this.wizardForm.get('answer')?.value ?? '').trim();
    if (!finalAnswer) return;

    this.wizardLoading = true;

    this.ai
      .answerWizard(this.wizardResult.sessionId, this.wizardResult.state, finalAnswer)
      .subscribe({
        next: (result) => {
          this.wizardLoading = false;
          this.wizardResult = result;
          this.wizardForm.get('answer')?.setValue('');
          this.refreshSessions();
        },
        error: (error) => {
          this.wizardLoading = false;
          this.wizardErrorMessage =
            error?.error?.message || 'No se pudo continuar el asistente.';
        },
      });
  }

  resetWizard(): void {
    this.wizardResult = null;
    this.wizardErrorMessage = '';
    this.wizardForm.reset({
      description: '',
      answer: '',
    });
    this.showWizardJson = false;
  }

  toggleWizardJson(): void {
    this.showWizardJson = !this.showWizardJson;
  }

  toggleManualEditor(): void {
    this.showManualEditor = !this.showManualEditor;
  }

  toggleLearningPanel(): void {
    this.showLearningPanel = !this.showLearningPanel;
  }

  applyWizardSpec(): void {
    if (!this.wizardResult?.draftSpec) return;
    this.applySpecToForm(this.wizardResult.draftSpec);
    this.showManualEditor = true;
  }

  applySuggestion(suggestion: AiWizardSuggestion): void {
    if (suggestion.type !== 'field-config') return;

    const fieldName = suggestion.payload?.['fieldName'];
    const config = suggestion.payload?.['config'];

    if (!fieldName || !config) return;

    const target = this.fields.controls.find(
      (control) => control.get('name')?.value === fieldName
    ) as FormGroup | undefined;

    if (!target) return;

    target.patchValue({
      tsType: config.tsType ?? target.get('tsType')?.value,
      controlType: config.controlType ?? target.get('controlType')?.value,
      required: fieldName === 'id' ? false : (config.required ?? target.get('required')?.value),
      inTable: config.inTable ?? target.get('inTable')?.value,
      inForm: config.inForm ?? target.get('inForm')?.value,
      sortable: config.sortable ?? target.get('sortable')?.value,
      filterable: config.filterable ?? target.get('filterable')?.value,
      editable: config.editable ?? target.get('editable')?.value,
      defaultValue: config.defaultValue ?? target.get('defaultValue')?.value ?? '',
      optionsJson: JSON.stringify(config.options ?? []),
      optionsEndpoint: config.optionsEndpoint ?? '',
    });

    this.showManualEditor = true;
    this.learningMessage = `Sugerencia aplicada al campo "${fieldName}".`;
  }

  generateFromWizardSpec(): void {
    if (!this.wizardResult?.draftSpec) return;

    this.wizardGenerateLoading = true;
    this.errorMessage = '';

    const payload = {
      ...this.wizardResult.draftSpec,
      sessionId: this.wizardResult.sessionId,
    };

    this.api.generate(payload as any).subscribe({
      next: (blob) => {
        this.wizardGenerateLoading = false;
        this.downloadZip(blob, this.wizardResult!.draftSpec!.featureName);
        this.refreshSessions();
      },
      error: (error) => {
        this.wizardGenerateLoading = false;
        this.errorMessage =
          error?.error?.message || 'No se pudo generar el zip desde el asistente.';
      },
    });
  }

  generate(): void {
    this.errorMessage = '';

    const selectStaticError = this.validateSelectStaticFields();
    if (selectStaticError) {
      this.errorMessage = selectStaticError;
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const spec = this.buildSpecFromForm();
    const payload =
      this.wizardResult?.sessionId
        ? { ...spec, sessionId: this.wizardResult.sessionId }
        : spec;

    this.loading = true;

    this.api.generate(payload as any).subscribe({
      next: (blob) => {
        this.loading = false;
        this.downloadZip(blob, spec.featureName);
        this.refreshSessions();
        if (this.wizardResult?.sessionId) {
          this.loadSessionDetail(this.wizardResult.sessionId);
        }
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error?.error?.message || 'No se pudo generar el zip.';
      },
    });
  }

  refreshLearningData(): void {
    this.refreshSessions();
    this.refreshApprovedExamples();
  }

  refreshSessions(): void {
    this.sessionsLoading = true;
    this.sessionsError = '';

    this.learningAdmin.listSessions().subscribe({
      next: (response) => {
        this.sessionsLoading = false;
        this.sessions = response.items;
      },
      error: (error) => {
        this.sessionsLoading = false;
        this.sessionsError =
          error?.error?.message || 'No se pudieron cargar las sesiones.';
      },
    });
  }

  loadSessionDetail(sessionId: number): void {
    this.selectedSessionId = sessionId;
    this.learningMessage = '';

    this.learningAdmin.getSessionDetail(sessionId).subscribe({
      next: (detail) => {
        this.selectedSessionDetail = detail;
      },
      error: (error) => {
        this.learningMessage =
          error?.error?.message || 'No se pudo cargar el detalle de la sesión.';
      },
    });
  }

  deleteSession(sessionId: number): void {
    this.learningMessage = '';

    this.learningAdmin.deleteSession(sessionId).subscribe({
      next: () => {
        if (this.selectedSessionId === sessionId) {
          this.selectedSessionId = null;
          this.selectedSessionDetail = null;
        }
        this.refreshSessions();
        this.learningMessage = `Sesión ${sessionId} eliminada.`;
      },
      error: (error) => {
        this.learningMessage =
          error?.error?.message || 'No se pudo eliminar la sesión.';
      },
    });
  }

  deleteAllSessions(): void {
    this.learningMessage = '';

    this.learningAdmin.deleteAllSessions().subscribe({
      next: () => {
        this.selectedSessionId = null;
        this.selectedSessionDetail = null;
        this.refreshSessions();
        this.learningMessage = 'Sesiones eliminadas.';
      },
      error: (error) => {
        this.learningMessage =
          error?.error?.message || 'No se pudieron eliminar las sesiones.';
      },
    });
  }

  approveSelectedSessionAsExample(kind: 'proposed' | 'final' = 'final'): void {
    if (!this.selectedSessionDetail?.session) return;

    const session = this.selectedSessionDetail.session;
    this.approvingExample = true;
    this.learningMessage = '';

    this.learningAdmin
      .createApprovedExampleFromSession({
        sessionId: session.id,
        kind,
        name: `${session.initial_prompt} (${kind})`,
        description: `Ejemplo aprobado generado desde la sesión ${session.id}.`,
        tags: [
          session.source,
          session.status,
          kind,
          session.model_name || 'sin-modelo',
        ],
      })
      .subscribe({
        next: () => {
          this.approvingExample = false;
          this.refreshApprovedExamples();
          this.learningMessage = `Sesión ${session.id} aprobada como ejemplo (${kind}).`;
        },
        error: (error) => {
          this.approvingExample = false;
          this.learningMessage =
            error?.error?.message || 'No se pudo aprobar la sesión como ejemplo.';
        },
      });
  }

  refreshApprovedExamples(): void {
    this.examplesLoading = true;
    this.examplesError = '';

    this.learningAdmin.listApprovedExamples().subscribe({
      next: (response) => {
        this.examplesLoading = false;
        this.approvedExamples = response.items;
      },
      error: (error) => {
        this.examplesLoading = false;
        this.examplesError =
          error?.error?.message || 'No se pudieron cargar los ejemplos aprobados.';
      },
    });
  }

  deleteApprovedExample(exampleId: number): void {
    this.learningMessage = '';

    this.learningAdmin.deleteApprovedExample(exampleId).subscribe({
      next: () => {
        this.refreshApprovedExamples();
        this.learningMessage = `Ejemplo ${exampleId} eliminado.`;
      },
      error: (error) => {
        this.learningMessage =
          error?.error?.message || 'No se pudo eliminar el ejemplo aprobado.';
      },
    });
  }

  getSessionSpecsCount(): number {
    return this.selectedSessionDetail?.specs?.length ?? 0;
  }

  getSessionDiffsCount(): number {
    return this.selectedSessionDetail?.diffs?.length ?? 0;
  }

  private validateSelectStaticFields(): string | null {
    const allGroups = [
      ...this.fields.controls,
      ...this.detailFields.controls,
    ] as FormGroup[];

    for (const group of allGroups) {
      const fieldName = group.get('name')?.value || 'campo';
      const controlType = group.get('controlType')?.value;
      const optionsJson = group.get('optionsJson')?.value || '';

      if (controlType !== 'select-static') continue;

      const parsed = safeJson(optionsJson);

      if (!Array.isArray(parsed)) {
        return `El campo "${fieldName}" debe tener un JSON de opciones válido.`;
      }

      const hasInvalidShape = parsed.some(
        (item) =>
          !item ||
          typeof item !== 'object' ||
          typeof item.label !== 'string' ||
          !('value' in item)
      );

      if (hasInvalidShape) {
        return `El campo "${fieldName}" usa select-static y debe tener opciones con formato { "label": string, "value": any }.`;
      }
    }

    return null;
  }

  private buildSpecFromForm(): CrudGeneratorSpec {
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
        name: raw.detail?.name || 'detalle',
        title: raw.detail?.title || 'Detalle',
        entityName: raw.detail?.entityName || 'Detalle',
        entityNamePlural: raw.detail?.entityNamePlural || 'Detalles',
        editable: !!raw.detail?.editable,
        selectionMode: raw.detail?.selectionMode || 'select',
        fields: (raw.detail?.fields || []).map((field: any) => this.mapField(field)),
      };
    }

    return spec;
  }

  private applySpecToForm(spec: CrudGeneratorSpec): void {
    this.form.patchValue({
      featureName: spec.featureName,
      entityName: spec.entityName,
      entityNamePlural: spec.entityNamePlural,
      pattern: spec.pattern,
      route: spec.route || '',
      libraryImportPath: spec.libraryImportPath || '@defensa/ui',
      create: spec.actions.includes('create'),
      edit: spec.actions.includes('edit'),
      delete: spec.actions.includes('delete'),
    });

    this.fields.clear();
    spec.fields.forEach((field) => this.addField(field));

    if (spec.detail) {
      this.detailGroup.patchValue({
        type: spec.detail.type,
        name: spec.detail.name,
        title: spec.detail.title,
        entityName: spec.detail.entityName,
        entityNamePlural: spec.detail.entityNamePlural,
        editable: !!spec.detail.editable,
        selectionMode: spec.detail.selectionMode || 'select',
      });

      this.detailFields.clear();
      spec.detail.fields.forEach((field) => this.addDetailField(field));
    } else {
      this.detailFields.clear();
      this.detailGroup.patchValue({
        type: 'related-table',
        name: '',
        title: '',
        entityName: '',
        entityNamePlural: '',
        editable: false,
        selectionMode: 'select',
      });
    }
  }

  private resetToDefaultExample(): void {
    this.fields.clear();
    this.detailFields.clear();

    this.addField({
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

  private createFieldGroup(initial?: Partial<CrudFieldSpec>): FormGroup {
    const isId = initial?.name === 'id';

    return this.fb.group({
      __uid: [createUid()],
      name: [initial?.name ?? '', Validators.required],
      label: [initial?.label ?? '', Validators.required],
      tsType: [initial?.tsType ?? 'string', Validators.required],
      controlType: [initial?.controlType ?? 'text', Validators.required],
      required: [isId ? false : (initial?.required ?? false)],
      inTable: [initial?.inTable ?? true],
      inForm: [initial?.inForm ?? true],
      sortable: [initial?.sortable ?? false],
      filterable: [initial?.filterable ?? false],
      editable: [initial?.editable ?? false],
      defaultValue: [initial?.defaultValue ?? ''],
      optionsJson: [JSON.stringify(initial?.options ?? [])],
      optionsEndpoint: [initial?.optionsEndpoint ?? ''],
    });
  }

  private mapField(field: any): CrudFieldSpec {
    const isId = field.name === 'id';

    return {
      name: field.name,
      label: field.label,
      tsType: field.tsType,
      controlType: field.controlType,
      required: isId ? false : field.required,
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

  private downloadZip(blob: Blob, featureName: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${featureName}.zip`;
    a.click();
    window.URL.revokeObjectURL(url);
  }
}

function safeJson(value: string) {
  try {
    return value ? JSON.parse(value) : [];
  } catch {
    return [];
  }
}

function normalizeDefaultValue(
  value: unknown
): string | number | boolean | null | undefined {
  if (value === null || value === undefined) return undefined;

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();

  if (trimmed === '') return undefined;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;

  const numericValue = Number(trimmed);
  if (!Number.isNaN(numericValue)) return numericValue;

  return trimmed;
}

function createUid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}