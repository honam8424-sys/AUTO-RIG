export function createLayerRow(layer, { documentRef = globalThis.document } = {}) {
  const row = documentRef.createElement('tr');
  const warnings = Array.isArray(layer.warnings) ? layer.warnings : [];
  const note = layer.operatorNote || (warnings.length > 0 ? warnings[0].message : 'Layer is ready for PSD export.');
  const confidence = Number.isFinite(Number(layer.confidence)) ? `${Math.round(Number(layer.confidence) * 100)}%` : 'Review';

  const selectCell = documentRef.createElement('td');
  const checkbox = documentRef.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.dataset.layerId = layer.id;
  checkbox.setAttribute('aria-label', `Select ${layer.adobeName} layer`);
  selectCell.append(checkbox);
  row.append(selectCell);

  [String(layer.stackIndex), layer.adobeName, layer.category, confidence, note].forEach((value, index) => {
    const cell = documentRef.createElement('td');
    if (index === 1) {
      const input = documentRef.createElement('input');
      input.className = 'layer-name-input';
      input.dataset.layerId = layer.id;
      input.value = value;
      input.setAttribute('aria-label', `Edit Adobe layer name ${value}`);
      cell.append(input);
    } else if (index === 4) {
      const input = documentRef.createElement('input');
      input.className = 'layer-note-input';
      input.dataset.layerId = layer.id;
      input.maxLength = 240;
      input.value = value;
      input.setAttribute('aria-label', `Add correction note for ${layer.adobeName}`);
      cell.append(input);
    } else {
      cell.textContent = value;
    }
    row.append(cell);
  });

  const statusCell = documentRef.createElement('td');
  const status = documentRef.createElement('span');
  status.className = layer.status === 'ready' ? 'status good' : 'status warn';
  status.textContent = layer.status === 'ready' ? 'Ready' : 'Review';
  statusCell.append(status);
  row.append(statusCell);

  return row;
}
