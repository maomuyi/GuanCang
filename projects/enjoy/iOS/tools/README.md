# 本地工具

[多账号发现、反馈和举报处理](../COMMUNITY.md)使用独立的 [run-community.command](run-community.command)，不需要百炼配置。

# ENJOY 百炼本地实测

仅用于 Mac 上的 iPhone 模拟器 Debug 版。启动已安装的 ENJOY 后，本地识别仍可独立使用。本次打开助手时同意自动分析语音后，转写文字会发给千问，录音留在设备上。关闭助手后授权重置。其他入口选择「用千问分析」「用千问翻译」「用千问整理」「用千问识别菜单」「生成 AI 菜图」并在弹窗确认，才会通过本机服务提交相应的句子、待识别菜单照片或菜名和分类。模型调用可能计费。配图为示意，菜品成分和实付以用户核对为准。

## 启动

在 iOS 目录运行 `tools/run-modelstudio.command`。可传入已启动的模拟器 UDID。此命令会重启模拟器上的 ENJOY。若服务未运行，它会在前台启动服务，关闭该终端即可停止。若需要重新安装，先运行 `./run.sh`。

需要 Node.js 22.13+ 和 macOS 的 sips。本机用户目录 `~/.config/enjoy/modelstudio.json` 使用 0600 权限，字段为 `ALIBABA_MODEL_STUDIO_API_KEY` 和 `ALIBABA_MODEL_STUDIO_BASE_URL`。服务仅接受北京工作空间专属域名。密钥由 Node 服务读取，模拟器只获得短期本地会话令牌。不要将配置、会话令牌或生成缓存放入仓库。

首次启动从用户提供的 `~/Downloads/归档.zip` 中读取已校验摘要的 DishLens 图像提示词函数。本机已保存该段规则到 `~/.config/enjoy/dishlens-prompts.mjs`，以后启动不依赖压缩包。不会加载归档里的环境变量或其他服务。

## 调用规则

- 菜单优先选择工作空间可用的 qwen3-vl-flash，其次 qwen3-vl-plus。记餐和改计划使用 qwen-plus 提取信息，交给本地校验和草稿流程。
- 饮料、汤、海鲜和套餐优先使用 wan2.7-image，其他类别优先 z-image-turbo。按归档配置区分生成参数、种子和超时。为减少画面文字，英文菜名生成时省略重复译名。
- 先查内置菜图和本机图片库。服务按 [菜品标识](../V2/dish-art.js) 查询 `~/.config/enjoy/generated/` 中的 JPEG，同时请求同一道菜只发起一次生成。菜价、分店、份数和提示词变化不要求重做图片。兼容原参数完整匹配的旧缓存。关闭服务不会清除此缓存。每次启动最多发出 12 次助手分析及店员翻译（合计）、8 次记餐及计划整理（合计）、6 次菜单、6 次图片请求，重启后重新计数。这是本地调试限制，实际收费以云账单为准。
- `node tools/modelstudio-live.cjs <ENJOY.app绝对路径> <输出目录> --live` 通过独立 WebKit 数据和虚构菜单进行付费联调。需要本地服务和 Playwright。测试替换原生 HTTP 转发层，实际请求百炼，截图写到指定目录。三道样例菜均有内置图，脚本会拒绝重复生图请求。可用 `node dish-art-check.cjs /path/to/ENJOY.app` 在离线环境测试生图缓存。

[Agent 验收说明](../AGENT-MVP.md)列出了意图识别和店员翻译的独立实测入口。
