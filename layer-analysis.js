import { createLayerManifest } from './layer-manifest.js';
import { createImagePreparationPlan } from './image-processing.js';
import { createStarterLayers } from './starter-layers.js';
import { validateImage } from './pipeline.js';
import { normalizeSubjectType, PRODUCT_SCOPE } from '../../types/src/scope.js';

/**
 * Creates the initial layer plan for uploaded artwork facts.
 *
 * The plan follows the product segmentation rules for characters, animals,
 * objects, and text, then enriches the layers with preparation metadata for
 * review and eventual PSD export.
 */
export function createLayerAnalysisPlan(request) {
  const image = request?.image;
  const imageIssues = validateImage(image);

  if (imageIssues.length > 0) {
    return {
      ok: false,
      image: image || null,
      subjectType: request?.subjectType || 'character',
      layers: [],
      manifest: null,
      issues: imageIssues,
      nextStage: 'source-needs-correction'
    };
  }

  const subjectType = normalizeSubjectType(request?.subjectType);
  const layers = createStarterLayers(subjectType, request?.text);
  const preparation = createImagePreparationPlan({ image, layers, subjectType });
  const manifest = createLayerManifest(preparation.layers, { subjectType });
  const ok = manifest.issues.length === 0;

  return {
    ok,
    image,
    subjectType,
    analysisAdapter: 'foundation-layer-plan-with-image-adapter-contract',
    processingPlan: preparation,
    layers: preparation.layers,
    manifest,
    issues: manifest.issues,
    nextStage: ok ? 'name-and-order-review' : 'source-needs-correction'
  };
}

/**
 * Creates analysis manifests for several uploaded artwork sources.
 *
 * This analysis-only batch helper is kept separate from worker batch processing
 * so callers can preview layer plans without creating PSD export contracts.
 */
export function createBatchLayerAnalysisPlan(request) {
  const items = Array.isArray(request?.items) ? request.items : [];
  const issues = [];

  if (items.length === 0) {
    issues.push({
      code: 'batch_items_required',
      message: 'At least one image analysis item is required.'
    });
  }

  if (items.length > PRODUCT_SCOPE.limits.maxBatchImages) {
    issues.push({
      code: 'batch_too_large',
      message: `Batch analysis supports a maximum of ${PRODUCT_SCOPE.limits.maxBatchImages} images.`
    });
  }

  if (issues.length > 0) {
    return {
      ok: false,
      results: [],
      issues,
      batch: {
        maxImages: PRODUCT_SCOPE.limits.maxBatchImages
      }
    };
  }

  const results = items.map((item, index) => ({
    itemIndex: index,
    projectId: item.projectId || null,
    ...createLayerAnalysisPlan(item)
  }));

  return {
    ok: results.every((result) => result.ok),
    batch: {
      count: results.length,
      maxImages: PRODUCT_SCOPE.limits.maxBatchImages,
      execution: 'bounded-parallel-ready',
      adapterStack: results[0]?.processingPlan?.adapterStack || null
    },
    results,
    issues: results.flatMap((result) => result.issues.map((issue) => ({ ...issue, itemIndex: result.itemIndex })))
  };
}
