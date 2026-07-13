import { createLayerAlphaPixels, createPsdBinary } from './psd-writer.js';
import { createPsdExportPlan, sanitizeFilename } from './psd-export.js';
import { createPreparationReadinessReport } from './readiness-report.js';
import { createVisualQualityReport } from './visual-quality-report.js';
import { createStoredZipArchive, inspectStoredZipArchive } from './zip-archive.js';
import {
  createPackageAdobeTargetManifests,
  createPackageImagePreparationReport,
  createPackageInterchangeLayerStack,
  createPackageRasterAssetManifest,
  createPackageSourceMetadata,
  createPackageToolManifest
} from './package-manifests.js';

const REVIEW_COMPATIBILITY = Object.freeze(['production-review', 'adobe-handoff-review']);

/**
 * Creates the complete preparation delivery package contract.
 *
 * PSD remains the primary production artifact. Companion JSON/TXT artifacts
 * expose the layer manifest, validation report, and sanitized source facts for
 * other design tools while keeping the package limited to preparation metadata.
 */
export function createPreparationExportPackage(request) {
  const psdPlan = createPsdExportPlan(request);
  if (!psdPlan.ok) {
    return {
      ok: false,
      package: null,
      issues: psdPlan.issues
    };
  }

  const projectId = request?.projectId || 'untitled_project';
  const stem = sanitizeFilename(projectId);
  const manifest = psdPlan.export.layerManifest;
  const sourceMetadata = createPackageSourceMetadata(request?.image);
  const psdCompatibilityReport = psdPlan.export.binary.compatibility;
  const readinessReport = createPackageReadinessReport({ request, psdPlan, manifest });
  const visualQualityReport = readinessReport.visualQuality || createVisualQualityReport({ image: request?.image, manifest });
  const imagePreparationReport = createPackageImagePreparationReport({
    image: request?.image,
    manifest,
    processingPlan: request?.processingPlan,
    readinessReport,
    visualQualityReport
  });
  const toolManifest = createPackageToolManifest({ manifest, supportedTargets: psdPlan.export.compatibility });
  const adobeTargetManifests = createPackageAdobeTargetManifests({
    manifest,
    primaryArtifact: psdPlan.export.filename,
    readinessStatus: readinessReport?.status || 'unknown'
  });
  const interchangeLayerStack = createPackageInterchangeLayerStack({
    manifest,
    primaryArtifact: psdPlan.export.filename,
    readinessStatus: readinessReport?.status || 'unknown',
    width: psdPlan.export.binary.width,
    height: psdPlan.export.binary.height
  });
  const rasterAssetManifest = createPackageRasterAssetManifest({
    manifest,
    stem,
    primaryArtifact: psdPlan.export.filename,
    readinessStatus: readinessReport?.status || 'unknown',
    width: psdPlan.export.binary.width,
    height: psdPlan.export.binary.height
  });
  const artifacts = createPackageArtifacts({
    stem,
    manifest,
    validationReport: psdPlan.export.validationReport,
    psdCompatibilityReport,
    readinessReport,
    visualQualityReport,
    imagePreparationReport,
    toolManifest,
    adobeTargetManifests,
    interchangeLayerStack,
    rasterAssetManifest,
    sourceMetadata
  });

  return {
    ok: true,
    package: {
      format: 'preparation-package',
      primaryArtifact: psdPlan.export.filename,
      formats: [
        {
          kind: 'psd',
          filename: psdPlan.export.filename,
          mimeType: 'image/vnd.adobe.photoshop',
          compatibility: psdPlan.export.compatibility,
          role: 'layered-adobe-artwork'
        },
        {
          kind: 'layer-manifest-json',
          filename: `${stem}.layer-manifest.json`,
          mimeType: 'application/json',
          compatibility: psdPlan.export.compatibility,
          role: 'adobe-layer-map',
          content: manifest
        },
        {
          kind: 'tool-manifest-json',
          filename: `${stem}.tool-manifest.json`,
          mimeType: 'application/json',
          compatibility: psdPlan.export.compatibility,
          role: 'adobe-import-guide',
          content: toolManifest
        },
        {
          kind: 'interchange-layer-stack-json',
          filename: `${stem}.interchange-layer-stack.json`,
          mimeType: 'application/json',
          compatibility: ['raster-layer-import', '2d-compositing-tools', 'asset-pipeline-review'],
          role: 'cross-tool-layer-stack-map',
          content: interchangeLayerStack
        },
        {
          kind: 'raster-layer-assets-manifest-json',
          filename: `${stem}.raster-layer-assets.json`,
          mimeType: 'application/json',
          compatibility: ['raster-layer-import', '2d-compositing-tools', 'asset-pipeline-review'],
          role: 'cross-tool-alpha-mask-asset-map',
          content: rasterAssetManifest
        },
        ...adobeTargetManifests.map((targetManifest) => ({
          kind: targetManifest.kind,
          filename: `${stem}.${targetManifest.filenameSuffix}`,
          mimeType: 'application/json',
          compatibility: [targetManifest.target],
          role: targetManifest.role,
          content: targetManifest
        })),
        {
          kind: 'validation-report-json',
          filename: `${stem}.validation-report.json`,
          mimeType: 'application/json',
          compatibility: REVIEW_COMPATIBILITY,
          role: 'readiness-evidence',
          content: psdPlan.export.validationReport
        },
        {
          kind: 'psd-compatibility-report-json',
          filename: `${stem}.psd-compatibility-report.json`,
          mimeType: 'application/json',
          compatibility: REVIEW_COMPATIBILITY,
          role: 'parser-based-adobe-handoff-evidence',
          content: psdCompatibilityReport
        },
        {
          kind: 'readiness-report-json',
          filename: `${stem}.readiness-report.json`,
          mimeType: 'application/json',
          compatibility: REVIEW_COMPATIBILITY,
          role: 'model-runtime-readiness-evidence',
          content: readinessReport
        },
        {
          kind: 'visual-quality-report-json',
          filename: `${stem}.visual-quality-report.json`,
          mimeType: 'application/json',
          compatibility: REVIEW_COMPATIBILITY,
          role: 'layer-mask-visual-quality-evidence',
          content: visualQualityReport
        },
        {
          kind: 'image-preparation-report-json',
          filename: `${stem}.image-preparation-report.json`,
          mimeType: 'application/json',
          compatibility: REVIEW_COMPATIBILITY,
          role: 'background-segmentation-depth-fill-evidence',
          content: imagePreparationReport
        },
        {
          kind: 'source-metadata-txt',
          filename: `${stem}.source-metadata.txt`,
          mimeType: 'text/plain',
          compatibility: ['production-review', 'asset-management'],
          role: 'sanitized-source-facts',
          content: sourceMetadata
        }
      ],
      psd: psdPlan.export,
      artifacts,
      psdCompatibilityReport,
      readinessReport,
      visualQualityReport,
      imagePreparationReport,
      toolManifest,
      adobeTargetManifests,
      interchangeLayerStack,
      rasterAssetManifest,
      sourceMetadata
    },
    issues: []
  };
}

/**
 * Creates a single ZIP delivery bundle for the preparation package.
 *
 * The archive stores the PSD binary plus companion JSON/TXT artifacts without
 * compression, keeping the implementation deterministic and dependency-free.
 */
export function createPreparationPackageArchive(request) {
  const result = createPreparationExportPackage(request);
  if (!result.ok) {
    return {
      ok: false,
      archive: null,
      issues: result.issues
    };
  }

  const psdBinary = createPsdBinary({
    width: result.package.psd.binary.width,
    height: result.package.psd.binary.height,
    layers: result.package.psd.layers
  });
  const stem = sanitizeFilename(request?.projectId || request?.image?.filename || 'prepared-artwork');
  const files = [
    {
      filename: result.package.primaryArtifact,
      content: psdBinary
    },
    ...result.package.artifacts.map((artifact) => ({
      filename: artifact.filename,
      content: Buffer.from(artifact.content || '', artifact.encoding || 'utf8')
    }))
  ];

  return {
    ok: true,
    archive: {
      filename: `${stem}.preparation-package.zip`,
      mimeType: 'application/zip',
      files: files.map((file) => file.filename),
      buffer: createStoredZipArchive(files)
    },
    package: result.package,
    issues: []
  };
}

/**
 * Creates one batch ZIP containing a complete preparation package ZIP per item.
 *
 * This keeps each processed artwork self-contained while allowing bounded batch
 * processing to produce one downloadable delivery artifact for operators.
 */
export function createPreparationBatchPackageArchive(request) {
  const items = Array.isArray(request?.items) ? request.items : [];
  if (items.length === 0) {
    return {
      ok: false,
      archive: null,
      packages: [],
      issues: [{ code: 'batch_items_required', message: 'At least one preparation package item is required.' }]
    };
  }

  const packages = items.map((item, index) => ({
    itemIndex: index,
    projectId: item?.projectId || item?.image?.filename || `item-${index + 1}`,
    ...createPreparationPackageArchive(item)
  }));
  const issues = packages.flatMap((item) => (item.issues || []).map((issue) => ({ ...issue, itemIndex: item.itemIndex })));
  if (issues.length > 0 || packages.some((item) => !item.ok)) {
    return {
      ok: false,
      archive: null,
      packages,
      issues
    };
  }

  const batchId = sanitizeFilename(request?.batchId || request?.projectId || 'prepared-artwork-batch');
  const files = packages.map((item) => ({
    filename: `${sanitizeFilename(item.projectId)}.preparation-package.zip`,
    content: item.archive.buffer
  }));

  return {
    ok: true,
    archive: {
      filename: `${batchId}.batch-preparation-packages.zip`,
      mimeType: 'application/zip',
      files: files.map((file) => file.filename),
      buffer: createStoredZipArchive(files)
    },
    packages: packages.map((item) => ({
      itemIndex: item.itemIndex,
      projectId: item.projectId,
      filename: item.archive.filename,
      files: item.archive.files,
      readiness: item.package.readinessReport?.status || 'unknown'
    })),
    issues: []
  };
}

/**
 * Inspects a preparation package ZIP archive without extracting it to disk.
 *
 * This validates the central directory entries used by the one-click delivery
 * bundle so tests and smoke checks can prove the archive is structurally
 * inspectable and contains the expected PSD plus companion evidence files.
 */
export function inspectPreparationPackageArchive(buffer) {
  return inspectStoredZipArchive(buffer);
}

function createPackageReadinessReport({ request, psdPlan, manifest }) {
  const computedReadiness = createPreparationReadinessReport({
    image: request?.image,
    processingPlan: request?.processingPlan,
    manifest,
    exportPlan: psdPlan
  });

  if (request?.readiness && typeof request.readiness === 'object' && !Array.isArray(request.readiness)) {
    return mergeSuppliedReadiness(computedReadiness, request.readiness);
  }

  return computedReadiness;
}

function mergeSuppliedReadiness(computedReadiness, suppliedReadiness) {
  const suppliedNotes = Array.isArray(suppliedReadiness.notes) ? suppliedReadiness.notes : [];
  const computedNotes = Array.isArray(computedReadiness.notes) ? computedReadiness.notes : [];

  return {
    ...computedReadiness,
    ...suppliedReadiness,
    productionReady: Boolean(suppliedReadiness.productionReady) && computedReadiness.productionReady === true,
    psdCompatibilityReady: suppliedReadiness.psdCompatibilityReady ?? computedReadiness.psdCompatibilityReady,
    exportReady: suppliedReadiness.exportReady ?? computedReadiness.exportReady,
    visualQuality: suppliedReadiness.visualQuality || computedReadiness.visualQuality,
    notes: Array.from(new Set([...suppliedNotes, ...computedNotes]))
  };
}

function createPackageArtifacts({
  stem,
  manifest,
  validationReport,
  psdCompatibilityReport,
  readinessReport,
  visualQualityReport,
  imagePreparationReport,
  toolManifest,
  adobeTargetManifests,
  interchangeLayerStack,
  rasterAssetManifest,
  sourceMetadata
}) {
  return [
    {
      kind: 'layer-manifest-json',
      filename: `${stem}.layer-manifest.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(manifest, null, 2)
    },
    {
      kind: 'tool-manifest-json',
      filename: `${stem}.tool-manifest.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(toolManifest, null, 2)
    },
    {
      kind: 'interchange-layer-stack-json',
      filename: `${stem}.interchange-layer-stack.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(interchangeLayerStack, null, 2)
    },
    {
      kind: 'raster-layer-assets-manifest-json',
      filename: `${stem}.raster-layer-assets.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(rasterAssetManifest, null, 2)
    },
    ...createLayerMaskArtifacts({ manifest, rasterAssetManifest }),
    ...adobeTargetManifests.map((targetManifest) => ({
      kind: targetManifest.kind,
      filename: `${stem}.${targetManifest.filenameSuffix}`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(targetManifest, null, 2)
    })),
    {
      kind: 'validation-report-json',
      filename: `${stem}.validation-report.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(validationReport, null, 2)
    },
    {
      kind: 'psd-compatibility-report-json',
      filename: `${stem}.psd-compatibility-report.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(psdCompatibilityReport, null, 2)
    },
    {
      kind: 'readiness-report-json',
      filename: `${stem}.readiness-report.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(readinessReport, null, 2)
    },
    {
      kind: 'visual-quality-report-json',
      filename: `${stem}.visual-quality-report.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(visualQualityReport, null, 2)
    },
    {
      kind: 'image-preparation-report-json',
      filename: `${stem}.image-preparation-report.json`,
      mimeType: 'application/json',
      encoding: 'utf8',
      content: JSON.stringify(imagePreparationReport, null, 2)
    },
    {
      kind: 'source-metadata-txt',
      filename: `${stem}.source-metadata.txt`,
      mimeType: 'text/plain',
      encoding: 'utf8',
      content: sourceMetadata
    }
  ];
}

function createLayerMaskArtifacts({ manifest, rasterAssetManifest }) {
  return rasterAssetManifest.assets.map((asset, index) => {
    const layer = manifest.layers[index] || {};
    const bounds = asset.bounds || {};
    const width = Math.max(1, Math.round(Number(bounds.width) || 1));
    const height = Math.max(1, Math.round(Number(bounds.height) || 1));

    return {
      kind: 'layer-alpha-mask-raw',
      filename: asset.mask.filename,
      mimeType: 'application/octet-stream',
      encoding: 'binary',
      content: createLayerAlphaPixels(layer, width, height, bounds)
    };
  });
}
