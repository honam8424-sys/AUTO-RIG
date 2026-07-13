import { normalizeAdobeName } from './app-layer-utils.js';

export function normalizeClientPackageLayer(layer, index) {
  const warnings = Array.isArray(layer.warnings) ? layer.warnings : [];
  const operatorNote = layer.operatorNote || '';

  return {
    id: layer.id || `layer_${index + 1}`,
    sourceName: layer.sourceName || layer.name || layer.adobeName || `layer_${index + 1}`,
    adobeName: normalizeReviewedLayerName(layer),
    category: layer.category,
    stackIndex: normalizeReviewedStackIndex(layer, index),
    confidence: layer.confidence ?? null,
    opacity: layer.opacity ?? 255,
    blendMode: layer.blendMode || 'normal',
    mask: layer.mask,
    depth: layer.depth,
    fill: layer.fill,
    processing: layer.processing || null,
    warnings,
    status: normalizeClientLayerStatus(layer.status, warnings, operatorNote),
    operatorNote
  };
}

export function normalizeClientLayerStatus(status, warnings = [], operatorNote = '') {
  if (status === 'ready' || status === 'needs-review') {
    return status;
  }

  return warnings.length > 0 || String(operatorNote || '').trim() ? 'needs-review' : 'ready';
}

export function normalizeReviewedLayerName(layer) {
  return normalizeAdobeName(layer?.adobeName || layer?.name || layer?.sourceName);
}

export function normalizeReviewedStackIndex(layer, fallbackIndex) {
  const stackIndex = Number(layer?.stackIndex);
  if (Number.isFinite(stackIndex)) {
    return stackIndex;
  }

  const order = Number(layer?.order);
  return Number.isFinite(order) ? order : fallbackIndex;
}
