/* 親子集點 — 介面層（Phase 1） */
(function () {
  'use strict';

  var CGP = window.CGP;
  /** 每次發布更新時修改，方便在「設定 → 備份」確認手機上是不是新版 */
  var APP_VERSION = '2026.12.27-540';
  var store;
  try {
    store = new CGP.Store();
    store.snapReady.then(function () { if (route().name === 'settings') render(); });   // 自動備份清單載入後更新設定頁
  } catch (e) {
    document.getElementById('app').innerHTML =
      '<p class="fatal">無法讀取本機儲存空間：' + String(e.message) + '</p>';
    return;
  }

  var BADGES = ['🐱', '🦊', '🐳', '🐰', '🏰', '🦄', '🌌', '🌈', '🚀', '🦋', '🌸', '⚽️', '🦖', '🐠'];   // 2026-11-09 家長指定
  var COLORS = ['#ffd166', '#ffadad', '#9bd5ff', '#b8f2a8', '#d7b8ff', '#ffc58f'];
  var WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
  var FREQ_LABELS = {
    daily: '每日', weekdays: '平日（一～五）', weekends: '週末（六、日）',
    days: '指定星期', weeklyN: '每週 N 次', once: '單次'
  };
  // 「任務」在介面上就是「每日任務」的加分項目（資料內部仍以 kind: 'task' 保存，舊資料不需轉換）
  var KIND_LABELS = { bonus: '加分項目', penalty: '扣分項目', task: '加分項目' };
  var SETTINGS_TABS = [
    ['children', '孩子'], ['bonus', '加分'],
    ['penalty', '扣分'], ['challenge', '挑戰'], ['reward', '獎勵'], ['scale', '點數尺度'], ['limits', '冒險上限'], ['blessing', '神諭祝福'], ['backup', '備份']
  ];

  var app = document.getElementById('app');
  var modal = document.getElementById('modal');
  var modalForm = document.getElementById('modal-form');
  var toastEl = document.getElementById('toast');
  var confirmEl = document.getElementById('confirm');

  var ui = {
    showAllRecords: false,
    pulse: false,
    scoreKind: 'bonus',   // 孩子頁目前顯示加分或扣分
    scorePoints: null,    // 分數篩選（null = 全部）
    query: '',            // 孩子頁搜尋文字
    settingsQuery: '',    // 設定頁搜尋文字
    report: { childId: 'all', period: 'week', anchor: store.today() },
    current: loadCurrent(),  // 底部導覽列「任務／挑戰／兌換」目前選定的孩子
    lastDate: store.today()
  };
  function loadCurrent() { try { return localStorage.getItem('cgp-ui-current'); } catch (e) { return null; } }
  function setCurrent(id) {
    ui.current = id;
    try { localStorage.setItem('cgp-ui-current', id); } catch (e) { /* 僅為方便功能 */ }
  }
  /** 目前選定的孩子；沒有或已刪除時用第一位 */
  function currentChild() {
    return store.getChild(ui.current) || store.getChildren()[0] || null;
  }

  // ---------- 工具 ----------
  function h(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function signed(n) { return n > 0 ? '+' + n : String(n); }
  function signClass(n) { return n > 0 ? 'pos' : (n < 0 ? 'neg' : 'zero'); }
  function timeOf(ts) {
    var d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function dateLabel(key) {
    var today = store.today();
    var d = CGP.parseDateKey(key);
    var y = new Date(); y.setDate(y.getDate() - 1);
    if (key === today) return '今天';
    if (key === CGP.dateKey(y)) return '昨天';
    return (d.getMonth() + 1) + '/' + d.getDate() + '（' + WEEKDAYS[d.getDay()] + '）';
  }
  /**
   * 路由格式：#home、#child-<id>（任務）、#challenge-<id>、#shop-<id>（兌換）、#report（紀錄）、#rules、#rules-<分頁>
   * （只用英數與連字號，在各種嵌入環境都能正常運作；仍相容舊版 #/child/<id> 格式）
   */
  var tripTesting = false, climbTesting = false, wakeTesting = false, finaleTesting = false, railTesting = false, gemTesting = false, wpTesting = false, chTesting = false, thTesting = false;   // 2026-12-12 #trip-test 試玩進行中（render 會重跑，避免開兩次）
  function route() {
    var hs = location.hash.replace(/^#/, '');
    if (hs.charAt(0) === '/') {
      var parts = hs.split('/').filter(Boolean);
      return { name: parts[0] || 'home', arg: parts[1] || null };
    }
    if (hs === 'report') return { name: 'report', arg: null };
    if (hs === 'minigame-test') return { name: 'minigame-test', arg: null }; // 家長試玩小遊戲（不給星星、不算次數）
    if (hs === 'leaf-test') return { name: 'leaf-test', arg: null };         // 家長試玩木島「落葉找松果」
    if (hs === 'fish-test') return { name: 'fish-test', arg: null };         // 家長試玩水島「珊瑚灣撈魚趣」
    if (hs === 'gear-test') return { name: 'gear-test', arg: null };
    if (hs === 'find-test') return { name: 'find-test', arg: null };
    if (hs === 'claw-test') return { name: 'claw-test', arg: null };         // 家長試玩火島第 80 格「飛行夾爪娃娃機」（2026-12-01）         // 家長試玩火島第 30 格「放大鏡找出奇怪的黑塊」（2026-11-29）
    if (hs === 'flight-test') return { name: 'flight-test', arg: null };
    if (hs === 'academy-test') return { name: 'academy-test', arg: null };   // 家長試玩土島第 6 批「飛行學院」三項訓練＋學員證（2026-12-05，不存檔）     // 家長試玩土島「飛行學院」土島版（2026-12-05，不存檔、不開放）
    if (hs === 'base-test') return { name: 'base-test', arg: null };         // 家長試玩土島第一章「火星前進基地」精簡版（2026-12-06，不存檔）
    if (hs === 'market-test') return { name: 'market-test', arg: null };     // 家長試玩土島萊莫的超市（第 50、55 格；2026-12-07，不存檔）
    if (hs === 'kitchen-test') return { name: 'kitchen-test', arg: null };
    if (hs === 'resto-test') return { name: 'resto-test', arg: null };
    if (hs === 'trip-test') return { name: 'trip-test', arg: null };
    if (hs === 'wake-test') return { name: 'wake-test', arg: null };   // 2026-12-14 家長試玩幫小齒起床出門上學（js/wake.js，不存檔）
    if (hs === 'tea-test') return { name: 'tea-test', arg: null };
    if (hs === 'xmas-test') return { name: 'xmas-test', arg: null };   // 2026-12-23 聖誕活動試玩：假裝今天是活動日（js/xmas.js）
    if (hs === 'cook-test') return { name: 'cook-test', arg: null };   // 2026-12-21 家長試玩我的餐廳開店做菜（烤肉、蛋糕、章魚燒；js/cook.js，不存檔）
    if (hs === 'railgame-test') return { name: 'railgame-test', arg: null };
    if (hs === 'woodpecker-test') return { name: 'woodpecker-test', arg: null };
    if (hs === 'treehouse-test') return { name: 'treehouse-test', arg: null };   // 2026-12-19 家長試玩疊木頭蓋樹屋（js/treehouse.js，不存檔）
    if (hs === 'chorus-test') return { name: 'chorus-test', arg: null };   // 2026-12-19 家長試玩森林合唱團（js/chorus.js，不存檔）   // 2026-12-19 家長試玩啄木鳥幫樹抓蟲（js/woodpecker.js，不存檔）
    if (hs === 'gemsort-test') return { name: 'gemsort-test', arg: null };   // 2026-12-18 家長試玩分類寶石（js/gemsort.js，不存檔）   // 2026-12-18 家長試玩礦車轉軌道（js/railgame.js，不存檔）
    if (hs === 'finale-test') return { name: 'finale-test', arg: null };   // 2026-12-15 家長試玩第 100 格正式開幕（js/finale.js，不存檔）   // 2026-12-14 家長試玩第 97 格第 5 天做黃金珍珠奶茶（js/tea.js，不存檔）
    if (hs === 'climb-test') return { name: 'climb-test', arg: null };   // 2026-12-13 家長試玩爬樹洞（js/climb.js，12 層，不存檔）   // 2026-12-12 家長試玩土島第 97 格四島之旅（不存檔）   // 家長試玩土島第 95 格綠洲餐廳（2026-12-11，不存檔）   // 家長試玩土島小莉的料理教室（第 78 格；2026-12-09，不存檔）
    if (hs === 'tunnel-test') return { name: 'tunnel-test', arg: null };     // 家長試玩火島「火山隧道快車」灰盒原型（2026-12-02）
    if (hs === 'lava-test') return { name: 'lava-test', arg: null };         // 家長試玩火島「熔岩跳跳路」（2026-11-22）         // 家長試玩金島「齒輪小屋：吃飯好行為大挑戰」
    var m = hs.match(/^(child|rules|challenge|shop|adventure|map)(?:-(.+))?$/);
    if (!m) return { name: 'home', arg: null };
    return { name: m[1] === 'rules' ? 'settings' : m[1], arg: m[2] || null };
  }
  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }
  var toastTimer;
  function toast(msg, kind) {
    toastEl.textContent = msg;
    toastEl.className = 'toast ' + (kind || '') + (msg.indexOf('\n') >= 0 || msg.length > 28 ? ' multi' : '');   // 多行提示用圓角方框，不擠成一團
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, Math.max(1800, msg.length * 120));
  }
  /** App 內建確認對話框（取代瀏覽器原生 confirm，手機上較易閱讀，也能在嵌入環境運作） */
  function askConfirm(message, okLabel, danger) {
    return new Promise(function (resolve) {
      confirmEl.innerHTML = '<div class="confirm-box"><p class="confirm-msg">' + h(message).replace(/\n/g, '<br>') + '</p>' +
        '<div class="modal-actions"><button type="button" class="btn" data-no>取消</button>' +
        '<button type="button" class="btn ' + (danger ? 'danger-solid' : 'primary') + '" data-yes>' + h(okLabel || '確定') + '</button></div></div>';
      var settled = false;
      function done(v) {
        if (settled) return;
        settled = true;
        if (confirmEl.open) confirmEl.close();
        resolve(v);
      }
      confirmEl.querySelector('[data-yes]').onclick = function () { done(true); };
      confirmEl.querySelector('[data-no]').onclick = function () { done(false); };
      confirmEl.oncancel = function (e) { e.preventDefault(); done(false); };
      if (typeof confirmEl.showModal === 'function') confirmEl.showModal();
      else confirmEl.setAttribute('open', '');
    });
  }
  /** 只有「知道了」按鈕的訊息框 */
  function showInfo(title, message) {
    confirmEl.innerHTML = '<div class="confirm-box"><h2>' + h(title) + '</h2><p class="confirm-msg info-msg">' + h(message).replace(/\n/g, '<br>') + '</p>' +
      '<div class="modal-actions"><button type="button" class="btn primary" data-yes>知道了</button></div></div>';
    confirmEl.querySelector('[data-yes]').onclick = function () { confirmEl.close(); };
    confirmEl.oncancel = null;
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal();
    else confirmEl.setAttribute('open', '');
  }

  /** 確認後執行，錯誤以提示顯示 */
  function confirmThen(message, okLabel, danger, fn) {
    askConfirm(message, okLabel, danger).then(function (ok) {
      if (!ok) return;
      try { fn(); } catch (err) { toast(err.message, 'neg'); }
      render();
    });
  }

  /** 記錄後提示文字，例如「主動幫忙 +5 ⭐5」「好好表達心情 ⭐10」 */
  function recText(rec) {
    var p = (rec.points || !rec.stars) ? ' ' + signed(rec.points) : '';
    var m = rec.milestone || {};
    return rec.name + p + (rec.stars ? ' ⭐' + rec.stars : '') +
      (m.keys ? '・🎉 累計得分里程碑：得到 🔑 黃金鑰匙' + (m.keys > 1 ? ' ×' + m.keys : '') : '') +
      (m.chests ? '・🎁 地圖上會出現神祕寶箱' : '');
  }

  function avatar(child, size) {
    // 頭像 = 孩子選的冒險夥伴
    return '<span class="avatar ' + (size || '') + '" style="--c:' + h(child.color) + '">' +
      '<img src="images/characters/v2/' + h(charIdOf(child)) + '.webp" data-char="' + h(charIdOf(child)) + '" alt="" width="300" height="310" decoding="async"></span>';
  }
  function charIdOf(child) {
    return CGP.CHARACTER_IDS.indexOf(child.avatar) >= 0 ? child.avatar : CGP.CHARACTER_IDS[0];
  }
  /** 千分位，例如 3,409 */
  function num(n) { return Number(n).toLocaleString('en-US'); }
  /** 頭銜＋等級膠囊，例如「🏪 小小店長 Lv.5」 */
  function titlePill(child) {
    var lv = store.getLevel(child.id);
    return '<span class="title-pill">' + (child.badge ? '<i>' + h(child.badge) + '</i>' : '') +
      (child.title ? h(child.title) + ' ' : '') + '<b>Lv.' + lv.level + '</b></span>';
  }
  function freqText(f) {
    if (f.type === 'days') return '每週' + f.days.map(function (d) { return WEEKDAYS[d]; }).join('、');
    if (f.type === 'weeklyN') return '每週 ' + f.n + ' 次';
    return FREQ_LABELS[f.type];
  }
  function childIdsText(ids) {
    if (ids === 'all') return '全部孩子';
    if (!ids.length) return '⚠️ 未指定孩子';
    return ids.map(function (id) { var c = store.getChild(id); return c ? c.name : ''; }).filter(Boolean).join('、');
  }

  /** 搜尋：每個關鍵字都要出現在名稱中（不分大小寫） */
  function matchQuery(name, q) {
    var terms = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    var n = String(name).toLowerCase();
    return terms.every(function (t) { return n.indexOf(t) >= 0; });
  }
  /** 分組用的分數鍵：自填點數的項目自成一組 */
  function ptsKey(i) { return i.custom ? 'custom' : i.points; }
  function ptsKeyLabel(key) { return key === 'custom' ? '自填' : signed(key); }
  function ptsKeyClass(key, kind) { return key === 'custom' ? (kind === 'penalty' ? 'neg' : 'pos') : signClass(key); }
  /** 按鈕上的點數文字，例如「+5」「自填」「+5 ⭐5」「⭐10」 */
  function ptsLabel(i) {
    var p = i.custom ? '自填' : ((i.points === 0 && i.stars) ? '' : signed(i.points));
    return [p, i.stars ? '⭐' + i.stars : ''].filter(Boolean).join(' ');
  }
  /** 分數排序：加分由小到大（+3、+5、+10），扣分由輕到重（-3、-5、-10），自填排最後 */
  function byPoints(a, b) {
    var sa = a.kind === 'penalty' ? 1 : 0, sb = b.kind === 'penalty' ? 1 : 0;
    if (sa !== sb) return sa - sb;
    var ca = a.custom ? 1 : 0, cb = b.custom ? 1 : 0;
    if (ca !== cb) return ca - cb;
    var d = ca ? 0 : Math.abs(a.points) - Math.abs(b.points);
    return d || String(a.name).localeCompare(String(b.name), 'zh-Hant');
  }
  /** 依分數分組 */
  function groupByPoints(items) {
    var groups = [];
    items.slice().sort(byPoints).forEach(function (i) {
      var g = groups[groups.length - 1];
      var key = ptsKey(i);
      if (!g || g.key !== key || g.kind !== i.kind) { g = { key: key, kind: i.kind, items: [] }; groups.push(g); }
      g.items.push(i);
    });
    return groups;
  }

  // ---------- 畫面 ----------
  function render() {
    var r = route();
    var html, homeFresh = null;
    if (r.name === 'child' || r.name === 'challenge' || r.name === 'shop' || r.name === 'adventure' || r.name === 'map') {
      var child = store.getChild(r.arg);
      if (!child) { location.replace('#home'); return; }
      setCurrent(child.id);
      if (r.name === 'map' && store.canPlayToday(child.id)) store.placeMapChests(child.id);   // 下次冒險時神祕寶箱出現在前方
      var freshAch = document.getElementById('clear-screen') ? [] : store.checkAchievements(child.id);   // 先檢查成就，畫面才會顯示最新狀態
      html = r.name === 'child' ? renderChild(child) : r.name === 'challenge' ? renderChallenge(child)
        : r.name === 'shop' ? renderShop(child) : r.name === 'map' ? renderMap(child) : renderAdventure(child);
    } else if (r.name === 'settings') {
      html = store.isParentUnlocked() && ui.pinMode !== 'reset' ? renderSettings(r.arg || 'children') : renderPinGate();
      if (store.isParentUnlocked() && /^(bonus|penalty|task)$/.test(r.arg || '') && !store.data.flags.rulesSeen) store.setFlag('rulesSeen', true);
    } else if (r.name === 'report') {
      html = renderReport();
    } else if (r.name === 'xmas-test') {
      html = XMAS.testPage();
    } else {
      var homeFresh = store.getChildren().map(function (c) { return { child: c, list: store.checkAchievements(c.id) }; });   // 首頁成就欄顯示最新狀態
      html = renderHome();
    }
    if (r.name !== 'map') { ui.doorPick = null; ui.sceneView = null; ui.pawnHold = null; coachHide(); }
    if (r.name !== 'settings') {
      if (store.isParentUnlocked()) store.lockParent();   // 離開設定就上鎖
      ui.pinMode = null;
      html += bottomNav(r.name === 'adventure' || r.name === 'map' ? 'child' : r.name);
    }
    app.innerHTML = html;
    app.dataset.view = r.name;
    if (r.name === 'child' || r.name === 'adventure') { var cerId = r.arg; setTimeout(function () { maybeCeremony(cerId); }, 500); }   // 好習慣升級典禮
    alignHeroLinks();
    var notes = [];   // 同時有多則提示時合併顯示，避免互相蓋掉
    var sr = document.getElementById('story-reset');   // 離開地圖、或已經不用問了：收起「要不要重置任務」的詢問
    if (sr && (r.name !== 'map' || !store.storyResetOffer(r.arg))) { sr.remove(); document.body.classList.remove('pawn-acting'); }
    if (r.name === 'map') {
      setupMap(store.getChild(r.arg));
      videoPrefetch(r.arg);
      pawnIdle();
      if (!ui.busy) { var mc = store.getChild(r.arg); setTimeout(function () {
        if (ui.busy || route().name !== 'map' || route().arg !== mc.id) return;
        var mp = store.getPlayer(mc.id);
        if (mp.island === 'water' && !window.__cgpNoStory && store.canPlayToday(mc.id) && (!mp.water.welcomed || store.storyResetOffer(mc.id))) {   // 水島：漁夫迎接＋重置任務詢問
          ui.busy = true; waterWelcome(mc).then(function () { ui.busy = false; render(); }, function () { ui.busy = false; });
          return;
        }
        if (mp.island === 'earth' && !window.__cgpNoStory && store.canPlayToday(mc.id) && !store.storyResetOffer(mc.id) && store.waterTaskHere(mc.id) === 'earthBase') {   // 土島第 0 格：降落＋前進基地＋第二章（中途離開會接著演）
          ui.busy = true; EARTH.earthWelcome(mc).then(function () { ui.busy = false; render(); }, function () { ui.busy = false; render(); });
          return;
        }
        if (mp.island === 'fire' && !window.__cgpNoStory && store.canPlayToday(mc.id) && !mp.fire.intro) {   // 火島：洛洛登場（只播一次）
          ui.busy = true; FIRE.fireWelcome(mc).then(function () { ui.busy = false; render(); }, function () { ui.busy = false; });
          return;
        }
        if (store.pilotOnly(mc.id) && !window.__cgpNoStory && store.canPlayToday(mc.id) && ui.pilotAsked !== mc.id + store.today()) {   // 2026-12-20 全通後第 100 格：阿翔主動來問（每天進地圖一次）
          ui.pilotAsked = mc.id + store.today(); earthPilotTalk(mc); return;
        }
        if (!storyResetAsk(mc)) towerIntro(mc);
      }, 600); }
      if (!ui.busy) setTimeout(function () { if (route().name === 'map' && route().arg === r.arg && !ui.busy && !document.getElementById('water-talk') && !document.getElementById('party-shade')) coachShow(r.arg); }, 900);   // 新手引導
      if (store.takeChestHint(r.arg)) notes.push('✨ 附近似乎藏著神祕寶物……');
      var wp = store.getPlayer(r.arg); if (wp.island === 'wood' && wp.pos >= 70) preloadImages(WOOD_SLIDES.concat(GAME.waterOn && !!GAME.BOARDS.water ? waterArrivalAssets() : []), 20000);   // 快到樹洞了：先在背景載入滑梯圖＋水島開場要用的圖（2026-11-19 起第 70 格就開始）
    }
    if (r.name === 'home' && !store.data.flags.tourSeen && !onboardOff()) setTimeout(openTour, 300);   // 第一次打開：新手導覽
    if (r.name === 'minigame-test') openMinigame(null, null, { practice: true });
    if (r.name === 'leaf-test') openMinigame(null, null, { practice: true, leaf: true });
    if (r.name === 'fish-test' && !document.getElementById('mg')) openFishMinigame(null, null, { practice: true });
    if (r.name === 'lava-test' && !document.getElementById('mg')) openMinigame(null, null, { practice: true, lava: true });
    if (r.name === 'claw-test' && !document.getElementById('fire-claw')) FIRE.clawGame(null).then(function () { toast('🚁 8 塊碎片都回收了！（試玩，不會存檔）', 'pos'); location.replace('#home'); render(); });
    if (r.name === 'flight-test' && !document.getElementById('flight-game')) {
      import(new URL('js/flight/game.js', document.baseURI).href).then(function (m) {
        return m.open({ test: /[?&]test=1/.test(location.search), replay: true, sound: soundOn() });
      }).then(function (res) {
        if (res && res.outcome === 'completed') toast('🛩️ ' + ({ story: '主線任務版', challenge: '一般挑戰版', king: '👑 王者挑戰版' }[res.mode] || '') + (res.rescued ? '阿翔救援抵達，自己' : '') + '穿過 ' + res.passed + ' 個金環' + (res.assists ? '（阿翔幫忙 ' + res.assists + ' 次）' : '') + (res.mode === 'story' ? '（試玩，不會存檔）' : '：小遊戲會得到 ⭐' + GAME.flightStars(res.passed, res.mode) + (res.chest ? '、' + (res.chestKind === 'mystery' ? '神祕寶箱' : '一般寶箱') + ' ×1' : '') + '（試玩，不會存檔）'), 'pos');
        else if (res && res.outcome === 'error') toast('飛行學院打不開：' + (res.error || '請換瀏覽器再試'), 'neg');
        location.replace('#home'); render();
      }, function (err) { toast('飛行學院載入失敗：' + (err && err.message || err), 'neg'); location.replace('#home'); render(); });
    }
    if (r.name === 'academy-test' && !document.getElementById('academy-menu')) ACADEMY.testMenu().then(function () { location.replace('#home'); render(); });
    if (r.name === 'base-test' && !document.getElementById('base-menu')) EBASE.testMenu().then(function () { location.replace('#home'); render(); });
    if (r.name === 'market-test' && !document.getElementById('market-menu')) MARKET.testMenu().then(function () { location.replace('#home'); render(); });
    if (r.name === 'kitchen-test' && !document.getElementById('kitchen-menu')) KITCHEN.testMenu().then(function () { location.replace('#home'); render(); });
    if (r.name === 'tea-test' && !document.getElementById('tea-menu')) EARTH.teaTest().then(function () { location.replace('#home'); render(); });
    if (r.name === 'cook-test' && !cookTesting) {   // 先預載圖再開選單：用旗標避免預載中又開一次
      cookTesting = true;
      loadWait(COOK.assets(), { child: currentChild() })
        .then(function () { return COOK.testMenu(currentChild() || { name: '小朋友' }); }).then(function () { cookTesting = false; location.replace('#home'); render(); });
    }
    if (r.name === 'finale-test' && !document.getElementById('finale') && !document.getElementById('clear-screen') && !finaleTesting) { finaleTesting = true; EARTH.finaleTest().then(function () { finaleTesting = false; location.replace('#home'); render(); }); }
    if (r.name === 'resto-test' && !document.getElementById('resto-menu')) RESTO.testMenu(bizTest).then(function () { location.replace('#home'); render(); });
    if (r.name === 'climb-test' && !document.getElementById('climb') && !climbTesting && window.CGPClimb) {
      climbTesting = true;
      window.CGPClimb.play({ kidImg: 'images/characters/v2/' + GAME.CHARACTERS[0].id + '.webp', name: '小朋友', reduceMotion: reduceMotion, sound: soundOn(),
        firstFail: function (k) { return k === 'short' ? '太短了……沒關係，再試一次，長一點點！' : '太長了……沒關係，再試一次，短一點點！'; } })
        .then(function (r2) { climbTesting = false; toast('🎉 爬到頂了！爬了 ' + r2.levels + ' 層・掉了 ' + r2.fails + ' 根棍子', 'pos'); location.replace('#home'); render(); });
    }
    if (r.name === 'woodpecker-test' && !wpTesting && window.CGPWood) {
      wpTesting = true;
      window.CGPWood.testMenu().then(function (pick) {
        if (!pick) return null;
        if (preloadImages) preloadImages(window.CGPWood.assets(), 20000);
        return window.CGPWood.play({ mode: pick.mode, test: true, from: pick.from, seconds: window.__cgpQuickSec, name: '小朋友', reduceMotion: reduceMotion, sound: soundOn() }).then(function (r2) {
          var gs = r2.mode === 'king' ? '：小遊戲會得到 ⭐' + window.CGPWood.kingStars(r2.got) + (r2.got >= 30 ? '＋神祕寶箱' : '') : r2.mode === 'challenge' ? '：小遊戲會得到 ⭐' + GAME.goldGameStars(r2.levels, 'challenge') + (r2.levels >= 3 ? '＋一般寶箱' : '') : '';
          toast(r2.done ? '🐦 抓到 ' + r2.got + ' 隻蟲' + (r2.mode === 'king' ? '' : '・過了 ' + r2.levels + ' 關') + gs + '（試玩，不會存檔）' : '🐦 先玩到這裡：抓到 ' + r2.got + ' 隻蟲', r2.done ? 'pos' : '');
        });
      }).then(function () { wpTesting = false; location.replace('#home'); render(); });
    }
    if (r.name === 'treehouse-test' && !thTesting && window.CGPTreehouse) {
      thTesting = true;
      window.CGPTreehouse.testMenu().then(function (pick) {
        if (!pick) return;
        if (preloadImages) preloadImages(window.CGPTreehouse.assets(), 20000);
        return window.CGPTreehouse.play({ mode: pick.mode, test: true, from: pick.from, name: '小朋友', npc: '森林小精靈', reduceMotion: reduceMotion, sound: soundOn(), seconds: window.__cgpQuickSec, levelSeconds: window.__cgpThLevelSec }).then(function (r2) {
          if (r2.error) { toast(r2.error, 'neg'); return; }
          var kc = GAME.WOOD_GAMES.treehouse.king[0][0];
          var gs = r2.mode === 'king' ? '：小遊戲會得到 ⭐' + GAME.woodKingStars(r2.best, 'treehouse') + (r2.best >= kc ? '＋神祕寶箱' : '') : r2.mode === 'challenge' ? '：小遊戲會得到 ⭐' + GAME.treehouseStars(r2.scores) + (r2.scores.length >= 3 && r2.scores.every(function (x) { return x >= GAME.WOOD_GAMES.treehouse.tiers[0][0]; }) ? '＋一般寶箱' : '') : '';   // 2026-12-20 照每關相似度
          if (r2.done) toast('🏠 ' + (r2.mode === 'king' ? '和設計圖有 ' + r2.best + '% 像' : '過了 ' + r2.levels + ' 關') + gs + '（試玩，不會存檔）', 'pos');
        });
      }).then(function () { thTesting = false; location.replace('#home'); render(); });
    }
    if (r.name === 'chorus-test' && !chTesting && window.CGPChorus) {
      chTesting = true;
      window.CGPChorus.testMenu().then(function (pick) {
        if (!pick) return null;
        if (preloadImages) preloadImages(window.CGPChorus.assets(), 20000);
        return window.CGPChorus.play({ mode: pick.mode, test: true, from: pick.from, name: '小朋友', reduceMotion: reduceMotion, sound: soundOn() }).then(function (r2) {
          var kc = GAME.WOOD_GAMES.chorus.king[0][0];
          var gs = r2.mode === 'king' ? '：小遊戲會得到 ⭐' + GAME.woodKingStars(r2.best, 'chorus') + (r2.best >= kc ? '＋神祕寶箱' : '') : r2.mode === 'challenge' ? '：小遊戲會得到 ⭐' + GAME.goldGameStars(r2.levels, 'challenge') + (r2.levels >= 3 ? '＋一般寶箱' : '') : '';
          toast(r2.done ? '🎶 ' + (r2.mode === 'king' ? '最長記住 ' + r2.best + ' 個音' : '過了 ' + r2.levels + ' 關') + gs + '（試玩，不會存檔）' : '🎶 先玩到這裡', r2.done ? 'pos' : '');
        });
      }).then(function () { chTesting = false; location.replace('#home'); render(); });
    }
    if (r.name === 'railgame-test' && !railTesting && window.CGPRail) {
      railTesting = true;
      window.CGPRail.testMenu().then(function (pick) {
        if (!pick) return null;
        if (preloadImages) preloadImages(window.CGPRail.assets(), 20000);
        return window.CGPRail.play({ mode: pick.mode, test: pick.test, from: pick.from, speed: pick.speed, name: '小朋友', npc: '齒輪叔叔', reduceMotion: reduceMotion, sound: soundOn() }).then(function (r2) {
          var gs = r2.mode === 'challenge' || r2.mode === 'king' ? '：小遊戲會得到 ⭐' + GAME.goldGameStars(r2.levels, r2.mode) + (r2.levels >= 3 ? '＋' + (r2.mode === 'king' ? '神祕寶箱' : '一般寶箱') : '') : '';
          toast(r2.mode === 'switch' ? '🔧 轉轍器開場完成（試玩，不會存檔）' : r2.out ? '💎 寶石碎光了：過了 ' + r2.levels + ' 關' + gs + '（試玩，不會存檔）' : r2.done ? '🚃 礦車全部送到了！送對 ' + r2.right + ' 台・繞回來 ' + r2.wrong + ' 次' + gs + '（試玩，不會存檔）' : '🚃 先玩到這裡：送對 ' + r2.right + ' 台・繞回來 ' + r2.wrong + ' 次', r2.done ? 'pos' : '');
        });
      }).then(function () { railTesting = false; location.replace('#home'); render(); });
    }
    if (r.name === 'gemsort-test' && !gemTesting && window.CGPGem) {
      gemTesting = true;
      window.CGPGem.testMenu().then(function (pick) {
        if (!pick) return null;
        if (preloadImages) preloadImages(window.CGPGem.assets(), 20000);
        return window.CGPGem.play({ mode: pick.mode, from: pick.from, speed: pick.speed, name: '小朋友', npc: '大石叔叔', reduceMotion: reduceMotion, sound: soundOn() }).then(function (r2) {
          var gs = r2.mode === 'story' ? '' : '：小遊戲會得到 ⭐' + GAME.goldGameStars(r2.levels, r2.mode) + (r2.levels >= 3 ? '＋' + (r2.mode === 'king' ? '神祕寶箱' : '一般寶箱') : '');
          toast(r2.out ? '💎 寶石碎光了：過了 ' + r2.levels + ' 關' + gs + '（試玩，不會存檔）' : r2.done ? '💎 寶石全部分好了！放對 ' + r2.right + ' 顆・放錯再試 ' + r2.wrong + ' 次' + gs + '（試玩，不會存檔）' : '💎 先玩到這裡：放對 ' + r2.right + ' 顆', r2.done ? 'pos' : '');
        });
      }).then(function () { gemTesting = false; location.replace('#home'); render(); });
    }
    if (r.name === 'wake-test' && !document.getElementById('wake') && !wakeTesting && window.CGPWake) {
      wakeTesting = true;
      if (preloadImages) preloadImages(window.CGPWake.assets(), 20000);
      window.CGPWake.play({ kidImg: 'images/characters/v2/' + GAME.CHARACTERS[0].id + '.webp', name: '小朋友', reduceMotion: reduceMotion, sound: soundOn() })
        .then(function (r2) {
          wakeTesting = false;
          var how = { ok: '準時出門', light: '輕微遲到', severe: '嚴重遲到', error: '中斷了' }[r2.end] || '';
          toast('🏫 ' + window.CGPWake.fmt(r2.t) + ' 出門（' + how + '）・小齒抗拒 ' + r2.refused + ' 次・拖延 ' + r2.dawdle + ' 次' + (r2.perfect ? '・💛 耐心獎勵 ⭐+3（試玩不給）' : ''), r2.end === 'ok' ? 'pos' : '');
          location.replace('#home'); render();
        });
    }
    if (r.name === 'trip-test' && !document.getElementById('fire-s5') && !document.getElementById('earth-day') && !tripTesting) { tripTesting = true; EARTH.tripTest().then(function () { tripTesting = false; location.replace('#home'); render(); }); }
    if (r.name === 'tunnel-test' && !document.getElementById('tunnel-game') && window.CGPTunnel) {
      window.CGPTunnel.testMenu().then(function (mode) {
        if (!mode) { location.replace('#home'); render(); return; }
        return window.CGPTunnel.open({ mode: mode, sound: soundOn(), test: true }).then(function (res) {
          if (res.result !== 'quit' && res.result !== 'error') toast('🚙 ' + (res.result === 'rescue' ? '救援抵達' : '冒險成功') + '：⭐' + res.stars + (mode !== 'story' ? '、' + (res.chestKind === 'mystery' ? '神祕寶箱' : '一般寶箱') + ' ×' + res.chest : '') + '（試玩，不會存檔）', 'pos');
          location.replace('#home'); render();
        });
      });
    }
    if (r.name === 'find-test' && !document.getElementById('party-shade')) FIRE.findBlock().then(function () { toast('🎒 找到奇怪的黑塊了！（試玩，不會存進背包）', 'pos'); location.replace('#home'); render(); });
    if (r.name === 'gear-test' && !document.getElementById('mg')) GEAR.play(null, { practice: true }).then(function () { location.replace('#home'); render(); });
    if (r.name === 'adventure') showBlessings(r.arg);
    if (notes.length) toast(notes.join('\n'), 'pos');
    // 新解鎖的成就：星光成就劇場（已先寫入存檔，動畫中斷不影響）
    if (freshAch && freshAch.length) showAchTheater(child, freshAch);
    if (homeFresh) homeFresh.forEach(function (x) { if (x.list.length) showAchTheater(x.child, x.list); });
    if (r.name === 'settings') {
      var pi = app.querySelector('#pin-1'); if (pi) pi.focus();
      var at = app.querySelector('.tabs .tab.active'); if (at && at.parentNode.scrollTo) at.parentNode.scrollTo({ left: at.offsetLeft - 40 });   // 分頁多：目前分頁捲進畫面
    }
    if (ui.pulse) {
      var el = app.querySelector('.total-value');
      if (el) el.classList.add('pulse');
      ui.pulse = false;
    }
  }

  /** 插圖集中在 js/art.js（原創向量圖） */
  var ART = window.CGPArt;
  var MASCOT = ART.MASCOT;

  function sky(inner, small) {
    return '<header class="sky ' + (small ? 'sky-sm' : '') + '"><span class="cloud c1"></span><span class="cloud c2"></span>' + inner + '</header>';
  }
  /** 漂浮城堡＝設定按鈕（取代齒輪） */
  function gear(cls) {
    return '<a class="hero-link castle-link ' + (cls || 'gear') + '" href="#rules" aria-label="設定">' + ART.FLOAT_CASTLE + '<span class="hero-label">設定</span></a>';
  }
  /** 機器人吉祥物按鈕：在首頁時到冒險大廳，其他頁回首頁 */
  function mascotLink(onHome) {
    var c = currentChild() || store.getChildren()[0];
    var href = onHome ? (c ? '#adventure-' + c.id : '#home') : '#home';
    var label = onHome ? (c ? '冒險大廳' : '首頁') : '首頁';
    return '<a class="hero-link mascot-link" href="' + href + '" aria-label="' + (onHome ? label : '回首頁') + '">' + MASCOT + '<span class="hero-label">' + label + '</span></a>';
  }
  /** 右上角城堡（設定）和左上角機器人吉祥物對稱：同樣高度、同樣上緣、離右邊的距離＝機器人吉祥物離左邊的距離 */
  function alignHeroLinks() {
    var m = app.querySelector('.mascot-link img'), c = app.querySelector('.sky .castle-link');
    if (!m || !c) return;
    var sky = c.offsetParent || c.parentNode, sr = sky.getBoundingClientRect(), mr = m.getBoundingClientRect();
    if (!mr.height) return;
    var ci = c.querySelector('img, svg'), ratio = ci && ci.getAttribute('width') ? ci.getAttribute('width') / ci.getAttribute('height') : 242 / 256;
    var w = mr.height * ratio;
    c.style.width = w.toFixed(2) + 'px';
    c.style.top = (mr.top - sr.top).toFixed(2) + 'px';
    c.style.right = (mr.left - sr.left).toFixed(2) + 'px';
    var ml = app.querySelector('.mascot-link .hero-label'), cl = c.querySelector('.hero-label');
    if (ml && cl) { var cs = getComputedStyle(ml); cl.style.marginTop = cs.marginTop; cl.style.fontSize = cs.fontSize; }
    // 小孩頁面的「新增孩子」按鈕：和城堡中心對齊（在城堡正下方）
    var ak = app.querySelector('.add-kid');
    if (ak) {
      ak.style.marginRight = '';
      var ar = ak.getBoundingClientRect(), cr = c.getBoundingClientRect();
      var d = (ar.left + ar.right) / 2 - (cr.left + cr.right) / 2;
      if (Math.abs(d) > 0.5) ak.style.marginRight = d.toFixed(2) + 'px';
    }
    // 標題牌不可蓋到城堡：不夠寬時加大右側留白
    var hero = app.querySelector('.hero'), pl = hero && hero.querySelector('.plaque');
    if (hero && pl) {
      hero.style.paddingRight = '';
      var over = pl.getBoundingClientRect().right - (sr.right - (mr.left - sr.left) - w) + 4;
      if (over > 0) hero.style.paddingRight = (parseFloat(getComputedStyle(hero).paddingRight) + over) + 'px';
    }
  }
  /** 分頁標題木牌圖（2026-11-09 家長提供）：有圖的用圖，沒有的照舊用 CSS 畫的木牌；標題文字留給讀屏與測試 */
  var PLAQUE_IMG = { '親子集點冒險': 'images/plaque/home2.webp', '小孩': 'images/plaque/child.webp', '本週挑戰': 'images/plaque/challenge.webp',
    '獎勵兌換': 'images/plaque/shop.webp', '記分總覽': 'images/plaque/report.webp', '冒險大廳': 'images/plaque/lobby.webp' };
  var PLAQUE_WITH_SUB = { '親子集點冒險': true };   // 2026-11-09：首頁新木牌含星星與「完成任務・累積點數・解鎖獎勵」橫幅
  function plaque(title, sub) {
    var img = PLAQUE_IMG[title];
    if (img && PLAQUE_WITH_SUB[title]) sub = '';   // 圖上已經畫了副標題橫幅，不再疊程式畫的
    return '<div class="plaque' + (img ? ' has-img' : '') + '">' +
      (img ? '<h1 class="plaque-img"><img src="' + img + '" alt="" aria-hidden="true" width="840" height="270" decoding="async" draggable="false"><span class="sr-only">' + h(title) + '</span></h1>'
        : '<h1>' + h(title) + '</h1>') + (sub ? '<div class="ribbon">' + sub.split('・').map(function (t, i, arr) {
      // 只在「・」後面換行，避免把詞拆開
      return '<span class="nb">' + h(t) + (i < arr.length - 1 ? '・' : '') + '</span>';
    }).join('') + '</div>' : '') + '</div>';
  }

  /** 子頁面頂部：標題木牌＋孩子切換 */
  function pageHeader(title, child, tab) {
    var kids = store.getChildren();
    var sw = kids.length > 1 ? '<nav class="kid-switch' + (kids.length >= 4 ? ' many' : '') + '" aria-label="切換孩子">' + kids.map(function (c) {
      return '<a class="kid ' + (c.id === child.id ? 'active' : '') + '" href="#' + tab + '-' + h(c.id) + '" style="--c:' + h(c.color) + '">' +
        avatar(c, 'xs') + '<span class="kid-name">' + h(c.name) + '</span></a>';
    }).join('') + '</nav>' : '';
    // 小孩頁面：設定城堡下方放小的「新增孩子」按鈕（圖示＋文字），和切換孩子同一列靠右
    var add = tab === 'child' ? '<button type="button" class="add-kid" data-action="add-child" aria-label="新增孩子">' +
      '<span class="add-kid-icon" aria-hidden="true">🧒<i>＋</i></span><span>新增孩子</span></button>' : '';
    var row = sw || add ? '<div class="kid-row">' + (sw || '<span class="kid-row-fill"></span>') + add + '</div>' : '';
    return sky(mascotLink(false) + plaque(title) + gear() + row, true);   // 機器人吉祥物取代「‹」：回首頁
  }

  // 2026-11-09：底部導覽列改用家長提供的木製功能列＋五張透明圖示（images/nav/）；文字、通知數字由 HTML 顯示
  var NAV = [['home', 'images/nav/nav_home2.webp', '首頁'], ['child', 'images/nav/nav_child2.webp', '小孩'], ['challenge', 'images/nav/nav_challenge2.webp', '挑戰'],
    ['shop', 'images/nav/nav_rewards2.webp', '兌換'], ['report', 'images/nav/nav_records2.webp', '紀錄']];
  function bottomNav(active) {
    var c = currentChild();
    // 通知數字：和首頁「小孩」磚塊同一份資料（所有孩子今天還能完成的任務數）
    var left = store.getChildren().reduce(function (n, k) { return n + store.getTodayTasks(k.id).filter(function (t) { return t.status.canComplete; }).length; }, 0);
    return '<nav class="bottom-nav" aria-label="主要分頁">' + NAV.map(function (n) {
      var href = n[0] === 'home' ? '#home' : n[0] === 'report' ? '#report' : (c ? '#' + n[0] + '-' + c.id : '#home');
      var num = n[0] === 'child' && left ? '<span class="nav-num" aria-label="' + left + ' 項任務">' + (left > 99 ? '99+' : left) + '</span>' : '';
      return '<a class="nav-item ' + (active === n[0] ? 'active' : '') + '" href="' + href + '"' + (active === n[0] ? ' aria-current="page"' : '') + '>' +
        '<span class="nav-icon"><img src="' + n[1] + '" alt="" aria-hidden="true" width="256" height="256" decoding="async" draggable="false">' + num + '</span>' +
        '<span class="nav-label">' + n[2] + '</span></a>';
    }).join('') + '</nav>';
  }

  function progressBar(value, max, cls) {
    var pct = max > 0 ? Math.max(0, Math.min(100, Math.round(value / max * 100))) : 0;
    return '<span class="bar ' + (cls || '') + '"><i style="width:' + pct + '%"></i></span>';
  }

  function renderHome() {
    var children = store.getChildren();
    var range = window.CGPReport.periodRange('week', store.today());
    var cards = children.map(function (c) {
      var net = store.getTodayNet(c.id);
      return '<button class="child-card" data-action="open-child" data-id="' + h(c.id) + '" style="--c:' + h(c.color) + '">' +
        avatar(c, 'lg') +
        '<span class="child-card-body"><span class="child-name">' + h(c.name) + '</span>' + titlePill(c) + '</span>' +
        '<span class="points-box"><span class="child-total"><i class="coin" aria-hidden="true">點</i><b>' + num(store.getTotal(c.id)) + '</b> 點</span>' +
        '<span class="child-today ' + signClass(net) + '">' + (net > 0 ? '⬆ ' : '') + '今日 ' + signed(net) + '</span></span>' +
        (c.badge ? '<span class="card-deco" aria-hidden="true">' + h(c.badge) + '</span>' : '') +
        '</button>';
    }).join('');

    // 2026-11-09 家長決定：拿掉首頁的「小孩、本週挑戰、獎勵兌換、記分總覽」四個磚塊（和底部功能列重複）

    var goals = children.filter(function (c) { return c.weeklyGoal > 0; });
    var week = children.length ? '<section class="week-card"><div class="week-head"><h2>📅 本週進度 <small>（' + h(range.label.replace(/（.）/g, '')) + '）</small></h2></div>' +
      (goals.length ? goals.map(function (c) {
        var wn = store.getWeekNet(c.id);
        var leftPts = Math.max(0, c.weeklyGoal - wn);
        return '<div class="goal-row">' + avatar(c, 'sm') + '<b class="goal-name">' + h(c.name) + '</b>' +
          '<span class="goal-bar">' + progressBar(wn, c.weeklyGoal) + '<span class="goal-text">' + num(Math.max(0, wn)) + ' / ' + num(c.weeklyGoal) + ' 點</span></span>' +
          '<span class="goal-left">' + (leftPts ? '還差 ' + num(leftPts) : '🎉 達成') + '</span></div>';
      }).join('') : '<p class="muted small">到設定 → 孩子，設定「每週目標點數」就會在這裡顯示進度。</p>') +
      specialReminder(children) +
      '</section>' : '';

    return sky('<div class="hero">' + mascotLink(true) + plaque('親子集點冒險', '完成任務・累積點數・解鎖獎勵') + '</div>' + gear('island')) +
      '<main class="page home">' +
      (children.length
        ? '<div class="child-list">' + cards + '</div>'
        : '<div class="empty card"><p class="big-emoji">👋</p><p><b>還沒有孩子資料</b></p><p class="muted">先新增孩子，就可以開始記錄生活積分。</p></div>') +
      storageWarning() + onboardSteps(children) + gradReminders() + homeAchievements(children) + week + backupReminder() +
      (children.length ? '' : '<button class="btn add-child" data-action="add-child">＋ 新增孩子</button>') +   // 有孩子後改在小孩頁面右上角新增
      '</main>';
  }

  // ---------- 新手上手（2026-11-09 家長要求：分享給朋友時第一次用就上手） ----------
  function onboardOff() { return !!window.__cgpNoOnboard; }   // E2E 其他流程關掉，避免擋住點擊
  // ---------- 第一次進冒險地圖的新手引導（2026-11-19 家長）：能量星星 → 商店 → 買 6 面骰 → 擲骰 → 走格子 ----------
  // 進度存在 player.tutorial（'' → stars → shop → buy → roll → move → done）；每個孩子只跑一次，可以按「跳過」
  var COACH = {
    stars: { sel: '[data-testid=stars]', text: '這是你的<b>能量星星</b>⭐！做好事得到的分數，出發時會換成星星，用來在商店買道具。', btn: '知道了' },
    shop: { sel: '.map-shop', text: '點左下角的<b>商店</b>，用星星買骰子！', wait: true },
    buy: { sel: '#confirm [data-buy=d6]', text: '<b>新手任務</b>：用星星買一顆 <b>6 面骰</b>！完成就再送你 1 顆 🎁', wait: true, dialog: true },
    roll: { sel: '.dice-btn.d6', text: '點 <b>6 面骰</b>擲骰子！', wait: true },
    move: { sel: '#pawn', text: '擲出幾點就<b>往前走幾格</b>！停在寶箱、問號、遊戲機這些特別的格子，會發生驚喜喔。每天最多擲 3 次。', btn: '開始冒險！' }
  };
  var COACH_ORDER = ['stars', 'shop', 'buy', 'roll', 'move', 'done'];
  function coachStep(childId) {
    var p = store.getPlayer(childId);
    if (!p.tutorial) {   // 舊存檔：已經擲過骰子的孩子不再教
      var played = p.maxReached > 0 || p.goldClears > 0 || store.data.adventure.rolls.some(function (r) { return r.childId === childId; });
      store.setTutorial(childId, played ? 'done' : 'stars');
    }
    return p.tutorial;
  }
  function coachNext(childId, from) {
    if (coachStep(childId) !== from) return;
    var n = COACH_ORDER[COACH_ORDER.indexOf(from) + 1];
    if (n === 'buy' && !document.querySelector('#confirm [data-buy=d6]')) n = 'roll';
    store.setTutorial(childId, n);
    coachShow(childId);
  }
  /** 走完之後：等事件視窗、對話都關掉，再顯示「擲出幾點就走幾格」（最多等 30 秒） */
  function coachAfterMove(childId, n) {
    if (store.getPlayer(childId).tutorial !== 'move' || n > 40) return;
    var busy = ui.busy || document.getElementById('confirm').open || document.getElementById('party-shade') || document.getElementById('water-talk') || document.querySelector('.pilot-talk, .clear-screen, #mg');
    if (busy || route().name !== 'map') { setTimeout(function () { coachAfterMove(childId, n + 1); }, 800); return; }
    coachShow(childId);
  }
  function coachHide() { var o = document.getElementById('coach'); if (o) o.remove(); var r = document.querySelector('.coach-ring'); if (r) r.classList.remove('coach-ring'); }
  /** 在目前步驟的目標上畫光圈＋說明泡泡（地圖每次重畫後都會重新對準） */
  function coachShow(childId) {
    coachHide();
    if (window.__cgpNoCoach || !childId || onboardOff()) return;
    var st = coachStep(childId), c = COACH[st];
    if (!c || !store.canPlayToday(childId) || store.getPlayer(childId).pendingRoll) return;
    if (st !== 'buy' && route().name !== 'map') return;
    if (st === 'move' && document.body.classList.contains('pawn-acting')) return;
    var target = document.querySelector(c.sel);
    if (!target) return;
    target.classList.add('coach-ring');
    var box = document.createElement('div');
    box.id = 'coach'; box.className = 'coach' + (c.dialog ? ' in-dialog' : ''); box.setAttribute('role', 'status');
    box.innerHTML = '<p>' + c.text + '</p><div class="coach-acts">' + (c.btn ? '<button type="button" class="btn primary small" data-coach="next">' + c.btn + '</button>' : '') +
      '<button type="button" class="btn link small" data-coach="skip">跳過教學</button></div>';
    (c.dialog ? document.getElementById('confirm') : document.body).appendChild(box);
    var r = target.getBoundingClientRect(), vh = window.innerHeight, bh = box.offsetHeight;
    var top = r.top > vh / 2 ? r.top - bh - 14 : r.bottom + 14;   // 目標在下半部：泡泡放上面
    box.style.top = Math.max(8, Math.min(vh - bh - 8, top)) + 'px';
    box.classList.add(r.top > vh / 2 ? 'up' : 'down');
    box.style.setProperty('--ax', Math.max(20, Math.min(box.offsetWidth - 20, r.left + r.width / 2 - box.getBoundingClientRect().left)) + 'px');
    box.querySelector('[data-coach=skip]').onclick = function () { store.setTutorial(childId, 'done'); coachHide(); toast('之後也可以在設定裡重新看教學'); };
    var nb = box.querySelector('[data-coach=next]'); if (nb) nb.onclick = function () { coachNext(childId, st); };
  }

  /** 首頁「新手任務」：新增孩子 → 記一筆加分 → 進入今日冒險 → 擲一次骰子；全部完成或按「不用提示」就收起 */
  function onboardSteps(children) {
    if (!children.length || store.data.flags.tipsDone || onboardOff()) return '';
    var c = currentChild(), ad = store.data.adventure;
    var steps = [
      { done: true, text: '新增孩子', how: '' },
      { done: !!store.data.flags.rulesSeen, text: '設定加分扣分規則', how: '已先準備好常用規則，照你家的習慣改一改（第一次會請你設家長密碼）', href: '#rules-bonus' },
      { done: store.data.records.some(function (r) { return r.type === 'bonus' || r.type === 'task'; }), text: '記錄第一筆加分',
        how: '到「小孩」頁，點一個加分項目（例如「主動幫忙」）', href: '#child-' + c.id },
      { done: ad.settlements.length > 0, text: '進入今日冒險', how: '今天得分大於 0 後，在「小孩」頁按「進入今日冒險」，點數會換成能量星星（建議每天 ' + store.scalePoints(30) + ' 分以上再出發，' + (store.pointScale() * 5 <= 1 ? '1 分' : store.scalePoints(5) + ' 分') + '換 1 顆星，才買得起骰子）', href: '#child-' + c.id },
      { done: children.some(function (k) { return store.getPlayer(k.id).maxReached > 0; }), text: '在金島地圖擲一次骰子', how: '冒險大廳點孩子進入地圖，按骰子前進', href: '#adventure-' + c.id }
    ];
    var left = steps.filter(function (x) { return !x.done; }).length;
    return '<section class="panel onboard" data-testid="onboard"><div class="onboard-head"><h2>🧭 新手任務 <small>' + (steps.length - left) + ' / ' + steps.length + '</small></h2>' +
      '<button type="button" class="btn small" data-action="tips-done">' + (left ? '不用提示' : '收起') + '</button></div>' +
      (left ? '' : '<p class="onboard-all">🎉 全部完成了！之後每天記錄、出發冒險就可以囉。</p>') +
      '<ol class="onboard-list">' + steps.map(function (x) {
        var next = !x.done && x === steps.filter(function (y) { return !y.done; })[0];
        return '<li class="' + (x.done ? 'done' : next ? 'next' : '') + '"><span class="onboard-mark" aria-hidden="true">' + (x.done ? '✓' : '') + '</span>' +
          '<span class="onboard-text"><b>' + x.text + '</b>' + (next && x.how ? '<small>' + x.how + '</small>' : '') + '</span>' +
          (next && x.href ? '<a class="btn small primary" href="' + x.href + '">去做</a>' : '') + '</li>';
      }).join('') + '</ol>' +
      '<button type="button" class="onboard-replay" data-action="tour-replay">📖 再看一次玩法介紹</button></section>';
  }
  // ---------- 2026-12-23 機器貓「點點」出場（docs/MASCOT_DIANDIAN_PLAN.md） ----------
  var DD = { shop: 'images/mascot/diandian_shop.webp', guide: 'images/mascot/diandian_guide.webp', sleep: 'images/mascot/diandian_sleep.webp', jar: 'images/loading.webp' };
  /** 自動測試關掉點點（window.__cgpNoDiandian），避免擋住既有流程；點點另有專門測試 */
  function ddOn() { return !window.__cgpNoDiandian; }
  /** 點點說一句：頭像＋名字欄「點點」＋台詞（cls：額外樣式；extra：台詞下面的按鈕等） */
  function ddSay(pose, text, cls, extra, testid) {
    return '<div class="dd-say ' + (cls || '') + '"' + (testid ? ' data-testid="' + testid + '"' : '') + '><span class="dd-face" aria-hidden="true"><img src="' + DD[pose] + '" alt="" width="400" height="400" decoding="async" draggable="false"></span>' +
      '<span class="dd-bubble"><b class="dd-who">點點</b><span class="dd-line">' + text + '</span>' + (extra || '') + '</span></div>';
  }
  // A. 家長的導遊：設定頁每個分頁第一次打開時說明（說給爸爸媽媽聽，不叫孩子名字）
  var DD_TIPS = {
    children: '在這裡新增或修改孩子。每個孩子有自己的點數、星星和冒險進度喔！',
    bonus: '這些是可以加分的好行為，可以自己新增、改分數。勾「📋 每日任務」的會出現在孩子頁的今日任務。',
    penalty: '扣分項目放需要提醒的行為。扣分不用太重，重點是讓孩子知道怎麼做會更好。',
    challenge: '每週挑戰是一週內要達成的目標，例如這週自己整理書包 5 次，完成可以領獎章。',
    reward: '孩子用點數或能量星星兌換的真實獎勵，例如多看一集卡通、週末去公園。',
    scale: '依照你們家一天大概會得幾分來選，換星星和獎勵的換算會跟著調整。不確定就先用預設。',
    limits: '每天的冒險次數和道具上限，還有劇情動畫開關。建議維持預設，冒險才不會玩太久。',
    blessing: '想額外鼓勵孩子時，可以送寶箱、幸運星或「再來 3 次」，還能寫一句鼓勵的話；不會用到孩子的點數和星星。',
    backup: '資料只存在這支手機裡。記得定期備份，換手機時才能搬過去喔！'
  };
  function ddTipShown(tab) { return !!DD_TIPS[tab] && ddOn() && (ui.ddTipAgain === tab || !(store.data.flags.ddTips || {})[tab]); }
  function ddTipPanel(tab) {
    if (!ddTipShown(tab)) return '';
    return ddSay('guide', h(DD_TIPS[tab]), 'dd-tip', '<button type="button" class="btn small primary dd-ok" data-action="dd-tip-ok" data-tab="' + tab + '">知道了</button>', 'dd-tip');
  }
  function ddTipBtn(tab) {
    if (!DD_TIPS[tab] || !ddOn()) return '<span class="icon-btn"></span>';
    return '<button type="button" class="icon-btn dd-help" data-action="dd-tip-again" data-tab="' + tab + '" aria-label="點點說明這一頁" data-testid="dd-help"><img src="' + DD.guide + '" alt="" width="400" height="400" decoding="async"><i aria-hidden="true">?</i></button>';
  }
  // B. 寶物商店、星星商店的店長（只招呼和說明，價格、件數、上限都不改）
  function ddShopLine(child, kind, short, soldOut) {
    if (!ddOn()) return '';
    var said = ui.ddShop && ui.ddShop.childId === child.id && ui.ddShop.kind === kind && Date.now() - ui.ddShop.t < 15000 ? ui.ddShop.text : '';   // 剛換到東西才說「成交」
    var text = said ? said + (soldOut ? '<br>這週的寶物都換完囉，下週再來看看吧！' : '') : soldOut ? '這週的寶物都換完囉，下週再來看看吧！' : short ? '還差一點點，再加油存一下！' : '歡迎光臨！' + h(child.name) + '，今天想換什麼寶物？';
    return ddSay('shop', text, 'dd-shop', '', 'dd-shop');
  }
  // C. 進入今日冒險後：點數換成能量星星，存進罐子（約 2 秒，點一下略過；好幾個孩子一個畫面依序列出）
  function ddJar(rows) {
    return new Promise(function (resolve) {
      if (!ddOn() || !rows.length) { resolve(); return; }
      var still = reduceMotion || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), el = document.createElement('div');
      el.className = 'dd-jar' + (still ? ' still' : ''); el.id = 'dd-jar'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '存能量星星'); el.setAttribute('data-testid', 'dd-jar');
      var line = rows.length === 1 ? h(rows[0].name) + '今天存了 ' + rows[0].stars + ' 顆能量星星，出發冒險吧！' : '大家今天都存好能量星星了，出發冒險吧！';
      el.innerHTML = '<div class="dd-jar-box"><div class="dd-jar-art"><img src="' + DD.jar + '" alt="" width="512" height="512" draggable="false">' +
        (still ? '' : new Array(6).join('<i class="dd-fly" aria-hidden="true">⭐</i>')) + '</div>' +
        '<ul class="dd-jar-list">' + rows.map(function (r, i) {
          return '<li style="--i:' + i + '"><b>' + h(r.name) + '</b><span class="dd-plus" data-n="' + r.stars + '">⭐ +' + (still ? r.stars : 0) + '</span>' + (r.note ? '<small>' + h(r.note) + '</small>' : '') + '</li>';
        }).join('') + '</ul>' + ddSay('guide', line, 'dd-jar-say') + '<p class="dd-jar-skip">點一下繼續</p></div>';
      document.body.appendChild(el);
      var done = false, DUR = window.__cgpFastEnding ? 300 : 2200;
      function finish() { if (done) return; done = true; el.remove(); resolve(); }
      el.addEventListener('click', finish);
      var f0 = null;
      if (!still) requestAnimationFrame(function tick(ts) {   // 數字跟著跳（用畫面更新的時間，不受改時鐘影響）
        if (done) return;
        if (f0 === null) f0 = ts;
        var k = Math.min(1, (ts - f0) / (DUR * 0.6));
        el.querySelectorAll('.dd-plus').forEach(function (p) { p.textContent = '⭐ +' + Math.round(+p.getAttribute('data-n') * k); });
        if (k < 1) requestAnimationFrame(tick);
      });
      setTimeout(finish, DUR);
    });
  }
  // D. 骰子和前進道具都用完時的晚安提醒（每天自動跳一次；原本就有專門提示的狀況不跳）
  var DD_MOVE_ACTIONS = ['roll', 'use-skates', 'beluga-ride', 'pick-shoes', 'use-item', 'pick-door', 'pick-sub', 'pick-drone', 'pilot-call', 'open-book'];
  function ddNightCheck(child, tries) {
    if (!ddOn() || route().name !== 'map' || route().arg !== child.id) return;   // 已經換到別的孩子的地圖：不跳
    var hint = app.querySelector('.map-hint[data-dd-night]');
    if (!hint) return;
    var canMove = [].slice.call(app.querySelectorAll('.dice-bar .dice-btn, .item-bar .item-btn, .item-btn')).some(function (b) {
      return !b.disabled && DD_MOVE_ACTIONS.indexOf(b.getAttribute('data-action')) >= 0;
    });
    if (canMove || app.querySelector('[data-action=roll].btn.primary')) return;
    var mini = app.querySelector('.mg-resume'), chest = app.querySelector('.chest-btn:not([disabled])');
    if (!hint.querySelector('.dd-mini')) hint.insertAdjacentHTML('afterbegin', '<img class="dd-mini" src="' + DD.sleep + '" alt="" width="400" height="400" data-testid="dd-mini">');
    if (store.ddNightSeen(child.id)) return;
    var busy = ui.busy || confirmEl.open || modal.open || document.body.classList.contains('pawn-acting') || document.getElementById('dd-night') || document.querySelector('.xmas-say, #xmas-gift, #xmas-card');   // 聖誕老公公在說話、送禮時先等
    if (busy) { if ((tries || 0) < 20) setTimeout(function () { if (route().name === 'map') ddNightCheck(child, (tries || 0) + 1); }, 1500); return; }
    var more = mini ? '今天的小遊戲還可以玩一次喔！' : chest ? '背包裡還有寶箱可以打開喔！' : '';
    var el = document.createElement('div');
    el.className = 'dd-night'; el.id = 'dd-night'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '點點說晚安');
    el.innerHTML = ddSay('sleep', h(child.name) + '，今天的骰子和前進道具都用完囉！明天再來冒險吧，晚安～' + (more ? '<br>' + more : ''), 'dd-night-say',
      '<button type="button" class="btn primary small dd-ok" data-dd-ok>好</button>', 'dd-night');
    document.body.appendChild(el);
    el.querySelector('[data-dd-ok]').onclick = function () { store.markDdNight(child.id); el.remove(); };
  }

  /** 新增孩子後：引導家長把預設規則改成自己家的（先列出目前有哪些規則） */
  function rulesGuide() {
    if (confirmEl.open || modal.open) return;
    var items = store.data.items, cnt = function (k) { return items.filter(function (i) { return i.kind === k; }).length; };
    var sample = items.filter(function (i) { return i.kind !== 'penalty'; }).slice(0, 3).map(function (i) { return i.name; }).join('、');
    confirmEl.innerHTML = '<div class="confirm-box rules-guide" data-testid="rules-guide"><h2>📋 下一步：設定加分扣分</h2>' +
      (ddOn() ? ddSay('guide', '爸爸媽媽好！我是點點，住在右上角的漂浮城堡。先把加分扣分改成你們家的習慣吧！', 'dd-rules') : '') +
      '<p class="confirm-msg">已經先幫你準備了常用規則：<br><b>加分 ' + cnt('bonus') + ' 條、每日任務 ' + cnt('task') + ' 條、扣分 ' + cnt('penalty') + ' 條</b>' + (sample ? '<br><small>例如：' + h(sample) + '</small>' : '') +
      '<br><br>照你家的習慣改一改（名稱、點數都能改），孩子會更有感！<br><small>第一次進設定會請你設 4 位數家長密碼。</small></p>' +
      '<div class="modal-actions"><button type="button" class="btn" data-no>先用預設的</button><button type="button" class="btn primary" data-yes>去設定加扣分</button></div></div>';
    confirmEl.querySelector('[data-no]').onclick = function () { confirmEl.close(); };
    confirmEl.querySelector('[data-yes]').onclick = function () { confirmEl.close(); go('#rules-bonus'); };
    confirmEl.oncancel = null;
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal(); else confirmEl.setAttribute('open', '');
  }
  /** 手機種類：決定「加到主畫面」的教學步驟；已經從主畫面打開就不顯示 */
  function installGuide() {
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    if (standalone) return null;
    var ua = navigator.userAgent || '';
    var ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios) return { title: 'iPhone／iPad：加到主畫面', steps: ['用 Safari 打開這個網址', '點下方的「分享」按鈕（方框加向上箭頭）', '往下找「加入主畫面」，按「新增」'] };
    if (/android/i.test(ua)) return { title: 'Android：加到主畫面', steps: ['用 Chrome 打開這個網址', '點右上角「⋮」選單', '選「安裝應用程式」或「加到主畫面」'] };
    return { title: '電腦：安裝成 App', steps: ['用 Chrome 或 Edge 打開這個網址', '點網址列右邊的「安裝」圖示', '之後就能像 App 一樣打開'] };
  }
  /** 新手導覽：機器人吉祥物用幾張卡片介紹玩法；第一次打開自動出現，首頁新手任務與設定可以再看 */
  function openTour() {
    if (document.getElementById('tour')) return;
    var ig = installGuide();
    var cards = [
      { img: 'images/mascot.webp', title: '歡迎來到親子集點冒險！', lines: ['全家一起把好習慣變成冒險。', '資料只存在這支手機（或電腦）裡，不需要註冊帳號。'] },
      { img: 'images/nav/nav_child2.webp', title: '① 記錄生活點數', lines: ['在「小孩」頁點加分、扣分或每日任務，點數就會累積。', '點數可以到「兌換」換現實獎勵，例如看卡通、小點心。'] },
      { img: 'images/adv_map.webp', title: '② 出發今日冒險', lines: ['今天得分大於 0，就能「進入今日冒險」，點數會換成能量星星。', '在金島地圖擲骰子前進，有寶箱、機會、命運卡和小遊戲。'] },
      { img: 'images/float-castle.webp', title: '③ 家長設定', lines: ['右上角的城堡是「設定」：規則、獎勵、挑戰都可以自己改。', '建議先設家長密碼，並定期到「備份」下載備份檔。'] }
    ];
    if (ig) cards.push({ img: 'images/mascot.webp', emoji: '📲', title: ig.title, lines: ig.steps, ol: true, foot: '加到主畫面後，就能像 App 一樣全螢幕打開，也能離線使用。' });
    var noKids = !store.getChildren().length, i = 0;
    var dlg = document.createElement('dialog');
    dlg.id = 'tour'; dlg.className = 'tour';
    dlg.setAttribute('aria-labelledby', 'tour-title');
    function draw() {
      var c = cards[i], last = i === cards.length - 1;
      dlg.innerHTML = '<div class="tour-box" data-testid="tour">' +
        '<button type="button" class="tour-skip" data-tour="skip">略過</button>' +
        '<span class="tour-art">' + (c.emoji ? '<i aria-hidden="true">' + c.emoji + '</i>' : '<img src="' + c.img + '" alt="" aria-hidden="true" decoding="async">') + '</span>' +
        '<h2 id="tour-title">' + h(c.title) + '</h2>' +
        (c.ol ? '<ol class="tour-steps">' + c.lines.map(function (l) { return '<li>' + h(l) + '</li>'; }).join('') + '</ol>'
          : c.lines.map(function (l) { return '<p>' + h(l) + '</p>'; }).join('')) +
        (c.foot ? '<p class="tour-foot">' + h(c.foot) + '</p>' : '') +
        '<div class="tour-dots" aria-hidden="true">' + cards.map(function (x, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="tour-actions">' + (i ? '<button type="button" class="btn" data-tour="prev">上一步</button>' : '<span></span>') +
        '<button type="button" class="btn primary" data-tour="' + (last ? 'done' : 'next') + '">' + (last ? (noKids ? '開始：新增孩子' : '開始使用') : '下一步') + '</button></div></div>';
    }
    function finish(addKid) {
      store.setFlag('tourSeen', true);
      try { dlg.close(); } catch (e) { /* 已關閉 */ }
      dlg.remove();
      if (addKid) openChildForm();
    }
    dlg.addEventListener('click', function (e) {
      var t = e.target.closest('[data-tour]');
      if (!t) return;
      var a = t.getAttribute('data-tour');
      if (a === 'next') { i++; draw(); } else if (a === 'prev') { i--; draw(); }
      else finish(a === 'done' && noKids);
    });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); finish(false); });
    draw();
    document.body.appendChild(dlg);
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }

  /** 首頁：手機儲存空間不足（存不進去）或接近上限時警告 */
  function storageWarning() {
    if (store.storageError) {
      return '<section class="storage-warn error" data-testid="storage-warn"><b>⚠️ 資料存不進手機了！</b>' +
        '<small>手機瀏覽器的儲存空間已滿，最近的紀錄可能沒有存到。請立刻匯出備份，並聯絡協助整理資料。</small>' +
        '<button class="btn primary small" data-action="export">立即匯出備份</button></section>';
    }
    if (store.storageNearFull) {
      return '<section class="storage-warn" data-testid="storage-warn"><b>💾 資料量快到手機上限了（約 ' + Math.round(store.storageUsed / 52429) + '%）</b>' +
        '<small>請先匯出備份；之後可以考慮清理很久以前的紀錄。</small>' +
        '<button class="btn small" data-action="export">匯出備份</button></section>';
    }
    return '';
  }

  /** 首頁：超過 7 天沒匯出備份時提醒（匯出不改資料，不需家長密碼） */
  function backupReminder() {
    var b = store.getBackupStatus();
    if (!b.due) return '';
    return '<section class="backup-remind" data-testid="backup-remind"><span class="br-icon">💾</span>' +
      '<span class="br-main"><b>' + (b.never ? '還沒有備份過資料' : '已經 ' + b.days + ' 天沒有備份了') + '</b>' +
      '<small>資料只存在這支手機，換手機或清除瀏覽器資料會不見。匯出 JSON 後存到雲端硬碟或電腦。</small></span>' +
      '<span class="br-acts"><button class="btn primary small" data-action="export">立即匯出</button>' +
      '<button class="btn link small" data-action="snooze-backup">明天再提醒</button></span></section>';
  }

  /** 首頁：還沒完成的特殊任務提醒（點一下到該孩子的任務頁） */
  function specialReminder(children) {
    var rows = children.map(function (c) {
      var list = store.getSpecialTasks(c.id).filter(function (t) { return t.status === 'active'; });
      if (!list.length) return '';
      var last = list.map(function (t) { return t.endDate; }).sort()[0];
      return '<button class="special-remind" data-action="open-child" data-id="' + h(c.id) + '">' + avatar(c, 'sm') +
        '<span><b>' + h(c.name) + '：🔮 特殊任務 ' + list.length + ' 項</b><small>' + list.map(function (t) { return t.icon + ' ' + h(t.name); }).join('、') +
        '<br>最早 ' + shortDate(last) + ' 到期，完成各 +' + list[0].points + ' 點</small></span><i>›</i></button>';
    }).join('');
    return rows ? '<div class="special-reminders" data-testid="special-remind">' + rows + '</div>' : '';
  }

  /** 孩子頁上方的點數與等級卡 */
  function summaryCard(child) {
    var total = store.getTotal(child.id);
    var net = store.getTodayNet(child.id);
    var lv = store.getLevel(child.id);
    return '<section class="summary" style="--c:' + h(child.color) + '">' +
      '<div class="summary-top">' + avatar(child, 'md') +
      '<div class="summary-main"><div class="label">目前總點數</div><div class="total-value" data-testid="total">' + num(total) + '</div></div>' +
      '<div class="today"><div class="label">今日淨得分</div><div class="today-value ' + signClass(net) + '" data-testid="today">' + signed(net) + '</div></div></div>' +
      '<div class="level-row">' + titlePill(child) + progressBar(lv.earned - lv.current, lv.next - lv.current, 'lv') +
      '<small>再 ' + num(lv.next - lv.earned) + ' 點升 Lv.' + (lv.level + 1) + '</small></div>' +
      '</section>';
  }

  function renderChild(child) {
    var id = child.id;
    var tasks = store.getTodayTasks(id);
    var last = store.getLastRecord(id);
    var records = store.getRecords(id, ui.showAllRecords ? 0 : 8);
    var allCount = store.getRecords(id).length;
    var doneCount = tasks.filter(function (t) { return t.status.doneToday; }).length;

    var taskHtml = tasks.length ? tasks.map(taskButton).join('') : '<p class="muted small">今天沒有每日任務。可在設定的加分項目勾選「📋 每日任務」。</p>';

    var recHtml = records.length ? '<ul class="records">' + groupByDate(records).map(function (g) {
      return '<li class="rec-date">' + h(dateLabel(g.date)) + '</li>' + g.items.map(function (x) { return recordRow(x); }).join('');
    }).join('') + '</ul>' : '<p class="muted small">還沒有紀錄</p>';

    return pageHeader('小孩', child, 'child') +
      '<main class="page has-undo">' +
      adventureBanner(child) +
      summaryCard(child) +
      specialPanel(child) +
      '<section class="panel"><h2>📌 常用・今日任務' + (tasks.length ? ' <small>' + doneCount + '/' + tasks.length + '</small>' : '') + '</h2><div class="tasks">' + taskHtml + '</div></section>' +
      '<section class="panel scorer"><h2>✏️ 加分・扣分</h2>' +
      '<input type="search" id="score-search" class="search" data-search="score" placeholder="🔍 搜尋規定，例如：功課" ' +
      'autocomplete="off" enterkeyhint="search" value="' + h(ui.query) + '">' +
      '<div id="score-list">' + renderScoreList(id) + '</div></section>' +
      habitsPanel(child) +
      achievementDetails(child) + memoryPanel(child) +
      '<section class="panel"><h2>🕘 最近紀錄</h2>' + recHtml +
      (allCount > 8 ? '<button class="btn link" data-action="toggle-history">' +
        (ui.showAllRecords ? '只顯示最近幾筆' : '顯示全部 ' + allCount + ' 筆') + '</button>' : '') +
      '</section></main>' +
      '<div class="undo-bar"><button class="btn undo" data-action="undo"' + (last ? '' : ' disabled') + '>' +
      '<span class="undo-label">↶ 撤銷上一筆</span>' + (last ? '<small>' + h(last.name) + ' ' + signed(last.points) + '</small>' : '') +
      '</button></div>';
  }

  // ---------- 好習慣升級（graduation，2026-11-24 家長）----------
  /** 項目上的升級進度（正向文字；沒達標的週只是重新累積，不顯示失敗） */
  function gradMini(childId, itemId) {
    if (!childId || !store.getGradProgress) return '';
    var p = store.getGradProgress(childId, itemId);
    if (!p.eligible || p.status !== 'practice' || !p.streak) return '';   // 至少連續 1 週才顯示，避免每個按鈕都多一行
    var dots = '';
    for (var i = 0; i < p.need; i++) dots += i < p.streak ? '●' : '○';
    var txt = p.ready ? '🌟 準備升級！' : '🌱 ' + dots + ' 再 ' + p.left + ' 週升級';
    return '<small class="grad-mini' + (p.ready ? ' ready' : '') + '" data-testid="grad-mini">' + txt + '</small>';
  }
  function habitTitleHtml(t) {
    if (!t.title) return '';
    var ic = function (x, cls) { return x.img ? '<img class="' + cls + '" src="' + x.img + '" alt="" width="256" height="256" decoding="async" draggable="false">' : '<span class="' + cls + '" aria-hidden="true">' + x.icon + '</span>'; };
    return '<p class="habit-title" data-testid="habit-title">' + ic(t.title, 'ht-icon') + '<span class="ht-text"><small class="ht-kicker">好習慣稱號</small><b>' + h(t.title.name) + '</b>' +
      (t.next ? '<small>再升級 ' + (t.next.n - t.count) + ' 個好習慣 → ' + ic(t.next, 'ht-next') + ' ' + h(t.next.name) + '</small>' : '<small>最高稱號！</small>') + '</span></p>';
  }
  /** 孩子頁：已升級的好習慣＋好習慣稱號 */
  function habitsPanel(child) {
    var list = store.getGraduatedItems ? store.getGraduatedItems(child.id) : [];
    if (!list.length) return '';
    return '<section class="panel habit-panel" data-testid="habits"><h2>🏅 已升級的好習慣 <small>' + list.length + ' 個</small></h2>' +
      habitTitleHtml(store.getHabitTitle(child.id)) +
      '<div class="habit-list">' + list.map(function (x) {
        return '<div class="habit-row"><button type="button" class="habit-check' + (x.doneToday ? ' on' : '') + '" data-action="habit-done" data-id="' + h(x.item.id) + '" aria-pressed="' + x.doneToday + '">' +
          '<span class="check-box">' + (x.doneToday ? '✓' : '') + '</span><span class="habit-main"><b>' + h(x.item.name) + '</b><small>' +
          (x.doneToday ? '🌟 今天也做到了！' : '今天我也有做到 ✓') + '</small></span><span class="habit-badge">🏅 高手</span></button>' +
          '<button type="button" class="habit-back" data-action="grad-back" data-id="' + h(x.item.id) + '" aria-label="回到練習（家長）" title="回到練習（家長）">↺</button></div>';
      }).join('') + '</div><p class="muted small">升級的好習慣不再加分；按「今天我也有做到」會留下紀錄。</p></section>';
  }
  /** 家長首頁：達到升級條件的提醒 */
  function gradReminders() {
    var list = store.getGradReminders ? store.getGradReminders() : [];
    if (!list.length) return '';
    return '<section class="panel grad-remind" data-testid="grad-remind"><h2>🌟 好習慣升級 <small>給家長</small></h2>' + list.map(function (x) {
      var c = store.getChild(x.childId), da = ' data-id="' + h(x.itemId) + '" data-child="' + h(x.childId) + '"';
      return '<div class="grad-row">' + avatar(c, 'sm') + '<div class="grad-body"><p>' + h(c.name) + '的「' + h(x.name) + '」已連續 ' + x.weeks + ' 週完成 ' + x.avg + '%，要讓它升級嗎？</p>' +
        '<div class="grad-btns"><button type="button" class="btn small primary" data-action="grad-yes"' + da + '>升級</button>' +
        '<button type="button" class="btn small" data-action="grad-ask"' + da + '>先問問孩子</button>' +
        '<button type="button" class="btn small" data-action="grad-wait"' + da + '>再等等</button></div></div></div>';
    }).join('') + '</section>';
  }
  /** 需要家長密碼的對話框：resolve(form)；取消 resolve(null) */
  function parentDialog(title, bodyHtml, okLabel, testid) {
    return new Promise(function (resolve) {
      var needPin = !store.isParentUnlocked(), newPin = needPin && !store.hasParentPin();   // 還沒有家長密碼：在這裡設定一組
      confirmEl.innerHTML = '<form class="confirm-box parent-dlg"' + (testid ? ' data-testid="' + testid + '"' : '') + '><h2>' + h(title) + '</h2>' + bodyHtml +
        (needPin ? '<label class="field">' + (newPin ? '設定家長密碼（4 位數字，之後設定頁也用這組）' : '家長密碼') + '<input type="password" name="pin" inputmode="numeric" maxlength="4" autocomplete="off" required></label>' : '') +
        '<p class="form-error" hidden></p><div class="modal-actions"><button type="button" class="btn" data-no>取消</button><button type="submit" class="btn primary" data-yes>' + h(okLabel) + '</button></div></form>';
      var form = confirmEl.querySelector('form'), err = form.querySelector('.form-error'), settled = false;
      function done(v) { if (settled) return; settled = true; if (confirmEl.open) confirmEl.close(); resolve(v); }
      form.querySelector('[data-no]').onclick = function () { done(null); };
      confirmEl.oncancel = function (e) { e.preventDefault(); done(null); };
      form.onsubmit = function (e) {
        e.preventDefault();
        if (newPin) {
          try { store.setParentPin(form.elements.pin.value); } catch (e2) { err.textContent = e2.message; err.hidden = false; return; }
        } else if (needPin && !store.unlockParent(form.elements.pin.value)) { err.textContent = '家長密碼不正確'; err.hidden = false; return; }
        done(form);
      };
      if (!confirmEl.open) confirmEl.showModal();
    });
  }
  /** 家長動作做完就上鎖（在設定頁以外） */
  function parentDone() { if (route().name !== 'settings') store.lockParent(); }
  function gradConfirm(childId, itemId) {
    var c = store.getChild(childId), item = store.getItem(itemId), g = store._gradState(childId, itemId), rule = store.gradRule(itemId);
    var perWeek = Math.abs(item.points) * (rule ? (rule.mode === 'count' ? rule.n : rule.days.length) : 0);
    var inChallenge = store.data.challenges.some(function (x) { return x.metric === 'item' && x.itemId === itemId; });
    var body = '<p>「' + h(item.name) + '」升級後：</p><ul class="grad-list">' +
      '<li>不再加分，改成「今天我也有做到 ✓」（只留紀錄）</li>' +
      '<li>' + h(c.name) + '下次打開小孩頁或冒險時，會看到<b>升級典禮</b>和「' + h(item.name) + '高手」徽章</li>' +
      (g && g.chestGiven ? '' : '<li>送 1 個神祕寶箱（不用鑰匙）</li>') + '</ul>' +
      (perWeek ? '<p class="muted small">提醒：每週約少 ' + perWeek + ' 分加分，能量星星也會少一些；典禮後可以一起選分數更高的新挑戰。</p>' : '') +
      (inChallenge ? '<p class="muted small">⚠️ 這個項目在「本週挑戰」裡，升級後就不能再用它累積挑戰次數。</p>' : '') +
      '<label class="field">想對' + h(c.name) + '說的話（選填，會寫在升級獎狀上）<input type="text" name="note" maxlength="40" placeholder="例如：你每天都記得，好厲害！"></label>' +
      '<div class="grad-future" data-future="partner-house" hidden></div>';   // 預留：夥伴小屋裝飾（這次不做）
    parentDialog('🌟 讓「' + item.name + '」升級', body, '升級', 'grad-confirm').then(function (form) {
      if (!form) return;
      try {
        var res = store.graduate(childId, itemId, { note: form.elements.note.value });
        toast('🌟 ' + c.name + '的「' + item.name + '」升級了！' + (res.chest ? '已送神祕寶箱 🎁' : ''), 'pos');
      } catch (err) { toast(err.message, 'neg'); }
      parentDone(); render();
    });
  }
  /** 升級典禮：孩子下次打開小孩頁或冒險大廳時播一次 */
  var cerBusy = false;
  function maybeCeremony(childId) {
    if (cerBusy || ui.busy || window.__cgpNoCeremony || !store.getPendingCeremonies) return;
    var r = route();
    if ((r.name !== 'child' && r.name !== 'adventure') || r.arg !== childId) return;
    var list = store.getPendingCeremonies(childId);
    if (!list.length) return;
    if ((confirmEl && confirmEl.open) || (modal && modal.open) || document.getElementById('ach-theater') || theaterBusy) { setTimeout(function () { maybeCeremony(childId); }, 600); return; }
    cerBusy = true;
    showCeremony(store.getChild(childId), list[0]).then(function () { cerBusy = false; maybeCeremony(childId); });
  }
  function whenIdle(fn) {
    if (document.getElementById('ach-theater') || theaterBusy || (confirmEl && confirmEl.open)) { setTimeout(function () { whenIdle(fn); }, 400); return; }
    fn();
  }
  function longDate(key) { var p = String(key).split('-'); return p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日'; }
  function showCeremony(child, x) {
    return new Promise(function (resolve) {
      var g = x.state, item = x.item, name = item.name;
      var dlg = document.createElement('dialog');
      dlg.className = 'grad-cer';
      dlg.setAttribute('data-testid', 'grad-ceremony');
      dlg.innerHTML = '<div class="gc-stage"><div class="gc-confetti" aria-hidden="true">' + new Array(17).join('<i></i>') + '</div>' +
        '<h2>⭐ 升級典禮 ⭐</h2>' +
        '<div class="gc-buddy"><img class="gc-hero" src="images/habit/cert_' + h(charIdOf(child)) + '.webp" alt="" width="640" height="640" decoding="async" draggable="false" onerror="this.replaceWith(document.createRange().createContextualFragment(this.dataset.fb))" data-fb="' + h(avatar(child, 'lg')) + '">' +   // 2026-11-24 家長 Gemini 圖：夥伴拿獎狀恭喜（讀不到時改用圓形頭像）
          '<span class="gc-say">恭喜你，' + h(child.name) + '！</span></div>' +
        '<div class="gc-cert"><p class="gc-kicker">好習慣升級獎狀</p>' +
          '<p class="gc-item">「' + h(name) + '」</p><p class="gc-text">已經變成你的好習慣，升級成</p>' +
          '<p class="gc-badge"><img src="images/habit/badge_habit.webp" alt="" width="512" height="512" decoding="async">' + h(name) + '高手</p>' +
          (g.note ? '<p class="gc-note">' + h(g.note) + '</p>' : '') +
          '<p class="gc-date">' + longDate(g.graduatedAt) + '</p></div>' +
        (g.chestAt && g.chestAt === g.graduatedAt ? '<p class="gc-gift">🎁 神祕寶箱已經放進背包！（不用鑰匙）</p>' : '') +
        '<button type="button" class="btn primary block" data-gc="ok">太棒了！</button></div>';
      document.body.appendChild(dlg);
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      if (soundOn()) playFanfare();
      var closed = false;
      function close() {
        if (closed) return;
        closed = true;
        store.markCeremonySeen(child.id, item.id);
        try { dlg.close(); } catch (e) { /* 已關閉 */ }
        dlg.remove();
        var badge = store.getHabitBadges(child.id).filter(function (b) { return b.itemId === item.id; })[0];
        if (badge) showAchTheater(child, [badge]);
        whenIdle(function () { askNewChallenge(child, item).then(function () { render(); resolve(); }); });
      }
      dlg.querySelector('[data-gc=ok]').onclick = close;
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    });
  }
  /** 典禮後：要不要挑戰一個新任務？（建議點數比升級的項目高；可以略過） */
  function askNewChallenge(child, item) {
    var ideas = store.suggestChallenges(child.id, item.id);
    if (!ideas.length) return Promise.resolve();
    return new Promise(function (resolve) {
      confirmEl.innerHTML = '<div class="confirm-box new-ch" data-testid="new-challenge"><h2>🚀 要不要挑戰一個新任務？</h2>' +
        '<p class="muted small">和爸爸媽媽一起選一個，挑戰更難、分數更高！</p><div class="nc-list">' + ideas.map(function (x, i) {
          return '<button type="button" class="nc-opt" data-nc="' + i + '"><b>' + h(x.name) + '</b><span>+' + x.points + '</span></button>';
        }).join('') + '</div><div class="modal-actions"><button type="button" class="btn" data-no>先不用</button></div></div>';
      var settled = false;
      function done() { if (settled) return; settled = true; if (confirmEl.open) confirmEl.close(); resolve(); }
      confirmEl.querySelector('[data-no]').onclick = done;
      confirmEl.oncancel = function (e) { e.preventDefault(); done(); };
      Array.prototype.forEach.call(confirmEl.querySelectorAll('[data-nc]'), function (b) {
        b.onclick = function () {
          var idea = ideas[Number(b.getAttribute('data-nc'))];
          settled = true;
          parentDialog('🚀 新挑戰：' + idea.name, '<p>新增每日任務「' + h(idea.name) + '」+' + idea.points + ' 分，只給' + h(child.name) + '。</p>', '新增', 'new-challenge-ok').then(function (form) {
            if (form) {
              try { store.addChallengeItem(child.id, idea); toast('🚀 新挑戰：' + idea.name + ' +' + idea.points, 'pos'); } catch (err) { toast(err.message, 'neg'); }
              parentDone();
            }
            resolve();
          });
        };
      });
      if (!confirmEl.open) confirmEl.showModal();
    });
  }

  /** Phase 4 命運卡得到的特殊任務：可勾選完成（+20 點），再點一次取消勾選；今天完成的仍顯示打勾 */
  function specialPanel(child) {
    var today = store.today();
    var list = store.getSpecialTasks(child.id).filter(function (t) {
      if (t.status === 'active') return true;
      if (t.status !== 'done') return false;
      var r = store.getSpecialDoneRecord(t.id);
      return r && r.date === today;
    });
    if (!list.length) return '';
    return '<section class="panel special-panel" data-testid="special"><h2>🔮 特殊任務 <small>命運卡・完成 +20 點</small></h2><div class="special-list">' +
      list.map(function (t) {
        var done = t.status === 'done';
        return '<div class="special-row ' + t.status + '" data-special="' + h(t.id) + '">' +
          '<button class="special-check' + (done ? ' on' : '') + '" data-action="special-toggle" data-id="' + h(t.id) + '" aria-pressed="' + done + '" aria-label="' + (done ? '取消完成' : '完成') + '：' + h(t.name) + '">' +
          '<span class="check-box">' + (done ? '✓' : '') + '</span><span class="special-icon">' + t.icon + '</span>' +
          '<span class="special-main"><b>' + h(t.name) + '</b><small>' + (done ? '✅ 今天完成了' : '⏳ 到 ' + shortDate(t.endDate) + ' 前完成') + '</small></span>' +
          '<span class="special-pts">+' + t.points + '</span></button>' +
          (done ? '' : '<button class="special-cancel" data-action="special-cancel" data-id="' + h(t.id) + '" aria-label="取消這個特殊任務" title="取消這個特殊任務">✕</button>') + '</div>';
      }).join('') + '</div></section>';
  }
  /** 2026-11-08 → 11/8 */
  function shortDate(key) { var p = key.split('-'); return Number(p[1]) + '/' + Number(p[2]); }

  // ---------- 冒險（Phase 2） ----------
  /** 孩子任務頁最上方的冒險入口 */
  function adventureBanner(child) {
    var st = store.getAdventureStatus(child.id);
    if (st.settled) {
      var x = st.settlement;
      var endedToday = store.isAdventureEnded(child.id);
      return '<section class="adv-banner is-settled" data-testid="adventure">' +
        '<span class="adv-icon">' + (endedToday ? '🏁' : '<img class="adv-icon-img" src="images/adv_map.webp" alt="" aria-hidden="true" width="256" height="256" decoding="async">') + '</span><div class="adv-text"><b>' + (endedToday ? '今日冒險已結束' : '今日冒險已出發') + '</b>' +
        '<small>今天得到 ⭐' + x.stars + ' 能量星星' + (x.bonusStars ? '（含額外 ⭐' + x.bonusStars + '）' : '') + '</small></div>' +
        '<a class="btn primary" href="#adventure-' + h(child.id) + '">進入冒險大廳</a></section>';
    }
    if (!st.unlocked) {
      return '<section class="adv-banner is-locked" data-testid="adventure">' +
        '<span class="adv-icon">🔒</span><div class="adv-text"><b>今日冒險尚未解鎖</b>' +
        '<small>今日淨得分 ' + signed(st.net) + '，大於 0 就能出發' + (st.previewBonus ? '・待發額外 ⭐' + st.previewBonus : '') + '</small></div>' +
        '<button class="btn" disabled>進入今日冒險</button></section>';
    }
    return '<section class="adv-banner is-ready" data-testid="adventure">' +
      '<span class="adv-icon">🔓</span><div class="adv-text"><b>今日冒險已解鎖！</b>' +
      '<small>現在出發可得 ⭐' + st.previewStars + (st.previewBonus ? '（今日 ⭐' + st.previewBase + '＋額外 ⭐' + st.previewBonus + '）' : '') + '</small></div>' +
      '<button class="btn primary" data-action="enter-adventure">進入今日冒險</button></section>';
  }

  var CHEST = ART.CHEST;

  /** 五座島：冒險大廳的地圖關卡卡依孩子所在島嶼（players[id].island）顯示對應插圖 */
  var ISLANDS = [
    // 2026-12-20 大廳插圖第 2 版（docs/art/LOBBY_ISLANDS_ART_PROMPTS.md；換新檔名讓圖片快取立刻生效，舊圖確認後再清）
    { id: 'gold', name: '金島', color: '#ffd23f', webp: 'images/islands/gold_v3.webp', jpg: 'images/islands/gold_v3.webp', alt: '機器人吉祥物和齒輪叔叔在金島海邊，有金幣寶箱、礦坑、礦車、大齒輪、石橋、齒輪小屋和漂浮城堡' },
    { id: 'wood', name: '木島', color: '#5cbf4a', webp: 'images/islands/wood_v3.webp', jpg: 'images/islands/wood_v3.webp', alt: '機器人吉祥物和森林小精靈在木島森林，有大樹上的樹屋、吊橋、小瀑布、蘑菇、森林動物和漂浮城堡' },
    { id: 'water', name: '水島', color: '#3fb6e8', webp: 'images/islands/water_v3.webp', jpg: 'images/islands/water_v3.webp', alt: '機器人吉祥物和漁夫爺爺在水島海邊，有木頭碼頭、小船、珊瑚、小白鯨、瀑布、彩虹和漂浮城堡' },
    { id: 'fire', name: '火島', color: '#ff6a3d', webp: 'images/islands/fire_v3.webp', jpg: 'images/islands/fire_v3.webp', alt: '機器人吉祥物和洛洛在火島村莊，有營火廣場、紅屋頂小房子、火箭發射台、冒煙的大火山和漂浮城堡' },
    { id: 'earth', name: '土島', color: '#b07a4a', webp: 'images/islands/earth_v3.webp', jpg: 'images/islands/earth_v3.webp', alt: '機器人吉祥物和尼尼在火星綠洲小鎮，有綠洲餐廳、超市、飛行學院、前進基地、火箭、彩虹和漂浮城堡' }
  ];
  function islandOf(childId) {
    var id = store.getPlayer(childId).island;
    return ISLANDS.filter(function (is) { return is.id === id; })[0] || ISLANDS[0];
  }
  var DICE_COST = 5; // Phase 3 規格：6 面骰 5 星
  /** 2026-12-15 五島全通稱號（大廳名字旁）：「🏆 五島冒險王」 */
  function fiveTitle(childId) {
    var t = store.getPlayer(childId).title;
    return t ? '<span class="five-title" data-testid="five-title">🏆 ' + h(t) + '</span>' : '';
  }

  function renderAdventure(child) {
    var st = store.getAdventureStatus(child.id);
    var x = st.settlement;
    var kids = store.getChildren();

    // 1. Hero header
    var hero = '<header class="sky adv-hero"><span class="cloud c1"></span><span class="cloud c2"></span>' +
      '<div class="adv-hero-main">' + mascotLink(false) + plaque('冒險大廳', '完成任務・累積星星・解鎖新冒險') + '</div>' +
      gear('float-island') + '</header>';

    // 2. 角色切換 tab
    var tabs = '<nav class="hero-tabs" aria-label="切換孩子">' + kids.map(function (c) {
      var on = c.id === child.id;
      return '<a class="hero-tab ' + (on ? 'active' : '') + '" href="#adventure-' + h(c.id) + '" style="--c:' + h(c.color) + '"' + (on ? ' aria-current="true"' : '') + '>' +
        avatar(c, 'md') + '<span class="hero-tab-text"><b>' + (on ? '👑 ' : '') + h(c.name) + '</b>' + fiveTitle(c.id) +
        '<small>' + h((c.title ? c.title + ' ' : '') + 'Lv.' + store.getLevel(c.id).level) + '</small></span></a>';
    }).join('') + '</nav>';

    // 3. 夥伴＋能量星星主卡
    var bal = st.balance;
    var toNext = DICE_COST - (bal % DICE_COST);
    var hint = bal >= DICE_COST
      ? '可以換 ' + Math.floor(bal / DICE_COST) + ' 顆 6 面骰 🎲'
      : '再 <b>' + toNext + '</b> 顆星可以換一顆 6 面骰 🎲';
    var starCard = '<section class="star-card" style="--c:' + h(child.color) + '">' +
      '<button class="partner" data-action="pick-character" aria-label="更換頭像"><span class="partner-ring">' + characterArt(child) + '</span>' +
      '<span class="partner-tag">' + h(child.name) + ' ✎</span></button>' +
      '<div class="star-main"><span class="star-label">' + h(child.name) + '的能量星星</span>' +
      '<b class="star-value" data-testid="stars"><span class="big-star">' + STAR_IMG + '</span> ' + num(bal) + '</b>' +
      '<span class="star-hint">' + hint + '</span>' + progressBar(bal % DICE_COST, DICE_COST, 'star') + '</div>' +
      '<span class="chest-deco" aria-hidden="true"><small>快去收集吧！</small>' + CHEST + '</span></section>';

    // 4. 精簡結算摘要＋可展開紀錄
    var summary;
    if (x) {
      summary = '<div class="adv-status ok"><span class="sum-state"><i>✅</i>今日已結算</span>' +
        '<span class="sum-cell"><small>淨得分</small><b class="pos">' + signed(x.net) + '</b></span>' +
        '<span class="sum-cell"><small>獲得星星</small><b class="gold">' + STAR_IMG + x.stars + '</b>' + (x.bonusStars ? '<small>含額外 ' + x.bonusStars + '</small>' : '') + '</span>' +
        (store.isRestoDay(child.id) ? '<span class="sum-cell"><small>🍽️ 餐廳日換到</small><b class="gold">🪙' + store.getPlayer(child.id).restoDay.coins + ' 元</b><small>用掉 ⭐' + store.getPlayer(child.id).restoDay.stars + '</small></span>' : '') + '</div>';
    } else if (st.unlocked) {
      summary = '<div class="adv-status ready"><span class="sum-state"><i>🔓</i>今日冒險已解鎖</span>' +
        '<span class="sum-cell"><small>淨得分</small><b class="pos">' + signed(st.net) + '</b></span>' +
        '<span class="sum-cell"><small>可得星星</small><b class="gold">' + STAR_IMG + st.previewStars + '</b></span>' +
        '<button class="btn primary sum-cta" data-action="enter-adventure">結算並出發</button></div>';
    } else {
      summary = '<div class="adv-status locked"><span class="sum-state"><i>🔒</i>今日冒險尚未解鎖</span>' +
        '<span class="sum-cell"><small>淨得分</small><b>' + signed(st.net) + '</b></span>' +
        '<span class="sum-note">大於 0 就能出發</span></div>';
    }
    var history = store.data.adventure.settlements.filter(function (s) { return s.childId === child.id; })
      .slice().sort(function (a, b) { return b.date < a.date ? -1 : 1; }).slice(0, 14);
    // 結算紀錄放在摘要卡裡，點了才展開
    var log = '<details class="settle-log" id="settle-log"' + (ui.logOpen ? ' open' : '') + '><summary>📜 查看結算紀錄 <span>' + history.length + ' 筆</span></summary>' +
      (history.length ? '<ul class="records">' + history.map(function (s) {
        return '<li class="rec"><span class="rec-time">' + h(dateLabel(s.date)) + '</span>' +
          '<span class="rec-name">淨得分 ' + signed(s.net) + (s.bonusStars ? ' <small class="tag tag-star">額外 ⭐' + s.bonusStars + '</small>' : '') + '</span>' +
          '<span class="pts star">⭐' + s.stars + '</span></li>';
      }).join('') + '</ul>' : '<p class="muted small">還沒有結算紀錄</p>') + '</details>';

    // 5. 地圖關卡卡
    var isl = islandOf(child.id);
    var map = '<section class="map-card" data-island="' + isl.id + '">' +
      '<div class="map-art"><picture><source srcset="' + isl.webp + '" type="image/webp">' +
      '<img src="' + isl.jpg + '" alt="' + h(isl.alt) + '" width="1200" height="675" loading="lazy" decoding="async"></picture></div>' +
      '<div class="map-info">' +
      '<p>擲骰子、走格子、開寶箱！目前在第 ' + store.getPlayer(child.id).pos + ' / ' + (store.getBoard(child.id).tiles.length - 1) + ' 格</p>' +
      (store.isAdventureEnded(child.id)
        ? '<span class="lock-pill">🏁 今天的冒險已結束</span><button class="btn primary map-cta" data-action="show-summary">📋 查看今日小結</button>' +
          '<a class="btn small map-view-link" href="#map-' + h(child.id) + '">看地圖</a>'
        : (x ? '<span class="lock-pill open">🔓 今天可以玩</span>' : '<span class="lock-pill">🔒 先進入今日冒險</span>') +
          (store.isRestoDay(child.id) ? '<span class="lock-pill open" data-testid="resto-day">🍽️ 今天是餐廳日・明天再去冒險</span><button type="button" class="btn primary map-cta" data-action="my-resto">去我的餐廳 ›</button>'
        : x ? '<a class="btn primary map-cta" href="#map-' + h(child.id) + '">開始冒險 ›</a>'
            : '<button class="btn primary map-cta" disabled>開始冒險 ›</button>')) + '</div>' +
      '<span class="compass" aria-hidden="true">🧭</span></section>' +
      (store.getPlayer(child.id).story.resto3 ? '<button type="button" class="btn my-resto" data-action="my-resto" data-testid="my-resto">🍽️ 我的餐廳<small>🪙 島幣 ' + store.getPlayer(child.id).coins + ' 元' + (store.getPlayer(child.id).restoDeco.gift ? '' : '・🎁 有一樣裝飾可以領') + '</small></button>' : '') +   // 2026-12-12 第 95 格做完才有
      proButton(child) +
      '<div class="island-dots" aria-label="五座島">' + ISLANDS.map(function (is) {
        return '<span class="dot ' + (is.id === isl.id ? 'active' : '') + '" data-island="' + is.id + '" style="--d:' + is.color + '" title="' + is.name + '"></span>';
      }).join('') + '</div>';

    summary = summary.replace(/<\/div>$/, log + '</div>');
    return hero + '<main class="page adventure">' + tabs + starCard + summary + map + '</main>';
  }

  // ---------- 小小職人（2026-12-20 第 2a 批；docs/earth/LITTLE_PRO_PLAN.md 第 9 節） ----------
  /** 冒險大廳「🧑‍🍳 小小職人」按鈕：五島全通後才有 */
  function proButton(child) {
    var ps = store.proState(child.id);
    if (!ps.show) return '';
    var P = ps.paidPlace && GAME.JOB.PLACES[ps.paidPlace];
    return '<button type="button" class="btn my-resto little-pro" data-action="little-pro" data-testid="little-pro">🧑‍🍳 小小職人<small>' +
      (ps.can ? '今天可以打工 1 次・做完 🪙 ' + GAME.JOB.PAY + ' 元' : P ? '今天當過' + h(P.job || P.name) + '了，明天再來' : h(ps.why)) + '・島幣 ' + ps.coins + ' 元</small></button>';
  }
  /** 每個職業的帶頭人（開場、發薪） */
  var PRO_NPC = {
    market: { who: '萊莫', img: 'images/earth/npc/lemo_wave.webp' },
    train: { who: '洛洛', img: 'images/fire/npc/lolo_happy.webp' },
    fish: { who: '漁夫爺爺', img: 'images/water/npc/fisherman.webp' },
    gearmom: { who: '小齒媽媽', img: 'images/gold/gear-house/mom.webp' },
    pilot: { who: '阿翔教官', img: 'images/gold/pilot2.webp' },   // 2026-12-20 第 2b 批
    diver: { who: '伊格尼', img: 'images/fire/npc/igni_calm2.webp' },
    miner: { who: '齒輪叔叔', img: 'images/gold/technician2.webp' },
    gemcut: { who: '大石叔叔', img: 'images/gold/miner.webp' },
    builder: { who: '森林小精靈', img: 'images/wood/elf.webp' }
  };
  /** 2026-12-20 職業選單的圖：免費職業 job_<代號>、要買工具的職業用工具圖 tool_<工具>（images/pro/，不放 SHELL；家長圖） */
  function proImg(k) {
    var P = GAME.JOB.PLACES[k];
    return '<img class="pro-img" src="images/pro/' + (P.tool ? 'tool_' + P.tool : 'job_' + k) + '.webp" alt="" aria-hidden="true" width="256" height="256" decoding="async" draggable="false">';
  }
  /** 職業選單：照島分組；回傳選到的職業代號（不選＝null） */
  function proMenu(child) {
    return new Promise(function (resolve) {
      var ps = store.proState(child.id), J = GAME.JOB;
      var el = document.createElement('div');
      el.className = 'pilot-talk pro-menu'; el.id = 'pro-menu';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '小小職人');
      el.innerHTML = '<div class="pro-box"><h2>🧑‍🍳 小小職人</h2>' +
        '<p class="pro-note">' + (ps.can ? h(child.name) + '，今天想做什麼工作？所有工作一天合起來 1 次，做完 🪙 ' + J.PAY + ' 元。' : h(ps.why) + '。') + '</p>' +
        '<p class="pilot-coins">🪙 島嶼幣 ' + ps.coins + ' 元</p>' +
        J.MENU.map(function (g) {
          return '<section class="pro-isle" data-island="' + g.island + '"><h3>' + h(g.name) + '</h3><div class="pro-jobs">' + g.jobs.map(function (k) {
            var P = J.PLACES[k], done = ps.paidPlace === k, st = store.jobState(child.id, k), T = P.tool && J.TOOLS[P.tool];
            if (T && !st.own) return '<button type="button" class="pro-job buy" data-buy="' + P.tool + '" data-testid="pro-buy-' + k + '">' + proImg(k) + '<b>' + h(P.job) + '</b><small>要' + h(T.name) + '・🪙 ' + J.TOOL_PRICE + ' 元買</small></button>';
            if (!st.ready) return '<button type="button" class="pro-job need" disabled aria-disabled="true" data-testid="pro-' + k + '">' + proImg(k) + '<b>' + h(P.job) + '</b><small>' + h(P.needTxt) + '</small></button>';
            return '<button type="button" class="pro-job" data-pro="' + k + '" data-testid="pro-' + k + '"' + (ps.can ? '' : ' disabled') + '>' + proImg(k) + '<b>' + h(P.job) + '</b><small>' + (done ? '✅ 今天做過了' : h(P.name) + '・🪙 ' + P.pay + ' 元') + '</small></button>';
          }).join('') + '</div></section>';
        }).join('') +
        '<div class="pilot-acts one"><button type="button" class="btn" data-pro-close data-testid="pro-close">關閉</button></div></div>';
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pro],[data-pro-close],[data-buy]'); if (!b || b.disabled) return;
        el.remove(); resolve(b.hasAttribute('data-buy') ? { buy: b.getAttribute('data-buy') } : b.getAttribute('data-pro') || null);
      });
      document.body.appendChild(el);
    });
  }
  /** 帶頭人說一句話＋按鈕（開場問要不要做、發薪）→ 回傳按下的值 */
  function proTalk(place, text, btns, testid) {
    return new Promise(function (resolve) {
      var N = PRO_NPC[place], el = document.createElement('div');
      el.className = 'pilot-talk pro-talk'; el.id = 'pro-talk';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', N.who);
      el.innerHTML = '<div class="we-talk pilot-box" data-testid="' + testid + '">' + talkPortrait(N.img) + '<span class="we-who">' + h(N.who) + '</span>' +
        '<p class="we-line">' + text + '</p><div class="pilot-acts' + (btns.length === 1 ? ' one' : '') + '">' + btns.map(function (b) {
          return '<button type="button" class="btn' + (b[2] ? ' primary' : '') + '" data-v="' + b[0] + '" data-testid="' + testid + '-' + b[0] + '">' + b[1] + '</button>';
        }).join('') + '</div></div>';
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (!b) return; el.remove(); resolve(b.getAttribute('data-v')); });
      document.body.appendChild(el);
    });
  }
  /** 2026-12-20 第 2b 批：買工具（每樣 50 元，買了永久）。回傳 true＝買了 */
  function proBuy(child, id) {
    var T = GAME.JOB.TOOLS[id], P = GAME.JOB.PLACES[T.job], price = GAME.JOB.TOOL_PRICE, coins = store.getPlayer(child.id).coins, short = price - coins;
    return new Promise(function (resolve) {
      var el = document.createElement('div');
      el.className = 'pilot-talk pro-menu pro-buy'; el.id = 'pro-buy';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '買' + T.name);
      el.innerHTML = '<div class="pro-box" data-testid="pro-buy"><h2>🧰 ' + h(T.name) + '</h2>' +
        '<img class="pro-tool" src="images/pro/tool_' + id + '.webp" alt="' + h(T.name) + '" width="256" height="256" decoding="async" draggable="false">' +
        '<p class="pro-note">' + (short > 0 ? '買' + h(T.name) + '要 🪙 ' + price + ' 元，現在只有 ' + coins + ' 元，還差 <b data-testid="pro-short">' + short + '</b> 元。先做別的工作存錢吧！'
          : '要用 🪙 ' + price + ' 元買' + h(T.name) + '嗎？買了以後就可以當<b>' + h(P.job) + '</b>（' + h(P.name) + '・每次 🪙 ' + P.pay + ' 元）。') + '</p>' +
        '<p class="pilot-coins">🪙 島嶼幣 ' + coins + ' 元</p>' +
        '<div class="pilot-acts' + (short > 0 ? ' one' : '') + '">' + (short > 0 ? '<button type="button" class="btn primary" data-v="no" data-testid="pro-buy-no">好</button>'
          : '<button type="button" class="btn primary" data-v="yes" data-testid="pro-buy-yes">🪙 買！</button><button type="button" class="btn" data-v="no" data-testid="pro-buy-no">先不要</button>') + '</div></div>';
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-v]'); if (!b) return;
        el.remove();
        if (b.getAttribute('data-v') !== 'yes') { resolve(false); return; }
        var r = store.buyTool(child.id, id);
        if (r.ok) toast('🧰 買到' + T.name + '了！現在可以當' + P.job + '（島幣剩 ' + r.coins + ' 元）', 'pos');
        else toast(r.why === 'coins' ? '島嶼幣不夠喔！' : r.why === 'own' ? '已經有' + T.name + '了' : '五島全通後才能買', 'neg');
        resolve(r.ok);
      });
      document.body.appendChild(el);
    });
  }
  var PRO_ASK = {
    pilot: function (n, kind) { return n + '，今天來飛行學院幫忙吧！今天要做的是──' + (kind === 'flight1' ? '🔧 飛機保養' : kind === 'flight2' ? '🎯 專注飛行' : '🛫 最後的飛行') + '。做完有島嶼幣 ' + GAME.JOB.PLACES.pilot.pay + ' 元喔！'; },
    diver: function (n) { return n + '，今天跟我坐潛水艇去深海尋寶！要找到 2 隻躲起來的章魚，找到有島嶼幣 ' + GAME.JOB.PLACES.diver.pay + ' 元喔！'; },
    miner: function (n) { return n + '，礦場今天好忙！來幫我轉軌道，把礦車送到對的車站，做完有島嶼幣 ' + GAME.JOB.PLACES.miner.pay + ' 元喔！'; },
    gemcut: function (n) { return n + '，今天挖出好多寶石！幫我分到對的礦車，做完有島嶼幣 ' + GAME.JOB.PLACES.gemcut.pay + ' 元喔！'; },
    builder: function (n) { return n + '，森林的朋友想要新樹屋！照設計圖蓋一間，蓋好有島嶼幣 ' + GAME.JOB.PLACES.builder.pay + ' 元喔！'; },
    train: function (n) { return n + '，今天要來當火島小小駕駛嗎？開快車把乘客平安送下山，做完有島嶼幣 ' + GAME.JOB.PLACES.train.pay + ' 元喔！'; },
    fish: function (n) { return n + '，今天來幫爺爺撈魚好不好？撈完有島嶼幣 ' + GAME.JOB.PLACES.fish.pay + ' 元喔！'; },
    gearmom: function (n, kind) { return n + '，今天可以來幫我照顧小齒嗎？今天的工作是──' + (kind === 'wake' ? '⏰ 幫小齒起床出門' : '🍚 陪小齒吃飯') + '！做完有島嶼幣 ' + GAME.JOB.PLACES.gearmom.pay + ' 元喔！'; }
  };
  /** 從冒險大廳打工：選職業 → 帶頭人開場 → 做工作 → 發薪（store.payJob）；中途離開今天還可以再來 */
  async function openLittlePro(childId) {
    var child = store.getChild(childId), place = await proMenu(child);
    while (place && place.buy) { await proBuy(child, place.buy); render(); place = await proMenu(child); }   // 買完（或不買）回到選單
    if (!place) return;
    if (place === 'market') { await EARTH.marketJob(child, false, true); return; }
    var kind;
    try { kind = store.startJob(childId, place, true); } catch (e) { toast(e.message, 'neg'); return; }
    if (place === 'gearmom') preloadImages(kind === 'wake' && window.CGPWake ? window.CGPWake.assets() : GEAR.assets ? GEAR.assets() : [], 6000);
    var GM = place === 'miner' ? window.CGPRail : place === 'gemcut' ? window.CGPGem : place === 'builder' ? window.CGPTreehouse : null;
    if (GM) { preloadImages(GM.assets(), 20000); if (place === 'builder' && GM.loadMatter) GM.loadMatter().catch(function () {}); }
    if (place === 'diver') preloadImages(FIRE.octoAssets(), 20000);
    if (place === 'pilot' && ACADEMY.assets) preloadImages(ACADEMY.assets(), 20000);
    var go = await proTalk(place, h(PRO_ASK[place](child.name, kind)), [['go', '🧑‍🍳 好，開始工作！', true], ['no', '下次再說']], 'pro-ask');
    if (go !== 'go') { toast('今天還可以再來打工喔！'); return; }
    var done = false;
    if (place === 'train') {
      document.body.classList.add('mg-open');
      var res = await window.CGPTunnel.open({ mode: 'challenge', sound: soundOn(), job: true });
      document.body.classList.remove('mg-open');
      if (res.result === 'error') toast('這台手機沒辦法開 3D 快車，換別的工作試試看！', 'neg');
      done = res.result === 'arrive' || res.result === 'rescue';
    } else if (place === 'fish') {
      var fr = await WATER.fishGame({ title: '🎣 小小漁夫打工', sub: '撈魚給漁夫爺爺（打工這次不給星星）', job: true, laterLabel: '下次再說' });
      done = !fr.quit;
    } else if (place === 'gearmom') {
      if (kind === 'wake' && window.CGPWake) {
        var wr = await window.CGPWake.play({ name: child.name, kidImg: 'images/characters/v2/' + charIdOf(child) + '.webp', reduceMotion: reduceMotion, sound: soundOn() });
        done = !!(wr && wr.end !== 'error');
      } else {
        var mr = await GEAR.play(child, { replay: true, asked: true });
        done = !!(mr && mr.done);
      }
    } else if (place === 'pilot') {   // 2026-12-20 第 2b 批：飛行學院三項訓練隨機一項（用重玩的跑法：不寫存檔、不給星星）
      var kid = Object.assign({}, child, { preview: true, replay: true });
      var pr = kind === 'flight1' ? await ACADEMY.maintenance(kid) : kind === 'flight2' ? await ACADEMY.focusFlight(kid) : await ACADEMY.finalFlight(kid);
      done = !!(pr && pr.done);
    } else if (place === 'diver') {
      done = await FIRE.octoJob(child);
    } else if (GM) {   // 礦工、寶石工、樹屋工：一般挑戰隨機 1 關（家長 12-20），不給星星和寶箱
      document.body.classList.add('mg-open');
      var gr = await GM.play({ mode: 'challenge', only: true, job: true, from: store.jobState(childId, place).lv, sound: soundOn(), reduceMotion: reduceMotion, name: child.name,
        npc: PRO_NPC[place].who, levelSeconds: window.__cgpThLevelSec });
      document.body.classList.remove('mg-open');
      if (gr && gr.error) toast(gr.error, 'neg');
      done = !!(gr && gr.done);
    }
    if (!done) { toast('今天還可以再來打工喔！'); render(); return; }
    var pay;
    try { pay = store.payJob(childId); } catch (e) { toast(e.message, 'neg'); render(); return; }
    await proTalk(place, '今天辛苦了，' + h(child.name) + '！這是你的薪水：<b class="pro-pay" data-testid="pro-pay">🪙 島嶼幣 +' + pay.pay + ' 元</b>（現在 ' + pay.coins + ' 元）', [['ok', '謝謝！', true]], 'pro-paid');
    render();
  }

  // ---------- 金島棋盤（Phase 3） ----------
  var GAME = window.CGPGame;
  function characterId(child) { return charIdOf(child); }
  function charImg(id, cls) {
    var c = GAME.CHARACTERS.find(function (x) { return x.id === id; });
    return '<img class="' + (cls || 'char-img') + '" src="images/characters/v2/' + id + '.webp" alt="' + h(c.name) + '" width="300" height="310" decoding="async">';
  }
  function characterArt(child) { return charImg(characterId(child)); }
  /** 地圖左下角商店按鈕圖（透明去背＋白色描邊的貼紙圖，直接浮在地圖上） */
  var SHOP_ART = '<span class="map-shop-art" aria-hidden="true"><img src="images/tiles/shop.webp" alt="" width="384" height="384" decoding="async" draggable="false"></span>';
  /** 能量星星圖示（白底圖，以 mix-blend-mode: multiply 疊在淺色底上；alt 保留 ⭐ 供讀屏） */
  var STAR_IMG = '<img class="star-ico" src="images/items/star.webp" alt="⭐" width="256" height="256" decoding="async" draggable="false">';
  /** 地圖格子事件圖示（白底圖放在白色圓角圖示框，contain 不裁切） */
  var TILE_ART = { start: 'images/tiles/start.webp', chest: 'images/tiles/chest.webp', chance: 'images/tiles/chance.webp',
    minigame: 'images/tiles/minigame.webp', fate: 'images/tiles/fate.webp', boundary: 'images/tiles/door.webp', end: 'images/tiles/finish.webp' }; // 區域終點：礦場木門；全島終點（第 100 格）：終點旗
  /** 圖未到前的暫代表情符號（新格子類型先放這裡，圖到貨後改放進 TILE_ART） */
  /** 每張地圖一種格子色系（images/tiles/slab/<區域>.webp：石板圖依各地圖路面顏色重新上色，2026-11-30）；只換一般格與危險格，事件格維持原本的顏色 */
  var SLAB_REGIONS = ['gold-01', 'gold-02', 'gold-03', 'gold-04', 'wood-01', 'wood-02', 'wood-03', 'wood-04', 'water-01', 'water-02', 'water-03', 'water-04', 'fire-01', 'fire-02', 'fire-03', 'fire-04'];
  var TILE_EMOJI = { hazard: '🌋' };   // 2026-11-28 火島熔岩危險格（圖到之前）
  // 2026-11-30 家長：火島危險格依種類換圖示（第 59 格落石＝石頭；岩漿流過的格子＝岩漿）；蒸氣閥（第 86 格）見 HAZARD_EMOJI
  var HAZARD_ART = { rockfall: 'images/fire/tiles/hazard_rock.webp', 'lava-stream': 'images/fire/tiles/hazard_lava.webp', 'lava-fissure': 'images/fire/tiles/hazard_lava.webp', 'lava-fountain': 'images/fire/tiles/hazard_lava.webp', 'steam-valve': 'images/fire/tiles/hazard_steam.webp' };   // 2026-12-03 家長美術圖：蒸氣閥噴熱氣
  // 2026-12-03 家長：蒸氣閥（第 86 格）改成噴熱氣的 ♨️（美術圖 images/fire/tiles/hazard_steam.webp 到貨後加進 HAZARD_ART 就會換上）
  var HAZARD_EMOJI = { 'steam-valve': '♨️', sandstorm: '🌪️' };   // 2026-12-06 土島沙塵暴（圖示美術到貨前用表情符號）
  var HAZARD_CARD_ART = { 'steam-valve': 'images/fire/tiles/hazard_steam.webp', rockfall: 'images/fire/tiles/hazard_rock.webp' };   // 2026-12-06 家長：停在危險格的卡片依種類換圖（蒸氣閥＝噴熱氣、落石＝石頭）
  function tileArt(type, cls, tile) {
    if (type === 'hazard' && tile && !HAZARD_ART[tile.hazard] && HAZARD_EMOJI[tile.hazard]) return '<span class="tile-emoji ' + (cls || '') + '" aria-hidden="true">' + HAZARD_EMOJI[tile.hazard] + '</span>';
    if (type === 'hazard' && tile && HAZARD_ART[tile.hazard]) return '<span class="tile-art ' + (cls || '') + '"><img src="' + HAZARD_ART[tile.hazard] + '" alt="" aria-hidden="true" width="192" height="192" decoding="async" draggable="false"></span>';
    if (TILE_ART[type]) return '<span class="tile-art ' + (cls || '') + '"><img src="' + TILE_ART[type] + '" alt="" aria-hidden="true" width="192" height="192" decoding="async" draggable="false"></span>';
    return TILE_EMOJI[type] ? '<span class="tile-emoji ' + (cls || '') + '" aria-hidden="true">' + TILE_EMOJI[type] + '</span>' : '';
  }
  /** 道具圖示（白底圖放在白色圖示框中，contain 不裁切）；名稱與價格由介面另外顯示 */
  function itemArt(id, cls) {
    var it = GAME.SHOP.filter(function (x) { return x.id === id; })[0];
    if (!it || !it.img) return '<span class="' + cls + '">' + (it ? it.icon : '') + '</span>';
    return '<span class="item-art ' + cls + '"><img src="' + it.img + '" alt="" aria-hidden="true" width="256" height="256" decoding="async" draggable="false"></span>';
  }

  // ---------- 金島第一區地圖（背景＋格子＋事件圖示＋角色，同一個座標容器） ----------
  var TILE_LABEL = { chest: '寶箱', chance: '機會', fate: '命運', minigame: '小遊戲：抓住星星', hazard: '熔岩危險格：停在這裡會被岩漿或落石逼退', boundary: '區域終點：礦場木門', end: '全島終點：金冠城堡' };

  /** 目前區域（第一區）的參考尺寸與背景 */
  function regionOf(board, tile) {
    return board.regions.find(function (r) { return r.id === tile.regionId; }) || board.regions[0];
  }
  /** 格子 → 長地圖總覽像素（1080×5400，原點左上） */
  function worldXY(region, tile) { return { x: tile.gx, y: tile.gy }; }
  var REGION_NO = ['第一區', '第二區', '第三區', '第四區'];
  /** 長地圖背景：已開放的區域放背景圖，其餘用雲霧遮住、顯示「即將開放」 */
  function mapStrips(board, scene) {
    return board.regions.map(function (r, i) {
      if (scene && r !== scene) return '';   // 水島（多場景）：只放目前這個場景的背景
      var top = 'top:' + r.stripY + 'px';
      if (r.available && r.background) {
        return '<picture class="map-strip" style="' + top + '"><source srcset="' + r.background.webp + '" type="image/webp">' +
          '<img class="map-bg" data-region="' + r.id + '" src="' + r.background.jpg + '" width="1080" height="1350" alt="" draggable="false"' + (i ? ' loading="lazy"' : '') + '></picture>';
      }
      return '<div class="map-fog" data-region="' + r.id + '" style="' + top + '"><span><b>☁️ ' + REGION_NO[i] + '・' + h(r.name) + '</b>第 ' + r.from + '～' + r.to + ' 格・即將開放</span></div>';
    }).join('');
  }

  // ---------- 金島第三區：能源主塔與技師（2026-11-08，家長提供圖；通電版由程式從同一張圖產生，保證對齊） ----------
  /** 金島的最遠格子（人在其他島時讀金島保存的進度） */
  function goldMaxOf(p) { return p.island === 'gold' ? (p.maxReached || 0) : (((p.islands || {}).gold || {}).maxReached || 0); }
  var TOWER_LIT_AT = 80;   // 第一次走到第 80 格以後通電（家長決定）
  var TOWER = { gx: 850, gy: 1625, w: 180 }, TECH = { gx: 750, gy: 1485, w: 52 };   /* 2026-11-21 家長：從懸崖邊往上移到能源塔左邊的草地 */   /* 2026-11-20 換成小齒爸爸的新圖（比較瘦高）；家長說太小，寬 52 約 107px 高 */   // 第三區空地 (850, 190)；gy 為腳底
  function towerDecor(board, player) {
    if (board.id !== 'gold' || !board.regions.some(function (r) { return r.id === 'gold-03' && r.available; })) return '';
    var lit = goldMaxOf(player) >= TOWER_LIT_AT;
    return '<div class="gold-tower' + (lit ? ' lit' : '') + '" id="gold-tower" style="left:' + TOWER.gx + 'px;top:' + TOWER.gy + 'px;width:' + TOWER.w + 'px;z-index:' + Math.round(TOWER.gy / 6) + '" aria-label="' + (lit ? '能源主塔（已通電）' : '能源主塔（還沒通電）') + '" role="img">' +
      '<img class="tower-off" src="images/gold/tower_off.webp" alt="" width="420" height="537" draggable="false">' +
      '<img class="tower-on" src="images/gold/tower_on.webp" alt="" width="420" height="537" draggable="false">' +
      '<span class="tower-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span></div>' +
      '<button type="button" class="gold-tech" data-action="tech-talk" data-tap="tech" style="left:' + TECH.gx + 'px;top:' + TECH.gy + 'px;width:' + TECH.w + 'px;z-index:' + Math.round(TECH.gy / 6) + '" aria-label="齒輪叔叔">' +
      '<img src="images/gold/technician2.webp" alt="" width="373" height="769" draggable="false"></button>';
  }
  /** 技師說一句話（地圖上的對話泡泡，約 3 秒消失） */
  function techTalk(child, ms, text, speaker) {
    var view = document.getElementById('map-view'), tech = speaker || document.querySelector('.gold-tech');
    if (!view || !tech) return;
    var lit = goldMaxOf(store.getPlayer(child.id)) >= TOWER_LIT_AT;
    var old = document.getElementById('tech-bubble'); if (old) old.remove();
    // 2026-11-15：和其他對話一樣，用畫面下方的對話框＋人物半身大圖（原本是角色旁邊的小泡泡）；時間到自動收起，點一下也可以先關掉
    var img = tech.querySelector('img'), who = (tech.getAttribute('aria-label') || '齒輪叔叔').replace(/[（：].*$/, '');
    var b = document.createElement('div');
    b.className = 'we-talk map-talk' + (tech.classList.contains('wood-elf') ? ' we-elf' : ''); b.id = 'tech-bubble'; b.setAttribute('role', 'status');
    b.innerHTML = (img ? talkPortrait(img.getAttribute('src')) : '') + '<span class="we-who">' + h(who) + '</span><p class="we-line">' +
      h(text || (lit ? '謝謝你！能源塔亮起來了，金冠城堡就在前面！' : '能源塔沒電了！幫我走到第 80 格的 ⚡ 開關，把它充飽電！')) + '</p>';
    document.body.appendChild(b);
    function bye() { if (!b.parentNode || b.classList.contains('bye')) return; b.classList.add('bye'); setTimeout(function () { b.remove(); }, 300); }
    b.addEventListener('click', bye);
    setTimeout(bye, ms || 3200);
  }
  var TOWER_SWITCH_ID = 'gold-03-080';   // 第 80 格：能源開關
  var TOWER_INTRO_AT = 56;               // 第一次走進齒輪工坊：技師主動求助
  /** 鏡頭移到主塔（演出用） */
  async function lookAtTower() {
    if (!ui.cam) return;
    ui.cam.cx = TOWER.gx - 40; ui.cam.cy = TOWER.gy - 120; applyCam(true);
    await sleep(reduceMotion ? 50 : 800);
  }
  /**
   * 連點充電：畫面下方電量條＋大按鈕，點滿 10 下就完成（不限時間、不會失敗）
   * 金島能源塔用預設文字；其他劇情（木島精靈巨樹）傳 opts 換文字，onTap(比例) 讓地圖跟著變化
   * @returns Promise（充滿時完成）
   */
  function chargeTower(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var NEED = 10, n = 0;
      var el = document.createElement('div');
      el.className = 'charge-panel'; el.id = 'charge-panel';
      el.innerHTML = '<b>' + h(opts.title || '⚡ 快幫能源塔充電！') + '</b><small>' + h(opts.sub || '連續點下面的按鈕，把電量充滿') + '</small>' +
        '<span class="charge-bar"><i id="charge-fill"></i></span>' +
        '<button type="button" class="btn primary charge-btn" id="charge-btn">' + h(opts.btn || '⚡ 充電！') + '<span id="charge-count">0 / ' + NEED + '</span></button>';
      document.body.appendChild(el);
      var fill = el.querySelector('#charge-fill'), cnt = el.querySelector('#charge-count'), btn = el.querySelector('#charge-btn');
      var tower = opts.title ? null : document.getElementById('gold-tower');
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (n >= NEED) return;
        n++;
        fill.style.width = (n / NEED * 100) + '%'; cnt.textContent = n + ' / ' + NEED;
        btn.classList.remove('zap'); void btn.offsetWidth; btn.classList.add('zap');
        if (tower) { tower.style.setProperty('--charge', (n / NEED).toFixed(2)); tower.classList.add('charging'); }
        if (opts.onTap) opts.onTap(n / NEED);
        if (n >= NEED) {
          btn.disabled = true; btn.textContent = opts.full || '⚡ 充飽了！';
          setTimeout(function () { el.remove(); if (tower) tower.classList.remove('charging'); resolve(); }, reduceMotion ? 100 : 450);
        }
      });
    });
  }
  /** 技師主動求助（第一次走進齒輪工坊、塔還沒通電時，只出現一次） */
  async function towerIntro(child) {
    var p = store.getPlayer(child.id);
    if (ui.towerIntroRunning || p.towerIntro || goldMaxOf(p) < TOWER_INTRO_AT || goldMaxOf(p) >= TOWER_LIT_AT || !document.getElementById('gold-tower')) return;
    ui.towerIntroRunning = true; ui.busy = true; document.body.classList.add('pawn-acting');
    try {
      store.markTowerIntro(child.id);
      await lookAtTower();
      techTalk(child, 4200, '糟糕！能源塔沒電了…幫我走到第 80 格的 ⚡ 開關，把它充飽電！');
      await sleep(reduceMotion ? 1500 : 4200);
      followPawn(true);
      await sleep(reduceMotion ? 50 : 500);
    } finally { ui.towerIntroRunning = false; ui.busy = false; document.body.classList.remove('pawn-acting'); }
  }
  /** 機會卡「前進 2 格」的演出文字：金島礦車、木島藤蔓（其他島還沒有主題時沿用礦車） */
  var CART_UI = {
    gold: { icon: '🚃', img: 'images/gold/minecart.webp', title: '🚃 礦車來了！', text: function (n) { return '礦車可以載你額外前進 ' + n + ' 格！'; }, btn: '🚃 上車！' },
    wood: { icon: '🌿', title: '🌿 藤蔓垂下來了！', text: function (n) { return '抓住藤蔓盪過去，額外前進 ' + n + ' 格！'; }, btn: '🌿 抓住！' },
    water: { icon: '🐬', title: '🐬 海豚來了！', text: function (n) { return '一群海豚游過來，載你額外前進 ' + n + ' 格！'; }, btn: '🐬 抓住背鰭！' },
    fire: { icon: '💨', title: '💨 熱氣流來了！', text: function (n) { return '一陣溫暖的熱氣流吹過來，載你額外前進 ' + n + ' 格！'; }, btn: '💨 乘著熱氣流！' },   // 2026-12-01 家長：火島改成火島相關
    earth: { icon: '🐫', img: 'images/earth/caravan.webp', wide: true, title: '🐫 駱駝商隊路過！', text: function (n) { return '一支駱駝商隊經過，讓你坐上駝峰，載你額外前進 ' + n + ' 格！'; }, btn: '🐫 坐上駱駝！' }   // 2026-12-07 家長：土島改成駱駝商隊（原紅土越野車）
  };
  var CART_OVER_UI = { title: '🚁 無人機來了！', btn: '🚁 抓住無人機！' };   // 機會卡前進 2 格會落在危險格時，改成抓住無人機飛過去
  function cartUI(island) { return CART_UI[island] || CART_UI.gold; }
  /** 礦車來了：按「上車！」才出發（資料已經前進，這裡是演出與互動）；木島是藤蔓「抓住！」 */
  function cartBoard(text, ui0) {
    var U = ui0 || CART_UI.gold;
    return new Promise(function (resolve) {
      var el = document.createElement('div');
      el.className = 'charge-panel cart-panel'; el.id = 'cart-panel';
      el.innerHTML = (U.img ? '<img class="cart-art' + (U.wide ? ' wide' : '') + '" src="' + U.img + '" alt="" aria-hidden="true" width="' + (U.wide ? 640 : 320) + '" height="' + (U.wide ? 405 : 320) + '" decoding="async">' : '') + '<b>' + U.title + '</b><small>' + h(text || U.text(2)) + '</small>' +
        '<button type="button" class="btn primary charge-btn" id="cart-btn">' + U.btn + '</button>';
      document.body.appendChild(el);
      el.querySelector('#cart-btn').addEventListener('click', function () { el.remove(); resolve(); });
    });
  }

  // ---------- 島嶼劇情（導遊 NPC＋地圖互動，每座島一份設定） ----------
  // 金島：技師當導遊，第 5 格撿礦石、第 30 格拉轉轍器（第 80 格能源塔另有演出，見上方）
  // 木島：森林小精靈當導遊，每區 1 個任務（2026-11-08 家長決定）；木島地圖還沒到貨，座標寫成「相對任務格子」的位移，
  //       草圖到貨後會自動跟著格子走，必要時再微調 guide／cam／items 的位移即可
  // 互動類型 type：collect＝點地圖上的東西撿起來、press＝按一個按鈕觸發地圖變化、charge＝連點充能、leaf＝全螢幕落葉找松果（記憶遊戲）
  // 座標：rel 為 false 時是長地圖總覽座標 [x, y]；rel 為 true 時是相對任務格子中心的位移 [dx, dy]
  var ISLAND_STORY = {
    gold: {
      rel: false,
      guide: { cls: 'gold-tech', label: '齒輪叔叔', img: 'images/gold/technician2.webp', iw: 373, ih: 769, w: TECH.w },
      spots: {
        ore: { type: 'collect', guide: [815, 4895],   /* 2026-11-20 家長：技師移到礦石左上、齒輪下方的草地 */ cam: [720, 5000], top: true,
          items: [[800, 4952], [866, 4918], [600, 5112], [520, 5012], [760, 5160]], itemCls: 'story-ore', itemLabel: '金礦石',
          title: '⛏️ 幫齒輪叔叔撿回金礦石！', sub: '點地圖上發光的礦石',
          hint: '抱歉，我的金礦石掉得到處都是，能幫我撿回來嗎？', intro: '我的金礦石滾得到處都是！幫我把 5 顆發光的礦石撿回來！', done: '太好了！礦石都找回來了，謝謝你！' },
        // 2026-11-08 家長決定：改成「視窗＋前後兩張圖」——先看礦車卡在坑道裡的圖，拖曳拉桿拉到底後，同一個視窗換成問題解決的圖（地圖上不再放礦車動畫）
        // scene.before／after：Gemini 圖到貨後填入檔名；還沒有圖時用礦車圖暫代（拉之前紅色「！」、解決後「✨」）
        // 2026-12-19 家長：改成「轉轍器開場（點一下轉到另一邊）→ 礦車轉軌道任務版 2 關 → 軌道接通的圖」，走到就停（gate）；中途離開下次再從頭
        rail: { type: 'rail', guide: [430, 4522], cam: [470, 4420],
          scene: { after: 'images/gold/rail_after.webp', doneTitle: '🎉 礦車都送到了！', doneSub: '軌道接通了，礦車可以開往水晶礦谷了', ok: '🎉 太好了！' },
          hint: '礦場的礦車塞車了！我們需要找人幫忙', intro: '{name}，轉轍器卡住了，礦車過不去！',
          brief: '修好了！可是今天有好多礦車要送。每台礦車要開到同顏色的車站，幫我切換分岔口！',
          done: '礦車都開到水晶礦谷了！我的同事大石叔叔在那邊整理寶石，去第 48 格幫他吧！' },
        // 2026-12-19 家長：第 48 格大石叔叔（齒輪叔叔的同事）守在藍水晶洞口，分類寶石任務版 2 關（看顏色、看形狀）；走到就停，中途離開下次再從頭
        gemsort: { type: 'gem', guide: [418, 3405], cam: [430, 3280],
          npc: { cls: 'gold-tech gold-miner', label: '大石叔叔', img: 'images/gold/miner.webp', iw: 494, ih: 900, w: 62 },
          hint: '寶石混在一起了……走到第 48 格幫我分類！', intro: '{name}，你就是齒輪叔叔說的小幫手吧？我是大石叔叔！礦車運來的寶石全倒在輸送帶上了，要照顏色、形狀分進礦車！',
          done: '分好了！我請齒輪叔叔帶寶石回齒輪小屋做新齒輪，往前走到第 53 格吧！' },
        // 2026-11-19 家長企劃：第 53 格齒輪小屋「陪小齒吃飯」（小屋與遊戲在 js/gear-house.js；地圖上的小屋一直都在，不用技師當導遊）
        meal: { type: 'meal', guide: [255, 2935], cam: [300, 2840], hint: '齒輪小屋的門關著……走到第 53 格看看！' }
      }
    },
    wood: {
      rel: true,
      guide: { cls: 'wood-elf', label: '森林小精靈', img: 'images/wood/elf.webp', iw: 203, ih: 300, w: 48 },   // 2026-11-09 正式圖（家長 Gemini 圖，去白底、保留淡綠光暈）
      spots: {
        pinecone: { type: 'leaf', guide: [90, -20], cam: [40, -60],   // 2026-11-08 家長決定：改成「落葉找松果」記憶遊戲（劇情版：看 3 秒、找齊 5 顆、不會失敗）
          title: '幫小精靈找回松果！', sub: '松果被吹進 25 堆落葉裡了',
          hint: '我的松果被風吹進落葉堆裡了…走到第 8 格幫我找回來！', intro: '一陣風把我的松果吹進落葉堆裡了！看清楚它們藏在哪裡，再幫我翻出來！', done: '松果都找回來了！森林的小動物冬天有糧食了，謝謝你！' },
        // 2026-12-19 家長：第 20 格森林小精靈帶路，啄木鳥幫樹抓蟲任務版（js/woodpecker.js，2 關）；走到就停，中途離開下次再從頭
        woodpecker: { type: 'woodpecker', guide: [100, -20], cam: [60, -60],
          hint: '大樹被蟲咬了，啄木鳥需要幫手…走到第 20 格！', intro: '{name}，你看！蟲在咬大樹，啄木鳥忙不過來了。我們一起幫牠抓蟲吧！',
          done: '大樹的蟲都抓光了！啄木鳥說謝謝你！' },
        // 2026-12-19 家長：第 50 格森林小精靈指揮森林合唱團排練（js/chorus.js 任務版 2 關：記 3、4 個音）；走到就停，中途離開下次再從頭
        chorus: { type: 'chorus', guide: [100, -20], cam: [60, -60],
          hint: '森林合唱團在排練派對要唱的歌…走到第 50 格！', intro: '{name}，森林合唱團要在派對上表演！我來指揮，你幫忙記住大家唱歌的順序吧！',
          done: '排練成功！合唱團答應來森林派對表演，謝謝你！' },
        // 2026-12-19 家長：第 59 格森林小精靈帶路，在樹屋村入口的空地蓋新樹屋（js/treehouse.js 任務版 1 關）；走到就停，中途離開下次再從頭；蓋好後地圖空草地出現新樹屋
        treehouse: { type: 'treehouse', guide: [100, -20], cam: [-120, -60],
          hint: '小紅松鼠沒有家…走到第 59 格幫牠蓋樹屋！', intro: '{name}，小紅松鼠想住在樹屋村，可是沒有房子。我們用木頭幫牠蓋一間樹屋吧！',
          done: '樹屋蓋好了！小紅松鼠搬進新家，說要邀請大家來玩，謝謝你！' },
        // 2026-11-09 家長決定：木島劇情改成「森林派對」——第 40、65、92 格都在跳出的視窗裡進行（不依賴木島地圖位置）
        flowers: { type: 'meadow', guide: [-90, -10], cam: [0, -80],
          title: '採花摘莓果！', sub: '點草地上的花和莓果，放進籃子裡', doneTitle: '🧺 籃子裝滿了！', doneSub: '派對要用的花和莓果都準備好了',
          hint: '派對需要漂亮的花和莓果…走到第 40 格幫我採！', intro: '森林派對要開始準備囉！幫我採 5 朵花和 5 顆莓果！', done: '好漂亮的花和莓果！派對一定很棒，謝謝你！' },
        invite: { type: 'invite', guide: [90, -20], cam: [30, -60],
          title: '做派對邀請卡！', sub: '貼 6～20 張花瓣和樹葉，也可以選顏色在白色地方畫圖', doneTitle: '💌 送給森林朋友！', doneSub: '點兔子、刺蝟和貓頭鷹，把邀請卡送給牠們',
          hint: '要邀請森林朋友來派對…走到第 65 格幫我做邀請卡！', intro: '我們來做派對邀請卡吧！用花瓣和樹葉把卡片布置得漂漂亮亮！', done: '大家都收到邀請卡了！派對見！' },
        party: { type: 'party', guide: [-90, -10], cam: [0, -120],
          title: '布置森林派對！', sub: '選一種裝飾，再點你想放的地方（桌上、草地、樹上都可以，共 10 個）', doneTitle: '🎉 森林派對開始囉！', doneSub: '精靈巨樹：謝謝大家一起來參加派對！',
          hint: '派對場地還空空的…走到第 92 格幫我布置！', intro: '派對場地就在精靈巨樹下！幫我放上花、松果、莓果汁、莓果籃和汽球！', done: '大家玩得好開心！謝謝你幫忙準備森林派對！' }
      }
    },
    // 2026-11-17 水島：6 個必要關卡，各關的 NPC 站在地圖預留的空地（board.npcSpots）；任務本身在 waterTask() 裡
    water: {
      rel: true,
      guide: { cls: 'water-npc', label: '漁夫爺爺', img: 'images/water/npc/fisherman.webp', iw: 640, ih: 640, w: 76 },   // 2026-11-18：地圖上的人身高統一約 85px（技師、小精靈、飛行員）
      spots: {
        memo: { type: 'water', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc water-bottle', label: '神祕的牛奶瓶', emoji: '🍼', img: 'images/water/items/bottle.webp', iw: 512, ih: 512, w: 64 }, hint: '撿到的牛奶瓶裡有好多碎紙條……走到第 8 格拼拼看！' },
        potion: { type: 'water', guide: [0, 0], cam: [0, -60], hint: '漁夫爺爺在第 16 格的木平台等你！' },
        feed: { type: 'water', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小白鯨', img: 'images/water/npc/beluga.webp', iw: 640, ih: 640, w: 122 }, hint: '小白鯨好像肚子餓了……走到第 34 格餵牠吃魚！' },
        shark: { type: 'water', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '大鯊魚', img: 'images/water/npc/shark_v2.webp', iw: 640, ih: 640, w: 137 }, hint: '大鯊魚守在第 48 格，要擲出 11 或 12 才讓你過！' },
        lantern: { type: 'water', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '燈籠魚', img: 'images/water/npc/anglerfish.webp', iw: 640, ih: 640, w: 57 }, hint: '燈籠魚的東西掉了一地……走到第 56 格幫牠找！' },
        blanket: { type: 'water', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '萊莫', img: 'images/water/npc/monster_confused.webp', iw: 640, ih: 640, w: 167 }, hint: '門裡有人在翻箱倒櫃……走到第 100 格看看！' }
      }
    },
    // 2026-11-29 火島第 1、2 批（js/fire.js）：第 5 格奧提斯（地圖上不提示，經過才觸發）、第 30 格米斯站在農田旁（走到就停）
    fire: {
      rel: true,
      guide: { cls: 'water-npc', label: '洛洛', img: 'images/fire/npc/lolo_happy.webp', iw: 640, ih: 640, w: 56 },
      spots: {
        otis: { type: 'fire', hide: true, guide: [0, 0], cam: [-260, -40], hint: '' },   // 鏡頭對準第 5 格左邊那棟房子的藍門（奧提斯從那裡探頭）
        farm: { type: 'fire', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '米斯', img: 'images/fire/npc/mis_worried.webp', iw: 640, ih: 640, w: 89 }, hint: '農夫米斯好像很煩惱……走到第 30 格看看！' },
        // 2026-12-03 家長：火山峭壁的岩石巨怪也放大（寬 240，同第 55 格完成後的咚咚）
        dongdong: { type: 'fire', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '岩石巨怪', img: 'images/fire/npc/dongdong_stack.webp', iw: 640, ih: 640, w: 240 }, hint: '峭壁上有個大大的身影在堆石頭……走到第 55 格看看！' },
        igniDay1: { type: 'fire', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '有人在忙', img: 'images/fire/npc/igni_annoyed.webp', iw: 640, ih: 640, w: 88 }, hint: '前面的大房間好像有人在忙……走到第 80 格看看！' },
        // 2026-12-03 第 5 批：第 80 格第 2、3 天（同一格；伊格尼在基地等你）
        igniDay2: { type: 'fire', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '伊格尼', img: 'images/fire/npc/igni_calm2.webp', iw: 640, ih: 640, w: 88 }, hint: '伊格尼準備好下山道歉了，點我出發！' },
        igniDay3: { type: 'fire', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '伊格尼', img: 'images/fire/npc/igni_calm2.webp', iw: 640, ih: 640, w: 88 }, hint: '祖傳石門充好能量了，點我出發！' },
        // 2026-12-04 第 6 批：第 90 格修復區（伊格尼在冒白煙的機器旁）、第 100 格發射台（洛洛在等大家）
        rocketCrew: { type: 'fire', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '伊格尼', img: 'images/fire/npc/igni_annoyed.webp', iw: 640, ih: 640, w: 88 }, hint: '修復區冒著白煙……走到第 90 格看看！' },
        launch: { type: 'fire', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '洛洛', img: 'images/fire/npc/lolo_happy.webp', iw: 640, ih: 640, w: 56 }, hint: '火箭準備好了！走到第 100 格發射台！' }
      }
    },
    // 2026-12-06 土島第 0 批（js/earth.js）：第 0 格伊格尼在基地空地等（點他開始蓋前進基地）；沿路由尼尼陪
    earth: {
      rel: true,
      guide: { cls: 'water-npc', label: '尼尼', img: 'images/earth/npc/nini_happy.webp', iw: 640, ih: 640, w: 66 },
      spots: {
        earthBase: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '伊格尼', img: 'images/fire/npc/igni_calm2.webp', iw: 640, ih: 640, w: 88 }, hint: '伊格尼在火箭旁邊等你，一起蓋前進基地！' },
        // 2026-12-07 第 1 批：飛行學院（阿翔教官站在保養廠／跑道旁）、第 45 格學院門口的萊莫（走到就停）
        flight1: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '阿翔教官', img: 'images/gold/pilot2.webp', iw: 346, ih: 480, w: 62 }, hint: '飛行學院的保養廠到了！走到第 20 格參加訓練一！' },
        // 家長 12-18：阿翔站在第 30、40 格上會被格子蓋住 → 第 30 格的阿翔站到跑道旁的塔台前、第 40 格的站到上方草地（scene02 座標）
        flight2: { type: 'earth', guide: [-14, -185], cam: [0, -120], npc: { cls: 'water-npc', label: '阿翔教官', img: 'images/gold/pilot2.webp', iw: 346, ih: 480, w: 62 }, hint: '阿翔教官在跑道等你們，走到第 30 格開始專注飛行！' },
        flight3: { type: 'earth', guide: [8, -135], cam: [0, -100], npc: { cls: 'water-npc', label: '阿翔教官', img: 'images/gold/pilot2.webp', iw: 346, ih: 480, w: 62 }, hint: '最後一項訓練！走到第 40 格綜合飛行，拿飛行學員證！' },
        lemoMeet: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '萊莫', img: 'images/earth/npc/lemo_box.webp', iw: 640, ih: 640, w: 167 }, hint: '學院門口有個藍紫色的身影抱著箱子……走到第 45 格看看！' },
        // 2026-12-08 第 2 批：萊莫的超市（走到就停；中途離開不算完成）
        market50: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '萊莫', img: 'images/earth/npc/lemo_list.webp', iw: 640, ih: 640, w: 167 }, hint: '萊莫的超市到了！走到第 50 格幫萊莫找東西！' },
        // 家長 12-19：第 55 格的萊莫、第 95 格的小莉站在格子上會被格子蓋住腳 → 站到格子旁邊；第 59 格（陸龜奶奶，原第 65 格第 2 天）的萊莫站在椰子樹右邊的草地
        market55: { type: 'earth', guide: [117, 48], cam: [60, -20], npc: { cls: 'water-npc', label: '萊莫', img: 'images/earth/npc/lemo_box.webp', iw: 640, ih: 640, w: 167 }, hint: '倉庫裡還有一箱貨等著上架，走到第 55 格幫萊莫！' },
        list65: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '萊莫', img: 'images/earth/npc/lemo_list.webp', iw: 640, ih: 640, w: 167 }, hint: '小莉請萊莫準備晚餐的食材，走到第 65 格幫萊莫做購物清單！' },
        market65: { type: 'earth', guide: [240, -75], cam: [120, -80], npc: { cls: 'water-npc', label: '萊莫', img: 'images/earth/npc/lemo_wave.webp', iw: 640, ih: 640, w: 167 }, hint: '陸龜奶奶要來超市買東西，走到第 59 格幫萊莫結帳！' },
        // 2026-12-09 第 4 批：小莉的料理教室（走到就停；中途離開記住做到第幾步）
        cookPrep: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_talk.webp', iw: 433, ih: 640, w: 48 }, hint: '小莉在料理教室等我們送食材！走到第 78 格一起做蔬菜湯！' },
        cookClass: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_talk.webp', iw: 433, ih: 640, w: 48 }, hint: '菜都切好了，回第 78 格和小莉下鍋煮蔬菜湯！' },
        // 2026-12-11 第 5 批：第 95 格綠洲餐廳（拆 3 天）
        resto1: { type: 'earth', guide: [100, 45], cam: [50, -20], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_smile.webp', iw: 411, ih: 640, w: 46 }, hint: '小莉的餐廳蓋好了！走到第 95 格一起準備開幕！' },
        resto2: { type: 'earth', guide: [100, 45], cam: [50, -20], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_cook2.webp', iw: 510, ih: 640, w: 57 }, hint: '回第 95 格，設定開幕菜單、掛招牌！' },
        resto3: { type: 'earth', guide: [100, 45], cam: [50, -20], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_hope.webp', iw: 414, ih: 640, w: 46 }, hint: '餐廳要試營運了！回第 95 格招待客人！' },
        // 2026-12-12 第 97 格四島之旅（一格 5 天；第 1 批先做第 1 天火島）
        trip1: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_hope.webp', iw: 414, ih: 640, w: 46 }, hint: '小莉在想開幕大餐……走到第 97 格看看！' },
        trip2: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_hope.webp', iw: 414, ih: 640, w: 46 }, hint: '伊格尼要開潛水艇載你去深海找章魚！回第 97 格出發！' },
        trip3: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_hope.webp', iw: 414, ih: 640, w: 46 }, hint: '尋寶書翻到木島頁了！回第 97 格，爬樹洞回木島找榛果！' },
        trip4: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_hope.webp', iw: 414, ih: 640, w: 46 }, hint: '尋寶書翻到金島頁了！回第 97 格，從礦坑出發去小齒家！' },
        trip5: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_hope.webp', iw: 414, ih: 640, w: 46 }, hint: '食材都到齊了！回第 97 格，和小莉在餐廳廚房做黃金珍珠奶茶！' },
        // 2026-12-15 第 100 格正式開幕（js/finale.js）
        opening: { type: 'earth', guide: [0, 0], cam: [0, -60], npc: { cls: 'water-npc', label: '小莉', img: 'images/earth/npc/xiaoli_smile.webp', iw: 411, ih: 640, w: 46 }, hint: '開幕大餐準備好了！走到第 100 格，綠洲餐廳要正式開幕囉！' }
      }
    }
  };
  /** 劇情座標換算成長地圖座標 */
  function storyXY(board, id, v) {
    var cfg = ISLAND_STORY[board.id], t = board.tiles[GAME.STORIES[id].tile];
    var spot = v === cfg.spots[id].guide && ((board.guideSpots && board.guideSpots[t.n]) || (board.npcSpots && board.npcSpots[t.n]));   // 正式地圖：導遊站在地圖預留的空地（木島 guideSpots、水島 npcSpots）
    if (id === 'shark' && v === cfg.spots[id].guide) return { x: t.gx + 70, y: t.gy + 60 };   // 2026-11-19 家長：鯊魚貼在第 48 格旁（可以擋到格子），不要離太遠
    if (spot) return { x: spot[0], y: spot[1] + (id === 'blanket' ? -120 : 0) };   // 2026-11-19 萊莫放大 2 倍：往上移，整隻都在地圖裡
    return cfg.rel ? { x: t.gx + v[0], y: t.gy + v[1] } : { x: v[0], y: v[1] };
  }
  /** 現在這座島還沒完成、而且格子已開放的劇情代號 */
  function storyOpen(board, player) {
    var cfg = ISLAND_STORY[board.id];
    if (!cfg || window.__cgpNoStory) return [];   // __cgpNoStory：自動測試用，劇情另有專門測試
    var seen = {};   // 同一格有好幾段（第 80 格第 1～3 天）：只算還沒完成的第一段
    return Object.keys(cfg.spots).filter(function (id) {
      var t = GAME.STORIES[id].tile;
      if ((player.story[id] && ui.replayStory !== id) || !board.tiles[t] || seen[t]) return false;   // 重玩中（ui.replayStory）：完成過也站出來
      seen[t] = true; return true;
    });
  }
  /** 導遊的樣子（金島技師用圖，木島小精靈先用表情符號） */
  function guideArt(g) {
    return g.img ? '<img src="' + g.img + '" alt="" width="' + g.iw + '" height="' + g.ih + '" draggable="false">' : '<span class="guide-emoji" aria-hidden="true">' + g.emoji + '</span>';
  }
  /**
   * 回到做過任務的島：導遊問「這次要不要把任務重新來一次？」（2026-11-16 家長決定）。
   * 選要：任務全部重置、再完成一樣送星星；選不要：維持已完成。回答之前重新整理也會再問一次。
   * @returns {boolean} 有跳出詢問
   */
  function storyResetAsk(child) {
    var offer = window.__cgpNoStory ? null : store.storyResetOffer(child.id);
    if (!offer || !store.canPlayToday(child.id)) return false;
    if (document.getElementById('story-reset') || document.getElementById('flight') || document.getElementById('pilot-talk')) return true;
    var g = (ISLAND_STORY[offer.island] || {}).guide || {};
    var el = document.createElement('div');
    el.className = 'pilot-talk'; el.id = 'story-reset';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '要不要重新開始任務');
    el.innerHTML = '<div class="we-talk pilot-box' + (g.cls === 'wood-elf' ? ' we-elf' : '') + '">' + (g.img ? talkPortrait(g.img) : '') + '<span class="we-who">' + h(g.label || '導遊') + '</span>' +
      '<p class="we-line">歡迎回到' + h(offer.name) + '！這次要不要把 ' + offer.count + ' 個任務重新來一次？再完成一樣送你 ⭐' + GAME.STORY_STARS + '！</p>' +
      '<div class="pilot-acts"><button type="button" class="btn" data-reset="no">不用了</button><button type="button" class="btn primary" data-reset="yes">好，重新來！</button></div></div>';
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-reset]');
      if (!t) return;
      el.remove(); document.body.classList.remove('pawn-acting');
      try {
        var did = store.answerStoryReset(child.id, t.getAttribute('data-reset') === 'yes');
        toast(did ? '🔄 ' + offer.name + '的任務重新開始囉！' : '好，任務維持已完成。', 'pos');
      } catch (err) { toast(err.message, 'neg'); }
      render();
    });
    document.body.appendChild(el);
    document.body.classList.add('pawn-acting');
    return true;
  }
  /** 2026-12-19 木島第 59 格：蓋好樹屋後，樹屋村入口的空草地多一間新樹屋（家長 12-18；th_map.webp，腳底中央 x、y 為木島長地圖座標） */
  var WOOD_HOUSE = { x: 865, y: 2550, w: 340 };   // 12-19 家長：放大 2 倍、放在第 59～61 格右邊的空草地（樹屋村這一側；圖下方有約 23 的透明邊）
  function woodHouseDecor(board, player) {
    if (board.id !== 'wood' || !player.story.treehouse) return '';
    return '<div class="wood-treehouse" data-testid="wood-treehouse" style="left:' + WOOD_HOUSE.x + 'px;top:' + WOOD_HOUSE.y + 'px;width:' + WOOD_HOUSE.w + 'px;z-index:' + Math.round(WOOD_HOUSE.y / 6) + '" role="img" aria-label="你蓋的新樹屋">' +
      '<img src="images/wood/games/th_map.webp" alt="" width="512" height="512" draggable="false"></div>';
  }
  /** 還沒完成的劇情：導遊站在劇情地點（頭上有「！」），點他會提示要去哪一格 */
  function storyDecor(board, player, scene) {
    var cfg = ISLAND_STORY[board.id];
    var ids = storyOpen(board, player).filter(function (id) { return id !== 'meal' && !cfg.spots[id].hide; });   // 齒輪小屋自己畫（houseDecor）
    if (board.id === 'wood' && ids.length > 1) {   // 2026-12-22 家長：森林小精靈全島只有一隻，只站在下一個還沒做的任務旁（原本第 59、65 格同時出現在樹屋村）；重玩時站在重玩的那格
      ids = ids.indexOf(ui.replayStory) >= 0 ? [ui.replayStory] : [ids.reduce(function (m, id) { return GAME.STORIES[id].tile < GAME.STORIES[m].tile ? id : m; })];
    }
    return ids.filter(function (id) { return !scene || board.tiles[GAME.STORIES[id].tile].regionId === scene.id; }).map(function (id) {
      var sp = cfg.spots[id], g = storyXY(board, id, sp.guide), gd = sp.npc || cfg.guide;
      var lever = sp.lever ? storyXY(board, id, sp.lever) : null;
      return '<div class="story-guide ' + gd.cls + '" data-tap="guide" data-story="' + id + '" style="left:' + g.x.toFixed(1) + 'px;top:' + g.y.toFixed(1) + 'px;width:' + gd.w + 'px;z-index:' + Math.round(g.y / 6) + '" role="img" aria-label="' + gd.label + '（需要幫忙）">' +
        guideArt(gd) + '<span class="story-bang" aria-hidden="true">！</span></div>' +
        (lever ? '<div class="story-lever" id="story-lever" style="left:' + lever.x.toFixed(1) + 'px;top:' + lever.y.toFixed(1) + 'px;z-index:' + Math.round(lever.y / 6) + '" aria-hidden="true"><i></i></div>' : '');
    }).join('');
  }
  // ---------- 飛行員阿翔（2026-11-15 家長設計）：通關金島後站在金冠城堡旁，駕駛「飛行者」載孩子去木島 ----------
  var PILOT = { name: '飛行員阿翔', emoji: '🧑‍✈️', img: 'images/gold/pilot2.webp', x: 668, y: 566 };   // 位置：金島長地圖座標（第 100 格右邊的空地）；img 正式圖到貨後填上
  function pilotArt(cls) {
    return PILOT.img ? '<img class="' + cls + '" src="' + PILOT.img + '" alt="" draggable="false">' : '<span class="pilot-emoji ' + cls + '" aria-hidden="true">' + PILOT.emoji + '</span>';
  }
  /** 對話視窗上方的人物大圖（半身：只露出上半部），比照成就視窗的大圖；孩子說話時放在右邊 */
  // ---------- 2026-12-16 對話大頭像照身高比較表（家長）----------
  // 基準：一般大人（小齒爸爸技師圖）維持上一版大小＝「看得到的身體」約 2.03 個頭像框寬、頭約 0.405 個框寬。
  // 其他角色照身高倍數（finale.js 的 HT）縮放；Q 版大頭角色照身高算出來頭會比大人還大時，改用頭部對齊（頭和大人一樣大，
  // 比大人高的萊莫、咚咚頭最多放大到身高倍數），不會變超大頭。頭頂對齊框的上緣、身體置中，框外的部分裁掉。
  // PORT_BB：圖寬、圖高、看得到的身體範圍 [左, 上, 右, 下]（不透明像素，量圖腳本：圖片 alpha > 100 的範圍）
  var PORT_BB = { 'characters/drop': [300, 310, 1, 42, 299, 309], 'characters/flame': [300, 310, 2, 11, 298, 309], 'characters/horn': [300, 310, 1, 21, 299, 309], 'characters/longear': [300, 310, 1, 64, 299, 309], 'characters/roundear': [300, 310, 17, 11, 283, 309], 'characters/sprout': [300, 310, 10, 11, 290, 309], 'characters/stone': [300, 310, 1, 14, 299, 309], 'characters/v2/drop': [600, 620, 8, 2, 591, 618], 'characters/v2/flame': [600, 620, 66, 2, 533, 618], 'characters/v2/horn': [600, 620, 70, 2, 529, 618], 'characters/v2/longear': [600, 620, 2, 6, 598, 618], 'characters/v2/roundear': [600, 620, 35, 2, 564, 618], 'characters/v2/sprout': [600, 620, 66, 2, 533, 618], 'characters/v2/stone': [600, 620, 2, 4, 598, 618], 'characters/v2/wing': [600, 620, 2, 26, 598, 618], 'characters/wing': [300, 310, 1, 55, 299, 309], 'earth/npc/lemo_awkward': [640, 640, 118, 21, 522, 630], 'earth/npc/lemo_box': [640, 640, 99, 23, 540, 627], 'earth/npc/lemo_confused': [640, 640, 102, 21, 537, 630], 'earth/npc/lemo_list': [640, 640, 141, 23, 499, 628], 'earth/npc/lemo_surprised': [640, 640, 142, 23, 498, 628], 'earth/npc/lemo_wave': [640, 640, 108, 23, 532, 628], 'earth/npc/nini_confused': [518, 640, 0, 0, 518, 640], 'earth/npc/nini_distracted': [501, 640, 0, 0, 501, 640], 'earth/npc/nini_happy': [497, 640, 0, 0, 497, 640], 'earth/npc/nini_nervous': [637, 640, 0, 0, 637, 640], 'earth/npc/nini_peek': [640, 537, 0, 0, 640, 537], 'earth/npc/xiaoli_cook2': [510, 640, 0, 0, 510, 640], 'earth/npc/xiaoli_hope': [414, 640, 2, 2, 412, 638], 'earth/npc/xiaoli_smile': [411, 640, 0, 0, 411, 640], 'earth/npc/xiaoli_talk': [433, 640, 0, 0, 433, 640], 'fire/npc/dongdong_carry': [640, 640, 49, 1, 590, 639], 'fire/npc/dongdong_fix': [640, 640, 18, 70, 623, 623], 'fire/npc/dongdong_hold': [640, 640, 1, 33, 639, 607], 'fire/npc/dongdong_lead': [640, 640, 17, 109, 623, 623], 'fire/npc/dongdong_nod': [640, 640, 17, 74, 623, 623], 'fire/npc/dongdong_sad': [640, 640, 17, 79, 623, 623], 'fire/npc/dongdong_shake': [640, 640, 17, 73, 623, 623], 'fire/npc/dongdong_stack': [640, 640, 17, 48, 623, 623], 'fire/npc/igni_annoyed': [640, 640, 161, 17, 479, 623], 'fire/npc/igni_calm2': [640, 640, 191, 17, 449, 623], 'fire/npc/igni_control2': [640, 640, 108, 0, 532, 640], 'fire/npc/igni_freeze2': [640, 640, 177, 16, 463, 624], 'fire/npc/igni_rage2': [640, 640, 149, 17, 490, 623], 'fire/npc/igni_shock2': [640, 640, 193, 16, 446, 624], 'fire/npc/igni_sorry2': [640, 640, 170, 17, 470, 623], 'fire/npc/lolo_climb': [640, 640, 200, 1, 440, 639], 'fire/npc/lolo_happy': [640, 640, 113, 29, 527, 623], 'fire/npc/lolo_telescope': [640, 640, 85, 28, 554, 623], 'fire/npc/lolo_worried': [640, 640, 155, 29, 485, 623], 'fire/npc/mis_fix2': [640, 640, 95, 0, 545, 639], 'fire/npc/mis_happy': [640, 640, 118, 18, 522, 623], 'fire/npc/mis_upset': [640, 640, 137, 18, 503, 623], 'fire/npc/mis_worried': [640, 640, 136, 18, 504, 623], 'fire/npc/otis_close': [640, 640, 113, 17, 527, 623], 'fire/npc/otis_peek': [640, 640, 110, 18, 526, 622], 'fire/npc/otis_smile': [640, 640, 152, 1, 488, 639], 'fire/npc/otis_talk': [640, 640, 78, 1, 562, 639], 'fire/npc/rumo_rope2': [640, 640, 32, 1, 609, 640], 'fire/npc/rumo_sorry': [640, 640, 173, 18, 466, 605], 'fire/npc/rumo_unsure': [640, 640, 138, 18, 495, 605], 'gold/gear-house/mom': [346, 781, 6, 6, 340, 775], 'gold/pilot2': [346, 480, 0, 0, 346, 480], 'gold/technician2': [373, 769, 6, 6, 367, 763], 'gold/miner': [494, 900, 3, 3, 491, 897], 'water/npc/fisherman': [640, 640, 139, 18, 500, 621], 'water/npc/monster_blanket': [640, 640, 156, 18, 483, 622], 'water/npc/monster_confused': [640, 640, 117, 18, 523, 622], 'water/npc/monster_lying_v2': [900, 578, 1, 1, 899, 578], 'water/npc/monster_surprised': [640, 640, 142, 18, 497, 622], 'wood/elf': [203, 300, 0, 0, 203, 300] };
  var PORT_KIND = [[/^gold\/technician/, 'dad'], [/^gold\/miner$/, 'dad'], [/^gold\/gear-house\/mom$/, 'mom'], [/^gold\/pilot2$/, 'axiang'], [/^wood\/elf$/, 'elf'],
    [/^water\/npc\/fisherman$/, 'fisher'], [/^water\/npc\/monster_/, 'lemo'], [/^earth\/npc\/lemo_/, 'lemo'], [/^earth\/npc\/xiaoli_/, 'xiaoli'], [/^earth\/npc\/nini_/, 'nini'],
    [/^fire\/npc\/lolo_/, 'lolo'], [/^fire\/npc\/igni_/, 'igni'], [/^fire\/npc\/otis_/, 'otis'], [/^fire\/npc\/mis_/, 'mis'], [/^fire\/npc\/dongdong_(?!stack)/, 'dd'],
    [/^fire\/npc\/rumo_/, 'rumo'], [/^characters\//, 'me']];
  // [身高倍數（一般人＝1，同 finale.js 的 HT）, 頭占身體高度的比例（頭頂到下巴，含帽子、耳朵、鬍子）, 身體最多放大到大人的幾倍（預設 1.5）]
  var PORT_HT = { dad: [1, 0.2], mom: [1, 0.2], axiang: [0.82, 0.32], elf: [0.68, 0.37], fisher: [0.68, 0.42], lemo: [1.5, 0.45], xiaoli: [0.68, 0.45], nini: [0.63, 0.45],
    lolo: [0.5, 0.4], igni: [0.8, 0.35], otis: [0.68, 0.42], mis: [0.8, 0.4], dd: [2, 0.2, 1], rumo: [1, 0.3], me: [0.65, 0.55] };
  window.__cgpPortraitStyle = function (src) { return portraitStyle(src); };   // 自動測試、對照圖用
  var PORT_BODY = 2.03, PORT_HEAD = 0.405, PORT_TOP = 0.03;
  /** 頭像圖的位置與大小（以頭像框寬為單位；margin-top 的 % 也是以框寬計算）；表上沒有的圖（小白鯨、鯊魚等）維持原樣 */
  function portraitStyle(src) {
    var k = String(src || '').replace(/^images\//, '').replace(/\.webp$/, ''), bb = PORT_BB[k], kind = null;
    if (!bb) return '';
    PORT_KIND.some(function (r) { if (r[0].test(k)) { kind = r[1]; return true; } return false; });
    var m = kind && PORT_HT[kind];
    if (!m) return '';
    var body = Math.min(PORT_BODY * m[0], PORT_HEAD * Math.max(1, m[0]) / m[1], PORT_BODY * (m[2] || 1.5)), sc = body / (bb[5] - bb[3]);   // 最大到萊莫的大小；咚咚（第 3 個數字）最大和大人一樣，不然 2 倍高時頭像框裡只剩一團石頭
    return 'position:absolute;max-width:none;height:auto;object-fit:fill;width:' + (bb[0] * sc * 100).toFixed(1) + '%;left:' + ((0.5 - (bb[2] + bb[4]) / 2 * sc) * 100).toFixed(1) + '%;top:0;margin-top:' + ((PORT_TOP - bb[3] * sc) * 100).toFixed(1) + '%';
  }
  function talkPortrait(src, right) {
    var st = portraitStyle(src);
    return '<span class="we-portrait' + (right ? ' we-me' : '') + '" aria-hidden="true"><img src="' + h(src) + '" alt="" draggable="false"' + (st ? ' style="' + st + '"' : '') + '></span>';
  }
  // 2026-12-15 五島全通：土島第 100 格（綠洲餐廳旁）站阿翔，每天免費載孩子飛一次（土島地圖第四場景座標）
  var EARTH_PILOT = { x: 505, y: 245 };   // 12-15 家長圈選：第 100 格左邊（餐廳和路之間）
  function pilotDecor(child, board, scene) {
    if (board.id === 'earth') {
      var rs = store.crossRoutes(child.id).filter(function (r) { return r.way === 'pilot' || r.way === 'home'; });   // 2026-12-20 回第 0 格也算（火島休息日仍可回家）
      if (!rs.length || (scene && board.tiles[board.tiles.length - 1].regionId !== scene.id)) return '';
      return '<div class="story-guide pilot" id="pilot" data-tap="pilot" style="left:' + EARTH_PILOT.x + 'px;top:' + EARTH_PILOT.y + 'px;z-index:' + Math.round(EARTH_PILOT.y / 6) + '" role="img" aria-label="' + PILOT.name + '：點我搭專機去其他島">' +
        pilotArt('pilot-art') + (rs.some(function (r) { return r.way === 'pilot' && r.free; }) ? '<span class="story-bang" aria-hidden="true">！</span>' : '') + '</div>';
    }
    if (board.id !== 'gold' || !store.flightReady(child.id)) return '';
    return '<div class="story-guide pilot" id="pilot" data-tap="pilot" style="left:' + PILOT.x + 'px;top:' + PILOT.y + 'px;z-index:' + Math.round(PILOT.y / 6) + '" role="img" aria-label="' + PILOT.name + '：點我搭飛行者去木島">' +
      pilotArt('pilot-art') + '<span class="story-bang" aria-hidden="true">！</span></div>';
  }
  /** 阿翔的對話：兩句介紹 →「好，出發！」（搭飛行者去下一座島）或「等一下」（阿翔留在城堡旁，之後點他再出發） */
  function pilotTalk(child) {
    if (store.getPlayer(child.id).island === 'earth') { earthPilotTalk(child); return; }
    var dest = store.flightReady(child.id);
    if (!dest || document.getElementById('pilot-talk') || document.getElementById('flight')) return;
    var home = store.crossRoutes(child.id).some(function (r) { return r.way === 'flight' && r.to === 'earth'; });   // 全通後多「回土島」
    if (ui.cam) { ui.cam.cx = PILOT.x; ui.cam.cy = PILOT.y - 60; applyCam(true); }   // 鏡頭移到阿翔
    var lines = ['我是飛行員阿翔！', '為了感謝你修好金島的能量塔，讓我駕駛「飛行者」，載你到' + dest.name + '去吧！'], i = 0;
    var el = document.createElement('div');
    el.className = 'pilot-talk'; el.id = 'pilot-talk';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', PILOT.name);
    function draw() {
      var last = i === lines.length - 1;
      el.innerHTML = '<div class="we-talk pilot-box">' + (PILOT.img ? talkPortrait(PILOT.img).replace('we-portrait', i ? 'we-portrait still' : 'we-portrait') : '') + '<span class="we-who">' + (PILOT.img ? '' : pilotArt('pilot-face')) + PILOT.name + '</span><p class="we-line">' + h(lines[i]) + '</p>' +
        (last ? '<div class="pilot-acts"><button type="button" class="btn" data-pilot="wait">等一下</button>' + (home ? '<button type="button" class="btn" data-pilot="earth">回土島</button>' : '') + '<button type="button" class="btn primary" data-pilot="go">好，出發！</button></div>'
          : '<button type="button" class="btn primary we-next" data-pilot="next">繼續</button>') + '</div>';
    }
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pilot]');
      if (!t) return;
      var a = t.getAttribute('data-pilot');
      if (a === 'next') { i++; draw(); return; }
      el.remove(); document.body.classList.remove('pawn-acting');
      if (a === 'wait') { toast('阿翔會在城堡旁等你，準備好了再點他！'); followPawn(true); return; }
      try {
        var fl = store.takeFlight(child.id, a === 'earth' ? 'earth' : null);   // 先寫入（已在木島起點），再演過場；中途關掉也不會卡在半路
        flightScene(child, fl);
      } catch (err) { toast(err.message, 'neg'); render(); }
    });
    draw();
    document.body.appendChild(el);
    document.body.classList.add('pawn-acting');
  }

  /**
   * 2026-12-15 五島全通：土島第 100 格的阿翔，每天免費載孩子飛去金／木／水／火島的第 0 格（今天用過就說明天再來）。
   */
  /**
   * 2026-12-20 家長：第 100 格選島改用新五島地圖。每座島程式加框（可以點）＋文字說明；孩子的圓形頭像代表現在在哪座島（土島），
   * 點一座島 → 飛機游標（背包「呼叫專機」的藍色小飛機，去外圍白底）飛過去 → 下方說明 → 按「出發」。加班要再過付錢確認卡。
   * 島框位置是地圖的百分比（x1, y1, x2, y2）；地圖 images/earth/trip/pilot_route_map.webp（4:3）。
   */
  var PILOT_PICK = { map: 'images/earth/trip/pilot_route_map.webp', plane: 'images/items/pilot_plane.webp',
    box: { fire: [11, 9, 43, 40], water: [52, 14, 95, 48], earth: [32, 33, 66, 64], gold: [9, 57, 41, 90], wood: [59, 55, 92, 92] } };
  function earthPilotTalk(child) {
    var routes = store.crossRoutes(child.id).filter(function (r) { return r.way === 'pilot' || r.way === 'home'; });
    if (!routes.length || document.getElementById('pilot-talk') || document.getElementById('flight')) return;
    if (ui.cam) { ui.cam.cx = EARTH_PILOT.x; ui.cam.cy = EARTH_PILOT.y - 60; applyCam(true); }
    var isles = routes.filter(function (r) { return r.way === 'pilot'; }), free = !isles.length || isles[0].free;
    var coins = store.getPlayer(child.id).coins, cost = GAME.PILOT_OVERTIME, short = Math.max(0, cost - coins);
    var el = document.createElement('div');
    el.className = 'pilot-talk pilot-pick'; el.id = 'pilot-talk';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', PILOT.name);
    var isl = function (id) { return ISLANDS.filter(function (x) { return x.id === id; })[0] || {}; };
    var head = '<div class="we-talk pilot-box">' + (PILOT.img ? talkPortrait(PILOT.img) : '') + '<span class="we-who">' + (PILOT.img ? '' : pilotArt('pilot-face')) + PILOT.name + '</span>';
    var pick = null;
    function mid(id) { var b = PILOT_PICK.box[id]; return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
    function tag(id) {
      if (id === 'earth') return '回第 0 格・免費';
      if (!isles.some(function (r) { return r.to === id; })) return '今天不能去';
      return free ? '免費' : short ? '還差 ' + short + ' 元' : '🎫 加班 ' + cost + ' 元';
    }
    function main() {
      var say = free ? h(child.name) + '，今天要坐專機去哪裡？點一座島吧！' : short ? '今天的專機飛過囉，明天再來載你！（回土島第 0 格免費）' : h(child.name) + '，今天的免費專機飛過囉！要請我加班嗎？';
      var me = mid('earth');
      el.innerHTML = head + '<p class="we-line">' + say + '</p>' +
        (free ? '' : '<p class="pilot-coins" data-testid="pilot-coins">🪙 島嶼幣 ' + coins + ' 元</p>') +
        '<div class="pp-map" data-testid="pilot-map"><img src="' + PILOT_PICK.map + '" alt="五座島的地圖" draggable="false">' +
        ['gold', 'wood', 'water', 'fire', 'earth'].map(function (id) {
          var b = PILOT_PICK.box[id], to = id === 'earth' ? 'home' : id, can = id === 'earth' || isles.some(function (r) { return r.to === id; }), off = !can || (id !== 'earth' && !free && short > 0);
          return '<button type="button" class="pp-isle' + (off ? ' off' : '') + '" data-pilot-to="' + to + '" data-testid="pilot-' + to + '"' + (off ? ' aria-disabled="true"' : '') + ' style="left:' + b[0] + '%;top:' + b[1] + '%;width:' + (b[2] - b[0]) + '%;height:' + (b[3] - b[1]) + '%;--c:' + h(isl(id).color || '#ccc') + '">' +
            '<b class="pp-tag"><span>' + (id === 'earth' ? '土島' : h(isl(id).name)) + '</span><small>' + tag(id) + '</small></b></button>';
        }).join('') +
        '<span class="pp-me" style="left:' + me[0] + '%;top:' + me[1] + '%" aria-hidden="true">' + characterArt(child) + '</span>' +
        '<img class="pp-plane" src="' + PILOT_PICK.plane + '" alt="" aria-hidden="true" draggable="false" style="left:' + me[0] + '%;top:' + me[1] + '%"></div>' +
        '<p class="pp-info" data-testid="pilot-info">點地圖上的島，飛機會飛過去</p>' +
        '<div class="pilot-acts"><button type="button" class="btn" data-pilot-no>等一下</button><button type="button" class="btn primary" data-pilot-go data-testid="pilot-go" disabled>出發 ✈️</button></div></div>';
    }
    function choose(to) {
      var id = to === 'home' ? 'earth' : to, m = mid(id), r = isles.filter(function (x) { return x.to === to; })[0];
      var btn = el.querySelector('[data-pilot-to="' + to + '"]'), info = el.querySelector('.pp-info'), go = el.querySelector('[data-pilot-go]');
      if (btn.classList.contains('off')) {
        info.textContent = to !== 'home' && !free && short > 0 ? '島嶼幣還差 ' + short + ' 元，今天的專機飛過囉，明天再來載你！' : '今天不能飛去那裡喔';
        return;
      }
      pick = to;
      el.querySelectorAll('.pp-isle').forEach(function (b) { b.classList.toggle('on', b === btn); });
      var pl = el.querySelector('.pp-plane'); pl.style.left = m[0] + '%'; pl.style.top = m[1] + '%'; pl.classList.toggle('flip', m[0] < mid('earth')[0] - 1);
      info.textContent = to === 'home' ? '回土島第 0 格（免費，不算今天的專機）' : '前往' + r.name + '・' + (free ? '今天的免費專機' : '🎫 請阿翔加班 ' + cost + ' 元');
      go.disabled = false; go.textContent = to === 'home' ? '回第 0 格 ✈️' : '出發去' + r.name + ' ✈️';
    }
    function confirmPay(to) {
      var r = isles.filter(function (x) { return x.to === to; })[0];
      el.innerHTML = head + '<p class="we-line">今天的免費專機飛過囉！要付 ' + cost + ' 元請我加班嗎？</p>' +
        '<p class="pilot-coins" data-testid="pilot-coins">🪙 現在有 ' + coins + ' 元，付完剩 ' + (coins - cost) + ' 元・目的地：' + h(r.name) + '</p>' +
        '<div class="pilot-acts"><button type="button" class="btn" data-pilot-later data-testid="pilot-pay-no">明天再說</button><button type="button" class="btn primary" data-pilot-pay="' + to + '" data-testid="pilot-pay">付 ' + cost + ' 元出發</button></div></div>';
    }
    function close() { el.remove(); document.body.classList.remove('pawn-acting'); followPawn(true); }
    function go(to, way, pay) {
      el.remove(); document.body.classList.remove('pawn-acting');
      try {
        var fl = store.takeRoute(child.id, to, way, pay ? { pay: true } : null);   // 先寫入（已在目的地），再演過場
        if (fl.paid) toast('🎫 付了 ' + fl.paid + ' 元請阿翔加班', 'pos');
        flightScene(child, fl);
      } catch (err) { toast(err.message, 'neg'); render(); }
    }
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-pilot-no]') || e.target.closest('[data-pilot-later]')) { close(); return; }
      var pay = e.target.closest('[data-pilot-pay]');
      if (pay) { go(pay.getAttribute('data-pilot-pay'), 'pilot', true); return; }
      if (e.target.closest('[data-pilot-go]')) {
        if (!pick) return;
        if (pick === 'home') { go('earth', 'home'); return; }
        if (!free) { confirmPay(pick); return; }
        go(pick, 'pilot'); return;
      }
      var t = e.target.closest('[data-pilot-to]');
      if (t) choose(t.getAttribute('data-pilot-to'));
    });
    main();
    document.body.appendChild(el);
    document.body.classList.add('pawn-acting');
  }
  /**
   * 2026-12-20 萊莫的購物籃：選一個已經解鎖的土島小遊戲（快手補貨要過第 65 格、忙碌午餐要過第 95 格），選了就用掉 1 個、馬上玩。
   */
  function basketPick(childId) {
    var ok = store.basketGames(childId);
    if (document.getElementById('basket-pick')) return;
    var el = document.createElement('div');
    el.className = 'pilot-talk'; el.id = 'basket-pick';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '萊莫的購物籃');
    var games = [['market', '🧺 萊莫的快手補貨', '第 65 格之後'], ['resto', '🍽️ 小莉的忙碌午餐', '第 95 格之後']];
    el.innerHTML = '<div class="we-talk pilot-box"><span class="we-who">🧺 萊莫的購物籃</span><p class="we-line">要多玩哪一個？（不占今天的 1 次小遊戲，每天最多用 1 個）</p>' +
      '<div class="pilot-isles">' + games.map(function (g) {
        var on = ok.indexOf(g[0]) >= 0;
        return '<button type="button" class="btn pilot-isle" data-basket="' + g[0] + '" data-testid="basket-' + g[0] + '"' + (on ? '' : ' disabled') + '><b>' + g[1] + '</b>' + (on ? '' : '<small>' + g[2] + '解鎖</small>') + '</button>';
      }).join('') + '</div><div class="pilot-acts"><button type="button" class="btn" data-basket="">先不要</button></div></div>';
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-basket]');
      if (!t || t.disabled) return;
      var g = t.getAttribute('data-basket');
      el.remove();
      if (!g) return;
      try { store.useLemoBasket(childId, g); setTimeout(function () { openMinigame(childId, '🧺 萊莫的購物籃：額外一局'); }, 0); }
      catch (err) { toast(err.message, 'neg'); render(); }
    });
    document.body.appendChild(el);
  }
  /**
   * 2026-12-15 呼叫專機（背包）：飛行學院訓練三完成後才能用；選一座去過的島 → 飛到那島第 0 格（每天最多 1 個）。
   */
  function airplanePick(childId) {
    var child = store.getChild(childId), targets = store.airplaneTargets(childId);
    if (!child || document.getElementById('pilot-talk') || document.getElementById('flight')) return;
    if (!targets.length) { toast('還沒有去過其他島喔！', 'neg'); return; }
    var isl = function (id) { return ISLANDS.filter(function (x) { return x.id === id; })[0] || {}; };
    var el = document.createElement('div');
    el.className = 'pilot-talk'; el.id = 'pilot-talk';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '呼叫專機');
    el.innerHTML = '<div class="we-talk pilot-box">' + (PILOT.img ? talkPortrait(PILOT.img) : '') + '<span class="we-who">' + PILOT.name + '</span>' +
      '<p class="we-line">收到呼叫！' + h(child.name) + '，要飛去哪一島的起點？</p>' +
      '<div class="pilot-isles">' + targets.map(function (k) {
        return '<button type="button" class="btn pilot-isle" data-plane-to="' + k + '" style="--c:' + h(isl(k).color || '#ccc') + '"><img src="' + h(isl(k).webp) + '" alt="" aria-hidden="true" draggable="false"><b>' + h(GAME.BOARDS[k].name) + '</b></button>';
      }).join('') + '</div>' +
      '<div class="pilot-acts"><button type="button" class="btn" data-plane-to="">先不要</button></div></div>';
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-plane-to]');
      if (!t) return;
      var to = t.getAttribute('data-plane-to');
      el.remove(); document.body.classList.remove('pawn-acting');
      if (!to) return;
      try {
        var fl = store.useAirplane(childId, to);
        if (route().name !== 'map') location.hash = '#map-' + childId;
        flightScene(child, fl);
      } catch (err) { toast(err.message, 'neg'); render(); }
    });
    document.body.appendChild(el);
    document.body.classList.add('pawn-acting');
  }

  // ---------- 2026-12-15 五島全通第 2 批：火島第 0 格的潛水艇、水島第 0 格樹幹洞口旁的魔法木棍（家長選，全通後才出現；規格 4-3） ----------
  // 座標是該島第一場景的地圖座標；圖沿用尋寶書的 images/earth/trip/（不放 SHELL）
  var CROSS_SPOT = {
    sub: { island: 'fire', x: 925, y: 1335, w: 170, img: 'images/earth/trip/sub_big.webp', label: '伊格尼的潛水艇：點我去水島', ask: '坐伊格尼的潛水艇去水島嗎？', go: '好，出發！' },
    climb: { island: 'water', x: 808, y: 1098, w: 28, img: 'images/earth/trip/magic_stick.webp', label: '洞口旁發光的魔法木棍：點我爬樹洞去木島', ask: '要用魔法木棍爬樹洞去木島嗎？', go: '好，爬上去！' }
  };
  function crossDecor(child, board, scene) {
    return store.crossRoutes(child.id).map(function (r) {
      var S = CROSS_SPOT[r.way];
      if (!S || S.island !== board.id || (scene && board.tiles[0].regionId !== scene.id)) return '';
      return '<div class="story-guide cross-spot cross-' + r.way + '" id="cross-' + r.way + '" data-tap="cross" data-way="' + r.way + '" style="left:' + S.x + 'px;top:' + S.y + 'px;width:' + S.w + 'px;z-index:' + Math.round(S.y / 6) + '" role="img" aria-label="' + S.label + '">' +
        '<img src="' + S.img + '" alt="" draggable="false"><span class="story-bang" aria-hidden="true">！</span></div>';
    }).join('');
  }
  /** 點潛水艇／魔法木棍：先問要不要去（爬樹洞會說今天還有沒有星星） */
  function crossAsk(child, way) {
    var S = CROSS_SPOT[way], r = store.crossRoutes(child.id).filter(function (x) { return x.way === way; })[0];
    if (!S || !r || document.getElementById('pilot-talk') || ui.busy) return;
    var p = store.getPlayer(child.id), extra = way === 'climb' ? (p.climbStarDay === store.today() ? '（今天已經拿過星星了，這次只當交通）' : '（今天第一次爬到頂送 ⭐' + GAME.CLIMB_STARS + '）') : '';
    var el = document.createElement('div');
    el.className = 'pilot-talk'; el.id = 'pilot-talk';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', S.label);
    el.innerHTML = '<div class="we-talk pilot-box"><p class="we-line">' + h(child.name) + '，' + h(S.ask) + h(extra) + '</p>' +
      '<div class="pilot-acts"><button type="button" class="btn" data-cross="">等一下</button><button type="button" class="btn primary" data-cross="go">' + h(S.go) + '</button></div></div>';
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-cross]');
      if (!t) return;
      el.remove(); document.body.classList.remove('pawn-acting');
      if (t.getAttribute('data-cross')) crossGo(child, way, r);
    });
    document.body.appendChild(el);
    document.body.classList.add('pawn-acting');
  }
  /** 走跨島路線：潛水艇、樹冠寶箱先寫入再演；爬樹洞爬到頂才寫入（中途離開還在水島第 0 格） */
  async function crossGo(child, way, r) {
    if (ui.busy) return;
    ui.busy = true; document.body.classList.add('pawn-acting'); toastEl.hidden = true;
    var ok = false;
    try {
      await loadWait(FIRE.crossAssets(way), { child: child });
      if (way === 'climb') {
        ok = await FIRE.crossTrip(child, 'climb', { onTop: function () { try { var got = store.finishClimb(child.id); render(); return got; } catch (err) { toast(err.message, 'neg'); return null; } } });
      } else {
        store.takeRoute(child.id, r.to, way);
        render();   // 背後的地圖先換成新島嶼
        ok = await FIRE.crossTrip(child, way);
      }
    } catch (err) { toast(err.message, 'neg'); }
    finally { ui.busy = false; document.body.classList.remove('pawn-acting'); }
    render();
    if (ok && store.getPlayer(child.id).island === r.to) toast('🏝️ 抵達' + r.name + '的起點！新的冒險開始囉！', 'pos');
  }

  /** 地圖上點到可互動的東西（地圖接管觸控，由 setupMap 的放開判斷呼叫） */
  function mapTap(child, el) {
    var kind = el.getAttribute('data-tap');
    if (kind === 'pick') { collectPick(el); return; }
    if (kind === 'pilot') { pilotTalk(child); return; }
    if (kind === 'xmas') { XMAS.tap(child, el); return; }   // 2026-12-23 聖誕老公公
    if (kind === 'cross') { crossAsk(child, el.getAttribute('data-way')); return; }
    if (kind === 'house') { houseTap(child, el); return; }
    if (kind === 'folk') { techTalk(child, 3200, FOLK_THANKS[Math.floor(Math.random() * FOLK_THANKS.length)], el); return; }
    if (kind === 'guide') {
      var id = el.getAttribute('data-story'), cfg = ISLAND_STORY[GAME.STORIES[id].island];
      if (store.waterTaskHere(child.id) === id) { runStory(child, id); return; }
      techTalk(child, 3200, cfg.spots[id].hint, el); return;
    }
    techTalk(child);
  }
  var pickJob = null;
  function collectPick(el) {
    if (!pickJob || el.classList.contains('got')) return;
    el.classList.add('got');
    pickJob.n++;
    document.querySelectorAll('.pick-hand').forEach(function (x) { x.remove(); });
    var c = document.getElementById('pick-count'); if (c) c.textContent = pickJob.n + ' / ' + pickJob.need;
    var f = document.getElementById('pick-fill'); if (f) f.style.width = (pickJob.n / pickJob.need * 100) + '%';
    setTimeout(function () { el.remove(); }, 400);
    if (pickJob.n >= pickJob.need) { var done = pickJob.done; pickJob = null; setTimeout(function () { var p = document.getElementById('story-panel'); if (p) p.remove(); done(); }, reduceMotion ? 100 : 500); }
  }
  /** 互動 collect：地圖上出現幾個發光的東西，點一下撿起來 */
  function storyCollect(board, id, sp, world) {
    var els = [];
    sp.items.forEach(function (o) {
      var q = storyXY(board, id, o), b = document.createElement('div');
      b.className = sp.itemCls; b.setAttribute('data-tap', 'pick'); b.setAttribute('role', 'button'); b.setAttribute('aria-label', sp.itemLabel);
      if (sp.itemIcon) b.textContent = sp.itemIcon;
      b.style.left = q.x + 'px'; b.style.top = q.y + 'px'; b.style.zIndex = 1500;
      world.appendChild(b); els.push(b);
    });
    var panel = document.createElement('div');
    panel.className = 'charge-panel story-panel' + (sp.top ? ' top' : ''); panel.id = 'story-panel';   // 面板放上方，不擋住地圖上的東西
    panel.innerHTML = '<b>' + h(sp.title) + '</b><small>' + h(sp.sub) + '</small><small class="pick-tip">👆 直接點畫面上的東西就能撿起來，不用走過去喔！</small><span class="charge-bar"><i id="pick-fill"></i></span><span class="story-count" id="pick-count">0 / ' + sp.items.length + '</span>';
    document.body.appendChild(panel);
    if (els[0]) els[0].insertAdjacentHTML('beforeend', '<i class="pick-hand" aria-hidden="true">👆</i>');   // 2026-11-19：第一個東西上面有手指在點，撿到第一個就消失
    return new Promise(function (resolve) { pickJob = { n: 0, need: sp.items.length, done: resolve, els: els }; });
  }
  /** 互動 press：按一個按鈕，地圖上出現變化（礦車開走、吊橋拉緊） */
  async function storyPress(board, id, sp, world) {
    var panel = document.createElement('div');
    panel.className = 'charge-panel story-panel' + (sp.top ? ' top' : ''); panel.id = 'story-panel';
    panel.innerHTML = '<b>' + h(sp.title) + '</b><small>' + h(sp.sub) + '</small><button type="button" class="btn primary charge-btn" id="story-btn">' + h(sp.btn) + '</button>';
    document.body.appendChild(panel);
    await new Promise(function (resolve) { panel.querySelector('#story-btn').addEventListener('click', resolve); });
    panel.remove();
    var a = storyXY(board, id, sp.path[0]), z = storyXY(board, id, sp.path[1]);
    {
      // 吊橋：一排木板從左到右拉緊出現
      var br = document.createElement('div');
      br.className = 'story-bridge'; br.id = 'story-bridge';
      var len = Math.hypot(z.x - a.x, z.y - a.y);
      br.style.left = a.x + 'px'; br.style.top = a.y + 'px'; br.style.width = len + 'px'; br.style.zIndex = 1500;
      br.style.transform = 'rotate(' + Math.atan2(z.y - a.y, z.x - a.x) + 'rad)';
      world.appendChild(br);
      await sleep(30); br.classList.add('go');
      await sleep(reduceMotion ? 100 : 1500);
      br.classList.add('bye');
      setTimeout(function () { br.remove(); }, 600);
    }
  }
  /**
   * 互動 scene：視窗裡先顯示「出問題」的圖，孩子拖曳拉桿拉到底後，同一個視窗換成「問題解決」的圖，按按鈕關閉
   * 還沒有正式圖時用 scene.fallback 暫代（加上「！」／「✨」標記）
   */
  /** 金島第 30 格（2026-12-19）：轉轍器開場 → 齒輪叔叔說明 → 礦車轉軌道任務版（2 關）→ 軌道接通的圖；中途離開回傳 false */
  async function storyRail(child, sp, guide) {
    if (!window.CGPRail) return false;
    preloadImages(window.CGPRail.assets(), 20000);
    var opt = { sound: soundOn(), reduceMotion: reduceMotion, name: child.name, npc: '齒輪叔叔' };
    var r1 = await window.CGPRail.play(Object.assign({ mode: 'switch' }, opt));
    if (!r1.done) return false;
    techTalk(child, 3600, sp.brief, guide);
    await sleep(reduceMotion ? 900 : 3400);
    var r2 = await window.CGPRail.play(Object.assign({ mode: 'story' }, opt));
    if (!r2.done) return false;
    var sc = sp.scene, panel = document.createElement('div');
    panel.className = 'scene-panel story-panel'; panel.id = 'story-panel';
    panel.innerHTML = '<div class="scene-art solved" id="scene-art"><img id="scene-img" src="' + sc.after + '" alt="軌道接通了" width="1200" height="900" decoding="async"></div>' +
      '<b id="scene-title">' + h(sc.doneTitle) + '</b><small id="scene-sub">' + h(sc.doneSub) + '</small>' +
      '<button type="button" class="btn primary charge-btn" id="scene-ok">' + h(sc.ok) + '</button>';
    document.body.appendChild(panel);
    await new Promise(function (resolve) { panel.querySelector('#scene-ok').addEventListener('click', resolve); });
    panel.remove();
    return true;
  }
  // ---------- 木島「森林派對」視窗互動（2026-11-09；圖片在 images/wood/party/） ----------
  var PARTY_IMG = 'images/wood/party/';
  /** 共用：開一個劇情視窗（上方場景圖、標題、說明），回傳 { panel, art, title, sub } */
  function partyPanel(sp, bg, extraCls) {
    var panel = document.createElement('div');
    panel.className = 'scene-panel story-panel party-panel ' + (extraCls || ''); panel.id = 'story-panel';
    panel.innerHTML = '<div class="scene-art party-art" id="party-art">' + (bg ? '<img class="party-bg" id="party-bg" src="' + PARTY_IMG + bg + '" alt="" width="1200" height="900" draggable="false">' : '') + '</div>' +
      '<b id="scene-title">' + h(sp.title) + '</b><small id="scene-sub">' + h(sp.sub) + '</small><div class="party-tools" id="party-tools"></div>';
    // 全螢幕遮罩：擋住後面的地圖，手指點偏了也不會拖到地圖或點到別的東西
    var shade = document.createElement('div');
    shade.className = 'party-shade'; shade.id = 'party-shade';
    shade.appendChild(panel);
    document.body.appendChild(shade);
    return { shade: shade, panel: panel, art: panel.querySelector('#party-art'), title: panel.querySelector('#scene-title'), sub: panel.querySelector('#scene-sub'), tools: panel.querySelector('#party-tools') };
  }
  /** 共用：完成後換標題、出現「太好了」按鈕，按下關閉 */
  function partyDone(P, sp) {
    P.title.textContent = sp.doneTitle; P.sub.textContent = sp.doneSub;
    P.tools.innerHTML = '<button type="button" class="btn primary charge-btn" id="scene-ok">🎉 太好了！</button>';
    return new Promise(function (resolve) { P.tools.querySelector('#scene-ok').addEventListener('click', function () { P.shade.remove(); resolve(); }); });
  }
  function partyImg(name, cls, label) {
    if (/^(bunny|hedgehog|owl)$/.test(name)) name += '_cut';   // 2026-12-15 家長：去掉貼紙白邊的版本
    return '<img class="' + cls + '" src="' + PARTY_IMG + name + '.webp" alt="' + (label || '') + '" width="256" height="256" draggable="false">';
  }
  /** 第 40 格：草地上散著 5 朵花＋5 顆莓果，點一下飛進下方的籃子 */
  async function storyMeadow(sp) {
    var P = partyPanel(sp, 'meadow.webp');
    var need = { flower: 5, berries: 5 }, got = { flower: 0, berries: 0 }, spots = [];
    function count() { P.tools.innerHTML = '<span class="party-count" id="meadow-count">🌸 ' + got.flower + ' / 5　🍓 ' + got.berries + ' / 5</span>'; }
    count();
    function freeSpot() {   // 草地中間隨機，彼此不要太近、避開下方籃子
      for (var t = 0; t < 40; t++) {
        var x = 12 + Math.random() * 76, y = 14 + Math.random() * 56;
        if (spots.every(function (q) { return Math.hypot(q[0] - x, (q[1] - y) * 0.75) > 13; })) { spots.push([x, y]); return [x, y]; }
      }
      var q = [12 + Math.random() * 76, 14 + Math.random() * 56]; spots.push(q); return q;
    }
    await new Promise(function (resolve) {
      ['flower', 'berries'].forEach(function (kind) {
        for (var i = 0; i < need[kind]; i++) {
          var q = freeSpot(), b = document.createElement('button');
          b.type = 'button'; b.className = 'meadow-item meadow-' + kind; b.setAttribute('data-kind', kind); b.setAttribute('aria-label', kind === 'flower' ? '花' : '莓果');
          b.style.left = q[0] + '%'; b.style.top = q[1] + '%';
          b.innerHTML = partyImg(kind, 'meadow-img');
          b.addEventListener('click', function () {
            var me = this;
            if (me.classList.contains('got')) return;
            me.classList.add('got');
            me.style.left = '50.5%'; me.style.top = '84%';   // 飛進籃子
            got[me.getAttribute('data-kind')]++; count();
            setTimeout(function () { me.remove(); }, reduceMotion ? 50 : 600);
            if (got.flower >= need.flower && got.berries >= need.berries) setTimeout(resolve, reduceMotion ? 100 : 650);
          });
          P.art.appendChild(b);
        }
      });
    });
    await partyDone(P, sp);
  }
  /**
   * 第 65 格：把花瓣、樹葉貼紙「拖曳」到邀請卡上（點一下也會貼在卡片上隨機位置），貼 6 個以上完成；
   * 接著出現兔子、刺蝟、貓頭鷹，點一隻送一張邀請卡
   */
  /** 邀請卡可以畫圖的粉彩顏色 */
  var INVITE_COLORS = [['#f7a1c4', '粉紅'], ['#fbe08a', '粉黃'], ['#9fd3f5', '粉藍'], ['#a8e2a8', '粉綠'], ['#c9adf0', '粉紫']];
  async function storyInvite(sp) {
    var P = partyPanel(sp, null, 'invite-panel');
    var NEED = 6, MAX = 20, AREA = 0.17;   // 至少 6 張才能完成、最多 20 張；AREA：白色內框離卡片邊緣的比例（和 CSS .invite-area 一致）
    P.art.classList.add('invite-art');
    P.art.innerHTML = '<div class="invite-card" id="invite-card"><img class="invite-card-img" src="' + PARTY_IMG + 'card.webp" alt="邀請卡" width="640" height="640" draggable="false">' +
      '<div class="invite-area" id="invite-area"><canvas class="invite-draw" id="invite-draw" aria-label="在卡片上畫圖"></canvas></div><span class="invite-count" id="invite-count">0 / ' + MAX + '</span></div>';
    P.tools.innerHTML = '<div class="pen-tray" role="radiogroup" aria-label="畫筆顏色">' + INVITE_COLORS.map(function (c, i) {
      return '<button type="button" class="pen-color' + (i ? '' : ' on') + '" data-color="' + c[0] + '" role="radio" aria-checked="' + (i ? 'false' : 'true') + '" aria-label="' + c[1] + '畫筆" style="--pen:' + c[0] + '"></button>';
    }).join('') + '<button type="button" class="pen-color pen-eraser" data-color="erase" role="radio" aria-checked="false" aria-label="橡皮擦">🧽</button></div>' +
      '<div class="sticker-tray">' + [['petal', '花瓣'], ['leaf', '樹葉']].map(function (s) {
        return '<button type="button" class="sticker-src" data-sticker="' + s[0] + '" aria-label="' + s[1] + '貼紙">' + partyImg(s[0], 'sticker-img') + '<small>' + s[1] + '</small></button>';
      }).join('') + '<div class="pen-actions"><button type="button" class="pen-act" id="invite-undo" disabled>↩ 上一步</button><button type="button" class="pen-act" id="invite-clear" disabled>🗑 全部清除</button></div></div>' +
      '<button type="button" class="btn primary charge-btn" id="invite-done" disabled>💌 卡片做好了！</button>';
    var area = P.art.querySelector('#invite-area'), cnt = P.art.querySelector('#invite-count'), doneBtn = P.tools.querySelector('#invite-done');
    var cv = P.art.querySelector('#invite-draw'), ctx = cv.getContext('2d');
    var undoBtn = P.tools.querySelector('#invite-undo'), clearBtn = P.tools.querySelector('#invite-clear');
    var strokes = [], stickers = [], history = [], pen = INVITE_COLORS[0][0];
    function refresh() {
      cnt.textContent = stickers.length + ' / ' + MAX;
      cnt.classList.toggle('ok', stickers.length >= NEED);
      doneBtn.disabled = stickers.length < NEED;
      undoBtn.disabled = !history.length;
      clearBtn.disabled = !strokes.length && !stickers.length;
      P.tools.querySelectorAll('.sticker-src').forEach(function (b) { b.classList.toggle('full', stickers.length >= MAX); });
    }
    // 畫圖：線條用比例座標記下來，上一步、橡皮擦、改變大小時整張重畫
    function drawStroke(c, st, W, H) {
      c.save();
      c.globalCompositeOperation = st.erase ? 'destination-out' : 'source-over';
      c.strokeStyle = c.fillStyle = st.erase ? '#000' : st.color;
      c.lineWidth = (st.erase ? 0.08 : 0.025) * W; c.lineCap = c.lineJoin = 'round';
      if (st.pts.length === 1) { c.beginPath(); c.arc(st.pts[0][0] * W, st.pts[0][1] * H, c.lineWidth / 2, 0, Math.PI * 2); c.fill(); }
      else { c.beginPath(); c.moveTo(st.pts[0][0] * W, st.pts[0][1] * H); for (var i = 1; i < st.pts.length; i++) c.lineTo(st.pts[i][0] * W, st.pts[i][1] * H); c.stroke(); }
      c.restore();
    }
    function redraw() {
      var r = area.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      ctx.clearRect(0, 0, w, h);
      strokes.forEach(function (st) { drawStroke(ctx, st, w, h); });
    }
    redraw();
    if (window.ResizeObserver) new ResizeObserver(redraw).observe(area);
    P.tools.querySelectorAll('.pen-color').forEach(function (b) {
      b.addEventListener('click', function () {
        pen = b.getAttribute('data-color');
        P.tools.querySelectorAll('.pen-color').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
      });
    });
    cv.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
      var r = cv.getBoundingClientRect();
      function pt(ev) { return [Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))]; }
      var st = { color: pen, erase: pen === 'erase', pts: [pt(e)] };
      strokes.push(st); history.push({ t: 'stroke' });
      drawStroke(ctx, st, cv.width, cv.height);
      function move(ev) {
        st.pts.push(pt(ev));
        drawStroke(ctx, { color: st.color, erase: st.erase, pts: st.pts.slice(-2) }, cv.width, cv.height);
      }
      function up() {
        cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up);
        refresh();
      }
      cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    });
    function stick(kind, px, py) {   // px、py：在貼紙區的比例（0～1）
      if (stickers.length >= MAX) return;
      var rot = Math.round(Math.random() * 60 - 30);
      var el = document.createElement('img');
      el.className = 'card-sticker'; el.src = PARTY_IMG + kind + '.webp'; el.alt = ''; el.draggable = false;
      el.style.left = (px * 100).toFixed(1) + '%'; el.style.top = (py * 100).toFixed(1) + '%';
      el.style.transform = 'translate(-50%, -50%) rotate(' + rot + 'deg)';
      area.appendChild(el);
      stickers.push({ el: el, px: px, py: py, rot: rot }); history.push({ t: 'sticker' });
      refresh();
    }
    undoBtn.addEventListener('click', function () {
      var h = history.pop();
      if (!h) return;
      if (h.t === 'stroke') { strokes.pop(); redraw(); }
      else if (h.t === 'sticker') stickers.pop().el.remove();
      else {   // 復原「全部清除」
        strokes = h.strokes; stickers = h.stickers;
        stickers.forEach(function (k) { area.appendChild(k.el); });
        redraw();
      }
      refresh();
    });
    clearBtn.addEventListener('click', function () {
      history.push({ t: 'clear', strokes: strokes, stickers: stickers });
      stickers.forEach(function (k) { k.el.remove(); });
      strokes = []; stickers = [];
      redraw(); refresh();
    });
    P.tools.querySelectorAll('.sticker-src').forEach(function (src) {
      src.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (stickers.length >= MAX) { src.classList.remove('shake'); void src.offsetWidth; src.classList.add('shake'); return; }
        var kind = src.getAttribute('data-sticker'), sx = e.clientX, sy = e.clientY, moved = false;
        var ghost = document.createElement('img');
        ghost.className = 'sticker-ghost'; ghost.src = PARTY_IMG + kind + '.webp'; ghost.alt = '';
        ghost.style.left = sx + 'px'; ghost.style.top = sy + 'px';
        document.body.appendChild(ghost);
        try { src.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
        function move(ev) {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) moved = true;
          ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
        }
        function up(ev) {
          src.removeEventListener('pointermove', move); src.removeEventListener('pointerup', up); src.removeEventListener('pointercancel', up);
          ghost.remove();
          var r = area.getBoundingClientRect();
          if (!moved) stick(kind, 0.1 + Math.random() * 0.8, 0.1 + Math.random() * 0.8);   // 點一下：貼在卡片上隨機位置
          else if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) stick(kind, (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
        }
        src.addEventListener('pointermove', move); src.addEventListener('pointerup', up); src.addEventListener('pointercancel', up);
      });
    });
    refresh();
    await new Promise(function (resolve) { doneBtn.addEventListener('click', resolve); });
    // 先把整張卡片（卡片圖＋畫的圖＋貼紙）合成一張 PNG，下載按鈕按下去就能直接存（手機分享選單需要在點擊當下呼叫）
    var cardBlob = null;
    (function () {
      var card = P.art.querySelector('.invite-card-img'), S = card.naturalWidth || 640;
      var out = document.createElement('canvas'); out.width = out.height = S;
      var c = out.getContext('2d');
      c.drawImage(card, 0, 0, S, S);
      var x0 = S * AREA, aw = S * (1 - AREA * 2);
      var layer = document.createElement('canvas'); layer.width = layer.height = Math.round(aw);
      var lc = layer.getContext('2d');
      strokes.forEach(function (st) { drawStroke(lc, st, layer.width, layer.height); });   // 用原始比例重畫，畫質不受螢幕大小影響
      c.drawImage(layer, x0, x0, aw, aw);
      stickers.forEach(function (k) {
        var im = k.el, w = aw * 0.18, h = w * ((im.naturalHeight || 1) / (im.naturalWidth || 1));
        c.save(); c.translate(x0 + k.px * aw, x0 + k.py * aw); c.rotate(k.rot * Math.PI / 180);
        c.drawImage(im, -w / 2, -h / 2, w, h); c.restore();
      });
      try { out.toBlob(function (b) { cardBlob = b; }, 'image/png'); } catch (err) { /* 圖片跨來源時不能匯出 */ }
    })();

    // 送卡片給三隻森林動物
    P.title.textContent = sp.doneTitle; P.sub.textContent = sp.doneSub;
    P.art.classList.add('invite-send');
    P.art.querySelector('#invite-card').classList.add('small');
    var friends = document.createElement('div');
    friends.className = 'invite-friends';
    friends.innerHTML = [['bunny', '兔子'], ['hedgehog', '刺蝟'], ['owl', '貓頭鷹']].map(function (a) {
      return '<button type="button" class="invite-friend" data-friend="' + a[0] + '" aria-label="送給' + a[1] + '">' + partyImg(a[0], 'friend-img') + '<span class="friend-thanks">謝謝！</span></button>';
    }).join('');
    P.art.appendChild(friends);
    P.tools.innerHTML = '<span class="party-count" id="invite-sent">已送出 0 / 3</span>' +
      '<button type="button" class="btn small invite-save" id="invite-save">⬇ 下載我的卡片</button>';
    P.tools.querySelector('#invite-save').addEventListener('click', function () {
      if (!cardBlob) { toast('卡片還在準備中，再按一次'); return; }
      var name = 'forest-party-card.png';
      var file = window.File ? new File([cardBlob], name, { type: 'image/png' }) : null;
      // 手機、平板：跳出分享選單，可以選「儲存影像」；電腦：直接下載
      if (file && !window.__cgpNoShare && navigator.canShare && navigator.canShare({ files: [file] }) && window.matchMedia('(pointer: coarse)').matches) {
        navigator.share({ files: [file], title: '森林派對邀請卡' }).catch(function () { /* 取消分享 */ });
        return;
      }
      var url = URL.createObjectURL(cardBlob), link = document.createElement('a');
      link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    });
    var sent = 0;
    await new Promise(function (resolve) {
      friends.querySelectorAll('.invite-friend').forEach(function (f) {
        f.addEventListener('click', function () {
          if (f.classList.contains('got')) return;
          f.classList.add('got'); sent++;
          P.tools.querySelector('#invite-sent').textContent = '已送出 ' + sent + ' / 3';
          if (sent >= 3) setTimeout(resolve, reduceMotion ? 100 : 900);
        });
      });
    });
    await partyDone(P, sp);
  }
  /** 第 92 格：選一種裝飾，再點場地的任何地方（桌上、舞台、草地、樹上都可以）放上去；放滿 10 個換成派對完成的畫面 */
  var PARTY_NEED = 10;
  var PARTY_DECOS = [['vase', '花瓶'], ['pinecone', '松果'], ['juice', '莓果汁'], ['basket', '一籃莓果'], ['balloons', '汽球']];
  async function storyParty(sp) {
    var P = partyPanel(sp, 'party_empty.webp');
    var pick = PARTY_DECOS[0][0], filled = 0;
    P.tools.innerHTML = '<div class="deco-tray" role="radiogroup" aria-label="選擇裝飾">' + PARTY_DECOS.map(function (d, i) {
      var src = d[0] === 'pinecone' ? 'images/wood/leaf_pinecone.webp' : PARTY_IMG + d[0] + '.webp';
      return '<button type="button" class="deco-src' + (i ? '' : ' on') + '" data-deco="' + d[0] + '" role="radio" aria-checked="' + (i ? 'false' : 'true') + '" aria-label="' + d[1] + '"><img src="' + src + '" alt="" width="256" height="256" draggable="false"><small>' + d[1] + '</small></button>';
    }).join('') + '</div><span class="party-count" id="party-count">0 / ' + PARTY_NEED + '</span>' +
      '<div class="party-acts"><button type="button" class="btn" id="party-undo" disabled>↩ 收回一個</button><button type="button" class="btn primary" id="party-ok" disabled>🎉 布置好了！</button></div>';
    P.tools.querySelectorAll('.deco-src').forEach(function (b) {
      b.addEventListener('click', function () {
        pick = b.getAttribute('data-deco');
        P.tools.querySelectorAll('.deco-src').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
      });
    });
    P.art.classList.add('party-free');
    await new Promise(function (resolve) {
      var drag = null, undoBtn = P.tools.querySelector('#party-undo'), okBtn = P.tools.querySelector('#party-ok');
      function count() {
        filled = P.art.querySelectorAll('.party-deco').length;
        P.tools.querySelector('#party-count').textContent = filled + ' / ' + PARTY_NEED;
        undoBtn.disabled = !filled; okBtn.disabled = filled < PARTY_NEED;
        P.sub.textContent = filled >= PARTY_NEED ? '放好了！還可以拖著裝飾換位置，滿意了就按「布置好了」' : sp.sub;
      }
      function moveTo(d, e) {
        var r = P.art.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var x = Math.max(6, Math.min(94, (e.clientX - r.left) / r.width * 100)), y = Math.max(8, Math.min(92, (e.clientY - r.top) / r.height * 100));
        d.style.left = x.toFixed(1) + '%'; d.style.top = y.toFixed(1) + '%'; d.style.zIndex = Math.round(y);
      }
      // 手指碰到空的地方：放一個新的；碰到已經放好的裝飾：抓起來。兩種都可以接著拖到想要的位置
      P.art.addEventListener('pointerdown', function (e) {
        if (e.cancelable) e.preventDefault();
        var d = e.target.closest ? e.target.closest('.party-deco') : null;
        if (!d) {
          if (filled >= PARTY_NEED) return;
          d = document.createElement('span');
          d.className = 'party-deco deco-' + pick;
          d.innerHTML = '<img src="' + (pick === 'pinecone' ? 'images/wood/leaf_pinecone.webp' : PARTY_IMG + pick + '.webp') + '" alt="" width="256" height="256" draggable="false">';
          moveTo(d, e);
        }
        P.art.appendChild(d);   // 最後碰的排在最後（「收回一個」收的就是它）
        d.classList.add('hold'); drag = d; count();
        try { P.art.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器沒有也能放，只是不能拖 */ }
      });
      P.art.addEventListener('pointermove', function (e) { if (drag) moveTo(drag, e); });
      function drop() { if (drag) { drag.classList.remove('hold'); drag = null; } }
      P.art.addEventListener('pointerup', drop); P.art.addEventListener('pointercancel', drop);
      undoBtn.addEventListener('click', function () { var all = P.art.querySelectorAll('.party-deco'); if (all.length) all[all.length - 1].remove(); count(); });
      okBtn.addEventListener('click', function () { if (filled >= PARTY_NEED) resolve(); });
    });
    // 放滿了：換成派對完成的畫面（動物們跳舞、串燈亮起）
    P.art.querySelectorAll('.party-deco').forEach(function (s) { s.remove(); }); P.art.classList.remove('party-free');
    var bg = P.art.querySelector('#party-bg');
    bg.src = PARTY_IMG + 'party_done.webp'; P.art.classList.add('party-done');
    await partyDone(P, sp);
  }
  /** 互動 charge：連點充能，地圖上的光跟著變亮 */
  async function storyCharge(board, id, sp, world) {
    var q = storyXY(board, id, sp.glow), glow = document.createElement('div');
    glow.className = 'story-glow'; glow.id = 'story-glow';
    glow.style.left = q.x + 'px'; glow.style.top = q.y + 'px'; glow.style.zIndex = 1500;
    world.appendChild(glow);
    await chargeTower({ title: sp.title, sub: sp.sub, btn: sp.btn, full: sp.full, onTap: function (r) { glow.style.setProperty('--charge', r.toFixed(2)); } });
    glow.classList.add('full');
    await sleep(reduceMotion ? 100 : 1400);
    glow.classList.add('bye');
    setTimeout(function () { glow.remove(); }, 600);
  }
  /** 劇情演出：鏡頭移過去 → 導遊說明 → 孩子互動 → 地圖變化 → 導遊道謝＋⭐3 → 回到角色 */
  // ---------- 2026-12-15 逐格重玩（五島全通第 3 批；docs/REPLAY_PLAN.md） ----------
  /** 走路途中停在已完成的任務格：導遊問要不要重玩 → 'play'／'skip' */
  function replayAsk(child, hold) {
    return new Promise(function (resolve) {
      var g = (ISLAND_STORY[store.getPlayer(child.id).island] || {}).guide || {};
      var el = document.createElement('div');
      el.className = 'pilot-talk replay-ask'; el.id = 'replay-ask';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '要不要重玩任務');
      el.innerHTML = '<div class="we-talk pilot-box' + (g.cls === 'wood-elf' ? ' we-elf' : '') + '">' + (g.img ? talkPortrait(g.img) : '') + '<span class="we-who">' + h(g.label || '導遊') + '</span>' +
        '<p class="we-line">' + h(child.name) + '，要重玩「' + h(hold.name) + '」嗎？' + (hold.pick ? '選尋寶書的一頁重新走一次，可以拿到那座島的特產 ×' + GAME.SPECIAL_GIVE + '！'   // 2026-12-16 第 97 格選一頁重做
          : '玩完可以選 ⭐' + GAME.REPLAY_STARS + ' 或 🪙' + GAME.REPLAY_COINS + ' 島嶼幣！') + '</p>' +
        (hold.long ? '<p class="muted small">這個任務會一次演完，比較長喔！</p>' : '') +
        '<div class="pilot-acts"><button type="button" class="btn" data-replay="skip">跳過，繼續走</button><button type="button" class="btn primary" data-replay="play">🔁 重玩</button></div></div>';
      el.addEventListener('click', function (e) { var t = e.target.closest('[data-replay]'); if (!t) return; el.remove(); resolve(t.getAttribute('data-replay')); });
      document.body.appendChild(el);
    });
  }
  /** ⭐3 或 🪙6 二選一的對話框（兩個按鈕一樣大，家長 12-15）；回傳 'star'／'coin' */
  function rewardPick(who, line, id) {
    return new Promise(function (resolve) {
      var el = document.createElement('div');
      el.className = 'pilot-talk replay-reward'; el.id = id || 'replay-reward';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '選一個獎勵');
      el.innerHTML = '<div class="we-talk pilot-box"><span class="we-who">' + who + '</span>' +
        '<p class="we-line">' + line + '</p>' +
        '<div class="pilot-acts"><button type="button" class="btn primary" data-reward="star">⭐ 能量星星 ×' + GAME.REPLAY_STARS + '</button><button type="button" class="btn primary" data-reward="coin">🪙 島嶼幣 ×' + GAME.REPLAY_COINS + '</button></div></div>';
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-reward]'); if (!t) return;
        el.remove(); resolve(t.getAttribute('data-reward'));
      });
      document.body.appendChild(el);
    });
  }
  /** 重玩演完：⭐3 或 🪙6 二選一 */
  function replayReward(child, hold) {
    return rewardPick('🔁 重玩完成！', h(child.name) + '，「' + h(hold.name) + '」又完成一次了！選一個獎勵：').then(function (kind) {
      try {
        var r = store.finishReplay(child.id, hold.group, kind);
        toast(r ? (r.kind === 'star' ? '⭐ 重玩獎勵：+' + r.amount + ' 能量星星' : '🪙 重玩獎勵：+' + r.amount + ' 島嶼幣') : '今天這個任務的獎勵已經拿過囉！', 'pos');
      } catch (err) { toast(err.message, 'neg'); }
      render();
    });
  }
  /** 重玩一個任務組的演出（不寫主線進度、不給第一次的物品）；回傳 false＝中途離開（不給獎勵） */
  /**
   * 2026-12-16 第 97 格選一頁重做（docs/earth/COIN_ECONOMY_PLAN.md 第七、十一節）：選頁 → 只走那一頁 → 那座島的特產各 ×3（每種最多 9 份）。
   * 重做的頁不給島嶼幣、不選 ⭐／🪙；每頁每天 1 次。回傳 'got'＝拿到特產，false＝沒選或中途闔上書。
   */
  function tripPagePick(child) {
    return new Promise(function (resolve) {
      var p = store.getPlayer(child.id), el = document.createElement('div');
      el.className = 'pilot-talk replay-ask trip-pick'; el.id = 'trip-pick';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '選一頁重做');
      el.innerHTML = '<div class="we-talk pilot-box"><span class="we-who">📖 開幕大餐尋寶書</span><p class="we-line">要重做哪一頁？走完拿那座島的特產 ×' + GAME.SPECIAL_GIVE + '（每種最多存 ' + GAME.SPECIAL_MAX + ' 份）</p>' +
        '<div class="trip-pages">' + GAME.BOOK.PAGES.map(function (P, i) {
          var sp = GAME.SPECIALS.filter(function (s) { return s.page === i; }), open = store.tripRedoOpen(child.id, i);
          return '<button type="button" class="btn' + (open ? ' primary' : '') + '" data-page="' + i + '"' + (open ? '' : ' disabled') + '>' + h(TRIP_PAGE_NAME[P.id] || P.id) + '<small>' +
            sp.map(function (s) { return s.icon + ' ' + h(s.name) + ' ' + (p.specials[s.id] || 0) + '/' + GAME.SPECIAL_MAX; }).join('・') + (open ? '' : '・今天做過了') + '</small></button>';
        }).join('') + '</div>' +
        '<div class="pilot-acts"><button type="button" class="btn" data-page="-1">今天不重做了</button></div></div>';
      el.addEventListener('click', function (e) { var t = e.target.closest('[data-page]'); if (!t || t.disabled) return; el.remove(); resolve(Number(t.getAttribute('data-page'))); });
      document.body.appendChild(el);
    });
  }
  var TRIP_PAGE_NAME = { fire: '🌋 火島頁', water: '🌊 水島頁', wood: '🌳 木島頁', gold: '⚙️ 金島頁' };
  async function tripRedo(child) {
    var page = await tripPagePick(child);
    if (page < 0) return false;
    var kid = Object.assign({}, child, { preview: true, replay: true }), done;
    document.body.classList.add('pawn-acting', 'story-on');
    try { done = await EARTH.replayPage(kid, page); } finally { document.body.classList.remove('pawn-acting', 'story-on'); }
    if (!done) return false;
    var r = store.finishTripRedo(child.id, page);
    await new Promise(function (resolve) {
      var el = document.createElement('div');
      el.className = 'pilot-talk replay-reward'; el.id = 'trip-special';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '拿到特產');
      el.innerHTML = '<div class="we-talk pilot-box"><span class="we-who">🧺 拿到特產！</span>' +
        r.items.map(function (it) { return '<p class="we-line">' + it.icon + ' ' + h(it.name) + (it.add ? ' +' + it.add : '') + '（現在 ' + it.have + ' 份）' + (it.full ? '：冰箱放不下了！' : '') + '</p>'; }).join('') +
        '<p class="muted small">之後在我的餐廳做菜用得到喔！</p><div class="pilot-acts"><button type="button" class="btn primary" data-ok>好！</button></div></div>';
      el.querySelector('[data-ok]').addEventListener('click', function () { el.remove(); resolve(); });
      document.body.appendChild(el);
    });
    render();
    return 'got';
  }
  async function replayRun(child, hold) {
    var id = hold.group;
    if (hold.pick) return tripRedo(child);
    if (id === 'meal') { await mealStory(child, true); return true; }   // 齒輪小屋本來就能重玩（每天 1 個寶箱照舊）
    if (id === 'tower') { await towerReplay(child); return true; }
    var board = store.getBoard(child.id), sp = (ISLAND_STORY[board.id] || {}).spots;
    sp = sp && sp[id];
    if (sp && (sp.type === 'water' || sp.type === 'fire' || sp.type === 'earth')) {   // 2026-12-16 3b 水島、火島（3c 土島）：任務用預覽模式（child.replay）演，不寫存檔、不給第一次的物品
      var kid = Object.assign({}, child, { preview: true, replay: true }), ok;
      document.body.classList.add('pawn-acting', 'story-on');
      try {
        if (ui.cam) { var wc = storyXY(board, id, sp.cam); ui.cam.cx = wc.x; ui.cam.cy = wc.y; applyCam(true); await sleep(reduceMotion ? 50 : 600); }
        ok = sp.type === 'earth' ? await EARTH.replay(kid, id) : sp.type === 'fire' ? await FIRE.fireTask(kid, id) : await waterTask(kid, id, sp, null);
      } finally { document.body.classList.remove('pawn-acting', 'story-on'); }
      return ok !== false;   // 中途離開（先休息）：不給重玩獎勵
    }
    ui.replayStory = id; render();
    try { runStory.inMove = true; await runStory(child, id, true); } finally { runStory.inMove = false; ui.replayStory = null; }
    return true;
  }
  /** 金島能源塔重玩：塔先變暗 → 充電 → 亮起（不改走過的格數） */
  async function towerReplay(child) {
    var t = document.getElementById('gold-tower');
    ui.busy = true; document.body.classList.add('pawn-acting', 'story-on');
    try {
      if (t) t.classList.remove('lit');
      await lookAtTower();
      techTalk(child, 3000, '能源塔又沒電了！' + child.name + '，再幫我充一次電！');
      await sleep(reduceMotion ? 800 : 2400);
      await chargeTower();
      towerPowerOn();
      await sleep(reduceMotion ? 50 : 700);
      techTalk(child, 3000, '謝謝你！能源塔又亮起來了！');
      await sleep(reduceMotion ? 1200 : 3000);
      followPawn(true);
      await sleep(reduceMotion ? 50 : 500);
    } finally { document.body.classList.remove('pawn-acting', 'story-on'); }
  }
  /**
   * 移動停在重玩格：問 → 重玩（演完選獎勵）或跳過 → 走完剩下步數（可能又停下）。
   * @returns {{ path, event, found }|null} 剩下步數走完的結果（沒有停下回傳 null）
   */
  async function replayStops(child) {
    var all = null;
    for (var hold = store.replayHold(child.id); hold; hold = store.replayHold(child.id)) {
      render(); followPawn(true);   // 上方「位置」先更新成停下的那格
      var ans = window.__cgpNoReplay ? 'skip' : await replayAsk(child, hold);   // __cgpNoReplay：自動測試用（舊流程不停下來問），重玩另有專門測試
      if (ans === 'play') {
        try {
          store.startReplay(child.id, hold.group);
          var ran = await replayRun(child, hold);
          if (ran === true) await replayReward(child, hold);
          else if (!ran) toast('下次經過再來重玩吧！', 'pos');   // 'got'＝第 97 格重做頁已經給了特產
        }
        catch (err) { toast(err.message, 'neg'); }
      } else store.skipReplay(child.id, hold.group);
      ui.busy = true; document.body.classList.remove('pawn-acting');
      var m = store.resumeMove(child.id);
      render();
      await hopAlong(child, m.path);
      all = all ? { path: all.path.concat(m.path), event: m.event, found: all.found + (m.found || 0) } : { path: m.path, event: m.event, found: m.found || 0 };
    }
    return all;
  }
  /** 重新整理時還停在重玩格（還沒回答）：點骰子或地圖時接著問，回答完走完剩下步數 */
  async function replayResume(child) {
    if (ui.busy || document.getElementById('replay-ask')) return;
    ui.busy = true;
    var r = null;
    try { r = await replayStops(child); } finally { ui.busy = false; }
    render();
    if (!r) return;
    var cards = eventCards(r.event, r.found);
    if (r.event && r.event.minigame) { openMinigame(child.id, '停在第 ' + store.getPlayer(child.id).pos + ' 格'); return; }
    if (cards.length) eventPopup('停在第 ' + store.getPlayer(child.id).pos + ' 格', cards);
  }
  async function runStory(child, id, replay) {
    var board = store.getBoard(child.id), cfg = ISLAND_STORY[board.id], sp = cfg && cfg.spots[id], world = document.getElementById('map-world');
    var guide = document.querySelector('.story-guide[data-story="' + id + '"]');
    if (sp && (sp.type === 'water' || sp.type === 'fire' || sp.type === 'earth')) {   // 水島、火島、土島：任務視窗自己完成資料寫入（鯊魚過關會移到第 49 格）
      if (ui.busy && !runStory.inMove) return;
      ui.busy = true; document.body.classList.add('pawn-acting', 'story-on');
      try { if ((guide || sp.type === 'fire') && ui.cam) { var wc = storyXY(board, id, sp.cam); ui.cam.cx = wc.x; ui.cam.cy = wc.y; applyCam(true); await sleep(reduceMotion ? 50 : 600); } if (sp.type === 'earth') await EARTH.earthTask(child, id); else if (sp.type === 'fire') await FIRE.fireTask(child, id); else await waterTask(child, id, sp, guide); }
      finally { ui.busy = false; document.body.classList.remove('pawn-acting', 'story-on'); }
      render();
      return;
    }
    if (sp && sp.type === 'meal') { await mealStory(child, false); return; }
    if (!sp || !world || !guide) return;
    ui.busy = true; document.body.classList.add('pawn-acting', 'story-on');
    try {
      var cam = storyXY(board, id, sp.cam);
      if (ui.cam) { ui.cam.cx = cam.x; ui.cam.cy = cam.y; applyCam(true); await sleep(reduceMotion ? 50 : 800); }
      techTalk(child, 3000, sp.intro.replace('{name}', child.name), guide);
      await sleep(reduceMotion ? 800 : 2600);
      if (sp.type === 'rail') {   // 第 30 格：中途按 ✕ 離開就不算完成（走到就停，下次擲骰再開始）
        if (!(await storyRail(child, sp, guide))) { toast('🚃 礦車還在等你，下次出發再幫齒輪叔叔！'); followPawn(true); return; }
      } else if (sp.type === 'gem') {   // 第 48 格：分類寶石任務版（看顏色、看形狀 2 關）
        if (!window.CGPGem) return;
        preloadImages(window.CGPGem.assets(), 20000);
        var gr = await window.CGPGem.play({ mode: 'story', sound: soundOn(), reduceMotion: reduceMotion, name: child.name, npc: '大石叔叔' });
        if (!gr.done) { toast('💎 寶石還在等你，下次出發再幫大石叔叔！'); followPawn(true); return; }
      } else if (sp.type === 'treehouse') {   // 木島第 59 格：疊木頭蓋樹屋任務版（1 關、掉下去回材料區、不會失敗）
        if (!window.CGPTreehouse) return;
        preloadImages(window.CGPTreehouse.assets(), 20000);
        var tr = await window.CGPTreehouse.play({ mode: 'story', sound: soundOn(), reduceMotion: reduceMotion, name: child.name, npc: '森林小精靈', levelSeconds: window.__cgpThLevelSec });   // 2026-12-20 限時 3 分鐘，時間到小精靈用魔法蓋完（照樣 ⭐3）
        if (tr.error) toast(tr.error, 'neg');
        if (!tr.done) { toast('🏠 小紅松鼠還在等你，下次出發再一起蓋樹屋！'); followPawn(true); return; }
      } else if (sp.type === 'chorus') {   // 木島第 50 格：森林合唱團任務版（2 關、點錯重唱不會失敗）
        if (!window.CGPChorus) return;
        preloadImages(window.CGPChorus.assets(), 20000);
        var cr = await window.CGPChorus.play({ mode: 'story', sound: soundOn(), reduceMotion: reduceMotion, name: child.name });
        if (!cr.done) { toast('🎶 合唱團還在等你，下次出發再一起排練！'); followPawn(true); return; }
      } else if (sp.type === 'woodpecker') {   // 木島第 20 格：啄木鳥幫樹抓蟲任務版（2 關、不會失敗）
        if (!window.CGPWood) return;
        preloadImages(window.CGPWood.assets(), 20000);
        var wr = await window.CGPWood.play({ mode: 'story', sound: soundOn(), reduceMotion: reduceMotion, name: child.name, npc: '森林小精靈' });
        if (!wr.done) { toast('🐦 啄木鳥還在等你，下次出發再一起抓蟲！'); followPawn(true); return; }
      } else if (sp.type === 'meadow') await storyMeadow(sp);
      else if (sp.type === 'invite') await storyInvite(sp);
      else if (sp.type === 'party') await storyParty(sp);
      else if (sp.type === 'leaf') {   // 全螢幕記憶遊戲（劇情版不限翻錯次數）
        var lr = await leafGame({ rounds: [GAME.LEAF_GAME.story], misses: 0, title: sp.title, subtitle: sp.sub, desc: '先記住松果藏在哪幾堆落葉下，落葉蓋回去後把它們翻出來！' });
        await sleep(reduceMotion ? 100 : 600);
        lr.el.remove(); document.body.classList.remove('mg-open');
      } else if (sp.type === 'collect') await storyCollect(board, id, sp, world);
      else if (sp.type === 'press') await storyPress(board, id, sp, world);
      else await storyCharge(board, id, sp, world);
      // 2026-12-21 我的餐廳 3c：五島全通後第一次完成（金島、木島新增的任務）→ ⭐3 或 🪙6 二選一（全通前只給 ⭐3）
      var kind = !replay && store.storyCoinPick(child.id, id) ? await rewardPick('🎉 任務完成！', h(child.name) + '，「' + h(GAME.STORIES[id].name) + '」完成了！選一個獎勵：', 'story-reward') : 'star';
      var first = !replay && store.completeStory(child.id, id, kind);   // 重玩：不改任務紀錄、不給第一次的星星（獎勵另外二選一）
      var gift = kind === 'coin' ? '🪙' + GAME.REPLAY_COINS : '⭐' + GAME.STORY_STARS;
      techTalk(child, 3400, sp.done + (first ? ' 送你 ' + gift + '！' : ''), guide);
      if (first) toast(kind === 'coin' ? '🪙 完成任務「' + GAME.STORIES[id].name + '」：+' + GAME.REPLAY_COINS + ' 島嶼幣' : '⭐ 完成任務「' + GAME.STORIES[id].name + '」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      await sleep(reduceMotion ? 1500 : 3400);
      guide.classList.add('bye');
      followPawn(true);
      await sleep(reduceMotion ? 50 : 500);
    } finally { ui.busy = false; document.body.classList.remove('pawn-acting', 'story-on'); pickJob = null; }
  }

  /** 第一次通電：亮起動畫（資料已寫入，只是演出） */
  function towerPowerOn() {
    var t = document.getElementById('gold-tower');
    if (!t) return;
    t.classList.add('lit', 'just-lit');
    toast('⚡ 能源主塔通電了！', 'pos');
    setTimeout(function () { t.classList.remove('just-lit'); }, 2000);
  }

  function renderMap(child) {
    var player = store.getPlayer(child.id);
    var board = store.getBoard(child.id);
    if (board.id === 'water') setTimeout(function () { waterPreload(board, player); }, 800);
    if (board.id === 'fire') setTimeout(function () { FIRE.firePreload(board, player); }, 800);   // 火島第 1、2 批的角色與物件圖（不在 SHELL）
    if (board.id === 'fire' && player.pos >= 94 && GAME.BOARDS.earth) setTimeout(function () { preloadImages(EARTH.landingAssets(), 20000); }, 1500);   // 快到發射台：先下載土島降落過場
    if (board.id === 'earth') setTimeout(function () { EARTH.earthPreload(board, player); }, 800);   // 土島的圖（不在 SHELL）
    if (board.id === 'gold') setTimeout(function () { GEAR.preload(board, player); }, 800);
    if (board.id === 'wood' && !player.story.woodpecker && player.pos >= 10 && window.CGPWood) setTimeout(function () { preloadImages(window.CGPWood.assets(), 20000); }, 1200);
    if (board.id === 'wood' && !player.story.chorus && player.pos >= 40 && window.CGPChorus) setTimeout(function () { preloadImages(window.CGPChorus.assets(), 20000); }, 1400);
    if (board.id === 'wood' && !player.story.treehouse && player.pos >= 50 && window.CGPTreehouse) setTimeout(function () { preloadImages(window.CGPTreehouse.assets(), 20000); window.CGPTreehouse.loadMatter().catch(function () {}); }, 1600);   // 快到第 59 格：先下載樹屋的圖和物理引擎   // 快到第 50 格：先下載合唱團的圖   // 2026-12-19 快到第 20 格：先下載啄木鳥的圖（不在 SHELL）   // 齒輪小屋：第 45 格起先下載餐廳圖   // 2026-11-18：先在背景下載前方會用到的圖
    // 水島（多場景）：一次只顯示一個場景。顯示哪個場景：移動演出中的位置 → 家長／孩子切換瀏覽的場景 → 角色所在場景
    var hold = ui.pawnHold && ui.pawnHold.childId === child.id ? ui.pawnHold.n : null;
    var shownN = hold != null ? hold : player.pos;
    var scene = board.scenes ? (hold == null && ui.sceneView && ui.sceneView.childId === child.id ? board.regions[ui.sceneView.idx] : regionOf(board, board.tiles[shownN])) : null;
    var region = scene || regionOf(board, board.tiles[player.pos]);
    function inScene(n) { return !scene || board.tiles[n].regionId === scene.id; }
    var W = board.world.width, H = board.world.height;   // 長地圖總覽尺寸（水島＝單一場景尺寸）
    var bag = player.bag;
    var canPlay = store.canPlayToday(child.id);
    var used = store.getRollsToday(child.id);
    var limit = store.getLimits(child.id).dice;   // 2026-11-09：每日上限依家長設定（測試孩子不限）
    // 2026-11-19：背包裡沒有可以前進的道具、星星又買得起 → 商店跳動提醒（新手常不知道要先去商店）
    var shopCall = !onboardOff() && canPlay && !player.pendingRoll && !bag.d6 && !bag.d12 && !bag.skates && !bag.magicDice && !(board.id === 'water' && player.story.feed)
      && store.getStarBalance(child.id) >= GAME.SHOP.reduce(function (m, it) { return Math.min(m, it.price); }, 99);
    var end = board.tiles.length - 1;
    var atEnd = player.pos >= end;
    var quota = store.getBonusQuota(child.id);
    var noRolls = store.getRollsLeft(child.id) <= 0;
    var pending = player.pendingRoll;
    var picking = ui.doorPick === child.id;
    var shoeTargets = picking && ui.pickKind === 'shoes' ? store.magicShoesOptions(child.id).targets : picking && ui.pickKind === 'drone' ? store.droneRideOptions(child.id).targets : null;   // 無人機載我：往前 1～3 格發亮
    function act(kind, label, count, disabled, note) {
      return '<button class="dice-btn ' + kind + '" data-action="' + (kind === 'skates' ? 'use-skates' : 'roll') + '" data-kind="' + kind + '"' +
        (disabled ? ' disabled' : '') + '>' + itemArt(kind, 'dice-icon') + '<b>' + label + '</b><small>背包 ×' + count + (note || '') + '</small></button>';
    }
    var lim = store.getItemLimitsToday(child.id);
    var ended = store.isAdventureEnded(child.id), rollsOut = null;
    var reason = ended ? '🏁 今天的冒險已經結束了，明天見！' : !canPlay ? '🔒 今日冒險還沒出發，先回任務頁按「進入今日冒險」'
      : picking ? (ui.pickKind === 'shoes' ? '👟 魔法鞋：點地圖上發亮的格子（前後 3 格內）' : ui.pickKind === 'drone' ? '🚁 無人機載我：點地圖上發亮的格子（往前 1～3 格）' : ui.pickKind === 'sub' ? '🚤 潛水艇：點地圖上的格子選擇要開到哪裡（可以用 ◀ ▶ 換場景）' : '🚪 傳送門：點地圖上的格子選擇要去的地方')
      : store.pilotOnly(child.id) ? '✈️ 綠洲餐廳開幕了！在第 100 格不擲骰，點飛行員阿翔選要坐專機去哪裡（金島、木島、水島、火島，或回土島第 0 格）'
      : store.fireRestToday(child.id) && player.island === 'earth' ? '🌙 今天的劇情冒險完成了！' + ({ cookClass: '下次出發：下鍋煮蔬菜湯', resto2: '下次出發：設定菜單、掛招牌', resto3: '下次出發：餐廳試營運' }[store.waterTaskHere(child.id)] || '下次出發再繼續') + '（小遊戲、商店照常）'   // 2026-12-10 土島拆天的關卡
      : store.fireRestToday(child.id) ? (player.story.igniDay2 ? '🚪 今天的劇情冒險完成了！下次出發：穿過祖傳石門（小遊戲、商店、無人機遙控器照常）' : '🚙 今天的劇情冒險完成了！下次出發：搭火山隧道快車下山（小遊戲、商店照常）')
      : store.waterTaskHere(child.id) === 'trip5' && store.tripWait(child.id) ? '🌙 今天的四島之旅演完了！下次出發：在第 97 格和小莉做黃金珍珠奶茶（小遊戲、商店照常）'   // 2026-12-14 第 5 天：一個遊玩日只演一天
      : store.bookPage(child.id) >= 0 ? '📖 第 97 格：打開「開幕大餐尋寶書」，在書上用 6 面骰走完這一頁（尋寶書上只能用 6 面骰）'
      : store.replayHold(child.id) ? '🔁 要不要重玩「' + store.replayHold(child.id).name + '」？點擲骰回答，回答完會走完剩下的步數'
      : store.waterTaskHere(child.id) ? '⭐ 先完成「' + GAME.STORIES[store.waterTaskHere(child.id)].name + '」才能繼續前進：點擲骰或地圖上的角色開始'
      : atEnd ? (board.tiles[player.pos].type === 'end' ? '🏁 已抵達' + (board.goalName || '終點') + '、通關' + board.name + '！' + (store.flightReady(child.id) ? '飛行員阿翔在城堡旁等你，點他搭「飛行者」前往「' + store.flightReady(child.id).name + '」' : store.crossRoutes(child.id).some(function (r) { return r.way === 'pilot'; }) ? '飛行員阿翔在餐廳旁，每天可以免費載你飛去其他島；或下次出發前往「' + GAME.BOARDS[GAME.nextIsland(player.island)].name + '」' : GAME.nextIsland(player.island) ? '下次出發前往「' + GAME.BOARDS[GAME.nextIsland(player.island)].name + '」' : '下次出發從起點開始新的一輪') : '🚪 已抵達目前開放區域的終點！下次出發從起點開始新的一輪')
        : noRolls ? (rollsOut = '今天的 ' + limit + ' 次骰子用完了，明天再來！' + (lim.move && (bag.skates || bag.wings) ? '（前進道具今天還可以用 ' + lim.move + ' 次）' : ''))
          : (!bag.d6 && !bag.d12 && !bag.skates ? '背包是空的，點左下角的商店用能量星星購買骰子' : '選一個道具出發吧！');
    var tiles = board.tiles.filter(function (t) { return inScene(t.n); }).map(function (t) {   // 長地圖：所有已開放區域的格子都顯示（水島：目前場景的格子）
      var p = worldXY(region, t);
      if (t.type === 'start') {
        return '<div class="mstart' + (t.id === player.tileId ? ' here' : '') + '" data-tile="' + t.id + '" style="left:' + p.x.toFixed(1) + 'px;top:' + p.y.toFixed(1) + 'px" aria-hidden="true">' +
          tileArt('start', 'start-art') + '<span>起點</span></div>';
      }
      // 疊放順序：越靠畫面下方（越近）的格子在越上層，避免後方石板蓋住前方格子的事件圖示
      // 寶物磁鐵吸走的寶箱：這一輪顯示成普通石板（新的一輪或換島回來會重新放滿）
      var shown = t.type === 'chest' && player.looted.indexOf(t.id) >= 0 ? 'normal' : t.type;
      var pickable = shoeTargets && shoeTargets.indexOf(t.n) >= 0;   // 魔法鞋可以去的格子發亮
      var sw = t.id === TOWER_SWITCH_ID && board.id === 'gold' && goldMaxOf(player) < TOWER_LIT_AT;   // 能源開關（通電前）
      var slab = (shown === 'normal' || shown === 'hazard') && SLAB_REGIONS.indexOf(t.regionId) >= 0 ? ' slab-' + t.regionId : '';   // 2026-11-30 家長：一般格的石板換成這張地圖的色系
      return '<div class="mtile mt-' + shown + slab + (shown !== t.type ? ' looted' : '') + (pickable ? ' mt-pick' : '') + (sw ? ' mt-switch' : '') + (t.id === player.tileId ? ' here' : '') + '" data-n="' + t.n + '" data-tile="' + t.id + '" style="left:' + p.x.toFixed(1) + 'px;top:' + p.y.toFixed(1) + 'px;z-index:' + Math.round(t.gy / 6) + '"' +
        (sw ? ' title="能源開關：走到這裡幫能源塔充電"' : TILE_LABEL[shown] ? ' title="' + TILE_LABEL[shown] + '"' : '') + '>' + tileArt(shown, 'mtile-icon', t) +
        (sw ? '<span class="switch-ico" aria-hidden="true">⚡</span>' : '') + '</div>';
    }).join('');
    var pp = worldXY(region, board.tiles[shownN]), pawnShown = inScene(shownN);
    return pageHeader(board.name, child, 'map') +
      '<main class="page map-page">' +
      (GAME.WATER_TRIAL || store.isTester(child.id) ? '<p class="trial-banner" data-testid="trial-banner">🧪 試玩模式' + (store.isTester(child.id) ? '・測試孩子不受每日上限' : '・只在這台裝置') + '</p>' : '') + XMAS.testBanner() +   // 2026-11-18 家長：試玩模式要標明
      '<section class="hud">' +
      '<span class="hud-cell"><small>能量星星</small><b class="gold" data-testid="stars">' + STAR_IMG + ' ' + num(store.getStarBalance(child.id)) + '</b></span>' +
      '<span class="hud-cell"><small>今日骰子</small><b data-testid="rolls">' + used + ' / ' + limit + '</b>' + (quota.rolls ? '<small class="hud-bonus">再來 +' + quota.rolls + '</small>' : '') + '</span>' +
      '<span class="hud-cell"><small>位置</small><b data-testid="pos">' + player.pos + ' / ' + end + '</b></span>' +
      '</section>' +
      '<p class="region-name">🏝️ ' + REGION_NO[board.regions.indexOf(region)] + '・' + h(region.name) + '</p>' +
      '<section class="map-view' + (picking ? ' picking' : '') + (shoeTargets ? ' pick-some' : '') + '" id="map-view" aria-label="' + h(board.name) + '地圖，可拖曳與縮放">' +
      '<div class="map-world" id="map-world" style="width:' + W + 'px;height:' + H + 'px" data-w="' + W + '" data-h="' + H + '"' + (scene ? ' data-scene="' + scene.id + '"' : '') + '>' +
      mapStrips(board, scene) +
      towerDecor(board, player) +
      storyDecor(board, player, scene) + woodHouseDecor(board, player) + GEAR.houseDecor(board, player) + pilotDecor(child, board, scene) + crossDecor(child, board, scene) + waterDecor(child, board, player, scene) + FIRE.fireDecor(child, board, player, scene) + EARTH.earthDecor(child, board, player, scene) +
      tiles +
      store.getMapChests(child.id).filter(function (c) { return inScene(c.n); }).map(function (c) {
        var cp = worldXY(region, board.tiles[c.n]);
        return '<div class="map-chest" data-chest="' + c.n + '" style="left:' + cp.x.toFixed(1) + 'px;top:' + cp.y.toFixed(1) + 'px" title="神祕寶箱"><img src="images/items/mystery_chest.webp" alt="神祕寶箱" width="256" height="256" draggable="false"></div>';
      }).join('') +
      XMAS.decor(child, board, player, scene, shownN) +
      (pawnShown ? '<div class="pawn" id="pawn" data-char="' + h(characterId(child)) + '" data-pos="' + shownN + '" data-tile="' + h(board.tiles[shownN].id) + '" style="left:' + pp.x.toFixed(1) + 'px;top:' + pp.y.toFixed(1) + 'px">' +
      '<div class="pawn-inner">' + characterArt(child) + '</div>' + (ui.ride === 'drone' ? DRONE_PAWN.replace('pawn-drone"', 'pawn-drone in grab"') : ui.ride ? '<img class="pawn-ride" src="' + WATER_NPC.beluga + '" alt="" aria-hidden="true" draggable="false">' : '') + '</div>' : '') +
      '</div>' +
      '<div class="map-ctrl"><button type="button" data-map="in" aria-label="放大">＋</button><button type="button" data-map="out" aria-label="縮小">－</button>' +
      '<button type="button" data-map="follow" aria-label="回到角色位置">🎯</button></div>' +
      (scene ? sceneNav(board, scene, sceneMaxIdx(board, player, picking)) : '') +
      '<button type="button" class="map-shop' + (shopCall ? ' call' : '') + '" data-action="open-shop"' + (canPlay ? '' : ' disabled') + ' aria-label="星星商店">' + SHOP_ART + '<b>商店</b>' + (shopCall ? '<i class="shop-call">先到商店買骰子！</i>' : '') + '</button>' +
      '<div class="dice-overlay" id="dice-overlay" hidden><div class="die-face" id="die-face">?</div></div>' +
      '</section>' +
      '<p class="map-hint"' + (rollsOut !== null && reason === rollsOut && !pending && !picking ? ' data-dd-night' : '') + '>' + reason + '</p>' +
      (picking ? '<button type="button" class="btn block" data-action="cancel-door">' + (ui.pickKind === 'sub' ? '取消潛水艇' : ui.pickKind === 'shoes' ? '取消魔法鞋' : ui.pickKind === 'drone' ? '取消無人機' : '取消傳送門') + '</button>' : '') +
      (canPlay && pending ? '<button type="button" class="btn primary block" data-action="roll" data-kind="' + pending.die + '">🎲 已擲出 ' + pending.value + '，點這裡繼續</button>' : '') +
      (player.medalArmed ? '<p class="medal-on">🥇 好運金牌已啟用：下一個寶箱升級成神祕寶箱、機會格效果 2 次</p>' : '') +
      (canPlay && store.getPendingMinigame(child.id) ? '<button type="button" class="btn primary block mg-resume" data-action="play-minigame">🎮 今天的小遊戲還沒玩完，點這裡開始</button>' : '') +
      '<section class="dice-bar">' +
      (store.pilotOnly(child.id) ? '<button class="dice-btn d6 pilot-call" data-action="pilot-call" data-testid="pilot-call"' + (!canPlay || picking ? ' disabled' : '') + '>' + pilotArt('dice-icon') + '<b>搭阿翔的專機</b><small>第 100 格不擲骰</small></button>' :   // 2026-12-20 全通後第 100 格只搭專機
      (store.bookPage(child.id) >= 0 ? '<button class="dice-btn d6 book-open" data-action="open-book" data-testid="open-book"' + (!canPlay || !!pending || picking ? ' disabled' : '') + '><img class="dice-icon" src="images/earth/book/book_icon.webp" alt="" width="256" height="256"><b>📖 打開尋寶書</b><small>6 面骰 ×' + bag.d6 + '</small></button>'   // 2026-12-13 第 97 格：擲骰改成打開尋寶書
        : act('d6', '6 面骰', bag.d6, !canPlay || noRolls || !bag.d6 || !!pending || picking)) +
      act('d12', '12 面骰', bag.d12, !canPlay || noRolls || !bag.d12 || !!pending || picking) +
      (board.id === 'water' ? belugaAct(child, player, !canPlay || !!pending || picking) : act('skates', '溜冰鞋 +3', bag.skates, !canPlay || !bag.skates || !lim.move || !!pending || picking, lim.move ? '' : '・今天已用完'))) +
      '</section>' +
      itemBar(child, player, { canPlay: canPlay, atEnd: atEnd, pending: !!pending, picking: picking, quota: quota }) +
      (canPlay ? '<button type="button" class="btn block end-day" data-action="end-day"' + (pending || picking ? ' disabled' : '') + '>🏁 結束今日冒險</button>' : '') +
      (ended ? '<button type="button" class="btn primary block" data-action="show-summary">📋 查看今日小結</button>' : '') +
      '<div class="legend">' + [['chest', '寶箱'], ['chance', '機會'], ['fate', '命運'], ['minigame', '小遊戲'], ['boundary', '區域終點'], ['end', '全島終點']].filter(function (l) {
        return l[0] !== 'boundary' && l[0] !== 'end' || board.tiles.some(function (t) { return t.type === l[0]; });
      }).map(function (l) {
        return '<span>' + tileArt(l[0], 'legend-art') + l[1] + '</span>';
      }).join('') + '</div>' +
      '<a class="btn block" href="#adventure-' + h(child.id) + '">‹ 回冒險大廳</a>' +
      '</main>';
  }

  /** 水島（多場景）：◀ ▶ 瀏覽其他場景（只看不移動；角色移動時會自動回到角色所在場景） */
  function sceneNav(board, scene, maxIdx) {
    var i = board.regions.indexOf(scene), n = board.regions.length;
    if (maxIdx == null) maxIdx = n - 1;
    return '<div class="scene-nav"><button type="button" data-scene-go="-1" aria-label="上一個場景"' + (i ? '' : ' disabled') + '>◀</button>' +
      '<span>' + (i + 1) + ' / ' + n + '</span><button type="button" data-scene-go="1" aria-label="下一個場景"' + (i < Math.min(n - 1, maxIdx) ? '' : ' disabled') +
      (i < n - 1 && i >= maxIdx ? ' title="還沒走到的地方，走到了才看得到"' : '') + '>▶</button></div>';
  }
  /** 2026-11-29 家長：場景切換只能看已經走到過的場景（選格子的道具例外，要能看到目的地） */
  function sceneMaxIdx(board, player, picking) {
    if (picking) return board.regions.length - 1;
    var far = Math.max(player.pos, player.maxReached || 0);
    return board.regions.indexOf(regionOf(board, board.tiles[Math.min(far, board.tiles.length - 1)]));
  }
  // ---------- 水島：劇情、任務、撈魚小遊戲都在 js/water.js（2026-11-19 拆出，行為不變）----------
  var WATER = window.CGPWater({
    store: store, h: h, toast: toast, confirmThen: confirmThen, charIdOf: charIdOf, render: render,
    GAME: GAME, STAR_IMG: STAR_IMG, regionOf: regionOf, talkPortrait: talkPortrait, partyPanel: partyPanel, followPawn: followPawn,
    sleep: sleep, hopAlong: hopAlong, announceAchievements: announceAchievements, soundOn: soundOn, islandCard: islandCard, tripSkipper: tripSkipper,
    preloadImages: preloadImages, loadWait: loadWait, fireWelcome: function (c) { return FIRE.fireWelcome(c); },   // 水島結局演完直接去火島（2026-12-02）
    get reduceMotion() { return reduceMotion; }, get BADGE_IMG() { return BADGE_IMG; }, get WOOD_SLIDES() { return WOOD_SLIDES; },
    get audioCtx() { return audioCtx; }, set audioCtx(v) { audioCtx = v; }   // 成就音效和撈魚的「啵」共用同一個音訊
  });
  var belugaAct = WATER.belugaAct, waterArrivalAssets = WATER.waterArrivalAssets, WATER_NPC = WATER.WATER_NPC, waterPreload = WATER.waterPreload, waterDecor = WATER.waterDecor,
    waterNotes = WATER.waterNotes, waterWelcome = WATER.waterWelcome, waterTask = WATER.waterTask, callBeluga = WATER.callBeluga,
    WATER_TRIP = WATER.WATER_TRIP, FOLK_THANKS = WATER.FOLK_THANKS, waterEnding = WATER.waterEnding, waterOpening = WATER.waterOpening,
    waterLeave = WATER.waterLeave, openFishMinigame = WATER.openFishMinigame;
  // ---------- 火島劇情在 js/fire.js（2026-11-29 第 1、2 批）----------
  var FIRE = window.CGPFire({
    store: store, toast: toast, GAME: GAME, sleep: sleep, talkSeq: WATER.talkSeq, charIdOf: charIdOf, render: render, preloadImages: preloadImages, loadWait: loadWait, partyPanel: partyPanel, announceAchievements: announceAchievements, soundOn: soundOn,
    islandCard: islandCard,   // 2026-12-04 第 100 格通關卡
    get reduceMotion() { return reduceMotion; }, get BADGE_IMG() { return BADGE_IMG; }
  });
  // ---------- 土島第 6 批：飛行學院在 js/academy.js（2026-12-05，先做試玩 #academy-test）----------
  var ACADEMY = window.CGPAcademy({ toast: toast, h: h, talkSeq: WATER.talkSeq, soundOn: soundOn, kidImg: function (c) { return 'images/characters/v2/' + charIdOf(c) + '.webp'; } });   // 2026-12-07 接上地圖：學員證照片、「我」的頭像
  // ---------- 土島第一章：火星前進基地在 js/earth-base.js（2026-12-06，先做試玩 #base-test）----------
  var EBASE = window.CGPEarthBase({ toast: toast, h: h, talkSeq: WATER.talkSeq, kidImg: function (c) { return 'images/characters/v2/' + charIdOf(c) + '.webp'; } });
  // ---------- 土島萊莫的超市在 js/market.js（2026-12-07，先做試玩 #market-test；第 50、55、65 格共用）----------
  var MARKET = window.CGPMarket({ SHOP_LIST: GAME.SHOP_LIST, toast: toast, h: h, soundOn: soundOn, talkSeq: WATER.talkSeq, reduceMotion: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), kidImg: function (c) { return 'images/characters/v2/' + charIdOf(c) + '.webp'; } });
  // ---------- 土島小莉的料理教室在 js/kitchen.js（2026-12-09 第 4 批，試玩 #kitchen-test＋第 78 格）----------
  var KITCHEN = window.CGPKitchen({ COOK: GAME.COOK, toast: toast, h: h, talkSeq: WATER.talkSeq, kidImg: function (c) { return 'images/characters/v2/' + charIdOf(c) + '.webp'; } });
  // ---------- 土島第 95 格綠洲餐廳在 js/resto.js（2026-12-11 第 5 批，試玩 #resto-test）----------
  // 2026-12-14 第 97 格第 5 天：和小莉做黃金珍珠奶茶（js/tea.js；開場、收尾在 fire.js tripPart，串接在 earth.js teaDay）
  var TEA = window.CGPTea({ toast: toast, h: h, talkSeq: WATER.talkSeq });
  var cookTesting = false;
  var COOK = window.CGPCook({ toast: toast, h: h, talkSeq: WATER.talkSeq });   // 2026-12-21 我的餐廳開店做菜：烤肉、蛋糕、章魚燒（js/cook.js）
  // 2026-12-15 第 100 格綠洲餐廳正式開幕＋五島謝幕遊行＋大合照（js/finale.js；串接在 earth.js opening）
  var FINALE = window.CGPFinale({ h: h, talkSeq: WATER.talkSeq, preloadImages: preloadImages, loadWait: loadWait, islandCard: islandCard, announceAchievements: announceAchievements, soundOn: soundOn, render: function () { render(); },
    pilotCall: function (child) { setTimeout(function () { if (route().name === 'map' && store.pilotOnly(child.id)) earthPilotTalk(child); }, reduceMotion ? 100 : 700); },   // 2026-12-20 通關後阿翔主動來問
    kidImg: function (c) { return 'images/characters/v2/' + charIdOf(c) + '.webp'; }, get BADGE_IMG() { return BADGE_IMG; }, get reduceMotion() { return reduceMotion; },
    videoSeen: function (cid, id) { return store.videoSeen(cid, id); }, markVideoSeen: function (cid, id) { store.markVideoSeen(cid, id); } });   // 2026-12-22 F1～F3 每支自動播 1 次
  var RESTO = window.CGPResto({ RESTO: GAME.RESTO, DECO: GAME.DECO, KITCHEN: KITCHEN, toast: toast, h: h, talkSeq: WATER.talkSeq });
  /** 2026-12-12「我的餐廳」（家長）：看餐廳、換裝飾、用島嶼幣買裝飾；第 95 格試營運成功送的 1 樣也在這裡領 */
  function openMyResto(childId) {
    var c = store.getChild(childId), p = store.getPlayer(childId);
    if (!c || !p.story.resto3) return Promise.resolve();
    return loadWait(RESTO.decoAssets().concat(RESTO.assets().slice(0, 7)), { child: c, island: 'earth' }).then(function () {
      return RESTO.room(c, {
        deco: p.restoDeco, coins: p.coins, canGift: !p.restoDeco.gift,
        onGift: function (id) { return store.giftDeco(childId, id); },
        onBuy: function (id) { return store.buyDeco(childId, id); },
        onSet: function (slot, id) { return store.setDeco(childId, slot, id); },
        pantry: GAME.restoOn() && !!p.earth.opened,   // 2026-12-20 我的餐廳 3a：採購、冰箱
        biz: bizLabel(childId)   // 2026-12-21 3b：餐廳日的「開店營業」
      });
    }).then(function (go) {
      if (go === 'biz') return runBiz(childId).then(function () { return openMyResto(childId); });
      if (go === 'shop') return PANTRY.shop(childId).then(function () { return openMyResto(childId); });
      if (go === 'fridge') return PANTRY.fridge(childId).then(function () { return openMyResto(childId); });
    });
  }
  var PANTRY = window.CGPPantry({ store: store, FOOD: GAME.FOOD, toast: toast });
  // ---------- 2026-12-21 我的餐廳 3b：營業（開店準備 → 做菜 → 招待客人 → 結算；js/biz.js、js/resto.js 的 opt.biz） ----------
  var BIZUI = window.CGPBiz({ store: store, BIZ: GAME.BIZ, FOOD: GAME.FOOD, h: h });
  function bizLabel(childId) {
    var st = store.bizState(childId);
    if (!st.today) return null;
    return !st.biz ? '🍳 開店營業' : st.biz.done ? '📊 看今天的結算' : '▶️ 繼續營業';
  }
  /** T＝試玩（bizTest）：{ store: 暫存的 Store, ui: 對應的 BIZUI, skipCook, force(b) 開店後改今天的小狀況 } */
  async function runBiz(childId, T) {
    var SB = T ? T.store : store, ui = T ? T.ui : BIZUI;
    var child = SB.getChild(childId), st = SB.bizState(childId);
    if (!st.today) return;
    if (!st.biz) {
      var plan = await ui.plan(childId);
      if (!plan) return;
      var r0 = SB.bizStart(childId, plan);
      if (r0.ok && T && T.force) { T.force(r0.biz); SB.save(); }
      if (!r0.ok) { toast(r0.why === 'stock' ? '材料不夠做這麼多份喔！' : r0.why === 'done' ? '今天已經營業過了' : '先選今天要賣的菜！', 'neg'); return; }
    }
    var b = SB.bizState(childId).biz, names = {};
    Object.keys(b.menu).forEach(function (d) { names[d] = GAME.BIZ.DISHES[d].name; });
    if (!b.done) {
      // 開店前一次做好（家長 12-21）：每道菜玩一次做菜遊戲；中途離開，下次從這道菜重做（材料已經扣了）
      for (var d of Object.keys(b.menu)) {
        if (b.menu[d].cooked) continue;
        var n = b.menu[d].n, r;
        if (window.__cgpBizCookDone || (T && T.skipCook)) r = { done: true };   // 只給自動測試：跳過做菜遊戲（做菜遊戲本身另外測）
        else if (d === 'soup') {
          await loadWait(KITCHEN.assets(), { child: child, island: 'earth' });
          r = await KITCHEN.play(child, { cook: null, exit: true, until: 0, title: '🍲 開店前煮蔬菜湯（' + n + ' 碗）' });
        } else if (d === 'tea') {
          await loadWait(TEA.assets(), { child: child, island: 'earth' });
          r = await TEA.play(child, { from: 0, exit: true, title: '🧋 開店前做珍珠奶茶（' + n + ' 杯）' });
        } else {   // 2026-12-21 烤肉、蛋糕、章魚燒（js/cook.js）
          await loadWait(COOK.assets(), { child: child, island: 'earth' });
          r = await COOK.play(child, { dish: d, n: n, exit: true, title: GAME.BIZ.DISHES[d].icon + ' 開店前做' + names[d] + '（' + n + ' 份）' });
        }
        if (!r || !r.done) return;
        SB.bizCooked(childId, d);
        toast('✅ ' + names[d] + ' ' + n + ' 份做好了，放到出餐台！', 'pos');
      }
      b = SB.bizState(childId).biz;
      if (b.at < b.guests.length) {
        await loadWait(RESTO.assets(), { child: child, island: 'earth' });
        var rr = await RESTO.play(child, { biz: { guests: b.guests, at: b.at, menu: b.menu, names: names, onServe: function (i) { SB.bizServe(childId, i); }, ev: b.ev && b.ev.i >= b.at ? b.ev : null, rep: !!b.rep, deco: !!b.deco, onEvent: function (ok) { SB.bizEvent(childId, ok); } }, exit: true, deco: SB.getPlayer(childId).restoDeco.on });
        if (!rr || !rr.done) return;
      }
    }
    var res = SB.bizSettle(childId);
    if (res) await ui.settle(childId, res);
    if (!T) render();
  }
  /**
   * 2026-12-22 家長：綠洲餐廳試玩加「我的餐廳營業」（不存檔）。kind＝'' 完整版（要玩做菜）、'praise' 口碑好＋裝飾擺滿、
   * 其他＝指定小狀況（spill／napkin／forgot／toilet／more）；後兩種跳過做菜。用暫存的 Store，不碰孩子的存檔。
   */
  async function bizTest(kind) {
    var S = new CGP.Store({ storage: CGP.memoryStorage(), seed: false, snapBackend: CGP.memorySnapBackend() });
    var me = currentChild(), c = S.addChild({ name: me ? me.name : '小朋友' }), p = S.getPlayer(c.id);
    p.tutorial = 'done'; p.earth.opened = true; p.story.resto3 = S.today();
    p.restoDay = { date: S.today(), stars: 0, coins: 0 };
    p.fridge = ['carrot', 'potato', 'tomato'].map(function (id) { return { id: id, n: 1, d: 0 }; })
      .concat([{ id: 'milk', n: 12, d: 0 }, { id: 'ice', n: 6, d: 0 }, { id: 'chicken', n: 12, d: 0 }, { id: 'broccoli', n: 6, d: 0 }, { id: 'mushroom', n: 6, d: 0 }, { id: 'egg', n: 12, d: 0 }, { id: 'flour', n: 12, d: -1 }]);
    ['spice', 'octo', 'nut', 'teabag', 'pearl'].forEach(function (id) { p.specials[id] = 6; });
    if (kind === 'praise') { p.bizRep = 1; p.restoDeco.own = ['monstera', 'wreath', 'flags']; p.restoDeco.on = { plant: 'monstera', wall: 'wreath', garland: 'flags' }; }
    S.save();
    var ui = window.CGPBiz({ store: S, BIZ: GAME.BIZ, FOOD: GAME.FOOD, h: h });
    var force = GAME.BIZ.EVENTS.indexOf(kind) >= 0 ? function (b) {
      var spare = function (x) { return x && x.dish && b.menu[x.dish].n > b.guests.filter(function (y) { return y.dish === x.dish; }).reduce(function (t, y) { return t + (y.n || 1); }, 0); };
      var i = b.guests.findIndex(function (x) { return x.dish; });
      b.guests.forEach(function (x) { delete x.n; });
      if (kind === 'more') { var k = b.guests.findIndex(spare); if (k >= 0) i = k; }
      b.ev = { kind: kind, i: i };
      if (kind === 'more') { b.ev.extra = spare(b.guests[i]); if (b.ev.extra) { var x = b.guests[i]; x.n = 2; x.paid = x.price * 2 <= 50 ? 50 : 100; } }
    } : null;
    await runBiz(c.id, { store: S, ui: ui, skipCook: !!kind, force: force });
    toast('🍽️ 營業試玩結束（不會存檔）', 'pos');
  }
  // ---------- 2026-12-13 土島第 97 格「開幕大餐尋寶書」在 js/book.js ----------
  var BOOK = window.CGPBook({
    store: store, toast: toast, GAME: GAME, sleep: sleep, talkSeq: WATER.talkSeq, render: render, h: h, preloadImages: preloadImages, loadWait: loadWait, FIRE: FIRE, openMinigame: openMinigame,
    kidImg: function (c) { return 'images/characters/v2/' + charIdOf(c) + '.webp'; },
    get reduceMotion() { return reduceMotion; }
  });
  // ---------- 土島劇情在 js/earth.js（2026-12-06 第 0 批骨架＋第一、二章）----------
  var EARTH = window.CGPEarth({
    store: store, toast: toast, GAME: GAME, sleep: sleep, talkSeq: WATER.talkSeq, render: render, h: h, preloadImages: preloadImages, loadWait: loadWait, announceAchievements: announceAchievements, FIRE: FIRE, BOOK: BOOK, EBASE: EBASE, ACADEMY: ACADEMY, MARKET: MARKET, KITCHEN: KITCHEN, TEA: TEA, RESTO: RESTO, MYRESTO: openMyResto, FINALE: FINALE,
    kidImg: function (c) { return 'images/characters/v2/' + charIdOf(c) + '.webp'; },
    get reduceMotion() { return reduceMotion; }
  });
  // ---------- 火島小遊戲「熔岩跳跳路」在 js/lava.js（2026-11-22）----------
  var LAVA = window.CGPLava({ store: store, h: h, toast: toast, render: render, charIdOf: charIdOf, talkPortrait: talkPortrait, defaultChar: GAME.DEFAULT_CHARACTER, lavaStars: GAME.LAVA_STARS });
  // ---------- 金島第 53 格：齒輪小屋「吃飯好行為大挑戰」在 js/gear-house.js（2026-11-19）----------
  var GEAR = window.CGPGearHouse({
    store: store, h: h, toast: toast, GAME: GAME, talkPortrait: talkPortrait, charIdOf: charIdOf, preloadImages: preloadImages, loadWait: loadWait,
    get reduceMotion() { return reduceMotion; }
  });
  /**
   * 齒輪小屋：replay＝任務完成後重玩。獎勵見 store.finishMealGame（完成任務 ⭐3＋神祕寶箱一次；之後一般寶箱每天 1 個）。
   * 選「等一下」：小屋留在地圖上（頭上有「！」），之後點小屋再進去。
   */
  async function mealStory(child, replay) {
    if (document.getElementById('mg')) return;
    var hold = ui.busy;   // 擲骰途中觸發：之後由擲骰流程重畫
    ui.busy = true; document.body.classList.add('pawn-acting', 'story-on');
    try {
      if (ui.cam) { ui.cam.cx = GEAR.HOUSE.gx + 45; ui.cam.cy = GEAR.HOUSE.gy - 130; applyCam(true); await sleep(reduceMotion ? 50 : 700); }
      var asked = false;
      if (!replay) {   // 任務還沒完成：媽媽先在地圖上喊人，按「好！」才進小屋
        asked = (await GEAR.call(child)) === 'ok';
      }
      var pick = replay && store.wakeOpen(child.id) && window.CGPWake ? await gearPick(child) : 'meal';   // 2026-12-16 小齒起床也在這裡重玩
      if (pick === 'wake') { await wakeReplay(child); followPawn(true); return; }
      var r = pick === 'later' ? { later: true } : replay || asked ? await GEAR.play(child, { replay: replay, asked: asked }) : { later: true };
      if (r.done) {   // 2026-11-20 家長：完成任務 ⭐3；神祕寶箱（免鑰匙）只給一次；之後再完成給一般寶箱，每天最多 1 個
        var rw = store.finishMealGame(child.id), got = [];
        if (rw.stars) got.push('⭐ 完成任務「' + GAME.STORIES.meal.name + '」：+' + rw.stars + ' 能量星星');
        if (rw.gift) got.push('🎁 得到一個神祕寶箱（不用鑰匙），放進背包了！');
        if (rw.chest) got.push('🧰 得到一個一般寶箱，放進背包了！');
        toast(got.length ? got.join('\n') : '🍚 謝謝你又來陪小齒吃飯！今天的寶箱已經拿過了，明天再來喔！', 'pos');
        if (rw.stars) { var dad = document.createElement('div'); dad.setAttribute('aria-label', '齒輪叔叔'); dad.innerHTML = '<img src="images/gold/technician2.webp" alt="">';
          techTalk(child, 3600, '謝謝你陪我家小齒吃飯！我是小齒的爸爸，工坊裡的齒輪都是我修的喔！', dad); }   // 2026-11-20 家長：技師是小齒的爸爸
      } else if (r.later || r.quit) toast('齒輪小屋會一直在這裡，準備好了再點小屋！');
      followPawn(true);
    } finally { ui.busy = false; document.body.classList.remove('pawn-acting', 'story-on'); }   // 比照水島任務：結束就解除鎖定（擲骰途中觸發也一樣）
    if (!hold) render();
  }
  /** 2026-12-16 齒輪小屋重玩：選陪小齒吃飯或幫小齒起床（尋寶書金島頁做過才有起床） → 'meal'／'wake'／'later' */
  function gearPick(child) {
    return new Promise(function (resolve) {
      var g = store.getPlayer(child.id).gearHouse, today = store.today();
      var el = document.createElement('div');
      el.className = 'pilot-talk replay-ask gear-pick'; el.id = 'gear-pick';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '齒輪小屋');
      el.innerHTML = '<div class="we-talk pilot-box">' + talkPortrait('images/gold/gear-house/mom.webp') + '<span class="we-who">小齒媽媽</span>' +
        '<p class="we-line">' + h(child.name) + '，你來啦！今天要陪小齒做什麼？</p>' +
        '<div class="gear-acts"><button type="button" class="btn primary" data-gp="meal">🍚 陪小齒吃飯<small>' + (g.chestDate === today ? '今天的寶箱拿過了' : '完成送 🧰 一般寶箱') + '</small></button>' +
        '<button type="button" class="btn primary" data-gp="wake">⏰ 幫小齒起床出門<small>' + (g.wakeChestDate === today ? '今天的寶箱拿過了' : '完成送 🧰 一般寶箱') + '</small></button>' +
        '<button type="button" class="btn" data-gp="later">下次再來</button></div></div>';
      el.addEventListener('click', function (e) { var t = e.target.closest('[data-gp]'); if (!t) return; el.remove(); resolve(t.getAttribute('data-gp')); });
      document.body.appendChild(el);
    });
  }
  /** 2026-12-16 第 53 格重玩小齒起床（js/wake.js，從頭玩、不存中途進度）：完成送一般寶箱每天 1 個（store.finishWakeReplay） */
  async function wakeReplay(child) {
    preloadImages(window.CGPWake.assets(), 6000);
    var r = await window.CGPWake.play({ name: child.name, kidImg: 'images/characters/v2/' + charIdOf(child) + '.webp', reduceMotion: reduceMotion, sound: soundOn() });
    if (!r || r.end === 'error') { toast('齒輪小屋會一直在這裡，準備好了再點小屋！'); return; }
    var w;
    try { w = store.finishWakeReplay(child.id, r); } catch (err) { toast(err.message, 'neg'); return; }
    toast('🏫 ' + window.CGPWake.fmt(r.t) + ' 出門！' + (w.best ? '（最早出門新紀錄！）' : '') + '\n' + (w.chest ? '🧰 得到一個一般寶箱，放進背包了！' : '謝謝你又來幫小齒！今天的寶箱已經拿過了，明天再來喔！'), 'pos');
  }
  /** 點地圖上的齒輪小屋：還沒走到第 53 格 → 提示；任務還沒完成 → 開始任務；完成了 → 再玩一次 */
  function houseTap(child, el) {
    if (ui.busy || document.body.classList.contains('pawn-acting')) return;
    var p = store.getPlayer(child.id);
    if (!p.story.meal && !GEAR.reached(p)) { techTalk(child, 3200, ISLAND_STORY.gold.spots.meal.hint, el); return; }
    mealStory(child, !!p.story.meal);
  }

  // ---------- 鏡頭：拖曳、雙指縮放、跟隨角色 ----------
  // ui.cam：{ childId, z（縮放）, cx, cy（畫面中心對應的地圖座標）, manual（使用者拖曳後暫停跟隨） }
  ui.cam = null;
  function camBounds(view, W, H) {
    var vw = view.clientWidth, vh = view.clientHeight;
    var fit = Math.max(Math.min(vw / W, vh / H), vw / W);   // 長地圖：最小縮放＝寬度剛好填滿畫面
    var def = Math.max(fit, Math.min(0.9, vw / W * 1.9)); // 預設：格子約 40px 寬
    return { vw: vw, vh: vh, min: fit, max: 1.6, def: def };
  }
  function applyCam(animate) {
    var view = document.getElementById('map-view'), world = document.getElementById('map-world');
    if (!view || !world || !ui.cam) return;
    var W = +world.dataset.w, H = +world.dataset.h, b = camBounds(view, W, H), c = ui.cam;
    c.z = Math.max(b.min, Math.min(b.max, c.z));
    var sw = W * c.z, sh = H * c.z;
    var tx = b.vw / 2 - c.cx * c.z, ty = b.vh / 2 - c.cy * c.z;
    // 地圖比視窗大時不露出邊外；比視窗小時置中
    tx = sw <= b.vw ? (b.vw - sw) / 2 : Math.min(0, Math.max(b.vw - sw, tx));
    ty = sh <= b.vh ? (b.vh - sh) / 2 : Math.min(0, Math.max(b.vh - sh, ty));
    c.cx = (b.vw / 2 - tx) / c.z; c.cy = (b.vh / 2 - ty) / c.z;
    world.classList.toggle('anim', !!animate);
    world.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + c.z.toFixed(4) + ')';
  }
  function followPawn(animate) {
    var pawn = document.getElementById('pawn');
    if (!pawn || !ui.cam) return;
    ui.cam.cx = parseFloat(pawn.style.left); ui.cam.cy = parseFloat(pawn.style.top) - 30;
    applyCam(animate);
  }
  /** 2026-12-22 載入畫面：第一次進一座島（或換到新區域）時，目前這區的大地圖背景還沒下載好 → 超過 0.5 秒顯示「準備中」，好了就消失（不擋程式） */
  var mapBgSeen = {};
  function mapBgWait(child, world) {
    try {
      var board = store.getBoard(child.id), p = store.getPlayer(child.id), r = regionOf(board, board.tiles[Math.min(p.pos, board.tiles.length - 1)] || board.tiles[0]);
      var img = r && world.querySelector('.map-bg[data-region="' + r.id + '"]');
      if (!img || img.complete || !r.background) return;
      var src = r.background.webp;
      if (mapBgSeen[src]) return;
      mapBgSeen[src] = true;
      loadWait([src], { child: child });
    } catch (e) { /* 載入畫面只是提示，出錯也不影響地圖 */ }
  }
  function setupMap(child) {
    var view = document.getElementById('map-view'), world = document.getElementById('map-world');
    if (!view || !world) return;
    var b = camBounds(view, +world.dataset.w, +world.dataset.h);
    if (!ui.cam || ui.cam.childId !== child.id) ui.cam = { childId: child.id, z: b.def, cx: 0, cy: 0, manual: false };
    if (ui.cam.manual) applyCam(false); else followPawn(false);
    mapBgWait(child, world);
    setTimeout(function () { ddNightCheck(child); }, 300);   // 2026-12-23 點點：骰子和前進道具都用完的晚安提醒
    setTimeout(function () { XMAS.check(child); }, 450);   // 2026-12-23 聖誕老公公：碰到了跳禮物、沒辦法走了搭雪橇來
    // 撿東西任務進行中地圖被重畫（例如切到別頁再回來）：把還沒撿的東西放回地圖，任務可以接著完成
    if (pickJob) pickJob.els.forEach(function (b) { if (!b.classList.contains('got') && !world.contains(b)) world.appendChild(b); });
    var pts = {}, last = null;
    function zoomAt(f, px, py) {
      var c = ui.cam, rect = view.getBoundingClientRect();
      var ox = px - rect.left - rect.width / 2, oy = py - rect.top - rect.height / 2;
      var wx = c.cx + ox / c.z, wy = c.cy + oy / c.z;      // 手指下的地圖點保持不動
      c.z = Math.max(b.min, Math.min(b.max, c.z * f));
      c.cx = wx - ox / c.z; c.cy = wy - oy / c.z;
      c.manual = true; applyCam(false);
    }
    var tap = null;   // 傳送門：手指幾乎沒移動就放開＝點選格子
    view.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.map-ctrl, .map-shop, .scene-nav')) return;
      view.setPointerCapture(e.pointerId);
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (e.target.closest('.scene-nav')) { delete pts[e.pointerId]; return; }
      tap = Object.keys(pts).length === 1 ? { x: e.clientX, y: e.clientY, el: e.target.closest('[data-tap]') } : null;   // 地圖接管觸控後點擊不會傳到地圖上的東西，改在放開時判斷
      last = null;
    });
    view.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      var prev = pts[e.pointerId]; pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pts);
      if (ids.length === 1) {
        ui.cam.cx -= (e.clientX - prev.x) / ui.cam.z; ui.cam.cy -= (e.clientY - prev.y) / ui.cam.z;
        ui.cam.manual = true; applyCam(false);
      } else if (ids.length >= 2) {
        var p1 = pts[ids[0]], p2 = pts[ids[1]];
        var d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        if (last) zoomAt(d / last, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
        last = d;
      }
    });
    function up(e) {
      var wasTap = tap && e.type === 'pointerup' && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8;
      var tapEl = wasTap && tap.el;
      delete pts[e.pointerId]; last = null; tap = null;
      if (wasTap && ui.doorPick === child.id) pickDoorAt(child, e.clientX, e.clientY);
      else if (tapEl) mapTap(child, tapEl);   // 點技師、礦石等
    }
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    view.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
    view.querySelectorAll('[data-scene-go]').forEach(function (btn) {
      btn.onclick = function () {
        var board = store.getBoard(child.id), cur = board.regions.findIndex(function (r) { return r.id === world.dataset.scene; });
        var idx = Math.max(0, Math.min(sceneMaxIdx(board, store.getPlayer(child.id), ui.doorPick === child.id), cur + Number(btn.getAttribute('data-scene-go'))));
        var home = board.regions.indexOf(regionOf(board, board.tiles[store.getPlayer(child.id).pos]));
        ui.sceneView = idx === home ? null : { childId: child.id, idx: idx };
        if (ui.cam) ui.cam.manual = idx !== home;
        render();
      };
    });
    view.querySelectorAll('[data-map]').forEach(function (btn) {
      btn.onclick = function () {
        var k = btn.getAttribute('data-map');
        if (k === 'follow') { ui.cam.manual = false; followPawn(true); return; }
        var r = view.getBoundingClientRect();
        zoomAt(k === 'in' ? 1.25 : 0.8, r.left + r.width / 2, r.top + r.height / 2);
      };
    });
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 2026-12-23 聖誕節特別活動（12-24～1-1；docs/XMAS_EVENT_PLAN.md）：聖誕老公公在地圖上往回走，碰到送神秘禮物盒
  var XMAS = window.CGPXmas({ store: store, h: h, toast: toast, sleep: sleep, reduceMotion: reduceMotion, GAME: GAME, regionOf: regionOf, route: route, render: render, app: app,
    ui: function () { return ui; }, MOVE_ACTIONS: DD_MOVE_ACTIONS });
  app.addEventListener('click', function (e) { if (route().name === 'xmas-test') XMAS.testClick(e); });

  /** 角色依序一格一格跳過去，鏡頭跟隨 */
  /** 角色所在格：事件圖示縮小移到角落，避免遮住角色 */
  function markHere(tileId) {
    app.querySelectorAll('.map-world .here').forEach(function (el) { el.classList.remove('here'); });
    var el = app.querySelector('.map-world [data-tile="' + tileId + '"]:not(.pawn)');
    if (el) el.classList.add('here');
  }
  // ---------- 角色動畫：待機、跳格、開心、驚訝、開寶箱 ----------
  /**
   * 動作設計移植自 Codex「character-animation-pack-1」（Web Animations API、原圖不重繪）。
   * 依體型調整節奏：tempo＝速度倍率（越大越慢）、lift＝跳高倍率（長耳、小翼輕盈，石球沉穩）。
   * 只負責畫面；計分、道具、獎勵都在資料層先完成，動畫中斷不影響。
   */
  var PAWN_PROFILE = { roundear: [1, 1], longear: [.85, 1.3], horn: [1.08, .9], wing: [1.1, 1.4], drop: [1.2, 1.05], sprout: [1.15, .9], flame: [.85, 1.2], stone: [1.3, .65] };
  function pawnEls() {
    var pawn = document.getElementById('pawn');
    if (!pawn) return null;
    var body = pawn.querySelector('.pawn-inner'), fx = pawn.querySelector('.pawn-fx');
    if (!fx) { fx = document.createElement('div'); fx.className = 'pawn-fx'; fx.setAttribute('aria-hidden', 'true'); pawn.appendChild(fx); }
    var prof = PAWN_PROFILE[pawn.dataset.char] || [1, 1];
    return { pawn: pawn, body: body, fx: fx, tempo: prof[0], lift: prof[1], k: (pawn.offsetWidth || 60) / 120 };   // k：原設計 120px 角色的位移換算
  }
  function pawnClear(e) {
    (e.body.getAnimations ? e.body.getAnimations() : []).forEach(function (a) { a.cancel(); });
    e.fx.textContent = '';
  }
  /** 待機：循環呼吸、輕微擺動 */
  function pawnIdle() {
    var e = pawnEls();
    if (!e || !e.body.animate || reduceMotion) return;
    pawnClear(e);
    e.body.animate([{ transform: 'translateY(0) rotate(-1deg) scale(1)' }, { transform: 'translateY(' + (-3 * e.lift * e.k).toFixed(1) + 'px) rotate(1deg) scale(.985, 1.025)' }, { transform: 'translateY(0) rotate(-1deg) scale(1)' }],
      { duration: 2400 * e.tempo, iterations: Infinity, easing: 'ease-in-out' });
  }
  function pawnBits(e, sym, cls, list, dur) {
    list.forEach(function (o, i) {
      var b = document.createElement('span');
      b.className = 'pawn-bit ' + cls; b.textContent = sym; e.fx.appendChild(b);
      b.animate(o, { duration: dur, delay: i * dur * .08, fill: 'both', easing: 'ease-out' });
    });
  }
  /**
   * 播放動作，回傳 Promise（結束後自動回到待機）。action：jump、happy、surprised、openChest
   * @param {number} [speed] 跳格時的時間倍率（連續移動用較短）
   */
  function pawnPlay(action, speed) {
    var e = pawnEls();
    if (!e || !e.body.animate || reduceMotion) return Promise.resolve();
    pawnClear(e);
    var k = e.k, L = e.lift, frames, dur;
    var px = function (v) { return (v * k).toFixed(1) + 'px'; };
    if (action === 'jump') {
      dur = 560 * e.tempo * (speed || 1);
      frames = [{ transform: 'scale(1)' }, { transform: 'scale(1.13, .86)', offset: .15 }, { transform: 'translateY(' + px(-42 * L) + ') scale(.94, 1.06)', offset: .5 }, { transform: 'scale(1.12, .88)', offset: .86 }, { transform: 'scale(1)' }];
    } else if (action === 'happy') {
      dur = 1000 * e.tempo;
      frames = [{ transform: 'scale(1)' }, { transform: 'translateY(' + px(-17) + ') rotate(-9deg)', offset: .25 }, { transform: 'scale(1.08, .92)', offset: .45 }, { transform: 'translateY(' + px(-22) + ') rotate(9deg)', offset: .7 }, { transform: 'scale(1)' }];
      pawnBits(e, '♥', 'heart', [-33, 25, -10, 39, 8].map(function (x) {
        return [{ transform: 'translate(' + px(x) + ', ' + px(10) + ') scale(.2)', opacity: 0 }, { transform: 'translate(' + px(x - 4) + ', ' + px(-5) + ') scale(.9)', opacity: 1, offset: .25 }, { transform: 'translate(' + px(x + 6) + ', ' + px(-50) + ') scale(1.1)', opacity: 0 }];
      }), dur * .7);
    } else if (action === 'surprised') {
      dur = 850 * e.tempo;
      frames = [{ transform: 'scale(1)' }, { transform: 'translateY(' + px(-15) + ') rotate(-9deg) scale(.91, 1.13)', offset: .22 }, { transform: 'translateY(' + px(-7) + ') rotate(5deg)', offset: .5 }, { transform: 'scale(1)' }];
      pawnBits(e, '!', 'bang', [[{ transform: 'translate(-50%, 0) scale(.2)', opacity: 0 }, { transform: 'translate(-50%, ' + px(-30) + ') scale(1.2)', opacity: 1, offset: .3 }, { transform: 'translate(-50%, ' + px(-38) + ') scale(1)', opacity: 0 }]], dur);
    } else if (action === 'openChest') {
      dur = 1500 * e.tempo;
      frames = [{ transform: 'scale(1)' }, { transform: 'translate(' + px(10) + ', ' + px(5) + ') rotate(13deg) scale(1.02, .94)', offset: .3 }, { transform: 'translate(' + px(10) + ', ' + px(5) + ') rotate(13deg)', offset: .48 }, { transform: 'translateY(' + px(-18) + ') rotate(-5deg)', offset: .72 }, { transform: 'scale(1)' }];
      var c = document.createElement('span');
      c.className = 'pawn-chest'; c.innerHTML = '<img src="images/chest.webp" alt="" draggable="false"><i></i>';   // 金邊紅寶石寶箱（原圖本身是打開的：俯身 → 寶箱彈出 → 金光 → 開心）
      e.fx.appendChild(c);
      c.animate([{ transform: 'translateY(10%) scale(.8)', opacity: 0 }, { transform: 'translateY(5%) scale(.9) rotate(-4deg)', opacity: 0, offset: .32 }, { transform: 'translateY(-7%) scale(1.1) rotate(3deg)', opacity: 1, offset: .57 },
        { transform: 'scale(1)', opacity: 1, offset: .72 }, { transform: 'scale(1)', opacity: 1, offset: .9 }, { transform: 'scale(1)', opacity: 0 }], { duration: dur, fill: 'both', easing: 'ease-out' });
      c.querySelector('i').animate([{ opacity: 0 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: dur * .5, delay: dur * .43, fill: 'both' });
      pawnBits(e, '✦', 'spark', [0, 1, 2, 3, 4, 5].map(function (i) {
        var a = i / 6 * Math.PI * 2;
        return [{ transform: 'translate(-50%, -50%) scale(.1)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translate(' + px(Math.cos(a) * 55) + ', ' + px(Math.sin(a) * 38 - 30) + ') scale(.8)', opacity: 0 }];
      }), dur * .5);
    } else return Promise.resolve();
    var anim = e.body.animate(frames, { duration: dur, fill: 'forwards', easing: 'ease-in-out' });
    return anim.finished.then(function () { if (action !== 'jump') pawnIdle(); }, function () { /* 被新的動作取消 */ });
  }
  /** 停下來之後依事件反應：寶箱 → 開寶箱；命運、往回退、撿到神祕寶箱 → 驚訝；機會、終點 → 開心 */
  function pawnReaction(res) {
    var ev = res && res.event, last = ev && ev.then ? ev.then : ev;
    if (!ev) return null;
    if (ev.clear || (last && last.clear)) return 'happy';
    if (ev.type === 'chest' || (last && last.type === 'chest')) return 'openChest';
    if (ev.shielded) return 'happy';   // 防護罩擋住往回退或推開路障
    if (ev.type === 'fate' || (ev.backPath && ev.backPath.length) || (last && last.backPath && last.backPath.length)) return 'surprised';
    if (res.found) return 'surprised';
    if (ev.type === 'chance') return 'happy';
    return null;
  }

  async function hopAlong(child, path) {
    var pawn = document.getElementById('pawn');
    if (!pawn) return;
    var board = store.getBoard(child.id);
    if (ui.cam) ui.cam.manual = false;
    for (var i = 0; i < path.length; i++) {
      var t = board.tiles[path[i]], p = worldXY(regionOf(board, t), t);
      if (board.scenes) {   // 水島：走到另一個場景 → 淡出、換場景、淡入（約 0.4 秒，不多算格子）
        var wd = document.getElementById('map-world');
        if (wd && wd.dataset.scene !== t.regionId) {
          // 火島（2026-12-01 家長）：這張地圖走過的格子還有沒播的沿路短句（例如第 18、39、65 格），先在這張地圖播完，再換到下一張
          if (board.id === 'fire' && i > 0) { await FIRE.fireNotes(child, path.slice(0, i)); pawn = document.getElementById('pawn'); if (!pawn) return; }
          if (board.id === 'earth' && i > 0) { await EARTH.earthNotes(child, path.slice(0, i)); pawn = document.getElementById('pawn'); if (!pawn) return; }
          await switchScene(child, path[i]); pawn = document.getElementById('pawn'); if (!pawn) return; }
        ui.pawnHold = { childId: child.id, n: path[i] };
      }
      pawn.style.left = p.x.toFixed(1) + 'px'; pawn.style.top = p.y.toFixed(1) + 'px';
      pawn.dataset.pos = path[i]; pawn.dataset.tile = t.id;
      markHere(t.id);
      if (ui.ride) { /* 小白鯨載著：滑過去，不跳 */ }
      else if (pawn.animate && !reduceMotion) pawnPlay('jump', .62);   // 跳格：蹲下蓄力、騰空、落地回彈
      else { pawn.classList.remove('hop'); void pawn.offsetWidth; pawn.classList.add('hop'); }
      followPawn(true);
      await sleep(reduceMotion ? 60 : 360);
    }
    pawn.classList.remove('hop');
    pawnIdle();
  }

  /** 水島：換場景（先載好下一張背景再切換；失敗也照樣切，背景晚一點出現） */
  async function switchScene(child, n) {
    var board = store.getBoard(child.id), sc = regionOf(board, board.tiles[n]), wd = document.getElementById('map-world');
    if (wd) { wd.classList.add('scene-out'); await sleep(reduceMotion ? 0 : 220); }
    await loadWait([sc.background.webp], { child: child });
    ui.pawnHold = { childId: child.id, n: n }; ui.sceneView = null;
    render();
    var nw = document.getElementById('map-world');
    if (nw && !reduceMotion) { nw.classList.add('scene-in'); await sleep(20); nw.classList.remove('scene-in'); await sleep(220); }
  }
  async function showDie(value, sides) {
    var ov = document.getElementById('dice-overlay'), face = document.getElementById('die-face');
    if (!ov) return;
    ov.hidden = false;
    face.classList.add('spin');
    var spins = reduceMotion ? 1 : 8;
    for (var i = 0; i < spins; i++) { face.textContent = 1 + Math.floor(Math.random() * sides); await sleep(70); }
    face.textContent = value;
    face.classList.remove('spin');
    await sleep(reduceMotion ? 150 : 550);
    ov.hidden = true;
  }


  /** 傳送門：找出被點到的格子並確認傳送 */
  function pickDoorAt(child, x, y) {
    var hit = null;
    app.querySelectorAll('.map-world .mtile').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) hit = el;
    });
    if (!hit) return;
    var n = Number(hit.dataset.n), p = store.getPlayer(child.id), end = store.getBoard(child.id).tiles.length - 1;
    if (n === p.pos) { toast('你已經在這一格了'); return; }
    if (ui.pickKind === 'drone') {   // 2026-12-03 無人機載我：往前 1～3 格
      var dro = store.droneRideOptions(child.id);
      if (dro.targets.indexOf(n) < 0) { toast(n > p.pos && n - p.pos <= 3 && dro.reason ? '這次往前最多 ' + dro.forwardMax + ' 格：' + dro.reason : '無人機只能往前載 1～3 格（點發亮的格子）', 'neg'); return; }
      confirmThen('用 🚁 無人機載你飛到第 ' + n + ' 格？', '起飛', false, function () {
        ui.doorPick = null; ui.pickKind = null;
        setTimeout(function () { playMove(child.id, 'droneRide', n); }, 0);
      });
      return;
    }
    if (ui.pickKind === 'shoes') {   // 魔法鞋：前後 3 格內
      var so = store.magicShoesOptions(child.id);
      if (so.targets.indexOf(n) < 0) { toast(n > p.pos && n - p.pos <= 3 && so.reason ? '這次往前最多 ' + so.forwardMax + ' 格：' + so.reason : '魔法鞋只能走到前後 3 格內發亮的格子', 'neg'); return; }
      var sl = TILE_LABEL[hit.className.match(/mt-(\w+)/)[1]];
      confirmThen('用 👟 魔法鞋' + (n > p.pos ? '往前' : '往後') + '走到第 ' + n + ' 格' + (sl ? '（' + sl + '）' : '') + '？', '出發', false, function () {
        ui.doorPick = null; ui.pickKind = null;
        setTimeout(function () { playMove(child.id, 'magicShoes', n); }, 0);
      });
      return;
    }
    if (ui.pickKind === 'sub') {   // 水島潛水艇：第 25～99 格、不能跳過還沒完成的關卡
      var g = store.waterGate(child.id);
      if (n < 25 || n >= end) { toast('潛水艇只能開到第 25～' + (end - 1) + ' 格', 'neg'); return; }
      if (g > 0 && n > g) { toast('第 ' + g + ' 格的關卡還沒完成，\n潛水艇最遠只能到第 ' + g + ' 格', 'neg'); return; }
      confirmThen('用 🚤 潛水艇開到第 ' + n + ' 格？', '出發', false, function () {
        ui.doorPick = null; ui.pickKind = null;
        setTimeout(function () { playMove(child.id, 'submarine', n); }, 0);
      });
      return;
    }
    if (n >= end) { toast('傳送門不能傳送到終點木門', 'neg'); return; }
    var dl = store.doorLimit(child.id);   // 不能跳過還沒完成的任務格
    if (dl && n > dl.tile) { toast('第 ' + dl.tile + ' 格的任務「' + dl.name + '」還沒完成，\n傳送門最遠只能到第 ' + dl.tile + ' 格', 'neg'); return; }
    var label = TILE_LABEL[hit.className.match(/mt-(\w+)/)[1]];
    confirmThen('用 🚪 傳送門傳送到第 ' + n + ' 格' + (label ? '（' + label + '）' : '') + '？', '傳送', false, function () {
      ui.doorPick = null;
      setTimeout(function () { playMove(child.id, 'door', n); }, 0);
    });
  }

  /** 擲出點數後，持有命運重骰券時詢問要前進還是重擲 */
  function askReroll(pr, tickets) {
    return new Promise(function (resolve) {
      confirmEl.innerHTML = '<div class="confirm-box reroll-box"><h2>🎲 擲出 ' + pr.value + '</h2>' +
        '<p class="confirm-msg">要用 <b>命運重骰券</b> 重擲一次嗎？（剩 ' + tickets + ' 張）<br><small>重擲後以新的點數為準，同一次只能用 1 張。</small></p>' +
        '<div class="modal-actions"><button type="button" class="btn" data-reroll>🎲 重擲</button>' +
        '<button type="button" class="btn primary" data-go>👉 前進 ' + pr.value + ' 格</button></div></div>';
      var done = false;
      function fin(v) { if (done) return; done = true; if (confirmEl.open) confirmEl.close(); resolve(v); }
      confirmEl.querySelector('[data-reroll]').onclick = function () { fin(true); };
      confirmEl.querySelector('[data-go]').onclick = function () { fin(false); };
      confirmEl.oncancel = function (e) { e.preventDefault(); };
      if (typeof confirmEl.showModal === 'function') confirmEl.showModal(); else confirmEl.setAttribute('open', '');
    });
  }

  ui.busy = false;
  /** 2026-12-03 無人機載我：飛行器、鋼索、夾住的夾爪（沿用娃娃機的分件圖），掛在角色頭上 */
  var DRONE_PAWN = '<span class="pawn-drone" aria-hidden="true"><img class="pd-body" src="images/fire/items/drone_body.webp" alt="" draggable="false"><i class="pd-cable"></i><img class="pd-claw" src="images/fire/items/claw_open.webp" alt="" draggable="false"></span>';
  /** 演出：無人機飛到角色頭上 → 放下夾爪夾住 → 拉起來、飛到選的格子 → 放下來、飛走 */
  async function droneCarry(child, path) {
    var pw = document.getElementById('pawn');
    if (!pw) { await hopAlong(child, path); return; }
    pw.insertAdjacentHTML('beforeend', DRONE_PAWN); pw.classList.add('drone-on');
    var dr = pw.querySelector('.pawn-drone'), claw = dr.querySelector('.pd-claw');
    void dr.offsetWidth; dr.classList.add('in');   // 從上面飛下來
    await sleep(reduceMotion ? 50 : 900);
    dr.classList.add('grab');   // 夾住角色（2026-12-06 家長：不換 claw_closed，那張夾的是黑塊；用張開的夾爪收緊扣住頭頂）
    await sleep(reduceMotion ? 50 : 400);
    pw.classList.add('carried');   // 拉起來
    await sleep(reduceMotion ? 50 : 500);
    ui.ride = 'drone';
    try { await hopAlong(child, path); } finally { ui.ride = false; }
    pw = document.getElementById('pawn'); if (!pw) return;
    dr = pw.querySelector('.pawn-drone');
    pw.classList.remove('carried');   // 放下來
    await sleep(reduceMotion ? 50 : 500);
    if (dr) { dr.classList.remove('grab'); await sleep(reduceMotion ? 50 : 300); dr.classList.add('out'); await sleep(reduceMotion ? 50 : 700); dr.remove(); }
    pw.classList.remove('drone-on');
  }
  /**
   * （無人機載我的演出在 droneCarry）
   * 移動：kind = 'd6'｜'d12'｜'magic'（擲骰，可能先問命運重骰券）、'skates'、'wings'、'door'（arg＝目的地格號）
   */
  /** 2026-12-23 聖誕活動：移動前記下位置，移動和格子事件都演完後判斷有沒有碰到聖誕老公公 */
  async function playMove(childId, kind, arg) {
    var xb = ui.busy ? null : XMAS.before(childId);
    ui.lastMove = null;
    try { await playMoveRun(childId, kind, arg); }
    catch (e) { if (xb) XMAS.after({ id: childId }, null, null); throw e; }
    var mv = ui.lastMove; ui.lastMove = null;
    if (xb) await XMAS.after(store.getChild(childId) || { id: childId }, xb, mv);   // 沒有真的移動也要呼叫（清掉「移動中」）
  }
  async function playMoveRun(childId, kind, arg) {
    if (ui.busy) return;
    var child = store.getChild(childId);
    if (store.pilotOnly(childId)) { earthPilotTalk(child); return; }   // 2026-12-20 全通後土島第 100 格不能擲骰：找阿翔搭專機
    if (kind !== 'door' && store.flightReady(childId)) { pilotTalk(child); return; }   // 金島終點：要去木島請找阿翔（不扣骰子、不算次數）
    if (store.replayHold(childId)) { replayResume(child); return; }   // 2026-12-15 還停在重玩格：先回答
    var fromIsland = store.getPlayer(childId).island;   // 換島過場用：從哪座島出發
    var wt = kind !== 'door' && store.waterTaskHere(childId);   // 水島：停在還沒完成的關卡 → 先開任務（不擲骰、不扣次數）
    if (wt && kind !== 'd6' && store.bookPage(childId) >= 0) { toast('尋寶書上只能用 6 面骰喔！'); return; }   // 2026-12-13 第 97 格尋寶書：12 面骰、神奇骰子、前進道具都不能用
    if (wt) { runStory(child, wt); return; }
    ui.sceneView = null;
    var isDie = kind === 'd6' || kind === 'd12' || kind === 'magic';
    var res, pr = null;
    var towerBefore = goldMaxOf(store.getPlayer(childId));   // 走過第 80 格的那一次播放通電動畫
    var backShown = false;   // 命運卡後退：視窗已經在倒退前顯示過
    ui.busy = true;
    app.querySelectorAll('.dice-btn, .map-shop, .item-btn').forEach(function (b) { b.disabled = true; });
    try {
      if (isDie) {
        var pend = store.getPlayer(childId).pendingRoll;
        pr = pend ? Object.assign({}, pend) : store.prepareRoll(childId, kind);
        await showDie(pr.value, pr.sides);
        var tickets = store.getPlayer(childId).bag.rerollTicket;
        if (!pr.rerolled && tickets > 0 && await askReroll(pr, tickets)) {
          var rr = store.rerollPending(childId);
          await showDie(rr.value, rr.sides);
          toast('🎲 命運重骰：' + rr.old + ' → ' + rr.value, 'pos');
          pr = rr;
        }
        res = store.commitRoll(childId);
      } else if (kind === 'skates') { res = store.useSkates(childId); toast('🛼 溜冰鞋前進 3 格！', 'pos'); }
      else if (kind === 'wings') { res = store.useWings(childId); toast('🪽 飛行翼起飛！', 'pos'); }
      else if (kind === 'magicShoes') { res = store.useMagicShoes(childId, arg); toast('👟 魔法鞋' + (res.back ? '往後' : '往前') + '走 ' + res.value + ' 格！', 'pos'); }
      else if (kind === 'droneRide') { res = store.useDroneRide(childId, arg); toast('🚁 無人機載你飛 ' + res.value + ' 格！', 'pos'); }
      else if (kind === 'door') { res = store.useDoor(childId, arg); toast('🚪 傳送門傳送到第 ' + arg + ' 格！', 'pos'); }
      else if (kind === 'beluga') { res = store.belugaRide(childId); toast('🐳 小白鯨載你游了 ' + res.value + ' 格！' + (res.ridesLeft ? '' : '牠游累了，明天再載你。'), 'pos'); }
      else if (kind === 'submarine') { res = store.useSubmarine(childId, arg); toast('🚤 潛水艇開到第 ' + arg + ' 格！', 'pos'); }
      else throw new Error('不明的移動方式');
    } catch (err) { ui.busy = false; toast(err.message, 'neg'); render(); return; }
    var ev = res.event;
    ui.lastMove = { res: res, kind: kind };   // 聖誕老公公：這次怎麼走的
    if (store.getBoard(childId).scenes) ui.pawnHold = { childId: childId, n: res.travel || res.lap ? 0 : res.from };   // 水島：演出時角色從出發的格子開始走
    try {
      if (res.travel) {   // 通關後前往下一座島：換成新島嶼的地圖，從起點出發
        if (res.travel.island === 'wood') { await flightScene(child, { from: '金島', island: 'wood', name: res.travel.name }); }   // 沒按專機按鈕、直接擲骰：一樣搭專機過去
        else if (res.travel.island === 'water') { await waterOpening(child, res.travel, !!store.getPlayer(childId).water.welcomed); await waterWelcome(child); }   // 木島 → 水島：滑出樹洞、漁夫迎接
        else if (fromIsland === 'water') { await waterLeave(child, res.travel); if (res.travel.island === 'fire') await FIRE.fireWelcome(child); }   // 水島 → 下一座島：去火島＝漁夫划船，上岸後洛洛登場（只播一次）
        else if (fromIsland === 'fire' && res.travel.island === 'earth') { render(); await EARTH.earthWelcome(child); }   // 2026-12-06 火島 → 土島：火箭降落過場＋第 0 格前進基地＋第二章
        else if (fromIsland === 'wood' && res.travel.island === 'gold') { await returnScene(child, res.travel); }   // 木島 → 暫時回金島：穿過樹洞隧道
        else { toast('🛶 出發前往' + res.travel.name + '！', 'pos'); render(); await sleep(500); }   // 其他（木島 → 水島的開場由水島負責，見 docs/WOOD_TO_WATER_HANDOFF.md）
      } else if (res.lap) {   // 從終點回到起點開始新的一輪
        toast('🔄 新的一輪開始！從起點出發', 'pos');
        await hopAlong(child, [0]);
        await sleep(300);
      }
      if (kind === 'beluga') {   // 小白鯨游到角色腳下，載著前進，到了再游走
        ui.ride = true;
        var pw = document.getElementById('pawn');
        if (pw && !pw.querySelector('.pawn-ride')) pw.insertAdjacentHTML('beforeend', '<img class="pawn-ride" src="' + WATER_NPC.beluga + '" alt="" aria-hidden="true" draggable="false">');
        if (pw) pw.classList.add('riding');
        await sleep(reduceMotion ? 50 : 650);
        try { await hopAlong(child, res.path); } finally { ui.ride = false; }
        pw = document.getElementById('pawn');
        var rd = pw && pw.querySelector('.pawn-ride');
        if (rd) { rd.classList.add('leave'); await sleep(reduceMotion ? 50 : 600); rd.remove(); }
        if (pw) pw.classList.remove('riding');
      } else if (kind === 'droneRide') await droneCarry(child, res.path);   // 2026-12-03：無人機放下夾爪夾住角色、飛過去、放下來
      else await hopAlong(child, res.path);
      if (ev && ev.type === 'replay') {   // 2026-12-15 逐格重玩：途中停在已完成的任務格 → 問、演、走完剩下步數
        var rest = await replayStops(child);
        if (rest) { res.path = (res.path || []).concat(rest.path); res.event = ev = rest.event; res.found = (res.found || 0) + rest.found; }
        ui.busy = true;
      }
      if (ev && ev.extraPath && ev.extraPath.length) {
        var cu = cartUI(store.getPlayer(childId).island);
        if (ev.cart) await (ev.flyOver ? cartBoard(ev.cartLine, store.getPlayer(childId).island === 'earth' ? cu : CART_OVER_UI) : cartBoard(cu.text(ev.extraPath.length), cu));   // 2026-12-04 家長：落點是危險格 → 抓住無人機飛過去（一句話、前進 3 格）   // 機會卡礦車（木島藤蔓）：按「上車！」才出發
        toast((ev.shielded ? '' : cu.icon + ' ') + ev.text.split('\n')[0], 'pos');   // 礦車或防護罩推開路障
        await sleep(400);
        await hopAlong(child, ev.extraPath);
      }
      // 命運卡後退（可能是礦車載到命運格後的連鎖事件）
      // 2026-11-28 家長回報：先跳出命運卡視窗說明「往回退」，按「繼續冒險！」後角色才倒退（原本先倒退才跳視窗）
      var back = ev && ev.backPath && ev.backPath.length ? ev : (ev && ev.then && ev.then.backPath && ev.then.backPath.length ? ev.then : null);
      if (back) {
        if (!reduceMotion) { try { await pawnPlay('surprised'); } catch (e0) { /* 演出失敗不影響 */ } }
        await eventPopup((isDie ? '擲出 ' + res.value + '・' : '') + '停在第 ' + back.tile + ' 格', eventCards(res.event, res.found));
        await sleep(200);
        await hopAlong(child, back.backPath);
        backShown = true;
      }
    } finally { ui.busy = false; ui.pawnHold = null; ui.ride = false; if (store.getPlayer(childId).tutorial === 'move') setTimeout(function () { coachAfterMove(childId, 0); }, 1500); }
    render();
    if (towerBefore < TOWER_LIT_AT && goldMaxOf(store.getPlayer(childId)) >= TOWER_LIT_AT && document.getElementById('gold-tower')) {
      ui.busy = true; document.body.classList.add('pawn-acting');   // 演出期間暫停骰子
      document.getElementById('gold-tower').classList.remove('lit');   // 先顯示未通電，再播亮起動畫
      // 地圖上的變化要讓孩子看到：鏡頭移到主塔 → 閃光亮起 → 技師自動說台詞 → 台詞說完才回到角色
      await lookAtTower();
      await chargeTower();   // 孩子連點充電，充滿才通電
      towerPowerOn();
      var towerFirst = store.completeStory(childId, 'tower');
      await sleep(reduceMotion ? 50 : 700);
      techTalk(child, 3600, '謝謝你！能源塔亮起來了，金冠城堡就在前面！' + (towerFirst ? ' 送你 ⭐' + GAME.STORY_STARS + '！' : ''));
      if (towerFirst) toast('⭐ 完成任務「能源主塔」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      await sleep(reduceMotion ? 1500 : 3600);
      followPawn(true);   // 回到角色
      await sleep(reduceMotion ? 50 : 500);
      ui.busy = false; document.body.classList.remove('pawn-acting');
    }
    var visited = [].concat(res.path || [], (ev && ev.extraPath) || [], (ev && ev.backPath) || [], (ev && ev.then && ev.then.extraPath) || []);
    var ranStory = false, inWater = store.getPlayer(childId).island === 'water', inFire = store.getPlayer(childId).island === 'fire', inEarth = store.getPlayer(childId).island === 'earth';
    if (inWater) await waterNotes(child, visited);   // 水島：沿路短對話（經過就播）
    if (inFire) await FIRE.fireNotes(child, visited);   // 火島：沿路短句（經過就播）
    if (inEarth) await EARTH.earthNotes(child, visited);   // 土島：沿路短句（經過就播）
    if (!res.travel || inWater || inFire) {   // 這次走過的格子有還沒完成的劇情：依序演出（換島那一步不演；水島入島那一擲也要演）
      var sboard = store.getBoard(childId), sids = storyOpen(sboard, store.getPlayer(childId));
      for (var si = 0; si < sids.length; si++) {
        if (visited.indexOf(GAME.STORIES[sids[si]].tile) >= 0) { ranStory = true; await runStory(child, sids[si]); render(); }
      }
    }
    await towerIntro(child);
    // 2026-12-12 小小職人：停在超市格／綠洲餐廳（今天這一步沒有演劇情）→ 萊莫／小莉問要不要打工
    if (inEarth && !ranStory && EARTH.jobHere(child)) { ui.busy = true; try { await EARTH.doJob(child, true); } finally { ui.busy = false; } render(); }
    var react = backShown ? null : pawnReaction(res);
    if (react) { ui.busy = true; document.body.classList.add('pawn-acting'); try { await pawnPlay(react); } finally { ui.busy = false; document.body.classList.remove('pawn-acting'); } }   // 角色先反應，再顯示事件說明（pawn-acting：動作中，骰子暫停）
    var head = kind === 'skates' ? '🛼 前進 3 格' : kind === 'wings' ? '🪽 飛行翼' : kind === 'door' ? '🚪 傳送門'
      : kind === 'beluga' ? '🐳 小白鯨往前游了 ' + res.value + ' 格' : kind === 'submarine' ? '🚤 潛水艇'   // 2026-11-18 家長：小白鯨不說「擲出」
      : (kind === 'magic' || (pr && pr.die === 'magic') ? '✨ 神奇骰子擲出 ' : '🎲 擲出 ') + res.value;
    // 停在小遊戲格（或礦車載到小遊戲格）：直接開始「抓住星星」
    var clearEv = ev && ev.clear ? ev : (ev && ev.then && ev.then.clear ? ev.then : null);
    if (clearEv && clearEv.clear.island === 'wood') { await woodEnding(child, clearEv); return; }   // 木島：樹洞溜滑梯結局
    if (clearEv && clearEv.clear.island === 'water') { await waterEnding(child, clearEv); return; }   // 水島（第二輪以後直接通關）：小白鯨送回岸
    if (ev && ev.waterBoss) return;   // 水島第 100 格：萊莫的任務已在上面演出
    if (ev && ev.fireLaunch) return;   // 2026-12-04 火島第 100 格：發射與通關已在上面演出（fire.js）
    if (ev && ev.earthOpening) return;   // 2026-12-15 土島第 100 格：正式開幕與通關已在上面演出（finale.js）
    if (clearEv && clearEv.clear.island === 'earth') { await mapFireworks(); await FINALE.clearCard(child, clearEv, store.getPlayer(child.id).earth.photo); return; }   // 土島（開幕看過、沒重置任務）：土島的通關卡
    if (clearEv) { await mapFireworks(); showClear(child, clearEv); return; }
    var mgEv = ev && ev.minigame ? ev : (ev && ev.then && ev.then.minigame ? ev.then : null);
    if (mgEv) { openMinigame(childId, head + '・停在第 ' + store.getPlayer(childId).pos + ' 格'); return; }
    if (backShown) { toast('🔮 退回到第 ' + store.getPlayer(childId).pos + ' 格', 'neg'); return; }   // 命運卡視窗已經在倒退前顯示過
    var cards = eventCards(res.event, res.found);   // 2026-11-09：一般冒險事件改用卡片式視窗（內容與原本文字相同）
    if (cards.length) eventPopup(head.replace(/^\S+\s/, '') + '・停在第 ' + store.getPlayer(childId).pos + ' 格', cards);
    else if (res.travel && res.travel.island === 'earth' && !(res.path || []).length) toast('🏜️ 歡迎來到土島！準備往飛行學院出發', 'pos');   // 2026-12-06 搭火箭到土島：第 0 格是關卡，這一擲停在起點
    else toast(head + '，停在第 ' + store.getPlayer(childId).pos + ' 格');   // 一般移動：維持小提示，不另外跳視窗
  }

  // ---------- 一般冒險事件視窗（2026-11-09 家長指定：和成就視窗同風格；只換顯示方式，不改事件內容與效果） ----------
  // 版面：主標題 → 移動結果 → 主題插圖 → 事件卡片（獎勵＝奶油黃、命運卡＝淡紫、路障＝珊瑚橘、其他＝天藍）→「繼續冒險！」
  function evStrip(t) { return String(t || '').replace(/^(?:[\u2600-\u27bf\ud83c-\udbff][\udc00-\udfff]?\ufe0f?\s*)+/, '').trim(); }   // 去掉開頭的表情符號
  /** 把 store 回傳的事件（含礦車連鎖的 then）與沿路撿到的神祕寶箱，整理成卡片清單；文字沿用事件原文 */
  function eventCards(ev, found) {
    var cards = [];
    if (found) cards.push({ theme: 'reward', img: 'images/items/mystery_chest.webp', title: '神祕寶箱 ×' + found, lines: ['已放進冒險背包，用 🔑 黃金鑰匙打開'] });
    (function add(e) {
      if (!e || e.type === 'normal' || e.type === 'start') return;
      var lines = String(e.text || '').split('\n').filter(Boolean), c;
      if (e.type === 'hazard') {   // 2026-11-28 火島熔岩危險格
        var sand = e.hazard === 'sandstorm';   // 2026-12-06 土島沙塵暴：尼尼提醒、被風吹回
        cards.push({ theme: 'block', img: e.shielded ? 'images/items/shield.webp' : HAZARD_CARD_ART[e.hazard] || (sand ? '' : 'images/fire/lava/vent_warn.webp'), emoji: !e.shielded && sand && !HAZARD_CARD_ART[e.hazard] ? '🌪️' : '', title: ({ rockfall: '落石區', 'steam-valve': '蒸氣閥', sandstorm: '沙塵暴' }[e.hazard] || '熔岩危險') + '｜' + (e.shielded ? '防護罩擋住了' : sand ? '被風吹回' : '往後退'),   // 2026-12-06 家長：標題依危險種類
          lines: [sand ? '尼尼：「沙塵暴來了，抓緊！」' : '洛洛：「小心！」'].concat(lines) });
        add(e.then);
        return;
      }
      if (e.type === 'fate') {
        var block = e.card === 'roadblock' && !e.shielded, m = block && /^路障：(.*)（(.*)）$/.exec(lines[0] || '');
        if (m) lines = [m[1], m[2]];
        var sub = e.card === 'roadblock' ? (e.shielded ? '推開路障' : '路障') : e.card === 'back' ? (e.shielded ? '防護罩擋住了' : '往回退') : '特殊任務';
        c = { theme: block ? 'block' : 'fate', img: e.shielded ? 'images/items/shield.webp' : 'images/tiles/fate.webp', title: '命運卡｜' + sub, lines: lines };
      } else {
        var got = (e.type === 'chest' || e.type === 'chance') ? rewardEntries(e.stars, e.items, 0) : [];
        if (got.length) {   // 寶箱／機會拿到東西：每樣獎勵一張奶油黃卡（主獎勵排第一）；機會卡的情境文字、好運金牌放在第一張
          got.forEach(function (g, i) {
            cards.push({ theme: 'reward', kind: e.type, img: g.img, title: g.name + ' ×' + g.qty,
              lines: [g.desc].concat(i ? [] : (e.medal ? [e.mysteryUpgrade ? '🥇 好運金牌：寶箱升級成神祕寶箱' : '🥇 好運金牌：這次效果發生 2 次'] : []).concat(e.type === 'chance' ? lines : [])) });
          });
          add(e.then);
          return;
        }
        c = { theme: 'info', kind: e.type, img: TILE_ART[e.type] || 'images/items/dice_6.webp', title: evStrip(e.title) || '冒險事件', lines: lines };
      }
      cards.push(c);
      add(e.then);
    })(ev);
    return cards;
  }
  /** cards：eventCards 的結果；sub：移動結果（例如「擲出 4・停在第 11 格」） */
  function eventPopup(sub, cards, opts) {
    opts = opts || {};
    var has = function (t) { return cards.some(function (c) { return c.theme === t || c.kind === t; }); };
    var theme = has('reward') ? 'reward' : has('block') ? 'block' : has('fate') ? 'fate' : 'move';
    var title = opts.title || { reward: '冒險新發現！', block: '遇到小麻煩！', fate: '命運卡出現！', move: has('boundary') ? '抵達區域終點！' : '成功前進！' }[theme];
    var main = cards.filter(function (c) { return c.theme === (theme === 'move' ? 'info' : theme); })[0] || cards[0];   // 主圖：獎勵 → 命運／路障 → 其他
    confirmEl.classList.add('ev-modal');
    confirmEl.innerHTML = '<div class="ev ev-' + theme + '" data-testid="event">' +
      '<div class="ev-body"><h2 class="ev-title">' + h(title) + '</h2>' + (sub ? '<p class="ev-sub">' + h(sub) + '</p>' : '') +
      '<span class="ev-art">' + (main.img ? '<img src="' + main.img + '" alt="" aria-hidden="true" width="256" height="256" decoding="async">' : '<i class="ev-emoji big" aria-hidden="true">' + (main.emoji || '✨') + '</i>') + '</span>' +   // 2026-12-06 還沒有圖（土島沙塵暴）：主圖改放大表情符號
      cards.map(function (c) {
        return '<div class="ev-card ev-' + c.theme + '"><span class="ev-ico">' + (c.emoji ? '<i class="ev-emoji" aria-hidden="true">' + c.emoji + '</i>' : '<img src="' + c.img + '" alt="" aria-hidden="true" width="64" height="64" decoding="async">') + '</span>' +
          '<span class="ev-txt"><b>' + h(c.title) + '</b>' + c.lines.map(function (l, i) { return '<span' + (i ? ' class="ev-note"' : '') + '>' + h(l) + '</span>'; }).join('') + '</span></div>';
      }).join('') + '</div>' +
      '<button type="button" class="ev-btn" data-yes>繼續冒險！</button></div>';
    var btn = confirmEl.querySelector('[data-yes]');
    btn.onclick = function () { btn.disabled = true; confirmEl.close(); };   // 事件效果在顯示前已完成，這裡只關閉
    var closed = new Promise(function (resolve) {   // 回傳 Promise：關閉視窗後才繼續（命運卡後退用）
      confirmEl.addEventListener('close', function done() { confirmEl.removeEventListener('close', done); confirmEl.classList.remove('ev-modal'); resolve(); });
    });
    confirmEl.oncancel = null;
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal(); else confirmEl.setAttribute('open', '');
    return closed;
  }

  /** 冒險大廳：成就（徽章先用表情符號；點一下看說明與達成日期） */
  var ACH_CATS = [['adventure', '🗺️ 冒險'], ['collect', '🎒 收集'], ['life', '🌱 生活']];
  function achievementPanel(child) {
    var list = store.getAchievements(child.id);
    return '<div class="ach-panel">' +
      ACH_CATS.map(function (c) {
        var mine = list.filter(function (a) { return a.cat === c[0] && a.done; });   // 只列已得到的成就
        if (!mine.length) return '';
        return '<div class="ach-cat"><h3>' + c[1] + '</h3><div class="ach-grid">' + mine.map(function (a) {
          return '<button type="button" class="ach ach-' + a.cat + (a.done ? ' done' : '') + (ui.achNew && ui.achNew.indexOf(a.id) >= 0 ? ' is-new' : '') + '" data-action="ach-info" data-id="' + a.id + '" aria-label="' + h(a.name) + (a.done ? '（已解鎖）' : '（未解鎖）') + '">' +
            (a.done ? badgeHtml(a, 'xs') : '<span class="ach-badge"><img src="' + BADGE_IMG.locked + '" alt="未解鎖" width="256" height="256" decoding="async" draggable="false"></span>') + '<small>' + h(a.name) + '</small></button>';   // 已解鎖：完整彩色徽章
        }).join('') + '</div></div>';
      }).join('') + habitBadgeCat(child) + '</div>';
  }
  /** 成就收藏的「好習慣」分類（升級徽章；回到練習也保留） */
  function habitBadgeCat(child) {
    var hb = store.getHabitBadges ? store.getHabitBadges(child.id) : [];
    if (!hb.length) return '';
    return '<div class="ach-cat"><h3>🏅 好習慣</h3><div class="ach-grid">' + hb.map(function (a) {
      return '<button type="button" class="ach ach-habit done" data-action="ach-info" data-id="' + h(a.id) + '" aria-label="' + h(a.name) + '（已解鎖）">' + badgeHtml(a, 'xs') + '<small>' + h(a.name) + '</small></button>';
    }).join('') + '</div></div>';
  }
  /** 首頁成就欄：每位孩子最近得到的 3 個成就（還沒有成就的孩子不顯示；都沒有就整欄不出現），點一列進到小孩頁面並展開全部成就 */
  function homeAchievements(children) {
    var rows = children.map(function (c) {
      var list = store.getAchievements(c.id), done = list.filter(function (a) { return a.done; });
      if (!done.length) return '';
      var recent = done.slice().sort(function (x, y) { return y.ts - x.ts; }).slice(0, 3);
      return '<button type="button" class="ach-home-row" data-action="open-achievements" data-id="' + h(c.id) + '" aria-label="' + h(c.name) + '的全部成就">' +
        avatar(c, 'sm') + '<span class="ach-home-name"><b>' + h(c.name) + '</b><small>' + done.length + ' / ' + list.length + '</small></span>' +
        '<span class="ach-home-badges">' + recent.map(function (a) {
          return '<span class="ach-mini ach-' + a.cat + '" title="' + h(a.name) + '">' + badgeHtml(a, 'xs') + '<small>' + h(a.name) + '</small></span>';
        }).join('') + '</span><span class="ach-home-go" aria-hidden="true">›</span></button>';
    }).join('');
    return rows ? '<section class="ach-home" data-testid="home-achievements"><h2>🏆 最近得到的成就</h2>' + rows + '</section>' : '';
  }
  /** 小孩頁面：全部成就（點選才展開；從首頁成就欄進來時自動展開）。摺疊時顯示最近得到的一個；展開只列已得到的成就 */
  function achievementDetails(child) {
    var list = store.getAchievements(child.id), done = list.filter(function (a) { return a.done; });
    var open = ui.achOpen === child.id;
    var latest = done.slice().sort(function (x, y) { return y.ts - x.ts; })[0];
    var peek = latest
      ? '<span class="ach-latest">最近：<span class="ach-mini ach-' + latest.cat + '">' + badgeHtml(latest, 'xs') + '<small>' + h(latest.name) + '</small></span></span>'
      : '<span class="ach-latest muted">還沒有成就，繼續加油！</span>';
    return '<details class="panel ach-details" id="ach-details" data-testid="achievements"' + (open ? ' open' : '') + '>' +
      '<summary><span class="ach-sum"><h2>🏆 全部成就 <small>已解鎖 ' + done.length + ' / ' + list.length + '</small></h2>' + peek + '</span></summary>' +
      (done.length || (store.getHabitBadges && store.getHabitBadges(child.id).length) ? achievementPanel(child) : '') + '</details>';
  }
  /**
   * 2026-12-22「🎬 冒險回憶」：重看已經解鎖的 AI 短影片（docs/VIDEO_PLAN.md 2-6）。
   * 播過的、或舊存檔已經演過那段劇情的才列出來；重看不影響任何存檔。VIDEO_LIVE＝已經上線的影片（分批上線）。
   */
  var VIDEO_LIVE = ['flight', 'rocket', 'fn_open', 'fn_laugh', 'fn_gather'];
  function videoUnlocked(child, id) {
    var p = store.getPlayer(child.id);
    if (p.videosSeen && p.videosSeen[id]) return true;
    if (id === 'flight') return p.island !== 'gold' || Object.keys(p.islands || {}).some(function (k) { return k !== 'gold'; });
    if (id === 'rocket') return !!((p.islandClears || {}).fire || (p.fire && p.fire.launched));
    return !!((p.islandClears || {}).earth || p.allClear);   // 第 100 格開幕 3 支
  }
  function memoryPanel(child) {
    var list = window.CGPVideo ? VIDEO_LIVE.filter(function (id) { return videoUnlocked(child, id); }) : [], cards = XMAS.memoryButtons(child);   // 2026-12-24 聖誕賀卡也放這裡
    if (!list.length && !cards.length) return '';
    return '<section class="panel" data-testid="memories"><h2>🎬 冒險回憶</h2><div class="memo-list">' + list.map(function (id) {
      var it = CGPVideo.LIST[id];
      return '<button type="button" class="memo-btn" data-action="memory-play" data-video-id="' + id + '"><img src="' + it.poster + '" alt="" aria-hidden="true">' + it.icon + ' ' + h(it.name) + ' ▶</button>';
    }).concat(cards).join('') + '</div></section>';
  }

  /** 撤銷／刪除會收回成就時先提醒；沒有影響就直接執行 */
  function achNames(list) { return list.map(function (a) { return a.icon + ' ' + a.name; }).join('、'); }
  function confirmAchLoss(loss, message, okLabel, fn) {
    if (!loss.length) { fn(); render(); return; }
    confirmThen(message + '\n\n⚠️ 會一起收回成就：' + achNames(loss) + '\n（之後再次達成可以重新獲得）', okLabel, true, fn);
  }
  /** 執行後提示收回了哪些成就 */
  function revokedNote() {
    var lost = store.lastRevoked || [];
    store.lastRevoked = [];
    return lost.length ? '\n🏆 收回成就：' + achNames(lost) : '';
  }
  /** 新解鎖的成就：提示一次 */
  function announceAchievements(childId, skipIds) {
    var fresh = store.checkAchievements(childId).filter(function (a) { return !skipIds || skipIds.indexOf(a.id) < 0; });
    if (fresh.length) showAchTheater(store.getChild(childId), fresh);
  }

  // ---------- 星光成就劇場：成就解鎖演出 ----------
  /**
   * 正式徽章圖（Codex 交件後放 images/badges/badge_<代號>.webp，並把代號加進這裡）；
   * 沒有圖的成就用程式畫的徽章：類別色外框＋成就圖示（分數金牌另標數字）
   */
  var BADGE_IMG = {};   // 2026-11-09 正式徽章圖上線（家長 Gemini 圖：去白底、統一大小 256×256；松果、松鼠套紫色框）
  ('advStart goldClear1 reachR2 reachR3 reachR4 goldHero woodClear1 woodHero chest1 chests10 mystery1 catch5 catch10 pine10 squirrel5 ' +
    'earn1000 earn2000 earn3000 earn4000 earn5000 earn6000 earn7000 earn8000 earn9000 earn10000 special1 special5 streak7 locked').split(' ')
    .forEach(function (id) { BADGE_IMG[id] = 'images/badges/badge_' + id + '.webp'; });
  BADGE_IMG.woodClear1 = 'images/badges/badge_woodClear1v2.webp';
  ['waterHero', 'fish20', 'fish90'].forEach(function (id) { BADGE_IMG[id] = 'images/badges/badge_' + id + '.webp'; });   // 2026-11-19 家長 Gemini 圖（去外圍白底、256×256）；水島圖不放進 SHELL
  BADGE_IMG.dongdongFriend = 'images/badges/badge_dongdongFriend.webp';
  ['fireClear1', 'fireHero', 'rocketCrew'].forEach(function (id) { BADGE_IMG[id] = 'images/badges/badge_' + id + '.webp'; });   // 2026-12-04 火島第 6 批（家長圖，只去外圍白底）；火島圖不放 SHELL   // 2026-11-30 火島第 3 批（家長 Gemini 圖，去外圍白底）；火島圖不放 SHELL
  ['lavaEasy', 'lavaHard', 'lavaKing'].forEach(function (id) { BADGE_IMG[id] = 'images/badges/badge_' + id + '.webp'; });   // 2026-11-24 熔岩跳跳路三關徽章（家長 Gemini 圖，紫框；火島開放後才出現，不放 SHELL）
  ['earthClear1', 'earthHero', 'flightCadet', 'fiveClear', 'marsMeet', 'flightFocus', 'flightEasy', 'flightKing', 'marketEasy', 'marketKing', 'restoEasy', 'restoKing',
    'foodTrip', 'wakeGear', 'proFirst', 'proAll', 'restoOpen', 'restoFull', 'michelin', 'restoRich'].forEach(function (id) { BADGE_IMG[id] = 'images/badges/badge_' + id + '.webp'; });   // 2026-12-20 土島 12 張（家長圖：只去外圍白底、裁白邊、256×256）；土島圖不放 SHELL
  BADGE_IMG.waterClear1 = 'images/badges/badge_waterClear1.webp';   // 2026-11-17 家長提供（沉船＋小白鯨＋星星旗）；水島圖不放進 SHELL，第一次用到才下載   // 2026-11-13 換上家長提供的專屬圖（換檔名讓圖片快取立刻生效）
  /** 主徽章挑選：越高階／越稀有分數越高（只影響演出，不影響成就條件） */
  var ACH_RANK = { goldClear1: 300, woodClear1: 300, waterClear1: 300, fish90: 105, fish20: 50, streak7: 120, reachR4: 110, catch10: 100, special5: 95, reachR3: 80, chests10: 75, mystery1: 70,
    reachR2: 60, catch5: 45, special1: 40, chest1: 30, advStart: 20 };
  function achRank(a) { var m = /^earn(\d+)$/.exec(a.id); return m ? 50 + Number(m[1]) / 100 : (ACH_RANK[a.id] || 10); }
  /** 徽章 HTML（size：lg 主徽章、sm 小徽章、xs 收藏格） */
  function badgeHtml(a, size) {
    if (a.cat === 'habit' && a.itemName) {   // 2026-11-24 好習慣徽章：家長 Gemini 圖（酒紅＋金、中間空白），程式寫上項目名稱＋「高手」
      var nm = Array.from(String(a.itemName)), len = nm.length, rows = len <= 4 ? 1 : len <= 10 ? 2 : 3, per = Math.ceil(len / rows), lines = [];
      for (var li = 0; li < len; li += per) lines.push(nm.slice(li, li + per).join(''));   // 平均分行，不會只剩一個字掉到下一行
      return '<span class="badge badge-' + size + ' badge-img badge-habitimg"><img src="images/habit/badge_habit.webp" alt="" width="512" height="512" decoding="async" draggable="false">' +
        '<span class="hb-name r' + rows + (per >= 5 ? ' wide' : '') + '">' + lines.map(function (t) { return '<b>' + h(t) + '</b>'; }).join('') + '</span><span class="hb-title">高手</span></span>';
    }
    var m = /^earn(\d+)$/.exec(a.id);
    var scaled = m && store.pointScale() !== 1;   // 2026-11-24 家庭點數尺度不是 200：分數徽章圖上的數字不對，改用程式畫的金牌＋換算後數字
    if (scaled) {   // 2026-11-24 家長 Gemini 圖：中間空白的同款金幣，程式寫上換算後的分數
      var sn = store.scalePoints(+m[1]);
      return '<span class="badge badge-' + size + ' badge-img badge-coin"><img src="images/badges/badge_earn_blank.webp" alt="" width="256" height="256" decoding="async" draggable="false">' +
        '<span class="coin-n' + (String(sn).length >= 4 ? ' long' : '') + '"><b>' + sn + '</b><i>分</i></span></span>';
    }
    if (BADGE_IMG[a.id]) return '<span class="badge badge-' + size + ' badge-img"><img src="' + BADGE_IMG[a.id] + '" alt="" width="256" height="256" decoding="async" draggable="false"></span>';
    return '<span class="badge badge-' + size + ' badge-' + a.cat + '" aria-hidden="true"><span class="badge-face">' + (m ? '🏅' : a.icon) + '</span>' +   // 分數金牌用不帶數字的獎牌，數字另標
      (m ? '<span class="badge-n">' + Number(scaled ? store.scalePoints(+m[1]) : m[1]).toLocaleString('en-US') + '</span>' : '') + '</span>';
  }
  /** 音效開關（存在這台裝置的瀏覽器，只影響成就音效） */
  var SOUND_KEY = 'cgp-ach-sound';
  function soundOn() { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch (e) { return true; } }
  function setSound(on) { try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch (e) { /* 無法儲存時本次有效 */ } }
  /** 短促、悅耳的獲獎音效（Web Audio 合成，不需音檔；失敗就安靜略過） */
  var audioCtx = null;
  function playFanfare() {
    if (!soundOn()) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t0 = audioCtx.currentTime + 0.02;
      [[523.25, 0], [659.25, 0.09], [783.99, 0.18], [1046.5, 0.3], [1318.5, 0.42]].forEach(function (n, i) {
        var o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = i < 3 ? 'triangle' : 'sine';
        o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t0 + n[1]);
        g.gain.exponentialRampToValueAtTime(i < 3 ? 0.16 : 0.12, t0 + n[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + (i < 3 ? 0.35 : 0.7));
        o.connect(g); g.connect(audioCtx.destination);
        o.start(t0 + n[1]); o.stop(t0 + n[1] + 0.8);
      });
    } catch (e) { /* 音效失敗不影響畫面 */ }
  }
  var theaterQueue = [], theaterBusy = false;
  function thStill() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  /** 排隊顯示（同一事件一次演出；其他視窗開著時等它關掉再演，避免互相蓋住） */
  function showAchTheater(child, list) {
    if (!child || !list || !list.length) return;
    if (window.__cgpNoTheater) {   // 自動測試用：改成文字提示，和畫面上既有的提示合併
      var t = '🏆 解鎖成就：' + list.map(function (a) { return a.icon + ' ' + a.name; }).join('、');
      toast(toastEl.hidden ? t : toastEl.textContent + '\n' + t, 'pos');
      return;
    }
    theaterQueue.push({ child: child, list: list.slice() });
    pumpTheater();
  }
  function pumpTheater() {
    if (theaterBusy || !theaterQueue.length) return;
    var blocked = (confirmEl && confirmEl.open) || (modal && modal.open) || document.getElementById('clear-screen') || document.getElementById('mg');
    if (blocked) { setTimeout(pumpTheater, 350); return; }
    theaterBusy = true;
    openTheater(theaterQueue.shift());
  }
  /** job.view：從「全部成就」點進來查看單一成就（同樣版面、徽章放大；不放煙火與音效，只有「知道了」） */
  function openTheater(job) {
    var child = job.child, list = job.list.slice().sort(function (x, y) { return achRank(y) - achRank(x); });
    var main = list[0], others = list.slice(1), many = list.length > 1, view = !!job.view;
    var dlg = document.createElement('dialog');
    dlg.className = 'ach-theater' + (view ? ' th-view still' : thStill() ? ' still' : '');
    dlg.id = 'ach-theater';
    dlg.setAttribute('aria-labelledby', 'ach-theater-title');
    var sparks = new Array(19).join('<i></i>'), hearts = '<b>♥</b><b>♥</b><b>♥</b>';
    dlg.innerHTML = '<div class="th-stage">' +
      '<div class="th-beam" aria-hidden="true"></div>' +
      (view ? '' : '<div class="th-burst" aria-hidden="true">' + sparks + hearts + '</div>') +
      '<div class="th-card" tabindex="-1" autofocus>' +
        (view ? '' : '<button type="button" class="th-sound" data-th="sound" aria-pressed="' + soundOn() + '" aria-label="成就音效">' + (soundOn() ? '🔊' : '🔇') + '</button>') +
        '<p class="th-kicker" aria-hidden="true">✦ ✧ ✦</p>' +
        '<h2 id="ach-theater-title">' + (view ? '🏆 我的成就' : many ? '🎉 哇！一次解鎖 ' + list.length + ' 個成就！' : '🎉 成就解鎖！') + '</h2>' +
        '<p class="th-who">' + h(child.name) + '</p>' +
        '<div class="th-left"><div class="th-main">' + badgeHtml(main, 'lg') + '</div>' +
        '<div class="th-actions">' + (view ? '<button type="button" class="btn primary block" data-th="close">知道了</button>'
          : '<button type="button" class="btn primary block" data-th="close">繼續冒險</button>' +   // 2026-11-12：拿掉「查看我的成就收藏」（會跳離冒險畫面），改用文字說明去哪裡看
          '<p class="th-where">之後可以在「小孩」頁的「🏆 全部成就」看到</p>') + '</div></div>' +
        '<h3 class="th-name" data-th-name>' + h(main.name) + '</h3>' +
        '<p class="th-desc" data-th-desc>' + h(main.desc) + '</p>' +
        (view ? '<p class="th-date">' + (main.done ? '✅ ' + shortDate(main.date) + ' 達成' : '🔒 還沒達成，繼續加油！') + '</p>' : '') +
        (others.length ? '<div class="th-more"><p class="th-more-title">同時解鎖另外 ' + others.length + ' 個成就（點一下看看）</p>' +
          '<div class="th-strip" role="list">' + list.map(function (a, i) {
            return '<button type="button" class="th-mini' + (i === 0 ? ' on' : '') + '" role="listitem" data-th-pick="' + i + '" aria-label="' + h(a.name) + '">' + badgeHtml(a, 'sm') + '<small>' + h(a.name) + '</small></button>';
          }).join('') + '</div></div>' : '') +
      '</div></div>';
    document.body.appendChild(dlg);
    var pushed = false, closed = false;
    function close(viaBack) {
      if (closed) return;
      closed = true;
      dlg.classList.add('leaving');
      setTimeout(function () { try { dlg.close(); } catch (e) { /* 已關閉 */ } dlg.remove(); theaterBusy = false; pumpTheater(); }, thStill() ? 0 : 160);
      window.removeEventListener('popstate', onPop);
      if (pushed && !viaBack) { pushed = false; history.back(); }
    }
    function onPop() { pushed = false; close(true); }   // 手機返回鍵：只關閉劇場，不離開頁面
    try { history.pushState({ achTheater: 1 }, ''); pushed = true; window.addEventListener('popstate', onPop); } catch (e) { /* 不支援時用按鈕關閉 */ }
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(false); });   // Esc
    dlg.addEventListener('click', function (e) {
      var t = e.target.closest('[data-th], [data-th-pick]');
      if (!t) return;
      if (t.dataset.thPick != null) {
        var a = list[Number(t.dataset.thPick)];
        dlg.querySelectorAll('.th-mini').forEach(function (b) { b.classList.toggle('on', b === t); });
        dlg.querySelector('.th-main').innerHTML = badgeHtml(a, 'lg');
        dlg.querySelector('[data-th-name]').textContent = a.name;
        dlg.querySelector('[data-th-desc]').textContent = a.desc;
        return;
      }
      if (t.dataset.th === 'sound') {
        var on = !soundOn(); setSound(on);
        t.textContent = on ? '🔊' : '🔇'; t.setAttribute('aria-pressed', String(on));
        if (on) playFanfare();
        return;
      }
      close(false);
    });
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    if (!view) playFanfare();
  }
  /** 金島通關：城堡門前慶祝空地（第四區 x 390～690、y 450～650）放煙火與彩帶約 2 秒，再顯示全螢幕慶祝 */
  function mapFireworks() {
    var world = document.getElementById('map-world');
    if (!world) return Promise.resolve();
    var el = document.createElement('div');
    el.className = 'map-fireworks'; el.setAttribute('aria-hidden', 'true');
    var bursts = [[440, 470, 0], [640, 480, 0.35], [540, 430, 0.7], [470, 560, 1.05], [610, 580, 1.25]];
    el.innerHTML = bursts.map(function (b, k) {
      return '<span class="fw-burst fw-c' + (k % 4) + '" style="left:' + b[0] + 'px;top:' + b[1] + 'px;animation-delay:' + b[2] + 's">' +
        new Array(13).join('<i></i>') + '</span>';
    }).join('') + '<span class="fw-ribbons">' + new Array(19).join('<i></i>') + '</span>';
    world.appendChild(el);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return sleep(reduce ? 300 : 2200).then(function () { el.remove(); });
  }
  /**
   * 三座島共用的通關卡片（2026-11-18 家長：統一成木島的版本）：徽章 → 標題 → 一句引言 → 獎勵列表 → 下一站提示 → 太棒了
   * o：{ testid, badge, title, quote, first, chest（神祕寶箱數量）, chestName, ach（成就名）, soon（布林：下一座島還在準備中）, next（說明文字）, ok（按鈕屬性） }
   */
  function islandCard(o) {
    return '<div class="we-card" data-testid="' + o.testid + '"><div class="we-crown"><img src="' + o.badge + '" alt="" aria-hidden="true" width="256" height="256" decoding="async"></div><h2>' + h(o.title) + '</h2>' +
      '<p class="we-q">' + o.quote + '</p>' +
      '<ul class="clear-rewards">' + (o.first
        ? '<li><img src="images/items/mystery_chest.webp" alt="" width="48" height="48"> ' + o.chestName + ' ×' + o.chest + '（不用鑰匙）</li>' + (o.ach ? '<li><span>🏅</span> 成就「' + h(o.ach) + '」</li>' : '')
        : '<li>' + STAR_IMG + ' 能量星星 +' + GAME.GOLD_CLEAR_STARS + '</li>') + '</ul>' +
      (o.soon ? '<p class="we-soon">下一座島還在準備中，敬請期待！</p>' : '') +
      '<p class="muted small">' + o.next + '</p>' +
      '<button type="button" class="btn primary block" ' + o.ok + '>太棒了！</button></div>';
  }
  /** 金島通關：全螢幕慶祝畫面（動畫失敗不影響已存檔的獎勵） */
  function showClear(child, ev) {
    var el = document.createElement('div');
    el.className = 'clear-screen'; el.id = 'clear-screen';
    el.innerHTML = '<div class="confetti" aria-hidden="true">' + new Array(25).join('<i></i>') + '</div>' +
      islandCard({ testid: 'gold-end-card', badge: BADGE_IMG.goldClear1, title: '金島冒險完成！', quote: '「金冠城堡的寶藏找到了，<br>飛行員阿翔在等你呢！」',
        first: ev.clear.first, chest: 1, chestName: '神祕寶箱', ach: ev.clear.island === 'gold' || !ev.clear.island ? '金島通關' : '', soon: !ev.clear.next,
        next: ev.clear.next ? '下次出發會前往「' + h(ev.clear.next) + '」！' : '下次出發會從起點開始新的一輪。', ok: 'data-clear-ok' });
    document.body.appendChild(el);
    toastEl.hidden = true;   // 通關畫面已列出成就，不另外跳提示
    el.querySelector('[data-clear-ok]').onclick = function () {
      el.remove(); render(); announceAchievements(child.id, ['goldClear1']);
      if (store.flightReady(child.id)) setTimeout(function () { if (route().name === 'map') pilotTalk(child); }, reduceMotion ? 100 : 700);   // 阿翔來接孩子去木島
    };   // 通關畫面已列出「金島通關」，劇場不重複演出
  }

  // ---------- 金島 → 木島：專機過場（2026-11-14 家長設計）----------
  // 起飛 → 飛行 → 「抵達木島，降落！」。換島資料在過場開始前就已寫入；這裡只負責演出。圖片：images/flight/fly.webp、land.webp（家長正式圖）。
  var TRIP_ART = 'images/earth/trip/';
  /** 2026-12-20 家長：土島第 100 格阿翔專機（飛去金／木／水／火島、回土島第 0 格）選完島後的全螢幕飛行圖；正式圖 pilot_fly 到貨前先用金島→木島的飛行圖 */
  var PILOT_FLY = TRIP_ART + 'pilot_fly.webp';
  function flightScene(child, fl) {
    return new Promise(function (resolve) {
      var fast = window.__cgpFastEnding ? 0.08 : 1, still = reduceMotion;
      var el = document.createElement('div');
      el.className = 'flight' + (still ? ' still' : ''); el.id = 'flight';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '飛行者前往' + fl.name);
      // 2026-11-15 家長正式圖：飛行中（阿翔駕駛飛行者，金島在左下、木島在右）→ 降落在森林入口
      // 第二次以後（去過木島又回來）可以略過（2026-11-16 家長決定：所有換島過場都一樣）
      var p0 = store.getPlayer(child.id), repeat = !!(p0.islands && p0.islands[fl.island] && (p0.islands[fl.island].laps || p0.islands[fl.island].maxReached || (p0.islandClears || {})[fl.island]));
      // 2026-12-15 五島全通：金島 → 土島用金島小機場＋飛回土島新圖、降落在綠洲餐廳旁；去其他島沿用飛行圖，木島才有降落圖（其他島沒有降落圖就停在飛行圖）
      var art = fl.island === 'earth' ? { start: TRIP_ART + 'gold_airfield.webp', fly: TRIP_ART + 'gold_to_earth_fly.webp', land: TRIP_ART + 'earth_resto_land.webp' }
        : { fly: 'images/flight/fly.webp', land: fl.island === 'wood' ? 'images/flight/land.webp' : '' };
      if (fl.from !== '金島' && fl.island === 'earth') art.start = '';   // 不是從金島起飛：不演金島小機場
      if (fl.way === 'home' || (fl.way === 'pilot' && fl.from === '土島')) art = { fly: PILOT_FLY, land: '' };   // 2026-12-20 土島第 100 格阿翔專機：全螢幕飛行圖（通用）
      el.innerHTML = (art.start ? '<i class="fl-frame fl-start" style="background-image:url(' + art.start + ')"></i>' : '') + '<i class="fl-frame fl-fly" style="background-image:url(' + art.fly + ')"></i>' + (art.land ? '<i class="fl-frame fl-land" style="background-image:url(' + art.land + ')"></i>' : '') +
        '<p class="fl-msg" role="status">✈️ 「飛行者」起飛，前往' + h(fl.name) + '！</p>' +
        (repeat ? '<button type="button" class="we-skip" data-trip-skip>略過 ›</button>' : '');
      var trip = tripSkipper(el);
      document.body.appendChild(el);
      document.body.classList.add('pawn-acting');
      toastEl.hidden = true;
      var kid = charIdOf(child), flyUrl = '';   // 2026-12-27 後座坐著孩子的角色
      var ready = loadWait([art.start, art.fly, art.land].filter(Boolean), { child: child, island: fl.island, videos: window.CGPVideo && CGPVideo.can() ? ['flight'] : [] });
      (async function () {
        await ready;
        if (art.fly === PILOT_FLY && window.CGPVideo) {
          flyUrl = await CGPVideo.seatedStill(PILOT_FLY, kid);
          el.querySelector('.fl-fly').style.backgroundImage = 'url(' + flyUrl + ')';
        }
        render();   // 背後的地圖先換成新島嶼
        if (art.start) {   // 金島小機場：先停一下再起飛
          el.classList.add('start');
          el.querySelector('.fl-msg').textContent = '🛫 金島小機場，準備起飛！';
          await trip.wait((still ? 700 : 1600) * fast);
          el.querySelector('.fl-msg').textContent = '✈️ 起飛，前往' + fl.name + '！';
        }
        // 2026-11-16 家長調整：第一、二段都是飛行圖，鏡頭從左邊的金島慢慢移到右邊的木島；第三段才換成降落圖
        // 2026-12-22 AI 短影片 V4：飛行中這段改播阿翔專機影片（每次搭都播；不能播就照原本的飛行圖）
        var vid = !trip.skipped() && window.CGPVideo && CGPVideo.can() ? CGPVideo.open('flight', { host: el, skip: !repeat, kid: kid, sound: soundOn() }) : null;
        if (vid && repeat) el.querySelector('[data-trip-skip]').addEventListener('click', function () { vid.close(); });
        if (vid && !(await vid.ready)) vid = null;
        el.classList.add('go');
        if (vid) {
          store.markVideoSeen(child.id, 'flight');
          setTimeout(function () { var m = el.querySelector('.fl-msg'); if (m && !el.classList.contains('near')) m.textContent = '☁️ 飛過雲海，' + fl.name + '就在前面…'; }, 3000);
          await vid.playTo(null);
        } else {
          await trip.wait((still ? 900 : 2600) * fast);
          el.querySelector('.fl-msg').textContent = '☁️ 飛過雲海，' + fl.name + '就在前面…';
          await trip.wait((still ? 900 : 2600) * fast);
        }
        el.querySelector('.fl-msg').textContent = ({ wood: '🌳', earth: '🍳', water: '🌊', fire: '🌋', gold: '⚙️' }[fl.island] || '🛬') + ' 到' + fl.name + '了，準備降落！';
        el.classList.add('near');
        if (vid && art.land) { await trip.wait(800); vid.close(); vid = null; }   // 降落圖在影片後面淡入完再收掉影片，畫面才不會跳
        await trip.wait((still ? 700 : 1500) * fast);
        trip.done(); el.classList.add('go', 'near', 'land');
        el.insertAdjacentHTML('beforeend', '<div class="fl-card" data-testid="flight-arrive"><h2>🛬 抵達' + h(fl.name) + '，降落！</h2>' +
          '<p>' + h(child.name) + (fl.way === 'home' ? ' 回到土島第 0 格的前進基地了。<br>再走一次土島吧！' : ' 來到' + h(fl.name) + '的起點了。<br>新的冒險開始囉！') + '</p>' +
          '<button type="button" class="btn primary block" data-fl-ok>開始' + h(fl.name) + '冒險！</button></div>');
        el.querySelector('[data-fl-ok]').onclick = function () { if (vid) vid.close(); el.remove(); if (flyUrl.indexOf('blob:') === 0) URL.revokeObjectURL(flyUrl); document.body.classList.remove('pawn-acting'); render(); resolve(); };
      })();
    });
  }

  /**
   * 2026-12-22 AI 短影片預取（docs/VIDEO_PLAN.md 2-2）：在不打擾孩子的時候先在背景下載，存進圖片快取。
   * V4 專機：金島走到第 90 格以後、金島走完過或其他島通關過（之後在金島可以搭專機）、或五島全通（第 100 格只搭阿翔專機）。
   * V3 火箭：火島第 90 格以後（還沒看過）；F1～F3：土島第 95 格以後（還沒看過），一支一支依序下載。
   */
  function videoPrefetch(childId) {
    if (!window.CGPVideo || !CGPVideo.can()) return;
    setTimeout(function () {
      if (route().name !== 'map' || route().arg !== childId) return;
      var p = store.getPlayer(childId), clr = p.islandClears || {}, want = [];
      if ((p.island === 'gold' && (p.pos >= 90 || p.laps > 0 || Object.keys(clr).length)) || p.allClear) want.push('flight');
      if (p.island === 'fire' && p.pos >= 90 && !store.videoSeen(childId, 'rocket')) want.push('rocket');
      if (p.island === 'earth' && p.pos >= 95) ['fn_open', 'fn_laugh', 'fn_gather'].forEach(function (id) { if (!store.videoSeen(childId, id)) want.push(id); });
      if (want.length) CGPVideo.prefetch(want);
    }, 4000);
  }

  /** 換島過場的「略過」：按下後目前與後面的等待都立刻結束（直接跳到抵達卡片） */
  function tripSkipper(el) {
    var skipped = false, wake = null, btn = el.querySelector('[data-trip-skip]');
    if (btn) btn.addEventListener('click', function () { skipped = true; btn.remove(); el.classList.add('skipped'); if (wake) { var w = wake; wake = null; w(); } });
    return {
      wait: function (ms) { return skipped ? Promise.resolve() : new Promise(function (r) { wake = r; setTimeout(function () { if (wake === r) { wake = null; r(); } }, ms); }); },
      done: function () { if (btn && btn.parentNode) btn.remove(); },
      skipped: function () { return skipped; }
    };
  }
  /**
   * 木島 → 暫時回金島（2026-11-16 家長決定：沿用木島「往水島」的樹洞隧道圖，因為只是暫時回金島；水島做好後改由水島開場）。
   * 隧道後段兩張 → 藍光 →「回到金島」卡片。第二次以後可以略過。換島資料在過場前就已寫入，這裡只負責演出。
   */
  function returnScene(child, travel) {
    return new Promise(function (resolve) {
      var fast = window.__cgpFastEnding ? 0.08 : 1, still = reduceMotion;
      var p0 = store.getPlayer(child.id), repeat = ((p0.islandClears || {}).wood || 0) > 1;
      var el = document.createElement('div');
      el.className = 'wood-end trip-back' + (still ? ' still' : ''); el.id = 'trip-back';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '穿過樹洞隧道，回到' + travel.name);
      el.innerHTML = '<div class="we-slide">' + [WOOD_SLIDES[3], WOOD_SLIDES[4]].map(function (u, i) { return '<i class="we-frame we-f' + (i + 1) + '" style="background-image:url(' + u + ')"></i>'; }).join('') + '<b class="we-glow"></b></div>' +
        '<p class="fl-msg" role="status">🌳 穿過樹洞隧道…</p>' +
        (repeat ? '<button type="button" class="we-skip" data-trip-skip>略過 ›</button>' : '');
      document.body.appendChild(el);
      document.body.classList.add('pawn-acting');
      toastEl.hidden = true;
      var trip = tripSkipper(el), frames = el.querySelectorAll('.we-frame');
      (async function () {
        await loadWait([WOOD_SLIDES[3], WOOD_SLIDES[4]], { child: child, island: 'wood' });
        render();   // 背後的地圖先換成金島
        for (var i = 0; i < frames.length; i++) {
          if (i) frames[i - 1].classList.add('out');
          frames[i].classList.add('on');
          await trip.wait((still ? 900 : 1700) * fast);
        }
        el.querySelector('.fl-msg').textContent = '✨ 前面好亮…';
        el.querySelector('.we-slide').classList.add('glow');
        await trip.wait((still ? 600 : 1300) * fast);
        trip.done(); el.querySelector('.we-slide').classList.add('glow');
        var msg = el.querySelector('.fl-msg'); if (msg) msg.remove();
        el.insertAdjacentHTML('beforeend', '<div class="we-card trip-card" data-testid="trip-back-card"><h2>🌟 回到' + h(travel.name) + '！</h2>' +
          '<p>' + h(child.name) + ' 穿過樹洞隧道，回到' + h(travel.name) + '的起點了。</p>' +
          '<p class="muted small">下一座島還在準備中，先在' + h(travel.name) + '繼續冒險吧！</p>' +
          '<button type="button" class="btn primary block" data-trip-ok>繼續冒險！</button></div>');
        el.querySelector('[data-trip-ok]').onclick = function () { el.remove(); document.body.classList.remove('pawn-acting'); render(); resolve(); };
      })();
    });
  }

  // ---------- 木島結局（2026-11-12 家長設計）：樹洞對話 → 第一人稱溜滑梯（5 張圖）→ 神祕藍光 → 木島冒險完成 ----------
  // 通關獎勵與通關次數在走到第 100 格時就已由 store 寫入（islandClears.wood）；這裡只負責演出，中途離開不會重複或漏發。
  // 不顯示角色（每個孩子的夥伴不同），也不顯示水島的任何畫面（水島開場由水島負責，見 docs/WOOD_TO_WATER_HANDOFF.md）。
  var WOOD_SLIDES = [1, 2, 3, 4, 5].map(function (n) { return 'images/wood/ending/tunnel' + n + '.webp'; });   // 2026-11-13 家長正式圖（810×1080）
  var WOOD_END_LINES = [
    ['me', '咦？樹洞裡怎麼會有海浪聲？'],
    ['elf', '傳說這裡藏著一條通往水島的祕密隧道喔！'],
    ['me', '真的嗎？那我們進去冒險吧！'],
    ['me', '哇啊啊！原來是溜滑梯！']
  ];
  /** 2026-12-22 載入畫面（js/loading.js；docs/LOADING_SCREEN_PLAN.md）：要「等下載完才開始」的地方用這個；超過 0.5 秒才出現「準備中」，最多 10 秒。
   * o：{ child, island, maxMs, videos: ['fn_open'] }。背景預先下載仍用 preloadImages。 */
  function loadWait(list, o) {
    if (window.CGPLoad) return CGPLoad.wait(list, o).catch(function () {});
    return preloadImages(list || [], (o && o.maxMs) || 10000);
  }
  if (window.CGPLoad) CGPLoad.setIslandOf(function (c) { try { return c && c.id && store.getChild(c.id) ? store.getPlayer(c.id).island : ''; } catch (e) { return ''; } });
  function preloadImages(list, ms) {
    return Promise.race([Promise.all(list.map(function (u) {
      return new Promise(function (res) { var im = new Image(); im.onload = im.onerror = function () { res(); }; im.src = u; });
    })), sleep(ms || 4000)]);
  }
  /** 2026-12-15 木島結局開頭（全通後）先問：「打開樹冠的神祕寶箱」去金島，或「溜滑梯去水島」 */
  function woodChoice(child) {
    return new Promise(function (resolve) {
      var el = document.createElement('div');
      el.className = 'pilot-talk wood-choice'; el.id = 'wood-choice';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '要去哪一座島');
      el.innerHTML = '<div class="we-talk pilot-box">' + talkPortrait('images/wood/elf.webp') + '<span class="we-who">森林小精靈</span>' +
        '<p class="we-line">' + h(child.name) + '，樹洞裡傳來海浪聲，樹冠頂上的神祕寶箱也在發光！要走進樹洞去水島，還是爬上樹冠打開寶箱去金島？</p>' +
        '<div class="pilot-acts"><button type="button" class="btn" data-wc="slide">🌊 走進樹洞去水島</button><button type="button" class="btn primary" data-wc="canopy">🎁 爬上樹冠去金島</button></div></div>';
      el.addEventListener('click', function (e) { var t = e.target.closest('[data-wc]'); if (!t) return; el.remove(); resolve(t.getAttribute('data-wc')); });
      document.body.appendChild(el);
    });
  }
  /** 2026-12-15 家長：全通後木島結局「先問、再演」：選水島 → 從樹洞隧道溜滑梯演起；選金島 → 往上走到樹冠、打開寶箱、魔法隧道 */
  async function woodEnding(child, ev) {
    var toWater = GAME.waterOn && GAME.nextIsland && GAME.nextIsland('wood') === 'water';
    var canopy = toWater && store.crossRoutes(child.id).filter(function (x) { return x.way === 'canopy'; })[0];
    if (canopy && (await woodChoice(child)) === 'canopy') {
      await crossGo(child, 'canopy', canopy);
      announceAchievements(child.id);   // 沒有木島完成卡片，木島通關成就照常演出
      return;
    }
    return woodSlideEnding(child, ev, toWater);
  }
  function woodSlideEnding(child, ev, toWater) {
    return new Promise(function (resolve) {
      var fast = window.__cgpFastEnding ? 0.08 : 1;   // 自動測試：縮短時間
      var still = reduceMotion, FRAME = (still ? 900 : 1700) * fast, repeat = ev.clear.count > 1;
      var ready = loadWait(WOOD_SLIDES.concat(['images/wood/region04.webp', 'images/wood/elf.webp']), { child: child, island: 'wood' });
      var el = document.createElement('div');
      el.className = 'wood-end' + (still ? ' still' : ''); el.id = 'wood-ending';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '木島結局');
      el.innerHTML = '<div class="we-scene we-tree" data-we="tree"></div>' +
        '<div class="we-slide" data-we="slide" hidden>' + WOOD_SLIDES.map(function (u, i) { return '<i class="we-frame we-f' + (i + 1) + '" style="background-image:url(' + u + ')"></i>'; }).join('') + '<b class="we-glow"></b></div>' +
        '<div class="we-talk" data-we="talk"><span class="we-port"></span><span class="we-who"></span><p class="we-line"></p><button type="button" class="btn primary we-next" data-we-next>繼續</button></div>' +
        (repeat ? '<button type="button" class="we-skip" data-we-skip>略過 ›</button>' : '');
      document.body.appendChild(el);
      document.body.classList.add('pawn-acting');
      toastEl.hidden = true;
      var skipped = false, stepWait = null;
      function finish() {
        var first = ev.clear.first;
        el.innerHTML = islandCard({ testid: 'wood-end-card', badge: BADGE_IMG.woodClear1, title: '木島冒險完成！', quote: '「神祕的樹洞隧道，<br>究竟會通往什麼地方呢？」',
          first: first, chest: 1, chestName: '神祕寶箱', ach: '木島通關', soon: !toWater,   // 2026-11-28：要直接滑到水島時，不再寫「下一座島還在準備中」
          next: toWater ? '溜滑梯會帶你直接滑到「' + h(ev.clear.next) + '」！' : ev.clear.next ? '下次出發會先回到「' + h(ev.clear.next) + '」繼續冒險。' : '下次出發會從木島起點開始新的一輪。', ok: 'data-we-ok' });
        el.classList.add('done');
        el.querySelector('[data-we-ok]').onclick = async function () {
          var dest = toWater ? store.slideToWater(child.id) : null;   // 2026-11-28：溜完滑梯直接到水島，不再回木島第 100 格
          el.remove(); document.body.classList.remove('pawn-acting');
          if (dest) {
            try { await waterOpening(child, dest, !!store.getPlayer(child.id).water.welcomed); await waterWelcome(child); } catch (err) { /* 演出失敗也已經在水島 */ }
          }
          render(); announceAchievements(child.id, ['woodClear1']); resolve();   // 「木島通關」卡片上已經顯示，劇場不重複演出
        };
      }
      function talk(i, noPortrait) {
        return new Promise(function (res) {
          var L = WOOD_END_LINES[i];
          el.querySelector('.we-who').textContent = L[0] === 'elf' ? '森林小精靈' : child.name;
          el.querySelector('.we-port').innerHTML = noPortrait ? '' : L[0] === 'elf' ? talkPortrait('images/wood/elf.webp') : talkPortrait('images/characters/v2/' + charIdOf(child) + '.webp', true);
          el.querySelector('.we-talk').className = 'we-talk we-' + L[0];
          el.querySelector('.we-line').textContent = L[1];
          stepWait = res;
        });
      }
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-we-skip]')) { skipped = true; if (stepWait) { var r0 = stepWait; stepWait = null; r0(); } return; }
        if (e.target.closest('[data-we-next]') && stepWait) { var r = stepWait; stepWait = null; r(); }
      });
      (async function () {
        for (var i = 0; i < 3 && !skipped; i++) await talk(i);
        if (!skipped) {
          await ready;   // 圖片先載好再開始滑，避免破圖（最多等 4 秒，失敗時用漸層底色）
          el.querySelector('[data-we=tree]').classList.add('enter');   // 鏡頭推進樹洞
          el.querySelector('.we-next').hidden = true;
          await sleep(900 * fast);
          var slide = el.querySelector('[data-we=slide]');
          slide.hidden = false; el.querySelector('[data-we=tree]').hidden = true;
          talk(3, true); stepWait = null;   // 「哇啊啊！原來是溜滑梯！」停在畫面上一下
          var frames = slide.querySelectorAll('.we-frame');
          for (var k = 0; k < frames.length && !skipped; k++) {
            frames[k].classList.add('on');
            if (k) frames[k - 1].classList.add('out');
            if (k === 1) { el.querySelector('.we-talk').hidden = true; el.querySelector('.we-port').innerHTML = ''; }   // 滑梯是第一人稱：收起對話與人物大圖
            await sleep(FRAME);
          }
          if (!skipped) { slide.classList.add('glow'); await sleep((still ? 600 : 1300) * fast); }   // 神祕藍光放大、淡出
        }
        finish();
      })();
    });
  }

  /** 今日小結（結束今日冒險時、或之後在冒險大廳查看） */
  function showSummary(childId, justEnded) {
    var s = store.getDaySummary(childId), child = store.getChild(childId);
    var nameOf = function (k) { var T = /^tool:/.test(k) && GAME.JOB.TOOLS[k.slice(5)] || /^food:/.test(k) && GAME.FOOD[k.slice(5)] || /^dish:/.test(k) && GAME.BIZ.DISHES[k.slice(5)] || k === 'coins' && { icon: '🪙', name: '島嶼幣（元）' }; return T ? T.icon + ' ' + T.name : (BAG_INFO[k] && BAG_INFO[k].name) || (k === 'goldenKey' ? '黃金鑰匙' : k); };   // 2026-12-20 小小職人工具；12-21 採購、做菜、營業收入
    var list = function (o) { return Object.keys(o).map(function (k) { return nameOf(k) + ' ×' + o[k]; }).join('、'); };
    var stars = s.stars.settle + s.stars.gained;
    var rows = [
      ['👣', '今天走了', s.moved > 0 ? s.moved + ' 格（第 ' + s.startPos + ' → ' + s.endPos + ' 格）' : s.moved < 0 ? '往回 ' + (-s.moved) + ' 格' : '還沒移動'],
      ['🎲', '擲骰', s.rolls + ' 次'],
      ['⭐', '得到能量星星', stars + ' 顆' + (s.stars.spent ? '（用掉 ' + s.stars.spent + ' 顆）' : '')]
    ];
    if (s.minigames.length) rows.push(['🎮', '抓住星星', s.minigames.map(function (m) { return '抓到 ' + m.caught + ' 顆'; }).join('、')]);
    var got = list(s.itemsGained), used = list(s.itemsUsed);
    if (got) rows.push(['🎒', '得到的道具', got]);
    if (used) rows.push(['✨', '用掉的道具', used]);
    if (s.specialTasks.length) rows.push(['🔮', '新的特殊任務', s.specialTasks.join('、')]);
    if (s.chests.onMap || s.chests.coming) rows.push(['🎁', '神祕寶箱', s.chests.onMap ? '地圖上還有 ' + s.chests.onMap + ' 個等你去撿' + (s.chests.coming ? '，另外 ' + s.chests.coming + ' 個下次出現' : '') : s.chests.coming + ' 個神祕寶箱下次冒險時會出現在你前方！']);
    confirmEl.innerHTML = '<div class="confirm-box summary-box"><h2>' + (justEnded ? '🏁 今天的冒險結束了！' : '📋 今日小結') + '</h2>' +
      '<p class="muted small">' + h(child.name) + '，今天辛苦了！明天繼續冒險吧～</p>' +
      '<ul class="summary-list">' + rows.map(function (r) { return '<li><span class="sum-ico">' + r[0] + '</span><b>' + r[1] + '</b><span>' + h(r[2]) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="modal-actions"><button type="button" class="btn primary" data-yes>好！</button></div></div>';
    confirmEl.querySelector('[data-yes]').onclick = function () { confirmEl.close(); render(); };
    confirmEl.oncancel = null;
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal(); else confirmEl.setAttribute('open', '');
  }

  /** 寶物磁鐵：列出前後 5 格內的寶箱讓孩子選 */
  function openMagnet(childId) {
    var targets = store.getMagnetTargets(childId), pos = store.getPlayer(childId).pos;
    if (!targets.length) { toast('前後 ' + GAME.MAGNET_RANGE + ' 格內沒有寶箱', 'neg'); return; }
    confirmEl.innerHTML = '<div class="confirm-box magnet-box"><h2>🧲 寶物磁鐵</h2><p class="muted small">選一個前後 ' + GAME.MAGNET_RANGE + ' 格內的寶箱吸過來：</p>' +
      '<div class="magnet-list">' + targets.map(function (t) {
        var d = t.n - pos;
        return '<button type="button" class="magnet-opt" data-type="' + t.type + '" data-id="' + h(t.id) + '">' +
          '<img src="' + (t.type === 'mystery' ? 'images/items/mystery_chest.webp' : 'images/tiles/chest.webp') + '" alt="" width="48" height="48">' +
          '<span><b>第 ' + t.n + ' 格・' + t.name + '</b><small>' + (d > 0 ? '前方 ' + d + ' 格' : '後方 ' + (-d) + ' 格') + '</small></span></button>';
      }).join('') + '</div><div class="modal-actions"><button type="button" class="btn" data-no>取消</button></div></div>';
    confirmEl.querySelectorAll('.magnet-opt').forEach(function (b) {
      b.onclick = function () {
        confirmEl.close();
        try {
          var r = store.useMagnet(childId, b.getAttribute('data-type'), b.getAttribute('data-id'));
          render();
          showReward('寶物磁鐵吸到了！', r, r.type === 'mystery', '🧲 第 ' + r.n + ' 格');
        } catch (err) { toast(err.message, 'neg'); render(); }
      };
    });
    confirmEl.querySelector('[data-no]').onclick = function () { confirmEl.close(); };
    confirmEl.oncancel = null;
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal(); else confirmEl.setAttribute('open', '');
  }


  // ---------- 小遊戲「抓住星星」 ----------
  /**
   * 全螢幕小遊戲：第 1 顆星在正中央，點到才開始 10 秒計時。
   * 前 5 秒：每 0.67 秒出現 1 顆、停留 1.7 秒；後 5 秒加快：每 0.47 秒出現 2 顆、停留 1.3 秒、大小 0.5 倍。
   * 抓的是「銀色星星」；結束後先排出抓到的銀色星星，再每 3 顆合成 1 顆能量星星（無條件進位，最多 GAME.MINIGAME_MAX_STARS 顆）；按「收下」才寫入。
   */
  /** 火山隧道快車（2026-12-03 整合）：開始畫面選一般／王者 → 玩 → 結算發獎（只一次）；中途離開這趟不算、小遊戲留著 */
  function openTunnelGame(childId, subtitle) {
    if (document.getElementById('tunnel-game') || !window.CGPTunnel) return;
    document.body.classList.add('mg-open');
    window.CGPTunnel.chooseMode(subtitle, !!(store.getPendingMinigame(childId) || {}).bonus).then(function (mode) {
      if (!mode) { document.body.classList.remove('mg-open'); toast('火山隧道快車留著，等一下再玩'); render(); return null; }
      return window.CGPTunnel.open({ mode: mode, sound: soundOn() }).then(function (res) {
        document.body.classList.remove('mg-open');
        if (res.result === 'quit' || res.result === 'error') { toast('火山隧道快車留著，等一下再玩'); render(); return; }
        try {
          var r = store.finishTunnel(childId, res);
          toast('🚙 ' + (r.result === 'rescue' ? '救援抵達' : '冒險成功') + '！得到 ⭐' + r.stars + ' 能量星星' + (r.chest ? '、' + (r.chestKind === 'chest' ? '一般寶箱' : '神祕寶箱') + ' ×1（在背包）' : ''), 'pos');
        } catch (err) { toast(err.message, 'neg'); }
        render(); announceAchievements(childId);
      });
    });
  }

  /**
   * 金島小遊戲（2026-12-19 家長，比照火山隧道快車）：礦車轉軌道 rail、分類寶石 gem。
   * 開始畫面選一般挑戰版／王者挑戰版 → 玩 → 結算（只一次）；中途按 ✕ 離開這次不算、小遊戲留著。王者挑戰寶石碎光照已過關數結算。
   */
  function openGoldGame(childId, subtitle, game) {
    var M = game === 'rail' ? window.CGPRail : window.CGPGem;
    if (!M || document.getElementById('gold-choose') || document.getElementById(game === 'rail' ? 'railgame' : 'gemsort')) return;
    var G = GAME.GOLD_GAMES[game], child = store.getChild(childId), npc = game === 'rail' ? '齒輪叔叔' : '大石叔叔';
    preloadImages(M.assets(), 20000);
    document.body.classList.add('mg-open');
    var el = document.createElement('div');
    el.id = 'gold-choose'; el.className = 'railgame'; el.setAttribute('data-testid', 'gold-choose');
    el.innerHTML = '<div class="rg-card rg-menu"><h3>' + (game === 'rail' ? '🚃 ' : '💎 ') + G.name + '</h3>' + (subtitle ? '<p class="rg-note">' + h(subtitle) + '</p>' : '') +
      '<p>' + (game === 'rail' ? '點轉轍器換方向，把每台礦車送到同顏色的車站！' : '把輸送帶上的寶石分進對的礦車！') + '</p><div class="rg-acts">' +
      '<button type="button" class="btn primary" data-mode="challenge" data-testid="gold-mode-challenge">一般挑戰版<small>3 關・最多 ⭐6，全過有一般寶箱</small></button>' +
      '<button type="button" class="btn" data-mode="king" data-testid="gold-mode-king">👑 王者挑戰版<small>速度變快・5 顆寶石生命・最多 ⭐8，全過有神祕寶箱</small></button>' +
      '<button type="button" class="btn" data-mode="" data-testid="gold-mode-later">等一下再玩</button></div><p class="rg-note">' + (((store.getPendingMinigame(childId) || {}).bonus) ? '額外一局，不占今天的 1 次小遊戲' : '兩種都算今天的 1 次小遊戲') + '</p></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]'); if (!b) return;
      var mode = b.getAttribute('data-mode'); el.remove();
      if (!mode) { document.body.classList.remove('mg-open'); toast(G.name + '留著，等一下再玩'); render(); return; }
      M.play({ mode: mode, sound: soundOn(), reduceMotion: reduceMotion, name: child ? child.name : '', npc: npc }).then(function (res) {
        document.body.classList.remove('mg-open');
        if (!res.done && !res.out) { toast(G.name + '留著，等一下再玩'); render(); return; }
        try {
          var r = store.finishGoldGame(childId, game, { mode: res.mode, levels: res.levels });
          toast((game === 'rail' ? '🚃 ' : '💎 ') + G.name + (r.mode === 'king' ? '（王者）' : '') + '：過了 ' + r.levels + ' 關，得到 ⭐' + r.stars + ' 能量星星' + (r.chest ? '、' + (r.chestKind === 'chest' ? '一般寶箱' : '神祕寶箱') + ' ×1（在背包）' : ''), 'pos');
        } catch (err) { toast(err.message, 'neg'); }
        render(); announceAchievements(childId);
      });
    });
  }

  /**
   * 2026-12-19 家長：土島小遊戲格「飛行學院」（完成訓練三後開放；js/flight/game.js 的一般挑戰版／王者挑戰版，開始畫面自己選）。
   * 中途離開＝留著等一下再玩；手機不支援 3D 打不開：今天改玩抓住星星。
   */
  var flightBusy = false;
  function openFlightGame(childId, subtitle) {
    if (flightBusy || document.getElementById('flight-game')) return;
    flightBusy = true;
    if (window.__cgpFlightFake) {   // 自動測試用：不開 3D，直接回傳成績
      Promise.resolve(window.__cgpFlightFake).then(done);
      return;
    }
    import(new URL('js/flight/game.js', document.baseURI).href).then(function (m) {
      return m.open({ modes: ['challenge', 'king'], sound: soundOn() });
    }).then(done, function () { done({ outcome: 'error' }); });
    function done(res) {
      flightBusy = false;
      if (!res || res.outcome === 'exited') { toast('飛行學院留著，等一下再玩'); render(); return; }
      if (res.outcome === 'error') {
        store.flightGameFallback(childId);
        toast('這台手機打不開飛行學院，今天改玩抓住星星！');
        render(); openMinigame(childId, subtitle); return;
      }
      try {
        var r = store.finishFlightGame(childId, { mode: res.mode, passed: res.passed, chest: res.chest });
        toast('🛩️ 飛行學院' + (r.mode === 'king' ? '（王者）' : '') + '：穿過 ' + r.passed + ' 個金環，得到 ⭐' + r.stars + ' 能量星星' + (r.chest ? '、' + (r.chestKind === 'chest' ? '一般寶箱' : '神祕寶箱') + ' ×1（在背包）' : ''), 'pos');
      } catch (err) { toast(err.message, 'neg'); }
      render(); announceAchievements(childId);
    }
  }
  /** 2026-12-19 土島小遊戲「萊莫的快手補貨」（第 65 格完成後開放；js/market.js part 'quick'）：先選一般／王者，或等一下再玩 */
  /** 土島小遊戲：萊莫的快手補貨（js/market.js）、小莉的忙碌午餐（js/resto.js）；先選一般挑戰／王者挑戰 */
  var EARTH_QUICK = {
    market: { icon: '🛒', say: '客人一位接一位來！照客人的單子，到貨架把東西拿進籃子。', king: '拿對', assets: function () { return MARKET.assets(); },
      play: function (child, mode) { return MARKET.play(child, { part: 'quick', mode: mode, exit: true, seconds: window.__cgpQuickSec }).then(function (r) { return r && r.done ? r.quick : null; }); } },
    resto: { icon: '🍽️', say: '中午客人好多！看點餐卡，把蔬菜湯、湯匙、餐巾送到客人面前。', king: '送對', assets: function () { return RESTO.jobAssets(); },
      play: function (child, mode) { return RESTO.play(child, { lunch: mode, exit: true, seconds: window.__cgpQuickSec, deco: store.getPlayer(child.id).restoDeco.on }).then(function (r) { return r && r.done ? r.lunch : null; }); } }
  };
  function openMarketGame(childId, subtitle, game) {
    if (document.getElementById('gold-choose') || document.getElementById('market') || document.getElementById('resto')) return;
    game = game || 'market';
    var G = GAME.EARTH_GAMES[game], Q = EARTH_QUICK[game], child = store.getChild(childId);
    preloadImages(Q.assets(), 20000);
    document.body.classList.add('mg-open');
    var el = document.createElement('div');
    el.id = 'gold-choose'; el.className = 'railgame'; el.setAttribute('data-testid', 'earth-choose');
    el.innerHTML = '<div class="rg-card rg-menu"><h3>' + Q.icon + ' ' + G.name + '</h3>' + (subtitle ? '<p class="rg-note">' + h(subtitle) + '</p>' : '') +
      '<p>' + Q.say + '</p><div class="rg-acts">' +
      '<button type="button" class="btn primary" data-mode="challenge" data-testid="earth-mode-challenge">一般挑戰版<small>3 關・不限時・最多 ⭐6，全過有一般寶箱</small></button>' +
      '<button type="button" class="btn" data-mode="king" data-testid="earth-mode-king">👑 王者挑戰版<small>2 分鐘・' + Q.king + '越多星星越多・最多 ⭐8，12 樣以上有神祕寶箱</small></button>' +
      '<button type="button" class="btn" data-mode="" data-testid="earth-mode-later">等一下再玩</button></div><p class="rg-note">' + (((store.getPendingMinigame(childId) || {}).bonus) ? '額外一局，不占今天的 1 次小遊戲' : '兩種都算今天的 1 次小遊戲') + '</p></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]'); if (!b) return;
      var mode = b.getAttribute('data-mode'); el.remove();
      if (!mode) { document.body.classList.remove('mg-open'); toast(G.name + '留著，等一下再玩'); render(); return; }
      Q.play(child, mode).then(function (res) {
        document.body.classList.remove('mg-open');
        if (!res) { toast(G.name + '留著，等一下再玩'); render(); return; }
        try {
          var r = store.finishEarthGame(childId, game, res);
          toast(Q.icon + ' ' + G.name + (r.mode === 'king' ? '（王者）：' + Q.king + ' ' + r.got + ' 樣' : '：過了 ' + r.levels + ' 關') + '，得到 ⭐' + r.stars + ' 能量星星' + (r.chest ? '、' + (r.chestKind === 'chest' ? '一般寶箱' : '神祕寶箱') + ' ×1（在背包）' : ''), 'pos');
        } catch (err) { toast(err.message, 'neg'); }
        render(); announceAchievements(childId);
      });
    });
  }
  /** 2026-12-19 木島小遊戲：啄木鳥幫樹抓蟲（js/woodpecker.js）、森林合唱團（js/chorus.js），完成第 20、50 格後和落葉找松果平分；先選一般／王者，或等一下再玩 */
  var WOOD_QUICK = {
    woodpecker: { icon: '🐦', M: function () { return window.CGPWood; }, el: 'woodpecker', say: '蟲在咬大樹！蟲探出頭的時候點牠，啄木鳥就會飛過去啄掉。',
      king: function (K) { return '1 分鐘・啄錯休息 2 秒・抓越多星星越多・最多 ⭐8，' + K[0][0] + ' 隻以上有神祕寶箱'; }, got: function (r) { return r.got; }, unit: function (n) { return '抓到 ' + n + ' 隻蟲'; } },
    chorus: { icon: '🎶', M: function () { return window.CGPChorus; }, el: 'chorus', say: '森林合唱團在排練！仔細聽大家唱歌的順序，再照順序點回去。',
      king: function (K) { return '一直加長、越唱越快・點錯 3 次結束・最多 ⭐8，記住 ' + K[0][0] + ' 個音以上有神祕寶箱'; }, got: function (r) { return r.best; }, unit: function (n) { return '最長記住 ' + n + ' 個音'; } },
    treehouse: { icon: '🏠', M: function () { return window.CGPTreehouse; }, el: 'treehouse', say: '幫森林的朋友蓋樹屋！照角落的設計圖把木頭疊上平台，蓋得越像越好。',
      challenge: '3 關・每關 3 分鐘・照像不像給星星・最多 ⭐9，3 關都 80% 以上有一般寶箱',   // 2026-12-20 家長
      king: function (K) { return '最難的設計圖（16 塊）・2 分鐘照著蓋・最多 ⭐8，和設計圖 ' + K[0][0] + '% 以上像有神祕寶箱'; }, got: function (r) { return r.best; }, unit: function (n) { return '和設計圖有 ' + n + '% 像'; } }
  };
  function openWoodGame(childId, subtitle, game) {
    var Q = WOOD_QUICK[game], M = Q && Q.M();
    if (!M || document.getElementById('gold-choose') || document.getElementById(Q.el)) return;
    var G = GAME.WOOD_GAMES[game], child = store.getChild(childId);
    preloadImages(M.assets(), 20000);
    document.body.classList.add('mg-open');
    var el = document.createElement('div');
    el.id = 'gold-choose'; el.className = 'railgame'; el.setAttribute('data-testid', 'wood-choose');
    el.innerHTML = '<div class="rg-card rg-menu"><h3>' + Q.icon + ' ' + G.name + '</h3>' + (subtitle ? '<p class="rg-note">' + h(subtitle) + '</p>' : '') +
      '<p>' + Q.say + '</p><div class="rg-acts">' +
      '<button type="button" class="btn primary" data-mode="challenge" data-testid="wood-mode-challenge">一般挑戰版<small>' + (Q.challenge || '3 關・不限時・最多 ⭐6，全過有一般寶箱') + '</small></button>' +
      '<button type="button" class="btn" data-mode="king" data-testid="wood-mode-king">👑 王者挑戰版<small>' + Q.king(G.king) + '</small></button>' +
      '<button type="button" class="btn" data-mode="" data-testid="wood-mode-later">等一下再玩</button></div><p class="rg-note">' + (((store.getPendingMinigame(childId) || {}).bonus) ? '額外一局，不占今天的 1 次小遊戲' : '兩種都算今天的 1 次小遊戲') + '</p></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]'); if (!b) return;
      var mode = b.getAttribute('data-mode'); el.remove();
      if (!mode) { document.body.classList.remove('mg-open'); toast(G.name + '留著，等一下再玩'); render(); return; }
      M.play({ mode: mode, sound: soundOn(), reduceMotion: reduceMotion, name: child ? child.name : '', npc: '森林小精靈', seconds: window.__cgpQuickSec, levelSeconds: window.__cgpThLevelSec }).then(function (res) {
        document.body.classList.remove('mg-open');
        if (res.error) toast(res.error, 'neg');
        if (!res.done) { toast(G.name + '留著，等一下再玩'); render(); return; }
        try {
          var r = store.finishWoodGame(childId, game, { mode: res.mode, levels: res.levels, got: Q.got(res), scores: res.scores });
          toast(Q.icon + ' ' + G.name + (r.mode === 'king' ? '（王者）：' + Q.unit(r.got) : game === 'treehouse' ? '：蓋了 ' + r.levels + ' 關' : '：過了 ' + r.levels + ' 關') + '，得到 ⭐' + r.stars + ' 能量星星' + (r.chest ? '、' + (r.chestKind === 'chest' ? '一般寶箱' : '神祕寶箱') + ' ×1（在背包）' : ''), 'pos');
        } catch (err) { toast(err.message, 'neg'); }
        render(); announceAchievements(childId);
      });
    });
  }
  function openMinigame(childId, subtitle, opts) {
    var practice = !!(opts && opts.practice);   // 試玩模式：不寫入存檔、不給星星、不算每日次數
    if (document.getElementById('mg')) return;
    if (!practice && !store.getPendingMinigame(childId)) return;
    if (practice ? opts.leaf : store.getPendingMinigame(childId).game === 'leaf') { openLeafMinigame(childId, subtitle, opts); return; }   // 木島：落葉找松果
    if (practice ? opts.lava : store.getPendingMinigame(childId).game === 'lava') { LAVA.open(childId, subtitle, opts); return; }   // 火島：熔岩跳跳路（2026-11-22）
    if (!practice && store.getPendingMinigame(childId).game === 'tunnel') { openTunnelGame(childId, subtitle); return; }   // 火島：火山隧道快車（2026-12-03）
    if (!practice && store.getPendingMinigame(childId).game === 'flight') { openFlightGame(childId, subtitle); return; }   // 土島：飛行學院（2026-12-19）
    if (!practice && store.getPendingMinigame(childId).game === 'market') { openMarketGame(childId, subtitle); return; }   // 土島：萊莫的快手補貨（2026-12-19）
    if (!practice && store.getPendingMinigame(childId).game === 'resto') { openMarketGame(childId, subtitle, 'resto'); return; }   // 土島：小莉的忙碌午餐（2026-12-19）
    if (!practice && GAME.WOOD_GAMES[store.getPendingMinigame(childId).game]) { openWoodGame(childId, subtitle, store.getPendingMinigame(childId).game); return; }   // 木島：啄木鳥幫樹抓蟲（2026-12-19）
    if (!practice && GAME.GOLD_GAMES[store.getPendingMinigame(childId).game]) { openGoldGame(childId, subtitle, store.getPendingMinigame(childId).game); return; }   // 金島：礦車轉軌道、分類寶石（2026-12-19）
    if (practice ? opts.fish : store.getPendingMinigame(childId).game === 'fish') { document.body.classList.remove('mg-open'); openFishMinigame(childId, subtitle, opts); return; }   // 水島：珊瑚灣撈魚趣
    var MAX = GAME.MINIGAME_MAX_STARS, SEC = GAME.MINIGAME_SECONDS;
    // 2026-11-08 家長調整（孩子反映星星消失太快）：每顆多停留 0.5 秒、出現數量 1.5 倍（間隔縮為 2/3）
    var PHASES = [{ until: 5000, gap: 667, life: 1700, count: 1, small: false },   // 前 5 秒
      { until: SEC * 1000, gap: 467, life: 1300, count: 2, small: true }];           // 後 5 秒：加快、一次 2 顆、縮小
    var el = document.createElement('div');
    el.className = 'mg' + (practice ? ' practice' : ''); el.id = 'mg';
    el.innerHTML = '<div class="mg-top"><span class="mg-count"><img class="mg-ico mg-silver-ico" src="images/minigame/star.webp" alt="銀色星星" width="256" height="256"> <b id="mg-count">0</b></span>' +
      '<span class="mg-time"><i id="mg-bar"></i></span><b class="mg-sec" id="mg-sec">' + SEC + '</b></div>' +
      '<div class="mg-field" id="mg-field"></div>' +
      '<div class="mg-tip" id="mg-tip"><b>⭐ 抓住星星！</b>' + (subtitle ? '<small>' + h(subtitle) + '</small>' : '') +
      '<span>點正中央的星星開始，' + SEC + ' 秒內盡量多抓！</span>' +
      (practice ? '<small class="mg-practice">🧪 試玩模式：不會得到星星，也不算今天的次數</small>' : '') +
      '<button type="button" class="btn link mg-later" data-mg="later">' + (practice ? '離開試玩' : '稍後再玩') + '</button></div>';
    document.body.appendChild(el);
    document.body.classList.add('mg-open');
    var field = el.querySelector('#mg-field'), countEl = el.querySelector('#mg-count');
    var caught = 0, timers = [], started = false, ended = false, last = null;
    function addStar(x, y, first, life, small) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mg-star' + (first ? ' first' : '') + (small ? ' small' : ''); b.setAttribute('aria-label', '星星');
      b.style.left = x + '%'; b.style.top = y + '%';
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (b.classList.contains('got') || ended) return;
        b.classList.add('got'); caught++; countEl.textContent = caught;
        setTimeout(function () { b.remove(); }, 260);
        if (first) start();
      });
      field.appendChild(b);
      if (!first) timers.push(setTimeout(function () { if (!b.classList.contains('got')) { b.classList.add('miss'); setTimeout(function () { b.remove(); }, 250); } }, life));
    }
    function randomSpot() {
      var x, y, tries = 0;
      do { x = 14 + Math.random() * 72; y = 14 + Math.random() * 58; tries++; }
      while (last && Math.hypot(x - last[0], y - last[1]) < 22 && tries < 20);
      last = [x, y];
      return last;
    }
    function start() {
      started = true;
      el.querySelector('#mg-tip').hidden = true;
      var t0 = performance.now(), bar = el.querySelector('#mg-bar'), sec = el.querySelector('#mg-sec');
      var tick = setInterval(function () {
        var left = Math.max(0, SEC * 1000 - (performance.now() - t0));
        bar.style.width = (left / (SEC * 10)) + '%'; sec.textContent = Math.ceil(left / 1000);
        if (left <= 0) { clearInterval(tick); finish(); }
      }, 100);
      timers.push(tick);
      // 依階段持續出現星星，直到時間結束（數量不限）
      (function spawn() {
        if (ended) return;
        var t = performance.now() - t0;
        var ph = PHASES[0].until > t ? PHASES[0] : PHASES[1];
        if (t >= SEC * 1000 - 300) return;
        for (var k = 0; k < ph.count; k++) { var p = randomSpot(); addStar(p[0], p[1], false, ph.life, ph.small); }
        timers.push(setTimeout(spawn, ph.gap));
      })();
    }
    function finish() {
      ended = true;
      timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
      field.innerHTML = '';
      var gain = GAME.minigameStars(caught), rate = GAME.MINIGAME_RATE;
      var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var SILVER = '<img class="mg-silver" src="images/minigame/star.webp" alt="" aria-hidden="true" width="256" height="256" draggable="false">';
      // 第 1 個視窗：抓到幾顆銀色星星（一顆顆排出來）
      var res = document.createElement('div');
      res.className = 'mg-result mg-step1';
      res.innerHTML = '<b>' + (caught >= 20 ? '🎉 太厲害了！' : caught >= 10 ? '👏 好厲害！' : '✨ 完成！') + '</b>' +
        '<p>抓到 <strong>' + caught + '</strong> 顆銀色星星</p>' +
        '<div class="mg-silver-grid" aria-hidden="true">' + new Array(caught + 1).join(SILVER) + '</div>' +
        '<button type="button" class="btn primary" data-mg="merge">' + (caught ? '✨ 合成能量星星' : '知道了') + '</button>';
      el.appendChild(res);
      res.querySelectorAll('.mg-silver').forEach(function (img, k) { img.style.animationDelay = (still ? 0 : Math.min(k * 0.06, 1.6)) + 's'; });
      res.querySelector('[data-mg=merge]').onclick = function () { res.remove(); showMerge(); };
      // 第 2 個視窗：每 3 顆銀色星星聚在一起，合成 1 顆能量星星（實際得到的數量）
      function showMerge() {
        var m = document.createElement('div');
        m.className = 'mg-result mg-step2';
        var groups = [];
        for (var g = 0; g < gain; g++) groups.push(Math.min(rate, Math.max(1, caught - g * rate)));   // 最後一組不滿 3 顆也算 1 顆
        m.innerHTML = '<b>⭐ 合成能量星星</b>' +
          '<p class="mg-rate">每 ' + rate + ' 顆銀色星星合成 1 顆能量星星（不滿 ' + rate + ' 顆也算 1 顆）</p>' +
          '<div class="mg-merge" aria-hidden="true">' + groups.map(function (n, k) {
            var d = still ? 0 : k * 0.35;
            return '<span class="mg-group" style="--d:' + d + 's">' + new Array(n + 1).join(SILVER.replace('mg-silver', 'mg-silver mg-fly')) +
              '<span class="mg-energy">' + STAR_IMG + '</span></span>';
          }).join('') + '</div>' +
          (practice ? '<p class="mg-gain">' + STAR_IMG + ' ' + gain + ' 能量星星</p><p class="mg-practice-note">🧪 試玩模式，不會真的得到星星</p>' +
            '<div class="mg-acts"><button type="button" class="btn" data-mg="exit">離開</button><button type="button" class="btn primary" data-mg="again">再玩一次</button></div>'
            : '<p class="mg-gain">' + STAR_IMG + ' +' + gain + ' 能量星星</p>' + (Math.ceil(caught / rate) > MAX ? '<p class="mg-cap">（每局最多 ' + MAX + ' 顆能量星星）</p>' : '') +
              '<button type="button" class="btn primary" data-mg="claim">收下</button>');
        el.appendChild(m);
        if (practice) {
          m.querySelector('[data-mg=again]').onclick = function () { cleanup(); openMinigame(null, null, opts); };
          m.querySelector('[data-mg=exit]').onclick = close;
          return;
        }
        m.querySelector('[data-mg=claim]').onclick = function () {
          try {
            var r = store.finishMinigame(childId, caught);
            toast('⭐ 小遊戲得到 ' + r.stars + ' 顆能量星星！', 'pos');
          } catch (err) { toast(err.message, 'neg'); }
          close();
        };
      }
    }
    function cleanup() {
      timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
      el.remove(); document.body.classList.remove('mg-open');
    }
    function close() {
      cleanup();
      if (practice) { location.replace('#home'); render(); } else render();
    }
    el.querySelector('[data-mg=later]').onclick = function () {
      if (started) return;
      if (!practice) toast('小遊戲留著，等一下再玩');
      close();
    };
    addStar(50, 44, true, 0, false);
  }

  // 水島小遊戲「珊瑚灣撈魚趣」在 js/water.js

  // ---------- 木島小遊戲「落葉找松果」（記憶遊戲，2026-11-08 家長決定） ----------
  /**
   * 全螢幕：25 堆落葉（5×5）。每回合先亮出松果幾秒讓孩子記住位置，落葉蓋回去後翻找。
   * o.rounds：[{ pine, show }]；o.misses：每回合可翻錯幾次（0＝不限，劇情版不會失敗）
   * @returns Promise：{ found, el }（找到的松果總數、遊戲畫面，呼叫端負責結果視窗與關閉）；按「稍後再玩」回傳 null
   */
  function leafGame(o) {
    return new Promise(function (resolve) {
      var N = GAME.LEAF_GAME.piles, rounds = o.rounds, multi = rounds.length > 1;
      var el = document.createElement('div');
      el.className = 'mg leaf-mg'; el.id = 'mg';
      el.innerHTML = '<div class="mg-top"><span class="mg-count" aria-label="找到的松果"><img class="leaf-ico" src="images/wood/leaf_pinecone.webp" alt="" width="256" height="256"> <b id="leaf-found">0</b></span>' +
        '<b class="leaf-round" id="leaf-round"></b><span class="leaf-miss" id="leaf-miss" aria-label="還可以翻錯的次數"></span></div>' +
        '<div class="leaf-field"><p class="leaf-msg" id="leaf-msg" role="status"></p><div class="leaf-grid" id="leaf-grid"></div></div>' +
        '<div class="mg-tip leaf-tip" id="mg-tip"><b class="leaf-title"><img class="leaf-ico" src="images/wood/leaf_pinecone.webp" alt="" width="256" height="256"> ' + h(o.title) + '</b>' + (o.subtitle ? '<small>' + h(o.subtitle) + '</small>' : '') +
        '<span>' + h(o.desc) + '</span>' +
        (o.practice ? '<small class="mg-practice">🧪 試玩模式：不會得到星星，也不算今天的次數</small>' : '') +
        '<button type="button" class="btn primary leaf-start" data-leaf="start">開始！</button>' +
        (o.later ? '<button type="button" class="btn link mg-later" data-mg="later">' + (o.practice ? '離開試玩' : '稍後再玩') + '</button>' : '') + '</div>';
      document.body.appendChild(el);
      document.body.classList.add('mg-open');
      var grid = el.querySelector('#leaf-grid'), msg = el.querySelector('#leaf-msg'), foundEl = el.querySelector('#leaf-found');
      var total = 0, squirrelsHit = 0, r = 0, timers = [];   // squirrelsHit：這局翻到幾隻松鼠（成就用）
      function later(fn, ms) { timers.push(setTimeout(fn, reduceMotion ? Math.min(ms, 300) : ms)); }
      el._stop = function () { timers.forEach(clearTimeout); timers.forEach(clearInterval); };
      function showMiss(left) {
        el.querySelector('#leaf-miss').innerHTML = o.misses ? new Array(left + 1).join('<i class="leaf-heart">🍃</i>') + new Array(o.misses - left + 1).join('<i class="leaf-heart off">🍃</i>') : '';
      }
      function round() {
        var R = rounds[r], found = 0, miss = 0, locked = true, pines = {}, squirrels = {}, D = GAME.LEAF_GAME.decoys;
        var idx = []; for (var i = 0; i < N; i++) idx.push(i);
        for (var k = 0; k < R.pine + D; k++) {   // 洗牌取前幾格：先放松果，再放干擾的松鼠
          var j = k + Math.floor(Math.random() * (N - k)); var t = idx[k]; idx[k] = idx[j]; idx[j] = t;
          if (k < R.pine) pines[idx[k]] = true; else squirrels[idx[k]] = true;
        }
        el.querySelector('#leaf-round').textContent = multi ? '第 ' + (r + 1) + ' / ' + rounds.length + ' 回合' : '找出 ' + R.pine + ' 顆松果';
        showMiss(o.misses);
        grid.className = 'leaf-grid peek';
        grid.innerHTML = '';
        for (var n = 0; n < N; n++) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'leaf-pile' + (pines[n] ? ' pine' : squirrels[n] ? ' squirrel' : ''); b.setAttribute('aria-label', '落葉堆');
          if (pines[n]) b.setAttribute('data-pine', '1');
          if (squirrels[n]) b.setAttribute('data-squirrel', '1');
          // 2026-11-08 正式圖（家長 Gemini 圖，去除外框相連白底）：落葉堆蓋著，底下是松果／松鼠／空地
          var under = pines[n] ? 'leaf_pinecone' : squirrels[n] ? 'leaf_squirrel' : 'leaf_empty';
          b.innerHTML = '<span class="leaf-under" aria-hidden="true"><img src="images/wood/' + under + '.webp" alt="" width="256" height="256" draggable="false"></span>' +
            '<span class="leaf-cover" aria-hidden="true"><img src="images/wood/leaf_pile.webp" alt="" width="256" height="256" draggable="false"></span>';
          b.addEventListener('pointerdown', tap);
          b.addEventListener('click', tap);   // 2026-11-13 保險：有些手機瀏覽器收不到 pointerdown 時，改由 click 翻開（已翻開的不會重複計算）
          grid.appendChild(b);
        }
        // 先亮出松果，倒數結束後落葉蓋回去
        var left = Math.ceil(R.show / 1000);
        msg.textContent = '👀 記住松果的位置！' + left;
        var cd = setInterval(function () { left--; if (left > 0) msg.textContent = '👀 記住松果的位置！' + left; }, 1000);
        timers.push(cd);
        later(function () {
          clearInterval(cd);
          grid.className = 'leaf-grid';
          msg.textContent = '🍂 翻開落葉，\n找出 ' + R.pine + ' 顆松果！';
          locked = false;
        }, R.show);
        function tap(e) {
          e.preventDefault();
          var b = e.currentTarget;
          if (locked || b.classList.contains('open')) return;
          b.classList.add('open');
          if (b.hasAttribute('data-pine')) {
            found++; total++; foundEl.textContent = total;
            if (found >= R.pine) end(true);
          } else {
            if (b.hasAttribute('data-squirrel')) { squirrelsHit++; b.classList.add('caught'); msg.textContent = '🐿️ 松鼠在吃松果，\n不是這裡！'; }   // 干擾物：算翻錯 1 次
            else b.classList.add('empty');
            if (o.misses) { miss++; showMiss(o.misses - miss); if (miss >= o.misses) end(false); }
          }
        }
        function end(all) {
          locked = true;
          grid.querySelectorAll('.leaf-pile.pine:not(.open)').forEach(function (b) { b.classList.add('open', 'missed'); });   // 沒找到的松果亮出來
          msg.textContent = all ? '🎉 全部找到了！' : '🍃 翻錯 ' + o.misses + ' 次了，\n找到 ' + found + ' 顆';
          later(function () {
            r++;
            if (r < rounds.length) round();
            else { el._stop(); resolve({ found: total, squirrels: squirrelsHit, el: el }); }
          }, 1300);
        }
      }
      el.querySelector('[data-leaf=start]').onclick = function () { el.querySelector('#mg-tip').hidden = true; round(); };
      var lt = el.querySelector('[data-mg=later]');
      if (lt) lt.onclick = function () { el._stop(); el.remove(); document.body.classList.remove('mg-open'); resolve(null); };
    });
  }
  /** 木島小遊戲格：落葉找松果（計分版 3 回合；每 2 顆松果換 1 顆能量星星、最多 8 顆（2026-11-25 起），按「收下」才寫入） */
  async function openLeafMinigame(childId, subtitle, opts) {
    var practice = !!(opts && opts.practice), LG = GAME.LEAF_GAME;
    var res = await leafGame({ rounds: LG.rounds, misses: LG.misses, title: '落葉找松果', subtitle: subtitle, practice: practice, later: true,
      desc: '先記住松果藏在哪幾堆落葉下，落葉蓋回去後把它們翻出來！共 ' + LG.rounds.length + ' 回合，每回合翻錯 ' + LG.misses + ' 次就進下一回合。' });
    if (!res) {
      if (!practice) toast('小遊戲留著，等一下再玩');
      if (practice) location.replace('#home');
      render(); return;
    }
    var el = res.el, found = res.found, gain = GAME.leafStars(found);
    function close() { el.remove(); document.body.classList.remove('mg-open'); if (practice) location.replace('#home'); render(); }
    // 2026-11-08 家長調整：結算比照「抓住星星」分兩個視窗——先排出找到的松果，再每 2 顆松果合成 1 顆能量星星
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches, rate = LG.rate;
    var PINE = '<img class="leaf-pine" src="images/wood/leaf_pinecone.webp" alt="" aria-hidden="true" width="256" height="256" draggable="false">';
    // 第 1 個視窗：找到幾顆松果（一顆顆排出來）
    var s1 = document.createElement('div');
    s1.className = 'mg-result leaf-result leaf-step1';
    s1.innerHTML = '<b>' + (found >= GAME.LEAF_MAX_FOUND ? '🎉 全部找到了！' : found >= 10 ? '👏 記憶力好棒！' : '✨ 完成！') + '</b>' +
      '<p>找到 <strong>' + found + '</strong> / ' + GAME.LEAF_MAX_FOUND + ' 顆松果</p>' +
      '<div class="mg-silver-grid leaf-pine-grid" aria-hidden="true">' + new Array(found + 1).join(PINE) + '</div>' +
      '<button type="button" class="btn primary" data-mg="merge">' + (found ? '✨ 換成能量星星' : '知道了') + '</button>';
    el.appendChild(s1);
    s1.querySelectorAll('.leaf-pine').forEach(function (img, k) { img.style.animationDelay = (still ? 0 : Math.min(k * 0.06, 1.6)) + 's'; });
    await new Promise(function (resolve) { s1.querySelector('[data-mg=merge]').onclick = resolve; });
    s1.remove();
    // 第 2 個視窗：每 rate 顆松果聚在一起換 1 顆能量星星（2026-11-25 起 rate＝2）（實際得到的數量）
    var groups = [];
    for (var g = 0; g < gain; g++) groups.push(Math.min(rate, Math.max(1, found - g * rate)));   // 最後一組不滿 2 顆也算 1 顆
    var m = document.createElement('div');
    m.className = 'mg-result leaf-result mg-step2';
    m.innerHTML = '<b>⭐ 換成能量星星</b>' +
      '<p class="mg-rate">' + (rate === 1 ? '每顆松果換 1 顆能量星星' : '每 ' + rate + ' 顆松果換 1 顆能量星星（不滿 ' + rate + ' 顆也算 1 顆）') + '</p>' +
      '<div class="mg-merge" aria-hidden="true">' + groups.map(function (n, k) {
        return '<span class="mg-group leaf-group" style="--d:' + (still ? 0 : k * 0.35) + 's">' + new Array(n + 1).join(PINE.replace('leaf-pine', 'leaf-pine mg-fly')) +
          '<span class="mg-energy">' + STAR_IMG + '</span></span>';
      }).join('') + '</div>' +
      (practice ? '<p class="mg-gain">' + STAR_IMG + ' ' + gain + ' 能量星星</p><p class="mg-practice-note">🧪 試玩模式，不會真的得到星星</p>' +
        '<div class="mg-acts"><button type="button" class="btn" data-mg="exit">離開</button><button type="button" class="btn primary" data-mg="again">再玩一次</button></div>'
        : '<p class="mg-gain">' + STAR_IMG + ' +' + gain + ' 能量星星</p><button type="button" class="btn primary" data-mg="claim">收下</button>');
    el.appendChild(m);
    if (practice) {
      m.querySelector('[data-mg=exit]').onclick = close;
      m.querySelector('[data-mg=again]').onclick = function () { el.remove(); document.body.classList.remove('mg-open'); openLeafMinigame(null, null, opts); };
      return;
    }
    m.querySelector('[data-mg=claim]').onclick = function () {
      try {
        var r = store.finishMinigame(childId, found, res.squirrels);
        toast('⭐ 小遊戲得到 ' + r.stars + ' 顆能量星星！', 'pos');
      } catch (err) { toast(err.message, 'neg'); }
      close();
    };
  }

  /** 星星商店（對話框） */
  function openShop(childId) {
    var bonusMsg = '';
    ui.ddShop = null;
    function draw() {
      var bal = store.getStarBalance(childId);
      var bag = store.getPlayer(childId).bag;
      var cheapest = GAME.SHOP.reduce(function (m, it) { return Math.min(m, it.price); }, 99);
      confirmEl.innerHTML = '<div class="confirm-box shop-box"><h2>🛒 星星商店</h2>' + ddShopLine(store.getChild(childId), 'shop', bal < cheapest, false) + (bonusMsg ? '<p class="shop-bonus">' + bonusMsg + '</p>' : '') +
        '<p class="shop-bal">目前有 <b>' + STAR_IMG + ' ' + num(bal) + '</b></p>' +
        GAME.SHOP.map(function (it) {
          var left = store.shopWeeklyLeft(childId, it.id), ok = bal >= it.price && left !== 0;   // 2026-11-25：神奇骰子、飛行翼有每週上限
          return '<div class="shop-row" data-item="' + it.id + '">' + itemArt(it.id, 'shop-row-icon') +
            '<span class="shop-row-main"><b>' + h(it.name) + '</b><small>' + h(it.desc) + '・背包 ×' + bag[it.id] +
            (left == null ? '' : '・<span class="shop-week">本週還能買 ' + left + ' 個</span>') + '</small></span>' +
            '<button class="btn ' + (ok ? 'primary' : '') + ' small" data-buy="' + it.id + '"' + (ok ? '' : ' disabled') + '>⭐' + it.price + '</button></div>';
        }).join('') +
        (function () {   // 2026-11-19：什麼都買不起時說明原因（原本只是按鈕變淡）
          var cheap = GAME.SHOP.reduce(function (m, it) { return it.price < m.price ? it : m; }), d6 = GAME.SHOP.filter(function (it) { return it.id === 'd6'; })[0];
          if (bal >= cheap.price) return '';
          return '<p class="shop-short">還差 ' + STAR_IMG + ' ' + (cheap.price - bal) + ' 顆才能買' + h(cheap.name) + '（6 面骰要 ⭐' + d6.price + '）。多完成幾個加分項目，下次出發就能換到更多星星！</p>';
        })() +
        '<p class="muted small">買來的道具放進背包，沒用完隔天仍然保留。每天最多擲 ' + store.getLimits(childId).dice + ' 次骰子。</p>' +
        '<div class="modal-actions"><button type="button" class="btn" data-no>完成</button></div></div>';
      confirmEl.querySelectorAll('[data-buy]').forEach(function (b) {
        b.onclick = function () {
          try { var it = store.buyItem(childId, b.getAttribute('data-buy')); if (it.starterBonus) bonusMsg = '🎉 完成新手任務！再送你 1 顆 6 面骰！'; else { bonusMsg = ''; toast('買到 ' + it.name + '！', 'pos'); }
            ui.ddShop = { childId: childId, kind: 'shop', text: '成交！' + h(it.name) + '已經放進背包了！', t: Date.now() }; if (store.getPlayer(childId).tutorial === 'buy') store.setTutorial(childId, 'roll'); }
          catch (err) { toast(err.message, 'neg'); }
          draw();
        };
      });
      confirmEl.querySelector('[data-no]').onclick = function () { if (store.getPlayer(childId).tutorial === 'buy') store.setTutorial(childId, 'roll'); confirmEl.close(); render(); };
      if (store.getPlayer(childId).tutorial === 'buy') setTimeout(function () { coachShow(childId); }, 50);
    }
    draw();
    confirmEl.oncancel = function () { render(); };
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal();
    else confirmEl.setAttribute('open', '');
  }

  /** 選擇冒險夥伴（測試角色 3 種） */
  function openCharacterPicker(childId) {
    var child = store.getChild(childId);
    var cur = characterId(child);
    confirmEl.innerHTML = '<div class="confirm-box"><h2>更換 ' + h(child.name) + ' 的頭像</h2><div class="char-pick">' +
      GAME.CHARACTERS.map(function (c) {   // 頭像就代表孩子，不另外顯示角色名稱
        return '<button class="char-opt ' + (c.id === cur ? 'active' : '') + '" data-char="' + c.id + '" aria-label="' + h(c.name) + '">' + charImg(c.id) + '</button>';
      }).join('') + '</div><p class="muted small">每個孩子各自選擇，隨時可以更換。</p>' +
      '<div class="modal-actions"><button type="button" class="btn" data-no>取消</button></div></div>';
    confirmEl.querySelectorAll('[data-char]').forEach(function (b) {
      b.onclick = function () { store.setCharacter(childId, b.getAttribute('data-char')); confirmEl.close(); toast('已更換頭像', 'pos'); render(); };
    });
    confirmEl.querySelector('[data-no]').onclick = function () { confirmEl.close(); };
    confirmEl.oncancel = null;
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal();
    else confirmEl.setAttribute('open', '');
  }

  /** 2026-12-20 我的餐廳 3a：第 100 格開幕後，進入今日冒險時每個孩子選 🎲 冒險日／🍽️ 餐廳日（docs/earth/MY_RESTAURANT_PLAN.md） */
  function dayPick(c) {
    var ri = store.restoDayInfo(c.id);
    if (!ri.can) return '';
    return '<div class="go-day" data-day-for="' + h(c.id) + '" role="radiogroup" aria-label="' + h(c.name) + '今天要做什麼">' +
      '<label><input type="radio" name="day-' + h(c.id) + '" value="adv" checked><span>🎲 去冒險<small>擲骰子、走格子、打工</small></span></label>' +
      '<label><input type="radio" name="day-' + h(c.id) + '" value="resto" data-testid="pick-resto"><span>🍽️ 開餐廳<small>星星換 🪙' + ri.coins + ' 元（你有 ' + ri.have + ' 元）</small></span></label></div>';
  }

  /** 進入今日冒險：一個視窗列出所有孩子，勾選後一起結算出發（已出發打 ✅、未解鎖顯示原因） */
  function enterAdventure(childId) {
    var st = store.getAdventureStatus(childId);
    if (st.settled) { go('#adventure-' + childId); return; }
    var kids = store.getChildren();
    var rows = kids.map(function (c) {
      var s = c.id === childId ? st : store.getAdventureStatus(c.id);
      var state = s.settled ? 'done' : (s.unlocked ? 'ready' : 'locked');
      var note = state === 'done' ? '✅ 今天已出發'
        : state === 'locked' ? '🔒 今日淨得分 ' + signed(s.net) + '，大於 0 才能出發'
          : '今日淨得分 ' + signed(s.net) + ' → 得到 ⭐' + s.previewStars;
      return '<label class="go-row ' + state + '">' +
        '<input type="checkbox" value="' + h(c.id) + '"' + (state === 'ready' ? ' checked' : ' disabled') + (state === 'done' ? ' checked' : '') + '>' +
        avatar(c, 'sm') + '<span class="go-main"><b>' + h(c.name) + '</b><small>' + note + '</small></span></label>' +
        (state === 'ready' ? dayPick(c) : '');
    }).join('');
    confirmEl.innerHTML = '<div class="confirm-box go-box"><h2>🚀 今日冒險出發</h2>' +
      '<p class="muted small">勾選要一起出發的孩子。出發時用今日淨得分結算能量星星，之後再加的分不會再增加星星（一天只結算一次）。</p>' +
      (store.getChildren().some(function (c) { return !store.getSettlement(c.id) && store.getTodayNet(c.id) > 0 && store.getTodayNet(c.id) < store.scalePoints(30); })
        ? '<p class="go-tip">💡 建議每天得到 <b>' + store.scalePoints(30) + ' 分以上</b>再出發（可換 ⭐' + CGP.starsForNetAt(store.scalePoints(30), store.getTypicalDay()) + '），孩子才買得起骰子、玩得到後面的冒險。</p>' : '') +   // 2026-11-19 家長
      '<div class="go-list">' + rows + '</div>' +
      '<div class="modal-actions"><button type="button" class="btn" data-no>取消</button>' +
      '<button type="button" class="btn primary" data-yes>一起出發！</button></div></div>';
    var yes = confirmEl.querySelector('[data-yes]');
    function picked() { return [].slice.call(confirmEl.querySelectorAll('.go-row.ready input:checked')).map(function (i) { return i.value; }); }
    function refresh() { var n = picked().length; yes.disabled = !n; yes.textContent = n > 1 ? n + ' 位一起出發！' : '出發！'; }
    confirmEl.querySelectorAll('.go-row.ready input').forEach(function (i) { i.onchange = refresh; });
    refresh();
    confirmEl.querySelector('[data-no]').onclick = function () { confirmEl.close(); };
    confirmEl.oncancel = null;
    yes.onclick = function () {
      var ids = picked(), got = [], jar = [];
      ids.forEach(function (id) {
        var dayEl = confirmEl.querySelector('[data-day-for="' + id + '"] input:checked'), resto = dayEl && dayEl.value === 'resto';
        try {
          var x = store.settleToday(id), msg = store.getChild(id).name + ' ⭐' + x.stars + (x.starterStars ? '＋🎁 新手禮 ⭐' + x.starterStars : '');
          var row = { name: store.getChild(id).name, stars: x.stars + (x.starterStars || 0), note: x.starterStars ? '含新手禮 ⭐' + x.starterStars : '' };
          if (resto) { var rd = store.chooseRestoDay(id); msg += ' → 🍽️ 餐廳日 🪙' + rd.coins + ' 元'; row.note = '🍽️ 餐廳日：換成 🪙' + rd.coins + ' 元'; }
          got.push(msg); jar.push(row);
        }
        catch (err) { toast(err.message, 'neg'); }
      });
      confirmEl.close();
      // 回到按下按鈕的孩子；若沒勾他，改到第一個出發的孩子
      var target = store.getAdventureStatus(childId).settled ? childId : ids[0];
      ddJar(jar).then(function () {   // 2026-12-23 點點：點數換成能量星星存進罐子（約 2 秒，點一下略過）
        if (got.length) toast('🎉 出發！' + got.join('、'), 'pos');
        if (target) go('#adventure-' + target); else render();
      });
    };
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal();
    else confirmEl.setAttribute('open', '');
  }

  function renderChallenge(child) {
    var range = window.CGPReport.periodRange('week', store.today());
    var list = store.getChallengesFor(child.id);
    var wn = store.getWeekNet(child.id);
    var goal = child.weeklyGoal > 0
      ? '<section class="panel goal-panel"><h2>🎯 本週目標</h2><div class="goal-big"><b>' + num(Math.max(0, wn)) + '</b> / ' + num(child.weeklyGoal) + ' 點</div>' +
        progressBar(wn, child.weeklyGoal, 'big') +
        '<p class="muted small">' + (wn >= child.weeklyGoal ? '🎉 本週目標達成！' : '還差 ' + num(child.weeklyGoal - wn) + ' 點') + '</p></section>'
      : '';
    var cards = list.length ? list.map(function (ch) {
      var st = store.getChallengeStatus(child.id, ch);
      var item = ch.itemId ? store.getItem(ch.itemId) : null;
      var unit = ch.metric === 'net' ? ' 點' : (item && item.kind === 'task' ? ' 天' : ' 次');
      var reward = (ch.rewardPoints ? '+' + ch.rewardPoints + ' 點' : '') + (ch.rewardStars ? ' ⭐' + ch.rewardStars : '');
      var btn = st.claimed ? '<span class="claimed">✓ 已領取</span>'
        : st.done ? '<button class="btn primary claim" data-action="claim" data-id="' + h(ch.id) + '">🎁 領取 ' + h(reward) + '</button>'
          : '<span class="muted small">還差 ' + (st.target - Math.max(0, st.progress)) + unit + '</span>';
      return '<div class="challenge ' + (st.claimed ? 'is-claimed' : st.done ? 'is-done' : '') + '">' +
        '<div class="ch-head"><span class="ch-icon">' + (st.claimed ? '<img class="ch-icon-img" src="images/challenge_medal.webp" alt="" aria-hidden="true" width="256" height="256" decoding="async">' : st.done ? '<img class="ch-icon-img" src="images/challenge_done.webp" alt="" aria-hidden="true" width="256" height="256" decoding="async">' : '<img class="ch-icon-img" src="images/challenge_scroll.webp" alt="" aria-hidden="true" width="256" height="256" decoding="async">') + '</span>' +
        '<div class="ch-main"><b>' + h(ch.name) + '</b><small class="muted">' +
        (ch.metric === 'net' ? '本週淨得分' : '「' + h(item ? item.name : '（規則已刪除）') + '」') + '・獎勵 ' + h(reward || '無') + '</small></div></div>' +
        '<div class="ch-progress">' + progressBar(st.progress, st.target) + '<span class="ch-val">' + Math.max(0, Math.min(st.progress, st.target)) + '/' + st.target + unit + '</span></div>' +
        '<div class="ch-foot">' + btn + '</div></div>';
    }).join('') : '<div class="empty card"><p class="big-emoji">🏆</p><p>還沒有本週挑戰</p><a class="btn primary" href="#rules-challenge">到設定新增挑戰</a></div>';
    return pageHeader('本週挑戰', child, 'challenge') +
      '<main class="page">' + summaryCard(child) + goal +
      '<section class="panel"><h2>🏆 本週挑戰 <small>' + h(range.label) + '</small></h2><div class="challenges">' + cards + '</div>' +
      '<p class="muted small">每週一重新開始。達成後按「領取」，獎勵會記成一筆加分。</p></section></main>';
  }

  function renderShop(child) {
    var total = store.getTotal(child.id), starBal = store.getStarBalance(child.id);
    var all = store.getRewards().slice().sort(function (a, b) { return a.cost - b.cost; });
    var rewards = all.filter(function (r) { return r.currency !== 'stars'; });
    var starRewards = all.filter(function (r) { return r.currency === 'stars'; });
    // 2026-11-09：用能量星星兌換的現實獎勵
    var starCards = starRewards.length ? '<div class="shop-grid">' + starRewards.map(function (r) {
      var ok = starBal >= r.cost;
      return '<div class="shop-item star-reward ' + (ok ? 'can' : '') + '"><span class="shop-icon">⭐</span><b class="shop-name">' + h(r.name) + '</b>' +
        '<span class="shop-cost">' + STAR_IMG + ' ' + num(r.cost) + ' 顆</span>' +
        (ok ? '<button class="btn primary small" data-action="redeem" data-id="' + h(r.id) + '">兌換</button>'
          : progressBar(starBal, r.cost) + '<small class="muted">還差 ' + num(r.cost - starBal) + ' 顆</small>') + '</div>';
    }).join('') + '</div>' : '<p class="muted small">還沒有用能量星星兌換的獎勵，可以到設定 → 獎勵新增。</p>';
    var cards = rewards.length ? '<div class="shop-grid">' + rewards.map(function (r) {
      var ok = total >= r.cost;
      return '<div class="shop-item ' + (ok ? 'can' : '') + '"><span class="shop-icon">🎁</span><b class="shop-name">' + h(r.name) + '</b>' +
        '<span class="shop-cost"><i class="coin" aria-hidden="true">點</i>' + num(r.cost) + ' 點</span>' +
        (ok ? '<button class="btn primary small" data-action="redeem" data-id="' + h(r.id) + '">兌換</button>'
          : progressBar(total, r.cost) + '<small class="muted">還差 ' + num(r.cost - total) + ' 點</small>') + '</div>';
    }).join('') + '</div>' : '<div class="empty card"><p class="big-emoji">🎁</p><p>還沒有獎勵</p><a class="btn primary" href="#rules-reward">到設定新增獎勵</a></div>';
    var history = store.getRecords(child.id).filter(function (r) { return r.type === 'reward'; }).slice(0, 20);
    var histHtml = history.length ? '<ul class="records">' + history.map(function (r) {
      return '<li class="rec" data-action="edit-record" data-id="' + h(r.id) + '" role="button" tabindex="0"><span class="rec-time">' + h(dateLabel(r.date)) + '</span>' +
        '<span class="rec-name">' + (r.starCost ? '⭐ ' : '🎁 ') + h(r.name) + '</span><span class="pts neg">' + (r.starCost ? '−⭐' + r.starCost : signed(r.points)) + '</span></li>';
    }).join('') + '</ul>' : '<p class="muted small">還沒有兌換紀錄</p>';
    return pageHeader('獎勵兌換', child, 'shop') +
      '<main class="page">' +
      '<section class="wallet" style="--c:' + h(child.color) + '">' + avatar(child, 'md') +
      '<div><div class="label">' + h(child.name) + ' 可以用的點數</div><div class="wallet-value" data-testid="total"><i class="coin" aria-hidden="true">點</i>' + num(total) + '</div></div></section>' +
      treasurePanel(child) +
      '<section class="panel"><h2>🎁 用點數兌換</h2>' + cards +
      '<p class="muted small">兌換會扣除總點數，不影響今日淨得分與等級。</p></section>' +
      '<section class="panel star-shop" data-testid="star-rewards"><h2>⭐ 用能量星星兌換</h2>' +
      '<p class="star-wallet">' + STAR_IMG + ' ' + h(child.name) + ' 的能量星星：<b>' + num(starBal) + '</b> 顆</p>' + starCards +
      '<p class="muted small">兌換會扣除能量星星（冒險世界賺到的星星），生活點數不變；撤銷這筆兌換會退回星星。</p></section>' +
      '<section class="panel"><h2>🧾 兌換紀錄</h2>' + histHtml + '</section></main>';
  }

  // ---------- 家長密碼 ----------
  /** 進設定前的密碼畫面：第一次設定、輸入解鎖、忘記密碼（答對家長驗證題後重設） */
  function renderPinGate() {
    var mode = !store.hasParentPin() || ui.pinMode === 'reset' ? 'set' : ui.pinMode === 'forgot' ? 'forgot' : 'enter';
    var inp = function (id, ph) { return '<input id="' + id + '" class="pin-input" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="' + ph + '">'; };
    var body;
    if (mode === 'set') {
      body = '<h2>🔐 設定家長密碼</h2><p class="muted small">請設定 4 位數密碼，之後進入設定、發送神諭祝福都要輸入。孩子不知道密碼就不能修改規則或發獎勵。</p>' +
        inp('pin-1', '輸入 4 位數') + inp('pin-2', '再輸入一次') +
        '<button class="btn primary block" data-action="pin-submit" data-mode="set">設定密碼</button>' +
        (store.hasParentPin() && ui.pinMode === 'reset' && store.isParentUnlocked() ? '<button class="btn link" data-action="pin-cancel">取消</button>' : '');
    } else if (mode === 'forgot') {
      if (!ui.pinQuiz) ui.pinQuiz = [12 + Math.floor(Math.random() * 80), 12 + Math.floor(Math.random() * 80)];
      body = '<h2>🤔 忘記密碼</h2><p class="muted small">請家長回答下面的問題，答對後可以重設密碼。</p>' +
        '<p class="pin-quiz-q">' + ui.pinQuiz[0] + ' × ' + ui.pinQuiz[1] + ' = ？</p>' +
        '<input id="pin-quiz" class="pin-input" type="text" inputmode="numeric" autocomplete="off" placeholder="答案">' +
        '<button class="btn primary block" data-action="pin-quiz">確認</button><button class="btn link" data-action="pin-cancel">返回</button>';
    } else {
      body = '<h2>🔒 家長專區</h2><p class="muted small">請輸入家長密碼</p>' + inp('pin-1', '4 位數密碼') +
        '<button class="btn primary block" data-action="pin-submit" data-mode="enter">進入設定</button>' +
        '<button class="btn link" data-action="pin-forgot">忘記密碼？</button>';
    }
    return '<header class="topbar"><a class="icon-btn" href="#home" aria-label="回首頁">‹</a><h1>設定</h1><span class="icon-btn"></span></header>' +
      '<main class="page"><section class="card pin-card" data-testid="pin">' + body + '</section></main>';
  }
  function submitPin() {
    var a = app.querySelector('#pin-1'), b = app.querySelector('#pin-2');
    var setMode = !!b;
    if (setMode) {
      if (!/^\d{4}$/.test(a.value)) { toast('請輸入 4 位數字', 'neg'); return; }
      if (a.value !== b.value) { toast('兩次輸入的密碼不一樣', 'neg'); return; }
      store.setParentPin(a.value);
      ui.pinMode = null;
      toast('🔐 家長密碼已設定', 'pos');
      render();
      return;
    }
    if (store.unlockParent(a.value)) { render(); }
    else { a.value = ''; toast('密碼不對', 'neg'); a.focus(); }
  }

  // ---------- 神諭祝福（媽媽加碼） ----------
  function blessingArt(b, cls) {
    return '<span class="item-art ' + (cls || '') + '">' + (b.img ? '<img src="' + b.img + '" alt="" aria-hidden="true" decoding="async">' : '<span class="bag-emoji">' + b.icon + '</span>') + '</span>';
  }
  function settingsBlessing() {
    var kids = store.getChildren();
    if (!kids.length) return '<p class="muted">請先新增孩子。</p>';
    var sel = ui.blessChild && store.getChild(ui.blessChild) ? ui.blessChild : kids[0].id;
    var kind = ui.blessKind || 'chest';
    var hist = store.getBlessings().slice(0, 20);
    return '<section class="card bless-form" data-testid="blessing"><h2>🌟 神諭祝福</h2>' +
      '<p class="muted small">家長送給孩子的特別獎勵，不消耗生活點數和能量星星，也不算寶物商店的每週件數。</p>' +
      '<div class="bless-kids">' + kids.map(function (c) {
        return '<label class="bless-kid' + (c.id === sel ? ' on' : '') + '"><input type="radio" name="bless-child" value="' + h(c.id) + '"' + (c.id === sel ? ' checked' : '') + '>' + avatar(c, 'sm') + '<b>' + h(c.name) + '</b></label>';
      }).join('') + '</div>' +
      '<div class="bless-kinds">' + GAME.BLESSINGS.map(function (b) {
        return '<label class="bless-kind' + (b.id === kind ? ' on' : '') + '"><input type="radio" name="bless-kind" value="' + b.id + '"' + (b.id === kind ? ' checked' : '') + '>' +
          blessingArt(b, 'bless-art') + '<span><b>' + b.icon + ' ' + b.name + '</b><small>' + h(b.desc) + '</small></span></label>';
      }).join('') + '</div>' +
      '<label class="field">數量<select id="bless-qty">' + [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '">' + n + ' 份</option>'; }).join('') + '</select></label>' +
      '<label class="field">鼓勵的話（選填）<input id="bless-msg" type="text" maxlength="100" placeholder="例如：今天主動收玩具，好棒！"></label>' +
      '<button class="btn primary block" data-action="blessing-send">送出神諭祝福</button></section>' +
      '<section class="card"><h2>🧾 最近發送紀錄</h2>' + (hist.length ? '<ul class="rows bless-hist">' + hist.map(function (x) {
        var b = GAME.BLESSINGS.find(function (y) { return y.id === x.kind; }) || { icon: '🎁', name: x.kind };
        var c = store.getChild(x.childId);
        var t = new Date(x.ts);
        return '<li class="row"><span class="row-main"><b>' + b.icon + ' ' + h(b.name) + ' ×' + x.qty + ' → ' + h(c ? c.name : '') + '</b>' +
          '<small>' + (t.getMonth() + 1) + '/' + t.getDate() + ' ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') +
          (x.message ? '・「' + h(x.message) + '」' : '') + (x.revoked ? '・' + revokedText(x) : x.seen ? '・已領取' : '・尚未打開') + '</small></span>' +
          (!x.revoked && x.date === store.today() ? '<button class="btn small" data-action="blessing-revoke" data-id="' + h(x.id) + '">收回</button>' : '') + '</li>';
      }).join('') + '</ul>' : '<p class="muted small">還沒有發送紀錄</p>') + '</section>' + XMAS.settingsHtml() +
      '<section class="card"><h2>🔐 家長密碼</h2><button class="btn block" data-action="pin-change">更換家長密碼</button></section>';
  }
  function revokedText(x) {
    var r = x.revoked, star = x.kind === 'luckyStar';
    if (!r.taken) return '已收回（都已用掉，沒有收回東西）';
    return '已收回 ' + (star ? '⭐' + r.taken : r.taken + ' 份') + (r.taken < r.total ? '（' + (star ? '⭐' + (r.total - r.taken) : (r.total - r.taken) + ' 份') + '已用掉）' : '');
  }
  /** 收回當天的神諭祝福：只收回還沒用掉的，孩子那邊不另外提示 */
  function revokeBlessing(id) {
    var x = store.getBlessings().find(function (y) { return y.id === id; });
    if (!x) return;
    var b = GAME.BLESSINGS.find(function (y) { return y.id === x.kind; }) || { icon: '🎁', name: x.kind };
    var c = store.getChild(x.childId);
    confirmThen('要收回送給 ' + (c ? c.name : '') + ' 的「' + b.icon + ' ' + b.name + ' ×' + x.qty + '」嗎？\n只會收回還沒用掉的部分（已打開的寶箱、已花掉的星星不會追討），孩子那邊不會跳出提示。', '收回', true, function () {
      var r = store.revokeBlessing(id);
      toast(r.taken ? '↩️ 已收回 ' + (r.stars ? '⭐' + r.taken : r.taken + ' 份') + (r.used ? '，' + (r.stars ? '⭐' + r.used : r.used + ' 份') + '已用掉' : '') : '都已用掉，沒有可收回的', r.taken ? 'pos' : '');
    });
  }
  function sendBlessingFromForm() {
    var c = app.querySelector('input[name=bless-child]:checked'), k = app.querySelector('input[name=bless-kind]:checked');
    var qty = Number(app.querySelector('#bless-qty').value), msg = app.querySelector('#bless-msg').value;
    var child = store.getChild(c.value), b = GAME.BLESSINGS.find(function (x) { return x.id === k.value; });
    ui.blessChild = c.value; ui.blessKind = k.value;
    confirmThen('送給 ' + child.name + '：' + b.icon + ' ' + b.name + ' ×' + qty + (msg.trim() ? '\n鼓勵的話：「' + msg.trim() + '」' : '') + '\n確定送出嗎？', '送出', false, function () {
      store.sendBlessing(c.value, k.value, qty, msg);
      toast('🌟 已送出神諭祝福給 ' + child.name, 'pos');
    });
  }
  /** 孩子進冒險大廳時，顯示還沒看過的神諭祝福（獎勵在發送時已加入，這裡只是領取畫面） */
  function showBlessings(childId) {
    var list = store.getUnseenBlessings(childId);
    if (!list.length || (confirmEl.open)) return;
    var stars = 0;
    var rows = list.map(function (x) {
      var b = GAME.BLESSINGS.find(function (y) { return y.id === x.kind; });
      if (x.kind === 'luckyStar') stars += GAME.LUCKY_STAR * x.qty;
      return '<div class="bless-get bk-' + x.kind + '">' + blessingArt(b, 'bless-get-art') +
        '<span><b>' + b.icon + ' ' + b.name + ' ×' + x.qty + '</b>' + (x.kind === 'luckyStar' ? '<small>+' + (GAME.LUCKY_STAR * x.qty) + ' 能量星星</small>' : '<small>' + h(b.desc) + '</small>') +
        (x.message ? '<em>「' + h(x.message) + '」</em>' : '') + '</span></div>';
    }).join('');
    confirmEl.innerHTML = '<div class="confirm-box bless-box"><h2>🌟 神諭祝福</h2><p class="muted small">有一份特別的祝福送給你！</p>' +
      (stars ? '<div class="star-rain" aria-hidden="true">' + new Array(10).join('<i></i>') + '<i></i></div>' : '') +
      '<div class="bless-list">' + rows + '</div>' +
      '<div class="modal-actions"><button type="button" class="btn primary" data-yes>收下</button></div></div>';
    confirmEl.querySelector('[data-yes]').onclick = function () { store.markBlessingsSeen(childId); confirmEl.close(); render(); };
    confirmEl.oncancel = function (e) { e.preventDefault(); };
    if (typeof confirmEl.showModal === 'function') confirmEl.showModal(); else confirmEl.setAttribute('open', '');
  }
  // ---------- 獎勵整理（給冒險事件視窗用） ----------
  // 獎勵在顯示前就已由 store 寫入存檔；視窗按鈕只關閉，不會重複發放
  var RARE_ITEMS = ['magicDice', 'luckyMedal', 'shield', 'wings', 'door', 'airplane', 'mysteryChest', 'giftMysteryChest'];
  /**
   * 把 { stars, items, found } 整理成獎勵清單（第一個是主獎勵，其餘是額外獎勵）
   * found＝撿到的地圖神祕寶箱數（已收入背包）
   */
  function rewardEntries(stars, items, found) {
    var list = [];
    if (found) list.push({ key: 'mysteryChest', qty: found });
    Object.keys(items || {}).forEach(function (k) { if (items[k] > 0) list.push({ key: k, qty: items[k] }); });
    if (stars > 0) list.push({ key: 'stars', qty: stars });
    list.forEach(function (e) {
      if (e.key === 'stars') { e.name = '能量星星'; e.img = 'images/items/star.webp'; e.desc = '已存入能量星星'; return; }
      var b = BAG_INFO[e.key] || {};
      e.img = b.img || 'images/tiles/chest.webp';
      e.name = e.key === 'mysteryChest' ? '神祕寶箱' : b.name || e.key;
      e.desc = e.key === 'mysteryChest' ? '已收入冒險背包・黃金鑰匙開啟' : '已收入冒險背包';
    });
    // 主獎勵：稀有道具優先，其次一般道具，最後才是星星
    list.sort(function (a, b) { return rank(a) - rank(b); });
    function rank(e) { return e.key === 'stars' ? 2 : RARE_ITEMS.indexOf(e.key) >= 0 ? 0 : 1; }
    return list;
  }
  /** 開箱、寶物磁鐵的結果：res＝store 回傳的 { stars, items }；rare＝神祕寶箱；note＝說明前綴 */
  // 2026-11-09：背包開寶箱、寶物磁鐵也改用冒險事件的卡片式視窗（每樣獎勵一張奶油黃卡）；舊的獎勵彈窗已移除
  function showReward(title, res, rare, note) {
    var entries = rewardEntries(res.stars, res.items, 0);
    if (!entries.length) { showInfo(title, res.text); return; }
    eventPopup(note || '', entries.map(function (e) { return { theme: 'reward', img: e.img, title: e.name + ' ×' + e.qty, lines: [e.desc] }; }), { title: title });
  }

  /**
   * 2026-12-09 家長：背包裡的小板板顯示孩子設計完的那塊（玩不只一次、背包再裝飾，都以最新存的為準）。
   * 合成圖（market.js boardPng）縮成 180×320 放在記憶體；還沒做好先用原本的圖，做好再換上。
   */
  var boardThumbs = {};
  function boardIcon(childId, n) {
    if (!MARKET.boardPng) return '';
    var art = ((store.getPlayer(childId) || {}).boardArt || {})[n] || null, k = childId + '-' + n,
      sig = art ? (art.d || '').length + ':' + (art.d || '').slice(-48) + '|' + JSON.stringify(art.s || []) + '|' + (art.c || '') : 'none', t = boardThumbs[k];
    if (t && t.sig === sig) return t.url;
    boardThumbs[k] = { sig: sig, url: '' };
    MARKET.boardPng(n, art).then(function (u) {
      var im = new Image();
      im.onload = function () {
        var c = document.createElement('canvas'); c.width = 180; c.height = 320; c.getContext('2d').drawImage(im, 0, 0, 180, 320);
        var small = c.toDataURL('image/png');
        if (!boardThumbs[k] || boardThumbs[k].sig !== sig) return;   // 這段時間又改了：等新的
        boardThumbs[k].url = small;
        [].forEach.call(document.querySelectorAll('img[data-board="' + k + '"]'), function (x) { x.src = small; });
      };
      im.src = u;
    }).catch(function () {});
    return '';
  }
  /** 地圖上的特殊道具列（只顯示持有的道具） */
  function itemBar(child, player, st) {
    var list = [];
    var bag = player.bag, busy = !st.canPlay || st.pending || st.picking;
    // 寶箱：隨時可以開（不用出發）；地圖撿到的神祕寶箱要黃金鑰匙
    [['chest', '一般寶箱'], ['giftMysteryChest', '神祕寶箱'], ['mysteryChest', '神祕寶箱']].forEach(function (c) {
      if (!bag[c[0]]) return;
      var b = BAG_INFO[c[0]];
      var needKey = c[0] === 'mysteryChest';
      list.push('<button type="button" class="item-btn chest-btn" data-action="open-chest" data-id="' + c[0] + '" data-kind="' + c[0] + '"' + (st.pending || st.picking ? ' disabled' : '') + '>' +
        '<span class="item-art item-btn-art"><img src="' + b.img + '" alt="" aria-hidden="true" width="256" height="256" decoding="async"></span>' +
        '<b>' + c[1] + '</b><small>×' + bag[c[0]] + '・' + (needKey ? (bag.goldenKey ? '用鑰匙開' : '要黃金鑰匙') : '點我開箱') + '</small></button>');
    });
    var magicUsed = store.magicUsedToday(child.id);
    function btn(id, action, label, note, disabled) {
      var b = BAG_INFO[id], bn = id === 'lemoDiary' ? 1 : id === 'lemoBoard2' ? 2 : 0;
      var art = bn ? '<img src="' + (boardIcon(child.id, bn) || b.img) + '" data-board="' + child.id + '-' + bn + '" alt="" aria-hidden="true" width="256" height="256" decoding="async">' :   // 2026-12-09 小板板：顯示孩子設計完的那塊
        b.img ? '<img src="' + b.img + '" alt="" aria-hidden="true" width="256" height="256" decoding="async">' : '<span class="bag-emoji">' + b.icon + '</span>';
      list.push('<button type="button" class="item-btn" data-action="' + action + '" data-kind="' + id + '"' + (disabled ? ' disabled' : '') + '>' +
        '<span class="item-art item-btn-art">' + art + '</span><b>' + label + '</b><small>' + note + '</small></button>');
    }
    if (bag.magicDice) btn('magicDice', 'roll', '神奇骰子', magicUsed ? '今天已用・×' + bag.magicDice : '×' + bag.magicDice + '・不占次數', busy || magicUsed);
    var lim = store.getItemLimitsToday(child.id);   // 前進類合計每天 5 次、傳送門每天 1 次
    var inWater = player.island === 'water';
    if (bag.magicShoes && !inWater) { var shUsed = store._usesToday(child.id, ['magicShoes']) >= store.getLimits(child.id).shoes; btn('magicShoes', 'pick-shoes', '魔法鞋', shUsed ? '今天已用・×' + bag.magicShoes : '×' + bag.magicShoes + '・選格子', busy || shUsed); }
    if (bag.wings && !inWater) btn('wings', 'use-item', '飛行翼 +20', '×' + bag.wings + (lim.move ? '・今天剩 ' + lim.move + ' 次' : '・今天已用完'), busy || !lim.move);
    if (inWater && player.story.feed) btn('callShell', 'call-beluga', '呼喚貝殼', '叫小白鯨出來玩', st.pending || st.picking);
    if (inWater && player.story.feed) { var fs = store.belugaFeedState(child.id); btn('fishBucket', 'feed-beluga', '餵小白鯨', fs.fedToday ? '今天已餵・🐟' + fs.stock : fs.stock ? '🐟 ' + fs.stock + ' 條・餵一次' : '魚桶空了・去撈魚', busy || !fs.can); }   // 2026-12-02 魚桶存魚、每天餵 1 次
    if (bag.submarine && inWater) btn('submarine', 'pick-sub', '潛水艇', '×' + bag.submarine + (player.pos < 25 ? '・潛到海裡才能用' : lim.sub ? '・今天剩 ' + lim.sub + ' 次' : '・今天已用完'), busy || !lim.sub || player.pos < 25);
    if (bag.door && !inWater) btn('door', 'pick-door', '傳送門', '×' + bag.door + (lim.door ? '・今天剩 ' + lim.door + ' 次' : '・今天已用完'), busy || !lim.door);
    if (bag.luckyMedal) btn('luckyMedal', 'activate-medal', '好運金牌', player.medalArmed ? '已啟用・×' + bag.luckyMedal : '×' + bag.luckyMedal + '・點我啟用', !!player.medalArmed);
    var L = store.getLimits(child.id);
    if (bag.pineHide) { var phUsed = store._usesToday(child.id, ['pineHide']) >= L.pineHide; btn('pineHide', 'use-pinehide', '松果躲躲', phUsed ? '今天已用・×' + bag.pineHide : '×' + bag.pineHide + '・玩一局', busy || phUsed || !!store.getPendingMinigame(child.id)); }
    Object.keys(GAME.EXTRA_GAMES).forEach(function (id) {   // 2026-12-02 水島、火島小遊戲道具；2026-12-25 金島、木島、隧道快車共 6 個
      if (!bag[id]) return;
      var used = store._usesToday(child.id, [id]) >= L[id], lock = store.extraGameLock(child.id, id);
      btn(id, 'use-extragame', GAME.EXTRA_GAMES[id].name, used ? '今天已用・×' + bag[id] : lock ? '×' + bag[id] + '・' + lock : '×' + bag[id] + '・玩一局', busy || used || !!lock || !!store.getPendingMinigame(child.id));
    });
    if (bag.lemoBasket) {   // 2026-12-20 土島小遊戲道具：自己選快手補貨或忙碌午餐（要先解鎖）
      var lbUsed = store._usesToday(child.id, ['lemoBasket']) >= L.lemoBasket, lbGames = store.basketGames(child.id);
      btn('lemoBasket', 'use-lemobasket', '萊莫的購物籃', lbUsed ? '今天已用・×' + bag.lemoBasket : !lbGames.length ? '×' + bag.lemoBasket + '・土島第 65 格後' : '×' + bag.lemoBasket + '・玩一局', busy || lbUsed || !lbGames.length || !!store.getPendingMinigame(child.id));
    }
    if (bag.flightPass && player.island === 'earth' && player.story.flight3) {   // 2026-12-20 飛行學員證：在土島每天多玩 1 次飛行學院（不會用掉）
      var fpUsed = store.flightPassUsed(child.id);
      btn('flightPass', 'use-flightpass', '飛行學員證', fpUsed ? '今天已多飛過' : '多飛一次飛行學院', busy || fpUsed || !!store.getPendingMinigame(child.id));
    }
    if (bag.starCall) { var scUsed = store._usesToday(child.id, ['starCall']) >= L.starCall; btn('starCall', 'use-starcall', '星星呼喚', scUsed ? '今天已用・×' + bag.starCall : '×' + bag.starCall + '・玩一局', busy || scUsed || !!store.getPendingMinigame(child.id)); }
    if (bag.bonusPlay) btn('bonusPlay', 'activate-bonus', '再來 3 次', '×' + bag.bonusPlay + '・點我啟用', busy);
    if (bag.magnet) btn('magnet', 'use-magnet', '寶物磁鐵', '×' + bag.magnet + '・前後 ' + GAME.MAGNET_RANGE + ' 格', busy);
    if (bag.shield) btn('shield', 'item-info', '防護罩', '×' + bag.shield + '・自動抵擋', false);
    if (bag.rerollTicket) btn('rerollTicket', 'item-info', '命運重骰券', '×' + bag.rerollTicket + '・擲骰後可用', false);
    if (bag.airplane) {   // 2026-12-15 飛行學院訓練三完成才能用；每天最多 1 個
      var apOk = store.airplaneReady(child.id), apUsed = store._usesToday(child.id, ['airplane']) >= 1;
      if (!apOk) btn('airplane', 'item-info', '呼叫專機', '×' + bag.airplane + '・飛行學院後', false);
      else btn('airplane', 'use-airplane', '呼叫專機', apUsed ? '今天已用・×' + bag.airplane : '×' + bag.airplane + '・飛到島的起點', busy || apUsed || store.bookPage(child.id) >= 0);
    }
    if (bag.goldenKey) btn('goldenKey', 'item-info', '黃金鑰匙', '×' + bag.goldenKey + '・開神祕寶箱', false);
    if (player.island === 'fire' && bag.droneRemote) { var ds = store.droneState(child.id); btn('droneRemote', 'use-drone', '無人機遙控器', ds.open ? '還沒玩完・接著玩' : ds.left ? '回收垃圾・玩一局' : '遙控器充電中，明天再來', !st.canPlay || st.pending || st.picking || (!ds.left && !ds.open)); }   // 2026-12-03 第 5 批
    if (player.island === 'fire' && bag.droneRide) btn('droneRide', 'pick-drone', '無人機載我', '×' + bag.droneRide + (lim.droneRide ? '・今天剩 ' + lim.droneRide + ' 次' : '・今天已用完'), busy || !lim.droneRide || store.fireRestToday(child.id));
    if (bag.stoneShard) btn('stoneShard', 'item-info', '古老石門碎片', '紀念品', false);
    if (bag.flightPass) btn('flightPass', 'item-info', '飛行學員證', '紀念品', false);
    if (bag.lemoDiary) btn('lemoDiary', 'item-info', '萊莫的小板板', '紀念品', false);
    if (bag.lemoBoard2) btn('lemoBoard2', 'item-info', '萊莫的小板板（二）', '紀念品', false);
    var food = player.earth && player.earth.food ? Object.keys(player.earth.food).length : 0;   // 2026-12-12 第 97 格四島之旅：開幕食材（紀念品）
    if (player.earth && player.earth.book && (player.earth.book.arr >= 0 || player.earth.book.page > 0)) btn('tripBook', 'item-info', '開幕大餐尋寶書', '看封面和 4 頁・紀念品', false);   // 2026-12-13 第 97 格
    if (food) btn('tripFood', 'item-info', '開幕食材', food + '／' + GAME.TRIP.FOOD.length + '・紀念品', false);   // 2026-12-08 土島第 3 批：第 65 格購物清單完成   // 2026-12-08 土島第 2 批：第 55 格超市完成   // 2026-12-07 土島第 1 批：第 40 格訓練三完成   // 2026-12-04 火島第 6 批：奧提斯送的（沒有使用功能）
    if (player.island === 'fire' && player.fire && player.fire.block) btn('blackBlock', 'item-info', '奇怪的黑塊', '×3・故事物品', false);   // 2026-11-29 火島第 30 格撿到
    var games = st.quota.games ? '<p class="medal-on">🎮 再來 3 次：今天還有 ' + st.quota.rolls + ' 次擲骰、' + st.quota.games + ' 次小遊戲</p>' : '';
    return games + (list.length ? '<section class="item-bar" data-testid="item-bar"><h3 class="item-bar-title">🎒 背包道具</h3>' + list.join('') + '</section>' : '');
  }
  var ITEM_INFO = {
    shield: '🛡️ 防護罩：停在命運格抽到「往回退」或「路障」時會自動用掉 1 個：擋住往回退；推開路障還能前進 1 格。不用手動使用。',
    rerollTicket: '🎲 命運重骰券：擲骰後會先問你要不要重擲；重擲以新的點數為準，同一次只能用 1 張。',
    airplane: '✈️ 呼叫專機：可以直接飛到其他島嶼的起點（只能去去過的島，每天最多用 1 個）。完成土島飛行學院的三項訓練後才能使用。',
    stoneShard: '🪨 古老石門碎片：這塊古老的碎片看起來很神祕……奧提斯爺爺說，想念火島的時候就握著它。',
    flightPass: '🪪 飛行學員證：在土島飛行學院完成三項入門訓練拿到的。阿翔教官說，這是「學習開飛機」的第一步！',
    lemoDiary: '📋 萊莫的小板板：萊莫把今天學到的事寫下來，也印一份給你，以後整理東西就照著做——① 發現自己分心時，想想原本要做的事。② 東西都有自己的家。③ 使用圖案和文字標籤。',
    lemoBoard2: '📋 萊莫的小板板（二）：萊莫用購物清單幫小莉買齊食材後寫下的——④ 製作提醒清單。⑤ 記錄已經完成的進度。⑥ 最後再檢查一次。',
    blackBlock: '⬛ 奇怪的黑塊 ×3：在火島受損的農田裡找到的。邊緣平平的，好像被切過一樣……說不定以後用得到。（故事物品，不能使用）',
    get goldenKey() { return '🔑 黃金鑰匙：打開地圖上撿到的神祕寶箱。累計得分每 +' + store.scalePoints(500) + ' 點送 1 把，星星商店也有賣。'; }   // 2026-11-24 跟著家庭點數尺度
  };

  /** 冒險寶物商店：用生活點數兌換冒險寶物（每週 3 件、同款持有 2 件） */
  function treasurePanel(child) {
    var bag = store.getPlayer(child.id).bag;
    var used = store.getTreasureBoughtThisWeek(child.id);
    var soldOut = used >= GAME.TREASURE_WEEKLY_LIMIT, total = store.getTotal(child.id);
    var short = !soldOut && !GAME.TREASURES.some(function (t) { return store.canBuyTreasure(child.id, t.id).ok; }) && GAME.TREASURES.some(function (t) { return total < store.treasurePrice(t.id); });
    return '<section class="panel treasure-panel" data-testid="treasure"><h2>🎒 冒險寶物商店 <small>本週已兌換 ' + used + ' / ' + GAME.TREASURE_WEEKLY_LIMIT + ' 件</small></h2>' +
      ddShopLine(child, 'treasure', short, soldOut) +
      '<div class="treasure-grid">' + GAME.TREASURES.map(function (t) {
        var chk = store.canBuyTreasure(child.id, t.id);
        return '<div class="treasure-card' + (chk.ok ? ' can' : chk.locked ? ' locked' : '') + '" data-treasure="' + t.id + '">' +
          '<span class="item-art treasure-art">' + (t.img ? '<img src="' + t.img + '" alt="" aria-hidden="true" width="256" height="256" decoding="async" draggable="false">' : '<span class="bag-emoji">' + t.icon + '</span>') + '</span>' +
          '<span class="treasure-main"><b>' + h(t.name) + '</b><small>' + h(t.desc) + '</small>' +
          '<span class="treasure-meta"><span class="treasure-price"><i class="coin" aria-hidden="true">點</i>' + store.treasurePrice(t.id) + ' 點</span><span class="treasure-own">背包 ×' + (bag[t.id] || 0) + '</span></span></span>' +
          '<button class="btn ' + (chk.ok ? 'primary' : '') + ' small treasure-buy" data-action="buy-treasure" data-id="' + t.id + '"' + (chk.ok ? '' : ' disabled') + '>' +
          (chk.ok ? '兌換' : h(chk.reason)) + '</button></div>';
      }).join('') + '</div>' +
      '<p class="muted small">用生活點數兌換，放進冒險背包；每週最多 ' + GAME.TREASURE_WEEKLY_LIMIT + ' 件，同款最多持有 ' + GAME.TREASURE_HOLD_LIMIT + ' 件' + (GAME.TREASURES.some(function (t) { return t.hold; }) ? '（潛水艇 3 件）' : '') + '。不消耗能量星星。</p></section>';
  }

  /** 冒險大廳的背包：顯示持有的道具（使用方式在地圖上；寶物效果逐步開放） */
  var BAG_INFO = {
    d6: { name: '6 面骰', img: 'images/items/dice_6.webp', note: '地圖上使用' },
    d12: { name: '12 面骰', img: 'images/items/dice_12.webp', note: '地圖上使用' },
    skates: { name: '溜冰鞋', img: 'images/items/roller_skate.webp', note: '地圖上使用' },
    shield: { name: '防護罩', img: 'images/items/shield.webp', note: '自動抵擋' },
    magicDice: { name: '神奇骰子', img: 'images/items/magic_dice.webp', note: '地圖上使用' },
    magicShoes: { name: '魔法鞋', img: 'images/items/magic_shoes.webp', note: '地圖上使用' },
    luckyMedal: { name: '好運金牌', img: 'images/items/lucky_medal.webp', note: '地圖上啟用' },
    wings: { name: '飛行翼', img: 'images/items/flying_wings.webp', note: '地圖上使用' },
    door: { name: '傳送門', img: 'images/items/magic_door.webp', note: '地圖上使用（水島不能用）' },
    submarine: { name: '潛水艇', icon: '🚤', img: 'images/items/submarine.webp', note: '只能在水島使用' },
    callShell: { name: '呼喚貝殼', icon: '🐚', img: 'images/water/items/call_shell.webp', note: '只能在水島使用' },
    airplane: { name: '呼叫專機', img: 'images/items/airplane.webp', note: '可以直接飛到其他島嶼的起點' },
    goldenKey: { name: '黃金鑰匙', img: 'images/items/golden_key.webp', note: '開神祕寶箱' },
    magnet: { name: '寶物磁鐵', img: 'images/items/treasure_magnet.webp', note: '地圖上使用' },
    rerollTicket: { name: '命運重骰券', img: 'images/items/reroll_ticket.webp', note: '擲骰後可用' },
    bonusPlay: { name: '再來 3 次', img: 'images/items/bonus_play.webp', note: '地圖上啟用' },
    starCall: { name: '星星呼喚', img: 'images/minigame/star.webp', note: '地圖上使用' },
    pineHide: { name: '松果躲躲', img: 'images/wood/leaf_pinecone.webp', note: '地圖上使用' },
    bubbleNet: { name: '泡泡網', img: 'images/water/items/fish_bucket.webp', note: '地圖上使用' },   // 2026-12-02
    lavaShoes: { name: '熔岩跳鞋', img: 'images/fire/tiles/hazard_lava.webp', note: '地圖上使用' },
    lemoBasket: { name: '萊莫的購物籃', img: 'images/earth/market/basket.webp', note: '地圖上使用・自己選快手補貨或忙碌午餐' },   // 2026-12-20
    railLever: { name: '彩色轉轍桿', img: 'images/items/railLever.webp', note: '地圖上使用・玩一局礦車轉軌道' },
    gemPouch: { name: '寶石小布袋', img: 'images/items/gemPouch.webp', note: '地圖上使用・玩一局分類寶石' },
    birdWhistle: { name: '啄木鳥哨子', img: 'images/items/birdWhistle.webp', note: '地圖上使用・玩一局啄木鳥幫樹抓蟲' },
    chorusBaton: { name: '小精靈指揮棒', img: 'images/items/chorusBaton.webp', note: '地圖上使用・玩一局森林合唱團' },
    woodKit: { name: '樹屋積木箱', img: 'images/items/woodKit.webp', note: '地圖上使用・玩一局疊木頭蓋樹屋' },
    trainTicket: { name: '隧道快車車票', img: 'images/items/trainTicket.webp', note: '地圖上使用・玩一局火山隧道快車' },
    fishBucket: { name: '魚桶', img: 'images/water/items/fish_bucket.webp', note: '撈到的魚存在這裡' },
    fish: { name: '魚', img: 'images/water/items/fish.webp', note: '餵小白鯨用' },
    chest: { name: '一般寶箱', img: 'images/tiles/chest.webp', open: true },
    giftMysteryChest: { name: '神祕寶箱', img: 'images/items/mystery_chest.webp', open: true },
    mysteryChest: { name: '神祕寶箱（要鑰匙）', img: 'images/items/mystery_chest.webp', open: true },
    blackBlock: { name: '奇怪的黑塊', img: 'images/fire/items/black_block.webp', note: '故事物品' },   // 火島第 30 格（不能使用）
    droneRemote: { name: '無人機遙控器', img: 'images/fire/items/drone_remote.webp', note: '只能在火島用・每天 1 次' },   // 2026-12-03 第 5 批
    droneRide: { name: '無人機載我', img: 'images/fire/items/drone_body.webp', note: '只能在火島用・每天 2 次' },
    stoneShard: { name: '古老石門碎片', img: 'images/fire/items/stone_shard.webp', note: '紀念品' },   // 2026-12-04 火島第 6 批
    flightPass: { name: '飛行學員證', icon: '🪪', note: '在土島每天多玩 1 次飛行學院（不會用掉）' },   // 2026-12-07 土島第 1 批（還沒有圖，先用圖示）
    lemoBoard2: { name: '萊莫的小板板（二）', icon: '📋', img: 'images/earth/market/lemo_board2.webp', note: '紀念品' },   // 2026-12-08 土島第 3 批；2026-12-09 換成配合第 4～6 頁的新圖 lemo_board2
    tripFood: { name: '開幕食材', icon: '🧺', note: '紀念品' },   // 2026-12-12 第 97 格四島之旅（還沒有圖，先用圖示）
    tripBook: { name: '開幕大餐尋寶書', icon: '📖', img: 'images/earth/book/book_icon.webp', note: '紀念品' },   // 2026-12-13 第 97 格（圖不放 SHELL）
    lemoDiary: { name: '萊莫的小板板', icon: '📋', img: 'images/earth/market/lemo_board.webp', note: '紀念品' }   // 2026-12-08 土島第 2 批；家長 12-08 日記改成「萊莫的小板板」（存檔欄位名不變；正式圖 lemo_board 到了再加 img，圖不在 SHELL）
  };


  /** 每日任務按鈕（一天一次打勾，再點一次取消） */
  function taskButton(t) {
    var s = t.status;
    var cls = s.doneToday ? 'done' : (s.canComplete ? '' : 'locked');
    return '<button class="task ' + cls + '" data-action="task" data-id="' + h(t.task.id) + '"' +
      (!s.doneToday && !s.canComplete ? ' disabled' : '') + '>' +
      '<span class="check" aria-hidden="true">' + (s.doneToday ? '✓' : '') + '</span>' +
      '<span class="task-name">' + h(t.task.name) +
      (s.label ? '<small>' + h(s.label) + '</small>' : '') + gradMini(route().arg, t.task.id) + '</span>' +
      '<span class="pts pos">' + h(ptsLabel(t.task)) + '</span></button>';
  }

  /** 孩子頁的加減分清單（搜尋與篩選時只重畫這一塊，輸入框不會失去焦點） */
  function renderScoreList(childId) {
    var bonus = store.getItemsFor(childId, 'bonus').filter(function (i) { return !store.isGraduated(childId, i.id); });   // 已升級的好習慣移到「已升級的好習慣」
    var penalty = store.getItemsFor(childId, 'penalty');
    if (!bonus.length && !penalty.length && !store.getItemsFor(childId, 'task').length) return '<p class="muted small">尚未設定加分或扣分項目，可到設定頁新增</p>';

    function btns(items) {
      return '<div class="score-list">' + items.map(function (i) {
        return '<button class="score-btn ' + i.kind + '" data-action="record" data-id="' + h(i.id) + '">' +
          '<span class="score-name">' + h(i.name) + (i.kind === 'bonus' ? gradMini(childId, i.id) : '') + '</span>' +
          '<span class="score-pts">' + h(ptsLabel(i)) + '</span></button>';
      }).join('') + '</div>';
    }
    // 單欄條列：維持原本依分數排列的順序，但不再插入「+2　2 項」分類標題（每列右側已有分數）
    function grouped(items) {
      return btns(groupByPoints(items).reduce(function (all, g) { return all.concat(g.items); }, []));
    }

    // 搜尋模式：同時搜尋加分與扣分
    if (ui.query.trim()) {
      var found = bonus.concat(penalty).filter(function (i) { return matchQuery(i.name, ui.query); });
      var foundTasks = store.getTodayTasks(childId).filter(function (t) { return matchQuery(t.task.name, ui.query); });
      if (!found.length && !foundTasks.length) return '<p class="muted small search-empty">找不到「' + h(ui.query.trim()) + '」相關的規定</p>';
      return '<p class="muted small">搜尋結果 ' + (found.length + foundTasks.length) + ' 項</p>' +
        (foundTasks.length ? '<div class="pts-group"><div class="pts-head pos">📋 每日任務</div><div class="tasks">' + foundTasks.map(taskButton).join('') + '</div></div>' : '') +
        (found.length ? grouped(found) : '');
    }

    var kind = ui.scoreKind === 'penalty' ? 'penalty' : 'bonus';
    var items = kind === 'bonus' ? bonus : penalty;
    var values = groupByPoints(items).map(function (g) { return g.key; });
    if (values.indexOf(ui.scorePoints) < 0) ui.scorePoints = null;
    var shown = ui.scorePoints == null ? items : items.filter(function (i) { return ptsKey(i) === ui.scorePoints; });

    var seg = '<div class="seg" role="tablist">' +
      '<button class="seg-btn bonus ' + (kind === 'bonus' ? 'active' : '') + '" data-action="score-kind" data-kind="bonus" role="tab" aria-selected="' + (kind === 'bonus') + '">👍 加分</button>' +
      '<button class="seg-btn penalty ' + (kind === 'penalty' ? 'active' : '') + '" data-action="score-kind" data-kind="penalty" role="tab" aria-selected="' + (kind === 'penalty') + '">⚠️ 扣分</button>' +
      '</div>';
    var chips = values.length > 1 ? '<div class="pts-chips">' +
      '<button class="pts-chip ' + (ui.scorePoints == null ? 'active' : '') + '" data-action="score-points" data-points="">全部</button>' +
      values.map(function (v) {
        return '<button class="pts-chip ' + kind + ' ' + (ui.scorePoints === v ? 'active' : '') + '" data-action="score-points" data-points="' + v + '">' + ptsKeyLabel(v) + '</button>';
      }).join('') + '</div>' : '';

    var list = items.length ? grouped(shown)
      : '<p class="muted small">尚未設定' + (kind === 'bonus' ? '加分' : '扣分') + '項目，可到設定頁新增</p>';
    return seg + chips + list;
  }

  function updateScoreList() {
    var el = document.getElementById('score-list');
    var childId = route().arg;
    if (el && childId) el.innerHTML = renderScoreList(childId);
  }

  function groupByDate(records) {
    var groups = [];
    records.forEach(function (r) {
      var g = groups[groups.length - 1];
      if (!g || g.date !== r.date) { g = { date: r.date, items: [] }; groups.push(g); }
      g.items.push(r);
    });
    return groups;
  }

  /** 紀錄列（點一下可修改）；showChild 時在前面顯示孩子頭像 */
  function recordRow(r, showChild) {
    var tag = { bonus: '加分', penalty: '扣分', task: '每日任務', reward: '兌換' }[r.type];
    var child = showChild ? store.getChild(r.childId) : null;
    return '<li class="rec" data-action="edit-record" data-id="' + h(r.id) + '" role="button" tabindex="0">' +
      (child ? avatar(child, 'xs') : '') +
      '<span class="rec-time">' + (r.backfill ? '補登' : timeOf(r.ts)) + '</span>' +
      '<span class="rec-name">' + (r.type === 'reward' ? '🎁 ' : '') + h(r.name) +
      ' <small class="tag tag-' + r.type + '">' + tag + '</small>' +
      (r.stars ? ' <small class="tag tag-star">⭐' + r.stars + '</small>' : '') + '</span>' +
      (r.starCost ? '<span class="pts neg">−⭐' + r.starCost + '</span></li>' : '<span class="pts ' + signClass(r.points) + '">' + signed(r.points) + '</span></li>');
  }

  // ---------- 記分總覽 ----------
  function renderReport() {
    var R = window.CGPReport;
    var rp = ui.report;
    var children = store.getChildren();
    if (rp.childId !== 'all' && !store.getChild(rp.childId)) rp.childId = 'all';
    var range = R.periodRange(rp.period, rp.anchor);
    var today = store.today();
    var isCurrent = range.start <= today && today <= range.end;
    var picked = rp.childId === 'all' ? children : [store.getChild(rp.childId)];
    var cid = rp.childId === 'all' ? null : rp.childId;

    var chips = '<div class="pts-chips">' +
      '<button class="pts-chip ' + (rp.childId === 'all' ? 'active' : '') + '" data-action="report-child" data-id="all">全部</button>' +
      children.map(function (c) {
        return '<button class="pts-chip ' + (rp.childId === c.id ? 'active' : '') + '" data-action="report-child" data-id="' + h(c.id) + '">' + h(c.name) + '</button>';
      }).join('') + '</div>';
    var seg = '<div class="seg seg3">' + [['day', '日'], ['week', '週'], ['month', '月']].map(function (x) {
      return '<button class="seg-btn ' + (rp.period === x[0] ? 'active' : '') + '" data-action="report-period" data-kind="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>';
    var nav = '<div class="period-nav">' +
      '<button class="icon-btn" data-action="report-nav" data-kind="' + range.prev + '" aria-label="上一期">‹</button>' +
      '<div class="period-label"><b>' + h(range.label) + '</b>' +
      (isCurrent ? '' : '<button class="btn link small" data-action="report-nav" data-kind="' + today + '">回到' + ({ day: '今天', week: '本週', month: '本月' }[rp.period]) + '</button>') + '</div>' +
      '<button class="icon-btn" data-action="report-nav" data-kind="' + range.next + '" aria-label="下一期"' + (range.next > today ? ' disabled' : '') + '>›</button></div>';

    // 統計卡
    var cards = picked.map(function (c) {
      var s = R.summarize(store, c.id, range.start, range.end);
      function cell(label, v, cls) { return '<div class="stat"><span>' + label + '</span><b class="' + cls + '">' + v + '</b></div>'; }
      return '<div class="stat-card"><div class="stat-head">' + avatar(c, 'sm') + '<b>' + h(c.name) + '</b>' +
        '<span class="muted small">目前 ' + num(store.getTotal(c.id)) + ' 點</span></div>' +
        '<div class="stat-grid">' +
        cell('淨得分', signed(s.net), signClass(s.net) + ' big') +
        cell('加分', signed(s.bonus), 'pos') +
        cell('扣分', String(s.penalty), s.penalty ? 'neg' : 'zero') +
        cell('兌換', s.reward ? '-' + s.reward : '0', s.reward ? 'neg' : 'zero') +
        cell('⭐ 星星', String(s.stars), 'zero') +
        cell('記分天數', s.days + ' 天', 'zero') +
        '</div></div>';
    }).join('');

    // 規則排行
    function rankList(kind) {
      var rows = R.ranking(store, cid, range.start, range.end, kind, 5);
      if (!rows.length) return '<p class="muted small">沒有紀錄</p>';
      return '<ol class="rank">' + rows.map(function (x) {
        return '<li><span class="rank-name">' + h(x.name) + '</span><span class="muted small">' + x.count + ' 次</span>' +
          '<b class="' + signClass(x.points) + '">' + signed(x.points) + '</b></li>';
      }).join('') + '</ol>';
    }
    var rank = '<div class="rank-wrap"><div><h3 class="pos">👍 加分最多</h3>' + rankList('bonus') + '</div>' +
      '<div><h3 class="neg">⚠️ 扣分最多</h3>' + rankList('penalty') + '</div></div>';

    // 任務完成率
    var comp = picked.map(function (c) {
      var rows = R.taskCompletion(store, c.id, range.start, range.end);
      return '<div class="comp-child">' + (picked.length > 1 ? '<div class="stat-head">' + avatar(c, 'xs') + '<b>' + h(c.name) + '</b></div>' : '') +
        (rows.length ? '<ul class="comp">' + rows.map(function (x) {
          var pct = x.rate == null ? 0 : Math.round(x.rate * 100);
          return '<li><span class="comp-name">' + h(x.task.name) + '</span><span class="comp-bar"><i style="width:' + pct + '%"></i></span>' +
            '<span class="comp-val">' + h(x.label) + '</span></li>';
        }).join('') + '</ul>' : '<p class="muted small">這段期間沒有每日任務</p>') + '</div>';
    }).join('');

    // 每日明細
    var recs = store.getRecordsBetween(cid, range.start, range.end);
    var detail = recs.length ? '<ul class="records">' + groupByDate(recs).map(function (g) {
      var net = g.items.reduce(function (sum, r) { return r.type === 'reward' ? sum : sum + r.points; }, 0);
      return '<li class="rec-date"><span>' + h(dateLabel(g.date)) + '</span>' +
        (cid ? '<span class="' + signClass(net) + '">當日 ' + signed(net) + '</span>' : '') + '</li>' +
        g.items.map(function (r) { return recordRow(r, !cid); }).join('');
    }).join('') + '</ul>' : '<p class="muted small">這段期間沒有紀錄</p>';

    return sky(mascotLink(false) + plaque('記分總覽') + gear(), true) +
      '<main class="page report">' +
      '<div class="report-controls">' + chips + seg + nav + '</div>' +
      '<section><h2>📈 統計</h2><div class="stat-cards">' + cards + '</div></section>' +
      '<section><h2>🏆 規則排行</h2>' + rank + '</section>' +
      '<section><h2>✅ 每日任務完成率</h2>' + comp + '</section>' +
      '<section><div class="section-head"><h2>🗓️ 每日明細</h2>' +
      '<button class="btn small primary" data-action="backfill">＋ 補登</button></div>' +
      '<p class="muted small">點任何一筆可以修改點數、日期、孩子或刪除。</p>' + detail + '</section>' +
      '</main>';
  }

  function renderSettings(tab) {
    var tabs = SETTINGS_TABS.map(function (t) {
      return '<a class="tab ' + (t[0] === tab ? 'active' : '') + '" href="#rules-' + t[0] + '">' + t[1] + '</a>';
    }).join('');
    var body;
    if (tab === 'children') body = settingsChildren();
    else if (tab === 'reward') body = settingsRewards();
    else if (tab === 'challenge') body = settingsChallenges();
    else if (tab === 'backup') body = settingsBackup();
    else if (tab === 'blessing') body = settingsBlessing();
    else if (tab === 'scale') body = settingsScale();
    else if (tab === 'limits') body = settingsLimits();
    else if (tab === 'task') { tab = 'bonus'; body = settingsItems('bonus'); } // 舊網址相容
    else if (KIND_LABELS[tab]) body = settingsItems(tab);
    else body = settingsChildren();

    return '<header class="topbar">' +
      '<a class="icon-btn" href="#home" aria-label="回首頁">‹</a>' +
      '<h1>計分規則設定</h1>' + ddTipBtn(tab) + '</header>' +
      '<nav class="tabs">' + tabs + '</nav>' +
      '<main class="page">' + ddTipPanel(tab) + body + '</main>';
  }

  function settingsChildren() {
    var replay = '<p class="tour-replay-row"><button type="button" class="btn small" data-action="tour-replay">📖 再看一次新手導覽</button> <button type="button" class="btn small" data-action="coach-replay">🎲 冒險教學再看一次</button>' +
      (store.data.flags.tipsDone ? ' <button type="button" class="btn small" data-action="tips-show">🧭 首頁重新顯示新手任務</button>' : '') + '</p>';
    var list = store.getChildren().map(function (c) {
      return '<li class="row">' + avatar(c, 'sm') +
        '<span class="row-main"><b>' + h(c.name) + ' ' + (c.badge ? h(c.badge) : '') + '</b><small>' + h((c.title ? c.title + ' ' : '') + 'Lv.' + store.getLevel(c.id).level) +
        '・目前 ' + num(store.getTotal(c.id)) + ' 點' + (c.weeklyGoal ? '・每週目標 ' + num(c.weeklyGoal) : '') + '・起始 ' + c.startPoints + '</small></span>' +
        (store.getSettlement(c.id) ? '<button class="btn small" data-action="resettle-day" data-id="' + h(c.id) + '">重新結算今天</button>' : '') +
        '<button class="btn small" data-action="reset-limits" data-id="' + h(c.id) + '">重置今天上限</button>' +
        (store.isAdventureEnded(c.id) ? '<button class="btn small" data-action="reopen-day" data-id="' + h(c.id) + '">解除今天的結束</button>' : '') +
        '<button class="btn small" data-action="edit-child" data-id="' + h(c.id) + '">編輯</button>' +
        '<button class="btn small danger" data-action="delete-child" data-id="' + h(c.id) + '">刪除</button></li>';
    }).join('');
    // 2026-11-18 家長：有了試玩模式，各關的小預覽按鈕拿掉；試玩用「測試」孩子（⭐1000、不受每日上限）
    var testers = store.getChildren().filter(function (c) { return c.tester; });
    var firePreview = GAME.FIRE_OPEN ? '' : '<section class="card water-preview" data-testid="fire-preview"><h2>🌋 火島預覽（施工中，只限這台裝置）</h2>' +
      '<p class="muted small">打開後這台裝置的火島會開放：水島通關後下一擲出發到火島。目前可以走全部 100 格（S3、S4 先用草圖），劇情還沒做。孩子如果也用這台裝置，預覽期間也看得到火島。</p>' +
      '<button type="button" class="btn block' + (GAME.FIRE_TRIAL ? '' : ' primary') + '" data-action="fire-trial">' + (GAME.FIRE_TRIAL ? '關閉火島預覽' : '打開火島預覽') + '</button>' +
      (GAME.FIRE_TRIAL ? (testers.length ? '' : '<button type="button" class="btn block" data-action="tester-add">＋ 建立測試孩子（⭐1000）</button>') +
        '<div class="wp-grid">' + testers.map(function (c) { return '<button type="button" class="btn small" data-action="fire-teleport" data-id="' + h(c.id) + '">🌋 傳送「' + h(c.name) + '」到火島第 0 格</button>'; }).join('') + '</div>' : '') +
      '</section>';
    // 2026-12-06 土島預覽（第 0 批骨架＋第一、二章）：比照火島預覽，只限這台裝置
    var earthPreview = GAME.EARTH_OPEN ? '' : '<section class="card water-preview" data-testid="earth-preview"><h2>🏜️ 土島預覽（施工中，只限這台裝置）</h2>' +
      '<p class="muted small">打開後這台裝置的土島會開放：火島通關後下一擲搭火箭降落土島。目前有 4 張正式地圖、沙塵暴、第 0 格前進基地＋第二章、第 20／30／40 格飛行學院、第 45 格遇見萊莫、第 50／55 格萊莫的超市、沿路短句；第 65 格以後的關卡還沒做（先不擋路）。孩子如果也用這台裝置，預覽期間也看得到土島。</p>' +
      // 2026-12-08 家長：試玩入口放進設定（不存檔、不給星星）
      '<div class="wp-grid" data-testid="earth-tryouts"><a class="btn small" href="#academy-test">🛩️ 飛行學院試玩（三項訓練）</a><a class="btn small" href="#market-test">🛒 萊莫的超市試玩（第 50、55、65 格）</a><a class="btn small" href="#kitchen-test">🍲 小莉的料理教室試玩（第 78 格）</a><a class="btn small" href="#resto-test">🍽️ 綠洲餐廳試玩（第 95 格）</a><a class="btn small" href="#trip-test">📖 開幕大餐尋寶書試玩（第 97 格火島頁、水島頁、木島頁、金島頁）</a><a class="btn small" href="#climb-test">🪵 爬樹洞試玩（12 層）</a><a class="btn small" href="#wake-test">⏰ 幫小齒起床出門試玩（金島頁第 10 格）</a><a class="btn small" href="#tea-test">🧋 做黃金珍珠奶茶試玩（第 97 格第 5 天）</a><a class="btn small" href="#xmas-test" data-testid="xmas-try">🎄 聖誕活動試玩（假裝今天是 12-24～1-1）</a><a class="btn small" href="#cook-test" data-testid="cook-try">🍳 我的餐廳開店做菜試玩（烤肉、蛋糕、章魚燒）</a><a class="btn small" href="#finale-test" data-testid="finale-try">🎉 綠洲餐廳正式開幕試玩（第 100 格）</a><a class="btn small" href="#railgame-test" data-testid="railgame-try">🚃 礦車轉軌道試玩（金島第 30 格，新遊戲）</a><a class="btn small" href="#gemsort-test" data-testid="gemsort-try">💎 分類寶石試玩（金島第 48 格，新遊戲）</a><a class="btn small" href="#woodpecker-test" data-testid="woodpecker-try">🐦 啄木鳥幫樹抓蟲試玩（木島第 20 格，新遊戲）</a><a class="btn small" href="#chorus-test" data-testid="chorus-try">🎶 森林合唱團試玩（木島第 50 格，新遊戲）</a><a class="btn small" href="#treehouse-test" data-testid="treehouse-try">🏠 疊木頭蓋樹屋試玩（木島第 59 格，新遊戲）</a></div>' +
      '<button type="button" class="btn block' + (GAME.EARTH_TRIAL ? '' : ' primary') + '" data-action="earth-trial">' + (GAME.EARTH_TRIAL ? '關閉土島預覽' : '打開土島預覽') + '</button>' +
      (GAME.EARTH_TRIAL ? (testers.length ? '' : '<button type="button" class="btn block" data-action="tester-add">＋ 建立測試孩子（⭐1000）</button>') +
        '<div class="wp-grid">' + testers.map(function (c) { return '<button type="button" class="btn small" data-action="earth-teleport" data-id="' + h(c.id) + '">🏜️ 傳送「' + h(c.name) + '」到土島第 0 格（從火箭降落開始）</button>'; }).join('') + '</div>' : '') +
      '</section>';
    var preview = GAME.WATER_OPEN ? firePreview + earthPreview : '<section class="card water-preview"><h2>🧪 水島試玩模式（只限這台裝置）</h2>' +
      '<p class="muted small">打開後這台裝置的水島會開放。建立「測試」孩子（送 ⭐1000、不受每日擲骰與道具上限、不用先結算），傳送到水島第 0 格，就能從頭玩到結尾。孩子如果也用這台裝置，試玩期間他們也看得到水島；試完請關掉並刪除測試孩子。</p>' +
      '<button type="button" class="btn block' + (GAME.WATER_TRIAL ? '' : ' primary') + '" data-action="water-trial">' + (GAME.WATER_TRIAL ? '關閉水島試玩模式' : '打開水島試玩模式') + '</button>' +
      (GAME.WATER_TRIAL ? (testers.length ? '' : '<button type="button" class="btn block" data-action="tester-add">＋ 建立測試孩子（⭐1000）</button>') +
        '<div class="wp-grid">' + testers.map(function (c) { return '<button type="button" class="btn small" data-action="water-teleport" data-id="' + h(c.id) + '">🏝️ 傳送「' + h(c.name) + '」到水島第 0 格</button>'; }).join('') + '</div>' : '') +
      '</section>';
    return replay + '<ul class="rows">' + (list || '<li class="muted">還沒有孩子</li>') + '</ul>' +
      '<button class="btn primary block" data-action="add-child">＋ 新增孩子</button>' + preview;
  }

  function settingsItems(kind) {
    var hint = kind === 'bonus'
      ? '勾選「📋 每日任務」的加分項目會放在孩子頁最上方的常用區，一天打勾一次（可設每日、平日、週末、指定星期、每週 N 次或單次）。每個孩子的完成狀態各自獨立。'
      : (kind === 'penalty' ? '扣分項目輸入正數即可，系統會自動以負數記錄。' : '');
    var count = itemsForTab(kind).length;
    return (hint ? '<p class="muted small">' + hint + '</p>' : '') +
      (count > 5 ? '<input type="search" id="settings-search" class="search" data-search="settings" placeholder="🔍 搜尋' + KIND_LABELS[kind] + '" ' +
        'autocomplete="off" value="' + h(ui.settingsQuery) + '">' : '') +
      '<div id="settings-list">' + settingsItemList(kind) + '</div>' +
      '<button class="btn primary block" data-action="add-item" data-kind="' + kind + '">＋ 新增' + KIND_LABELS[kind] + '</button>';
  }

  /** 設定頁「加分」分頁同時列出一般加分與每日任務 */
  function itemsForTab(kind) {
    return kind === 'bonus' ? store.getItems('task').concat(store.getItems('bonus')) : store.getItems(kind);
  }

  function settingsItemList(kind) {
    var all = itemsForTab(kind);
    if (!all.length) return '<ul class="rows"><li class="muted">尚未建立</li></ul>';
    var items = all.filter(function (i) { return matchQuery(i.name, ui.settingsQuery); });
    if (!items.length) return '<ul class="rows"><li class="muted">找不到「' + h(ui.settingsQuery.trim()) + '」</li></ul>';
    items.sort(function (a, b) {
      var ta = a.kind === 'task' ? 0 : 1, tb = b.kind === 'task' ? 0 : 1;
      return ta - tb || (ta ? byPoints(a, b) : 0);
    });
    var lastPts = null;
    var list = items.map(function (i) {
      var isTask = i.kind === 'task';
      var meta = childIdsText(i.childIds) + (isTask ? '・📋 ' + freqText(i.frequency) : '');
      var head = '';
      var key = isTask ? 'task' : ptsKey(i);
      if (key !== lastPts) {
        lastPts = key;
        head = '<li class="rows-head ' + (isTask ? 'pos' : ptsKeyClass(key, i.kind)) + '">' + (isTask ? '📋 每日任務' : ptsKeyLabel(key)) + '</li>';
      }
      key = ptsKey(i);
      return head + '<li class="row"><span class="row-main"><b>' + h(i.name) +
        ' <span class="pts ' + ptsKeyClass(key, i.kind) + '">' + h(ptsLabel(i)) + '</span></b>' +
        '<small>' + h(meta) + '</small></span>' +
        '<button class="btn small" data-action="edit-item" data-id="' + h(i.id) + '">編輯</button>' +
        '<button class="btn small danger" data-action="delete-item" data-id="' + h(i.id) + '">刪除</button></li>';
    }).join('');
    return '<ul class="rows">' + list + '</ul>';
  }

  function settingsChallenges() {
    var list = store.getChallenges().map(function (ch) {
      var item = ch.itemId ? store.getItem(ch.itemId) : null;
      var what = ch.metric === 'net' ? '本週淨得分達 ' + ch.target + ' 點' : '「' + (item ? item.name : '規則已刪除') + '」' + ch.target + (item && item.kind === 'task' ? ' 天' : ' 次');
      var reward = (ch.rewardPoints ? '+' + ch.rewardPoints + ' 點' : '') + (ch.rewardStars ? ' ⭐' + ch.rewardStars : '');
      return '<li class="row"><span class="row-main"><b>🏆 ' + h(ch.name) + '</b><small>' + h(what + '・獎勵 ' + (reward || '無') + '・' + childIdsText(ch.childIds)) + '</small></span>' +
        '<button class="btn small" data-action="edit-challenge" data-id="' + h(ch.id) + '">編輯</button>' +
        '<button class="btn small danger" data-action="delete-challenge" data-id="' + h(ch.id) + '">刪除</button></li>';
    }).join('');
    return '<p class="muted small">每週一重新計算。孩子達成後，在「挑戰」分頁按「領取」，獎勵會記成一筆加分。</p>' +
      '<ul class="rows">' + (list || '<li class="muted">尚未建立</li>') + '</ul>' +
      '<button class="btn primary block" data-action="add-challenge">＋ 新增挑戰</button>';
  }

  function openChallengeForm(ch) {
    var c = ch || { name: '', childIds: 'all', metric: 'item', itemId: null, target: 3, rewardPoints: 20, rewardStars: 0 };
    var opts = [['task', '📋 每日任務（以天數計）'], ['bonus', '加分（以次數計）']].map(function (k) {
      var items = store.getItems(k[0]).slice().sort(byPoints);
      if (!items.length) return '';
      return '<optgroup label="' + k[1] + '">' + items.map(function (i) {
        return '<option value="' + h(i.id) + '"' + (i.id === c.itemId ? ' selected' : '') + '>' + h(i.name) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    var fields =
      '<label class="field">挑戰名稱<input type="text" name="name" maxlength="30" required placeholder="例如：本週主動幫忙 3 次" value="' + h(c.name) + '"></label>' +
      '<label class="field">挑戰類型<select name="metric">' +
      '<option value="item"' + (c.metric === 'item' ? ' selected' : '') + '>某條規則本週達成 N 次／天</option>' +
      '<option value="net"' + (c.metric === 'net' ? ' selected' : '') + '>本週淨得分達到 N 點</option></select></label>' +
      '<label class="field" data-show-when="metric=item">要達成的規則<select name="itemId">' + opts + '</select></label>' +
      '<label class="field">目標 N<input type="number" name="target" min="1" step="1" inputmode="numeric" required value="' + c.target + '"></label>' +
      '<label class="field">獎勵點數<input type="number" name="rewardPoints" min="0" step="1" inputmode="numeric" value="' + c.rewardPoints + '"></label>' +
      '<label class="field">獎勵能量星星<input type="number" name="rewardStars" min="0" step="1" inputmode="numeric" value="' + c.rewardStars + '">' +
      '<small class="muted">Phase 1 只記錄，冒險功能推出後才會發放。</small></label>' +
      childPicker(c.childIds);
    openModal(ch ? '編輯挑戰' : '新增挑戰', fields, function (fd) {
      var data = {
        name: fd.get('name'), metric: fd.get('metric'), itemId: fd.get('itemId') || null,
        target: fd.get('target'), rewardPoints: fd.get('rewardPoints'), rewardStars: fd.get('rewardStars'),
        childIds: fd.get('scope') === 'all' ? 'all' : fd.getAll('childIds')
      };
      if (ch) store.updateChallenge(ch.id, data);
      else store.addChallenge(data);
      toast('已儲存');
    });
    syncConditional();
  }

  /** 首頁大按鈕：先選孩子再進入 */


  function settingsRewards() {
    var list = store.getRewards().map(function (r) {
      return '<li class="row"><span class="row-main"><b>' + (r.currency === 'stars' ? '⭐ ' : '🎁 ') + h(r.name) + '</b><small>需要 ' + r.cost + (r.currency === 'stars' ? ' 顆能量星星' : ' 點') + '</small></span>' +
        '<button class="btn small" data-action="edit-reward" data-id="' + h(r.id) + '">編輯</button>' +
        '<button class="btn small danger" data-action="delete-reward" data-id="' + h(r.id) + '">刪除</button></li>';
    }).join('');
    return '<p class="muted small">每個獎勵可以選用「生活點數」或「能量星星」兌換。能量星星是孩子在冒險世界賺到的星星，換現實獎勵後會從星星餘額扣除。</p>' +
      '<ul class="rows">' + (list || '<li class="muted">尚未建立</li>') + '</ul>' +
      '<button class="btn primary block" data-action="add-reward">＋ 新增獎勵</button>';
  }

  // ---------- 家庭點數尺度（2026-11-24 家長）：表現不錯的一天大約拿幾分；倍率＝typicalDay / 200 ----------
  /** 換算預覽文字 */
  function scalePreview(td) {
    var pv = store.previewScale(td), wings = pv.sp(GAME.TREASURES.filter(function (t) { return t.id === 'wings'; })[0].price);
    return '表現不錯的一天（' + pv.typicalDay + ' 分）約可換 <b>⭐' + pv.stars + '</b>；飛行翼需要 <b>' + wings + ' 點</b>、每 <b>' + pv.level + ' 分</b>升 1 級、' +
      '累計 +' + pv.sp(500) + ' 分送黃金鑰匙、特殊任務 +' + pv.special + ' 點。';
  }
  /** 尺度選擇區塊（設定頁與新手詢問共用） */
  function scalePicker(td) {
    var presets = window.CGP.SCALE_PRESETS, isPreset = presets.some(function (x) { return x.typicalDay === td; });
    return '<div class="scale-picker" data-testid="scale-picker">' + presets.map(function (x) {
      return '<label class="scale-opt"><input type="radio" name="scale" value="' + x.typicalDay + '"' + (x.typicalDay === td ? ' checked' : '') + '><span><b>' + x.label + '</b><small>約 ' + x.typicalDay + ' 分</small></span></label>';
    }).join('') +
      '<label class="scale-opt"><input type="radio" name="scale" value="custom"' + (isPreset ? '' : ' checked') + '><span><b>自訂</b><small><input type="number" id="scale-custom" min="1" step="1" inputmode="numeric" value="' + td + '" aria-label="自訂每天大約幾分"> 分</small></span></label></div>' +
      '<p class="scale-preview" id="scale-preview">' + scalePreview(td) + '</p>';
  }
  function pickedScale(root) {
    var r = root.querySelector('input[name=scale]:checked');
    return r && r.value === 'custom' ? Math.max(1, Math.round(Number(root.querySelector('#scale-custom').value) || 0)) : Number(r ? r.value : 200);
  }
  function bindScalePicker(root) {
    function upd() { root.querySelector('#scale-preview').innerHTML = scalePreview(pickedScale(root)); }
    root.addEventListener('change', upd); root.addEventListener('input', function (e) { if (e.target.id === 'scale-custom') { root.querySelector('input[name=scale][value=custom]').checked = true; upd(); } });
  }
  function settingsScale() {
    var td = store.getTypicalDay();
    return '<section class="panel scale-panel" data-testid="scale"><h2>📏 家庭點數尺度</h2>' +
      '<p class="muted small">「表現不錯的一天，大約會拿幾分？」App 會依照它換算能量星星、寶物價格、里程碑、等級和特殊任務的點數。家長自己設定的加扣分、任務、獎勵、挑戰不會改變。</p>' +
      scalePicker(td) +
      '<p class="muted small">改了只影響之後：已結算的星星、已兌換的寶物、已發的獎勵都不變；里程碑從現在的累計分數重新起算、等級只升不降。</p>' +
      '<button class="btn primary block" data-action="save-scale">儲存</button></section>';
  }
  /** 新家庭新增第一個孩子時問一次（舊使用者不問） */
  function scaleAsk() {
    return new Promise(function (resolve) {
      confirmEl.innerHTML = '<div class="confirm-box scale-box" data-testid="scale-ask"><h2>📏 你們家的點數習慣</h2><p class="muted small">表現不錯的一天，孩子大約會拿幾分？（之後可以在 設定 → 點數尺度 修改）</p>' +
        scalePicker(200) + '<div class="modal-actions"><button type="button" class="btn primary" data-yes>就這樣</button></div></div>';
      bindScalePicker(confirmEl);
      confirmEl.querySelector('[data-yes]').onclick = function () {
        try { store.setTypicalDay(pickedScale(confirmEl), { firstAsk: true, seedRescale: true }); } catch (err) { toast(err.message, 'neg'); }
        if (confirmEl.open) confirmEl.close(); render(); resolve();
      };
      if (!confirmEl.open) confirmEl.showModal();
    });
  }
  /** 設定 → 冒險上限：冒險世界各項每日使用上限（0～10，全部孩子共用；2026-11-09 家長決定） */
  var LIMIT_ROWS = [
    ['dice', '🎲 每日擲骰次數', '設 0：今天不能擲骰（只能用道具前進）'],
    ['minigame', '🎮 小遊戲次數（停在小遊戲格）', '用完後再停到小遊戲格，會轉成神祕寶箱'],
    ['move', '🛼 前進道具（溜冰鞋＋飛行翼合計）', ''],
    ['door', '🚪 傳送門', ''],
    ['magic', '✨ 神奇骰子', ''],
    ['starCall', '🌠 星星呼喚', ''],
    ['pineHide', '🌰 松果躲躲', ''],
    ['bubbleNet', '🫧 泡泡網（撈魚）', ''],
    ['lavaShoes', '🌋 熔岩跳鞋（熔岩跳跳路）', '火島開放後才買得到'],
    ['lemoBasket', '🧺 萊莫的購物籃（快手補貨／忙碌午餐）', '土島開放後才買得到'],   // 2026-12-20
    ['railLever', '🎛️ 彩色轉轍桿（礦車轉軌道）', '完成金島第 30 格後才買得到'],
    ['gemPouch', '💎 寶石小布袋（分類寶石）', '完成金島第 48 格後才買得到'],
    ['birdWhistle', '🐦 啄木鳥哨子（啄木鳥幫樹抓蟲）', '完成木島第 20 格後才買得到'],
    ['chorusBaton', '🎵 小精靈指揮棒（森林合唱團）', '完成木島第 50 格後才買得到'],
    ['woodKit', '🪵 樹屋積木箱（疊木頭蓋樹屋）', '完成木島第 59 格後才買得到'],
    ['trainTicket', '🎫 隧道快車車票（火山隧道快車）', '完成火島第 80 格後才買得到'],
    ['beluga', '🐳 小白鯨載著前進（水島）', '餵過小白鯨後才有，不用骰子、不算擲骰次數'],
    ['sub', '🚤 潛水艇（水島）', ''],
    ['shoes', '👟 魔法鞋（自選 1～6 步）', '不占擲骰和前進道具次數'],
    ['remote', '🚁 無人機遙控器（火島）', '第 80 格第 2 天拿到；和小遊戲格分開算'],   // 2026-12-03 第 5 批
    ['droneRide', '🚁 無人機載我（火島）', '無人機遊戲過關得到；沒用完的留在背包']   // 2026-12-27 家長
  ];
  function settingsLimits() {
    var L = store.getLimits(), D = window.CGP.DEFAULT_LIMITS, max = window.CGP.LIMIT_MAX;
    return '<section class="panel limits-panel" data-testid="limits"><h2>⏱️ 冒險世界每日上限</h2>' +
      '<p class="limits-tip">冒險世界是好表現的獎勵，不是主角。建議替每一項設定合理的每日上限，讓孩子玩得開心又不會過度沉迷；想調高之前，先和孩子約定好每天玩多久。</p>' +
      '<ul class="rows limits-rows">' + LIMIT_ROWS.map(function (r) {
        var v = L[r[0]];
        return '<li class="row limit-row" data-key="' + r[0] + '"><span class="row-main"><b>' + r[1] + '</b><small>預設 ' + D[r[0]] + (r[2] ? '・' + r[2] : '') + '</small></span>' +
          '<span class="stepper"><button type="button" class="btn small" data-action="limit-step" data-key="' + r[0] + '" data-d="-1" aria-label="減少"' + (v <= 0 ? ' disabled' : '') + '>－</button>' +
          '<b class="limit-val' + (v !== D[r[0]] ? ' changed' : '') + '" data-testid="limit-' + r[0] + '">' + v + '</b>' +
          '<button type="button" class="btn small" data-action="limit-step" data-key="' + r[0] + '" data-d="1" aria-label="增加"' + (v >= max ? ' disabled' : '') + '>＋</button></span></li>';
      }).join('') + '</ul>' +
      '<p class="muted small">每天 0～' + max + ' 次，全部孩子共用；改完當天就生效，已經用掉的次數照算。「再來 3 次」的額外次數另外計算。</p>' +
      '<button class="btn block" data-action="limits-reset">↩️ 全部恢復預設</button></section>' + settingsTunnel() + settingsVideo();
  }
  /** 火山隧道快車：家長先解鎖（2026-12-03；第 5 批劇情上線後，孩子在第 80 格第 2 天搭過也會自動解鎖） */
  /** 2026-12-22 AI 短影片開關（存在這台裝置；docs/VIDEO_PLAN.md 2-5） */
  function settingsVideo() {
    if (!window.CGPVideo) return '';
    var on = CGPVideo.enabled(), dev = CGPVideo.deviceOk();
    return '<section class="panel" data-testid="video-setting"><h2>🎬 播放劇情動畫</h2>' +
      '<p class="muted small">搭阿翔專機等劇情過場會播一小段動畫（沒有聲音，第一次會先下載）。關掉就改回原本的圖片演出。只影響這台裝置。</p>' +
      '<button class="btn block' + (on ? '' : ' primary') + '" data-action="video-toggle" data-on="' + (on ? '0' : '1') + '">' + (on ? '⏸️ 關閉劇情動畫' : '▶️ 打開劇情動畫') + '</button>' +
      '<p class="muted small">目前：' + (on ? '打開' : '關閉') + (on && !dev ? '（這台裝置設定了減少動態效果或省流量，所以不會自動播）' : '') + '</p></section>';
  }
  function settingsTunnel() {
    if (!GAME.fireOn) return '';
    var on = !!(store.data.settings && store.data.settings.tunnelUnlock);
    return '<section class="panel" data-testid="tunnel-unlock"><h2>🚙 火山隧道快車</h2>' +
      '<p class="muted small">火島的新小遊戲（3D 跑酷）。打開後，火島的小遊戲格一半會是「熔岩跳跳路」、一半是「火山隧道快車」；開始時可以選一般挑戰或王者挑戰（大人難度）。一樣算每天的小遊戲次數。</p>' +
      '<button class="btn block' + (on ? '' : ' primary') + '" data-action="tunnel-unlock" data-on="' + (on ? '0' : '1') + '">' + (on ? '🔒 關閉（只玩熔岩跳跳路）' : '🔓 先解鎖火山隧道快車') + '</button>' +
      '<p class="muted small">目前：' + (on ? '已解鎖' : '還沒解鎖') + '</p></section>';
  }

  function settingsBackup() {
    var d = store.data;
    var snaps = store.getSnapshots();
    var today = store.today();
    var snapRows = snaps.map(function (x) {
      var t = new Date(x.ts), hm = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
      var label = x.kind === 'before' ? '↩️ 還原前的狀態（' + shortDate(x.date) + ' ' + hm + '）'
        : '📅 ' + shortDate(x.date) + '（' + '日一二三四五六'.charAt(CGP.parseDateKey(x.date).getDay()) + '）' + (x.date === today ? '今天開始時' : '開始時');
      return '<li class="row snap-row" data-snap="' + h(x.id) + '"><span class="row-main"><b>' + label + '</b>' +
        '<small>' + (x.summary ? x.summary.children + ' 位孩子・' + x.summary.records + ' 筆紀錄' : '') + '</small></span>' +
        '<button class="btn small" data-action="restore-snap" data-id="' + h(x.id) + '">還原</button>' +
        '<button class="btn small danger" data-action="delete-snap" data-id="' + h(x.id) + '" aria-label="刪除這份備份">刪除</button></li>';
    }).join('');
    return '<div class="card restore-card" data-testid="restore"><h2>♻️ 還原資料</h2>' +
      '<p class="muted small">App 每天第一次打開時會自動備份，保留最近 7 天（另外最多 1 份「還原前的狀態」），超過會自動刪除；不需要的也可以按「刪除」。還原會讓<b>整個 App 回到那時的狀態</b>（點數紀錄、星星、冒險進度、背包都會回去）；還原前會先自動備份目前狀態，按錯可以再還原回來。</p>' +
      '<ul class="rows">' + (snapRows || '<li class="muted">還沒有自動備份</li>') + '</ul>' +
      '<h3>📥 載入備份檔（覆蓋全部資料）</h3><p class="muted small">選擇先前匯出的 JSON 備份檔，<b>取代</b>目前所有資料。覆蓋前會先自動備份目前狀態。</p>' +
      '<label class="btn block file-btn">選擇備份 JSON 檔<input type="file" accept="application/json,.json" data-action="import" hidden></label></div>' +
      archiveCard() +
      '<div class="card">' +
      '<h2>📤 匯出備份</h2><p class="muted small">下載包含所有孩子、規則、獎勵與紀錄的 JSON 檔。</p>' +
      '<button class="btn primary block" data-action="export">匯出 JSON</button></div>' +
      '<div class="card"><h2>📋 匯入規則表（CSV／JSON）</h2>' +
      '<p class="muted small">用 Excel 或 Google 試算表整理規則，存成 CSV 後在這裡匯入。' +
      '<b>點數紀錄全部保留</b>；已有的規則會依「規則ID」更新分數、頻率、適用孩子，新的規則會新增。' +
      '孩子依名稱對應。檔案裡沒有的規則不會被刪除。</p>' +
      '<label class="btn primary block file-btn">選擇 CSV 或 JSON 檔<input type="file" accept=".csv,text/csv,application/json,.json,text/plain" data-action="import-rules" hidden></label>' +
      '<p class="muted small">先匯出目前的規則表，用 Excel 修改後再匯入最方便（同一個規則ID會更新原本的規則，不會重複新增）。</p>' +
      '<button class="btn block" data-action="export-rules">📄 匯出目前規則表（CSV）</button></div>' +
      '<p class="muted small center">App 版本：' + APP_VERSION + '</p>' +
      '<p class="muted small center">目前資料：' + d.children.length + ' 位孩子・' + d.items.length + ' 個規則・' +
      d.rewards.length + ' 個獎勵・' + d.records.length + ' 筆紀錄</p>';
  }

  /** 設定 → 備份：封存舊紀錄（只封存生活紀錄；點數、等級、成就不變） */
  function archiveCard() {
    var max = store.getArchiveMaxCutoff();
    var cut = ui.archiveCut && ui.archiveCut <= max ? ui.archiveCut : store.getArchiveDefaultCutoff();
    var n = store.getArchivePlan(cut).count;
    var carried = Object.keys(store.data.carry || {}).map(function (cid) {
      var c = store.data.carry[cid], ch = store.getChild(cid);
      return ch && (c.count || c.advCount) ? h(ch.name) + '：' + (c.count + c.advCount) + ' 筆（' + shortDate(c.until) + ' 以前）' : '';
    }).filter(Boolean);
    return '<div class="card archive-card" data-testid="archive"><h2>📦 封存舊紀錄</h2>' +
      '<p class="muted small">使用很久以後資料會越來越大。可以把<b>某天以前的生活加扣分紀錄與冒險紀錄</b>（擲骰、道具、星星收支、結算、小遊戲）存成檔案，再從手機移除。' +
      '<b>目前點數、等級、累計得分、能量星星、成就都不會改變</b>；只是紀錄頁和冒險大廳看不到那些舊明細。本週與本月的紀錄不能封存；冒險位置、背包、地圖上的寶箱不受影響。</p>' +
      '<label class="field">封存這一天以前的紀錄<input type="date" id="archive-date" max="' + max + '" value="' + cut + '"></label>' +
      '<p class="small archive-count" data-testid="archive-count">' + (n ? '會封存 <b>' + n + '</b> 筆（' + shortDate(cut) + ' 以前）' : '這一天以前沒有可以封存的紀錄') + '</p>' +
      '<button class="btn block danger" data-action="archive"' + (n ? '' : ' disabled') + '>📦 匯出封存檔並移除舊紀錄</button>' +
      (carried.length ? '<p class="muted small">已封存：' + carried.join('、') + '</p>' : '') + '</div>';
  }
  /** 封存：先下載封存檔（被移除的紀錄），再從手機移除 */
  function doArchive() {
    var cut = (document.getElementById('archive-date') || {}).value || '';
    var plan = store.getArchivePlan(cut);
    if (!plan.count) { toast('這一天以前沒有可以封存的紀錄', 'neg'); return; }
    confirmThen('封存 ' + shortDate(cut) + ' 以前的 ' + plan.count + ' 筆紀錄？（生活 ' + plan.records.length + ' 筆、冒險 ' + (plan.count - plan.records.length) + ' 筆）\n\n會先下載一個封存檔，請存到雲端硬碟或電腦。\n移除後目前點數、等級、能量星星、成就都不變，只是看不到這些舊明細。', '匯出並封存', true, function () {
      var file = { type: 'cgp-archive', version: 2, appVersion: APP_VERSION, createdAt: new Date(store.now()).toISOString(), cutoff: cut,
        children: store.getChildren().map(function (c) { return { id: c.id, name: c.name }; }), records: plan.records, adventure: plan.adventure };
      var blob = new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' });
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'child-points-archive-before-' + cut + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      var res = store.archiveRecords(cut);
      ui.archiveCut = null;
      toast('已封存 ' + res.count + ' 筆舊紀錄，點數與成就都沒有變', 'pos');
    });
  }

  // ---------- 表單 ----------
  function openModal(title, fieldsHtml, onSubmit, submitLabel) {
    modalForm.innerHTML = '<h2>' + h(title) + '</h2>' + fieldsHtml +
      '<p class="form-error" hidden></p>' +
      '<div class="modal-actions"><button type="button" class="btn" data-close>取消</button>' +
      '<button type="submit" class="btn primary">' + h(submitLabel || '儲存') + '</button></div>';
    modalForm.onsubmit = function (e) {
      e.preventDefault();
      try {
        onSubmit(new FormData(modalForm));
        modal.close();
        render();
      } catch (err) {
        var p = modalForm.querySelector('.form-error');
        p.textContent = err.message;
        p.hidden = false;
      }
    };
    modalForm.querySelector('[data-close]').onclick = function () { modal.close(); };
    if (typeof modal.showModal === 'function') modal.showModal();
    else modal.setAttribute('open', '');
    var first = modalForm.querySelector('input[type=text]');
    if (first && !('ontouchstart' in window)) first.focus();
  }

  function openChildForm(child) {
    var c = child || { name: '', avatar: store._nextCharacter(), color: COLORS[store.getChildren().length % COLORS.length], startPoints: 0, title: '', badge: '', weeklyGoal: 0 };
    var fields =
      '<label class="field">名稱<input type="text" name="name" maxlength="20" required value="' + h(c.name) + '"></label>' +
      '<fieldset class="field"><legend>頭像</legend><div class="pick char-radio">' + GAME.CHARACTERS.map(function (ch) {   // 頭像就代表孩子，不另外顯示角色名稱
        return '<label class="pick-item char-item"><input type="radio" name="avatar" value="' + ch.id + '"' + (ch.id === c.avatar ? ' checked' : '') + ' aria-label="' + h(ch.name) + '">' +
          '<span>' + charImg(ch.id) + '</span></label>';
      }).join('') + '</div></fieldset>' +
      '<fieldset class="field"><legend>代表色</legend><div class="pick">' + COLORS.map(function (col) {
        return '<label class="pick-item color"><input type="radio" name="color" value="' + col + '"' + (col === c.color ? ' checked' : '') + '><span style="background:' + col + '"></span></label>';
      }).join('') + '</div></fieldset>' +
      '<label class="field">頭銜<input type="text" name="title" maxlength="12" placeholder="例如：小小店長、小小工程師" value="' + h(c.title || '') + '">' +
      '<small class="muted">會和等級一起顯示，例如「小小店長 Lv.5」。等級依「起始點數＋累計得分」自動換算，每 ' + store.scalePoints(1000) + ' 分升 1 級（兌換獎勵不影響）。</small></label>' +
      '<fieldset class="field"><legend>代表圖示</legend><div class="pick">' +
      '<label class="pick-item"><input type="radio" name="badge" value=""' + (!c.badge ? ' checked' : '') + '><span class="none">無</span></label>' +
      (c.badge && BADGES.indexOf(c.badge) < 0 ? [c.badge] : []).concat(BADGES).map(function (b) {   // 舊的代表圖示不在新清單裡：放在最前面保留，不會被清掉
        return '<label class="pick-item"><input type="radio" name="badge" value="' + b + '"' + (b === c.badge ? ' checked' : '') + '><span>' + b + '</span></label>';
      }).join('') + '</div></fieldset>' +
      '<label class="field">每週目標點數<input type="number" name="weeklyGoal" min="0" step="1" inputmode="numeric" value="' + (c.weeklyGoal || 0) + '">' +
      '<small class="muted">以本週（週一～週日）淨得分計算，0 表示不設定。</small></label>' +
      '<label class="field">起始點數<input type="number" name="startPoints" inputmode="numeric" step="1" value="' + c.startPoints + '">' +
      '<small class="muted">起始點數會加入總點數，但不算今日得分與等級。</small></label>';
    openModal(child ? '編輯孩子' : '新增孩子', fields, function (fd) {
      var data = { name: fd.get('name'), avatar: fd.get('avatar'), color: fd.get('color'), startPoints: fd.get('startPoints'),
        title: fd.get('title'), badge: fd.get('badge') || '', weeklyGoal: fd.get('weeklyGoal') };
      if (child) store.updateChild(child.id, data);
      else store.addChild(data);
      toast(child ? '已更新' : '已新增 ' + String(data.name).trim());
      var guide = function () { if (!child && !store.data.flags.rulesSeen && !onboardOff()) setTimeout(rulesGuide, 350); };   // 2026-11-10：新增孩子後引導設定加扣分
      if (!child && !store.data.flags.scaleAsked && !onboardOff()) setTimeout(function () { scaleAsk().then(guide); }, 300);   // 2026-11-24：新家庭先問點數尺度
      else guide();
    });
  }

  function childPicker(ids) {
    var children = store.getChildren();
    var all = ids === 'all';
    return '<fieldset class="field"><legend>適用孩子</legend>' +
      '<label class="radio"><input type="radio" name="scope" value="all"' + (all ? ' checked' : '') + '> 全部孩子（含之後新增）</label>' +
      '<label class="radio"><input type="radio" name="scope" value="some"' + (all ? '' : ' checked') + '> 指定孩子</label>' +
      '<div class="pick-children" data-show-when="scope=some">' +
      (children.length ? children.map(function (c) {
        var on = !all && ids.indexOf(c.id) >= 0;
        return '<label class="chip"><input type="checkbox" name="childIds" value="' + h(c.id) + '"' + (on ? ' checked' : '') + '> ' + h(c.name) + '</label>';
      }).join('') : '<span class="muted small">尚未新增孩子</span>') +
      '</div></fieldset>';
  }

  function freqPicker(f) {
    f = f || { type: 'daily' };
    var days = f.days || [1, 2, 3, 4, 5];
    return '<label class="field">頻率<select name="freqType">' +
      Object.keys(FREQ_LABELS).map(function (k) {
        return '<option value="' + k + '"' + (k === f.type ? ' selected' : '') + '>' + FREQ_LABELS[k] + '</option>';
      }).join('') + '</select></label>' +
      '<fieldset class="field" data-show-when="freqType=days"><legend>指定星期</legend><div class="pick">' +
      [1, 2, 3, 4, 5, 6, 0].map(function (d) {
        return '<label class="chip"><input type="checkbox" name="days" value="' + d + '"' + (days.indexOf(d) >= 0 ? ' checked' : '') + '> ' + WEEKDAYS[d] + '</label>';
      }).join('') + '</div></fieldset>' +
      '<label class="field" data-show-when="freqType=weeklyN">每週次數<input type="number" name="n" min="1" max="7" inputmode="numeric" value="' + (f.n || 3) + '">' +
      '<small class="muted">每天最多完成一次，本週達到次數後就不再出現可勾選。</small></label>';
  }

  function syncConditional() {
    modalForm.querySelectorAll('[data-show-when]').forEach(function (el) {
      var p = el.getAttribute('data-show-when').split('=');
      var ctl = modalForm.elements[p[0]];
      var val = !ctl ? '' : (ctl.type === 'checkbox' ? (ctl.checked ? ctl.value : '') : (ctl.value !== undefined ? ctl.value : ''));
      el.hidden = val !== p[1];
    });
  }
  modalForm.addEventListener('change', syncConditional);

  /** 項目設定：好習慣升級（連續幾週、完成率、沒有頻率的加分每週幾次、不升級） */
  function gradFields(g) {
    var D = window.CGP.GRAD_DEFAULT;
    g = g || { off: false, weeks: D.weeks, rate: D.rate, n: D.n };
    return '<fieldset class="grad-set" data-testid="grad-set"><legend>🌱 好習慣升級</legend>' +
      '<label class="radio"><input type="checkbox" name="gradOn" value="1"' + (g.off ? '' : ' checked') + '> 這個項目會升級（達標時首頁提醒你決定）</label>' +
      '<div class="grad-grid"><label class="field">連續幾週<input type="number" name="gradWeeks" min="1" max="12" step="1" inputmode="numeric" value="' + g.weeks + '"></label>' +
      '<label class="field">每週完成率（%）<input type="number" name="gradRate" min="50" max="100" step="1" inputmode="numeric" value="' + g.rate + '"></label>' +
      '<label class="field" data-show-when="daily=">每週至少幾次<input type="number" name="gradN" min="1" max="7" step="1" inputmode="numeric" value="' + g.n + '"></label></div>' +
      '<small class="muted">每日任務依頻率計算（平日只算週一到週五；每週 N 次看有沒有達到）；一般加分看每週次數。單次任務不升級。</small></fieldset>';
  }
  /** 新增或編輯加分／扣分項目；加分可勾選「每日任務」（內部 kind 為 task） */
  function openItemForm(kind, item) {
    var base = kind === 'penalty' ? 'penalty' : 'bonus';
    var isTask = kind === 'task';
    var it = item || { name: '', points: base === 'penalty' ? -5 : 5, childIds: 'all', frequency: { type: 'daily' }, custom: false, stars: 0 };
    var fields =
      '<label class="field">名稱<input type="text" name="name" maxlength="40" required value="' + h(it.name) + '"></label>' +
      '<label class="field">' + (base === 'penalty' ? '扣除點數' : '點數') +
      '<input type="number" name="points" min="0" step="1" inputmode="numeric" required value="' + Math.abs(it.points) + '"></label>' +
      (base === 'bonus' ? '<label class="radio daily-toggle"><input type="checkbox" name="daily" id="item-daily" value="1"' + (isTask ? ' checked' : '') + '> 📋 每日任務（放在常用區，一天打勾一次）</label>' +
        '<div class="field-group" data-show-when="daily=1">' + freqPicker(it.frequency) + '</div>' : '') +
      '<label class="radio" data-show-when="daily="><input type="checkbox" name="custom" value="1"' + (it.custom ? ' checked' : '') + '> 每次由家長自填點數（上方數字為預設值）</label>' +
      '<label class="field">額外能量星星<input type="number" name="stars" min="0" step="1" inputmode="numeric" value="' + (it.stars || 0) + '">' +
      '<small class="muted">Phase 1 只記錄，冒險功能（Phase 2）推出後才會發放。</small></label>' +
      (base === 'bonus' ? gradFields(it.grad) : '') +
      childPicker(it.childIds);
    openModal((item ? '編輯' : '新增') + KIND_LABELS[base], fields, function (fd) {
      var scope = fd.get('scope');
      var daily = base === 'bonus' && fd.get('daily') === '1';
      var newKind = daily ? 'task' : base;
      var data = {
        kind: newKind,
        name: fd.get('name'),
        points: fd.get('points'),
        custom: !daily && fd.get('custom') === '1',
        stars: fd.get('stars'),
        childIds: scope === 'all' ? 'all' : fd.getAll('childIds')
      };
      if (daily) {
        data.frequency = {
          type: fd.get('freqType'),
          days: fd.getAll('days').map(Number),
          n: fd.get('n')
        };
        if (data.frequency.type === 'days' && !data.frequency.days.length) throw new Error('請至少選擇一個星期');
      }
      if (base === 'bonus') data.grad = { off: fd.get('gradOn') !== '1', weeks: fd.get('gradWeeks'), rate: fd.get('gradRate'), n: fd.get('gradN') };
      if (item) store.updateItem(item.id, data);
      else store.addItem(data);
      toast('已儲存');
    });
    syncConditional();
  }

  /** 自填點數：輸入後記錄 */
  function openCustomPoints(childId, item) {
    var fields = '<p class="muted small">' + h(store.getChild(childId).name) + '・' + (item.kind === 'penalty' ? '扣分' : '加分') + '</p>' +
      '<label class="field">' + (item.kind === 'penalty' ? '要扣幾點？' : '要加幾點？') +
      '<input type="number" name="points" id="custom-points" min="0" step="1" inputmode="numeric" required value="' + Math.abs(item.points) + '"></label>';
    openModal(item.name, fields, function (fd) {
      var rec = store.recordItem(childId, item.id, fd.get('points'));
      ui.query = '';
      ui.pulse = true;
      toast(recText(rec), rec.points < 0 ? 'neg' : 'pos');
    }, '記錄');
    var input = document.getElementById('custom-points');
    input.focus();
    input.select();
  }

  /** 修改或刪除一筆紀錄 */
  function openRecordForm(rec) {
    var typeLabel = { bonus: '加分', penalty: '扣分', task: '加分・每日任務', reward: '兌換獎勵' }[rec.type];
    var neg = rec.type === 'penalty' || rec.type === 'reward';
    var fields =
      '<p class="muted small">' + typeLabel + (rec.backfill ? '・補登' : '・記錄於 ' + timeOf(rec.ts)) + (rec.stars ? '・⭐' + rec.stars : '') + '</p>' +
      '<label class="field">孩子<select name="childId" id="rec-child">' + store.getChildren().map(function (c) {
        return '<option value="' + h(c.id) + '"' + (c.id === rec.childId ? ' selected' : '') + '>' + h(c.name) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field">日期<input type="date" name="date" id="rec-date" max="' + store.today() + '" required value="' + rec.date + '"></label>' +
      (rec.starCost ? '<p class="muted small">用 ⭐' + rec.starCost + ' 顆能量星星兌換（刪除這筆會退回星星）</p><input type="hidden" name="points" id="rec-points" value="0">' :
      '<label class="field">' + (neg ? (rec.type === 'reward' ? '扣除點數' : '扣除點數') : '點數') +
      '<input type="number" name="points" id="rec-points" min="0" step="1" inputmode="numeric" required value="' + Math.abs(rec.points) + '"></label>') +
      '<p class="muted small ach-warn" id="rec-ach-warn" hidden></p>' +
      '<button type="button" class="btn danger block" id="rec-delete">🗑 刪除這筆紀錄</button>';
    openModal(rec.name, fields, function (fd) {
      store.updateRecord(rec.id, { childId: fd.get('childId'), date: fd.get('date'), points: fd.get('points') });
      toast('已更正：' + rec.name + revokedNote(), 'pos');
    });
    // 改點數或改孩子會收回成就時，視窗內即時提醒
    function warnLoss() {
      var w = document.getElementById('rec-ach-warn');
      var loss = store.achievementLossIfChanged(rec.id, { childId: document.getElementById('rec-child').value, points: document.getElementById('rec-points').value });
      w.hidden = !loss.length;
      w.textContent = loss.length ? '⚠️ 這樣修改會收回成就：' + achNames(loss) : '';
    }
    document.getElementById('rec-points').addEventListener('input', warnLoss);
    document.getElementById('rec-child').addEventListener('change', warnLoss);
    document.getElementById('rec-delete').onclick = function () {
      modal.close();
      var loss = store.achievementLossIfChanged(rec.id);
      confirmThen('確定刪除「' + rec.name + ' ' + signed(rec.points) + '」這筆紀錄？\n總點數會一起更新。' +
        (loss.length ? '\n\n⚠️ 會一起收回成就：' + achNames(loss) + '\n（之後再次達成可以重新獲得）' : ''), '刪除', true, function () {
        store.deleteRecord(rec.id);
        toast('已刪除紀錄' + revokedNote());
      });
    };
  }

  /** 補登過去日期 */
  function openBackfill() {
    var children = store.getChildren();
    var rp = ui.report;
    var childId = rp.childId !== 'all' ? rp.childId : children[0].id;
    var today = store.today();
    var defDate = rp.period === 'day' ? rp.anchor : window.CGPReport.addDays(today, -1);
    if (defDate > today) defDate = today;
    function ruleOptions(cid) {
      return [['task', '📋 每日任務（加分）'], ['bonus', '加分'], ['penalty', '扣分']].map(function (k) {
        var items = store.getItemsFor(cid, k[0]).slice().sort(byPoints);
        if (!items.length) return '';
        return '<optgroup label="' + k[1] + '">' + items.map(function (i) {
          return '<option value="' + h(i.id) + '">' + h(i.name + '（' + (i.custom ? '自填' : signed(i.points)) + '）') + '</option>';
        }).join('') + '</optgroup>';
      }).join('');
    }
    var fields =
      '<label class="field">孩子<select name="childId" id="bf-child">' + children.map(function (c) {
        return '<option value="' + h(c.id) + '"' + (c.id === childId ? ' selected' : '') + '>' + h(c.name) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field">日期<input type="date" name="date" id="bf-date" max="' + today + '" required value="' + defDate + '"></label>' +
      '<label class="field">規則<select name="itemId" id="bf-item">' + ruleOptions(childId) + '</select></label>' +
      '<label class="field">點數<input type="number" name="points" id="bf-points" min="0" step="1" inputmode="numeric"></label>';
    openModal('補登紀錄', fields, function (fd) {
      if (!fd.get('itemId')) throw new Error('請選擇規則');
      var rec = store.addRecordOn(fd.get('childId'), fd.get('itemId'), fd.get('date'), fd.get('points'));
      toast('已補登 ' + dateLabel(rec.date) + '：' + recText(rec), 'pos');
    }, '補登');
    var childSel = document.getElementById('bf-child');
    var itemSel = document.getElementById('bf-item');
    var pts = document.getElementById('bf-points');
    function syncPoints() {
      var it = store.getItem(itemSel.value);
      pts.value = it && !it.custom ? Math.abs(it.points) : '';
      pts.placeholder = it && it.custom ? '自填點數' : '';
    }
    childSel.onchange = function () { itemSel.innerHTML = ruleOptions(childSel.value); syncPoints(); };
    itemSel.onchange = syncPoints;
    syncPoints();
  }

  function openRewardForm(reward) {
    var r = reward || { name: '', cost: 30, currency: 'points' };
    var stars = r.currency === 'stars';
    var fields =
      '<label class="field">獎勵名稱<input type="text" name="name" maxlength="30" required value="' + h(r.name) + '"></label>' +
      '<fieldset class="field currency-pick"><legend>用什麼兌換</legend>' +
      '<label><input type="radio" name="currency" value="points"' + (stars ? '' : ' checked') + '> 🎁 生活點數</label>' +
      '<label><input type="radio" name="currency" value="stars"' + (stars ? ' checked' : '') + '> ⭐ 能量星星</label></fieldset>' +
      '<label class="field"><span id="cost-label">' + (stars ? '需要幾顆能量星星' : '所需生活點數') + '</span><input type="number" name="cost" min="0" step="1" inputmode="numeric" required value="' + r.cost + '"></label>';
    openModal(reward ? '編輯獎勵' : '新增獎勵', fields, function (fd) {
      var data = { name: fd.get('name'), cost: fd.get('cost'), currency: fd.get('currency') };
      if (reward) store.updateReward(reward.id, data);
      else store.addReward(data);
      toast('已儲存');
    });
    document.querySelectorAll('.currency-pick input').forEach(function (inp) {
      inp.onchange = function () { document.getElementById('cost-label').textContent = inp.value === 'stars' ? '需要幾顆能量星星' : '所需生活點數'; };
    });
  }

  // ---------- 匯出匯入 ----------
  function exportData() {
    var blob = new Blob([store.exportJSON()], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'child-points-backup-' + store.today() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    store.markExported();
    toast('已匯出備份，記得存到雲端硬碟或電腦');
    render();
  }

  /** 匯出目前規則表（CSV，欄位和匯入相同，可用 Excel 修改後再匯入） */
  function exportRules() {
    var csv = window.CGPCsv.rulesToCSV(store.data.items, store.getChildren());
    var n = csv.split('\r\n').length - 2;
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'child-points-rules-' + store.today() + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已匯出 ' + n + ' 條規則（CSV）', 'pos');
  }

  /** 讀取文字檔：先試 UTF-8，失敗時改用 Big5（Excel 中文版預設存檔編碼） */
  function readTextFile(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var buf = reader.result;
      var text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
      catch (e) {
        try { text = new TextDecoder('big5').decode(buf); }
        catch (e2) { text = new TextDecoder('utf-8').decode(buf); }
      }
      cb(text);
    };
    reader.readAsArrayBuffer(file);
  }

  /** 匯入規則（JSON 或 CSV）：新增＋更新，保留紀錄 */
  function importRules(file) {
    readTextFile(file, function (text) {
      var warnings = [];
      try {
        var isCsv = /\.csv$/i.test(file.name) || !/^\s*[\[{]/.test(text.replace(/^\uFEFF/, ''));
        var input = text;
        if (isCsv) {
          var conv = window.CGPCsv.csvToRules(text);
          input = conv.data;
          warnings = conv.warnings;
        }
        var r = store.mergeRules(input);
        var lines = [];
        lines.push('新增 ' + r.itemsAdded + ' 條、更新 ' + r.itemsUpdated + ' 條、沒變 ' + r.itemsUnchanged + ' 條規則');
        if (r.itemsSkipped) lines.push('略過 ' + r.itemsSkipped + ' 條（找不到適用的孩子）');
        if (r.rewardsAdded || r.rewardsUpdated) lines.push('獎勵：新增 ' + r.rewardsAdded + ' 個、更新 ' + r.rewardsUpdated + ' 個');
        if (r.childrenAdded.length) lines.push('新增孩子：' + r.childrenAdded.join('、') + '（名稱和 App 裡不同時會新增，請確認）');
        lines.push('點數紀錄全部保留。');
        if (warnings.length) lines.push('', '⚠️ 請檢查：', warnings.join('\n'));
        render();
        showInfo('匯入完成', lines.join('\n'));
      } catch (e) {
        showInfo('匯入失敗', e.message + (warnings.length ? '\n\n' + warnings.join('\n') : ''));
      }
    });
  }

  function importData(file) {
    var reader = new FileReader();
    reader.onload = function () {
      askConfirm('確定要用「' + file.name + '」取代目前所有資料嗎？\n目前的狀態會先自動備份，可以在「還原資料」還原回來。', '載入並覆蓋', true).then(function (ok) {
        if (!ok) return;
        try {
          store.importJSON(String(reader.result));
          toast('匯入完成', 'pos');
          render();
        } catch (e) {
          toast('匯入失敗：' + e.message, 'neg');
        }
      });
    };
    reader.readAsText(file);
  }

  // ---------- 事件 ----------
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    var action = el.getAttribute('data-action');
    // 地圖演出或劇情任務進行中（角色動作、撿礦石…）：地圖上的商店、骰子、道具先不能點，避免中途重畫畫面卡住任務
    if (document.body.classList.contains('pawn-acting') && el.closest('.map-page')) return;
    var id = el.getAttribute('data-id');
    var childId = route().arg;
    try {
      switch (action) {
        case 'open-child':
          ui.showAllRecords = false; ui.query = ''; ui.scorePoints = null;
          go('#child-' + id);
          break;
        case 'score-kind':
          ui.scoreKind = el.getAttribute('data-kind'); ui.scorePoints = null;
          updateScoreList();
          break;
        case 'score-points': {
          var pv = el.getAttribute('data-points');
          ui.scorePoints = pv === '' ? null : (pv === 'custom' ? 'custom' : Number(pv));
          updateScoreList();
          break;
        }
        case 'add-child': openChildForm(); break;
        case 'tips-done': store.setFlag('tipsDone', true); render(); break;
        case 'tips-show': store.setFlag('tipsDone', false); toast('首頁會重新顯示新手任務'); render(); break;
        case 'tour-replay': openTour(); break;
        case 'dd-tip-ok': { var tb = el.getAttribute('data-tab'); ui.ddTipAgain = null; store.setDdTip(tb); render(); break; }   // 2026-12-23 點點：設定頁說明看過了
        case 'dd-tip-again': ui.ddTipAgain = el.getAttribute('data-tab'); render(); window.scrollTo(0, 0); break;
        case 'coach-replay': store.getChildren().forEach(function (c) { store.setTutorial(c.id, 'stars'); }); toast('下次進冒險地圖會重新教一次'); break;
        case 'water-trial': {   // 水島試玩模式：只存在這台裝置；切換後重新載入，讓島嶼設定生效
          var onNow = GAME.WATER_TRIAL;
          confirmThen(onNow ? '關閉水島試玩模式？\n還在水島的孩子會回到金島起點。' : '打開水島試玩模式？\n只有這台裝置看得到水島。', onNow ? '關閉' : '打開', false, function () {
            try { if (onNow) localStorage.removeItem('cgp-water-trial'); else localStorage.setItem('cgp-water-trial', '1'); } catch (err) { toast('這台裝置無法儲存設定', 'neg'); return; }
            if (onNow) {   // 關掉：還在水島的孩子回到金島起點（不然會停在不存在的地圖上）
              store.getChildren().forEach(function (c) { var wp = store.getPlayer(c.id); if (wp.island === 'water') { wp.island = 'gold'; wp.pendingRoll = null; wp.storyAsk = null; store.setPlayerTile(c.id, 0); } });
              store.save();
            }
            location.reload();
          });
          break;
        }
        case 'fire-trial': {   // 火島預覽：只存在這台裝置；切換後重新載入
          var fOn = GAME.FIRE_TRIAL;
          confirmThen(fOn ? '關閉火島預覽？\n還在火島的孩子會回到金島起點。' : '打開火島預覽？\n只有這台裝置看得到火島（施工中）。', fOn ? '關閉' : '打開', false, function () {
            try { if (fOn) localStorage.removeItem('cgp-fire-trial'); else localStorage.setItem('cgp-fire-trial', '1'); } catch (err) { toast('這台裝置無法儲存設定', 'neg'); return; }
            if (fOn) {
              store.getChildren().forEach(function (c) { var fp = store.getPlayer(c.id); if (fp.island === 'fire') { fp.island = 'gold'; fp.pendingRoll = null; fp.storyAsk = null; store.setPlayerTile(c.id, 0); } });
              store.save();
            }
            location.reload();
          });
          break;
        }
        case 'earth-trial': {   // 土島預覽：只存在這台裝置；切換後重新載入
          var eOn = GAME.EARTH_TRIAL;
          confirmThen(eOn ? '關閉土島預覽？\n還在土島的孩子會回到金島起點。' : '打開土島預覽？\n只有這台裝置看得到土島（施工中）。', eOn ? '關閉' : '打開', false, function () {
            try { if (eOn) localStorage.removeItem('cgp-earth-trial'); else localStorage.setItem('cgp-earth-trial', '1'); } catch (err) { toast('這台裝置無法儲存設定', 'neg'); return; }
            if (eOn) {
              store.getChildren().forEach(function (c) { var ep = store.getPlayer(c.id); if (ep.island === 'earth') { ep.island = 'gold'; ep.pendingRoll = null; ep.storyAsk = null; store.setPlayerTile(c.id, 0); } });
              store.save();
            }
            location.reload();
          });
          break;
        }
        case 'earth-teleport': {   // 測試孩子：到土島第 0 格，從火箭降落重新看起
          var ec = store.getChild(el.getAttribute('data-id'));
          if (!ec || !ec.tester || !GAME.BOARDS.earth) break;
          confirmThen('把「' + ec.name + '」傳送到土島第 0 格？\n會從火箭降落、前進基地重新開始（預覽用；會改這個孩子目前的冒險位置）', '傳送', true, function () {
            var tp = store.getPlayer(ec.id); tp.island = 'earth'; tp.pendingRoll = null; tp.storyAsk = null; store.setPlayerTile(ec.id, 0);
            delete tp.story.earthBase; tp.earth = { intro: false, base: false, seen: {} }; store.save();
            toast('🏜️ ' + ec.name + ' 已在土島起點', 'pos'); render();
          });
          break;
        }
        case 'fire-teleport': {
          var fc = store.getChild(el.getAttribute('data-id'));
          if (!fc || !fc.tester || !GAME.BOARDS.fire) break;
          confirmThen('把「' + fc.name + '」傳送到火島第 0 格？\n（預覽用；會改這個孩子目前的冒險位置）', '傳送', true, function () {
            var tp = store.getPlayer(fc.id); tp.island = 'fire'; tp.pendingRoll = null; tp.storyAsk = null; store.setPlayerTile(fc.id, 0); store.save();
            toast('🌋 ' + fc.name + ' 已在火島起點', 'pos'); render();
          });
          break;
        }
        case 'tester-add': {
          var tk = store.addChild({ name: '測試', tester: true });
          store._ledger(tk.id, 1000, '試玩模式：測試孩子起始星星');
          store.save(); toast('🧪 已建立測試孩子（⭐1000）', 'pos'); render();
          break;
        }
        case 'water-teleport': {
          var tc = store.getChild(el.getAttribute('data-id'));
          if (!tc || !tc.tester || !GAME.BOARDS.water) break;
          confirmThen('把「' + tc.name + '」傳送到水島第 0 格？\n（試玩用；會改這個孩子目前的冒險位置）', '傳送', true, function () {
            var tp = store.getPlayer(tc.id); tp.island = 'water'; tp.pendingRoll = null; tp.storyAsk = null; store.setPlayerTile(tc.id, 0); store.save();
            toast('🏝️ ' + tc.name + ' 已在水島起點，進冒險地圖就會遇到漁夫爺爺', 'pos'); render();
          });
          break;
        }
        case 'video-toggle': CGPVideo.setEnabled(el.getAttribute('data-on') === '1'); toast(el.getAttribute('data-on') === '1' ? '🎬 劇情動畫已打開' : '已關閉劇情動畫'); render(); break;
        case 'tunnel-unlock': store.setTunnelUnlock(el.getAttribute('data-on') === '1'); toast(el.getAttribute('data-on') === '1' ? '🚙 火山隧道快車已解鎖' : '已關閉火山隧道快車'); render(); break;
        case 'limit-step': {
          var lk = el.getAttribute('data-key'), lv = store.getLimits()[lk] + Number(el.getAttribute('data-d'));
          store.setLimits((function () { var o = {}; o[lk] = lv; return o; })());
          render();
          break;
        }
        case 'save-scale': {
          var sv = pickedScale(app.querySelector('.scale-panel')), old = store.getTypicalDay();
          if (sv === old) { toast('沒有變更'); break; }
          confirmThen('把「表現不錯的一天」從 ' + old + ' 分改成 ' + sv + ' 分？\n只影響之後：已結算的星星、已兌換的寶物不變；里程碑重新起算、等級只升不降。', '修改', false, function () { store.setTypicalDay(sv); toast('已改成每天約 ' + sv + ' 分', 'pos'); render(); });
          break;
        }
        case 'habit-done': {
          var hdOn = store.toggleHabitDone(childId, id), hdItem = store.getItem(id);
          toast(hdOn ? '🌟 今天也做到「' + hdItem.name + '」了！（好習慣紀錄，不加分）' : '已取消今天的紀錄', hdOn ? 'pos' : undefined);
          render();
          break;
        }
        case 'grad-yes': gradConfirm(el.getAttribute('data-child'), id); break;
        case 'grad-ask':
        case 'grad-wait': {
          store.snoozeGrad(el.getAttribute('data-child'), id, action === 'grad-ask' ? 'ask' : 'wait');
          toast(action === 'grad-ask' ? '好的，先問問孩子；兩週後再提醒你' : '好的，再等等；一週後再提醒你');
          render();
          break;
        }
        case 'grad-back': {
          var gbItem = store.getItem(id), gbChild = store.getChild(childId);
          parentDialog('↺ 回到練習', '<p>把「' + h(gbItem.name) + '」放回' + h(gbChild.name) + '的加分按鈕？</p><p class="muted small">升級進度會從今天重新開始；已經得到的徽章會保留，神祕寶箱不會重複送。</p>', '回到練習', 'grad-back').then(function (form) {
            if (!form) return;
            try { store.ungraduate(childId, id); toast('已把「' + gbItem.name + '」放回練習'); } catch (err) { toast(err.message, 'neg'); }
            parentDone(); render();
          });
          break;
        }
        case 'limits-reset':
          confirmThen('把冒險世界的每日上限全部恢復預設？', '恢復預設', false, function () { store.setLimits({}, true); toast('已恢復預設上限'); });
          break;
        case 'record': {
          var recItem = store.getItem(id);
          if (recItem && recItem.custom) { openCustomPoints(childId, recItem); break; }
          var rec = store.recordItem(childId, id);
          ui.query = ''; // 記錄後清除搜尋，方便下一筆
          ui.pulse = true;
          toast(recText(rec), rec.points < 0 ? 'neg' : 'pos');
          render();
          break;
        }
        case 'task': {
          var task = store.getItem(id);
          var st = store.getTaskStatus(childId, task);
          if (st.doneToday) {
            store.uncompleteTask(childId, id);
            toast('已取消「' + task.name + '」');
          } else {
            var tr = store.completeTask(childId, id);
            toast('完成 ' + recText(tr), 'pos');
          }
          ui.pulse = true;
          render();
          break;
        }
        case 'special-toggle': {
          var stt = store.getSpecialTasks(childId).find(function (t) { return t.id === id; });
          if (stt && stt.status === 'done') {
            var srec = store.getSpecialDoneRecord(id);
            confirmAchLoss(srec ? store.achievementLossIfChanged(srec.id) : [], '取消「' + stt.name + '」的完成？\n會撤銷這筆 +' + (srec ? srec.points : 20) + ' 分。', '取消完成', function () {
              store.uncompleteSpecialTask(id);
              toast('已取消「' + stt.name + '」' + revokedNote());
              ui.pulse = true;
            });
            break;
          } else {
            var sr = store.completeSpecialTask(id);
            toast('完成 ' + recText(sr), 'pos');
          }
          ui.pulse = true;
          render();
          break;
        }
        case 'special-cancel': {
          var stask = store.getSpecialTasks(childId).find(function (t) { return t.id === id; });
          confirmThen('取消特殊任務「' + (stask ? stask.name : '') + '」？取消後不會再出現，也不扣分。', '取消任務', true, function () {
            store.cancelSpecialTask(id);
            toast('已取消特殊任務');
            render();
          });
          break;
        }
        case 'undo': {
          var lastRec = store.getLastRecord(childId);
          if (!lastRec) break;
          confirmAchLoss(store.achievementLossIfChanged(lastRec.id), '撤銷「' + lastRec.name + ' ' + signed(lastRec.points) + '」？', '撤銷', function () {
            var undone = store.undoLast(childId);
            if (undone) toast('已撤銷：' + undone.name + ' ' + signed(undone.points) + revokedNote());
            ui.pulse = true;
          });
          break;
        }
        case 'open-chest': {
          var cres = store.openChest(childId, id);   // 在地圖道具列開箱（先記錄獎勵，再播動畫）
          var chestTitle = id === 'chest' ? '打開一般寶箱！' : '打開神祕寶箱！', chestNote = id === 'mysteryChest' ? '🔑 用掉 1 把黃金鑰匙' : '';
          if (document.getElementById('pawn')) { pawnPlay('openChest').then(function () { showReward(chestTitle, cres, id !== 'chest', chestNote); render(); }); break; }
          showReward(chestTitle, cres, id !== 'chest', chestNote);
          render();
          break;
        }
        case 'delete-snap': {
          var ds = store.getSnapshots().find(function (x) { return x.id === id; });
          if (!ds) break;
          confirmThen('刪除 ' + shortDate(ds.date) + ' 的這份自動備份？\n刪除後就不能還原到那時的狀態（目前的資料不受影響）。', '刪除', true, function () {
            store.deleteSnapshot(id).then(function () { toast('已刪除這份備份'); render(); }, function (err) { toast(err.message, 'neg'); });
          });
          break;
        }
        case 'export-rules': exportRules(); break;
        case 'archive': doArchive(); break;
        case 'pin-submit': submitPin(); break;
        case 'pin-forgot': ui.pinMode = 'forgot'; ui.pinQuiz = null; render(); break;
        case 'pin-quiz': {
          var ans = app.querySelector('#pin-quiz');
          if (ans && Number(ans.value) === ui.pinQuiz[0] * ui.pinQuiz[1]) { store.allowPinReset(); ui.pinMode = 'reset'; render(); }
          else toast('答案不對，請再試一次', 'neg');
          break;
        }
        case 'pin-cancel': ui.pinMode = null; render(); break;
        case 'pin-change': ui.pinMode = 'reset'; render(); break;
        case 'blessing-send': sendBlessingFromForm(); break;
        case 'blessing-revoke': revokeBlessing(id); break;
        case 'xmas-card': XMAS.openMemory(store.getChild(childId), Number(el.getAttribute('data-year'))); break;
        case 'xmas-card-preview': XMAS.preview(el, store.getChild(id)); break;
        case 'xmas-card-save': XMAS.saveMsg(el, store.getChild(id)); break;
        case 'restore-snap': {
          var sn = store.getSnapshots().find(function (x) { return x.id === id; });
          var what = sn.kind === 'before' ? '還原前的狀態' : shortDate(sn.date) + ' 開始時的狀態';
          confirmThen('要把整個 App 還原到「' + what + '」嗎？\n之後的點數紀錄、星星、冒險進度、背包都會回到那時。\n目前狀態會先自動備份，可以再還原回來。', '還原', true, function () {
            toast('♻️ 還原中…');
            store.restoreSnapshot(id).then(function () { toast('♻️ 已還原到' + what, 'pos'); render(); })
              .catch(function (err) { toast('還原失敗：' + err.message, 'neg'); render(); });
          });
          break;
        }
        case 'buy-treasure': {
          var tr0 = GAME.TREASURES.find(function (t) { return t.id === id; });
          var kid = store.getChild(childId);
          confirmThen('讓 ' + kid.name + ' 用 ' + store.treasurePrice(tr0.id) + ' 點兌換「' + tr0.name + '」？\n寶物會放進冒險背包。', '兌換', false, function () {
            // 防重複：確認視窗的按鈕只會觸發一次；每次兌換前都重新檢查點數、每週件數與持有上限
            store.buyTreasure(childId, id);
            toast('🎒 ' + tr0.name + ' 放進背包了！', 'pos');
            ui.ddShop = { childId: childId, kind: 'treasure', text: '成交！' + h(tr0.name) + '已經放進背包了！', t: Date.now() };
            ui.pulse = true;
          });
          break;
        }
        case 'redeem': {
          var reward = store.getReward(id);
          var child = store.getChild(childId);
          confirmThen('讓 ' + child.name + ' 用 ' + (reward.currency === 'stars' ? '⭐' + reward.cost + ' 顆能量星星' : reward.cost + ' 點') + '兌換「' + reward.name + '」？', '兌換', false, function () {
            store.redeemReward(childId, id);
            toast('已兌換 ' + reward.name + (reward.currency === 'stars' ? '（−⭐' + reward.cost + '）' : ''), 'pos');
            ui.pulse = true;
          });
          break;
        }
        case 'toggle-history': ui.showAllRecords = !ui.showAllRecords; render(); break;
        case 'edit-child': openChildForm(store.getChild(id)); break;
        case 'delete-child': {
          var c = store.getChild(id);
          confirmThen('確定刪除「' + c.name + '」？\n此孩子的所有紀錄也會一起刪除，且無法復原。', '刪除', true, function () {
            store.deleteChild(id);
            toast('已刪除');
          });
          break;
        }
        case 'add-item': openItemForm(el.getAttribute('data-kind')); break;
        case 'edit-item': { var it = store.getItem(id); openItemForm(it.kind, it); break; }
        case 'delete-item': {
          var item = store.getItem(id);
          confirmThen('確定刪除「' + item.name + '」？\n過去的紀錄會保留。', '刪除', true, function () { store.deleteItem(id); });
          break;
        }
        case 'add-reward': openRewardForm(); break;
        case 'edit-reward': openRewardForm(store.getReward(id)); break;
        case 'delete-reward': {
          var rw = store.getReward(id);
          confirmThen('確定刪除獎勵「' + rw.name + '」？\n過去的兌換紀錄會保留。', '刪除', true, function () { store.deleteReward(id); });
          break;
        }
        case 'export': exportData(); break;
        case 'snooze-backup': store.snoozeBackup(); toast('好的，明天再提醒'); render(); break;
        case 'enter-adventure': enterAdventure(childId); break;
        case 'pilot-call': earthPilotTalk(store.getChild(childId)); break;   // 2026-12-20
        case 'roll': { var rk = el.getAttribute('data-kind'); coachHide(); if (rk === 'd6' && store.getPlayer(childId).tutorial === 'roll') store.setTutorial(childId, 'move'); playMove(childId, rk === 'magicDice' ? 'magic' : rk); break; }   // 神奇骰子按鈕代號 magicDice → 擲骰種類 magic
        case 'use-skates': playMove(childId, 'skates'); break;
        case 'use-item': playMove(childId, el.getAttribute('data-kind')); break;
        case 'use-magnet': openMagnet(childId); break;
        case 'use-airplane': airplanePick(childId); break;
        case 'end-day': {
          var left = store.getRollsLeft(childId), q = store.getBonusQuota(childId);
          confirmThen('結束今日冒險？\n結束後今天就不能再擲骰、玩小遊戲或使用道具' +
            (left ? '，還沒用的 ' + left + ' 次擲骰會作廢' : '') + (q.games ? '、' + q.games + ' 次額外小遊戲也會作廢' : '') +
            '。\n背包裡的道具會保留到明天。', '結束', false, function () {
            store.endAdventure(childId);
            setTimeout(function () { showSummary(childId, true); }, 0);
          });
          break;
        }
        case 'show-summary': showSummary(childId, false); break;
        case 'my-resto': openMyResto(childId).then(function () { render(); }); break;
        case 'little-pro': openLittlePro(childId).then(function () { render(); }); break;
        case 'open-achievements': ui.achOpen = id; ui.achScroll = true; go('#child-' + id); break;
        case 'memory-play': (function () {   // 2026-12-23 家長回報不能播：換新檔（rocket_v2）還沒存進快取時，1.5 秒內下載不完 → 先用「準備中」等下載好再播
          var vid = el.getAttribute('data-video-id'), kid = null;
          try { kid = store.getChild(route().arg) || null; } catch (e) { kid = null; }
          el.disabled = true;
          loadWait([], { child: kid, videos: [vid], maxMs: 20000 }).then(function () {
            return CGPVideo.play(vid, { force: true, sound: soundOn(), wait: 4000, kid: kid && charIdOf(kid) });
          }).then(function (ok) { el.disabled = false; if (!ok) toast('影片現在不能播放，請連上網路後再試一次'); });
        })(); break;
        case 'ach-info': {
          var ach = store.getAchievements(childId).concat(store.getHabitBadges ? store.getHabitBadges(childId) : []).find(function (a) { return a.id === id; });
          openTheater({ child: store.getChild(childId), list: [ach], view: true });   // 2026-11-09：比照得到成就的視窗，徽章放大
          break;
        }
        case 'resettle-day': {
          var rc = store.getChild(id), pv = store.getResettlePreview(id);
          if (!pv) { toast(rc.name + ' 今天還沒結算', 'neg'); break; }
          if (!pv.added) {
            showInfo('🔄 重新結算今天', rc.name + ' 今天已結算 ⭐' + pv.settlement.stars + '（今日淨得分 ' + pv.settlement.net + '）。\n目前今日淨得分 ' + pv.net + '，沒有要補發的星星。\n（分數變少不會扣回星星）');
            break;
          }
          confirmThen('重新結算 ' + rc.name + ' 今天的能量星星？\n已結算：⭐' + pv.settlement.stars + '（今日淨得分 ' + pv.settlement.net + '）\n目前今日淨得分 ' + pv.net + '，補發 ⭐' + pv.added +
            (pv.bonus ? '（含加碼星星 ' + pv.bonus + '）' : '') + '\n只補發差額，不會重複發放。', '補發', false, function () {
            var r = store.resettleToday(id); toast('已補發 ⭐' + r.added + ' 給 ' + rc.name, 'pos');
          });
          break;
        }
        case 'reset-limits': {
          var lc = store.getChild(id);
          confirmThen('重置 ' + lc.name + ' 今天的次數上限？\n骰子 3 次、小遊戲 1 次、前進道具 5 次、傳送門 1 次、神奇骰子 1 顆、星星呼喚 1 個，今天都重新計算。\n已經用掉的道具不會退回；明天照常重新計算。', '重置', false, function () {
            store.resetDailyLimits(id); toast('已重置 ' + lc.name + ' 今天的次數上限', 'pos');
          });
          break;
        }
        case 'reopen-day': {
          var rk = store.getChild(id);
          confirmThen('解除 ' + rk.name + ' 今天的「結束今日冒險」？\n解除後今天可以繼續擲骰、玩小遊戲（已作廢的「再來 3 次」次數不會恢復）。', '解除', false, function () {
            store.reopenAdventure(id); toast('已解除，' + rk.name + ' 今天可以繼續冒險', 'pos');
          });
          break;
        }
        case 'pick-door': ui.doorPick = childId; ui.pickKind = 'door'; render(); break;
        case 'pick-shoes': ui.doorPick = childId; ui.pickKind = 'shoes'; render(); break;   // 2026-11-29：魔法鞋改成在地圖上選格子
        case 'pick-drone': ui.doorPick = childId; ui.pickKind = 'drone'; render(); break;   // 2026-12-03 無人機載我
        case 'use-drone': FIRE.droneGame(store.getChild(childId)); break;
        case 'pick-sub': ui.doorPick = childId; ui.pickKind = 'sub'; render(); break;
        case 'cancel-door': ui.doorPick = null; ui.pickKind = null; ui.sceneView = null; render(); break;   // 取消時回到角色所在場景（還沒走到的場景不能停留）
        case 'beluga-ride': playMove(childId, 'beluga'); break;
        case 'call-beluga': callBeluga(); break;
        case 'feed-beluga': {   // 2026-12-02 魚桶存魚、每天餵 1 次；每餵 10 次送一般寶箱。2026-12-08 家長：比照第 34 格任務，開視窗一條一條餵
          if (ui.busy) break;
          ui.busy = true; document.body.classList.add('pawn-acting');
          WATER.feedDaily(store.getChild(childId)).catch(function (err) { toast(err.message, 'neg'); })
            .then(function () { ui.busy = false; document.body.classList.remove('pawn-acting'); render(); });
          break;
        }
        case 'activate-medal':
          confirmThen('啟用 🥇 好運金牌？\n下一次停在寶箱：升級成神祕寶箱（不用鑰匙）；停在機會格：效果發生 2 次。', '啟用', false, function () {
            store.activateMedal(childId); toast('🥇 好運金牌已啟用！', 'pos');
          });
          break;
        case 'tech-talk': break;   // 地圖的觸控處理已經處理（見 setupMap）
        case 'use-starcall':
          confirmThen('使用 🌠 星星呼喚？\n馬上玩一局「抓住星星」（不占今天的 1 次小遊戲，每天最多用 1 個）。', '開始玩', false, function () {
            store.useStarCall(childId);
            setTimeout(function () { openMinigame(childId, '🌠 星星呼喚：額外一局'); }, 0);
          });
          break;
        case 'use-pinehide':
          confirmThen('使用 🌰 松果躲躲？\n馬上玩一局「落葉找松果」（不占今天的 1 次小遊戲，每天最多用 1 個）。', '開始玩', false, function () {
            store.usePineHide(childId);
            setTimeout(function () { openMinigame(childId, '🌰 松果躲躲：額外一局'); }, 0);
          });
          break;
        case 'use-extragame': {
          var xid = el.getAttribute('data-kind'), xg = GAME.EXTRA_GAMES[xid], xtxt = [xg.icon + ' ' + xg.name, xg.title];
          confirmThen('使用 ' + xtxt[0] + '？\n馬上玩一局「' + xtxt[1] + '」（不占今天的 1 次小遊戲，每天最多用 1 個）。', '開始玩', false, function () {
            store.useExtraGame(childId, xid);
            setTimeout(function () { openMinigame(childId, xtxt[0] + '：額外一局'); }, 0);
          });
          break;
        }
        case 'use-lemobasket':
          basketPick(childId);
          break;
        case 'use-flightpass':
          confirmThen('使用 🪪 飛行學員證？\n在土島每天可以多玩 1 次「飛行學院」（不占今天的 1 次小遊戲，學員證不會用掉）。', '開始飛', false, function () {
            store.useFlightPass(childId);
            setTimeout(function () { openMinigame(childId, '🪪 飛行學員證：多飛一次'); }, 0);
          });
          break;
        case 'activate-bonus':
          confirmThen('啟用 🎮 再來 3 次？\n今天額外 +3 次擲骰、+3 次小遊戲，今天沒用完就失效。', '啟用', false, function () {
            store.activateBonusPlay(childId); toast('🎮 今天多了 3 次擲骰和 3 次小遊戲！', 'pos');
          });
          break;
        case 'item-info': {
          var ik = el.getAttribute('data-kind');
          if ((ik === 'lemoDiary' || ik === 'lemoBoard2') && childId && MARKET.showBoard) {   // 2026-12-09 小板板：看自己做的那塊＋下載＋再裝飾
            var bn = ik === 'lemoBoard2' ? 2 : 1;
            MARKET.showBoard(bn, { art: store.getPlayer(childId).boardArt[bn] || null, chars: store.boardChars(childId), info: ITEM_INFO[ik], onSave: function (art) { store.setBoardArt(childId, bn, art); } });
          } else if (ik === 'tripBook' && childId) { BOOK.view(childId);   // 2026-12-13 看尋寶書的封面和 4 頁
          } else if (ik === 'tripFood' && childId) {   // 2026-12-12 四島之旅：列出拿到的開幕食材
            var fd = store.getPlayer(childId).earth.food || {};
            var spx = store.getPlayer(childId).specials;   // 2026-12-16 第 97 格重做頁拿到的外島特產
            showInfo('道具說明', '🧺 開幕食材：四島之旅為綠洲餐廳開幕大餐找來的特殊食材。\n' + GAME.TRIP.FOOD.map(function (f) { return (fd[f.id] ? '✅ ' : '⬜ ') + f.icon + ' ' + f.name; }).join('\n') +
              '\n\n外島特產（第 97 格重做尋寶書一頁拿到，每種最多 ' + GAME.SPECIAL_MAX + ' 份）：\n' + GAME.SPECIALS.map(function (s) { return s.icon + ' ' + s.name + ' ×' + (spx[s.id] || 0); }).join('\n'));
          } else showInfo('道具說明', ITEM_INFO[ik] || '');
          break;
        }
        case 'open-shop': openShop(childId); coachNext(childId, 'shop'); break;
        case 'play-minigame': openMinigame(childId); break;
        case 'open-book': { var bw = store.waterTaskHere(childId); if (bw) runStory(store.getChild(childId), bw); break; }   // 2026-12-13 第 97 格尋寶書
        case 'pick-character': openCharacterPicker(childId); break;
        case 'claim': {
          var cr = store.claimChallenge(childId, id);
          toast('🎉 挑戰達成！' + recText(cr), 'pos');
          render();
          break;
        }
        case 'add-challenge': openChallengeForm(); break;
        case 'edit-challenge': openChallengeForm(store.getChallenge(id)); break;
        case 'delete-challenge': {
          var dc = store.getChallenge(id);
          confirmThen('確定刪除挑戰「' + dc.name + '」？\n已領取的獎勵紀錄會保留。', '刪除', true, function () { store.deleteChallenge(id); });
          break;
        }
        case 'edit-record': { var er = store.getRecord(id); if (er) openRecordForm(er); break; }
        case 'backfill': openBackfill(); break;
        case 'report-child': ui.report.childId = id; render(); break;
        case 'report-period': ui.report.period = el.getAttribute('data-kind'); render(); break;
        case 'report-nav': ui.report.anchor = el.getAttribute('data-kind'); render(); break;
      }
    } catch (err) {
      toast(err.message, 'neg');
      render();
    }
  });

  // 記住冒險大廳「結算紀錄」展開狀態（toggle 事件不冒泡，用捕獲）
  app.addEventListener('toggle', function (e) {
    if (e.target.id === 'settle-log') ui.logOpen = e.target.open;
    if (e.target.id === 'ach-details') ui.achOpen = e.target.open ? route().arg : null;
  }, true);

  // 密碼輸入框按 Enter（手機鍵盤的「前往」）直接送出
  app.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (e.target.matches('.pin-input#pin-1, .pin-input#pin-2')) { e.preventDefault(); submitPin(); }
    else if (e.target.id === 'pin-quiz') { e.preventDefault(); var q = app.querySelector('[data-action=pin-quiz]'); if (q) q.click(); }
  });
  // 設定 → 點數尺度：即時更新換算預覽
  function scalePanelLive(e) {
    var panel = e.target.closest && e.target.closest('.scale-panel');
    if (!panel) return;
    if (e.target.id === 'scale-custom') panel.querySelector('input[name=scale][value=custom]').checked = true;
    panel.querySelector('#scale-preview').innerHTML = scalePreview(pickedScale(panel));
  }
  app.addEventListener('input', scalePanelLive);
  app.addEventListener('change', scalePanelLive);
  app.addEventListener('input', function (e) {
    var kind = e.target.getAttribute && e.target.getAttribute('data-search');
    if (kind === 'score') { ui.query = e.target.value; updateScoreList(); }
    else if (kind === 'settings') {
      ui.settingsQuery = e.target.value;
      var el = document.getElementById('settings-list');
      var tab = route().arg;
      if (el && KIND_LABELS[tab]) el.innerHTML = settingsItemList(tab);
    }
  });

  app.addEventListener('change', function (e) {
    if (e.target.id === 'archive-date') {   // 封存日期：更新會封存幾筆
      ui.archiveCut = e.target.value; render();
      return;
    }
    if (e.target.matches('[data-action="import"]') && e.target.files[0]) {
      importData(e.target.files[0]);
      e.target.value = '';
    } else if (e.target.matches('[data-action="import-rules"]') && e.target.files[0]) {
      importRules(e.target.files[0]);
      e.target.value = '';
    }
  });

  window.addEventListener('resize', alignHeroLinks);
  // 2026-12-03 家長：手機長按（深呼吸泡泡、拖黑塊等）會跳出「複製圖片」選單。
  // 遊戲畫面（掛在 #app 外的全螢幕層）與圖片、按鈕、大地圖一律不跳長按選單；輸入框和家長頁的文字照常可選取。
  document.addEventListener('contextmenu', function (e) {
    var t = e.target;
    if (!t || !t.closest || t.closest('input, textarea, select, [contenteditable]')) return;
    if (!t.closest('#app') || t.closest('img, svg, canvas, button, [role="button"], .map-page')) e.preventDefault();
  });
  window.addEventListener('hashchange', function () {
    if (modal.open) modal.close();
    ui.settingsQuery = '';
    var wantAch = ui.achScroll; ui.achScroll = false;
    render();
    var ad = wantAch && document.getElementById('ach-details');   // 從首頁成就欄進來：捲到全部成就
    if (ad) ad.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0);
  });

  // 其他分頁修改資料時同步
  window.addEventListener('storage', function (e) {
    if (e.key === CGP.STORAGE_KEY) { store.reload(); render(); }
  });

  // 跨日自動更新「今日」
  function checkDay() {
    var t = store.today();
    if (t !== ui.lastDate) { ui.lastDate = t; render(); }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkDay(); });
  setInterval(checkDay, 30000);

  // 離線功能：每次打開都檢查新版；新版接手後自動重新載入一次
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    var hadController = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
        document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
      }).catch(function () { /* 離線功能非必要 */ });
      // 2026-11-10：離線用的圖片等頁面能用之後才在背景慢慢下載（第一次開啟不搶網路）
      setTimeout(function () {
        navigator.serviceWorker.ready.then(function (reg) { if (reg.active) reg.active.postMessage('precache'); }).catch(function () {});
      }, window.__cgpPrecacheDelay != null ? window.__cgpPrecacheDelay : 6000);
    });
  }

  // 2026-11-10 字型：下載過的裝置一開始就用粉圓體；第一次開啟等頁面載完才下載，不擋畫面
  (function () {
    var KEY = 'cgp-font-ok', root = document.documentElement;
    function on() { root.classList.add('font-on'); }
    var ok = false;
    try { ok = localStorage.getItem(KEY) === '1'; } catch (e) { /* 不能存就每次載完再套用 */ }
    if (ok) { on(); return; }
    function load() {
      if (!document.fonts || !document.fonts.load) { on(); return; }
      document.fonts.load('1em "jf-openhuninn"', '親子集點').then(function (f) {
        if (f && f.length) { on(); try { localStorage.setItem(KEY, '1'); } catch (e) { /* 忽略 */ } }
      }).catch(function () { /* 字型下載失敗：維持系統字體 */ });
    }
    if (document.readyState === 'complete') setTimeout(load, 0); else window.addEventListener('load', function () { setTimeout(load, 300); });
  })();

  // 測試與除錯用
  window.__cgpStore = store;
  window.__cgpKitchen = KITCHEN;   // 2026-12-09 自動測試用
  window.__cgpResto = RESTO;   // 2026-12-11 自動測試用
  window.__cgpMarket = MARKET;   // 2026-12-08 自動測試：主線第 50、55 格可以換成假的超市（玩法另有 #market-test 測試）

  render();

  // 家長預覽用（2026-11-17）：?preview=water-memo（拼圖）、water-potion、water-feed、water-shark、water-lantern（燈籠魚）、water-boss（萊莫）、water-open（開場）
  (function () {
    var m = /[?&]preview=water-(memo|potion|feed|shark|lantern|boss|open)\b/.exec(location.search);
    if (!m) return;
    var kid = { id: 'preview', preview: true, name: '小朋友', avatar: GAME.CHARACTERS[0].id };
    setTimeout(function () {
      var job = m[1] === 'open' ? waterPreviewOpen(kid) : waterTask(kid, { memo: 'memo', potion: 'potion', feed: 'feed', shark: 'shark', lantern: 'lantern', boss: 'blanket' }[m[1]]);
      Promise.resolve(job).then(function () {
        toast('預覽結束（沒有存檔）', 'pos');
        if (/[?&]preview=/.test(location.search)) { history.replaceState(null, '', location.pathname + '#home'); render(); }   // 拿掉網址上的預覽參數，重新整理不會再進預覽
      }).catch(function (e) { toast(e.message, 'neg'); });
    }, 400);
    function waterPreviewOpen(k) {
      var el = document.createElement('div');   // 開場用到地圖背景：預覽時直接用珊瑚淺灘圖
      return new Promise(function (resolve) {
        var fake = { regions: [{ background: { webp: 'images/water/scene01_v2.webp' } }] }, real = store.getBoard;
        store.getBoard = function () { return fake; };
        waterOpening(k, { island: 'water', name: '水島' }, false).then(function () { store.getBoard = real; resolve(); });
        void el;
      });
    }
  })();
  // 家長預覽用（2026-11-16）：網址加 ?preview=party（或 flowers、invite）直接打開木島的任務視窗試玩，不動存檔、不給星星
  (function () {
    var m = /[?&]preview=(party|flowers|invite)\b/.exec(location.search);
    if (!m) return;
    var sp = ISLAND_STORY.wood.spots[m[1]], run = { party: storyParty, flowers: storyMeadow, invite: storyInvite }[m[1]];
    setTimeout(function loop() {
      run(sp).then(function () { toast('預覽結束（沒有存檔）。再玩一次請重新整理', 'pos'); }).catch(function (e) { toast(e.message, 'neg'); });
    }, 400);
  })();
})();
