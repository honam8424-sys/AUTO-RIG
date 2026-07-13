/**
 * Creates visual QA evidence for prepared layer masks and fill regions.
 *
 * The report is intentionally geometry-based so it can run in offline tests and
 * inside export packaging. Runtime masks can improve the evidence, while local
 * fallback masks still expose coverage, invalid bounds, and overlap risks.
 */
export function createVisualQualityReport({ image, manifest } = {}) {
  const width = positiveNumber(image?.width, 0);
  const height = positiveNumber(image?.height, 0);
  const canvasArea = width * height;
  const layers = Array.isArray(manifest?.layers) ? manifest.layers : [];
  const layerReports = layers.map((layer) => createLayerVisualReport(layer, width, height, canvasArea));
  const overlapPairs = createOverlapPairs(layerReports, canvasArea);
  const invalidLayerCount = layerReports.filter((layer) => !layer.boundsValid || !layer.maskPresent).length;
  const invalidFillCount = layerReports.filter((layer) => !layer.fillPresent || !layer.fillBoundsValid).length;
  const totalMaskCoverageRatio = clampRatio(layerReports.reduce((total, layer) => total + layer.maskCoverageRatio, 0));
  const totalFillCoverageRatio = clampRatio(layerReports.reduce((total, layer) => total + layer.fillCoverageRatio, 0));
  const previewReady = width > 0 && height > 0 && layers.length > 0 && invalidLayerCount === 0;
  const fillRepairReady = previewReady && invalidFillCount === 0;

  return {
    status: createVisualQualityStatus({ previewReady, overlapCount: overlapPairs.length, fillRepairReady }),
    previewReady,
    fillRepairReady,
    image: {
      width,
      height,
      area: canvasArea
    },
    summary: {
      layerCount: layers.length,
      invalidLayerCount,
      invalidFillCount,
      overlapCount: overlapPairs.length,
      totalMaskCoverageRatio: Number(totalMaskCoverageRatio.toFixed(4)),
      totalFillCoverageRatio: Number(totalFillCoverageRatio.toFixed(4))
    },
    layers: layerReports,
    overlapPairs
  };
}

function createLayerVisualReport(layer, width, height, canvasArea) {
  const bounds = normalizeBounds(layer?.mask?.bounds, width, height);
  const fillBounds = normalizeBounds(layer?.fill?.bounds, width, height);
  const boundsArea = bounds ? bounds.width * bounds.height : 0;
  const fillArea = fillBounds ? fillBounds.width * fillBounds.height : 0;
  const declaredCoverage = clampRatio(layer?.mask?.coverageRatio ?? 0);

  return {
    layerId: layer?.id || null,
    layerName: layer?.adobeName || layer?.name || 'unknown',
    stackIndex: Number.isFinite(Number(layer?.stackIndex)) ? Number(layer.stackIndex) : null,
    maskPresent: Boolean(layer?.mask),
    boundsValid: Boolean(bounds),
    bounds,
    maskCoverageRatio: canvasArea > 0 ? Number(((boundsArea / canvasArea) * declaredCoverage).toFixed(4)) : 0,
    fillPresent: Boolean(layer?.fill),
    fillBoundsValid: Boolean(fillBounds),
    fillBounds,
    fillCoverageRatio: canvasArea > 0 ? Number((fillArea / canvasArea).toFixed(4)) : 0
  };
}

function createVisualQualityStatus({ previewReady, overlapCount, fillRepairReady }) {
  if (!previewReady) {
    return 'preview-blocked';
  }

  if (overlapCount > 0) {
    return 'review-overlaps';
  }

  if (!fillRepairReady) {
    return 'review-fill-repair';
  }

  return 'preview-ready';
}

function createOverlapPairs(layers, canvasArea) {
  if (canvasArea <= 0) {
    return [];
  }

  const pairs = [];
  for (let leftIndex = 0; leftIndex < layers.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < layers.length; rightIndex += 1) {
      const left = layers[leftIndex];
      const right = layers[rightIndex];
      const area = overlapArea(left.bounds, right.bounds);
      if (area > 0) {
        pairs.push({
          layers: [left.layerName, right.layerName],
          overlapRatio: Number((area / canvasArea).toFixed(4))
        });
      }
    }
  }

  return pairs;
}

function overlapArea(left, right) {
  if (!left || !right) {
    return 0;
  }

  const x = Math.max(0, Math.min(left.left + left.width, right.left + right.width) - Math.max(left.left, right.left));
  const y = Math.max(0, Math.min(left.top + left.height, right.top + right.height) - Math.max(left.top, right.top));
  return x * y;
}

function normalizeBounds(bounds, width, height) {
  if (!bounds || width < 1 || height < 1) {
    return null;
  }

  const left = Math.max(0, Math.trunc(Number(bounds.left) || 0));
  const top = Math.max(0, Math.trunc(Number(bounds.top) || 0));
  const rawWidth = Math.trunc(Number(bounds.width) || 0);
  const rawHeight = Math.trunc(Number(bounds.height) || 0);
  const safeWidth = Math.min(width - left, rawWidth);
  const safeHeight = Math.min(height - top, rawHeight);

  if (left >= width || top >= height || safeWidth < 1 || safeHeight < 1) {
    return null;
  }

  return {
    left,
    top,
    width: safeWidth,
    height: safeHeight
  };
}

function positiveNumber(value, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : fallback;
}

function clampRatio(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 0;
  }

  return Math.max(0, Math.min(1, numeric));
}
