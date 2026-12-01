/**
 * build-client.mjs — 把 src/client.js（+ src/islands/client-slice.js）包成 DSH 的
 * 「惰性 CJS 闭包工厂」bundle。
 *
 * DSH 的 ClientModuleRegistry 只认这一种形状：脚本执行时调用
 *   window.__ModuleLoader__.load({ id, factory: (require) => { … } })
 * 注册工厂，所有副作用都推迟到工厂物化时发生。外置的平台模块（react 等）
 * 正是通过注入的那个 `require` 解析的 —— 缺了这层外壳，构建、类型、下载都正常，
 * 启动时才报 `loaded without registering "<pkg>" via __ModuleLoader__.load`。
 *
 * 本脚本零依赖。除了 banner / footer 外壳，它还负责把 Islands 皮肤切片拼进来：
 * 切片是 ESM 写法（`export function createIslandsSkin`），这里剥掉 `export `
 * 后包进一个 IIFE，于是两个半区共享同一个工厂作用域、同一份 React，各自的
 * 顶层 `const h` 也不会重名冲突。
 */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url)).replace(/[\\/]scripts$/, '');
const pkg = JSON.parse(await readFile(resolve(ROOT, 'package.json'), 'utf8'));
const PLUGIN_ID = pkg.name;

const source = await readFile(resolve(ROOT, 'src/client.js'), 'utf8');
const islands = await readFile(resolve(ROOT, 'src/islands/client-slice.js'), 'utf8');

const EXPORT = 'export function createIslandsSkin(';
if (!islands.includes(EXPORT)) {
  throw new Error('[build-client] src/islands/client-slice.js 缺少 createIslandsSkin 导出');
}

/* 剥掉 export 关键字，包进 IIFE，把工厂函数从闭包里取出来。 */
const islandsBody = islands.replace(EXPORT, 'function createIslandsSkin(');
const islandsBlock =
  '/* ---- Islands UI 皮肤（scripts/sync-islands.mjs 生成的切片） ---- */\n' +
  'var __islandsSkinFactory = (function () {\n' +
  islandsBody +
  '\nreturn createIslandsSkin;\n})();\n';

const banner =
  'window.__ModuleLoader__.load({ id: ' +
  JSON.stringify(PLUGIN_ID) +
  ', factory: (require) => {\n' +
  'var module = { exports: {} }; var exports = module.exports;\n';

const footer = '\nreturn module.exports; } });\n';

const bundle = banner + islandsBlock + source + footer;

await writeFile(resolve(ROOT, 'lib/client.js'), bundle, 'utf8');

const bytes = Buffer.byteLength(bundle, 'utf8');
console.log(
  '[build-client] lib/client.js ' +
    bytes +
    ' bytes — id=' +
    PLUGIN_ID +
    ' (islands slice ' +
    Buffer.byteLength(islandsBlock, 'utf8') +
    ' bytes)',
);
