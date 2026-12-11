# UseIt 履约管理后台原型

UseIt 订单履约演示，包含订单管理、采购台、收发货台，以及库存和仓储管理。原型使用演示数据，操作记录保存在当前浏览器中。

## 本地运行

```sh
npm ci
npm run dev
```

运行 `npm run build:offline` 生成静态页面和资源，产物位于 `dist/client`。GitHub Pages 从 `main` 分支的 `docs` 目录发布。更新线上版本时，用新的 `dist/client` 内容更新 `docs`，保留 `docs/.nojekyll`。

[打开在线原型](https://xuchenyang529.github.io/UseIt/)
