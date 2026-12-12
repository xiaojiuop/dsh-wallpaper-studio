/**
 * progress-check.cjs — 进度条控件的功能自检（不需要宿主、不需要浏览器）。
 *
 * 与 selfcheck.cjs 的分工：selfcheck 做静态断言（样式表、令牌、槽位），
 * 这里真的把组件函数跑起来，验证「输入框改数值 → 进度条实时跟着走」这条交互：
 *
 *   1. 输入框输入 → controller 状态立即变成该值，进度条宽度同步；
 *   2. 逐位输入（"4" → "45"）不会被 clamp 回写打断草稿；
 *   3. 越界输入被夹到 0..100；
 *   4. 点击轨道按坐标换算数值；
 *   5. 外部改值（恢复默认）后输入框回填规范值。
 *
 * 用一套极小的 React 桩：createElement 返回描述对象，组件函数配一份 hook 槽位表。
 * 用法：node scripts/progress-check.cjs
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const bundle = fs.readFileSync(path.join(ROOT, 'lib', 'client.js'), 'utf8');

/* ---------------- 最小 hook 运行时 ---------------- */
let activeHooks = null;

function makeHookBag() {
  return { slots: [], index: 0 };
}

const ReactStub = {
  createElement: function (type, props) {
    const children = Array.prototype.slice.call(arguments, 2);
    const flat = [];
    const push = function (v) {
      if (Array.isArray(v)) v.forEach(push);
      else if (v !== null && v !== undefined && v !== false) flat.push(v);
    };
    children.forEach(push);
    return { type: type, props: props || {}, children: flat };
  },
  useState: function (init) {
    const bag = activeHooks;
    const i = bag.index++;
    if (!(i in bag.slots)) bag.slots[i] = typeof init === 'function' ? init() : init;
    const set = function (v) {
      const next = typeof v === 'function' ? v(bag.slots[i]) : v;
      if (Object.is(next, bag.slots[i])) return;
      bag.slots[i] = next;
      bag.pending = true;
    };
    return [bag.slots[i], set];
  },
  useRef: function (init) {
    const bag = activeHooks;
    const i = bag.index++;
    if (!(i in bag.slots)) bag.slots[i] = { current: init };
    return bag.slots[i];
  },
  useEffect: function (fn, deps) {
    const bag = activeHooks;
    const i = bag.index++;
    const prev = bag.slots[i];
    const first = !prev;
    const changed =
      !deps || !prev || prev.deps.length !== deps.length || deps.some(function (d, k) { return !Object.is(d, prev.deps[k]); });
    if (first || changed) {
      bag.slots[i] = { deps: deps || [] };
      fn();
    }
  },
  useSyncExternalStore: function (_sub, snap) {
    return snap();
  },
  Component: class Component {
    constructor(props) {
      this.props = props || {};
      this.state = {};
    }
    setState() {}
  },
};

const ReactDOMStub = { createPortal: (node) => node, flushSync: (fn) => fn() };

/* ---------------- 加载 bundle ---------------- */
const captured = { id: null, factory: null };
const sandbox = {
  window: null,
  console,
  setTimeout,
  clearTimeout,
  __ModuleLoader__: {
    load(entry) {
      captured.id = entry.id;
      captured.factory = entry.factory;
    },
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bundle, sandbox, { filename: 'lib/client.js' });

const fakeRequire = (id) => {
  if (id === 'react') return ReactStub;
  if (id === 'react-dom') return ReactDOMStub;
  throw new Error('unexpected require: ' + id);
};

const mod = captured.factory(fakeRequire);

/* ---------------- 组件渲染（单层、按需） ---------------- */
function render(component, props) {
  const bag = makeHookBag();
  const previous = activeHooks;
  activeHooks = bag;
  let tree;
  try {
    tree = component(props);
  } finally {
    activeHooks = previous;
  }
  return {
    tree: tree,
    hooks: bag,
    rerender: function () {
      return render(component, props);
    },
  };
}

/* 深度优先找出所有满足条件的元素 */
function findAll(node, match, out) {
  const acc = out || [];
  if (!node || typeof node !== 'object') return acc;
  if (Array.isArray(node)) {
    node.forEach(function (n) { findAll(n, match, acc); });
    return acc;
  }
  if (match(node)) acc.push(node);
  if (node.children) node.children.forEach(function (n) { findAll(n, match, acc); });
  return acc;
}

const isTag = (name) => (node) => node && node.type === name;
const hasClass = (cls) => (node) => node && node.props && node.props.className === cls;
const isComponentNamed = (name) => (node) => typeof node.type === 'function' && node.type.name === name;

const results = [];
const check = function (label, ok, detail) {
  results.push({ label: label, ok: ok === true, detail: detail });
};

/* ---------------- 假 ctx：拿到真实 controller ---------------- */
const slots = [];
const ctx = {
  logger: { info() {}, warn() {}, error() {} },
  effect(fn) {
    try {
      const d = fn();
      return typeof d === 'function' ? d : undefined;
    } catch (err) {
      return undefined;
    }
  },
  on() {
    return () => {};
  },
  get(name) {
    return name === 'layout' ? { selectPanel() {} } : undefined;
  },
  locale: {
    bind: () => (k) => k,
    register: () => () => {},
    getSnapshot: () => ({ active: 'zh', revision: 0 }),
    subscribe: () => () => {},
  },
  slots: {
    inject(_name, cb) {
      return typeof cb === 'function' ? cb() : undefined;
    },
    register(options, Component) {
      slots.push({ options: options, Component: Component });
      return () => {};
    },
  },
  inject(_names, cb) {
    try {
      cb({});
    } catch (err) {
      /* 服务缺失可降级 */
    }
  },
};

mod.apply(ctx);

const cardSlot = slots.find(function (s) {
  return s.options.name === 'plugins.bundle.config' || s.options.name === 'settings.plugin.item';
});
check('找到壁纸卡片槽位', !!cardSlot);
const face = cardSlot.options.inject();
const controller = face.controller;
check('controller 可用', !!controller && typeof controller.getSnapshot === 'function');

const t = (key) => key;
const cardProps = { t: t, controller: controller, bare: true, canOpenPanel: false };

/* SettingsCard 用的是 useSyncExternalStore，每次渲染都取当前快照 */
let cardRender = render(cardSlot.Component, cardProps);
check('设置卡片能渲染出元素树', !!cardRender.tree && cardRender.tree.type === 'div');

let fields = findAll(cardRender.tree, isComponentNamed('ProgressField'));
check('渲染出 8 个进度条控件（4 项背景 + 4 档透明度）', fields.length === 8, '实际 ' + fields.length);

/* 找「壁纸可见度」那一格（第一个，0..100） */
const pickField = function (label) {
  return findAll(cardRender.tree, function (n) {
    return isComponentNamed('ProgressField')(n) && n.props.label === label;
  })[0];
};

const wallField = pickField('wallOpacity');
check('壁纸可见度控件存在', !!wallField);

/* 渲染一个进度条控件；轨道 ref 指向一个宽 200 的假元素 */
function mountField(node) {
  const bag = makeHookBag();
  const previous = activeHooks;
  activeHooks = bag;
  let tree;
  try {
    tree = node.type(node.props);
  } finally {
    activeHooks = previous;
  }
  const track = findAll(tree, hasClass('dws-prog__track'))[0];
  const trackRef = findAll(tree, function (n) {
    return n && n.props && n.props.className === 'dws-prog__track' && n.props.ref;
  })[0];
  const fakeTrack = {
    getBoundingClientRect() {
      return { left: 0, top: 0, right: 200, bottom: 8, width: 200, height: 8 };
    },
    setPointerCapture() {},
    releasePointerCapture() {},
  };
  if (trackRef && trackRef.props.ref) trackRef.props.ref.current = fakeTrack;
  return {
    tree: tree,
    hooks: bag,
    track: track,
    rerender: function () {
      return mountField(node);
    },
  };
}

/* --- 1) 输入框改值 → 状态与进度条同步 --- */
const before = controller.getSnapshot().wallOpacity;
let mounted = mountField(wallField);
check('初始进度条宽度与应用值一致', findAll(mounted.tree, hasClass('dws-prog__fill'))[0].props.style.width === before + '%', '期望 ' + before + '%');

const input = findAll(mounted.tree, hasClass('dws-prog__input'))[0];
check('输入框是 number 类型', input && input.type === 'input' && input.props.type === 'number');

input.props.onChange({ target: { value: '42' } });
check('输入 42 后状态立即变为 42', controller.getSnapshot().wallOpacity === 42, '实际 ' + controller.getSnapshot().wallOpacity);

/* 状态变了，卡片重渲染后进度条应跟着走 */
cardRender = cardRender.rerender();
mounted = mountField(pickField('wallOpacity'));
const fill = findAll(mounted.tree, hasClass('dws-prog__fill'))[0];
const thumb = findAll(mounted.tree, hasClass('dws-prog__thumb'))[0];
check('进度条宽度实时更新为 42%', fill.props.style.width === '42%', '实际 ' + fill.props.style.width);
check('滑块位置同步为 42%', thumb.props.style.left === '42%', '实际 ' + thumb.props.style.left);
check('进度条读屏值同步', findAll(mounted.tree, hasClass('dws-prog__track'))[0].props['aria-valuenow'] === 42);

/* --- 2) 逐位输入不被 clamp 回写打断 --- */
let m2 = mountField(pickField('wallOpacity'));
let in2 = findAll(m2.tree, hasClass('dws-prog__input'))[0];
in2.props.onChange({ target: { value: '4' } });
in2.props.onChange({ target: { value: '45' } });
check('逐位输入 4 → 45 生效', controller.getSnapshot().wallOpacity === 45, '实际 ' + controller.getSnapshot().wallOpacity);

/* --- 3) 越界输入被夹住 --- */
in2.props.onChange({ target: { value: '999' } });
check('输入 999 被夹到 100', controller.getSnapshot().wallOpacity === 100, '实际 ' + controller.getSnapshot().wallOpacity);
in2.props.onChange({ target: { value: '-20' } });
check('输入 -20 被夹到 0', controller.getSnapshot().wallOpacity === 0, '实际 ' + controller.getSnapshot().wallOpacity);

/* --- 4) 点击轨道按坐标换算 --- */
controller.patch({ wallOpacity: 50 });
cardRender = cardRender.rerender();
let m3 = mountField(pickField('wallOpacity'));
const trackEl = findAll(m3.tree, hasClass('dws-prog__track'))[0];
trackEl.props.onPointerDown({ clientX: 50, pointerId: 1, currentTarget: { setPointerCapture() {} } });
check('点轨道 25% 处 → 25', controller.getSnapshot().wallOpacity === 25, '实际 ' + controller.getSnapshot().wallOpacity);
trackEl.props.onPointerMove({ clientX: 150 });
check('拖动到 75% 处 → 75', controller.getSnapshot().wallOpacity === 75, '实际 ' + controller.getSnapshot().wallOpacity);
trackEl.props.onPointerUp({});
trackEl.props.onPointerMove({ clientX: 10 });
check('抬起后不再跟随指针', controller.getSnapshot().wallOpacity === 75, '实际 ' + controller.getSnapshot().wallOpacity);

/* --- 5) 键盘可调 --- */
let prevented = 0;
trackEl.props.onKeyDown({ key: 'ArrowRight', preventDefault() { prevented += 1; } });
check('方向键 +1', controller.getSnapshot().wallOpacity === 76, '实际 ' + controller.getSnapshot().wallOpacity);
trackEl.props.onKeyDown({ key: 'End', preventDefault() { prevented += 1; } });
check('End 到最大值', controller.getSnapshot().wallOpacity === 100, '实际 ' + controller.getSnapshot().wallOpacity);
check('键盘事件阻止了默认滚动', prevented === 2);

/* --- 6) 外部改值（恢复默认）后输入框回填 --- */
controller.reset();
cardRender = cardRender.rerender();
const m4 = mountField(pickField('wallOpacity'));
const in4 = findAll(m4.tree, hasClass('dws-prog__input'))[0];
check('恢复默认后输入框回填 100', in4.props.value === '100', '实际 ' + JSON.stringify(in4.props.value));

/* --- 7) 主题色确实不在了 --- */
check('设置状态里没有 colors 字段', !('colors' in controller.getSnapshot()), JSON.stringify(Object.keys(controller.getSnapshot())));

/* ---------------- 汇总 ---------------- */
let failed = 0;
for (const r of results) {
  console.log((r.ok ? '  ok   ' : '  FAIL ') + r.label + (r.ok || !r.detail ? '' : '（' + r.detail + '）'));
  if (!r.ok) failed += 1;
}
if (failed) {
  console.log('\nprogress-check failed: ' + failed + ' / ' + results.length);
  process.exit(1);
}
console.log('\nprogress-check passed (' + results.length + ' checks)');
