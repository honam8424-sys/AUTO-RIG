export function renderPreviewHealthItems(root, items, { documentRef = root?.ownerDocument || globalThis.document } = {}) {
  const list = root.querySelector('[data-preview-health-list]');
  if (!list || !Array.isArray(items)) {
    return;
  }

  list.replaceChildren(...items.map((item) => createPreviewHealthArticle(item, { documentRef })));
}

export function createPreviewHealthArticle(item, { documentRef = globalThis.document } = {}) {
  const article = documentRef.createElement('article');
  article.className = item.tone === 'good' ? 'activity-item' : 'activity-item warning-row';

  const content = documentRef.createElement('div');
  const title = documentRef.createElement('strong');
  title.textContent = item.title;
  const detail = documentRef.createElement('p');
  detail.textContent = item.detail;
  content.replaceChildren(title, detail);

  const status = documentRef.createElement('span');
  status.className = item.tone === 'good' ? 'status good' : 'status warn';
  status.textContent = item.tone === 'good' ? 'Pass' : 'Review';

  article.replaceChildren(content, status);
  return article;
}
