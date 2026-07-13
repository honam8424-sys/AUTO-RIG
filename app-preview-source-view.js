import { setText } from './app-dom-utils.js';
import { applyPreviewReadinessState, createPreviewReadinessState } from './app-preview-readiness.js';

export function initPreviewSourceSummary({ root = globalThis.document, readSource } = {}) {
  const summary = root.querySelector('[data-preview-summary]');
  if (!summary) {
    return;
  }

  const source = readSource?.();
  if (!source) {
    applyPreviewReadinessState(root, createPreviewReadinessState());
    return;
  }

  summary.textContent = `${source.filename} passed ${source.subjectType || 'character'} intake validation at ${source.width} x ${source.height}px. Review generated layer names, stack order, confidence, and warnings before PSD export.`;
  setText(
    '[data-preview-source-copy]',
    `Preview separated regions for ${source.filename} on a checkerboard canvas.`,
    root
  );

  applyPreviewReadinessState(root, createPreviewReadinessState({ source }));
}
