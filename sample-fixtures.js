const SAMPLE_CHARACTER_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=';

/**
 * Creates a deterministic sample character fixture for pipeline verification.
 *
 * The fixture provides a valid PNG data URL plus image facts and expected
 * preparation layers. It is intentionally tiny so smoke checks can verify the
 * end-to-end Process Image package path without shipping large binary assets.
 */
export function createSampleCharacterFixture() {
  return {
    id: 'sample-character-fixture-v1',
    imageDataUrl: `data:image/png;base64,${SAMPLE_CHARACTER_PNG_BASE64}`,
    image: {
      filename: 'sample-character-fixture.png',
      mimeType: 'image/png',
      sizeBytes: 68,
      width: 256,
      height: 256
    },
    subjectType: 'character',
    layers: [
      { name: 'head', category: 'face', order: 1 },
      { name: 'left eye', category: 'face', order: 2 },
      { name: 'right eye', category: 'face', order: 3 },
      { name: 'mouth', category: 'face', order: 4 },
      { name: 'hair', category: 'hair', order: 5 },
      { name: 'torso', category: 'body', order: 6 },
      { name: 'accessories', category: 'accessory', order: 7 }
    ],
    expectedAdobeNames: ['+head', '+left_eye', '+right_eye', '+mouth', '+hair', '+torso', '+accessories']
  };
}
