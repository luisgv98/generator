import { crudSpecSchema } from '../schema.js';
import { aiWizardResponseSchema } from './ai-wizard.schema.js';
import { buildWizardSystemPrompt, buildWizardUserPrompt } from './ai-wizard.prompt.js';
import {
  addAiSessionStep,
  createAiSession,
  getAiSessionById,
  getNextStepIndex,
  saveAiSpec,
  searchApprovedExamples,
  updateAiSessionStatus,
} from '../db/repositories/ai-session.repository.js';

export async function startWizard({ description }) {
  const initialState = buildInitialState(description);

  const session = createAiSession({
    source: 'wizard',
    modelName: process.env.OLLAMA_MODEL || null,
    initialPrompt: description,
    status: 'in_progress',
  });

  addStep(session.id, 'user', description);

  const approvedExamples = findRelevantExamples({
    description,
    state: initialState,
  });

  const raw = await callWizardLlm({
    description,
    state: initialState,
    answer: null,
    approvedExamples,
  });

  const result = normalizeWizardResponse(raw, initialState, approvedExamples, null);
  const enriched = {
    sessionId: session.id,
    ...result,
  };

  addAssistantMessages(session.id, enriched);

  if (enriched.status === 'ready' && enriched.draftSpec) {
    saveAiSpec({
      sessionId: session.id,
      kind: 'proposed',
      spec: enriched.draftSpec,
    });

    updateAiSessionStatus(session.id, 'completed');
  }

  return aiWizardResponseSchema.parse(enriched);
}

export async function answerWizard({ sessionId, state, answer }) {
  const session = getAiSessionById(sessionId);

  if (!session) {
    throw new Error(`No existe la sesión ${sessionId}`);
  }

  addStep(sessionId, 'user', answer);

  if (state?.currentQuestionKey === 'exampleSuggestion' && state?.pendingSuggestion) {
    const locallyResolvedState = repairWizardState(
      applyPendingSuggestionAnswer(state, answer)
    );

    const approvedExamples = findRelevantExamples({
      description: locallyResolvedState.description,
      state: locallyResolvedState,
    });

    const availableSuggestions = buildSuggestionsFromExamples(
      locallyResolvedState,
      approvedExamples
    );

    const pendingSuggestion = pickNextSuggestion(
      locallyResolvedState,
      availableSuggestions
    );

    const nextQuestion = getNextQuestionKey(locallyResolvedState, pendingSuggestion);

    let result;

    if (nextQuestion) {
      const stateForQuestion =
        nextQuestion === 'exampleSuggestion' && pendingSuggestion
          ? {
              ...locallyResolvedState,
              currentQuestionKey: 'exampleSuggestion',
              pendingSuggestion,
            }
          : {
              ...locallyResolvedState,
              currentQuestionKey: nextQuestion,
              pendingSuggestion: null,
            };

      result = {
        status: 'needs_input',
        state: stateForQuestion,
        ui: {
          title: `Asistente para ${locallyResolvedState.entityNamePlural}`,
          summary: buildSummary(locallyResolvedState, false),
          currentQuestion:
            nextQuestion === 'exampleSuggestion' && pendingSuggestion
              ? buildSuggestionQuestion(pendingSuggestion)
              : questionText(nextQuestion, locallyResolvedState),
          suggestedAnswers:
            nextQuestion === 'exampleSuggestion'
              ? ['Sí', 'No']
              : suggestedAnswers(nextQuestion, locallyResolvedState),
        },
        suggestions: availableSuggestions,
        draftSpec: null,
      };
    } else {
      const finalState = {
        ...locallyResolvedState,
        currentQuestionKey: null,
        pendingSuggestion: null,
      };

      const draftSpec = buildSpecFromState(finalState);
      const validatedSpec = crudSpecSchema.parse(draftSpec);

      result = {
        status: 'ready',
        state: finalState,
        ui: {
          title: `Asistente para ${locallyResolvedState.entityNamePlural}`,
          summary: buildSummary(locallyResolvedState, true),
          currentQuestion: null,
          suggestedAnswers: [],
        },
        suggestions: availableSuggestions,
        draftSpec: validatedSpec,
      };
    }

    const enriched = {
      sessionId,
      ...result,
    };

    addAssistantMessages(sessionId, enriched);

    if (enriched.status === 'ready' && enriched.draftSpec) {
      saveAiSpec({
        sessionId,
        kind: 'proposed',
        spec: enriched.draftSpec,
      });

      updateAiSessionStatus(sessionId, 'completed');
    }

    return aiWizardResponseSchema.parse(enriched);
  }

  const approvedExamples = findRelevantExamples({
    description: state.description,
    state,
  });

  const raw = await callWizardLlm({
    description: state.description,
    state,
    answer,
    approvedExamples,
  });

  const result = normalizeWizardResponse(raw, state, approvedExamples, answer);
  const enriched = {
    sessionId,
    ...result,
  };

  addAssistantMessages(sessionId, enriched);

  if (enriched.status === 'ready' && enriched.draftSpec) {
    saveAiSpec({
      sessionId,
      kind: 'proposed',
      spec: enriched.draftSpec,
    });

    updateAiSessionStatus(sessionId, 'completed');
  }

  return aiWizardResponseSchema.parse(enriched);
}

function findRelevantExamples({ description, state }) {
  const examples = searchApprovedExamples({
    text: `${description} ${state?.entityName ?? ''} ${state?.entityNamePlural ?? ''}`,
    entityName: state?.entityName ?? null,
    pattern: null,
    limit: 3,
  });

  return examples.map((example) => ({
    id: example.id,
    name: example.name,
    description: example.description,
    tags: example.tags_json,
    pattern: example.pattern,
    entityName: example.entity_name,
    spec: example.spec_json,
  }));
}

async function callWizardLlm({ description, state, answer, approvedExamples }) {
  const systemPrompt = buildWizardSystemPrompt();
  const userPrompt = buildWizardUserPrompt({
    description,
    state,
    answer,
    approvedExamples,
  });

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

function normalizeWizardResponse(raw, previousState, approvedExamples = [], userAnswer = null) {
  const parsed = aiWizardResponseSchema
    .omit({ sessionId: true, suggestions: true })
    .parse(raw);

  let mergedState = mergeWizardState(previousState, parsed.state);
  mergedState = applyPendingSuggestionAnswer(mergedState, userAnswer);
  const repairedState = repairWizardState(mergedState);

  const availableSuggestions = buildSuggestionsFromExamples(repairedState, approvedExamples);
  const pendingSuggestion = pickNextSuggestion(repairedState, availableSuggestions);
  const nextQuestion = getNextQuestionKey(repairedState, pendingSuggestion);

  if (nextQuestion) {
    const stateForQuestion =
      nextQuestion === 'exampleSuggestion' && pendingSuggestion
        ? {
            ...repairedState,
            currentQuestionKey: 'exampleSuggestion',
            pendingSuggestion,
          }
        : {
            ...repairedState,
            currentQuestionKey: nextQuestion,
            pendingSuggestion: null,
          };

    return {
      status: 'needs_input',
      state: stateForQuestion,
      ui: {
        title: parsed.ui?.title || `Asistente para ${repairedState.entityNamePlural}`,
        summary: buildSummary(repairedState, false),
        currentQuestion:
          nextQuestion === 'exampleSuggestion' && pendingSuggestion
            ? buildSuggestionQuestion(pendingSuggestion)
            : questionText(nextQuestion, repairedState),
        suggestedAnswers:
          nextQuestion === 'exampleSuggestion'
            ? ['Sí', 'No']
            : suggestedAnswers(nextQuestion, repairedState),
      },
      suggestions: availableSuggestions,
      draftSpec: null,
    };
  }

  const finalState = {
    ...repairedState,
    currentQuestionKey: null,
    pendingSuggestion: null,
  };

  const draftSpec = buildSpecFromState(finalState);
  const validatedSpec = crudSpecSchema.parse(draftSpec);

  return {
    status: 'ready',
    state: finalState,
    ui: {
      title: parsed.ui?.title || `Asistente para ${repairedState.entityNamePlural}`,
      summary: buildSummary(repairedState, true),
      currentQuestion: null,
      suggestedAnswers: [],
    },
    suggestions: availableSuggestions,
    draftSpec: validatedSpec,
  };
}

function mergeWizardState(previousState, nextState) {
  const nextAcceptedSuggestionKeys = Array.isArray(nextState.acceptedSuggestionKeys)
    ? nextState.acceptedSuggestionKeys
    : null;

  const nextRejectedSuggestionKeys = Array.isArray(nextState.rejectedSuggestionKeys)
    ? nextState.rejectedSuggestionKeys
    : null;

  const nextAcceptedFieldConfigs =
    nextState.acceptedFieldConfigs && typeof nextState.acceptedFieldConfigs === 'object'
      ? nextState.acceptedFieldConfigs
      : null;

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
    pendingSuggestion: nextState.pendingSuggestion ?? previousState.pendingSuggestion ?? null,

    acceptedSuggestionKeys:
      nextAcceptedSuggestionKeys && nextAcceptedSuggestionKeys.length > 0
        ? uniqueStrings([
            ...(previousState.acceptedSuggestionKeys ?? []),
            ...nextAcceptedSuggestionKeys,
          ])
        : (previousState.acceptedSuggestionKeys ?? []),

    rejectedSuggestionKeys:
      nextRejectedSuggestionKeys && nextRejectedSuggestionKeys.length > 0
        ? uniqueStrings([
            ...(previousState.rejectedSuggestionKeys ?? []),
            ...nextRejectedSuggestionKeys,
          ])
        : (previousState.rejectedSuggestionKeys ?? []),

    acceptedFieldConfigs:
      nextAcceptedFieldConfigs && Object.keys(nextAcceptedFieldConfigs).length > 0
        ? {
            ...(previousState.acceptedFieldConfigs ?? {}),
            ...nextAcceptedFieldConfigs,
          }
        : (previousState.acceptedFieldConfigs ?? {}),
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

  if (!repaired.route || !String(repaired.route).trim()) {
    repaired.route = null;
  }

  if (!Array.isArray(repaired.acceptedSuggestionKeys)) {
    repaired.acceptedSuggestionKeys = [];
  }

  if (!Array.isArray(repaired.rejectedSuggestionKeys)) {
    repaired.rejectedSuggestionKeys = [];
  }

  if (!repaired.acceptedFieldConfigs || typeof repaired.acceptedFieldConfigs !== 'object') {
    repaired.acceptedFieldConfigs = {};
  }

  if (repaired.pendingSuggestion === undefined) {
    repaired.pendingSuggestion = null;
  }

  return repaired;
}

function applyPendingSuggestionAnswer(state, userAnswer) {
  if (
    state?.currentQuestionKey !== 'exampleSuggestion' ||
    !state?.pendingSuggestion ||
    !userAnswer
  ) {
    return state;
  }

  const normalized = normalizeYesNo(userAnswer);
  const suggestion = state.pendingSuggestion;
  const key = suggestion.key;

  const next = {
    ...state,
    pendingSuggestion: null,
    currentQuestionKey: null,
  };

  if (normalized === 'yes') {
    if (!next.acceptedSuggestionKeys.includes(key)) {
      next.acceptedSuggestionKeys = [...next.acceptedSuggestionKeys, key];
    }

    if (suggestion.type === 'field-config') {
      next.acceptedFieldConfigs = {
        ...next.acceptedFieldConfigs,
        [key]: suggestion.payload?.config ?? {},
      };
    }
  } else {
    if (!next.rejectedSuggestionKeys.includes(key)) {
      next.rejectedSuggestionKeys = [...next.rejectedSuggestionKeys, key];
    }
  }

  return next;
}

function buildSuggestionsFromExamples(state, approvedExamples) {
  const suggestions = [];

  for (const fieldName of state.mainFields || []) {
    if (state.acceptedFieldConfigs?.[fieldName]) {
      continue;
    }

    const matchingFieldConfigs = approvedExamples
      .map((example) => ({
        exampleId: example.id,
        field: (example.spec?.fields || []).find((field) => field.name === fieldName),
      }))
      .filter((item) => item.field);

    if (!matchingFieldConfigs.length) continue;

    const best =
      matchingFieldConfigs.find(
        (item) =>
          item.field.controlType !== 'text' ||
          (Array.isArray(item.field.options) && item.field.options.length > 0) ||
          item.field.optionsEndpoint
      ) ?? null;

    if (!best) continue;

    const field = best.field;
    const base = buildFieldSpec(fieldName, state.goal === 'crud');

    if (isSameFieldConfig(base, field)) continue;

    suggestions.push({
      type: 'field-config',
      key: fieldName,
      message: `En ejemplos aprobados, "${fieldName}" suele configurarse como ${field.controlType}${field.tsType ? ` (${field.tsType})` : ''}.`,
      sourceExampleIds: matchingFieldConfigs.map((item) => item.exampleId),
      payload: {
        fieldName,
        config: {
          tsType: field.tsType,
          controlType: field.controlType,
          required: !!field.required,
          inTable: !!field.inTable,
          inForm: !!field.inForm,
          sortable: !!field.sortable,
          filterable: !!field.filterable,
          editable: !!field.editable,
          defaultValue: field.defaultValue,
          options: field.options ?? [],
          optionsEndpoint: field.optionsEndpoint ?? undefined,
        },
      },
    });
  }

  return uniqueSuggestions(suggestions);
}

function pickNextSuggestion(state, suggestions) {
  if (state.route) return null;

  return (
    suggestions.find((suggestion) => {
      const key = suggestion.key;

      if (state.acceptedSuggestionKeys.includes(key)) return false;
      if (state.rejectedSuggestionKeys.includes(key)) return false;
      if (state.acceptedFieldConfigs?.[key]) return false;

      return true;
    }) ?? null
  );
}

function getNextQuestionKey(state, pendingSuggestion = null) {
  if (!state.goal) return 'goal';
  if (!state.mainFields.length) return 'fields';
  if (state.goal === 'crud' && !state.editingMode) return 'editingMode';
  if (state.goal === 'crud' && state.hasDetail === null) return 'hasDetail';
  if (state.goal === 'crud' && state.hasDetail === true && !state.detailSelectionMode) {
    return 'detailSelectionMode';
  }

  if (!state.route) {
    if (pendingSuggestion) return 'exampleSuggestion';
    return 'route';
  }

  return null;
}

function buildSuggestionQuestion(suggestion) {
  return `${suggestion.message} ¿Quieres reutilizar esa configuración?`;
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
      ...state.mainFields.map((field) =>
        buildFieldSpecWithAcceptedConfig(
          field,
          state.goal === 'crud',
          state.acceptedFieldConfigs?.[field] ?? null
        )
      ),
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

function buildFieldSpecWithAcceptedConfig(rawFieldName, includeInForm, acceptedConfig = null) {
  const base = buildFieldSpec(rawFieldName, includeInForm);

  if (!acceptedConfig) return base;

  return {
    ...base,
    ...acceptedConfig,
    name: base.name,
    label: base.label,
    required: base.name === 'id' ? false : (acceptedConfig.required ?? base.required),
    options: Array.isArray(acceptedConfig.options) ? acceptedConfig.options : base.options,
  };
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
    hasDetail: null,
    detailName: entity.entityName === 'Rol' ? 'permisos' : null,
    detailEntityName: entity.entityName === 'Rol' ? 'Permiso' : null,
    detailEntityNamePlural: entity.entityName === 'Rol' ? 'Permisos' : null,
    detailSelectionMode: null,
    mainFields: [],
    route: null,
    currentQuestionKey: 'goal',
    pendingSuggestion: null,
    acceptedSuggestionKeys: [],
    rejectedSuggestionKeys: [],
    acceptedFieldConfigs: {},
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

function normalizeYesNo(value = '') {
  const normalized = String(value).trim().toLowerCase();

  if (['si', 'sí', 's', 'yes', 'y'].includes(normalized)) return 'yes';
  return 'no';
}

function isSameFieldConfig(base, candidate) {
  return (
    base.tsType === candidate.tsType &&
    base.controlType === candidate.controlType &&
    !!base.required === !!candidate.required &&
    !!base.inTable === !!candidate.inTable &&
    !!base.inForm === !!candidate.inForm &&
    !!base.sortable === !!candidate.sortable &&
    !!base.filterable === !!candidate.filterable &&
    !!base.editable === !!candidate.editable &&
    JSON.stringify(base.options ?? []) === JSON.stringify(candidate.options ?? []) &&
    (base.optionsEndpoint ?? null) === (candidate.optionsEndpoint ?? null)
  );
}

function uniqueSuggestions(suggestions) {
  const seen = new Set();

  return suggestions.filter((suggestion) => {
    const key = `${suggestion.type}:${suggestion.key}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function uniqueStrings(values = []) {
  return [...new Set(values)];
}

function addStep(sessionId, role, message) {
  addAiSessionStep({
    sessionId,
    stepIndex: getNextStepIndex(sessionId),
    role,
    message,
  });
}

function addAssistantMessages(sessionId, result) {
  if (result.ui?.summary) {
    addStep(sessionId, 'assistant', `SUMMARY: ${result.ui.summary}`);
  }

  if (result.ui?.currentQuestion) {
    addStep(sessionId, 'assistant', `QUESTION: ${result.ui.currentQuestion}`);
  }

  if (Array.isArray(result.suggestions) && result.suggestions.length) {
    addStep(sessionId, 'assistant', `SUGGESTIONS: ${JSON.stringify(result.suggestions)}`);
  }

  if (result.status === 'ready' && result.draftSpec) {
    addStep(sessionId, 'assistant', `FINAL_SPEC: ${JSON.stringify(result.draftSpec)}`);
  }
}