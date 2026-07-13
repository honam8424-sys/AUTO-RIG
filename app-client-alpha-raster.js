import { normalizeOpacity } from './app-client-alpha-values.js';

export function createRasterAlphaPixels(raster, targetWidth, targetHeight, opacity) {
  if (!raster || typeof raster !== 'object') {
    return null;
  }

  const sourceWidth = Math.max(1, Math.trunc(Number(raster.width) || 0));
  const sourceHeight = Math.max(1, Math.trunc(Number(raster.height) || 0));
  const source = readRasterAlphaData(raster, sourceWidth * sourceHeight);
  if (!source) {
    return null;
  }

  const alphaScale = normalizeOpacity(opacity) / 255;
  const pixels = new Uint8Array(targetWidth * targetHeight);
  for (let y = 0; y < targetHeight; y += 1) {
    const sourceY = Math.min(sourceHeight - 1, Math.floor((y / targetHeight) * sourceHeight));
    for (let x = 0; x < targetWidth; x += 1) {
      const sourceX = Math.min(sourceWidth - 1, Math.floor((x / targetWidth) * sourceWidth));
      const sourceAlpha = source[sourceY * sourceWidth + sourceX];
      pixels[y * targetWidth + x] = Math.round(sourceAlpha * alphaScale);
    }
  }

  return pixels;
}

function readRasterAlphaData(raster, expectedLength) {
  if (Array.isArray(raster.pixels)) {
    return normalizeRasterArray(raster.pixels, expectedLength);
  }

  if (typeof raster.data === 'string' && raster.encoding === 'base64-alpha-8') {
    const bytes = decodeBase64(raster.data);
    return bytes.length >= expectedLength ? bytes.subarray(0, expectedLength) : null;
  }

  return null;
}

function normalizeRasterArray(values, expectedLength) {
  if (values.length < expectedLength) {
    return null;
  }

  const pixels = new Uint8Array(expectedLength);
  for (let index = 0; index < expectedLength; index += 1) {
    pixels[index] = normalizeOpacity(values[index]);
  }

  return pixels;
}

function decodeBase64(value) {
  if (typeof atob === 'function') {
    const binary = atob(value);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  }

  return Uint8Array.from(Buffer.from(value, 'base64'));
}
