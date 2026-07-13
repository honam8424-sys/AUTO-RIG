import { navigationItems } from './app-shell.js';

const toolActionRoutes = Object.fromEntries(
  navigationItems
    .filter(([key]) => key !== 'dashboard')
    .map(([key, , href]) => [key, href])
);

export function initWorkbenchToolActions(root = globalThis.document) {
  if (!root?.querySelectorAll) {
    return;
  }

  root.querySelectorAll('[data-tool-action]').forEach((button) => {
    button.addEventListener('click', () => {
      if (isWorkbenchButtonUnavailable(button)) {
        return;
      }

      const route = toolActionRoutes[button.dataset.toolAction];
      if (route) {
        window.location.href = route;
      }
    });
  });

  root.querySelectorAll('[data-focus-target]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = resolveWorkbenchTarget(button.dataset.focusTarget, root);
      if (isWorkbenchButtonUnavailable(button) || isWorkbenchTargetUnavailable(target)) {
        syncWorkbenchTargetButton(button, root, button.dataset.focusTarget);
        return;
      }

      focusWorkbenchTarget(button.dataset.focusTarget, root);
    });
  });

  root.querySelectorAll('[data-click-target]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = resolveWorkbenchTarget(button.dataset.clickTarget, root);
      if (isWorkbenchButtonUnavailable(button) || isWorkbenchTargetUnavailable(target)) {
        syncWorkbenchTargetButton(button, root, button.dataset.clickTarget);
        return;
      }

      target.click();
    });
  });

  syncWorkbenchTargetActions(root);
}

export function syncWorkbenchTargetActions(root = globalThis.document) {
  if (!root?.querySelectorAll) {
    return;
  }

  root.querySelectorAll('[data-focus-target]').forEach((button) => {
    syncWorkbenchTargetButton(button, root, button.dataset.focusTarget);
  });

  root.querySelectorAll('[data-click-target]').forEach((button) => {
    syncWorkbenchTargetButton(button, root, button.dataset.clickTarget);
  });
}

export function initSegmentedControls(root = globalThis.document) {
  if (!root?.querySelectorAll) {
    return;
  }

  root.querySelectorAll('.segmented-control').forEach((control) => {
    control.querySelectorAll('button').forEach((button) => {
      button.addEventListener('click', () => {
        if (isWorkbenchButtonUnavailable(button)) {
          return;
        }

        control.querySelectorAll('button').forEach((item) => {
          item.setAttribute('aria-pressed', String(item === button));
        });
      });
    });
  });
}

function focusWorkbenchTarget(selector, root) {
  const target = resolveWorkbenchTarget(selector, root);
  if (!target) {
    return;
  }

  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
  }

  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function syncWorkbenchTargetButton(button, root, selector) {
  const target = resolveWorkbenchTarget(selector, root);
  const disabled = isWorkbenchTargetUnavailable(target);
  button.disabled = disabled;
  button.setAttribute('aria-disabled', String(disabled));
  button.dataset.toolReady = disabled ? 'false' : 'true';
}

function isWorkbenchTargetUnavailable(target) {
  return !target || target.disabled === true || target.getAttribute?.('aria-disabled') === 'true';
}

function isWorkbenchButtonUnavailable(button) {
  return button?.disabled === true || button?.getAttribute?.('aria-disabled') === 'true';
}

function resolveWorkbenchTarget(selector, root) {
  return selector ? root.querySelector(selector) : null;
}
