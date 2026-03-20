import express from 'express';
import {
  getAiSessionById,
  getLatestAiSpecBySessionAndKind,
  getApprovedExampleById,
  listApprovedExamples,
  saveApprovedExample,
} from '../db/repositories/ai-session.repository.js';
import { db } from '../db/database.js';

export const approvedExamplesRouter = express.Router();

approvedExamplesRouter.get('/', (_req, res) => {
  try {
    const items = listApprovedExamples();

    res.json({
      items,
      total: items.length,
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudieron obtener los ejemplos aprobados.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

approvedExamplesRouter.get('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);

    if (Number.isNaN(id)) {
      return res.status(400).json({
        message: 'El id del ejemplo no es válido.',
      });
    }

    const item = getApprovedExampleById(id);

    if (!item) {
      return res.status(404).json({
        message: `No existe el ejemplo aprobado ${id}.`,
      });
    }

    res.json(item);
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo obtener el ejemplo aprobado.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

approvedExamplesRouter.post('/', (req, res) => {
  try {
    const {
      name,
      description,
      tags = [],
      pattern = null,
      entityName = null,
      spec,
    } = req.body ?? {};

    if (!name || typeof name !== 'string') {
      return res.status(400).json({
        message: 'El campo "name" es obligatorio.',
      });
    }

    if (!description || typeof description !== 'string') {
      return res.status(400).json({
        message: 'El campo "description" es obligatorio.',
      });
    }

    if (!spec || typeof spec !== 'object') {
      return res.status(400).json({
        message: 'El campo "spec" es obligatorio.',
      });
    }

    const created = saveApprovedExample({
      name,
      description,
      tags: Array.isArray(tags) ? tags : [],
      pattern,
      entityName,
      spec,
    });

    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo guardar el ejemplo aprobado.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

approvedExamplesRouter.post('/from-session', (req, res) => {
  try {
    const {
      sessionId,
      kind = 'final',
      name,
      description,
      tags = [],
    } = req.body ?? {};

    const numericSessionId = Number(sessionId);

    if (Number.isNaN(numericSessionId)) {
      return res.status(400).json({
        message: 'El campo "sessionId" no es válido.',
      });
    }

    if (!name || typeof name !== 'string') {
      return res.status(400).json({
        message: 'El campo "name" es obligatorio.',
      });
    }

    if (!description || typeof description !== 'string') {
      return res.status(400).json({
        message: 'El campo "description" es obligatorio.',
      });
    }

    const session = getAiSessionById(numericSessionId);

    if (!session) {
      return res.status(404).json({
        message: `No existe la sesión ${numericSessionId}.`,
      });
    }

    const specRow = getLatestAiSpecBySessionAndKind(numericSessionId, kind);

    if (!specRow?.spec_json) {
      return res.status(404).json({
        message: `La sesión ${numericSessionId} no tiene spec de tipo "${kind}".`,
      });
    }

    const created = saveApprovedExample({
      name,
      description,
      tags: Array.isArray(tags) ? tags : [],
      pattern: specRow.spec_json?.pattern ?? null,
      entityName: specRow.spec_json?.entityName ?? null,
      spec: specRow.spec_json,
    });

    res.status(201).json({
      sessionId: numericSessionId,
      kind,
      example: created,
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo crear el ejemplo aprobado desde la sesión.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

approvedExamplesRouter.delete('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);

    if (Number.isNaN(id)) {
      return res.status(400).json({
        message: 'El id del ejemplo no es válido.',
      });
    }

    const existing = getApprovedExampleById(id);

    if (!existing) {
      return res.status(404).json({
        message: `No existe el ejemplo aprobado ${id}.`,
      });
    }

    const stmt = db.prepare(`DELETE FROM approved_examples WHERE id = ?`);
    stmt.run(id);

    res.json({
      ok: true,
      deletedExampleId: id,
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo borrar el ejemplo aprobado.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});