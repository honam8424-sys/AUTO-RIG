import { z } from 'zod';
import { LAYER_CATEGORIES, PRODUCT_SCOPE, SUBJECT_TYPES } from '../../types/src/scope.js';

const MAX_PIPELINE_LAYERS = Math.max(
  PRODUCT_SCOPE.limits.maxLayers,
  PRODUCT_SCOPE.limits.maxCharacterLayers,
  PRODUCT_SCOPE.limits.maxAnimalLayers,
  PRODUCT_SCOPE.limits.maxTextLayers
);

export const ImageInputSchema = z.object({
  filename: z.string().trim().min(1),
  mimeType: z.enum(PRODUCT_SCOPE.limits.supportedMimeTypes),
  sizeBytes: z.coerce.number().int().positive().max(PRODUCT_SCOPE.limits.maxImageSizeBytes),
  width: z.coerce.number().int().positive().max(PRODUCT_SCOPE.limits.maxDimension),
  height: z.coerce.number().int().positive().max(PRODUCT_SCOPE.limits.maxDimension),
  uploadId: z.string().uuid().optional(),
  dataSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  dataUrl: z.string().max(PRODUCT_SCOPE.limits.maxInlineImageDataUrlBytes).optional()
}).superRefine((image, context) => {
  if (!image.dataUrl) {
    return;
  }

  const expectedPrefix = `data:${image.mimeType};base64,`;
  if (!image.dataUrl.startsWith(expectedPrefix)) {
    context.addIssue({
      code: 'custom',
      path: ['dataUrl'],
      message: 'Image dataUrl must match the declared MIME type and use base64 encoding.'
    });
  }
});

export const LayerInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1),
  sourceName: z.string().trim().min(1).max(120).optional(),
  adobeName: z.string().trim().min(1).max(120).optional(),
  category: z.enum(LAYER_CATEGORIES).catch('unknown'),
  confidence: z.coerce.number().min(0).max(1).optional(),
  opacity: z.coerce.number().min(0).max(255).optional(),
  blendMode: z.string().trim().min(1).max(32).optional(),
  warnings: z.array(z.object({
    code: z.string().trim().min(1).max(80),
    message: z.string().trim().min(1).max(240)
  })).max(20).optional(),
  status: z.enum(['ready', 'needs-review']).optional(),
  mask: z.record(z.string(), z.unknown()).optional(),
  depth: z.record(z.string(), z.unknown()).optional(),
  fill: z.record(z.string(), z.unknown()).optional(),
  processing: z.record(z.string(), z.unknown()).optional(),
  operatorNote: z.string().trim().max(240).optional(),
  value: z.string().optional(),
  order: z.coerce.number().finite().optional()
});

export const PipelineRequestSchema = z.object({
  projectId: z.string().trim().min(1).optional(),
  subjectType: z.enum(SUBJECT_TYPES).default('character'),
  image: ImageInputSchema,
  layers: z.array(LayerInputSchema).min(1).max(MAX_PIPELINE_LAYERS)
});

/**
 * Converts Zod parser output into the app's stable validation issue shape.
 *
 * API handlers and core validators use this helper so user-facing validation
 * errors have consistent codes and messages across upload, process, and export.
 */
export function zodIssuesToValidationIssues(result, fallbackCode) {
  if (result.success) {
    return [];
  }

  return result.error.issues.map((issue) => ({
    code: issue.path.length > 0 ? `${issue.path.join('_')}_invalid` : fallbackCode,
    message: issue.message
  }));
}
