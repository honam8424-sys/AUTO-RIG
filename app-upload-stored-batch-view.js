export function renderStoredUploadBatch({
  readBatchRecord,
  renderUploadBatchSummary,
  hasPackageablePreparationManifest,
  hasReadyPreparationManifest,
  summarizeBatchResults,
  createStoredBatchUploadState,
  formatBatchStatusMessage,
  setUploadState
}) {
  const batch = readBatchRecord();
  if (!batch?.results?.length) {
    return false;
  }

  renderUploadBatchSummary(batch, {
    hasPackageableManifest: hasReadyPreparationManifest || hasPackageablePreparationManifest,
    summarizeBatchResults
  });
  const storedState = createStoredBatchUploadState(batch, {
    summarizeBatchResults,
    formatBatchStatusMessage
  });
  if (storedState) {
    setUploadState(storedState.uploadState);
  }

  return true;
}
