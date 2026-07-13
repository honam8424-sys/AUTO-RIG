export async function validateArtworkBatch(files, { process = false, actions, services, stateFactories }) {
  const {
    clearBatchSummary,
    clearSingleExportSummary,
    syncReviewLinkState,
    setUploadState,
    clearUploadPreview,
    renderUploadPreview,
    renderUploadBatchSummary
  } = actions;
  const {
    createUploadBatchSources,
    processArtworkBatch,
    createUploadBatchRecord,
    findFirstPackageableBatchResult,
    hasDownloadableBatchResult,
    hasPackageablePreparationManifest,
    hasReadyPreparationManifest,
    clearSelectedSource,
    storeBatchRecord,
    storeSelectedSource,
    storePreparationResult,
    summarizeBatchResults,
    formatBatchStatusMessage
  } = services;
  const {
    createBatchReadingUploadState,
    createBatchValidatedUploadState,
    createBatchUploadState
  } = stateFactories;

  clearBatchSummary();
  clearSingleExportSummary();
  syncReviewLinkState();
  setUploadState(createBatchReadingUploadState(files.length));

  const batchSources = await createUploadBatchSources(files);
  if (!batchSources.ok) {
    clearSelectedSource?.();
    clearUploadPreview();
    syncReviewLinkState();
    setUploadState(batchSources.uploadState);
    return;
  }

  const { sources } = batchSources;
  if (!process) {
    const firstSource = sources[0];
    if (firstSource) {
      storeSelectedSource(firstSource);
      renderUploadPreview(firstSource, firstSource.previewDataUrl);
    }

    setUploadState(createBatchValidatedUploadState(sources.length));
    return;
  }

  const batch = await processArtworkBatch(sources);
  const batchRecord = createUploadBatchRecord(sources, batch, { hasDownloadableBatchResult });
  const firstReady = findFirstPackageableBatchResult(batchRecord, {
    hasPackageableManifest: hasPackageablePreparationManifest
  });
  if (firstReady) {
    const source = sources[firstReady.itemIndex || 0] || sources[0];
    storeSelectedSource(source);
    renderUploadPreview(source, source.previewDataUrl);
    storePreparationResult(firstReady);
    syncReviewLinkState();
  }
  storeBatchRecord(batchRecord);

  renderUploadBatchSummary(batchRecord, {
    hasPackageableManifest: hasReadyPreparationManifest,
    summarizeBatchResults
  });
  const { uploadState } = createBatchUploadState(batchRecord, sources.length, {
    summarizeBatchResults,
    formatBatchStatusMessage
  });
  setUploadState(uploadState);
}
