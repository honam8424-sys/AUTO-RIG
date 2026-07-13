import { createClientBatchArchive } from './app-export-batch-archive.js';
import { downloadBlob, filenameFromDisposition } from './app-export-download.js';
import { createClientPreparationPackage } from './app-export-package.js';
import { downloadSeparatePreparationFiles } from './app-export-separate-files.js';
export { createPsdRequest, createReviewedReadiness } from './app-export-request.js';

export async function downloadBatchPreparationArchive(batch) {
  if (!batch?.request && !Array.isArray(batch?.results)) {
    return;
  }

  if (batch?.downloadable !== false && batch?.request) {
    try {
      const response = await fetch('/v1/images/process/batch/package/binary', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify(batch.request)
      });

      if (response.ok) {
        downloadBlob(await response.blob(), filenameFromDisposition(response) || 'prepared-artwork-batch.zip');
        return;
      }
    } catch {
      // Browser fallback below preserves the one-download batch workflow.
    }
  }

  const archive = createClientBatchArchive(batch);
  downloadBlob(new Blob([archive.buffer], { type: 'application/zip' }), archive.filename);
}

export async function downloadPreparationArchive(request, fallbackFilename) {
  try {
    const response = await fetch('/v1/exports/package/binary', {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (response.ok) {
      downloadBlob(await response.blob(), filenameFromDisposition(response) || fallbackFilename);
      return;
    }
  } catch {
    // Fall back to one-click packaging only when the reviewed manifest export route is unavailable.
  }

  try {
    const response = await fetch('/v1/images/process/package/binary', {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (response.ok) {
      downloadBlob(await response.blob(), filenameFromDisposition(response) || fallbackFilename);
      return;
    }
  } catch {
    // Fall back to separate artifacts when the package archive endpoint is unavailable.
  }

  await downloadSeparatePreparationFiles(request, { fetchPreparationPackage });
}

export async function fetchPreparationPackage(request) {
  try {
    const response = await fetch('/v1/exports/package', {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (response.ok) {
      const body = await response.json();
      return body.package;
    }
  } catch {
    // Standalone static mode still lets operators save review metadata locally.
  }

  return createClientPreparationPackage(request);
}
