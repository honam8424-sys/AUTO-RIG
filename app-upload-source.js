import {
  createPreviewDataUrl,
  createRuntimeImageDataUrl,
  loadImageMetadata,
  resolveArtworkMimeType,
  sanitizeArtworkFilename,
  validateImageDimensions
} from './app-upload-intake.js';

export async function createValidatedArtworkSource(file, {
  readSubjectSettings,
  uploadArtworkFile,
  includeRuntimeDataUrl = true,
  includePreviewDataUrl = true,
  now = () => new Date().toISOString(),
  loadMetadata = loadImageMetadata,
  createRuntimeDataUrl = createRuntimeImageDataUrl,
  createPreviewUrl = createPreviewDataUrl,
  resolveMimeType = resolveArtworkMimeType
} = {}) {
  try {
    const image = await loadMetadata(file);
    const dimensionIssue = validateImageDimensions(image);
    if (dimensionIssue) {
      return {
        ok: false,
        reason: 'dimensions',
        issue: dimensionIssue
      };
    }

    const source = {
      filename: sanitizeArtworkFilename(file.name),
      mimeType: resolveMimeType(file),
      sizeBytes: file.size,
      width: image.width,
      height: image.height,
      ...(readSubjectSettings?.() || {}),
      imageDataUrl: includeRuntimeDataUrl ? await createRuntimeDataUrl(file) : '',
      previewDataUrl: includePreviewDataUrl ? await createPreviewUrl(file) : '',
      validatedAt: now()
    };
    const upload = await uploadArtworkFile?.(file, source);
    if (upload?.uploadId) {
      source.uploadId = upload.uploadId;
      source.dataSha256 = upload.dataSha256;
    }

    return {
      ok: true,
      image,
      source
    };
  } catch {
    return {
      ok: false,
      reason: 'unreadable',
      issue: 'The selected file could not be read as an image.'
    };
  }
}
