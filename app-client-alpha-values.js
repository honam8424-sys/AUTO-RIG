export function normalizeOpacity(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 255;
  }

  return Math.max(0, Math.min(255, Math.round(numeric)));
}

export function normalizeCoverage(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 1;
  }

  return Math.max(0.01, Math.min(1, numeric));
}

export function clampDimension(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 1;
  }

  return Math.max(1, Math.min(4096, Math.trunc(numeric)));
}

export function clampOffset(value, max) {
  const numeric = Math.round(Number(value));
  if (!Number.isFinite(numeric)) {
    return 0;
  }

  return Math.max(0, Math.min(max, numeric));
}
