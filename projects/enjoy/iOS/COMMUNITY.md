# ENJOY 发现与本机试用

在 Mac 上双击 [run-community.command](tools/run-community.command)，浏览器会打开 [本机 ENJOY](http://127.0.0.1:8415/)。首次启动会编译菜单识别工具。关闭运行服务的终端窗口会停止服务，再打开可以继续使用原来的账号和短评。

需要 Node.js 22.13 或更高版本并支持 `node:sqlite`。带图短评还需要 `jpegtran`。Mac 上的菜单识别使用 Xcode 工具链和 Apple Vision，翻译使用 macOS 26 或更新版本已经安装的语言包。缺少这些能力时可输入菜单，未译出的菜名保留原文。菜单识别工具与 iPhone 复用 [MenuVision.swift](MenuVision.swift) 和 MealCore。

## 两个账号怎么试

1. 在普通窗口和无痕窗口分别打开同一地址，点「发现 → 登录或注册 → 注册新账号」。使用不同昵称。同一个浏览器资料下的普通标签页共用登录状态和本机资料。
2. 在 A 写短评，选目录中的分店和菜品。默认「仅存本机」。要让 B 看见，选择「公开到发现」，再点「预览并发布 → 公开发布」。检查昵称、分店、菜品、照片和文字。
3. 在 B 看推荐，点作者头像或菜名查看相关短评。试试关注、点赞、评论、取消关注。手动刷新可立即取回更新。停留在发现或消息页时，页面会定期检查变化。编辑内容或打开弹窗时暂停刷新。
4. A 从「消息」打开原帖。B 可以删除自己的评论。A 可以从「管理短评」撤回正文、照片和评论。举报与屏蔽在「更多操作」或「管理评论」里。进入自己的发现账号可查看关注名单、解除屏蔽、退出或用密码确认注销。
5. 「我的 → 设置与隐私 → 意见反馈」发送前需要确认。收到编号表示服务已经保存这段文字和版本信息。未连接服务时仍可复制，账号无需提供邮箱或手机号。

本机服务默认只监听 `127.0.0.1:8415`。本机的浏览器与 iPhone 模拟器可以互通。另一部手机不能用这个地址访问你的 Mac。

## iPhone

启动上述服务后，在 iOS 目录用以下命令运行已指定的模拟器。UDID 可用 `xcrun simctl list devices booted` 查询。

```sh
./run.sh <UDID> --enjoy-community-local
```

也可以在 Xcode 的 ENJOY 调试方案中加入启动参数 `--enjoy-community-local`。只有 Debug 模拟器接受这个本机参数。正式应用需要将构建设置 `ENJOY_COMMUNITY_URL` 指向运营方自己的 HTTPS 来源。未配置时，保留本机收藏、短评、菜单、偏好和手记。演示参数与发现服务互斥。

## 数据和运维

- 默认数据库为 `~/.local/share/enjoy/community.sqlite`。可用 `ENJOY_COMMUNITY_DB` 指定独立路径。服务使用 SQLite WAL，备份时请使用 SQLite 的备份功能，或先关闭写入进程。不要将数据库、导出、真实照片或配置密钥放进仓库。
- 昵称是登录名。密码经过加盐派生，客户端通过 HttpOnly Cookie 维持会话，最长 30 天。当前没有邮箱、手机号验证或找回密码服务。发现账号与饮食档案分开，切换账号不会切换设备上的私人记录。在共用设备上请使用不同浏览器资料。
- 发布只接受目录中的分店菜品、文字、再点意愿和用户选择的照片。照片在客户端重新编码，服务端再次移除 JPEG 附加元数据。最多 12 张，请求总量上限 7 MB。图片里的文字、人脸等仍可能透露个人信息。公开内容可由能访问该服务的访客查看。屏蔽影响已登录账号的可见内容。
- 未主动公开的手记、餐桌、同行人、消费记录、饮食限制和菜单原图不会进入发现数据库。反馈按编号独立保存，不与公开账号关联。客户端显示的“已收到”不代表已有人处理。
- 本机的 `/api/device` 只在 Mac 启动器明确启用时接收菜单识别和系统翻译请求，不落盘。参考汇率请求只向固定来源发送币种组合。设置线上来源后会关闭这个本机接口。公开网页可手动输入菜单，iPhone 仍在设备上识别。

### 处理反馈和举报

在有数据库权限的机器上从 iOS 目录运行。默认只列待处理项。操作员使用记录编号处理，管理命令不对浏览器开放。

```sh
node tools/community-admin.mjs queue
node tools/community-admin.mjs feedback
node tools/community-admin.mjs reports
node tools/community-admin.mjs hidden
```

`close f1` 标记反馈已处理，`dismiss p1` 结束对一篇短评的举报。用 `hide p1` 隐藏短评和对应照片、评论，`hide c2` 只隐藏一条评论，`restore c2` 恢复显示。把示例编号换成待处理记录的实际编号。指定其他数据库时，管理命令和服务的环境变量必须一致。

### 需要跨设备时

部署由运营方另行授权。将 `ENJOY_COMMUNITY_ORIGIN` 设为不带路径和末尾斜线的专用 HTTPS 来源，再运行 `node tools/community-server.mjs`。用受控反向代理转发到本机端口，保留原始 Host 和 Origin，覆盖客户端传入的 X-Real-IP，禁止缓存和记录请求体、Cookie。正式发布前还需明确反馈负责人、账号恢复、举报时限、隐私政策与备份保留策略。

## 本地回归

```sh
node tools/community-check.mjs
node community-live-check.cjs /path/to/ENJOY.app
node community-live-check.cjs /path/to/ENJOY.app --chrome
node manual-menu-check.cjs /path/to/ENJOY.app
node photo-storage-check.cjs /path/to/ENJOY.app
node library-conflict-check.cjs /path/to/ENJOY.app
node interaction-detail-check.cjs /path/to/ENJOY.app
```

账号测试使用独立的临时数据库。浏览器用例需要 Playwright。真实商家订位、下单或付款不在测试范围内。ENJOY 生成询位草稿、请柬和店员清单，操作由用户确认。
