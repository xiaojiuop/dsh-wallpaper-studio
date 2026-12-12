// 离线自检：用最小 DOM / React 桩加载 lib/client.js，跑一次 apply()，
// 断言纯壁纸版本的产物符合预期（壁纸层、alias 令牌、槽位注册），
// 并确认 Islands 浮岛皮肤已经彻底摘除。
// 用法：node scripts/selfcheck.cjs
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const bundle = fs.readFileSync(path.join(ROOT, 'lib', 'client.js'), 'utf8');

/* ---------------- 最小 DOM ---------------- */
function makeStyle() {
  return { id: '', dataset: {}, textContent: '' };
}
function makeEl(tag) {
  const styleMap = Object.create(null);
  return {
    tagName: tag,
    id: '',
    dataset: {},
    style: {
      setProperty(k, v) {
        styleMap[k] = v;
      },
      getPropertyValue(k) {
        return styleMap[k];
      },
      removeProperty(k) {
        delete styleMap[k];
      },
    },
    attributes: {},
    children: [],
    isConnected: true,
    setAttribute(k, v) {
      this.attributes[k] = String(v);
    },
    removeAttribute(k) {
      delete this.attributes[k];
    },
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null;
    },
    remove() {},
    append(child) {
      this.children.push(child);
    },
    appendChild(child) {
      this.children.push(child);
    },
    addEventListener() {},
    removeEventListener() {},
    contains() {
      return false;
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    matches() {
      return false;
    },
    closest() {
      return null;
    },
    getBoundingClientRect() {
      return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
    },
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() {
        return false;
      },
    },
    load() {},
    pause() {},
    play() {
      return Promise.resolve();
    },
    insertBefore(child, _ref) {
      this.children.unshift(child);
      return child;
    },
  };
}

const stylesById = Object.create(null);
const head = {
  children: [],
  append(el) {
    this.children.push(el);
    if (el.id) stylesById[el.id] = el;
  },
  appendChild(el) {
    this.append(el);
  },
};
const bodyEl = makeEl('body');
const documentStub = {
  head,
  body: bodyEl,
  documentElement: makeEl('html'),
  getElementById(id) {
    return stylesById[id] || null;
  },
  createElement(tag) {
    const el = makeEl(tag);
    if (tag === 'style') stylesById.__pending = el;
    return el;
  },
  createElementNS(_ns, tag) {
    return makeEl(tag);
  },
  addEventListener() {},
  removeEventListener() {},
  querySelector() {
    return null;
  },
  querySelectorAll() {
    return [];
  },
};

/* style 元素被 append 时按 id 登记 */
const origCreate = documentStub.createElement;
documentStub.createElement = function (tag) {
  const el = origCreate(tag);
  const origAppend = el.append;
  el.append = function (c) {
    origAppend.call(el, c);
  };
  return el;
};
head.append = function (el) {
  this.children.push(el);
  if (el.id) stylesById[el.id] = el;
};

/* ---------------- localStorage 桩 ---------------- */
const store = Object.create(null);
const localStorageStub = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => {
    store[k] = String(v);
  },
  removeItem: (k) => {
    delete store[k];
  },
};
const sessionStorageStub = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

/* ---------------- React / ReactDOM 桩 ---------------- */
const ReactStub = {
  createElement: () => null,
  useState: (v) => [v, () => {}],
  useEffect: () => {},
  useRef: () => ({ current: null }),
  useSyncExternalStore: (_sub, snap) => snap(),
  Component: class Component {
    constructor(props) {
      this.props = props || {};
      this.state = {};
    }
    setState() {}
  },
};
const ReactDOMStub = { createPortal: (el) => el };

/* ---------------- 图标集桩 ---------------- */
const primitivesStub = new Proxy(
  {},
  {
    get(target, prop) {
      if (prop === Symbol.toPrimitive || prop === 'then') return undefined;
      return function IconStub() {
        return null;
      };
    },
  },
);

/* ---------------- 运行 bundle ---------------- */
let registered = null;
const sandbox = {
  console,
  document: documentStub,
  window: null,
  localStorage: localStorageStub,
  sessionStorage: sessionStorageStub,
  navigator: { languages: ['zh-CN'], language: 'zh-CN', platform: 'Win32' },
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  requestAnimationFrame: (fn) => setTimeout(fn, 16),
  cancelAnimationFrame: () => {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  MutationObserver: class {
    observe() {}
    disconnect() {}
  },
  ResizeObserver: class {
    observe() {}
    disconnect() {}
  },
  Promise,
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
  indexedDB: null,
  __ModuleLoader__: {
    load(spec) {
      registered = spec;
    },
  },
  require: (id) => {
    if (id === 'react') return ReactStub;
    if (id === 'react-dom') return ReactDOMStub;
    if (id === '@deepseek-ai/dsh-client-ui-primitives') return primitivesStub;
    throw new Error('unexpected require: ' + id);
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bundle, sandbox, { filename: 'lib/client.js' });

if (!registered || registered.id !== 'dsh-wallpaper-studio') {
  throw new Error('bundle did not register under the expected id');
}

const mod = registered.factory((id) => {
  if (id === 'react') return ReactStub;
  if (id === 'react-dom') return ReactDOMStub;
  if (id === '@deepseek-ai/dsh-client-ui-primitives') return primitivesStub;
  throw new Error('unexpected require: ' + id);
});

/* ---------------- 假 ctx ---------------- */
const effects = [];
const registrations = [];
const injectedScopes = [];
const ctx = {
  logger: { warn() {}, info() {}, error() {} },
  effect(fn) {
    effects.push(fn);
  },
  locale: {
    bind: () => (k) => k,
    register: () => () => {},
    getSnapshot: () => ({ active: 'zh' }),
    subscribe: () => () => {},
  },
  layout: { selectPanel() {} },
  get: () => ({ selectPanel() {} }),
  slots: {
    inject(name, fn) {
      const res = typeof fn === 'function' ? fn() : null;
      registrations.push({ name, res });
    },
    register(options, component) {
      return { options, component };
    },
  },
  inject(names, fn) {
    injectedScopes.push({ names, scope: null });
    try {
      fn({ uiWorkspace: {}, workspaces: {}, contextMenus: {}, shortcuts: {} });
    } catch (err) {
      /* 服务缺失是可退化路径 */
    }
  },
};

mod.apply(ctx);

/* 跑一次 apply 投影 */
effects.forEach((fn) => {
  try {
    fn();
  } catch (err) {
    /* 兼容门等 effect 允许在桩环境里失败 */
  }
});

const tokensCss = (stylesById['dws-tokens'] || {}).textContent || '';
const baseCss = (stylesById['dws-base-style'] || {}).textContent || '';
const skinTag = head.children.find(
  (el) => el.dataset && el.dataset.plugin === 'dsh-islands-ui'
);

const checks = [
  ['token 样式表已写出', tokensCss.length > 0],
  ['基础样式表已写出', baseCss.length > 0],
  ['不再注入 Islands 皮肤样式表', !skinTag],
  ['不再产出任何 --isl-* 变量', !/--isl-/.test(tokensCss)],
  ['不再接管 data-islands-ui', !/data-islands-ui/.test(tokensCss)],
  ['亮色 alias 令牌已写出', /body\{[^}]*--dsw-alias-bg-layer-1:rgba\(/.test(tokensCss)],
  ['暗色 alias 令牌已写出', /body\[data-ds-dark-theme\][^{]*\{[^}]*--dsw-alias-bg-layer-1:rgba\(/.test(tokensCss)],
  ['alias 令牌带 !important', /--dsw-alias-bg-layer-1:rgba\([^)]*\)!important/.test(tokensCss)],
  ['主画布默认不遮底', /--dsw-alias-bg-base:rgba\(255,255,255,0\)!important/.test(tokensCss)],
  ['面板表面保持半透明', /--dsw-alias-bg-layer-1:rgba\(255,255,255,0\.78\)!important/.test(tokensCss)],
  ['主题色功能已移除（无强调色令牌）', !/--dsw-alias-brand-primary|--dsw-alias-state-business-primary|--dsw-alias-button-info-fill/.test(tokensCss)],
  ['已移除 colors 状态', !/settings\.colors|patch\.colors|colors:/.test(bundle)],
  ['进度条控件已实现（输入框 + 轨道）', /dws-prog__input/.test(bundle) && /dws-prog__track/.test(bundle) && /dws-prog__fill/.test(bundle)],
  ['进度条保留无障碍滑块语义', /role: 'slider'/.test(bundle) && /aria-valuenow/.test(bundle)],
  ['已无 range 滑块控件', !/type: 'range'/.test(bundle) && !/dws-slider/.test(bundle)],
  ['进度条控件容器已注册', /dws-progGrid/.test(bundle)],
  ['bundle 里不再引用皮肤工厂', !/__islandsSkinFactory/.test(bundle)],
  ['bundle 只 require react', !/require\((['"])(react-dom|@deepseek-ai\/dsh-client-ui-primitives)\1\)/.test(bundle)],
  ['合并后的设置分区已注册', registrations.some((r) => r.name === 'settings.section' && r.res && r.res.options && r.res.options.id === 'dsh-wallpaper-studio')],
  ['设置分区 label 是函数（宿主 resolveSlotLabel）', registrations.some((r) => r.name === 'settings.section' && typeof (r.res.options.label) === 'function')],
  ['设置分区 label 能取到中文标题', registrations.some((r) => {
    if (r.name !== 'settings.section') return false;
    try {
      return typeof r.res.options.label() === 'string';
    } catch {
      return false;
    }
  })],
  ['设置分区不依赖 inject（宿主只透传 close）', registrations.some((r) => r.name === 'settings.section' && r.res.options.inject === undefined)],
  ['模型选择器槽位已移除', !/conversation\.input\.model/.test(bundle)],
  ['模型选择器 CSS 已移除', !/isl-effortSlider/.test(bundle)],
  ['不再注册 sidebar.panellist', !registrations.some((r) => r.name === 'sidebar.panellist')],
  ['仍注册 main 面板', registrations.some((r) => r.name === 'main')],
  ['仍注册设置卡片槽位', registrations.some((r) => /plugins\.bundle\.config|settings\.plugin\.item/.test(r.name))],
  ['壁纸层已插入', bodyEl.children.some((c) => c.id === 'dws-bg')],
  ['壁纸层被标成启用', documentStub.documentElement.getAttribute('data-dws-active') === ''],
];

let failed = 0;
for (const [label, ok] of checks) {
  console.log((ok ? '  ok   ' : '  FAIL ') + label);
  if (!ok) failed += 1;
}
if (failed) {
  console.log('\n--- dws-tokens ---\n' + tokensCss.slice(0, 4000));
  process.exit(1);
}
console.log('\nselfcheck passed (' + checks.length + ' checks)');
