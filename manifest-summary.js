/**
 * Creates the canonical preparation manifest summary from layer and issue evidence.
 */
export function createManifestSummary(layers = [], issues = [], summary = {}) {
  const safeLayers = Array.isArray(layers) ? layers : [];
  const safeIssues = Array.isArray(issues) ? issues : [];

  return {
    layerCount: safeLayers.length,
    readyCount: countReadyLayers(safeLayers, summary),
    reviewCount: countReviewLayers(safeLayers, summary),
    issueCount: countManifestIssues(safeLayers, safeIssues, summary)
  };
}

/**
 * Counts PSD-ready layers while recovering from stale or oversized summary data.
 */
export function countReadyLayers(layers = [], summary = {}) {
  const safeLayers = Array.isArray(layers) ? layers : [];
  const summaryReadyCount = positiveInteger(summary?.readyCount);
  const computedReadyCount = safeLayers.filter((layer) => isReadyLayer(layer)).length;

  return Math.min(summaryReadyCount > 0 ? summaryReadyCount : computedReadyCount, safeLayers.length);
}

/**
 * Counts layers that still require operator review before direct Adobe handoff.
 */
export function countReviewLayers(layers = [], summary = {}) {
  const safeLayers = Array.isArray(layers) ? layers : [];
  const summaryReviewCount = positiveInteger(summary?.reviewCount);
  const computedReviewCount = safeLayers.filter((layer) => layer?.status === 'needs-review').length;

  return Math.min(Math.max(summaryReviewCount, computedReviewCount), safeLayers.length);
}

/**
 * Counts manifest-level issues plus layer warnings, preserving non-stale summary blockers.
 */
export function countManifestIssues(layers = [], issues = [], summary = {}) {
  const safeLayers = Array.isArray(layers) ? layers : [];
  const safeIssues = Array.isArray(issues) ? issues : [];
  const summaryIssueCount = Number(summary?.issueCount);
  const layerWarningCount = safeLayers.reduce(
    (total, layer) => total + (Array.isArray(layer?.warnings) ? layer.warnings.length : 0),
    0
  );

  return Math.max(Number.isFinite(summaryIssueCount) ? summaryIssueCount : 0, safeIssues.length + layerWarningCount);
}

function isReadyLayer(layer) {
  return layer?.status === 'ready' || layer?.status === 'export-ready';
}

function positiveInteger(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}
