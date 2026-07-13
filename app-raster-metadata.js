import { readRasterDimensions } from '../../../packages/core/src/raster-metadata.js';

export async function readRasterMetadata(file, resolveMimeType) {
  const mimeType = resolveMimeType(file);
  const bytes = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const dimensions = readRasterDimensions(bytes, mimeType);
  if (!dimensions) {
    throw new Error('Unsupported raster metadata');
  }

  return dimensions;
}
