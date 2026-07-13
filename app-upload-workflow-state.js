import {
  countPreparationManifestIssues,
  countPreparationManifestLayers
} from './app-preparation-state.js';

export function createAwaitingUploadState() {
  return {
    tone: 'info',
    statusText: 'Awaiting file',
    message: 'No artwork selected yet. Choose a source image to begin validation.'
  };
}

export function createNoFileUploadState() {
  return {
    tone: 'warn',
    statusText: 'No file',
    message: 'Choose a PNG, JPEG, WebP, AVIF, TIFF, or BMP artwork file before validation.'
  };
}

export function createBatchLimitUploadState(limit) {
  return {
    tone: 'warn',
    statusText: 'Batch limit',
    message: `Batch preparation supports up to ${limit} images at once.`
  };
}

export function createScanningUploadState() {
  return {
    tone: 'info',
    statusText: 'Scanning',
    message: 'Reading file type, size, and image dimensions...'
  };
}

export function createSingleValidatedUploadState(file, source) {
  const filename = source.filename || file.name;
  return {
    tone: 'good',
    statusText: 'Validated',
    message: `${filename} passed intake validation as ${source.subjectType} artwork. Press Process Image to split, name, and order layers.`
  };
}

export function createProcessingUploadState() {
  return {
    tone: 'info',
    statusText: 'Processing',
    message: 'Running background removal, layer splitting, naming, and stack ordering...'
  };
}

export function createNeedsCorrectionUploadState(analysis, { formatPreparationIssues }) {
  return {
    tone: 'warn',
    statusText: 'Needs correction',
    message: formatPreparationIssues(analysis)
  };
}

export function createSingleProcessedUploadState(file, source, analysis) {
  const filename = source.filename || file.name;
  const layerCount = countPreparationManifestLayers(analysis.manifest);
  const issueCount = countPreparationManifestIssues(analysis.manifest);

  if (issueCount > 0) {
    return {
      tone: 'warn',
      statusText: 'Review needed',
      message: `${filename} was processed as ${source.subjectType} artwork. ${layerCount} starter layer${
        layerCount === 1 ? '' : 's'
      } include ${issueCount} review issue${issueCount === 1 ? '' : 's'} before PSD package handoff.`
    };
  }

  return {
    tone: 'good',
    statusText: 'Processed',
    message: `${filename} is ready as ${source.subjectType} artwork. ${layerCount} starter layer${
      layerCount === 1 ? '' : 's'
    } are prepared for naming, order review, and PSD package download.`
  };
}

export function createBatchReadingUploadState(count) {
  return {
    tone: 'info',
    statusText: 'Batch',
    message: `Reading ${count} artwork files for bounded batch preparation...`
  };
}

export function createBatchValidatedUploadState(count) {
  return {
    tone: 'good',
    statusText: 'Batch validated',
    message: `${count} files passed intake validation. Press Process Image to split and package the batch.`
  };
}
