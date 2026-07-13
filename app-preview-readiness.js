import {
  countPreparationManifestIssues,
  countReadyPreparationManifestLayers
} from './app-preparation-state.js';
import { createHealthItem, createPreviewHealthItems } from './app-preview-health-state.js';
import { renderPreviewHealthItems } from './app-preview-health-view.js';

export { createPreviewHealthItems } from './app-preview-health-state.js';

export function createPreviewReadinessState({ source = null, manifest = null } = {}) {
  if (!source) {
    return {
      percent: 0,
      status: 'Awaiting artwork',
      detail: 'Upload artwork before reviewing layer readiness.',
      healthItems: [
        createHealthItem('Awaiting artwork', 'Upload a supported raster image before layer validation starts.', 'warn')
      ]
    };
  }

  if (!manifest?.summary) {
    return {
      percent: 0,
      status: 'Process required',
      detail: 'Press Process Image to generate layer names, order, masks, and export evidence.',
      healthItems: [
        createHealthItem('Layer evidence', 'Process Image must run before validation can pass.', 'warn')
      ]
    };
  }

  const layers = Array.isArray(manifest.layers) ? manifest.layers : [];
  const layerCount = layers.length;
  const readyCount = countReadyPreparationManifestLayers(manifest);
  const issueCount = countPreparationManifestIssues(manifest);
  const percent = layerCount > 0 ? Math.round((readyCount / layerCount) * 100) : 0;

  if (layerCount === 0) {
    return {
      percent: 0,
      status: 'No layers',
      detail: 'Run processing again so the preview has layer evidence to review.',
      healthItems: [
        createHealthItem('Separated layers', 'No layer evidence is available for PSD preparation.', 'warn')
      ]
    };
  }

  if (issueCount > 0 || readyCount < layerCount) {
    return {
      percent,
      status: 'Review required',
      detail: `${readyCount}/${layerCount} layers are ready; ${issueCount} issue${issueCount === 1 ? '' : 's'} must be reviewed before export.`,
      healthItems: createPreviewHealthItems({ manifest, layerCount, readyCount, issueCount })
    };
  }

  return {
    percent,
    status: 'Layer ready',
    detail: `${layerCount} layers are named, ordered, and ready for Adobe package review.`,
    healthItems: createPreviewHealthItems({ manifest, layerCount, readyCount, issueCount })
  };
}

export function applyPreviewReadinessState(root = globalThis.document, state) {
  const documentRef = root?.ownerDocument || globalThis.document;
  const readiness = root.querySelector('[data-readiness-meter] span');
  if (readiness) {
    readiness.style.setProperty('--value', `${clampPercent(state?.percent)}%`);
  }

  setText(root, '[data-readiness-status]', state?.status);
  setText(root, '[data-readiness-detail]', state?.detail);
  renderPreviewHealthItems(root, state?.healthItems, { documentRef });
}

function clampPercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(number)));
}

function setText(root, selector, value) {
  const element = root.querySelector(selector);
  if (element && typeof value === 'string') {
    element.textContent = value;
  }
}
