import { getLayerLimitForSubject, sanitizeExportStem } from '../../../packages/types/src/scope.js';
import { normalizeLayerName } from '../../../packages/core/src/layer-rules.js';

export function normalizeAdobeName(value) {
  return normalizeLayerName(value);
}

export function maxLayerCountForSubject(subjectType) {
  return getLayerLimitForSubject(subjectType);
}

export function sanitizeClientFilename(value) {
  return sanitizeExportStem(value, { fallback: 'prepared-artwork' });
}

export function formatBytes(bytes) {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
