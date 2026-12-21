/* 我的餐廳 3b：開店準備＋結算畫面（2026-12-21；docs/earth/MY_RESTAURANT_PLAN.md、COIN_ECONOMY_PLAN.md 第四、六節）
 * 家長 12-21：開店前一次做好。準備畫面：每道菜選「放不放上菜單」、價格（便宜／普通／貴）、做幾份（看冰箱的材料夠做幾份）。
 * 營業（帶位、點餐、送餐、結帳、收拾）在 js/resto.js 的 opt.biz；做菜沿用 kitchen.js（蔬菜湯）、tea.js（珍珠奶茶）。
 * 結算畫面：收入－水電瓦斯＝放進島嶼幣；材料錢（約）、賣不完的、沒吃到的客人；小莉給一句建議（餐廳是小莉說話，萊莫是超市店員）。
 * 3c（12-21）：口碑（準備畫面、結算都看得到）、客人小狀況做得好不好、沒賣完的菜萊莫來換 1 樣便宜材料。 */
(function () {
  'use strict';
  window.CGPBiz = function (A) {
    var BIZ = A.BIZ, FOOD = A.FOOD, h = A.h;
    var NPC = 'images/earth/npc/';
    function style() {
      if (document.getElementById('biz-style')) return;
      var s = document.createElement('style'); s.id = 'biz-style';
      s.textContent = [
        '#biz{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;gap:8px;padding:10px 10px calc(10px + env(safe-area-inset-bottom));background:#fbf1df;overflow:auto;font-weight:700;color:#4a2d1c}',
        '#biz .bz-top{display:flex;align-items:center;gap:8px}#biz h2{margin:0;font-size:1.2rem;flex:1}',
        '#biz .bz-coin{background:#fff3c4;border-radius:999px;padding:4px 10px}',
        '#biz .bz-tip{display:flex;gap:8px;align-items:center;margin:0;padding:8px 12px;border-radius:14px;background:#fff}#biz .bz-tip img{width:48px;height:48px;object-fit:contain;flex:none}#biz .bz-tip.warn{background:#ffe1d6;color:#a3361b}',
        '#biz .bz-dish{display:grid;gap:6px;padding:10px;border-radius:16px;background:#fff;border:3px solid transparent}#biz .bz-dish.on{border-color:#f0a020;background:#fff8e6}#biz .bz-dish.off{opacity:.6}',
        '#biz .bz-head{display:flex;align-items:center;gap:8px}#biz .bz-head label{display:flex;align-items:center;gap:8px;flex:1;font-size:1.05rem}#biz .bz-head input{width:24px;height:24px;accent-color:#f0a020}',
        '#biz .bz-head small,#biz .bz-dish>small{color:#8a7560;font-size:.8rem}',
        '#biz .bz-lv{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#biz .bz-lv button{border:2px solid #efe0c4;border-radius:12px;background:#fff;padding:6px 2px;font:inherit}#biz .bz-lv button.on{border-color:#f0a020;background:#fff1cc}#biz .bz-lv small{display:block;font-size:.75rem;color:#8a7560}',
        '#biz .bz-n{display:flex;align-items:center;gap:8px}#biz .bz-n button{width:38px;height:38px;border-radius:50%;border:0;background:#f6d98f;font:inherit;font-size:1.2rem}#biz .bz-n b{min-width:2em;text-align:center}',
        '#biz .bz-bar{position:sticky;bottom:0;display:flex;align-items:center;gap:8px;padding:10px;border-radius:16px;background:#fff7e6;box-shadow:0 -2px 8px #0001}#biz .bz-bar span{flex:1}',
        '#biz .bz-res{display:grid;gap:6px;padding:12px;border-radius:16px;background:#fff}#biz .bz-row{display:flex;justify-content:space-between;gap:8px}#biz .bz-row.big{font-size:1.25rem;border-top:2px dashed #efe0c4;padding-top:6px}',
        '#biz .bz-rep{margin:0;padding:6px 12px;border-radius:12px;background:#eef6e4;color:#3d5f2a;font-size:.9rem}',
        '#biz .pos{color:#2f7a2a}#biz .neg{color:#a3361b}'
      ].join('');
      document.head.appendChild(s);
    }
    function shell(title, aria) {
      style();
      var el = document.createElement('div');
      el.id = 'biz'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', aria);
      el.innerHTML = '<div class="bz-top"><h2>' + title + '</h2><span class="bz-coin" data-a="coin"></span><button type="button" class="btn" data-a="exit">離開</button></div><div data-a="body"></div>';
      document.body.appendChild(el);
      return el;
    }
    function face(k) { return '<img src="' + NPC + k + '.webp" alt="">'; }
    function foodName(id) { return FOOD[id].icon + FOOD[id].name; }

    /** 開店準備：回傳 plan（{ 菜: { lv, n } }），按離開回傳 null */
    function plan(childId) {
      var store = A.store, child = store.getChild(childId), el = shell('🍳 開店準備', '開店準備');
      var info = store.bizMenuInfo(childId), sel = {}, warn = '';
      info.forEach(function (m) { if (m.ready && m.can > 0) sel[m.id] = { on: true, lv: 1, n: m.can }; });
      el.querySelector('[data-a=coin]').textContent = '🪙 ' + store.getPlayer(childId).coins + ' 元';
      function repLine() {   // 3c 口碑
        return '<p class="bz-rep" data-testid="biz-rep">' + (store.getPlayer(childId).bizRep ? '💬 口碑：好評！上次客人的小狀況處理得很好，今天會多來 1 位客人。' : '💬 口碑：客人有小狀況時，第一次就做對，下次營業會多來 1 位客人。') + '</p>';
      }
      function draw() {
        var on = Object.keys(sel).filter(function (d) { return sel[d].on; }), portions = on.reduce(function (t, d) { return t + sel[d].n; }, 0);
        var say = warn || (on.length ? '今天大概有 3～5 位客人。做太多賣不完會浪費，做太少客人會吃不到喔！' : child.name + '，先選今天要賣的菜！');
        el.querySelector('[data-a=body]').innerHTML = '<p class="bz-tip' + (warn ? ' warn' : '') + '" data-a="tip">' + face('xiaoli_talk') + '<span>' + h(say) + '</span></p>' + repLine() +
          '<div style="display:grid;gap:8px">' + info.map(function (m) {
            var sv = sel[m.id], why = !m.ready ? '做菜遊戲準備中，之後開放' : m.can < 1 ? '材料不夠：' + m.miss.map(foodName).join('、') + '（去萊莫超市採購）' : '冰箱的材料最多做 ' + m.can + ' 份';
            var need = Object.keys(m.need).map(function (id) { return foodName(id) + (m.need[id] > 1 ? '×' + m.need[id] : ''); }).join('＋');
            var card = '<div class="bz-dish' + (sv && sv.on ? ' on' : '') + (sv ? '' : ' off') + '" data-dish="' + m.id + '">' +
              '<div class="bz-head"><label><input type="checkbox" data-on="' + m.id + '"' + (sv && sv.on ? ' checked' : '') + (sv ? '' : ' disabled') + '>' + m.icon + ' ' + h(m.name) + '</label></div>' +
              '<small>' + h(why) + '・材料：' + h(need) + '・一份材料約 ' + m.cost1 + ' 元</small>';
            if (sv && sv.on) {
              card += '<div class="bz-lv" role="radiogroup" aria-label="價格">' + m.price.map(function (p, k) {
                return '<button type="button" data-lv="' + m.id + ':' + k + '" class="' + (sv.lv === k ? 'on' : '') + '">' + BIZ.LV[k] + '<small>' + p + ' 元</small></button>';
              }).join('') + '</div>' +
                '<div class="bz-n"><span>做幾份？</span><button type="button" data-n="' + m.id + ':-1" aria-label="少做一份">－</button><b data-testid="bz-n-' + m.id + '">' + sv.n + '</b><button type="button" data-n="' + m.id + ':1" aria-label="多做一份">＋</button></div>';
            }
            return card + '</div>';
          }).join('') + '</div>' +
          '<div class="bz-bar"><span>菜單 ' + on.length + ' 道・一共 ' + portions + ' 份</span><button type="button" class="btn primary" data-a="go"' + (on.length ? '' : ' disabled') + '>開店！</button></div>';
      }
      draw();
      return new Promise(function (resolve) {
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-on],[data-lv],[data-n],[data-a=go],[data-a=exit]'); if (!b) return;
          warn = '';
          if (b.getAttribute('data-a') === 'exit') { el.remove(); resolve(null); return; }
          if (b.hasAttribute('data-on')) { var d = b.getAttribute('data-on'); sel[d].on = b.checked; draw(); return; }
          if (b.hasAttribute('data-lv')) { var q = b.getAttribute('data-lv').split(':'); sel[q[0]].lv = +q[1]; draw(); return; }
          if (b.hasAttribute('data-n')) {
            var w = b.getAttribute('data-n').split(':'), m = info.filter(function (x) { return x.id === w[0]; })[0], n = sel[w[0]].n + (+w[1]);
            if (n < 1) warn = '至少做 1 份；不想賣就把勾勾拿掉。';
            else if (n > m.can) warn = m.can >= BIZ.DISHES[m.id].max ? '一次最多做 ' + m.can + ' 份！' : '冰箱的材料只夠做 ' + m.can + ' 份喔！';
            else sel[w[0]].n = n;
            draw(); return;
          }
          var out = {};
          Object.keys(sel).forEach(function (d) { if (sel[d].on) out[d] = { lv: sel[d].lv, n: sel[d].n }; });
          el.remove(); resolve(out);
        });
      });
    }

    var TIP = {
      pricey: '有客人覺得太貴就走了。下次可以把價格調成「普通」或「便宜」，客人會比較多喔！',
      soldout: '有客人想吃的賣完了！下次材料多買一點、多做幾份。',
      unsold: '做太多了，有些菜賣不完。下次少做一點，比較不浪費！',
      good: '今天的價格和份數都剛剛好，做得太好了！'
    };
    var EVN = { spill: '把水打翻了', napkin: '要紙巾', forgot: '忘了紙袋', toilet: '問廁所在哪裡', more: '要再多點 1 份' };
    /** 結算畫面（按「收下」或「離開」結束） */
    function settle(childId, r, menu) {
      var store = A.store, child = store.getChild(childId), el = shell('📊 今天的結算', '今天的結算');
      el.querySelector('[data-a=coin]').textContent = '🪙 ' + r.coins + ' 元';
      var rows = function (o) { return Object.keys(o).map(function (d) { return BIZ.DISHES[d].icon + BIZ.DISHES[d].name + ' ' + o[d] + ' 份'; }).join('、') || '沒有'; };
      var sold = {}; Object.keys(r.sold).forEach(function (d) { if (r.sold[d]) sold[d] = r.sold[d]; });
      el.querySelector('[data-a=body]').innerHTML =
        '<p class="bz-tip">' + face('xiaoli_smile') + '<span>' + h(child.name + '，今天辛苦了！' + TIP[r.tip]) + (r.vsLast != null ? h(r.vsLast > 0 ? '比上次多賺 ' + r.vsLast + ' 元！' : r.vsLast < 0 ? '比上次少賺 ' + (-r.vsLast) + ' 元，下次加油！' : '和上次賺的一樣多！') : '') + '</span></p>' +
        '<div class="bz-res" data-testid="biz-result">' +
        '<div class="bz-row"><span>🧑‍🤝‍🧑 客人</span><b>' + r.guests + ' 位（買了 ' + r.buyers + ' 位）</b></div>' +
        (r.pricey ? '<div class="bz-row"><span>💸 覺得太貴走了</span><b class="neg">' + r.pricey + ' 位</b></div>' : '') +
        (r.soldout ? '<div class="bz-row"><span>😢 賣完了沒吃到</span><b class="neg">' + r.soldout + ' 位</b></div>' : '') +
        '<div class="bz-row"><span>🍽️ 賣出</span><b>' + h(rows(sold)) + '</b></div>' +
        (Object.keys(r.unsold).length ? '<div class="bz-row"><span>🥡 沒賣完</span><b class="neg">' + h(rows(r.unsold)) + '</b></div>' : '') +
        '<div class="bz-row"><span>💰 收入</span><b class="pos">＋' + r.income + ' 元</b></div>' +
        '<div class="bz-row"><span>💡 水電＋瓦斯</span><b class="neg">－' + r.fee + ' 元</b></div>' +
        '<div class="bz-row big"><span>🪙 放進島嶼幣</span><b class="pos">＋' + r.profit + ' 元</b></div>' +
        '<div class="bz-row"><span>🛒 買材料大約花了</span><b>' + r.cost + ' 元</b></div>' +
        '<div class="bz-row"><span>📈 今天大約賺了</span><b class="' + (r.earn >= 0 ? 'pos' : 'neg') + '">' + (r.earn >= 0 ? '＋' : '－') + Math.abs(r.earn) + ' 元</b></div>' +
        (r.ev ? '<div class="bz-row" data-testid="biz-ev"><span>🙋 客人小狀況</span><b class="' + (r.ev.ok ? 'pos' : '') + '">' + EVN[r.ev.kind] + (r.ev.ok ? '・處理得很好！' : r.ev.ok === false ? '・下次會更好' : '') + '</b></div>' : '') +
        '<div class="bz-row" data-testid="biz-rep"><span>💬 口碑</span><b>' + (r.rep ? '好評！下次營業客人 +1 位' : '還沒有加分') + '</b></div>' +
        '<small>「大約賺了」＝收入－水電瓦斯－材料錢（材料在超市買的時候已經付過了）。</small></div>' +
        (r.swap ? '<p class="bz-tip" data-testid="biz-swap">' + face('lemo_wave') + '<span>' + h('萊莫：沒賣完的菜給我吧！我跟你換 ' + r.swap.icon + r.swap.name + ' 1 ' + r.swap.unit + '，已經放進冰箱囉！') + '</span></p>' : '') +
        '<div class="bz-bar"><span>明天再來開店吧！</span><button type="button" class="btn primary" data-a="exit2">好！</button></div>';
      return new Promise(function (resolve) {
        el.addEventListener('click', function (e) { if (e.target.closest('[data-a=exit],[data-a=exit2]')) { el.remove(); resolve(); } });
      });
    }
    return { plan: plan, settle: settle };
  };
})();
