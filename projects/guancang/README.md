# 观市 Beta · GuanCang

[手机在线体验](https://maomuyi.github.io/GuanCang/) · [H5 源码](H5/) · [iOS 源码](iOS/) · [部署状态](https://github.com/maomuyi/GuanCang/actions/workflows/h5-pages.yml)

观市 Beta（原观仓）提供独立维护的 SwiftUI 和 H5 两个版本。今日看盈亏与市场，持仓看累计收益和配置，策略看复核条件与回测。使用本地示例数据，不接券商，不自动交易。

**接手任务先读 [AGENTS.md](AGENTS.md)。首次安装、认证、提交与故障处理见 [命令行手册](docs/开发手册.md)。** 全程使用命令行。按当前任务执行，遇到账户验证、许可或管理员授权才请本人完成对应步骤。

## 先选维护端

| 版本 | 目录 | 运行 | 发布 |
| --- | --- | --- | --- |
| H5 网页 | [H5](H5/README.md) | `python3 H5/tools/serve.py`，打开 http://127.0.0.1:8756/ | 合入 main 后自动检查并部署到固定网址 |
| iOS 原生 | [iOS](iOS/) | `bash scripts/run.sh` | 按 Xcode 工程独立构建，仅修改 iOS 不触发网页部署 |

两端共用仓库，代码、资源、测试和发布各自独立。只调整一端时无需同步修改另一端。数据或品牌需要同步时，按 [H5 维护说明](H5/README.md) 显式更新。旧 gh-pages 分支仅保留历史快照。

## iOS 快速启动

在装有完整 Xcode 和 iOS 模拟器的 Mac 上执行。已有工作副本时直接进入仓库，跳过克隆。

```bash
git clone https://github.com/maomuyi/GuanCang.git
cd GuanCang/projects/guancang
bash scripts/run.sh
```

启动脚本优先使用已启动的 iPhone 模拟器，输出设备 UDID，编译、安装并启动 App。可用 `SIMULATOR_ID` 指定设备。它会重启该设备上的观市进程。需要隔离本机数据时使用单独的测试模拟器。

## iOS 验证

```bash
bash scripts/check.sh              # 账本、策略计算和模拟器测试目标编译
bash scripts/check.sh release      # 无签名 Release 编译
SIMULATOR_ID="$(bash scripts/run.sh --print-device)" bash scripts/check.sh ui
```

默认 UI 检查覆盖双主题和日度回撤。按改动追加相关用例。提交前核对暂存内容，默认从最新 main 建任务分支，推送后发起 PR。公开仓库禁止上传个人数据、凭据和签名文件。

[旧版三页](iOS/预览/精简版/观仓三页新标志版.png) · [深色版](iOS/预览/精简版/深色.png) · [开屏](iOS/预览/精简版/开屏动效.mp4) · [绿色玻璃历史版](https://github.com/maomuyi/GuanCang/tree/e67b5e5) · [双主题历史版](https://github.com/maomuyi/GuanCang/tree/689a56c)
