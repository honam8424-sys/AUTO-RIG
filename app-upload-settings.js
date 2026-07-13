import { normalizeArtworkSubjectType } from './app-api-client.js';
import { createRasterAcceptAttribute } from '../../../packages/types/src/scope.js';

export function createArtworkAcceptAttribute() {
  return createRasterAcceptAttribute();
}

export function readSubjectSettings(root = globalThis.document) {
  const subjectType = normalizeArtworkSubjectType(root.querySelector('[data-subject-type]')?.value);
  const text = String(root.querySelector('[data-text-source]')?.value || '').trim();

  return {
    subjectType,
    text: subjectType === 'text' ? text || 'TEXT' : undefined
  };
}
