/* 親子集點 — 土島劇情（第 0 批骨架＋第一、二章，2026-12-06）
 * 依 docs/earth/EARTH_STORYBOARD_DRAFT.md（家長定稿台詞）：
 *   火島 → 土島：火箭降落過場 3 張（圖 1、2 不配字，圖 3 講合併開場第 1～7 句）
 *   第 0 格：前進基地（js/earth-base.js）＋第二章「原來這裡是土島」，完成 ⭐3 才能擲骰往前
 *   沿路短句（經過就播一次；還沒做的關卡之後的句子先不播）
 * 土島的圖不放進 SHELL：在土島時先在背景下載。
 * app.js 呼叫 CGPEarth(A) 時把共用的工具傳進來（A）。 */
(function () {
  'use strict';

  window.CGPEarth = function (A) {
    var store = A.store, toast = A.toast, GAME = A.GAME, sleep = A.sleep, talkSeq = A.talkSeq, render = A.render, h = A.h;
    var LAND = ['images/earth/land/land1.webp', 'images/earth/land/land2.webp', 'images/earth/land/land3.webp'];
    var NINI = 'images/earth/npc/nini_', IGNI = 'images/fire/npc/igni_calm2.webp';
    var BASE_ART = ['habitat', 'habitat_folded', 'solar', 'solar_folded', 'battery', 'antenna', 'water', 'food', 'cargo', 'ground', 'ground_night'].map(function (n) { return 'images/earth/base/base_' + n + '.webp'; })
      .concat(['peek', 'confused', 'happy', 'nervous', 'distracted'].map(function (k) { return NINI + k + '.webp'; }))
      .concat(['images/fire/npc/igni_shock2.webp', 'images/fire/npc/igni_freeze2.webp', 'images/fire/npc/igni_annoyed.webp', 'images/fire/npc/igni_sorry2.webp', IGNI]);
    // 2026-12-07 家長：萊莫土島版（超市店員圍裙；家長 ChatGPT 圖，只去除與外框相連的白底）
    var LEMO_IMG = function (k) { return 'images/earth/npc/lemo_' + k + '.webp'; };
    function line(w, text, extra) { return Object.assign({}, w, { text: text }, extra || {}); }
    var WHO = {
      igni: function () { return { who: '伊格尼', img: IGNI }; },
      nini: function (k) { return { who: '尼尼', img: NINI + (k || 'happy') + '.webp' }; },
      lemo: function (k) { return { who: '萊莫', img: LEMO_IMG(k || 'wave') }; },   // box 抱貨物箱／wave 揮手／surprised 驚訝／list 看清單
      me: function (child) { return { who: child.name, img: A.kidImg(child), me: true }; },
      narr: function () { return { who: '', img: '' }; }
    };
    function noStory() { return !!window.__cgpNoStory; }

    /** 土島的圖提前下載：第 0 格附近先下載降落過場、前進基地、尼尼（每張都很小） */
    var preloaded = false;
    var finaleLoaded = false, teaLoaded = false, tripLoaded = false, caravanLoaded = false, lemoLoaded = false, marketLoaded = false, academyLoaded = false, kitchenLoaded = false, restoLoaded = false;
    function earthPreload(board, player) {
      if (!board || board.id !== 'earth') return;
      if (!lemoLoaded && player.pos >= 30) { lemoLoaded = true; A.preloadImages(['box', 'wave', 'surprised', 'list', 'confused', 'awkward'].map(LEMO_IMG), 20000); }   // 第 45 格萊莫（不放 SHELL）
      if (!preloaded && player.pos <= 15) { preloaded = true; A.preloadImages(LAND.concat(BASE_ART), 20000); }
      if (!academyLoaded && player.pos >= 5 && player.pos <= 22 && A.ACADEMY && A.ACADEMY.assets) { academyLoaded = true; A.preloadImages(A.ACADEMY.assets(), 20000); }   // 2026-12-08 第 20 格訓練一正式圖（不放 SHELL）
      if (!marketLoaded && player.pos >= 40 && player.pos <= 66 && A.MARKET) { marketLoaded = true; A.preloadImages(A.MARKET.assets(), 20000); }   // 2026-12-08 第 50、55 格超市（不放 SHELL）
      if (!kitchenLoaded && player.pos >= 66 && player.pos <= 79 && A.KITCHEN) { kitchenLoaded = true; A.preloadImages(A.KITCHEN.assets(), 20000); }   // 2026-12-09 第 78 格料理教室（不放 SHELL）
      if (!tripLoaded && player.pos >= 92 && player.pos <= 97 && A.FIRE && A.FIRE.tripAssets) { tripLoaded = true; A.preloadImages(A.FIRE.tripAssets().concat(A.FIRE.trip2Assets ? A.FIRE.trip2Assets() : [], ['hope', 'smile'].map(function (k) { return 'images/earth/npc/xiaoli_' + k + '.webp'; }), A.BOOK ? A.BOOK.assets() : []), 20000); }   // 2026-12-12 第 97 格四島之旅（火島的圖、2026-12-13 尋寶書的頁，不放 SHELL）
      if (!finaleLoaded && player.pos >= 97 && A.FINALE) { finaleLoaded = true; A.preloadImages(A.FINALE.assets(), 20000); }   // 2026-12-15 第 100 格正式開幕（不放 SHELL）
      if (!teaLoaded && player.pos === 97 && A.TEA && player.earth && player.earth.book && player.earth.book.page >= 4) { teaLoaded = true; A.preloadImages(A.TEA.assets().concat(A.FIRE && A.FIRE.trip5Assets ? A.FIRE.trip5Assets() : []), 20000); }   // 2026-12-14 第 5 天做珍珠奶茶（不放 SHELL）
      if (!restoLoaded && player.pos >= 85 && player.pos <= 96 && A.RESTO) { restoLoaded = true; A.preloadImages(A.RESTO.assets(), 20000); }   // 2026-12-11 第 95 格餐廳（不放 SHELL）
      if (!caravanLoaded) { caravanLoaded = true; A.preloadImages(['images/earth/caravan.webp'], 20000); }   // 2026-12-07 機會卡駱駝商隊（不放 SHELL）
    }
    /** 火島 → 土島前先下載降落過場（火島第 94 格以後、土島開放時呼叫） */
    function landingAssets() { return LAND.slice(); }

    // ---------- 火箭降落過場（2026-12-06 家長定案：圖 1、2 不配字各約 2 秒，圖 3 停住講第 1～7 句） ----------
    var CSS = [
      '#earth-land{position:fixed;inset:0;z-index:58;background:#1d1230;overflow:hidden}',
      // 過場圖是橫的（4:3）：直式手機上整張放在上半部（不裁切），後面墊一張模糊放大的同一張圖，下方留給對話框
      '#earth-land .el-f{position:absolute;inset:0;opacity:0;transition:opacity .9s ease,transform 2.6s ease-out;transform:scale(1.08)}',
      '#earth-land .el-f::before{content:"";position:absolute;inset:-20px;background:inherit;background-size:cover;background-position:center;filter:blur(18px) brightness(.7)}',
      '#earth-land .el-f::after{content:"";position:absolute;left:0;right:0;top:max(calc(env(safe-area-inset-top,0px) + 56px),calc(38% - 37.5vw));height:min(75vw,62dvh);background:inherit;background-size:contain;background-position:center;background-repeat:no-repeat}',
      '@media (min-aspect-ratio:1/1){#earth-land .el-f::after{inset:0;height:auto;background-size:cover}}',
      '#earth-land .el-f.on{opacity:1;transform:scale(1)}',
      '#earth-land.still .el-f{transition:opacity .3s}',
      '#earth-land .el-skip{position:absolute;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:2;border:0;border-radius:16px;padding:6px 14px;background:#0008;color:#fff;font:inherit;font-weight:700}',
      '#earth-land.shake .el-f.on{animation:elShake .5s linear 2}',
      '@keyframes elShake{0%,100%{translate:0 0}25%{translate:-4px 2px}50%{translate:3px -2px}75%{translate:-2px -3px}}',
      '.earth-base-mark{position:absolute;transform:translate(-50%,-100%);pointer-events:none}',
      '.earth-base-mark img{position:absolute;object-fit:contain;filter:drop-shadow(0 4px 4px #0004)}',
      // 2026-12-10 拆天的關卡：每天開頭、結尾的卡片
      '#earth-day{position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;padding:20px;background:#2a1a10cc}',
      '#earth-day .ed-card{width:min(100%,340px);padding:22px 18px 18px;border-radius:20px;background:#fff8ec;color:#4a2d1c;text-align:center;box-shadow:0 10px 30px #0006;animation:edPop .35s ease-out}',
      '#earth-day h2{margin:0 0 10px;font-size:20px}#earth-day p{margin:0 0 8px}#earth-day .btn{margin-top:8px;min-width:140px}',
      '@keyframes edPop{0%{transform:scale(.8);opacity:0}100%{transform:none;opacity:1}}'
    ].join('\n');
    function style() {
      if (document.getElementById('earth-css')) return;
      var s = document.createElement('style'); s.id = 'earth-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    /** 降落過場＋合併開場第 1～7 句（看過一次就記住，之後直接進前進基地） */
    async function landing(child) {
      style();
      var fast = window.__cgpFastEnding ? 0.05 : 1;
      var el = document.createElement('div');
      el.id = 'earth-land'; el.className = A.reduceMotion ? 'still' : ''; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '火箭降落');
      el.innerHTML = LAND.map(function (u, i) { return '<i class="el-f" data-f="' + i + '" style="background:url(' + u + ') center/cover no-repeat"></i>'; }).join('') +
        '<button type="button" class="el-skip" data-skip>略過 ›</button>';
      document.body.appendChild(el); document.body.classList.add('pawn-acting');
      var skip = false;
      el.querySelector('[data-skip]').onclick = function () { skip = true; };
      var frames = el.querySelectorAll('.el-f');
      async function wait(ms) { for (var t = 0; t < ms && !skip; t += 100) await sleep(100); }
      try {
        await Promise.race([A.preloadImages(LAND, 4000), sleep(4000)]);
        frames[0].classList.add('on'); await wait(2200 * fast);
        frames[0].classList.remove('on'); frames[1].classList.add('on');
        if (!A.reduceMotion && !skip) { el.classList.add('shake'); }
        await wait(2200 * fast);
        el.classList.remove('shake'); frames[1].classList.remove('on'); frames[2].classList.add('on');
        el.querySelector('[data-skip]').remove();
        await sleep(A.reduceMotion ? 200 : 900 * fast);
        var me = WHO.me(child), ig = WHO.igni();
        await talkSeq([
          line(ig, '降落成功！我們終於抵達火星了！'),
          line(ig, '紅色的土、紅色的石頭……這裡一定是火星！'),
          line(me, '哇，地上的沙子真的是紅色的耶！'),
          line(me, '咦？那塊石頭旁邊，好像長了一株小草？'),
          line(ig, '火星植物！太厲害了，快記下來！'),
          line(WHO.narr(), '（伊格尼翻開科學觀察筆記本，畫得飛快）'),
          line(ig, '我們是第一個來到火星的人！')
        ]);
      } finally { el.remove(); document.body.classList.remove('pawn-acting'); }
      if (!child.preview) store.setEarthFlag(child.id, 'intro', true);
    }

    /**
     * 第 0 格（gate）：降落過場 → 前進基地 → 第二章 → 完成 ⭐3。
     * 中途離開：降落看過就不再播；基地蓋好了（earth.base）就只演第二章。
     */
    async function earthWelcome(child) {
      var p = store.getPlayer(child.id);
      if (p.island !== 'earth' || noStory() || store.waterTaskHere(child.id) !== 'earthBase') return;
      if (!p.earth.intro) await landing(child);
      p = store.getPlayer(child.id);
      var r = await A.EBASE.play(child, p.earth.base ? { chapter2Only: true } : { onBase: function () { store.setEarthFlag(child.id, 'base', true); } });
      if (!r || !r.done) return;
      if (store.finishEarthBase(child.id)) toast('⭐ 完成任務「' + GAME.STORIES.earthBase.name + '」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      render();
      if (A.announceAchievements) A.announceAchievements(child.id);
    }
    /**
     * 2026-12-16 五島全通第 3 批 3c：逐格重玩（docs/REPLAY_PLAN.md）。child 是 { preview: true, replay: true } 的複本：
     * 用試玩版的跑法（不寫存檔、不給第一次的星星和物品）；多天的任務一次演完。回傳 true＝演完（給重玩獎勵），false＝中途離開。
     */
    async function replay(child, group) {
      style();
      var p = store.getPlayer(child.id), r;
      var art = { boardArt: p.boardArt, boardChars: store.boardChars(child.id) };   // 小板板照存檔的樣子顯示（重玩不改）
      if (group === 'earthBase') { await landing(child); r = await A.EBASE.play(child, {}); return !!(r && r.done); }
      if (group === 'lemoMeet') return lemoMeet(child);
      if (/^flight[123]$/.test(group)) {
        if (!A.ACADEMY) return false;
        r = group === 'flight1' ? await A.ACADEMY.maintenance(child) : group === 'flight2' ? await A.ACADEMY.focusFlight(child) : await A.ACADEMY.finalFlight(child);
        if (group === 'flight3' && r && r.flight && store.recordFlightFocus(child.id, r.flight) && A.announceAchievements) A.announceAchievements(child.id);   // 2026-12-20 逐格重玩訓練三也算專注飛行（重玩是預覽模式，這個另外記）
        return !!(r && r.done);
      }
      if (group === 'market50' || group === 'market55' || group === 'list65' || group === 'market65') {
        if (!A.MARKET) return false;
        if (A.preloadImages) await Promise.race([A.preloadImages(A.MARKET.assets(), 6000), sleep(6000)]);
        r = await A.MARKET.play(child, Object.assign({ part: group === 'market50' ? '50' : group === 'market55' ? '55' : group === 'market65' ? '65b' : '65', replay: true, exit: true }, art));
        return !!(r && r.done);
      }
      if (group === 'cookPrep') {
        if (!A.KITCHEN) return false;
        if (A.preloadImages) await Promise.race([A.preloadImages(A.KITCHEN.assets(), 6000), sleep(6000)]);
        r = await A.KITCHEN.play(child, { cook: null, exit: true, until: 0 });
        return !!(r && r.done);
      }
      if (group === 'resto1') {
        if (!A.RESTO) return false;
        if (A.preloadImages) await Promise.race([A.preloadImages(A.RESTO.assets(), 6000), sleep(6000)]);
        r = await A.RESTO.play(child, { day: 1, resto: { done: 0, t: 0 }, to: 3, deco: p.restoDeco.on, exit: true });
        return !!(r && r.done);
      }
      if (group === 'trip1') return false;   // 第 97 格改成選一頁重做（replayPage）
      if (group === 'opening') {
        if (!A.FINALE) return false;
        var skip = await talkSeq([line(WHO.nini('happy'), '綠洲餐廳又要開幕囉！要再看一次開幕典禮嗎？', { choices: [{ label: '再看一次', val: 'watch', primary: true }, { label: '⏩ 直接排大合照', val: 'skip' }] })]) === 'skip';
        await A.FINALE.play(child, { skip: skip, saved: p.earth.photo });
        return true;
      }
      return false;
    }
    /** 2026-12-16 第 97 格選一頁重做（COIN_ECONOMY_PLAN 第七節）：只走那一頁（試玩的書：骰子不限次數、不撿島嶼幣）；回傳 true＝走完 */
    async function replayPage(child, page) {
      style();
      if (!A.BOOK) return false;
      return !!(await A.BOOK.open(child, { page: page, only: true }));
    }
    /** 土島任務入口（runStory 遇到土島時改走這裡） */
    async function earthTask(child, id) {
      if (id === 'earthBase') return earthWelcome(child);
      if (id === 'lemoMeet') return lemoMeet(child);
      if (/^flight[123]$/.test(id)) return academy(child, id);
      if (id === 'market50' || id === 'market55') return market(child, id);
      if (id === 'list65' || id === 'market65') return shopList(child, id);   // 2026-12-19 拆開：第 59 格陸龜奶奶、第 65 格清單＋採買，各自一格（沒有天數卡片）
      if (id === 'cookPrep' || id === 'cookClass' || /^resto[123]$/.test(id)) return splitDays(child, id);
      if (/^trip[1-5]$/.test(id)) return tripDay(child, id);
      if (id === 'opening') return opening(child);
    }
    /**
     * 2026-12-15 第 100 格：綠洲餐廳正式開幕（js/finale.js；docs/earth/EARTH_FINALE_STORYBOARD.md）。
     * 走到就演，演完才通關（finishEarthOpening：⭐3、通關獎勵、成就）；中途不能離開（全部自動演完）。
     * 第二次以上（任務重置後再走到、看過開幕）：可以略過對話，直接拍大合照。
     */
    async function opening(child) {
      if (!A.FINALE || store.waterTaskHere(child.id) !== 'opening') return;
      var seen = !!store.getPlayer(child.id).earth.opened, skip = false;
      if (seen) skip = await talkSeq([line(WHO.nini('happy'), '綠洲餐廳又要開幕囉！要再看一次開幕典禮嗎？', { choices: [{ label: '⏩ 直接排大合照', val: 'skip', primary: true }, { label: '再看一次', val: 'watch' }] })]) === 'skip';
      var photo = await A.FINALE.play(child, { skip: skip, saved: store.getPlayer(child.id).earth.photo });
      var ev = store.finishEarthOpening(child.id, photo);
      toast('⭐ 完成任務「' + GAME.STORIES.opening.name + '」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      await A.FINALE.clearCard(child, ev, photo);
    }
    /** 家長試玩 #finale-test（不存檔）：從頭演，或直接拍大合照 */
    async function finaleTest() {
      if (!A.FINALE) return;
      var kid = { id: 'preview', preview: true, name: '小朋友', avatar: GAME.CHARACTERS[0].id };
      var v = await talkSeq([line(WHO.nini('happy'), '綠洲餐廳正式開幕試玩（不會存檔）：要從哪裡開始？', { choices: [{ label: '從頭看（10 鏡）', val: 'all', primary: true }, { label: '直接排大合照', val: 'photo' }] })]);
      var photo = await A.FINALE.play(kid, { skip: v === 'photo' });
      await A.FINALE.clearCard(kid, { clear: { first: true, next: '金島', island: 'earth' } }, photo);
    }

    /** 完成一關：⭐3、學員證、成就（中途離開不算，下次走到或點 NPC 再來） */
    function earthDone(child, id, opt) {
      var r = store.finishEarthStory(child.id, id, opt);   // 第 97 格四島之旅的開幕食材（r.food）在 tripDay 的完成卡片顯示
      if (r.first) toast('⭐ 完成任務「' + GAME.STORIES[id].name + '」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      if (r.pass) setTimeout(function () { toast('🪪 飛行學員證放進背包了！', 'pos'); }, 1600);
      if (r.diary) setTimeout(function () { toast('📋 萊莫的小板板放進背包了！', 'pos'); }, 1600);
      if (r.board2) setTimeout(function () { toast('📋 萊莫的小板板（二）放進背包了！', 'pos'); }, 1600);   // 拆天的第 1 天完成卡片在 splitDays 顯示
      render();
      if (A.announceAchievements) A.announceAchievements(child.id);
      return r;
    }
    /**
     * 第 20、30、40 格：飛行學院三項訓練（2026-12-07 第 1 批，玩法在 js/academy.js，和 #academy-test 同一套）。
     * 走到就停；中途離開不算完成；手機不支援 3D 時直接演結尾、照給星（家長 12-05 決定）。
     */
    async function academy(child, id) {
      if (store.waterTaskHere(child.id) !== id || !A.ACADEMY) return;
      var r = id === 'flight1' ? await A.ACADEMY.maintenance(child) : id === 'flight2' ? await A.ACADEMY.focusFlight(child) : await A.ACADEMY.finalFlight(child);
      if (!r || !r.done) { toast('下次走到這裡（或點教官）可以再試一次！'); return; }
      if (id === 'flight3' && r.flight) store.recordFlightFocus(child.id, r.flight);   // 2026-12-20 專注飛行成就（earthDone 會跳成就）
      earthDone(child, id);
    }
    /**
     * 第 50、55 格：萊莫的超市（2026-12-08 第 2 批，玩法在 js/market.js，和 #market-test 同一套）。
     * 走到就停；右上角可以離開，中途離開不算完成。第 50 格的找東西紀錄存起來，第 55 格再找一次時並排比較。
     */
    async function market(child, id) {
      if (store.waterTaskHere(child.id) !== id || !A.MARKET) return;
      var m = store.getPlayer(child.id).earth.market || {};
      var r = await A.MARKET.play(child, { part: id === 'market50' ? '50' : '55', findLog: id === 'market55' ? (m.find1 || null) : null, exit: true, boardArt: store.getPlayer(child.id).boardArt, boardChars: store.boardChars(child.id), onArt: function (n, art) { store.setBoardArt(child.id, n, art); } });
      if (!r || !r.done) { toast('下次走到這裡（或點萊莫）可以再試一次！'); return; }
      earthDone(child, id, { find: id === 'market50' ? r.findLog : r.findLog2 });
    }
    /**
     * 2026-12-10 家長：長關卡拆天（docs/earth/EARTH_LONG_LEVELS.md，照火島第 80 格三天篇）。
     * （第 65 格 2026-12-19 起不再拆天：陸龜奶奶移到第 59 格，見 shopList）
     * 第 78 格：第 1 天 cookPrep＝確認食材、清洗、切菜；第 2 天 cookClass＝下鍋到清潔歸位（js/kitchen.js opt.until）。
     * 每天開頭、結尾各一張卡片；每天 ⭐3；第 1 天演完當天是劇情日（不能再擲骰）。第二次以上（任務重置後）、測試孩子連著演。
     */
    var DAYS = {
      cookPrep: { kind: 'cook', day: 1, title: '🍲 小莉的料理教室・第 1 天', today: '今天：確認食材、清洗、切菜', next: '下次出發：下鍋煮蔬菜湯' },
      cookClass: { kind: 'cook', day: 2, title: '🍲 小莉的料理教室・第 2 天', today: '今天：下鍋、煮湯、盛湯、清潔歸位' },
      // 2026-12-11 第 95 格餐廳拆 3 天（docs/earth/EARTH_RESTAURANT_SPEC.md）
      resto1: { kind: 'resto', day: 1, title: '🍽️ 綠洲餐廳・第 1 天', today: '今天：開幕準備清單 1～4 項（擺桌椅、準備餐具、整理廚房、備料）', next: '下次出發：設定菜單、掛招牌' },
      resto2: { kind: 'resto', day: 2, title: '🍽️ 綠洲餐廳・第 2 天', today: '今天：開幕準備清單 5～7 項（設定菜單、掛招牌、最後檢查）', next: '下次出發：試營運' },
      resto3: { kind: 'resto', day: 3, title: '🍽️ 綠洲餐廳・第 3 天', today: '今天：試營運！尼尼和阿翔來吃蔬菜湯' }
    };
    function dayCard(html, btn) {
      return new Promise(function (res) {
        var d = document.createElement('div'); d.id = 'earth-day'; d.setAttribute('data-testid', 'earth-day-card');
        d.innerHTML = '<div class="ed-card">' + html + '<button type="button" class="btn primary" data-a="ok">' + h(btn || '出發！') + '</button></div>';
        document.body.appendChild(d);
        d.querySelector('[data-a=ok]').addEventListener('click', function () { d.remove(); res(); });
      });
    }
    async function splitDays(child, id) {
      if (!child.preview && store.fireRestToday(child.id)) { toast('今天的劇情冒險已經完成了，下次出發再繼續喔！'); return; }
      for (;;) {
        var D = DAYS[id], one = store.earthOneDay(child.id, D.kind);
        if (!one && !started(child, id)) await dayCard('<h2>' + h(D.title) + '</h2><p>' + h(D.today) + '</p>');   // 做到一半再來：不再跳開頭卡片
        var ok = D.kind === 'resto' ? await resto(child, id) : await cookClass(child, id);
        if (!ok || child.preview || store.fireRestToday(child.id)) return;
        var next = store.waterTaskHere(child.id);
        if (!next || !DAYS[next] || DAYS[next].kind !== D.kind || DAYS[next].day <= D.day) return;
        id = next;
      }
    }
    function started(child, id) {
      var e = store.getPlayer(child.id).earth, c = e.cook;
      if (id === 'cookPrep') return !!(c && c.done > 0);
      if (id === 'cookClass') return !!(c && c.done > 3);
      var rs = e.resto;
      if (id === 'resto1') return !!(rs && rs.done > 0);
      if (id === 'resto2') return !!(rs && rs.done > GAME.RESTO.DAY[0]);
      if (id === 'resto3') return !!(rs && rs.t > 0);
      return false;
    }
    function dayDone(child, id) {
      var D = DAYS[id], r = earthDone(child, id), rest = !!r.rest;
      if (r.dice) setTimeout(function () { toast('🎲 神奇骰子 ×1 放進背包了！', 'pos'); }, 1600);
      if (D.next) return dayCard('<h2>⭐ 第 ' + D.day + ' 天完成！</h2><p>+' + GAME.STORY_STARS + ' 能量星星</p>' + (r.dice ? '<p>🎲 神奇骰子 ×1</p>' : '') + '<p class="muted small">' + h(rest ? D.next : D.next.replace('下次出發：', '接著') + '！') + '</p>' + (rest ? '<p class="muted small">今天的劇情冒險完成了（小遊戲、商店照常）</p>' : ''), '好！').then(function () { return true; });
      return Promise.resolve(true);
    }
    /**
     * 第 65 格：萊莫的購物清單（2026-12-08 第 3 批，玩法在 js/market.js，和 #market-test 同一套）。
     * 2026-12-19 家長拆開：第 65 格（list65）做清單、採買的進度每一步都存（earth.list），中途離開下次接著做，完成拿萊莫的小板板（二）；
     * 第 59 格（market65）陸龜奶奶買東西＋結帳。各給 ⭐3，不算劇情日。
     */
    async function shopList(child, id) {
      if (store.waterTaskHere(child.id) !== id || !A.MARKET) return false;
      var day1 = id === 'list65';
      var r = await A.MARKET.play(child, { part: day1 ? '65' : '65b', list: day1 ? store.getPlayer(child.id).earth.list : null, onSave: day1 ? function (st) { store.setEarthList(child.id, st); } : null, exit: true, boardArt: store.getPlayer(child.id).boardArt, boardChars: store.boardChars(child.id), onArt: function (n, art) { store.setBoardArt(child.id, n, art); } });
      if (!r || !r.done) { toast(day1 ? '清單和購物籃都幫你記下來了，下次走到這裡（或點萊莫）接著做！' : '下次走到這裡（或點萊莫）再幫陸龜奶奶結帳！'); return false; }
      earthDone(child, id);
      return true;
    }
    /**
     * 第 95 格：綠洲餐廳（2026-12-11 第 5 批，玩法在 js/resto.js，和 #resto-test 同一套）。
     * 每打一個勾（試營運每做完一段）就存 earth.resto；中途離開下次從那一項接著做。
     */
    async function resto(child, id) {
      if (store.waterTaskHere(child.id) !== id || !A.RESTO) return false;
      var r = await A.RESTO.play(child, { day: DAYS[id].day, resto: store.getPlayer(child.id).earth.resto, deco: store.getPlayer(child.id).restoDeco.on, onSave: function (st) { store.setEarthResto(child.id, st); }, exit: true });
      if (!r || !r.done) { toast('做到哪裡都幫你記下來了，下次走到這裡（或點小莉）接著做！'); return false; }
      var ok = await dayDone(child, id);
      // 2026-12-12 家長：試營運成功送 1 樣裝飾（沒領完離開，之後在主畫面「我的餐廳」領）
      if (id === 'resto3' && A.MYRESTO && !store.getPlayer(child.id).restoDeco.gift) await A.MYRESTO(child.id);
      return ok;
    }
    /**
     * 2026-12-12 第 97 格四島之旅 → 2026-12-13 改成「開幕大餐尋寶書」（docs/earth/EARTH_TRIP_BOOK_SPEC.md；畫面在 js/book.js）：
     * 停在第 97 格就打開尋寶書，在書上用 6 面骰走完一頁一座島；第 8 格目標食材完成 ⭐3＋開幕食材（earthDone）。家長試玩 #trip-test（不存檔）。
     */
    async function tripDay(child, id) {
      if (id === 'trip5') return teaDay(child);
      if (!A.BOOK) { toast('這一段還在準備中，請等下一版！'); return; }
      if (!child.preview && store.waterTaskHere(child.id) !== id) return;
      style();
      return A.BOOK.open(child, { done: function (sid) { return earthDone(child, sid); } });
    }
    /**
     * 2026-12-14 第 97 格第 5 天（docs/earth/EARTH_TEA_PLAN.md）：尋寶書走完後，下次點第 97 格（一個遊玩日只演一天）和小莉做黃金珍珠奶茶。
     * 開場（餐廳）→ js/tea.js 6 步 → 收尾（小莉試喝、開幕清單全部打勾）→ ⭐3、🧋。存檔點 tripStep ① 泡好茶 ② 封好杯；中途離開下次接著做。
     * child.preview＝家長試玩（不存檔；from＝從哪個存檔點開始）
     */
    async function teaDay(child, from) {
      var real = !child.preview;
      if (!A.TEA || !A.FIRE || !A.FIRE.tripPart) { toast('這一段還在準備中，請等下一版！'); return; }
      if (real && store.waterTaskHere(child.id) !== 'trip5') return;
      if (real && store.tripWait(child.id)) { toast('今天的四島之旅已經演過了，下次出發再和小莉做黃金珍珠奶茶！'); return; }
      style();
      var step = real ? store.getPlayer(child.id).earth.tripStep || 0 : from || 0;
      if (A.preloadImages) await Promise.race([A.preloadImages(A.TEA.assets().concat(A.FIRE.trip5Assets()), 6000), sleep(6000)]);
      if (step === 0 && !(await A.FIRE.tripPart(child, 'teaOpen'))) return false;
      var r = await A.TEA.play(child, { from: step, exit: true, onSave: real ? function (k) { store.setTripStep(child.id, k); } : null });
      if (!r || !r.done) { if (real) toast('做到哪裡都幫你記下來了，下次點第 97 格（或小莉）接著做！'); return false; }
      await A.FIRE.tripPart(child, 'teaEnd');
      var fr = real ? earthDone(child, 'trip5') : { first: !child.replay };
      await dayCard('<h2>🧋 做好黃金珍珠奶茶！</h2><p>四樣開幕食材都到齊了！</p>' + (fr.first ? '<p>⭐ +' + GAME.STORY_STARS + ' 能量星星</p>' : '') +
        (child.replay ? '' : '<p class="muted small">下一站：走到第 100 格，綠洲餐廳正式開幕！</p>') + (real || child.replay ? '' : '<p class="muted small">（試玩，不會存檔）</p>'), '好！');
      return true;
    }
    /** 家長試玩 #tea-test（不存檔）：從頭、從存檔點 ①、② 開始 */
    function teaTest() {
      style();
      if (!A.TEA) return Promise.resolve();
      var kid = { id: 'preview', preview: true, name: '小朋友', avatar: GAME.CHARACTERS[0].id };
      return A.TEA.testMenu(function (from) { return teaDay(kid, from); });
    }
    /** 家長試玩 #trip-test（不存檔） */
    function tripTest() { style(); return A.BOOK ? A.BOOK.test() : Promise.resolve(); }
    /** 第 45 格：學院外遇見萊莫（原稿八（一）；家長 12-07：走到就停）。一定要保留尼尼用學院教的方法提醒萊莫。 */
    /**
     * 第 78 格：小莉的料理教室（2026-12-09 第 4 批，玩法在 js/kitchen.js，和 #kitchen-test 同一套）。
     * 每打一個勾就存做到第幾步（earth.cook），中途離開下次接著做。第 1 天（cookPrep）做到切菜（opt.until 3），第 2 天（cookClass）接著做完。
     */
    async function cookClass(child, id) {
      if (store.waterTaskHere(child.id) !== id || !A.KITCHEN) return false;
      var r = await A.KITCHEN.play(child, { cook: store.getPlayer(child.id).earth.cook, onSave: function (st) { store.setEarthCook(child.id, st); }, exit: true, until: id === 'cookPrep' ? 3 : 0 });
      if (!r || !r.done) { toast('做到哪一步都幫你記下來了，下次走到這裡（或點小莉）接著做！'); return false; }
      return dayDone(child, id);
    }
    /**
     * 2026-12-12 小小職人：萊莫超市打工（docs/earth/LITTLE_PRO_PLAN.md）。
     * 五島全通前要走到才能打工：停在超市格（第 50、55、65 格）、第 65 格做完、今天還沒打工 → 萊莫問要不要打工。
     * 做完島嶼幣 10 元（store.payJob；家長 12-12 從 6 元調高成 8 元，12-20 再調成 10 元）；中途離開不算，今天停在超市格還可以再來（同一種工作從頭做）。
     */
    /** 小小職人：現在停的格子可以打工的職業（萊莫超市／綠洲餐廳；沒有＝null） */
    function jobPlace(child) {
      return ['market', 'resto'].filter(function (k) {
        var st = store.jobState(child.id, k);
        return !!((k === 'market' ? A.MARKET : A.RESTO) && st.open && st.here && !st.done);
      })[0] || null;
    }
    function jobHere(child) { return !!jobPlace(child); }
    /** 停在打工格：照職業開始（ask＝先問要不要） */
    function doJob(child, ask) { var pl = jobPlace(child); return pl === 'market' ? marketJob(child, ask) : pl === 'resto' ? restoJob(child, ask) : Promise.resolve(); }
    function paid(child) {
      try {
        var pay = store.payJob(child.id);
        toast('🪙 島嶼幣 +' + pay.pay + ' 元（現在 ' + pay.coins + ' 元）', 'pos');
        if (pay.coins >= GAME.DECO.PRICE && store.getPlayer(child.id).story.resto3) setTimeout(function () { toast('🍽️ 島幣夠買裝飾了，可以去「我的餐廳」看看！', 'pos'); }, 1800);
      } catch (e) { toast(e.message, 'neg'); }
      render();
    }
    /** 2026-12-12 綠洲餐廳打工（第 95 格；小莉問）：外場服務生／收拾清潔，做完 10 元 */
    async function restoJob(child, ask) {
      if (jobPlace(child) !== 'resto') return;
      var XL = function (k) { return { who: '小莉', img: 'images/earth/npc/xiaoli_' + k + '.webp' }; };
      if (ask) {
        var v = await talkSeq([line(XL('smile'), child.name + '！今天要不要來餐廳幫忙？做完有島嶼幣 ' + GAME.JOB.PLACES.resto.pay + ' 元喔！', { choices: [{ label: '🧑‍🍳 好，我來幫忙！', val: 'go', primary: true }, { label: '下次再說', val: 'no' }] })]);
        if (v !== 'go') { toast('下次停在綠洲餐廳，還可以來打工喔！'); return; }
      }
      var kind;
      try { kind = store.startJob(child.id, 'resto'); } catch (e) { toast(e.message, 'neg'); return; }
      await Promise.race([A.preloadImages(A.RESTO.jobAssets(), 6000), sleep(6000)]);
      var r = await A.RESTO.play(child, { job: kind, seed: store.today() + '|' + child.id, pay: GAME.JOB.PLACES.resto.pay, deco: store.getPlayer(child.id).restoDeco.on, exit: true });
      if (!r || !r.done) { toast('今天停在綠洲餐廳，還可以再來打工！'); return; }
      paid(child);
    }
    /** lobby＝五島全通後從冒險大廳「小小職人」進來（不用停在超市格）；回傳 true＝做完領到薪水 */
    async function marketJob(child, ask, lobby) {
      if (!lobby && jobPlace(child) !== 'market') return;
      if (ask) {
        var v = await talkSeq([line(WHO.lemo('wave'), child.name + '！今天要不要在超市打工？做完有島嶼幣 ' + GAME.JOB.PLACES.market.pay + ' 元喔！', { choices: [{ label: '🧑‍🍳 好，我來幫忙！', val: 'go', primary: true }, { label: '下次再說', val: 'no' }] })]);
        if (v !== 'go') { toast('下次停在超市，還可以來打工喔！'); return; }
      }
      var kind;
      try { kind = store.startJob(child.id, 'market', lobby); } catch (e) { toast(e.message, 'neg'); return; }
      await Promise.race([A.preloadImages(A.MARKET.assets(), 6000), sleep(6000)]);
      var r = await A.MARKET.play(child, { part: 'job', job: kind, seed: store.today() + '|' + child.id, pay: GAME.JOB.PLACES.market.pay, clerkN: store.getPlayer(child.id).earth.clerk.n, exit: true });
      if (!r || !r.done) { toast(lobby ? '今天還可以再來打工！' : '今天停在超市，還可以再來打工！'); return; }
      paid(child);
      return true;
    }
    async function lemoMeet(child) {
      if (!child.preview && store.waterTaskHere(child.id) !== 'lemoMeet') return;
      var me = WHO.me(child), box = WHO.lemo('box'), wave = WHO.lemo('wave'), oops = WHO.lemo('surprised'), list = WHO.lemo('list'), ni = WHO.nini('happy'), narr = WHO.narr();
      await talkSeq([
        line(box, '哇！剛才那架飛機飛進彩虹裡面了耶！'),
        line(wave, '咦？！是你！好久不見！'),
        line(narr, '（萊莫興奮地跑過來，差點弄掉手上的貨物）'),
        line(wave, '原來剛才開飛機的人是你呀！太厲害了！'),
        line(ni, '我們剛剛完成飛行訓練，拿到飛行學員證了喔！'),
        line(wave, '真好！下次我也想來試試看！'),
        line(me, '萊莫，你手上搬的是什麼呀？'),
        line(box, '這個喔？是超市的貨物，我現在在土島的超市工作……'),
        line(narr, '（萊莫突然愣住，低頭看著手上的箱子）'),
        line(oops, '啊啊啊！我忘記了！我本來要把貨物送回超市的！'),
        line(oops, '剛才看到飛機，就不小心停下來看了好久！'),
        line(list, '自從上次你教我對抗健忘的方法，我已經比以前進步很多了，'),
        line(list, '可是有時候還是會忘記自己正在做什麼……'),
        line(ni, '我也常常這樣耶！剛才阿翔教我們，發現自己分心時，要重新想想原本的任務是什麼。'),
        line(list, '原本的任務……對！我要把貨物送回超市！'),
        line(wave, '對了！你還沒去過我工作的地方吧？要不要一起來看看？')
      ]);
      if (child.preview) return true;
      earthDone(child, 'lemoMeet');
    }

    // ---------- 沿路短句（經過就播一次；重置任務後會再播） ----------
    // req＝要先完成的關卡（還沒做的關卡在之後才會加進 STORIES，那之前這些句子先不播）
    var NOTES = {
      // S1 紅土荒漠（家長 12-06 定案：尼尼陪孩子走）
      2: { id: 'n2', who: 'me', text: '伊格尼沒有老師教，都是自己研究，好厲害喔！' },
      3: { id: 'n3', who: 'nini', k: 'happy', text: '哇，好厲害！我如果沒有阿翔教官教我，大概一輩子都學不會開飛機……' },
      4: { id: 'n4', who: 'nini', k: 'happy', text: '你看遠方的紅色石頭山，一層一層的，像千層蛋糕！那是很久很久以前的沙，一層一層疊起來的喔。' },
      5: { id: 'n5', who: 'me', text: '沙子裡露出一根好大的骨頭！是恐龍化石嗎？' },
      6: { id: 'n6', who: 'nini', k: 'happy', text: '對呀！土島的地底下藏了好多化石，風一吹就會露出來。' },
      8: { id: 'n8', who: 'nini', k: 'nervous', text: '前面那團滾來滾去的是風滾草。風一大，沙塵暴就要來了，要小心喔！' },
      12: { id: 'n12', who: 'nini', k: 'happy', text: '飛行學院在峽谷上面的高原，我帶你去！' },
      13: { id: 'n13', who: 'nini', k: 'happy', text: '你看！天上那架飛機，就是飛行學院的教練機！' },
      14: { id: 'n14', who: 'nini', k: 'distracted', text: '往這邊走……哇，那隻小蜥蜴好可愛！……我剛剛說到哪？' },
      15: { id: 'n15', who: 'me', text: '你說要帶我去飛行學院！' },
      // S2 砂岩峽谷
      16: { id: 'n16', who: 'me', text: '哇，好深的峽谷！底下有一條河！' },
      18: { id: 'n18', who: 'nini', k: 'happy', text: '看，高原上那條長長的路，就是飛行學院的跑道！' },
      23: { id: 'n23', who: 'nini', k: 'happy', text: '阿翔教官說，飛行員最重要的是「專心」和「檢查」。' },
      26: { id: 'n26', who: 'me', text: '峽谷的石壁上有好多小洞，裡面閃閃發亮的是礦石嗎？' },
      33: { id: 'n33', who: 'nini', k: 'happy', text: '剛剛飛得好緊張，可是好好玩！', req: 'flight2' },
      36: { id: 'n36', who: 'me', text: '聽到瀑布的聲音了！轟隆隆的！' },
      42: { id: 'n42', who: 'nini', k: 'happy', text: '我把學員證放在胸前口袋，這是它固定的位置！', req: 'flight3' },
      44: { id: 'n44', who: 'nini', k: 'confused', text: '咦，學院門口那個藍紫色的……是誰呀？', req: 'lemoMeet', has: true },
      // S3 綠洲生活小鎮
      46: { id: 'n46', who: 'me', text: '好多綠色的樹！這裡有水耶！' },
      48: { id: 'n48', who: 'lemo', k: 'list', text: '超市就在小鎮中間……是往這邊……還是那邊？', req: 'lemoMeet' },
      49: { id: 'n49', who: 'nini', k: 'happy', text: '路口的牌子上有畫購物籃，往這邊！', req: 'lemoMeet' },
      58: { id: 'n58', who: 'nini', k: 'happy', text: '小鎮的房子都是紅土做的，屋頂上還長了草！' },
      60: { id: 'n60', who: 'me', text: '那些很老很老的石柱，是什麼時候留下來的？' },
      62: { id: 'n62', who: 'lemo', text: '聽說遺跡的牆上，畫著以前土島人的生活。', req: 'lemoMeet' },
      72: { id: 'n72', who: 'lemo', k: 'list', text: '清單還在我手上！……喔對，我們要送去給小莉！', req: 'shopList' },
      74: { id: 'n74', who: 'lemo', text: '小莉的料理教室在美食小鎮，聞到香味就快到了！', req: 'shopList' },
      // S4 美食小鎮
      76: { id: 'n76', who: 'me', text: '好香喔！是麵包的味道！' },
      77: { id: 'n77', who: 'lemo', text: '那間紅屋頂、窗戶裡有湯鍋的小屋，就是小莉的料理教室！', req: 'shopList' },
      82: { id: 'n82', who: 'nini', k: 'happy', text: '蔬菜湯好好喝，我喝了兩碗！', req: 'cookClass' },
      86: { id: 'n86', who: 'lemo', text: '小莉說，開餐廳是她從小的夢想。', req: 'cookClass' },
      88: { id: 'n88', who: 'me', text: '那間屋頂長滿草的小房子，就是小莉的餐廳嗎？' },
      98: { id: 'n98', who: 'nini', k: 'happy', text: '好多人往餐廳走過去了！', req: 'restaurant' }
    };
    /** 這句現在能不能播：req 關卡要先完成；has＝只要那一關已經做進 App（還沒做好之前不播，免得引到沒有東西的地方） */
    function noteReady(p, F) {
      if (!F.req) return true;
      if (!GAME.STORIES[F.req]) return false;
      return F.has ? true : !!p.story[F.req];
    }
    async function earthNotes(child, visited) {
      var p = store.getPlayer(child.id);
      if (p.island !== 'earth' || noStory()) return;
      var list = visited.filter(function (n, i) { return NOTES[n] && visited.indexOf(n) === i && noteReady(p, NOTES[n]); });
      for (var i = 0; i < list.length; i++) {
        var F = NOTES[list[i]];
        if (!store.markEarthNote(child.id, F.id)) continue;
        await talkSeq([line(F.who === 'me' ? WHO.me(child) : F.who === 'lemo' ? WHO.lemo(F.k) : WHO.nini(F.k), F.text)]);
      }
    }

    /** 地圖裝飾：第 0 格旁的前進基地（蓋好後永久留在地圖上當地標） */
    function earthDecor(child, board, player, scene) {
      if (board.id !== 'earth' || (scene && scene.id !== 'earth-01')) return '';
      var s = board.npcSpots && board.npcSpots['0'];
      if (!s || !player.earth || !player.earth.base) return '';
      var w = s[2], hgt = s[3];
      // 地圖預留的空地 360×300（中心 x、腳底 y）：生活艙在中間、太陽能板在左上、天線在右邊
      var parts = [['habitat', 0.30, 0.30, 0.42], ['solar', 0.02, 0.10, 0.32], ['antenna', 0.74, 0.12, 0.22], ['water', 0.70, 0.52, 0.2], ['battery', 0.12, 0.58, 0.14]];
      return '<div class="earth-base-mark" style="left:' + s[0] + 'px;top:' + s[1] + 'px;width:' + w + 'px;height:' + hgt + 'px;z-index:' + Math.round(s[1] / 6) + '" role="img" aria-label="前進基地">' +
        parts.map(function (q) { return '<img src="images/earth/base/base_' + q[0] + '.webp" alt="" draggable="false" style="left:' + (q[1] * 100) + '%;top:' + (q[2] * 100) + '%;width:' + (q[3] * 100) + '%">'; }).join('') + '</div>';
    }

    style();
    return { jobHere: jobHere, doJob: doJob, marketJob: marketJob, restoJob: restoJob, earthPreload: earthPreload, landingAssets: landingAssets, landing: landing, earthWelcome: earthWelcome, earthTask: earthTask, replay: replay, replayPage: replayPage, earthNotes: earthNotes, earthDecor: earthDecor, NOTES: NOTES, tripTest: tripTest, teaTest: teaTest, finaleTest: finaleTest };
  };
})();
