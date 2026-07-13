export function setText(selector, value, root = globalThis.document) {
  const element = root.querySelector(selector);
  if (element) {
    element.textContent = value;
  }
}
