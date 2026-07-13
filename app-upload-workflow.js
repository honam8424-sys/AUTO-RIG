import {
  formatBatchStatusMessage,
  hasPackageablePreparationManifest,
  hasReadyPreparationManifest,
  summarizeBatchResults
} from './app-preparation-state.js';
import {
  clearSelectedSource,
  readBatchRecord,
  readLayerManifest
} from './app-session.js';
import {
  uploadLimits
} from './app-upload-intake.js';
import { validateArtworkBatch } from './app-upload-batch-flow.js';
import {
  clearSingleExportSummary,
  renderBatchSummary as renderUploadBatchSummary,
  renderSingleExportSummary
} from './app-upload-export-summary.js';
import { createStoredBatchUploadState } from './app-upload-batch-state.js';
import {
  bindUploadControls,
  bindUploadDropzone,
  createUploadStateWriter,
  syncUploadActionButtons
} from './app-upload-dom.js';
import { clearUploadPreview, renderUploadPreview } from './app-upload-preview-view.js';
import { initUploadReviewLink } from './app-upload-review-link.js';
import { createUploadSelection } from './app-upload-selection.js';
import { validateSingleArtwork } from './app-upload-single-flow.js';
import { createArtworkAcceptAttribute } from './app-upload-settings.js';
import { renderStoredUploadBatch } from './app-upload-stored-batch-view.js';
import {
  createAwaitingUploadState,
  createBatchLimitUploadState,
  createNoFileUploadState
} from './app-upload-workflow-state.js';
import {
  clearBatchSummary,
  createBatchArtworkWorkflowOptions,
  createSingleArtworkWorkflowOptions
} from './app-upload-workflow-services.js';

export function initArtworkUpload({ root = globalThis.document } = {}) {
  const input = root.querySelector('[data-artwork-input]');
  if (!input) {
    return;
  }

  input.setAttribute('accept', createArtworkAcceptAttribute());

  const dropzone = root.querySelector('[data-upload-dropzone]');
  const trigger = root.querySelector('[data-upload-trigger]');
  const validateTrigger = root.querySelector('[data-validate-trigger]');
  const processTrigger = root.querySelector('[data-process-trigger]');
  const feedback = root.querySelector('[data-upload-feedback]');
  const status = root.querySelector('[data-upload-status]');
  const subjectType = root.querySelector('[data-subject-type]');
  const setUploadState = createUploadStateWriter({ status, feedback });
  const clearRootBatchSummary = () => clearBatchSummary({ root });
  const clearRootSingleExportSummary = () => clearSingleExportSummary({ root });
  const clearRootUploadPreview = () => clearUploadPreview({ root });
  const renderRootUploadPreview = (source, imageUrl) => renderUploadPreview(source, imageUrl, { root });
  const renderRootSingleExportSummary = (source, analysis) => renderSingleExportSummary(source, analysis, { root });
  const renderRootUploadBatchSummary = (batch, options) => renderUploadBatchSummary(batch, { ...options, root });
  let activeFiles = input.files;

  const syncReviewLinkState = initUploadReviewLink({
    root,
    readManifest: readLayerManifest,
    hasPackageableManifest: hasPackageablePreparationManifest,
    onBlocked: setUploadState
  });
  bindUploadControls({
    input,
    trigger,
    validateTrigger,
    processTrigger,
    subjectType,
    getFiles: () => activeFiles,
    onFilesChanged: (files) => {
      activeFiles = files;
    },
    onValidate: validateSelectedArtworkFiles
  });
  bindUploadDropzone(dropzone, (files) => {
    activeFiles = files;
    syncUploadActionButtons({ files: activeFiles, validateTrigger, processTrigger });
    validateSelectedArtworkFiles(activeFiles);
  });

  setUploadState(createAwaitingUploadState());
  syncReviewLinkState();
  renderStoredUploadBatch({
    readBatchRecord,
    renderUploadBatchSummary: renderRootUploadBatchSummary,
    hasPackageablePreparationManifest,
    hasReadyPreparationManifest,
    summarizeBatchResults,
    createStoredBatchUploadState,
    formatBatchStatusMessage,
    setUploadState
  });

  async function validateSelectedArtworkFiles(fileList, { process = false } = {}) {
    const selection = createUploadSelection(fileList, { maxBatchImages: uploadLimits.maxBatchImages });
    if (selection.kind === 'empty') {
      clearSelectedArtworkState();
      setUploadState(createNoFileUploadState());
      return;
    }

    if (selection.kind === 'single') {
      await validateSelectedArtwork(selection.file, { process });
      return;
    }

    if (selection.kind === 'limit') {
      clearSelectedArtworkState();
      setUploadState(createBatchLimitUploadState(selection.limit));
      return;
    }

    await validateSelectedArtworkBatch(selection.files, { process });
  }

  function clearSelectedArtworkState() {
    clearSelectedSource();
    clearRootBatchSummary();
    clearRootSingleExportSummary();
    clearRootUploadPreview();
    syncReviewLinkState();
  }

  async function validateSelectedArtwork(file, { process = false } = {}) {
    await validateSingleArtwork(file, {
      process,
      ...createSingleArtworkWorkflowOptions({
        clearBatchSummary: clearRootBatchSummary,
        clearSingleExportSummary: clearRootSingleExportSummary,
        syncReviewLinkState,
        setUploadState,
        clearUploadPreview: clearRootUploadPreview,
        renderUploadPreview: renderRootUploadPreview,
        renderSingleExportSummary: renderRootSingleExportSummary
      })
    });
  }

  async function validateSelectedArtworkBatch(files, { process = false } = {}) {
    await validateArtworkBatch(files, {
      process,
      ...createBatchArtworkWorkflowOptions({
        clearBatchSummary: clearRootBatchSummary,
        clearSingleExportSummary: clearRootSingleExportSummary,
        syncReviewLinkState,
        setUploadState,
        clearUploadPreview: clearRootUploadPreview,
        renderUploadPreview: renderRootUploadPreview,
        renderUploadBatchSummary: renderRootUploadBatchSummary
      })
    });
  }
}
