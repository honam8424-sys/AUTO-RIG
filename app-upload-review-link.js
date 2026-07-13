const blockedReviewMessage = 'Process Image must create a layer manifest before review opens.';

export function initUploadReviewLink({
  root = globalThis.document,
  readManifest,
  hasPackageableManifest,
  onBlocked
} = {}) {
  const reviewLink = root.querySelector('[data-review-link]');
  const sync = () => syncUploadReviewLink(reviewLink, readManifest?.(), hasPackageableManifest);

  if (!reviewLink) {
    return sync;
  }

  reviewLink.addEventListener('click', (event) => {
    if (reviewLink.getAttribute('aria-disabled') !== 'true') {
      return;
    }

    event.preventDefault();
    onBlocked?.({
      tone: 'warn',
      statusText: 'Process required',
      message: blockedReviewMessage
    });
  });

  sync();
  return sync;
}

export function syncUploadReviewLink(reviewLink, manifest, hasPackageableManifest) {
  if (!reviewLink) {
    return;
  }

  if (hasPackageableManifest?.(manifest)) {
    reviewLink.href = './preview.html';
    reviewLink.removeAttribute('aria-disabled');
    reviewLink.removeAttribute('tabindex');
    reviewLink.removeAttribute('title');
    return;
  }

  reviewLink.removeAttribute('href');
  reviewLink.setAttribute('aria-disabled', 'true');
  reviewLink.setAttribute('tabindex', '-1');
  reviewLink.setAttribute('title', blockedReviewMessage);
}
