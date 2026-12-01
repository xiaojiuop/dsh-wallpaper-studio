/**
 * smoke.mjs — 不装进宿主也能跑的最小冒烟：把 lib/client.js 当成宿主会加载的
 * 那样执行（只给 window.__ModuleLoader__），确认它注册了正确的 id、工厂能物化、
 * 导出的 apply 能在一个假 ctx 上跑完并注册出预期槽位。
 *
 * 与 selfcheck.cjs 的分工：selfcheck 带 DOM / IndexedDB 桩，断言样式表和令牌
 * 的产出内容；smoke 只碰模块边界与槽位契约，不出 DOM 也能过。
 *
 * 用法：node scripts/smoke.mjs
 */

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = dirname(fileURLToPath(import.meta.url)).replace(/[\\/]scripts$/, '');
const pkgId = JSON.parse(await readFile(resolve(ROOT, 'package.json'), 'utf8')).name;
const code = await readFile(resolve(ROOT, 'lib/client.js'), 'utf8');

const pass = [];
const failures = [];

/* ---------------- 加载：只提供 __ModuleLoader__ ---------------- */
const captured = { id: null, factory: null };
const win = {
  __ModuleLoader__: {
    load: (entry) => {
      captured.id = entry.id;
      captured.factory = entry.factory;
    },
  },
};
const sandbox = { window: win, console };
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'lib/client.js' });

if (captured.id !== pkgId) failures.push('registration id 与包名不一致（' + captured.id + '）');
else pass.push('bundle 以包名 ' + pkgId + ' 注册到 __ModuleLoader__');

/* ---------------- 平台模块桩 ---------------- */
/* 皮肤里有 class 组件（错误边界），所以 Component 必须是可 class extends 的构造器。 */
class ReactComponent {
  constructor(props) {
    this.props = props || {};
    this.state = {};
  }
  setState() {}
  forceUpdate() {}
}

const ReactStub = {
  createElement: (...args) => args,
  useState: (v) => [v, () => {}],
  useEffect: () => {},
  useLayoutEffect: () => {},
  useMemo: (fn) => fn(),
  useCallback: (fn) => fn,
  useRef: (v) => ({ current: v }),
  useSyncExternalStore: (sub, snap) => snap(),
  Component: ReactComponent,
  Fragment: 'fragment',
  createContext: (v) => ({ Provider: 'provider', _value: v }),
  useContext: (ctx) => ctx?._value,
};

const ReactDOMStub = {
  createPortal: (node) => node,
  flushSync: (fn) => fn(),
};

/* 图标集：皮肤在工厂里解构十几个图标，用 Proxy 一律返回占位组件。 */
const primitivesStub = new Proxy(
  {},
  {
    get(_t, prop) {
      if (prop === 'then') return undefined;
      return function StubIcon() {
        return null;
      };
    },
  },
);

const fakeRequire = (mod) => {
  if (mod === 'react') return ReactStub;
  if (mod === 'react/jsx-runtime') return { jsx: () => null, jsxs: () => null };
  if (mod === 'react-dom') return ReactDOMStub;
  if (mod === 'react-dom/client') return ReactDOMStub;
  if (mod === '@deepseek-ai/dsh-client-ui-primitives') return primitivesStub;
  throw new Error('unexpected require: ' + mod);
};

const mod = captured.factory(fakeRequire);

if (typeof mod.apply !== 'function') failures.push('工厂返回值缺 apply');
else pass.push('工厂返回值导出 apply');
if (typeof mod.name !== 'string' || mod.name === '') failures.push('工厂返回值缺 name');
else pass.push('工厂返回值导出 name=' + mod.name);
if (!Array.isArray(mod.inject)) failures.push('工厂返回值缺 inject 数组');
else pass.push('client inject=[' + mod.inject.join(', ') + ']');

/* ---------------- 假 ctx：验证槽位注册链路 ---------------- */
const disposers = [];
const registeredSlots = [];
const localeDicts = [];

const fakeCtx = {
  logger: { info() {}, warn() {}, error() {} },
  get(name) {
    return name === 'layout' ? { selectPanel() {} } : undefined;
  },
  effect(fn) {
    const d = fn();
    if (typeof d === 'function') disposers.push(d);
    return d;
  },
  on() {
    return () => {};
  },
  locale: {
    bind: () => (k) => k,
    register(ns, dict) {
      localeDicts.push({ ns, dict });
      return () => {};
    },
    getSnapshot: () => ({ active: 'zh', revision: 0 }),
    subscribe: () => () => {},
  },
  slots: {
    inject(name, cb) {
      if (typeof cb !== 'function') throw new Error('slots.inject 需要 callback');
      return cb();
    },
    register(options, Component) {
      registeredSlots.push({ options, Component });
      return () => {};
    },
  },
  inject(names, cb) {
    /* 皮肤用 ctx.inject 拉 uiWorkspace / workspaces / contextMenus / shortcuts；
       缺失是可退化路径，给空对象即可。 */
    try {
      cb({ uiWorkspace: {}, workspaces: {}, contextMenus: {}, shortcuts: {} });
    } catch {
      /* 允许皮肤在服务缺失时自行降级 */
    }
  },
};

try {
  mod.apply(fakeCtx);
  pass.push('apply 在假 ctx 上执行成功（无 DOM 环境自动降级）');
} catch (err) {
  failures.push('apply 抛错：' + err.message);
}

/* ---------------- 槽位契约 ---------------- */
const slotNames = registeredSlots.map((r) => r.options.name);

const expectSlots = ['plugins.bundle.config', 'settings.plugin.item', 'settings.section', 'main'];
for (const name of expectSlots) {
  if (!slotNames.includes(name)) failures.push('未注册槽位 ' + name);
  else pass.push('注册槽位 ' + name);
}

/* 皮肤已合并进来，不能再有第二个设置分区 */
const sections = registeredSlots.filter((r) => r.options.name === 'settings.section');
if (sections.length !== 1) failures.push('settings.section 应只注册一次（实际 ' + sections.length + '）');
else pass.push('settings.section 只注册一次（壁纸 + 皮肤合并入口）');

const section = sections[0];
if (section) {
  if (section.options.id !== mod.name) failures.push('settings.section 的 id 应等于包名');
  else pass.push('settings.section id=' + section.options.id);
  /* label 必须是函数：宿主用 resolveSlotLabel 取值，传字符串会原样显示成键名 */
  if (typeof section.options.label !== 'function') {
    failures.push('settings.section 的 label 必须是函数（否则侧栏显示成键名）');
  } else pass.push('settings.section label=' + section.options.label());
  if (typeof section.Component !== 'function') failures.push('settings.section 缺页面组件');
  else pass.push('settings.section 页面组件已注册');
}

/* 侧栏面板入口已移除，别再登记 */
if (slotNames.includes('sidebar.panellist')) failures.push('不应再注册 sidebar.panellist（入口已并入设置）');
else pass.push('未注册 sidebar.panellist（入口已并入设置）');

const page = registeredSlots.find((r) => r.options.name === 'main');
if (page) {
  if (page.options.key !== 'wallpaper-studio') failures.push('main 面板的 key 应等于壁纸入口 id');
  else pass.push('main key=wallpaper-studio');
  if (typeof page.Component !== 'function') failures.push('main 面板缺页面组件');
  else pass.push('main 面板页面组件已注册');
}

/* 0.2.x 走 plugins.bundle.config（key=包名），旧宿主走 settings.plugin.item（key=命名空间） */
const modernCard = registeredSlots.find((r) => r.options.name === 'plugins.bundle.config');
const legacyCard = registeredSlots.find((r) => r.options.name === 'settings.plugin.item');
if (modernCard && modernCard.options.key !== mod.name) {
  failures.push('plugins.bundle.config 的 key 应等于包名');
} else if (modernCard) pass.push('plugins.bundle.config key=' + modernCard.options.key);
if (legacyCard && legacyCard.options.key !== mod.name) {
  failures.push('settings.plugin.item 的 key 应等于插件命名空间');
} else if (legacyCard) pass.push('settings.plugin.item key=' + legacyCard.options.key);

const card = modernCard || legacyCard;
if (card) {
  if (card.options.locale !== mod.name) failures.push('槽位注册缺少 locale 绑定（卡片会静默不显示）');
  else pass.push('卡片槽位绑定 locale=' + card.options.locale);
  if (!card.options.label) failures.push('插件页标签缺 label');
  else pass.push('插件页标签 label=' + card.options.label);
  const face = card.options.inject();
  if (!face || !face.controller) failures.push('卡片 inject 面缺 controller');
  else if (typeof face.controller.getSnapshot !== 'function') failures.push('controller 缺 getSnapshot');
  else pass.push('卡片 inject 面提供 controller（getSnapshot / subscribe / patch）');
  if (face && (!face.controller.saveState || typeof face.controller.saveState.getSnapshot !== 'function')) {
    failures.push('controller 缺 saveState（保存状态无法显示）');
  } else if (face && typeof face.controller.save !== 'function') {
    failures.push('controller 缺 save（显式保存按钮无法落盘）');
  } else if (face) {
    pass.push('controller 提供显式保存（save / saveState）');
  }
  /* 主题色区块靠注入的 accentPicker 渲染，拿不到就退化成一行提示 */
  if (face && typeof face.accentPicker !== 'function') {
    failures.push('卡片 inject 面缺 accentPicker（主题色区块会退化成提示文字）');
  } else if (face) pass.push('卡片 inject 面提供 accentPicker（皮肤强调色选择器）');
  if (face && face.canOpenPanel !== true) failures.push('有布局服务时卡片应允许打开面板');
  else if (face) pass.push('卡片 inject 面提供 openPanel / canOpenPanel');
  if (page) {
    const pageFace = page.options.inject();
    if (!pageFace || !pageFace.controller) failures.push('面板页 inject 面缺 controller');
    else if (typeof pageFace.close !== 'function') failures.push('面板页 inject 面缺 close');
    else pass.push('面板页 inject 面提供 controller / close');
  }
}

/* ---------------- 词典 ---------------- */
if (localeDicts.length === 0) failures.push('未注册 locale 词典');
else {
  const dict = localeDicts[0].dict;
  pass.push('注册词典 namespace=' + localeDicts[0].ns);
  const zhKeys = Object.keys(dict.zh);
  const enKeys = Object.keys(dict.en);
  const missingEn = zhKeys.filter((k) => !(k in dict.en));
  const missingZh = enKeys.filter((k) => !(k in dict.zh));
  if (missingEn.length) failures.push('en 缺键：' + missingEn.join(', '));
  if (missingZh.length) failures.push('zh 缺键：' + missingZh.join(', '));
  if (!missingEn.length && !missingZh.length) pass.push('zh / en 词典键位一致（' + zhKeys.length + ' 键）');
}

/* ---------------- 卸载清理 ---------------- */
try {
  disposers.forEach((d) => d());
  pass.push('effect disposer 全部可执行（卸载不抛错）');
} catch (err) {
  failures.push('卸载抛错：' + err.message);
}

console.log(pass.map((m) => '  ✓ ' + m).join('\n'));
if (failures.length > 0) {
  console.log(failures.map((m) => '  ✗ ' + m).join('\n'));
  process.exit(1);
}
console.log('\n冒烟通过：' + pass.length + ' 项断言');
