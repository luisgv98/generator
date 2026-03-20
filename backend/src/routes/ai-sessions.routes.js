import express from 'express';
import { db } from '../db/database.js';
import {
  getAiSessionById,
  getAiSessionWithDetails,
  listAiSessionSteps,
  listAiSessionDiffsBySession,
  listAiSessionSpecsBySession,
  listAiSessions,
} from '../db/repositories/ai-session.repository.js';

export const aiSessionsRouter = express.Router();

aiSessionsRouter.get('/', (req, res) => {
  try {
    const limit = Number(req.query.limit ?? 50);
    const offset = Number(req.query.offset ?? 0);

    const sessions = listAiSessions({
      limit: Number.isNaN(limit) ? 50 : limit,
      offset: Number.isNaN(offset) ? 0 : offset,
    });

    res.json({
      items: sessions,
      total: sessions.length,
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudieron obtener las sesiones.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiSessionsRouter.get('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);

    if (Number.isNaN(id)) {
      return res.status(400).json({
        message: 'El id de sesión no es válido.',
      });
    }

    const result = getAiSessionWithDetails(id);

    if (!result) {
      return res.status(404).json({
        message: `No existe la sesión ${id}.`,
      });
    }

    res.json(result);
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo obtener la sesión.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiSessionsRouter.get('/:id/steps', (req, res) => {
  try {
    const id = Number(req.params.id);

    if (Number.isNaN(id)) {
      return res.status(400).json({
        message: 'El id de sesión no es válido.',
      });
    }

    const session = getAiSessionById(id);

    if (!session) {
      return res.status(404).json({
        message: `No existe la sesión ${id}.`,
      });
    }

    const steps = listAiSessionSteps(id);

    res.json({
      session,
      items: steps,
      total: steps.length,
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudieron obtener los pasos de la sesión.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiSessionsRouter.get('/:id/specs', (req, res) => {
  try {
    const id = Number(req.params.id);

    if (Number.isNaN(id)) {
      return res.status(400).json({
        message: 'El id de sesión no es válido.',
      });
    }

    const session = getAiSessionById(id);

    if (!session) {
      return res.status(404).json({
        message: `No existe la sesión ${id}.`,
      });
    }

    const specs = listAiSessionSpecsBySession(id);

    res.json({
      session,
      items: specs,
      total: specs.length,
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudieron obtener las specs de la sesión.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiSessionsRouter.get('/:id/diffs', (req, res) => {
  try {
    const id = Number(req.params.id);

    if (Number.isNaN(id)) {
      return res.status(400).json({
        message: 'El id de sesión no es válido.',
      });
    }

    const session = getAiSessionById(id);

    if (!session) {
      return res.status(404).json({
        message: `No existe la sesión ${id}.`,
      });
    }

    const diffs = listAiSessionDiffsBySession(id);

    res.json({
      session,
      items: diffs,
      total: diffs.length,
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudieron obtener los diffs de la sesión.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiSessionsRouter.delete('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);

    if (Number.isNaN(id)) {
      return res.status(400).json({
        message: 'El id de sesión no es válido.',
      });
    }

    const session = getAiSessionById(id);

    if (!session) {
      return res.status(404).json({
        message: `No existe la sesión ${id}.`,
      });
    }

    const stmt = db.prepare(`DELETE FROM ai_sessions WHERE id = ?`);
    stmt.run(id);

    res.json({
      ok: true,
      deletedSessionId: id,
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudo borrar la sesión.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiSessionsRouter.delete('/', (req, res) => {
  try {
    db.exec(`
      DELETE FROM spec_diffs;
      DELETE FROM ai_specs;
      DELETE FROM ai_session_steps;
      DELETE FROM ai_sessions;
    `);

    res.json({
      ok: true,
      message: 'Sesiones de prueba eliminadas.',
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudieron borrar las sesiones.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

aiSessionsRouter.delete('/', (req, res) => {
  try {
    db.exec(`
      DELETE FROM spec_diffs;
      DELETE FROM ai_specs;
      DELETE FROM ai_session_steps;
      DELETE FROM ai_sessions;
      DELETE FROM sqlite_sequence WHERE name IN ('ai_sessions', 'ai_session_steps', 'ai_specs', 'spec_diffs');
    `);

    res.json({
      ok: true,
      message: 'Sesiones de prueba eliminadas.',
    });
  } catch (error) {
    res.status(400).json({
      message: 'No se pudieron borrar las sesiones.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});