import { createStarterLayers } from '../../../packages/core/src/starter-layers.js';
import { validateLayerCompleteness, validateLayerRules } from '../../../packages/core/src/layer-rules.js';
import { ADOBE_TARGETS, normalizeSubjectType } from '../../../packages/types/src/scope.js';
import { normalizeAdobeName } from './app-layer-utils.js';
import { createLocalPreviewMask } from './app-local-preview-mask.js';
import { createPreparationManifestSummary } from './app-preparation-state.js';

export { createLocalPreviewMask } from './app-local-preview-mask.js';

export function createLocalAnalysisPlan(source) {
  const subjectType = normalizeSubjectType(source?.subjectType);
  const layers = createLocalStarterLayers(subjectType, source?.text, source);
  const manifest = createLocalManifest(layers, subjectType);
  const ok = manifest.issues.length === 0;

  return {
    ok,
    image: source,
    subjectType,
    analysisAdapter: 'browser-foundation-layer-plan',
    manifest,
    issues: manifest.issues,
    nextStage: ok ? 'name-and-order-review' : 'source-needs-correction'
  };
}

function createLocalStarterLayers(subjectType, text, source) {
  const starterLayers = createStarterLayers(subjectType, text);
  return starterLayers.map((layer, index) => {
    const factory = layer.category === 'limb' ? createLocalReviewLayer : createLocalLayer;
    return {
      ...factory(
        `layer_${index + 1}`,
        normalizeAdobeName(layer.name),
        layer.category,
        index,
        layer.confidence
      ),
      mask: createLocalPreviewMask({ layer, index, count: starterLayers.length, source }),
      value: layer.value
    };
  });
}

function createLocalLayer(id, adobeName, category, stackIndex, confidence) {
  return {
    id,
    sourceName: adobeName.replace(/^\+/, ''),
    adobeName,
    category,
    stackIndex,
    confidence,
    opacity: 255,
    blendMode: 'normal',
    processing: {
      adapter: 'browser-foundation-layer-plan',
      status: 'review-preview-only'
    },
    operatorNote: '',
    warnings: [],
    status: 'ready'
  };
}

function createLocalReviewLayer(id, adobeName, category, stackIndex, confidence) {
  return {
    ...createLocalLayer(id, adobeName, category, stackIndex, confidence),
    warnings: [
      {
        code: 'depth_order_review',
        message: 'Moving layers should be checked for correct front/back stack order.'
      }
    ],
    status: 'needs-review'
  };
}

function createLocalManifest(layers, subjectType = 'character') {
  const issues = [
    ...validateLayerRules(layers, subjectType),
    ...validateLayerCompleteness(layers, subjectType)
  ];

  return {
    version: 1,
    subjectType,
    targets: ADOBE_TARGETS,
    layers,
    summary: createPreparationManifestSummary(layers, issues),
    issues
  };
}
