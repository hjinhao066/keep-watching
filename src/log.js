// 本机错误记录：出错时用的人看得到、开发查得到。只存在本机 storage.local 的 errlog 键，最多 50 条，哪儿都不发。
// 不记看了什么：网址、引号里的话、非英文的字、像视频号和密钥的串，进存储之前全抹掉。
// 用法：BQ.log.watch(self)＝自己脚本里没接住的错都记下；BQ.log.err('queue', e)＝接住了但想记一笔；
//       BQ.log.read() → [{ t, v, w, e, m, at, n }]；BQ.log.text() → 一段可复制的字；BQ.log.clear()
(() => {
  const B = (globalThis.BQ ||= {}); if (B.log) return;
  const KEY = 'errlog', MAX = 50, GAP = 2000;
  const scrub = (s) => String(s ?? '').slice(0, 600)
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'`)]*/gi, '<url>')
    // 引号里只留像属性名的（没有数字、空格），「reading 'foo'」这种要靠它定位
    .replace(/"[^"]*"|'[^']*'|`[^`]*`/g, (q) => (/^.[A-Za-z_$.]{1,32}.$/.test(q) ? q : '<…>'))
    .replace(/[^\x20-\x7e<>…]+/g, '…')
    .replace(/[\w.+-]+@[\w.-]+/g, '<mail>')
    .replace(/(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{8,}|\d{6,}|[\w-]{20,}/g, '<id>')
    .slice(0, 160);
  // 位置只取插件自己的「文件:行:列」
  const where = (stack, file, line, col) => { const m = String(stack || '').match(/extension:\/\/[a-p]+\/([\w./-]+?):(\d+):(\d+)/); if (m) return `${m[1]}:${m[2]}:${m[3]}`; const f = String(file || '').match(/extension:\/\/[a-p]+\/([\w./-]+)/); return f ? `${f[1]}:${line | 0}:${col | 0}` : ''; };
  const ver = () => { try { return chrome.runtime.getManifest().version; } catch { return ''; } };
  let pend = [], timer = 0, last = 0, chain = Promise.resolve();
  const same = (a, b) => a.w === b.w && a.e === b.e && a.m === b.m && a.at === b.at && a.v === b.v;
  function flush() {
    clearTimeout(timer); timer = 0; last = Date.now();
    const add = pend; pend = [];
    // 记录器自己永远不抛错：插件被停用、存储满了，都当没发生
    return (chain = chain.then(async () => {
      if (!add.length) return;
      const got = (await chrome.storage.local.get(KEY))[KEY], list = Array.isArray(got) ? got : [];
      for (const x of add) { const i = list.findIndex((y) => y && same(x, y)); if (i >= 0) x.n += list.splice(i, 1)[0].n || 1; list.push(x); }
      await chrome.storage.local.set({ [KEY]: list.slice(-MAX) });
    }).catch(() => {}));
  }
  function err(tag, e, file, line, col) {
    try {
      const x = { t: Date.now(), v: ver(), w: /^[\w.-]{1,24}$/.test(tag) ? tag : '?', e: scrub(e?.name || typeof e).slice(0, 40), m: scrub(e?.message ?? e), at: where(e?.stack, file, line, col), n: 1 };
      const i = pend.findIndex((y) => same(x, y)); if (i >= 0) x.n += pend.splice(i, 1)[0].n;
      pend.push(x); if (pend.length > MAX) pend.shift();
      // 连着狂报错时最多两秒写一次
      if (!timer) timer = setTimeout(flush, Math.max(0, last + GAP - Date.now()));
    } catch {}
  }
  // 只记插件自己的错：内容脚本里也可能收到网页自己的
  const own = (s) => { try { return !!s && String(s).includes(chrome.runtime.getURL('')); } catch { return false; } };
  function watch(target = globalThis, tag = 'page') {
    target.addEventListener('error', (ev) => { if (own(ev.filename) || own(ev.error?.stack)) err(tag, ev.error || ev.message, ev.filename, ev.lineno, ev.colno); });
    target.addEventListener('unhandledrejection', (ev) => { if (own(ev.reason?.stack)) err(tag, ev.reason); });
  }
  const read = async () => { await flush(); try { const l = (await chrome.storage.local.get(KEY))[KEY]; return Array.isArray(l) ? l : []; } catch { return []; } };
  const text = async () => (await read()).map((x) => `${new Date(x.t).toLocaleString('sv')} ${x.v} [${x.w}] ${x.e}: ${x.m}${x.at ? ' @' + x.at : ''}${x.n > 1 ? ' ×' + x.n : ''}`).join('\n');
  const clear = async () => { pend = []; clearTimeout(timer); timer = 0; await chain; try { await chrome.storage.local.remove(KEY); } catch {} };
  B.log = { err, watch, read, text, clear, flush, scrub };
})();
