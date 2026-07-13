export function previewBounds(layer, source, index, count) {
  const imageWidth = positiveNumber(source?.width, 1);
  const imageHeight = positiveNumber(source?.height, 1);
  const rawBounds = layer.mask?.bounds;
  const bounds = hasUsableBounds(rawBounds) ? rawBounds : fallbackPreviewBounds(index, count, imageWidth, imageHeight);
  const left = boundedOffset(bounds.left, imageWidth);
  const top = boundedOffset(bounds.top, imageHeight);

  return {
    left,
    top,
    width: boundedSize(bounds.width, imageWidth, left),
    height: boundedSize(bounds.height, imageHeight, top)
  };
}

export function orderPreviewLayers(layers) {
  return [...layers].sort((first, second) => {
    const firstIndex = Number.isFinite(Number(first.stackIndex)) ? Number(first.stackIndex) : Number.MAX_SAFE_INTEGER;
    const secondIndex = Number.isFinite(Number(second.stackIndex)) ? Number(second.stackIndex) : Number.MAX_SAFE_INTEGER;
    return firstIndex - secondIndex;
  });
}

export function createPreviewSource(layers, source) {
  if (Number(source?.width) > 0 && Number(source?.height) > 0) {
    return source;
  }

  const inferred = layers.reduce(
    (size, layer) => {
      const bounds = layer.mask?.bounds;
      if (!bounds) {
        return size;
      }

      const left = nonNegativeNumber(bounds.left, 0);
      const top = nonNegativeNumber(bounds.top, 0);
      const width = positiveNumber(bounds.width, 1);
      const height = positiveNumber(bounds.height, 1);

      return {
        width: Math.max(size.width, left + width),
        height: Math.max(size.height, top + height)
      };
    },
    { width: 1, height: 1 }
  );

  return {
    ...(source || {}),
    width: Math.max(1, inferred.width),
    height: Math.max(1, inferred.height)
  };
}

function fallbackPreviewBounds(index, count, width, height) {
  const columns = Math.min(4, Math.max(1, count));
  const rows = Math.ceil(count / columns);
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  return {
    left: (index % columns) * cellWidth,
    top: Math.floor(index / columns) * cellHeight,
    width: cellWidth * 0.72,
    height: cellHeight * 0.72
  };
}

function percent(value, total) {
  return Math.max(0, Math.min(100, (nonNegativeNumber(value, 0) / positiveNumber(total, 1)) * 100));
}

function boundedOffset(value, total) {
  return Math.min(94, percent(value, total));
}

function boundedSize(value, total, offset) {
  return Math.max(1, Math.min(100 - offset, Math.max(6, percent(value, total))));
}

function hasUsableBounds(bounds) {
  return (
    bounds &&
    Number.isFinite(Number(bounds.left)) &&
    Number.isFinite(Number(bounds.top)) &&
    Number(bounds.left) >= 0 &&
    Number(bounds.top) >= 0 &&
    positiveNumber(bounds.width, 0) > 0 &&
    positiveNumber(bounds.height, 0) > 0
  );
}

function positiveNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function nonNegativeNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}
