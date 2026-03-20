import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import JSZip from 'jszip';
import { crudSpecSchema } from './schema.js';
import { generateCrudFiles } from './templates.js';
import { aiProposeRequestSchema, aiRefineRequestSchema } from './ai/ai-spec.schema.js';
import { proposeSpecFromDescription, refineSpecFromAnswers } from './ai/ai-spec.service.js';
import { aiWizardRouter } from './ai/ai-wizard.routes.js';
import { runMigrations } from './db/migrations.js';
import { aiSessionsRouter } from './routes/ai-sessions.routes.js';
import {
  getAiSessionById,
  getLatestAiSpecBySessionAndKind,
  saveAiSpec,
  saveSpecDiff,
} from './db/repositories/ai-session.repository.js';
import { createSpecDiff } from './utils/spec-diff.js';
import { approvedExamplesRouter } from './routes/approved-examples.routes.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, name: 'crud-generator-backend' });
});

app.post('/api/generator/crud', async (req, res) => {
  const { sessionId, ...specPayload } = req.body ?? {};

  const parsed = crudSpecSchema.safeParse(specPayload);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Spec inválida',
      errors: parsed.error.flatten(),
    });
  }

  const spec = parsed.data;

  if (sessionId !== undefined && sessionId !== null) {
    const numericSessionId = Number(sessionId);

    if (Number.isNaN(numericSessionId)) {
      return res.status(400).json({
        message: 'sessionId no es válido.',
      });
    }

    const session = getAiSessionById(numericSessionId);

    if (!session) {
      return res.status(404).json({
        message: `No existe la sesión ${numericSessionId}.`,
      });
    }

    saveAiSpec({
      sessionId: numericSessionId,
      kind: 'final',
      spec,
    });

    const latestProposed = getLatestAiSpecBySessionAndKind(numericSessionId, 'proposed');

    if (latestProposed?.spec_json) {
      const diff = createSpecDiff(latestProposed.spec_json, spec);

      if (diff.summary.hasChanges) {
        saveSpecDiff({
          sessionId: numericSessionId,
          diff,
        });
      }
    }
  }

  const files = generateCrudFiles(spec);
  const zip = new JSZip();

  files.forEach((file) => zip.file(file.path, file.content));

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${toKebab(spec.featureName)}.zip"`
  );
  res.send(buffer);
});

app.post('/api/ai/propose-spec', async (req, res) => {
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

app.post('/api/ai/refine-spec', async (req, res) => {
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

app.use('/api/ai-wizard', aiWizardRouter);
app.use('/api/ai-sessions', aiSessionsRouter);
app.use('/api/approved-examples', approvedExamplesRouter);

runMigrations();

const port = process.env.PORT || 3001;
app.listen(port, () => {
  console.log(`CRUD generator backend escuchando en http://localhost:${port}`);
  console.log('[ENV] AI_PROVIDER =', process.env.AI_PROVIDER);
  console.log('[ENV] OLLAMA_URL =', process.env.OLLAMA_URL);
  console.log('[ENV] OLLAMA_MODEL =', process.env.OLLAMA_MODEL);
});

function toKebab(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}