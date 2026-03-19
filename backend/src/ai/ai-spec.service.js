import { aiSpecResponseSchema, validateDraftSpec } from './ai-spec.schema.js';
import { buildAiSystemPrompt, buildAiUserPrompt } from './ai-spec.prompt.js';

export async function proposeSpecFromDescription({ description }) {
  const systemPrompt = buildAiSystemPrompt();
  const userPrompt = buildAiUserPrompt({ description });

  const raw = await callLlmJson({
    systemPrompt,
    userPrompt,
    description,
    currentSpec: null,
    answers: [],
  });

  const normalized = normalizeAiResponse(raw, {
    description,
    currentSpec: null,
    answers: [],
  });

  const parsed = aiSpecResponseSchema.parse(normalized);
  const validation = validateDraftSpec(parsed.draftSpec);

  if (!validation.valid) {
    return {
      ...parsed,
      warnings: [
        ...parsed.warnings,
        ...validation.errors.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
      ],
    };
  }

  return {
    ...parsed,
    draftSpec: validation.parsed,
  };
}

export async function refineSpecFromAnswers({ description, currentSpec, answers }) {
  const systemPrompt = buildAiSystemPrompt();
  const userPrompt = buildAiUserPrompt({ description, currentSpec, answers });

  const raw = await callLlmJson({
    systemPrompt,
    userPrompt,
    description,
    currentSpec,
    answers,
  });

  const normalized = normalizeAiResponse(raw, {
    description,
    currentSpec,
    answers,
  });

  const parsed = aiSpecResponseSchema.parse(normalized);
  const validation = validateDraftSpec(parsed.draftSpec);

  if (!validation.valid) {
    return {
      ...parsed,
      warnings: [
        ...parsed.warnings,
        ...validation.errors.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
      ],
    };
  }

  return {
    ...parsed,
    draftSpec: validation.parsed,
  };
}

async function callLlmJson({ systemPrompt, userPrompt, description, currentSpec, answers }) {
  const provider = (process.env.AI_PROVIDER || 'ollama').toLowerCase();

  console.log('[AI] provider:', provider);

  if (provider === 'ollama') {
    try {
      console.log('[AI] intentando Ollama...');
      console.log('[AI] model:', process.env.OLLAMA_MODEL);
      console.log('[AI] url:', process.env.OLLAMA_URL || 'http://localhost:11434');

      const ollamaResult = await callOllamaJson({ systemPrompt, userPrompt });

      if (ollamaResult) {
        console.log('[AI] respuesta recibida desde Ollama');
        console.log(
          '[AI] preview respuesta Ollama:',
          JSON.stringify(ollamaResult).slice(0, 500)
        );
        return ollamaResult;
      }

      console.log('[AI] Ollama respondió vacío, activo fallback heurístico');
    } catch (error) {
      console.error('[AI] error usando Ollama:', error);
      console.log('[AI] activo fallback heurístico');
    }
  }

  console.log('[AI] usando fallback heurístico');
  return heuristicResponse({ description, currentSpec, answers });
}

async function callOllamaJson({ systemPrompt, userPrompt }) {
  const baseUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
  const model = process.env.OLLAMA_MODEL;
  const timeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS || 180000);

  if (!model) {
    throw new Error('OLLAMA_MODEL no está configurado');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        keep_alive: '10m',
        format: {
          type: 'object',
          properties: {
            suggestedPattern: { type: 'string' },
            reasoningSummary: { type: 'string' },
            missingQuestions: { type: 'array', items: { type: 'string' } },
            warnings: { type: 'array', items: { type: 'string' } },
            draftSpec: { type: 'object' },
          },
          required: [
            'suggestedPattern',
            'reasoningSummary',
            'missingQuestions',
            'warnings',
            'draftSpec',
          ],
        },
        options: {
          temperature: 0,
        },
        prompt: `${systemPrompt}\n\n${userPrompt}\n\nDevuelve solo JSON válido.`,
      }),
    });

    console.log('[AI] status Ollama:', response.status);

    if (!response.ok) {
      const text = await response.text();
      console.error('[AI] body error Ollama:', text);
      throw new Error(`Ollama respondió ${response.status}`);
    }

    const data = await response.json();

    console.log('[AI] respuesta raw Ollama keys:', Object.keys(data || {}));
    console.log('[AI] respuesta raw Ollama preview:', JSON.stringify(data).slice(0, 500));

    const rawText = typeof data?.response === 'string' ? data.response.trim() : '';

    if (!rawText) {
      throw new Error('Ollama no devolvió contenido');
    }

    console.log('[AI] texto JSON de Ollama preview:', rawText.slice(0, 500));

    return safeParseJson(rawText);
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeAiResponse(raw, { description, currentSpec, answers }) {
  const fallback = heuristicResponse({ description, currentSpec, answers });

  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const suggestedPattern =
    typeof raw.suggestedPattern === 'string' ? raw.suggestedPattern : fallback.suggestedPattern;

  const reasoningSummary =
    typeof raw.reasoningSummary === 'string' && raw.reasoningSummary.trim()
      ? raw.reasoningSummary
      : fallback.reasoningSummary;

  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.filter((item) => typeof item === 'string')
    : fallback.warnings;

  const draftSpec = normalizeDraftSpec(
    raw.draftSpec && typeof raw.draftSpec === 'object' ? raw.draftSpec : fallback.draftSpec,
    { description, currentSpec, answers, fallbackDraftSpec: fallback.draftSpec, suggestedPattern }
  );

  const missingQuestions = computeMissingQuestions({
    description,
    answers,
    draftSpec,
  });

  return {
    suggestedPattern,
    reasoningSummary,
    missingQuestions,
    warnings,
    draftSpec,
  };
}

function normalizeDraftSpec(
  draftSpec,
  { description, currentSpec, answers, fallbackDraftSpec, suggestedPattern }
) {
  const routeFromAnswers = extractRouteFromAnswers(answers);
  const routeFromDescription = extractRouteFromText(description);

  const entityName =
    safeString(draftSpec.entityName) ||
    safeString(currentSpec?.entityName) ||
    safeString(fallbackDraftSpec.entityName) ||
    'Entidad';

  const entityNamePlural =
    safeString(draftSpec.entityNamePlural) ||
    safeString(currentSpec?.entityNamePlural) ||
    safeString(fallbackDraftSpec.entityNamePlural) ||
    `${entityName}s`;

  const route =
    routeFromAnswers ||
    routeFromDescription ||
    safeString(draftSpec.route) ||
    safeString(currentSpec?.route) ||
    safeString(fallbackDraftSpec.route) ||
    inferRouteFromEntity(entityName);

  const normalized = {
    featureName:
      safeString(draftSpec.featureName) ||
      safeString(currentSpec?.featureName) ||
      safeString(fallbackDraftSpec.featureName) ||
      `gestor-${toKebab(entityNamePlural)}`,
    entityName,
    entityNamePlural,
    pattern:
      safeString(draftSpec.pattern) ||
      safeString(currentSpec?.pattern) ||
      suggestedPattern ||
      fallbackDraftSpec.pattern ||
      'table-modal-form',
    route,
    libraryImportPath: '@defensa/ui',
    actions: normalizeActions(
      draftSpec.actions || currentSpec?.actions || fallbackDraftSpec.actions
    ),
    fields: ensureIdField(
      normalizeFields(
        draftSpec.fields || currentSpec?.fields || fallbackDraftSpec.fields,
        fallbackDraftSpec.fields
      )
    ),
  };

  if (normalized.pattern === 'table-page-detail') {
    const detailSource = draftSpec.detail || currentSpec?.detail || fallbackDraftSpec.detail || {};

    normalized.detail = {
      type: 'related-table',
      name: safeString(detailSource.name) || 'detalle',
      title: safeString(detailSource.title) || 'Detalle relacionado',
      entityName: safeString(detailSource.entityName) || 'Detalle',
      entityNamePlural: safeString(detailSource.entityNamePlural) || 'Detalles',
      editable: typeof detailSource.editable === 'boolean' ? detailSource.editable : true,
      selectionMode:
        detailSource.selectionMode === 'table-checkbox' ? 'table-checkbox' : 'select',
      fields: ensureIdField(
        normalizeFields(detailSource.fields || [], fallbackDraftSpec.detail?.fields || [])
      ),
    };
  }

  return normalized;
}

function computeMissingQuestions({ description, answers, draftSpec }) {
  const lower = `${description} ${answers.join(' ')}`.toLowerCase();
  const questions = [];

  const explicitRoute = extractRouteFromAnswers(answers) || extractRouteFromText(description);

  const mentionsModal =
    lower.includes('modal') ||
    lower.includes('dialog') ||
    lower.includes('popup');

  const mentionsPage =
    lower.includes('página') ||
    lower.includes('pagina') ||
    lower.includes('page') ||
    lower.includes('editor en página') ||
    lower.includes('edición en página') ||
    lower.includes('edicion en pagina');

  const mentionsDetail =
    lower.includes('detalle') ||
    lower.includes('permiso') ||
    lower.includes('related') ||
    lower.includes('relacionad');

  const saysNoDetail =
    lower.includes('sin detalle') ||
    lower.includes('sin detalle relacionado') ||
    lower.includes('no tiene detalle');

  const needsModalOrPageQuestion =
    !mentionsDetail &&
    !saysNoDetail &&
    !mentionsModal &&
    !mentionsPage;

  const ambiguousNonDetailCrud =
    (draftSpec.pattern === 'table-page' || draftSpec.pattern === 'table-modal-form') &&
    !mentionsModal &&
    !mentionsPage;

  if (needsModalOrPageQuestion || ambiguousNonDetailCrud) {
    questions.push('¿La edición la quieres en modal o en página?');
  }

  if (!explicitRoute) {
    questions.push(`¿Qué ruta base quieres usar? Ahora mismo te propongo "${draftSpec.route}".`);
  }

  return questions;
}

function heuristicResponse({ description, currentSpec = null, answers = [] }) {
  const lower = `${description} ${answers.join(' ')}`.toLowerCase();

  const wantsRoles = lower.includes('rol') || lower.includes('role');
  const wantsDetail =
    lower.includes('permiso') ||
    lower.includes('detalle') ||
    lower.includes('related') ||
    lower.includes('relacionad');

  const wantsPage =
    lower.includes('página') || lower.includes('pagina') || lower.includes('editor');

  const wantsModal =
    lower.includes('modal') ||
    lower.includes('dialog') ||
    lower.includes('popup');

  const saysNoDetail =
    lower.includes('sin detalle') ||
    lower.includes('sin detalle relacionado') ||
    lower.includes('no tiene detalle');

  const wantsTableCheckbox =
    lower.includes('checkbox') ||
    lower.includes('tabla completa') ||
    lower.includes('todos en la tabla');

  const pattern = wantsDetail
    ? 'table-page-detail'
    : wantsPage
      ? 'table-page'
      : wantsModal
        ? 'table-modal-form'
        : saysNoDetail
          ? 'table-page'
          : 'table-page';

  const explicitRoute = extractRouteFromAnswers(answers) || extractRouteFromText(description);
  const inferredRoute = wantsRoles
    ? '/rol'
    : inferRouteFromEntity(currentSpec?.entityName || 'Entidad');
  const finalRoute = explicitRoute || inferredRoute;

  const draftSpec = wantsRoles
    ? {
        featureName: 'gestor-roles',
        entityName: 'Rol',
        entityNamePlural: 'Roles',
        pattern,
        route: finalRoute,
        libraryImportPath: '@defensa/ui',
        actions: ['create', 'edit', 'delete'],
        fields: [
          {
            name: 'id',
            label: 'Id',
            tsType: 'number',
            controlType: 'number',
            required: false,
            inTable: false,
            inForm: false,
            sortable: false,
            filterable: false,
            editable: false,
            options: [],
          },
          {
            name: 'nombre',
            label: 'Nombre',
            tsType: 'string',
            controlType: 'text',
            required: true,
            inTable: true,
            inForm: true,
            sortable: true,
            filterable: true,
            editable: false,
            options: [],
          },
          {
            name: 'descripcion',
            label: 'Descripción',
            tsType: 'string',
            controlType: 'text',
            required: false,
            inTable: true,
            inForm: true,
            sortable: false,
            filterable: false,
            editable: false,
            options: [],
          },
        ],
        ...(pattern === 'table-page-detail'
          ? {
              detail: {
                type: 'related-table',
                name: 'permisos',
                title: 'Permisos del rol',
                entityName: 'Permiso',
                entityNamePlural: 'Permisos',
                editable: true,
                selectionMode: wantsTableCheckbox ? 'table-checkbox' : 'select',
                fields: [
                  {
                    name: 'id',
                    label: 'Id',
                    tsType: 'number',
                    controlType: 'number',
                    required: false,
                    inTable: false,
                    inForm: false,
                    sortable: false,
                    filterable: false,
                    editable: false,
                    options: [],
                  },
                  {
                    name: 'tipo',
                    label: 'Tipo',
                    tsType: 'string',
                    controlType: 'text',
                    required: false,
                    inTable: true,
                    inForm: false,
                    sortable: false,
                    filterable: false,
                    editable: false,
                    options: [],
                  },
                  {
                    name: 'enabled',
                    label: 'Activo',
                    tsType: 'boolean',
                    controlType: 'checkbox',
                    required: false,
                    inTable: true,
                    inForm: false,
                    sortable: false,
                    filterable: false,
                    editable: true,
                    defaultValue: true,
                    options: [],
                  },
                ],
              },
            }
          : {}),
      }
    : {
        featureName: 'gestor-entidad',
        entityName: 'Entidad',
        entityNamePlural: 'Entidades',
        pattern: wantsModal ? 'table-modal-form' : 'table-page',
        route: explicitRoute || '/entidad',
        libraryImportPath: '@defensa/ui',
        actions: ['create', 'edit', 'delete'],
        fields: [
          {
            name: 'id',
            label: 'Id',
            tsType: 'number',
            controlType: 'number',
            required: false,
            inTable: false,
            inForm: false,
            sortable: false,
            filterable: false,
            editable: false,
            options: [],
          },
          {
            name: 'nombre',
            label: 'Nombre',
            tsType: 'string',
            controlType: 'text',
            required: true,
            inTable: true,
            inForm: true,
            sortable: true,
            filterable: true,
            editable: false,
            options: [],
          },
        ],
      };

  return {
    suggestedPattern: pattern,
    reasoningSummary:
      'He propuesto el patrón según las palabras clave de tabla, edición y detalle relacionado.',
    missingQuestions: computeMissingQuestions({
      description,
      answers,
      draftSpec,
    }),
    warnings: [],
    draftSpec,
  };
}

function normalizeActions(actions) {
  const allowed = ['create', 'edit', 'delete', 'view', 'activate-deactivate'];
  if (!Array.isArray(actions)) return ['create', 'edit', 'delete'];
  const normalized = actions.filter((action) => allowed.includes(action));
  return normalized.length ? normalized : ['create', 'edit', 'delete'];
}

function normalizeFields(fields, fallbackFields = []) {
  const source = Array.isArray(fields) && fields.length ? fields : fallbackFields;

  return source.map((field, index) => ({
    name: safeString(field?.name) || `field${index + 1}`,
    label: safeString(field?.label) || cap(safeString(field?.name) || `Field ${index + 1}`),
    tsType: safeString(field?.tsType) || inferTsType(field?.controlType),
    controlType: safeString(field?.controlType) || 'text',
    required: !!field?.required,
    inTable: field?.inTable !== false,
    inForm: !!field?.inForm,
    sortable: !!field?.sortable,
    filterable: !!field?.filterable,
    editable: !!field?.editable,
    ...(field?.defaultValue !== undefined ? { defaultValue: field.defaultValue } : {}),
    options: Array.isArray(field?.options) ? field.options : [],
    ...(field?.optionsEndpoint ? { optionsEndpoint: field.optionsEndpoint } : {}),
  }));
}

function ensureIdField(fields = []) {
  const hasId = fields.some((field) => field.name === 'id');
  if (hasId) return fields;

  return [
    {
      name: 'id',
      label: 'Id',
      tsType: 'number',
      controlType: 'number',
      required: false,
      inTable: false,
      inForm: false,
      sortable: false,
      filterable: false,
      editable: false,
      options: [],
    },
    ...fields,
  ];
}

function inferTsType(controlType) {
  if (controlType === 'number') return 'number';
  if (controlType === 'checkbox') return 'boolean';
  return 'string';
}

function extractRouteFromAnswers(answers = []) {
  for (const answer of answers) {
    const route = extractRouteFromText(answer);
    if (route) return route;
  }
  return '';
}

function extractRouteFromText(text = '') {
  const match = text.match(/\/[a-z0-9\-/_]*/i);
  return match?.[0] || '';
}

function inferRouteFromEntity(entityName = 'Entidad') {
  return `/${toKebab(entityName)}`;
}

function toKebab(value = '') {
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

function cap(value = '') {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function safeString(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function safeParseJson(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    console.error('[AI] error parseando JSON del modelo:', error);
    console.error('[AI] texto recibido del modelo:', text);
    return null;
  }
}