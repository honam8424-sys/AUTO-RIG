/**
 * Creates a deterministic stored ZIP archive from in-memory file entries.
 *
 * The implementation intentionally avoids compression and filesystem access so
 * PSD preparation packages can be built in restricted/offline environments.
 */
export function createStoredZipArchive(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  files.forEach((file) => {
    const filename = Buffer.from(file.filename, 'utf8');
    const content = Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content || '');
    const crc = crc32(content);
    const localHeader = concat([
      uint32(0x04034b50),
      uint16(20),
      uint16(0),
      uint16(0),
      uint16(0),
      uint16(0),
      uint32(crc),
      uint32(content.length),
      uint32(content.length),
      uint16(filename.length),
      uint16(0),
      filename
    ]);

    localParts.push(localHeader, content);
    centralParts.push(
      concat([
        uint32(0x02014b50),
        uint16(20),
        uint16(20),
        uint16(0),
        uint16(0),
        uint16(0),
        uint16(0),
        uint32(crc),
        uint32(content.length),
        uint32(content.length),
        uint16(filename.length),
        uint16(0),
        uint16(0),
        uint16(0),
        uint16(0),
        uint32(0),
        uint32(offset),
        filename
      ])
    );
    offset += localHeader.length + content.length;
  });

  const centralDirectory = concat(centralParts);
  const localDirectory = concat(localParts);
  const end = concat([
    uint32(0x06054b50),
    uint16(0),
    uint16(0),
    uint16(files.length),
    uint16(files.length),
    uint32(centralDirectory.length),
    uint32(localDirectory.length),
    uint16(0)
  ]);

  return concat([localDirectory, centralDirectory, end]);
}

/**
 * Inspects a stored ZIP archive without extracting it to disk.
 *
 * The inspection validates central-directory bounds, local entry offsets, file
 * sizes, and CRC checks so package tests can prove the delivery bundle is
 * structurally readable.
 */
export function inspectStoredZipArchive(buffer) {
  const archive = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []);
  const endOffset = findEndOfCentralDirectory(archive);
  if (endOffset < 0) {
    return {
      ok: false,
      entries: [],
      issues: [{ code: 'zip_end_record_missing', message: 'ZIP end-of-central-directory record was not found.' }]
    };
  }

  const entryCount = archive.readUInt16LE(endOffset + 10);
  const centralDirectorySize = archive.readUInt32LE(endOffset + 12);
  const centralDirectoryOffset = archive.readUInt32LE(endOffset + 16);
  const centralDirectoryEnd = centralDirectoryOffset + centralDirectorySize;
  if (centralDirectoryEnd > archive.length) {
    return {
      ok: false,
      entries: [],
      issues: [{ code: 'zip_central_directory_out_of_bounds', message: 'ZIP central directory exceeds archive size.' }]
    };
  }

  const entries = [];
  const issues = [];
  let cursor = centralDirectoryOffset;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > centralDirectoryEnd || archive.readUInt32LE(cursor) !== 0x02014b50) {
      issues.push({ code: 'zip_central_entry_invalid', message: `ZIP central directory entry ${index + 1} is invalid.` });
      break;
    }

    const crc = archive.readUInt32LE(cursor + 16);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const uncompressedSize = archive.readUInt32LE(cursor + 24);
    const filenameLength = archive.readUInt16LE(cursor + 28);
    const extraLength = archive.readUInt16LE(cursor + 30);
    const commentLength = archive.readUInt16LE(cursor + 32);
    const localHeaderOffset = archive.readUInt32LE(cursor + 42);
    const filenameStart = cursor + 46;
    const filenameEnd = filenameStart + filenameLength;
    const filename = archive.subarray(filenameStart, filenameEnd).toString('utf8');
    const content = readStoredZipContent(archive, localHeaderOffset, compressedSize);
    const actualCrc = content ? crc32(content) : null;

    entries.push({
      filename,
      compressedSize,
      uncompressedSize,
      crc32: crc,
      localHeaderOffset,
      content
    });

    if (!content) {
      issues.push({ code: 'zip_local_entry_invalid', message: `${filename} local header is invalid.` });
    } else if (actualCrc !== crc) {
      issues.push({ code: 'zip_crc_mismatch', message: `${filename} CRC does not match central directory metadata.` });
    } else if (content.length !== uncompressedSize) {
      issues.push({ code: 'zip_size_mismatch', message: `${filename} extracted size does not match central directory metadata.` });
    }

    cursor = filenameEnd + extraLength + commentLength;
  }

  return {
    ok: issues.length === 0 && entries.length === entryCount,
    entries,
    issues,
    centralDirectory: {
      offset: centralDirectoryOffset,
      size: centralDirectorySize,
      entryCount
    }
  };
}

function findEndOfCentralDirectory(buffer) {
  const minimumOffset = Math.max(0, buffer.length - 65557);
  for (let offset = buffer.length - 22; offset >= minimumOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) {
      return offset;
    }
  }

  return -1;
}

function readStoredZipContent(buffer, localHeaderOffset, compressedSize) {
  if (localHeaderOffset + 30 > buffer.length || buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
    return null;
  }

  const compression = buffer.readUInt16LE(localHeaderOffset + 8);
  if (compression !== 0) {
    return null;
  }

  const filenameLength = buffer.readUInt16LE(localHeaderOffset + 26);
  const extraLength = buffer.readUInt16LE(localHeaderOffset + 28);
  const contentStart = localHeaderOffset + 30 + filenameLength + extraLength;
  const contentEnd = contentStart + compressedSize;
  if (contentEnd > buffer.length) {
    return null;
  }

  return buffer.subarray(contentStart, contentEnd);
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff];
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function makeCrcTable() {
  return Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    return value >>> 0;
  });
}

const CRC_TABLE = makeCrcTable();

function concat(buffers) {
  return Buffer.concat(buffers);
}

function uint16(value) {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16LE(value);
  return buffer;
}

function uint32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value >>> 0);
  return buffer;
}
