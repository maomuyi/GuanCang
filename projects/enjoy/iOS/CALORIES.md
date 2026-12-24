# ENJOY 菜品热量粗估

菜单显示所选规格的参考热量，单位为千卡（kcal）。点开菜品详情里的热量可以查看估算依据和范围。餐厅实际配方、油糖、酱料和份量都有差异。数值供点菜时比较，不适合精确记录营养或作医疗判断。

## 估算方式

[本地规则](V2/calories.js)使用菜单原名、中文名、品类、份量和做法，不根据价格、图片或用餐者的资料推算。只有内置的公开菜单使用这套规则。拍摄菜单保留用户核对过的热量及区间，缺少依据时留空。

- 优先按相近菜式估算。未匹配到具体菜式时，按品类和烹饪方式选取常见份量的参考值。比如炒粿条与清汤面使用不同的基准。
- 标明重量、容量、只数或串数时，按规格换算。只有大小标记时使用约定的份量系数，例如小份为普通份的 0.8 倍，大份为 1.25 倍。不同店的实际份量未必符合这个比例。
- 饮料未标容量时一般按 300 毫升，葡萄酒按 150 毫升。按盘出售的握寿司一般按两贯。品鉴套餐按餐段和菜单内容估算每位整套热量，代表菜只作展示。
- 中心值和上下限按 5 或 10 千卡取整。常规菜的参考范围通常上下浮动 25%，配方或份量差异较大的菜上下浮动 30% 至 35%。这些是产品估算假设，不是统计置信区间。
- 选菜时只保存该次的单份值和估算来源，餐桌和个人摄入按实际份数计算。只有单件、单串或每 100 克参考值而整份数量不明的菜不计入总量。手改规格后旧热量退出合计。旧订单和手记不会回填。
- 自助餐、人数不定的套餐、部分组合拼盘及锅底不显示数字。未估算不等于零。没有数据时不推算蛋白质、脂肪和碳水。

## 参考与边界

[新加坡保健促进局的膳食记录说明](https://help.hpb.gov.sg/ssp/en/how-is-the-nutritional-information-in-meal-log-determined?id=kb_article_view_ssp&sysparm_article=KB0014570)解释常见菜的平均值与门店实际做法的差别。部分参考值对照了 [HealthHub 的本地餐食示例](https://www.healthhub.sg/well-being-and-lifestyle/food-diet-and-nutrition/cut-100-calories-from-each-meal-every-day--without-going-hungry)、[炒粿条示例](https://www.healthhub.sg/well-being-and-lifestyle/food-diet-and-nutrition/lower-calorie-hawker-foods)、[SingHealth 的叻沙及卤面示例](https://www.healthxchange.sg/food-nutrition/food-tips/best-worst-singapore-hawker-chinese-food-hokkien-mee-lor-mee)和[新加坡麦当劳芝士汉堡营养表](https://www.mcdonalds.com.sg/index.php/food-menu/cheeseburger)。其余为近似菜式和份量规则，未逐店称重或向餐厅核实。

## 本地检查

运行 `node calorie-check.cjs /path/to/ENJOY.app`，校验目录覆盖、份量变化、手填优先级、不计入项、购物车和中英文大字布局。2026 年 12 月 22 日目录的 8,028 条记录中，6,984 条能按所点份数估算，930 条仅供单件或单位份量参考，114 条缺少可靠的份量依据。
