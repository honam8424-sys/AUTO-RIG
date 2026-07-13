export async function createSingleUploadSource(
  file,
  {
    validateFileType,
    validateFileSize,
    createValidatedArtworkSource,
    readSubjectSettings,
    uploadArtworkFile
  } = {}
) {
  const typeIssue = validateFileType?.(file);
  const sizeIssue = validateFileSize?.(file);
  if (typeIssue || sizeIssue) {
    return createSingleSourceIssue('Rejected', typeIssue || sizeIssue);
  }

  try {
    const result = await createValidatedArtworkSource(file, {
      readSubjectSettings,
      uploadArtworkFile,
      includeRuntimeDataUrl: true,
      includePreviewDataUrl: true
    });
    if (!result.ok) {
      return createSingleSourceIssue(
        result.reason === 'unreadable' ? 'Unreadable' : 'Rejected',
        result.issue
      );
    }

    return {
      ok: true,
      image: result.image,
      source: result.source
    };
  } catch {
    return createSingleSourceIssue('Unreadable', 'The selected file could not be read as an image.');
  }
}

function createSingleSourceIssue(statusText, message) {
  return {
    ok: false,
    uploadState: {
      tone: 'warn',
      statusText,
      message
    }
  };
}
