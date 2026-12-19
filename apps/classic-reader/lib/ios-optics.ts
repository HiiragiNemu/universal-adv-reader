type BrowserIdentity = { userAgent: string; platform: string; maxTouchPoints: number };

/** Include iOS Chrome and desktop-mode iPad, but leave Android and desktop alone. */
export function usesIOSOptics(browser: BrowserIdentity): boolean {
  return /AppleWebKit/.test(browser.userAgent) &&
    (/iPhone|iPad|iPod/.test(browser.userAgent) ||
      (browser.platform === 'MacIntel' && browser.maxTouchPoints > 1));
}

/** Split at the existing signal/light boundary. Do not change any optical value.
 * WebKit's combined reference graph can magnify/crop the viewport at this depth.
 * Two bounded passes preserve registration, beam, displacement and all scatter
 * radii, while giving the light pass a fresh viewport-sized SourceGraphic.
 */
export function splitOpticalFilter(original: SVGFilterElement, prefix: string) {
  const split = Array.from(original.children).findIndex(node => node.getAttribute('result') === 'emissionKey');
  if (split < 1) return null;
  const signal = original.cloneNode(true) as SVGFilterElement;
  const light = original.cloneNode(true) as SVGFilterElement;
  signal.id = `${prefix}-signal`;
  light.id = `${prefix}-light`;
  Array.from(signal.children).slice(split).forEach(node => node.remove());
  Array.from(light.children).slice(0, split).forEach(node => node.remove());
  light.querySelectorAll('[in],[in2]').forEach(node => {
    for (const attribute of ['in', 'in2']) {
      if (node.getAttribute(attribute) === 'tubeSignal') node.setAttribute(attribute, 'SourceGraphic');
    }
  });
  return { signal, light };
}

/** On the measured Chromium path, feed all three light radii the completed
 * viewport once, rather than evaluating the lens graph inside each branch.
 * Only replace the mounted clone: its existing resize/dispose owner remains
 * responsible for both bounded filters, and the following glass stays intact. */
export function separateViewportBloom(
  root: HTMLElement, filter: SVGFilterElement, property: string, userAgent: string,
) {
  if (root.id !== 'magi-reader-display' || !/Windows NT /.test(userAgent)
      || !/(?:Chrome|Chromium)\/\d+/.test(userAgent) || /Mobile|Windows Phone/.test(userAgent)) return;
  const doc = root.ownerDocument;
  const id = filter.id;
  const chain = `url("#${id}-signal") url("#${id}-light")`;
  if (!filter.isConnected || !doc.defaultView?.CSS?.supports('filter', chain)
      || doc.getElementById(id + '-signal') || doc.getElementById(id + '-light')) return;

  const nodes = Array.from(filter.children);
  const start = nodes.findIndex(node => node.getAttribute('result') === 'emissionKey');
  if (start < 1 || nodes[start - 1].getAttribute('result') !== 'tubeSignal') return;
  // A future reference back across the boundary must keep the original graph.
  const available = new Set(['tubeSignal']);
  for (const primitive of nodes.slice(start)) {
    for (const node of [primitive, ...Array.from(primitive.querySelectorAll('[in],[in2]'))]) {
      for (const attribute of ['in', 'in2']) {
        const input = node.getAttribute(attribute);
        if (input !== null && !available.has(input)) return;
      }
    }
    const output = primitive.getAttribute('result');
    if (output) available.add(output);
  }
  const passes = splitOpticalFilter(filter, id);
  if (!passes) return;
  filter.replaceWith(passes.signal, passes.light);
  root.style.setProperty(property, chain);
}
