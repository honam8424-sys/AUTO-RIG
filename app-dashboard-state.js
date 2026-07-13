import {
  countPreparationManifestIssues,
  countPreparationManifestLayers,
  countReadyPreparationManifestLayers,
  isAdobeReadyPreparationManifest,
  isProductionReadyPreparationManifest
} from './app-preparation-state.js';

export function createDashboardSourceMetrics({ source = null, manifest = null, readiness = null } = {}) {
  if (!source) {
    return null;
  }

  const summary = manifest?.summary || {};
  const layerCount = countPreparationManifestLayers(manifest);
  const readyCount = countReadyPreparationManifestLayers(manifest);
  const reviewCount = Number(summary.reviewCount || 0);
  const issueCount = countPreparationManifestIssues(manifest);
  const productionReady = isProductionReadyPreparationManifest(manifest, readiness);
  const adobeReady = isAdobeReadyPreparationManifest(manifest, readiness);

  return {
    source: source.filename || 'Selected',
    ready: layerCount > 0 ? `${readyCount}/${layerCount}` : 'Process required',
    review: formatReviewState({ layerCount, reviewCount, issueCount }),
    exportReadiness: productionReady ? 'Ready' : layerCount > 0 ? 'Review' : 'Pending',
    processing: `${source.width || 0} x ${source.height || 0}`,
    compatibility: adobeReady ? 'Adobe ready' : 'Adobe review',
    warnings: String(issueCount)
  };
}

function formatReviewState({ layerCount, reviewCount, issueCount }) {
  if (reviewCount > 0) {
    return `${reviewCount} ${reviewCount === 1 ? 'layer' : 'layers'}`;
  }

  if (issueCount > 0) {
    return `${issueCount} ${issueCount === 1 ? 'issue' : 'issues'}`;
  }

  return layerCount > 0 ? 'Clear' : 'Pending';
}
