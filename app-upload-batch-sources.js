import { sanitizeArtworkFilename } from './app-upload-intake.js';

export async function createUploadBatchSources(
  files,
  {
    validateFileType,
    validateFileSize,
    createValidatedArtworkSource,
    readSubjectSettings,
    uploadArtworkFile
  } = {}
) {
  const sources = [];
  for (const file of files || []) {
    const filename = sanitizeArtworkFilename(file?.name);
    const issue = validateFileType?.(file) || validateFileSize?.(file);
    if (issue) {
      return createBatchSourceIssue('Rejected', `${filename}: ${issue}`);
    }

    try {
      const result = await createValidatedArtworkSource(file, {
        readSubjectSettings,
        uploadArtworkFile,
        includeRuntimeDataUrl: false,
        includePreviewDataUrl: sources.length === 0
      });
      if (!result.ok) {
        return createBatchSourceIssue(
          result.reason === 'unreadable' ? 'Unreadable' : 'Rejected',
          `${filename}: ${result.issue}`
        );
      }

      sources.push(result.source);
    } catch {
      return createBatchSourceIssue('Unreadable', `${filename} could not be read as an image.`);
    }
  }

  return {
    ok: true,
    sources
  };
}

function createBatchSourceIssue(statusText, message) {
  return {
    ok: false,
    uploadState: {
      tone: 'warn',
      statusText,
      message
    }
  };
}
