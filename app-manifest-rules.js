export { createMergedLayer } from './app-manifest-merge.js';

import { validateLayerCompleteness, validateLayerRules } from '../../../packages/core/src/layer-rules.js';
import {
  clearManualDeleteIssues,
  createManualLayerNameIssues,
  preserveManualIssues
} from './app-manifest-issues.js';
import { createPreparationManifestSummary } from './app-preparation-state.js';

export function persistEditedManifest(manifest, persistManifest, renderPreview) {
  const nextManifest = recalculateManifestSummary(manifest);
  persistManifest(nextManifest);
  renderPreview?.(nextManifest);
  return nextManifest;
}

export function applyReprocessResult(analysis, { persistManifest, persistPreparationResult, refreshEditor }) {
  persistPreparationResult(analysis);
  if (!analysis?.ok || !analysis?.manifest) {
    return false;
  }

  persistManifest(recalculateManifestSummary(analysis.manifest));
  refreshEditor();
  return true;
}

export function applyOperatorNoteChange(layer, value) {
  const note = String(value || '').trim().slice(0, 240);
  const warnings = Array.isArray(layer.warnings) ? layer.warnings : [];
  const nonNoteWarnings = warnings.filter((warning) => warning?.code !== 'operator_note_review');

  layer.operatorNote = note;
  layer.warnings = note
    ? [
        ...nonNoteWarnings,
        {
          code: 'operator_note_review',
          message: 'Operator correction note requires review before PSD export.'
        }
      ]
    : nonNoteWarnings;
  layer.status = layer.warnings.length > 0 ? 'needs-review' : 'ready';

  return layer;
}

export function applyDeleteLayerSelection(manifest, selectedIds) {
  const ids = new Set(Array.isArray(selectedIds) ? selectedIds.filter(Boolean) : []);
  if (ids.size === 0) {
    return {
      reason: 'no-selection',
      manifest
    };
  }

  const nextLayers = manifest.layers.filter((layer) => !ids.has(layer.id));
  manifest.issues = clearManualDeleteIssues(manifest.issues);

  if (nextLayers.length === 0) {
    manifest.issues = [
      ...(Array.isArray(manifest.issues) ? manifest.issues : []),
      {
        code: 'delete_all_layers_blocked',
        message: 'At least one reviewed layer must remain before PSD export.'
      }
    ];

    return {
      reason: 'would-delete-all',
      manifest: recalculateManifestSummary(manifest)
    };
  }

  manifest.layers = nextLayers;
  return {
    reason: 'deleted',
    manifest: restackManifest(manifest)
  };
}

export function recalculateManifestSummary(manifest) {
  const ruleLayers = createReviewedRuleLayers(manifest.layers);
  const issues = [
    ...validateLayerRules(ruleLayers, manifest.subjectType),
    ...validateLayerCompleteness(ruleLayers, manifest.subjectType),
    ...createManualLayerNameIssues(manifest.layers),
    ...preserveManualIssues(manifest.issues)
  ];

  manifest.issues = issues;
  manifest.summary = createPreparationManifestSummary(manifest.layers, issues);

  return manifest;
}

function createReviewedRuleLayers(layers) {
  return (Array.isArray(layers) ? layers : []).map((layer) => ({
    ...layer,
    name: layer?.adobeName || layer?.name
  }));
}

export function restackManifest(manifest) {
  manifest.layers = manifest.layers.map((layer, index) => ({
    ...layer,
    stackIndex: index
  }));

  return recalculateManifestSummary(manifest);
}
