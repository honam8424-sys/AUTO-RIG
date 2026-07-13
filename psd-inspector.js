import { ADOBE_TARGETS } from '../../types/src/scope.js';

/**
 * Reads the PSD header fields needed for export readiness checks.
 *
 * This verifies the file signature, dimensions, bit depth, and color mode
 * without loading the image in an Adobe application.
 */
export function inspectPsdBinary(buffer) {
  return {
    signature: buffer.subarray(0, 4).toString('ascii'),
    version: buffer.readUInt16BE(4),
    channels: buffer.readUInt16BE(12),
    height: buffer.readUInt32BE(14),
    width: buffer.readUInt32BE(18),
    depth: buffer.readUInt16BE(22),
    colorMode: buffer.readUInt16BE(24)
  };
}

/**
 * Reads PSD layer records for compatibility evidence.
 *
 * The inspector extracts names, channel counts, alpha/RGB channel ids, opacity,
 * blend mode, and bounds so tests and smoke checks can prove layer data exists
 * inside the binary export.
 */
export function inspectPsdLayers(buffer) {
  const layerInfoOffset = findLayerInfoOffset(buffer);
  if (layerInfoOffset === null) {
    return {
      count: 0,
      layers: []
    };
  }

  const count = Math.abs(buffer.readInt16BE(layerInfoOffset));
  let offset = layerInfoOffset + 2;
  const layers = [];

  for (let index = 0; index < count; index += 1) {
    const top = buffer.readInt32BE(offset);
    const left = buffer.readInt32BE(offset + 4);
    const bottom = buffer.readInt32BE(offset + 8);
    const right = buffer.readInt32BE(offset + 12);
    offset += 16;

    const channelCount = buffer.readUInt16BE(offset);
    offset += 2;
    const channels = [];
    for (let channelIndex = 0; channelIndex < channelCount; channelIndex += 1) {
      channels.push({
        id: buffer.readInt16BE(offset),
        byteLength: buffer.readUInt32BE(offset + 2)
      });
      offset += 6;
    }

    const signature = buffer.subarray(offset, offset + 4).toString('ascii');
    const blendMode = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const opacity = buffer.readUInt8(offset + 8);
    const flags = buffer.readUInt8(offset + 10);
    offset += 12;

    const extraLength = buffer.readUInt32BE(offset);
    offset += 4;
    const extraEnd = offset + extraLength;
    const maskDataLength = buffer.readUInt32BE(offset);
    offset += 4 + maskDataLength;
    const blendingRangesLength = buffer.readUInt32BE(offset);
    offset += 4 + blendingRangesLength;
    const name = readPascalString(buffer, offset, extraEnd);
    offset = extraEnd;

    layers.push({
      index,
      name,
      bounds: {
        left,
        top,
        width: Math.max(0, right - left),
        height: Math.max(0, bottom - top)
      },
      channelCount,
      channels,
      signature,
      blendMode,
      opacity,
      flags
    });
  }

  let channelDataOffset = offset;
  for (const layer of layers) {
    for (const channel of layer.channels) {
      const start = channelDataOffset;
      const end = start + channel.byteLength;
      channel.alpha = channel.id === -1 ? inspectAlphaChannel(buffer.subarray(start, end), layer.bounds) : null;
      channelDataOffset = end;
    }
  }

  return {
    count,
    layers
  };
}

/**
 * Creates parser-based Adobe handoff evidence for a PSD binary.
 *
 * The report is intentionally small and deterministic: it proves the exported
 * file has a Photoshop signature, RGB 8-bit document data, one layer record per
 * manifest layer, Adobe-safe plus-prefixed names, alpha/RGB channels, supported
 * blend modes, and visible layer bounds.
 */
export function createPsdCompatibilityReport(buffer, expectedLayers = []) {
  const expected = Array.isArray(expectedLayers) ? expectedLayers : [];
  const issues = [];
  const header = safeInspectHeader(buffer, issues);
  const layerInfo = safeInspectLayers(buffer, issues);

  if (header) {
    if (header.signature !== '8BPS') {
      issues.push(createIssue('invalid_signature', `Expected PSD signature 8BPS, received ${header.signature || 'unknown'}.`));
    }

    if (header.version !== 1) {
      issues.push(createIssue('invalid_version', `Expected PSD version 1, received ${header.version}.`));
    }

    if (header.channels !== 3 || header.depth !== 8 || header.colorMode !== 3) {
      issues.push(createIssue('unsupported_color_model', 'PSD must be 8-bit RGB with three composite channels.'));
    }

    if (header.width < 1 || header.height < 1) {
      issues.push(createIssue('invalid_dimensions', 'PSD dimensions must be positive.'));
    }
  }

  if (layerInfo) {
    if (expected.length > 0 && layerInfo.count !== expected.length) {
      issues.push(createIssue('layer_count_mismatch', `Expected ${expected.length} layers, inspected ${layerInfo.count}.`));
    }

    const expectedNames = expected.map((layer) => layer?.adobeName || layer?.name).filter(Boolean);
    for (const expectedName of expectedNames) {
      if (!layerInfo.layers.some((layer) => layer.name === expectedName)) {
        issues.push(createIssue('missing_layer_name', `PSD is missing expected layer ${expectedName}.`));
      }
    }

    for (const layer of layerInfo.layers) {
      issues.push(...validateInspectedLayer(layer));
    }
  }

  return {
    ok: issues.length === 0,
    format: 'psd',
    parser: 'internal-psd-layer-record-inspector',
    targets: ADOBE_TARGETS,
    header: header || null,
    layerCount: layerInfo?.count || 0,
    layers: layerInfo?.layers.map((layer) => ({
      name: layer.name,
      channelIds: layer.channels.map((channel) => channel.id),
      alpha: layer.channels.find((channel) => channel.id === -1)?.alpha || null,
      blendMode: layer.blendMode,
      opacity: layer.opacity,
      bounds: layer.bounds
    })) || [],
    issues
  };
}

function safeInspectHeader(buffer, issues) {
  try {
    return inspectPsdBinary(buffer);
  } catch (error) {
    issues.push(createIssue('header_parse_failed', error instanceof Error ? error.message : 'PSD header could not be parsed.'));
    return null;
  }
}

function safeInspectLayers(buffer, issues) {
  try {
    return inspectPsdLayers(buffer);
  } catch (error) {
    issues.push(createIssue('layer_parse_failed', error instanceof Error ? error.message : 'PSD layer records could not be parsed.'));
    return null;
  }
}

function validateInspectedLayer(layer) {
  const issues = [];
  const channelIds = layer.channels.map((channel) => channel.id);

  if (!/^\+[a-z0-9_]+$/.test(layer.name)) {
    issues.push(createIssue('unsafe_layer_name', `Layer ${layer.name || '(empty)'} is not plus-prefixed Adobe-safe ASCII.`));
  }

  for (const requiredId of [-1, 0, 1, 2]) {
    if (!channelIds.includes(requiredId)) {
      issues.push(createIssue('missing_layer_channel', `Layer ${layer.name} is missing PSD channel ${requiredId}.`));
    }
  }

  if (!['norm', 'mul ', 'over', 'scrn'].includes(layer.blendMode)) {
    issues.push(createIssue('unsupported_blend_mode', `Layer ${layer.name} uses unsupported blend mode ${layer.blendMode}.`));
  }

  if (layer.opacity < 0 || layer.opacity > 255) {
    issues.push(createIssue('invalid_opacity', `Layer ${layer.name} opacity is outside 0-255.`));
  }

  if (layer.bounds.width < 1 || layer.bounds.height < 1) {
    issues.push(createIssue('empty_layer_bounds', `Layer ${layer.name} has empty PSD bounds.`));
  }

  const alpha = layer.channels.find((channel) => channel.id === -1)?.alpha;
  if (!alpha || alpha.visiblePixelCount < 1) {
    issues.push(createIssue('empty_alpha_channel', `Layer ${layer.name} has no visible alpha pixels.`));
  }

  return issues;
}

function inspectAlphaChannel(data, bounds) {
  if (data.length < 2) {
    return {
      compression: 'missing',
      pixelCount: 0,
      visiblePixelCount: 0,
      coverageRatio: 0
    };
  }

  const compression = data.readUInt16BE(0);
  const pixels = data.subarray(2);
  const expectedPixelCount = Math.max(0, Number(bounds?.width || 0) * Number(bounds?.height || 0));
  const pixelCount = Math.min(expectedPixelCount, pixels.length);
  let visiblePixelCount = 0;

  for (let index = 0; index < pixelCount; index += 1) {
    if (pixels[index] > 0) {
      visiblePixelCount += 1;
    }
  }

  return {
    compression: compression === 0 ? 'raw' : `unsupported-${compression}`,
    pixelCount,
    visiblePixelCount,
    coverageRatio: pixelCount > 0 ? Number((visiblePixelCount / pixelCount).toFixed(4)) : 0
  };
}

function createIssue(code, message) {
  return {
    code,
    message
  };
}

function findLayerInfoOffset(buffer) {
  const colorModeEnd = 26 + 4 + buffer.readUInt32BE(26);
  const imageResourcesEnd = colorModeEnd + 4 + buffer.readUInt32BE(colorModeEnd);
  const layerAndMaskLength = buffer.readUInt32BE(imageResourcesEnd);
  if (layerAndMaskLength === 0) {
    return null;
  }

  const layerAndMaskStart = imageResourcesEnd + 4;
  const layerInfoLength = buffer.readUInt32BE(layerAndMaskStart);
  if (layerInfoLength === 0) {
    return null;
  }

  return layerAndMaskStart + 4;
}

function readPascalString(buffer, offset, end) {
  if (offset >= end) {
    return '';
  }

  const length = Math.min(buffer.readUInt8(offset), Math.max(0, end - offset - 1));
  return buffer.subarray(offset + 1, offset + 1 + length).toString('ascii');
}
