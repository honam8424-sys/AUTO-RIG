import { createClientLayerAlphaPixels } from './app-client-alpha.js';

export function createClientLayerMaskArtifacts({ manifest, rasterAssetManifest }) {
  return rasterAssetManifest.assets.map((asset, index) => {
    const layer = manifest.layers[index] || {};
    const bounds = asset.bounds || {};
    const width = Math.max(1, Math.round(Number(bounds.width) || 1));
    const height = Math.max(1, Math.round(Number(bounds.height) || 1));

    return {
      filename: asset.mask.filename,
      mimeType: 'application/octet-stream',
      content: createClientLayerAlphaPixels(layer, width, height, bounds)
    };
  });
}
