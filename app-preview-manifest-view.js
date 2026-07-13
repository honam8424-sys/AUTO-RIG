import { renderLayerManifestEditor } from './app-manifest-editor.js';
import { disablePreviewActions } from './app-manifest-actions.js';
import { renderPreviewArtboard } from './app-preview-artboard.js';
import { applyPreviewReadinessState, createPreviewReadinessState } from './app-preview-readiness.js';

export function initPreviewLayerManifest({
  root = globalThis.document,
  readLayerManifest,
  readSelectedSource,
  processArtworkSource,
  storeLayerManifest,
  storePreparationResult
} = {}) {
  const tableBody = root.querySelector?.('[data-layer-manifest-body]');
  if (!tableBody) {
    return;
  }

  const manifest = readLayerManifest?.();
  if (!manifest) {
    tableBody.replaceChildren();
    renderPreviewManifestState({ root, manifest: null, readSelectedSource });
    disablePreviewActions(root);
    return;
  }

  const renderPreview = (nextManifest) =>
    renderPreviewManifestState({
      root,
      manifest: nextManifest,
      readSelectedSource
    });

  renderLayerManifestEditor({
    root,
    tableBody,
    manifest,
    readSource: readSelectedSource,
    processSource: processArtworkSource,
    persistManifest: storeLayerManifest,
    persistPreparationResult: storePreparationResult,
    refreshEditor: () =>
      initPreviewLayerManifest({
        root,
        readLayerManifest,
        readSelectedSource,
        processArtworkSource,
        storeLayerManifest,
        storePreparationResult
      }),
    renderPreview
  });
  renderPreviewManifestState({ root, manifest, readSelectedSource });
}

export function renderPreviewManifestState({ root = globalThis.document, manifest, readSelectedSource } = {}) {
  const source = readSelectedSource?.();
  renderPreviewArtboard(manifest, source, { root });
  applyPreviewReadinessState(root, createPreviewReadinessState({ source, manifest }));
}
