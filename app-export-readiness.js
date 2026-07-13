import { maxLayerCountForSubject } from './app-layer-utils.js';
import { countExportManifestIssues } from './app-export-view-state.js';
import {
  countReviewPreparationManifestLayers,
  createPreparationManifestSummary
} from './app-preparation-state.js';

export function createClientPackageValidationReport({ request, manifest, layers, sourceLayers, issues, readiness, visualQuality }) {
  const packageReady = isClientPackageReady(layers, issues);
  const reviewCount = countReviewPreparationManifestLayers(manifest);
  const issueCount = countExportManifestIssues(manifest);
  const productionReady = Boolean(
    packageReady &&
      readiness.productionReady &&
      readiness.modelRuntimeApplied &&
      readiness.realRuntimeEvidence &&
      visualQuality.previewReady &&
      visualQuality.fillRepairReady &&
      reviewCount === 0 &&
      issueCount === 0
  );

  return {
    ready: productionReady,
    packageReady,
    reviewStatus: readiness.status || 'model-runtime-required',
    productionReady,
    modelRuntimeApplied: Boolean(readiness.modelRuntimeApplied),
    realRuntimeEvidence: Boolean(readiness.realRuntimeEvidence),
    source: request.image,
    layerCount: sourceLayers.length,
    maxLayerLimit: maxLayerCountForSubject(manifest.subjectType),
    reviewCount,
    issueCount,
    issues: manifest.issues,
    compatibility: manifest.targets,
    mouthLayerRule: 'single-unified-mouth-layer',
    adobeNaming: 'plus-prefixed-lowercase-underscore',
    layerMetadata: 'opacity-blend-mode-mask-bounds-depth-fill-order',
    note: createClientPackageValidationNote({ packageReady, productionReady })
  };
}

export function createClientManifestSummary(layers, issues = []) {
  return createPreparationManifestSummary(layers, issues);
}

export function isClientPackageReady(layers, issues) {
  if (!Array.isArray(layers) || layers.length === 0) {
    return false;
  }

  const blockingIssueCodes = new Set([
    'layers_required',
    'too_many_layers',
    'multiple_mouth_layers',
    'invalid_layer_names'
  ]);

  return !issues.some((issue) => blockingIssueCodes.has(issue.code));
}

export function createClientPackageValidationNote({ packageReady, productionReady }) {
  if (!packageReady) {
    return 'Client package is blocked until the reviewed manifest contains a valid layer stack that follows the Adobe preparation rules.';
  }

  if (productionReady) {
    return 'Client companion metadata is aligned with production-ready runtime evidence.';
  }

  return 'Client package is available for review; production handoff still requires accepted model-runtime readiness evidence.';
}
