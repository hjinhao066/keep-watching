// SponsorBlock：别人标好的口播广告。数据来自 https://sponsor.ajay.app ，CC BY-NC-SA 4.0
// 只把视频号 SHA-256 的前 4 位发出去，它回一批，自己挑是不是这个视频
(() => {
  const node = typeof module !== 'undefined' && module.exports, num = Number.isFinite, hit = (x, y) => x.a < y.b && x.b > y.a;
  const hash = async (id) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)))].slice(0, 2).map((b) => b.toString(16).padStart(2, '0')).join('');
  // 时长差 2 秒以上的，是片子后来改过，标的时间不能用。没写时长又没锁定的、占了半部片子的，只给按钮
  const pick = (list, id, dur) => {
    const v = (Array.isArray(list) ? list : []).find((x) => x?.videoID === id), out = [];
    const ok = (Array.isArray(v?.segments) ? v.segments : []).filter((s) => s?.category === 'sponsor' && s.actionType === 'skip' && s.votes >= 0 && num(s.segment?.[0]) && num(s.segment?.[1]) && s.segment[0] >= 0 && s.segment[1] > s.segment[0] && s.segment[0] < dur && (!(s.videoDuration > 0) || Math.abs(s.videoDuration - dur) <= 2));
    for (const s of ok.sort((x, y) => (y.locked ? 1 : 0) - (x.locked ? 1 : 0) || y.votes - x.votes)) { const a = Math.round(s.segment[0]), b = Math.round(Math.min(s.segment[1], dur)), x = { a, b, lead: a, auto: !!s.locked || (s.videoDuration > 0 && b - a <= dur * 0.45), ad: true, why: 'SponsorBlock', score: 99 }; if (b - a >= 1 && !out.some((o) => hit(o, x))) out.push(x); }
    return out.sort((x, y) => x.a - y.a);
  };
  const make = ({ fetch, now }) => {
    const memo = new Map(); let off = 0;
    return { get: async (id, dur) => {
      let m = memo.get(id); if (!m || now() - m.at > 36e5) {
        if (off > now()) return { ok: 0, segs: [] }; const r = await fetch(`https://sponsor.ajay.app/api/skipSegments/${await hash(id)}?categories=${encodeURIComponent('["sponsor"]')}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6e3) }).catch(() => null);
        if (r && (r.status === 429 || r.status >= 500)) off = now() + 6e5; const list = !r ? null : r.status === 404 ? [] : r.ok ? await r.json().catch(() => null) : null; if (!Array.isArray(list)) return { ok: 0, segs: [] };
        memo.set(id, (m = { at: now(), mine: list.filter((x) => x?.videoID === id) })); if (memo.size > 50) memo.delete(memo.keys().next().value);
      }
      return { ok: 1, segs: pick(m.mine, id, dur) };
    } };
  };
  // SponsorBlock 标了的就听它的，没标才看 AI。是谁家的广告它不写，借 AI 认出来的名字
  const blend = (combine) => (sb, ai) => { const own = combine([], ai); return sb.length ? sb.map((s) => { const who = own.find((x) => x.who && hit(x, s))?.who; return who ? { ...s, who } : s; }) : own; };
  const api = { hash, pick, make, blend }; if (node) module.exports = api; else (globalThis.BQ ||= {}).sb = api;
})();
