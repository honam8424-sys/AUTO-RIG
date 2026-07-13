import {
  countManifestIssues,
  countReadyLayers,
  countReviewLayers,
  createManifestSummary
} from '../../../packages/core/src/manifest-summary.js';

export function isPreparationAnalysisReady(analysis) {
  return analysis?.ok !== false && hasPackageablePreparationManifest(analysis?.manifest);
}

export function hasDownloadableBatchResult(batch) {
  const results = Array.isArray(batch?.results) ? batch.results : [];
  return results.some((result) => hasReadyPreparationManifest(result?.manifest));
}

export function summarizeBatchResults(batch) {
  const results = Array.isArray(batch?.results) ? batch.results : [];
  const ready = results.filter((result) => hasReadyPreparationManifest(result?.manifest)).length;

  return {
    ready,
    review: Math.max(0, results.length - ready),
    total: results.length
  };
}

export function hasPackageablePreparationManifest(manifest) {
  return Boolean(manifest?.summary) && countPreparationManifestLayers(manifest) > 0;
}

export function hasReadyPreparationManifest(manifest) {
  return hasPackageablePreparationManifest(manifest) && countPreparationManifestIssues(manifest) === 0;
}

export function isProductionReadyPreparationManifest(manifest, readiness) {
  return hasReadyPreparationManifest(manifest) && readiness?.productionReady === true;
}

export function isAdobeReadyPreparationManifest(manifest, readiness) {
  return (
    hasReadyPreparationManifest(manifest) &&
    (readiness?.psdCompatibilityReady === true || readiness?.productionReady === true)
  );
}

export function countPreparationManifestLayers(manifest) {
  return Array.isArray(manifest?.layers) ? manifest.layers.length : 0;
}

export function createPreparationManifestSummary(layers = [], issues = []) {
  const manifest = {
    summary: {},
    layers: Array.isArray(layers) ? layers : [],
    issues: Array.isArray(issues) ? issues : []
  };

  return summarizePreparationManifest(manifest);
}

export function summarizePreparationManifest(manifest) {
  return createManifestSummary(manifest?.layers, manifest?.issues, manifest?.summary);
}

export function countReadyPreparationManifestLayers(manifest) {
  return countReadyLayers(manifest?.layers, manifest?.summary);
}

export function countReviewPreparationManifestLayers(manifest) {
  return countReviewLayers(manifest?.layers, manifest?.summary);
}

export function countPreparationManifestIssues(manifest) {
  return countManifestIssues(manifest?.layers, manifest?.issues, manifest?.summary);
}

export function collectPreparationLayerWarnings(manifest) {
  if (!Array.isArray(manifest?.layers)) {
    return [];
  }

  return manifest.layers.flatMap((layer) => (Array.isArray(layer?.warnings) ? layer.warnings : []));
}

export function formatBatchStatusMessage(batch, fallbackCount, counts = summarizeBatchResults(batch)) {
  const processedCount = batch?.batch?.count || counts.total || fallbackCount;
  const concurrency = batch?.batch?.concurrency || 1;
  const base = `${processedCount} files processed with bounded concurrency ${concurrency}.`;

  if (counts.ready > 0 && counts.review > 0) {
    return `${base} ${counts.ready} ready package${counts.ready === 1 ? '' : 's'} can be downloaded now; ${counts.review} item${counts.review === 1 ? '' : 's'} need correction.`;
  }

  if (counts.ready > 0) {
    return `${base} ${counts.ready} ready package${counts.ready === 1 ? '' : 's'} can be downloaded or reviewed.`;
  }

  if (hasReviewableBatchLayers(batch)) {
    return `${base} No ready PSD packages were produced; review the listed layer issues before download.`;
  }

  return `${base} No packageable layers were produced; correct the listed issues and process again.`;
}

function hasReviewableBatchLayers(batch) {
  const results = Array.isArray(batch?.results) ? batch.results : [];
  return results.some((result) => hasPackageablePreparationManifest(result?.manifest));
}

export function formatPreparationIssues(analysis) {
  if (!hasPackageablePreparationManifest(analysis?.manifest)) {
    return 'Process Image did not produce packageable layers; correct the source artwork or model result and process again.';
  }

  const issues = Array.isArray(analysis?.issues) ? analysis.issues : [];
  const message = issues
    .map((issue) => issue.message || issue.code)
    .filter(Boolean)
    .join(' ');

  return message || 'The artwork needs correction before layer preparation can continue.';
}
