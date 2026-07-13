export const ARTICULATED_LAYER_TEMPLATE = Object.freeze([
  ['head', 'face'],
  ['left eye', 'face'],
  ['right eye', 'face'],
  ['mouth', 'face'],
  ['hair', 'hair'],
  ['torso', 'body'],
  ['left arm', 'limb'],
  ['right arm', 'limb'],
  ['left hand', 'limb'],
  ['right hand', 'limb'],
  ['left leg', 'limb'],
  ['right leg', 'limb'],
  ['accessories', 'accessory']
]);

const ARTICULATED_CONFIDENCE = Object.freeze({
  character: [0.9, 0.86, 0.86, 0.88, 0.85, 0.92, 0.82, 0.82, 0.8, 0.8, 0.82, 0.82, 0.78],
  animal: [0.9, 0.86, 0.86, 0.88, 0.82, 0.92, 0.8, 0.8, 0.78, 0.78, 0.8, 0.8, 0.78]
});

const OBJECT_STARTER_LAYERS = Object.freeze([
  { name: 'main object', category: 'prop', confidence: 0.9, order: 0 },
  { name: 'front detail', category: 'accessory', confidence: 0.82, order: 1 },
  { name: 'shadow', category: 'shadow', confidence: 0.86, order: 2 }
]);

/**
 * Creates the product-approved starter layer list for preparation analysis.
 *
 * These are only starter targets for model replacement and manual review; real
 * BiRefNet/SAM2/MiDaS output can replace masks, depth, and confidence later.
 */
export function createStarterLayers(subjectType = 'character', text = '') {
  if (subjectType === 'animal') {
    return createArticulatedStarterLayers('animal');
  }

  if (subjectType === 'object') {
    return OBJECT_STARTER_LAYERS.map((layer) => ({ ...layer }));
  }

  if (subjectType === 'text') {
    return createTextLayers(text || 'TEXT');
  }

  return createArticulatedStarterLayers('character');
}

function createArticulatedStarterLayers(subjectType) {
  const confidence = ARTICULATED_CONFIDENCE[subjectType] || ARTICULATED_CONFIDENCE.character;
  return ARTICULATED_LAYER_TEMPLATE.map(([name, category], order) => ({
    name,
    category,
    confidence: confidence[order] ?? 0.8,
    order
  }));
}

function createTextLayers(text) {
  const words = String(text)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const layers = [];
  words.forEach((word, wordIndex) => {
    [...word].forEach((letter, letterIndex) => {
      layers.push({
        name: `Text_Word${wordIndex + 1}_Letter${letterIndex + 1}`,
        category: 'letter',
        confidence: 0.9,
        order: layers.length,
        value: letter
      });
    });
  });

  return layers.length > 0
    ? layers
    : [
        {
          name: 'Text_Word1_Letter1',
          category: 'letter',
          confidence: 0.9,
          order: 0,
          value: 'T'
        }
      ];
}
