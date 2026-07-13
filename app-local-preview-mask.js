export function createLocalPreviewMask({ layer, index, count, source }) {
  const width = normalizePreviewDimension(source?.width);
  const height = normalizePreviewDimension(source?.height);
  const ratios = previewRatiosForLayer(layer, index, count);
  const bounds = {
    left: Math.round(width * ratios.left),
    top: Math.round(height * ratios.top),
    width: Math.max(1, Math.round(width * ratios.width)),
    height: Math.max(1, Math.round(height * ratios.height))
  };

  return {
    adapter: 'browser-preview-layout',
    runtimeValidation: 'review-preview-only',
    bounds,
    coverageRatio: Number(((bounds.width * bounds.height) / (width * height)).toFixed(4))
  };
}

function normalizePreviewDimension(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 1024;
}

function previewRatiosForLayer(layer, index, count) {
  const name = String(layer?.name || '').toLowerCase();
  const category = String(layer?.category || '').toLowerCase();
  const fallback = fallbackPreviewRatios(index, count);

  if (category === 'letter' || name.startsWith('text_')) {
    return fallback;
  }

  if (name.includes('head')) {
    return { left: 0.32, top: 0.08, width: 0.36, height: 0.24 };
  }
  if (name.includes('left eye')) {
    return { left: 0.4, top: 0.17, width: 0.08, height: 0.06 };
  }
  if (name.includes('right eye')) {
    return { left: 0.52, top: 0.17, width: 0.08, height: 0.06 };
  }
  if (name.includes('mouth')) {
    return { left: 0.45, top: 0.27, width: 0.1, height: 0.05 };
  }
  if (name.includes('hair')) {
    return { left: 0.28, top: 0.04, width: 0.44, height: 0.18 };
  }
  if (name.includes('torso')) {
    return { left: 0.34, top: 0.34, width: 0.32, height: 0.28 };
  }
  if (name.includes('left arm')) {
    return { left: 0.2, top: 0.34, width: 0.16, height: 0.26 };
  }
  if (name.includes('right arm')) {
    return { left: 0.64, top: 0.34, width: 0.16, height: 0.26 };
  }
  if (name.includes('left hand')) {
    return { left: 0.18, top: 0.58, width: 0.1, height: 0.1 };
  }
  if (name.includes('right hand')) {
    return { left: 0.72, top: 0.58, width: 0.1, height: 0.1 };
  }
  if (name.includes('left leg')) {
    return { left: 0.38, top: 0.62, width: 0.12, height: 0.3 };
  }
  if (name.includes('right leg')) {
    return { left: 0.5, top: 0.62, width: 0.12, height: 0.3 };
  }
  if (name.includes('accessor')) {
    return { left: 0.62, top: 0.08, width: 0.16, height: 0.16 };
  }

  return fallback;
}

function fallbackPreviewRatios(index, count) {
  const columns = Math.min(4, Math.max(1, count));
  const rows = Math.ceil(Math.max(1, count) / columns);
  const column = index % columns;
  const row = Math.floor(index / columns);

  return {
    left: (column + 0.12) / columns,
    top: (row + 0.14) / rows,
    width: 0.72 / columns,
    height: 0.72 / rows
  };
}
