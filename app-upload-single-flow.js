export async function validateSingleArtwork(file, { process = false, actions, services, stateFactories }) {
  const {
    clearBatchSummary,
    clearSingleExportSummary,
    syncReviewLinkState,
    setUploadState,
    clearUploadPreview,
    renderUploadPreview,
    renderSingleExportSummary
  } = actions;
  const {
    createSingleUploadSource,
    processArtworkSource,
    isPreparationAnalysisReady,
    clearSelectedSource,
    storeSelectedSource,
    storePreparationResult,
    formatPreparationIssues
  } = services;
  const {
    createNoFileUploadState,
    createScanningUploadState,
    createSingleValidatedUploadState,
    createProcessingUploadState,
    createNeedsCorrectionUploadState,
    createSingleProcessedUploadState
  } = stateFactories;

  clearBatchSummary();
  clearSingleExportSummary();
  syncReviewLinkState();
  if (!file) {
    clearSelectedSource?.();
    syncReviewLinkState();
    setUploadState(createNoFileUploadState());
    return;
  }

  setUploadState(createScanningUploadState());

  const uploadSource = await createSingleUploadSource(file);
  if (!uploadSource.ok) {
    clearSelectedSource?.();
    clearUploadPreview();
    syncReviewLinkState();
    setUploadState(uploadSource.uploadState);
    return;
  }

  try {
    const { image, source } = uploadSource;

    storeSelectedSource(source);
    syncReviewLinkState();
    renderUploadPreview(source, image.url);
    if (!process) {
      setUploadState(createSingleValidatedUploadState(file, source));
      return;
    }

    setUploadState(createProcessingUploadState());
    const analysis = await processArtworkSource(source);
    if (!isPreparationAnalysisReady(analysis)) {
      storePreparationResult(analysis);
      syncReviewLinkState();
      setUploadState(createNeedsCorrectionUploadState(analysis, { formatPreparationIssues }));
      return;
    }

    storePreparationResult(analysis);
    syncReviewLinkState();
    renderSingleExportSummary(source, analysis);
    setUploadState(createSingleProcessedUploadState(file, source, analysis));
  } catch {
    clearSelectedSource?.();
    clearUploadPreview();
    syncReviewLinkState();
    setUploadState({
      tone: 'warn',
      statusText: 'Unreadable',
      message: 'The selected file could not be read as an image.'
    });
  }
}
