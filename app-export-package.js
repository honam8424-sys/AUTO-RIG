import { sanitizeClientFilename } from './app-layer-utils.js';
import { ADOBE_TARGETS } from '../../../packages/types/src/scope.js';
import {
  createPackageAdobeTargetManifests,
  createPackageImagePreparationReport,
  createPackageInterchangeLayerStack,
  createPackageRasterAssetManifest,
  createPackageSourceMetadata,
  createPackageToolManifest
} from '../../../packages/core/src/package-manifests.js';
import { validateLayerCompleteness, validateLayerRules } from '../../../packages/core/src/layer-rules.js';
import { normalizeClientPackageLayer } from './app-export-layers.js';
import { createClientPackageArtifacts, createClientPackageFormats } from './app-export-package-contents.js';
import { createClientPsdCompatibilityReport, createClientVisualQualityReport } from './app-export-quality.js';
import { createClientManifestSummary, createClientPackageValidationReport } from './app-export-readiness.js';

export function createClientPreparationPackage(request) {
  const stem = sanitizeClientFilename(request.projectId || request.image?.filename);
  const sourceLayers = Array.isArray(request.layers) ? request.layers : [];
  const layers = sourceLayers.map(normalizeClientPackageLayer);
  const subjectType = request.subjectType || 'character';
  const issues = [
    ...validateLayerRules(layers, subjectType),
    ...validateLayerCompleteness(layers, subjectType)
  ];
  const manifest = {
    version: 1,
    targets: ADOBE_TARGETS,
    subjectType,
    layers,
    summary: createClientManifestSummary(layers, issues),
    issues
  };
  const readiness = request.readiness || {
    status: 'model-runtime-required',
    productionReady: false,
    modelRuntimeApplied: false,
    notes: ['Client package fallback did not receive model-runtime readiness evidence.']
  };
  const visualQuality = readiness.visualQuality || createClientVisualQualityReport(request.image, manifest);
  const validationReport = createClientPackageValidationReport({
    request,
    manifest,
    layers,
    sourceLayers,
    issues,
    readiness,
    visualQuality
  });
  const psdCompatibilityReport = createClientPsdCompatibilityReport(request, manifest);
  const imagePreparationReport = createPackageImagePreparationReport({
    image: request.image,
    manifest,
    processingPlan: request.processingPlan,
    readinessReport: readiness,
    visualQualityReport: visualQuality
  });
  const toolManifest = createPackageToolManifest({ manifest });
  const adobeTargetManifests = createPackageAdobeTargetManifests({
    manifest,
    primaryArtifact: `${stem}.psd`,
    readinessStatus: readiness?.status || 'model-runtime-required'
  });
  const interchangeLayerStack = createPackageInterchangeLayerStack({
    manifest,
    primaryArtifact: `${stem}.psd`,
    readinessStatus: readiness?.status || 'model-runtime-required',
    width: request.image?.width || 0,
    height: request.image?.height || 0
  });
  const rasterAssetManifest = createPackageRasterAssetManifest({
    manifest,
    stem,
    primaryArtifact: `${stem}.psd`,
    readinessStatus: readiness?.status || 'model-runtime-required',
    width: request.image?.width || 0,
    height: request.image?.height || 0
  });

  const primaryArtifact = `${stem}.psd`;
  const sourceMetadata = createPackageSourceMetadata(request.image);
  const packageContents = {
    stem,
    primaryArtifact,
    manifest,
    toolManifest,
    interchangeLayerStack,
    rasterAssetManifest,
    adobeTargetManifests,
    validationReport,
    psdCompatibilityReport,
    readiness,
    visualQuality,
    imagePreparationReport,
    sourceMetadata
  };
  const artifacts = createClientPackageArtifacts(packageContents);

  return {
    format: 'preparation-package',
    primaryArtifact,
    formats: createClientPackageFormats(packageContents),
    artifacts,
    psdCompatibilityReport,
    readinessReport: readiness,
    visualQualityReport: visualQuality,
    imagePreparationReport,
    toolManifest,
    adobeTargetManifests,
    interchangeLayerStack,
    rasterAssetManifest,
    sourceMetadata
  };
}
