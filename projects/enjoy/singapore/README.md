# 新加坡试点

首页顶部选择新加坡，或直接打开 http://127.0.0.1:8412/?city=sg 。搜索支持英文、邮编和常用中文地名。分店和熟食中心分开列出。选熟食中心后还要确认摊位，避免把不同摊位的菜单混在一起。

## 熟食中心

Contains information from Dates of Hawker Centres Closure, National Environment Agency, accessed 7 December 2026, made available under the Singapore Open Data Licence version 1.0.

[原始数据](https://data.gov.sg/datasets/d_bda4baa634dd1cc7a6c7cad5f19e2d68/view) · [开放数据许可](https://data.gov.sg/open-data-licence)

首批快照包含 123 个现有中心、513 段有明确起止日期的清洁或工程安排。未使用原始图片。未确定、缺失和无法解析的日期不参与判断。没有安排不表示当天营业。中心坐标仅供导航，具体摊位以现场为准。数据整理不代表政府认可或推荐。

点击「从新加坡政府更新本次目录」直接请求 data.gov.sg，仅更新当前页面内存，不提交定位、口味或手记。没有网络时用随应用打包的快照。维护者可在 ENJOY 目录运行 python3 singapore/refresh.py 更新 singapore.js，检查数据后重新构建 iOS。网页和 App 均可独立读取在线数据。

## 餐厅

2026-12-07 按以下官网核对 5 个品牌的 25 家分店。另已接入[菜名、部分标价和带署名的参考图](MENUS.md)。品牌通用菜单可能因分店、时间调整，商家原图和完整菜单通过官网打开。没有实时营业、座位或价格保证。

- [The Coconut Club](https://www.thecoconutclub.sg/reservations) 3 家
- [National Kitchen by Violet Oon](https://violetoon.com/national-kitchen-by-violet-oon-national-gallery-singapore/) 1 家
- [JUMBO Seafood](https://www.jumboseafood.com.sg/en/menus) 5 家
- [Song Fa](https://songfa.com.sg/pages/outlets) 7 家
- [Din Tai Fung](https://www.dintaifung.com.sg/contact-us/) 9 家

进入分店后可查看官方菜单、拍照或粘贴文字。核对后加入本机菜单。商家批量提供资料时使用上级目录的 menu-template.json。地图补充使用 Apple 地图，新加坡查询按经纬度边界先排除明显跨地区结果。边界框不能精确区分国界，请继续确认地址。
