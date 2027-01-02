# 接着看

给 B 站和 YouTube 用的 Chrome 插件。每个封面右下角多一个小按钮，点一下就排队，放完自动接下一个。

[English](README.md)

![排三个视频，拖动换顺序，自动连着放](media/demo-zh.gif)

[看视频版演示](media/demo-zh.mp4)。插件是真的，页面是离线仿真的 B 站，封面和短片是为演示画的。

## 为什么做

刷到五个想看的，只能先点开一个，自动连播接的又是别的。这个插件让你先把想看的都点好、排好，然后一路放下去。

## 能干什么

- **在封面上排队**：鼠标移上去，点一下小按钮就进列表。按住 Shift 点，排到最前面。
- **放完自动接**：在同一个页面里换，全屏和倍速都不变，下面的评论区也跟着换。
- **随便拖**：面板上写着还剩多久、几点看完。
- **没看完的继续排着**：关了标签页、退了 Chrome，它回到最前面，下次接着上次的地方放。按「下一个」跳过去的排到最后。
- **跳广告**：B 站至少两种线索对得上才跳，YouTube 用 [SponsorBlock](https://sponsor.ajay.app) 网友标好的。跳了能撤销，也能关掉。
- **B 站首页清静点**：默认不开。藏掉直播、广告、横幅，按播放量筛，整站纯黑。
- **可以接 AI**：默认不开。接上你自己的 OpenAI、Anthropic、Gemini 或兼容的地址，给排着的视频各写一句话。
- **Shift+N** 直接放下一个。

## 怎么装

在 [Chrome 应用商店](https://chromewebstore.google.com/detail/keep-watching/nffpcelmgnpnlggcfekmhkhbjoppodkb)装，以后自动更新。

商店那版可能比这里晚几天。想用最新的：

1. [下载 ZIP](https://github.com/hjinhao066/keep-watching/archive/refs/heads/main.zip)，解压到一个不会删的地方。
2. Chrome 打开 `chrome://extensions`，开右上角的「开发者模式」。
3. 点「加载未打包的扩展程序」，选里面的 `src` 文件夹。

要 Chrome 120 以上。

## 隐私

不用注册，没有统计，也没有我的服务器。列表和历史只存在你自己的浏览器里，插件只访问你正在看的 B 站、YouTube，在 YouTube 上查 SponsorBlock；AI 你自己接上了才会用。细节在 [PRIVACY.md](PRIVACY.md)。在 B 站找软广，每个视频会多向 B 站发 4 到 15 个小请求。

## 改代码

纯 JavaScript，不用打包。`npm install`，再 `npm test`。规格和「会怎么坏」的推演在 [docs/SPEC.md](docs/SPEC.md)。

两个网站经常改版。哪天排不进去了，带上网址开个 issue 就行。

## 许可证

[MIT](LICENSE)。和 B 站、YouTube 官方没有关系。用 Claude Code 做的。
