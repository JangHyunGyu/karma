'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('normalizeKarmaHeading works without Element.prototype.replaceChildren (Chrome 70)', () => {
  const src = read('js/components.js');
  const start = src.indexOf('function normalizeKarmaHeading(heading)');
  const end = src.indexOf('\nfunction replaceEmojiIcons(', start);
  assert.ok(start > 0 && end > start, 'normalizeKarmaHeading must exist');

  class FakeNode {
    constructor(nodeType, text = '') {
      this.nodeType = nodeType;
      this.textContent = text;
      this.childNodes = [];
    }
    appendChild(child) {
      if (child && child.nodeType === 11) {
        this.childNodes.push(...child.childNodes);
        child.childNodes = [];
        return child;
      }
      this.childNodes.push(child);
      return child;
    }
  }
  class FakeElement extends FakeNode {
    constructor(tagName, classes = []) {
      super(1);
      this.tagName = tagName;
      this._classes = new Set(classes);
      this.classList = {
        contains: (c) => this._classes.has(c),
        add: (c) => { this._classes.add(c); },
      };
    }
    set className(val) {
      this._classes = new Set(String(val || '').split(/\s+/).filter(Boolean));
    }
    get className() {
      return [...this._classes].join(' ');
    }
  }
  const origSetter = Object.getOwnPropertyDescriptor(FakeNode.prototype, 'textContent');
  Object.defineProperty(FakeElement.prototype, 'textContent', {
    get() { return this.childNodes.map((n) => n.textContent || '').join(''); },
    set(val) {
      this.childNodes = val === '' ? [] : [new FakeNode(3, String(val))];
    },
  });
  void origSetter;

  const ctx = {
    Node: { TEXT_NODE: 3 },
    Element: FakeElement,
    document: {
      createDocumentFragment: () => new FakeNode(11),
      createElement: (tag) => new FakeElement(tag),
    },
    Array,
  };
  vm.runInNewContext(src.slice(start, end) + '\n;this.fn = normalizeKarmaHeading;', ctx);

  const heading = new FakeElement('H1');
  heading.replaceChildren = undefined;
  const icon = new FakeElement('SPAN', ['karma-inline-icon']);
  const text = new FakeNode(3, 'Korean Saju');
  heading.appendChild(icon);
  heading.appendChild(text);

  assert.doesNotThrow(() => ctx.fn(heading));
  assert.equal(heading.childNodes.length, 2);
  assert.equal(heading.childNodes[0], icon);
  assert.equal(heading.childNodes[1].className, 'karma-heading-text');
  assert.equal(heading.childNodes[1].textContent, 'Korean Saju');
});

test('karma browser-check.js polyfills replaceChildren on Element, Document, and DocumentFragment', () => {
  const src = read('js/browser-check.js');
  function Element() {}
  function Document() {}
  function DocumentFragment() {}
  const win = {
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 8.1.0; SM-G610F) Chrome/70.0.3538.110 Mobile Safari/537.36', platform: 'Linux', maxTouchPoints: 0 },
    location: { href: 'https://karma.archerlab.dev/index-en', protocol: 'https:' },
    document: {
      readyState: 'loading',
      documentElement: { lang: 'en' },
      addEventListener() {},
      createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    },
    Element, Document, DocumentFragment,
    addEventListener() {},
    Object, Array, String, RegExp, Math, JSON, Date, Error, TypeError, Uint8Array, Promise,
    setTimeout, clearTimeout,
  };
  win.window = win;
  win.self = win;
  vm.runInNewContext(src, win, { filename: 'js/browser-check.js' });

  for (const Ctor of [Element, Document, DocumentFragment]) {
    assert.equal(typeof Ctor.prototype.replaceChildren, 'function', `${Ctor.name}.prototype.replaceChildren must be polyfilled`);
  }
  const children = [{ nodeType: 1, id: 'stale' }];
  const host = Object.create(Element.prototype);
  Object.defineProperty(host, 'lastChild', { get: () => children[children.length - 1] || null });
  host.removeChild = (node) => {
    const idx = children.indexOf(node);
    if (idx >= 0) children.splice(idx, 1);
  };
  host.appendChild = (node) => { children.push(node); return node; };
  host.replaceChildren({ nodeType: 1, id: 'fresh' }, 'hello');
  assert.deepEqual(children, [{ nodeType: 1, id: 'fresh' }, { nodeType: 3, textContent: 'hello' }]);
});
