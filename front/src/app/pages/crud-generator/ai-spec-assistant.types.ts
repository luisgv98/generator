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
    | 'exampleSuggestion'
    | null;

  pendingSuggestion: AiWizardSuggestion | null;
  acceptedSuggestionKeys: string[];
  rejectedSuggestionKeys: string[];
  acceptedFieldConfigs: Record<string, any>;
}

export interface AiWizardUi {
  title: string;
  summary: string;
  currentQuestion: string | null;
  suggestedAnswers: string[];
}

export interface AiWizardSuggestion {
  type: 'field-config' | 'route' | 'pattern';
  key: string;
  message: string;
  sourceExampleIds: number[];
  payload: Record<string, any>;
}

export interface AiWizardResponse {
  sessionId: number;
  status: 'needs_input' | 'ready';
  state: AiWizardState;
  ui: AiWizardUi;
  suggestions: AiWizardSuggestion[];
  draftSpec: CrudGeneratorSpec | null;
}