export const IMAGE_MODEL_ADAPTERS = Object.freeze({
  background: {
    adapter: 'BiRefNet',
    capability: 'background-removal',
    status: 'adapter-contract'
  },
  segmentation: {
    adapter: 'SAM2',
    capability: 'semantic-layer-segmentation',
    status: 'adapter-contract'
  },
  depth: {
    adapter: 'MiDaS',
    capability: 'depth-ordering',
    status: 'adapter-contract'
  },
  fill: {
    adapter: 'content-aware-fill',
    capability: 'gap-fill-after-layer-cutout',
    status: 'adapter-contract'
  }
});

export const IMAGE_MODEL_ADAPTER_NAMES = Object.freeze(
  Object.fromEntries(
    Object.entries(IMAGE_MODEL_ADAPTERS).map(([key, value]) => [key, value.adapter])
  )
);

/**
 * Builds the model-adapter preparation contract for source artwork layers.
 *
 * This is the deterministic local stand-in for the production image
 * understanding stage: it records BiRefNet/SAM2/MiDaS responsibilities, adds
 * mask/depth/fill metadata, and keeps the output ready for runtime replacement.
 */
export function createImagePreparationPlan({ image, layers, subjectType = 'character' }) {
  const safeLayers = Array.isArray(layers) ? layers : [];
  const sortedLayers = [...safeLayers].sort((left, right) => Number(left.order || 0) - Number(right.order || 0));
  const enrichedLayers = sortedLayers.map((layer, index) => ({
    ...layer,
    mask: createMaskMetadata({ image, index, count: sortedLayers.length, subjectType }),
    depth: createDepthMetadata({ index, count: sortedLayers.length }),
    fill: createFillMetadata({ image, index, count: sortedLayers.length }),
    processing: {
      backgroundAdapter: IMAGE_MODEL_ADAPTERS.background.adapter,
      segmentationAdapter: IMAGE_MODEL_ADAPTERS.segmentation.adapter,
      depthAdapter: IMAGE_MODEL_ADAPTERS.depth.adapter,
      fillAdapter: IMAGE_MODEL_ADAPTERS.fill.adapter,
      status: 'ready-for-model-replacement'
    }
  }));

  return {
    adapterStack: IMAGE_MODEL_ADAPTERS,
    background: {
      adapter: IMAGE_MODEL_ADAPTERS.background.adapter,
      removed: true,
      alphaChannel: 'prepared-transparent-background',
      confidence: 0.86
    },
    segmentation: {
      adapter: IMAGE_MODEL_ADAPTERS.segmentation.adapter,
      subjectType,
      segmentCount: enrichedLayers.length,
      maskFormat: 'base64-alpha-8-raster-or-alpha-bounds'
    },
    depth: {
      adapter: IMAGE_MODEL_ADAPTERS.depth.adapter,
      order: 'back-to-front',
      layerOrder: enrichedLayers.map((layer) => layer.name)
    },
    fill: {
      adapter: IMAGE_MODEL_ADAPTERS.fill.adapter,
      mode: 'context-aware-gap-fill',
      target: 'background-and-cutout-holes',
      status: 'ready-for-model-replacement'
    },
    layers: enrichedLayers,
    limitations: [
      'Model adapters are contract-ready and use deterministic local metadata until model runtimes are installed.',
      'PSD alpha channels use supplied mask rasters when available and fall back to deterministic bounds metadata.',
      'Gap fill metadata marks areas that production fill models should repair after layer cutout.'
    ]
  };
}

function createMaskMetadata({ image, index, count, subjectType }) {
  const width = Math.max(1, Number(image?.width || 1));
  const height = Math.max(1, Number(image?.height || 1));
  const span = Math.max(1, count);
  const bandWidth = Math.max(1, Math.round(width / Math.min(span, 6)));
  const bandHeight = Math.max(1, Math.round(height / Math.min(span, 6)));
  const left = Math.min(width - 1, Math.round((index % 6) * bandWidth * 0.72));
  const top = Math.min(height - 1, Math.round(Math.floor(index / 6) * bandHeight * 0.72));

  const bounds = {
    left,
    top,
    width: Math.max(1, Math.min(width - left, bandWidth)),
    height: Math.max(1, Math.min(height - top, bandHeight))
  };
  const coverageRatio = clampRatio(0.18 + (index % 5) * 0.08);

  return {
    adapter: IMAGE_MODEL_ADAPTERS.segmentation.adapter,
    kind: subjectType === 'text' ? 'letter-alpha-mask' : 'semantic-alpha-mask',
    coverageRatio,
    bounds,
    raster: createDeterministicMaskRaster({ imageWidth: width, imageHeight: height, bounds, coverageRatio })
  };
}

function createFillMetadata({ image, index, count }) {
  const width = Math.max(1, Number(image?.width || 1));
  const height = Math.max(1, Number(image?.height || 1));
  const span = Math.max(1, count);
  const padding = Math.max(2, Math.round(Math.min(width, height) * 0.012));
  const bandWidth = Math.max(1, Math.round(width / Math.min(span, 6)));
  const bandHeight = Math.max(1, Math.round(height / Math.min(span, 6)));
  const left = Math.max(0, Math.round((index % 6) * bandWidth * 0.72) - padding);
  const top = Math.max(0, Math.round(Math.floor(index / 6) * bandHeight * 0.72) - padding);

  return {
    adapter: IMAGE_MODEL_ADAPTERS.fill.adapter,
    mode: 'context-aware-gap-fill',
    source: 'surrounding-transparent-cutout-context',
    bounds: {
      left,
      top,
      width: Math.max(1, Math.min(width - left, bandWidth + padding * 2)),
      height: Math.max(1, Math.min(height - top, bandHeight + padding * 2))
    },
    status: 'ready-for-model-replacement'
  };
}

/**
 * Creates a compact alpha raster for fallback PSD layer masks.
 *
 * Production model output can replace this raster, but the fallback keeps local
 * exports inspectable and avoids storing full-size mask buffers in memory.
 */
export function createDeterministicMaskRaster({ imageWidth, imageHeight, bounds, coverageRatio = 1 }) {
  const sourceWidth = Math.max(1, Number(imageWidth || 1));
  const sourceHeight = Math.max(1, Number(imageHeight || 1));
  const rasterWidth = Math.min(48, Math.max(8, Math.round(sourceWidth / 32)));
  const rasterHeight = Math.min(48, Math.max(8, Math.round(sourceHeight / 32)));
  const pixels = Buffer.alloc(rasterWidth * rasterHeight, 0);
  const alpha = Math.max(1, Math.min(255, Math.round(255 * clampRatio(coverageRatio))));
  const left = Math.floor((Number(bounds.left || 0) / sourceWidth) * rasterWidth);
  const top = Math.floor((Number(bounds.top || 0) / sourceHeight) * rasterHeight);
  const right = Math.ceil(((Number(bounds.left || 0) + Number(bounds.width || sourceWidth)) / sourceWidth) * rasterWidth);
  const bottom = Math.ceil(((Number(bounds.top || 0) + Number(bounds.height || sourceHeight)) / sourceHeight) * rasterHeight);

  for (let y = Math.max(0, top); y < Math.min(rasterHeight, bottom); y += 1) {
    const rowStart = y * rasterWidth;
    for (let x = Math.max(0, left); x < Math.min(rasterWidth, right); x += 1) {
      pixels[rowStart + x] = alpha;
    }
  }

  return {
    width: rasterWidth,
    height: rasterHeight,
    encoding: 'base64-alpha-8',
    data: pixels.toString('base64')
  };
}

function createDepthMetadata({ index, count }) {
  const divisor = Math.max(1, count - 1);
  return {
    adapter: IMAGE_MODEL_ADAPTERS.depth.adapter,
    zIndex: index,
    normalizedDepth: Number((index / divisor).toFixed(4))
  };
}

function clampRatio(value) {
  return Math.max(0, Math.min(1, Number(value)));
}
