// 纯函数：后台、页面脚本、测试共用。不碰 DOM 和 chrome.*
(() => {
  const T = 'FcwAPNKTMug3GV5Lj7EJnHpWsx4tb8haYeviqBz6rkCy12mUSDQX9RdoZf';
  const XOR = 23442827791579n, MASK = 2251799813685247n, MAX = 1n << 51n, B = 58n;

  const bv2av = (bv) => {
    if (!/^BV1[A-Za-z0-9]{9}$/.test(bv || '')) return 0;
    const a = [...bv]; [a[3], a[9]] = [a[9], a[3]]; [a[4], a[7]] = [a[7], a[4]];
    let n = 0n;
    for (const c of a.slice(3)) { const i = T.indexOf(c); if (i < 0) return 0; n = n * B + BigInt(i); }
    return Number((n & MASK) ^ XOR);
  };
  const av2bv = (av) => {
    if (!/^[1-9]\d{0,15}$/.test(String(av))) return '';
    const a = [...'BV1000000000']; let i = 11, n = (MAX | BigInt(av)) ^ XOR;
    while (n > 0n) { a[i--] = T[Number(n % B)]; n /= B; }
    [a[3], a[9]] = [a[9], a[3]]; [a[4], a[7]] = [a[7], a[4]];
    return a.join('');
  };

  // 视频页地址 → {id, p, base}；不是普通视频页返回 null。base 是语言前缀（/zh-Hans），换片时要带着
  const parseUrl = (href) => {
    let u; try { u = new URL(href, 'https://www.bilibili.com/'); } catch { return null; }
    if (!/(^|\.)bilibili\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/^((?:\/[a-z]{2}(?:-[A-Za-z]{2,4})?)?)\/video\/(?:(BV1[A-Za-z0-9]{9})|av(\d+))\/?$/i);
    if (!m) return null;
    const id = m[2] ? 'BV1' + m[2].slice(3) : av2bv(m[3]);
    if (!id) return null;
    return { id, p: Math.max(1, parseInt(u.searchParams.get('p'), 10) || 1), base: m[1] };
  };
  const videoUrl = (id, { p = 1, s = 0, base = '' } = {}) => {
    const q = []; if (p > 1) q.push('p=' + p); if (s > 0) q.push('t=' + Math.floor(s));
    return `https://www.bilibili.com${base}/video/${id}/${q.length ? '?' + q.join('&') : ''}`;
  };

  // "10:01"、"1:02:30"、悬停预览时的 "00:02/07:49"（取后一半）→ 秒；认不出返回 0
  const parseDur = (s) => {
    const m = String(s || '').trim().match(/^(?:[\d:]+\s*\/\s*)?((?:\d{1,3}:)?\d{1,3}:\d{2})$/);
    return m ? m[1].split(':').reduce((a, x) => a * 60 + +x, 0) : 0;
  };
  const fmtDur = (s) => {
    s = Math.max(0, Math.round(+s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
  };
  // 列表合计：有不知道时长的就带个 +
  const fmtTotal = (items) => {
    let s = 0, miss = false; for (const x of items) x.d > 0 ? s += x.d : miss = true;
    if (!s) return '';
    const m = Math.max(1, Math.floor(s / 60)), h = Math.floor(m / 60);
    return (h ? `${h}小时${m % 60 ? (m % 60) + '分' : ''}` : `${m}分钟`) + (miss ? '+' : '');
  };
  const dayLabel = (ts, now = Date.now()) => {
    const a = new Date(ts), b = new Date(now), d0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const n = Math.round((d0(b) - d0(a)) / 864e5);
    if (n <= 0) return '今天'; if (n === 1) return '昨天';
    return (a.getFullYear() !== b.getFullYear() ? a.getFullYear() + '年' : '') + `${a.getMonth() + 1}月${a.getDate()}日`;
  };

  const cleanTitle = (t) => String(t || '').replace(/[_-]哔哩哔哩.*$/, '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const cleanCover = (c) => {
    c = String(c || '').trim().replace(/^\/\//, 'https://').replace(/^http:/, 'https:');
    if (!/^https:\/\/[\w.-]+\.(hdslb|bilibili|biliimg)\.com\//.test(c)) return '';
    return c.replace(/@[^/]*$/, '').slice(0, 300);
  };
  const cleanItem = (x) => {
    if (!x || !/^BV1[A-Za-z0-9]{9}$/.test(x.id || '')) return null;
    const o = { id: x.id, t: cleanTitle(x.t), c: cleanCover(x.c), d: x.d > 0 && x.d < 1e6 ? Math.round(x.d) : 0, u: String(x.u || '').trim().slice(0, 60), a: x.a || Date.now() };
    if (Number.isInteger(x.p) && x.p > 1 && x.p < 1e5) o.p = x.p;
    return o;
  };

  // 列表操作：都返回新数组，按 id 定位，重放无副作用
  const add = (q, item, front) => {
    const i = q.findIndex((x) => x.id === item.id);
    if (i >= 0 && !front) return q;
    const rest = q.filter((x) => x.id !== item.id), it = i >= 0 ? q[i] : item;
    return front ? [it, ...rest] : [...rest, it];
  };
  const move = (q, id, before) => {
    const it = q.find((x) => x.id === id); if (!it || id === before) return q;
    const rest = q.filter((x) => x.id !== id), j = before ? rest.findIndex((x) => x.id === before) : -1;
    if (before && j < 0) return q;   // 参照的那条已经不在了：不动，别乱放
    j < 0 ? rest.push(it) : rest.splice(j, 0, it);
    return rest;
  };
  // 从历史取续播位置：看完的、刚开头的、快结尾的都从头放
  // 多 P 的放到这一 P 结尾了：接下一 P
  const resumeAt = (h) => (h && !h.done && (h.p || 1) < (h.n || 1) && h.pd > 0 && h.s > Math.max(h.pd - 15, h.pd / 2) ? { p: (h.p || 1) + 1, s: 0 } : h && !h.done && h.s > 15 && !(h.pd > 0 && h.s > h.pd - 15) ? { p: h.p || 1, s: Math.floor(h.s) } : { p: h && !h.done && h.p > 1 ? h.p : 1, s: 0 });

  // 看了一截就关掉的：看过一会儿、离看完还早、没被你划掉、一个月以内
  const half = (h, now = Date.now()) => {
    if (!h || h.done || h.x || h.hid || !(h.pd > 0) || !(h.s > 0) || now - h.at > 30 * 864e5) return false; const p = h.p || 1, more = p < (h.n || 1);
    return (more || h.pd - h.s > Math.max(20, h.pd * 0.04)) && (p > 1 || h.s >= 45 || (h.s >= 15 && h.s >= h.pd * 0.25));
  };
  // 看到百分之几。多 P 只知道当前这一 P 的长度，按 P 数估
  const frac = (h) => { if (!(h?.pd > 0) || h.done) return 0; const f = Math.min(1, Math.max(0, h.s / h.pd)); return h.n > 1 ? ((h.p || 1) - 1 + f) / h.n : f; };
  // 还剩多少秒没看
  const left = (x, h) => { const d = x.d || h?.d || 0; if (!d) return 0; const r = resumeAt(h); return !r.s && r.p === 1 ? d : Math.max(1, h.n > 1 ? d * (1 - frac(h)) : d - r.s); };
  const fmtLeft = (s) => (s < 59.5 ? `${Math.max(1, Math.round(s))} 秒` : (s = Math.round(s / 60)) < 60 ? `${s} 分钟` : `${Math.floor(s / 60)} 小时${s % 60 ? ` ${s % 60} 分` : ''}`);
  const clock = (ts, now = Date.now()) => { const d = new Date(ts), same = d.toDateString() === new Date(now).toDateString(); return `${same ? '' : '明天 '}${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

  const api = { half, frac, left, fmtLeft, clock, bv2av, av2bv, parseUrl, videoUrl, parseDur, fmtDur, fmtTotal, dayLabel, cleanTitle, cleanCover, cleanItem, add, move, resumeAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.BQ = Object.assign(globalThis.BQ || {}, { core: api });
})();
