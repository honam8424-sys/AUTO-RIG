import { sanitizeClientFilename } from './app-layer-utils.js';
import {
  countPreparationManifestIssues,
  countPreparationManifestLayers,
  hasPackageablePreparationManifest,
  isProductionReadyPreparationManifest
} from './app-preparation-state.js';

export function createExportPackageContentItems({ source = null, manifest = null, exportContract = null, readiness = null } = {}) {
  if (!source || !hasPackageableExportManifest(manifest)) {
    return [
      {
        title: 'Package evidence',
        detail: 'Process Image must create a reviewed layer manifest before delivery files are ready.',
        tone: 'warn',
        label: 'Pending'
      }
    ];
  }

  const issueCount = countExportManifestIssues(manifest);
  const psdReady = exportContract?.binary?.compatibility?.ok === true;
  const reviewTone = issueCount > 0 ? 'warn' : 'good';
  const reviewLabel = issueCount > 0 ? 'Review' : 'Ready';
  const readinessReady = isProductionReadyPreparationManifest(manifest, readiness);
  const layerCount = countPreparationManifestLayers(manifest);
  const stem = sanitizeClientFilename(source.filename || 'prepared-artwork');

  return [
    {
      title: `${stem}.psd`,
      detail: psdReady ? 'Layered PSD parser evidence is available.' : 'PSD compatibility evidence needs refresh before production handoff.',
      tone: psdReady ? 'good' : 'warn',
      label: psdReady ? 'Ready' : 'Review'
    },
    {
      title: 'layer-manifest.json',
      detail: `${layerCount} layers with ${issueCount} open issue${issueCount === 1 ? '' : 's'}.`,
      tone: reviewTone,
      label: reviewLabel
    },
    {
      title: 'interchange-layer-stack.json',
      detail: 'The interchange layer stack follows the reviewed PSD layer order.',
      tone: reviewTone,
      label: reviewLabel
    },
    {
      title: 'character-animator-handoff.json',
      detail: 'Adobe handoff metadata keeps mouth, eye, and layer naming rules visible.',
      tone: reviewTone,
      label: reviewLabel
    },
    {
      title: 'readiness-report.json',
      detail: readinessReady ? 'Runtime, preview, fill, and PSD evidence are production-ready.' : 'Runtime, visual, or reviewed layer evidence still requires review.',
      tone: readinessReady ? 'good' : 'warn',
      label: readinessReady ? 'Ready' : 'Review'
    },
    {
      title: 'image-preparation-report.json',
      detail: 'Background removal, segmentation, depth, fill, visual quality, and adapter evidence travel with the package.',
      tone: reviewTone,
      label: reviewLabel
    },
    {
      title: 'source-metadata.txt',
      detail: 'Sanitized source filename, dimensions, MIME type, and size are included.',
      tone: 'info',
      label: 'Included'
    }
  ];
}

export function hasPackageableExportManifest(manifest) {
  return hasPackageablePreparationManifest(manifest);
}

export function countExportManifestIssues(manifest) {
  return countPreparationManifestIssues(manifest);
}

export function formatRuntimeEvidence(readiness) {
  if (readiness?.realRuntimeEvidence) {
    return 'real-runtime verified';
  }

  if (readiness?.runtime?.evidence === 'fixture-runtime') {
    return 'fixture-runtime review only';
  }

  if (readiness?.modelRuntimeApplied) {
    return 'runtime applied but not production evidence';
  }

  return 'model-runtime required';
}

export function formatVisualPreviewEvidence(readiness) {
  const visualQuality = readiness?.visualQuality;
  if (visualQuality?.previewReady) {
    return visualQuality.status || 'preview-ready';
  }

  return visualQuality?.status || 'preview evidence required';
}

export function formatFillRepairEvidence(readiness) {
  const visualQuality = readiness?.visualQuality;
  if (visualQuality?.fillRepairReady) {
    return 'fill regions ready';
  }

  const invalidFillCount = Number(visualQuality?.summary?.invalidFillCount || 0);
  if (invalidFillCount > 0) {
    return `${invalidFillCount} layer fill regions need review`;
  }

  return 'fill repair evidence required';
}

export function formatManifestIssueEvidence(issue) {
  const code = String(issue?.code || 'review_required');

  if (code === 'missing_required_articulated_layers') {
    const missingLayers = Array.isArray(issue?.missingLayers) ? issue.missingLayers.join(', ') : 'required layers';
    return `Layer issue: missing required articulated layers (${missingLayers}).`;
  }

  if (code === 'duplicate_adobe_layer_names') {
    const duplicateNames = Array.isArray(issue?.duplicateNames) ? issue.duplicateNames.join(', ') : 'duplicate names';
    return `Layer issue: duplicate Adobe layer names (${duplicateNames}).`;
  }

  if (code === 'multiple_mouth_layers') {
    return 'Layer issue: use one unified mouth layer; phonemes belong in Adobe tools later.';
  }

  if (code === 'too_many_layers') {
    return `Layer issue: layer count exceeds the ${issue?.maxLayers || 'configured'} layer preparation limit.`;
  }

  return `Layer issue: ${issue?.message || code}.`;
}
