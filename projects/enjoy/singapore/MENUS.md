# 新加坡菜单与图片

2026-12-07 核对。H5 和 iOS 共用 sg-menu-data.js、sg-menus.js 和九张开放许可图片。只选录公开菜单中的菜名、标价、规格及少量食材事实，中文供理解。商家原图、完整菜单和文案未打包。公开发布前仍需复核商标、数据及图片使用权。

## 覆盖

每店选录 16 道。25 家共 400 条分店关联，来自 5 份品牌选录，共 80 条基础菜目。不同品牌也可能有同名菜。134 条分店关联有固定标价，其余 266 条保持未知。价格单位为 SGD，按菜单单价估算，不保证当日供应，服务费、税和按量计费项目另核。

| 品牌 | 分店 | 每店有标价 | 使用范围 |
| --- | ---: | ---: | --- |
| The Coconut Club | 3 | 16 | 分别核对 Beach Road、Siglap、New Bahru 菜单 |
| National Kitchen by Violet Oon | 1 | 16 | National Gallery 店 |
| JUMBO Seafood | 5 | 14 | 逐店菜单，蟹价待核。默认小份或半只，可在详情改规格 |
| 松发肉骨茶 | 7 | 0 | 品牌参考，不能推定每家分店供应 |
| 鼎泰丰 | 9 | 0 | 品牌参考，不能推定每家分店供应 |

从新加坡入口搜索菜名，例如「干拌叻沙」。确认分店后，首次打开会把缺少的菜追加到本机，既有个人记录优先。熟食中心不会套用品牌菜单。全部未知时不显示零元，部分未知只显示已知小计。现场核价支持拍照和粘贴，原名或中文名唯一匹配且仅有一种规格时才预填，保存后才生效。变更规格会影响本机该分店后续估价，每道菜同时选择一个规格。

## 维护与接入方式

1. 目前使用官网快照。运行 python3 singapore/check_sources.py 核对菜单入口、PDF 指纹、两个品牌的菜名和图片链接，以及原图响应类型。约需下载一百多 MB 的 PDF 到内存。检查不自动修改数据。PDF 改版后按页人工核对价格、分店及规格，再更新数据日期和指纹。已写入用户菜单的旧价格不会被静默覆盖，需现场核价。
2. 商家授权时，使用 menu-template.json，门店名称、城市、地址及币种须与目标分店一致。通过首页「数据与权限」导入。可为菜品增加 photo 和 photoCredit。photo 为 JPEG、PNG 或 WebP 的完整 base64 数据 URL，photoCredit 填署名，rights 填商家授权，evidence 留授权依据。建议先压缩，浏览器存储容量有限。导入前先备份，勾选补充官网菜品才会为已匹配记录补图和价格。已有个人照片及个人校正优先。授权由提供者声明，系统不代为验证。
3. 商家 POS 或订餐平台若提供有权使用的分店数据，可转换为上述格式。尚未接入商家实时库存或平台订单。外卖、自取和堂食价格需分开，不从地图照片猜菜名。

## 官方来源

- [Beach Road](https://www.thecoconutclub.sg/s/TCC-BR-FINAL-BEV-FOOD-MENU-TEMPLATE-20260602-FA.pdf)
- [New Bahru](https://www.thecoconutclub.sg/s/TCC-RV-FINAL-BEV-FOOD-MENU-TEMPLATE-2026-20260602-FA.pdf)
- [Siglap](https://www.thecoconutclub.sg/s/TCC-SL-FINAL-TCC-BEV-FOOD-20260602-FA.pdf)
- [National Kitchen](https://violetoon.com/wp-content/uploads/2025/10/violet-oon-national-kitchen-menu-250929.pdf)
- [松发](https://songfa.com.sg/pages/menu)
- [鼎泰丰](https://www.dintaifung.com.sg/menu/)
- [The Riverwalk](https://jumbogroup.sg/eMenus/JS/GA_ALCMenu.pdf)
- [Jewel Changi Airport](https://jumbogroup.sg/eMenus/JS/JE_ALCMenu.pdf)
- [ION Orchard](https://jumbogroup.sg/eMenus/JS/IO_ALCMenu.pdf)
- [Dempsey Hill](https://jumbogroup.sg/eMenus/JS/DM_ALCMenu.pdf)
- [Riverside Point](https://jumbogroup.sg/eMenus/JS/JR_ALCMenu.pdf)

## 图片署名

松发和鼎泰丰共 32 条品牌原图链接，在商家网站打开。珍宝海鲜链接指向相应菜单页，部分阅读器需手动翻页。品牌照片不保证对应某一分店或当前份量。

以下图片来自 Wikimedia Commons。应用内副本仅缩小并重新压缩，沿用各自许可。展示时可能按容器裁切。图片详情提供作者、原作及许可链接。除松发排骨汤、鼎泰丰牛肉面和鸡汤为同品牌参考外，均为同类参考。没有将这些图标为目标分店实拍。

- sg-ribs.jpg · Chainwit. · [Song Fa Bak Kut Teh, New Bridge Rd, Singapore (2023) 06.jpg](https://commons.wikimedia.org/wiki/File:Song_Fa_Bak_Kut_Teh,_New_Bridge_Rd,_Singapore_(2023)_06.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0)
- sg-crab.jpg · Zheng Zhou · [Singaporean chili crab (made with mud crab).jpg](https://commons.wikimedia.org/wiki/File:Singaporean_chili_crab_(made_with_mud_crab).jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
- sg-satay.jpg · MardianaAlias · [Local Satay.jpg](https://commons.wikimedia.org/wiki/File:Local_Satay.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
- sg-beefnoodle.jpg · Banej · [Braised Beef Noodle Soup with Beef Brisket From Din Tai Fung Singapore.jpg](https://commons.wikimedia.org/wiki/File:Braised_Beef_Noodle_Soup_with_Beef_Brisket_From_Din_Tai_Fung_Singapore.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)
- sg-nasi.jpg · Banej · [Nasi Lemak by Banej, Singapore Nov 2017.jpg](https://commons.wikimedia.org/wiki/File:Nasi_Lemak_by_Banej,_Singapore_Nov_2017.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)
- sg-soup.jpg · ProjectManhattan · [Chicken Soup.jpg](https://commons.wikimedia.org/wiki/File:Chicken_Soup.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)
- sg-rendang.jpg · False Positives · [Beef rendang from Lion City Restaurant.jpg](https://commons.wikimedia.org/wiki/File:Beef_rendang_from_Lion_City_Restaurant.jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0)
- sg-dumpling.jpg · Banej · [Xiao Long Bao by Banej in Singapore.jpg](https://commons.wikimedia.org/wiki/File:Xiao_Long_Bao_by_Banej_in_Singapore.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)
- sg-laksa.jpg · JaventheAlderick · [Bowl of Katong Laksa.jpg](https://commons.wikimedia.org/wiki/File:Bowl_of_Katong_Laksa.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
