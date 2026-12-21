/* 我的餐廳 3a：萊莫超市採購＋冰箱（2026-12-20；docs/earth/MY_RESTAURANT_PLAN.md、COIN_ECONOMY_PLAN.md）
 * 採購用清單（不玩條碼遊戲）：分區分頁、＋／－ 數量、總共幾元、結帳 → store.buyFood。
 * 商品圖沿用超市的 images/earth/market/item_*.webp（不放 SHELL；麵粉、冰塊 12-20 交件）；五島特產先用表情符號。
 * 冰箱：照份數顯示，生鮮標「還能放 N 天」（只算開餐廳日），乾貨、特產不會壞。 */
(function () {
  'use strict';
  window.CGPPantry = function (A) {
    var M = 'images/earth/market/', FOOD = A.FOOD;
    var HAS_IMG = { milk: 1, egg: 1, chicken: 1, carrot: 1, potato: 1, tomato: 1, broccoli: 1, mushroom: 1, apple: 1, banana: 1, orange: 1, rice: 1, toast: 1, flour: 1, ice: 1 };   // 麵粉、冰塊：家長 12-20 交件
    var ZONES = [
      { id: 'cold', name: '冷藏', icon: '🧊', items: ['milk', 'egg', 'chicken', 'ice'] },
      { id: 'veg', name: '蔬菜', icon: '🥕', items: ['carrot', 'potato', 'tomato', 'broccoli', 'mushroom'] },
      { id: 'fruit', name: '水果', icon: '🍎', items: ['apple', 'banana', 'orange'] },
      { id: 'grain', name: '米麵', icon: '🌾', items: ['rice', 'flour', 'toast'] },
      { id: 'spc', name: '五島特產', icon: '🏝️', items: ['spice', 'octo', 'nut', 'teabag', 'pearl'] }
    ];
    function pic(id) {
      return HAS_IMG[id] ? '<img src="' + M + 'item_' + id + '.webp" alt="" draggable="false">' : '<i class="pn-emo" aria-hidden="true">' + FOOD[id].icon + '</i>';
    }
    function style() {
      if (document.getElementById('pantry-style')) return;
      var s = document.createElement('style'); s.id = 'pantry-style';
      s.textContent = [
        '#pantry{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;gap:8px;padding:10px 10px calc(10px + env(safe-area-inset-bottom));background:#fbf1df;overflow:auto;font-weight:700}',
        '#pantry .pn-top{display:flex;align-items:center;gap:8px}#pantry h2{margin:0;font-size:1.2rem;flex:1}',
        '#pantry .pn-coin{background:#fff3c4;border-radius:999px;padding:4px 10px}',
        '#pantry .pn-tip{margin:0;padding:8px 12px;border-radius:14px;background:#fff;min-height:1.4em}#pantry .pn-tip.warn{background:#ffe1d6;color:#a3361b}',
        '#pantry .pn-tabs{display:flex;gap:6px;overflow-x:auto}#pantry .pn-tabs button{flex:none;border:0;border-radius:999px;padding:6px 12px;background:#efe0c4;font:inherit}#pantry .pn-tabs button.on{background:#f0a020;color:#fff}',
        '#pantry .pn-list{display:grid;gap:8px}',
        '#pantry .pn-row{display:grid;grid-template-columns:56px minmax(0,1fr) auto;align-items:center;gap:10px;padding:8px;border-radius:16px;background:#fff}',
        '#pantry .pn-row img,#pantry .pn-emo{width:56px;height:56px;object-fit:contain;display:grid;place-items:center;font-size:2.2rem;font-style:normal}',
        '#pantry .pn-row small{display:block;color:#8a7560}',
        '#pantry .pn-qty{display:flex;align-items:center;gap:6px}#pantry .pn-qty button{width:38px;height:38px;border-radius:50%;border:0;background:#f6d98f;font:inherit;font-size:1.2rem}#pantry .pn-qty b{min-width:1.5em;text-align:center}',
        '#pantry .pn-bar{position:sticky;bottom:0;display:flex;align-items:center;gap:8px;padding:10px;border-radius:16px;background:#fff7e6;box-shadow:0 -2px 8px #0001}#pantry .pn-bar span{flex:1}',
        '#pantry .pn-left{display:inline-block;margin-left:4px;padding:1px 8px;border-radius:999px;background:#e5f5df;color:#2f7a2a;font-size:.8rem}#pantry .pn-left.soon{background:#ffe1d6;color:#a3361b}',
        '#pantry .pn-empty{text-align:center;color:#8a7560;padding:24px}'
      ].join('');
      document.head.appendChild(s);
    }
    function shell(title, aria) {
      style();
      var el = document.createElement('div');
      el.id = 'pantry'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', aria);
      el.innerHTML = '<div class="pn-top"><h2>' + title + '</h2><span class="pn-coin" data-a="coin"></span><button type="button" class="btn" data-a="exit">離開</button></div>' +
        '<p class="pn-tip" data-a="tip" aria-live="polite"></p><div data-a="body"></div>';
      document.body.appendChild(el);
      return el;
    }

    /** 萊莫超市採購 */
    function shop(childId) {
      var store = A.store, child = store.getChild(childId), el = shell('🛒 萊莫超市採購', '萊莫超市採購');
      var cart = {}, zone = 'cold', $ = function (q) { return el.querySelector(q); };
      function total() { return Object.keys(cart).reduce(function (s, id) { return s + FOOD[id].p * cart[id]; }, 0); }
      function tip(t, warn) { var p = $('[data-a=tip]'); p.textContent = t; p.classList.toggle('warn', !!warn); }
      function draw() {
        var p = store.getPlayer(childId), t = total(), z = ZONES.filter(function (x) { return x.id === zone; })[0];
        $('[data-a=coin]').textContent = '🪙 ' + p.coins + ' 元';
        $('[data-a=body]').innerHTML = '<div class="pn-tabs">' + ZONES.map(function (x) {
          return '<button type="button" data-zone="' + x.id + '" class="' + (x.id === zone ? 'on' : '') + '">' + x.icon + ' ' + x.name + '</button>';
        }).join('') + '</div><div class="pn-list">' + z.items.map(function (id) {
          var F = FOOD[id], q = cart[id] || 0;
          var info = F.p + ' 元／' + F.unit + (F.portions > 1 ? '（' + F.portions + ' 份）' : '') + (F.special ? '・放 6 個開餐廳日・最多 9 份，你有 ' + (p.specials[id] || 0) + ' 份' : F.fresh ? '・放 3 個開餐廳日' : '・不會壞');
          return '<div class="pn-row" data-item="' + id + '">' + pic(id) + '<span><b>' + F.name + (F.isNew ? ' 🆕' : '') + '</b><small>' + info + '</small></span>' +
            '<span class="pn-qty"><button type="button" data-minus="' + id + '" aria-label="少買一' + F.unit + F.name + '"' + (q ? '' : ' disabled') + '>－</button><b>' + q + '</b>' +
            '<button type="button" data-plus="' + id + '" aria-label="多買一' + F.unit + F.name + '">＋</button></span></div>';
        }).join('') + '</div>' +
          '<div class="pn-bar"><span>總共 <b data-testid="pn-total">' + t + '</b> 元' + (t > p.coins ? '（還差 ' + (t - p.coins) + ' 元）' : '') + '</span>' +
          '<button type="button" class="btn primary" data-a="pay"' + (t && t <= p.coins ? '' : ' disabled') + '>結帳</button></div>';
      }
      tip('萊莫：「' + child.name + '，要幫餐廳買什麼？生鮮只能放 3 個開餐廳日，買剛好就好喔！」');
      draw();
      return new Promise(function (resolve) {
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-zone],[data-plus],[data-minus],[data-a=pay],[data-a=exit]'); if (!b) return;
          if (b.getAttribute('data-a') === 'exit') { el.remove(); resolve(); return; }
          if (b.hasAttribute('data-zone')) { zone = b.getAttribute('data-zone'); draw(); return; }
          var id = b.getAttribute('data-plus') || b.getAttribute('data-minus');
          if (id) {
            var q = (cart[id] || 0) + (b.hasAttribute('data-plus') ? 1 : -1), p = store.getPlayer(childId);
            if (FOOD[id].special && (p.specials[id] || 0) + q * FOOD[id].portions > 9) { tip(FOOD[id].name + '最多只能放 9 份喔！', true); return; }
            if (q > 20) { tip('一次最多買 20' + FOOD[id].unit + '！', true); return; }
            if (q > 0) cart[id] = q; else delete cart[id];
            var t = total();
            if (t > p.coins) tip('總共 ' + t + ' 元，你只有 ' + p.coins + ' 元，少買一點吧！', true); else tip('總共 ' + t + ' 元。');
            draw(); return;
          }
          var r = store.buyFood(childId, cart);
          if (!r.ok) { tip(r.why === 'coins' ? '錢不夠喔！' : r.why === 'full' ? FOOD[r.id].name + '最多只能放 9 份！' : r.why === 'locked' ? '正式開幕之後才能採購喔！' : '還沒選東西喔！', true); return; }
          cart = {};
          tip('嗶！付了 ' + r.total + ' 元，東西都放進冰箱了。剩 ' + r.coins + ' 元。');
          if (A.toast) A.toast('🛒 採購 ' + r.total + ' 元，放進冰箱了', 'pos');
          draw();
        });
      });
    }

    /** 冰箱：看庫存 */
    function fridge(childId) {
      var store = A.store, el = shell('🧊 餐廳冰箱', '餐廳冰箱'), p = store.getPlayer(childId), list = store.fridgeView(childId);
      el.querySelector('[data-a=coin]').textContent = '🪙 ' + p.coins + ' 元';
      var w = p.fridgeWaste && p.fridgeWaste.date === store.today() ? p.fridgeWaste.items : [];
      el.querySelector('[data-a=tip]').textContent = w.length ? '🥀 放太久壞掉丟掉了：' + w.map(function (x) { return FOOD[x.id].name + ' ' + x.n + ' 份'; }).join('、') + '。下次買剛好就好！'
        : '生鮮只能放 3 個開餐廳日、五島特產 6 個（去冒險的日子不算），米和麵粉不會壞。';
      if (w.length) el.querySelector('[data-a=tip]').classList.add('warn');
      el.querySelector('[data-a=body]').innerHTML = list.length ? '<div class="pn-list">' + list.map(function (x) {
        var left = x.left == null ? '' : '<span class="pn-left' + (x.left <= 1 ? ' soon' : '') + '">' + (x.left <= 0 ? '今天就要用完' : '還能放 ' + x.left + ' 天') + '</span>';
        return '<div class="pn-row" data-item="' + x.id + '">' + pic(x.id) + '<span><b>' + x.name + '</b>' + left + '<small>' + (x.special ? '五島特產' : FOOD[x.id].fresh ? '生鮮' : '乾貨') + '</small></span><b>' + x.n + ' 份</b></div>';
      }).join('') + '</div>' : '<p class="pn-empty">冰箱空空的，去萊莫超市採購吧！</p>';
      return new Promise(function (resolve) {
        el.querySelector('[data-a=exit]').onclick = function () { el.remove(); resolve(); };
      });
    }
    return { shop: shop, fridge: fridge };
  };
})();
