# 项目目录

每个产品在 `projects/` 下独立维护。同一产品的不同客户端放在一起。

| 项目 | 客户端 | 开发说明 |
| --- | --- | --- |
| [观仓](projects/guancang/) | [H5](projects/guancang/H5/) · [iOS](projects/guancang/iOS/) | [开发手册](projects/guancang/docs/开发手册.md) |
| [悟空造物](projects/wukong/) | 移动 H5 原型 | [启动与验证](projects/wukong/README.md) |
| [ENJOY](projects/enjoy/) | 移动 H5 · [iOS](projects/enjoy/iOS/) | [启动与验证](projects/enjoy/README.md) |

## 启动观仓

从仓库根目录进入项目，再按需选择一个命令。

```bash
cd projects/guancang
python3 H5/tools/serve.py
# 或在 Mac 上启动 iOS 模拟器
bash scripts/run.sh
```

## 添加项目

在 `projects/` 下按产品名新建目录，在项目自己的 README 中记录用途、启动和验证方法，再更新上表。各项目独立运行、存储数据和发布。等具体协作需求明确后再设计对接方式。
