import { createClientPsdBinary } from './app-client-psd.js';
import { createClientStoredZipArchive } from './app-client-zip.js';
import { downloadBlob, normalizeArtifactContent } from './app-export-download.js';
import { sanitizeClientFilename } from './app-layer-utils.js';

export async function downloadSeparatePreparationFiles(request, { fetchPreparationPackage }) {
  const packageContract = await fetchPreparationPackage(request);
  const psdBlob = await fetchOrCreateClientPsdBlob(request);
  const files = [
    {
      filename: packageContract.primaryArtifact || 'prepared-artwork.psd',
      content: new Uint8Array(await psdBlob.arrayBuffer())
    },
    ...packageContract.artifacts.map((artifact) => ({
      filename: artifact.filename,
      content: normalizeArtifactContent(artifact.content)
    }))
  ];
  const archive = createClientStoredZipArchive(files);
  downloadBlob(new Blob([archive], { type: 'application/zip' }), createClientPackageFilename(packageContract, request));
}

async function fetchOrCreateClientPsdBlob(request) {
  try {
    const response = await fetch('/v1/exports/psd/binary', {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (response.ok) {
      return response.blob();
    }
  } catch {
    // Static mode and unavailable export services still need a local PSD package.
  }

  return createClientPsdBlob(request);
}

function createClientPsdBlob(request) {
  const psdBinary = createClientPsdBinary({
    width: request?.image?.width || 1,
    height: request?.image?.height || 1,
    layers: Array.isArray(request?.layers) ? request.layers : []
  });

  return new Blob([psdBinary], { type: 'image/vnd.adobe.photoshop' });
}

function createClientPackageFilename(packageContract, request) {
  const primaryArtifact = packageContract?.primaryArtifact || `${sanitizeClientFilename(request?.projectId || request?.image?.filename)}.psd`;
  return primaryArtifact.endsWith('.psd')
    ? primaryArtifact.replace(/\.psd$/, '.preparation-package.zip')
    : `${sanitizeClientFilename(primaryArtifact)}.preparation-package.zip`;
}
