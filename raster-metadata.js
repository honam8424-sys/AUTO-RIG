/**
 * Checks whether raster bytes match the declared image MIME signature.
 */
export function hasExpectedRasterSignature(value, mimeType) {
  const bytes = asBytes(value);
  const normalizedMimeType = String(mimeType || '').trim().toLowerCase();
  if (bytes.length < 2) {
    return false;
  }

  if (normalizedMimeType === 'image/png') {
    return bytes.length >= 8 && bytesEqual(bytes, 0, [137, 80, 78, 71, 13, 10, 26, 10]);
  }

  if (normalizedMimeType === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (normalizedMimeType === 'image/webp') {
    return bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP';
  }

  if (normalizedMimeType === 'image/avif') {
    const brand = bytes.length >= 12 ? ascii(bytes, 4, 12) : '';
    return brand.startsWith('ftyp') && ['avif', 'avis', 'mif1', 'msf1'].includes(brand.slice(4, 8));
  }

  if (normalizedMimeType === 'image/tiff') {
    return (
      bytes.length >= 4 &&
      ((bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
        (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a))
    );
  }

  if (normalizedMimeType === 'image/bmp') {
    return bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d;
  }

  return false;
}

/**
 * Reads intrinsic raster dimensions from common uploadable artwork formats.
 */
export function readRasterDimensions(value, mimeType) {
  const bytes = asBytes(value);
  const normalizedMimeType = String(mimeType || '').trim().toLowerCase();

  if (normalizedMimeType === 'image/png' && bytes.length >= 24) {
    const view = toDataView(bytes);
    return positiveDimensions({
      width: view.getUint32(16, false),
      height: view.getUint32(20, false)
    });
  }

  if (normalizedMimeType === 'image/bmp' && bytes.length >= 26) {
    const view = toDataView(bytes);
    return positiveDimensions({
      width: Math.abs(view.getInt32(18, true)),
      height: Math.abs(view.getInt32(22, true))
    });
  }

  if (normalizedMimeType === 'image/tiff' && bytes.length >= 16) {
    return readTiffDimensions(bytes);
  }

  if (normalizedMimeType === 'image/jpeg') {
    return readJpegDimensions(bytes);
  }

  if (normalizedMimeType === 'image/webp') {
    return readWebpDimensions(bytes);
  }

  if (normalizedMimeType === 'image/avif') {
    return readAvifDimensions(bytes);
  }

  return null;
}

function readTiffDimensions(bytes) {
  const view = toDataView(bytes);
  const littleEndian = bytes[0] === 0x49 && bytes[1] === 0x49;
  const readUInt16 = (offset) => view.getUint16(offset, littleEndian);
  const readUInt32 = (offset) => view.getUint32(offset, littleEndian);
  const ifdOffset = readUInt32(4);
  if (ifdOffset + 2 > bytes.length) {
    return null;
  }

  const entries = readUInt16(ifdOffset);
  let width = 0;
  let height = 0;
  for (let index = 0; index < entries; index += 1) {
    const offset = ifdOffset + 2 + index * 12;
    if (offset + 12 > bytes.length) {
      break;
    }

    const tag = readUInt16(offset);
    const type = readUInt16(offset + 2);
    if (tag === 256 || tag === 257) {
      const value = type === 3 ? readUInt16(offset + 8) : readUInt32(offset + 8);
      if (tag === 256) {
        width = value;
      } else {
        height = value;
      }
    }
  }

  return positiveDimensions({ width, height });
}

function readJpegDimensions(bytes) {
  const view = toDataView(bytes);
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }

    const marker = bytes[offset + 1];
    const length = view.getUint16(offset + 2, false);
    if (length < 2 || offset + 2 + length > bytes.length) {
      return null;
    }

    if (isJpegStartOfFrame(marker)) {
      return positiveDimensions({
        height: view.getUint16(offset + 5, false),
        width: view.getUint16(offset + 7, false)
      });
    }

    offset += 2 + length;
  }

  return null;
}

function isJpegStartOfFrame(marker) {
  return (
    marker >= 0xc0 &&
    marker <= 0xcf &&
    ![0xc4, 0xc8, 0xcc].includes(marker)
  );
}

function readWebpDimensions(bytes) {
  const view = toDataView(bytes);
  const chunk = bytes.length >= 16 ? ascii(bytes, 12, 16) : '';
  if (chunk === 'VP8X' && bytes.length >= 30) {
    return positiveDimensions({
      width: 1 + readUint24LittleEndian(bytes, 24),
      height: 1 + readUint24LittleEndian(bytes, 27)
    });
  }

  if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
    const bits = view.getUint32(21, true);
    return positiveDimensions({
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1
    });
  }

  if (chunk === 'VP8 ' && bytes.length >= 30) {
    return positiveDimensions({
      width: view.getUint16(26, true) & 0x3fff,
      height: view.getUint16(28, true) & 0x3fff
    });
  }

  return null;
}

function readAvifDimensions(bytes) {
  const view = toDataView(bytes);
  let offset = 0;
  while (offset + 16 <= bytes.length) {
    const size = view.getUint32(offset, false);
    const type = ascii(bytes, offset + 4, offset + 8);
    const headerSize = size === 1 ? 16 : 8;
    const boxSize = size === 1 && offset + 16 <= bytes.length
      ? Number(view.getBigUint64(offset + 8, false))
      : size;

    if (!Number.isSafeInteger(boxSize) || boxSize < headerSize || offset + boxSize > bytes.length) {
      break;
    }

    if (type === 'ispe' && boxSize >= 20) {
      return positiveDimensions({
        width: view.getUint32(offset + headerSize + 4, false),
        height: view.getUint32(offset + headerSize + 8, false)
      });
    }

    const nested = readAvifDimensionsFromContainer(bytes, type, offset + headerSize, offset + boxSize);
    if (nested) {
      return nested;
    }

    offset += boxSize;
  }

  return null;
}

function readAvifDimensionsFromContainer(bytes, type, start, end) {
  const childStart = type === 'meta' ? start + 4 : start;
  if (!['meta', 'iprp', 'ipco'].includes(type) || childStart >= end) {
    return null;
  }

  return readAvifDimensions(bytes.subarray(childStart, end));
}

function positiveDimensions(dimensions) {
  return dimensions.width > 0 && dimensions.height > 0 ? dimensions : null;
}

function readUint24LittleEndian(bytes, offset) {
  return bytes[offset] + (bytes[offset + 1] << 8) + (bytes[offset + 2] << 16);
}

function bytesEqual(bytes, offset, expected) {
  return expected.every((value, index) => bytes[offset + index] === value);
}

function ascii(bytes, start, end) {
  let value = '';
  for (let index = start; index < end && index < bytes.length; index += 1) {
    value += String.fromCharCode(bytes[index]);
  }
  return value;
}

function asBytes(value) {
  return value instanceof Uint8Array ? value : new Uint8Array(value || []);
}

function toDataView(bytes) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
