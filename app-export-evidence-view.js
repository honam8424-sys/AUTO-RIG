import {
  formatFillRepairEvidence,
  formatRuntimeEvidence,
  formatVisualPreviewEvidence
} from './app-export-view-state.js';

export function createExportEvidenceRows(readiness, exportContract, { manifestIssueCount = 0 } = {}) {
  const psdCompatibility = exportContract?.binary?.compatibility;
  const handoffReady = readiness?.productionReady === true && manifestIssueCount === 0;
  const handoffStatus = handoffReady ? 'production-ready' : manifestIssueCount > 0 ? 'review-required' : readiness?.status || 'review-required';
  return [
    ['Runtime', readiness?.runtime?.runtime || readiness?.runtime?.mode || 'not configured'],
    ['Model evidence', formatRuntimeEvidence(readiness)],
    ['Visual preview', formatVisualPreviewEvidence(readiness)],
    ['Fill repair', formatFillRepairEvidence(readiness)],
    ['PSD parser', psdCompatibility?.ok ? 'passed' : 'not verified'],
    ['Handoff', handoffStatus]
  ];
}

export function renderExportEvidence(
  container,
  readiness,
  exportContract,
  { documentRef = globalThis.document, manifestIssueCount = 0 } = {}
) {
  if (!container) {
    return;
  }

  container.replaceChildren(
    ...createExportEvidenceRows(readiness, exportContract, { manifestIssueCount }).map(([label, value]) => {
      const row = documentRef.createElement('div');
      const term = documentRef.createElement('dt');
      const detail = documentRef.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      row.append(term, detail);
      return row;
    })
  );
}

export function renderPackageContents(container, items, { documentRef = globalThis.document } = {}) {
  if (!container || !Array.isArray(items)) {
    return;
  }

  container.replaceChildren(
    ...items.map((item) => {
      const article = documentRef.createElement('article');
      article.className = item.tone === 'warn' ? 'activity-item warning-row' : 'activity-item';

      const copy = documentRef.createElement('div');
      const title = documentRef.createElement('strong');
      title.textContent = item.title;
      const detail = documentRef.createElement('p');
      detail.textContent = item.detail;
      copy.replaceChildren(title, detail);

      const status = documentRef.createElement('span');
      status.className = item.tone === 'good' ? 'status good' : item.tone === 'warn' ? 'status warn' : 'status info';
      status.textContent = item.label;

      article.replaceChildren(copy, status);
      return article;
    })
  );
}
