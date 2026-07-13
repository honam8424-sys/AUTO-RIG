import {
  concat,
  crc32,
  encodeZipText,
  normalizeZipContent,
  uint16le,
  uint32le
} from './app-client-zip-binary.js';

export function createClientStoredZipArchive(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  files.forEach((file) => {
    const filename = encodeZipText(file.filename);
    const content = normalizeZipContent(file.content);
    const crc = crc32(content);
    const localHeader = concat([
      uint32le(0x04034b50),
      uint16le(20),
      uint16le(0),
      uint16le(0),
      uint16le(0),
      uint16le(0),
      uint32le(crc),
      uint32le(content.length),
      uint32le(content.length),
      uint16le(filename.length),
      uint16le(0),
      filename
    ]);

    localParts.push(localHeader, content);
    centralParts.push(
      concat([
        uint32le(0x02014b50),
        uint16le(20),
        uint16le(20),
        uint16le(0),
        uint16le(0),
        uint16le(0),
        uint16le(0),
        uint32le(crc),
        uint32le(content.length),
        uint32le(content.length),
        uint16le(filename.length),
        uint16le(0),
        uint16le(0),
        uint16le(0),
        uint16le(0),
        uint32le(0),
        uint32le(offset),
        filename
      ])
    );
    offset += localHeader.length + content.length;
  });

  const centralDirectory = concat(centralParts);
  const localDirectory = concat(localParts);
  const end = concat([
    uint32le(0x06054b50),
    uint16le(0),
    uint16le(0),
    uint16le(files.length),
    uint16le(files.length),
    uint32le(centralDirectory.length),
    uint32le(localDirectory.length),
    uint16le(0)
  ]);

  return concat([localDirectory, centralDirectory, end]);
}
