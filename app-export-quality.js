import { ADOBE_TARGETS } from '../../../packages/types/src/scope.js';

export function createClientPsdCompatibilityReport(request, manifest) {
  const layers = Array.isArray(manifest.layers) ? manifest.layers : [];
  const issues = [];

  if (layers.length === 0) {
    issues.push({
      code: 'no_layers',
      message: 'Client package fallback has no layers to inspect.'
    });
  }

  for (const layer of layers) {
    if (!/^\+[a-z0-9_]+$/.test(layer.adobeName || '')) {
      issues.push({
        code: 'unsafe_layer_name',
        message: `Layer ${layer.adobeName || '(empty)'} is not plus-prefixed Adobe-safe ASCII.`
      });
    }
  }

  return {
    ok: issues.length === 0,
    format: 'psd',
    parser: 'client-contract-fallback',
    targets: ADOBE_TARGETS,
    source: {
      filename: request.image?.filename || 'unknown',
      width: request.image?.width || 0,
      height: request.image?.height || 0
    },
    layerCount: layers.length,
    layers: layers.map((layer) => ({
      name: layer.adobeName,
      blendMode: layer.blendMode,
      opacity: layer.opacity,
      stackIndex: layer.stackIndex
    })),
    issues
  };
}

export function createClientVisualQualityReport(image, manifest) {
  const layerCount = manifest.layers.length;
  const boundedLayers = manifest.layers.filter((layer) => Boolean(layer.mask?.bounds));
  const reviewOnlyMaskCount = boundedLayers.filter((layer) => layer.mask?.runtimeValidation === 'review-preview-only').length;
  const invalidLayerCount = layerCount - boundedLayers.length;
  const fillReadyLayers = manifest.layers.filter((layer) => Boolean(layer.fill?.bounds));
  const invalidFillCount = layerCount - fillReadyLayers.length;
  const previewReady = invalidLayerCount === 0 && layerCount > 0;
  const fillRepairReady = previewReady && invalidFillCount === 0;

  return {
    status: createClientVisualQualityStatus({ previewReady, reviewOnlyMaskCount, fillRepairReady }),
    previewReady,
    fillRepairReady,
    image: {
      width: image?.width || 0,
      height: image?.height || 0
    },
    summary: {
      layerCount,
      boundedLayerCount: boundedLayers.length,
      reviewOnlyMaskCount,
      invalidLayerCount,
      invalidFillCount,
      overlapCount: 0
    }
  };
}

function createClientVisualQualityStatus({ previewReady, reviewOnlyMaskCount, fillRepairReady }) {
  if (!previewReady) {
    return 'preview-blocked';
  }

  if (reviewOnlyMaskCount > 0) {
    return 'review-preview-only';
  }

  if (!fillRepairReady) {
    return 'review-fill-repair';
  }

  return 'preview-ready';
}
