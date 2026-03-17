import { z } from 'zod';

const fieldSchema = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  tsType: z.string().min(1),
  controlType: z.enum([
    'text',
    'email',
    'number',
    'password',
    'textarea',
    'checkbox',
    'date',
    'select-static',
    'select-endpoint',
  ]),
  required: z.boolean().optional(),
  inTable: z.boolean().optional(),
  inForm: z.boolean().optional(),
  sortable: z.boolean().optional(),
  filterable: z.boolean().optional(),
  editable: z.boolean().optional(),
  defaultValue: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
  validations: z
    .object({
      minLength: z.number().int().positive().optional(),
      maxLength: z.number().int().positive().optional(),
      min: z.number().optional(),
      max: z.number().optional(),
      pattern: z.string().optional(),
    })
    .optional(),
  options: z
    .array(
      z.object({
        label: z.string(),
        value: z.union([z.string(), z.number(), z.boolean()]),
      })
    )
    .optional(),
  optionsEndpoint: z.string().optional(),
});

const detailSchema = z.object({
  type: z.literal('related-table'),
  name: z.string().min(1),
  title: z.string().min(1),
  entityName: z.string().min(1),
  entityNamePlural: z.string().min(1),
  editable: z.boolean().optional(),
  selectionMode: z.enum(['select', 'table-checkbox']).optional(),
  fields: z.array(fieldSchema).min(1),
});

function validateFields(fieldList, ctx, pathRoot = ['fields']) {
  for (const field of fieldList) {
    const fieldIndex = fieldList.indexOf(field);
    const pathBase = [...pathRoot, fieldIndex];

    if (field.controlType === 'select-static' && (!field.options || field.options.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [...pathBase, 'options'],
        message: 'select-static necesita options',
      });
    }

    if (field.controlType === 'select-endpoint' && !field.optionsEndpoint) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [...pathBase, 'optionsEndpoint'],
        message: 'select-endpoint necesita optionsEndpoint',
      });
    }
  }
}

export const crudSpecSchema = z
  .object({
    featureName: z.string().min(1),
    entityName: z.string().min(1),
    entityNamePlural: z.string().min(1),
    pattern: z.enum([
      'table-modal-form',
      'table-page',
      'table-page-detail',
      'table-simple',
      'form-simple',
    ]),
    route: z.string().optional(),
    libraryImportPath: z.string().default('@defensa/ui'),
    actions: z
      .array(z.enum(['create', 'edit', 'delete', 'view', 'activate-deactivate']))
      .default([]),
    fields: z.array(fieldSchema).min(1),
    detail: detailSchema.optional(),
  })
  .superRefine((spec, ctx) => {
    validateFields(spec.fields, ctx, ['fields']);

    if (spec.detail) {
      validateFields(spec.detail.fields, ctx, ['detail', 'fields']);
    }

    if (spec.pattern === 'table-page-detail' && !spec.detail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['detail'],
        message: 'table-page-detail necesita detail',
      });
    }

    if (spec.pattern !== 'table-page-detail' && spec.detail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['detail'],
        message: 'detail solo se usa con table-page-detail',
      });
    }

    if (spec.pattern !== 'table-simple' && !spec.fields.some((field) => field.inForm)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fields'],
        message: 'Este patrón necesita al menos un campo en formulario.',
      });
    }

    if (
      (spec.pattern === 'table-simple' ||
        spec.pattern === 'table-page' ||
        spec.pattern === 'table-page-detail' ||
        spec.pattern === 'table-modal-form') &&
      !spec.fields.some((field) => field.inTable)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fields'],
        message: 'Este patrón necesita al menos un campo visible en tabla.',
      });
    }

    if (
      spec.pattern === 'table-page-detail' &&
      spec.detail &&
      !spec.detail.fields.some((field) => field.inTable)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['detail', 'fields'],
        message: 'El detalle necesita al menos un campo visible en tabla.',
      });
    }

    if (spec.pattern === 'table-page-detail' && spec.detail?.selectionMode === 'table-checkbox') {
      const hasSelectionCheckbox = spec.detail.fields.some(
        (field) => field.inTable && field.controlType === 'checkbox' && field.editable
      );

      if (!hasSelectionCheckbox) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['detail', 'fields'],
          message:
            'table-checkbox necesita al menos un campo checkbox editable visible en tabla.',
        });
      }
    }
  });