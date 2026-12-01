# dsh-wallpaper-studio

DeepSeek Harness（DSH）的动态壁纸插件：把图片、视频或内置渐变铺满整个界面，同时调整主题色与面板透明度。内嵌浮岛（Islands）玻璃皮肤，两者共用同一套配色和透明度。

纯客户端实现，不改宿主源码、不依赖原生模块；素材只存本机，不上传。

## 功能

- **动态壁纸**：上传图片（JPG/PNG/WebP/GIF）/ 视频（MP4/WebM）、图片直链、6 套内置渐变；填充 / 适应 / 平铺，可调可见度、背景模糊、遮罩暗度、主背景遮底。
- **浮岛皮肤**：内嵌 dsh-islands-ui，开着皮肤时壁纸照样透出；侧栏、顶栏、输入卡、钉住会话区都是半透明玻璃层。
- **统一设置**：壁纸与皮肤合并在同一个设置页；强调色板换色即时生效。
- **外观调整**：面板 / 输入框 / 弹层三档独立不透明度，磨砂模糊，一键恢复默认。

改动即时生效并自动保存；卸载后界面完整还原成原生外观。

## 安装

```bash
# npm
dsh plugin --profile web add dsh-wallpaper-studio

# 离线：下载 Release 附件 dsh-wallpaper-studio.tgz
dsh plugin --profile web add ./dsh-wallpaper-studio.tgz
```

装完重启宿主（客户端 bundle 只在启动时组装）。`--profile web` 指 Web GUI，桌面版换成自己的 profile 名。`package.json` 的 `files` 已含构建产物 `lib/`，无需现场构建。

## 使用

插件 → 已安装插件 → dsh-wallpaper-studio，点开即设置卡片；设置侧栏也有同一页入口。壁纸关掉时参数仍可调，方便先配好再开。

| 区块 | 控件 |
| --- | --- |
| 动态壁纸 | 缩略图网格、上传图片 / 视频、直链加载、移除 |
| 背景效果 | 可见度、背景模糊、遮罩暗度、主背景遮底、缩放方式 |
| 界面磨砂 | 面板背后那层壁纸的模糊（输入卡与面板共用一档） |
| 主题色 | 强调色板（6 色） |
| 界面通透 | 面板 / 输入框 / 弹层不透明度 |
| 恢复默认 | 一键复位 |
| 浮岛皮肤 | 总开关、兼容状态、平滑光标、工作区图标 |

## 实现

- 前端插件是惰性 CJS 闭包工厂：`window.__ModuleLoader__.load({ id: "dsh-wallpaper-studio", factory: (require) => { … } })`；工厂返回 `{ name, inject: ['slots','locale','layout'], apply }`。
- 壁纸层 `#dws-bg` 固定定位、`z-index:0`、出血 48px；宿主 `#root` 背景挖空后壁纸透上来。浮岛的 `--isl-canvas` / `--isl-surface` 由壁纸透明度反算，皮肤画布随之半透明。
- 透明度只覆盖 alias 设计令牌（`--dsw-alias-*`，带 `!important`），不写宿主私有类名；深浅模式各一组值。
- 配置存 localStorage，壁纸素材存 IndexedDB；`apply` 的 DOM 副作用都在 `ctx.effect` 里，卸载即还原。
- 浮岛皮肤由 `scripts/sync-islands.mjs` 从上游切片、`scripts/build-client.mjs` 拼进同一个工厂；生成文件不要手改。

## 开发

```bash
npm run build       # src/client.js + 皮肤切片 → lib/client.js
npm run check       # 契约校验
npm run selfcheck   # DOM 桩自检（20 项）
npm run smoke       # 免宿主冒烟（28 项）
```

`build-client.mjs` 幂等：同一份输入反复构建，`lib/client.js` 字节一致。皮肤更新时（仅上游 dsh-islands-ui 变了才需要）先跑 `scripts/sync-islands.mjs` 再 `npm run build`。

## 隐私

不上传文件、不请求外部接口、不读取系统壁纸；素材与配置全留本机浏览器。

MIT License.
