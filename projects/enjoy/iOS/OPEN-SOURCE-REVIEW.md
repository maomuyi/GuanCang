# ENJOY 开源项目研究与本轮改动

2026-12-10 · iPhone 交互原型

本次没有找到同时覆盖跨店比较、到店读菜单、多人配菜、私人复访，且近期活跃的高星完整替代品。最值得借鉴的是三个具体做法：让人能核对原菜单、在去店前比较同一道菜、点菜后区分已经告诉店员和仍需沟通的内容。

## 如何筛选

检索 GitHub 上的菜单翻译、菜单扫描、餐厅记录、美食地图、旅行计划、收藏管理与配餐项目。优先看未归档、至少千星、默认分支近 30 天有提交的项目，再看功能能否解决 ENJOY 已确认的问题。用户指定项目和直接同类另列。星数为查询快照，日期取默认分支最新提交的 UTC 日期，点击日期可看具体提交。近期有提交不保证持续维护，也不代表正式版本已发布。

|项目|星数|最近提交|仓库许可概况|取舍|
|---|---:|---|---|---|
|[Karakeep](https://github.com/karakeep-app/karakeep)|31,157|[2026-12-06](https://github.com/karakeep-app/karakeep/commit/7e5d87b0fb374492f11983385f5d2826f45cbf48)|AGPL-3.0|按条件整理收藏。ENJOY 只存筛选条件，新增收藏、安排用餐、确认到访后重新计算。|
|[Organic Maps](https://github.com/organicmaps/organicmaps)|16,287|[2026-12-10](https://github.com/organicmaps/organicmaps/commit/8a4d75bdccd9a63ba3160dbf0b5cf35a4b62fe6e)|主许可 Apache-2.0，另有组件条款|把收藏放回地图，保留当前筛选。未嵌入地图引擎或地图数据。|
|[Mealie](https://github.com/mealie-recipes/mealie)|14,138|[2026-12-10](https://github.com/mealie-recipes/mealie/commit/87f997f191c71072e36a4c83fc857c624b70e692)|AGPL-3.0|按日期组织用餐计划。保留门店和菜品关系，去掉家用食谱、采购流程。|
|[Grocy](https://github.com/grocy/grocy)|9,738|[2026-12-09](https://github.com/grocy/grocy/commit/f7c2daaf89e9d93fc288832f1254b5c8a3d5a268)|MIT|从已有条目直接加入计划，减少重复录入。未引入库存或家庭记账。|
|[AdventureLog](https://github.com/seanmorley15/AdventureLog)|3,949|[2026-11-24](https://github.com/seanmorley15/AdventureLog/commit/e17bc9a05e082b1fae6438107d0250205e55f3f8)|GPL-3.0|区分计划与到访。同一天按时间排序，只有明确确认的记录才点亮星图。|
|[Open Food Facts 移动端](https://github.com/openfoodfacts/smooth-app)|1,473|[2026-12-10](https://github.com/openfoodfacts/smooth-app/commit/350b5cfe5be702d8981a1b259af4ffba1cfc89d8)|Apache-2.0|按个人关注点并排比较。餐厅份量不统一，保留计价单位、图片来源、菜单状态，不做统一健康打分。|
|[Tandoor Recipes](https://github.com/TandoorRecipes/recipes)|8,770|[2026-12-01](https://github.com/TandoorRecipes/recipes/commit/71db5b916e927cc52665f94d041977d7fc5a3686)|含 Commons Clause 限制|仅参考人数变化时调整用量的思路。自选和锁定菜保留，复杂规格另核。单列为源码可见参考，不计入宽松许可项目。|
|[Menu Vision](https://github.com/hui77anna/menu-vision-skill)|0|[2026-12-09](https://github.com/hui77anna/menu-vision-skill/commit/619fcb1d7be789835f88f35fd3396d6ad1532264)|未发现根目录明确许可|用户指定。将菜图、原名、译名、描述、价格放在一起，保留缺图条目。未运行脚本、调用模型或增加导出。|
|[OrderWorder](https://github.com/itzzritik/OrderWorder)|142|[2026-09-25](https://github.com/itzzritik/OrderWorder/commit/6ef96bd926531afc013f1333ce776332ad7e7431)|未发现明确许可|直接相关，但最近默认分支提交较早，不作为集成候选。|
|[Eatlah](https://github.com/thisishowen-spec/eatlah)|142|[2026-06-05](https://github.com/thisishowen-spec/eatlah/commit/a605dc98ff84d4cb9245a08d804c35337afec087)|未发现明确许可|题材接近，近期默认分支活动弱于入选项目，未采用。|

Karakeep 的[清单接口](https://docs.karakeep.app/api/get-bookmark-lists)区分手动与条件清单。Tandoor 的[许可正文](https://github.com/TandoorRecipes/recipes/blob/develop/LICENSE.md)包含商业限制。上述许可仅作筛选记录。本轮独立编写交互，未引入这些仓库的源码、图片、服务或依赖。没有新增 API 费用。若将来直接复用源码或数据，需按具体版本另核许可、署名、分享和商用条件。

## 两份指定材料

- Menu Vision 适合快速理解一张陌生菜单。它输出合成图，图片数量受生成配置限制。ENJOY 保留默认分类点菜，同时提供双语图文浏览和逐道加菜。
- 归档.zip 中的 DishLens 是界面和流程参考。查看了结果概览、核对、数量及用餐记录相关资料。未发现可确认整个归档开源授权的根许可。未运行包内脚本，未使用其中的配置或素材。借鉴了识别问题集中展示、保留原页、选菜与已沟通状态分离的思路。
- “只看待沟通”、按菜追溯原行、结合个人复访状态筛选等是针对 ENJOY 的设计延伸，不表示参考项目原样具备这些能力。

## 从哪里体验

1. **餐厅 → 双语图文**。图片与双语名一起浏览，可直接加菜，切换只看待询价。未确认的食材仍需向店员核对。
2. **＋ → 拍摄菜单**。连拍两页，清空一个价格，点核对摘要定位缺项。使用后从双语图文返回原页高亮。旧记录没有原页索引时不猜测。
3. **首页搜「叻沙」→ 对比菜品**。最多三道，可收起相同信息。相同参考图仅展示一次，保留不同分店的价格、距离、营业、菜单状态和复访记录。进入详情后仍按各店独立点菜。
4. **清单 → 想吃 → 筛选想吃的店**。例如保存「3 公里内、还没去、人均不超过 30 新币」。确认吃过后自动移出匹配结果，原收藏保留。首页地图也可只看收藏和清单。条件仅对已保存的公共门店及菜品所属店生效，不公开私人档案。
5. **清单 → 计划**。从收藏或自定义清单安排一餐，按新加坡日期分组。可关联已有桌或另开，计划不自动变成到访。
6. **这一桌 → 按人数调整份数**。先看变化和消费，再应用。手选与锁定项默认不变，按重量、时价、套餐等需单独核对。保存的搭配也可换人数复用。
7. **给店员看 → 只看待沟通**。逐道标记已告知。数量变化、取消和新增都会提醒再沟通。标记不表示商家接单。

## 验证及限制

继续沿用 iOS 内的本地 WebKit 原型。未接入真实识别、地图、翻译、订座或多人同步。扫描原文高亮基于样例页和行号，不是实拍照片上的 OCR 坐标。未改变不做导入导出、交易、公开社区、独立 H5 和后台页面的范围。

新增四套打包资源回归脚本：guide-check.cjs、itinerary-check.cjs、saved-check.cjs、adapt-check.cjs。与原有 review-check.cjs、scenario-check.cjs、dining-check.cjs 一起运行。参数为构建后的 ENJOY.app 路径和可选截图目录。需要 Node、Playwright 和可用的 WebKit。模拟器检查启动与首页，交互检查使用打包资源，不等同于真机验收。
