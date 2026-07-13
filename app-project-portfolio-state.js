import {
  countPreparationManifestIssues,
  countPreparationManifestLayers,
  hasReadyPreparationManifest,
  isProductionReadyPreparationManifest
} from './app-preparation-state.js';

export function createProjectPortfolioState({ source = null, manifest = null, readiness = null, batch = null } = {}) {
  const batchResults = Array.isArray(batch?.results) ? batch.results : [];
  if (batchResults.length > 0) {
    const rows = batchResults.slice(0, 12).map((result, index) => createBatchProjectRow(result, index));
    const packageableCount = rows.filter((row) => row.packageable).length;

    return {
      packageReady: String(packageableCount),
      needsReview: String(Math.max(0, rows.length - packageableCount)),
      analysisLane: `${rows.length} processed`,
      rows
    };
  }

  if (!source) {
    return {
      packageReady: '0',
      needsReview: '0',
      analysisLane: 'Pending',
      rows: [
        {
          title: 'No processed artwork yet',
          detail: 'Upload artwork and run Process Image to create project rows from real layer manifests.',
          status: 'Pending',
          tone: 'info',
          packageable: false
        }
      ]
    };
  }

  const layerCount = countPreparationManifestLayers(manifest);
  const issueCount = countPreparationManifestIssues(manifest);
  const packageable = layerCount > 0;
  const productionReady = isProductionReadyPreparationManifest(manifest, readiness);
  return {
    packageReady: productionReady ? '1' : '0',
    needsReview: packageable && !productionReady ? '1' : '0',
    analysisLane: packageable ? `${layerCount} layers` : 'Validated source',
    rows: [
      {
        title: source.filename || 'Selected artwork',
        detail: packageable
          ? `${layerCount} reviewed layer${layerCount === 1 ? '' : 's'} with ${issueCount} warning${issueCount === 1 ? '' : 's'} before Adobe package handoff.`
          : 'Source is validated; run Process Image to create layer rows and PSD package evidence.',
        status: packageable ? (productionReady ? 'Packageable' : 'Review') : 'Process required',
        tone: packageable ? (productionReady ? 'good' : 'warn') : 'info',
        packageable: productionReady
      }
    ]
  };
}

function createBatchProjectRow(result, index) {
  const layerCount = countPreparationManifestLayers(result?.manifest);
  const issueCount = countPreparationManifestIssues(result?.manifest);
  const hasLayerEvidence = Boolean(result?.ok) && layerCount > 0;
  const packageable = Boolean(result?.ok) && hasReadyPreparationManifest(result?.manifest);
  return {
    title: result?.projectId || `item-${index + 1}`,
    detail: hasLayerEvidence && issueCount === 0
      ? `${layerCount} layer${layerCount === 1 ? '' : 's'} prepared for PSD package review.`
      : formatBatchReviewDetail(result, issueCount, layerCount),
    status: packageable ? 'Packageable' : 'Review',
    tone: packageable ? 'good' : 'warn',
    packageable
  };
}

function formatBatchReviewDetail(result, issueCount, layerCount = 0) {
  const issue = Array.isArray(result?.issues) ? result.issues.find((item) => item?.message || item?.code) : null;
  if (issue?.message || issue?.code) {
    return String(issue.message || issue.code).slice(0, 160);
  }

  if (layerCount > 0 && issueCount > 0) {
    return `${layerCount} layer${layerCount === 1 ? '' : 's'} produced with ${issueCount} manifest issue${
      issueCount === 1 ? '' : 's'
    } requiring review before export.`;
  }

  return issueCount > 0
    ? `${issueCount} manifest issue${issueCount === 1 ? '' : 's'} require review before export.`
    : 'No packageable layer evidence was produced; process or correct the source again.';
}
