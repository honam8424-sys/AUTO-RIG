import { createClientPsdBinary } from './app-client-psd.js';
import { createClientStoredZipArchive } from './app-client-zip.js';
import { normalizeArtifactContent } from './app-export-download.js';
import { createClientPreparationPackage } from './app-export-package.js';
import { sanitizeClientFilename } from './app-layer-utils.js';
import { hasReadyPreparationManifest } from './app-preparation-state.js';

export function createClientBatchArchive(batch) {
  const results = Array.isArray(batch?.results) ? batch.results : [];
  const items = Array.isArray(batch?.request?.items) ? batch.request.items : [];
  const files = results
    .filter((result) => hasReadyPreparationManifest(result?.manifest))
    .map((result, index) => createBatchPackageArchive(result, items[result.itemIndex ?? index] || {}, index));

  return {
    filename: `${sanitizeClientFilename(batch?.request?.batchId || 'prepared-artwork-batch')}.batch-preparation-packages.zip`,
    buffer: createClientStoredZipArchive(files)
  };
}

function createBatchPackageArchive(result, requestItem, index) {
  const projectId = result.projectId || requestItem.projectId || `item-${index + 1}`;
  const packageRequest = createPackageRequestFromBatchResult({ projectId, requestItem, result });
  const packageContract = createClientPreparationPackage(packageRequest);
  const psd = createClientPsdBinary({
    width: packageRequest.image?.width || 1,
    height: packageRequest.image?.height || 1,
    layers: packageRequest.layers
  });
  const itemArchive = createClientStoredZipArchive([
    {
      filename: packageContract.primaryArtifact,
      content: psd
    },
    ...packageContract.artifacts.map((artifact) => ({
      filename: artifact.filename,
      content: normalizeArtifactContent(artifact.content)
    }))
  ]);

  return {
    filename: `${sanitizeClientFilename(projectId)}.preparation-package.zip`,
    content: itemArchive
  };
}

function createPackageRequestFromBatchResult({ projectId, requestItem, result }) {
  return {
    projectId,
    image: result.image || requestItem.image || {
      filename: `${projectId}.png`,
      mimeType: 'image/png',
      sizeBytes: 1,
      width: 1,
      height: 1
    },
    subjectType: result.subjectType || requestItem.subjectType || 'character',
    readiness: result.readiness || null,
    layers: result.manifest.layers
  };
}
