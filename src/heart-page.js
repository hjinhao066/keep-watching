// 一键点赞投币里要碰页面自己那一半：读现状、投完让 B 站自己的图标和数字跟着变。这里不发任何请求，也没有能让它发请求的口子
(() => {
  document.dispatchEvent(new CustomEvent('bq:kill-heart')); const ac = new AbortController(), { signal } = ac; document.addEventListener('bq:kill-heart', () => ac.abort(), { signal });
  const vm = (s) => document.querySelector(s)?.__vue__, tell = (o) => document.dispatchEvent(new CustomEvent('bq:heart-evt', { detail: JSON.stringify(o) }));
  const read = () => {
    const s = document.querySelector('#app')?.__vue__?.$store?.state; if (!s) return { ready: false };   // B 站还没接管这一页：这时往工具栏里塞东西，它对不上就会把整页重画一遍
    const v = s.videoData, l = vm('.video-like'), c = vm('.video-coin'), P = window.player, o = { ready: true, sid: s.bvid || '', id: v?.bvid || '', cr: +v?.copyright || 0, mid: +v?.owner?.mid || 0 };
    if (l && c && l.videoData?.bvid === o.id && c.videoData?.bvid === o.id && !l.$parent?.loadingTripleState) Object.assign(o, { ok: true, liked: !!l.liked, coined: +c.coined || 0 });   // 换片后它自己会重问一次，问完之前显示的还是上一个的
    try { o.eab = P.isPaused() ? 2 : 1; o.ram = P.getMediaInfo().absolutePlayTime; } catch {} return o;
  };
  // 和 B 站自己点完以后走的是同一条路：工具栏组件收到 update，图标、数字、别处的计数一起变
  const paint = ({ id, liked, coined }) => { for (const [s, k, to] of [['.video-like', 'liked', liked], ['.video-coin', 'coined', coined]]) { const c = vm(s); if (!c || c.videoData?.bvid !== id || !(to > c[k])) continue; try { c.$emit('update:' + k, to); } catch {} } };
  document.addEventListener('bq:heart-cmd', (e) => { let m; try { m = JSON.parse(e.detail); } catch { return; } if (m?.op === 'read') tell(read()); if (m?.op === 'paint') paint(m); }, { signal });
})();
