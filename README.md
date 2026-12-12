# Neko FM · 猫咪漫游电台

一只橘猫和五座风景电台。听海风、雨夜、林间溪流、落日列车和星空下的篝火。音乐和自然声可以单独调节。

## 本地运行

在仓库根目录启动静态服务器。

```sh
python -m http.server 8000 --directory dist
```

打开 [本地电台](http://localhost:8000/)，点击播放。Windows 也可以使用 `py` 代替 `python`。

## 目录

- `dist/index.html`、`dist/style.css`、`dist/player.js` 为页面和播放器源码。
- `dist/art/` 存放插画、缩略图和图标。
- `dist/audio/` 存放各场景的音乐与环境声。
- `dist/fonts/` 包含本地字体及对应许可证。

部署到静态网站时，将站点根目录指向 `dist/` 即可，无需构建。
