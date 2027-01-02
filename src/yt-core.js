// YouTube 版的 core：和 core.js 同一套接口，只换掉和站点有关的几样（地址、标题、封面、收进列表前的清洗）
(() => {
  const B = typeof module !== 'undefined' && module.exports ? require('./core.js') : globalThis.BQ.core;
  const ID = /^[\w-]{11}$/, url = (href) => { try { const u = new URL(href, 'https://www.youtube.com/'); return /^(www\.|m\.)?youtube\.com$/.test(u.hostname) && /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };

  // 正在看的页面：/watch?v= 和 /live/。Shorts 上下滑的那种页面不算，不插手
  const parseUrl = (href) => {
    const u = url(href); if (!u) return null;
    const id = u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.match(/^\/live\/([\w-]{11})\/?$/)?.[1];
    return ID.test(id || '') ? { id, p: 1, base: '' } : null;
  };
  // 封面：比上面多认 Shorts；整个播放列表、合辑的封面不认（有 list 没有 index），那不是一个视频
  const cardUrl = (href) => {
    const u = url(href); if (!u) return null; const s = u.pathname.match(/^\/shorts\/([\w-]{11})\/?$/); if (s) return { id: s[1], p: 1, base: '' };
    return u.searchParams.has('list') && !u.searchParams.has('index') ? null : parseUrl(href);
  };
  const videoUrl = (id, { s = 0 } = {}) => `https://www.youtube.com/watch?v=${id}${s > 0 ? `&t=${Math.floor(s)}s` : ''}`;

  const cleanTitle = (t) => String(t || '').replace(/\s+-\s+YouTube\s*$/, '').replace(/\s+/g, ' ').trim().slice(0, 200);
  // 封面地址能从编号直接拼出来，不用读页面上那种带签名、会过期的
  const cover = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const cleanCover = (c) => { const m = String(c || '').match(/^(?:https?:)?\/\/i\d?\.ytimg\.com\/vi(?:_webp)?\/([\w-]{11})\//); return m ? cover(m[1]) : ''; };
  const cleanItem = (x) => (!x || !ID.test(x.id || '') ? null : { id: x.id, t: cleanTitle(x.t), c: cover(x.id), d: x.d > 0 && x.d < 1e6 ? Math.round(x.d) : 0, u: String(x.u || '').trim().slice(0, 60), a: x.a || Date.now() });

  // 播放状态分三种：ok；bad＝这个视频放不了（删了、私享、地区、年龄、会员、还没开播）；wall＝YouTube 要先验证是不是真人，跟这个视频无关，不能一个个跳过去
  const verdict = (ps) => { const s = ps?.status; if (!s || s === 'OK') return s ? 'ok' : ''; return /\b(ro)?bot\b|机器人|機器人|ボット|로봇/i.test([ps.reason, ...(ps.messages || [])].join(' ')) ? 'wall' : 'bad'; };

  const tabTitle = (t) => (/ - YouTube$/.test(t || '') ? cleanTitle(String(t).replace(/^\(\d+\+?\)\s*/, '')) : '');   // 标签页标题前面可能有未读数 (3)
  // 封面上没读到标题的，问一下 YouTube 公开的 oembed（不带登录信息）；问不到就算了，不影响播放
  const lookup = (id) => fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(videoUrl(id))}`, { credentials: 'omit', signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : null)).then((j) => (j?.title ? { t: j.title, u: j.author_name } : null)).catch(() => null);

  const api = { ...B, site: 'yt', parseUrl, cardUrl, videoUrl, cleanTitle, cleanCover, cleanItem, verdict, tabTitle, lookup, thumb: (c) => c };   // maxSkip 在 core.js：连着 5 个都放不了多半不是视频的问题，停下来，别把整个列表跳光
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else { BQ.yt = api; if (typeof document !== 'undefined') BQ.core = api; }   // 页面脚本里顶替 core；后台两套都要
})();
