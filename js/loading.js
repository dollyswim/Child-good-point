/* 親子集點 — 遊戲裡的「準備中」載入畫面（2026-12-22；規格：docs/LOADING_SCREEN_PLAN.md 第 3、4、6 節）
 * CGPLoad.wait(list, { child, island, maxMs, videos })：先在背景下載；超過 0.5 秒還沒好才跳出載入畫面。
 *   - 畫面：島嶼顏色的柔和底色、白卡片放 images/loading.webp（contain）、5 顆星星照「已下載 ÷ 全部」一顆一顆亮、「{child.name}，冒險馬上開始！」。
 *   - 出現後至少 0.8 秒；下載完星星走到底、淡出 0.3 秒；最多等 10 秒，到了顯示「網路有點慢，先開始囉！」1 秒後照原本方式開演。
 *   - 圖片用 Image()；.js 程式庫用 fetch（走 Service Worker 的圖片快取）；影片（videos：CGPVideo 代號）用 CGPVideo.fetchOne，一支算 3 個檔案。
 *   - 下載失敗也算完成，不會卡住；減少動態效果時插圖不晃。
 * 自動測試：window.__cgpSlowLoad＝毫秒（每個檔案假裝慢慢下載完，全部大約花這麼久）；window.__cgpNoLoadScreen＝照樣等下載，但不顯示畫面。
 * 背景預先下載（沒有 await 的 preloadImages）不用改成這個。
 */
(function () {
  'use strict';
  var SHOW_AFTER = 500, MIN_SHOW = 800, FADE = 300, MAX_WAIT = 10000, SLOW_MSG = 1000, VIDEO_W = 3;
  var COLORS = { gold: '#ffd23f', wood: '#5cbf4a', water: '#3fb6e8', fire: '#ff6a3d', earth: '#b07a4a' };
  var islandOf = null;
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /** 島嶼顏色和米白色混一點，當柔和底色 */
  function soft(hex, k) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#fff8ef';
    var n = parseInt(m[1], 16), base = [255, 248, 239], c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return 'rgb(' + c.map(function (v, i) { return Math.round(base[i] + (v - base[i]) * k); }).join(',') + ')';
  }
  function loadOne(u) {
    if (/\.(js|mjs)(\?|$)/i.test(u)) return fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).catch(function () { return null; });
    return new Promise(function (res) { var im = new Image(); im.onload = im.onerror = function () { res(); }; im.src = u; });
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function rm() { try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

  function wait(list, o) {
    o = o || {};
    var seen = {}, urls = (list || []).filter(function (u) { if (!u || seen[u]) return false; seen[u] = true; return true; });
    var vids = (o.videos || []).filter(function (id) { return window.CGPVideo && window.CGPVideo.LIST[id]; });
    var total = urls.length + vids.length * VIDEO_W;
    if (!total) return Promise.resolve();
    var done = 0, el = null, shownAt = 0, finished = false, t0 = Date.now(), slow = +window.__cgpSlowLoad || 0, n = urls.length + vids.length, k = 0;
    var maxMs = o.maxMs || MAX_WAIT;
    return new Promise(function (resolve) {
      function track(p, w) {
        var my = k++;
        var gate = slow ? sleep(Math.max(0, t0 + slow * (my + 1) / n - Date.now())) : null;
        Promise.all([p.catch(function () { /* 失敗也算完成 */ }), gate]).then(function () { done += w; draw(); if (done >= total) complete(); });
      }
      urls.forEach(function (u) { track(loadOne(u), 1); });
      vids.forEach(function (id) { track(window.CGPVideo.fetchOne(id), VIDEO_W); });
      var showT = setTimeout(show, SHOW_AFTER), capT = setTimeout(timeout, maxMs);
      function show() {
        if (finished || el || window.__cgpNoLoadScreen) return;
        var isl = o.island || (o.child && islandOf ? islandOf(o.child) : '') || 'gold', name = o.child && o.child.name;
        el = document.createElement('div');
        el.className = 'ld' + (rm() ? ' still' : '');
        el.id = 'cgp-loading'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.setAttribute('data-testid', 'loading');
        el.style.background = 'linear-gradient(' + soft(COLORS[isl], 0.18) + ',' + soft(COLORS[isl], 0.34) + ')';
        el.innerHTML = '<div class="ld-card"><img src="images/loading.webp" alt="" draggable="false"></div>' +
          '<div class="ld-stars" aria-hidden="true">' + new Array(6).join('<i class="ld-star"></i>') + '</div>' +
          '<p class="ld-msg">' + (name ? h(name) + '，冒險馬上開始！' : '冒險馬上開始！') + '</p>';
        document.body.appendChild(el);
        shownAt = Date.now();
        draw();
      }
      function draw() {
        if (!el) return;
        var on = Math.min(5, Math.floor(done / total * 5 + 1e-9));
        el.querySelectorAll('.ld-star').forEach(function (s, i) { s.classList.toggle('on', i < on); });
        el.setAttribute('data-done', done + '/' + total);
      }
      function close() {
        if (!el) { resolve(); return; }
        el.classList.add('out');
        setTimeout(function () { if (el && el.parentNode) el.remove(); resolve(); }, FADE);
      }
      function complete() {
        if (finished) return; finished = true;
        clearTimeout(showT); clearTimeout(capT);
        if (!el) { resolve(); return; }
        draw();
        setTimeout(close, Math.max(0, MIN_SHOW - (Date.now() - shownAt)));
      }
      function timeout() {
        if (finished) return; finished = true;
        clearTimeout(showT);
        if (!el) show();
        if (!el) { resolve(); return; }   // 自動測試關掉畫面
        el.querySelector('.ld-msg').textContent = '網路有點慢，先開始囉！';
        el.classList.add('slow');
        setTimeout(close, SLOW_MSG);
      }
    });
  }

  window.CGPLoad = {
    wait: wait,
    /** app.js 告訴載入畫面：這個孩子在哪一座島（決定底色） */
    setIslandOf: function (fn) { islandOf = fn; }
  };
})();
