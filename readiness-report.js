import { createVisualQualityReport } from './visual-quality-report.js';
import { IMAGE_MODEL_ADAPTER_NAMES } from './image-processing.js';
import { createManifestSummary } from './manifest-summary.js';

const REQUIRED_RUNTIME_ADAPTERS = IMAGE_MODEL_ADAPTER_NAMES;

/**
 * Builds a production-readiness report for a prepared image job.
 *
 * The report separates deterministic fallback output from true model-runtime
 * output so callers can tell when a PSD package is structurally valid but still
 * needs real image understanding before production handoff.
 */
export function createPreparationReadinessReport({ image, processingPlan, manifest, exportPlan } = {}) {
  const runtime = processingPlan?.runtime || { mode: 'local-deterministic', status: 'unknown' };
  const layers = Array.isArray(manifest?.layers) ? manifest.layers : [];
  const modelRuntimeApplied = runtime.status === 'applied' && runtime.mode === 'external-model-runtime';
  const realRuntimeEvidence = modelRuntimeApplied && runtime.evidence === 'real-runtime';
  const adapterChecks = createAdapterChecks(processingPlan, modelRuntimeApplied);
  const maskChecks = createLayerRuntimeChecks(layers, 'mask', 'accepted-raster');
  const depthChecks = createDepthRuntimeChecks(layers);
  const fillChecks = createLayerRuntimeChecks(layers, 'fill', 'accepted-fill');
  const manifestSummary = createManifestSummary(layers, manifest?.issues, manifest?.summary);
  const reviewCount = manifestSummary.reviewCount;
  const issueCount = manifestSummary.issueCount;
  const psdCompatibilityReady = exportPlan?.export?.binary?.compatibility?.ok === true;
  const exportReady = Boolean(
    exportPlan?.export?.binary?.layerRecordCount === layers.length &&
      layers.length > 0 &&
      psdCompatibilityReady
  );
  const visualQuality = createVisualQualityReport({ image, manifest });
  const productionReady =
    realRuntimeEvidence &&
    adapterChecks.every((check) => check.ok) &&
    maskChecks.every((check) => check.ok) &&
    depthChecks.every((check) => check.ok) &&
    fillChecks.every((check) => check.ok) &&
    visualQuality.previewReady &&
    reviewCount === 0 &&
    issueCount === 0 &&
    exportReady;

  return {
    status: productionReady ? 'production-ready' : modelRuntimeApplied ? 'review-required' : 'model-runtime-required',
    productionReady,
    modelRuntimeApplied,
    realRuntimeEvidence,
    runtime,
    adapterChecks,
    maskChecks,
    depthChecks,
    fillChecks,
    visualQuality,
    reviewCount,
    issueCount,
    psdCompatibilityReady,
    exportReady,
    notes: createReadinessNotes({
      modelRuntimeApplied,
      realRuntimeEvidence,
      runtime,
      adapterChecks,
      maskChecks,
      depthChecks,
      fillChecks,
      visualQuality,
      reviewCount,
      issueCount,
      psdCompatibilityReady,
      exportReady
    })
  };
}

function createAdapterChecks(processingPlan, modelRuntimeApplied) {
  return [
    createAdapterCheck(processingPlan?.background, REQUIRED_RUNTIME_ADAPTERS.background, 'background-removal', modelRuntimeApplied, 'accepted-background'),
    createAdapterCheck(processingPlan?.segmentation, REQUIRED_RUNTIME_ADAPTERS.segmentation, 'semantic-layer-segmentation', modelRuntimeApplied, 'accepted-segmentation'),
    createAdapterCheck(processingPlan?.depth, REQUIRED_RUNTIME_ADAPTERS.depth, 'depth-ordering', modelRuntimeApplied, 'accepted-depth-plan'),
    createAdapterCheck(processingPlan?.fill, REQUIRED_RUNTIME_ADAPTERS.fill, 'cutout-gap-fill', modelRuntimeApplied, 'accepted-fill')
  ];
}

function createAdapterCheck(source, adapter, role, modelRuntimeApplied, acceptedStatus) {
  const adapterMatches = source?.adapter === adapter;
  const runtimeValidation = source?.runtimeValidation || 'not-runtime-validated';

  return {
    adapter,
    role,
    ok: adapterMatches && (!modelRuntimeApplied || runtimeValidation === acceptedStatus),
    runtimeValidation
  };
}

function createLayerRuntimeChecks(layers, field, acceptedStatus) {
  return layers.map((layer) => ({
    layerId: layer.id,
    layerName: layer.adobeName,
    ok: layer?.[field]?.runtimeValidation === acceptedStatus,
    runtimeValidation: layer?.[field]?.runtimeValidation || 'not-runtime-validated'
  }));
}

function createDepthRuntimeChecks(layers) {
  return layers.map((layer, index) => {
    const normalizedDepth = Number(layer?.depth?.normalizedDepth);
    const previousDepth = index > 0 ? Number(layers[index - 1]?.depth?.normalizedDepth) : null;
    const hasAcceptedRuntimeDepth = layer?.depth?.runtimeValidation === 'accepted-depth';
    const hasMiDaSDepth = layer?.depth?.adapter === REQUIRED_RUNTIME_ADAPTERS.depth;
    const depthInRange = Number.isFinite(normalizedDepth) && normalizedDepth >= 0 && normalizedDepth <= 1;
    const stackOrderValid = previousDepth === null || !Number.isFinite(previousDepth) || normalizedDepth >= previousDepth;

    return {
      layerId: layer.id,
      layerName: layer.adobeName,
      ok: hasAcceptedRuntimeDepth && hasMiDaSDepth && depthInRange && stackOrderValid,
      runtimeValidation: layer?.depth?.runtimeValidation || 'not-runtime-validated',
      adapter: layer?.depth?.adapter || null,
      normalizedDepth: depthInRange ? normalizedDepth : null,
      stackOrderValid
    };
  });
}

function createReadinessNotes({
  modelRuntimeApplied,
  realRuntimeEvidence,
  runtime,
  adapterChecks,
  maskChecks,
  depthChecks,
  fillChecks,
  visualQuality,
  reviewCount,
  issueCount,
  psdCompatibilityReady,
  exportReady
}) {
  const notes = [];

  if (!modelRuntimeApplied) {
    notes.push('Real model runtime has not been applied; output is deterministic preparation evidence only.');
  }

  if (modelRuntimeApplied && !realRuntimeEvidence && runtime?.evidence === 'fixture-runtime') {
    notes.push('Fixture model runtime exercised the contract, but production handoff requires a real runtime response for the uploaded artwork.');
  }

  if (!adapterChecks.every((check) => check.ok)) {
    notes.push('One or more required image-understanding adapters are missing from the processing plan.');
  }

  if (!maskChecks.every((check) => check.ok)) {
    notes.push('One or more layer masks were not accepted from the model runtime.');
  }

  if (!depthChecks.every((check) => check.ok)) {
    notes.push('One or more layer depth values were not accepted from MiDaS or are out of stack order.');
  }

  if (!fillChecks.every((check) => check.ok)) {
    notes.push('One or more cutout fill regions were not accepted from the model runtime.');
  }

  if (!visualQuality.previewReady) {
    notes.push('Visual preview evidence is blocked by missing image dimensions or invalid layer mask bounds.');
  }

  if (reviewCount > 0 || issueCount > 0) {
    notes.push('Layer review warnings remain before direct production handoff.');
  }

  if (!psdCompatibilityReady) {
    notes.push('PSD compatibility evidence is missing or failed parser-based Adobe handoff checks.');
  } else if (!exportReady) {
    notes.push('PSD export evidence is missing or does not match the layer manifest.');
  }

  return notes;
}
