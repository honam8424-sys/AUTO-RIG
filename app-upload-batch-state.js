import { createBatchProcessRequest } from './app-api-client.js';

export function createUploadBatchRecord(sources, batch, { hasDownloadableBatchResult }) {
  return {
    ...batch,
    request: createBatchProcessRequest(sources),
    downloadable: hasDownloadableBatchResult(batch)
  };
}

export function findFirstPackageableBatchResult(batchRecord, { hasPackageableManifest }) {
  const results = Array.isArray(batchRecord?.results) ? batchRecord.results : [];
  return results.find((result) => result.ok && hasPackageableManifest(result.manifest)) || null;
}

export function createBatchUploadState(batchRecord, sourceCount, { summarizeBatchResults, formatBatchStatusMessage }) {
  const counts = summarizeBatchResults(batchRecord);
  const hasReadyPackages = counts.ready > 0;
  const needsReview = !hasReadyPackages || counts.review > 0;
  return {
    counts,
    uploadState: {
      tone: hasReadyPackages && !needsReview ? 'good' : 'warn',
      statusText: needsReview ? 'Review batch' : 'Batch ready',
      message: formatBatchStatusMessage(batchRecord, sourceCount, counts)
    }
  };
}

export function createStoredBatchUploadState(batchRecord, { summarizeBatchResults, formatBatchStatusMessage }) {
  if (!countBatchResults(batchRecord)) {
    return null;
  }

  return createBatchUploadState(batchRecord, countBatchResults(batchRecord), {
    summarizeBatchResults,
    formatBatchStatusMessage
  });
}

export function countBatchResults(batchRecord) {
  return Array.isArray(batchRecord?.results) ? batchRecord.results.length : 0;
}
