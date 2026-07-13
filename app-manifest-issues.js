export function createManualLayerNameIssues(layers) {
  const names = new Map();
  for (const layer of Array.isArray(layers) ? layers : []) {
    const name = String(layer?.adobeName || '').trim();
    if (!name) {
      continue;
    }

    names.set(name, (names.get(name) || 0) + 1);
  }

  const duplicates = Array.from(names.entries())
    .filter(([, count]) => count > 1)
    .map(([name]) => name);

  if (duplicates.length === 0) {
    return [];
  }

  return [
    {
      code: 'duplicate_adobe_layer_names',
      message: `Adobe layer names must be unique before PSD export: ${duplicates.join(', ')}.`,
      duplicateNames: duplicates
    }
  ];
}

export function preserveManualIssues(issues) {
  return Array.isArray(issues)
    ? issues.filter((issue) => ![
        'layers_required',
        'too_many_layers',
        'multiple_mouth_layers',
        'invalid_layer_names',
        'missing_required_articulated_layers',
        'duplicate_adobe_layer_names'
      ].includes(issue?.code))
    : [];
}

export function clearManualDeleteIssues(issues) {
  return Array.isArray(issues)
    ? issues.filter((issue) => issue?.code !== 'delete_all_layers_blocked')
    : [];
}
