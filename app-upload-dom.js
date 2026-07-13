export function createUploadStateWriter({ status, feedback } = {}) {
  return function setUploadState({ tone, statusText, message }) {
    if (status) {
      status.className = `status ${tone}`;
      status.textContent = statusText;
    }

    if (feedback) {
      feedback.className = `upload-feedback ${tone}`;
      feedback.textContent = message;
    }
  };
}

export function bindUploadControls({
  input,
  trigger,
  validateTrigger,
  processTrigger,
  subjectType,
  getFiles = () => input?.files,
  onFilesChanged,
  onValidate
} = {}) {
  syncUploadActionButtons({ input, files: getFiles(), validateTrigger, processTrigger });
  trigger?.addEventListener('click', () => {
    if (isUploadButtonUnavailable(trigger)) {
      return;
    }

    input?.click?.();
  });
  validateTrigger?.addEventListener('click', () => {
    const files = getFiles();
    if (isUploadButtonUnavailable(validateTrigger) || !hasSelectedFiles(files, input)) {
      syncUploadActionButtons({ input, files, validateTrigger, processTrigger });
      return;
    }

    onValidate?.(files);
  });
  processTrigger?.addEventListener('click', () => {
    const files = getFiles();
    if (isUploadButtonUnavailable(processTrigger) || !hasSelectedFiles(files, input)) {
      syncUploadActionButtons({ input, files, validateTrigger, processTrigger });
      return;
    }

    onValidate?.(files, { process: true });
  });
  input?.addEventListener('change', () => {
    const files = input.files;
    onFilesChanged?.(files);
    syncUploadActionButtons({ input, files, validateTrigger, processTrigger });
    onValidate?.(files);
  });
  subjectType?.addEventListener('change', () => {
    const files = getFiles();
    syncUploadActionButtons({ input, files, validateTrigger, processTrigger });
    if (hasSelectedFiles(files, input)) {
      onValidate?.(files);
    }
  });
}

export function syncUploadActionButtons({ input, files, validateTrigger, processTrigger } = {}) {
  const enabled = hasSelectedFiles(files, input);
  setUploadButtonState(validateTrigger, enabled);
  setUploadButtonState(processTrigger, enabled);
}

export function bindUploadDropzone(dropzone, onFiles) {
  ['dragenter', 'dragover'].forEach((eventName) => {
    dropzone?.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.add('is-dragging');
    });
  });

  ['dragleave', 'drop'].forEach((eventName) => {
    dropzone?.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.remove('is-dragging');
    });
  });

  dropzone?.addEventListener('drop', (event) => {
    const files = event.dataTransfer?.files;
    if (files?.length) {
      onFiles?.(files);
    }
  });
}

function hasSelectedFiles(files, input) {
  return Number(files?.length || input?.files?.length || 0) > 0;
}

function setUploadButtonState(button, enabled) {
  if (!button) {
    return;
  }

  button.disabled = !enabled;
  button.setAttribute?.('aria-disabled', String(!enabled));
}

function isUploadButtonUnavailable(button) {
  return button?.disabled === true || button?.getAttribute?.('aria-disabled') === 'true';
}
