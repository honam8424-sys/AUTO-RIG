import { createPreviewSource, orderPreviewLayers, previewBounds } from './app-preview-bounds.js';

export { createPreviewSource, orderPreviewLayers, previewBounds } from './app-preview-bounds.js';

export function renderPreviewArtboard(manifest, source, { root = globalThis.document, documentRef = root?.ownerDocument || globalThis.document } = {}) {
  const artboard = root?.querySelector?.('[data-preview-artboard]');
  const rail = root?.querySelector?.('[data-layer-rail]');
  if (!artboard) {
    return;
  }

  if (!manifest?.layers) {
    artboard.replaceChildren();
    renderLayerRail(rail, [], documentRef);
    return;
  }

  const previewLayers = orderPreviewLayers(manifest.layers);
  const previewSource = createPreviewSource(previewLayers, source);
  renderLayerRail(rail, previewLayers, documentRef);
  artboard.replaceChildren(
    createSourcePane(previewSource, documentRef),
    createLayerPane(previewLayers, previewSource, documentRef)
  );
}

function renderLayerRail(rail, layers, documentRef) {
  if (!rail) {
    return;
  }

  const categories = [...new Set(layers.map((layer) => layer.category).filter(Boolean))].slice(0, 8);
  rail.replaceChildren(
    ...categories.map((category, index) => {
      const chip = documentRef.createElement('span');
      chip.className = index === 0 ? 'rail-chip active' : 'rail-chip';
      chip.textContent = category;
      return chip;
    })
  );
}

function createSourcePane(source, documentRef) {
  const sourcePane = documentRef.createElement('div');
  sourcePane.className = 'source-preview-pane';
  if (source?.previewDataUrl) {
    const image = documentRef.createElement('img');
    image.src = source.previewDataUrl;
    image.alt = `${source.filename} original artwork`;
    sourcePane.append(image);
  } else {
    const fallback = documentRef.createElement('span');
    fallback.textContent = source?.filename || 'Original artwork';
    sourcePane.append(fallback);
  }

  return sourcePane;
}

function createLayerPane(layers, source, documentRef) {
  const layerPane = documentRef.createElement('div');
  layerPane.className = 'separated-layer-stage';
  layerPane.setAttribute('aria-label', 'Separated layer mask preview');
  layers.forEach((layer, index) => {
    layerPane.append(createLayerPreviewNode(layer, previewBounds(layer, source, index, layers.length), index, documentRef));
  });

  return layerPane;
}

function createLayerPreviewNode(layer, bounds, index, documentRef) {
  const node = documentRef.createElement('div');
  node.className = `preview-layer-rect preview-layer-${layer.status === 'ready' ? 'ready' : 'review'}`;
  node.dataset.stackIndex = String(layer.stackIndex ?? index);
  node.dataset.layerStatus = layer.status || 'needs-review';
  node.style.left = `${bounds.left}%`;
  node.style.top = `${bounds.top}%`;
  node.style.width = `${bounds.width}%`;
  node.style.height = `${bounds.height}%`;
  node.style.opacity = String(Math.max(0.28, Math.min(0.86, Number(layer.mask?.coverageRatio || 0.42) + 0.22)));
  node.title = `${layer.adobeName} | stack ${node.dataset.stackIndex} | ${node.dataset.layerStatus}`;
  node.setAttribute('aria-label', `PSD layer ${index + 1}: ${layer.adobeName}, ${node.dataset.layerStatus}`);

  const label = documentRef.createElement('span');
  label.textContent = layer.adobeName;
  node.append(label);
  return node;
}
