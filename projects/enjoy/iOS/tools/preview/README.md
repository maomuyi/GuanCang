# ENJOY 交互评审

在 iOS 目录运行。交互稿从指定的 ENJOY.app 读取 V2、版本和媒体资源。也可以省去 `--app`，直接使用工作区文件。成品可离线打开，重建时请使用新的输出路径。

```sh
app=/path/to/ENJOY.app
review=$(mktemp -d)
python3 tools/preview/build.py "$review/ENJOY-iOS.html" --app "$app" --compact --atlas --maps-demo
```

上述命令从首页开始，主预览与 iOS Debug `--enjoy-demo` 共用六城档案，各自保存。顶部可选择 18 Pro（402 × 874）、18 Pro Max（440 × 956）和 Duo 折叠、展开横竖屏。直板和 Duo 折叠可点右侧「旋转」。窄窗口再点已选的直板或折叠机型，即可转向。需要从星图开始时追加 `--earth`。不需要实景入口时去掉 `--maps-demo`。

运行 `node tools/preview/journal-check.cjs 交互稿.html` 验证空搜索、短评对应记录、无资料时的导览及导出选项。运行 `node tools/preview/verify.cjs 交互稿.html 截图目录 slabMax` 验证场景。可替换为 `slab`、`slabTurn`、`slabMaxTurn`、`duoFold`、`duoTurn`、`duoOpen` 或 `duoPort`。

加上 `--figures` 从双人搭配开始。加上 `--figures --cover amis` 从餐厅精选开始。左侧可以直接试套餐切换、购物车撤销、平摊人数、逐道展示和回顾换期。点「模拟同桌加减菜」可在这份离线示例里加菜，再点一次撤回。语音演示使用合成音。运行 `node tools/preview/figures-check.cjs 交互稿.html` 检查 WebKit，追加 `--chrome` 检查 Chrome。

加上 `--voice` 可以从「语音顾问」开始。打开声音，点「开始语音演示」。在顾问播报时点「试试改口」，六位改成八位，时间推迟半小时。再点手机里的麦克风，顾问会保留新时间，改回六位，费用留在屏幕上。可以随时暂停或撤回。

演示里的客人和顾问都是本地 AI 合成音。预设客人语音只打进交互稿。右侧「慢一点听金额」可在顾问说话时插入，随后可以换回正常语速。用 `--voice` 导出时，如果系统能找到 `ffmpeg`，会为演示用句生成保持音高的慢速版。网页不申请麦克风权限，也不上传内容。顾问使用同一份安装包里的完整语句和句间停顿。浏览器不能播放时保留文字，手动「听建议」还可调用本机可用的系统朗读。输入框可以自由打字。

加上 `--directory` 从首页进入「全部餐厅」，可同时加 `--atlas` 保留六城食旅星图。餐厅和分店列表每次加载 18 家，滑近底部自动追加。点餐厅图片查看菜单，返回时保留已经加载的餐厅和滚动位置。切换搜索、筛选或排序后，从新结果的第一批开始。运行 `node directory-lazy-check.cjs 交互稿.html --full` 检查完整目录、分店、混合搜索及列表返回，也可追加 `--chrome`。

选门店、选菜、菜品对比和换菜弹窗在各自列表内续载。清单多选和短评搜索也会在滚动时追加结果。运行 `node picker-stream-check.cjs 交互稿.html` 和 `node selection-stream-check.cjs 交互稿.html` 检查滚动、筛选、跨批次勾选及取消重开。顾问门店列表用 `node assistant-flow-check.cjs "$app"` 检查选店、序号与后续操作。

加上 `--menu` 直接打开分店菜单，点菜图看详情。返回后可在「全部餐厅」搜索其他分店。

加上 `--earth` 直接打开「食旅星图」。点新加坡的光点，下方照片墙显示当地记录。全球视图的「到访餐厅」可查看「南岸小馆」两次用餐。链接末尾加 `#S01`、`#Places`、`#VisitHistory` 或 `#FootprintCard` 可分别进入地球、门店清单、同店记录和分享预览。加上 `--compact` 时若有 cwebp，会用无损 WebP 封装图标。用 `node food-earth-check.cjs 交互稿.html` 检查旋转、筛选、回看、图片与隐私，用 `node footprint-export-check.cjs 交互稿.html` 检查单图分享通道。均可追加 `--chrome`。

使用 `--compact --earth --atlas --cover amis` 从广州附近开始看六座城市。链接末尾加 `#Country`、`#Province`、`#City` 可分别定位到中国、广东和广州。广东有广州和深圳两座城市，广州的「榕荫茶楼」记录了两次用餐。成都、杭州和东京各有一家店，新加坡沿用原有五家分店示例及坐标。新增的七餐仅在六城演示档案中出现，使用虚构的店名和现成的菜式示意图，只记录到城市。运行 `node tools/preview/atlas-check.cjs 交互稿.html` 检查多城档案、店内记录与重置，也可追加 `--chrome`。

运行 `node earth-zoom-check.cjs 交互稿.html` 测试逐层点击、筛选清单、回到原视角、双击、滚轮和键盘。追加 `--chrome` 还会用两个触点模拟捏合操作。紧凑版用 Base85 封装每份媒体，保留编码后的字节及原始长度，按需解码。可用 `node tools/preview/media-check.cjs 交互稿.html` 验证全部图片和语音。

从六城示例的照片墙向左滑两次，可从广州的两家手填餐厅切到新加坡有分店坐标的「南岸小馆」。用 `node photo-follow-check.cjs 交互稿.html` 验证照片与地图的双向联动、店标、选区、顺序、返回和分享范围，支持 `--chrome`。

可从左侧体验「餐厅精选」「点菜入桌」和「发现短评」，链接末尾对应 `#H01`、`#D01`、`#F01`。从 iOS 目录运行 `node premiere-light-check.cjs 交互稿.html`，另有 `dish-flight-check.cjs`、`discovery-reaction-check.cjs` 检查手势和动效。均可追加 `--chrome`。

加上 `--awards` 从「美食成就」开始。「全部页面」中可直接打开徽章星球、单枚徽章或成就分享卡。链接末尾也可加 `#Awards`、`#BadgeOrbit`、`#Badge` 或 `#AwardCard`。空白档案需先保存一餐才能分享。在演示档案中补记一顿六人聚餐，可以同时点亮用餐和聚餐徽章。

用 `--compact --awards --atlas --cover amis` 同时预览纪念币和六城足迹。翻到背面可回看点亮徽章的那一餐。离线模式下，进入手记点地点可核对地图链接。

### 实景地球评审

```sh
python3 tools/preview/build.py "$review/ENJOY-实景地球.html" --app "$app" --compact --earth --maps-demo --atlas --cover amis
```

1. 在支持 WebGL 的浏览器打开生成的文件。点「开启实景」，通过 [Google 官方入口](https://console.cloud.google.com/google/maps-hosted/tos) 领取未绑定账单的 Maps Demo Key。需要本人登录并同意演示条款。若要求开通结算，直接取消即可继续用离线版。
2. 将演示密钥粘贴到本机弹窗，确认没有绑定账单，点「开启实景地球」。网页无法从密钥字符串判断账户状态，请勿使用普通计费密钥。密钥只在当前页面内存中使用，刷新、切回离线或加载失败即清除。地图会向 Google 请求影像。
3. 地球上选中国、广东和广州，下方应显示 3 餐。回到全球，从第一张照片向左滑两次，地图应飞到新加坡的示例分店。点门店标记、打开手记，再点地点或返回，核对照片与视角。三维建筑覆盖由 Google 决定，其他地区显示卫星地形。示例店名和地点只用于测试。
4. 点 ⓘ 切到离线地球。禁用网络或无法加载 Google 时应仍能使用本地足迹、相册和分享。分享图片不包含 Google 地图截图。

[免费演示范围及额度](https://developers.google.com/maps/documentation/javascript/demo-key)以官方说明为准，仅限原型评估。普通导出不含在线渲染器。启用 `--maps-demo` 的导出仅在确认后加载隔离的 Maps JavaScript API。支持 `moveBefore` 的浏览器短时保留同一地图实例，减少手记往返时的重复加载。运行 `node tools/preview/earth-demo-check.cjs 交互稿.html` 和带 `--chrome` 的版本检查输入确认、地图联动、手记与分享返回、密钥清除和失败回退。测试拦截全部外部请求，不能验证实际影像或账号权限。

### Google Cloud 本机预览

用上面的命令生成含 `--maps-demo` 的 HTML，使用已登录且获准读取该项目密钥和配额的 gcloud 账号。在 iOS 目录执行以下命令，`PROJECT_ID` 为获准使用的本机项目 ID。

```sh
python3 tools/preview/serve-globe.py "$review/ENJOY-实景地球.html" --project "$PROJECT_ID" --open
```

浏览器打开 [ENJOY](http://127.0.0.1:18736/)，进入「食旅星图」即可操作实景。按 Control-C 结束服务。交付目录里的 `打开 ENJOY 实景地球.command` 同时支持首次启动和重新打开。复制到其他目录时保留隐藏的 `.globe` 文件夹。仅分享 HTML 时，收件人可浏览离线地球，不会继承本机的 Cloud 权限。

公开站、本机启动器和 iOS 共用每月 5,000 次实景加载额度，每月 1 日美国太平洋时间零点重置。每次新加载 Google 实景脚本前，启动器向 `https://enjoy-food-atlas.maomuyi.chatgpt.site/atlas-admission` 发送空的 POST 请求，用 `X-Enjoy-Client: mac` 标识来源。请求不附带密钥、位置、手记或照片。只有收到 204 才加载实景。额度用完或服务不可用时自动回到离线地球。平移、缩放和切换照片复用同一地图，不重复计次。获准后加载失败也会占用一次额度。Google 按结算账号汇总用量，同一账号下其他项目的使用量也会影响[免费额度](https://developers.google.com/maps/billing-and-pricing/pay-as-you-go)。

启动器保留平面地图每天最多 40 次的检查。网页密钥 `enjoy-3d-web-local` 仅允许 `http://127.0.0.1:18737/*` 使用 `maps-backend.googleapis.com`。核对失败则停止启动。Google 脚本仅在独立来源的内嵌地图中运行。浏览器按 Maps JavaScript API 的要求向 Google 发送网站密钥，不将其写入交互稿、命令行或页面存储。不要将本机服务转发到公网。

升级时先在旧版启动器的终端按 Control-C 停止旧服务。运行 `python3 tools/preview/serve-globe-check.py` 可离线验证来源检查、按次申请、额度耗尽、网络失败和旧服务识别，不读取本机凭据或消耗地图额度。

运行 `node award-mint-check.cjs 交互稿.html`、`node google-footprints-check.cjs 交互稿.html` 和 `node gesture-journey-check.cjs 交互稿.html` 检查纪念币、地图链接、首页撤回、顾问推荐和长按预览。均可追加 `--chrome`。只检查链接参数和本地交互，不提交搜索或调用地图服务。

加上 `--advisor` 可以直接打开顾问的六人晚餐示例。点时间或人数调整条件，从「更多」切换午晚餐、比较餐厅或起草询位信息。加上 `--host` 可以直接进入 Odette 的「安排用餐」。这些参数只影响交互稿的首屏。

加上 `--invitation` 可直接查看 Odette 请柬。右上角切换中英文。「保存图片」下载当前语言的 JPEG。浏览器不支持分享图片时，可选择复制请柬文字或下载图片。

加上 `--bilingual` 从示例菜单进入「双语对照」。点菜名放大，或点「查看原图」核对照片和价格。演示使用内置菜单和本地译名。

加上 `--portions` 可直接调整珍宝海鲜的双人搭配。示例将炸小馒头调到 5，已知小计为 S$21。点恢复按钮可回到原搭配。

推荐用 `--compact` 导出单文件，直接用新版 Safari 或 Chrome 离线打开。导出需要 avifenc、dwebp 和 ffmpeg。餐厅封面、菜图和透明餐盘保留原尺寸，分档压成 AVIF。语音转成 24 kHz 单声道 AAC。图片和声音均为有损压缩，仅用于交互稿，App 原件不变。页面与资源索引用 gzip 压缩，浏览器需支持 AVIF 和 DecompressionStream。打开时只解析页面和索引，用到具体图片或语音时再解码。

若浏览器不支持 AVIF 或 DecompressionStream，可改用 `--webp`（需要 cwebp）。两个选项都省略时保留原始图片和常速语音。所有模式均按内容去重图片。可选的 `--widgets /path/to/renders` 会加入由 SwiftUI ImageRenderer 渲染的小号和中号组件。目录中须有 `widget-{zh,en}-{small,medium}-photo.png` 四张图。生成的 HTML、截图和设备资料留在仓库之外。

## 怎么看

生成时加 `--cover gallery`，首页第一张卡展示 Odette 的菜系和代表菜。加 `--venue candle`，交互稿会从 Candlenut 菜单开始。返回可继续划卡。链接末尾加 `#H01` 可以直接从首页开始。

- 「交互原型」从餐厅精选开始。按住卡片左划换店，右划回看，也可以用触控板双指横划、方向键或「换一家」。点封面看菜单，点套餐看菜图，下拉收起餐厅。左侧「主人安排」「客人请柬」可直接查看同一场六人晚餐。右上角可切换明暗或重置演示。
- 「细节走查」有 27 个可以直接操作的例子。每个例子使用独立的临时资料。切回主原型，原先编辑的内容和弹层都在。点「重放」从这一步重新开始。
- 右上角可切直板、折叠外屏、展开横屏和展开竖屏。选外屏后可以旋转。切换屏幕不重建资料。链接末尾加 `#T01@duoFold` 到餐桌，加 `#Translated@duoTurn` 看外屏横向的原图翻译，加 `#Meals@duoOpen` 看内屏餐厅切换。浅色首页用 `#H01@slab@day`，请柬用 `#G01`。

「产品研究」的七组对照涵盖 16 款产品、3 份平台资料和 3 段参考视频。推荐和续看体验以 [Apple TV](https://support.apple.com/guide/tvapp/find-things-to-watch-atvbb35c9fc3/web) 为主，内外屏交互参考 [iPhone Duo 适配指南](https://developer.apple.com/videos/play/tech-talks/111461/)。具体观察、对应页面和来源在 [research.js](research.js)。

## 怎么验

需要 Node、Playwright 和 WebKit。自定义 WebKit 可通过 `WEBKIT_BIN` 指定。

```sh
node menu-first-check.cjs "$app"
node card-swipe-check.cjs "$app"
node card-swipe-check.cjs "$review/ENJOY-iOS-Apple-TV-Duo.html"
node venue-dock-check.cjs "$app"
node venue-dock-check.cjs "$review/ENJOY-iOS-Apple-TV-Duo.html"
node salon-check.cjs "$app"
node advisor-check.cjs "$app"
node reservation-check.cjs "$app"
node invitation-check.cjs "$app"
node invitation-check.cjs "$review/ENJOY-iOS-Apple-TV-Duo.html"
node interaction-polish-check.cjs "$app"
node duo-check.cjs "$app"
node plating-check.cjs "$app"
node scan-motion-check.cjs "$app"
node tools/preview/gesture-check.cjs "$review/ENJOY-iOS-Apple-TV-Duo.html"
node tools/preview/media-check.cjs "$review/ENJOY-iOS-Apple-TV-Duo.html"
for size in slab duoFold duoTurn duoOpen duoPort
do
  node tools/preview/verify.cjs "$review/ENJOY-iOS-Apple-TV-Duo.html" "$review/$size" "$size" || exit 1
  node tools/preview/details-check.cjs "$review/ENJOY-iOS-Apple-TV-Duo.html" "$review/details-$size" "$size" || exit 1
done
```

`media-check.cjs` 会离线解码全部图片和语音，核对同图路径及语音重播。追加 `--chrome` 可在 Google Chrome 中复查。

交互稿使用内存数据和样本图片。同桌的两种角色在同一份 HTML 内通信。不会向门店发送订单。相机、系统权限、地图、语音、iCloud、局域网扫码和小组件在系统桌面的表现须在对应设备上另验。iOS 内的换屏与返回路径见[验收清单](../../REVIEW.md)。

## 顾问语音与其他交互

```sh
python3 tools/preview/build.py "$review/ENJOY-对话.html" --app "$app" --webp --voice
node consultation-check.cjs "$app"
node finishing-check.cjs "$app"
node tools/preview/voice-check.cjs "$review/ENJOY-对话.html"
```

最后一条命令可追加 `--chrome`。两种浏览器都用本地合成的客人声音和预设转写。脚本检查 Web Audio 实际启动的声音、打断后取消的队列、费用隐私、撤回和暂停补充，还会检查店员展示、口味选择和切换外观。真机仍需确认外放、耳机、拾音和插话延迟。

## 顾问、菜单和用餐计划

```sh
python3 tools/preview/build.py "$review/ENJOY-顾问.html" --app "$app" --webp --advisor
node tools/preview/consult-check.cjs "$review/ENJOY-顾问.html"
```

已安装 Google Chrome 时，可以给上面的测试命令追加 `--chrome`。测试使用独立的离线页面，覆盖按比例缩放后的人数加减、键盘调整时间、跨页返回、临时比较、修改计划、中英文请柬和横屏视图。设备触感、真实语音及餐厅余位需要单独确认。

## 详情与设置

构建时加 `--interiors` 会从菜品详情开始。桌面左侧可在「主流程」和「详情与设置」之间切换，选择具体入口时才会跳转。手机上用「全部页面」进入同一批页面。常规构建仍从首页开始。

运行 `node tools/preview/interiors-check.cjs /path/to/ENJOY.html` 检查同店换菜、预算、导航切换后的草稿、跨年调整、明暗外观和存储占比。使用带 `--interiors` 的交互稿，测试只读写示例资料。

## 联网参考汇率

默认导出仍可完全离线使用。需要联网汇率时，运行下面两条命令。第一条保存 Frankfurter 的公开报价，供首次断网打开时使用。只需联网刷新时可省略第一条和第二条的 `--rates-snapshot` 参数。

```sh
curl -fsS 'https://api.frankfurter.dev/v2/rates?base=SGD&quotes=CNY,USD,EUR,JPY,THB,MYR,HKD,GBP,KRW' -o "$review/rates.json"
python3 tools/preview/build.py "$review/ENJOY-联网汇率.html" --live-rates --rates-snapshot "$review/rates.json"
```

联网版只开放 Frankfurter 的固定报价路径。主预览在启动、前台满一小时和恢复联网时检查报价，可在「我的 → 设置与隐私」中手动刷新。浏览器仅持久缓存公开报价，演示资料仍留在内存。报价超过七天停止使用。追加 `#M04` 可直达设置。

用 `node tools/preview/rates-check.cjs "$review/ENJOY-联网汇率.html"` 实测内嵌报价、恢复联网、刷新和断网重开。
