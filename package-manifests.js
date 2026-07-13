import {
  ADOBE_TARGETS,
  getLayerLimitForSubject,
  isSupportedRasterMimeType,
  normalizeRasterMimeType,
  PRODUCT_SCOPE,
  resolveRasterExtensionFromFilename,
  sanitizeSourceFilename
} from '../../types/src/scope.js';
import { IMAGE_MODEL_ADAPTER_NAMES } from './image-processing.js';
import { createManifestSummary } from './manifest-summary.js';

/**
 * Builds the general tool manifest shared by API and browser fallback packages.
 */
export function createPackageToolManifest({ manifest, supportedTargets = ADOBE_TARGETS }) {
  const manifestIssues = Array.isArray(manifest?.issues) ? manifest.issues : [];
  const summary = createManifestSummary(manifest?.layers, manifestIssues, manifest?.summary);
  return {
    version: 1,
    preparationOnly: true,
    primaryFormat: 'psd',
    supportedTargets,
    naming: {
      convention: 'plus-prefixed-adobe-safe-layer-names',
      example: '+head'
    },
    preparationContract: createPreparationContract(manifest.subjectType),
    layerOrder: 'back-to-front-stack-index',
    issueCount: summary.issueCount,
    manifestIssues,
    layers: manifest.layers.map((layer) => ({
      id: layer.id,
      name: layer.adobeName,
      sourceName: layer.sourceName,
      category: layer.category,
      stackIndex: layer.stackIndex,
      opacity: layer.opacity,
      blendMode: layer.blendMode,
      fill: layer.fill,
      confidence: layer.confidence,
      warnings: layer.warnings,
      status: layer.status
    }))
  };
}

/**
 * Builds target-specific Adobe handoff manifests shared by API and browser fallback packages.
 */
export function createPackageAdobeTargetManifests({ manifest, primaryArtifact, readinessStatus = 'unknown' }) {
  const manifestIssues = Array.isArray(manifest?.issues) ? manifest.issues : [];
  const summary = createManifestSummary(manifest?.layers, manifestIssues, manifest?.summary);
  const layers = manifest.layers.map((layer) => ({
    name: layer.adobeName,
    sourceName: layer.sourceName,
    category: layer.category,
    stackIndex: layer.stackIndex,
    opacity: layer.opacity,
    blendMode: layer.blendMode,
    status: layer.status,
    warnings: layer.warnings
  }));
  const base = {
    version: 1,
    preparationOnly: true,
    primaryArtifact,
    readiness: readinessStatus,
    subjectType: manifest.subjectType,
    layerCount: layers.length,
    issueCount: summary.issueCount,
    manifestIssues,
    preparationContract: createPreparationContract(manifest.subjectType)
  };

  return [
    {
      ...base,
      kind: 'photoshop-handoff-json',
      target: 'photoshop',
      role: 'photoshop-layer-stack-guide',
      filenameSuffix: 'photoshop-handoff.json',
      importExpectation: 'Open PSD and verify plus-prefixed layer stack, opacity, blend modes, and masks.',
      layers
    },
    {
      ...base,
      kind: 'character-animator-handoff-json',
      target: 'character-animator',
      role: 'character-animator-rigging-guide',
      filenameSuffix: 'character-animator-handoff.json',
      importExpectation: 'Import PSD as artwork; phonemes remain downstream and mouth is a single unified layer.',
      requiredLayerRules: ['plus-prefixed-layer-names', 'single-unified-mouth-layer', 'separate-left-right-eyes'],
      layers
    },
    {
      ...base,
      kind: 'after-effects-handoff-json',
      target: 'after-effects',
      role: 'after-effects-layer-stack-guide',
      filenameSuffix: 'after-effects-handoff.json',
      importExpectation: 'Import PSD as composition while preserving layer sizes, order, opacity, and blend modes.',
      layers
    },
    {
      ...base,
      kind: 'illustrator-handoff-json',
      target: 'illustrator',
      role: 'illustrator-layer-reference-guide',
      filenameSuffix: 'illustrator-handoff.json',
      importExpectation: 'Use PSD layer names and ordering as raster layer reference for Illustrator cleanup.',
      layers
    }
  ];
}

/**
 * Builds a neutral layer-stack map for non-Adobe importers and asset pipelines.
 */
export function createPackageInterchangeLayerStack({ manifest, primaryArtifact, readinessStatus = 'unknown', width = 0, height = 0 }) {
  const manifestIssues = Array.isArray(manifest?.issues) ? manifest.issues : [];
  const summary = createManifestSummary(manifest?.layers, manifestIssues, manifest?.summary);
  return {
    version: 1,
    preparationOnly: true,
    primaryArtifact,
    coordinateSystem: 'top-left-pixels',
    layerOrder: 'back-to-front-stack-index',
    readiness: readinessStatus,
    source: {
      width,
      height
    },
    issueCount: summary.issueCount,
    manifestIssues,
    layers: manifest.layers.map((layer) => ({
      id: layer.id,
      name: layer.adobeName,
      sourceName: layer.sourceName,
      category: layer.category,
      stackIndex: layer.stackIndex,
      opacity: layer.opacity,
      blendMode: layer.blendMode,
      bounds: layer.mask?.bounds || null,
      depth: layer.depth || null,
      fill: layer.fill || null,
      confidence: layer.confidence,
      status: layer.status,
      warnings: layer.warnings,
      operatorNote: layer.operatorNote || ''
    }))
  };
}

/**
 * Builds a neutral raster asset map for importers that cannot read PSD layers.
 *
 * The raw alpha masks are not an animation format; they are preparation
 * sidecars that let downstream compositing or asset-pipeline tools reconstruct
 * the same layer bounds, order, opacity, and mask relationship as the PSD.
 */
export function createPackageRasterAssetManifest({ manifest, stem, primaryArtifact, readinessStatus = 'unknown', width = 0, height = 0 }) {
  const manifestIssues = Array.isArray(manifest?.issues) ? manifest.issues : [];
  const summary = createManifestSummary(manifest?.layers, manifestIssues, manifest?.summary);
  return {
    version: 1,
    preparationOnly: true,
    primaryArtifact,
    coordinateSystem: 'top-left-pixels',
    rasterEncoding: 'alpha-8-raw',
    layerOrder: 'back-to-front-stack-index',
    readiness: readinessStatus,
    source: {
      width,
      height
    },
    issueCount: summary.issueCount,
    manifestIssues,
    assets: manifest.layers.map((layer, index) => {
      const bounds = layer.mask?.bounds || {
        left: 0,
        top: 0,
        width: Math.max(1, Number(width) || 1),
        height: Math.max(1, Number(height) || 1)
      };

      return {
        id: layer.id,
        name: layer.adobeName,
        sourceName: layer.sourceName,
        category: layer.category,
        stackIndex: layer.stackIndex,
        opacity: layer.opacity,
        blendMode: layer.blendMode,
        bounds,
        mask: {
          filename: createLayerMaskAssetFilename({ stem, layer, index }),
          encoding: 'alpha-8-raw',
          width: Math.max(1, Math.round(Number(bounds.width) || 1)),
          height: Math.max(1, Math.round(Number(bounds.height) || 1))
        },
        fill: layer.fill || null,
        depth: layer.depth || null,
        confidence: layer.confidence,
        status: layer.status,
        operatorNote: layer.operatorNote || ''
      };
    })
  };
}

/**
 * Builds a review report for image-understanding and cutout-repair evidence.
 *
 * The report keeps background removal, segmentation, depth, and fill evidence
 * visible in export packages without turning the package into an animation
 * format or duplicating the PSD layer payload.
 */
export function createPackageImagePreparationReport({ image = null, manifest, processingPlan = null, readinessReport = null, visualQualityReport = null } = {}) {
  const layers = Array.isArray(manifest?.layers) ? manifest.layers : [];
  const manifestIssues = Array.isArray(manifest?.issues) ? manifest.issues : [];
  const manifestSummary = createManifestSummary(layers, manifestIssues, manifest?.summary);
  const adapterChecks = Array.isArray(readinessReport?.adapterChecks) ? readinessReport.adapterChecks : [];
  const maskChecks = Array.isArray(readinessReport?.maskChecks) ? readinessReport.maskChecks : [];
  const depthChecks = Array.isArray(readinessReport?.depthChecks) ? readinessReport.depthChecks : [];
  const fillChecks = Array.isArray(readinessReport?.fillChecks) ? readinessReport.fillChecks : [];
  const source = createSourceEvidence(image);

  return {
    version: 1,
    preparationOnly: true,
    purpose: 'image-understanding-and-cutout-repair-evidence',
    subjectType: manifest?.subjectType || 'character',
    source,
    runtime: readinessReport?.runtime || processingPlan?.runtime || { mode: 'local-deterministic', status: 'unknown' },
    adapters: {
      background: createAdapterEvidence(processingPlan?.background, adapterChecks, 'background-removal'),
      segmentation: createAdapterEvidence(processingPlan?.segmentation, adapterChecks, 'semantic-layer-segmentation'),
      depth: createAdapterEvidence(processingPlan?.depth, adapterChecks, 'depth-ordering'),
      fill: createAdapterEvidence(processingPlan?.fill, adapterChecks, 'cutout-gap-fill')
    },
    summary: {
      layerCount: layers.length,
      acceptedMaskCount: maskChecks.filter((check) => check.ok).length,
      acceptedDepthCount: depthChecks.filter((check) => check.ok).length,
      acceptedFillCount: fillChecks.filter((check) => check.ok).length,
      previewReady: Boolean(visualQualityReport?.previewReady),
      fillRepairReady: Boolean(visualQualityReport?.fillRepairReady),
      invalidFillCount: Number(visualQualityReport?.summary?.invalidFillCount || 0),
      issueCount: manifestSummary.issueCount,
      backgroundRemoved: processingPlan?.background?.removed === true,
      sourceAccepted: source.accepted
    },
    manifestIssues,
    layers: layers.map((layer) => ({
      id: layer.id,
      name: layer.adobeName,
      sourceName: layer.sourceName,
      stackIndex: layer.stackIndex,
      mask: createLayerEvidence(layer.mask, maskChecks, layer.id, layer.adobeName),
      depth: createLayerEvidence(layer.depth, depthChecks, layer.id, layer.adobeName),
      fill: createLayerEvidence(layer.fill, fillChecks, layer.id, layer.adobeName)
    }))
  };
}

/**
 * Builds a plain-text source evidence companion shared by API and browser packages.
 *
 * The text artifact is intentionally redundant with the JSON report so asset
 * managers can inspect the source fingerprint and acceptance result without a
 * parser when handing files to Adobe production folders.
 */
export function createPackageSourceMetadata(image) {
  const source = createPackageSourceFacts(image);

  return [
    `filename=${source.filename}`,
    `extension=${source.extension}`,
    `mimeType=${source.mimeType}`,
    `supportedMimeType=${source.supportedMimeType}`,
    `sizeBytes=${source.sizeBytes}`,
    `maxSizeBytes=${PRODUCT_SCOPE.limits.maxImageSizeBytes}`,
    `width=${source.width}`,
    `height=${source.height}`,
    `maxDimension=${PRODUCT_SCOPE.limits.maxDimension}`,
    `sourceAccepted=${source.accepted}`,
    `uploadId=${source.uploadId}`,
    `dataSha256=${source.dataSha256}`
  ].join('\n');
}

function createSourceEvidence(image) {
  const source = createPackageSourceFacts(image);

  return {
    filename: source.filename,
    extension: source.extension,
    mimeType: source.mimeType,
    supportedMimeType: source.supportedMimeType,
    supportedMimeTypes: PRODUCT_SCOPE.limits.supportedMimeTypes,
    sizeBytes: source.sizeAccepted ? source.sizeBytes : 0,
    maxSizeBytes: PRODUCT_SCOPE.limits.maxImageSizeBytes,
    dimensions: {
      width: source.dimensionsAccepted ? source.width : 0,
      height: source.dimensionsAccepted ? source.height : 0,
      maxDimension: PRODUCT_SCOPE.limits.maxDimension
    },
    uploadReference: source.uploadId !== 'none'
      ? {
          uploadId: source.uploadId,
          dataSha256: source.dataSha256 === 'none' ? null : source.dataSha256
        }
      : null,
    accepted: source.accepted
  };
}

function createPackageSourceFacts(image) {
  const safeImage = image && typeof image === 'object' ? image : {};
  const filename = sanitizeSourceFilename(normalizeSourceMetadataValue(safeImage.filename || 'unknown'), { fallback: 'unknown' });
  const mimeType = normalizeRasterMimeType(normalizeSourceMetadataValue(safeImage.mimeType || 'unknown'));
  const width = Number.isFinite(Number(safeImage.width)) ? Number(safeImage.width) : 0;
  const height = Number.isFinite(Number(safeImage.height)) ? Number(safeImage.height) : 0;
  const sizeBytes = Number.isFinite(Number(safeImage.sizeBytes)) ? Number(safeImage.sizeBytes) : 0;
  const extension = resolveRasterExtensionFromFilename(filename);
  const supportedMimeType = isSupportedRasterMimeType(mimeType);
  const dimensionsAccepted =
    width > 0 &&
    height > 0 &&
    width <= PRODUCT_SCOPE.limits.maxDimension &&
    height <= PRODUCT_SCOPE.limits.maxDimension;
  const sizeAccepted = sizeBytes > 0 && sizeBytes <= PRODUCT_SCOPE.limits.maxImageSizeBytes;

  return {
    filename,
    extension,
    mimeType,
    width,
    height,
    sizeBytes,
    supportedMimeType,
    dimensionsAccepted,
    sizeAccepted,
    accepted: supportedMimeType && dimensionsAccepted && sizeAccepted,
    uploadId: normalizeSourceMetadataValue(safeImage.uploadId || 'none'),
    dataSha256: normalizeSourceMetadataValue(safeImage.dataSha256 || 'none')
  };
}

/**
 * Creates a stable archive path for a layer alpha-mask sidecar file.
 */
export function createLayerMaskAssetFilename({ stem, layer, index }) {
  const safeStem = sanitizeAssetSegment(stem || 'prepared-artwork');
  const layerName = sanitizeAssetSegment(String(layer?.adobeName || layer?.sourceName || `layer-${index + 1}`).replace(/^\+/, ''));
  return `assets/${safeStem}-${String(index + 1).padStart(3, '0')}-${layerName}.alpha8`;
}

function createAdapterEvidence(source, checks, role) {
  const check = checks.find((entry) => entry.role === role);

  return {
    adapter: source?.adapter || check?.adapter || null,
    ok: check?.ok === true,
    runtimeValidation: source?.runtimeValidation || check?.runtimeValidation || 'not-runtime-validated',
    evidence: source || null
  };
}

function createLayerEvidence(source, checks, layerId, layerName) {
  const check = checks.find((entry) => entry.layerId === layerId || entry.layerName === layerName);

  return {
    ok: check?.ok === true,
    runtimeValidation: source?.runtimeValidation || check?.runtimeValidation || 'not-runtime-validated',
    adapter: source?.adapter || check?.adapter || null,
    bounds: source?.bounds || null,
    evidence: source || null
  };
}

function sanitizeAssetSegment(value) {
  const sanitized = String(value)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return sanitized || 'asset';
}

function normalizeSourceMetadataValue(value) {
  return String(value).replace(/[\r\n=]+/g, ' ').trim() || 'unknown';
}

function createPreparationContract(subjectType = 'character') {
  return {
    subjectType,
    maxLayerLimit: getLayerLimitForSubject(subjectType),
    purpose: 'image-to-layered-psd-preparation',
    namingRule: 'plus-prefixed-adobe-safe-layer-names',
    layerOrder: 'back-to-front-stack-index',
    mouthLayerRule: 'single-unified-mouth-layer',
    processingAdapters: {
      background: IMAGE_MODEL_ADAPTER_NAMES.background,
      segmentation: IMAGE_MODEL_ADAPTER_NAMES.segmentation,
      depth: IMAGE_MODEL_ADAPTER_NAMES.depth,
      fill: IMAGE_MODEL_ADAPTER_NAMES.fill
    }
  };
}
