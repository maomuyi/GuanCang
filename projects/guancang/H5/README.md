# 观市 Beta（观仓 H5）

[在线体验](https://maomuyi.github.io/GuanCang/) · [部署记录](https://github.com/maomuyi/GuanCang/actions/workflows/h5-pages.yml) · [线上版本](https://maomuyi.github.io/GuanCang/version.json)

独立静态网页，入口是本目录的 index.html。不要用观仓项目目录的早期看板。运行时没有 npm、外部字体、远程接口或 Xcode 依赖。

## 运行与分享

从观仓项目目录执行以下任一命令。

```bash
# 本机预览 http://127.0.0.1:8756/
python3 H5/tools/serve.py
# 同一可信局域网预览。en0 不是当前网卡时替换为实际网卡
python3 H5/tools/serve.py --host "$(ipconfig getifaddr en0)" --port 8757
# 导出独立 HTML 和静态站点 ZIP 到指定目录
python3 H5/tools/package.py ./dist
```

局域网地址只在服务器运行、设备可互访时有效。不要在明文 HTTP 下输入真实账本。远程分享直接使用上方固定链接。ZIP 仅用于另行授权的独立托管。iPhone 可用 Safari 打开并添加到主屏幕。HTTPS 或 localhost 支持 Service Worker 缓存，首次联网加载后可离线重访。单文件版适合桌面浏览器直接打开，手机聊天软件内置的文件预览可能禁止脚本。

## 提交与自动上线

日常维护只需 Python 3、Git 和浏览器。命令从观仓项目目录执行。示例分支、提交内容和暂存文件按任务替换。先确认工作区干净，保留其他成员的修改。

```bash
git fetch origin
git switch -c h5/chart-label origin/main
# 编辑 H5，运行本地预览和下方回归测试
git add -- H5/app.js H5/style.css
git diff --cached --check
git diff --cached
git commit -m 'H5 更新图表标签'
git push -u origin HEAD
gh pr create --base main --fill
```

只有在获得相应授权后才提交、推送或合并。网页 PR 自动检查，不更新生产站点。合并或直接推送到 main 时，只要涉及 H5 目录或 [发布工作流](../../../.github/workflows/h5-pages.yml)，GitHub Actions 就会检查脚本语法、打包并用 Chrome 打开手机宽度的首页。通过后发布到 GitHub Pages。仅改原生端不会触发。合入前应另跑受影响的交互验证，首页检查不覆盖全部功能。

- 生产地址固定，不用重新发链接。已打开页面需要刷新，CDN 更新可能稍有延迟。站点无需本机持续运行。
- 仅发布 [静态文件清单](tools/site_files.py) 和含源码提交号的 version.json。构建为资源加版本查询参数，按版本刷新离线缓存。不会发布 README、工具、测试、iOS 代码或本机记录到网页目录。GitHub 仓库本身公开。
- Pages 来源为 GitHub Actions，环境为 github-pages，生产分支为 main。部署凭据由 GitHub 临时签发，无需个人密钥。不要改回旧 gh-pages 分支。
- 两端独立维护。iOS 修改不会自动生成网页源代码。只有要同步示例账本或图标时才需要下面的 Swift 命令。

### 发布核验和恢复

```bash
gh run list --workflow h5-pages.yml --branch main --limit 5
# 替换为本次运行编号
gh run watch <运行编号> --exit-status
curl -fsSL "https://maomuyi.github.io/GuanCang/version.json?check=$(date +%s)"
```

核对返回的 commit 与实际部署的 main 提交一致。后续纯 iOS 提交不会改变网页版本。打开固定网址核对改动。若失败，用 `gh run view <运行编号> --log-failed` 排查。修复后正常合入，或在获授权后用 `gh workflow run h5-pages.yml --ref main` 重发当前版本。需要回退时，在新分支恢复受影响的 H5 文件，经检查和合并后自动发布，避免撤销同一提交中的 iOS 修改。

## 维护

- 样式在 style.css，导航、视图、交互和回测在 app.js。定投计算在 execution.js，历史回放和 BTC 收盘快照分别来自 execution-replay.js 和 execution-btc-close.js。快照过期时页面提示等待核验。账本示例来自 iOS/Ledger.swift。导出仅包含工程示例，不读取模拟器或用户文件。
- 从观仓项目目录刷新账本示例，核对 JSON 差异后再打包。观市 Beta 的标志单独维护，直接复制 iOS 品牌资源会覆盖网页标志。

```bash
work=$(mktemp -d)
swiftc iOS/Ledger.swift H5/tools/main.swift -o "$work/export" && "$work/export" > "$work/data.js" && cp "$work/data.js" H5/data.js
```

- 本机偏好、规则、手记和待对账流水使用当前浏览器和站点的 localStorage，不与 iOS 自动同步。更换地址、浏览器或清除数据前先备份。JSON 备份按原生版本 1 字段导入、去重合并，包含手记与待对账流水，不含偏好和策略。备份未加密。
- 支持深浅色、图表查值、全屏、配置回放、分组持仓、7/30/360 日盈亏贡献、定投执行说明、滚动回测、日度对照、年册与分享长图。网页绘图、系统控件和过渡会与原生有差异。分享不可用时下载 PNG。手动遮挡不等于身份验证。网页不提供原生 Face ID、桌面小组件或后台通知，提醒仅在网页运行时检查。
- 不要上传本机备份或真实投资记录。部署时只发布 package.py 列出的静态资源，避免暴露仓库其他内容。

## 回归

先启动本机预览。需要 Node.js 和 Playwright 的测试可以安装到独立目录。项目运行本身不需要它们。

```bash
qa=$(mktemp -d)
npm install --prefix "$qa" playwright
"$qa/node_modules/.bin/playwright" install chromium webkit
NODE_PATH="$qa/node_modules" node H5/tools/verify.cjs http://127.0.0.1:8756/
NODE_PATH="$qa/node_modules" node H5/tools/offline.cjs
```

本机已有 Chrome 时可设置 CHROME=1 使用该浏览器。测试使用独立浏览器上下文，核对金额、回撤、区间切换、配置、账本、备份、长图与窄屏。另需在目标手机浏览器核对安全区、触摸滚动、键盘和系统分享。
