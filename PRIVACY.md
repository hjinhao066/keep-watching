# 隐私政策 · Privacy Policy

更新于 2027-01-01　Updated January 1, 2027

## 中文

「接着看」让你在 B 站和 YouTube 上连着看视频。我们没有服务器，不做统计，不收集、不出售你的数据。

**存在你浏览器里的**：排队的视频，看过的视频和看到哪儿，设置，标过的广告段，AI 写的那句话，每天用了几次 AI，还有你填的 AI 密钥。排队和看过的另外自动备份一份，留三天，防止浏览器出问题时丢掉，你自己清空的也会从备份里删掉。插件自己出错时记一条，最多 50 条，记之前先抹掉网址、标题、视频编号和密钥。这些只存在本机，不同步，也不发给我们。密钥没有加密，能用你这台电脑和这个浏览器账户的人可能看得到。

**会访问的网站**
- bilibili.com、hdslb.com、bilivideo.com、youtube.com、ytimg.com（YouTube 的封面图）：用你已经登录的账号读视频资料、字幕、弹幕、稍后再看和关注列表。在 B 站还会读你的观看历史，用来标出关注的视频看到哪儿了。除了下面写的 AI 那条，读到的都不发给别人。你按了点赞投币的按钮，才会替你点赞投币。在 B 站的消息页（message.bilibili.com）只换背景颜色，不读消息内容。
- sponsor.ajay.app（SponsorBlock）：在 YouTube 上查别人标好的广告段。只发视频编号哈希值的前 4 位，对方不能确定你在看哪个视频。可以在设置里关掉。
- 你自己选的 AI：默认不开。你填好并点了「开始用」以后，才会把视频的标题、作者、时长和字幕（没有字幕就用简介和章节）发给那一家（OpenAI、Anthropic、Google，或者你自己填的地址），密钥也只发给那一家，用来证明是你的账号。看过的记录和 B 站、YouTube 的账号信息不发。那一家怎么处理收到的内容，看它自己的隐私政策。

**怎么停、怎么删**
- 在设置里点「停用」，马上不再发给 AI。选「不用」，密钥一起删掉。
- 在面板的「接着看」和「看过」里可以逐条删，也可以清空。
- 卸载插件，它存在浏览器里的全部删掉。例外是留在 B 站网页自己存储里的几个小标记：首页和纯黑的开关状态（bq-home、bq-black），首页按播放量筛选到哪一档（bq-hot），还有刚才点赞投币的结果（bq-heart，10 分钟后就不再用，账号和视频不直接写出来）。清除 bilibili.com 的网站数据，这些就没了。

我们对数据的使用遵守 Chrome 应用商店的用户数据政策，包括其中的「有限使用」要求。

有问题，在项目主页的 Issues 里提。

## English

Keep Watching lets you play Bilibili and YouTube videos one after another. We have no server and no analytics, and we do not collect or sell your data.

**Stored in your browser:** queued videos, watched videos and your position in them, settings, segments you marked, the line written by AI, how many AI requests were made today, and the AI key you entered. A second copy of the queue and history is kept for three days in case the browser loses the first one; what you clear yourself is removed from that copy too. When the extension itself runs into an error it writes down at most 50 entries, with page addresses, titles, video IDs and keys removed first. All of it stays on this computer, is not synced and is not sent to us. The key is not encrypted, so someone who can use this computer and this browser profile may be able to read it.

**Sites it contacts**
- bilibili.com, hdslb.com, bilivideo.com, youtube.com and ytimg.com (YouTube thumbnails): it uses the account you are already signed in to, to read video details, subtitles, on-screen comments, Watch Later and the channels you follow. On Bilibili it also reads your watch history, to show how far you got in videos from channels you follow. None of this is passed on to anyone else, except for what is described under the AI provider below. It likes a video or gives coins only when you press that button. On the Bilibili messages page (message.bilibili.com) it only changes the background colors and does not read your messages.
- sponsor.ajay.app (SponsorBlock): it looks up segments that others marked on YouTube. Only the first 4 characters of a hash of the video ID are sent, so the service cannot tell for certain which video you are watching. You can turn this off in the settings.
- The AI provider you choose: off by default. After you fill in the form and click the start button, a video's title, author, length and subtitles (or its description and chapters when it has no subtitles) are sent to that provider (OpenAI, Anthropic, Google, or the address you entered). Your key is sent only to that provider, to identify your account. Your history and your Bilibili and YouTube account details are not sent. The provider's own privacy policy covers what it does with the content.

**Stopping and deleting**
- Click the stop button in the settings and nothing more is sent to the AI provider. Choose the "off" option and the key is deleted too.
- Delete single items or clear everything in the queue and history tabs.
- Uninstalling the extension deletes what it stored in the browser. The exception is a few small marks kept in the storage of the Bilibili site itself: the state of the home page and "Pure black" switches (bq-home, bq-black), the view-count filter picked on the home page (bq-hot) and the result of recent likes and coins (bq-heart, not used after 10 minutes; the account and video are not written out). Clearing the site data for bilibili.com removes them.

Our use of data complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.

Questions: open an issue on the project page.
