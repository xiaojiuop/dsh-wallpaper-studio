window.__ModuleLoader__.load({ id: "dsh-wallpaper-studio", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
/**
 * dsh-wallpaper-studio — 浏览器半（client bundle 源文件）
 * -------------------------------------------------------------------------
 * 这个文件不是 ESM 模块，也不会被 tsc 编译：`scripts/build-client.mjs` 会把它
 * 原样包进 DSH 的「惰性 CJS 闭包工厂」外壳里（banner + intro + footer），产物是
 * `lib/client.js`。因此这里使用 `require('react')`，由外壳注入的 require 解析
 * 平台共享模块（react 是 platform.ts 白名单里的成员，也是本插件唯一的平台依赖）。
 *
 * 本插件只做壁纸：铺壁纸层、把设置投影成宿主的 alias 设计令牌、提供设置卡片与
 * 主区面板。早先内嵌的 Islands 浮岛皮肤已整体摘除 —— 没有 `src/islands` 切片、
 * 没有皮肤注入、也不再产出任何 `--isl-*` 变量。需要玻璃皮肤请单独安装
 * dsh-islands-ui，两者不再共享一份透明度。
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
const h = React.createElement;

const PLUGIN_ID = 'dsh-wallpaper-studio';
const NS = 'dsh-wallpaper-studio';
const PANEL_ID = 'wallpaper-studio';
const STYLE_ID = 'dws-base-style';
const TOKENS_STYLE_ID = 'dws-tokens';
const LAYER_ID = 'dws-bg';
const GLASS_ATTR = 'data-dws-glass';
const SETTINGS_DIALOG_SELECTOR = '[role="dialog"][data-shortcut-modal="settings"]';
const FOREGROUND_PROPS = ['color', '-webkit-text-fill-color', 'fill', 'stroke', 'caret-color', 'text-decoration-color', 'border-color', 'outline-color', 'column-rule-color', 'text-emphasis-color'];
const FOREGROUND_TOKEN_REF = /var\(\s*(--dsw-[a-z0-9-]+)/g;
const STORAGE_KEY = 'dsh-wallpaper-studio:v1';
const DB_NAME = 'dsh-wallpaper-studio-db';
const DB_STORE = 'media';
const HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';

/* ======================================================================
 * 文案
 * ==================================================================== */

const zh = {
  nav: '动态壁纸',
  wallpaperStudio: '动态壁纸',
  subtitle: '动态壁纸 · 背景效果 · 界面通透',
  toggle: '启用',
  offHint: '已关闭，界面恢复原生外观。',
  openPanel: '打开动态壁纸全屏面板',
  panelShort: '面板',
  closePanel: '返回对话',
  enableWallpaper: '启用壁纸',
  panelHint: '入口在「设置 → 已安装插件 → 动态壁纸」。所有改动即时生效并自动保存在这台电脑的浏览器里。',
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
  secAlpha: '界面通透',
  surfaceAlpha: '面板不透明度',
  inputAlpha: '输入框不透明度',
  menuAlpha: '弹层不透明度',
  uploadHintShort: '格式与说明',
  moreHint: '更多说明',
  hint: '每一项都可以直接输入数字，或用鼠标点 / 拖进度条。壁纸铺在界面最底层，「主背景遮底 / 面板 / 输入框 / 弹层」四档不透明度各自独立。壁纸偏亮时把「遮罩暗度」调高一点，正文更清楚；想让正文压在图上也清楚、又不想把壁纸糊成一片，就调「界面磨砂」——它只模糊面板背后那一层。',
};

const en = {
  nav: 'Dynamic Wallpaper',
  wallpaperStudio: 'Dynamic Wallpaper',
  subtitle: 'Dynamic wallpaper · effects · transparency',
  toggle: 'Enabled',
  offHint: 'Off — the native look is restored.',
  openPanel: 'Open the full Dynamic Wallpaper panel',
  panelShort: 'Panel',
  closePanel: 'Back to conversation',
  enableWallpaper: 'Turn wallpaper on',
  panelHint: 'Find it under Settings → Installed plugins → Dynamic Wallpaper. Changes apply instantly and stay in this browser.',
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
  secAlpha: 'Transparency',
  surfaceAlpha: 'Panel opacity',
  inputAlpha: 'Input opacity',
  menuAlpha: 'Menu opacity',
  uploadHintShort: 'Formats & notes',
  moreHint: 'More notes',
  hint: 'Every row takes a typed number, and the progress bar can be clicked or dragged. The wallpaper sits behind the whole UI; base veil, panel, input and menu opacities are independent. Raise the scrim when the wallpaper is bright. Interface frost blurs only the layer behind panels, so the wallpaper itself stays sharp; 12-24px is a good start.',
};

/* ======================================================================
 * 默认值 / 内置壁纸
 * ==================================================================== */

const DEFAULT_SETTINGS = {
  enabled: true,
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
  const fit = ['cover', 'contain', 'tile'].indexOf(src.fit) >= 0 ? src.fit : 'cover';
  return {
    enabled: src.enabled === undefined ? DEFAULT_SETTINGS.enabled : src.enabled !== false,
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
   宿主里输入区带 _composer* / _inputScroll* 类名，另外再认 [data-composer-card]
   这个语义标法，宿主换类名也不会漏。 */
html[data-dws-active] :is([class*="_composer"],[class*="_input"],[data-composer-card],[data-input-scroll]){-webkit-backdrop-filter:blur(var(--dws-ui-blur,0px));backdrop-filter:blur(var(--dws-ui-blur,0px));}
/* backdrop-filter 会让元素变成 position:fixed 后代的包含块，而浮窗面板（_float_）正是
   fixed 定位：只要某列/某面板里存在浮窗（_floatingCell_），就摘掉它的磨砂，
   免得浮窗被推到偏移位置。 */
html[data-dws-active] :is([class*="_tabHost_"],[class*="_sidebarCol"],[class*="_rightbarCol"],[class*="_bottomRow"]):has([class*="_floatingCell_"]){-webkit-backdrop-filter:none;backdrop-filter:none;}

/* 设置卡片 */
.dws-card,.dws-page{--dws-accent:#1f97a8;--dws-accent-2:#5b3f9e;}
.dws-card{margin:0 0 10px;padding:0;border-radius:14px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));background:var(--dsw-alias-bg-layer-2,#fff);overflow:hidden;}
.dws-head{display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;user-select:none;}
.dws-head__mark{width:30px;height:30px;border-radius:9px;flex:0 0 auto;background:linear-gradient(130deg,#1f97a8,#5b3f9e);}
.dws-head__tt{display:flex;flex-direction:column;gap:2px;min-width:0;}
.dws-head__title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary,inherit);}
.dws-head__sub{font-size:11px;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-head__right{margin-left:auto;display:flex;align-items:center;gap:8px;}
.dws-switch{position:relative;width:38px;height:22px;border-radius:11px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));background:var(--dsw-alias-bg-layer-3,#e9ebef);cursor:pointer;transition:background .18s ease;}
.dws-switch.is-on{background:var(--dws-accent,#1f97a8);border-color:transparent;}
.dws-switch__knob{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .18s ease;box-shadow:0 1px 2px rgba(0,0,0,.18);}
.dws-switch.is-on .dws-switch__knob{left:18px;}
.dws-body{padding:0 14px 14px;display:flex;flex-direction:column;gap:14px;}
.dws-off{padding:0 14px 14px;font-size:12px;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-sec{display:flex;flex-direction:column;gap:8px;}
.dws-sec__title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#5a6070);letter-spacing:.2px;}

/* ---- 进度条控件（替代原来的滑块） ------------------------------------
 * 每一行是「标签 + 可直接输入的数字框」，下面一条进度条；
 * 输入框改数值、点/拖进度条，两条路都即时回写设置。
 * 颜色只用插件自己的中性双色（--dws-accent*），不读宿主的主题强调色令牌。 */
.dws-prog{display:flex;flex-direction:column;gap:8px;min-width:0;padding:12px 14px;border-radius:12px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));background:var(--dsw-alias-bg-layer-2,#fff);}
.dws-prog__top{display:flex;align-items:center;gap:10px;min-width:0;}
.dws-prog__label{font-size:12px;font-weight:500;color:var(--dsw-alias-label-secondary,#5a6070);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.dws-prog__box{margin-left:auto;display:inline-flex;align-items:center;gap:3px;flex:0 0 auto;height:26px;padding:0 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));background:var(--dsw-alias-bg-layer-1,#fff);transition:border-color .16s ease,box-shadow .16s ease;}
.dws-prog__box:focus-within{border-color:var(--dws-accent,#1f97a8);box-shadow:0 0 0 2px rgba(31,151,168,.16);}
.dws-prog__input{width:42px;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-primary,inherit);font-size:12px;font-variant-numeric:tabular-nums;text-align:right;outline:none;-webkit-appearance:none;appearance:textfield;}
.dws-prog__input::-webkit-outer-spin-button,.dws-prog__input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0;}
.dws-prog__unit{font-size:11px;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-prog__track{position:relative;height:8px;border-radius:999px;background:var(--dsw-alias-bg-layer-3,#e6e8ee);cursor:pointer;touch-action:none;overflow:visible;}
.dws-prog__fill{position:absolute;left:0;top:0;bottom:0;border-radius:999px;background:linear-gradient(90deg,var(--dws-accent,#1f97a8),var(--dws-accent-2,#5b3f9e));transition:width .1s linear;}
.dws-prog__thumb{position:absolute;top:50%;width:13px;height:13px;margin-left:-6.5px;transform:translateY(-50%);border-radius:50%;background:#fff;border:2px solid var(--dws-accent,#1f97a8);box-shadow:0 1px 3px rgba(0,0,0,.22);pointer-events:none;transition:left .1s linear;}
.dws-prog__track:focus-visible{outline:2px solid var(--dws-accent,#1f97a8);outline-offset:3px;}
.dws-prog__foot{display:flex;align-items:center;gap:6px;font-size:10px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-prog__foot>span:last-child{margin-left:auto;}
/* 控件网格：宽屏两列，窄屏一列 */
.dws-progGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}

.dws-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:28px;padding:0 11px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,inherit);font-size:12px;cursor:pointer;transition:background .16s ease,border-color .16s ease;}
.dws-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));}
.dws-btn--ghost{background:transparent;}
.dws-btn--primary{background:var(--dws-accent,#1f97a8);color:#fff;border-color:transparent;}
.dws-btn--primary:hover{background:var(--dws-accent,#1f97a8);filter:brightness(1.08);}
.dws-btn--danger{color:var(--dsw-alias-state-error-primary,#d34a4a);}
.dws-btn[disabled]{opacity:.55;cursor:default;}
.dws-input{flex:1;height:28px;padding:0 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,inherit);font-size:12px;outline:none;min-width:0;}
.dws-input:focus{border-color:var(--dws-accent,#1f97a8);}
.dws-note{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-note--warn{color:var(--dsw-alias-state-error-primary,#d34a4a);}
/* 设置页外壳：只装壁纸卡片 */
.dws-settingsPage{display:flex;flex-direction:column;gap:18px;padding:4px 0 32px;}
.dws-settingsPage .dws-card--bare{margin:0;}
.dws-files{display:flex;flex-wrap:wrap;gap:7px;}
/* 当前壁纸的实时预览：和底层壁纸层用同一个 objectURL / 同一段渐变，
   改设置时立刻能看到效果，不用切回主界面确认。 */
.dws-preview{position:relative;width:100%;height:136px;border-radius:12px;overflow:hidden;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.24));background:var(--dsw-alias-bg-layer-3,#e9ebef);display:flex;align-items:center;justify-content:center;}
.dws-preview__media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background-size:cover;background-position:center;}
.dws-preview__none{position:relative;font-size:11px;color:var(--dsw-alias-label-tertiary,#8b909a);}
.dws-preview__tag{position:absolute;left:8px;bottom:8px;height:18px;padding:0 7px;border-radius:9px;display:inline-flex;align-items:center;font-size:10px;color:#fff;background:rgba(12,14,18,.52);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);}

/* 左侧栏面板页：动态壁纸 */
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

/* ---- 设置页布局（进度条版） -------------------------------------------
 * 目标：一屏看完、每组数值都能直接读、直接改。整页仍是一条纵向流：
 *   1) 壁纸选择区（左：预览，右：动作）—— 预览给固定比例，动作纵向堆叠；
 *   2) 两组「进度条 + 输入框」控件（背景 / 界面通透），各自成卡；
 *   3) 页脚一行放「恢复默认」和说明。
 * 宽度够时自动升到两栏，窄屏回落到单栏，不做 JS 断点。 */
.dws-card--bare{margin:0;background:transparent;border:0;border-radius:0;overflow:visible;}
.dws-card--bare .dws-body{display:flex;flex-direction:column;gap:14px;padding:0;}

/* 数值分区并排：宽屏两列（壁纸区独占一行），窄屏自动回落单列 */
.dws-panels{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;align-items:start;}

.dws-card--bare .dws-sec{display:flex;flex-direction:column;gap:12px;padding:16px 18px;border-radius:16px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 1px 2px rgba(16,24,40,.04);}
.dws-card--bare .dws-sec__title{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:650;letter-spacing:.2px;}
/* 分区标题前的编号徽标 */
.dws-sec__no{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:0 0 auto;border-radius:6px;font-size:10px;font-weight:700;font-variant-numeric:tabular-nums;color:#fff;background:linear-gradient(135deg,var(--dws-accent,#1f97a8),var(--dws-accent-2,#5b3f9e));}
/* 分区标题右侧可放状态字（当前壁纸名 / 提示） */
.dws-card--bare .dws-sec__meta{margin-left:auto;min-width:0;font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary,#8b909a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}

/* 壁纸区：预览与动作并排；没有空间时自己折行 */
.dws-pick{display:grid;grid-template-columns:minmax(220px,300px) minmax(0,1fr);gap:14px;align-items:stretch;}
.dws-pick__left{display:flex;min-width:0;}
.dws-pick__left>.dws-preview{height:100%;min-height:150px;}
.dws-pick__right{display:flex;flex-direction:column;gap:8px;min-width:0;justify-content:center;}
.dws-pick__actions{display:flex;flex-wrap:wrap;gap:8px;}
.dws-pick__url{display:flex;gap:8px;align-items:center;}

/* 页脚 */
.dws-foot{display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:0 2px;}
.dws-foot>.dws-note{flex:1 1 240px;min-width:0;}
.dws-details{border-top:1px dashed var(--dsw-alias-border-l2,rgba(127,127,127,.22));padding-top:10px;}
.dws-details>summary{cursor:pointer;font-size:11px;color:var(--dsw-alias-label-tertiary,#8b909a);list-style:none;}
.dws-details>summary::-webkit-details-marker{display:none;}
.dws-details>summary::before{content:"▸ ";display:inline-block;transition:transform .16s ease;}
.dws-details[open]>summary::before{transform:rotate(90deg);}
.dws-details .dws-note{margin-top:8px;}

@media (max-width:820px){
  .dws-pick{grid-template-columns:1fr;}
  .dws-pick__left>.dws-preview{min-height:132px;}
  .dws-progGrid{grid-template-columns:1fr;}
}
@media (max-width:900px){.dws-hero__actions{width:100%;margin-left:0;justify-content:flex-end;}}

/* 设置卡片里的实心按钮 / 胶囊改为透明底，让壁纸透出来。
 * 由 markGlassButtons() 只给「计算背景为实色」的按钮打标，避免误伤本来就透明的 ghost / link。 */
html[data-dws-active] [data-dws-glass]{background:transparent!important;background-image:none!important;color:var(--dsw-alias-label-primary)!important;}
/* 图片生成插件的设置卡片挂在插件详情页（不在设置弹窗里），单独兜底。 */
html[data-dws-active] .dsh-ig-save{background:transparent!important;background-image:none!important;color:var(--dsw-alias-label-primary)!important;}
`;

/* ======================================================================
 * 应用层：壁纸元素 / token 覆盖（只覆盖透明度，不碰强调色）
 * ==================================================================== */

let layerEl = null;
let videoEl = null;
let objectUrl = null;
let objectKey = null;
let mediaSeq = 0;
let mediaCache = Object.create(null);
let baseColor = '#111318';
let fgTokenNames = null;
let fgObserver = null;
let fgScanTimer = 0;
let glassTimer = 0;
const fgPatchedRules = [];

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

/* 底色 / 面板底色：只用宿主原生的浅深两套值。
 * 插件不再提供主题色设置（强调色已移除），所以这里没有「用户挑的颜色」这条分支，
 * 只为把透明度叠上去需要一对确定的 RGB。 */
function themeModeColor(role, mode) {
  if (role === 'base') return mode === 'dark' ? '#151517' : '#FFFFFF';
  return mode === 'dark' ? '#1B1C1E' : '#FFFFFF';
}

/**
 * 把设置投影成一组 CSS 自定义属性（宿主的设计令牌 alias 层）。
 * 一切与透明度相关的属性都走 alias 层，深色模式单独一组声明，`!important`
 * 只作用在这些变量上，避免和宿主自己的主题表打架。
 */
function modeTokens(settings, mode) {
  const base = themeModeColor('base', mode);
  const panel = themeModeColor('panel', mode);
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
  const overlay = mixHex(panel, base, 0.1);

  const tokens = {
    '--dsw-alias-bg-base': rgba(base, baseAlpha),
    '--dsw-alias-bg-layer-1': rgba(panel, sA),
    '--dsw-alias-bg-layer-2': rgba(l2, sA),
    '--dsw-alias-bg-layer-3': rgba(l3, sA),
    '--dsw-alias-bg-overlay': rgba(overlay, sA),
    '--dsw-alias-bg-module-platform': rgba(mod, sA),
    '--dsw-specific-sidebar-fill': rgba(side, sA),
    '--dsw-specific-bubble': rgba(panel, Math.min(1, sA + 0.06)),
    '--dsw-alias-fill-l1': rgba(mod, sA),
    '--dsw-alias-fill-l2': rgba(overlay, sA),
    '--dsw-specific-menu': rgba(l3, mA),
    '--dsw-menu-surface-fill': rgba(l3, mA),
    '--dsw-specific-input-major': rgba(panel, iA),
  };

  /* 同一批令牌的不透明原色。宿主和插件有时把背景令牌当反色前景用
   * （主按钮文字 color: var(--dsw-alias-bg-layer-1/3)、实心 Tag 的文字用 bg-layer-3），
   * 透明度一叠上去，这些文字就跟着变成半透明，看起来发虚、像变大了。
   * 前景兼容层只把这些前景声明改指到这里的实色，不动背景的透明令牌。 */
  const solid = {
    '--dsw-alias-bg-base': base,
    '--dsw-alias-bg-layer-1': panel,
    '--dsw-alias-bg-layer-2': l2,
    '--dsw-alias-bg-layer-3': l3,
    '--dsw-alias-bg-overlay': overlay,
    '--dsw-alias-bg-module-platform': mod,
    '--dsw-specific-sidebar-fill': side,
    '--dsw-specific-bubble': panel,
    '--dsw-alias-fill-l1': mod,
    '--dsw-alias-fill-l2': overlay,
    '--dsw-specific-menu': l3,
    '--dsw-menu-surface-fill': l3,
    '--dsw-specific-input-major': panel,
  };

  return { base: base, tokens: tokens, solid: solid };
}

function decl(obj) {
  return Object.keys(obj)
    .map(function (k) {
      return k + ':' + obj[k] + '!important';
    })
    .join(';');
}

function solidDecl(obj) {
  return Object.keys(obj)
    .map(function (k) {
      return '--dws-opaque-' + k.slice(2) + ':' + obj[k];
    })
    .join(';');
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
  fgTokenNames = Object.create(null);
  Object.keys(light.tokens).forEach(function (k) {
    fgTokenNames[k] = true;
  });
  el.textContent =
    'body{' +
    decl(light.tokens) +
    ';' +
    solidDecl(light.solid) +
    '}\n' +
    'body[data-ds-dark-theme],body[data-theme="dark"],html[data-theme="dark"] body{' +
    decl(dark.tokens) +
    ';' +
    solidDecl(dark.solid) +
    '}\n' +
    'body[data-ds-dark-theme]{--dws-base-color:' +
    dark.base +
    '}\n';
}

/* ======================================================================
 * 前景色兼容层
 * ----------------------------------------------------------------------
 * 壁纸为了透明，把 --dsw-alias-bg-* 等背景令牌改成 rgba(..., 低透明度)。
 * 宿主和插件的主按钮、实心标签会把同一个令牌当「反色文字」用；令牌一变透明，
 * 文字颜色也跟着半透明，在设置卡片里表现为字发虚 / 看起来变大。
 *
 * 做法：遍历所有已注入样式表，只把「前景属性里引用被覆盖令牌」的声明改指向
 * --dws-opaque-* 实色变量；背景声明保持原样，所以面板、输入框、按钮底仍然透明。
 * 直接改 CSSOM 声明而不是追加 !important 覆盖，保持原有选择器优先级与级联顺序。
 * 新样式注入时由 head 的 MutationObserver 补扫；卸载 / 关闭壁纸时逐条还原。
 * ==================================================================== */

function foregroundOpaqueValue(value) {
  if (!fgTokenNames || typeof value !== 'string') return value;
  return value.replace(FOREGROUND_TOKEN_REF, function (m, name) {
    return fgTokenNames[name] ? 'var(--dws-opaque-' + name.slice(2) : m;
  });
}

function patchForegroundStyle(style) {
  if (!style) return;
  for (var i = 0; i < FOREGROUND_PROPS.length; i++) {
    var prop = FOREGROUND_PROPS[i];
    var value = style.getPropertyValue(prop);
    if (!value || value.indexOf('var(') === -1) continue;
    var next = foregroundOpaqueValue(value);
    if (next === value) continue;
    fgPatchedRules.push({
      style: style,
      prop: prop,
      value: value,
      priority: style.getPropertyPriority(prop),
    });
    style.setProperty(prop, next, style.getPropertyPriority(prop));
  }
}

function patchForegroundRules(list) {
  if (!list) return;
  for (var i = 0; i < list.length; i++) {
    var rule = list[i];
    if (rule.style) patchForegroundStyle(rule.style);
    if (rule.cssRules && rule.cssRules.length) patchForegroundRules(rule.cssRules);
  }
}

function scanForegroundTokens() {
  if (!HAS_DOM || !fgTokenNames) return;
  var sheets = [];
  var i;
  for (i = 0; i < document.styleSheets.length; i++) sheets.push(document.styleSheets[i]);
  if (document.adoptedStyleSheets) {
    for (i = 0; i < document.adoptedStyleSheets.length; i++) sheets.push(document.adoptedStyleSheets[i]);
  }
  for (i = 0; i < sheets.length; i++) {
    var sheet = sheets[i];
    var owner = sheet.ownerNode;
    if (owner && owner.dataset && owner.dataset.plugin === PLUGIN_ID) continue;
    try {
      patchForegroundRules(sheet.cssRules);
    } catch (err) {
      /* 跨源样式表读不到 cssRules，跳过 */
    }
  }
}

function scheduleForegroundScan() {
  if (!HAS_DOM || fgScanTimer) return;
  fgScanTimer = setTimeout(function () {
    fgScanTimer = 0;
    scanForegroundTokens();
  }, 80);
}

function startForegroundCompat() {
  if (!HAS_DOM) return;
  scanForegroundTokens();
  if (!fgObserver && typeof MutationObserver !== 'undefined' && document.head) {
    fgObserver = new MutationObserver(function () {
      scheduleForegroundScan();
    });
    fgObserver.observe(document.head, { childList: true, subtree: true, characterData: true });
  }
}

function restoreForegroundTokens() {
  for (var i = fgPatchedRules.length - 1; i >= 0; i--) {
    var entry = fgPatchedRules[i];
    try {
      entry.style.setProperty(entry.prop, entry.value, entry.priority);
    } catch (err) {
      /* 样式表已销毁，无需还原 */
    }
  }
  fgPatchedRules.length = 0;
}

function stopForegroundCompat() {
  if (fgObserver) {
    fgObserver.disconnect();
    fgObserver = null;
  }
  if (fgScanTimer) {
    clearTimeout(fgScanTimer);
    fgScanTimer = 0;
  }
  restoreForegroundTokens();
}

/* ======================================================================
 * 设置卡片按钮透明
 * ----------------------------------------------------------------------
 * 只处理设置弹窗里「计算背景为实色」的按钮 / 链接按钮 / 实心标签：
 * 给它们打上 data-dws-glass，由 SHEET 里的规则改成透明底 + 主题前景色。
 * 已经是半透明令牌底色的按钮不动；开关（role=switch / class 含 switch）不动，
 * 左侧导航也不动，避免选中态失去辨识。弹窗每次打开重新扫描，300ms 轮询兜底
 * 懒渲染与状态切换。 */

function colorAlpha(value) {
  if (!value) return 0;
  var v = String(value).trim();
  if (v === 'transparent') return 0;
  var slash = v.lastIndexOf('/');
  if (slash !== -1) {
    var part = v.slice(slash + 1).replace(')', '').trim();
    var pct = part.charAt(part.length - 1) === '%';
    var a = parseFloat(part);
    if (isFinite(a)) return pct ? a / 100 : a;
  }
  var m = /^rgba?\(([^)]+)\)$/i.exec(v);
  if (m) {
    var parts = m[1].split(/[,\s]+/).filter(Boolean);
    if (parts.length >= 4) return parseFloat(parts[3]);
    return 1;
  }
  return 1;
}

function clearGlassMarks() {
  if (!HAS_DOM) return;
  var marked = document.querySelectorAll('[' + GLASS_ATTR + ']');
  for (var i = 0; i < marked.length; i++) marked[i].removeAttribute(GLASS_ATTR);
}

function markGlassButtons() {
  if (!HAS_DOM) return;
  var dialog = document.querySelector(SETTINGS_DIALOG_SELECTOR);
  if (!dialog) {
    clearGlassMarks();
    return;
  }
  var nodes = dialog.querySelectorAll('button, a, [role="button"], [data-tone="solid"]');
  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    var skip = false;
    try {
      if (el.closest('nav')) skip = true;
    } catch (err) {
      /* ignore */
    }
    if (el.getAttribute('role') === 'switch' || /switch/i.test(String(el.className || ''))) skip = true;
    if (skip || !el.getClientRects().length) {
      if (el.hasAttribute(GLASS_ATTR)) el.removeAttribute(GLASS_ATTR);
      continue;
    }
    if (el.hasAttribute(GLASS_ATTR)) continue;
    var cs = window.getComputedStyle(el);
    var solidBg = colorAlpha(cs.backgroundColor) >= 0.85;
    var hasBgImage = cs.backgroundImage && cs.backgroundImage !== 'none';
    if (solidBg || hasBgImage) el.setAttribute(GLASS_ATTR, '1');
  }
}

function startGlassButtons() {
  if (!HAS_DOM) return;
  markGlassButtons();
  if (!glassTimer) glassTimer = setInterval(markGlassButtons, 300);
}

function stopGlassButtons() {
  if (glassTimer) {
    clearInterval(glassTimer);
    glassTimer = 0;
  }
  clearGlassMarks();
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
  startForegroundCompat();
  startGlassButtons();
  body.style.setProperty('--dws-base-color', baseColor);
  applyFit(settings);
  syncMedia(settings);
}

function teardown() {
  if (!HAS_DOM) return;
  stopForegroundCompat();
  stopGlassButtons();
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

/* 进度条控件：标签 + 可直接输入的数字框 + 一条进度条。
 *
 * 三条通路都写同一份设置、都即时生效：
 *  - 输入框：边打字边应用（打到一半的 "1" 也会立刻把进度挪到 1），失焦后回填规范值；
 *  - 进度条：点任意位置、按住拖动都能改；
 *  - 轨道获得焦点后：方向键 ±step，Home / End 到两端。
 *
 * 输入框保存的是「草稿字符串」而不是数值，否则输入 "12" 的中途会被
 * clamp 回写覆盖成 "1" → "2"，光标位置就跳了。
 */
function ProgressField(props) {
  const min = typeof props.min === 'number' ? props.min : 0;
  const max = typeof props.max === 'number' ? props.max : 100;
  const step = props.step || 1;
  const unit = props.unit === undefined ? '%' : props.unit;
  const value = clamp(num(props.value, min), min, max);

  const [draft, setDraft] = React.useState(String(value));
  const [editing, setEditing] = React.useState(false);
  const trackRef = React.useRef(null);
  const draggingRef = React.useRef(false);
  /* 事件处理函数闭包里的 props.value 是「上次渲染时」的值。连按方向键、或者
     拖动时宿主还没重渲染，用它算下一步就会从旧值出发（48 → 49 → 49）。
     这里始终记一份最新的值，处理函数一律读它。 */
  const latestRef = React.useRef(value);
  latestRef.current = value;

  /* 外部改值（恢复默认、拖进度条）时同步输入框；正在打字时不打断用户。 */
  React.useEffect(
    function () {
      if (!editing) setDraft(String(value));
    },
    [value, editing]
  );

  const snap = function (v) {
    const n = Math.round(clamp(num(v, min), min, max) / step) * step;
    return clamp(n, min, max);
  };

  const apply = function (v) {
    const next = snap(v);
    const prev = latestRef.current;
    latestRef.current = next;
    if (next !== prev) props.onChange(next);
    return next;
  };

  /* 指针位置 → 0..1 的比例 */
  const ratioAt = function (clientX) {
    const el = trackRef.current;
    if (!el || typeof el.getBoundingClientRect !== 'function') return null;
    const rect = el.getBoundingClientRect();
    const width = rect && rect.width;
    if (!width) return null;
    const x = (typeof clientX === 'number' ? clientX : rect.left) - rect.left;
    return clamp(x / width, 0, 1);
  };

  const seekTo = function (clientX) {
    const ratio = ratioAt(clientX);
    if (ratio === null) return;
    apply(min + ratio * (max - min));
  };

  const onTrackDown = function (e) {
    draggingRef.current = true;
    if (e && e.currentTarget && typeof e.currentTarget.setPointerCapture === 'function' && e.pointerId !== undefined) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {
        /* 捕获失败不影响点按，仍旧按坐标算 */
      }
    }
    seekTo(e && e.clientX);
  };

  const onTrackMove = function (e) {
    if (!draggingRef.current) return;
    seekTo(e && e.clientX);
  };

  const endDrag = function () {
    draggingRef.current = false;
  };

  const onTrackKey = function (e) {
    const key = e && e.key;
    /* 一律从 latestRef 出发，别用闭包里的 value：连按时它还是上一帧的旧值 */
    if (key === 'ArrowLeft' || key === 'ArrowDown') {
      e.preventDefault();
      apply(latestRef.current - step);
    } else if (key === 'ArrowRight' || key === 'ArrowUp') {
      e.preventDefault();
      apply(latestRef.current + step);
    } else if (key === 'Home') {
      e.preventDefault();
      apply(min);
    } else if (key === 'End') {
      e.preventDefault();
      apply(max);
    }
  };

  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100;

  return h(
    'div',
    { className: 'dws-prog' },
    h(
      'div',
      { className: 'dws-prog__top' },
      h('span', { className: 'dws-prog__label', title: props.label }, props.label),
      h(
        'span',
        { className: 'dws-prog__box' },
        h('input', {
          className: 'dws-prog__input',
          type: 'number',
          inputMode: 'numeric',
          min: min,
          max: max,
          step: step,
          value: draft,
          'aria-label': props.label,
          onFocus: function () {
            setEditing(true);
          },
          onBlur: function () {
            setEditing(false);
            /* 失焦时把 「空 / 非法 / 越界」 的草稿收成规范值 */
            const parsed = snap(draft === '' ? min : draft);
            setDraft(String(parsed));
            if (parsed !== value) props.onChange(parsed);
          },
          onChange: function (e) {
            const raw = e.target.value;
            setDraft(raw);
            if (raw === '') return;
            if (!Number.isFinite(Number(raw))) return;
            apply(raw);
          },
        }),
        h('span', { className: 'dws-prog__unit' }, unit)
      )
    ),
    h(
      'div',
      {
        className: 'dws-prog__track',
        ref: trackRef,
        role: 'slider',
        tabIndex: 0,
        'aria-label': props.label,
        'aria-valuemin': min,
        'aria-valuemax': max,
        'aria-valuenow': value,
        'aria-valuetext': value + unit,
        onPointerDown: onTrackDown,
        onPointerMove: onTrackMove,
        onPointerUp: endDrag,
        onPointerCancel: endDrag,
        onPointerLeave: endDrag,
        onKeyDown: onTrackKey,
      },
      h('span', { className: 'dws-prog__fill', style: { width: pct + '%' } }),
      h('span', { className: 'dws-prog__thumb', style: { left: pct + '%' } })
    ),
    h(
      'div',
      { className: 'dws-prog__foot' },
      h('span', null, min + unit),
      h('span', null, max + unit)
    )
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

/* 错误边界：设置卡片里任何一段子树抛错都不该让整张卡片从宿主页面上
 * 消失（React 里子树抛错会连父树一起卸载）。 */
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
  const currentName =
    media.kind === 'preset'
      ? t('builtin')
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

          /* ---- 1) 壁纸：左预览，右动作 ---- */
          h(
            'div',
            { className: 'dws-sec' },
            h(
              'div',
              { className: 'dws-sec__title' },
              h('span', { className: 'dws-sec__no' }, '1'),
              t('secWallpaper'),
              h(
                'span',
                { className: 'dws-sec__meta' },
                (busy ? t('loading') : t('current') + '：' + currentName).slice(0, 60)
              )
            ),
            h(
              'div',
              { className: 'dws-pick' },
              h('div', { className: 'dws-pick__left' }, h(WallpaperPreview, { t: t, media: media, settings: state })),
              h(
                'div',
                { className: 'dws-pick__right' },
                h(
                  'div',
                  { className: 'dws-pick__actions' },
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
                h(
                  'div',
                  { className: 'dws-pick__url' },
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
                flash && flash.where === 'wallpaper'
                  ? h(
                      'span',
                      { className: 'dws-note' + (flash.bad ? ' dws-note--warn' : '') },
                      flash.text
                    )
                  : h(
                      'details',
                      { className: 'dws-details' },
                      h('summary', null, t('uploadHintShort')),
                      h('span', { className: 'dws-note' }, t('uploadHint'))
                    )
              )
            )
          ),

          /* ---- 2) 数值区：两块并排（宽屏两列） ---- */
          h(
            'div',
            { className: 'dws-panels' },

            /* 2a) 背景效果：每项都是「进度条 + 输入框」 */
            h(
              'div',
              { className: 'dws-sec' },
              h(
                'div',
                { className: 'dws-sec__title' },
                h('span', { className: 'dws-sec__no' }, '2'),
                t('secEffect')
              ),
              h(
                'div',
                { className: 'dws-progGrid' },
                h(ProgressField, {
                  label: t('wallOpacity'),
                  value: state.wallOpacity,
                  min: 0,
                  max: 100,
                  onChange: function (v) { patch({ wallOpacity: v }); },
                }),
                h(ProgressField, {
                  label: t('blur'),
                  value: state.blurPx,
                  min: 0,
                  max: 40,
                  unit: 'px',
                  onChange: function (v) { patch({ blurPx: v }); },
                }),
                h(ProgressField, {
                  label: t('uiBlur'),
                  value: state.uiBlurPx,
                  min: 0,
                  max: 40,
                  unit: 'px',
                  onChange: function (v) { patch({ uiBlurPx: v }); },
                }),
                h(ProgressField, {
                  label: t('scrim'),
                  value: state.scrim,
                  min: 0,
                  max: 100,
                  onChange: function (v) { patch({ scrim: v }); },
                })
              )
            ),

            /* 2b) 界面通透：四档透明度都用进度条 + 输入框 */
            h(
              'div',
              { className: 'dws-sec' },
              h(
                'div',
                { className: 'dws-sec__title' },
                h('span', { className: 'dws-sec__no' }, '3'),
                t('secAlpha')
              ),
              h(
                'div',
                { className: 'dws-progGrid' },
                h(ProgressField, {
                  label: t('baseAlpha'),
                  value: state.baseAlpha,
                  min: 0,
                  max: 100,
                  onChange: function (v) { patch({ baseAlpha: v }); },
                }),
                h(ProgressField, {
                  label: t('surfaceAlpha'),
                  value: state.surfaceAlpha,
                  min: 0,
                  max: 100,
                  onChange: function (v) { patch({ surfaceAlpha: v }); },
                }),
                h(ProgressField, {
                  label: t('inputAlpha'),
                  value: state.inputAlpha,
                  min: 0,
                  max: 100,
                  onChange: function (v) { patch({ inputAlpha: v }); },
                }),
                h(ProgressField, {
                  label: t('menuAlpha'),
                  value: state.menuAlpha,
                  min: 0,
                  max: 100,
                  onChange: function (v) { patch({ menuAlpha: v }); },
                })
              )
            )
          ),

          /* ---- 3) 页脚：恢复默认 + 说明 ---- */
          h(
            'div',
            { className: 'dws-foot' },
            h(
              'button',
              {
                type: 'button',
                className: 'dws-btn dws-btn--ghost',
                onClick: function () { controller.reset(); },
              },
              t('resetAll')
            ),
            h(SaveStatus, { t: t, controller: controller }),
            h(
              'details',
              { className: 'dws-details' },
              h('summary', null, t('moreHint')),
              h('span', { className: 'dws-note' }, t('shareMediaHint')),
              h('br', null),
              h('span', { className: 'dws-note' }, t('hint'))
            )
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

/* 设置页：只渲染壁纸卡片。
 *
 * 用工厂而不是普通组件：宿主渲染 `settings.section` 时只透传 `{ close }`，
 * 其余 props 靠槽位 `inject` 注入 —— 那条链路一旦拿不到值，组件里读
 * `props.t(...)` 就会 TypeError，React 直接把整块内容区卸载成空白。
 * 这里改成闭包捕获 t / controller，组件本身不依赖任何注入值。
 */
function makeSettingsPage(deps) {
  var t = deps.t;
  var controller = deps.controller;

  return function SettingsPage() {
    return h(
      'div',
      { className: 'dws-settingsPage' },
      h(SettingsCard, {
        t: t,
        controller: controller,
        bare: true,
      })
    );
  };
}

/* ======================================================================
 * 插件导出（闭包工厂的返回值 = 浏览器 fiber 的插件模块表）
 * ==================================================================== */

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

  /* 合成后的设置页：闭包捕获 t / controller，组件不依赖宿主注入。 */
  var SettingsPage = makeSettingsPage({
    t: t,
    controller: controller,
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

  /* 设置侧栏唯一入口：壁纸设置页。
   *
   * label 传函数而不是字符串：宿主用 `resolveSlotLabel` 取值（是函数就调用），
   * 传字符串会原样显示成键名；宿主 rows 的 getSnapshot 依赖 locale.revision，
   * 切语言时这个函数会被重新求值。
   *
   * 不用 `inject`：宿主渲染 section 时只透传 `{ close }`，而这条链路任何一环
   * 拿不到值时组件里的 `props.t(...)` 就会 TypeError，React 会把整块内容区卸载
   * 成空白（曾经就是这么白屏的）。SettingsPage 由 makeSettingsPage 闭包捕获
   * t / controller，不依赖任何注入值。 */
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

return module.exports; } });
