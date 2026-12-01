/**
 * dsh-wallpaper-studio — 浏览器半（client bundle 源文件）
 * -------------------------------------------------------------------------
 * 这个文件不是 ESM 模块，也不会被 tsc 编译：`scripts/build-client.mjs` 会把它
 * 原样包进 DSH 的「惰性 CJS 闭包工厂」外壳里（banner + intro + footer），产物是
 * `lib/client.js`。因此这里使用 `require('react')`，由外壳注入的 require 解析
 * 平台共享模块（react / react-dom / 图标集都是 platform.ts 白名单里的成员）。
 *
 * 本插件是「壁纸 + 皮肤」一体的：`src/islands/client-slice.js`（由
 * `scripts/sync-islands.mjs` 从 dsh-islands-ui 切出）提供浮岛皮肤本体，
 * 构建时被拼在同一个工厂作用域里，取用方式是下面这句 `__islandsSkinFactory(...)`。
 * 两半共用同一份设置卡片：壁纸滑块算出的 `--isl-*` / `--dsw-alias-*` 直接喂给
 * 皮肤表面，皮肤不再单独铺一层不透明画布，壁纸因此能从底下透出来。
 *
 * 设计边界（遵循 DSH 插件前端三条硬限制）：
 *  - 只用增量槽位：`plugins.bundle.config`（包详情页配置区，0.2.x）/ `settings.plugin.item`
 *    （旧版设置页，按 boot graph 自动二选一），以及 `main`（keyed，仅 key=wallpaper-studio，
 *    供设置卡片里的「面板」按钮打开整页控制台）；
 *  - 不替换 root / sidebar / rightbar / conversation 等父级 single 槽位；
 *  - 平台模块一律走外壳注入的 require。
 */

'use strict';

const React = require('react');
const ReactDOM = require('react-dom');
const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
const h = React.createElement;

const PLUGIN_ID = 'dsh-wallpaper-studio';
const NS = 'dsh-wallpaper-studio';
const PANEL_ID = 'wallpaper-studio';
const STYLE_ID = 'dws-base-style';
const TOKENS_STYLE_ID = 'dws-tokens';
const LAYER_ID = 'dws-bg';
const STORAGE_KEY = 'dsh-wallpaper-studio:v1';
const DB_NAME = 'dsh-wallpaper-studio-db';
const DB_STORE = 'media';
const HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';

/* ======================================================================
 * 文案
 * ==================================================================== */

const zh = {
  nav: '壁纸工作室',
  wallpaperStudio: '壁纸工作室',
  subtitle: '动态壁纸 · 主题色 · 透明度',
  toggle: '启用',
  offHint: '已关闭，界面恢复原生外观。',
  openPanel: '打开壁纸工作室全屏面板',
  panelShort: '面板',
  closePanel: '返回对话',
  enableWallpaper: '启用壁纸',
  panelHint: '入口在「设置 → 已安装插件 → 壁纸工作室」。所有改动即时生效并自动保存在这台电脑的浏览器里。',
  saveFailedDetail: '保存失败：改动只在本次会话生效，请检查浏览器存储权限或可用空间。',
  uploadFailed: '壁纸读取失败',
  shareMediaHint: '配置只保存在这台电脑的浏览器里，不会同步到其他设备。',
  secWallpaper: '动态壁纸',
  uploadImage: '上传图片',
  uploadVideo: '上传视频',
  urlPlaceholder: '或粘贴图片 / 视频直链',
  load: '加载',
  clear: '移除',
  current: '当前',
  none: '无壁纸',
  builtin: '内置动态',
  loading: '载入中…',
  uploadHint: '图片 JPG / PNG / WebP / GIF，视频 MP4 / WebM（静音循环播放）。文件只留在这台电脑的浏览器里，不会上传到任何服务器。',
  resetAll: '恢复默认',
  secEffect: '背景效果',
  wallOpacity: '壁纸可见度',
  blur: '背景模糊',
  uiBlur: '界面磨砂',
  scrim: '遮罩暗度',
  baseAlpha: '主背景遮底',
  fit: '缩放方式',
  cover: '填充',
  contain: '适应',
  tile: '平铺',
  secColor: '主题色',
  accent: '主色',
  base: '底色',
  panel: '面板色',
  skinUnavailable: '皮肤设置不可用',
  secAlpha: '界面通透',
  surfaceAlpha: '面板不透明度',
  inputAlpha: '输入框不透明度',
  menuAlpha: '弹层不透明度',
  hint: '壁纸铺在界面最底层，面板 / 输入框 / 弹层的不透明度可分别调。壁纸偏亮时把「遮罩暗度」调高一点，正文更清楚。想让正文压在图上也清楚、又不想把壁纸糊成一片，就调「界面磨砂」——它只模糊面板背后那一层。',
  wp_aurora: '极光流动',
  wp_midnight: '午夜星尘',
  wp_forest: '森林晨雾',
  wp_ember: '熔岩余烬',
  wp_rose: '樱粉暮色',
  wp_ice: '冰川微光',
};

const en = {
  nav: 'Wallpaper Studio',
  wallpaperStudio: 'Wallpaper Studio',
  subtitle: 'Dynamic wallpaper · theme colour · transparency',
  toggle: 'Enabled',
  offHint: 'Off — the native look is restored.',
  openPanel: 'Open the full Wallpaper Studio panel',
  panelShort: 'Panel',
  closePanel: 'Back to conversation',
  enableWallpaper: 'Turn wallpaper on',
  panelHint: 'Find it under Settings → Installed plugins → Wallpaper Studio. Changes apply instantly and stay in this browser.',
  saveFailedDetail: 'Save failed: changes last only for this session. Check browser storage permission or free space.',
  uploadFailed: 'Could not read the wallpaper',
  shareMediaHint: 'The configuration lives in this browser only; it is not synced to other devices.',
  secWallpaper: 'Wallpaper',
  uploadImage: 'Upload image',
  uploadVideo: 'Upload video',
  urlPlaceholder: 'or paste a direct image / video URL',
  load: 'Load',
  clear: 'Remove',
  current: 'Current',
  none: 'None',
  builtin: 'Built in',
  loading: 'Loading…',
  uploadHint: 'Images: JPG / PNG / WebP / GIF. Video: MP4 / WebM (muted loop). Files stay in this browser — nothing is uploaded anywhere.',
  resetAll: 'Reset everything',
  secEffect: 'Background effects',
  wallOpacity: 'Wallpaper visibility',
  blur: 'Background blur',
  uiBlur: 'Interface frost',
  scrim: 'Readability scrim',
  baseAlpha: 'Base canvas veil',
  fit: 'Scaling',
  cover: 'Fill',
  contain: 'Fit',
  tile: 'Tile',
  secColor: 'Theme colours',
  accent: 'Accent',
  base: 'Base',
  panel: 'Panel',
  skinUnavailable: 'Skin settings unavailable',
  secAlpha: 'Transparency',
  surfaceAlpha: 'Panel opacity',
  inputAlpha: 'Input opacity',
  menuAlpha: 'Menu opacity',
  hint: 'The wallpaper sits behind the whole UI; panel, input and menu opacities are independent. Raise the scrim when the wallpaper is bright. Interface frost blurs only the layer behind panels, so the wallpaper itself stays sharp; 12-24px is a good start.',
  wp_aurora: 'Aurora',
  wp_midnight: 'Midnight dust',
  wp_forest: 'Forest mist',
  wp_ember: 'Ember',
  wp_rose: 'Rose dusk',
  wp_ice: 'Ice glow',
};

/* ======================================================================
 * 默认值 / 内置壁纸
 * ==================================================================== */

const DEFAULT_SETTINGS = {
  enabled: true,
  colors: { accent: '', base: '', panel: '' },
  wallOpacity: 100,
  blurPx: 0,
  uiBlurPx: 18,
  scrim: 18,
  baseAlpha: 0,
  surfaceAlpha: 78,
  inputAlpha: 88,
  menuAlpha: 92,
  fit: 'cover',
  media: { kind: 'preset', preset: 'aurora' },
};

/** 内置动态壁纸：CSS 渐变 + 位移动画，零素材、零网络请求。 */
const BUILTIN = [
  {
    id: 'aurora',
    swatch: 'linear-gradient(125deg,#061726 0%,#0a4a5e 30%,#1f97a8 52%,#5b3f9e 76%,#061726 100%)',
  },
  {
    id: 'midnight',
    swatch: 'linear-gradient(140deg,#070a14 0%,#141b30 38%,#2b3350 62%,#070a14 100%)',
  },
  {
    id: 'forest',
    swatch: 'linear-gradient(135deg,#08180f 0%,#14402a 40%,#4f7d4a 64%,#08180f 100%)',
  },
  {
    id: 'ember',
    swatch: 'linear-gradient(130deg,#1b0a0c 0%,#5e1a16 38%,#c2552e 64%,#1b0a0c 100%)',
  },
  {
    id: 'rose',
    swatch: 'linear-gradient(135deg,#fff1f6 0%,#ffd6e5 42%,#f3b3cb 66%,#fff1f6 100%)',
  },
  {
    id: 'ice',
    swatch: 'linear-gradient(135deg,#eef5ff 0%,#d9e8ff 42%,#b9d3f0 66%,#eef5ff 100%)',
  },
];


/* ======================================================================
 * 小工具
 * ==================================================================== */

function clamp(n, min, max) {
  return n < min ? min : n > max ? max : n;
}

function num(v, fallback) {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function hexToRgb(hex) {
  if (typeof hex !== 'string') return null;
  let v = hex.trim().replace(/^#/, '');
  if (v.length === 3) v = v[0] + v[0] + v[1] + v[1] + v[2] + v[2];
  if (v.length === 8) v = v.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(v)) return null;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

function isHex(v) {
  return hexToRgb(v) !== null;
}

function rgba(hex, alpha) {
  const rgb = hexToRgb(hex) || [255, 255, 255];
  const a = clamp(num(alpha, 1), 0, 1);
  return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (Math.round(a * 1000) / 1000) + ')';
}

function mixHex(a, b, t) {
  const ca = hexToRgb(a) || [255, 255, 255];
  const cb = hexToRgb(b) || [255, 255, 255];
  const k = clamp(num(t, 0), 0, 1);
  const out = [0, 1, 2].map(function (i) {
    return Math.round(ca[i] * (1 - k) + cb[i] * k);
  });
  return (
    '#' +
    out
      .map(function (v) {
        return ('0' + v.toString(16)).slice(-2);
      })
      .join('')
  );
}

function escapeUrl(url) {
  return String(url).replace(/"/g, '%22').replace(/\\/g, '%5C');
}

function isVideoUrl(url) {
  return /\.(mp4|webm|mov|m4v)([?#]|$)/i.test(String(url));
}

/* ======================================================================
 * 设置规范化 / 持久化
 * ==================================================================== */

function normMedia(raw) {
  if (!raw || typeof raw !== 'object') return { kind: 'none' };
  const kind = raw.kind;
  if (kind === 'preset') {
    const id = BUILTIN.some((w) => w.id === raw.preset) ? raw.preset : 'aurora';
    return { kind: 'preset', preset: id };
  }
  if (kind === 'upload') {
    if (typeof raw.blobId !== 'string' || raw.blobId === '') return { kind: 'none' };
    return {
      kind: 'upload',
      blobId: raw.blobId,
      mediaType: raw.mediaType === 'video' ? 'video' : 'image',
      name: typeof raw.name === 'string' ? raw.name.slice(0, 120) : '',
    };
  }
  if (kind === 'url') {
    if (typeof raw.url !== 'string' || raw.url === '') return { kind: 'none' };
    return {
      kind: 'url',
      url: raw.url.slice(0, 2000),
      mediaType: raw.mediaType === 'video' || isVideoUrl(raw.url) ? 'video' : 'image',
    };
  }
  return { kind: 'none' };
}

function normSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const colors = src.colors && typeof src.colors === 'object' ? src.colors : {};
  const pick = (v) => (isHex(v) ? '#' + String(v).replace(/^#/, '').toUpperCase() : '');
  const fit = ['cover', 'contain', 'tile'].indexOf(src.fit) >= 0 ? src.fit : 'cover';
  return {
    enabled: src.enabled === undefined ? DEFAULT_SETTINGS.enabled : src.enabled !== false,
    colors: { accent: pick(colors.accent), base: pick(colors.base), panel: pick(colors.panel) },
    wallOpacity: clamp(num(src.wallOpacity, DEFAULT_SETTINGS.wallOpacity), 0, 100),
    blurPx: clamp(num(src.blurPx, DEFAULT_SETTINGS.blurPx), 0, 40),
    uiBlurPx: clamp(num(src.uiBlurPx, DEFAULT_SETTINGS.uiBlurPx), 0, 40),
    scrim: clamp(num(src.scrim, DEFAULT_SETTINGS.scrim), 0, 100),
    baseAlpha: clamp(num(src.baseAlpha, DEFAULT_SETTINGS.baseAlpha), 0, 100),
    surfaceAlpha: clamp(num(src.surfaceAlpha, DEFAULT_SETTINGS.surfaceAlpha), 0, 100),
    inputAlpha: clamp(num(src.inputAlpha, DEFAULT_SETTINGS.inputAlpha), 0, 100),
    menuAlpha: clamp(num(src.menuAlpha, DEFAULT_SETTINGS.menuAlpha), 0, 100),
    fit: fit,
    media: normMedia(src.media),
  };
}

function loadSettings() {
  if (!HAS_DOM) return normSettings(DEFAULT_SETTINGS);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return normSettings(DEFAULT_SETTINGS);
    return normSettings(JSON.parse(raw));
  } catch (err) {
    return normSettings(DEFAULT_SETTINGS);
  }
}

function saveSettings(settings) {
  if (!HAS_DOM) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch (err) {
    /* 隐私模式 / 配额满：内存态仍然生效，但要把失败告诉界面 */
    return false;
  }
}

/* ======================================================================
 * IndexedDB：壁纸 Blob 的原图存储（不占 localStorage 配额）
 * ==================================================================== */

function openDb() {
  return new Promise(function (resolve, reject) {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = function () {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
    };
    req.onsuccess = function () {
      resolve(req.result);
    };
    req.onerror = function () {
      reject(req.error || new Error('IndexedDB open failed'));
    };
  });
}

function idbPut(key, blob) {
  return openDb().then(function (db) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(blob, key);
      tx.oncomplete = function () {
        db.close();
        resolve(true);
      };
      tx.onerror = function () {
        db.close();
        reject(tx.error);
      };
    });
  });
}

function idbGet(key) {
  return openDb().then(function (db) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(key);
      req.onsuccess = function () {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = function () {
        db.close();
        reject(req.error);
      };
    });
  });
}

function idbDelete(key) {
  return openDb()
    .then(function (db) {
      return new Promise(function (resolve) {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(key);
        tx.oncomplete = function () {
          db.close();
          resolve(true);
        };
        tx.onerror = function () {
          db.close();
          resolve(false);
        };
      });
    })
    .catch(function () {
      return false;
    });
}

/* ======================================================================
 * 静态样式表（插件自己的命名空间 dws-*，不写裸选择器覆盖宿主）
 * ==================================================================== */

const SHEET = `
#${LAYER_ID}{position:fixed;inset:-48px;z-index:0;pointer-events:none;overflow:hidden;background-color:var(--dws-base-color,#111318);}
#${LAYER_ID}::before{content:"";position:absolute;inset:0;background-image:var(--dws-bg-image,none);background-position:center;background-repeat:var(--dws-repeat,no-repeat);background-size:var(--dws-fit,cover);opacity:var(--dws-wall-opacity,1);filter:blur(var(--dws-blur,0px));transition:opacity .22s ease,filter .22s ease,background-size .22s ease;}
#${LAYER_ID}>video{display:none;}
#${LAYER_ID}[data-video]>video{display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:var(--dws-wall-opacity,1);filter:blur(var(--dws-blur,0px));transition:opacity .22s ease,filter .22s ease;}
#${LAYER_ID}[data-video]::before{display:none;}
#${LAYER_ID}::after{content:"";position:absolute;inset:0;pointer-events:none;background:rgba(255,255,255,var(--dws-scrim,0));}
body[data-ds-dark-theme] #${LAYER_ID}::after,body[data-theme="dark"] #${LAYER_ID}::after,html[data-theme="dark"] #${LAYER_ID}::after{background:rgba(6,8,14,var(--dws-scrim,0));}

/* 内置动态壁纸：渐变 + 缓慢位移 */
#${LAYER_ID}[data-preset="aurora"]::before{background-image:linear-gradient(125deg,#061726 0%,#0a4a5e 30%,#1f97a8 52%,#5b3f9e 76%,#061726 100%);background-size:280% 280%;animation:dws-drift 34s ease-in-out infinite;}
#${LAYER_ID}[data-preset="midnight"]::before{background-image:linear-gradient(140deg,#070a14 0%,#141b30 38%,#2b3350 62%,#070a14 100%);background-size:300% 300%;animation:dws-drift 44s ease-in-out infinite reverse;}
#${LAYER_ID}[data-preset="forest"]::before{background-image:linear-gradient(135deg,#08180f 0%,#14402a 40%,#4f7d4a 64%,#08180f 100%);background-size:280% 280%;animation:dws-drift 38s ease-in-out infinite;}
#${LAYER_ID}[data-preset="ember"]::before{background-image:linear-gradient(130deg,#1b0a0c 0%,#5e1a16 38%,#c2552e 64%,#1b0a0c 100%);background-size:260% 260%;animation:dws-drift 26s ease-in-out infinite reverse;}
#${LAYER_ID}[data-preset="rose"]::before{background-image:linear-gradient(135deg,#fff1f6 0%,#ffd6e5 42%,#f3b3cb 66%,#fff1f6 100%);background-size:240% 240%;animation:dws-drift 40s ease-in-out infinite;}
#${LAYER_ID}[data-preset="ice"]::before{background-image:linear-gradient(135deg,#eef5ff 0%,#d9e8ff 42%,#b9d3f0 66%,#eef5ff 100%);background-size:240% 240%;animation:dws-drift 46s ease-in-out infinite reverse;}
@keyframes dws-drift{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
@media (prefers-reduced-motion:reduce){#${LAYER_ID}::before{animation:none!important}}

/* 壁纸生效时把宿主的整页底挖空，让壁纸透出来。
 *
 * 层级不用负 z-index：z-index:-1 的固定层在某些宿主 / 皮肤下会被背景填充压到
 * 看不见（DOM 里有、一个像素都不显示）。改用「壁纸和 #root 都进定位层，靠 DOM
 * 顺序决定前后」： #dws-bg 是 body 的第一个子节点，#root 在它后面，两者
 * z-index 都是 0，于是 #root 天然画在壁纸之上；而挂到 body 的浮层（菜单、弹窗
 * portal）也在 #root 之后，仍然在最上面。绝不使用 z-index:1，那会把 portal
 * 压到应用底下。
 * 壁纸层 pointer-events:none，抬高不会挡住任何交互。 */
html[data-dws-active]{background:transparent!important;}
html[data-dws-active] body{background-color:transparent!important;}
html[data-dws-active] #root{position:relative;z-index:0;background-color:transparent!important;}
html[data-dws-active][data-windows-titlebar] [class*="_frame"]{background:transparent!important;}
html[data-dws-active][data-windows-titlebar] [class*="_frame"]::before{background:transparent!important;}
/* 界面磨砂：只模糊「面板背后」那一层壁纸，壁纸本身保持清晰。宿主（DockKit
   / dsh-client-ui-layout）把面板画在 [class*="_tabHost_"] / [class*="_sidebarCol"] /
   [class*="_rightbarCol"] / [class*="_bottomRow"] 上，类名形态是 _tabHost_<hash>_<line>，
   取语义片段即可命中，不依赖 hash，宿主升级后依然有效。 */
html[data-dws-active] :is([class*="_tabHost_"],[class*="_sidebarCol"],[class*="_rightbarCol"],[class*="_bottomRow"],[class*="_float_"]){-webkit-backdrop-filter:blur(var(--dws-ui-blur,0px));backdrop-filter:blur(var(--dws-ui-blur,0px));}
/* 输入区并入同一档磨砂。之前漏了它，输入框和面板的模糊量因此对不上：
   面板有 backdrop-filter、输入卡没有，视觉上就像「输入框更清楚」。
   宿主里输入区带 _composer* / _inputScroll* 类名，皮肤把输入卡标成
   [data-composer-card]，两套标法都命中，宿主换类名也不会漏。 */
html[data-dws-active] :is([class*="_composer"],[class*="_input"],[data-composer-card],[data-input-scroll]){-webkit-backdrop-filter:blur(var(--dws-ui-blur,0px));backdrop-filter:blur(var(--dws-ui-blur,0px));}
/* backdrop-filter 会让元素变成 position:fixed 后代的包含块，而浮窗面板（_float_）正是
   fixed 定位：只要某列/某面板里存在浮窗（_floatingCell_），就摘掉它的磨砂，
   免得浮窗被推到偏移位置。 */
html[data-dws-active] :is([class*="_tabHost_"],[class*="_sidebarCol"],[class*="_rightbarCol"],[class*="_bottomRow"]):has([class*="_floatingCell_"]){-webkit-backdrop-filter:none;backdrop-filter:none;}

/* 设置卡片 */
.dws-card{margin:0 0 10px;padding:0;border-radius:14px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));background:var(--dsw-alias-bg-layer-2,#fff);overflow:hidden;}
.dws-head{display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;user-select:none;}
.dws-head__mark{width:30px;height:30px;border-radius:9px;flex:0 0 auto;background:linear-gradient(130deg,#1f97a8,#5b3f9e);}
.dws-head__tt{display:flex;flex-direction:column;gap:2px;min-width:0;}
.dws-head__title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary,inherit);}
.dws-head__sub{font-size:11px;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-head__right{margin-left:auto;display:flex;align-items:center;gap:8px;}
.dws-switch{position:relative;width:38px;height:22px;border-radius:11px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));background:var(--dsw-alias-bg-layer-3,#e9ebef);cursor:pointer;transition:background .18s ease;}
.dws-switch.is-on{background:var(--dsw-alias-brand-primary,#4176e6);border-color:transparent;}
.dws-switch__knob{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .18s ease;box-shadow:0 1px 2px rgba(0,0,0,.18);}
.dws-switch.is-on .dws-switch__knob{left:18px;}
.dws-body{padding:0 14px 14px;display:flex;flex-direction:column;gap:14px;}
.dws-off{padding:0 14px 14px;font-size:12px;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-sec{display:flex;flex-direction:column;gap:8px;}
.dws-sec__title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#5a6070);letter-spacing:.2px;}
.dws-row{display:flex;align-items:center;gap:10px;}
.dws-label{font-size:12px;color:var(--dsw-alias-label-secondary,#5a6070);min-width:92px;}
.dws-slider{flex:1;-webkit-appearance:none;appearance:none;height:4px;border-radius:2px;background:var(--dsw-alias-bg-layer-3,#e6e8ee);outline:none;accent-color:var(--dsw-alias-brand-primary,#4176e6);}
.dws-slider::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-brand-primary,#4176e6);cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.25);}
.dws-val{font-variant-numeric:tabular-nums;font-size:11px;color:var(--dsw-alias-label-tertiary,#8b909a);min-width:40px;text-align:right;}
.dws-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:28px;padding:0 11px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,inherit);font-size:12px;cursor:pointer;transition:background .16s ease,border-color .16s ease;}
.dws-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));}
.dws-btn--ghost{background:transparent;}
.dws-btn--primary{background:var(--dsw-alias-button-info-fill,#4176e6);color:#fff;border-color:transparent;}
.dws-btn--primary:hover{background:var(--dsw-alias-button-info-fill,#4176e6);filter:brightness(1.1);}
.dws-btn--danger{color:var(--dsw-alias-state-error-primary,#d34a4a);}
.dws-btn[disabled]{opacity:.55;cursor:default;}
.dws-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:8px;}
.dws-tile{position:relative;height:50px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));background-size:cover;background-position:center;cursor:pointer;overflow:hidden;padding:0;display:flex;align-items:flex-end;}
.dws-tile span{width:100%;padding:2px 6px;font-size:10px;text-align:left;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6);background:linear-gradient(transparent,rgba(0,0,0,.42));}
.dws-tile.is-on{outline:2px solid var(--dsw-alias-brand-primary,#4176e6);outline-offset:-2px;}
.dws-tile__none{height:50px;border-radius:9px;border:1px dashed var(--dsw-alias-border-l2,rgba(127,127,127,.3));background:transparent;color:var(--dsw-alias-label-tertiary,#8b909a);font-size:11px;cursor:pointer;display:flex;align-items:center;justify-content:center;}
.dws-tile__none.is-on{outline:2px solid var(--dsw-alias-brand-primary,#4176e6);outline-offset:-2px;color:var(--dsw-alias-label-primary,inherit);}
.dws-input{flex:1;height:28px;padding:0 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,inherit);font-size:12px;outline:none;min-width:0;}
.dws-input:focus{border-color:var(--dsw-alias-brand-primary,#4176e6);}
.dws-chips{display:flex;flex-wrap:wrap;gap:7px;}
.dws-chip{height:26px;padding:0 10px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.26));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#5a6070);font-size:11px;cursor:pointer;}
.dws-chip:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));}
.dws-note{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-note--warn{color:var(--dsw-alias-state-error-primary,#d34a4a);}
/* 内嵌的 Islands 皮肤设置页：去掉它自己的页面外壳，只留设置行 */
.dws-settingsPage{display:flex;flex-direction:column;gap:18px;padding:4px 0 32px;}
.dws-settingsPage .dws-card--bare{margin:0;}
.dws-settingsPage .isl-settingsPage{max-width:none;padding:0;}
.dws-settingsPage .isl-settingsPageHead{display:none;}
.dws-files{display:flex;flex-wrap:wrap;gap:7px;}
/* 当前壁纸的实时预览：和底层壁纸层用同一个 objectURL / 同一段渐变，
   改设置时立刻能看到效果，不用切回主界面确认。 */
.dws-preview{position:relative;width:100%;height:136px;border-radius:12px;overflow:hidden;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.24));background:var(--dsw-alias-bg-layer-3,#e9ebef);display:flex;align-items:center;justify-content:center;}
.dws-preview__media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background-size:cover;background-position:center;}
.dws-preview__none{position:relative;font-size:11px;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-preview__tag{position:absolute;left:8px;bottom:8px;height:18px;padding:0 7px;border-radius:9px;display:inline-flex;align-items:center;font-size:10px;color:#fff;background:rgba(12,14,18,.52);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);}

/* 左侧栏面板页：壁纸工作室 */
.dws-page{display:flex;flex-direction:column;height:100%;min-height:0;overflow:auto;background:var(--dsw-alias-bg-base,#f6f7f9);color:var(--dsw-alias-label-primary,inherit);-webkit-backdrop-filter:blur(16px) saturate(1.04);backdrop-filter:blur(16px) saturate(1.04);}
.dws-page__inner{display:flex;flex-direction:column;gap:18px;width:100%;max-width:1040px;margin:0 auto;box-sizing:border-box;padding:28px clamp(20px,4vw,48px) 56px;}
.dws-hero{display:flex;align-items:center;gap:14px;flex-wrap:wrap;}
.dws-hero__mark{display:flex;align-items:center;justify-content:center;width:44px;height:44px;flex:0 0 auto;border-radius:13px;color:#fff;background:linear-gradient(130deg,#1f97a8,#5b3f9e);box-shadow:0 8px 20px rgba(31,151,168,.22);}
.dws-hero__tt{display:flex;flex-direction:column;gap:2px;min-width:0;}
.dws-hero__title{margin:0;font-size:20px;line-height:1.3;font-weight:650;letter-spacing:.2px;color:var(--dsw-alias-label-primary,inherit);}
.dws-hero__sub{margin:0;font-size:12px;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-hero__actions{display:flex;align-items:center;gap:10px;margin-left:auto;}
.dws-hero__switch{display:flex;align-items:center;gap:8px;padding:4px 6px 4px 11px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));background:var(--dsw-alias-bg-layer-1,#fff);}
.dws-hero__switch>span{font-size:12px;color:var(--dsw-alias-label-secondary,#5a6070);}
.dws-banner{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));background:var(--dsw-alias-bg-layer-2,#fff);}
.dws-banner .dws-note{margin-right:auto;font-size:12px;}
.dws-openbtn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:28px;padding:0 9px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary,#5a6070);font-size:11px;cursor:pointer;}
.dws-openbtn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));color:var(--dsw-alias-label-primary,inherit);}

/* 面板里把原卡片的六个分区摊成卡片网格：壁纸与导入导出通栏，中间两列 */
.dws-card--bare{margin:0;background:transparent;border:0;border-radius:0;overflow:visible;}
.dws-card--bare .dws-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;padding:0;align-items:start;}
.dws-card--bare .dws-body>.dws-sec{display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:16px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 1px 2px rgba(16,24,40,.04);}
.dws-card--bare .dws-body>.dws-sec:first-child,.dws-card--bare .dws-body>.dws-sec:last-child,.dws-card--bare .dws-body>.dws-note{grid-column:1/-1;}
.dws-card--bare .dws-sec__title{font-size:13px;font-weight:650;}
@media (max-width:900px){.dws-card--bare .dws-body{grid-template-columns:1fr;}.dws-hero__actions{width:100%;margin-left:0;justify-content:flex-end;}}
`;

/* ======================================================================
 * 应用层：壁纸元素 / token 覆盖 / 主题色
 * ==================================================================== */

let layerEl = null;
let videoEl = null;
let objectUrl = null;
let objectKey = null;
let mediaSeq = 0;
let mediaCache = Object.create(null);
let baseColor = '#111318';

function ensureBaseStyle() {
  if (!HAS_DOM) return;
  const existing = document.getElementById(STYLE_ID);
  if (existing) {
    /* HMR / 热更新时旧 <style> 会留着；sheet 变了就刷新，否则新 CSS 永不生效 */
    if (existing.textContent !== SHEET) existing.textContent = SHEET;
    return;
  }
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.dataset.plugin = PLUGIN_ID;
  el.textContent = SHEET;
  document.head.append(el);
}

function ensureLayer() {
  if (!HAS_DOM) return null;
  if (layerEl && layerEl.isConnected) return layerEl;
  const el = document.createElement('div');
  el.id = LAYER_ID;
  el.dataset.plugin = PLUGIN_ID;
  el.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(el, document.body.firstChild);
  layerEl = el;
  videoEl = null;
  return el;
}

function themeModeColor(settings, role, mode) {
  const picked = settings.colors && settings.colors[role];
  if (picked) return picked;
  if (role === 'accent') return mode === 'dark' ? '#679EFE' : '#4176E6';
  if (role === 'base') return mode === 'dark' ? '#151517' : '#FFFFFF';
  return mode === 'dark' ? '#1B1C1E' : '#FFFFFF';
}

/**
 * 把设置投影成一组 CSS 自定义属性（宿主的设计令牌 alias 层）。
 * 一切与主题相关的属性都走 alias 层，深色模式单独一组声明，`!important`
 * 只作用在这些变量上，避免和宿主自己的主题表打架。
 */
function modeTokens(settings, mode) {
  const base = themeModeColor(settings, 'base', mode);
  const panel = themeModeColor(settings, 'panel', mode);
  const accent = themeModeColor(settings, 'accent', mode);
  /* 主背景蒙层：0% = 不遮底（壁纸从主背景透出来），100% = 完全盖住壁纸。
     注意别写成 1 - x/100，那样默认值 0 会让底板全不透明，壁纸等于白装。 */
  const baseAlpha = clamp(settings.baseAlpha, 0, 100) / 100;
  const sA = clamp(settings.surfaceAlpha, 0, 100) / 100;
  const iA = clamp(settings.inputAlpha, 0, 100) / 100;
  const mA = clamp(settings.menuAlpha, 0, 100) / 100;

  const l2 = mixHex(panel, base, 0.08);
  const l3 = mixHex(panel, base, 0.14);
  const mod = mixHex(panel, base, 0.06);
  const side = mixHex(panel, base, 0.04);

  const tokens = {
    '--dsw-alias-bg-base': rgba(base, baseAlpha),
    '--dsw-alias-bg-layer-1': rgba(panel, sA),
    '--dsw-alias-bg-layer-2': rgba(l2, sA),
    '--dsw-alias-bg-layer-3': rgba(l3, sA),
    '--dsw-alias-bg-overlay': rgba(mixHex(panel, base, 0.1), sA),
    '--dsw-alias-bg-module-platform': rgba(mod, sA),
    '--dsw-specific-sidebar-fill': rgba(side, sA),
    '--dsw-specific-bubble': rgba(panel, Math.min(1, sA + 0.06)),
    '--dsw-alias-fill-l1': rgba(mod, sA),
    '--dsw-alias-fill-l2': rgba(mixHex(panel, base, 0.1), sA),
    '--dsw-specific-menu': rgba(l3, mA),
    '--dsw-menu-surface-fill': rgba(l3, mA),
    '--dsw-specific-input-major': rgba(panel, iA),
    '--dsw-alias-brand-primary': accent,
    '--dsw-alias-state-business-primary': accent,
    '--dsw-alias-button-info-fill': accent,
  };

  /* ---- 皮肤表面层：Islands ----
   *
   * 内嵌的 Islands 皮肤不走宿主的 alias 层，它自备一套 `--isl-canvas /
   * --isl-surface*` 直接画背景：`body` 一条 `background-color: var(--isl-canvas)
   * !important`，画布框、中心列、侧栏抽屉又各画一遍。整页因此是一块不透明
   * 实色，把壁纸层整个盖住 —— 这就是「开了皮肤壁纸就没了」的原因。
   *
   * 关键点：这些 `--isl-*` 变量在皮肤样式表里没有任何一处 !important，而它自己
   * 那几条 `background: var(--isl-canvas)` 是引用式的。所以只要在
   * `body[data-islands-ui]` 上按当前透明度重算同名变量，皮肤自己的规则就自动
   * 变成半透明 —— 不用逐条覆盖它的选择器。两层由此合成一条链路：
   * 滑块 → `--isl-*` / `--dsw-alias-*` → 皮肤表面，壁纸从底下透出来。
   *
   * 顺带白拿一层：皮肤样式表把 `--dsw-alias-bg-base`、`--dsw-alias-bg-layer-1/2/3`、
   * `--dsw-alias-bg-overlay` 等全指到 `var(--isl-surface)`（那个选择器比我们的
   * `body` 更具体，会赢），于是它的 alias 令牌也跟着我们算出的半透明值走，天然一致。
   *
   * 关掉壁纸或卸载插件时整块 `#dws-tokens` 被删，皮肤立刻恢复原来的实色外观。
   */
  const islands = {
    /* 画布：就是「主背景遮底」那一档，0% 时完全让开，壁纸整幅透出 */
    '--isl-canvas': rgba(base, baseAlpha),
    /* 浮岛表面：面板不透明度；越往里嵌的层越薄一点，避免层层叠加糊成实色 */
    '--isl-surface': rgba(panel, sA),
    '--isl-surface-muted': rgba(l2, sA * 0.92),
    '--isl-surface-sunken': rgba(l3, sA * 0.84),
  };

  /* Islands 把宿主 alias 层整体重定向到它自己的 `var(--isl-surface)`（那个选择器
     比我们的 `body` 更具体，会赢）。若不接管，输入框 / 弹层 / 代码块会全部塌成
     同一个不透明度，「输入框不透明度」「弹层不透明度」这两个滑块等于失效。
     这里在同等特异性的 `body[data-islands-ui]` 上再用 !important 铺一遍，把
     三档各自的值还回去。 */
  Object.keys(tokens).forEach(function (k) {
    islands[k] = tokens[k];
  });
  islands['--dsw-alias-markdown-code-block'] = rgba(l3, sA * 0.9);
  islands['--dsw-alias-markdown-code-block-banner'] = rgba(l3, sA * 0.9);
  islands['--dsw-alias-menu-group-header-fill'] = rgba(l3, mA * 0.94);
  islands['--dsw-alias-interactive-bg-hover-solid'] = rgba(l3, Math.min(1, sA * 0.92 + 0.06));
  islands['--dsw-alias-button-floating-hover'] = rgba(l3, Math.min(1, sA * 0.92 + 0.06));
  islands['--dsw-alias-settings-card-fill'] = rgba(l2, Math.min(1, sA * 0.6 + 0.22));
  islands['--dsw-specific-selector'] = rgba(l3, sA * 0.9);
  islands['--dsw-specific-tip'] = rgba(l3, sA * 0.9);
  islands['--dsw-specific-sidebar-nav-item-active'] = rgba(l3, sA * 0.9);

  return { base: base, tokens: tokens, islands: islands };
}

function decl(obj) {
  return Object.keys(obj)
    .map(function (k) {
      return k + ':' + obj[k] + '!important';
    })
    .join(';');
}

/* Islands 只在它自己挂上 `data-islands-ui` 时才需要这套重算；平时这几条规则
   匹配不到任何元素，等于不存在。暗色只覆盖它自己那组暗色变量名。 */
function islandsCss(light, dark) {
  return (
    'body[data-islands-ui]{' +
    decl(light.islands) +
    '}\n' +
    'body[data-islands-ui][data-ds-dark-theme]{' +
    decl(dark.islands) +
    '}\n'
  );
}

function writeTokens(settings) {
  if (!HAS_DOM) return;
  let el = document.getElementById(TOKENS_STYLE_ID);
  if (!el) {
    el = document.createElement('style');
    el.id = TOKENS_STYLE_ID;
    el.dataset.plugin = PLUGIN_ID;
    document.head.append(el);
  }
  const light = modeTokens(settings, 'light');
  const dark = modeTokens(settings, 'dark');
  baseColor = light.base;
  el.textContent =
    'body{' +
    decl(light.tokens) +
    '}\n' +
    'body[data-ds-dark-theme],body[data-theme="dark"],html[data-theme="dark"] body{' +
    decl(dark.tokens) +
    '}\n' +
    'body[data-ds-dark-theme]{--dws-base-color:' +
    dark.base +
    '}\n' +
    islandsCss(light, dark);
}

function stopVideo() {
  if (videoEl) {
    try {
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
      videoEl.remove();
    } catch (err) {
      /* ignore */
    }
    videoEl = null;
  }
}

function revokeOne(key) {
  const url = mediaCache[key];
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch (err) {
    /* ignore */
  }
  delete mediaCache[key];
}

function revokeAll() {
  Object.keys(mediaCache).forEach(revokeOne);
  mediaCache = Object.create(null);
  objectUrl = null;
  objectKey = null;
}

function mediaUrlFor(settings) {
  const media = settings.media;
  if (!media || media.kind !== 'upload') return Promise.resolve(null);
  if (mediaCache[media.blobId]) return Promise.resolve(mediaCache[media.blobId]);
  return idbGet(media.blobId)
    .then(function (blob) {
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      mediaCache[media.blobId] = url;
      return url;
    })
    .catch(function () {
      return null;
    });
}

function syncMedia(settings) {
  if (!HAS_DOM) return;
  const layer = ensureLayer();
  if (!layer) return;
  const seq = (mediaSeq += 1);
  const media = settings.media;

  if (!media || media.kind === 'none') {
    layer.removeAttribute('data-video');
    layer.removeAttribute('data-preset');
    layer.style.setProperty('--dws-bg-image', 'none');
    stopVideo();
    return;
  }

  if (media.kind === 'preset') {
    layer.removeAttribute('data-video');
    layer.setAttribute('data-preset', media.preset || 'aurora');
    layer.style.setProperty('--dws-bg-image', 'none');
    stopVideo();
    return;
  }

  const settle = function (url, mediaType) {
    if (seq !== mediaSeq) return;
    if (!url) {
      layer.removeAttribute('data-preset');
      layer.removeAttribute('data-video');
      layer.style.setProperty('--dws-bg-image', 'none');
      return;
    }
    layer.removeAttribute('data-preset');
    if (mediaType === 'video') {
      layer.style.setProperty('--dws-bg-image', 'none');
      if (!videoEl) {
        videoEl = document.createElement('video');
        videoEl.muted = true;
        videoEl.loop = true;
        videoEl.autoplay = true;
        videoEl.playsInline = true;
        videoEl.setAttribute('playsinline', '');
        videoEl.setAttribute('muted', '');
        videoEl.setAttribute('aria-hidden', 'true');
        layer.append(videoEl);
      }
      if (videoEl.getAttribute('src') !== url) {
        videoEl.setAttribute('src', url);
        const p = videoEl.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      layer.setAttribute('data-video', '');
    } else {
      layer.removeAttribute('data-video');
      stopVideo();
      layer.style.setProperty('--dws-bg-image', 'url("' + escapeUrl(url) + '")');
    }
  };

  if (media.kind === 'url') {
    settle(media.url, media.mediaType);
    return;
  }

  mediaUrlFor(settings).then(function (url) {
    if (seq !== mediaSeq) return;
    objectUrl = url;
    objectKey = media.blobId;
    settle(url, media.mediaType);
  });
}

function applyFit(settings) {
  if (!HAS_DOM) return;
  const layer = layerEl;
  if (!layer) return;
  if (settings.fit === 'contain') {
    layer.style.setProperty('--dws-fit', 'contain');
    layer.style.setProperty('--dws-repeat', 'no-repeat');
  } else if (settings.fit === 'tile') {
    layer.style.setProperty('--dws-fit', 'auto');
    layer.style.setProperty('--dws-repeat', 'repeat');
  } else {
    layer.style.setProperty('--dws-fit', 'cover');
    layer.style.setProperty('--dws-repeat', 'no-repeat');
  }
}

function applyAll(settings) {
  if (!HAS_DOM) return;
  ensureBaseStyle();
  if (!settings.enabled) {
    teardown();
    return;
  }
  const layer = ensureLayer();
  if (!layer) return;
  document.documentElement.setAttribute('data-dws-active', '');
  const body = document.body;
  body.style.setProperty('--dws-wall-opacity', String(clamp(settings.wallOpacity, 0, 100) / 100));
  body.style.setProperty('--dws-blur', clamp(settings.blurPx, 0, 40) + 'px');
  body.style.setProperty('--dws-ui-blur', clamp(settings.uiBlurPx, 0, 40) + 'px');
  body.style.setProperty('--dws-scrim', String(clamp(settings.scrim, 0, 100) / 100));
  writeTokens(settings);
  body.style.setProperty('--dws-base-color', baseColor);
  applyFit(settings);
  syncMedia(settings);
}

function teardown() {
  if (!HAS_DOM) return;
  stopVideo();
  revokeAll();
  const prev = layerEl;
  layerEl = null;
  mediaSeq += 1;
  if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
  const tokens = document.getElementById(TOKENS_STYLE_ID);
  if (tokens) tokens.remove();
  document.documentElement.removeAttribute('data-dws-active');
  const body = document.body;
  if (body) {
    body.style.removeProperty('--dws-wall-opacity');
    body.style.removeProperty('--dws-blur');
    body.style.removeProperty('--dws-ui-blur');
    body.style.removeProperty('--dws-scrim');
    body.style.removeProperty('--dws-base-color');
  }
}

/* ======================================================================
 * 状态仓库 + 控制器
 * ==================================================================== */

function createStore(initial) {
  let snap = Object.freeze(initial);
  const listeners = new Set();
  return {
    get: function () {
      return snap;
    },
    set: function (next) {
      snap = Object.freeze(next);
      listeners.forEach(function (fn) {
        try {
          fn();
        } catch (err) {
          /* ignore */
        }
      });
    },
    subscribe: function (fn) {
      listeners.add(fn);
      return function () {
        listeners.delete(fn);
      };
    },
  };
}

function createController(store, opts) {
  const options = opts || {};
  const saveStore = createStore({ ok: true, at: 0 });
  const markSave = function (ok) {
    saveStore.set({ ok: ok === true, at: Date.now() });
  };
  const commit = function (next) {
    const normalized = normSettings(next);
    const previous = store.get();
    store.set(normalized);
    markSave(saveSettings(normalized));
    try {
      applyAll(normalized);
    } catch (err) {
      if (options.warn) options.warn('[dsh-wallpaper-studio] apply failed', err);
    }
    /* 切走某个上传壁纸时把它从 IndexedDB 里清掉，避免素材越积越多 */
    if (
      previous &&
      previous.media &&
      previous.media.kind === 'upload' &&
      previous.media.blobId &&
      !(normalized.media.kind === 'upload' && normalized.media.blobId === previous.media.blobId)
    ) {
      revokeOne(previous.media.blobId);
      idbDelete(previous.media.blobId);
    }
    return normalized;
  };

  return {
    getSnapshot: store.get,
    subscribe: store.subscribe,
    saveState: {
      getSnapshot: saveStore.get,
      subscribe: saveStore.subscribe,
    },
    save: function () {
      const ok = saveSettings(store.get());
      markSave(ok);
      return ok;
    },
    patch: function (patch) {
      const current = store.get();
      const next = Object.assign({}, current, patch);
      if (patch && patch.colors) next.colors = Object.assign({}, current.colors, patch.colors);
      return commit(next);
    },
    setMedia: function (media) {
      return this.patch({ media: media });
    },
    upload: function (file) {
      const self = this;
      if (!file) return Promise.resolve(false);
      const mediaType = String(file.type || '').indexOf('video/') === 0 ? 'video' : 'image';
      const blobId = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      return idbPut(blobId, file)
        .then(function () {
          self.setMedia({ kind: 'upload', blobId: blobId, mediaType: mediaType, name: file.name || '' });
          return true;
        })
        .catch(function (err) {
          if (options.warn) options.warn('[dsh-wallpaper-studio] storing wallpaper failed', err);
          return false;
        });
    },
    clearMedia: function () {
      const current = store.get();
      if (current.media && current.media.kind === 'upload' && current.media.blobId) {
        revokeOne(current.media.blobId);
        idbDelete(current.media.blobId);
      }
      return this.patch({ media: { kind: 'none' } });
    },
    reset: function () {
      return commit(Object.assign({}, DEFAULT_SETTINGS));
    },
  };
}

/* ======================================================================
 * 界面：设置卡片
 * ==================================================================== */

function Slider(props) {
  const pct = clamp(Math.round(props.value), props.min, props.max);
  return h(
    'div',
    { className: 'dws-row' },
    h('span', { className: 'dws-label' }, props.label),
    h('input', {
      className: 'dws-slider',
      type: 'range',
      min: props.min,
      max: props.max,
      step: props.step || 1,
      value: props.value,
      onChange: function (e) {
        props.onChange(Number(e.target.value));
      },
    }),
    h('span', { className: 'dws-val' }, pct + (props.unit || '%'))
  );
}

/* 只在自动保存失败时说一句：正常情况下这里什么都不渲染，避免界面上堆状态文案。 */
function SaveStatus(props) {
  const t = props.t;
  const controller = props.controller;
  const save = React.useSyncExternalStore(controller.saveState.subscribe, controller.saveState.getSnapshot);
  if (save && save.ok === false) {
    return h('span', { className: 'dws-note dws-note--warn' }, t('saveFailedDetail'));
  }
  return null;
}

/* 当前壁纸的实时缩略图：内置动态壁纸复用同一段渐变，上传素材复用底层壁纸层
   已经建好的 objectURL（同 blobId 只建一次，见 mediaUrlFor），改完设置当场见效。 */
function WallpaperPreview(props) {
  const t = props.t;
  const media = props.media || { kind: 'none' };
  const kind = media.kind;
  const blobId = media.blobId || '';
  const mediaUrl = kind === 'url' ? String(media.url || '') : '';
  const [src, setSrc] = React.useState('');

  React.useEffect(
    function () {
      let alive = true;
      if (kind === 'url') {
        setSrc(mediaUrl);
        return function () {
          alive = false;
        };
      }
      if (kind !== 'upload') {
        setSrc('');
        return function () {
          alive = false;
        };
      }
      mediaUrlFor(props.settings).then(function (url) {
        if (alive) setSrc(url || '');
      });
      return function () {
        alive = false;
      };
    },
    [kind, blobId, mediaUrl]
  );

  const preset =
    kind === 'preset'
      ? BUILTIN.filter(function (w) {
          return w.id === media.preset;
        })[0]
      : null;
  const isVideo = media.mediaType === 'video';
  const tag = h(
    'div',
    { className: 'dws-preview__tag' },
    kind === 'preset'
      ? t('builtin')
      : kind === 'upload'
      ? isVideo
        ? t('uploadVideo')
        : t('uploadImage')
      : kind === 'url'
      ? 'URL'
      : t('none')
  );

  if (kind === 'preset' && preset) {
    return h(
      'div',
      { className: 'dws-preview' },
      h('div', { className: 'dws-preview__media', style: { backgroundImage: preset.swatch } }),
      tag
    );
  }
  if (kind === 'none') {
    return h('div', { className: 'dws-preview' }, h('span', { className: 'dws-preview__none' }, t('none')));
  }
  if (!src) {
    return h('div', { className: 'dws-preview' }, h('span', { className: 'dws-preview__none' }, t('loading')));
  }
  if (isVideo) {
    return h(
      'div',
      { className: 'dws-preview' },
      h('video', {
        className: 'dws-preview__media',
        src: src,
        muted: true,
        loop: true,
        autoPlay: true,
        playsInline: true,
        'aria-hidden': 'true',
      }),
      tag
    );
  }
  return h(
    'div',
    { className: 'dws-preview' },
    h('div', { className: 'dws-preview__media', style: { backgroundImage: 'url("' + escapeUrl(src) + '")' } }),
    tag
  );
}

/* 错误边界：内嵌的皮肤设置页和卡片是两套独立代码，任何一边抛错都不该让
 * 整张设置卡片从宿主页面上消失（React 里子树抛错会连父树一起卸载）。 */
class Boundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error: error };
  }

  componentDidCatch(error) {
    if (typeof console !== 'undefined') {
      console.warn('[dsh-wallpaper-studio] section failed', error);
    }
  }

  render() {
    if (this.state.error) {
      return h(
        'div',
        { className: 'dws-note dws-note--warn' },
        (this.props.label || 'section') + ': ' + String(this.state.error && this.state.error.message)
      );
    }
    return this.props.children;
  }
}

function WallpaperNone(props) {
  return h(
    'button',
    {
      type: 'button',
      className: 'dws-tile__none' + (props.on ? ' is-on' : ''),
      onClick: props.onClick,
    },
    props.t('none')
  );
}

/* 壁纸图标：圆角画框 + 山脊 + 太阳。侧栏入口、卡片按钮、面板标题共用。 */
function StudioGlyph(props) {
  const size = props.size || 18;
  return h(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    h('rect', {
      x: 3.6,
      y: 4.6,
      width: 16.8,
      height: 14.8,
      rx: 3,
      stroke: 'currentColor',
      strokeWidth: 1.6,
    }),
    h('circle', { cx: 8.9, cy: 9.7, r: 1.55, fill: 'currentColor' }),
    h('path', {
      d: 'M4.8 17.5l3.8-4.2a1.3 1.3 0 0 1 1.9 0l2.3 2.6 1.5-1.6a1.3 1.3 0 0 1 1.9 0l3.7 3.8',
      stroke: 'currentColor',
      strokeWidth: 1.6,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    })
  );
}

function SettingsCard(props) {
  const t = props.t;
  const controller = props.controller;
  const state = React.useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [open, setOpen] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [url, setUrl] = React.useState('');
  const [flash, setFlash] = React.useState(null);
  const flashTimer = React.useRef(null);

  const patch = function (p) {
    controller.patch(p);
  };

  const flashMsg = function (msg, bad, where) {
    setFlash({ text: msg, bad: bad === true, where: where || 'wallpaper' });
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(function () {
      setFlash(null);
    }, 2200);
  };

  React.useEffect(function () {
    return function () {
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
    };
  }, []);

  const pick = function (accept) {
    return new Promise(function (resolve) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;
      input.onchange = function () {
        resolve(input.files && input.files[0] ? input.files[0] : null);
      };
      input.click();
    });
  };

  const upload = function (accept) {
    pick(accept).then(function (file) {
      if (!file) return;
      setBusy(true);
      controller.upload(file).then(function (ok) {
        setBusy(false);
        if (!ok) flashMsg(t('uploadFailed'), true, 'wallpaper');
      });
    });
  };

  const media = state.media || { kind: 'none' };
  const isPreset = media.kind === 'preset';
  const currentName =
    media.kind === 'preset'
      ? t('wp_' + media.preset)
      : media.kind === 'upload'
      ? media.name || t('current')
      : media.kind === 'url'
      ? media.url
      : t('none');
  const bare = props.bare === true;

  return h(
    'div',
    { className: 'dws-card' + (bare ? ' dws-card--bare' : '') },
    bare
      ? null
      : h(
      'div',
      {
        className: 'dws-head',
        onClick: function () {
          setOpen(!open);
        },
      },
      h('span', { className: 'dws-head__mark' }),
      h(
        'div',
        { className: 'dws-head__tt' },
        h('span', { className: 'dws-head__title' }, t('nav')),
        h('span', { className: 'dws-head__sub' }, t('subtitle'))
      ),
      h(
        'div',
        { className: 'dws-head__right' },
        props.canOpenPanel && typeof props.openPanel === 'function'
          ? h(
              'button',
              {
                type: 'button',
                className: 'dws-openbtn',
                title: t('openPanel'),
                'aria-label': t('openPanel'),
                onClick: function (e) {
                  e.stopPropagation();
                  props.openPanel();
                },
              },
              h(StudioGlyph, { size: 14 }),
              h('span', null, t('panelShort'))
            )
          : null,
        h(
          'button',
          {
            type: 'button',
            className: 'dws-switch' + (state.enabled ? ' is-on' : ''),
            'aria-label': t('toggle'),
            onClick: function (e) {
              e.stopPropagation();
              patch({ enabled: !state.enabled });
            },
          },
          h('span', { className: 'dws-switch__knob' })
        )
      )
    ),
    !state.enabled && !bare
      ? h('div', { className: 'dws-off' }, t('offHint'))
      : open || bare
      ? h(
          'div',
          { className: 'dws-body' },

          /* ---- 壁纸 ---- */
          h(
            'div',
            { className: 'dws-sec' },
            h(
              'div',
              { className: 'dws-row' },
              h('span', { className: 'dws-sec__title' }, t('secWallpaper')),
              h(
                'span',
                { className: 'dws-val', style: { marginLeft: 'auto', minWidth: 0 } },
                (busy ? t('loading') : t('current') + '：' + currentName).slice(0, 60)
              )
            ),
            h(WallpaperPreview, { t: t, media: media, settings: state }),
            h(
              'div',
              { className: 'dws-tiles' },
              h(WallpaperNone, {
                t: t,
                on: media.kind === 'none',
                onClick: function () {
                  controller.clearMedia();
                },
              }),
              BUILTIN.map(function (w) {
                return h(
                  'button',
                  {
                    type: 'button',
                    key: w.id,
                    className: 'dws-tile' + (isPreset && media.preset === w.id ? ' is-on' : ''),
                    style: { backgroundImage: w.swatch },
                    onClick: function () {
                      patch({ media: { kind: 'preset', preset: w.id } });
                    },
                  },
                  h('span', null, t('wp_' + w.id))
                );
              })
            ),
            h(
              'div',
              { className: 'dws-files' },
              h(
                'button',
                { type: 'button', className: 'dws-btn', onClick: function () { upload('image/*'); } },
                t('uploadImage')
              ),
              h(
                'button',
                { type: 'button', className: 'dws-btn', onClick: function () { upload('video/*'); } },
                t('uploadVideo')
              ),
              media.kind !== 'none'
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'dws-btn dws-btn--danger',
                      onClick: function () {
                        controller.clearMedia();
                      },
                    },
                    t('clear')
                  )
                : null
            ),
            flash && flash.where === 'wallpaper'
              ? h(
                  'span',
                  { className: 'dws-note' + (flash.bad ? ' dws-note--warn' : '') },
                  flash.text
                )
              : null,
            h(
              'div',
              { className: 'dws-row' },
              h('input', {
                className: 'dws-input',
                type: 'text',
                spellCheck: false,
                placeholder: t('urlPlaceholder'),
                value: url,
                onChange: function (e) {
                  setUrl(e.target.value);
                },
              }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dws-btn',
                  disabled: url.trim() === '',
                  onClick: function () {
                    const v = url.trim();
                    if (v === '') return;
                    patch({ media: { kind: 'url', url: v, mediaType: isVideoUrl(v) ? 'video' : 'image' } });
                  },
                },
                t('load')
              )
            ),
            h('span', { className: 'dws-note' }, t('uploadHint'))
          ),

          /* ---- 背景效果 ---- */
          h(
            'div',
            { className: 'dws-sec' },
            h('span', { className: 'dws-sec__title' }, t('secEffect')),
            h(Slider, {
              label: t('wallOpacity'),
              value: state.wallOpacity,
              min: 0,
              max: 100,
              onChange: function (v) { patch({ wallOpacity: v }); },
            }),
            h(Slider, {
              label: t('blur'),
              value: state.blurPx,
              min: 0,
              max: 40,
              unit: 'px',
              onChange: function (v) { patch({ blurPx: v }); },
            }),
            h(Slider, {
              label: t('uiBlur'),
              value: state.uiBlurPx,
              min: 0,
              max: 40,
              unit: 'px',
              onChange: function (v) { patch({ uiBlurPx: v }); },
            }),
            h(Slider, {
              label: t('scrim'),
              value: state.scrim,
              min: 0,
              max: 100,
              onChange: function (v) { patch({ scrim: v }); },
            }),
            h(Slider, {
              label: t('baseAlpha'),
              value: state.baseAlpha,
              min: 0,
              max: 100,
              onChange: function (v) { patch({ baseAlpha: v }); },
            }),
            h(
              'div',
              { className: 'dws-row' },
              h('span', { className: 'dws-label' }, t('fit')),
              h(
                'div',
                { className: 'dws-chips' },
                ['cover', 'contain', 'tile'].map(function (id) {
                  return h(
                    'button',
                    {
                      type: 'button',
                      key: id,
                      className: 'dws-chip',
                      style:
                        state.fit === id
                          ? { borderColor: 'var(--dsw-alias-brand-primary,#4176e6)', color: 'var(--dsw-alias-brand-primary,#4176e6)' }
                          : null,
                      onClick: function () { patch({ fit: id }); },
                    },
                    t(id)
                  );
                })
              )
            )
          ),

          /* ---- 主题：浮岛皮肤的主题（强调色），不再是壁纸自己的三个取色器 ---- */
          h(
            'div',
            { className: 'dws-sec' },
            h('span', { className: 'dws-sec__title' }, t('secColor')),
            props.accentPicker && typeof props.accentPicker === 'function'
              ? h(Boundary, { label: 'Theme' }, h(props.accentPicker))
              : h('div', { className: 'dws-note' }, t('skinUnavailable'))
          ),

          /* ---- 透明度 ---- */
          h(
            'div',
            { className: 'dws-sec' },
            h('span', { className: 'dws-sec__title' }, t('secAlpha')),
            h(Slider, {
              label: t('surfaceAlpha'),
              value: state.surfaceAlpha,
              min: 0,
              max: 100,
              onChange: function (v) { patch({ surfaceAlpha: v }); },
            }),
            h(Slider, {
              label: t('inputAlpha'),
              value: state.inputAlpha,
              min: 0,
              max: 100,
              onChange: function (v) { patch({ inputAlpha: v }); },
            }),
            h(Slider, {
              label: t('menuAlpha'),
              value: state.menuAlpha,
              min: 0,
              max: 100,
              onChange: function (v) { patch({ menuAlpha: v }); },
            })
          ),

          /* ---- 恢复默认 + 说明 ---- */
          h(
            'div',
            { className: 'dws-sec' },
            h(
              'div',
              { className: 'dws-files' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dws-btn dws-btn--ghost',
                  onClick: function () { controller.reset(); },
                },
                t('resetAll')
              )
            ),
            h(SaveStatus, { t: t, controller: controller }),
            h('span', { className: 'dws-note' }, t('shareMediaHint')),
            h('span', { className: 'dws-note' }, t('hint'))
          )
        )
      : null
  );
}

/* 左侧栏面板页：同一个控制器、同一份设置，摊成一张全宽控制面板。 */
function StudioPanel(props) {
  const t = props.t;
  const controller = props.controller;
  const state = React.useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const close = typeof props.close === 'function' ? props.close : function () {};
  return h(
    'div',
    { className: 'dws-page' },
    h(
      'div',
      { className: 'dws-page__inner' },
      h(
        'div',
        { className: 'dws-hero' },
        h('div', { className: 'dws-hero__mark' }, h(StudioGlyph, { size: 22 })),
        h(
          'div',
          { className: 'dws-hero__tt' },
          h('h1', { className: 'dws-hero__title' }, t('nav')),
          h('p', { className: 'dws-hero__sub' }, t('subtitle'))
        ),
        h(
          'div',
          { className: 'dws-hero__actions' },
          h(
            'button',
            { type: 'button', className: 'dws-btn dws-btn--ghost', onClick: close },
            t('closePanel')
          ),
          h(
            'div',
            { className: 'dws-hero__switch' },
            h('span', null, t('toggle')),
            h(
              'button',
              {
                type: 'button',
                className: 'dws-switch' + (state.enabled ? ' is-on' : ''),
                role: 'switch',
                'aria-checked': state.enabled ? 'true' : 'false',
                'aria-label': t('toggle'),
                title: t('toggle'),
                onClick: function () {
                  controller.patch({ enabled: !state.enabled });
                },
              },
              h('span', { className: 'dws-switch__knob' })
            )
          )
        )
      ),
      state.enabled
        ? null
        : h(
            'div',
            { className: 'dws-banner' },
            h('span', { className: 'dws-note' }, t('offHint')),
            h(
              'button',
              {
                type: 'button',
                className: 'dws-btn dws-btn--primary',
                onClick: function () {
                  controller.patch({ enabled: true });
                },
              },
              t('enableWallpaper')
            )
          ),
      h(SettingsCard, { t: t, controller: controller, bare: true }),
      h('p', { className: 'dws-note' }, t('panelHint'))
    )
  );
}

/* 设置页：壁纸 + 皮肤两半在这一页里上下排开，宿主设置侧栏只有一个入口。
 *
 * 用工厂而不是普通组件：宿主渲染 `settings.section` 时只透传 `{ close }`，
 * 其余 props 靠槽位 `inject` 注入 —— 那条链路一旦拿不到值，组件里读
 * `props.t(...)` 就会 TypeError，React 直接把整块内容区卸载成空白。
 * 这里改成闭包捕获 t / controller，组件本身不依赖任何注入值。
 */
function makeSettingsPage(deps) {
  var t = deps.t;
  var controller = deps.controller;
  /* 传函数而不是值：皮肤在同一次 apply 里创建，可能比注册 slot 晚，
     每次渲染重新取，皮肤生效后无需重建页面。 */
  var readSkin = deps.skin;
  var readPicker = deps.accentPicker;

  return function SettingsPage() {
    var picker = typeof readPicker === 'function' ? readPicker() : readPicker;
    var card = h(SettingsCard, {
      t: t,
      controller: controller,
      bare: true,
      accentPicker: picker,
    });
    var skin = typeof readSkin === 'function' ? readSkin() : readSkin;
    if (typeof skin !== 'function') return card;
    return h(
      'div',
      { className: 'dws-settingsPage' },
      card,
      h(Boundary, { label: 'Islands' }, h(skin))
    );
  };
}

/* ======================================================================
 * 插件导出（闭包工厂的返回值 = 浏览器 fiber 的插件模块表）
 * ==================================================================== */

/* 皮肤工厂：切片在构建时拼进同一作用域（见 build-client.mjs）。
 * 惰性创建——直到 apply() 里才真正执行切片的模块级初始化，这样皮肤的任何一个
 * 顶层动作出错都不会把壁纸一起带死（两边共用一个 fiber）。 */
let skin = null;
let skinError = null;
function ensureSkin() {
  if (skin !== null || skinError !== null) return skin;
  try {
    skin = __islandsSkinFactory(React, ReactDOM, primitives);
  } catch (err) {
    skinError = err;
  }
  return skin;
}

exports.name = PLUGIN_ID;
exports.inject = ['slots', 'locale', 'layout'];

exports.apply = function apply(ctx) {
  ensureBaseStyle();

  const store = createStore(loadSettings());
  const controller = createController(store, {
    warn: function () {
      if (ctx && ctx.logger && typeof ctx.logger.warn === 'function') {
        ctx.logger.warn.apply(ctx.logger, arguments);
      }
    },
  });

  /* 文案：左侧栏面板行、面板页与卡片按钮共用同一份词典 */
  var t = typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : function (key) { return key; };

  /* 布局服务负责「主区面板」；旧宿主没有它时只保留设置卡片，退化不报错。 */
  function layoutService() {
    try {
      return typeof ctx.get === 'function' ? ctx.get('layout') : null;
    } catch (err) {
      return null;
    }
  }

  /* 内嵌的主题控件。取不到就返回 null，卡片改用一行提示文字，不至于整块塌掉。
   * 皮肤工厂失败只可能是常量级错误，警告打一次就够（每次渲染都打会刷屏）。 */
  var warnedSkin = false;
  function skinPicker() {
    var inst = ensureSkin();
    if (inst && typeof inst.AccentPicker === 'function') return inst.AccentPicker;
    if (!warnedSkin && skinError && typeof console !== 'undefined') {
      warnedSkin = true;
      console.warn('[dsh-wallpaper-studio] skin unavailable', skinError);
    }
    return null;
  }

  function skinPage() {
    var inst = ensureSkin();
    return inst && typeof inst.SettingsPage === 'function' ? inst.SettingsPage : null;
  }

  /* 合成后的设置页：闭包捕获 t / controller，组件不依赖宿主注入。 */
  var SettingsPage = makeSettingsPage({
    t: t,
    controller: controller,
    skin: skinPage,
    accentPicker: skinPicker,
  });

  /* 底部「面板」入口：左侧栏那个独立图标已经收掉，改由卡头这个按钮打开整页面板。 */
  function openPanel() {
    try {
      var layout = layoutService();
      if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(PANEL_ID);
    } catch (err) {
      /* 主区面板还没注册时保持原状 */
    }
  }

  function closePanel() {
    try {
      var layout = layoutService();
      if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(null);
    } catch (err) {
      /* 无布局服务时保持面板打开 */
    }
  }

  /* 首次投影 + 卸载时还原原生外观 */
  ctx.effect(
    function () {
      applyAll(store.get());
      return function () {
        teardown();
      };
    },
    'dsh-wallpaper-studio:apply'
  );

  /* 词典：设置卡片靠它拿文案（locale 必需） */
  ctx.effect(
    function () {
      return ctx.locale.register(NS, { zh: zh, en: en });
    },
    'dsh-wallpaper-studio:locale'
  );

  /* 皮肤：样式表注入、宿主走查器、轨道 / 顶栏 / 钉住区 / 强调色、
     兼容门与产量守卫。它和壁纸共用同一个插件 fiber，卸载时一起还原。 */
  const skinInst = ensureSkin();
  if (skinInst && typeof skinInst.apply === 'function') {
    try {
      skinInst.apply(ctx);
    } catch (err) {
      if (ctx.logger && typeof ctx.logger.warn === 'function') {
        ctx.logger.warn('[dsh-wallpaper-studio] islands skin apply failed', err);
      }
    }
  } else if (skinError && ctx.logger && typeof ctx.logger.warn === 'function') {
    ctx.logger.warn('[dsh-wallpaper-studio] islands skin init failed', skinError);
  }

  /* 主卡片：插件 → 已安装插件 → 本插件
   *
   * 槽位名要跟着宿主版本走（0.2.x 换过一次名，写死任意一代都会静默不显示）：
   *  - 有 `dsh-client-ui-plugin-manager` 的宿主：走 `plugins.item`，它是插件详情页里
   *    每个包自己的配置页（宿主按 `only: 包 id` 过滤，所以 options.id 必须等于包名）；
   *  - 更早的宿主（前端指南里的写法）：走 `settings.plugin.item`（keyed，key=命名空间）；
   *  - 读不到 boot graph 时两个都注册 —— `slots.inject` 对未声明的槽位只是静默等待，
   *    没被声明的那个永远不会渲染，不会出现两张卡片。
   */
  function hostHasPluginManager() {
    try {
      var boot = typeof window !== 'undefined' && window.__DSH_BOOT__;
      if (!boot || !boot.entries || typeof boot.entries.some !== 'function') return null;
      return boot.entries.some(function (e) {
        return e && e.id === '@deepseek-ai/dsh-client-ui-plugin-manager';
      });
    } catch (err) {
      return null;
    }
  }

  function registerCardSlot(name, identity, order) {
    ctx.slots.inject(name, function () {
      var options = {
        name: name,
        locale: NS,
        label: 'wallpaperStudio', /* locale 键：插件页标签文案 */
        order: order,
        inject: function () {
          var layout = layoutService();
          return {
            controller: controller,
            /* 主题区块：浮岛皮肤的强调色选择器内嵌到这张卡里 */
            accentPicker: skinPicker(),
            /* 只有宿主提供布局服务时才显示「在左侧栏打开」按钮 */
            canOpenPanel: !!(layout && typeof layout.selectPanel === 'function'),
            openPanel: openPanel,
          };
        },
      };
      options[identity] = NS;
      return ctx.slots.register(options, SettingsCard);
    });
  }

  var HAS_PLUGIN_MANAGER = hostHasPluginManager();
  /* 0.2.x：`plugins.bundle.config` 是「已安装插件 → 本包详情页」里该包自己的配置区，
     按包名 keyed（宿主用 entryKey: pkg.name 取）。注意别用 plugins.item —— 那是
     「内置插件」卡片列表的槽位，会把整张卡片塞进列表里。 */
  if (HAS_PLUGIN_MANAGER !== false) registerCardSlot('plugins.bundle.config', 'key', 0);
  if (HAS_PLUGIN_MANAGER !== true) registerCardSlot('settings.plugin.item', 'key', 100);

  /* 设置侧栏唯一入口：壁纸 + 浮岛皮肤合在同一页。
   * 皮肤自己的 `settings.section` 已在切片阶段摘掉，这里统一注册一次。
   *
   * label 传函数而不是字符串：宿主用 `resolveSlotLabel` 取值（是函数就调用），
   * 传字符串会原样显示成键名；宿主 rows 的 getSnapshot 依赖 locale.revision，
   * 切语言时这个函数会被重新求值。
   *
   * 不用 `inject`：宿主渲染 section 时只透传 `{ close }`，而这条链路任何一环
   * 拿不到值时组件里的 `props.t(...)` 就会 TypeError，React 会把整块内容区卸载
   * 成空白（曾经就是这么白屏的）。SettingsPage 由 makeSettingsPage 闭包捕获
   * t / controller / 皮肤组件，不依赖任何注入值。 */
  ctx.slots.inject('settings.section', function () {
    return ctx.slots.register(
      {
        name: 'settings.section',
        id: NS,
        order: 30,
        label: function () {
          return t('nav');
        },
        locale: NS,
      },
      SettingsPage
    );
  });
  ctx.slots.inject('settings.section.icon', function () {
    return ctx.slots.register({ name: 'settings.section.icon', id: NS }, function SectionIcon(props) {
      return h(StudioGlyph, { size: (props && props.size) || 16 });
    });
  });

  /* 主区面板页面：左侧栏不再有独立入口，只由设置卡片的「面板」按钮打开。
     仍注册 main 槽位（key 固定），这样打开时布局服务能把它渲染到主区。 */
  ctx.slots.inject('main', function () {
    return ctx.slots.register(
      {
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        inject: function () {
          return {
            controller: controller,
            close: closePanel,
          };
        },
      },
      StudioPanel
    );
  });
};
