import { createPsdRequest, downloadPreparationArchive } from './app-export-api.js';
import { createExportCheckItems } from './app-export-checks.js';
import { renderExportEvidence, renderPackageContents } from './app-export-evidence-view.js';
import { maxLayerCountForSubject, sanitizeClientFilename } from './app-layer-utils.js';
import {
  countPreparationManifestLayers,
  isProductionReadyPreparationManifest
} from './app-preparation-state.js';
import {
  countExportManifestIssues,
  createExportPackageContentItems,
  hasPackageableExportManifest
} from './app-export-view-state.js';
import { readLayerManifest, readPreparationReadiness, readPsdExportContract, readSelectedSource } from './app-session.js';
import { syncWorkbenchTargetActions } from './app-workbench-tools.js';

export function initExportPackage({ root = globalThis.document, documentRef = root?.ownerDocument || globalThis.document } = {}) {
  const createButton = root?.querySelector?.('[data-create-psd]');
  const filename = root?.querySelector?.('[data-export-filename]');
  const summary = root?.querySelector?.('[data-export-summary]');
  const strip = root?.querySelector?.('[data-export-strip]');
  const checks = root?.querySelector?.('[data-export-checks]');
  const status = root?.querySelector?.('[data-export-status]');
  const evidence = root?.querySelector?.('[data-export-evidence]');
  const packageContents = root?.querySelector?.('[data-package-contents]');

  if (!filename || !summary || !strip || !checks) {
    return;
  }

  const source = readSelectedSource();
  const manifest = readLayerManifest();
  const exportContract = readPsdExportContract();
  const readiness = readPreparationReadiness();

  if (!source || !hasPackageableExportManifest(manifest)) {
    filename.textContent = 'No processed artwork';
    summary.textContent = source
      ? 'Process Image must produce at least one reviewed layer before creating an Adobe-ready preparation package.'
      : 'Process an artwork image before creating an Adobe-ready preparation package.';
    strip.replaceChildren(
      createTag(source ? 'Layer evidence required' : 'Source required', documentRef),
      createTag('No packageable manifest', documentRef),
      createTag('No package contract', documentRef)
    );
    checks.replaceChildren(...createExportCheckItems({ manifest }).map((value) => createCheck(value, documentRef)));
    renderExportEvidence(evidence, null, null, { documentRef });
    renderPackageContents(packageContents, createExportPackageContentItems({ source: null, manifest: null }), { documentRef });
    if (status) {
      status.className = 'status warn';
      status.textContent = 'Pending';
    }
    if (createButton) {
      syncCreatePackageButton(createButton, null, root);
    }
    return;
  }

  const outputStem = sanitizeClientFilename(source.filename);
  const outputName = `${outputStem}.preparation-package.zip`;
  filename.textContent = outputName;
  const layerCount = countPreparationManifestLayers(manifest);
  const issueCount = countExportManifestIssues(manifest);
  const exportDisplayReady = isProductionReadyPreparationManifest(manifest, readiness);
  summary.textContent = `${source.filename} is prepared with ${layerCount} plus-prefixed layers, one PSD primary file, and companion metadata in a single delivery package.`;
  strip.replaceChildren(
    createTag(`${layerCount} layers`, documentRef),
    createTag(`${issueCount} warnings`, documentRef),
    createTag(exportContract ? 'PSD primary ready' : 'PSD refresh needed', documentRef),
    createTag('ZIP package', documentRef),
    createTag(exportDisplayReady ? 'Runtime ready' : 'Runtime review', documentRef)
  );
  renderExportEvidence(evidence, readiness, exportContract, { documentRef, manifestIssueCount: issueCount });
  renderPackageContents(packageContents, createExportPackageContentItems({ source, manifest, exportContract, readiness }), { documentRef });
  checks.replaceChildren(
    ...createExportCheckItems({
      manifest,
      exportContract,
      readiness,
      maxLayerCount: maxLayerCountForSubject(manifest.subjectType)
    }).map((value) => createCheck(value, documentRef))
  );

  if (status) {
    status.className = exportDisplayReady ? 'status good' : 'status warn';
    status.textContent = exportDisplayReady ? 'Pass' : 'Review';
  }

  if (createButton) {
    syncCreatePackageButton(createButton, () => createPreparationPackage({ source, manifest, filename, status }), root);
  }
}

export function syncCreatePackageButton(button, onCreatePackage, root = globalThis.document) {
  if (!button) {
    return;
  }

  const enabled = typeof onCreatePackage === 'function';
  button.disabled = !enabled;
  button.setAttribute?.('aria-disabled', String(!enabled));
  button.onclick = enabled
    ? () => {
        if (isCreatePackageButtonUnavailable(button)) {
          syncWorkbenchTargetActions(root);
          return;
        }

        onCreatePackage();
      }
    : null;
  syncWorkbenchTargetActions(root);
}

async function createPreparationPackage({ source, manifest, filename, status }) {
  if (status) {
    status.className = 'status info';
    status.textContent = 'Packaging';
  }

  try {
    const request = createPsdRequest(source, manifest, readPreparationReadiness());
    await downloadPreparationArchive(request, filename.textContent);

    if (status) {
      status.className = 'status good';
      status.textContent = 'Packaged';
    }
  } catch {
    if (status) {
      status.className = 'status warn';
      status.textContent = 'Blocked';
    }
  }
}

function createTag(value, documentRef) {
  const tag = documentRef.createElement('span');
  tag.textContent = value;
  return tag;
}

function createCheck(value, documentRef) {
  const item = documentRef.createElement('li');
  item.textContent = value;
  return item;
}

function isCreatePackageButtonUnavailable(button) {
  return button?.disabled === true || button?.getAttribute?.('aria-disabled') === 'true';
}
