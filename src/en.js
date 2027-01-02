// 英文界面的字。左边是代码里的中文原文，一个字都不能差；test/i18n.test.cjs 会查漏的、多的、变量对不上的
(() => {
  const en = {
    // 时间
    '{h}小时{m}分': '{h}h {m}m', '{h}小时': '{h}h', '{m}分钟': '{m}m', '今天': 'Today', '昨天': 'Yesterday', '{y}年{m}月{d}日': '{m|mon} {d}, {y}', '{m}月{d}日': '{m|mon} {d}',
    '{n} 秒': '{n}s', '{n} 分钟': '{n}m', '{h} 小时 {m} 分': '{h}h {m}m', '{h} 小时': '{h}h', '明天 {t}': '{t} tomorrow', '{n} 分钟前': '{n|minute|minutes} ago', '{n} 小时前': '{n|hour|hours} ago', '{n} 天前': '{n|day|days} ago',

    // 面板
    '接着看#插件名': 'Keep Watching', '接着看': 'Up next', '看过': 'History', '关注': 'Following', '关注#YouTube': 'Subscriptions', '清空': 'Clear', '清空列表': 'Clear queue', '清空看过': 'Clear history', '关闭': 'Close', '设置': 'Settings', '现场歌词开关': 'Live lyrics', '实时字幕（中英）': 'Live subtitles (Chinese + English)',
    '下一个（Shift+N）': 'Next (Shift+N)', '下一个：{t}（Shift+N）': 'Next: {t} (Shift+N)', '接着放没看完的：{t}': 'Resume: {t}', '下一个': 'Next', '开始看': 'Play', '回到没看完的': 'Back to unfinished', '回到正在放的': 'Back to player', '{a}，{t} 看完': '{a}, done by {t}', '按现在的倍速，全部放完的时间': 'When the whole queue ends at the current speed',
    '自动跳广告': 'Skip sponsors', '已省 {n} 分钟': '{n} min saved', '这里是广告': 'This is a sponsor', '广告到这里结束': 'Sponsor ends here',
    '到点停': 'Stop after', '放完就停': 'Stops after this', '还剩 {n} 分钟': '{n} min left', '10 分': '10 min', '30 分': '30 min', '1 小时': '1 hour', '放完这个': 'This video',
    '撤销': 'Undo', '正在放的讲了什么': 'Now playing', '跳到这里': 'Jump here', '排着的': 'In queue', '没看完': 'Unfinished', '全部': 'See all', '看到 {t}': 'Stopped at {t}', '剩 {t}': '{t} left',
    '现在排第 {n} 个': 'Now No. {n} in queue', '不看了': 'Hide', '不再提醒，「看过」里还在': 'Hidden. It’s still in History.', '列表满了（500 个）': 'Queue is full (500)', '已移出': 'Removed', '移出': 'Remove', '下一个就放它': 'Play next', '已经是下一个': 'Already next', '视频已失效': 'Video unavailable', '拖动排序（Alt+↑↓）': 'Drag to reorder (Alt+↑↓)',
    '鼠标移到视频封面，点这个按钮就排进来': 'Hover a thumbnail and click this button to queue the video',
    '把开着的 {n} 个标签页收进来': 'Queue {n|open tab|open tabs}', '没收成，再点一次试试': 'Couldn’t queue the tabs. Try again.', '收了 {n} 个标签页': 'Queued {n|tab|tabs}', '收了 {n} 个标签页，列表满了，还剩 {k} 个': 'Queued {n|tab|tabs}. Queue is full, {k} left over.',
    '稍后再看': 'Watch Later', '稍后观看': 'Watch later', '把「{w}」里的 {n} 个搬进来': 'Queue {n|video|videos} from {w}', '不搬了': 'Dismiss', '「{w}」新加的 {n} 个排进来了': 'Queued {n|new video|new videos} from {w}', '没搬成，再点一次试试': 'Couldn’t queue them. Try again.', '搬了 {n} 个': 'Queued {n|video|videos}', '搬了 {n} 个，列表满了，还剩 {k} 个': 'Queued {n|video|videos}. Queue is full, {k} left over.', '列表满了，{n} 个放不进去': 'Queue is full. {n} didn’t fit.',
    '常看': 'Watched often', '常看「{x}」': 'Often: {x}', '看过 TA 的': 'Watched before', '不想看': 'Not interested', '不再出现，这个人的往后排': 'Hidden. This channel will rank lower.', '没加上，再点一次试试': 'Couldn’t add it. Try again.',
    '正在看他们发了什么…': 'Checking for new videos…', '登录 YouTube 后，这里是你关注的人新发的': 'Sign in to YouTube to see new videos from your subscriptions', '登录 B 站后，这里是你关注的人新发的': 'Sign in to Bilibili to see new videos from people you follow', '这几天没有新的': 'Nothing new lately', '没取到，过会儿再打开试试': 'Couldn’t load. Try again later.',
    '没放成': 'Didn’t play', '看完': 'Watched', '刚打开': 'Just opened', '已经在列表里': 'Already in queue', '再加到接着看': 'Queue again', '删掉这条': 'Remove from history', '已删掉': 'Removed from history', '都看完了': 'Nothing unfinished', '没搜到': 'No matches', '看过的视频会出现在这里': 'Videos you watch show up here',
    '搜标题或频道': 'Search title or channel', '搜标题或 UP': 'Search title or creator', '搜看过的视频': 'Search history', '清空了 {n} 个': 'Cleared {n|video|videos}', '清空了 {n} 条': 'Cleared {n|video|videos} from history',

    // 封面按钮
    '排在第 {n} 个，点一下移出': 'No. {n} in queue. Click to remove.', '加到接着看（按住 Shift 排到最前）': 'Add to queue (Shift-click to play it next)', '接着看第 {n} 个，移出': 'No. {n} in queue, remove', '加到接着看': 'Add to queue',

    // 换片
    '列表空了': 'Queue is empty', '没换成，刷新页面再试': 'Couldn’t switch videos. Reload the page and try again.', '没打开，刷新页面再试': 'Couldn’t open it. Reload the page and try again.', '没加上，刷新页面再试': 'Couldn’t add it. Reload the page and try again.', '没网，没换成': 'You’re offline, so the video didn’t change.',
    '{n} 个放不了，已跳过': 'Skipped {n|video that won’t play|videos that won’t play}', '《{t}》放不了，已跳过': 'Skipped “{t}”. It won’t play.', 'YouTube 要先验证你是真人，列表停在这': 'YouTube wants to check you’re human. The queue is paused.', '连着 {n} 个都放不了，先停在这，剩下的还在列表里': '{n|video|videos} in a row won’t play, so the queue stopped. The rest are still in it.',

    // 到点停
    '放完了，先停在这': 'Video finished. Stopping here.', '接着放下一个': 'Play next', '到点了，进度给你记着': 'Time’s up. Your place is saved.', '再看 10 分钟': '10 more minutes',

    // 跳广告
    '已跳过 {t}{w}广告': 'Skipped {t} of {w} ads', '已跳过 {t}片头': 'Skipped {t} of intro', '已跳过 {t}': 'Skipped {t}', '记住了，{x}': 'Got it. {x}', '{m} 分 {n} 秒': '{m}m {n}s',
    '{what}，省了 {t}': '{what}, {t} saved', '跳过片头': 'Intro skipped', '跳过广告': 'Sponsor skipped', '跳过去了': 'Skipped', '记住了，跳过广告': 'Got it. Sponsor skipped', '从这里重新算，看到广告结束时再点一下': 'Starting over from here. Click again when the sponsor ends.', '算了': 'Cancel', '记住了，下次到这儿自动跳': 'Got it. Next time this gets skipped.', '看到广告结束时再点一下': 'Click again when the sponsor ends', '这段像广告': 'This looks like a sponsor', '弹幕说这段能跳': 'Comments say you can skip this', '跳到 {t}': 'Skip to {t}',

    // 点赞投币
    '先登录 B 站': 'Sign in to Bilibili first', '登录信息旧了，刷新页面再试': 'Your sign-in is out of date. Reload the page and try again.', 'B 站拦下了，过会儿再试': 'Bilibili blocked it. Try again later.', '出错 {n}': 'Error {n}', '没连上 B 站，什么都没点': 'Couldn’t reach Bilibili. Nothing was sent.', '没查到投过几个币，什么都没点': 'Couldn’t check your coins. Nothing was sent.', '按钮刚冒出来，这下不算，要投再点一下': 'The button just appeared, so that click didn’t count. Click again to give coins.', '没查到这个视频，什么都没点': 'Couldn’t find this video. Nothing was sent.',
    '网断了，不知道赞上没有，币没投': 'Connection lost. The like may not have gone through. No coins given.', '赞了，网断了一下，币没投': 'Liked, but the connection dropped. No coins given.', '网断了，没赞上，币没投': 'Connection lost. No like, no coins given.', '没赞成：{x}': 'Couldn’t like it: {x}', '赞了': 'Liked', '赞过了': 'Already liked', '赞了，币投过了': 'Liked. Coins were already given.', '已经赞过、投过了': 'Already liked, coins already given',
    '{a}，自己的稿件不能投币': '{a}. You can’t give coins to your own video.', '{a}，刚才那次投币还没准信，过会儿再点': '{a}. Still waiting to hear about the last coins. Try again later.', '{a}，投了 {n} 个币': '{a}, gave {n|coin|coins}', '{a}，补投了 {n} 个币': '{a}, gave {n|more coin|more coins}', '{a}，网断了，不知道币投上没有，刷新看看': '{a}. Connection lost, so the coins may not have gone through. Reload to check.', '{a}，网断了，查了一下币没投上': '{a}. Connection lost, and the coins didn’t go through.', '{a}，硬币不够': '{a}. Not enough coins.', '{a}，币没投成：{x}': '{a}. Couldn’t give coins: {x}',
    '正在换视频，等一下再点': 'Switching videos. Try again in a moment.', '这个视频正在投，等一下': 'Already working on this video. Hang on.', '没点成，刷新页面再试': 'That didn’t work. Reload the page and try again.', '上一个视频：{x}': 'Previous video: {x}', '正在点赞投币': 'Liking and giving coins', '赞过、投过了': 'Liked, coins given', '点赞并投 {n} 个币（Shift+Z）': 'Like and give {n|coin|coins} (Shift+Z)',

    // B 站首页
    '撤回': 'Previous batch', '再往后': 'Next batch',

    // 工具栏图标
    'B 站 {n} 个': 'Bilibili {n}', 'YouTube {n} 个': 'YouTube {n}',

    // 设置页
    '接着看 设置': 'Keep Watching Settings', '通用': 'General', '语言': 'Language', '自动': 'Auto', '中文': 'Chinese', '英文': 'English',
    'B 站首页': 'Bilibili home', '首页只留推荐': 'Recommended videos only', '藏直播、番剧、课堂': 'Hide live, anime and courses', '藏广告': 'Hide ads', '藏顶上的横幅': 'Hide top banner', '藏分区': 'Hide categories', '按播放量筛': 'Filter by views', '推荐里混几个高播放的': 'Mix popular videos into recommendations', '推荐': 'For you', '500万+': '5M+', '1000万+': '10M+', '2000万+': '20M+', '一周': '1 week', '一个月': '1 month', '两个月': '2 months', '三个月': '3 months', '四个月': '4 months', '五个月': '5 months', '六个月': '6 months', '一年': '1 year', '没取到，再点一次': 'Couldn\'t load. Click again', 'B 站限流，晚点接着找': 'Rate limited. Will continue later', '还在找': 'Still looking', '没有': 'None', 'B 站颜色': 'Bilibili colors', '画面水印': 'Watermarks', '去掉画面上的水印': 'Remove watermarks from videos', '触控板手势': 'Trackpad gestures', '两指调倍速、亮度、音量': 'Two-finger speed, brightness and volume', '推的方向反过来': 'Reverse direction', '视频音量': 'Video volume', '整站纯黑': 'Pure black', '点赞投币': 'Like and coins', '赞＋{n} 币': 'Like + {n}', '已投 {n} 币': 'Gave {n}', '已赞': 'Liked', '一键点赞加投币': 'Like and give coins in one click', '投几个': 'Coins per video', '跳过别人标好的广告': 'Skip community-marked sponsors', '数据来自': 'Data from',
    'AI 先读字幕': 'AI summaries', '用谁': 'Provider', '地址': 'Base URL', '密钥': 'API key', '模型': 'Model', '每天最多': 'Daily limit', '试一下': 'Test', 'YouTube 也读': 'Use on YouTube', '本机 Claude': 'Claude on this computer', '不用': 'Off', '自填地址': 'Custom URL', '比如 deepseek-flash': 'e.g. deepseek-flash', '已存好': 'Saved', '本机的不用填': 'Not needed for local models', '今天 {n} 次': '{n} today',
    '视频的标题、作者、时长、字幕或简介会发给 {x}': 'Video titles, authors, lengths, and subtitles or descriptions are sent to {x}', '点「开始用」后，会把视频的标题、作者、时长、字幕或简介发给 {x}': 'After you click Start, video titles, authors, lengths, and subtitles or descriptions will be sent to {x}', '停用': 'Stop', '开始用': 'Start',
    '密钥不对，或者没开通': 'The key is wrong or not active', '额度用完了，或者太频繁被拦下': 'Out of credit, or too many requests', '没有这个模型，或者地址不对': 'Model not found, or the URL is wrong', '等太久没回': 'No answer in time', '连不上': 'Couldn’t connect', '回的内容不对，换个模型试试': 'Unusable answer. Try another model.', '今天的次数用完了': 'Daily limit reached', 'Ollama 没放行：OLLAMA_ORIGINS 要加上 chrome-extension://*': 'Ollama blocked it. Add chrome-extension://* to OLLAMA_ORIGINS.',
    '存好了': 'Changes saved', '只能填 1 到 5000，改成了 {n}': 'Use 1 to 5000. Changed to {n}.', '密钥没存上，再试一次': 'The key wasn’t saved. Try again.', '密钥没删掉，再选一次「不用」': 'The key wasn’t deleted. Choose Off again.', '在试…': 'Testing…', '通了': 'Connected', '停了': 'Stopped', '地址要用 https，http 只能是本机': 'Use https. Plain http only works for this computer.', '先填地址': 'Enter the URL first', '先填密钥': 'Enter the API key first', '先填模型': 'Enter the model first', '没给权限，连不上这个地址': 'Permission denied, so this URL can’t be reached',
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = en; else (globalThis.BQ ||= {}).en = en;
})();
