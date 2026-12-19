import assert from 'node:assert/strict';
import test from 'node:test';
import { usesIOSOptics, splitOpticalFilter, separateViewportBloom } from './ios-optics.ts';

test('iOS pipeline includes Safari, iOS Chrome and desktop-mode iPad only', () => {
  for (const userAgent of ['iPhone AppleWebKit Version/26 Safari', 'iPhone AppleWebKit CriOS/146', 'iPad AppleWebKit']) {
    assert.equal(usesIOSOptics({ userAgent, platform: 'iPhone', maxTouchPoints: 5 }), true);
  }
  assert.equal(usesIOSOptics({ userAgent: 'Macintosh AppleWebKit Safari', platform: 'MacIntel', maxTouchPoints: 5 }), true);
  for (const browser of [
    { userAgent: 'Macintosh AppleWebKit Safari', platform: 'MacIntel', maxTouchPoints: 0 },
    { userAgent: 'Windows AppleWebKit Chrome', platform: 'Win32', maxTouchPoints: 10 },
    { userAgent: 'Android AppleWebKit Chrome Mobile', platform: 'Linux armv8l', maxTouchPoints: 5 },
  ]) assert.equal(usesIOSOptics(browser), false);
});

// Small DOM fixture: exercise clone/removal/reference rewriting without needing
// a browser in the unit suite; the real SVG graph is checked in browser QA.
class Node {
  parent?: Node;
  id = '';
  attrs: Record<string, string>;
  children: Node[];
  constructor(attrs: Record<string, string>, children: Node[] = []) {
    this.attrs = attrs;
    this.children = children;
    children.forEach(node => { node.parent = this; });
  }
  getAttribute(key: string) { return this.attrs[key] ?? null; }
  setAttribute(key: string, value: string) { this.attrs[key] = value; }
  cloneNode(): Node { return new Node({ ...this.attrs }, this.children.map(node => node.cloneNode())); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(node => node !== this); }
  querySelectorAll() { return this.children.filter(node => 'in' in node.attrs || 'in2' in node.attrs); }
}

test('split retains every primitive and strength, changing only the light input name', () => {
  const original = new Node({ width: '100%', height: '100%' }, [
    new Node({ result: 'beam', stdDeviation: '.35' }),
    new Node({ result: 'tubeSignal', scale: '38' }),
    new Node({ result: 'emissionKey', in: 'tubeSignal', values: '.29764 1.00128 .10108 0 -.55' }),
    new Node({ result: 'panelScatter', in: 'emissionKey', stdDeviation: '48' }),
    new Node({ in: 'tubeSignal', in2: 'panelScatter', mode: 'screen' }),
  ]);
  const before = JSON.stringify(original.children.map(node => node.attrs));
  const result = splitOpticalFilter(original as unknown as SVGFilterElement, 'fixture');
  assert.ok(result);
  assert.equal(result.signal.children.length + result.light.children.length, 5);
  assert.equal(result.signal.id, 'fixture-signal');
  assert.equal(result.light.id, 'fixture-light');
  assert.equal(result.light.children[0].getAttribute('in'), 'SourceGraphic');
  assert.equal(result.light.children[1].getAttribute('stdDeviation'), '48');
  assert.equal(result.light.children[2].getAttribute('in2'), 'panelScatter');
  assert.equal(JSON.stringify(original.children.map(node => node.attrs)), before);
});

test('unknown graphs are left untouched rather than losing an effect', () => {
  assert.equal(splitOpticalFilter(new Node({}, [new Node({ result: 'beam' })]) as unknown as SVGFilterElement, 'fixture'), null);
});

test('cold Reader keeps its viewport, light radii and input bindings, or falls back intact', () => {
  const windows = 'Windows NT 10.0; Win64; x64 Chrome/145.0.0.0';
  function mount(ua: string, id = 'magi-reader-display', supported = true, input = 'tubeSignal', collision = false) {
    const source = new Node({ width: '1392', height: '860' }, [
      new Node({ result: 'tubeSignal' }),
      new Node({ result: 'emissionKey', in: 'tubeSignal' }),
      ...['3.5', '22', '48'].map(radius => new Node({ in: 'emissionKey', stdDeviation: radius })),
      new Node({ in: input, mode: 'screen' }),
    ]);
    const passes: Node[] = [];
    let value = 'original';
    const root = {
      id, ownerDocument: {
        defaultView: { CSS: { supports: () => supported } },
        getElementById: () => collision ? {} : null,
      },
      style: { setProperty: (_key: string, next: string) => { value = next; } },
    };
    const filter = Object.assign(source, {
      id: 'viewport', isConnected: true, replaceWith: (...nodes: Node[]) => passes.push(...nodes),
    });
    separateViewportBloom(root as unknown as HTMLElement, filter as unknown as SVGFilterElement, '--tube', ua);
    return { value, passes };
  }
  const { passes, value } = mount(windows);
  assert.equal(value, 'url("#viewport-signal") url("#viewport-light")');
  assert.equal(passes.length, 2);
  assert.equal(passes[1].getAttribute('width'), '1392');
  assert.equal(passes[1].children[0].getAttribute('in'), 'SourceGraphic');
  assert.deepEqual(passes[1].children.slice(1, 4).map(n => n.getAttribute('stdDeviation')), ['3.5', '22', '48']);
  for (const fallback of [
    mount(windows, 'magi-home-display'), mount(windows, undefined, false),
    mount(windows, undefined, true, 'beam'), mount(windows, undefined, true, 'tubeSignal', true),
    mount('iPhone AppleWebKit'), mount('Android Chrome/145 Mobile'), mount('Windows NT 10.0; Firefox/145'),
  ]) assert.deepEqual(fallback, { value: 'original', passes: [] });
});
