import { processArtworkBatch, processArtworkSource, uploadArtworkFile } from './app-api-client.js';
import {
  formatBatchStatusMessage,
  formatPreparationIssues,
  hasDownloadableBatchResult,
  hasPackageablePreparationManifest,
  hasReadyPreparationManifest,
  isPreparationAnalysisReady,
  summarizeBatchResults
} from './app-preparation-state.js';
import {
  clearSelectedSource,
  clearBatchRecord,
  storeBatchRecord,
  storePreparationResult,
  storeSelectedSource
} from './app-session.js';
import {
  validateFileSize,
  validateFileType
} from './app-upload-intake.js';
import { createUploadBatchSources } from './app-upload-batch-sources.js';
import { clearBatchSummary as clearUploadBatchSummary } from './app-upload-export-summary.js';
import {
  createBatchUploadState,
  createUploadBatchRecord,
  findFirstPackageableBatchResult
} from './app-upload-batch-state.js';
import { createSingleUploadSource } from './app-upload-single-source.js';
import { createValidatedArtworkSource } from './app-upload-source.js';
import { readSubjectSettings } from './app-upload-settings.js';
import {
  createBatchReadingUploadState,
  createBatchValidatedUploadState,
  createNeedsCorrectionUploadState,
  createNoFileUploadState,
  createProcessingUploadState,
  createScanningUploadState,
  createSingleProcessedUploadState,
  createSingleValidatedUploadState
} from './app-upload-workflow-state.js';

export function createSingleArtworkWorkflowOptions(actions) {
  return {
    actions,
    services: {
      createSingleUploadSource: (selectedFile) => createSingleUploadSource(selectedFile, {
        validateFileType,
        validateFileSize,
        createValidatedArtworkSource,
        readSubjectSettings,
      uploadArtworkFile
      }),
      processArtworkSource,
      isPreparationAnalysisReady,
      clearSelectedSource,
      storeSelectedSource,
      storePreparationResult,
      formatPreparationIssues
    },
    stateFactories: {
      createNoFileUploadState,
      createScanningUploadState,
      createSingleValidatedUploadState,
      createProcessingUploadState,
      createNeedsCorrectionUploadState,
      createSingleProcessedUploadState
    }
  };
}

export function createBatchArtworkWorkflowOptions(actions) {
  return {
    actions,
    services: {
      createUploadBatchSources: (selectedFiles) => createUploadBatchSources(selectedFiles, {
        validateFileType,
        validateFileSize,
        createValidatedArtworkSource,
        readSubjectSettings,
        uploadArtworkFile
      }),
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
    },
    stateFactories: {
      createBatchReadingUploadState,
      createBatchValidatedUploadState,
      createBatchUploadState
    }
  };
}

export function clearBatchSummary({ root = globalThis.document } = {}) {
  clearUploadBatchSummary({ root, clearBatchRecord });
}
