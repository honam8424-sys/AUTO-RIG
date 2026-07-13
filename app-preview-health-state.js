import { collectPreparationLayerWarnings } from './app-preparation-state.js';

export function createPreviewHealthItems({ manifest, layerCount, readyCount, issueCount }) {
  const issues = Array.isArray(manifest?.issues) ? manifest.issues : [];
  const warnings = collectPreparationLayerWarnings(manifest);
  const items = [
    createHealthItem(
      'Separated layers',
      `${readyCount}/${layerCount} layers are ready for Adobe ordering review.`,
      readyCount === layerCount ? 'good' : 'warn'
    )
  ];

  if (issueCount === 0) {
    items.push(createHealthItem('Adobe checks', 'Layer names, mouth count, stack evidence, and warnings are clear.', 'good'));
    return items;
  }

  for (const issue of issues.slice(0, 3)) {
    items.push(createHealthItem(formatIssueTitle(issue), formatIssueMessage(issue), 'warn'));
  }

  if (warnings.length > 0) {
    items.push(
      createHealthItem(
        'Layer warnings',
        `${warnings.length} layer warning${warnings.length === 1 ? '' : 's'} remain visible before export.`,
        'warn'
      )
    );
  }

  return items.slice(0, 4);
}

export function createHealthItem(title, detail, tone) {
  return { title, detail, tone };
}

function formatIssueTitle(issue) {
  const code = String(issue?.code || '').replaceAll('_', ' ').trim();
  if (!code) {
    return 'Layer issue';
  }
  return code.charAt(0).toUpperCase() + code.slice(1);
}

function formatIssueMessage(issue) {
  return String(issue?.message || issue?.code || 'Review this layer issue before export.').slice(0, 180);
}
