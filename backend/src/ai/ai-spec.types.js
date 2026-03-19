export const SUPPORTED_PATTERNS = [
  'table-simple',
  'table-modal-form',
  'table-page',
  'table-page-detail',
  'form-simple',
];

export const SUPPORTED_CONTROL_TYPES = [
  'text',
  'email',
  'number',
  'password',
  'textarea',
  'checkbox',
  'date',
  'select-static',
  'select-endpoint',
];

export const SUPPORTED_DETAIL_SELECTION_MODES = ['select', 'table-checkbox'];

export const DEFAULT_TECHNICAL_CONTEXT = {
  framework: 'Angular',
  stateStrategy: 'signals',
  uiLibrary: '@defensa/ui',
  forms: 'ReactiveForms',
};