import { z } from 'zod';

export const aiWizardSuggestionSchema = z.object({
  type: z.enum(['field-config', 'route', 'pattern']),
  key: z.string(),
  message: z.string(),
  sourceExampleIds: z.array(z.number().int().positive()).default([]),
  payload: z.record(z.any()),
});

export const aiWizardStateSchema = z.object({
  description: z.string(),
  entityName: z.string(),
  entityNamePlural: z.string(),
  featureName: z.string(),

  goal: z.enum(['read-only', 'crud']).nullable(),
  editingMode: z.enum(['modal', 'page']).nullable(),

  hasDetail: z.boolean().nullable(),
  detailName: z.string().nullable(),
  detailEntityName: z.string().nullable(),
  detailEntityNamePlural: z.string().nullable(),
  detailSelectionMode: z.enum(['select', 'table-checkbox']).nullable(),

  mainFields: z.array(z.string()),
  route: z.string().nullable(),

  currentQuestionKey: z
    .enum([
      'goal',
      'fields',
      'editingMode',
      'hasDetail',
      'detailSelectionMode',
      'route',
      'exampleSuggestion',
    ])
    .nullable(),

pendingSuggestion: aiWizardSuggestionSchema.nullable().optional().default(null),
acceptedSuggestionKeys: z.array(z.string()).optional().default([]),
rejectedSuggestionKeys: z.array(z.string()).optional().default([]),
acceptedFieldConfigs: z.record(z.any()).optional().default({}),
});

export const aiWizardStartRequestSchema = z.object({
  description: z.string().min(1),
});

export const aiWizardAnswerRequestSchema = z.object({
  sessionId: z.number().int().positive(),
  state: aiWizardStateSchema,
  answer: z.string().min(1),
});

export const aiWizardResponseSchema = z.object({
  sessionId: z.number().int().positive(),
  status: z.enum(['needs_input', 'ready']),
  state: aiWizardStateSchema,
  ui: z.object({
    title: z.string(),
    summary: z.string(),
    currentQuestion: z.string().nullable(),
    suggestedAnswers: z.array(z.string()),
  }),
  suggestions: z.array(aiWizardSuggestionSchema).default([]),
  draftSpec: z.any().nullable(),
});