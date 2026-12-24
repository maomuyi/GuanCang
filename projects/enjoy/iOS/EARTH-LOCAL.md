# 食旅星图的近景区划

地图按用餐记录点亮已到访的区域。已知城市时，城市代表点用于定位所在区域。新加坡的规划区按门店坐标归类，实景模式也可用核对过的楼址。地图轮廓经过简化，适合回顾足迹，不适合导航或确认街道、门牌和边界。

## 数据来源与使用范围

- 新加坡市区重建局（URA），[Master Plan 2019 Planning Area Boundary (No Sea)](https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view)，2019 年 12 月规划范围，2026 年 12 月 23 日从 data.gov.sg 获取。使用 [Singapore Open Data Licence 1.0](https://data.gov.sg/open-data-licence)。55 个规划区按原数据的上级代码合并成 5 个规划大区，中文地名为展示译名。规划图可能与后续填海和开发范围不同。
- Cheng, R., Xiao, C., Wang, Y. & Hu, Y. (2026). [CTAmap: A continuous vector dataset of Chinese administrative divisions from 2000 to 2026 (v2)](https://doi.org/10.5281/zenodo.22179207). Zenodo. 使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。取[2026 年初市级 GeoPackage](https://www.shengshixian.com/pages/d35ae5/) 的 372 条记录，含地级市、地区、自治州、盟，以及数据以单独轮廓表示的省直管单位、直辖市等。按省级代码合并为 34 个轮廓。保留原数据的区划粒度，部分英文地名改为常用写法。

两份数据均在构建时修复几何、简化共享边界、生成区域内部标签点，并按弧段去重压缩。地理坐标以经度在前、纬度在后的顺序保存。原始文件的 SHA256 记录在生成文件开头。运行时仅在使用相应图层时解码，不联网获取，也不向数据源传送位置或手记。

## 分店和楼址

目录共 1,644 家，156 家保留原有分店坐标。实景模式另外提供 1,396 个公开分店的楼址，其中 84 个由较新的地址表补齐。其余 92 家保留城市定位。楼址仅供相册和地图联动，不写回手记，不参加距离排序、路线终点或街景选择。

楼址来自新加坡土地管理局 OneMap 地址查询的两份公开快照，均于 2026 年 12 月 23 日取得，按 [Singapore Open Data Licence 1.0](https://www.onemap.gov.sg/legal/opendatalicence.html) 使用。数据可能滞后于实际开店和搬迁。地图说明也列出了来源与许可。

- [含同邮编多个地点的 OneMap 地址快照](https://github.com/xkjyeah/singapore-postal-codes/tree/7730c57d77c851b51fddbf2a259cf5564f42997a)。解压后的 `database.json` SHA256 为 `dd0eafd503b00c7e5892454906a3f162bab674d302ce3affe64d5deb1a525ad2`。
- [2026 年 4 月的 OneMap 邮编地址表](https://github.com/shahrizal18/singapore_postal_code/tree/de23303ee41ea38c84500f64c6622ec76cdce43b)。`sg_postal_codes.csv` SHA256 为 `a29deb1634523c16076e8c8d087ca30b68c52270fe48878c4396a69ef1d7cf1c`。

先核对邮编、楼号和街道，再匹配楼名。对同址候选位置分散且无法确定建筑的记录，保留城市级精度。较新的快照每个邮编只有一个点，只补缺失地址。输出按分店 ID 索引，值为按纬度、经度顺序保存的百万分之一度整数。原始全量数据留在应用之外。

```sh
node tools/earth-buildings.cjs /path/to/database.json /path/to/sg_postal_codes.csv V2/earth-buildings.js
```

## 本地生成

从上面两个数据源分别下载 GeoJSON 和 T2026_prefecture.gpkg。用于生成的环境为 Python 3.14、Shapely 2.2.0、GEOS 3.14.1。生成器只依赖本地文件和 Shapely，应用本身无需安装这些工具。

```sh
python3 tools/earth-local.py /path/to/sg.geojson /path/to/T2026_prefecture.gpkg
node earth-local-check.cjs
```

`tools/earth-local.js` 是渲染端的解码模板，生成器向其注入数据并写入 `V2/earth-local.js`。验证脚本检查所有区域的标签点、外接矩形、环闭合和父子边界一致性，同时核对有坐标的内置门店。首版目录中 156 家带坐标的门店有 155 家落在规划区内，Northshore Plaza II（820407）所在点超出了 2019 年版岸线，保留其城市归属，不强行分配到邻近区域。
