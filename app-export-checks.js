import {
  formatFillRepairEvidence,
  formatManifestIssueEvidence,
  formatRuntimeEvidence,
  formatVisualPreviewEvidence,
  hasPackageableExportManifest
} from './app-export-view-state.js';
import { countPreparationManifestLayers } from './app-preparation-state.js';

export function createExportCheckItems({ manifest, exportContract = null, readiness = null, maxLayerCount = 15 } = {}) {
  if (!hasPackageableExportManifest(manifest)) {
    return ['Layer count: unavailable until Process Image runs.'];
  }

  const layerCount = countPreparationManifestLayers(manifest);
  const readinessNotes = readiness?.notes?.length
    ? readiness.notes.map((note) => `Readiness: ${note}`)
    : ['Readiness: Process Image has not returned model-runtime evidence yet.'];
  const manifestIssueNotes = Array.isArray(manifest.issues) && manifest.issues.length > 0
    ? manifest.issues.map(formatManifestIssueEvidence)
    : ['Layer issues: none in the reviewed manifest.'];

  return [
    `Layer count: ${layerCount} of ${maxLayerCount} allowed.`,
    'Mouth rule: single unified layer.',
    'Names: Adobe-safe plus prefix.',
    'Stack order: reviewed and deterministic.',
    'Compatibility: Photoshop, After Effects, Character Animator, Illustrator.',
    `PSD parser: ${exportContract?.binary?.compatibility?.ok ? 'Adobe handoff checks passed.' : 'Compatibility evidence needs refresh.'}`,
    `Runtime evidence: ${formatRuntimeEvidence(readiness)}.`,
    `Visual preview: ${formatVisualPreviewEvidence(readiness)}.`,
    `Cutout fill repair: ${formatFillRepairEvidence(readiness)}.`,
    'Companion formats: layer manifest, tool manifest, interchange layer stack, Adobe handoff, readiness, visual quality, image preparation, validation, and source metadata.',
    ...manifestIssueNotes,
    ...readinessNotes
  ];
}
