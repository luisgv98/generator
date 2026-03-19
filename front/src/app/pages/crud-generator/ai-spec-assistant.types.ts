import { CrudGeneratorSpec } from './crud-generator.types';

export interface AiWizardState {
  description: string;
  entityName: string;
  entityNamePlural: string;
  featureName: string;

  goal: 'read-only' | 'crud' | null;
  editingMode: 'modal' | 'page' | null;

  hasDetail: boolean | null;
  detailName: string | null;
  detailEntityName: string | null;
  detailEntityNamePlural: string | null;
  detailSelectionMode: 'select' | 'table-checkbox' | null;

  mainFields: string[];
  route: string | null;

  currentQuestionKey:
    | 'goal'
    | 'fields'
    | 'editingMode'
    | 'hasDetail'
    | 'detailSelectionMode'
    | 'route'
    | null;
}

export interface AiWizardUi {
  title: string;
  summary: string;
  currentQuestion: string | null;
  suggestedAnswers: string[];
}

export interface AiWizardResponse {
  status: 'needs_input' | 'ready';
  state: AiWizardState;
  ui: AiWizardUi;
  draftSpec: CrudGeneratorSpec | null;
}