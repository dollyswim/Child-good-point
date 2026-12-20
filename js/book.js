/* 親子集點 — 土島第 97 格「開幕大餐尋寶書」（2026-12-13；docs/earth/EARTH_TRIP_BOOK_SPEC.md）
 * 四島之旅改成書上的小地圖：4 頁（火、水、木、金），每頁 15 格＋起點，只能用每天 3 次的 6 面骰。
 * 目標食材格（每頁不同，走過一定停）、第 15 格終點（超過就停在終點，演換島）；沿路有島嶼幣、退後 2 格、小遊戲（算每天 1 次）。
 * 格子規則在 js/game.js 的 BOOK／bookRoll；這裡只負責畫面、棋子移動和接上各島的場景（js/fire.js tripPart）。
 * 頁面圖（images/earth/book/）不放 SHELL：走到第 92 格附近先下載。
 * app.js 呼叫 CGPBook(A) 時把共用的工具傳進來（A）。 */
(function () {
  'use strict';

  window.CGPBook = function (A) {
    var store = A.store, GAME = A.GAME, toast = A.toast, h = A.h, sleep = A.sleep, talkSeq = A.talkSeq;
    var BK = GAME.BOOK, IMG = 'images/earth/book/';
    /**
     * 每一頁的畫面資料：圖、方向（木島頁直式 3:4、由下往上）、格子座標（圖的 %；第 0～15 格）、手寫標記、沿路短句。
     * 格子座標：2026-12-13 家長，沿整條路平均排（目標食材格＝最靠近圖上紅圈的那格，見 game.js BOOK.PAGES；目標格前後、終點前多留一點空間，大格子才不會疊在一起）。part＝目標食材格／第 15 格要演的場景（fire.js tripPart）；還沒做的頁（木、金）先空著。
     */
    var PAGES = [
      { id: 'fire', name: '火島頁', icon: '🌋', img: IMG + 'book_fire.webp', tall: false, food: '🪨', go: '⚓',
        tiles: [[28,  33], [32.8,  40.4], [30.7,  49.6], [26.8,  58.1], [26.5,  67.5], [33.1,  71.4], [40.5,  71.3], [46.8,  75.5], [52,  82.3], [57.9,  79.2], [63.6,  67.4], [70.2,  78], [77.3,  77.3], [79.2,  68.8], [76,  59.9], [79,  50]],
        notes: [[28, 23, '奧提斯家的石門'], [46, 63, '火山岩板！'], [80, 36, '港口・潛水艇']],
        coin: '在火山岩的縫縫裡，撿到', back: '哎呀，熱熱的岩漿冒泡泡，往回退 2 格！',
        lines: ['岩漿河冒著泡泡，咕嘟咕嘟！', '好熱喔，記得多喝水！', '遠遠看到火山在冒煙。', '路邊的石頭還暖暖的。', '火島的朋友在跟我揮手！', '伊格尼說：小心腳下！'],
        target: 'fireTarget', end: 'fireEnd' },
      { id: 'water', name: '水島頁', icon: '🌊', img: IMG + 'book_water.webp', tall: false, food: '🐙', go: '🫧',
        tiles: [[26,  32], [33,  39], [31.8,  50.1], [26.8,  60.1], [29.3,  70.1], [38.1,  71.8], [46.3,  74.5], [52.6,  82.7], [60.5,  71.5], [68.8,  75.7], [76.5,  77.1], [78.1,  66.5], [75.2,  55.3], [79.9,  45.1], [82,  33.8], [84,  20]],
        notes: [[26, 22, '深海'], [50, 63, '章魚躲在這'], [84, 8, '浮出水面']],
        coin: '從沉在海底的小寶箱裡，找到', back: '一股海流把潛水艇推回去，往回退 2 格！',
        lines: ['一群小魚游過窗外。', '水母一閃一閃的，好漂亮！', '探照燈照到一顆大珊瑚。', '好安靜的深海……', '咕嚕咕嚕，泡泡往上飄。', '一隻大海龜慢慢游過去。'],
        target: 'waterTarget', end: 'waterEnd' },
      { id: 'wood', name: '木島頁', icon: '🌳', img: IMG + 'book_wood.webp', tall: true, food: '🌰', go: '✨',
        tiles: [[36,  89], [39.8,  83.6], [46.1,  79.7], [52.9,  76.2], [53.9,  70.9], [49.8,  65.5], [46,  60], [49.5,  52.6], [47,  43.9], [50,  39.5], [58.2,  38.3], [62.8,  33.8], [57.3,  29.4], [49.6,  27], [44.5,  22.9], [50,  17]],
        notes: [[36, 95, '水島岸邊的小樹洞'], [22, 41, '松鼠和榛果'], [50, 10, '神祕寶箱']],
        coin: '樹洞裡藏著', back: '腳下一滑，往下退 2 格！',
        lines: ['樹葉沙沙作響。', '爬呀爬，越來越高了！', '一隻小鳥停在樹枝上。', '樹皮上有好多青苔。', '從這裡可以看到好遠！', '風吹過來，好涼快。'],
        target: 'woodTarget', end: 'woodEnd' },
      { id: 'gold', name: '金島頁', icon: '⚙️', img: IMG + 'book_gold2.webp', tall: false, food: '🫖', go: '✈️',
        tiles: [[18,  54], [24.7,  48.5], [29.9,  40.1], [32.6,  48.3], [28.9,  58.2], [27.1,  67.9], [34.4,  71.8], [42.4,  70.3], [48.1,  77.9], [54.1,  82.5], [60.4,  69], [69,  73.7], [75.1,  79.5], [78.8,  71], [76,  60.5], [80,  50]],
        notes: [[18, 44, '礦坑入口'], [50, 62, '叫醒小齒'], [80, 36, '機場']],
        coin: '礦車裡掉出', back: '礦車軌道往下坡，滑回 2 格！',
        lines: ['礦坑裡的燈一閃一閃。', '齒輪轉呀轉，喀啦喀啦。', '金色的石頭好亮！', '礦車軌道往前延伸。', '叮叮噹噹，有人在敲礦石。', '小心頭頂的木梁！'],
        target: 'goldTarget', end: 'goldEnd' }
    ];
    var D6_PRICE = (GAME.SHOP || []).filter(function (x) { return x.id === 'd6'; }).map(function (x) { return x.price; })[0] || 5;
    var TRY = 4;   // 試玩 #trip-test 可以選的頁（做好場景的：火、水、木、金）
    var GAME_NAME = { lava: '熔岩跳跳路', fish: '珊瑚灣撈魚趣', leaf: '落葉找松果', stars: '抓住星星' };
    var XL = function (k) { return { who: '小莉', img: 'images/earth/npc/xiaoli_' + (k || 'talk') + '.webp' }; };
    var LEMO = function (k) { return { who: '萊莫', img: 'images/earth/npc/lemo_' + (k || 'wave') + '.webp' }; };
    function line(w, text) { return Object.assign({}, w, { text: text }); }
    function me(child) { return { who: child.name, img: A.kidImg(child), me: true }; }
    function narr(text) { return { who: '', img: '', text: text }; }
    function foodOf(page) { return GAME.TRIP.FOOD.filter(function (f) { return f.day === page + 1; })[0]; }

    /** 走到第 92 格附近先下載的圖（不放 SHELL） */
    function assets() { return PAGES.map(function (P) { return P.img; }).concat([IMG + 'book_cover_v2.webp', IMG + 'book_icon.webp']); }

    /** 書上的一頁（地圖＋格子＋手寫標記＋棋子） */
    function pageHtml(child, page, pos, done) {
      var P = PAGES[page];
      var tiles = P.tiles.map(function (t, n) {
        var type = BK.tileType(page, n), ico = { start: '起', coin: '🎁', back: '↩️', mg: '🎮', target: P.food, end: P.go }[type] || n;
        var got = type === 'target' && done;
        return '<span class="bk-t bk-' + type + (got ? ' got' : '') + '" data-n="' + n + '" data-type="' + type + '" style="left:' + t[0] + '%;top:' + t[1] + '%">' + (got ? '✅' : ico) + '</span>';
      }).join('');
      var notes = P.notes.map(function (t) { return '<span class="bk-note" style="left:' + t[0] + '%;top:' + t[1] + '%">' + h(t[2]) + '</span>'; }).join('');
      var at = P.tiles[Math.max(0, Math.min(BK.END, pos))];
      return '<div class="bk-map' + (P.tall ? ' tall' : '') + '" data-testid="bk-map" data-page="' + P.id + '">' +
        '<img class="bk-art" src="' + P.img + '" alt="' + h(P.name) + '" draggable="false">' + notes + tiles +
        (child ? '<img class="bk-pawn" data-testid="bk-pawn" data-n="' + pos + '" src="' + A.kidImg(child) + '" alt="' + h(child.name) + '" style="left:' + at[0] + '%;top:' + at[1] + '%" draggable="false">' : '') + '</div>';
    }

    /** 書上的卡片（拿到食材、翻頁）：按按鈕才繼續 */
    function bookCard(el, html, btn) {
      return new Promise(function (res) {
        var d = document.createElement('div'); d.className = 'bk-card'; d.setAttribute('data-testid', 'bk-card');
        d.innerHTML = '<div class="ed-card">' + html + '<button type="button" class="btn primary" data-a="ok">' + h(btn || '好！') + '</button></div>';
        (el || document.body).appendChild(d);
        d.querySelector('[data-a=ok]').addEventListener('click', function () { d.remove(); res(); });
      });
    }

    /** 第一次打開：小莉送「開幕大餐尋寶書」，萊莫擔心食材都在別的島上 */
    async function intro(child) {
      await talkSeq([line(XL('hope'), '試營運好成功！開幕那天，我想做一桌特別的大餐。'), line(XL('smile'), child.name + '，這本「開幕大餐尋寶書」送你！要找的食材，都畫在書裡了。')]);
      await bookCard(null, '<h2>📖 開幕大餐尋寶書</h2><img class="bk-cover" src="' + IMG + 'book_cover_v2.webp" alt="開幕大餐尋寶書的封面" draggable="false">' +
        '<p class="muted small">每一頁是一座島：火山岩板、深海章魚、榛果、金礦紅茶包和黃金珍珠</p><p class="muted small">在書上用 6 面骰前進，走到 ' + PAGES[0].food + ' 就能拿到食材！</p>', '翻開第一頁');
      await talkSeq([line(LEMO('list'), '好厲害的書！……可是都在別的島上，要怎麼去呢？'), narr('（我口袋裡的古老石門碎片，忽然亮了起來！）'),
        line(me(child), '我的碎片發光了！奧提斯爺爺說，它會在需要的時候發光！'), line(me(child), '看來碎片在暗示我要先從火島開始，那就出發火島吧！')]);   // 家長 12-19 加一句
    }
    /** 翻到這一頁的開場（第一頁：碎片傳送到火島；之後的頁開場由上一頁的終點演完） */
    async function arrive(child, page, first) {
      if (page === 0) {
        if (first) await intro(child);
        if (A.FIRE && A.FIRE.tripPart) return A.FIRE.tripPart(child, 'fireArrive', { fromBg: 'images/earth/resto/resto_bg.webp' });
      }
      if (page === 2 && A.FIRE && A.FIRE.tripPart) {   // 木島頁：滑梯太滑 → 小樹洞口的魔法木棍 → 爬樹洞（js/climb.js）
        if (A.preloadImages && A.FIRE.trip3Assets) A.preloadImages(A.FIRE.trip3Assets(), 20000);
        return A.FIRE.tripPart(child, 'woodArrive');
      }
      if (page === 3 && A.FIRE && A.FIRE.tripPart) {   // 金島頁：從礦洞走出來，遇到小齒爸爸
        if (A.preloadImages && A.FIRE.trip4Assets) A.preloadImages(A.FIRE.trip4Assets(), 20000);
        return A.FIRE.tripPart(child, 'goldArrive');
      }
      return true;
    }
    /** 演目標食材格／第 15 格的場景（場景還沒做的頁直接過） */
    async function scene(child, page, kind) {
      var part = PAGES[page][kind];
      if (!part || !A.FIRE || !A.FIRE.tripPart) return true;
      var pre = page < 2 ? A.FIRE.tripAssets().concat(A.FIRE.trip2Assets()) : page === 2 ? (A.FIRE.trip3Assets ? A.FIRE.trip3Assets() : []) : (A.FIRE.trip4Assets ? A.FIRE.trip4Assets() : []);
      if (A.preloadImages) A.preloadImages(pre, 20000);
      return A.FIRE.tripPart(child, part);
    }

    /**
     * 打開尋寶書。真的存檔：規則都在 store（bookRoll／bookEnd）；試玩（child.preview）：在這裡模擬、不存檔。
     * o.done(storyId)＝完成目標食材（earth.js 的 earthDone：⭐3＋開幕食材）；o.page＝試玩從第幾頁開始；o.only＝只走這一頁（第 97 格重做）
     * 回傳的 Promise 在闔上書時帶「走完了沒」（true＝整本／o.only 那一頁走完）
     */
    async function open(child, o) {
      o = o || {};
      if (document.getElementById('book')) return;
      var real = !child.preview;
      var S = real ? null : { page: o.page || 0, pos: 0, arr: (o.page || 0) - 1, target: false };   // 試玩用的書
      function state() { return real ? store.bookState(child.id) : { page: S.page, pos: S.pos, arr: S.arr, target: S.target, active: S.page < TRY }; }
      if (A.preloadImages) A.preloadImages(assets(), 20000);
      var st = state();
      if (real && store.bookPage(child.id) < 0) return;
      if (st.arr < st.page) {
        if (!await arrive(child, st.page, st.arr < 0)) return;
        if (real) store.bookArrive(child.id); else S.arr = S.page;
      }
      var el = document.createElement('div'); el.id = 'book'; el.className = 'book'; el.setAttribute('data-testid', 'book');
      document.body.appendChild(el);
      var busy = false, mgGo = null;
      function rollsLeft() { return real ? store.getRollsLeft(child.id) : 99; }
      function draw(say) {
        st = state();
        var P = PAGES[st.page];
        el.setAttribute('data-page', P.id);
        el.innerHTML = '<div class="bk-box"><header class="bk-head"><b>📖 開幕大餐尋寶書</b><span class="bk-island" data-testid="bk-island">' + P.icon + ' ' + h(P.name) + '</span>' +
          '<button type="button" class="bk-x" data-testid="bk-close" aria-label="闔上書">✕</button></header>' +
          '<div class="bk-page">' + pageHtml(child, st.page, st.pos, st.target) + '</div>' +
          '<p class="bk-say" data-testid="bk-say" aria-live="polite">' + h(say || '') + '</p>' +
          '<div class="bk-bar"><span class="bk-left" data-testid="bk-left"></span>' +
          '<button type="button" class="btn primary" data-testid="bk-roll">🎲 擲 6 面骰</button>' +
          '<button type="button" class="btn primary" data-testid="bk-buy" hidden></button></div></div>';   // 家長 12-15：沒有 6 面骰時，直接在書上買
        el.querySelector('[data-testid=bk-close]').onclick = function () { if (!busy) close(); };
        el.querySelector('[data-testid=bk-roll]').onclick = function () { if (mgGo) mgGo(); else roll(); };
        el.querySelector('[data-testid=bk-buy]').onclick = function () {
          if (busy) return;
          try {
            var it = store.buyItem(child.id, 'd6');
            toast(it.starterBonus ? '🎉 買到 6 面骰！第一次買再送你 1 顆！' : '🛒 買到 1 顆 6 面骰（⭐ −' + it.price + '）', 'pos');
          } catch (err) { toast(err.message + (/星星不夠/.test(err.message) ? '，完成好行為就能得到⭐喔！' : ''), 'neg'); }
          bar();
        };
        bar();
      }
      function say(t) { el.querySelector('[data-testid=bk-say]').textContent = t; }
      function bar() {
        var btn = el.querySelector('[data-testid=bk-roll]'), left = rollsLeft(), d6 = real ? store.getPlayer(child.id).bag.d6 : 9;
        el.setAttribute('data-busy', busy ? '1' : '0');   // 自動測試用：還在擲骰、走路、演場景
        el.querySelector('[data-testid=bk-left]').textContent = !real ? (child.replay ? '🔁 重玩：骰子不限次數' : '🧪 試玩：骰子不限次數、不存檔') : left <= 0 ? '🌙 今天的骰子用完了，明天再來翻開尋寶書！'
          : d6 <= 0 ? '背包裡沒有 6 面骰了！在這裡就能買（一顆 ⭐' + D6_PRICE + '，你有 ⭐' + store.getStarBalance(child.id) + '）' : '🎲 今天還可以擲 ' + left + ' 次・背包 6 面骰 ×' + d6;
        btn.textContent = mgGo ? '🎮 開始小遊戲' : '🎲 擲 6 面骰';
        btn.disabled = busy || (!mgGo && (left <= 0 || d6 <= 0));
        var buy = el.querySelector('[data-testid=bk-buy]');
        buy.hidden = !real || !!mgGo || left <= 0 || d6 > 0;
        buy.textContent = '🛒 買 1 顆 6 面骰（⭐' + D6_PRICE + '）';
        buy.disabled = busy;
      }
      /** 書上的骰子：轉幾下再停在點數 */
      async function die(v) {
        var d = document.createElement('span'); d.className = 'bk-die spin'; d.setAttribute('data-testid', 'bk-die');
        el.querySelector('.bk-map').appendChild(d);
        for (var i = 0, n = A.reduceMotion ? 1 : 7; i < n; i++) { d.textContent = 1 + Math.floor(Math.random() * 6); await sleep(70); }
        d.textContent = v; d.classList.remove('spin');
        await sleep(A.reduceMotion ? 120 : 500);
        d.remove();
      }
      function pawnTo(n) {
        var t = PAGES[st.page].tiles[n], pw = el.querySelector('.bk-pawn');
        pw.style.left = t[0] + '%'; pw.style.top = t[1] + '%'; pw.setAttribute('data-n', n);
      }
      var finish;
      var closed = new Promise(function (r) { finish = r; });
      function close(done) { el.remove(); if (A.render) A.render(); finish(!!done); }   // done＝整本走完（重玩用）
      /** 試玩：照 store 的規則模擬一次（不存檔） */
      function simRoll() {
        var q = window.__cgpBookDice;
        var value = q && q.length ? q.shift() : 1 + Math.floor(Math.random() * 6);
        var from = S.pos, to = Math.min(BK.END, from + value);
        var tg = BK.targetOf(S.page);
        if (!S.target && from < tg && to > tg) to = tg;
        var path = []; for (var i = from + 1; i <= to; i++) path.push(i);
        S.pos = to;
        var ev = { type: BK.tileType(S.page, to), n: to };
        if (ev.type === 'target' && S.target) ev.type = 'line';
        if (ev.type === 'coin') ev.coins = 3 + Math.floor(Math.random() * 4);   // 2026-12-20 3～6 元
        if (ev.type === 'back') { S.pos = Math.max(0, to - 2); ev.to = S.pos; }
        if (ev.type === 'mg') ev.type = 'mgTry';
        return { value: value, from: from, to: to, path: path, event: ev };
      }
      async function roll() {
        if (busy) return;
        var r;
        try { r = real ? store.bookRoll(child.id) : simRoll(); } catch (err) { toast(err.message, 'neg'); bar(); return; }
        busy = true; bar();
        say('🎲 擲出 ' + r.value + '！');
        el.setAttribute('data-roll', r.value);
        await die(r.value);
        for (var i = 0; i < r.path.length; i++) { pawnTo(r.path[i]); await sleep(A.reduceMotion ? 30 : 260); }
        await tile(r.event);
        busy = false;
        if (document.body.contains(el)) bar();
      }
      async function tile(ev) {
        var P = PAGES[st.page];
        if (ev.type === 'coin' && child.replay) say('🎁 ' + P.coin + '……重做的頁不撿島嶼幣，走完這頁拿特產喔！');   // 2026-12-16 家長：重做頁不給島嶼幣
        else if (ev.type === 'coin') { say('🎁 ' + P.coin + ' ' + ev.coins + ' 枚島嶼幣！'); toast('🪙 島嶼幣 +' + ev.coins, 'pos'); }
        else if (ev.type === 'back') {
          if (ev.shield) say('↩️ ' + P.back + '……🛡️ 防護罩擋住了，不用退！');
          else { say('↩️ ' + P.back); await sleep(A.reduceMotion ? 50 : 600); pawnTo(ev.n - 1); await sleep(A.reduceMotion ? 30 : 260); pawnTo(ev.to); }
        } else if (ev.type === 'mg') {
          var g = GAME_NAME[ev.minigame.game] || '小遊戲';
          say('🎮 小遊戲格：' + g + '！（算今天的小遊戲）');
          mgGo = function () { mgGo = null; close(); if (A.openMinigame) A.openMinigame(child.id, '開幕大餐尋寶書・' + P.name); };
        } else if (ev.type === 'mgTry') say(child.replay ? '🎮 小遊戲格（重做的頁先略過）' : '🎮 小遊戲格（試玩：小遊戲先略過）');
        else if (ev.type === 'mgDone') say('🎮 今天的小遊戲已經玩過了，明天再來挑戰！');
        else if (ev.type === 'target') await target();
        else if (ev.type === 'end') await end();
        else say('💬 ' + P.lines[ev.n % P.lines.length]);
      }
      /** 目標食材格：演目標食材 → ⭐3＋開幕食材 */
      async function target() {
        var page = st.page, f = foodOf(page);
        el.hidden = true;
        var ok = await scene(child, page, 'target');
        el.hidden = false;
        if (!ok) { say('下次打開尋寶書，再來拿' + f.name + '！'); return; }
        if (real) {
          var res = o.done ? o.done(GAME.BOOK.PAGES[page].story) : null;
          draw();
          await bookCard(el, '<h2>' + f.icon + ' 拿到' + h(f.name) + '！</h2>' + (res && res.first ? '<p>⭐ +' + GAME.STORY_STARS + ' 能量星星</p>' : '') + '<p class="muted small">放進背包的「開幕食材」了。往前走到 ' + PAGES[page].go + (PAGES[page + 1] ? '，就要出發去下一座島！' : '，搭專機回土島！') + '</p>');
        } else { S.target = true; draw(); await bookCard(el, '<h2>' + f.icon + ' 拿到' + h(f.name) + '！</h2>' + (child.replay ? '' : '<p class="muted small">（試玩，不會存檔）</p>')); }
        say('繼續往前走吧！');
      }
      /** 第 15 格：演換島 → 翻到下一頁 */
      async function end() {
        var page = st.page;
        if (o.only) {   // 2026-12-16 第 97 格選一頁重做：走到終點就結束（不演換島、不翻頁）
          await bookCard(el, '<h2>📖 ' + h(PAGES[page].name) + '走完了！</h2>', '好！');
          close(true); return;
        }
        el.hidden = true;
        var ok = await scene(child, page, 'end');
        el.hidden = false;
        if (!ok) { say('下次打開尋寶書，再出發去下一座島！'); return; }
        var next;
        if (real) { store.bookEnd(child.id); next = store.bookPage(child.id) >= 0; }
        else { S.page++; S.pos = 0; S.target = false; next = S.page < TRY; S.arr = next && GAME.BOOK.PAGES[S.page].arrive ? S.page - 1 : S.page; }
        if (next) {
          draw('📖 翻到下一頁：' + PAGES[state().page].name + '！');
          el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip');
          await bookCard(el, '<h2>📖 ' + h(PAGES[page].name) + '走完了！</h2><p>翻到下一頁：' + PAGES[page + 1].icon + ' ' + h(PAGES[page + 1].name) + '</p>', '翻頁');
          var ns = state();
          if (ns.arr < ns.page) {   // 下一頁有開場（木島：爬樹洞）：翻頁後接著演
            el.hidden = true;
            var ok2 = await arrive(child, ns.page, false);
            el.hidden = false;
            if (!ok2) { say('下次打開尋寶書，再接著出發！'); return; }
            if (real) store.bookArrive(child.id); else S.arr = S.page;
            draw('📖 ' + PAGES[ns.page].name + '：按「擲 6 面骰」出發！走到 ' + PAGES[ns.page].food + ' 拿食材。');
          }
        } else {
          if (!PAGES[page + 1]) await bookCard(el, '<h2>📖 開幕大餐尋寶書走完了！</h2><p>🪨 🐙 🌰 🫖 四座島的食材都拿到了！</p>' +
            (child.replay ? '<p>接著和小莉做黃金珍珠奶茶！</p>' : '<p>下次出發：在第 97 格和小莉做黃金珍珠奶茶！</p>') +
            (real || child.replay ? '' : '<p class="muted small">（試玩，不會存檔；做珍珠奶茶在「🧋 做黃金珍珠奶茶試玩」）</p>'), '闔上書');
          else await bookCard(el, '<h2>📖 ' + h(PAGES[page].name) + '走完了！</h2>' + (PAGES[page + 1] ? '<p>下一頁（' + PAGES[page + 1].icon + ' ' + h(PAGES[page + 1].name) + '）還在準備中，請等下一版！</p>' : '') +
            (real ? '<p class="muted small">現在可以從第 97 格繼續往前走。</p>' : '<p class="muted small">（試玩，不會存檔）</p>'), '闔上書');
          close(!next);
        }
      }
      draw();
      // 上次停在目標食材格或終點、場景沒演完：打開就接著演
      if (st.pos === BK.targetOf(st.page) && !st.target) { busy = true; bar(); await target(); busy = false; if (document.body.contains(el)) bar(); }
      else if (st.pos >= BK.END) { busy = true; bar(); await end(); busy = false; if (document.body.contains(el)) bar(); }
      else say(st.pos === 0 ? '📖 ' + PAGES[st.page].name + '：按「擲 6 面骰」出發！走到 ' + PAGES[st.page].food + ' 拿食材。' : '📖 接著上次的地方，繼續前進！');
      return closed;
    }

    /** 背包「📖 開幕大餐尋寶書」：看封面和 4 頁（走到哪裡、拿到哪些食材） */
    function view(childId) {
      if (document.getElementById('book-view')) return Promise.resolve();
      var child = store.getChild(childId), st = store.bookState(childId), idx = Math.min(st.page, PAGES.length - 1) + 1;   // 2026-12-14：四頁都走完時打開在最後一頁（金島頁）
      return new Promise(function (res) {
        var el = document.createElement('div'); el.id = 'book-view'; el.className = 'book'; el.setAttribute('data-testid', 'book-view');
        document.body.appendChild(el);
        function draw() {
          var body;
          if (idx === 0) body = '<img class="bk-cover big" src="' + IMG + 'book_cover_v2.webp" alt="開幕大餐尋寶書的封面" draggable="false">';
          else {
            var pg = idx - 1, seen = pg < st.page || (pg === st.page && st.arr >= pg);
            body = seen ? pageHtml(pg === st.page ? child : null, pg, pg === st.page ? st.pos : 0, st.done[pg]) : '<div class="bk-map' + (PAGES[pg].tall ? ' tall' : '') + ' locked"><img class="bk-art" src="' + PAGES[pg].img + '" alt="" draggable="false"><span class="bk-lock">🔒 還沒翻到這一頁</span></div>';
          }
          el.innerHTML = '<div class="bk-box"><header class="bk-head"><b>📖 開幕大餐尋寶書</b><span class="bk-island">' + (idx ? PAGES[idx - 1].icon + ' ' + h(PAGES[idx - 1].name) + (st.done[idx - 1] ? ' ✅' : '') : '封面') + '</span>' +
            '<button type="button" class="bk-x" data-a="x" aria-label="闔上書">✕</button></header><div class="bk-page">' + body + '</div>' +
            '<div class="bk-bar"><button type="button" class="btn" data-a="prev"' + (idx ? '' : ' disabled') + '>◀ 上一頁</button><span class="bk-left">' + idx + ' / ' + PAGES.length + '</span>' +
            '<button type="button" class="btn" data-a="next"' + (idx < PAGES.length ? '' : ' disabled') + '>下一頁 ▶</button></div></div>';
        }
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-a]'); if (!b) return;
          var a = b.getAttribute('data-a');
          if (a === 'x') { el.remove(); res(); return; }
          idx = Math.max(0, Math.min(PAGES.length, idx + (a === 'next' ? 1 : -1))); draw();
        });
        draw();
      });
    }

    /** 家長試玩 #trip-test（不存檔）：選從哪一頁開始 */
    async function test() {
      var kid = { id: 'preview', preview: true, name: '小朋友', avatar: GAME.CHARACTERS[0].id };
      var page = await new Promise(function (res) {
        var d = document.createElement('div'); d.id = 'earth-day'; d.setAttribute('data-testid', 'trip-pick');
        d.innerHTML = '<div class="ed-card"><h2>📖 開幕大餐尋寶書試玩</h2><p class="muted small">選要從哪一頁開始（不會存檔）</p>' +
          PAGES.slice(0, TRY).map(function (P, i) { return '<button type="button" class="btn primary block" data-page="' + i + '">' + P.icon + ' ' + h(P.name) + '</button>'; }).join('') + '</div>';
        document.body.appendChild(d);
        d.addEventListener('click', function (e) { var b = e.target.closest('[data-page]'); if (b) { d.remove(); res(Number(b.getAttribute('data-page'))); } });
      });
      return open(kid, { page: page });
    }

    return { open: open, view: view, test: test, assets: assets, PAGES: PAGES };
  };
})();
