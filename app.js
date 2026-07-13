import {
  readBatchRecord,
  readLayerManifest,
  readPreparationReadiness,
  readSelectedSource,
  storeLayerManifest,
  storePreparationResult
} from './app-session.js';
import { processArtworkSource } from './app-api-client.js';
import { initDashboardSourceSummary, setText } from './app-dashboard-view.js';
import { initExportPackage } from './app-export-view.js';
import { initPreviewLayerManifest } from './app-preview-manifest-view.js';
import { initPreviewSourceSummary } from './app-preview-source-view.js';
import { initProjectsPortfolio } from './app-projects-view.js';
import { initAppShell } from './app-shell.js';
import { initArtworkUpload } from './app-upload-workflow.js';
import { initSegmentedControls, initWorkbenchToolActions } from './app-workbench-tools.js';

initAppShell();
initArtworkUpload();
initDashboardSourceSummary({
  readSource: readSelectedSource,
  readManifest: readLayerManifest,
  readReadiness: readPreparationReadiness
});
initProjectsPortfolio({
  readSource: readSelectedSource,
  readManifest: readLayerManifest,
  readReadiness: readPreparationReadiness,
  readBatch: readBatchRecord,
  setText
});
initPreviewSourceSummary({
  readSource: readSelectedSource
});
initPreviewLayerManifest({
  readLayerManifest,
  readSelectedSource,
  processArtworkSource,
  storeLayerManifest,
  storePreparationResult
});
initExportPackage();
initWorkbenchToolActions();
initSegmentedControls();


