export function createSourceImagePayload(source, { includeDataUrl = false } = {}) {
  const image = {
    filename: source.filename,
    mimeType: source.mimeType,
    sizeBytes: source.sizeBytes,
    width: source.width,
    height: source.height
  };

  if (source.uploadId) {
    image.uploadId = source.uploadId;
  }

  if (source.dataSha256) {
    image.dataSha256 = source.dataSha256;
  }

  if (includeDataUrl && source.imageDataUrl && !source.uploadId) {
    image.dataUrl = source.imageDataUrl;
  }

  return image;
}
