// 别家的 AI：把读字幕的活发给用户自己选的那家。样子做成 chrome.runtime.Port，ai.js 不用管背后是谁。
// 只发标题、作者、时长、字幕。密钥只放请求头；报错只用几个固定的词，不带服务器的原话（有的会把密钥的一截写在里面）
(() => {
  const node = typeof module !== 'undefined' && module.exports, conf = () => (node ? require('./conf.js') : globalThis.BQ.conf);
  const MAX_TEXT = 160000, TIMEOUT = 120e3, WHOLE = 14e4, THIN = 300, OUT = 8000;
  const WHO = {
    openai: { name: 'OpenAI', base: 'https://api.openai.com/v1', model: 'gpt-6-luna' },
    anthropic: { name: 'Anthropic', base: 'https://api.anthropic.com/v1', model: 'claude-haiku-5-5' },
    gemini: { name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-3.5-flash-lite' },
    custom: { name: '', base: '', model: '' },   // 兼容 OpenAI 的：DeepSeek、OpenRouter、本机 Ollama……
  };
  const has = (by) => Object.hasOwn(WHO, by || '');
  // 自填的地址：https 都行，http 只许本机；带账号密码的不要
  const baseOf = (s) => { let u; try { u = new URL(String(s || '').trim()); } catch { return ''; } if (u.username || u.password || !(u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)))) return ''; const p = u.pathname.replace(/\/+$/, '').replace(/\/chat\/completions$/, ''); return u.origin + (!p && u.port === '11434' ? '/v1' : p); };
  const siteOf = (ai) => (!has(ai?.by) ? '' : ai.by === 'custom' ? baseOf(ai.base) : WHO[ai.by].base);
  // 同意和密钥都认这个：换一家、换一个网址就对不上，得重新点「开始用」，旧密钥也不会发给新的那家
  const idOf = (ai) => { const b = siteOf(ai); return !b ? '' : ai.by === 'custom' ? 'custom ' + new URL(b).origin : ai.by; };
  const nameOf = (ai) => (ai?.by === 'custom' ? (siteOf(ai) ? new URL(siteOf(ai)).host : '') : WHO[ai?.by]?.name || ''), modelOf = (ai) => String(ai?.model || '').trim() || WHO[ai?.by]?.model || '';
  const keyOf = (ai, saved) => (saved?.id && saved.id === idOf(ai) && typeof saved.k === 'string' ? saved.k.trim() : '');
  const ready = (ai, saved) => { const id = idOf(ai); return !!id && ai.ok === id && !!modelOf(ai) && (ai.by === 'custom' || !!keyOf(ai, saved)); };

  const O = (p) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), N = { type: 'integer' }, T = { type: 'string' }, A = (items) => ({ type: 'array', items });
  const SCHEMA = O({ whole: T, ads: A(O({ lead: N, show: N, end: N, brand: T, sure: N, why: T })), say: T, key: A(O({ at: N, what: T })) });
  const flat = (x, n) => [...String(x ?? '').replace(/\s+/g, ' ')].slice(0, n).join('');
  const textOf = (m) => `标题：${flat(m.title, 200)}\nUP 主：${flat(m.up, 60)}\n时长：${Math.floor(+m.dur || 0)} 秒\n字幕：\n${m.lines.map(([a, t]) => `${Math.floor(+a || 0)} ${flat(t, 200)}`).join('\n').slice(0, MAX_TEXT)}`.toWellFormed();   // 半个表情有的家会整个退回来

  // 英文界面：提示词还是 prompt.txt 那一份，末尾加这一行
  const ENGLISH = '\n语言改一条：读者只看英文，say、what、why 全用英文写，不要出现汉字。字数也跟着改：say 最多 12 个英文词、60 个字符（空格也算），what 最多 5 个词。别的要求不变。';

  // 各家的请求长什么样、答案在哪儿。plain：这个模型不认那些新写法（400），就只留最基本的
  const chat = (x, sys, user) => ({ model: x.model, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] }), bearer = (x) => (x.key ? { authorization: 'Bearer ' + x.key } : {}), object = { response_format: { type: 'json_object' } };
  const ASK = {
    openai: (x, sys, user, o) => ({ url: x.base + '/chat/completions', head: bearer(x), body: { ...chat(x, sys, user), ...(o.plain ? object : { max_completion_tokens: OUT, reasoning_effort: o.effort, response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: o.schema } } }) } }),
    custom: (x, sys, user, o) => ({ url: x.base + '/chat/completions', head: bearer(x), body: { ...chat(x, sys, user), max_tokens: OUT, stream: false, ...(o.plain ? {} : object) } }),
    anthropic: (x, sys, user, o) => ({ url: x.base + '/messages', head: { 'x-api-key': x.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: { model: x.model, max_tokens: OUT, system: sys, messages: [{ role: 'user', content: user }], ...(o.plain ? {} : { output_config: { effort: o.effort, format: { type: 'json_schema', schema: o.schema } } }) } }),
    gemini: (x, sys, user, o) => ({ url: `${x.base}/models/${encodeURIComponent(x.model.replace(/^models\//, ''))}:generateContent`, head: { 'x-goog-api-key': x.key }, body: { systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { responseMimeType: 'application/json', ...(o.plain ? {} : { maxOutputTokens: OUT, responseJsonSchema: o.schema, thinkingConfig: { thinkingLevel: o.effort } }) } } }),
  };
  const words = (c) => (Array.isArray(c) ? c.map((p) => p?.text || '').join('') : typeof c === 'string' ? c : ''), openai = (j) => { const c = j.choices?.[0]; return { text: words(c?.message?.content), cut: !c || c.finish_reason === 'length' || !!c.message?.refusal, n: j.usage?.completion_tokens }; };
  const READ = {
    openai, custom: openai,
    anthropic: (j) => ({ text: words((j.content || []).filter((b) => b.type === 'text')), cut: !['end_turn', 'stop_sequence'].includes(j.stop_reason), n: j.usage?.output_tokens }),
    gemini: (j) => { const c = j.candidates?.[0], u = j.usageMetadata; return { text: words((c?.content?.parts || []).filter((p) => !p.thought)), cut: c?.finishReason !== 'STOP', n: u ? (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0) : undefined }; },
  };
  // 翻成 ai.js 认得的：login 密钥不对　quota 没钱或限流　missing 没这个模型　slow 太久　lost 断了　bad 这一个不行
  const why = (st, j) => {
    const e = (Array.isArray(j) ? j[0] : j)?.error, s = [e?.type, e?.code, e?.status, ...(Array.isArray(e?.details) ? e.details.map((d) => d?.reason) : [])].join(' ');
    if (st === 401 || /API_KEY_INVALID|invalid_api_key|authentication_error/.test(s)) return 'login'; if (st === 402 || /insufficient_quota|credit_balance|spend_limit|usage_limit|billing/i.test(s) || /credit balance is too low/i.test(e?.message || '')) return 'quota';
    return st === 403 ? 'login' : st === 404 ? 'missing' : st === 408 || st === 504 ? 'slow' : st === 429 ? 'busy' : st >= 500 ? 'down' : 'bad';
  };
  const parse = (s) => { s = s.slice(s.lastIndexOf('</think>') + 1); const i = s.indexOf('{'), k = s.lastIndexOf('}'); try { const a = JSON.parse(s.slice(i, k + 1)); return a && typeof a === 'object' && !Array.isArray(a) ? a : null; } catch { return null; } };

  // 今天发了几次、最近一次成没成：只记次数，不记看了什么。后台和设置页都会发，记数要一个一个来
  let line = Promise.resolve(); const locks = globalThis.navigator?.locks, turn = (fn) => (line = line.catch(() => {}).then(() => (locks?.request ? locks.request('bq-aiuse', fn) : fn()))), dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const used = async (x) => { const u = (await x.L.get('aiuse')).aiuse, day = dayOf(x.now()); return u?.day === day && Number.isFinite(u.n) ? u : { day, n: 0, err: u?.err || '' }; };
  const spend = (x) => turn(async () => { const u = await used(x); if (u.n >= x.cap) return false; await x.L.set({ aiuse: { ...u, n: u.n + 1 } }); return true; }), note = (x, err) => turn(async () => { const u = await used(x); if (u.err !== err) await x.L.set({ aiuse: { ...u, err } }); });

  const once = async (x, sys, user, o) => {
    if (x.key && /[^\x21-\x7e]/.test(x.key)) return { error: 'login' }; if (x.signal.aborted) return { error: 'lost' }; const left = Math.min(TIMEOUT, (x.end ?? Infinity) - x.now()); if (left < 5e3) return { error: 'slow' }; if (!await spend(x)) return { error: 'cap' };
    const q = ASK[x.by](x, sys, user, o); let r, j = null;
    try { r = await x.fetch(q.url, { method: 'POST', headers: { 'content-type': 'application/json', ...q.head }, body: JSON.stringify(q.body), signal: AbortSignal.any([x.signal, AbortSignal.timeout(left)]), credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer' }); const t = await r.text(); try { j = JSON.parse(t); } catch {} } catch (e) { return { error: e?.name === 'TimeoutError' ? 'slow' : 'lost' }; }   // 没连上也算一次：分不清是没发到，还是发到了、收了钱才断的
    const inner = j?.error || j?.choices?.[0]?.error; if (!r.ok || inner) { const st = r.ok ? +inner?.code || 500 : r.status; return { error: why(st, r.ok ? { error: inner } : j), st, after: +r.headers?.get?.('retry-after') || 0 }; }
    if (!j) return { error: 'bad' }; let g; try { g = READ[x.by](j); } catch { return { error: 'bad' }; } const a = g.cut ? null : parse(g.text); return a ? { a, n: g.n } : { error: 'bad' };
  };
  const PLAIN = new Set(), nap = (x, ms) => new Promise((res) => { const t = setTimeout(res, ms); x.signal.addEventListener('abort', () => { clearTimeout(t); res(); }, { once: true }); });
  const send = async (x, sys, user, o) => {
    const tag = x.base + ' ' + x.model; let plain = PLAIN.has(tag), r = await once(x, sys, user, { ...o, plain });
    if (r.error === 'bad' && [400, 422].includes(r.st) && !plain) { plain = true; r = await once(x, sys, user, { ...o, plain }); if (r.a) PLAIN.add(tag); }
    if (r.error === 'busy' || r.error === 'down') { if (r.after <= 20) { await nap(x, (r.after || x.pause) * 1000); r = await once(x, sys, user, { ...o, plain }); } if (r.error === 'busy') r.error = 'quota'; if (r.error === 'down') r.error = 'lost'; }
    if (!x.signal.aborted) await note(x, r.a ? '' : r.error).catch(() => {}); return { ...r, plain };
  };
  const setup = (c, key, o = {}, signal = new AbortController().signal) => { const ai = c?.ai || c || {}; return { by: ai.by, base: siteOf(ai), model: modelOf(ai), key: String(key || '').trim(), cap: Number.isFinite(ai.cap) ? ai.cap : 200, fetch: (...a) => fetch(...a), now: Date.now, pause: 3, L: globalThis.chrome?.storage?.local, prompt: () => fetch(chrome.runtime.getURL('prompt.txt')).then((r) => r.text()), ...o, signal }; };
  // 连上重试一共不超过 WHOLE：ai.js 等 150 秒就不要了，回来晚了等于白花
  const work = async (x0, m) => {
    const x = { ...x0, end: x0.now() + WHOLE };
    if (!x.base || !x.model) return { error: 'missing' }; if (!Array.isArray(m.lines) || !m.lines.length || !m.lines.every(Array.isArray)) return { error: 'bad' };
    const sys = (await x.prompt()) + (m.lang === 'en' ? ENGLISH : ''), user = textOf(m), t0 = x.now(); let r = await send(x, sys, user, { schema: SCHEMA, effort: 'medium' });
    // 字幕不短却没写几个字：多半没细想，广告容易漏。能调用力程度的三家，用高的再读一遍；别的不知道能不能调，不多花钱
    if (r.a && !r.plain && x.by !== 'custom' && r.n < THIN && m.lines.length >= 40 && x.now() - t0 < 6e4) { const b = await send(x, sys, user, { schema: SCHEMA, effort: 'high' }); if (b.a) r = b; else await note(x, '').catch(() => {}); }
    return r.a ? { a: r.a } : { error: r.error };
  };
  // 「试一下」：真发一次最小的，不带任何视频内容
  const test = async (c, key, o, signal) => { const x = setup(c, key, o, signal); if (!x.base || !x.model) return { error: 'missing' }; x.end = x.now() + 9e4; const r = await send(x, '只输出一个 JSON：{"ok":1}', '试一下', { schema: O({ ok: N }), effort: 'low' }); return r.a ? { ok: 1 } : { error: r.error, st: r.st }; };

  const ev = (xs) => ({ addListener: (f) => xs.push(f), removeListener: (f) => { const i = xs.indexOf(f); if (i >= 0) xs.splice(i, 1); } });
  // disconnect：自己挂断，不通知自己（和 Chrome 的一样）。cut：对面断了，要通知
  const makePort = (start) => { const on = [], off = []; let dead = false, b = null; const end = (tell) => { if (dead) return; dead = true; b.stop(); if (tell) for (const f of off.slice()) f(p); }; const p = { name: 'ai', onMessage: ev(on), onDisconnect: ev(off), postMessage: (m) => { if (dead) throw Error('断开了'); b.post(m); }, disconnect: () => end(false), cut: () => end(true) }; b = start((r) => { if (!dead) for (const f of on.slice()) f(r, p); }, () => end(true)); return p; };
  const net = (c, key, o) => (say) => {
    const ctl = new AbortController(), x = setup(c, key, o, ctl.signal); let busy = 0, beat = 0;
    const hold = (d) => { busy += d; if (busy && !beat) beat = setInterval(() => globalThis.chrome?.runtime?.getPlatformInfo?.(() => {}), 2e4); if (!busy) { clearInterval(beat); beat = 0; } };   // 等回话时后台别被 Chrome 收走
    return { stop: () => ctl.abort(), post: async (m) => { hold(1); let r; try { r = m.ping ? ((await used(x)).n >= x.cap ? { error: 'cap' } : { ok: 1 }) : await work(x, m); } catch { r = { error: 'bad' }; } hold(-1); say({ rid: m.rid, ...r }); } };
  };
  const open = (c, key, o) => makePort(net(c, key, o));

  // 密钥放在插件自己源里的 IndexedDB：后台和设置页读得到，网页里的脚本读不到，存储变更通知里也没有它。storage.local 只记 aikeyAt（什么时候换过），用来叫醒后台
  const vault = (() => {
    const db = () => new Promise((ok, no) => { const r = indexedDB.open('jzk', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const run = async (mode, f) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
    return { get: () => run('readonly', (s) => s.get('aikey')).then((v) => v || null, () => null), set: (v) => run('readwrite', (s) => s.put(v, 'aikey')).then(() => true, () => false), del: () => run('readwrite', (s) => s.delete('aikey')).then(() => true, () => false) };
  })();

  // 后台用：现在该找谁。自用版没选别家就走本机 Claude；选了别家、点过「开始用」的走网络；都不是就当没装。设置一改，正在读的当场断开
  const hub = ({ L, own, native, change = () => {}, vault: V = vault, ...o }) => {
    let mode = 'off', ai = {}, key = '', sig = ''; const ports = new Set();
    const look = async () => {
      const s = await L.get(['conf', 'aioff']), saved = await V.get(); ai = conf().full(s.conf).ai; key = keyOf(ai, saved); mode = ready(ai, saved) ? 'api' : own && (!ai.by || ai.by === 'claude') ? 'native' : 'off';
      if (!!s.aioff !== (mode === 'off')) await (mode === 'off' ? L.set({ aioff: true }) : L.remove('aioff')); return JSON.stringify([mode, mode === 'api' && [idOf(ai), siteOf(ai), modelOf(ai), ai.cap, key]]);   // aioff：面板看它决定要不要给那句话留地方
    };
    let up = look().then((s) => { sig = s; }).catch(() => {});
    const host = (say, gone) => { let p; try { p = native(); } catch { return null; } p.onMessage.addListener((r) => say(r)); p.onDisconnect.addListener(() => { void globalThis.chrome?.runtime?.lastError; gone(); }); return { post: (m) => { try { p.postMessage(m); } catch { gone(); } }, stop: () => { try { p.disconnect(); } catch {} } }; };
    const open = () => {
      const p = makePort((say, gone) => { let b = null, end = false; return { post: (m) => up.then(() => { if (end) return; b ||= mode === 'api' ? net({ ...ai }, key, { ...o, L })(say) : mode === 'native' ? host(say, gone) : null; b ? b.post(m) : gone(); }), stop: () => { end = true; ports.delete(p); b?.stop(); } }; });
      ports.add(p); return p;
    };
    // moved：后台睡着时改的，醒来第一眼看到的就是新设置，光比 sig 看不出变过
    const core = (x) => { const a = conf().full(x).ai; return JSON.stringify([idOf(a), siteOf(a), modelOf(a), a.ok]); };
    const changed = (ch, area) => { if (area !== 'local' || !(ch.conf || ch.aikeyAt)) return; const moved = !!ch.aikeyAt || core(ch.conf.oldValue) !== core(ch.conf.newValue); up = up.then(look).then(async (s) => { const same = s === sig; if (same && !(moved && mode === 'api')) return; sig = s; if (!same) for (const p of [...ports]) p.cut(); const all = await L.get(null); await L.remove(Object.keys(all).filter((k) => /^y?ai:/.test(k) && all[k]?.fail && !all[k].n)); setTimeout(change, 50); }).catch(() => {}); };   // 上一家没读成的，换了就重来
    globalThis.chrome?.storage?.onChanged?.addListener(changed); return { open, changed, mode: () => up.then(() => mode) };
  };

  const api = { WHO, SCHEMA, baseOf, siteOf, idOf, nameOf, modelOf, keyOf, ready, textOf, open, test, hub, vault };
  if (node) module.exports = api; else (globalThis.BQ ||= {}).llm = api;
})();
