import { createProjectPortfolioState } from './app-project-portfolio-state.js';

export function initProjectsPortfolio({
  root = globalThis.document,
  documentRef = root?.ownerDocument || globalThis.document,
  readSource,
  readManifest,
  readReadiness,
  readBatch,
  setText
} = {}) {
  const list = root?.querySelector?.('[data-project-list]');
  if (!list) {
    return;
  }

  const state = createProjectPortfolioState({
    source: readSource(),
    manifest: readManifest(),
    readiness: readReadiness(),
    batch: readBatch()
  });

  setText?.('[data-project-package-ready]', state.packageReady, root);
  setText?.('[data-project-needs-review]', state.needsReview, root);
  setText?.('[data-project-analysis-lane]', state.analysisLane, root);
  list.replaceChildren(...state.rows.map((row) => createProjectRow(row, documentRef)));
}

function createProjectRow(row, documentRef) {
  const article = documentRef.createElement('article');
  const content = documentRef.createElement('div');
  const title = documentRef.createElement('strong');
  title.textContent = row.title;
  const detail = documentRef.createElement('span');
  detail.textContent = row.detail;
  content.replaceChildren(title, detail);

  const status = documentRef.createElement('span');
  status.className = `status ${row.tone || 'info'}`;
  status.textContent = row.status;
  article.replaceChildren(content, status);
  return article;
}
