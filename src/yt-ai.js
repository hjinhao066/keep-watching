// YouTube 的字幕和视频页：把播放器取回来的字幕理成一行一行；没字幕的，用标题、简介、章节凑一份。纯函数加后台取页面那一段
(() => {
  const node = typeof module !== 'undefined' && module.exports;
  const NOISE = /^[♪♫]|^[[(（【][^\])）】]{1,24}[\])）】]$/, flat = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), base = (l) => String(l || '').split('-')[0];
  // [[第几秒, 字]]。外面来的一律过一遍：时间得是数，字得有
  const tidy = (xs) => (Array.isArray(xs) ? xs : []).filter((x) => Array.isArray(x) && Number.isFinite(x[0]) && x[0] >= 0 && typeof x[1] === 'string').map((x) => [Math.floor(x[0]), flat(x[1], 200)]).filter((x) => x[1] && !NOISE.test(x[1])).slice(0, 20000).sort((a, b) => a[0] - b[0]);
  const json3 = (j) => tidy((Array.isArray(j?.events) ? j.events : []).filter((e) => Array.isArray(e?.segs) && !e.aAppend).map((e) => [+e.tStartMs / 1000, e.segs.map((s) => (typeof s?.utf8 === 'string' ? s.utf8 : '')).join('')]));
  // 挑哪份字幕：片子说什么话就要那种话的，人工写的比自动的好
  const pick = (ts) => { const asr = ts.find((t) => t.kind === 'asr'), L = base(asr?.languageCode); return (L && ts.find((t) => t.kind !== 'asr' && base(t.languageCode) === L)) || asr || ts.find((t) => /^(zh|en)/.test(t.languageCode)) || ts[0] || null; };

  // 从 html 第 i 个字起，切出一整个 {…}
  const cut = (s, i) => { let d = 0, q = false; for (let k = i; k < s.length; k++) { const c = s[k]; if (q) { if (c === '\\') k++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && !--d) return s.slice(i, k + 1); } return ''; };
  const secs = (t) => t.split(':').reduce((a, b) => a * 60 + +b, 0);
  const page = (html) => {
    const m = /ytInitialPlayerResponse\s*=\s*(?=\{)/.exec(html); let r; try { r = JSON.parse(cut(html, m.index + m[0].length)); } catch { return null; }
    const d = r.videoDetails || {}, desc = typeof d.shortDescription === 'string' ? d.shortDescription : ''; let ch = [];
    for (const x of html.matchAll(/"chapterRenderer":\{"title":\{"simpleText":("(?:[^"\\]|\\.)*")\},"timeRangeStartMillis":(\d+)/g)) try { ch.push([Math.floor(+x[2] / 1000), flat(JSON.parse(x[1]), 80)]); } catch {}
    if (!ch.length) ch = desc.split('\n').map((l) => l.match(/^\W{0,3}((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*[-–—:|]*\s*(\S.*)$/)).filter(Boolean).map((x) => [secs(x[1]), flat(x[2], 80)]);
    return { ps: r.playabilityStatus, id: d.videoId || '', title: flat(d.title, 200), up: flat(d.author, 60), dur: +d.lengthSeconds || 0, live: !!(d.isLive || d.isUpcoming), desc, ch, tracks: (r.captions?.playerCaptionsTracklistRenderer?.captionTracks || []).filter((t) => typeof t?.baseUrl === 'string') };
  };
  // 不用播放器就能拿的字幕：地址里没有 exp=xpe 的老视频。带的那种自己去要只会回空，也不许想别的办法
  const direct = (t) => /^https:\/\/www\.youtube\.com\/api\/timedtext\?/.test(t.baseUrl) && !/[?&]exp=xpe/.test(t.baseUrl);
  // 没字幕：简介加章节，写成字幕的样子递过去，一共不到 40 行。什么都没写的就算了
  const HEAD = '【没有字幕，下面是简介和章节】';
  const about = (p) => {
    const text = p.desc.split('\n').map((l) => flat(l.replace(/https?:\/\/\S+/g, ''), 400)).filter((l) => l && /\p{L}/u.test(l) && !/^#/.test(l)).join(' ').slice(0, 1200), ch = p.ch.slice(0, 20); if (text.length < 20 && ch.length < 2) return [];
    return [[0, HEAD], ...(text.match(/[\s\S]{1,180}/g) || []).map((s) => [0, '简介：' + s.trim()]), ...ch.map(([t, s]) => [t, '章节：' + s])];
  };

  // ---- 后台 ----
  // 视频页一个一个取，隔开；遇到要登录、验证真人的就歇 10 分钟。连不上（TypeError）也歇：断网是这样，公开版被转去 google.com/sorry、同意页也是这样（没有那边的权限）。只歇这一条线，播放和 B 站都不受影响
  const reader = ({ fetch, now, cool, verdict, wait = (ms) => new Promise((r) => setTimeout(r, ms)), gap = 1500 }) => {
    const own = new Map(); let line = Promise.resolve(), last = -1e9;
    const rest = async () => { await cool.set(now() + 6e5); throw Error('cool'); };
    const get = (u, how) => { const r = line.then(async () => { if ((await cool.get()) > now()) throw Error('cool'); const w = last + gap - now(); if (w > 0) await wait(w); last = now(); const x = await fetch(u, { credentials: 'omit', signal: AbortSignal.timeout(15e3) }).catch((e) => { if (e?.name === 'TypeError') return rest(); throw e; }); if (x.status === 429 || x.status === 403 || (x.url && !/^https:\/\/www\.youtube\.com\//.test(x.url))) await rest(); return x[how](); }); line = r.catch(() => {}); return r; };
    const lines = async (id) => {
      const had = own.get(id); if (had) return had; const p = page(await get('https://www.youtube.com/watch?v=' + id, 'text')); if (!p) throw Error('api'); if (verdict(p.ps) === 'wall') await rest();
      if (!p.id) throw Error('gone'); if (p.id !== id) throw Error('api'); const x = { cid: id, dur: p.dur, title: p.title, up: p.up, lines: [] }; if (p.live) return x;
      const t = pick(p.tracks.filter(direct)); if (t) { const ls = await get(t.baseUrl + '&fmt=json3', 'json').then(json3, (e) => { if (e.message === 'cool') throw e; return []; }); if (ls.length >= 6) return { ...x, lines: ls }; }
      return { ...x, lines: about(p), about: true };
    };
    // 播放器那边听来的整份字幕
    const give = (id, x) => { own.delete(id); own.set(id, { ...x, cid: id }); if (own.size > 12) own.delete(own.keys().next().value); };
    return { lines, give, has: (id) => own.has(id) };
  };

  const api = { tidy, json3, pick, page, about, direct, reader, HEAD };
  if (node) module.exports = api; else (globalThis.BQ ||= {}).ytAI = api;
})();
