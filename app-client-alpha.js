import { createRasterAlphaPixels } from './app-client-alpha-raster.js';
import {
  clampDimension,
  clampOffset,
  normalizeCoverage,
  normalizeOpacity
} from './app-client-alpha-values.js';

export { normalizeOpacity } from './app-client-alpha-values.js';

export function createClientLayerAlphaPixels(layer, width, height, explicitBounds = null) {
  const safeWidth = clampDimension(width);
  const safeHeight = clampDimension(height);
  const rasterPixels = createRasterAlphaPixels(layer?.mask?.raster, safeWidth, safeHeight, layer?.opacity);
  if (rasterPixels) {
    return rasterPixels;
  }

  const pixels = new Uint8Array(safeWidth * safeHeight);
  const bounds = explicitBounds
    ? { left: 0, top: 0, width: safeWidth, height: safeHeight }
    : normalizeBounds(layer?.mask?.bounds, safeWidth, safeHeight);
  const coverage = normalizeCoverage(layer?.mask?.coverageRatio);
  const alpha = Math.max(1, Math.round(normalizeOpacity(layer?.opacity) * coverage));

  for (let y = bounds.top; y < bounds.top + bounds.height; y += 1) {
    const rowStart = y * safeWidth;
    for (let x = bounds.left; x < bounds.left + bounds.width; x += 1) {
      pixels[rowStart + x] = alpha;
    }
  }

  return pixels;
}

export function normalizeBounds(bounds, width, height) {
  if (!bounds || typeof bounds !== 'object') {
    return {
      left: 0,
      top: 0,
      width,
      height
    };
  }

  const left = clampOffset(bounds.left, width - 1);
  const top = clampOffset(bounds.top, height - 1);
  return {
    left,
    top,
    width: Math.max(1, Math.min(width - left, Math.round(Number(bounds.width) || width))),
    height: Math.max(1, Math.min(height - top, Math.round(Number(bounds.height) || height)))
  };
}
