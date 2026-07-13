import { sanitizeClientFilename } from './app-layer-utils.js';
import { summarizePreparationManifest } from './app-preparation-state.js';
import { createSourceImagePayload } from './app-source-payload.js';

export function createPsdRequest(source, manifest, readiness) {
  return {
    projectId: sanitizeClientFilename(source.filename),
    image: createSourceImagePayload(source, { includeDataUrl: false }),
    subjectType: manifest.subjectType || 'character',
    readiness: createReviewedReadiness(readiness, manifest),
    layers: manifest.layers.map((layer) => ({
      id: layer.id,
      name: layer.adobeName,
      sourceName: layer.sourceName,
      adobeName: layer.adobeName,
      category: layer.category,
      confidence: layer.confidence ?? undefined,
      opacity: layer.opacity,
      blendMode: layer.blendMode,
      warnings: layer.warnings,
      status: layer.status,
      mask: layer.mask,
      depth: layer.depth,
      fill: layer.fill,
      processing: layer.processing,
      operatorNote: layer.operatorNote,
      order: layer.stackIndex
    }))
  };
}

export function createReviewedReadiness(readiness, manifest) {
  const reviewIssues = Array.isArray(manifest?.issues) ? manifest.issues : [];
  const reviewedSummary = summarizePreparationManifest(manifest);
  const reviewCount = reviewedSummary.reviewCount;
  const issueCount = reviewedSummary.issueCount;
  const hasManualReviewWork = reviewCount > 0 || issueCount > 0 || reviewIssues.length > 0;

  if (!readiness && !hasManualReviewWork) {
    return null;
  }

  const base = readiness && typeof readiness === 'object' && !Array.isArray(readiness)
    ? readiness
    : {
        status: 'review-required',
        productionReady: false,
        modelRuntimeApplied: false,
        notes: []
      };
  const notes = Array.isArray(base.notes) ? [...base.notes] : [];

  if (hasManualReviewWork && !notes.includes('Reviewed layer manifest still has manual issues before production handoff.')) {
    notes.push('Reviewed layer manifest still has manual issues before production handoff.');
  }

  return {
    ...base,
    status: hasManualReviewWork ? 'review-required' : base.status,
    productionReady: hasManualReviewWork ? false : Boolean(base.productionReady),
    reviewCount: Math.max(Number(base.reviewCount || 0), reviewCount),
    issueCount: Math.max(Number(base.issueCount || 0), issueCount),
    reviewIssues,
    reviewedManifestSummary: reviewedSummary,
    notes
  };
}
