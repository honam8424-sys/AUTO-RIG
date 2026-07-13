import {
  applyDeleteLayerSelection,
  applyReprocessResult,
  createMergedLayer,
  recalculateManifestSummary,
  restackManifest
} from './app-manifest-rules.js';

export function bindPreviewActions({
  root = globalThis.document,
  manifest,
  readSource,
  processSource,
  persistManifest,
  persistPreparationResult,
  refreshEditor
}) {
  const actions = getPreviewActionElements(root);
  const { editLabels, mergeLayers, deleteLayers, reprocess, manifestBody } = actions;

  syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
  manifestBody?.addEventListener('change', () => {
    syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
  });

  if (editLabels) {
    editLabels.onclick = () => {
      if (isActionButtonUnavailable(editLabels)) {
        syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
        return;
      }

      root.querySelector('.layer-name-input')?.focus();
    };
  }

  if (mergeLayers) {
    mergeLayers.onclick = () => {
      if (isActionButtonUnavailable(mergeLayers)) {
        syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
        return;
      }

      const selectedIds = selectedLayerIds(root);
      if (selectedIds.length < 2) {
        syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
        return;
      }

      const selected = manifest.layers.filter((layer) => selectedIds.includes(layer.id));
      if (selected.length < 2) {
        syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
        return;
      }

      const firstIndex = manifest.layers.findIndex((layer) => layer.id === selected[0].id);
      const mergedLayer = createMergedLayer(selected, firstIndex);

      manifest.layers = [
        ...manifest.layers.slice(0, firstIndex).filter((layer) => !selectedIds.includes(layer.id)),
        mergedLayer,
        ...manifest.layers.slice(firstIndex + 1).filter((layer) => !selectedIds.includes(layer.id))
      ];
      persistAndRefresh(restackManifest(manifest), persistManifest, refreshEditor);
    };
  }

  if (deleteLayers) {
    deleteLayers.onclick = () => {
      if (isActionButtonUnavailable(deleteLayers)) {
        syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
        return;
      }

      const result = applyDeleteLayerSelection(manifest, selectedLayerIds(root));
      if (result.reason === 'no-selection') {
        syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
        return;
      }

      persistManifest(result.manifest);
      refreshEditor();
    };
  }

  if (reprocess) {
    reprocess.onclick = async () => {
      if (isActionButtonUnavailable(reprocess)) {
        syncPreviewActionButtons({ root, ...actions, manifest, hasManifest: true, hasSource: Boolean(readSource?.()) });
        return;
      }

      const source = readSource();
      if (!source) {
        return;
      }

      const analysis = await processSource(source);
      applyReprocessResult(analysis, {
        persistManifest,
        persistPreparationResult,
        refreshEditor
      });
    };
  }
}

export function disablePreviewActions(root = globalThis.document) {
  syncPreviewActionButtons({
    root,
    ...getPreviewActionElements(root),
    hasManifest: false,
    hasSource: false
  });
}

export function selectedLayerIds(root = globalThis.document) {
  return Array.from(root?.querySelectorAll?.('[data-layer-manifest-body] input[type="checkbox"]:checked') || [])
    .map((checkbox) => checkbox.dataset.layerId)
    .filter(Boolean);
}

export function syncManualLayerActionButtons({ root = globalThis.document, manifest = null, mergeLayers, deleteLayers } = {}) {
  const selectedCount = countActionableSelectedLayers(root, manifest);
  setActionButtonState(mergeLayers, selectedCount >= 2);
  setActionButtonState(deleteLayers, selectedCount >= 1);
}

function countActionableSelectedLayers(root, manifest) {
  const selectedIds = selectedLayerIds(root);
  if (!Array.isArray(manifest?.layers)) {
    return selectedIds.length;
  }

  const validLayerIds = new Set(manifest.layers.map((layer) => layer.id).filter(Boolean));
  return selectedIds.filter((id) => validLayerIds.has(id)).length;
}

function syncPreviewActionButtons({
  root = globalThis.document,
  editLabels,
  mergeLayers,
  deleteLayers,
  reprocess,
  manifest,
  hasManifest,
  hasSource
} = {}) {
  setActionButtonState(editLabels, Boolean(hasManifest && root?.querySelector?.('.layer-name-input')));
  syncManualLayerActionButtons({ root, manifest, mergeLayers, deleteLayers });
  if (!hasManifest) {
    setActionButtonState(mergeLayers, false);
    setActionButtonState(deleteLayers, false);
  }
  setActionButtonState(reprocess, Boolean(hasSource));
}

function persistAndRefresh(manifest, persistManifest, refreshEditor) {
  persistManifest(recalculateManifestSummary(manifest));
  refreshEditor();
}

function getPreviewActionElements(root) {
  return {
    editLabels: root?.querySelector?.('[data-edit-labels]') || null,
    mergeLayers: root?.querySelector?.('[data-merge-layers]') || null,
    deleteLayers: root?.querySelector?.('[data-delete-layers]') || null,
    reprocess: root?.querySelector?.('[data-reprocess-trigger]') || null,
    manifestBody: root?.querySelector?.('[data-layer-manifest-body]') || null
  };
}

function setActionButtonState(button, enabled) {
  if (!button) {
    return;
  }

  button.disabled = !enabled;
  button.setAttribute('aria-disabled', String(!enabled));
}

function isActionButtonUnavailable(button) {
  return button?.disabled === true || button?.getAttribute?.('aria-disabled') === 'true';
}
