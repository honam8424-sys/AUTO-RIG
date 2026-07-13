export const navigationItems = [
  ['dashboard', 'Dashboard', './index.html', 'nav-dashboard'],
  ['upload', 'Upload', './upload.html', 'nav-upload'],
  ['preview', 'Layer Preview', './preview.html', 'nav-preview'],
  ['projects', 'Projects', './projects.html', 'nav-projects'],
  ['export', 'Export', './export.html', 'nav-export']
];

const footerLabels = {
  dashboard: ['Mission mode', 'Layer preparation'],
  upload: ['Accepted sources', 'PNG, JPEG, WebP, AVIF, TIFF, BMP'],
  preview: ['Preview target', 'Layer validation'],
  projects: ['History mode', 'Evidence pending'],
  export: ['Package target', 'Adobe PSD']
};

export const pageHealth = {
  dashboard: {
    stage: 'Layer prep',
    accent: 'blue',
    signal: 'Pending',
    detail: 'Upload artwork to verify split, naming, and PSD readiness'
  },
  upload: {
    stage: 'Secure intake',
    accent: 'green',
    signal: '25 MB',
    detail: 'Raster artwork only'
  },
  preview: {
    stage: 'Review gate',
    accent: 'amber',
    signal: 'Manifest',
    detail: 'Layer evidence appears after Process Image'
  },
  projects: {
    stage: 'Portfolio',
    accent: 'violet',
    signal: 'Records',
    detail: 'Tracked source-to-PSD records'
  },
  export: {
    stage: 'Release',
    accent: 'cyan',
    signal: 'PSD',
    detail: 'Adobe contract waits for verified preparation evidence'
  }
};

export function initAppShell(root = globalThis.document) {
  const documentRef = root?.ownerDocument || globalThis.document;
  root.querySelectorAll('[data-sidebar]').forEach((sidebar) => {
    renderSidebar(sidebar);
  });

  root.querySelectorAll('.workspace').forEach((workspace) => {
    renderStatusRail(workspace, root.querySelector('[data-sidebar]')?.dataset.current || 'dashboard', { documentRef });
  });
}

export function renderSidebar(sidebar) {
  const current = sidebar.dataset.current || 'dashboard';
  const [footerLabel, footerValue] = footerLabels[current] || footerLabels.dashboard;

  sidebar.setAttribute('aria-label', 'Primary navigation');
  sidebar.innerHTML = `
    <a class="brand" href="./index.html" aria-label="AI Layer Studio dashboard">
      <span class="brand-mark" aria-hidden="true"></span>
      <span class="brand-copy">
        <strong>AI Layer Studio</strong>
        <span>Adobe-ready PSD prep</span>
      </span>
    </a>
    <nav>
      ${navigationItems
        .map(([key, label, href, className]) => {
          const active = key === current ? ' aria-current="page"' : '';
          return `<a class="nav-link ${className}" href="${href}"${active}>${label}</a>`;
        })
        .join('')}
    </nav>
    <div class="sidebar-footer">
      <span>${footerLabel}</span>
      <strong>${footerValue}</strong>
    </div>
  `;
}

export function renderStatusRail(workspace, current = 'dashboard', { documentRef = globalThis.document } = {}) {
  const health = pageHealth[current] || pageHealth.dashboard;
  const rail = documentRef.createElement('section');

  rail.className = `status-rail accent-${health.accent}`;
  rail.setAttribute('aria-label', 'Project quality status');
  rail.innerHTML = `
    <div>
      <span class="rail-kicker">${health.stage}</span>
      <strong>${health.detail}</strong>
    </div>
    <dl>
      <div>
        <dt>Signal</dt>
        <dd>${health.signal}</dd>
      </div>
      <div>
        <dt>Scope</dt>
        <dd>Artwork to PSD</dd>
      </div>
      <div>
        <dt>Gate</dt>
        <dd>Verified</dd>
      </div>
    </dl>
  `;

  workspace.insertBefore(rail, workspace.firstElementChild);
}
