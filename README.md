# dsh-wallpaper-studio

DeepSeek Harness（DSH）的动态壁纸插件：把图片、视频或内置渐变铺满整个界面，用「进度条 + 输入框」调背景效果与面板透明度。

纯客户端实现，不改宿主源码、不依赖原生模块；素材只存本机，不上传。

![渐变壁纸铺在界面底层，半透明设置卡片上用三条进度条调背景效果与面板透明度](docs/preview.svg)

## 功能

- **动态壁纸**：上传图片（JPG/PNG/WebP/GIF）/ 视频（MP4/WebM）、图片直链、6 套内置渐变；填充 / 适应 / 平铺。
- **进度条控件**：每个数值项都是一条进度条加一个可直接输入的数字框。输入框边打字边生效，进度条可点可按可拖，方向键 ±1 / Home / End 到两端。
- **背景效果**：壁纸可见度、背景模糊、界面磨砂、遮罩暗度。
- **界面通透**：主背景遮底、面板、输入框、弹层四档不透明度各自独立。
- **设置卡片按钮透明**：设置弹窗内计算背景为实色的按钮 / 链接按钮 / 实心胶囊标签自动改为透明底并切回主题前景色；开关与左侧导航保留选中态。图片生成设置卡片的保存按钮单独兜底。
- **两处入口**：设置 → 已安装插件 → 动态壁纸（设置卡片）；设置侧栏同一页；卡片上的「面板」可打开整页控制台。

改动即时生效并自动保存；卸载后界面完整还原成原生外观。

> 本插件只做壁纸。早期版本内嵌的 Islands 浮岛玻璃皮肤、以及主题色（强调色）功能均已移除：不产出任何 `--isl-*` 变量，也不覆盖 `--dsw-alias-brand-primary` 之类的强调色令牌，强调色完全交还宿主。需要玻璃皮肤请单独安装 dsh-islands-ui。

## 安装

三种装法任选其一。

```bash
# ① npm（推荐）
dsh plugin --profile web add dsh-wallpaper-studio

# ② GitHub 仓库直装（跟进 main 最新提交）
dsh plugin --profile web add github:xiaojiuop/dsh-wallpaper-studio

# ③ 离线：下载 Release 附件 dsh-wallpaper-studio.tgz
dsh plugin --profile web add ./dsh-wallpaper-studio.tgz
```

也可以在本机 DSH 里打开 **插件 → 添加插件**，选本地目录或粘贴上面的仓库地址。

装完重启宿主（客户端 bundle 只在启动时组装）。`--profile web` 指 Web GUI，桌面版换成自己的 profile 名。`package.json` 的 `files` 已含构建产物 `lib/`，无需现场构建。

## 使用

插件 → 已安装插件 → dsh-wallpaper-studio，点开即设置卡片；设置侧栏也有同一页入口。壁纸关掉时参数仍可调，方便先配好再开。

| 区块 | 控件 |
| --- | --- |
| ① 动态壁纸 | 缩略图预览、上传图片 / 视频、直链加载、移除 |
| ② 背景效果 | 壁纸可见度 · 背景模糊 · 界面磨砂 · 遮罩暗度（各一条进度条 + 输入框） |
| ③ 界面通透 | 主背景遮底 · 面板 · 输入框 · 弹层不透明度（各一条进度条 + 输入框） |
| 页脚 | 恢复默认、保存失败提示、更多说明 |

## 实现

- 前端插件是惰性 CJS 闭包工厂：`window.__ModuleLoader__.load({ id: "dsh-wallpaper-studio", factory: (require) => { … } })`；工厂返回 `{ name, inject: ['slots','locale','layout'], apply }`，平台模块只 `require('react')`。
- 壁纸层 `#dws-bg` 固定定位、`z-index:0`、出血 48px；宿主 `#root` 背景挖空后壁纸透上来。
- 透明度只覆盖 alias 设计令牌（`--dsw-alias-*`，带 `!important`），不写宿主私有类名；深浅模式各一组值。强调色令牌**不覆盖**。
- 前景色兼容层：宿主 / 插件把背景令牌当反色文字用（如主按钮文字 `color: var(--dsw-alias-bg-layer-1)`）时，CSSOM 只把这些前景声明改指向 `--dws-opaque-*` 实色变量，背景仍保持透明；新增样式表由 `MutationObserver` 补扫，关闭壁纸或卸载时逐条还原。
- 进度条控件 `ProgressField`：输入框存草稿字符串（否则输入 "12" 的中途会被 clamp 回写打断），带 `role="slider"` 与 `aria-valuenow` 保持无障碍语义。
- 配置存 localStorage，壁纸素材存 IndexedDB；`apply` 的 DOM 副作用都在 `ctx.effect` 里，卸载即还原。

## 开发

```bash
npm run build      # src/client.js → lib/client.js
npm run check      # 契约校验
npm run selfcheck  # DOM 桩自检（29 项）
npm run smoke      # 免宿主冒烟（28 项）
npm run progress   # 进度条交互自检（22 项）
npm run patch      # 前景兼容层 + 设置卡片按钮透明回归（27 项）
npm test           # 上面六项全跑一遍（发布前必过）
```

`build-client.mjs` 幂等：同一份输入反复构建，`lib/client.js` 字节一致。

## 发布

推一个 `v*` 标签即触发 `.github/workflows/release.yml`：跑全量自检、`npm pack` 出 `dsh-wallpaper-studio.tgz`、创建 GitHub Release 并把 tgz 挂上去。

```bash
npm version patch --no-git-tag-version   # 或 minor / major
git commit -am "chore: release vX.Y.Z"
git tag vX.Y.Z
git push origin main --tags
```

要同时发 npm，在仓库 Secrets 里放 `NPM_TOKEN`，然后在 Actions 里手动跑一次 **Release** 工作流并勾选 `publish_npm`。

## 隐私

不上传文件、不请求外部接口、不读取系统壁纸；素材与配置全留本机浏览器。

## License

MIT，见 [LICENSE](LICENSE)。
