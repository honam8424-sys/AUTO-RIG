import { normalizeAdobeName } from './app-layer-utils.js';
import { bindPreviewActions } from './app-manifest-actions.js';
import { createLayerRow } from './app-manifest-row.js';
import {
  applyOperatorNoteChange,
  persistEditedManifest
} from './app-manifest-rules.js';

export function renderLayerManifestEditor({
  root = globalThis.document,
  tableBody,
  manifest,
  readSource,
  processSource,
  persistManifest,
  persistPreparationResult,
  refreshEditor,
  renderPreview
}) {
  const documentRef = tableBody.ownerDocument || root?.ownerDocument || globalThis.document;
  tableBody.replaceChildren(...manifest.layers.map((layer) => createLayerRow(layer, { documentRef })));
  bindManifestEditing({ tableBody, manifest, persistManifest, renderPreview });
  bindPreviewActions({
    root,
    manifest,
    readSource,
    processSource,
    persistManifest,
    persistPreparationResult,
    refreshEditor
  });
}

function bindManifestEditing({ tableBody, manifest, persistManifest, renderPreview }) {
  tableBody.querySelectorAll('.layer-name-input').forEach((input) => {
    input.addEventListener('input', () => {
      updateLayerNameFromInput(input, manifest, persistManifest, renderPreview, { normalizeInput: false });
    });

    input.addEventListener('change', () => {
      updateLayerNameFromInput(input, manifest, persistManifest, renderPreview, { normalizeInput: true });
    });
  });

  tableBody.querySelectorAll('.layer-note-input').forEach((input) => {
    input.addEventListener('change', () => {
      const layer = manifest.layers.find((item) => item.id === input.dataset.layerId);
      if (!layer) {
        return;
      }

      applyOperatorNoteChange(layer, input.value);
      input.value = layer.operatorNote;
      persistEditedManifest(manifest, persistManifest, renderPreview);
    });
  });
}

function updateLayerNameFromInput(input, manifest, persistManifest, renderPreview, { normalizeInput }) {
  const layer = manifest.layers.find((item) => item.id === input.dataset.layerId);
  if (!layer) {
    return;
  }

  layer.adobeName = normalizeAdobeName(input.value);
  layer.name = layer.adobeName;
  if (normalizeInput) {
    input.value = layer.adobeName;
  }

  persistEditedManifest(manifest, persistManifest, renderPreview);
}
