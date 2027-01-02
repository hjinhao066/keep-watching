// 找视频里的软广。四路线索互相印证：UP 主标的章节、弹幕里报的时间、AI 字幕里的广告词、进度条上那条热度曲线。
// detect() 是纯函数；load() 去 B 站取这四样
(() => {
  // ---- 弹幕里的时间：「空降 5:30」「跳伞5分30秒」「右键13下」 ----
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const cn = (s) => { if (/^\d+$/.test(s)) return +s; const m = s.match(/^([一二两三四五六七八九])?(十)?([零〇一二两三四五六七八九])?$/); if (!m || !s) return NaN; return m[2] ? (m[1] ? CN[m[1]] : 1) * 10 + (m[3] ? CN[m[3]] : 0) : (CN[m[1] ?? m[3]] ?? NaN); };
  const JUMP = /空降|跳伞|跳楼|跳车|跳机|落地|降落|跳到|跳至|快进|直达|传送|指路|落地|着陆|广告.{0,4}(结束|到|完)|坐标/, NUM = '(\\d{1,3}|[一二两三四五六七八九十]{1,3})', MINSEC = new RegExp(NUM + '分' + NUM + '(秒|$)'), ANY = /[\d一二两三四五六七八九十]/;
  const hint = (text, t) => {
    if (!ANY.test(text)) return null; const s = text.replace(/\s+/g, ''), key = JUMP.test(s); let m, T = NaN;
    if ((m = s.match(/(?:(\d{1,2})[:：])?(\d{1,2})[:：](\d{2})(?!\d)/))) { if (+m[3] > 59) return null; T = (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]; }
    else if ((m = s.match(MINSEC))) T = cn(m[1]) * 60 + cn(m[2]);
    else if (key && (m = s.match(/(\d{1,2})[.。,，](\d{2})(?!\d)/)) && +m[2] < 60) T = +m[1] * 60 + +m[2];
    else if ((m = s.match(/(?:向右|右键|右滑|→)[x×*]?(\d{1,2})(?:下|次|$)/))) return { T: t + 5 * +m[1], key: true };
    if (!(T > 0)) return null;
    if (!key && s.replace(m[0], '').replace(/[\s,，。.!！~～→\-—]/g, '').length > 1) return null;   // 没有「空降」这类词的，得整条就是个时间才算
    return { T, key };
  };

  // ---- 字幕里的广告词 ----
  const CUES = [
    ['cta', 3, 6, /(评论区|视频框?下|左下|下方|简介|置顶|屏幕).{0,8}(链接|蓝链|蓝字|领|自取|下单|抢|入手)|(链接|蓝链|蓝字).{0,8}(评论|下方|左下|置顶|自取|领取)|点(击|开|一下).{0,8}(链接|蓝链|蓝字|下方|左下|评论)|(放|挂|贴|留).{0,4}评论区|(发|给).{0,3}链接|搜.{0,10}(旗舰店|就能领|领.{0,4}(券|红包|优惠))|[上去开](京东|淘宝|天猫|拼多多|美团|抖音|转转|闲鱼|得物|爱回收).{0,4}搜|搜索?口令|(评论|简介).{0,2}领券|扫码.{0,6}(领|下载|加|进)|下载.{0,8}app.{0,8}(领|送|体验)/i],
    ['go', 1.5, 3, /(试试|看看|体验|入手|冲|薅|领|抢|下单|逛)(看|一下|一波)?吧$|(快|赶紧|赶快|抓紧).{0,4}(去|冲|入手|下单|点)|欢迎.{0,4}(试试|体验|了解|选购|下单)|不妨.{0,4}(试试|看看|了解|考虑)|(闭眼|放心)(入|买|冲)/],
    ['offer', 2, 8, /优惠|领券|红包|补贴|到手价?|立减|满减|折扣|打\S折|特价|原价|限时|早鸟|免费.{0,4}(试|领|送)|\d+天.{0,4}(免费|试用|无理由|包退|质保|价保)|以旧换新|新用户|首单|包邮|赠品|下单|[送赠返].{0,4}(元|积分|会员|券|礼)|可以薅|羊毛|旗舰店|只要\d+|仅需\d+|官方质保|运费险/],
    ['sponsor', 4, 8, /(感谢|谢谢)(?!大家|各位|你们|观众|粉丝|所有).{0,12}(赞助|冠名|甲方|金主|品牌方|推广|对(本期|这期|本|视频))|(本期|这期|本)(视频|节目).{0,4}(由|赞助)|赞助(商|播出)|(本期|这期|视频|让我|允许我|容我|给我).{0,4}恰(个|了|口|点|上)?饭|恰了.?饭|恰饭(时间|环节)|(本期|这期).{0,6}甲方|推广内容|广告时间|(打|插|播|进)(个|一?段|条|一?下)?广告|商单/],
    ['pitch', 1, 4, /(给|跟|向)大家.{0,2}(推荐|安利|介绍)|推荐(给)?大家|这款|同款|联名|旗下|全新(一代|升级|的)|配备|搭载|续航|毫安|母婴级|人体工学|刷头|黑科技|性价比|适合.{0,2}(我们|大家|你)|(如果|要是)你也|再也不用|用.{1,8}就(能|可以)|联合发起|严选|质检|正品/],
    ['brand', 1, 4, /转转|爱回收|闲鱼|得物|京东|淘宝|天猫|拼多多|美团|饿了么|闪购|唯品会|抖音商城|小红书|支付宝|云闪付|携程|飞猪|去哪儿|同程|滴滴|高德|千问|豆包|元宝|夸克|可灵|即梦|文心|讯飞|剪映|wps|夸父|追觅|石头科技|科沃斯|云鲸|戴森|徕芬|飞利浦|安克|倍思|绿联|罗技|雷蛇|黑白调|西昊|永艺|网易严选|小米有品|蕉下|蕉内|理然|三顿半|瑞幸|元气森林|东鹏|外星人|妙界|大朋|雷鸟|雷神|机械革命|拯救者|adobe|nordvpn|surfshark|squarespace|向日葵|作业帮|猿辅导|高途|粉笔|开课吧|网易云课堂|元保|众安|蚂蚁保|水滴/i],
  ];
  const BUY = CUES.filter((x) => x[0] === 'cta' || x[0] === 'offer').map((x) => x[3]), THANK = /(感谢|谢谢)(?!大家|各位|你们|观众|粉丝|所有).{1,14}(赞助|冠名|推广|对(本期|这期|本|视频))|由.{1,12}(赞助|冠名)/;
  const NAME = new RegExp(CUES.find((x) => x[0] === 'brand')[3].source, 'gi'), SURE = /^(爱回收|追觅|石头科技|科沃斯|云鲸|徕芬|安克|倍思|绿联|西昊|永艺|网易严选|小米有品|蕉下|蕉内|理然|三顿半|妙界|元保|蚂蚁保|猿辅导|nordvpn|surfshark|squarespace)$/, SHOP = /^(京东|淘宝|天猫|拼多多|闪购|唯品会|抖音商城|小红书|支付宝|云闪付)$/;   // SHOP：卖货、付钱的地方，没谢它就当没说
  // 在「讨论广告」而不是「打广告」：法制、打假、科普
  const TALK = /虚假(广告|宣传)|广告法|违法|通报|处罚|骗局|智商税|诈骗|收割|监管|法院|判决|投诉|曝光|被骗/;
  const tally = (o) => Object.values(o).reduce((p, q) => p + q, 0), weigh = (subs, a, b) => { const sum = {}; for (const [x, y, t] of subs) if (y > a && x < b) for (const [k, w, cap, re] of CUES) if (re.test(t)) sum[k] = Math.min(cap, (sum[k] || 0) + w); return sum; };
  const KNOWN = ['known', 2, 4], knows = (words) => (words?.length ? (t) => { const s = t.toLowerCase(); return words.some((w) => s.includes(w)); } : () => false);   // 你标过的广告里学来的牌子
  const clusters = (subs, words) => {
    const kn = knows(words), hits = []; for (const [a, b, t] of subs) { const c = CUES.filter((x) => x[3].test(t)); if (kn(t)) c.push(KNOWN); if (c.length || TALK.test(t)) hits.push({ a, b, c, talk: TALK.test(t) }); }
    const out = []; let g = null; const real = hits.filter((h) => h.c.length);
    for (const h of real) { if (g && h.a - g.b <= 32) { g.b = Math.max(g.b, h.b); g.h.push(h); } else out.push((g = { a: h.a, b: h.b, h: [h] })); }
    for (const x of out) {
      const sum = {}; for (const h of x.h) for (const [k, w, cap] of h.c) sum[k] = Math.min(cap, (sum[k] || 0) + w);
      // 两头只有卖点词的掐掉（评测里到处都是），真是同一段的话 widen 会再接回来
      const weak = (h) => h.c.every(([k]) => k === 'pitch'); if (x.h.some((h) => !weak(h))) { while (weak(x.h[0])) x.h.shift(); while (weak(x.h.at(-1))) x.h.pop(); }
      // 离主体十二秒开外、又没叫人去买也没谢金主的（正片里碰巧说到「外星人」「红包」），也掐掉。刚谢完金主的除外：接下来半分钟讲的就是它
      const has = (h, ...ks) => h.c.some(([k]) => ks.includes(k)), lone = (h) => !has(h, 'cta', 'sponsor'); while (x.h.length > 1 && lone(x.h[0]) && x.h[1].a - x.h[0].b > 12) x.h.shift(); while (x.h.length > 1 && lone(x.h.at(-1)) && !(has(x.h.at(-2), 'sponsor') && has(x.h.at(-1), 'offer')) && x.h.at(-1).a - x.h.at(-2).b > 12) x.h.pop();
      x.a = x.h[0].a; x.b = x.h.at(-1).b;
      const talk = hits.filter((h) => h.talk && h.a > x.a - 60 && h.a < x.b + 60).length; x.kinds = Object.keys(sum); x.talk = talk; x.score = tally(sum) - talk * 3; x.sum = sum;
    }
    return out;
  };

  // 广告常从铺垫开始，那几句没有广告词。拿这一段反复出现、别处几乎不出现的两字词（牌子、货名）往两头找，连得上就算同一段
  const grams = (t) => { const s = t.replace(/[^\u4e00-\u9fa5a-z0-9]/gi, '').toLowerCase(), r = new Set(); for (let i = 0; i < s.length - 1; i++) r.add(s.slice(i, i + 2)); return r; };
  const FUNC = /[的了我是在有就也都不很这那你他她它们吧啊呢吗把被给和跟对让会能要想看说去来一上下个还没过得着吃到]/;
  const COMMON = /^([一两几这那每][个把台支件款条次种些点下家位只张本部样天边里年]|这个|那个|一个|我们|你们|他们|大家|就是|不是|什么|可以|没有|现在|时候|因为|所以|但是|然后|自己|真的|怎么|知道|如果|还是|已经|其实|直接|一下|起来|出来|的时|个人|觉得|感觉|非常|特别|这些|那些|这种|这样|视频|的人|是一|了一|都是|也是|还有|不会|不能|的话|人的|我的|你的|他的)$/;
  const OPEN = /^(好了?$|好了|最后|另外|对了|话说|说到|说起|顺便|插播|不过在|在.{1,8}之前|先.{0,4}(打|插|来|说).{0,3}(广告|一下)|感谢(大家|各位).{0,4}(看到|观看)|本期视频|这期视频)|[哎诶唉]?等等$/;   // 从正片转到广告的那句
  const PROD = /设计|支撑|舒适|舒服|智能|一键|功能|用料|模式|尺寸|贴心|升级|适配|调节|清洁|质感|颜值|续航|成分|亲肤|透气|保温|轻松|专利|自研|研发|材质|容量|噪音|便携|防水|耐用|实惠|划算|好用|质保|积分|款式|口感|配方|添加|临床|实测|机身|画质|电池|充电|刷牙|护肤|清洗|安装|省(钱|心|力|事)/;
  const widen = (subs, a, b, lim) => {
    let A = a, B = b, stop = false; const G = subs.map((s) => grams(s[2])), far = new Map(); subs.forEach(([x], i) => { if (x < a - 150 || x > b + 120) for (const g of G[i]) far.set(g, (far.get(g) || 0) + 1); });
    const lines = subs.length, rest = subs.filter(([x]) => x < a - 150 || x > b + 60), talky = rest.filter((s) => PROD.test(s[2])).length / Math.max(1, rest.length), prod = (t) => rest.length > 30 && talky < 0.07 && PROD.test(t);   // 整期都在聊产品的，这些词说明不了什么
    for (let k = 0; k < 6; k++) {
      const deep = k > 0, X = deep ? A : a, Y = deep ? B : b, n = new Map(), core = new Map(); subs.forEach(([x, y], i) => { if (y < A - 60 || x > B + 40) return; const c = y > X - 0.5 && x < Y + 0.5;   // 第一遍只认最初那段里的词；之后只认反复念的（六次以上），不然会一路漂进正片
        for (const g of G[i]) { n.set(g, (n.get(g) || 0) + 1); if (c) core.set(g, (core.get(g) || 0) + 1); } });
      const own = new Set([...core].filter(([g, c]) => (deep ? c >= 2 && n.get(g) >= 6 : c >= 2 || n.get(g) >= 3) && (far.get(g) || 0) <= lines / 400 && !COMMON.test(g) && !FUNC.test(g)).map(([g]) => g)), has = (i) => { for (const g of G[i]) if (own.has(g)) return true; return false; };
      const A0 = A, B0 = B; for (let i = subs.length - 1; i >= 0; i--) { const s = subs[i]; if (s[0] >= A - 0.05) continue; if (A - s[1] > 14 || a - s[0] > lim || stop) break; if (OPEN.test(s[2]) && a - s[0] < lim && A - s[1] <= 5) { A = s[0]; stop = true; } else if (has(i) || prod(s[2])) A = s[0]; }
      for (let i = 0; i < subs.length; i++) { const s = subs[i]; if (s[0] < B - 0.05) continue; if (s[0] - B > 7 || s[1] - b > 120 || /^(好了?|ok|okay)?(接下来|回到|说回|话说回来|言归正传|(咱|我)们?继续|继续(说|看|讲))|^(好了?|ok)$/i.test(s[2])) break; if (has(i) || prod(s[2])) B = s[1]; }
      if (A === A0 && B === B0) break;
    }
    return [A, B, talky];
  };

  // 铺垫：先扯点别的，再拐到牌子上。要同时看到：有一句转折话；从那句起一直在说广告里的事、又不是正片的事；转折之前跟广告不沾边。缺一样就不往前猜
  const TURN = /^(那|而|不过|所以|其实|就|哎|诶)?(说到|说起|提到|讲到|聊到|话说|对了|顺便|说回我|像(咱|我)们?|就像我|我最近|最近我|我?(前|这)(几天|两天|阵子|段时间)|你们?(有没有|是不是|会不会|平时)|(只|但|不过)?可惜|好在|(但|不过)?万幸|当然.{0,2}如果)/;
  const leadOf = (subs, a, b, up = null) => {
    const rest = subs.filter(([x, y]) => y < a - 60 || x > b + 30); if (up?.strict || rest.length < 25) return a;
    const count = (ls) => { const m = new Map(); for (const s of ls) for (const g of grams(s[2])) if (!COMMON.test(g) && !FUNC.test(g)) m.set(g, (m.get(g) || 0) + 1); return m; }, ad = count(subs.filter(([x, y]) => y > a + 0.3 && x < b)), out = count(rest), often = Math.max(3, rest.length / 150);
    const tie = (s) => [...grams(s[2])].some((g) => ad.has(g) && (out.get(g) || 0) <= rest.length / 400), main = (s) => [...grams(s[2])].some((g) => !ad.has(g) && (out.get(g) || 0) >= often), pre = subs.filter(([x, y]) => y <= a + 0.3 && x >= a - 45);
    for (let i = pre.length - 1; i >= 0; i--) {
      if ((pre[i + 1]?.[0] ?? a) - pre[i][1] > 4) break; if (!TURN.test(pre[i][2])) continue;
      const at = pre[i][0], mid = pre.slice(i), k = mid.filter(tie).length, old = subs.filter(([x]) => x < at && x >= at - 30), habit = up?.n >= 2 && up.lead > 0 && Math.abs(a - at - up.lead) < 8;   // 这个 UP 平时铺垫就这么长：少要一句
      let dry = 0, gap = 0; for (const x of mid) { dry = tie(x) ? 0 : dry + 1; gap = Math.max(gap, dry); }   // 连着三句跟广告不沾边：那句转折话是正片自己的
      if (gap < 3 && k >= (habit ? 1 : 2) && k >= mid.length * 0.4 && mid.filter(main).length <= mid.length * 0.25 && old.length >= 4 && old.filter(tie).length <= old.length * 0.12) return at;
    }
    return a;
  };

  const med = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
  const ADDM = /接广|广子|恰饭|恰了|金主|广告|商单|软广|硬广|推广|甲方|赞助|猝不及防|防不胜防|来钱了|让他恰|让他接/, LAND = /空降成功|安全(着陆|落地|降落)|感谢.{0,8}(空降|指路|指挥|大佬|义父)|跳伞成功|空降(部队|完成|到达|抵达)|到站|广告结束|恰完了/;

  // subs [[起,止,字]]，dms [[时刻,字,谁]]，heat {step,ev}，points [{from,to,content}]，hints 是 learn.js 学来的：只加减分，够不够跳还得有别的证据
  // B 站偶尔塞来别的视频的字幕：倒着的、超出片长的行先扔掉，不然会算出倒着的、出了片尾的段
  const inside = (dur, subs, dms) => [subs.filter(([a, b]) => a >= 0 && b >= a && a < dur), dms.filter(([t]) => t >= 0 && t <= dur + 1)];
  const detect = ({ dur, subs = [], dms = [], heat = null, points = [], hints = null }) => {
    if (!(dur > 90)) return []; [subs, dms] = inside(dur, subs, dms); const kn = knows(hints?.words), up = hints?.up || null, bar = up?.strict ? 3 : 0, usual = (a) => (up?.n >= 2 && Math.abs(a / dur - up.pos) < 0.06 ? 1 : 0); const MAX = Math.min(300, dur * 0.4), out = [];
    // 热度：那段低、一过去就冒尖，说明大家都在跳
    const warm = (a, b) => { const e = heat?.ev, s = heat?.step; if (!e?.length || !s || b - a < s) return 0; const at = (x, y) => { const v = e.slice(Math.max(0, Math.round(x / s)), Math.max(1, Math.round(y / s))); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : NaN; }; const inn = at(a + s / 2, b - s / 2), aft = at(b, b + 2 * s), bef = at(a - 3 * s, a); return aft > inn * 1.35 && bef > inn * 1.05 ? 2 : aft > inn * 1.2 ? 1 : 0; };
    // 整个章节名就是「广告」「恰饭时间」才算；「为什么不接广告」「商务谈判技巧」是正片
    for (const p of points) if (/^[\s\p{P}\p{S}]*(广告|恰饭|赞助|推广|商务|金主)(时间|环节|部分|插播|合作|位)?[\s\p{P}\p{S}]*$/u.test(p.content || '') && p.from >= 0 && p.from < dur && p.to > p.from && p.to - p.from <= MAX) out.push({ a: p.from, b: p.to, auto: true, ad: true, why: '章节' });

    // 弹幕报时间：落点相近的归一堆，看几个人说
    const hs = []; for (const [t, text, who] of dms) { const h = hint(text, t); if (h && h.T - t >= 3 && h.T - t <= MAX && h.T <= dur + 1) hs.push({ t, who, ...h }); }
    hs.sort((x, y) => x.T - y.T); const groups = []; for (const h of hs) { const g = groups.at(-1); if (g && h.T - g.at(-1).T <= 5) g.push(h); else groups.push([h]); }
    // 喊「广告」的弹幕：至少两个人，且占那一段弹幕的百分之二以上，才算证据
    const adn = (a, b) => { const xs = dms.filter(([t]) => t >= a && t <= b), ks = xs.filter((y) => ADDM.test(y[1])), k = new Set(ks.map((y) => y[2] || y[0])).size; return k >= 2 && ks.length >= xs.length * 0.02 ? k : 0; };
    // 一片人喊「恭喜接广」「让他恰」：八个人以上、占那一段弹幕近一成。光喊不够（也有人喊着玩），得和口播里的牌子、优惠对上
    const YELL = /恭喜接广|让[他她]恰|接广了|接到广|终于接广/, yell = (a, b) => { const xs = dms.filter(([t]) => t >= a && t <= b), who = new Set(xs.filter((y) => YELL.test(y[1])).map((y) => y[2] || y[0])); return who.size >= 8 && who.size >= xs.length * 0.08 ? who.size : 0; };
    const cl = clusters(subs, hints?.words), cover = (x, a, b) => Math.min(x.b, b) - Math.max(x.a, a) > Math.min(8, (x.b - x.a) / 2);
    for (const g of groups) {
      let T = med(g.map((h) => h.T)); const who = new Set(g.map((h) => h.who || h.t)), n = who.size, keyed = g.some((h) => h.key); let a = Math.min(...g.map((h) => h.t)); if (T - a < 8) continue; const near = med(g.map((h) => h.t)); if (near - a > 40) a = Math.min(...g.filter((h) => near - h.t <= 40).map((h) => h.t));   // 有人提前很久就剧透落点，不能从那儿开始跳
      const land = dms.some(([t, x, w]) => t >= T - 3 && t <= T + 15 && LAND.test(x) && !who.has(w)), sub = cl.find((x) => x.score >= 4 && cover(x, a, T));
      if (sub) {   // 和口播对一对：大家反应过来才报时间，广告词开始得更早；有人提前预警的、报的是「直达结论」的，以口播为准；三个人以上都这么说、口播又含糊的，听人的
        const [w, z] = widen(subs, sub.a, sub.b, 60), few = n < 3; if (T > z + 20 && z - w >= 15 && (few || sub.score >= 8)) T = z; if (T - w <= MAX && (w < a || (few && w > a + 8))) a = w + 1;
      }
      const ad = adn(a - 6, T), score = (n >= 2 ? 4 : 0) + Math.min(3, n) + (keyed ? 1 : -1) + Math.min(5, ad) + (land ? 3 : 0) + (sub ? (sub.score >= 8 ? 5 : 3) : 0) + warm(a, T);
      if (score >= 3 && (ad || sub || (n >= 2 && keyed))) out.push({ a: Math.max(0, a - 1), b: T, auto: score >= 7 + bar && a > 5 && (!!sub || (keyed ? ad >= 1 : ad >= 4)) && (n >= 2 || land || !!sub), why: `弹幕${n}人` + (ad ? ` 广告弹幕${ad}` : '') + (sub ? ' 字幕' : '') + (land ? ' 有人落地' : ''), score, dm: n, ad: !!(ad || sub) });
    }
    // 学来的牌子：这一段里至少两句、别处一句没有才算
    const seen = (a, b) => { const xs = subs.filter((s) => kn(s[2])); return xs.filter(([x, y]) => y > a && x < b).length >= 2 && xs.every(([x, y]) => y > a - 30 && x < b + 30); };
    // 字幕：一长段反复讲同一样货，里头有「叫你去买」或「谢金主」，再加优惠、牌子、卖点
    for (const x of cl) {
      const s = x.sum, loud = yell(x.a - 15, x.b), ask = (s.cta || 0) + (s.sponsor || 0) + (s.go || 0) || loud; if (x.b - x.a > MAX || !ask || x.kinds.length < (s.sponsor || loud ? 2 : 3) || out.some((o) => cover(o, x.a, x.b))) continue;
      let [a, b, talky] = widen(subs, x.a, x.b, 120); if (b - a > MAX) { a = Math.max(a, x.a - 10); b = Math.min(b, x.b + 5); }
      if (b - a < 15 || b - a > MAX) continue; const w = weigh(subs, a, b); s.cta = w.cta; s.offer = w.offer; s.sponsor = w.sponsor;
      const ds = dms.filter(([t, y]) => t >= a - 25 && t <= b && ADDM.test(y)), score = Math.max(x.score, tally(w) - x.talk * 3) + Math.min(4, ds.length) + warm(a, b) + usual(a), hard = (s.cta ? 1 : 0) + (s.offer ? 1 : 0) + (s.sponsor ? 1 : 0);
      if (score < 6 || (talky >= 0.12 && !w.sponsor && ds.length < 3 && !(w.cta && w.offer))) continue;   // 整期都在聊产品的（评测、开箱）：没有谢金主、没人喊广告、没有领券链接，就不是插播
      const pre = new Map(); for (const [t, , w] of ds) if (t < a && !pre.has(w || t)) pre.set(w || t, t); if (pre.size >= 3) a = Math.max(0, a - 20, [...pre.values()].sort((p, q) => p - q)[1] - 2);   // 三个人以上在第一句广告词之前就喊「接广了」：从第二个人那儿算起
      out.push({ a, b: Math.min(dur, b + 0.3), auto: score >= 9 + bar && b - a >= 20 && (seen(a, b) && hard >= 1 || !!w.sponsor && hard >= 2 || !!w.sponsor && !!w.brand && !!w.pitch || !!w.cta && !!w.offer || ds.length >= 3 && hard >= 1 || loud && !!(w.offer || w.brand)) && (talky < 0.12 || !!w.sponsor || ds.length >= 3), why: '字幕 ' + x.kinds.join('+') + (ds.length ? ` 广告弹幕${ds.length}` : ''), score, sub: true });
    }
    // 这一段是谁家的（AI 没写牌子时才靠它）。宁可不说，不能说错：得说过三遍以上；有「感谢某某赞助」的，只认那句里的
    // 没有的，只认名字不会有歧义的那几家，还得在叫你下单那几句旁边、没有第二家。美团、得物是去哪儿买，外星人、水滴是普通词，戴森、剪映多半是拿来比的
    const named = (a, b) => {
      const xs = subs.filter(([x, y]) => y > a && x < b).map((x) => x[2]), pay = xs.filter((t) => THANK.test(t)), count = (ts) => { const n = new Map(); for (const t of ts) for (const m of t.matchAll(NAME)) { const l = t.slice(0, m.index), r = t.slice(m.index + m[0].length); if (!pay.length && SHOP.test(m[0]) || /[上去在到开]$/.test(l) && /^.{0,4}搜/.test(r) || /(比|像|跟|和|不输|媲美|平替|对标|替代|吊打)$/.test(l) || /^的?(平替|同款|替代|级)/.test(r)) continue; const k = m[0].toLowerCase(), o = n.get(k) || { m: m[0], c: 0 }; o.c++; n.set(k, o); } return n; };
      const key = count(pay.length ? pay : xs.filter((_, i) => xs.slice(Math.max(0, i - 2), i + 3).some((t) => BUY.some((re) => re.test(t))))), [k] = key.keys(), o = key.size === 1 && count(xs).get(k); return o?.c >= 3 && (pay.length || SURE.test(k)) ? { who: o.m } : {};
    };
    // 收拾：重叠的并掉；加起来超过四成的是整期商单，自动跳会把正片跳没，只留按钮
    out.sort((x, y) => x.a - y.a); const r = []; for (const o of out) { const p = r.at(-1); if (p && o.a < p.b + 35 && o.a >= p.b + 2 && p.sub && o.sub && p.auto === o.auto && o.b - p.a <= MAX) { p.b = o.b; p.score = Math.max(p.score, o.score); } else if (p && o.a < p.b + 2) { const k = p.auto === o.auto ? ((o.dm || 0) > (p.dm || 0) ? o : p) : p.auto ? p : o; Object.assign(p, { a: Math.min(k.a, p.auto === o.auto ? p.a : k.a), b: k.b, auto: k.auto, why: k.why, score: k.score, dm: k.dm, ad: p.ad || o.ad }); } else r.push({ ...o }); }
    for (let i = r.length; i--;) if (!(Math.min(r[i].b, dur) > r[i].a)) r.splice(i, 1);   // 倒着的先拿掉，不然它是负数，会把下面的合计算小
    const total = r.filter((x) => x.auto).reduce((p, x) => p + x.b - x.a, 0); if (total > dur * 0.4) r.forEach((x) => { x.auto = false; });
    const early = (x, i) => { if (!x.auto) return x.a; const l = leadOf(subs, x.a, x.b, up); return x.b - l <= MAX && l >= (r[i - 1]?.b || 0) ? l : x.a; };
    return r.map((x, i) => ({ ...named(x.a, x.b), lead: Math.round(Math.min(x.a, early(x, i)) * 10) / 10, ad: !!(x.auto || x.sub || x.ad), a: Math.round(x.a * 10) / 10, b: Math.round(Math.min(x.b, dur) * 10) / 10, auto: !!x.auto, why: x.why, score: x.score })).filter((x) => x.b > x.a);
  };

  // 你说「这里是广告」：拿手上的弱线索猜两头。猜不出就 null，绝不硬猜
  const guess = ({ dur, subs = [], dms = [], hints = null }, t) => {
    [subs, dms] = inside(dur, subs, dms); const MAX = Math.min(300, dur * 0.4), hs = []; for (const [x, text, who] of dms) { const h = x > t - 60 && x < t + 15 && hint(text, x); if (h && h.key && h.T > t + 3 && h.T - t <= MAX && h.T <= dur) hs.push({ x, who, T: h.T }); }
    const T = hs.length ? med(hs.map((h) => h.T)) : 0, c = clusters(subs, hints?.words).filter((x) => x.score >= 3 && x.kinds.length >= 2 && !x.talk && t > x.a - 20 && t < x.b + 5).sort((p, q) => q.score - p.score)[0];
    let g = null; if (c) { const [a, b] = widen(subs, c.a, c.b, 90); if (b - a >= 8 && b - a <= MAX && t < b - 1) g = { a: Math.min(a, t), b }; }
    if (T && !g) g = { a: Math.min(t, ...hs.map((h) => h.x)), b: T }; else if (T && Math.abs(T - g.b) <= 20) g.b = T;   // 两样差不多：听弹幕的；差得远：听口播的
    return g && g.b - g.a <= MAX ? { a: g.a, b: Math.min(g.b, dur), lead: leadOf(subs, g.a, g.b, hints?.up) } : null;
  };
  const plain = (t) => FUNC.test(t) || COMMON.test(t) || PROD.test(t) || /朋友|产品|视频|东西|问题|价格|活动|品牌|官方|喜欢|评论|链接|生活|今天|每天|开始/.test(t) || CUES.some(([k, , , re]) => k !== 'brand' && re.test(t));   // 哪个广告里都有的词，学了没用

  // ---- 取数据 ----
  const vi = (b, i) => { let r = 0, s = 1; for (let n = 0; n < 10 && i < b.length; n++) { const x = b[i++]; r += (x & 127) * s; s *= 128; if (x < 128) return [r, i]; } throw Error('坏包'); };   // 截断的、不是弹幕格式的：立刻停，不能在用户页面里打转
  const each = (b, fn) => { let i = 0; while (i < b.length) { let k, v; [k, i] = vi(b, i); const w = k & 7; if (w === 0) [v, i] = vi(b, i); else if (w === 2) { let l; [l, i] = vi(b, i); v = b.subarray(i, i + l); i += l; } else if (w === 5) i += 4; else if (w === 1) i += 8; else return; fn(k >>> 3, v); } };
  const parseDm = (buf) => { const out = [], td = new TextDecoder(); try { each(new Uint8Array(buf), (f, v) => { if (f !== 1 || !v?.subarray) return; let t = 0, c = '', w = ''; each(v, (g, x) => { if (g === 2) t = x / 1000; else if (g === 7) c = td.decode(x); else if (g === 6) w = td.decode(x); }); if (c) out.push([t, c, w]); }); } catch {} return out; };

  const md5 = (str) => { const s = unescape(encodeURIComponent(str)), n = s.length, w = new Int32Array((((n + 8) >> 6) + 1) * 16); for (let i = 0; i < n; i++) w[i >> 2] |= s.charCodeAt(i) << (i % 4 * 8); w[n >> 2] |= 0x80 << (n % 4 * 8); w[w.length - 2] = n * 8;
    const R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0); let a = 0x67452301, b = 0xefcdab89 | 0, c = 0x98badcfe | 0, d = 0x10325476;
    for (let o = 0; o < w.length; o += 16) { let A = a, B = b, C = c, D = d; for (let i = 0; i < 64; i++) { const q = i >> 4, f = q === 0 ? (B & C) | (~B & D) : q === 1 ? (D & B) | (~D & C) : q === 2 ? B ^ C ^ D : C ^ (B | ~D), g = q === 0 ? i : q === 1 ? (5 * i + 1) % 16 : q === 2 ? (3 * i + 5) % 16 : (7 * i) % 16, t = (A + f + K[i] + w[o + g]) | 0, r = R[q * 4 + i % 4]; A = D; D = C; C = B; B = (B + ((t << r) | (t >>> (32 - r)))) | 0; } a = (a + A) | 0; b = (b + B) | 0; c = (c + C) | 0; d = (d + D) | 0; }
    return [a, b, c, d].map((x) => Array.from({ length: 4 }, (_, i) => ((x >>> (i * 8)) & 255).toString(16).padStart(2, '0')).join('')).join(''); };
  const MIX = [46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13];
  const sign = (o, img, sub, now = Math.floor(Date.now() / 1000)) => { const k = img + sub, key = MIX.map((i) => k[i]).join(''), q = Object.entries({ ...o, wts: now }).sort(([a], [b]) => (a < b ? -1 : 1)).map(([a, v]) => a + '=' + encodeURIComponent(String(v).replace(/[!'()*]/g, ''))).join('&'); return q + '&w_rid=' + md5(q + key); };

  // 这个视频的字幕地址。B 站每五次大约有一次塞来别的视频的（12-30 真站量过）：AI 字幕的地址里有稿件号，对不上、或者列了一条却没给地址，就再问，最多四次；一条都没列就是没有
  const findSub = async (ask, aid, cid, rest) => {
    for (let i = 0; ; i++) {
      const d = await ask(), all = (d?.subtitle?.subtitles || []).filter((x) => /zh/i.test(x.lan)), zh = all.filter((x) => x.subtitle_url), s = zh.find((x) => !/^ai/.test(x.lan)) || zh[0], url = s ? 'https:' + s.subtitle_url.replace(/^https?:/, '') : '';
      if (!all.length) return { d, url }; if (/^https:\/\/[\w.-]+\.(hdslb|bilibili)\.com\//.test(url) && (!/ai_subtitle/.test(url) || url.includes('' + aid + cid))) return { d, url }; if (i >= 3) return { d, url: '' }; await rest();
    }
  };

  // 一样一样取，取到就先认一遍；被 B 站限流就歇 10 分钟。w：{ id, aid, cid, dur }，got(段落) 可能叫两次
  const COOL = 'bq-ads-cool', cooling = () => { try { return +sessionStorage.getItem(COOL) > Date.now(); } catch { return false; } }, cool = () => { try { sessionStorage.setItem(COOL, Date.now() + 6e5); } catch {} };
  const load = async (w, signal, got) => {
    if (cooling()) return; const get = (u) => fetch(u, { credentials: 'include', signal }), J = async (u) => { const r = await get(u); if (r.status === 412) { cool(); throw Error('限流'); } const j = await r.json(); if ([-352, -412, -799].includes(j.code)) { cool(); throw Error('限流'); } return j; }, soft = (p) => p.catch((e) => { if (signal.aborted || cooling()) throw e; return null; });   // 少一样还能认；被限流了就整个停手
    const name = (u) => (u || '').split('/').pop().split('.')[0], ls = (k) => { try { return localStorage.getItem(k); } catch { return ''; } };
    let img = name(ls('wbi_img_url')), sub = name(ls('wbi_sub_url')); if (!(img && sub)) { const n = await soft(J('https://api.bilibili.com/x/web-interface/nav')); img = name(n?.data?.wbi_img?.img_url); sub = name(n?.data?.wbi_img?.sub_url); }
    const d = { dur: w.dur, subs: [], dms: [], heat: null, points: [], hints: w.hints || null };
    const { d: j, url } = img && sub ? await findSub(async () => (await soft(J('https://api.bilibili.com/x/player/wbi/v2?' + sign({ aid: w.aid, cid: w.cid }, img, sub))))?.data, w.aid, w.cid, () => new Promise((r) => setTimeout(r, 600))) : {}; d.points = j?.view_points || [];
    if (url) { const t = await soft(fetch(url, { signal }).then((r) => r.json())); d.subs = (t?.body || []).map((x) => [+x.from, +x.to, String(x.content || '')]); }
    const h = await soft(fetch(`https://bvc.bilivideo.com/pbp/data?aid=${w.aid}&cid=${w.cid}&bvid=${w.id}&r=loader`, { signal }).then((r) => r.json())), hd = h?.modules?.[0]?.params?.data; if (hd?.step_sec) d.heat = { step: hd.step_sec, ev: hd.events?.default || [] };
    if (d.subs.length || d.points.length) got(detect(d), d);
    for (let i = 1; i <= Math.min(12, Math.ceil(w.dur / 360)); i++) { const r = await soft(get(`https://api.bilibili.com/x/v2/dm/web/seg.so?type=1&oid=${w.cid}&pid=${w.aid}&segment_index=${i}`)); if (r?.status === 412) { cool(); throw Error('限流'); } if (r?.status === 200) try { d.dms.push(...parseDm(await r.arrayBuffer())); } catch {} await new Promise((r) => setTimeout(r, 150)); }
    if (d.dms.length) { d.dms.sort((a, b) => a[0] - b[0]); got(detect(d), d); }
    return true;   // 完整取完了：可以记住
  };

  const api = { load, hint, clusters, widen, detect, guess, leadOf, plain, parseDm, md5, sign, findSub };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.BQ = Object.assign(globalThis.BQ || {}, { ads: api });
})();
