export function ascii(value) {
  return Uint8Array.from(String(value), (char) => char.charCodeAt(0) & 0x7f);
}

export function concat(chunks) {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

export function uint8(value) {
  const output = new Uint8Array(1);
  output[0] = value & 0xff;
  return output;
}

export function uint16(value) {
  const output = new Uint8Array(2);
  new DataView(output.buffer).setUint16(0, value, false);
  return output;
}

export function int16(value) {
  const output = new Uint8Array(2);
  new DataView(output.buffer).setInt16(0, value, false);
  return output;
}

export function uint32(value) {
  const output = new Uint8Array(4);
  new DataView(output.buffer).setUint32(0, value >>> 0, false);
  return output;
}

export function int32(value) {
  const output = new Uint8Array(4);
  new DataView(output.buffer).setInt32(0, value, false);
  return output;
}

export function pascalString(value) {
  const raw = ascii(String(value).slice(0, 255));
  const length = Math.min(raw.length, 255);
  const unpadded = concat([uint8(length), raw.subarray(0, length)]);
  const padding = (4 - (unpadded.length % 4)) % 4;
  return concat([unpadded, new Uint8Array(padding)]);
}

export function rawChannel(pixelCount, value) {
  const pixels = new Uint8Array(pixelCount);
  pixels.fill(value);
  return concat([uint16(0), pixels]);
}

export function rawChannelFromPixels(pixels) {
  return concat([uint16(0), pixels]);
}

export function clampDimension(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 1;
  }

  return Math.max(1, Math.min(4096, Math.trunc(numeric)));
}
