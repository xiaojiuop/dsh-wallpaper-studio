/**
 * sync-islands.mjs — 把 `dsh-islands-ui` 的浏览器半（皮肤本体）切进本插件，
 * 产出 `src/islands/client-slice.js`。
 *
 * 为什么切片而不是手抄：Islands 的 client.js 是一个 6800 行、自包含的惰性工厂
 * （样式表字面量 + 宿主走查器 + 十几个 React 组件全在文件里）。手抄等于重写，
 * 一定会漏细节；这里只做外科手术，逐段删除「不要的功能」，其余原样保留。
 *
 * 删除清单（用户明确不要截图里的东西）：
 *   · ModelPicker 组件与它的 CSS、槽位注入、「覆写模型选择器」设置开关、
 *     切换快捷键、localStorage 开关状态、COPY 里的对应文案；
 *   · 外层 `window.__ModuleLoader__.load(...)` 外壳（改由本插件统一打包）；
 *   · 正文自己那句 require('react' / 'react-dom' / primitives)。
 *
 * 用法：node scripts/sync-islands.mjs [--source <path/to/dsh-islands-ui/client.js>]
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url)).replace(/[\\/]scripts$/, '');
const OUT_DIR = resolve(ROOT, 'src/islands');
const OUT_FILE = resolve(OUT_DIR, 'client-slice.js');

const args = process.argv.slice(2);
const srcArg = args.indexOf('--source');
const SOURCE =
  srcArg >= 0 ? resolve(args[srcArg + 1]) : resolve(ROOT, '../dsh-islands-ui/client.js');

const report = [];

/** 删掉 [startNeedle, endNeedle] 之间（含两端）的一段，返回新文本。 */
function drop(source, startNeedle, endNeedle, label, keepEnd = false) {
  const start = source.indexOf(startNeedle);
  if (start < 0) throw new Error(`[sync-islands] 找不到起点：${label}`);
  const endAt = source.indexOf(endNeedle, start + startNeedle.length);
  if (endAt < 0) throw new Error(`[sync-islands] 找不到终点：${label}`);
  const end = keepEnd ? endAt : endAt + endNeedle.length;
  report.push(`${label}: -${end - start} 字符`);
  return source.slice(0, start) + source.slice(end);
}

/** 用正则删若干行（整行匹配，含换行）。 */
function dropLines(source, pattern, label) {
  const before = source.length;
  const next = source.replace(pattern, '');
  report.push(`${label}: -${before - next.length} 字符`);
  return next;
}

const raw = await readFile(SOURCE, 'utf8');

/* ---------------------------------------------------------------- 剥外壳 */

const HEAD_START = 'window.__ModuleLoader__.load({';
/* 外壳头一直到「图标集解构」结束：react / react-dom / primitives 三句 require
   都在这段里，由外层统一注入，正文不再自己解析平台模块。 */
const HEAD_END = "    } = require('@deepseek-ai/dsh-client-ui-primitives');\n";
const headStart = raw.indexOf(HEAD_START);
const headEnd = raw.indexOf(HEAD_END);
if (headStart < 0 || headEnd < 0) throw new Error('[sync-islands] 源文件不是预期的 Islands 懒加载外壳');
if (!raw.slice(headStart, headEnd).includes("id: 'dsh-islands-ui'")) {
  throw new Error('[sync-islands] 外壳里的 id 不是 dsh-islands-ui');
}
report.push(`模块外壳头: -${headEnd + HEAD_END.length - headStart} 字符`);

let body = raw.slice(headEnd + HEAD_END.length);

const FOOT = "\n  },\n});\n";
const footAt = body.lastIndexOf(FOOT);
if (footAt < 0) throw new Error('[sync-islands] 找不到模块外壳尾');
report.push(`模块外壳尾: -${body.length - footAt} 字符`);
body = body.slice(0, footAt) + '\n';

/* -------------------------------------------------------- 切掉模型选择器 */

/* 1. CSS：45-model-picker.css 整节（含紧随其后的分隔注释头）。 */
body = drop(
  body,
  '/* ---- 45-model-picker.css ---- */',
  '/* ---- 47-workspace-icon.css ---- */',
  'CSS · 模型选择器整节',
  true,
);

/* 2. CSS：按钮重置列表里那四行模型 / 推理等级选择器。CSS 在源码里是 JSON
   转义的单行字符串字面量（换行是字面 `\n` 两个字符），所以用普通字符串
   替换而不是正则的 \n。 */
const RESET_LINES = [
  'body[data-islands-ui] .isl-modelBack,',
  'body[data-islands-ui] .isl-effortReset,',
  'body[data-islands-ui] .isl-effortDot,',
  'body[data-islands-ui] .isl-effortSlider::-webkit-slider-thumb,',
];
for (let i = 0; i < RESET_LINES.length; i++) {
  const needle = RESET_LINES[i] + '\\n';
  const at = body.indexOf(needle);
  if (at < 0) throw new Error(`[sync-islands] 找不到 CSS 重置行：${RESET_LINES[i]}`);
  body = body.slice(0, at) + body.slice(at + needle.length);
  report.push(`CSS · 重置行 ${RESET_LINES[i].replace('body[data-islands-ui] .', '')}: -${needle.length} 字符`);
}

/* 3. 组件本体。 */
body = drop(
  body,
  '    const EMPTY_MENU_STATE = Object.freeze(',
  "      return h('div', { className: 'isl-model', ref: rootRef }, trigger, panel);\n    }\n",
  'ModelPicker 组件',
);

/* 4. 开关状态：常量、存储读写、React 订阅钩子。 */
body = drop(body, '    /** Off by default: the native selector keeps its options, team mode included. */\n    const MODEL_OVERRIDE_KEY = ', '    const DEFAULT_ACCENT = ', '模型覆盖存储常量', true);
body = drop(body, '    function readModelOverride() {', "    function shortcutKeys(id, fallback = '') {", '模型覆盖读写 + 钩子', true);
body = dropLines(body, /^ *const modelOverrideListeners = new Set\(\);\n/m, '模型覆盖订阅集合');
body = dropLines(body, /^ *let modelOverride = readModelOverride\(\);\n/m, '模型覆盖初始状态');
body = dropLines(body, /^ *let syncModelPickerOverride = null;\n/m, '模型覆盖同步句柄');
body = dropLines(body, /^ *syncModelPickerOverride\?\.\(\);\n/m, 'syncAttribute 里的同步调用');
body = dropLines(body, /^ *let modelDirectories;\n/m, 'modelDirectories 服务引用');

/* 5. 设置页里那行开关 + 它读的状态。 */
body = dropLines(body, /^ *const modelOverrideOn = useModelOverride\(\);\n/m, '设置页模型开关状态');
body = drop(
  body,
  "        h(\n          'div',\n          { className: 'isl-prefRow' },\n          h(\n            'div',\n            { className: 'isl-prefText' },\n            h('div', { className: 'isl-prefTitle' }, copy.modelOverride),",
  "        h(\n          'h3',\n          { className: 'isl-settingsGroupHead' },\n          h('div', { className: 'isl-settingsGroupTitle' }, copy.settingsGroupInput),",
  '设置页模型开关',
  true,
);

/* 6. 槽位注入整段（模型选择器 + 快捷键）。 */
body = drop(
  body,
  '          // The model picker override is opt-in.',
  "          // Take the workspace shortcut over at the shortcut service layer:",
  '模型选择器槽位注入',
  true,
);

/* 7. COPY 里配套的文案键。modelOverrideDesc 的值是下一行的字符串字面量，
   models/back/reset/loading/pick/empty/failed 同理 —— 用跨行正则整键删除。 */
body = dropLines(body, /^ *modelOverride: .*\n/gm, 'COPY · modelOverride');
body = dropLines(body, /^ *modelOverrideDesc:\n( *\x27[^\n]*\x27,\n)/gm, 'COPY · modelOverrideDesc');
body = dropLines(body, /^ *effort: .*\n/gm, 'COPY · effort');
body = dropLines(body, /^ *noEffort: .*\n/gm, 'COPY · noEffort');
body = dropLines(body, /^ *models: .*\n/gm, 'COPY · models');
body = dropLines(body, /^ *back: .*\n/gm, 'COPY · back');
body = dropLines(body, /^ *reset: .*\n/gm, 'COPY · reset');
body = dropLines(body, /^ *loading: .*\n/gm, 'COPY · loading');
body = dropLines(body, /^ *pick: .*\n/gm, 'COPY · pick');
body = dropLines(body, /^ *empty: .*\n/gm, 'COPY · empty');
body = dropLines(body, /^ *failed: .*\n/gm, 'COPY · failed');

/* 8. 设置入口合并：皮肤不再自己占一个设置分区，它的设置页由壁纸插件的
   `settings.section` 统一渲染（壁纸 + 皮肤同在一页，一处入口）。 */
body = drop(
  body,
  "        ctx.slots.inject('settings.section', () =>",
  "        ctx.slots.inject('settings.section.icon', () =>\n          ctx.slots.register({ name: 'settings.section.icon', id: 'islands-ui' }, IslandsSectionIcon),\n        );\n\n",
  '皮肤设置分区注册（合并进壁纸插件）',
);

/* 9. 收口：正文里不应再有平台模块 require。 */
if (/require\('/.test(body)) {
  const line = body.split('\n').findIndex((l) => l.includes("require('"));
  throw new Error(`[sync-islands] 正文第 ${line + 1} 行仍有 require()`);
}

/* ------------------------------------------------- 重新导出为普通函数 */

const exportAt = body.lastIndexOf('    return {\n      inject:');
if (exportAt < 0) throw new Error('[sync-islands] 找不到 skin 的对外接口');
const beforeExport = body.slice(0, exportAt);
const exportBlock = body.slice(exportAt).trim();
/* 把设置页组件一起交出去：壁纸卡片要把皮肤自己的设置项内嵌渲染，
   不再占一个独立的设置分区。`apply` 仍原样保留，挂到同一个 ctx 上。 */
const pluginObject = exportBlock
  .replace(/^return /, '')
  .replace('{\n      inject:', '{\n      SettingsPage: IslandsSettingsPage,\n      inject:')
  .replace(/;\s*$/, '');

const out = `/**
 * ⚠️ 生成文件，不要手改 —— 由 scripts/sync-islands.mjs 从 dsh-islands-ui 切出。
 * 源：${SOURCE.replace(/\\/g, '/')}
 *
 * Islands UI 的皮肤本体：样式表、宿主走查器、左侧轨道、顶栏、钉住会话区、
 * 脚注面板、平滑光标、强调色、工作区图标。相对上游只做了三件事：
 *   1. 去掉模型选择器（ModelPicker）及其槽位注入、快捷键、设置开关、CSS、文案；
 *   2. 去掉 __ModuleLoader__ 外壳，改成普通工厂函数；
 *   3. 平台模块（react / react-dom / 图标集）改由外层注入，正文不再 require。
 */

export function createIslandsSkin(React, ReactDOM, primitives) {
  const h = React.createElement;
  const {
    IconCheckOutlineRegular,
    IconChevronDownOutlineRegular,
    IconClockOutlineRegular,
    IconCordisPluginOutlineRegular,
    IconDataOutlineRegular,
    IconDownloadOutlineRegular,
    IconLayersOutlineMedium,
    IconPanelLeftOutlineRegular,
    IconPinFillRegular,
    IconPluginPinwheelOutlineRegular,
    IconPlusOutlineRegular,
    IconRefreshOutlineRegular,
    IconSettingsOutlineRegular,
    IconWarningTriangleOutlineRegular,
  } = primitives;

${beforeExport}
  return ${pluginObject};
}
`;

await mkdir(OUT_DIR, { recursive: true });
await writeFile(OUT_FILE, out, 'utf8');

console.log(`[sync-islands] -> src/islands/client-slice.js ${Buffer.byteLength(out, 'utf8')} bytes`);
for (const line of report) console.log(`[sync-islands]   ${line}`);
