import { crudSpecSchema } from '../schema.js';
import { aiWizardResponseSchema } from './ai-wizard.schema.js';
import { buildWizardSystemPrompt, buildWizardUserPrompt } from './ai-wizard.prompt.js';

export async function startWizard({ description }) {
  const raw = await callWizardLlm({
    description,
    state: buildInitialState(description),
    answer: null,
  });

  return normalizeWizardResponse(raw, buildInitialState(description));
}

export async function answerWizard({ state, answer }) {
  const raw = await callWizardLlm({
    description: state.description,
    state,
    answer,
  });

  return normalizeWizardResponse(raw, state);
}

async function callWizardLlm({ description, state, answer }) {
  const systemPrompt = buildWizardSystemPrompt();
  const userPrompt = buildWizardUserPrompt({ description, state, answer });

  const provider = (process.env.AI_PROVIDER || 'ollama').toLowerCase();

  if (provider !== 'ollama') {
    throw new Error('El wizard IA requiere AI_PROVIDER=ollama');
  }

  return callOllamaJson({ systemPrompt, userPrompt });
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
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        keep_alive: '10m',
        format: {
          type: 'object',
          properties: {
            status: { type: 'string' },
            state: { type: 'object' },
            ui: { type: 'object' },
            draftSpec: {},
          },
          required: ['status', 'state', 'ui', 'draftSpec'],
        },
        options: {
          temperature: 0.2,
        },
        prompt: `${systemPrompt}\n\n${userPrompt}`,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Ollama ${response.status}: ${text}`);
    }

    const data = await response.json();
    const rawText = typeof data?.response === 'string' ? data.response.trim() : '';

    if (!rawText) {
      throw new Error('Ollama no devolvió contenido');
    }

    return JSON.parse(rawText);
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeWizardResponse(raw, previousState) {
  const parsed = aiWizardResponseSchema.parse(raw);

  const mergedState = mergeWizardState(previousState, parsed.state);
  const repairedState = repairWizardState(mergedState);
  const nextQuestion = getNextQuestionKey(repairedState);

  if (nextQuestion) {
    return {
      status: 'needs_input',
      state: {
        ...repairedState,
        currentQuestionKey: nextQuestion,
      },
      ui: {
        title: parsed.ui?.title || `Asistente para ${repairedState.entityNamePlural}`,
        summary: buildSummary(repairedState, false),
        currentQuestion: questionText(nextQuestion, repairedState),
        suggestedAnswers: suggestedAnswers(nextQuestion, repairedState),
      },
      draftSpec: null,
    };
  }

  const draftSpec = buildSpecFromState(repairedState);
  const validatedSpec = crudSpecSchema.parse(draftSpec);

  return {
    status: 'ready',
    state: {
      ...repairedState,
      currentQuestionKey: null,
    },
    ui: {
      title: parsed.ui?.title || `Asistente para ${repairedState.entityNamePlural}`,
      summary: buildSummary(repairedState, true),
      currentQuestion: null,
      suggestedAnswers: [],
    },
    draftSpec: validatedSpec,
  };
}

function mergeWizardState(previousState, nextState) {
  return {
    ...previousState,
    ...nextState,
    description: keepString(previousState.description, nextState.description),
    entityName: keepString(previousState.entityName, nextState.entityName),
    entityNamePlural: keepString(previousState.entityNamePlural, nextState.entityNamePlural),
    featureName: keepString(previousState.featureName, nextState.featureName),

    goal: keepEnum(previousState.goal, nextState.goal),
    editingMode: keepEnum(previousState.editingMode, nextState.editingMode),

    hasDetail: keepBoolean(previousState.hasDetail, nextState.hasDetail),
    detailName: keepNullableString(previousState.detailName, nextState.detailName),
    detailEntityName: keepNullableString(previousState.detailEntityName, nextState.detailEntityName),
    detailEntityNamePlural: keepNullableString(
      previousState.detailEntityNamePlural,
      nextState.detailEntityNamePlural
    ),
    detailSelectionMode: keepEnum(
      previousState.detailSelectionMode,
      nextState.detailSelectionMode
    ),

    mainFields:
      Array.isArray(nextState.mainFields) && nextState.mainFields.length
        ? nextState.mainFields
        : previousState.mainFields,

    route: keepNullableString(previousState.route, nextState.route),

    currentQuestionKey: nextState.currentQuestionKey ?? previousState.currentQuestionKey ?? null,
  };
}

function repairWizardState(state) {
  const repaired = { ...state };

  if (repaired.goal === 'read-only') {
    repaired.editingMode = null;

    if (repaired.hasDetail === null) {
      repaired.hasDetail = false;
    }
  }

  if (repaired.hasDetail === false) {
    repaired.detailName = null;
    repaired.detailEntityName = null;
    repaired.detailEntityNamePlural = null;
    repaired.detailSelectionMode = null;
  }

  repaired.mainFields = normalizeFieldNames(repaired.mainFields || []);

  if (!repaired.route || !repaired.route.trim()) {
    repaired.route = null;
  }

  return repaired;
}

function getNextQuestionKey(state) {
  if (!state.goal) return 'goal';
  if (!state.mainFields.length) return 'fields';
  if (state.goal === 'crud' && !state.editingMode) return 'editingMode';
  if (state.goal === 'crud' && state.hasDetail === null) return 'hasDetail';
  if (state.goal === 'crud' && state.hasDetail === true && !state.detailSelectionMode) {
    return 'detailSelectionMode';
  }
  if (!state.route) return 'route';
  return null;
}

function questionText(key, state) {
  switch (key) {
    case 'goal':
      return `¿Qué objetivo tiene esta pantalla de ${state.entityNamePlural.toLowerCase()}? ¿Solo consulta o CRUD?`;
    case 'fields': {
      const suggestions = suggestFieldsForEntity(state.entityName);
      return suggestions.length
        ? `¿Cuáles son los campos principales? Te propongo: ${suggestions.join(', ')}.`
        : `¿Cuáles son los campos principales que deseas incluir en la pantalla de ${state.entityName.toLowerCase()}?`;
    }
    case 'editingMode':
      return '¿La edición la quieres en modal o en página?';
    case 'hasDetail':
      return `¿La pantalla de ${state.entityNamePlural.toLowerCase()} tiene detalle relacionado?`;
    case 'detailSelectionMode':
      return '¿El detalle lo quieres con select + añadir o con tabla completa + checkbox?';
    case 'route':
      return `¿Qué ruta base quieres usar? Te propongo "${inferRouteFromEntity(state.entityName)}".`;
    default:
      return '';
  }
}

function suggestedAnswers(key, state) {
  switch (key) {
    case 'goal':
      return ['Consulta', 'CRUD'];
    case 'fields': {
      const suggestions = suggestFieldsForEntity(state.entityName);
      return suggestions.length ? [`Usa: ${suggestions.join(', ')}`] : [];
    }
    case 'editingMode':
      return ['Modal', 'Página'];
    case 'hasDetail':
      return state.entityName === 'Rol' ? ['Sí, permisos', 'No'] : ['Sí', 'No'];
    case 'detailSelectionMode':
      return ['Select + añadir', 'Tabla + checkbox'];
    case 'route':
      return [inferRouteFromEntity(state.entityName)];
    default:
      return [];
  }
}

function buildSpecFromState(state) {
  const pattern = resolvePattern(state);

  const spec = {
    featureName: state.featureName,
    entityName: state.entityName,
    entityNamePlural: state.entityNamePlural,
    pattern,
    route: state.route || inferRouteFromEntity(state.entityName),
    libraryImportPath: '@defensa/ui',
    actions: state.goal === 'crud' ? ['create', 'edit', 'delete'] : [],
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
      ...state.mainFields.map((field) => buildFieldSpec(field, state.goal === 'crud')),
    ],
  };

  if (pattern === 'table-page-detail') {
    spec.detail = {
      type: 'related-table',
      name: state.detailName || 'detalle',
      title:
        state.detailEntityName === 'Permiso'
          ? 'Permisos del rol'
          : `${state.detailEntityNamePlural || 'Detalles'} relacionados`,
      entityName: state.detailEntityName || 'Detalle',
      entityNamePlural: state.detailEntityNamePlural || 'Detalles',
      editable: true,
      selectionMode: state.detailSelectionMode || 'select',
      fields: buildDetailFields(state),
    };
  }

  return spec;
}

function buildDetailFields(state) {
  if (state.detailEntityName === 'Permiso') {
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
    ];
  }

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
    {
      name: 'nombre',
      label: 'Nombre',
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
  ];
}

function buildFieldSpec(rawFieldName, includeInForm) {
  const name = normalizeCodeFieldName(rawFieldName);
  const inferred = inferFieldType(name);

  return {
    name,
    label: humanizeLabel(name),
    tsType: inferred.tsType,
    controlType: inferred.controlType,
    required: name === 'nombre',
    inTable: true,
    inForm: includeInForm,
    sortable: inferred.tsType === 'number' || inferred.tsType === 'string',
    filterable: inferred.tsType === 'string',
    editable: false,
    ...(inferred.defaultValue !== undefined ? { defaultValue: inferred.defaultValue } : {}),
    options: [],
  };
}

function inferFieldType(name) {
  const lower = name.toLowerCase();

  if (
    lower.includes('email') ||
    lower.includes('correo') ||
    lower.includes('mail')
  ) {
    return { tsType: 'string', controlType: 'email' };
  }

  if (
    lower.includes('fecha') ||
    lower.includes('inicio') ||
    lower.includes('fin') ||
    lower.includes('creacion') ||
    lower.includes('alta')
  ) {
    return { tsType: 'string', controlType: 'date' };
  }

  if (
    lower.includes('activo') ||
    lower.includes('enabled') ||
    lower.includes('visible') ||
    lower.includes('principal')
  ) {
    return { tsType: 'boolean', controlType: 'checkbox', defaultValue: false };
  }

  if (
    lower.includes('habitantes') ||
    lower.includes('numero') ||
    lower.includes('cantidad') ||
    lower.includes('precio') ||
    lower.includes('importe') ||
    lower.includes('total') ||
    lower.includes('stock') ||
    lower.includes('edad') ||
    lower.includes('peso') ||
    lower.includes('altura') ||
    lower.includes('porcentaje')
  ) {
    return { tsType: 'number', controlType: 'number', defaultValue: 0 };
  }

  return { tsType: 'string', controlType: 'text' };
}

function resolvePattern(state) {
  if (state.goal === 'read-only') return 'table-simple';
  if (state.hasDetail) return 'table-page-detail';
  if (state.editingMode === 'modal') return 'table-modal-form';
  return 'table-page';
}

function buildSummary(state, ready) {
  const parts = [
    `Entidad: ${state.entityName}`,
    `Objetivo: ${state.goal === 'crud' ? 'CRUD' : state.goal === 'read-only' ? 'Consulta' : 'Pendiente'}`,
  ];

  if (state.goal === 'crud') {
    parts.push(
      `Edición: ${
        state.editingMode === 'modal'
          ? 'Modal'
          : state.editingMode === 'page'
            ? 'Página'
            : 'Pendiente'
      }`
    );
  }

  if (state.hasDetail === true) {
    parts.push(`Detalle: ${state.detailEntityNamePlural || 'Sí'}`);
  } else if (state.hasDetail === false) {
    parts.push('Detalle: No');
  }

  if (state.mainFields.length) {
    parts.push(`Campos: ${state.mainFields.join(', ')}`);
  }

  if (state.route) {
    parts.push(`Ruta: ${state.route}`);
  }

  return ready ? `${parts.join(' · ')} · Spec lista para generar.` : `${parts.join(' · ')}.`;
}

function buildInitialState(description) {
  const entity = inferEntity(description);

  return {
    description,
    entityName: entity.entityName,
    entityNamePlural: entity.entityNamePlural,
    featureName: entity.featureName,
    goal: null,
    editingMode: null,
    hasDetail: entity.entityName === 'Rol' ? null : null,
    detailName: entity.entityName === 'Rol' ? 'permisos' : null,
    detailEntityName: entity.entityName === 'Rol' ? 'Permiso' : null,
    detailEntityNamePlural: entity.entityName === 'Rol' ? 'Permisos' : null,
    detailSelectionMode: null,
    mainFields: [],
    route: null,
    currentQuestionKey: 'goal',
  };
}

function inferEntity(description) {
  const lower = description.toLowerCase();

  if (lower.includes('rol')) {
    return {
      entityName: 'Rol',
      entityNamePlural: 'Roles',
      featureName: 'gestor-roles',
    };
  }

  if (lower.includes('usuario')) {
    return {
      entityName: 'Usuario',
      entityNamePlural: 'Usuarios',
      featureName: 'gestor-usuarios',
    };
  }

  if (lower.includes('ciudad')) {
    return {
      entityName: 'Ciudad',
      entityNamePlural: 'Ciudades',
      featureName: 'gestor-ciudades',
    };
  }

  if (lower.includes('pueblo')) {
    return {
      entityName: 'Pueblo',
      entityNamePlural: 'Pueblos',
      featureName: 'gestor-pueblos',
    };
  }

  const token = extractEntityToken(description) || 'Entidad';
  const entityName = capitalize(token);
  const entityNamePlural = pluralize(entityName);

  return {
    entityName,
    entityNamePlural,
    featureName: `gestor-${toKebab(entityNamePlural)}`,
  };
}

function suggestFieldsForEntity(entityName) {
  switch (entityName) {
    case 'Rol':
      return ['nombre', 'descripcion'];
    case 'Usuario':
      return ['nombre', 'email', 'activo'];
    case 'Ciudad':
      return ['nombre', 'provincia', 'numero_habitantes'];
    case 'Pueblo':
      return ['nombre', 'provincia', 'numero_habitantes'];
    default:
      return ['nombre'];
  }
}

function normalizeFieldNames(fields) {
  return Array.isArray(fields)
    ? fields
        .map((field) => normalizeCodeFieldName(field))
        .filter(Boolean)
    : [];
}

function normalizeCodeFieldName(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/n[º°]\s*/g, 'numero_')
    .replace(/#/g, 'numero_')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s_]/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function humanizeLabel(name = '') {
  return name
    .split('_')
    .map((part) => (part === 'numero' ? 'Número' : capitalize(part)))
    .join(' ');
}

function inferRouteFromEntity(entityName = 'Entidad') {
  return `/${toKebab(entityName)}`;
}

function extractEntityToken(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter(
      (word) =>
        ![
          'quiero',
          'una',
          'un',
          'pantalla',
          'de',
          'con',
          'sin',
          'para',
          'solo',
          'consulta',
          'crud',
        ].includes(word)
    )
    .at(-1);
}

function pluralize(word) {
  if (word.endsWith('s')) return word;
  if (word.endsWith('d')) return `${word}es`;
  return `${word}s`;
}

function capitalize(value = '') {
  return value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : value;
}

function toKebab(value = '') {
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

function keepString(previousValue, nextValue) {
  return typeof nextValue === 'string' && nextValue.trim() ? nextValue.trim() : previousValue;
}

function keepNullableString(previousValue, nextValue) {
  return typeof nextValue === 'string' && nextValue.trim() ? nextValue.trim() : previousValue;
}

function keepEnum(previousValue, nextValue) {
  return nextValue ?? previousValue ?? null;
}

function keepBoolean(previousValue, nextValue) {
  return typeof nextValue === 'boolean' ? nextValue : previousValue ?? null;
}