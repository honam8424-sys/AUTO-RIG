export function createUploadSelection(fileList, { maxBatchImages }) {
  const files = Array.from(fileList || []);
  if (files.length === 0) {
    return { kind: 'empty', files };
  }

  if (files.length === 1) {
    return { kind: 'single', files, file: files[0] };
  }

  if (files.length > maxBatchImages) {
    return { kind: 'limit', files, limit: maxBatchImages };
  }

  return { kind: 'batch', files };
}
