# ENJOY 公开演示和实景地图

[在线演示](https://enjoy-food-atlas.maomuyi.chatgpt.site/) · [食旅星图](https://enjoy-food-atlas.maomuyi.chatgpt.site/#S01) · [iOS 工程](../iOS/README.md)

## 重建和验证

在本目录运行。需要 Python 3、Node.js 22.13 或更新版本。直接从 iOS 源文件生成预览还需要 `avifenc`、`dwebp`、`cwebp` 和 `ffmpeg`。

```sh
npm run preview:extract
npm run build
npm test
```

第一步使用同仓库的 [预览生成器](../iOS/tools/preview/build.py)。可改用 `npm run preview:extract -- --app /path/to/ENJOY.app` 保留安装包的版本号，或用 `npm run preview:extract -- --html /path/to/ENJOY.html` 读取已有的 `--compact --atlas --maps-demo` 单文件。

`public/` 存放按需加载的资源和中间页面，`dist/` 是站点构建输出。两者均留在本机。没有本地站点配置时，构建使用 `.openai/hosting.example.json` 中的占位标识。离线测试使用内存 SQLite 和模拟地图响应，不消耗 Google 额度。

## 实景加载

- `worker/atlas-client.js` 和 `worker/earth-frame.js` 负责星图、标记及照片联动。网页新建地图时请求 `/atlas-render`，只接受指定站点的内嵌请求。
- [Mac 预览](../iOS/tools/preview/serve-globe.py)和 [iOS](../iOS/FootprintGlobe.swift) 在新建地图前向 `/atlas-admission` 发送空 POST，用 `X-Enjoy-Client` 标识 `mac` 或 `ios`。仅 HTTP 204 放行。达到月上限返回 429，服务不可用时回到离线地球。
- `worker/monthly.js` 用一条 SQL 语句同时检查余量和增加计数。三个入口合计每月 5,000 次，按美国太平洋时间每月 1 日零点切换月份。首次上线当月的 9 次历史用量仅在建立该月记录时计入。获准后加载失败也占用一次。平移、缩放和切换照片复用地图时不重复计数。
- 月表只保存月份和各来源汇总。旧客户端、站外调用和同一结算账号下的其他项目可能额外消耗 [Google 免费额度](https://developers.google.com/maps/billing-and-pricing/pay-as-you-go)。

## 托管配置

GitHub 推送不会发布 GPT Sites。更新已有站点时保留原项目标识、D1 绑定 `DB` 和已有迁移。仅在 Sites 环境中配置 `ENJOY_MAPS_WEB_KEY`。浏览器需要它来加载 Google SDK，因此密钥须同时限制为正式 HTTPS 域名和 Maps JavaScript API。不要提交实际凭据、托管标识、数据库文件或导出包。

表结构见 `db/schema.ts`。需要变更时运行 `npm ci` 和 `npm run db:generate`，核对新增的 SQL 和元数据。保留已发布的迁移。构建输出和 `drizzle/` 一起由 GPT Sites 发布流程处理。
