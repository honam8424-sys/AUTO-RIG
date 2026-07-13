import { PRODUCT_SCOPE } from '../../types/src/scope.js';
import { normalizeLayers, validateLayerRules } from './layer-rules.js';
import { ImageInputSchema, PipelineRequestSchema, zodIssuesToValidationIssues } from './schemas.js';

/**
 * Validates uploaded image facts before any preparation work starts.
 *
 * Images are treated as untrusted input, so MIME type, dimensions, and size are
 * checked before analysis, model runtime calls, or PSD export.
 */
export function validateImage(image) {
  if (!image || typeof image !== 'object' || Array.isArray(image)) {
    return [
      {
        code: 'image_required',
        message: 'A source image is required.'
      }
    ];
  }

  const result = ImageInputSchema.safeParse(image);
  return zodIssuesToValidationIssues(result, 'invalid_image');
}

/**
 * Validates a complete image-to-PSD preparation request.
 *
 * This function is the shared guard for API validation and PSD export: it
 * combines schema validation, image validation, layer normalization, and layer
 * rule checks into one response contract.
 */
export function validatePipelineRequest(request) {
  const schemaResult = PipelineRequestSchema.safeParse(request);
  const schemaIssues = zodIssuesToValidationIssues(schemaResult, 'invalid_pipeline_request');
  const parsedRequest = schemaResult.success ? schemaResult.data : request;
  const imageIssues = validateImage(parsedRequest?.image);
  const layerIssues = validateLayerRules(request?.layers, parsedRequest?.subjectType);
  const issues = dedupeIssues([...schemaIssues, ...imageIssues, ...layerIssues]);
  const layers = Array.isArray(request?.layers) ? normalizeLayers(request.layers) : [];

  return {
    ok: issues.length === 0,
    projectId: request?.projectId || null,
    subjectType: parsedRequest?.subjectType || 'character',
    image: request?.image || null,
    layers,
    issues,
    nextStage: issues.length === 0 ? 'psd-export-ready' : 'needs-correction'
  };
}

function dedupeIssues(issues) {
  const seen = new Set();
  return issues.filter((issue) => {
    const key = `${issue.code}:${issue.message}`;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}
