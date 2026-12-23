/* 親子集點 — AI 短影片共用播放器（2026-12-22；規格：docs/VIDEO_PLAN.md 第 2 節）
 * 5 支一次性劇情過場（Google Vids 生成，已去音軌、壓成 H.264）：
 *   flight（V4 通用專機飛行，9:16 全螢幕）、rocket（V3 火島火箭，4:3）、fn_open／fn_laugh／fn_gather（第 100 格 F1～F3，16:9 放進 4:3 劇情框 cover）。
 * 播放方式（iPhone 相容）：fetch 整個 mp4（先找圖片快取 cgp-img-v1）→ blob → URL.createObjectURL 播放；muted＋playsinline＋autoplay，不加 controls、loop。
 * 2026-12-23：rocket 換成有聲版 rocket_v2.mp4（o.sound 打開時，開始播之後才取消靜音）；其他 4 支照舊無音軌。
 * 1 秒後出現「略過 ▶」，點畫面任何地方也能略過；1.5 秒內還不能播（或出錯、離線、iPhone 省電模式擋自動播放）就放棄，呼叫的人改演原本的靜態劇情。
 * 不播的情況：設定頁關掉「播放劇情動畫」（存在這台裝置）、系統「減少動態效果」、deviceMemory < 2、省流量模式、自動測試 __cgpNoVideo。
 * 放完依序釋放：pause → removeAttribute('src') → load() → 移除元素 → revokeObjectURL。
 * 影片和 poster 不放 SHELL：預取（prefetch）時存進圖片快取，之後離線也能播。
 */
(function () {
  'use strict';
  var IMG_CACHE = 'cgp-img-v1', KEY = 'cgp-video';
  var LIST = {
    flight: { name: '阿翔專機飛行', icon: '✈️', ratio: '9:16' },
    rocket: { name: '火島火箭發射', icon: '🚀', ratio: '4:3', ver: 2, sound: true },   // 2026-12-23 家長：換有聲版（去掉指揮官人聲，只留點火、引擎、音樂）
    fn_open: { name: '綠洲餐廳開幕：火箭降落', icon: '🎉', ratio: '16:9' },
    fn_laugh: { name: '大家笑成一團', icon: '😆', ratio: '16:9' },
    fn_gather: { name: '五島的朋友到齊了', icon: '🏝️', ratio: '16:9' }
  };
  Object.keys(LIST).forEach(function (id) { LIST[id].src = 'video/' + id + '_v' + (LIST[id].ver || 1) + '.mp4'; LIST[id].poster = 'video/' + id + '_v1.webp'; });   // 換新影片升 ver（同檔名換檔不會立刻生效）；poster 畫面一樣就沿用
  var WAIT = 1500, SKIP_AT = 1000;

  function enabled() { try { return localStorage.getItem(KEY) !== 'off'; } catch (e) { return true; } }
  function setEnabled(on) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* 無法儲存時本次有效 */ } }
  /** 這台裝置適不適合播（不看設定開關）：減少動態效果、記憶體小、省流量都不播 */
  function deviceOk() {
    if (window.__cgpNoVideo) return false;
    if (window.__cgpForceVideo) return true;   // 自動測試：強制走影片流程
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      if (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory < 2) return false;
      if (navigator.connection && navigator.connection.saveData) return false;
    } catch (e) { /* 判斷失敗就當可以播 */ }
    return typeof document.createElement('video').canPlayType === 'function';
  }
  /** 劇情自動播放前問這個：設定開著、裝置也適合 */
  function can() { return enabled() && deviceOk(); }

  /** 先找圖片快取，沒有再上網抓（回傳 Response 或 null） */
  function getRes(src) {
    var net = function () { return fetch(src, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r : null; }); };
    if (!window.caches) return net();
    return caches.open(IMG_CACHE).then(function (c) {
      return c.match(src, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return net().then(function (r) { if (r) { try { c.put(src, r.clone()); } catch (e) { /* 存不進去也照播 */ } } return r; });
      });
    }).catch(net);
  }

  var pre = {}, queue = Promise.resolve(), flying = {};
  /** 下載一支（影片＋poster）存進圖片快取，回傳 Promise（成功或失敗都會 resolve，不會卡住）；載入畫面算進度用 */
  function fetchOne(id) {
    if (!LIST[id]) return Promise.resolve(false);
    if (!flying[id]) {
      flying[id] = Promise.all([
        getRes(LIST[id].src).then(function (r) { return r ? r.blob().then(function () { return true; }) : false; }),
        fetch(LIST[id].poster, { credentials: 'same-origin' }).catch(function () { return null; })
      ]).then(function (rs) { if (!rs[0]) delete flying[id]; return rs[0]; }, function () { delete flying[id]; return false; });
    }
    return flying[id];
  }
  /** 背景預取（一支一支依序下載，不搶網路）；已在快取裡的直接跳過 */
  function prefetch(ids) {
    if (!can() || !window.caches) return;
    [].concat(ids).forEach(function (id) {
      if (!LIST[id] || pre[id]) return;
      pre[id] = true;
      queue = queue.then(function () {
        return caches.open(IMG_CACHE).then(function (c) {
          return c.match(LIST[id].src, { ignoreSearch: true }).then(function (hit) {
            if (hit) return;
            return Promise.all([fetch(LIST[id].src, { credentials: 'same-origin' }), fetch(LIST[id].poster, { credentials: 'same-origin' })]).then(function (rs) {
              if (rs[1].ok) c.put(LIST[id].poster, rs[1]).catch(function () { /* */ });
              if (rs[0].ok) return c.put(LIST[id].src, rs[0]);
              pre[id] = false;
            });
          });
        }).catch(function () { pre[id] = false; });   // 離線等：下次再試
      });
    });
  }

  /**
   * 打開一支影片。host：放進哪個元素（劇情框、飛行畫面）；沒給就蓋滿整個畫面。
   * 回傳控制器：
   *   ready：Promise<boolean>，1.5 秒內可以播＝true；不能播＝false（元素已經收掉，呼叫的人改演靜態劇情）
   *   playTo(t)：從目前位置播到第 t 秒（沒給就播到結束）後停在那一格；按略過會立刻結束。回傳 Promise<'end'|'skip'>
   *   seek(t)、at(t, fn)、skipped()、close()
   * o.skip === false：不出現略過按鈕（例如分段停的中間）；o.onSkip：按略過時通知
   * o.sound：有音軌的影片（LIST 的 sound）要不要出聲（呼叫的人傳 App 的音效開關）；先靜音開始播，再試著打開聲音，瀏覽器不准就退回靜音繼續播
   */
  function open(id, o) {
    o = o || {};
    var it = LIST[id], url = null, closed = false, isSkipped = false, wake = null, fin = null;
    var box = document.createElement('div');
    box.className = 'cgv' + (o.host ? '' : ' cgv-full' + (it.ratio === '9:16' ? '' : ' cgv-contain')) + (o.cls ? ' ' + o.cls : '');   // 冒險回憶重看橫的影片：完整顯示不裁切
    box.setAttribute('data-video', id);
    box.style.backgroundImage = 'url(' + it.poster + ')';
    box.innerHTML = '<video muted playsinline webkit-playsinline preload="auto" disablepictureinpicture></video>';
    var v = box.firstChild, cues = [];
    v.addEventListener('timeupdate', function () { cues.forEach(function (c) { if (!c.done && v.currentTime >= c.t) { c.done = true; try { c.fn(); } catch (e) { /* */ } } }); });
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('poster', it.poster);
    (o.host || document.body).appendChild(box);
    var skipBtn = null, skipTimer = null;
    function doSkip(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      if (closed || isSkipped) return;
      isSkipped = true;
      if (o.onSkip) o.onSkip();
      try { v.pause(); } catch (er) { /* */ }
      if (wake) { var w = wake; wake = null; w('skip'); }
    }
    function armSkip() {   // 開始播放 1 秒後才出略過鈕（分段播的影片：第一次播才開始算）
      if (o.skip === false || skipTimer || closed) return;
      skipTimer = setTimeout(function () {
        if (closed) return;
        skipBtn = document.createElement('button');
        skipBtn.type = 'button'; skipBtn.className = 'cgv-skip'; skipBtn.setAttribute('data-video-skip', '');
        skipBtn.textContent = '略過 ▶';
        skipBtn.addEventListener('click', doSkip);
        box.appendChild(skipBtn);
        box.addEventListener('click', doSkip);
      }, SKIP_AT);
    }
    function close() {
      if (closed) return; closed = true;
      clearTimeout(skipTimer);
      if (wake) { var w = wake; wake = null; w('skip'); }
      try { v.pause(); } catch (e) { /* */ }
      v.removeAttribute('src');
      try { v.load(); } catch (e) { /* */ }
      if (box.parentNode) box.parentNode.removeChild(box);
      if (url) { URL.revokeObjectURL(url); url = null; }
      if (fin) fin(false);   // 還在等能不能播就被收掉（例如按了整段略過）：立刻回答不能播
    }
    var ready = new Promise(function (resolve) {
      var done = false;
      fin = function (ok) { if (done) return; done = true; clearTimeout(t); if (!ok) close(); resolve(ok); };
      var t = setTimeout(function () { fin(false); }, o.wait || WAIT);
      getRes(it.src).then(function (r) { return r ? r.blob() : null; }).then(function (b) {
        if (done || closed || !b || !b.size) { if (!done) fin(false); return; }
        url = URL.createObjectURL(b);
        v.addEventListener('error', function () { fin(false); });
        v.addEventListener('canplay', function () { fin(true); }, { once: true });
        v.addEventListener('loadeddata', function () { fin(true); }, { once: true });
        v.src = url;
        try { v.load(); } catch (e) { /* */ }
      }).catch(function () { fin(false); });
    });
    function playTo(t) {
      return new Promise(function (resolve) {
        if (closed || isSkipped) { resolve('skip'); return; }
        wake = resolve;
        var raf = 0;
        var finish = function (how) { cancelAnimationFrame(raf); v.removeEventListener('ended', end); if (wake === resolve) { wake = null; resolve(how); } };
        var end = function () { finish('end'); };
        // 分段停：每一個畫面都檢查（timeupdate 約 0.25 秒才一次，會停過頭、看到下一個鏡頭）；停過頭就退回第 t 秒那一格
        var tick = function () {
          if (closed || wake !== resolve) return;
          if (v.currentTime >= t - 0.02) {
            try { v.pause(); if (v.currentTime > t + 0.03) v.currentTime = t; } catch (e) { /* */ }
            finish('end'); return;
          }
          raf = requestAnimationFrame(tick);
        };
        if (t != null) raf = requestAnimationFrame(tick);
        v.addEventListener('ended', end);
        armSkip();
        var p = v.play();
        if (p && p.catch) p.catch(function () { finish('skip'); });   // iPhone 省電模式等擋住自動播放：當成略過
        if (p && p.then) p.then(trySound, function () { /* 上面已處理 */ });
        // 保險：影片卡住時最多等 長度＋3 秒
        var left = ((t != null ? t : (v.duration || 30)) - (v.currentTime || 0)) * 1000 + 3000;
        setTimeout(function () { finish('end'); }, Math.max(1000, left));
      });
    }
    /** 2026-12-23：有音軌的影片在開始播之後才打開聲音；瀏覽器擋（沒有點過畫面等）會把影片暫停，就關回靜音接著播 */
    function trySound() {
      if (!o.sound || !it.sound || !v.muted || closed || isSkipped) return;
      try { v.muted = false; } catch (e) { return; }
      setTimeout(function () {
        if (closed || isSkipped || !wake || !v.paused || v.ended) return;
        v.muted = true; var p2 = v.play(); if (p2 && p2.catch) p2.catch(function () { /* */ });
      }, 60);
    }
    return {
      el: box, video: v, ready: ready, playTo: playTo, close: close,
      seek: function (t) { try { v.currentTime = t; } catch (e) { /* */ } },
      /** 播到第 t 秒時做一件事（不暫停；例如 F1 火箭觸地的「轟隆」） */
      at: function (t, fn) { cues.push({ t: t, fn: fn }); },
      skipped: function () { return isSkipped; }
    };
  }

  /** 一口氣播完一支：能播就播到結束（或略過）回傳 true；不能播回傳 false（呼叫的人改演靜態劇情）。o.keep：播完先不收（呼叫的人自己 close） */
  function play(id, o) {
    o = o || {};
    if (!LIST[id] || (!o.force && !can())) return Promise.resolve(false);
    var c = open(id, o);
    return c.ready.then(function (ok) {
      if (!ok) return false;
      return c.playTo(null).then(function () { if (o.keep) o.keep(c); else c.close(); return true; });
    });
  }

  window.CGPVideo = { LIST: LIST, can: can, deviceOk: deviceOk, enabled: enabled, setEnabled: setEnabled, prefetch: prefetch, fetchOne: fetchOne, open: open, play: play };
})();
