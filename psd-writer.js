const SIGNATURE = '8BPS';
const VERSION = 1;
const RGB_CHANNELS = Object.freeze([
  { id: 0, value: 255 },
  { id: 1, value: 255 },
  { id: 2, value: 255 }
]);
const BLEND_MODES = Object.freeze({
  multiply: 'mul ',
  normal: 'norm',
  overlay: 'over',
  screen: 'scrn'
});

/**
 * Writes a minimal layered RGB PSD with alpha channels per layer.
 *
 * Layer pixels are generated from model/runtime mask rasters when available and
 * fall back to mask bounds, keeping exports inspectable without requiring a
 * full image-processing dependency in this scaffold.
 */
export function createPsdBinary({ width, height, layers }) {
  const safeWidth = clampDimension(width);
  const safeHeight = clampDimension(height);
  const safeLayers = Array.isArray(layers) ? layers : [];
  const layerRecords = safeLayers.map((layer) => createLayerRecord(layer, safeWidth, safeHeight));
  const channelData = layerRecords.flatMap((record) => record.channels.map((channel) => channel.data));
  const layerInfo = layerRecords.length > 0
    ? concat([
        int16(layerRecords.length),
        ...layerRecords.map((record) => record.record),
        ...channelData
      ])
    : Buffer.alloc(0);
  const layerAndMaskInfo = layerInfo.length > 0
    ? concat([uint32(layerInfo.length), layerInfo, uint32(0)])
    : uint32(0);
  const compositeChannel = rawChannel(safeWidth * safeHeight, 255);

  return concat([
    header({ width: safeWidth, height: safeHeight }),
    uint32(0),
    uint32(0),
    uint32(layerAndMaskInfo.length),
    layerAndMaskInfo,
    uint16(0),
    compositeChannel,
    compositeChannel,
    compositeChannel
  ]);
}

function createLayerRecord(layer, width, height) {
  const bounds = normalizeBounds(layer?.mask?.bounds, width, height);
  const channels = [
    {
      id: -1,
      data: rawChannelFromPixels(createLayerAlphaPixels(layer, bounds.width, bounds.height, bounds))
    },
    ...RGB_CHANNELS.map((channel) => ({
      id: channel.id,
      data: rawChannel(bounds.width * bounds.height, channel.value)
    }))
  ];
  const channelInfo = channels.flatMap((channel) => [int16(channel.id), uint32(channel.data.length)]);
  const extraData = createLayerExtraData(layer.adobeName || layer.name || 'layer');

  return {
    channels,
    record: concat([
      int32(bounds.top),
      int32(bounds.left),
      int32(bounds.top + bounds.height),
      int32(bounds.left + bounds.width),
      uint16(channels.length),
      ...channelInfo,
      ascii('8BIM'),
      ascii(BLEND_MODES[layer.blendMode] || BLEND_MODES.normal),
      uint8(normalizeOpacity(layer.opacity)),
      uint8(0),
      uint8(0),
      uint8(0),
      uint32(extraData.length),
      extraData
    ])
  };
}

/**
 * Creates the alpha channel pixels used by a PSD layer.
 *
 * Runtime raster masks are scaled to the PSD dimensions; when no raster exists,
 * mask bounds create a deterministic visible alpha area for review/export.
 */
export function createLayerAlphaPixels(layer, width, height, explicitBounds = null) {
  const safeWidth = clampDimension(width);
  const safeHeight = clampDimension(height);
  const rasterPixels = createRasterAlphaPixels(layer?.mask?.raster, safeWidth, safeHeight, layer?.opacity);
  if (rasterPixels) {
    return rasterPixels;
  }

  const pixels = Buffer.alloc(safeWidth * safeHeight, 0);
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

function createRasterAlphaPixels(raster, targetWidth, targetHeight, opacity) {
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
  const pixels = Buffer.alloc(targetWidth * targetHeight, 0);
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
    const buffer = Buffer.from(raster.data, 'base64');
    if (buffer.length < expectedLength) {
      return null;
    }

    return buffer.subarray(0, expectedLength);
  }

  return null;
}

function normalizeRasterArray(values, expectedLength) {
  if (values.length < expectedLength) {
    return null;
  }

  const buffer = Buffer.alloc(expectedLength);
  for (let index = 0; index < expectedLength; index += 1) {
    buffer[index] = normalizeOpacity(values[index]);
  }

  return buffer;
}

function normalizeOpacity(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 255;
  }

  return Math.max(0, Math.min(255, Math.round(numeric)));
}

function normalizeCoverage(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 1;
  }

  return Math.max(0.01, Math.min(1, numeric));
}

function normalizeBounds(bounds, width, height) {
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

function clampOffset(value, max) {
  const numeric = Math.round(Number(value));
  if (!Number.isFinite(numeric)) {
    return 0;
  }

  return Math.max(0, Math.min(max, numeric));
}

function createLayerExtraData(name) {
  const maskData = uint32(0);
  const blendingRanges = uint32(0);
  const layerName = pascalString(name);
  return concat([maskData, blendingRanges, layerName]);
}

function header({ width, height }) {
  return concat([
    ascii(SIGNATURE),
    uint16(VERSION),
    Buffer.alloc(6),
    uint16(3),
    uint32(height),
    uint32(width),
    uint16(8),
    uint16(3)
  ]);
}

function rawChannel(pixelCount, value) {
  return concat([uint16(0), Buffer.alloc(pixelCount, value)]);
}

function rawChannelFromPixels(pixels) {
  return concat([uint16(0), pixels]);
}

function pascalString(value) {
  const name = Buffer.from(String(value).slice(0, 255), 'ascii');
  const length = Math.min(name.length, 255);
  const unpadded = concat([uint8(length), name.subarray(0, length)]);
  const padding = (4 - (unpadded.length % 4)) % 4;
  return concat([unpadded, Buffer.alloc(padding)]);
}

function clampDimension(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 1;
  }

  return Math.max(1, Math.min(4096, Math.trunc(numeric)));
}

function ascii(value) {
  return Buffer.from(value, 'ascii');
}

function concat(buffers) {
  return Buffer.concat(buffers);
}

function uint8(value) {
  const buffer = Buffer.alloc(1);
  buffer.writeUInt8(value);
  return buffer;
}

function uint16(value) {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16BE(value);
  return buffer;
}

function int16(value) {
  const buffer = Buffer.alloc(2);
  buffer.writeInt16BE(value);
  return buffer;
}

function uint32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value);
  return buffer;
}

function int32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeInt32BE(value);
  return buffer;
}
