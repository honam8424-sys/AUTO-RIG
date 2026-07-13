export const sourceSessionKey = 'ai-layer-studio:selected-source';
export const manifestSessionKey = 'ai-layer-studio:layer-manifest';
export const exportSessionKey = 'ai-layer-studio:psd-export';
export const readinessSessionKey = 'ai-layer-studio:preparation-readiness';
export const batchSessionKey = 'ai-layer-studio:batch-results';

export function storeSelectedSource(source) {
  const storedSource = stripPreviewDataUrls(source);
  clearPreparationEvidence();
  try {
    writeSessionJson(sourceSessionKey, storedSource);
  } catch {
    writeSessionJson(sourceSessionKey, {
      ...storedSource,
      imageDataUrl: '',
      previewDataUrl: ''
    });
  }
}

export function readSelectedSource() {
  return readSessionJson(sourceSessionKey);
}

export function clearSelectedSource() {
  sessionStorage.removeItem(sourceSessionKey);
  clearPreparationEvidence();
}

export function readLayerManifest() {
  return readSessionJson(manifestSessionKey);
}

export function readPsdExportContract() {
  return readSessionJson(exportSessionKey);
}

export function readPreparationReadiness() {
  return readSessionJson(readinessSessionKey);
}

export function storePreparationResult(result) {
  if (result?.manifest) {
    writeSessionJson(manifestSessionKey, result.manifest);
  }

  writeOrClearSessionJson(exportSessionKey, result?.export);
  writeOrClearSessionJson(readinessSessionKey, result?.readiness);
}

export function storeLayerManifest(manifest) {
  writeSessionJson(manifestSessionKey, manifest);
  clearExportEvidence();
}

export function storeBatchRecord(batchRecord) {
  writeSessionJson(batchSessionKey, stripPreviewDataUrls(batchRecord));
}

export function readBatchRecord() {
  return readSessionJson(batchSessionKey);
}

export function clearBatchRecord() {
  sessionStorage.removeItem(batchSessionKey);
}

function readSessionJson(key) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSessionJson(key, value) {
  sessionStorage.setItem(key, JSON.stringify(value));
}

function writeOrClearSessionJson(key, value) {
  if (value) {
    writeSessionJson(key, value);
  } else {
    sessionStorage.removeItem(key);
  }
}

function clearPreparationEvidence() {
  sessionStorage.removeItem(manifestSessionKey);
  sessionStorage.removeItem(batchSessionKey);
  clearExportEvidence();
}

function clearExportEvidence() {
  sessionStorage.removeItem(exportSessionKey);
  sessionStorage.removeItem(readinessSessionKey);
}

function stripPreviewDataUrls(value) {
  if (Array.isArray(value)) {
    return value.map(stripPreviewDataUrls);
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      key === 'previewDataUrl' || key === 'imageDataUrl' ? '' : stripPreviewDataUrls(entry)
    ])
  );
}
