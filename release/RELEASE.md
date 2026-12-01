# 发布手册 — dsh-wallpaper-studio

三个产物：**npm 包** → **GitHub Release 附件** → **插件市场条目**。前两者独立，市场依赖前两者。

## 1. 准备令牌

只放在当前终端环境变量，不写进仓库：

```powershell
$env:NPM_TOKEN    = 'npm_xxx'   # npm → Access Tokens → 需勾选 Bypass 2FA
$env:GITHUB_TOKEN = 'ghp_xxx'   # 经典令牌勾 repo；细粒度令牌常因只读被 403，推荐经典
```

本机只有 Windows PowerShell 5.1（无 pwsh / npm / gh），脚本命令一律：

```powershell
powershell -ExecutionPolicy Bypass -File release\<脚本>.ps1
```

## 2. 发布步骤

```powershell
# 打包验收（不联网）：构建 → 契约校验 → 冒烟 → pnpm pack → 核对包内文件
powershell -ExecutionPolicy Bypass -File release\publish-npm.ps1

# 发 npm 并回读注册表确认
powershell -ExecutionPolicy Bypass -File release\publish-npm.ps1 -Publish

# 建仓库（首次）+ 提交 + push + 建 Release + 上传 tarball
powershell -ExecutionPolicy Bypass -File release\publish-github.ps1 -Owner <owner> -CreateRepo

# 插件市场：先 DryRun 前置检查，再正式 fork + 提交 yml + 开 PR
powershell -ExecutionPolicy Bypass -File release\submit-market.ps1 -Owner <owner> -DryRun
powershell -ExecutionPolicy Bypass -File release\submit-market.ps1 -Owner <owner>
```

附件文件名固定为 `dsh-wallpaper-studio.tgz`（不带版本号），这样 `releases/latest/download/` 地址长期有效。

## 3. 市场硬性要求

- 仓库满 **1 天**、带 `dsh-plugin` topic
- `package.json` 声明 `dsh.bundle`（只声明 `dsh.client` 不合格）
- `category` 取固定值之一（本包用 `theme`）
- 一个 PR ≤ 3 个条目；只加一个 yml，不手改 README / `.github/`
- 描述只写功能，不用营销词

## 4. 失败排查

| 现象 | 处理 |
| --- | --- |
| `'pwsh' 不是内部命令` | 用 `powershell`，不是 `pwsh` |
| `无法加载文件…未签名` | 加 `-ExecutionPolicy Bypass` |
| HTTP 401 | 令牌错 / 过期 / 带了空格 |
| HTTP 403 `Resource not accessible by personal access token` | 令牌权限不够，细粒度令牌常只读，换经典勾 `repo` |
| npm `EOTP` / 要求 2FA | 令牌需勾 Bypass 2FA |
| `push` non-fast-forward | `git pull --rebase` 后再跑 |
| 市场提示仓库太新 | 等满 24 小时 |

## 5. 文件清单

- `_lib.ps1` — 公共函数（跑命令 / 找 node+pnpm / GitHub API / 打包验收）
- `set-metadata.ps1` — 填 `<owner>`，生成市场条目与 PR 正文
- `publish-npm.ps1` — 打包验收 + 发 npm + 回读
- `publish-github.ps1` — 建仓库 / 提交 / push / 发 Release + 传附件
- `submit-market.ps1` — 前置检查 + fork + 提交 yml + 开 PR
- `market-entry.template.yml` / `PR-BODY.md` — 市场条目与 PR 正文模板

令牌只从环境变量读、用完即弃；push 令牌通过一次性 `http.extraheader` 注入，不进 `.git/config` 或 remote URL。`dist/` 与 `*.tgz` 已被 `.gitignore` 排除。
