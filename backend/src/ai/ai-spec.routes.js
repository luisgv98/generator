import express from 'express';
import { aiProposeRequestSchema, aiRefineRequestSchema } from './ai-spec.schema.js';
import { proposeSpecFromDescription, refineSpecFromAnswers } from './ai-spec.service.js';

export const aiSpecRouter = express.Router();

aiSpecRouter.post('/propose-spec', async (req, res) => {
  try {
    const payload = aiProposeRequestSchema.parse(req.body);
    const result = await proposeSpecFromDescription(payload);
    res.json(result);
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo proponer la spec.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiSpecRouter.post('/refine-spec', async (req, res) => {
  try {
    const payload = aiRefineRequestSchema.parse(req.body);
    const result = await refineSpecFromAnswers(payload);
    res.json(result);
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo refinar la spec.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});