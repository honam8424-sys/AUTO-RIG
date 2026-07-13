import { setText } from './app-dom-utils.js';
import { formatBytes } from './app-layer-utils.js';

export function renderUploadPreview(source, imageUrl, { root = globalThis.document } = {}) {
  const preview = root.querySelector('[data-upload-preview]');
  const image = root.querySelector('[data-upload-preview-image]');

  if (!preview || !image) {
    return;
  }

  image.src = imageUrl || source.previewDataUrl || '';
  setText('[data-upload-file]', source.filename, root);
  setText('[data-upload-type]', source.mimeType, root);
  setText('[data-upload-size]', formatBytes(source.sizeBytes), root);
  setText('[data-upload-dimensions]', `${source.width} x ${source.height}px`, root);
  setText('[data-upload-subject]', source.subjectType || 'character', root);
  preview.hidden = false;
}

export function clearUploadPreview({ root = globalThis.document } = {}) {
  const preview = root.querySelector('[data-upload-preview]');
  const image = root.querySelector('[data-upload-preview-image]');

  if (preview) {
    preview.hidden = true;
  }

  if (image) {
    image.removeAttribute('src');
  }

  setText('[data-upload-file]', 'Not selected', root);
  setText('[data-upload-type]', '-', root);
  setText('[data-upload-size]', '-', root);
  setText('[data-upload-dimensions]', '-', root);
  setText('[data-upload-subject]', '-', root);
}
