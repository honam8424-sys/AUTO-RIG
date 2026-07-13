import { sanitizeClientFilename } from './app-layer-utils.js';
import { postJson } from './app-api-json.js';
import { createLocalAnalysisPlan } from './app-local-analysis.js';
import { createSourceImagePayload } from './app-source-payload.js';
import {
  normalizeSubjectType,
  PRODUCT_SCOPE,
  resolveBatchConcurrency
} from '../../../packages/types/src/scope.js';

export function normalizeArtworkSubjectType(value) {
  return normalizeSubjectType(value);
}

export async function analyzeArtworkSource(source) {
  const subjectType = normalizeArtworkSubjectType(source?.subjectType);
  const result = await postJson('/v1/layers/analyze', {
    subjectType,
    text: source?.text,
    image: createSourceImagePayload(source, { includeDataUrl: false })
  });
  if (result) {
    return result;
  }

  return createLocalAnalysisPlan(source);
}

export async function processArtworkSource(source) {
  const subjectType = normalizeArtworkSubjectType(source?.subjectType);
  const result = await postJson('/v1/images/process', {
    subjectType,
    text: source?.text,
    image: createSourceImagePayload(source, { includeDataUrl: true })
  });
  if (result) {
    return result;
  }

  return analyzeArtworkSource(source);
}

export async function uploadArtworkFile(file, source) {
  try {
    const response = await fetch('/v1/images/upload', {
      method: 'POST',
      headers: {
        'content-type': source.mimeType,
        'x-ai-layer-filename': source.filename,
        'x-ai-layer-width': String(source.width),
        'x-ai-layer-height': String(source.height)
      },
      body: file
    });

    if (response.ok) {
      const body = await response.json();
      return body.upload || null;
    }
  } catch {
    // Static/browser-only mode can still process small inline data URLs.
  }

  return null;
}

export async function processArtworkBatch(sources) {
  const request = createBatchProcessRequest(sources);
  const result = await postJson('/v1/images/process/batch', request);
  if (result) {
    return result;
  }

  const results = sources.map((source, itemIndex) => ({
    itemIndex,
    projectId: sanitizeClientFilename(source.filename),
    ...createLocalAnalysisPlan(source)
  }));

  return {
    ok: results.every((result) => result.ok),
    stage: 'browser-batch-preparation',
    batch: {
      count: results.length,
      maxImages: PRODUCT_SCOPE.limits.maxBatchImages,
      concurrency: resolveBatchConcurrency(results.length),
      execution: 'browser-bounded-batch-fallback'
    },
    results,
    issues: []
  };
}

export function createBatchProcessRequest(sources) {
  return {
    batchId: `batch-${Date.now()}`,
    concurrency: resolveBatchConcurrency(sources.length),
    items: sources.map((source) => ({
      projectId: sanitizeClientFilename(source.filename),
      subjectType: normalizeArtworkSubjectType(source.subjectType),
      text: source.text,
      image: createSourceImagePayload(source, { includeDataUrl: false })
    }))
  };
}
