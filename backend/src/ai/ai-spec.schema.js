import { z } from 'zod';
import { crudSpecSchema } from '../schema.js';

export const aiSpecResponseSchema = z.object({
  suggestedPattern: z.string(),
  reasoningSummary: z.string(),
  missingQuestions: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  draftSpec: z.any(),
});

export const aiProposeRequestSchema = z.object({
  description: z.string().min(1),
});

export const aiRefineRequestSchema = z.object({
  description: z.string().min(1),
  currentSpec: z.any().optional(),
  answers: z.array(z.string()).default([]),
});

export function validateDraftSpec(draftSpec) {
  const result = crudSpecSchema.safeParse(draftSpec);
  return {
    valid: result.success,
    parsed: result.success ? result.data : null,
    errors: result.success ? [] : result.error.issues,
  };
}