# 暮里 MORI — 让光，先你一步回家

一个从普通高端灯具营销网站开始，随着滚动逐渐失控，最终坠入恐怖片式场景的互动叙事网站。

## 在线观看

本项目是纯静态网站（没有后端、没有构建步骤），可以直接托管在 **GitHub Pages**，免费在线观看。

发布后的地址格式：

```text
https://<你的 GitHub 用户名>.github.io/mori-horror-site/
```

## 在 GitHub Pages 发布

### 方式 A：网页上传（不需要安装 Git）

1. 在 GitHub 新建一个 **Public** 仓库，名称为 `mori-horror-site`，不要勾选 Add a README file。
2. 打开仓库，点击 **Add file → Upload files**。
3. 把本文件夹里的 `index.html`、`styles.css`、`app.js`、`README.md`、`preview/` 一起拖进上传框，提交到 `main` 分支。
4. 进入仓库的 **Settings → Pages**。
5. 在 **Build and deployment** 下选择 **Deploy from a branch**，Branch 选择 `main`，文件夹选择 `/ (root)`，点击 **Save**。
6. 等待 1–3 分钟，然后访问 `https://<你的用户名>.github.io/mori-horror-site/`。

### 方式 B：命令行发布

```bash
git clone https://github.com/<你的用户名>/mori-horror-site.git
cd mori-horror-site
# 把本文件夹内容复制进去
git add .
git commit -m "Add MORI interactive horror site"
git push
```

然后在 **Settings → Pages** 中选择 `main` / `/ (root)`。

## 本地预览

直接双击 `index.html`，或在本目录运行：

```powershell
python -m http.server 8765
```

然后打开 <http://127.0.0.1:8765/>。

推荐使用最新版 Chrome / Edge，全屏、关灯、戴耳机观看。

## 体验提示

- 页面包含闪烁画面、突发视觉冲击、心理恐怖与合成音效。
- 右下角可随时开关声音；进入沉浸段落后，右上角会出现「退出体验」。
- 如果只想看排版，可开启系统的「减少动态效果」。
- 推荐完整向下滚动一次；结尾可以重新开始。

## 结构

- `index.html` — 全站内容与内联 SVG 视觉
- `styles.css` — 版式、滚动场景、故障与惊吓动画
- `app.js` — 滚动叙事控制、动态文案、Web Audio、交互
- `preview/` — 预览截图

无外部字体、图片或依赖，离线可运行。
