import {
  createPsdRequest,
  downloadBatchPreparationArchive,
  downloadPreparationArchive
} from './app-export-api.js';
import { sanitizeClientFilename } from './app-layer-utils.js';
import {
  countPreparationManifestLayers,
  countPreparationManifestIssues,
  hasPackageablePreparationManifest,
  isProductionReadyPreparationManifest
} from './app-preparation-state.js';

export function renderBatchSummary(batch, {
  root = globalThis.document,
  hasPackageableManifest,
  summarizeBatchResults,
  downloadBatchArchive = downloadBatchPreparationArchive
} = {}) {
  const summary = root.querySelector('[data-batch-summary]');
  if (!summary) {
    return;
  }

  const results = Array.isArray(batch?.results) ? batch.results : [];
  if (results.length === 0) {
    clearSummary(summary);
    return;
  }

  const counts = summarizeBatchResults(batch);
  const documentRef = getDocumentForRoot(root);
  const title = documentRef.createElement('strong');
  title.textContent = formatBatchSummaryTitle(counts);

  const detail = documentRef.createElement('p');
  detail.textContent = formatBatchSummaryDetail(counts);

  const list = documentRef.createElement('ul');
  results.slice(0, 12).forEach((result) => {
    const item = documentRef.createElement('li');
    const packageable = hasPackageableManifest(result.manifest);
    const layerCount = packageable ? countPreparationManifestLayers(result.manifest) : 0;
    item.textContent = `${result.projectId || `item-${result.itemIndex + 1}`}: ${packageable ? 'ready' : 'review'} - ${layerCount} layers`;
    list.appendChild(item);
  });

  const actions = documentRef.createElement('div');
  actions.className = 'batch-actions';
  const download = documentRef.createElement('button');
  download.className = 'button primary-action compact';
  download.type = 'button';
  download.textContent = counts.ready > 0 && counts.review > 0 ? 'Download ready packages' : 'Download batch package';
  const downloadable = batch?.downloadable === true && counts.ready > 0;
  setDownloadButtonState(download, downloadable);
  download.addEventListener('click', () => {
    if (!downloadable || isDownloadButtonUnavailable(download)) {
      return;
    }

    downloadBatchArchive(batch);
  });
  actions.appendChild(download);

  summary.replaceChildren(title, detail, list, actions);
  summary.hidden = false;
}

function formatBatchSummaryTitle(counts) {
  if (counts.ready > 0 && counts.review > 0) {
    return `${counts.ready} ready for PSD package, ${counts.review} need correction`;
  }

  if (counts.ready > 0) {
    return `${counts.ready} ready for PSD package`;
  }

  return `${counts.review || counts.total} need review before PSD download`;
}

function formatBatchSummaryDetail(counts) {
  if (counts.ready > 0 && counts.review > 0) {
    return 'Download keeps the ready PSD packages and leaves correction-only items out of the ZIP.';
  }

  if (counts.ready > 0) {
    return 'Every processed item has a packageable layer manifest.';
  }

  return 'Review names, masks, and layer issues before creating a downloadable PSD package.';
}

export function renderSingleExportSummary(source, analysis, {
  root = globalThis.document,
  downloadPreparation = downloadPreparationArchive
} = {}) {
  const summary = root.querySelector('[data-single-export]');
  if (!summary) {
    return;
  }

  if (!source || !hasPackageablePreparationManifest(analysis?.manifest)) {
    clearSummary(summary);
    return;
  }

  const documentRef = getDocumentForRoot(root);
  const issueCount = countPreparationManifestIssues(analysis.manifest);
  const productionReady = isProductionReadyPreparationManifest(analysis.manifest, analysis.readiness);
  const layerCount = countPreparationManifestLayers(analysis.manifest);
  const title = documentRef.createElement('strong');
  title.textContent = productionReady ? 'PSD preparation package is ready' : 'PSD preparation package needs review';

  const detail = documentRef.createElement('p');
  detail.textContent = productionReady
    ? `${layerCount} named layers are ready for immediate Adobe package download.`
    : `${layerCount} named layers include ${issueCount} review issue${
        issueCount === 1 ? '' : 's'
      }; review names, order, and masks before Adobe handoff.`;

  const actions = documentRef.createElement('div');
  actions.className = 'batch-actions';

  const download = documentRef.createElement('button');
  download.className = 'button compact primary-action';
  download.type = 'button';
  download.textContent = productionReady ? 'Download PSD package' : 'Download review package';
  setDownloadButtonState(download, true);
  download.addEventListener('click', () => {
    if (isDownloadButtonUnavailable(download)) {
      return;
    }

    const request = createPsdRequest(source, analysis.manifest, analysis.readiness);
    downloadSinglePreparationArchive(request, `${sanitizeClientFilename(source.filename)}.preparation-package.zip`, downloadPreparation);
  });

  const review = documentRef.createElement('a');
  review.className = 'button compact secondary';
  review.href = './preview.html';
  review.textContent = 'Review layers';

  actions.replaceChildren(download, review);
  summary.replaceChildren(title, detail, actions);
  summary.hidden = false;
}

export function clearSingleExportSummary({ root = globalThis.document } = {}) {
  clearSummary(root.querySelector('[data-single-export]'));
}

export function clearBatchSummary({ root = globalThis.document, clearBatchRecord } = {}) {
  clearSummary(root.querySelector('[data-batch-summary]'));
  clearBatchRecord?.();
}

function clearSummary(summary) {
  if (!summary) {
    return;
  }

  summary.hidden = true;
  summary.replaceChildren();
}

function setDownloadButtonState(button, enabled) {
  button.disabled = !enabled;
  button.setAttribute?.('aria-disabled', String(!enabled));
}

function isDownloadButtonUnavailable(button) {
  return button?.disabled === true || button?.getAttribute?.('aria-disabled') === 'true';
}

function downloadSinglePreparationArchive(request, filename, downloadPreparation) {
  if (downloadPreparation === downloadPreparationArchive) {
    downloadPreparationArchive(request, filename);
    return;
  }

  downloadPreparation(request, filename);
}

function getDocumentForRoot(root) {
  return root?.ownerDocument || globalThis.document;
}
