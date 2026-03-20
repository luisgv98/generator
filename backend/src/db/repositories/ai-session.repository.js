import { db } from '../database.js';

export function createAiSession({
  source,
  modelName = null,
  initialPrompt,
  status = 'in_progress',
}) {
  const stmt = db.prepare(`
    INSERT INTO ai_sessions (source, model_name, initial_prompt, status)
    VALUES (@source, @modelName, @initialPrompt, @status)
  `);

  const result = stmt.run({
    source,
    modelName,
    initialPrompt,
    status,
  });

  const sessionId = Number(result.lastInsertRowid);

  return {
    id: sessionId,
    source,
    model_name: modelName,
    initial_prompt: initialPrompt,
    status,
  };
}

export function getAiSessionById(id) {
  const stmt = db.prepare(`
    SELECT *
    FROM ai_sessions
    WHERE id = ?
  `);

  return stmt.get(Number(id)) ?? null;
}

export function listAiSessions({ limit = 50, offset = 0 } = {}) {
  const stmt = db.prepare(`
    SELECT *
    FROM ai_sessions
    ORDER BY id DESC
    LIMIT ?
    OFFSET ?
  `);

  return stmt.all(Number(limit), Number(offset));
}

export function updateAiSessionStatus(id, status) {
  const stmt = db.prepare(`
    UPDATE ai_sessions
    SET status = ?, updated_at = datetime('now')
    WHERE id = ?
  `);

  stmt.run(status, Number(id));
  return getAiSessionById(id);
}

export function addAiSessionStep({
  sessionId,
  stepIndex,
  role,
  message,
}) {
  const stmt = db.prepare(`
    INSERT INTO ai_session_steps (session_id, step_index, role, message)
    VALUES (@sessionId, @stepIndex, @role, @message)
  `);

  const result = stmt.run({
    sessionId: Number(sessionId),
    stepIndex: Number(stepIndex),
    role,
    message,
  });

  return getAiSessionStepById(result.lastInsertRowid);
}

export function getAiSessionStepById(id) {
  const stmt = db.prepare(`
    SELECT *
    FROM ai_session_steps
    WHERE id = ?
  `);

  return stmt.get(Number(id)) ?? null;
}

export function listAiSessionSteps(sessionId) {
  const stmt = db.prepare(`
    SELECT *
    FROM ai_session_steps
    WHERE session_id = ?
    ORDER BY step_index ASC, id ASC
  `);

  return stmt.all(Number(sessionId));
}

export function getNextStepIndex(sessionId) {
  const stmt = db.prepare(`
    SELECT COALESCE(MAX(step_index), -1) as max_step
    FROM ai_session_steps
    WHERE session_id = ?
  `);

  const row = stmt.get(Number(sessionId));
  return Number(row?.max_step ?? -1) + 1;
}

export function saveAiSpec({
  sessionId,
  kind,
  spec,
}) {
  const stmt = db.prepare(`
    INSERT INTO ai_specs (session_id, kind, spec_json)
    VALUES (@sessionId, @kind, @specJson)
  `);

  const result = stmt.run({
    sessionId: Number(sessionId),
    kind,
    specJson: JSON.stringify(spec),
  });

  return getAiSpecById(result.lastInsertRowid);
}

export function getAiSpecById(id) {
  const stmt = db.prepare(`
    SELECT *
    FROM ai_specs
    WHERE id = ?
  `);

  const row = stmt.get(Number(id));
  return row ? hydrateSpecRow(row) : null;
}

export function listAiSessionSpecsBySession(sessionId) {
  const stmt = db.prepare(`
    SELECT *
    FROM ai_specs
    WHERE session_id = ?
    ORDER BY id ASC
  `);

  return stmt.all(Number(sessionId)).map(hydrateSpecRow);
}

export function getLatestAiSpecBySessionAndKind(sessionId, kind) {
  const stmt = db.prepare(`
    SELECT *
    FROM ai_specs
    WHERE session_id = ? AND kind = ?
    ORDER BY id DESC
    LIMIT 1
  `);

  const row = stmt.get(Number(sessionId), kind);
  return row ? hydrateSpecRow(row) : null;
}

export function saveSpecDiff({
  sessionId,
  diff,
}) {
  const stmt = db.prepare(`
    INSERT INTO spec_diffs (session_id, diff_json)
    VALUES (@sessionId, @diffJson)
  `);

  const result = stmt.run({
    sessionId: Number(sessionId),
    diffJson: JSON.stringify(diff),
  });

  return getSpecDiffById(result.lastInsertRowid);
}

export function getSpecDiffById(id) {
  const stmt = db.prepare(`
    SELECT *
    FROM spec_diffs
    WHERE id = ?
  `);

  const row = stmt.get(Number(id));
  return row ? hydrateDiffRow(row) : null;
}

export function listAiSessionDiffsBySession(sessionId) {
  const stmt = db.prepare(`
    SELECT *
    FROM spec_diffs
    WHERE session_id = ?
    ORDER BY id ASC
  `);

  return stmt.all(Number(sessionId)).map(hydrateDiffRow);
}

export function saveApprovedExample({
  name,
  description,
  tags = [],
  pattern = null,
  entityName = null,
  spec,
}) {
  const stmt = db.prepare(`
    INSERT INTO approved_examples (name, description, tags_json, pattern, entity_name, spec_json)
    VALUES (@name, @description, @tagsJson, @pattern, @entityName, @specJson)
  `);

  const result = stmt.run({
    name,
    description,
    tagsJson: JSON.stringify(tags),
    pattern,
    entityName,
    specJson: JSON.stringify(spec),
  });

  return getApprovedExampleById(result.lastInsertRowid);
}

export function getApprovedExampleById(id) {
  const stmt = db.prepare(`
    SELECT *
    FROM approved_examples
    WHERE id = ?
  `);

  const row = stmt.get(Number(id));
  return row ? hydrateExampleRow(row) : null;
}

export function listApprovedExamples() {
  const stmt = db.prepare(`
    SELECT *
    FROM approved_examples
    ORDER BY id DESC
  `);

  return stmt.all().map(hydrateExampleRow);
}

export function searchApprovedExamples({
  text = '',
  entityName = null,
  pattern = null,
  limit = 3,
} = {}) {
  const all = listApprovedExamples();

  const normalizedText = normalizeSearchText(text);
  const tokens = normalizedText.split(/\s+/).filter(Boolean);

  const scored = all.map((example) => {
    let score = 0;

    if (entityName && example.entity_name?.toLowerCase() === entityName.toLowerCase()) {
      score += 10;
    }

    if (pattern && example.pattern === pattern) {
      score += 6;
    }

    const haystack = normalizeSearchText(
      [
        example.name,
        example.description,
        example.pattern,
        example.entity_name,
        ...(Array.isArray(example.tags_json) ? example.tags_json : []),
        JSON.stringify(example.spec_json ?? {}),
      ]
        .filter(Boolean)
        .join(' ')
    );

    for (const token of tokens) {
      if (haystack.includes(token)) {
        score += 2;
      }
    }

    return { example, score };
  });

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Number(limit))
    .map((item) => item.example);
}

export function upsertProjectPreference(key, value) {
  const stmt = db.prepare(`
    INSERT INTO project_preferences (key, value_json, updated_at)
    VALUES (@key, @valueJson, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET
      value_json = excluded.value_json,
      updated_at = datetime('now')
  `);

  stmt.run({
    key,
    valueJson: JSON.stringify(value),
  });

  return getProjectPreference(key);
}

export function getProjectPreference(key) {
  const stmt = db.prepare(`
    SELECT *
    FROM project_preferences
    WHERE key = ?
  `);

  const row = stmt.get(key);
  return row ? hydratePreferenceRow(row) : null;
}

export function listProjectPreferences() {
  const stmt = db.prepare(`
    SELECT *
    FROM project_preferences
    ORDER BY key ASC
  `);

  return stmt.all().map(hydratePreferenceRow);
}

export function getAiSessionWithDetails(sessionId) {
  const session = getAiSessionById(sessionId);
  if (!session) return null;

  return {
    session,
    steps: listAiSessionSteps(sessionId),
    specs: listAiSessionSpecsBySession(sessionId),
    diffs: listAiSessionDiffsBySession(sessionId),
  };
}

function hydrateSpecRow(row) {
  return {
    ...row,
    spec_json: safeParseJson(row.spec_json),
  };
}

function hydrateDiffRow(row) {
  return {
    ...row,
    diff_json: safeParseJson(row.diff_json),
  };
}

function hydrateExampleRow(row) {
  return {
    ...row,
    tags_json: safeParseJson(row.tags_json),
    spec_json: safeParseJson(row.spec_json),
  };
}

function hydratePreferenceRow(row) {
  return {
    ...row,
    value_json: safeParseJson(row.value_json),
  };
}

function safeParseJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeSearchText(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}