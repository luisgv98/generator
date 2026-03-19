import express from 'express';
import {
  aiWizardAnswerRequestSchema,
  aiWizardResponseSchema,
  aiWizardStartRequestSchema,
} from './ai-wizard.schema.js';
import { answerWizard, startWizard } from './ai-wizard.service.js';

export const aiWizardRouter = express.Router();

aiWizardRouter.post('/start', async (req, res) => {
  try {
    const payload = aiWizardStartRequestSchema.parse(req.body);
    const result = await startWizard(payload);
    res.json(aiWizardResponseSchema.parse(result));
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo iniciar el asistente.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiWizardRouter.post('/answer', async (req, res) => {
  try {
    const payload = aiWizardAnswerRequestSchema.parse(req.body);
    const result = await answerWizard(payload);
    res.json(aiWizardResponseSchema.parse(result));
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo continuar el asistente.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});