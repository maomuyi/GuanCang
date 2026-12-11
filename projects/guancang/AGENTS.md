# 观仓维护约定

本文件适用于观仓项目目录。接手后直接检查环境和代码，执行任务、验证并报告结果。具体命令见 [命令行手册](docs/开发手册.md)。不要把能自动完成的安装、定位、编译和截图步骤转交给用户。遇到登录、许可、管理员授权或缺少仓库权限时，说明具体阻塞，继续其他可做的工作。

## 先确定维护端

- 网页任务只改 `H5/` 及必要的网页文档、部署配置。先读 [H5/README.md](H5/README.md)。从观仓项目目录执行 `python3 H5/tools/serve.py`。普通 H5 开发无需安装 Xcode。下面的原生代码地图、启动脚本及 Swift 验证要求只适用于 iOS。
- iOS 任务以 `iOS/` 和原生脚本为准。跨端同步要明确范围，两端分别验证。不要自动覆盖 H5 的数据、视觉或交互。
- H5 以 main 的 `projects/guancang/H5/` 为源码。不要手动推送 gh-pages。合入 main 会公开部署。推送前说明影响，检查公开文件不含个人数据。PR 只检查。发布后核对 Actions 结果、线上 version.json 和实际页面；只推送任务分支时不得声称已上线。
- H5 生产地址为 https://maomuyi.github.io/GuanCang/ 。保留站点路径、浏览器本地数据和备份兼容性。新增静态文件时同步检查发布清单、离线缓存和打包脚本。

## 首次接手

- 仓库为 `https://github.com/maomuyi/GuanCang.git`。如果只拿到仓库地址且本机还没有 Git，用下一行命令读取安装步骤。
- `curl -fsSL https://raw.githubusercontent.com/maomuyi/GuanCang/main/projects/guancang/docs/%E5%BC%80%E5%8F%91%E6%89%8B%E5%86%8C.md`
- 环境就绪后在观仓项目目录执行 `bash scripts/run.sh`，核对启动截图。仅需阅读或修改文档时跳过构建。

## 开始工作

1. 从观仓项目目录执行 `git status -sb`、`git remote -v`、`git log -3 --oneline`。联网可用时执行 `git fetch origin`。确认工作副本、分支和任务范围。
2. 保留未提交改动。工作区不干净时隔离任务或逐块暂存，禁止擅自清空、覆盖、暂存他人的文件。多人并行时默认从 `origin/main` 新建短期分支。已有任务分支就继续使用。
3. 先看当前入口、模型、共享组件和相关测试。历史评审文档和旧截图仅供追溯。观仓项目目录的 ZIP、汇报素材和临时脚本都不是构建依赖。
4. 只改任务涉及的范围。新增 Swift 文件时检查 Xcode 工程的文件引用、目标成员及编译阶段。不要把检查程序、图标生成脚本编入 App。

## 代码地图

| 修改目标 | 从哪里开始 |
| --- | --- |
| 启动、通知、锁屏、偏好、手记 | `iOS/App.swift`、`Studio.swift`、`Services.swift` |
| 主导航、行情、持仓、历史配置 | `Screens.swift` 的 Home、Feed、Today、Holdings，配合 `Explorer.swift` |
| 信号、规则配置、主图、日度对照 | `Strategy.swift` 的 Strategy、LongStudy、DailyStudy、RecoveryHistory |
| 账本、收益、交易、阶梯、回测 | `Ledger.swift` 的 Book、Gate、Trial、Comparison、LocalFiles |
| 颜色、卡片、图表、动画 | `Design.swift`、`Charts.swift`、`Assets.xcassets` |
| 年度回顾、里程碑、分享 | `Almanac.swift` |
| 小组件 | `DeskFace.swift`、`Widget/Desk.swift`，核对 App 和扩展两个目标 |
| 图标、开屏 | `BrandAssets/GuanCang.svg`、`Brand.swift`、`BrandCanvas.storyboard`。改 SVG 后从 iOS 目录执行 `swift BrandAssets/Mark.swift`，一起提交生成的图标和启动资源 |
| 检查 | `Checks/Verify.swift` 验证计算，`Checks/FlowTests.swift` 验证界面。两者独立执行 |

表中省略的路径均相对 `iOS/`。

## 产品和数据边界

- 保持「今日、持仓、策略」三页。今日突出当日盈亏与贡献，持仓突出建仓以来净盈利，策略优先说明当前是否需要复核。能在原处完成的操作尽量不增加页面。保留必要的币种、日期、风险、异常和操作反馈。
- 沿用纯色深浅主题、共享色值和系统字体。绿色用于重点与选中状态，不能只靠颜色表达涨跌。检查窄屏、大字号、深浅色、减少动态效果和可访问标签。
- 当前使用本地示例数据。不得把推演当作成交、把回测当作个人收益，或擅自接入真实账户、行情、自动下单。规则改变后，固定规则回测仍须明确适用范围。
- 入金、出金不计入投资盈亏。注意已平仓、分红、费用、舍入和币种。个人账本、月度策略回测、日度双基准对照分别计算，不能混用样本、起点和费用。回撤区分前高至收复、谷底至收复、尚未收复和无回撤。
- 手记和待对账流水保存在应用沙盒 Application Support 的 Journal.json、Imports.json。偏好和策略配置使用 UserDefaults。修改格式或键名时保留旧数据读取能力，补迁移测试。不要为排错卸载应用、抹掉模拟器或删除用户文件。

## 验证与交付

- Swift 变更先运行 `bash scripts/check.sh`。计算变更在 Verify 增加正常、边界和异常样本。UI 修改亲自验证受影响路径，运行对应 UI 测试。共享样式、图标或工程配置变更再运行 `bash scripts/check.sh release`。只改文档时核对路径、链接和命令。
- UI 测试使用独立模拟器，避免覆盖个人设置。不要并发操作同一设备。失败先查日志和 xcresult，区分产品问题、测试定位错误和环境问题。禁止删断言换取通过。
- 提交前检查 `git diff --cached --stat`、`git diff --cached` 和 `git diff --cached --check`，逐一核对二进制文件。仓库公开。不得提交密钥、令牌、签名证书、真实交易、个人备份、设备标识或含隐私的截图。
- 只在任务授权范围内提交、推送或创建 PR。默认按功能分支协作。明确要求直接更新 main 时先拉取并检查远端，再正常推送。禁止强推、改写共享历史、绕过保护规则或擅自合并他人分支。
- 交付说明改了什么、入口、验证范围、未验证项和剩余风险。已推送时核对远端 SHA 并附链接。明确区分本地提交、远端分支、合并、真机验证和发布。

### 启动回归

系统会缓存启动快照。BrandCanvas.storyboard 只使用 CanvasBase，标志由 BrandOpening 展示。修改开屏或图标时，保留装过旧版的模拟器，先录旧版冷启动，再覆盖安装新版，分别录制浅色、深色冷启动。录制必须从启动进程之前开始，核对系统首帧、应用动画、首页和锁屏。不要先清缓存或卸载，否则可能漏掉升级问题。同步递增应用与小组件的构建号。
