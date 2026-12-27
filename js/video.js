/* 親子集點 — AI 短影片共用播放器（2026-12-22；規格：docs/VIDEO_PLAN.md 第 2 節）
 * 5 支一次性劇情過場（Google Vids 生成，已去音軌、壓成 H.264）：
 *   flight（V4 通用專機飛行，9:16 全螢幕）、rocket（V3 火島火箭，4:3）、fn_open／fn_laugh／fn_gather（第 100 格 F1～F3，16:9 放進 4:3 劇情框 cover）。
 * 播放方式（iPhone 相容）：fetch 整個 mp4（先找圖片快取 cgp-img-v1）→ blob → URL.createObjectURL 播放；muted＋playsinline＋autoplay，不加 controls、loop。
 * 2026-12-23：rocket 換成有聲版 rocket_v2.mp4（o.sound 打開時，開始播之後才取消靜音）；2026-12-27：flight 也接回原本的聲音 flight_v2.mp4；F1～F3 照舊無音軌。
 * 1 秒後出現「略過 ▶」，點畫面任何地方也能略過；1.5 秒內還不能播（或出錯、離線、iPhone 省電模式擋自動播放）就放棄，呼叫的人改演原本的靜態劇情。
 * 不播的情況：設定頁關掉「播放劇情動畫」（存在這台裝置）、系統「減少動態效果」、deviceMemory < 2、省流量模式、自動測試 __cgpNoVideo。
 * 放完依序釋放：pause → removeAttribute('src') → load() → 移除元素 → revokeObjectURL。
 * 影片和 poster 不放 SHELL：預取（prefetch）時存進圖片快取，之後離線也能播。
 */
(function () {
  'use strict';
  var IMG_CACHE = 'cgp-img-v1', KEY = 'cgp-video';
  var LIST = {
    flight: { name: '阿翔專機飛行', icon: '✈️', ratio: '9:16', ver: 2, sound: true },
    rocket: { name: '火島火箭發射', icon: '🚀', ratio: '4:3', ver: 2, sound: true },   // 2026-12-23 家長：換有聲版（去掉指揮官人聲，只留點火、引擎、音樂）
    fn_open: { name: '綠洲餐廳開幕：火箭降落', icon: '🎉', ratio: '16:9' },
    fn_laugh: { name: '大家笑成一團', icon: '😆', ratio: '16:9' },
    fn_gather: { name: '五島的朋友到齊了', icon: '🏝️', ratio: '16:9' }
  };
  Object.keys(LIST).forEach(function (id) { LIST[id].src = 'video/' + id + '_v' + (LIST[id].ver || 1) + '.mp4'; LIST[id].poster = 'video/' + id + '_v1.webp'; });   // 換新影片升 ver（同檔名換檔不會立刻生效）；poster 畫面一樣就沿用
  var WAIT = 1500, SKIP_AT = 1000;

  /**
   * 2026-12-27 孩子問「為什麼專機後座沒有人」：把孩子自己的角色畫進後座（影片 flight、飛行圖 pilot_fly.webp），不用每種角色重做影片。
   * TRACK：影片每 1/8 秒後座開口的位置 [中心 x, y, 半寬, 半高, 傾斜度, 大小]（影片 720×1280 的座標；換影片要重量）。
   * KID：8 種角色圖（座標以寬 390 計）：x, y＝坐進去後貼著座位前緣的點、s＝縮放、chin＝下巴（以上整個畫出來，以下才藏進座位）、w＝沒有脖子的角色身體半寬（用圓弧收進座位）、show＝要畫的範圍（去掉尾巴、泡泡）、over＝可以露在座位外面的部分（兔耳、翅膀）。
   */
  var TRACK = [[232.5,567.5,39.0,28.5,-10,1.0],[232.9,569.5,39.0,28.5,-10,1.0],[232.5,572.7,39.0,28.5,-10,1.0],[232.6,575.6,39.0,28.5,-10,1.0],[232.2,577.9,39.0,28.5,-10,1.0],[232.4,580.2,39.0,28.5,-10,1.0],[232.7,583.2,39.2,28.5,-10,1.0],[233.3,585.9,39.5,28.5,-10,1.0],[234.2,586.7,39.7,28.5,-10,1.0],[236.0,585.1,39.8,28.5,-10,1.0],[238.7,582.0,39.8,28.5,-10,1.0],[239.5,577.4,39.8,28.5,-10,1.0],[238.7,571.3,40.1,28.5,-9,1.0],[238.0,565.2,40.4,28.5,-8,1.0],[237.9,561.3,40.5,28.3,-8,1.0],[238.6,560.3,40.5,28.0,-8,1.0],[238.6,561.6,40.5,27.8,-8,1.0],[239.2,563.6,40.8,27.5,-8,1.0],[240.2,568.4,41.1,27.2,-8,1.0],[241.0,576.1,41.4,26.9,-8,1.0],[242.0,586.5,42.0,26.6,-7,1.0],[242.2,596.6,42.6,26.3,-6,1.0],[242.3,604.7,43.3,25.9,-6,1.0],[243.1,609.2,44.2,25.3,-5,1.0],[244.4,610.7,45.0,24.9,-4,1.0],[244.8,611.0,46.1,25.0,-4,1.0],[245.0,610.4,47.2,25.3,-3,1.0],[247.1,610.4,48.2,25.6,-3,1.0],[250.9,611.1,48.8,25.9,-3,1.0],[254.6,610.9,49.3,26.1,-3,1.0],[258.2,609.7,49.9,25.9,-3,1.0],[262.6,607.6,50.4,25.3,-3,1.0],[266.2,605.9,50.8,24.9,-3,1.0],[269.0,605.2,49.9,25.0,-5,0.99],[272.8,604.4,48.8,25.3,-7,0.98],[276.4,603.1,47.4,25.7,-8,0.97],[280.6,602.5,45.8,26.2,-10,0.96],[285.8,600.6,44.1,26.8,-11,0.94],[291.4,597.7,42.4,26.8,-12,0.92],[297.0,594.3,40.7,26.5,-12,0.9],[303.8,590.1,39.0,26.1,-12,0.87],[312.8,585.8,37.0,25.1,-12,0.84],[321.1,582.2,35.1,24.0,-12,0.82],[326.0,577.8,33.3,23.2,-12,0.79],[329.5,573.4,31.9,22.9,-12,0.77],[332.6,568.6,30.5,22.6,-12,0.74],[334.7,563.4,29.3,22.2,-12,0.72],[335.9,557.7,28.3,21.7,-12,0.7],[336.4,553.6,27.3,21.2,-12,0.69],[336.0,553.25,27.0,21.0,-12.0,0.68]];
  var STILL = [295, 505, 40, 21, -10, 1];   // images/earth/trip/pilot_fly.webp（810×1085）的後座
  var KID = {
    roundear: { x: 225, y: 285, s: .42, chin: 222, show: [[40, 0], [390, 0], [390, 400], [125, 400], [125, 215], [95, 200], [40, 130]] },
    longear: { x: 230, y: 285, s: .42, chin: 218, over: [[[0, 0], [100, 0], [85, 225], [80, 300], [0, 300]], [[330, 0], [390, 0], [390, 290], [310, 290], [300, 215], [320, 180]]] },
    horn: { x: 225, y: 285, s: .42, chin: 212 },
    wing: { x: 225, y: 290, s: .42, chin: 222, over: [[[0, 150], [120, 200], [140, 310], [0, 310]], [[290, 220], [320, 150], [390, 150], [390, 310], [290, 310]]] },
    drop: { x: 200, y: 300, s: .39, w: 135, show: [[140, 0], [180, 0], [240, 70], [290, 130], [330, 165], [390, 165], [390, 235], [335, 400], [20, 400], [20, 215], [60, 205], [75, 165], [95, 110]] },
    sprout: { x: 225, y: 300, s: .42, chin: 255 },
    flame: { x: 245, y: 300, s: .4, chin: 255, show: [[60, 0], [350, 0], [350, 400], [110, 400], [110, 225], [60, 200]] },
    stone: { x: 215, y: 305, s: .39, w: 140, show: [[60, 0], [345, 0], [345, 400], [80, 400], [70, 215], [60, 190]] }
  };
  function seatAt(t) {
    var f = Math.max(0, Math.min(TRACK.length - 1, t * 8)), i = Math.floor(f), a = TRACK[i], b = TRACK[Math.min(i + 1, TRACK.length - 1)];
    return a.map(function (n, k) { return n + (b[k] - n) * (f - i); });
  }
  function poly(c, pts) { c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }
  /** 把角色畫進後座：座位前緣以下的身體用開口的形狀遮住，看起來坐在裡面；sway＝輕輕左右晃（弧度） */
  function drawKid(c, img, id, seat, sway) {
    var K = KID[id];
    if (!K || !img.naturalWidth) return;
    var rot = seat[4] * Math.PI / 180, s = K.s * seat[5], rx = K.w ? Math.max(seat[2], K.w * s) : seat[2];
    function sprite() {
      c.translate(seat[0], seat[1] + seat[3]); c.rotate(sway || 0); c.scale(s, s); c.translate(-K.x, -K.y);
    }
    function put(clip) { if (clip) { poly(c, clip); c.clip(); } c.drawImage(img, 0, 0, 390, 390 * img.naturalHeight / img.naturalWidth); }
    c.save();
    c.translate(seat[0], seat[1]); c.rotate(rot);
    c.beginPath(); c.moveTo(-400, -600); c.lineTo(400, -600); c.lineTo(400, 0); c.lineTo(rx, 0); c.ellipse(0, 0, rx, seat[3], 0, 0, Math.PI); c.lineTo(-400, 0); c.closePath(); c.clip();
    c.rotate(-rot); c.translate(-seat[0], -seat[1]);
    sprite(); put(K.show); c.restore();
    if (K.chin) { c.save(); sprite(); c.beginPath(); c.rect(0, -10, 390, K.chin + 10); c.clip(); put(K.show); c.restore(); }   // 頭完整露出來，不會被座位邊緣切掉臉頰
    (K.over || []).forEach(function (pts) { c.save(); sprite(); put(pts); c.restore(); });
  }
  function kidSrc(id) { return 'images/characters/v2/' + id + '.webp'; }
  function loadImg(src) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = src; }); }
  /** 飛行圖（影片不能播時用）：把角色畫進後座，回傳新圖的網址（用完要 revokeObjectURL）；失敗回傳原圖 */
  function seatedStill(src, id) {
    if (!KID[id]) return Promise.resolve(src);
    return Promise.all([loadImg(src), loadImg(kidSrc(id))]).then(function (r) {
      var cv = document.createElement('canvas'); cv.width = r[0].naturalWidth; cv.height = r[0].naturalHeight;
      var c = cv.getContext('2d'); c.drawImage(r[0], 0, 0); drawKid(c, r[1], id, STILL, 0);
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b ? URL.createObjectURL(b) : src); }, 'image/webp', .9); });
    }).catch(function () { return src; });
  }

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
  /** 影片上面疊一層畫布，跟著影片時間把角色畫在後座；回傳停止的函式 */
  function seatKid(box, v, id) {
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), off = false, raf = 0, img = null;
    cv.width = 720; cv.height = 1280; cv.className = 'cgv-kid'; cv.setAttribute('data-kid', id); cv.setAttribute('aria-hidden', 'true');
    box.appendChild(cv);
    function draw(t) { c.clearRect(0, 0, 720, 1280); drawKid(c, img, id, seatAt(t), Math.sin(t * 2.6) * .035); cv.setAttribute('data-t', t.toFixed(2)); }
    // 有 requestVideoFrameCallback 就用正在顯示的那一格的時間，角色才不會比飛機快或慢
    var byFrame = typeof v.requestVideoFrameCallback === 'function';
    function next() { if (off) return; if (byFrame) v.requestVideoFrameCallback(function (now, m) { if (off) return; draw(m.mediaTime); next(); }); else raf = requestAnimationFrame(function () { if (off) return; draw(v.currentTime || 0); next(); }); }
    loadImg(kidSrc(id)).then(function (im) { if (off) return; img = im; draw(v.currentTime || 0); next(); }).catch(function () { /* 沒有角色圖：照原本的影片 */ });
    return function () { off = true; cancelAnimationFrame(raf); };
  }

  function open(id, o) {
    o = o || {};
    var it = LIST[id], url = null, closed = false, isSkipped = false, wake = null, fin = null;
    var box = document.createElement('div');
    box.className = 'cgv' + (o.host ? '' : ' cgv-full' + (it.ratio === '9:16' ? '' : ' cgv-contain')) + (o.cls ? ' ' + o.cls : '');   // 冒險回憶重看橫的影片：完整顯示不裁切
    box.setAttribute('data-video', id);
    box.style.backgroundImage = 'url(' + it.poster + ')';
    box.innerHTML = '<video muted playsinline webkit-playsinline preload="auto" disablepictureinpicture></video>';
    var v = box.firstChild, cues = [], stopKid = null;
    if (id === 'flight' && KID[o.kid]) stopKid = seatKid(box, v, o.kid);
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
      if (stopKid) stopKid();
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

  window.CGPVideo = { LIST: LIST, can: can, deviceOk: deviceOk, enabled: enabled, setEnabled: setEnabled, seatedStill: seatedStill, KID: KID, prefetch: prefetch, fetchOne: fetchOne, open: open, play: play };
})();
