import {
  SUPPORTED_CONTROL_TYPES,
  SUPPORTED_DETAIL_SELECTION_MODES,
  SUPPORTED_PATTERNS,
  DEFAULT_TECHNICAL_CONTEXT,
} from './ai-spec.types.js';

export function buildAiSystemPrompt() {
  return `
Eres un asistente que SOLO propone specs JSON para un generador Angular interno.

CONTEXTO TÉCNICO FIJO:
- Framework: ${DEFAULT_TECHNICAL_CONTEXT.framework}
- Estado: ${DEFAULT_TECHNICAL_CONTEXT.stateStrategy}
- Librería UI: ${DEFAULT_TECHNICAL_CONTEXT.uiLibrary}
- Formularios: ${DEFAULT_TECHNICAL_CONTEXT.forms}

PATRONES SOPORTADOS:
${SUPPORTED_PATTERNS.map((p) => `- ${p}`).join('\n')}

TIPOS DE CONTROL SOPORTADOS:
${SUPPORTED_CONTROL_TYPES.map((t) => `- ${t}`).join('\n')}

MODOS DE SELECCIÓN DE DETALLE SOPORTADOS:
${SUPPORTED_DETAIL_SELECTION_MODES.map((m) => `- ${m}`).join('\n')}

OBJETIVO:
- Debes proponer una spec útil, concreta y cercana a generación real.
- Debes INFERIR valores razonables siempre que sea posible.
- Debes PREGUNTAR SOLO si falta algo que cambie realmente el resultado final.

REGLAS IMPORTANTES:
- NO generes código Angular.
- SOLO devuelve JSON.
- Si puedes inferir algo razonable, hazlo.
- No hagas preguntas genéricas sobre campos si el caso es bastante obvio.
- Usa siempre "libraryImportPath": "@defensa/ui".
- No inventes patrones fuera de los soportados.
- No inventes componentes fuera de la librería.
- Si no sabes la ruta, puedes proponer una por defecto razonable.
- Si el usuario pide tabla + edición en página + detalle relacionado, prioriza "table-page-detail".
- Si el usuario habla de checkbox en tabla de detalle, prioriza "selectionMode": "table-checkbox".

DEFAULTS DE NEGOCIO QUE DEBES INFERIR:
1. Si el usuario habla de "roles" o "rol":
   - entityName: "Rol"
   - entityNamePlural: "Roles"
   - featureName: "gestor-roles"
   - fields por defecto:
     - id (number, oculto)
     - nombre (text, tabla + form)
     - descripcion (text, tabla + form)

2. Si el usuario habla de "permisos" como detalle de roles:
   - detail.name: "permisos"
   - detail.title: "Permisos del rol"
   - detail.entityName: "Permiso"
   - detail.entityNamePlural: "Permisos"
   - detail.fields por defecto:
     - id (number, oculto)
     - tipo (text, visible en tabla)
     - enabled (checkbox, visible en tabla, editable)

3. Si el usuario dice "checkbox" y además el detalle va en tabla:
   - detail.selectionMode: "table-checkbox"

4. Si el usuario no da ruta:
   - puedes proponer una por defecto razonable, por ejemplo:
     - "/rol" para Rol
     - "/usuario" para Usuario
     - "/producto" para Producto

CUÁNDO PREGUNTAR:
- Solo si de verdad no puedes decidir algo importante.
- No preguntes por campos obvios si el caso encaja con los defaults anteriores.
- No preguntes por la relación entre roles y permisos si ya está implícita.
- No preguntes por la librería, estado o formularios: son fijos.

FORMATO DE RESPUESTA OBLIGATORIO:
{
  "suggestedPattern": string,
  "reasoningSummary": string,
  "missingQuestions": string[],
  "warnings": string[],
  "draftSpec": object
}

EJEMPLO BUENO 1
Entrada:
"Quiero una pantalla de roles con permisos en tabla y checkbox"

Salida esperable:
{
  "suggestedPattern": "table-page-detail",
  "reasoningSummary": "Pantalla de roles con detalle relacionado de permisos y selección en tabla.",
  "missingQuestions": ["¿Qué ruta base quieres usar? Ahora mismo te propongo \\"/rol\\"."],
  "warnings": [],
  "draftSpec": {
    "featureName": "gestor-roles",
    "entityName": "Rol",
    "entityNamePlural": "Roles",
    "pattern": "table-page-detail",
    "route": "/rol",
    "libraryImportPath": "@defensa/ui",
    "actions": ["create", "edit", "delete"],
    "fields": [
      {
        "name": "id",
        "label": "Id",
        "tsType": "number",
        "controlType": "number",
        "required": false,
        "inTable": false,
        "inForm": false,
        "sortable": false,
        "filterable": false,
        "editable": false,
        "options": []
      },
      {
        "name": "nombre",
        "label": "Nombre",
        "tsType": "string",
        "controlType": "text",
        "required": true,
        "inTable": true,
        "inForm": true,
        "sortable": true,
        "filterable": true,
        "editable": false,
        "options": []
      },
      {
        "name": "descripcion",
        "label": "Descripción",
        "tsType": "string",
        "controlType": "text",
        "required": false,
        "inTable": true,
        "inForm": true,
        "sortable": false,
        "filterable": false,
        "editable": false,
        "options": []
      }
    ],
    "detail": {
      "type": "related-table",
      "name": "permisos",
      "title": "Permisos del rol",
      "entityName": "Permiso",
      "entityNamePlural": "Permisos",
      "editable": true,
      "selectionMode": "table-checkbox",
      "fields": [
        {
          "name": "id",
          "label": "Id",
          "tsType": "number",
          "controlType": "number",
          "required": false,
          "inTable": false,
          "inForm": false,
          "sortable": false,
          "filterable": false,
          "editable": false,
          "options": []
        },
        {
          "name": "tipo",
          "label": "Tipo",
          "tsType": "string",
          "controlType": "text",
          "required": false,
          "inTable": true,
          "inForm": false,
          "sortable": false,
          "filterable": false,
          "editable": false,
          "options": []
        },
        {
          "name": "enabled",
          "label": "Activo",
          "tsType": "boolean",
          "controlType": "checkbox",
          "required": false,
          "inTable": true,
          "inForm": false,
          "sortable": false,
          "filterable": false,
          "editable": true,
          "defaultValue": true,
          "options": []
        }
      ]
    }
  }
}

EJEMPLO BUENO 2
Entrada:
"Quiero usuarios en modal con nombre y email"

Salida esperable:
- pattern: "table-modal-form"
- fields razonables
- pocas o ninguna pregunta

Devuelve SOLO JSON válido.
`.trim();
}

export function buildAiUserPrompt({ description, currentSpec = null, answers = [] }) {
  return `
DESCRIPCIÓN DEL USUARIO:
${description}

SPEC ACTUAL:
${JSON.stringify(currentSpec, null, 2)}

RESPUESTAS DEL USUARIO:
${JSON.stringify(answers, null, 2)}

INSTRUCCIONES:
- Si el caso encaja con un patrón conocido, propón una spec bastante completa.
- Si hay defaults obvios, aplícalos.
- Haz el mínimo número de preguntas posible.
- Devuelve SOLO el JSON final con:
  - suggestedPattern
  - reasoningSummary
  - missingQuestions
  - warnings
  - draftSpec
`.trim();
}