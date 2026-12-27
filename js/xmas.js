/* 親子集點 — 聖誕節特別活動（2026-12-23 家長；規格：docs/XMAS_EVENT_PLAN.md）
 * 12-24～1-1（家長 12-23 改版）：聖誕老公公出現在孩子前方 10～14 格（不超過目前區域或場景的最後一格），孩子每前進一次他往回走 1～3 格；
 * 停在同格、經過、擦身而過都算碰到（後退不算）。碰到時等格子事件跑完再跳神秘禮物盒視窗。沒碰到就留在原地，隔天接著走。
 * 碰到後當天不再出現，隔天重新出現在前方（2026-12-27 家長：取消休息日，每天最多 1 次）。12-25 當天骰子和前進道具都用完還沒碰到：他走到孩子身邊送禮。
 * 劇情暫停、尋寶書、只搭專機、任務格擋路、已經在區域最後一格：直接站在孩子旁邊，點他拿禮物。
 * 存檔邏輯在 js/game.js（xmasState／xmasAfterMove／xmasWalkToKid／xmasGive），這裡只管地圖上的樣子和視窗。
 * 2026-12-24 聖誕賀卡（第 7 節）：今年第一次打開禮物盒時一起收到；openCard 給禮物視窗、進地圖補寄、冒險回憶、家長預覽共用。
 * 測試：#xmas-test（假裝今天是活動日，可選 12-25 測神祕寶箱）、window.__cgpXmasDate；E2E 預設 window.__cgpNoXmas 關掉。
 */
(function () {
  'use strict';
  var IMG = 'images/xmas/santa.webp', GIFT = 'images/xmas/gift.webp', CARD = 'images/xmas/card.webp';
  var TEST_KEY = 'cgp-xmas-test';
  // #xmas-test 選的日期存在這個分頁（關掉 App 就恢復正常日期）
  try { var t0 = sessionStorage.getItem(TEST_KEY); if (t0 && !window.__cgpXmasDate) window.__cgpXmasDate = t0; } catch (e) { /* */ }

  window.CGPXmas = function (A) {
    var store = A.store, h = A.h;
    var GIFT_INFO = {
      stars: { name: '能量星星', img: 'images/items/star.webp' },
      giftMysteryChest: { name: '神祕寶箱', img: 'images/items/mystery_chest.webp' }
    };
    function info(kind) {
      if (GIFT_INFO[kind]) return GIFT_INFO[kind];
      var it = A.GAME.SHOP.filter(function (x) { return x.id === kind; })[0] || {};
      return { name: it.name || kind, img: it.img || '' };
    }
    function on() { return !!(store.xmasOn && store.xmasOn()); }
    /** 孩子沒辦法走的狀況：聖誕老公公直接站在孩子旁邊 */
    function blocked(child) {
      var id = child.id;
      return !!(store.fireRestToday(id) || store.bookPage(id) >= 0 || store.pilotOnly(id) || store.flightReady(id) || store.waterTaskHere(id) || store.replayHold(id));
    }
    function state(child) {
      if (!on() || !store.canPlayToday(child.id)) return null;
      return store.xmasState(child.id, { hold: !!moving[child.id] });
    }
    var moving = {};
    /** 站在格子旁邊的位置（beside＝在孩子旁邊；靠右邊界就站左邊） */
    function spot(board, n, beside, W) {
      var t = board.tiles[Math.max(0, Math.min(board.tiles.length - 1, n))];
      var dx = beside ? (t.gx > (W || 1080) - 90 ? -46 : 46) : -26;
      return { x: t.gx + dx, y: t.gy + (beside ? 4 : -2) };
    }

    /** 地圖上的聖誕老公公（renderMap 呼叫；scene：水島、火島只畫目前場景） */
    function decor(child, board, player, scene, shownN) {
      var st = state(child);
      if (!st) return '';
      var beside = st.beside || (blocked(child) ? 'blocked' : '');
      var n = beside ? (shownN != null ? shownN : player.pos) : st.pos;
      if (n == null || !board.tiles[n]) return '';
      if (scene && board.tiles[n].regionId !== scene.id) return '';
      var me = board.tiles[shownN != null ? shownN : player.pos], at = spot(board, n, !!beside, board.world.width);
      var flip = beside ? at.x < me.gx : me.gx > at.x;   // 圖是朝左走：孩子在右邊就左右翻轉，面向孩子
      return '<div class="xmas-santa' + (beside ? ' beside' : '') + (flip ? ' flip' : '') + '" id="xmas-santa" data-tap="xmas" data-testid="xmas-santa" data-pos="' + (beside ? '' : n) + '" data-beside="' + beside + '"' +
        ' style="left:' + at.x.toFixed(1) + 'px;top:' + at.y.toFixed(1) + 'px" role="button" aria-label="聖誕老公公' + (beside ? '：點他拿禮物' : '在第 ' + n + ' 格') + '">' +
        '<img src="' + IMG + '" alt="" width="342" height="420" draggable="false">' + (beside ? '<i class="xmas-tap" aria-hidden="true">🎁</i>' : '') + '</div>';
    }

    /** 移動前記下位置（playMove 開頭） */
    function before(childId) {
      var p = store.getPlayer(childId);
      moving[childId] = true;
      return { island: p.island, pos: p.pos };
    }
    /**
     * 移動完（playMove 最後）：判斷碰到、聖誕老公公往回走；碰到就等格子事件跑完再跳禮物視窗。
     * mv＝{ res, kind }：這次移動的結果（沒有真的移動就是 null）
     */
    async function after(child, b, mv) {
      moving[child.id] = false;
      if (!on() || !b || !mv || !mv.res) return;
      var res = mv.res, ev = res.event || {}, p = store.getPlayer(child.id);
      if (p.island !== b.island || res.travel || res.lap) { check(child); return; }   // 換了地圖：明天的位置照新地圖算（下次畫地圖時）
      var fwd = [].concat(res.path || [], ev.extraPath || [], (ev.then && ev.then.extraPath) || []).filter(function (n) { return typeof n === 'number'; });
      var back = !!res.back || ((res.path || []).length && res.path[res.path.length - 1] < b.pos && !fwd.some(function (n) { return n > b.pos; }));
      var far = Math.max.apply(null, [b.pos].concat(fwd.filter(function (n) { return n >= b.pos; })));
      var forward = !back && far > b.pos;
      if (!forward && kindForward(mv.kind) && p.pos > b.pos) { forward = true; far = Math.max(far, p.pos); }   // 傳送門、潛水艇：沒有路徑也算往前
      var r = store.xmasAfterMove(child.id, { from: b.pos, to: p.pos, far: far, forward: forward });
      if (!r) { check(child); return; }
      await walk(child, r);
      check(child);
    }
    function kindForward(kind) { return ['d6', 'd12', 'magic', 'skates', 'wings', 'door', 'beluga', 'submarine', 'droneRide'].indexOf(kind) >= 0; }
    /** 走路的小動畫（只動畫面上的元素；下次重畫時位置由存檔決定） */
    function walk(child, r) {
      var el = document.getElementById('xmas-santa');
      if (!el || (!r.steps && !r.hit)) return Promise.resolve();
      var board = store.getBoard(child.id), p = store.getPlayer(child.id);
      if (!board.tiles[r.pos]) return Promise.resolve();
      var at = spot(board, r.pos, r.hit, board.world.width), me = board.tiles[p.pos];
      el.classList.toggle('flip', r.hit ? at.x < me.gx : me.gx > at.x);
      el.classList.add('walking');
      el.style.left = at.x.toFixed(1) + 'px'; el.style.top = at.y.toFixed(1) + 'px';
      return A.sleep(A.reduceMotion ? 50 : 300 + 250 * Math.max(1, r.steps || 1)).then(function () {
        el.classList.remove('walking');
        if (r.hit) { el.classList.add('beside'); el.setAttribute('data-beside', 'met'); }
      });
    }

    /** 畫面忙的時候（格子事件、劇情、小遊戲、其他視窗）先不跳 */
    function busy() {
      var ui = A.ui();
      return ui.busy || document.body.classList.contains('pawn-acting') || document.querySelector('dialog[open]') || document.getElementById('water-talk') ||
        document.getElementById('dd-night') || document.getElementById('xmas-gift') || document.getElementById('xmas-card') || document.getElementById('clear-screen') || document.getElementById('coach') || A.app.querySelector('.mg-stage, .minigame');
    }
    var checking = {};
    /**
     * 地圖畫好、移動完都會呼叫：碰到了 → 等不忙再跳禮物視窗；12-25 沒辦法再前進 → 走到孩子身邊送禮。
     */
    function check(child, tries) {
      tries = tries || 0;
      var r = A.route();
      if (!on() || r.name !== 'map' || r.arg !== child.id) return;
      var st = state(child), due = store.xmasCardDue(child.id);
      if (!st && !due) return;
      if (busy()) {
        if (tries < 900 && !checking[child.id]) { checking[child.id] = true; setTimeout(function () { checking[child.id] = false; check(child, tries + 1); }, 700); }
        return;
      }
      if (due) {   // 賀卡上線前就碰過，或上次沒打開看：直接寄來
        var mail = store.xmasOpenCard(child.id);
        if (mail) { openCard(child, mail, { title: '📮 聖誕老公公寄來一張賀卡！', ok: '收下賀卡', onClose: function () { store.markXmasCardSeen(child.id, mail.year); A.render(); } }); return; }
      }
      if (!st) return;
      if (st.gift) { popup(child, false); return; }
      if (st.beside || blocked(child)) return;   // 站在旁邊：等孩子點他
      if (store.xmasDate().slice(5) !== '12-25') return;   // 平常沒碰到就是沒碰到，隔天接著走
      var canMove = [].slice.call(A.app.querySelectorAll('.dice-btn, .item-btn, [data-action=roll].btn.primary')).some(function (b) {
        return !b.disabled && A.MOVE_ACTIONS.indexOf(b.getAttribute('data-action')) >= 0;
      });
      if (canMove || !A.app.querySelector('.map-hint')) return;
      var w = store.xmasWalkToKid(child.id);   // 12-25 聖誕節保證：走到孩子身邊送禮
      if (w) walk(child, { pos: w.pos, hit: true, steps: Math.max(1, Math.min(6, (w.from || w.pos) - w.pos)) }).then(function () { walked[child.id] = true; check(child); });
    }
    var walked = {};
    function say(el, html, ms) {
      var old = document.querySelector('.xmas-say'); if (old) old.remove();
      var b = document.createElement('div');
      b.className = 'xmas-say'; b.setAttribute('data-testid', 'xmas-say'); b.setAttribute('role', 'status');
      b.innerHTML = '<img src="' + IMG + '" alt="" width="342" height="420"><span>' + html + '</span>';   // 固定在畫面下方（不跟著地圖縮放，字才看得清楚）
      document.body.appendChild(b); void el;
      setTimeout(function () { b.remove(); }, ms || 3000);
    }
    /** 點地圖上的聖誕老公公 */
    function tap(child, el) {
      var st = state(child);
      if (!st) return;
      if (st.gift || st.beside || blocked(child)) { popup(child, false); return; }
      say(el || document.getElementById('xmas-santa'), '呵呵呵！我在第 ' + st.pos + ' 格，走過來碰到我，就送你神秘禮物！', 3000);
    }

    /**
     * 完整賀卡（文字寫在底圖中間的安全區，字太多自動縮小，再放不下才捲動）。
     * o：{ title 上方標題, ok 按鈕文字, msg 指定第 1 段（家長預覽還沒儲存的字）, onClose }
     */
    function openCard(child, card, o) {
      o = o || {};
      var old = document.getElementById('xmas-card'); if (old) old.remove();
      var msg = o.msg != null ? String(o.msg).trim() : store.getXmasCardMsg(child.id), d = card.date.split('-').map(Number);
      var el = document.createElement('div');
      el.className = 'xmas-card'; el.id = 'xmas-card'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '聖誕賀卡'); el.setAttribute('data-testid', 'xmas-card');
      el.innerHTML = (o.title ? '<h2 class="xc-title">' + h(o.title) + '</h2>' : '') +
        '<div class="xc-paper"><div class="xc-text" tabindex="0">' +
        '<p class="xc-to">親愛的' + h(child.name) + '：</p>' +
        '<p class="xc-msg" data-testid="xmas-card-msg">' + h(msg || A.GAME.XMAS_CARD.msg) + '</p>' +
        '<ul class="xc-best" data-testid="xmas-card-lines">' + card.lines.map(function (x) { return '<li><span aria-hidden="true">⭐</span><span>' + h(x) + '</span></li>'; }).join('') + '</ul>' +
        '<p>' + h(A.GAME.XMAS_CARD.end) + '</p>' +
        '<p class="xc-sign">🎅 聖誕老公公<small>' + d[0] + ' 年 ' + d[1] + ' 月 ' + d[2] + ' 日</small></p>' +
        '</div></div><button type="button" class="btn primary xc-ok" data-xmas-card-ok>' + h(o.ok || '關閉') + '</button>';
      document.body.appendChild(el);
      var txt = el.querySelector('.xc-text');
      for (var fs = 17; fs >= 12.5; fs -= 0.5) { txt.style.fontSize = fs + 'px'; if (txt.scrollHeight <= txt.clientHeight) break; }
      function close() {
        window.removeEventListener('hashchange', close);
        if (!el.parentNode) return;
        el.remove();
        if (o.onClose) o.onClose();
      }
      window.addEventListener('hashchange', close);   // 按返回鍵離開這一頁：賀卡一起關掉
      el.querySelector('[data-xmas-card-ok]').onclick = close;
      el.querySelector('[data-xmas-card-ok]').focus({ preventScroll: true });
    }
    /** 小孩頁「冒險回憶」的賀卡（一年一張） */
    function memoryButtons(child) {
      return store.getXmasCards(child.id).map(function (c) {
        return '<button type="button" class="memo-btn" data-action="xmas-card" data-year="' + c.year + '" data-testid="xmas-card-memory"><img class="fit" src="' + CARD + '" alt="" aria-hidden="true">🎄 ' + c.year + ' 聖誕賀卡</button>';
      });
    }
    function openMemory(child, year) {
      var c = store.xmasCard(child.id, year);
      if (c) openCard(child, c, { onClose: function () { store.markXmasCardSeen(child.id, year); } });
    }
    /** 家長設定「神諭祝福」分頁下面的「聖誕賀卡」：活動期間，或有孩子已經收到賀卡才顯示 */
    function settingsHtml() {
      var kids = store.getChildren().filter(function (c) { return on() || store.getXmasCards(c.id).length; });
      if (!kids.length) return '';
      return '<section class="card xmas-set" data-testid="xmas-card-settings"><h2>🎄 聖誕賀卡</h2>' +
        '<p class="muted small">孩子第一次碰到聖誕老公公時會收到一張賀卡，寫著今年最棒的 3 件事（自動從生活紀錄挑）。開頭的話可以改成你想說的；空白就用聖誕老公公的話。之後再改，已經收到的賀卡也會跟著改。</p>' +
        kids.map(function (c) {
          var got = store.getXmasCards(c.id).length;
          return '<div class="xmas-set-kid" data-kid="' + h(c.id) + '"><label class="field"><span><b>' + h(c.name) + '</b>' + (got ? ' <small class="muted">已收到賀卡</small>' : '') + '</span>' +
            '<textarea rows="4" maxlength="' + A.GAME.XMAS_CARD.max + '" data-xmas-msg placeholder="' + h(A.GAME.XMAS_CARD.msg) + '">' + h(store.getXmasCardMsg(c.id)) + '</textarea></label>' +
            '<div class="xmas-set-btns"><button type="button" class="btn small" data-action="xmas-card-preview" data-id="' + h(c.id) + '">預覽賀卡</button>' +
            '<button type="button" class="btn small primary" data-action="xmas-card-save" data-id="' + h(c.id) + '">儲存</button></div></div>';
        }).join('') + '</section>';
    }
    function msgOf(btn) { return btn.closest('.xmas-set-kid').querySelector('[data-xmas-msg]').value; }
    function preview(btn, child) { openCard(child, store.xmasCardPreview(child.id), { title: '預覽：' + child.name + ' 的賀卡', msg: msgOf(btn) }); }
    function saveMsg(btn, child) {   // 不重畫頁面，其他孩子還沒儲存的字才不會不見
      store.setXmasCardMsg(child.id, msgOf(btn));
      A.toast(store.getXmasCardMsg(child.id) ? '🎄 已儲存給 ' + child.name + ' 的話' : '🎄 ' + child.name + ' 的賀卡改用聖誕老公公的話', 'pos');
    }

    /** 神秘禮物盒視窗：點盒子打開才看到內容 */
    function popup(child) {
      if (document.getElementById('xmas-gift')) return;
      var d = store.xmasDate(), big = A.GAME.xmasBigDay(d), byWalk = walked[child.id];
      walked[child.id] = false;
      var line = byWalk ? '呵呵呵！' + h(child.name) + '，我走過來找你了！聖誕快樂！今天是聖誕節，禮物盒裡有特別的驚喜喔！'
        : big ? '呵呵呵！' + h(child.name) + '，聖誕快樂！今天是聖誕節，禮物盒裡有特別的驚喜喔！'
        : '呵呵呵！' + h(child.name) + '，聖誕快樂！這是送你的神秘禮物，打開看看！';
      var el = document.createElement('div');
      el.className = 'xmas-gift'; el.id = 'xmas-gift'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '聖誕老公公的禮物'); el.setAttribute('data-testid', 'xmas-gift');
      el.innerHTML = '<div class="xg-box"><div class="xg-snow" aria-hidden="true"></div>' +
        '<div class="xg-top"><img class="xg-santa" src="' + IMG + '" alt="聖誕老公公" width="342" height="420"><p class="xg-line">' + line + '</p></div>' +
        '<button type="button" class="xg-gift" data-testid="xmas-box" aria-label="點一下打開神秘禮物盒"><img src="' + GIFT + '" alt="" width="360" height="360"><span>點一下打開！</span></button>' +
        '<div class="xg-got" hidden></div>' +
        '<button type="button" class="btn primary block xg-ok" data-xmas-ok hidden>謝謝聖誕老公公！</button></div>';
      document.body.appendChild(el);
      var box = el.querySelector('.xg-gift'), got = el.querySelector('.xg-got'), ok = el.querySelector('[data-xmas-ok]');
      box.onclick = function () {
        if (box.disabled) return;
        box.disabled = true;
        var g;
        try { g = store.xmasGive(child.id); } catch (e) { A.toast(e.message, 'neg'); el.remove(); A.render(); return; }
        var it = info(g.kind);
        got.innerHTML = '<span class="xg-item"><img src="' + it.img + '" alt="" width="256" height="256"></span><b data-testid="xmas-got">' + h(it.name) + ' ×' + g.qty + '</b>' +
          '<small>' + (g.kind === 'stars' ? '已經加進能量星星' : g.big ? '已放進寶箱庫存，不用黃金鑰匙就能打開' : '已放進冒險背包') + '</small>';
        var card = store.xmasCardDue(child.id) ? store.xmasOpenCard(child.id) : null;   // 今年第一次：還有一張賀卡，看完才收下禮物
        if (card) {
          got.innerHTML += '<button type="button" class="xg-card" data-testid="xmas-card-open"><img src="' + CARD + '" alt="" width="600" height="821"><span>🎄 還有一張聖誕老公公寫給你的賀卡！<em>點一下打開</em></span></button>';
          got.querySelector('.xg-card').onclick = function () {
            openCard(child, card, { ok: '收下賀卡', onClose: function () { store.markXmasCardSeen(child.id, card.year); var b = got.querySelector('.xg-card'); if (b) b.remove(); ok.hidden = false; } });
          };
        }
        var show = function () { box.hidden = true; got.hidden = false; ok.hidden = !!card; el.classList.add('opened'); };
        if (A.reduceMotion) show();
        else { box.classList.add('opening'); setTimeout(show, 900); }
      };
      ok.onclick = function () {
        el.remove();
        var s = document.getElementById('xmas-santa');
        if (s) { s.classList.add('bye'); say(s, '我回北極裝禮物囉！聖誕快樂！', 1800); }
        setTimeout(function () { A.render(); }, A.reduceMotion ? 50 : 1100);
      };
    }

    /** #xmas-test：選日期（只在這個分頁有效）；選「今天的聖誕老公公重來」清掉所有孩子今天的狀態 */
    function testPage() {
      var cur = window.__cgpXmasDate || '';
      var y = new Date().getFullYear(), days = [[y + '-12-24', '12-24 平安夜（7 種抽 1）'], [y + '-12-25', '12-25 聖誕節（神祕寶箱，用完骰子他會走過來）'], [y + '-12-26', '12-26（神祕寶箱）'], [y + '-12-31', '12-31（7 種抽 1）'], [(y + 1) + '-01-01', '1-1（7 種抽 1）']];
      return '<main class="page"><section class="panel xmas-test" data-testid="xmas-test"><h2>🎄 聖誕活動試玩</h2>' +
        '<p class="muted small">假裝今天是活動日（只在這個分頁有效，關掉 App 就恢復）。禮物會真的放進孩子的背包。</p>' +
        '<p>目前：<b data-testid="xmas-test-date">' + (cur ? h(cur) : '照手機日期（' + h(store.today()) + '）') + '</b></p>' +
        '<div class="wp-grid">' + days.map(function (x) { return '<button type="button" class="btn small" data-xmas-date="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
        '<button type="button" class="btn small" data-xmas-date="">取消試玩（照手機日期）</button>' +
        '<button type="button" class="btn small" data-xmas-reset>聖誕老公公重來（清掉所有孩子的位置和碰到的紀錄）</button>' +
        '<button type="button" class="btn small" data-xmas-reset-card>賀卡重來（清掉所有孩子今年的賀卡）</button></div>' +
        '<p><a class="btn primary block" href="#home">回首頁，進孩子的地圖試試看</a></p></section></main>';
    }
    function testClick(e) {
      var b = e.target.closest('[data-xmas-date], [data-xmas-reset], [data-xmas-reset-card]');
      if (!b) return false;
      if (b.hasAttribute('data-xmas-reset-card')) {
        var y = A.GAME.xmasYear(store.xmasDate());
        store.data.children.forEach(function (c) { var p = store.getPlayer(c.id); if (p) p.xmasCards = (p.xmasCards || []).filter(function (x) { return x.year !== y; }); });
        store.save(); A.toast('🎄 ' + y + ' 年的賀卡清掉了', 'pos'); return true;
      }
      if (b.hasAttribute('data-xmas-reset')) {
        store.data.children.forEach(function (c) { var p = store.getPlayer(c.id); if (p) p.xmas = null; });
        store.save(); A.toast('🎅 聖誕老公公重新出發了', 'pos'); return true;
      }
      var d = b.getAttribute('data-xmas-date');
      try { if (d) sessionStorage.setItem(TEST_KEY, d); else sessionStorage.removeItem(TEST_KEY); } catch (er) { /* */ }
      if (d) window.__cgpXmasDate = d; else delete window.__cgpXmasDate;
      A.toast(d ? '🎄 假裝今天是 ' + d : '已恢復手機日期', 'pos');
      A.render();
      return true;
    }
    function testBanner() { return window.__cgpXmasDate && on() ? '<p class="trial-banner xmas-banner" data-testid="xmas-banner">🎄 聖誕試玩：假裝今天是 ' + h(window.__cgpXmasDate.slice(5)) + '</p>' : ''; }

    return { decor: decor, before: before, after: after, check: check, tap: tap, testPage: testPage, testClick: testClick, testBanner: testBanner, memoryButtons: memoryButtons, openMemory: openMemory, settingsHtml: settingsHtml, preview: preview, saveMsg: saveMsg, IMG: IMG, GIFT: GIFT };
  };
})();
