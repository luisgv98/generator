export type CrudPattern =
  | 'table-modal-form'
  | 'table-page'
  | 'table-page-detail'
  | 'table-simple'
  | 'form-simple';

export type CrudControlType =
  | 'text'
  | 'email'
  | 'number'
  | 'password'
  | 'textarea'
  | 'checkbox'
  | 'date'
  | 'select-static'
  | 'select-endpoint';

export type CrudDetailSelectionMode = 'select' | 'table-checkbox';

export interface CrudOptionSpec {
  label: string;
  value: string | number | boolean;
}

export interface CrudFieldSpec {
  name: string;
  label: string;
  tsType: string;
  controlType: CrudControlType;
  required?: boolean;
  inTable?: boolean;
  inForm?: boolean;
  sortable?: boolean;
  filterable?: boolean;
  editable?: boolean;
  defaultValue?: string | number | boolean | null;
  options?: CrudOptionSpec[];
  optionsEndpoint?: string;
}

export interface CrudDetailSpec {
  type: 'related-table';
  name: string;
  title: string;
  entityName: string;
  entityNamePlural: string;
  editable?: boolean;
  selectionMode?: CrudDetailSelectionMode;
  fields: CrudFieldSpec[];
}

export interface CrudGeneratorSpec {
  featureName: string;
  entityName: string;
  entityNamePlural: string;
  pattern: CrudPattern;
  route?: string;
  libraryImportPath: string;
  actions: Array<'create' | 'edit' | 'delete' | 'view' | 'activate-deactivate'>;
  fields: CrudFieldSpec[];
  detail?: CrudDetailSpec;
}