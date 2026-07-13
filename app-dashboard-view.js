import { createDashboardSourceMetrics } from './app-dashboard-state.js';
import { setText } from './app-dom-utils.js';

export { setText } from './app-dom-utils.js';

export function initDashboardSourceSummary({
  root = globalThis.document,
  readSource,
  readManifest,
  readReadiness
} = {}) {
  const source = readSource?.();
  if (!source) {
    return;
  }

  const metrics = createDashboardSourceMetrics({
    source,
    manifest: readManifest?.(),
    readiness: readReadiness?.()
  });

  setText('[data-dashboard-source]', metrics.source, root);
  setText('[data-dashboard-ready]', metrics.ready, root);
  setText('[data-dashboard-review]', metrics.review, root);
  setText('[data-dashboard-export-readiness]', metrics.exportReadiness, root);
  setText('[data-dashboard-processing]', metrics.processing, root);
  setText('[data-dashboard-compatibility]', metrics.compatibility, root);
  setText('[data-dashboard-warnings]', metrics.warnings, root);
}
