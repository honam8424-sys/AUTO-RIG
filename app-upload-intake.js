import { formatBytes } from './app-layer-utils.js';
import { readRasterMetadata } from './app-raster-metadata.js';
import {
  PRODUCT_SCOPE,
  isSupportedRasterMimeType,
  normalizeRasterMimeType,
  resolveRasterMimeTypeFromFilename,
  sanitizeSourceFilename
} from '../../../packages/types/src/scope.js';

export const uploadLimits = {
  maxBytes: PRODUCT_SCOPE.limits.maxImageSizeBytes,
  maxDimension: PRODUCT_SCOPE.limits.maxDimension,
  maxPreviewBytes: 2 * 1024 * 1024,
  maxRuntimeImageBytes: Math.floor(PRODUCT_SCOPE.limits.maxInlineImageDataUrlBytes * 0.66),
  maxBatchImages: PRODUCT_SCOPE.limits.maxBatchImages,
  supportedMimeTypes: PRODUCT_SCOPE.limits.supportedMimeTypes
};

export function validateFileType(file) {
  if (!isSupportedRasterMimeType(resolveArtworkMimeType(file))) {
    return 'Unsupported format. Use PNG, JPEG, WebP, AVIF, TIFF, or BMP raster artwork.';
  }

  return '';
}

export function sanitizeArtworkFilename(value) {
  return sanitizeSourceFilename(value, { fallback: 'prepared-artwork' });
}

export function resolveArtworkMimeType(file) {
  if (isSupportedRasterMimeType(file.type)) {
    return normalizeRasterMimeType(file.type);
  }

  return resolveRasterMimeTypeFromFilename(file.name, file.type || '');
}

export function validateFileSize(file) {
  if (file.size > uploadLimits.maxBytes) {
    return `File is too large. Maximum allowed size is ${formatBytes(uploadLimits.maxBytes)}.`;
  }

  return '';
}

export function validateImageDimensions(image) {
  if (!Number.isFinite(Number(image.width)) || !Number.isFinite(Number(image.height)) || image.width < 1 || image.height < 1) {
    return 'Image dimensions must be readable before layer preparation.';
  }

  if (image.width > uploadLimits.maxDimension || image.height > uploadLimits.maxDimension) {
    return `Image dimensions exceed ${uploadLimits.maxDimension}px on one edge.`;
  }

  return '';
}

export function loadImageMetadata(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        url: '',
        width: image.naturalWidth,
        height: image.naturalHeight
      });
    };
    image.onerror = async () => {
      URL.revokeObjectURL(url);
      try {
        const metadata = await readRasterMetadata(file, resolveArtworkMimeType);
        resolve({
          url: '',
          width: metadata.width,
          height: metadata.height
        });
      } catch {
        reject(new Error('Image failed to load'));
      }
    };
    image.src = url;
  });
}

export function createPreviewDataUrl(file) {
  if (file.size > uploadLimits.maxPreviewBytes) {
    return Promise.resolve('');
  }

  return readFileAsDataUrl(file, resolveArtworkMimeType(file));
}

export function createRuntimeImageDataUrl(file) {
  if (file.size > uploadLimits.maxRuntimeImageBytes) {
    return Promise.resolve('');
  }

  return readFileAsDataUrl(file, resolveArtworkMimeType(file));
}

function readFileAsDataUrl(file, mimeType) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(normalizeArtworkDataUrl(reader.result, mimeType));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export function normalizeArtworkDataUrl(value, mimeType) {
  if (typeof value !== 'string' || !value.startsWith('data:')) {
    return '';
  }

  const separator = value.indexOf(',');
  if (separator < 0) {
    return '';
  }

  const payload = value.slice(separator + 1);
  const safeMimeType = isSupportedRasterMimeType(mimeType) ? normalizeRasterMimeType(mimeType) : '';
  if (!safeMimeType || !/;base64$/i.test(value.slice(0, separator))) {
    return '';
  }

  return `data:${safeMimeType};base64,${payload}`;
}
