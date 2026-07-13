import { normalizeAdobeName } from './app-layer-utils.js';

export function createMergedLayer(selected, firstIndex) {
  return {
    ...selected[0],
    id: createMergedLayerId(selected),
    sourceName: selected.map((layer) => layer.sourceName || layer.adobeName).join(' + '),
    adobeName: normalizeAdobeName(selected.map((layer) => layer.adobeName).join('_')),
    stackIndex: firstIndex,
    confidence: Math.min(...selected.map((layer) => layer.confidence ?? 1)),
    opacity: Math.min(...selected.map((layer) => Number(layer.opacity ?? 255))),
    blendMode: selected.find((layer) => layer.blendMode && layer.blendMode !== 'normal')?.blendMode || 'normal',
    mask: createMergedMask(selected),
    fill: createMergedFill(selected),
    processing: {
      ...(selected[0].processing || {}),
      manualEdit: 'merged-layers',
      status: 'manual-review-required'
    },
    warnings: [
      {
        code: 'manual_merge_review',
        message: 'Merged manually. Review the mask edge before PSD export.'
      }
    ],
    operatorNote: selected
      .map((layer) => layer.operatorNote)
      .filter(Boolean)
      .join(' | ')
      .slice(0, 240),
    status: 'needs-review'
  };
}

function createMergedLayerId(selected) {
  const signature = selected
    .map((layer) => String(layer.id || layer.adobeName || layer.sourceName || 'layer').trim())
    .filter(Boolean)
    .join('__');
  const safeSignature = signature
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);

  return `merged_${safeSignature || 'layers'}`;
}

function createMergedMask(selected) {
  const mask = selected.find((layer) => layer.mask)?.mask;
  if (!mask) {
    return null;
  }

  const bounds = unionBounds(selected.map((layer) => layer.mask?.bounds).filter(Boolean));
  const { raster, ...maskWithoutRaster } = mask;
  return {
    ...maskWithoutRaster,
    bounds: bounds || mask.bounds,
    coverageRatio: Math.min(1, selected.reduce((total, layer) => total + Number(layer.mask?.coverageRatio || 0), 0) || mask.coverageRatio || 1),
    runtimeValidation: 'manual-merge-review'
  };
}

function createMergedFill(selected) {
  const fill = selected.find((layer) => layer.fill)?.fill;
  if (!fill) {
    return null;
  }

  const bounds = unionBounds(selected.map((layer) => layer.fill?.bounds).filter(Boolean));
  return {
    ...fill,
    bounds: bounds || fill.bounds,
    runtimeValidation: 'manual-merge-review',
    status: 'manual-review-required'
  };
}

function unionBounds(boundsList) {
  if (boundsList.length === 0) {
    return null;
  }

  const left = Math.min(...boundsList.map((bounds) => Number(bounds.left || 0)));
  const top = Math.min(...boundsList.map((bounds) => Number(bounds.top || 0)));
  const right = Math.max(...boundsList.map((bounds) => Number(bounds.left || 0) + Math.max(1, Number(bounds.width || 1))));
  const bottom = Math.max(...boundsList.map((bounds) => Number(bounds.top || 0) + Math.max(1, Number(bounds.height || 1))));

  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top)
  };
}
