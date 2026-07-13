import { getLayerLimitForSubject, LAYER_CATEGORIES } from '../../types/src/scope.js';
import { ARTICULATED_LAYER_TEMPLATE } from './starter-layers.js';

const ADOBE_SAFE_NAME = /^[+a-z][a-z0-9_]*$/;
const OPTIONAL_ARTICULATED_LAYER_NAMES = new Set(['accessories']);
const LAYER_NAME_ALIASES = Object.freeze([
  ['left eye', ['left eye', 'eye left', 'left-eye', 'left_eye', 'العين اليسرى', 'عين يسرى', 'عين يسار']],
  ['right eye', ['right eye', 'eye right', 'right-eye', 'right_eye', 'العين اليمنى', 'عين يمنى', 'عين يمين']],
  ['left arm', ['left arm', 'arm left', 'left-arm', 'left_arm', 'الذراع اليسرى', 'ذراع يسرى', 'ذراع يسار']],
  ['right arm', ['right arm', 'arm right', 'right-arm', 'right_arm', 'الذراع اليمنى', 'ذراع يمنى', 'ذراع يمين']],
  ['left hand', ['left hand', 'hand left', 'left-hand', 'left_hand', 'اليد اليسرى', 'يد يسرى', 'يد يسار']],
  ['right hand', ['right hand', 'hand right', 'right-hand', 'right_hand', 'اليد اليمنى', 'يد يمنى', 'يد يمين']],
  ['left leg', ['left leg', 'leg left', 'left-leg', 'left_leg', 'الرجل اليسرى', 'الساق اليسرى', 'رجل يسرى', 'رجل يسار', 'ساق يسرى', 'ساق يسار']],
  ['right leg', ['right leg', 'leg right', 'right-leg', 'right_leg', 'الرجل اليمنى', 'الساق اليمنى', 'رجل يمنى', 'رجل يمين', 'ساق يمنى', 'ساق يمين']],
  ['head', ['head', 'face head', 'الرأس', 'راس', 'رأس']],
  ['mouth', ['mouth', 'الفم', 'فم']],
  ['hair', ['hair', 'الشعر', 'شعر']],
  ['torso', ['torso', 'terso', 'body torso', 'الجسم', 'جسم', 'الجذع', 'جذع']],
  ['accessories', ['accessories', 'accessory', 'props', 'الاكسسوارات', 'الإكسسوارات', 'اكسسوارات', 'إكسسوارات']]
]);
const REQUIRED_ARTICULATED_LAYER_NAMES = Object.freeze(
  ARTICULATED_LAYER_TEMPLATE
    .map(([name]) => name)
    .filter((name) => !OPTIONAL_ARTICULATED_LAYER_NAMES.has(name))
    .map(normalizeLayerName)
);

/**
 * Converts a user/model layer label into an Adobe-safe puppet layer name.
 *
 * Names are lowercased, underscore-separated, and plus-prefixed for Adobe
 * Character Animator readiness.
 */
export function normalizeLayerName(rawName) {
  const canonicalName = canonicalizeLayerName(rawName);
  const baseName = canonicalName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_{2,}/g, '_');

  const fallback = baseName || 'layer';
  return fallback.startsWith('+') ? fallback : `+${fallback}`;
}

function canonicalizeLayerName(rawName) {
  const original = String(rawName || '').trim();
  const searchable = normalizeSearchableLayerName(original);

  for (const [canonical, aliases] of LAYER_NAME_ALIASES) {
    if (aliases.some((alias) => searchable === normalizeSearchableLayerName(alias))) {
      return canonical;
    }
  }

  return original;
}

function normalizeSearchableLayerName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes and sorts detected layers while preserving preparation metadata.
 *
 * This keeps labels, categories, mask/depth/fill data, operator notes, and ordering
 * consistent before manifest generation or PSD export.
 */
export function normalizeLayers(layers) {
  const seen = new Map();

  return layers
    .map((layer, index) => {
      const rawName = layer.adobeName || layer.name || layer.sourceName;
      const sourceName = typeof layer.sourceName === 'string' && layer.sourceName.trim()
        ? layer.sourceName.trim().slice(0, 120)
        : layer.name || rawName;

      return {
        id: layer.id || `layer_${index + 1}`,
        sourceName,
        name: normalizeLayerName(rawName),
        category: LAYER_CATEGORIES.includes(layer.category) ? layer.category : 'unknown',
        confidence: Number.isFinite(Number(layer.confidence)) ? Number(layer.confidence) : undefined,
        opacity: Number.isFinite(Number(layer.opacity)) ? Number(layer.opacity) : 255,
        blendMode: layer.blendMode || 'normal',
        warnings: normalizeLayerWarnings(layer.warnings),
        status: normalizeLayerStatus(layer.status),
        mask: layer.mask,
        depth: layer.depth,
        fill: layer.fill,
        processing: layer.processing,
        operatorNote: typeof layer.operatorNote === 'string' ? layer.operatorNote.trim().slice(0, 240) : '',
        value: layer.value,
        order: Number.isFinite(Number(layer.order)) ? Number(layer.order) : index
      };
    })
    .sort((left, right) => left.order - right.order)
    .map((layer) => {
      const count = seen.get(layer.name) || 0;
      seen.set(layer.name, count + 1);

      if (count === 0) {
        return layer;
      }

      return {
        ...layer,
        name: `${layer.name}_${count + 1}`
      };
    });
}

function normalizeLayerWarnings(warnings) {
  if (!Array.isArray(warnings)) {
    return [];
  }

  return warnings
    .map((warning) => ({
      code: String(warning?.code || '').trim().slice(0, 80),
      message: String(warning?.message || '').trim().slice(0, 240)
    }))
    .filter((warning) => warning.code && warning.message)
    .slice(0, 20);
}

function normalizeLayerStatus(status) {
  return status === 'ready' || status === 'needs-review' ? status : undefined;
}

/**
 * Validates product layer rules before Adobe export.
 *
 * The checks enforce subject-specific layer limits, one unified mouth layer,
 * and Adobe-safe layer names.
 */
export function validateLayerRules(layers, subjectType = 'character') {
  const issues = [];

  if (!Array.isArray(layers) || layers.length === 0) {
    issues.push({
      code: 'layers_required',
      message: 'At least one detected layer is required before export.'
    });
    return issues;
  }

  const maxLayers = getLayerLimitForSubject(subjectType);
  if (layers.length > maxLayers) {
    issues.push({
      code: 'too_many_layers',
      message: `PSD export supports a maximum of ${maxLayers} layers for ${subjectType} artwork.`
    });
  }

  const normalized = normalizeLayers(layers);
  const mouthRuleApplies = subjectType === 'character' || subjectType === 'animal';
  const mouthLayers = mouthRuleApplies ? normalized.filter((layer) => layer.name.includes('mouth')) : [];

  if (mouthRuleApplies && mouthLayers.length > 1) {
    issues.push({
      code: 'multiple_mouth_layers',
      message: 'Character Animator readiness requires one unified mouth layer.'
    });
  }

  const invalidNames = normalized.filter((layer) => !ADOBE_SAFE_NAME.test(layer.name));

  if (invalidNames.length > 0) {
    issues.push({
      code: 'invalid_layer_names',
      message: 'Layer names must be Adobe-safe and use lowercase, numbers, underscores, or + prefix.'
    });
  }

  return issues;
}

/**
 * Reports missing articulated preparation layers without blocking review export.
 *
 * Character and animal PSDs can still be exported for manual repair, but
 * readiness must surface missing required parts before production handoff.
 */
export function validateLayerCompleteness(layers, subjectType = 'character') {
  if (subjectType !== 'character' && subjectType !== 'animal') {
    return [];
  }

  const normalized = normalizeLayers(Array.isArray(layers) ? layers : []);
  const presentNames = new Set(normalized.map((layer) => layer.name));
  const missingNames = REQUIRED_ARTICULATED_LAYER_NAMES.filter((name) => !presentNames.has(name));

  if (missingNames.length === 0) {
    return [];
  }

  return [
    {
      code: 'missing_required_articulated_layers',
      message: `${subjectType} preparation is missing required articulated layers: ${missingNames.join(', ')}.`,
      missingLayers: missingNames
    }
  ];
}
