import { normalizeLayers, validateLayerCompleteness, validateLayerRules } from './layer-rules.js';
import { createManifestSummary } from './manifest-summary.js';
import { ADOBE_TARGETS } from '../../types/src/scope.js';

const LOW_CONFIDENCE_THRESHOLD = 0.85;

/**
 * Converts normalized layer facts into the Adobe review/export manifest.
 *
 * The manifest preserves opacity, blend mode, mask/depth/fill metadata, operator
 * notes, and review warnings. When MiDaS depth values are available for every
 * layer, stack order is derived from normalized depth so PSD export stays
 * back-to-front; otherwise the supplied/manual order is preserved.
 */
export function createLayerManifest(layers, { subjectType = 'character' } = {}) {
  const normalizedLayers = normalizeLayers(Array.isArray(layers) ? layers : []);
  const ruleIssues = [
    ...validateLayerRules(layers, subjectType),
    ...validateLayerCompleteness(layers, subjectType)
  ];
  const orderedLayers = orderLayersByDepth(normalizedLayers);

  const manifestLayers = orderedLayers.map((layer, stackIndex) => {
    const confidence = normalizeConfidence(layer.confidence);
    const warnings = mergeLayerWarnings(layer.warnings, createLayerWarnings(layer, confidence));
    const status = layer.status === 'needs-review' || warnings.length > 0 ? 'needs-review' : 'ready';

    return {
      id: layer.id,
      sourceName: layer.sourceName || layer.rawName || layer.name,
      adobeName: layer.name,
      category: layer.category,
      stackIndex,
      confidence,
      opacity: normalizeOpacity(layer.opacity),
      blendMode: normalizeBlendMode(layer.blendMode),
      mask: layer.mask || null,
      depth: layer.depth || null,
      fill: layer.fill || null,
      processing: layer.processing || null,
      operatorNote: layer.operatorNote || '',
      value: layer.value,
      warnings,
      status
    };
  });

  return {
    version: 1,
    subjectType,
    targets: ADOBE_TARGETS,
    layers: manifestLayers,
    summary: createManifestSummary(manifestLayers, ruleIssues),
    issues: ruleIssues
  };
}

function orderLayersByDepth(layers) {
  const canUseDepth = layers.length > 0 && layers.every((layer) => Number.isFinite(Number(layer.depth?.normalizedDepth)));
  if (!canUseDepth) {
    return layers;
  }

  return [...layers].sort((left, right) => {
    const depthDelta = Number(left.depth.normalizedDepth) - Number(right.depth.normalizedDepth);
    if (depthDelta !== 0) {
      return depthDelta;
    }

    return left.order - right.order;
  });
}

function normalizeConfidence(value) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return null;
  }

  return Math.max(0, Math.min(1, numeric));
}

function normalizeOpacity(value) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return 255;
  }

  return Math.max(0, Math.min(255, Math.round(numeric)));
}

function normalizeBlendMode(value) {
  return value === 'multiply' || value === 'screen' || value === 'overlay' ? value : 'normal';
}

function createLayerWarnings(layer, confidence) {
  const warnings = [];

  if (confidence !== null && confidence < LOW_CONFIDENCE_THRESHOLD) {
    warnings.push({
      code: 'low_confidence_layer',
      message: 'Layer confidence is below the review threshold.'
    });
  }

  if (layer.category === 'unknown') {
    warnings.push({
      code: 'unknown_layer_category',
      message: 'Layer category should be confirmed before PSD export.'
    });
  }

  const hasAcceptedDepthOrder = layer.depth?.adapter === 'MiDaS' && layer.depth?.runtimeValidation === 'accepted-depth';
  if (!hasAcceptedDepthOrder && (layer.name.includes('hand') || layer.name.includes('arm') || layer.name.includes('leg'))) {
    warnings.push({
      code: 'depth_order_review',
      message: 'Limb layers should be checked for correct front/back stack order.'
    });
  }

  return warnings;
}

function mergeLayerWarnings(existingWarnings, generatedWarnings) {
  const seen = new Set();
  const merged = [];

  for (const warning of [...(existingWarnings || []), ...(generatedWarnings || [])]) {
    const code = String(warning?.code || '').trim().slice(0, 80);
    const message = String(warning?.message || '').trim().slice(0, 240);
    const key = `${code}:${message}`;

    if (!code || !message || seen.has(key)) {
      continue;
    }

    seen.add(key);
    merged.push({ code, message });
  }

  return merged.slice(0, 20);
}
