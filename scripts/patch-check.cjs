// Targeted regression test for the wallpaper foreground-token compatibility layer
// and the settings-card transparent button marker. Runs the built bundle in a VM.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const bundle = fs.readFileSync(path.join(ROOT, 'lib', 'client.js'), 'utf8');

function makeStyleEl() { return { id: '', dataset: {}, textContent: '' }; }
function makeEl(tag) {
  const styleMap = Object.create(null);
  return {
    tagName: tag.toUpperCase(), id: '', dataset: {},
    style: {
      setProperty(k, v) { styleMap[k] = v; },
      getPropertyValue(k) { return styleMap[k]; },
      removeProperty(k) { delete styleMap[k]; },
    },
    attributes: {}, children: [], isConnected: true,
    setAttribute(k, v) { this.attributes[k] = String(v); },
    removeAttribute(k) { delete this.attributes[k]; },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
    remove() {}, append(c) { this.children.push(c); }, appendChild(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {}, contains() { return false; },
    querySelector() { return null; }, querySelectorAll() { return []; }, matches() { return false; }, closest() { return null; },
    getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
    getClientRects() { return [{}]; },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    load() {}, pause() {}, play() { return Promise.resolve(); },
    insertBefore(c) { this.children.unshift(c); return c; },
  };
}

// ---- fake CSSOM: host + third-party rules that use background tokens as foreground ----
function makeRule(selectorText, decls, important) {
  const map = Object.assign(Object.create(null), decls);
  const imp = Object.assign(Object.create(null), important || {});
  return {
    selectorText,
    style: {
      getPropertyValue(p) { return map[p] || ''; },
      getPropertyPriority(p) { return imp[p] || ''; },
      setProperty(p, v, pr) { map[p] = v; if (pr) imp[p] = pr; else delete imp[p]; },
      _map: map,
    },
  };
}
const rules = [
  makeRule('.dshm_btnPrimary', { color: 'var(--dsw-alias-bg-layer-1)' }),
  makeRule('.dshm_iconSwitch[aria-checked="true"]', { color: 'var(--dsw-alias-bg-layer-1)' }),
  makeRule('.FywRda_tag[data-tone="solid"]', { color: 'var(--dsw-alias-bg-layer-3)', background: 'var(--dsw-alias-label-primary)' }),
  makeRule('.dsh-ig-save', { color: 'var(--dsw-alias-bg-layer-3,#fff)' }),
  makeRule('.dsm-workbuddy-pool-sortseg-on', { color: 'var(--dsw-alias-bg-base,#181818)' }),
  makeRule('.Dg_RgW_arrowArea', { fill: 'var(--dsw-specific-input-major)', stroke: 'var(--dsw-specific-input-major)' }),
  makeRule('.dsm-btn-primary', { color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-layer-1)' }),
  makeRule('.dshm_card', { 'background-color': 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)' }),
];
const media = { cssRules: [makeRule('.in-media', { color: 'var(--dsw-alias-bg-layer-2)' })] };
const hostSheet = { ownerNode: { dataset: {} }, cssRules: rules.concat([media]) };

const stylesById = Object.create(null);
const head = {
  children: [],
  append(el) { this.children.push(el); if (el.id) stylesById[el.id] = el; },
  appendChild(el) { this.append(el); },
};
const bodyEl = makeEl('body');
const navEl = makeEl('nav');
function makeNode(tag, cls, cs, parentNav) {
  const el = makeEl(tag);
  el.className = cls;
  el._cs = cs;
  el.closest = (sel) => (sel === 'nav' && parentNav ? navEl : null);
  return el;
}
const nPrimary = makeNode('button', 'dshm_btn btn dshm_btnPrimary', { backgroundColor: 'rgb(122, 170, 255)', backgroundImage: 'none' });
const nGhost = makeNode('button', 'dshm_btn', { backgroundColor: 'rgba(27, 28, 30, 0.2)', backgroundImage: 'none' });
const nSwitch = makeNode('button', 'PoE2lq_switch', { backgroundColor: 'rgb(249, 250, 251)', backgroundImage: 'none' });
const nNav = makeNode('button', 'AnXs9G_navCell AnXs9G_active', { backgroundColor: 'rgb(67, 69, 74)', backgroundImage: 'none' }, true);
const nTag = makeNode('span', 'FywRda_tag', { backgroundColor: 'rgb(249, 250, 251)', backgroundImage: 'none' });
nTag.setAttribute('data-tone', 'solid');
const nImageSave = makeNode('button', 'dsh-ig-save', { backgroundColor: 'rgb(249, 250, 251)', backgroundImage: 'none' });
const nTheme = makeNode('button', 'Iwzhua_themeCube Iwzhua_selected', { backgroundColor: 'color(srgb 0.262745 0.270588 0.290196)', backgroundImage: 'none' });
const dialogNodes = [nPrimary, nGhost, nSwitch, nNav, nTag, nImageSave, nTheme];
const dialog = makeEl('div');
dialog.querySelectorAll = (sel) => (sel.includes('button') ? dialogNodes : []);

const documentStub = {
  head, body: bodyEl, documentElement: makeEl('html'),
  styleSheets: [hostSheet], adoptedStyleSheets: [],
  getElementById(id) { return stylesById[id] || null; },
  createElement(tag) { return makeEl(tag); },
  createElementNS(_ns, tag) { return makeEl(tag); },
  addEventListener() {}, removeEventListener() {},
  querySelector(sel) { return sel === '[role="dialog"][data-shortcut-modal="settings"]' ? dialog : null; },
  querySelectorAll(sel) {
    if (sel === '[data-dws-glass]') return dialogNodes.filter((n) => n.hasAttribute('data-dws-glass'));
    return [];
  },
};

const ReactStub = { createElement: () => null, useState: (v) => [v, () => {}], useEffect: () => {}, useRef: () => ({ current: null }), useSyncExternalStore: (_s, snap) => snap(), Component: class { constructor(p) { this.props = p || {}; this.state = {}; } setState() {} } };
const store = Object.create(null);
const localStorageStub = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
let registered = null;
const sandbox = {
  console, document: documentStub, window: null, localStorage: localStorageStub, sessionStorage: localStorageStub,
  navigator: { languages: ['zh-CN'], language: 'zh-CN', platform: 'Win32' },
  setTimeout, clearTimeout, setInterval: () => 1, clearInterval: () => {},
  requestAnimationFrame: (fn) => setTimeout(fn, 16), cancelAnimationFrame: () => {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  MutationObserver: class { observe() {} disconnect() {} },
  ResizeObserver: class { observe() {} disconnect() {} },
  Promise, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, indexedDB: null,
  __ModuleLoader__: { load(spec) { registered = spec; } },
  require: (id) => { if (id === 'react') return ReactStub; throw new Error('unexpected require: ' + id); },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.getComputedStyle = (el) => el._cs || {};
vm.createContext(sandbox);
vm.runInContext(bundle, sandbox, { filename: 'lib/client.js' });

const mod = registered.factory((id) => { if (id === 'react') return ReactStub; throw new Error('unexpected require: ' + id); });
const effects = [];
const ctx = {
  logger: { warn() {}, info() {}, error() {} },
  effect(fn) { effects.push(fn); },
  locale: { bind: () => (k) => k, register: () => () => {}, getSnapshot: () => ({ active: 'zh' }), subscribe: () => () => {} },
  layout: { selectPanel() {} }, get: () => ({ selectPanel() {} }),
  slots: { inject(name, fn) { if (typeof fn === 'function') fn(); }, register(options, component) { return { options, component }; } },
  inject(names, fn) { try { fn({}); } catch (err) {} },
};
mod.apply(ctx);
const cleanups = effects.map((fn) => { try { return fn(); } catch (err) { return null; } });

const tokensCss = (stylesById['dws-tokens'] || {}).textContent || '';
const baseCss = (stylesById['dws-base-style'] || {}).textContent || '';
const checks = [];
const check = (label, ok) => checks.push([label, !!ok]);

check('light opaque bg-layer-1 written', /--dws-opaque-dsw-alias-bg-layer-1:#FFFFFF/.test(tokensCss));
check('dark opaque bg-layer-3 written', /body\[data-ds-dark-theme\][^{]*\{[^}]*--dws-opaque-dsw-alias-bg-layer-3:#1a1b1d/i.test(tokensCss));
check('dark opaque specific-input-major written', /--dws-opaque-dsw-specific-input-major:#1B1C1E/.test(tokensCss));
check('translucent token still rgba', /--dsw-alias-bg-layer-1:rgba\(255,255,255,0\.78\)!important/.test(tokensCss));
check('mobile primary foreground patched', rules[0].style.getPropertyValue('color') === 'var(--dws-opaque-dsw-alias-bg-layer-1)');
check('tag solid foreground patched', rules[2].style.getPropertyValue('color') === 'var(--dws-opaque-dsw-alias-bg-layer-3)');
check('image-gen save foreground patched keeping fallback', rules[3].style.getPropertyValue('color') === 'var(--dws-opaque-dsw-alias-bg-layer-3,#fff)');
check('workbuddy segment foreground patched', rules[4].style.getPropertyValue('color') === 'var(--dws-opaque-dsw-alias-bg-base,#181818)');
check('arrow fill patched', rules[5].style.getPropertyValue('fill') === 'var(--dws-opaque-dsw-specific-input-major)');
check('arrow stroke patched', rules[5].style.getPropertyValue('stroke') === 'var(--dws-opaque-dsw-specific-input-major)');
check('label-primary foreground untouched', rules[6].style.getPropertyValue('color') === 'var(--dsw-alias-label-primary)');
check('background declaration untouched', rules[6].style.getPropertyValue('background') === 'var(--dsw-alias-bg-layer-1)');
check('card background untouched', rules[7].style.getPropertyValue('background-color') === 'var(--dsw-alias-bg-layer-1)');
check('nested media rule patched', media.cssRules[0].style.getPropertyValue('color') === 'var(--dws-opaque-dsw-alias-bg-layer-2)');
check('glass attr on solid primary button', nPrimary.getAttribute('data-dws-glass') === '1');
check('glass attr on solid theme cube', nTheme.getAttribute('data-dws-glass') === '1');
check('glass attr on solid Tag pill', nTag.getAttribute('data-dws-glass') === '1');
check('glass attr on image-gen save', nImageSave.getAttribute('data-dws-glass') === '1');
check('translucent ghost button not marked', !nGhost.hasAttribute('data-dws-glass'));
check('switch excluded', !nSwitch.hasAttribute('data-dws-glass'));
check('nav button excluded', !nNav.hasAttribute('data-dws-glass'));
check('glass css rule present', /html\[data-dws-active\] \[data-dws-glass\]\{background:transparent!important/.test(baseCss));
check('image-gen fallback css present', /html\[data-dws-active\] \.dsh-ig-save\{background:transparent!important/.test(baseCss));

let failed = 0;
for (const [label, ok] of checks) {
  console.log((ok ? '  ok   ' : '  FAIL ') + label);
  if (!ok) failed++;
}

// teardown / cleanup restores every patched declaration and removes glass marks
cleanups.forEach((fn) => { if (typeof fn === 'function') fn(); });
check('teardown restores mobile primary color', rules[0].style.getPropertyValue('color') === 'var(--dsw-alias-bg-layer-1)');
check('teardown restores tag color', rules[2].style.getPropertyValue('color') === 'var(--dsw-alias-bg-layer-3)');
check('teardown restores nested media color', media.cssRules[0].style.getPropertyValue('color') === 'var(--dsw-alias-bg-layer-2)');
check('teardown removes glass marks', dialogNodes.every((n) => !n.hasAttribute('data-dws-glass')));
for (const [label, ok] of checks.slice(23)) {
  console.log((ok ? '  ok   ' : '  FAIL ') + label);
  if (!ok) failed++;
}
console.log(failed ? 'FAILED ' + failed : 'ALL PASS (' + checks.length + ')');
process.exit(failed ? 1 : 0);
