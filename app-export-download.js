export function downloadBlob(blob, filename, { documentRef = globalThis.document, urlApi = globalThis.URL } = {}) {
  const url = urlApi.createObjectURL(blob);
  try {
    const link = documentRef.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
  } finally {
    urlApi.revokeObjectURL(url);
  }
}

export function downloadArtifact(artifact, options) {
  downloadBlob(
    new Blob([normalizeArtifactContent(artifact.content)], { type: artifact.mimeType || 'application/octet-stream' }),
    artifact.filename,
    options
  );
}

export function filenameFromDisposition(response) {
  const disposition = response.headers.get('content-disposition') || '';
  return filenameStarFromDisposition(disposition) || filenameFallbackFromDisposition(disposition);
}

export function normalizeArtifactContent(content) {
  if (typeof content === 'string' || content instanceof ArrayBuffer) {
    return content;
  }

  if (ArrayBuffer.isView(content)) {
    return content;
  }

  if (Array.isArray(content)) {
    return new Uint8Array(content);
  }

  if (content?.type === 'Buffer' && Array.isArray(content.data)) {
    return new Uint8Array(content.data);
  }

  if (content && typeof content === 'object') {
    return JSON.stringify(content, null, 2);
  }

  return '';
}

function filenameStarFromDisposition(disposition) {
  const match = disposition.match(/(?:^|;\s*)filename\*=([^;]+)/i);
  if (!match) {
    return '';
  }

  const value = match[1].trim().replace(/^"|"$/g, '');
  const encoded = value.replace(/^UTF-8''/i, '');
  try {
    return decodeURIComponent(encoded);
  } catch {
    return '';
  }
}

function filenameFallbackFromDisposition(disposition) {
  const quoted = disposition.match(/(?:^|;\s*)filename="([^"]+)"/i);
  if (quoted) {
    return quoted[1];
  }

  const unquoted = disposition.match(/(?:^|;\s*)filename=([^;]+)/i);
  return unquoted ? unquoted[1].trim() : '';
}
