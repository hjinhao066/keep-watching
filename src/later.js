// 手机上点「稍后再看」，电脑的列表里自动出现。账号只读：只取「稍后再看」这一页，从不改它
(() => {
  const node = typeof module !== 'undefined' && module.exports, num = (x) => (x > 0 && Number.isFinite(+x) ? Math.floor(x) : 0);
  const COOL = 6e5, KEEP = 2000, BACK = 3, LIMITED = [-412, -352, -799];

  // 两个 parse 返回同一种东西：{out} 没登录、{cool} 被限流、null 认不出，或 {list:[{id, at 加入秒, raw, fin 站上已看完}]（最新的在前）, top, more, whole, who}
  const bili = (text) => {
    const j = JSON.parse(text), l = j?.data?.list; if (LIMITED.includes(j?.code)) return { cool: 1 }; if (j?.code === -101) return { out: 1 }; if (j?.code !== 0) return null;
    if (!Array.isArray(l) || !l.length) return j.data?.count === 0 ? { list: [], top: 0 } : null;   // 说有 5 个却没给，是出错不是空
    const list = l.filter((x) => x?.bvid && !(x.state < 0) && !/\/bangumi\//.test(x.redirect_url || '')).map((x) => ({ id: x.bvid, at: num(x.add_at), raw: { t: x.title, c: x.pic, d: num(x.duration), u: x.owner?.name }, fin: !(x.videos > 1) && (x.progress === -1 || (x.duration > 0 && x.progress >= x.duration)) }));   // 多 P 的「看完」可能只是其中一 P
    return { list, top: Math.max(...l.map((x) => num(x?.add_at))) };
  };

  // 条目三种长相都认。推荐的视频也混在这页里，靠「点开后在哪个播放列表里放」分开
  const card = (x, C) => {
    let v = x.lockupViewModel, w; if (v) { w = v.rendererContext?.commandContext?.onTap?.innertubeCommand; w = w?.watchEndpoint || w?.reelWatchEndpoint; return { id: v.contentId, pl: w?.playlistId, t: v.metadata?.lockupMetadataViewModel?.title?.content, u: v.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content, d: C.parseDur(JSON.stringify(v.contentImage?.thumbnailViewModel?.overlays || '').match(/"text":"([\d:]+:\d\d)"/)?.[1]) }; }
    if ((v = x.playlistVideoRenderer)) return { id: v.videoId, pl: v.navigationEndpoint?.watchEndpoint?.playlistId || 'WL', t: v.title?.simpleText || v.title?.runs?.map((r) => r.text).join(''), u: v.shortBylineText?.runs?.[0]?.text, d: num(v.lengthSeconds), bad: v.isPlayable === false };
    if ((v = x.shortsLockupViewModel)) { w = v.onTap?.innertubeCommand?.reelWatchEndpoint; return { id: w?.videoId, pl: w?.playlistId, t: v.overlayMetadata?.primaryText?.content }; }
    return null;
  };
  const yt = (html, C) => {
    const i = html.search(/ytInitialData(?:["']\])?\s*=\s*\{/); if (i < 0) return null; const s = html.indexOf('{', i), j = JSON.parse(html.slice(s, html.indexOf('</script>', s)).trim().replace(/;$/, ''));
    const me = j.responseContext?.mainAppWebResponseContext; if (me?.loggedOut) return { out: 1 };
    const box = j.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content; if (!box || j.alerts?.some((x) => x.alertRenderer?.type === 'ERROR')) return null;
    const got = new Map(); let more = false, odd = false, whole = true;
    const walk = (o) => {
      if (!o || typeof o !== 'object') return; const c = card(o, C); if (c) { if (c.pl === 'WL' && c.id) { if (!got.has(c.id)) got.set(c.id, c); } else { odd = true; if (!c.id || !c.pl) whole = false; } return; }
      if (Array.isArray(o) && o.some((x) => x?.continuationItemViewModel || x?.continuationItemRenderer) && o.some((x) => x && card(x.richItemRenderer?.content || x, C))) more = true;   // 只看和视频排在一起的「往下加载」，外层那个是推荐
      if (o.videoId) { odd = true; if (o.playlistId === 'WL') whole = false; } Object.values(o).forEach(walk);
    };
    walk(box); if (!got.size && odd) return null;   // 有视频却没一个认得出是「稍后观看」里的：多半改版了，不敢当成空的
    let h = 0; for (const ch of me?.datasyncId || '') h = (h * 31 + ch.charCodeAt(0)) | 0;   // 只为看出换了账号，不存原样
    return { list: [...got.values()].map((c) => ({ id: c.id, at: 0, raw: c, bad: c.bad })), top: 0, more: more || got.size >= 100, whole, who: h };   // Shorts 排成格子的那种，满 100 个也没有「往下加载」的记号
  };

  const SITES = {
    bili: { key: 'later', url: 'https://api.bilibili.com/x/v2/history/toview', gap: 3e5, force: 2e4, parse: bili },
    yt: { key: 'ylater', url: 'https://www.youtube.com/playlist?list=WL', gap: 18e5, force: 6e4, parse: yt },
  };

  // 存的东西：m {编号: [加入秒（YouTube 没有，记 0；从那页上消失了记 -1）, 搬过没有]}；base 第一次来时最新的加入时间；old 现在页面上还没搬的旧的；off 不再提示；tried/cool/ok 上次去取、被限流、取成的毫秒；bad/out 上次没取成、没登录
  const later = ({ site, C, L, lock, getQ, setQ, hk, fetch = (...a) => globalThis.fetch(...a), now = Date.now, qmax = 500 }) => {
    const S = SITES[site], isYT = site === 'yt', none = { ok: false, n: 0, items: [], old: 0, left: 0, login: true };
    const read = async () => { const s = (await L.get(S.key))[S.key]; return s?.v === 1 && (!s.m || (typeof s.m === 'object' && !Array.isArray(s.m))) ? s : { v: 1 }; };
    const save = (s) => L.set({ [S.key]: s }), within = (t, ms) => { const d = now() - t; return d >= 0 && d < ms; };   // 时钟往回拨过就当没记
    const look = (ids) => L.get(ids.map((id) => hk + id)), hist = (o) => (id, since) => { const h = o[hk + id]; return !!h?.done && h.at >= since; }, going = (o) => (id, since) => since > 0 && o[hk + id]?.at >= since;   // going：加进去之后你又在看了，看到一半的在「没看完」里，不用再排
    // 旧的有几个：每次现算，列表和「看过」随时在变
    const view = async (s, o) => {
      let old = 0; if (!s.off && !s.out && s.old?.length) { const inQ = new Set((await getQ()).map((x) => x.id)), done = hist(await look(s.old)); old = s.old.filter((id) => s.m?.[id] && !s.m[id][1] && !inQ.has(id) && !done(id, s.m[id][0] * 1000)).length; }
      return { ...none, ok: !s.bad, items: [], old, login: !s.out, ...o };
    };

    const load = async () => {
      const r = await fetch(S.url, { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(isYT ? 2e4 : 8e3) });
      if (r.status === 412 || r.status === 429) return { cool: 1 }; const d = r.ok ? S.parse(await r.text(), C) : null, t = Date.parse(r.headers?.get?.('date') || ''); if (d?.list && t > 0) d.time = Math.floor(t / 1000); return d;   // time：网站那边的钟，和「加入时间」是同一个
    };

    // 上次只看到前 100 个，这次顺序又大变：是换了排序，露出来的老的不是新加的
    const turned = (list, s) => { const p = new Map((s.ord || []).map((id, i) => [id, i])), xs = list.map((x) => p.get(x.id)).filter((n) => n >= 0); let bad = 0; for (let i = 1; i < xs.length; i++) if (xs[i] < xs[i - 1]) bad++; return xs.length < 3 ? !!p.size : bad > (xs.length - 1) * 0.3; };
    // YouTube 没有加入时间，哪些是新加的只能猜：没见过的，或者从那页上消失过又回来的
    const freshYT = (list, m, s) => {
      const gone = (x) => m.get(x.id)?.[0] < 0, back = list.filter(gone).length, first = list.findIndex((x) => m.has(x.id) && !gone(x));
      const mess = s.more && turned(list, s); return list.filter((x, i) => (m.has(x.id) ? gone(x) && back <= BACK : !mess && !(s.more && first >= 0 && i > first)));   // 一大把同时回来，是上次页面没给全；上次只给了前 100 个，新加的只会在最前面，夹在见过的中间、后面的是老的露出来了
    };

    // 把取到的并进列表。all：旧的也搬
    const absorb = (d, all) => lock(async () => {
      const s = await read(), first = !s.m || !!(s.who && d.who && s.who !== d.who), m = new Map(first ? [] : Object.entries(s.m)), base = first ? d.top : s.base || 0;
      const list = d.list.filter((x) => !x.bad && C.cleanItem({ ...x.raw, id: x.id })), isNew = new Set(first ? [] : isYT ? freshYT(list, m, s) : list.filter((x) => x.at > (m.get(x.id)?.[0] ?? base)));
      const q = [...await getQ()], inQ = new Set(q.map((x) => x.id)), ids = list.map((x) => x.id), was = await look(ids), done = hist(was), doing = going(was), items = []; let left = 0;
      const at = list.map((x, i) => (isNew.has(x) ? i : -1)).filter((i) => i >= 0), down = isYT && !first && at.length && at[0] > 0 && at.every((i, k) => i === list.length - at.length + k);   // 新的全在末尾：那页是从早到晚排的
      for (const x of isYT ? (down ? list : [...list].reverse()) : [...list].reverse().sort((a, b) => a.at - b.at)) {
        const fresh = isNew.has(x), moved = m.get(x.id)?.[1]; if (moved && !fresh) { m.set(x.id, [x.at, 1]); continue; }
        if (inQ.has(x.id) || done(x.id, isYT ? (fresh && s.ok) || 0 : x.at * 1000)) { m.set(x.id, [x.at, 1]); continue; }
        if (fresh && (x.fin || doing(x.id, isYT ? s.ok : x.at * 1000))) { m.set(x.id, [x.at, 1]); continue; }   // 手机上加了又在手机上看完的，也不排
        if (!fresh) m.set(x.id, [x.at, 0]); if (!fresh && (!all || x.fin)) continue;
        if (q.length >= qmax) { left++; continue; }   // 新的放不下就不记，下次还当新的
        const item = C.cleanItem({ ...x.raw, id: x.id, a: now() }); items.push({ item, index: q.length }); q.push(item); inQ.add(x.id); m.set(x.id, [x.at, 1]);
      }
      const here = new Set(d.list.map((x) => x.id)); if (isYT && d.whole && !d.more) for (const [id, e] of m) if (!here.has(id)) m.set(id, [-1, e[1]]);
      const off = [...m.keys()].filter((id) => !here.has(id)).sort((a, b) => m.get(a)[0] - m.get(b)[0]); for (const id of off.slice(0, Math.max(0, m.size - KEEP))) m.delete(id);
      if (items.length) await setQ(q);   // 先存列表再记「搬过」：中间断了最多重来一次，不会丢
      // 起点跟着往前走：比上次来看还早加的，不会是新加的（换了账号，那边攒的旧的不会一股脑进来）。放不下的那次不动，下回还要认得出
      const o = { v: 1, m: Object.fromEntries(m), ...(isYT ? { ord: d.list.slice(0, 100).map((x) => x.id) } : {}), base: d.time && !left ? Math.max(base, d.time - 600) : base, more: d.more ? 1 : 0, who: d.who || s.who, old: list.filter((x) => !x.fin && m.get(x.id)?.[1] === 0).map((x) => x.id), off: s.off, tried: s.tried, ok: s.tried };
      await save(o); return view(o, { n: items.length, items, left });
    });

    const run = async (all, gap) => {
      try {
        // 先记下「去取了」再去取：后台随时会被停掉重启，别的标签页也可能同时来
        const skip = await lock(async () => { const s = await read(); if (within(s.cool, COOL)) return view(s, { ok: false }); if (within(s.tried, gap)) return view(s); await save({ ...s, tried: now() }); return null; }); if (skip) return skip;
        const d = await load().catch(() => null); if (d?.list) return await absorb(d, all);
        return await lock(async () => { const s = { ...await read(), bad: 1 }; if (d?.cool) s.cool = now(); if (d?.out) s.out = 1; await save(s); return view(s); });
      } catch { return { ...none, items: [] }; }
    };
    let syncing = null, bringing = null;
    const sync = ({ force } = {}) => (syncing ||= run(false, force ? S.force : S.gap).finally(() => { syncing = null; }));
    const bring = () => (bringing ||= Promise.resolve(syncing).then(() => run(true, 0)).finally(() => { bringing = null; }));
    const dismiss = () => lock(async () => { await save({ ...await read(), off: 1 }); return { ok: true }; }).catch(() => ({ ok: false }));
    // 搬完又撤销：这些还算旧的，按钮要回来
    const back = (ids) => lock(async () => { const s = await read(), xs = (ids || []).filter((id) => s.m?.[id]); for (const id of xs) s.m[id] = [s.m[id][0], 0]; s.old = [...new Set([...(s.old || []), ...xs])]; await save(s); return { ok: true, old: (await view(s)).old }; }).catch(() => ({ ok: false }));
    return { sync, bring, dismiss, back };
  };

  if (node) module.exports = later; else globalThis.BQ = Object.assign(globalThis.BQ || {}, { later });
})();
