import { createClientLayerMaskArtifacts } from './app-export-mask-artifacts.js';
import {
  createClientPackageSidecarEntries,
  serializePackageContent
} from './app-export-sidecars.js';

export function createClientPackageArtifacts({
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
  const sidecars = createClientPackageSidecarEntries({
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
  });

  return [
    ...sidecars.map(({ filename, mimeType, content }) => ({
      filename,
      mimeType,
      content: serializePackageContent(content, mimeType)
    })),
    ...createClientLayerMaskArtifacts({ manifest, rasterAssetManifest })
  ];
}

export function createClientPackageFormats({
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
}) {
  const sidecars = createClientPackageSidecarEntries({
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
  });

  return [
    {
      kind: 'psd',
      filename: primaryArtifact,
      mimeType: 'image/vnd.adobe.photoshop',
      compatibility: manifest.targets,
      role: 'layered-adobe-artwork'
    },
    ...sidecars
  ];
}
