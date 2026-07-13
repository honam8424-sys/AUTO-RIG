const productionReviewCompatibility = ['production-review', 'adobe-handoff-review'];
const rasterLayerCompatibility = ['raster-layer-import', '2d-compositing-tools', 'asset-pipeline-review'];

export function createClientPackageSidecarEntries({
  stem,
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
}) {
  return [
    createSidecar(`${stem}.layer-manifest.json`, 'layer-manifest-json', manifest.targets, 'adobe-layer-map', manifest),
    createSidecar(`${stem}.tool-manifest.json`, 'tool-manifest-json', manifest.targets, 'adobe-import-guide', toolManifest),
    createSidecar(
      `${stem}.interchange-layer-stack.json`,
      'interchange-layer-stack-json',
      rasterLayerCompatibility,
      'cross-tool-layer-stack-map',
      interchangeLayerStack
    ),
    createSidecar(
      `${stem}.raster-layer-assets.json`,
      'raster-layer-assets-manifest-json',
      rasterLayerCompatibility,
      'cross-tool-alpha-mask-asset-map',
      rasterAssetManifest
    ),
    ...adobeTargetManifests.map((targetManifest) =>
      createSidecar(
        `${stem}.${targetManifest.filenameSuffix}`,
        targetManifest.kind,
        [targetManifest.target],
        targetManifest.role,
        targetManifest
      )
    ),
    createSidecar(
      `${stem}.validation-report.json`,
      'validation-report-json',
      productionReviewCompatibility,
      'readiness-evidence',
      validationReport
    ),
    createSidecar(
      `${stem}.psd-compatibility-report.json`,
      'psd-compatibility-report-json',
      productionReviewCompatibility,
      'parser-based-adobe-handoff-evidence',
      psdCompatibilityReport
    ),
    createSidecar(
      `${stem}.readiness-report.json`,
      'readiness-report-json',
      productionReviewCompatibility,
      'model-runtime-readiness-evidence',
      readiness
    ),
    createSidecar(
      `${stem}.visual-quality-report.json`,
      'visual-quality-report-json',
      productionReviewCompatibility,
      'layer-mask-visual-quality-evidence',
      visualQuality
    ),
    createSidecar(
      `${stem}.image-preparation-report.json`,
      'image-preparation-report-json',
      productionReviewCompatibility,
      'background-segmentation-depth-fill-evidence',
      imagePreparationReport
    ),
    createSidecar(
      `${stem}.source-metadata.txt`,
      'source-metadata-txt',
      ['production-review', 'asset-management'],
      'sanitized-source-facts',
      sourceMetadata,
      'text/plain'
    )
  ];
}

export function serializePackageContent(content, mimeType) {
  return mimeType === 'application/json' ? JSON.stringify(content, null, 2) : content;
}

function createSidecar(filename, kind, compatibility, role, content, mimeType = 'application/json') {
  return {
    kind,
    filename,
    mimeType,
    compatibility,
    role,
    content
  };
}
