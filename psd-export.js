import { validatePipelineRequest } from './pipeline.js';
import { createLayerManifest } from './layer-manifest.js';
import { createPsdCompatibilityReport, inspectPsdBinary, inspectPsdLayers } from './psd-inspector.js';
import { createPsdBinary } from './psd-writer.js';
import { ADOBE_TARGETS, getLayerLimitForSubject, sanitizeExportStem } from '../../types/src/scope.js';

/**
 * Creates the PSD export contract for validated preparation layers.
 *
 * The contract includes Adobe target metadata, the normalized layer manifest,
 * binary inspection evidence, and readiness notes used by the API and export UI.
 */
export function createPsdExportPlan(request) {
  const validation = validatePipelineRequest(request);

  if (!validation.ok) {
    return {
      ok: false,
      export: null,
      issues: validation.issues
    };
  }

  const projectId = validation.projectId || 'untitled_project';
  const filename = `${sanitizeFilename(projectId)}.psd`;
  const manifest = createLayerManifest(validation.layers, { subjectType: validation.subjectType });
  const binary = createPsdBinary({
    width: validation.image.width,
    height: validation.image.height,
    layers: manifest.layers
  });
  const binaryInfo = inspectPsdBinary(binary);
  const layerInfo = inspectPsdLayers(binary);
  const compatibilityReport = createPsdCompatibilityReport(binary, manifest.layers);

  return {
    ok: true,
    export: {
      format: 'psd',
      filename,
      binary: {
        byteLength: binary.length,
        signature: binaryInfo.signature,
        version: binaryInfo.version,
        width: binaryInfo.width,
        height: binaryInfo.height,
        channels: binaryInfo.channels,
        colorMode: binaryInfo.colorMode,
        layerRecordCount: layerInfo.count,
        compatibility: compatibilityReport,
        inspectedLayers: layerInfo.layers.map((layer) => ({
          name: layer.name,
          channelCount: layer.channelCount,
          alpha: layer.channels.find((channel) => channel.id === -1)?.alpha || null,
          blendMode: layer.blendMode,
          opacity: layer.opacity,
          bounds: layer.bounds
        }))
      },
      compatibility: ADOBE_TARGETS,
      layerCount: manifest.layers.length,
      layers: manifest.layers,
      layerManifest: manifest,
      validationReport: {
        subjectType: validation.subjectType,
        maxLayerLimit: getLayerLimitForSubject(validation.subjectType),
        mouthLayerRule: 'single-unified-mouth-layer',
        adobeNaming: 'plus-prefixed-lowercase-underscore',
        layerMetadata: 'opacity-blend-mode-mask-bounds-depth-fill-order',
        fillMetadata: 'content-aware-gap-fill-regions',
        pixelSource: 'raster-alpha-or-mask-bounds-alpha'
      }
    },
    issues: []
  };
}

/**
 * Converts a project identifier into a safe PSD filename stem.
 *
 * Only lowercase ASCII letters, numbers, hyphens, and underscores are retained
 * so API downloads and browser-created files use predictable names.
 */
export function sanitizeFilename(value) {
  return sanitizeExportStem(value, { fallback: 'export' });
}
