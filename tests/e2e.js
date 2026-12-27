// 端對端測試（手機尺寸）：node tests/e2e.js
// 需要 Playwright；會自動啟動本機靜態伺服器。
const { chromium, devices } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const SHOT_DIR = process.env.SHOT_DIR || null;
const REQ_LOG = [];          // 伺服器收到的路徑（離線快取測試用）
let SW_OVERRIDE = null;      // 模擬升版：改由這段內容回應 sw.js

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      REQ_LOG.push(p);
      if (p === '/sw.js' && SW_OVERRIDE) { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(SW_OVERRIDE); }
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    }).listen(0, () => resolve(server));
  });
}

/**
 * 2026-12-19 礦車轉軌道（js/railgame.js）自動玩到畫面上的這一局結束：開始卡、下一關、完成、寶石碎光都會按；
 * 開場（轉轍器卡住了）點轉轍器轉到另一邊。o.wrong＝故意開錯（王者挑戰扣寶石）。回傳 { next: 按了幾次下一關, card: 最後一張卡片的字 }。需要 window.__cgpRailFast。
 */
async function railAuto(q, o = {}) {
  let next = 0, card = '';
  const tok = Math.random();   // 只玩開始時畫面上的這一局（下一局出現就停）
  for (let k = 0; k < 2500; k++) {
    const st = await q.evaluate(([t, first]) => { const r = document.getElementById('railgame'); if (!r) return null; if (first) r.__tok = t; if (r.__tok !== t) return null;
      const c = r.querySelector('.rg-card:not([hidden])'); return { sw1: r.classList.contains('rg-switch1'), card: c ? c.textContent : '', btn: c ? (c.querySelector('button') || {}).dataset.testid : null }; }, [tok, k === 0]);
    if (!st) break;
    if (st.btn) { card = st.card; if (st.btn === 'rg-next') next++; await q.click('[data-testid=' + st.btn + ']', { timeout: 2000 }).catch(() => {}); continue; }
    if (st.sw1) { if (await q.getAttribute('[data-testid=rg-sw-0]', 'data-dir').catch(() => '') === 'right') await q.click('[data-testid=rg-sw-0]', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(60); continue; }
    const list = await q.evaluate(() => window.CGPRail.need());
    const done = new Set();
    for (const n of list) {
      if (done.has(n.k) || n.rest > 520) continue;
      done.add(n.k);
      const want = o.wrong ? 1 - n.dir : n.dir;
      if (n.now !== want) await q.click('[data-testid=rg-sw-' + n.k + ']', { force: true, timeout: 2000 }).catch(() => {});
    }
    await q.waitForTimeout(30);
  }
  return { next, card };
}

/**
 * 2026-12-14 幫小齒起床出門（js/wake.js）自動玩一步：點發光的地方／道具、書包圖卡（先點一次枕頭看提醒；12-15 起放進書包就自動打勾）、最後檢查、選第一個能選的方法。
 * o.dawdle＝前幾次要選方法時故意不選（等 __cgpWakeWait 秒算拖延）。回傳 false＝畫面上沒有小遊戲了。
 */
/** 2026-12-19 疊木頭蓋樹屋：用和孩子一樣的放法（CGPTreehouse.drop）照設計圖一塊一塊放，等每一塊落穩再放下一塊 */
async function thBuild(q, list) {
  for (const [k, x, r] of list) {
    assert.ok(await q.evaluate(([k, x, r]) => window.CGPTreehouse.drop(k, x, r), [k, x, r]), '放得下 ' + k);
    await q.waitForTimeout(450);
  }
}
const TH_HOUSE = [['block', 300, 1], ['block', 600, 1], ['log', 450, 0], ['plank', 450, 0], ['roof', 450, 0]];   // 任務版設計圖
/** 2026-12-19 森林合唱團自動玩：輪到孩子就照順序點；o.wrong＝第一次輪到時故意點錯 1 次。回傳 { card, wrongs } */
async function chAuto(q, o = {}) {
  let wrongs = 0, wrongLeft = o.wrong ? 1 : 0;
  for (let k = 0; k < 3000; k++) {
    if (await q.$('[data-testid=ch-end]:visible')) break;
    if (await q.$('[data-testid=ch-next]:visible')) { if (o.stopAtNext) break; await q.click('[data-testid=ch-next]'); continue; }   // 只查一次：查兩次時卡片剛好在中間出現，會誤按下一關
    const p = await q.evaluate(() => window.CGPChorus.peek());
    if (!p || p.phase !== 'input') { await q.waitForTimeout(40); continue; }
    let id = p.seq[p.pos];
    if (wrongLeft) { id = ['bird', 'frog', 'cricket'].find((x) => x !== id); wrongLeft--; wrongs++; }
    if (o.kingWrong && p.seq.length >= o.kingWrong) { id = ['bird', 'frog', 'cricket'].find((x) => x !== p.seq[p.pos]); wrongs++; }
    await q.click(`[data-testid=ch-singer-${id}]`, { timeout: 1500 }).catch(() => {});
    await q.waitForTimeout(30);
  }
  return { card: await q.textContent('#chorus .rg-card'), wrongs };
}
async function wakeStep(q, o) {
  const st = await q.evaluate(() => { const w = document.getElementById('wake'); if (!w) return null;
    return { help: !!w.querySelector('[data-testid=wk-help]:not(.go)'), card: [...w.querySelectorAll('.wk-card:not([disabled])')].map((b) => b.dataset.id),
      check: !!w.querySelector('[data-testid=wk-check]'), opts: [...w.querySelectorAll('.wk-opt:not([disabled])')].map((b) => b.dataset.id) }; });
  if (!st) return false;
  const tap = (sel) => q.click(sel, { force: true, timeout: 2000 }).catch(() => {});
  if (st.help) { await tap('[data-testid=wk-help]'); await q.waitForTimeout(150); return true; }
  if (st.card.length) {
    const good = ['textbook', 'contact_book', 'pencil_case', 'water_bottle', 'lunch_bag'];
    const id = !o.pillow && st.card.includes('pillow') ? 'pillow' : st.card.find((x) => good.includes(x));
    if (id === 'pillow') o.pillow = true;
    if (id) { await tap('[data-testid=wk-card-' + id + ']'); await q.waitForTimeout(40); return true; }
  }
  if (st.check) { await tap('[data-testid=wk-check]'); await q.waitForTimeout(30); return true; }
  if (st.opts.length) {
    if (o.dawdle > 0 && st.opts.includes('remind')) { o.dawdle--; await q.waitForFunction(() => !document.querySelector('.wk-opt'), null, { timeout: 15000 }); return true; }
    await tap('[data-testid=wk-opt-' + st.opts[0] + ']'); await q.waitForTimeout(30); return true;
  }
  await q.waitForTimeout(40);
  return true;
}

/**
 * 2026-12-14 第 97 格第 5 天做黃金珍珠奶茶（js/tea.js）：從第 from 步做到第 to 步（0 起算，含打勾）。
 * 每一步先故意做錯一次，記下提示（o.tips）；小莉的話記在 o.lines。需要 window.__cgpTeaFast。
 */
/** 2026-12-21 我的餐廳開店做菜（js/cook.js）：照畫面上的道具和位置一個一個試（做錯只給提示，不會失敗），攪拌就在碗上畫圈；做到完成卡片按「放到出餐台」 */
async function cookSolve(q) {
  for (let it = 0; it < 900; it++) {
    if (await q.$('#water-talk')) { await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(60); continue; }
    if (await q.$('[data-testid=cook-done]')) { await q.click('[data-testid=cook-done] [data-a=ok]'); return it; }
    if (!(await q.$('#cook'))) return it;
    const tgs = await q.$$eval('#cook [data-t]', a => a.map(x => ({ id: x.getAttribute('data-t'), want: x.classList.contains('want'), stir: !!x.getAttribute('data-stir'), cut: !!x.getAttribute('data-cut') })));
    const items = await q.$$eval('#cook [data-ti]', a => a.map(x => ({ id: x.getAttribute('data-ti'), pick: x.classList.contains('pick') })));
    if (!tgs.length) { await q.waitForTimeout(150); continue; }
    const st = tgs.find(t => t.stir);
    if (st) {
      const w = items.find(x => x.id === 'whisk'); if (w && !w.pick) await q.click('#cook [data-ti=whisk]');
      const bb = await q.locator('#cook [data-t="' + st.id + '"]').boundingBox(); const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2, r = Math.min(bb.width, bb.height) / 3;
      await q.mouse.move(cx + r, cy); await q.mouse.down();
      for (let a = 0; a < 60; a++) await q.mouse.move(cx + r * Math.cos(a / 4), cy + r * Math.sin(a / 4));
      await q.mouse.up(); continue;
    }
    const sig = () => q.evaluate(() => { const c = document.getElementById('cook'); return c ? c.querySelector('[data-a=stage]').innerHTML.replace(/ class="ck-t[^"]*"/g, '') + '|' + c.getAttribute('data-step') : 'gone'; });
    // 2026-12-22 烤肉切材料：拿刀沿白色虛線往下劃（肉刀、菜刀都試）
    const ct = tgs.find(t => t.cut);
    if (ct) {
      let cutOk = false;
      for (const kn of items.filter(x => /^knife/.test(x.id)).map(x => x.id)) {
        const cur = await q.$$eval('#cook [data-ti].pick', a => a.map(x => x.getAttribute('data-ti')));
        if (cur[0] !== kn) await q.click('#cook [data-ti=' + kn + ']');
        const s0 = await sig(), bb = await q.locator('#cook [data-t="' + ct.id + '"]').boundingBox(); if (!bb) break;
        await q.mouse.move(bb.x + bb.width / 2, bb.y + 2); await q.mouse.down();
        for (let k = 1; k <= 8; k++) await q.mouse.move(bb.x + bb.width / 2, bb.y + 2 + (bb.height - 4) * k / 8);
        await q.mouse.up(); await q.waitForTimeout(40);
        if ((await sig()) !== s0) { cutOk = true; break; }
      }
      if (cutOk) continue;
    }
    const order = tgs.slice().sort((a, b) => b.want - a.want);
    let moved = false;
    outer: for (const item of [null].concat(items.map(x => x.id))) {
      for (const t of order) {
        const cur = await q.$$eval('#cook [data-ti].pick', a => a.map(x => x.getAttribute('data-ti')));
        if (item === null && cur.length) await q.click('#cook [data-ti=' + cur[0] + ']');
        if (item && cur[0] !== item) { if (!(await q.$('#cook [data-ti=' + item + ']'))) continue; await q.click('#cook [data-ti=' + item + ']'); }
        const s0 = await sig();
        if (!(await q.$('#cook [data-t="' + t.id + '"]'))) continue outer;
        await q.click('#cook [data-t="' + t.id + '"]', { force: true, timeout: 2000 }).catch(() => {});
        await q.waitForTimeout(40);
        if ((await sig()) !== s0) { moved = true; break outer; }
      }
    }
    if (!moved) await q.waitForTimeout(250);
  }
  throw new Error('做菜小遊戲沒有做完（data-step=' + (await q.getAttribute('#cook', 'data-step').catch(() => '?')) + '）');
}
async function teaSteps(q, from, to, o) {
  const RECIPE_N = 6;
  const tips = o.tips || (o.tips = {}), lines = o.lines || (o.lines = []);
  const tip = () => q.textContent('#tea [data-a=tip]');
  const talk = async () => {
    await q.waitForSelector('#water-talk', { timeout: 8000 });
    for (let k = 0; k < 20 && await q.$('#water-talk'); k++) { lines.push(await q.textContent('#water-talk .we-line').catch(() => '')); await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(60); }
  };
  const drop = async (id, t) => { await q.click(`#tea [data-drag=${id}]`); await q.click(`#tea [data-t="${t}"]`, { force: true }); await q.waitForTimeout(60); };
  const hold = async (name, line) => {
    const bx = await q.locator(`#tea [data-hold=${name}]`).boundingBox();
    await q.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await q.mouse.down();
    for (let k = 0; k < 300 && line > 0; k++) { const v = await q.evaluate(() => { const g = document.querySelector('#tea .tc-gauge'), c = document.querySelector('#tea .tc-cup[data-fill]'); return document.querySelector('#tea .tc-hb.on') ? Number(g ? g.getAttribute('data-level') : c ? c.getAttribute('data-fill') : 0) : 9; }); if (v >= line - 0.02) break; await q.waitForTimeout(15); }
    await q.mouse.up(); await q.waitForTimeout(80);
  };
  const tick = async (i) => {
    await q.waitForSelector('#tea .tc-ck.ready', { timeout: 15000 });
    if (o.shot) await o.shot('tea-' + i);
    await q.click('#tea .tc-ck.ready'); await q.waitForTimeout(80);
  };
  const S = [
    async () => {
      await drop('pot', 'disp'); await q.mouse.move(2, 2);
      await hold('red', 0); tips.red1 = await tip();
      await hold('blue', 1.2); tips.over = await tip();   // 倒太多：小莉倒掉一點
      await hold('blue', 0.7);
      await q.waitForSelector('#tea [data-t=burner]'); await drop('pot', 'burner');
      await q.click('#tea [data-t=knob]', { force: true });
      await q.waitForSelector('#tea [data-drag=pearls]', { timeout: 10000 }); await drop('pearls', 'pot');
      await q.click('#tea [data-t=knob]', { force: true }); tips.knob = await tip();
      await q.waitForFunction(() => /浮起來了/.test(document.querySelector('#tea [data-bar]') ? document.querySelector('#tea [data-bar]').textContent : ''), null, { timeout: 10000 });
      await q.click('#tea [data-t=knob]', { force: true });
    },
    async () => {
      await drop('teapot', 'disp'); await q.mouse.move(2, 2);
      await hold('blue', 0); tips.blue2 = await tip();
      await hold('red', 0); tips.lock = await tip();
      await q.click('#tea [data-t=lock]', { force: true });
      await hold('red', 0.7);
      await q.waitForSelector('#tea [data-drag=bag]'); await drop('bag', 'teapot');
      await q.click('#tea [data-t=bag]', { force: true }); tips.bag = await tip();
      await q.waitForFunction(() => /茶泡好了/.test(document.querySelector('#tea [data-bar]') ? document.querySelector('#tea [data-bar]').textContent : ''), null, { timeout: 10000 });
      await q.click('#tea [data-t=bag]', { force: true });
    },
    async () => {
      await hold('milk', 0); tips.milk = await tip();
      await hold('teapot', 0.45); await hold('milk', 0.85);
    },
    async () => {
      await q.click('#tea [data-drag=tongs]'); await q.click('#tea [data-t=pot]', { force: true }); tips.tool = await tip();
      for (let k = 0; k < 3; k++) { await q.click('#tea [data-t=bucket]', { force: true }); await q.click('#tea [data-t=cup]', { force: true }); }
      await q.click('#tea [data-drag=ladle]');
      for (let k = 0; k < 3; k++) { await q.click('#tea [data-t=pot]', { force: true }); await q.click('#tea [data-t=cup]', { force: true }); }
    },
    async () => {
      await drop('straw', 'cup'); tips.straw = await tip(); await drop('lid', 'cup'); await drop('straw', 'cup');
      // 12-15 插好吸管馬上跳出小視窗（正式的珍珠奶茶圖），按「好！」再打勾
      await q.waitForSelector('#tea [data-testid=tea-pop] img[src*="dish_bubble_tea"]', { timeout: 5000 });
      o.pop = (o.pop || 0) + 1;
      await q.click('#tea [data-testid=tea-pop] [data-a=pop-ok]');
    },
    async () => {
      for (const it of ['pot', 'teapot']) {
        await drop(it, 'sink'); await q.click('#tea [data-t=sponge]', { force: true });   // 12-15 用場景裡的菜瓜布
        for (let k = 0; k < 5; k++) { await q.click('#tea [data-t=scrub]', { force: true }); await q.waitForTimeout(30); }
        await q.waitForFunction((x) => !document.querySelector('#tea [data-in="' + x + '"]'), it, { timeout: 5000 });
      }
      await q.waitForSelector('#tea [data-t=slot-ladle]');
      await drop('ladle', 'slot-tongs'); tips.hook = await tip();
      await drop('ladle', 'slot-ladle'); await drop('tongs', 'slot-tongs');
    }
  ];
  for (let i = from; i < to; i++) {
    await talk();
    await q.click(`#tea [data-ck="${i}"]`); tips['ck' + i] = await tip();   // 還沒做完就打勾：提醒
    if (i + 1 < RECIPE_N) { await q.click(`#tea [data-ck="${i + 1}"]`); tips['skip' + i] = await tip(); }   // 不能跳步
    await S[i](); await tick(i);
  }
}

async function main() {
  const server = await serve();
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  // 其他流程測試：成就改用文字提示（不跳星光成就劇場，避免擋住後續點擊）；劇場另有專門測試（theater: true）
  const _newContext = browser.newContext.bind(browser);
  browser.newContext = async (opts = {}) => {
    const { theater, story, goldGame, earthGame, onboard, wood, water, fire, replay, video, diandian, xmas, ...rest } = opts;
    const c = await _newContext(rest);
    if (!theater) await c.addInitScript(() => { window.__cgpNoTheater = true; });
    if (!story) await c.addInitScript(() => { window.__cgpNoStory = true; });
    if (!video) await c.addInitScript(() => { window.__cgpNoVideo = true; });
    if (!xmas) await c.addInitScript(() => { window.__cgpNoXmas = true; });   // 2026-12-23 聖誕活動（12-24～1-1）：其他流程不出現聖誕老公公；另有專門測試（xmas: true）
    if (!diandian) await c.addInitScript(() => { window.__cgpNoDiandian = true; });   // 2026-12-23 點點：其他流程不跳點點的說明、存星星、晚安；點點另有專門測試（diandian: true）   // 2026-12-22 AI 短影片：其他流程走原本的靜態演出；影片另有專門測試（video: true）
    if (!replay) await c.addInitScript(() => { window.__cgpNoReplay = true; });   // 2026-12-15 逐格重玩：舊流程經過已完成任務格自動跳過；重玩另有專門測試（replay: true）   // 金島劇情另有專門測試（story: true）
    if (!wood) await c.addInitScript(() => { window.__cgpWoodClosed = true; });   // 舊流程以「只有金島」為前提；木島另有專門測試（wood: true）
    if (!water) await c.addInitScript(() => { window.__cgpWaterClosed = true; });   // 2026-11-19 水島正式開放；舊流程以「木島通關回金島」為前提，水島另有專門測試（water: true）
    if (water && !fire) await c.addInitScript(() => { window.__cgpFireClosed = true; });   // 2026-12-06 火島正式開放；水島舊流程以「水島通關回金島」為前提，火島另有專門測試（fire: true）
    // 2027-1-1 土島開放：舊流程以「火島通關回金島」為前提，沒有設 __cgpEarthOpen 的情境一律當作土島還沒開放（開放前後都能跑）
    await c.addInitScript(() => { Object.defineProperty(window, '__cgpEarthClosed', { configurable: true, get: () => !window.__cgpEarthOpen }); });
    if (!onboard) await c.addInitScript(() => { window.__cgpNoOnboard = true; window.__cgpNoStarter = true; });   // 新手禮也另有專門測試   // 新手導覽、新手任務另有專門測試（onboard: true）
    // 金島小遊戲（木島上線前各 1/2 機率）：其他流程固定抓住星星；落葉找松果另有專門測試（goldGame: 'leaf'）
    await c.addInitScript((g) => { window.__cgpGoldGame = g; }, goldGame || 'stars');
    await c.addInitScript((g) => { window.__cgpEarthGame = g; }, earthGame || 'stars');   // 2026-12-19 土島小遊戲：其他流程固定抓住星星（飛行學院是 3D）；飛行學院另有專門測試（earthGame: 'flight'）
    return c;
  };
  const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
  const shot = async (name) => { if (SHOT_DIR) await page.screenshot({ path: path.join(SHOT_DIR, name + '.png'), fullPage: true }); };
  const noHScroll = async (label) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, `${label} 出現橫向捲動 (${over}px)`);
  };
  const text = (sel) => page.locator(sel).innerText();
  /** 進入設定：第一次設定家長密碼 1234，之後輸入密碼解鎖（離開設定會自動上鎖） */
  async function passPin(pg = page) {
    await pg.waitForSelector('[data-testid=pin], .tabs');
    if (!(await pg.locator('[data-testid=pin]').count())) return;
    if (await pg.locator('#pin-2').count()) { await pg.fill('#pin-1', '1234'); await pg.fill('#pin-2', '1234'); }
    else await pg.fill('#pin-1', '1234');
    await pg.click('[data-action=pin-submit]');
    await pg.waitForSelector('.tabs');
  }

  await page.goto(url);
  await shot('01-empty-home');
  await noHScroll('空首頁');

  // 新增兩個孩子
  async function addChild(name, start) {
    await page.click('[data-action="add-child"] >> nth=0');
    await page.fill('input[name="name"]', name);
    await page.fill('input[name="startPoints"]', String(start));
    await page.click('#modal-form button[type="submit"]');
  }
  await addChild('小安', 100);                                         // 沒有孩子時：首頁的「新增孩子」
  assert.equal(await page.locator('main [data-action="add-child"]').count(), 0, '有孩子後首頁不再顯示新增孩子');
  await page.click('.child-card >> nth=0');                            // 小孩頁面：設定城堡下方的新增孩子（圖示＋文字）
  await page.waitForSelector('.sky .add-kid');
  assert.match(await text('.add-kid'), /新增孩子/);
  const ak = await page.evaluate(() => { const a = document.querySelector('.add-kid').getBoundingClientRect(), c = document.querySelector('.castle-link').getBoundingClientRect(); return { dx: Math.abs((a.left + a.right) / 2 - (c.left + c.right) / 2), below: a.top >= c.bottom - 2, h: a.height }; });
  assert.ok(ak.dx < 1.5 && ak.below, '新增孩子在設定城堡正下方');
  assert.ok(ak.h < 60, '按鈕縮小（高度 ' + ak.h + 'px）');
  await addChild('小樂', 0);
  // 孩子 4 位以上：切換列每排 3 位（第二排在下方）；3 位以下一排
  await page.evaluate(() => { const s = window.__cgpStore; s.addChild({ name: '小明同學' }); s.addChild({ name: '阿寶' }); });
  await page.reload(); await page.waitForSelector('.kid-switch');
  const kidRows = await page.evaluate(() => [...new Set([...document.querySelectorAll('.kid-switch .kid')].map((k) => Math.round(k.getBoundingClientRect().top)))].length);
  assert.ok(await page.locator('.kid-switch.many').count() === 1 && kidRows === 2, '4 位孩子：兩排（實際 ' + kidRows + ' 排）');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, '不橫向溢出');
  await page.evaluate(() => { const s = window.__cgpStore; s.getChildren().slice(2).forEach((c) => s.deleteChild(c.id)); });
  await page.goto(url + '#home');
  assert.equal(await page.locator('.child-card').count(), 2);
  assert.match(await text('.child-card >> nth=0'), /100 點/);
  assert.match(await text('.child-card >> nth=0'), /今日 0/);
  await shot('02-home');

  // 設定：新增 +20 加分、共同任務（指定兩人）
  await page.click('a[aria-label="設定"]');
  // 第一次進設定：要求設定家長密碼
  await page.waitForSelector('[data-testid=pin] #pin-2');
  // （設定分頁換行檢查在輸入密碼之後）
  assert.match(await text('[data-testid=pin]'), /設定家長密碼/);
  await passPin();
  // 設定分頁全部看得到：每排 4 個換行，不用左右滑
  const tabsOk = await page.evaluate(() => [...document.querySelectorAll('.tabs .tab')].every((t) => { const r = t.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && t.scrollWidth <= t.clientWidth; }));
  assert.ok(tabsOk, '設定分頁沒有超出畫面、文字沒有被截掉');
  await page.click('a[href="#rules-bonus"]');
  await page.click('[data-action="add-item"]');
  await page.fill('input[name="name"]', '超棒表現');
  await page.fill('input[name="points"]', '20');
  await page.click('#modal-form button[type="submit"]');
  await page.click('[data-action="add-item"]');
  await page.fill('input[name="name"]', '多做十分');
  await page.fill('input[name="points"]', '10');
  await page.click('#modal-form button[type="submit"]');

  assert.equal(await page.locator('a[href="#rules-task"]').count(), 0, '不再有獨立的任務分頁');
  await page.click('[data-action="add-item"]');
  await page.fill('input[name="name"]', '共同閱讀');
  await page.fill('input[name="points"]', '8');
  assert.ok(await page.locator('select[name="freqType"]').isHidden(), '未勾每日任務時不顯示頻率');
  await page.check('#item-daily');
  assert.ok(await page.locator('input[name="custom"]').isHidden(), '每日任務不能自填');
  await page.selectOption('select[name="freqType"]', 'daily');
  await page.check('input[name="scope"][value="some"]');
  await page.check('input[name="childIds"] >> nth=0');
  await page.check('input[name="childIds"] >> nth=1');
  await shot('03-task-form');
  await page.click('#modal-form button[type="submit"]');
  assert.match(await text('.rows'), /📋 每日任務[\s\S]*共同閱讀[\s\S]*小安、小樂/);
  await noHScroll('設定頁');
  await shot('04-settings-tasks');

  // 案例 A：小安起始 100，+20、-5 → 115 / +15
  await page.goto(url + '#home');
  await page.click('.child-card >> text=小安');
  await page.click('.score-btn.bonus >> text=超棒表現');          // 預設顯示加分
  await page.click('.seg-btn.penalty');                            // 切到扣分
  assert.equal(await page.locator('.score-btn.bonus').count(), 0, '扣分頁不顯示加分項目');
  await page.click('.score-btn.penalty >> text=違反約定');
  assert.equal(await text('[data-testid=total]'), '115');
  assert.equal(await text('[data-testid=today]'), '+15');
  console.log('✔ 案例 A：總點數 115、今日 +15');

  // 案例 B：小安完成共同任務，小樂不得同步
  await page.click('.task >> text=共同閱讀');
  assert.ok(await page.locator('.task.done >> text=共同閱讀').isVisible());
  assert.equal(await text('[data-testid=total]'), '123');
  await shot('05-child-page');
  await noHScroll('孩子頁');
  await page.click('a[aria-label="回首頁"]');
  assert.match(await text('.child-card >> nth=0'), /123 點[\s\S]*今日 \+23/);
  await page.click('.child-card >> text=小樂');
  assert.equal(await page.locator('.task.done >> text=共同閱讀').count(), 0);
  assert.equal(await text('[data-testid=today]'), '0');
  console.log('✔ 案例 B：共同任務完成狀態各自獨立');

  // 案例 C：點錯 +10 後撤銷
  await page.click('a[aria-label="回首頁"]');
  await page.click('.child-card >> text=小安');
  const before = [await text('[data-testid=total]'), await text('[data-testid=today]')];
  const recCount = await page.locator('.rec').count();
  await page.fill('#score-search', '閱讀');
  assert.ok(await page.locator('#score-list .task.done >> text=共同閱讀').isVisible(), '搜尋也找得到每日任務');
  await page.fill('#score-search', '');
  // 用搜尋找到項目（搜尋同時涵蓋加分與扣分）
  await page.fill('#score-search', '十分');
  assert.equal(await page.locator('.score-btn').count(), 1);
  await page.click('.score-btn.bonus >> text=多做十分'); // 誤按 +10
  assert.equal(await page.inputValue('#score-search'), '', '記錄後清除搜尋');
  assert.equal(await text('[data-testid=total]'), String(Number(before[0]) + 10));
  assert.match(await text('.undo-bar'), /多做十分 \+10/);
  await page.click('[data-action=undo]');
  assert.deepEqual([await text('[data-testid=total]'), await text('[data-testid=today]')], before);
  assert.equal(await page.locator('.rec').count(), recCount);
  console.log('✔ 案例 C：撤銷後總點數、今日得分、紀錄皆恢復');

  // 兌換獎勵
  await page.click('.bottom-nav a >> text=兌換');
  await page.waitForSelector('.shop-grid');
  await shot('05b-shop');
  await page.click('[data-action=redeem] >> nth=0');
  await page.click('#confirm [data-yes]');
  assert.match(await text('[data-testid=total]'), new RegExp(String(Number(before[0]) - 30) + '$'));
  assert.match(await text('.records'), /看卡通 30 分鐘[\s\S]*-30/, '兌換紀錄');
  await page.click('.bottom-nav a >> text=小孩');
  await page.waitForSelector('.summary');
  assert.equal(await text('[data-testid=total]'), String(Number(before[0]) - 30));
  assert.equal(await text('[data-testid=today]'), before[1], '兌換不影響今日淨得分');
  assert.match(await text('.records'), /看卡通 30 分鐘[\s\S]*-30/);
  console.log('✔ 兌換獎勵：扣總點數、留下紀錄、不影響今日淨得分');
  const afterRedeem = await text('[data-testid=total]');

  // 案例 D：重新整理後資料保留
  await page.reload();
  assert.equal(await text('[data-testid=total]'), afterRedeem);
  assert.equal(await text('[data-testid=today]'), before[1]);
  assert.ok(await page.locator('.task.done >> text=共同閱讀').isVisible());
  console.log('✔ 案例 D：重新整理後資料保留');

  // 備份匯出 → 清空 → 匯入
  await page.goto(url + '#rules-backup');
  await passPin();
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-action=export]')]);
  const backupPath = await download.path();
  const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  assert.equal(backup.children.length, 2);
  await page.evaluate(() => localStorage.clear());
  await page.goto(url + '#home');
  await page.reload();
  assert.equal(await page.locator('.child-card').count(), 0);
  await page.goto(url + '#rules-backup');
  await passPin();
  await page.setInputFiles('input[data-action=import]', backupPath);
  await page.click('#confirm [data-yes]');
  await page.waitForSelector('.toast >> text=匯入完成');
  await page.goto(url + '#home');
  assert.equal(await page.locator('.child-card').count(), 2);
  assert.match(await text('.child-card >> nth=0'), new RegExp(afterRedeem + ' 點'));
  console.log('✔ 備份匯出與匯入還原');

  // 編輯與刪除孩子
  await page.goto(url + '#rules-children');
  await passPin();
  await page.click('[data-action=edit-child] >> nth=1');
  await page.fill('input[name="name"]', '小樂妞');
  await page.click('#modal-form button[type="submit"]');
  assert.match(await text('.rows'), /小樂妞/);
  await page.click('[data-action=delete-child] >> nth=1');
  await page.click('#confirm [data-yes]');
  assert.equal(await page.locator('.rows .row').count(), 1);
  console.log('✔ 編輯、刪除孩子');

  // 大量項目：分數篩選與搜尋
  await page.evaluate(() => {
    const st = window.__cgpStore;
    const pts = [3, 5, 10, 20];
    for (let i = 0; i < 40; i++) st.addItem({ kind: i >= 20 ? 'penalty' : 'bonus', name: '規定' + i, points: pts[i % 4] });
  });
  await page.goto(url + '#home');
  await page.click('.child-card >> nth=0');
  await page.click('.seg-btn.penalty');
  const chipTexts = await page.locator('.pts-chip').allInnerTexts();
  assert.deepEqual(chipTexts, ['全部', '-3', '-5', '-10', '-20'], '扣分分數依輕到重排列');
  // 加分・扣分版面：單欄條列、沒有分數分類標題、切換按鈕不顯示項目數、篩選按鈕 48×48 正圓形、分數靠右、可橫向捲動
  const lay = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.scorer .score-btn')];
    return {
      cols: new Set(btns.map((x) => Math.round(x.getBoundingClientRect().left))).size,
      ptsRight: new Set(btns.map((x) => Math.round(x.querySelector('.score-pts').getBoundingClientRect().right))).size,
      heads: document.querySelectorAll('.scorer .pts-head').length,
      seg: [...document.querySelectorAll('.scorer .seg-btn')].map((x) => x.textContent.trim()),
      chips: [...document.querySelectorAll('.scorer .pts-chip')].map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(x).borderRadius]; }),
    };
  });
  assert.equal(lay.cols, 1, '規定清單單欄');
  assert.equal(lay.ptsRight, 1, '分數標籤固定靠右');
  assert.equal(lay.heads, 0, '不再插入分數分類標題');
  assert.deepEqual(lay.seg, ['👍 加分', '⚠️ 扣分'], '切換按鈕不顯示項目數量');
  assert.ok(lay.chips.every((c) => c[0] === 48 && c[1] === 48 && c[2] === '50%'), '篩選按鈕 48×48 正圓形：' + JSON.stringify(lay.chips));
  // 最後一筆能捲到撤銷列與導覽列上方完整看見
  const lastOk = await page.evaluate(async () => {
    const last = [...document.querySelectorAll('.scorer .score-btn')].pop();
    last.scrollIntoView({ block: 'end' }); window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 50));
    const r = last.getBoundingClientRect(), u = document.querySelector('.undo-bar').getBoundingClientRect();
    return r.bottom <= u.top + 1;
  });
  assert.ok(lastOk, '最後一筆規定不被撤銷列或導覽列遮住');
  await page.click('.pts-chip >> text=-10');
  const shownPts = await page.locator('.score-btn .score-pts').allInnerTexts();
  assert.ok(shownPts.length === 5 && shownPts.every(t => t === '-10'), '只顯示 -10 的項目');
  await shot('06-filter-penalty');
  await page.fill('#score-search', '規定1');
  assert.ok(await page.locator('#score-search').evaluate(el => el === document.activeElement), '輸入時不失去焦點');
  const names = await page.locator('.score-btn .score-name').allInnerTexts();
  assert.ok(names.length > 0 && names.every(n => n.includes('規定1')));
  const before40 = await text('[data-testid=total]');
  await page.click('.score-btn >> text=規定11');
  assert.equal(await text('[data-testid=total]'), String(Number(before40) + 20));
  await noHScroll('大量項目孩子頁');
  await page.fill('#score-search', '找不到的東西');
  assert.match(await text('#score-list'), /找不到/);
  await page.goto(url + '#rules-penalty');
  await passPin();
  await page.fill('#settings-search', '規定3');
  const rows = await page.locator('#settings-list .row').allInnerTexts();
  assert.ok(rows.length > 0 && rows.every(r => r.includes('規定3')));
  await shot('07-settings-search');
  console.log('✔ 大量項目：加分／扣分切換、分數篩選、搜尋');

  // 只匯入規則（新增模式）＋ 自填點數 ＋ 額外星星
  const rulesFile = path.join(require('os').tmpdir(), 'cgp-rules-' + Date.now() + '.json');
  const childNames = await page.evaluate(() => window.__cgpStore.getChildren().map(c => c.name));
  fs.writeFileSync(rulesFile, JSON.stringify({
    children: [{ id: 'k1', name: childNames[0] }],
    items: [
      { id: 'n1', kind: 'bonus', name: '上英文課表現良好', points: 0, custom: true, childIds: ['k1'] },
      { id: 'n2', kind: 'bonus', name: '好好表達心情', points: 0, stars: 10, childIds: 'all' },
      { id: 'n3', kind: 'bonus', name: '多做十分', points: 10, childIds: 'all' }
    ],
    rewards: [{ id: 'w1', name: '去公園', cost: 100 }]
  }));
  const recordsBefore = await page.evaluate(() => window.__cgpStore.data.records.length);
  await page.goto(url + '#rules-backup');
  await passPin();
  await page.setInputFiles('input[data-action=import-rules]', rulesFile);
  await page.waitForSelector('#confirm >> text=新增 2 條');
  await page.click('#confirm [data-yes]');
  assert.equal(await page.evaluate(() => window.__cgpStore.data.records.length), recordsBefore, '紀錄保留');
  await page.goto(url + '#home');
  await page.click('.child-card >> nth=0');
  const totalBeforeCustom = Number(await text('[data-testid=total]'));
  await page.fill('#score-search', '英文課');
  assert.equal(await text('.score-btn .score-pts'), '自填');
  await page.click('.score-btn >> text=上英文課表現良好');
  await page.fill('#custom-points', '15');
  await shot('08-custom-points');
  await page.click('#modal-form button[type="submit"]');
  assert.equal(Number(await text('[data-testid=total]')), totalBeforeCustom + 15);
  await page.fill('#score-search', '表達心情');
  assert.equal(await text('.score-btn .score-pts'), '⭐10');
  await page.click('.score-btn >> text=好好表達心情');
  assert.equal(Number(await text('[data-testid=total]')), totalBeforeCustom + 15, '星星不算生活點數');
  assert.match(await text('.records'), /好好表達心情[\s\S]*⭐10/);
  console.log('✔ 只匯入規則、自填點數、額外星星紀錄');
  const afterCustom = await text('[data-testid=total]');

  // CSV 匯入（Excel 中文版 Big5 編碼）＋ 修改後再匯入會更新
  await page.goto(url + '#rules-backup');
  await passPin();
  await page.setInputFiles('input[data-action=import-rules]', path.join(__dirname, 'fixtures/sample-rules-big5.csv'));
  await page.waitForSelector('#confirm >> text=新增 16 條');
  assert.match(await text('#confirm'), /新增孩子：小美、小明/);
  assert.match(await text('#confirm'), /第 19 列/);
  await shot('09-csv-result');
  await page.click('#confirm [data-yes]');
  const editedCsv = path.join(require('os').tmpdir(), 'cgp-edited-' + Date.now() + '.csv');
  fs.writeFileSync(editedCsv, fs.readFileSync(path.join(__dirname, 'fixtures/sample-rules.csv'), 'utf8')
    .replace('大吼大叫,-20', '大吼大叫,-15'));
  await page.setInputFiles('input[data-action=import-rules]', editedCsv);
  await page.waitForSelector('#confirm >> text=更新 1 條');
  await page.click('#confirm [data-yes]');
  assert.equal(await page.evaluate(() => window.__cgpStore.getItems('penalty').find(i => i.sourceId === 'R055').points), -15);
  console.log('✔ CSV 匯入（Big5）與修改後更新');

  // 記分總覽：統計、排行、完成率、修改、刪除、補登
  await page.goto(url + '#home');
  await page.click('a[href="#report"]');
  await page.waitForSelector('.stat-card');
  const kidsCount = await page.evaluate(() => window.__cgpStore.getChildren().length);
  assert.equal(await page.locator('.stat-card').count(), kidsCount, '全部：每個孩子一張統計卡');
  const first = await page.evaluate(() => window.__cgpStore.getChildren()[0]);
  await page.click('[data-action=report-child][data-id="' + first.id + '"]');
  assert.equal(await page.locator('.stat-card').count(), 1);
  await page.click('[data-action=report-period][data-kind=day]');
  const netToday = await page.evaluate((id) => window.__cgpStore.getTodayNet(id), first.id);
  assert.equal(await page.locator('.stat .big').innerText(), (netToday > 0 ? '+' : '') + netToday);
  await shot('10-report');
  await noHScroll('總覽頁');

  // 修改一筆紀錄的點數
  const totalA = await page.evaluate((id) => window.__cgpStore.getTotal(id), first.id);
  const target = await page.evaluate((id) => window.__cgpStore.getRecords(id).find(r => r.type === 'bonus' && r.points > 0), first.id);
  await page.click('.rec[data-id="' + target.id + '"]');
  await page.fill('#rec-points', String(target.points + 7));
  await page.click('#modal-form button[type="submit"]');
  assert.equal(await page.evaluate((id) => window.__cgpStore.getTotal(id), first.id), totalA + 7);
  // 改到昨天
  await page.click('.rec[data-id="' + target.id + '"]');
  const yesterday = await page.evaluate(() => window.CGPReport.addDays(window.__cgpStore.today(), -1));
  await page.fill('#rec-date', yesterday);
  await page.click('#modal-form button[type="submit"]');
  assert.equal(await page.locator('.rec[data-id="' + target.id + '"]').count(), 0, '移到昨天後今天的明細不再顯示');
  assert.equal(await page.evaluate((id) => window.__cgpStore.getTodayNet(id), first.id), netToday - target.points);
  // 刪除
  await page.click('[data-action=report-nav] >> nth=0'); // 前一天
  await page.click('.rec[data-id="' + target.id + '"]');
  await page.click('#rec-delete');
  await page.click('#confirm [data-yes]');
  assert.equal(await page.evaluate((id) => window.__cgpStore.getRecord(id), target.id), null);
  assert.equal(await page.evaluate((id) => window.__cgpStore.getTotal(id), first.id), totalA - target.points);
  // 補登（目前在昨天，預設日期就是昨天）
  await page.click('[data-action=backfill]');
  assert.equal(await page.inputValue('#bf-date'), yesterday);
  const opt = await page.evaluate((id) => window.__cgpStore.getItemsFor(id, 'bonus').find(i => !i.custom && i.points > 0), first.id);
  await page.selectOption('#bf-item', opt.id);
  assert.equal(await page.inputValue('#bf-points'), String(opt.points));
  await shot('11-backfill');
  await page.click('#modal-form button[type="submit"]');
  assert.ok(await page.locator('.rec >> text=' + opt.name).first().isVisible());
  assert.match(await text('.records'), /補登/);
  await page.click('[data-action=report-period][data-kind=month]');
  if (new Date().getDate() !== 1) assert.ok(await page.locator('.comp li').count() > 0, '月份有任務完成率');   // 每月 1 號：前面補登在「昨天」＝上個月，這個月還沒有紀錄（2026-12-01 發現）
  await noHScroll('總覽月');
  await shot('12-report-month');
  console.log('✔ 記分總覽、修改、刪除、補登');

  // 孩子頁的紀錄也能點開修改
  await page.goto(url + '#child-' + first.id);
  await page.click('.records .rec >> nth=0');
  assert.ok(await page.locator('#rec-delete').isVisible());
  await page.click('#modal-form [data-close]');
  const afterCustom2 = await text('[data-testid=total]');

  // 介面改版：頭銜、等級、每週目標、首頁選孩子、本週挑戰、底部導覽列
  await page.goto(url + '#rules-children');
  await passPin();
  await page.click('[data-action=edit-child] >> nth=0');
  await page.fill('input[name="title"]', '小小店長');
  await page.check('input[name="badge"][value="🦊"]', { force: true });
  await page.fill('input[name="weeklyGoal"]', '500');
  await page.click('#modal-form button[type="submit"]');
  await page.goto(url + '#home');
  assert.match(await text('.child-card >> nth=0'), /小小店長\s*Lv\.\d+/);
  assert.match(await text('.week-card'), /\/ 500 點/);
  await shot('13-home-new');
  await noHScroll('新首頁');
  assert.equal(await page.locator('.tiles, [data-action=pick-child]').count(), 0, '首頁不再有和底部功能列重複的四個磚塊');
  await page.click('.bottom-nav a >> text=挑戰');
  await page.waitForSelector('.challenges');
  assert.ok(await page.locator('.bottom-nav .nav-item.active >> text=挑戰').isVisible());
  // 新增一個容易達成的挑戰並領取
  await page.goto(url + '#rules-challenge');
  await passPin();
  await page.click('[data-action=add-challenge]');
  await page.fill('input[name="name"]', '測試挑戰');
  await page.selectOption('select[name="metric"]', 'net');
  assert.ok(await page.locator('select[name="itemId"]').isHidden());
  await page.fill('input[name="target"]', '1');
  await page.fill('input[name="rewardPoints"]', '15');
  await page.click('#modal-form button[type="submit"]');
  await page.goto(url + '#challenge-' + first.id);
  const beforeClaim = await page.evaluate((id) => window.__cgpStore.getTotal(id), first.id);
  const claimBtn = page.locator('.challenge:has-text("測試挑戰") [data-action=claim]');
  await claimBtn.click();
  assert.ok(await page.locator('.challenge:has-text("測試挑戰") .claimed').isVisible());
  assert.equal(await page.evaluate((id) => window.__cgpStore.getTotal(id), first.id), beforeClaim + 15);
  await shot('14-challenge');
  await noHScroll('挑戰頁');
  // 孩子切換
  const kids = await page.evaluate(() => window.__cgpStore.getChildren().map(c => c.id));
  if (kids.length > 1) {
    await page.click('.kid-switch a[href="#challenge-' + kids[1] + '"]');
    await page.waitForFunction((h) => location.hash === h, '#challenge-' + kids[1]);
    assert.equal(await page.evaluate(() => location.hash), '#challenge-' + kids[1]);
    await page.waitForSelector('.kid.active[href="#challenge-' + kids[1] + '"]');
    await page.click('.bottom-nav a >> text=小孩');
    await page.waitForSelector('.summary');
    assert.equal(await page.evaluate(() => location.hash), '#child-' + kids[1], '導覽列記得目前的孩子');
  }
  await page.click('.bottom-nav a >> text=紀錄');
  await page.waitForSelector('.stat-card');
  console.log('✔ 頭銜等級、每週目標、選孩子、本週挑戰、底部導覽列');
  await page.goto(url + '#child-' + first.id);
  const afterCustom2b = await text('[data-testid=total]');

  // 舊版網址格式仍可使用
  const cid = await page.evaluate(() => window.__cgpStore.getChildren()[0].id);
  await page.goto(url + '#/child/' + cid);
  assert.equal(await text('[data-testid=total]'), afterCustom2b);
  console.log('✔ 相容舊版網址格式');

  // ---------- Phase 2 驗收（全新資料） ----------
  {
    const c2 = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await c2.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const ids = await q.evaluate(() => {
      const s = window.__cgpStore;
      const mk = (n) => s.addChild({ name: n }).id;
      const add = (kind, name, points) => s.addItem({ kind, name, points }).id;
      return { A: mk('甲'), B: mk('乙'), C: mk('丙'), p20: add('bonus', '加二十', 20), p50: add('bonus', '加五十', 50),
        m20: add('penalty', '扣二十', 20), m15: add('penalty', '扣十五', 15) };
    });
    const tap = async (child, name, kind) => {
      await q.goto(url + '#child-' + child);
      await q.click('.seg-btn.' + (kind || 'bonus'));
      await q.click('.score-btn >> text=' + name);
    };
    const stars = (id) => q.evaluate((i) => window.__cgpStore.getStarBalance(i), id);

    // 案例 A：+20 → 解鎖、4 星
    await tap(ids.A, '加二十');
    assert.match(await q.locator('[data-testid=adventure]').innerText(), /今日冒險已解鎖[\s\S]*⭐4/);
    await q.click('[data-action=enter-adventure]');
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('[data-testid=stars]');
    assert.equal((await q.locator('[data-testid=stars]').innerText()).trim(), '4');
    await q.screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, '15-lobby.png') : path.join(require('os').tmpdir(), 'lobby.png'), fullPage: true });
    console.log('✔ Phase 2 案例 A：+20 解鎖並取得 4 星');

    // 案例 B：+20、-20 → 不解鎖
    await tap(ids.B, '加二十');
    await tap(ids.B, '扣二十', 'penalty');
    assert.match(await q.locator('[data-testid=adventure]').innerText(), /🔒[\s\S]*今日冒險尚未解鎖/);
    assert.ok(await q.locator('[data-testid=adventure] button').isDisabled(), '未解鎖不可進入');
    assert.equal(await stars(ids.B), 0);
    await q.goto(url + '#adventure-' + ids.B);
    assert.match(await q.locator('.adv-status').innerText(), /尚未解鎖/);
    assert.equal(await stars(ids.B), 0, '直接打開大廳也不會發星');
    console.log('✔ Phase 2 案例 B：淨得分 0 不解鎖、不得星');

    // 案例 C：+50、-15 → 7 星
    await tap(ids.C, '加五十');
    await tap(ids.C, '扣十五', 'penalty');
    await q.click('[data-action=enter-adventure]');
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('[data-testid=stars]');
    assert.equal(await stars(ids.C), 7);
    console.log('✔ Phase 2 案例 C：淨得分 35 取得 7 星');

    // 案例 D：重新整理、重新開啟、再按一次都不會再加 7 星
    await q.reload();
    await q.goto(url + '#child-' + ids.C);
    assert.match(await q.locator('[data-testid=adventure]').innerText(), /已出發[\s\S]*⭐7/);
    assert.equal(await q.locator('[data-action=enter-adventure]').count(), 0);
    const q2 = await c2.newPage();
    await q2.goto(url + '#adventure-' + ids.C);
    assert.equal((await q2.locator('[data-testid=stars]').innerText()).trim(), '7');
    await tap(ids.C, '加五十'); // 結算後再加分
    assert.equal(await stars(ids.C), 7);
    console.log('✔ Phase 2 案例 D：重新整理、重新開啟後不重複發星');
    assert.equal(await stars(ids.A), 4, '孩子各自獨立');
    await c2.close();
  }

  // ---------- Phase 3 驗收（全新資料、可控時間） ----------
  {
    const c3 = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await c3.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '甲' });
      const b = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, b.id);
      return a.id;
    });
    // 未出發：地圖不能玩
    await q.goto(url + '#map-' + id);
    assert.match(await q.locator('.map-hint').innerText(), /還沒出發/);
    assert.ok(await q.locator('[data-action=open-shop]').isDisabled());
    // 出發後從大廳進入地圖
    await q.goto(url + '#child-' + id);
    await q.click('[data-action=enter-adventure]');
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.map-cta[href]');
    await q.click('.map-cta[href]');
    await q.waitForSelector('#pawn');
    assert.equal((await q.locator('[data-testid=stars]').innerText()).trim(), '20');

    // 案例 A：購買 6 面骰扣 5 星、進背包
    await q.click('[data-action=open-shop]');
    await q.click('#confirm [data-buy=d6]');
    assert.match(await q.locator('.shop-bal').innerText(), /目前有\s*15\b/);
    await q.click('#confirm [data-buy=d6]');
    await q.click('#confirm [data-buy=d6]');
    await q.click('#confirm [data-buy=d6]');
    await q.click('#confirm [data-no]');
    assert.equal((await q.locator('[data-testid=stars]').innerText()).trim(), '0');
    assert.match(await q.locator('.dice-btn.d6').innerText(), /×4/);
    console.log('✔ Phase 3 案例 A：購買 6 面骰扣 5 星、進背包');

    // 案例 B：擲出 4，棋子逐格 1→2→3→4
    await q.evaluate(() => { const seq = [3.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
    const seen = [];
    await q.exposeFunction('__seen', (v) => seen.push(Number(v)));
    await q.evaluate(() => {
      new MutationObserver(() => window.__seen(document.getElementById('pawn').dataset.pos))
        .observe(document.getElementById('pawn'), { attributes: true, attributeFilter: ['data-pos'] });
    });
    await q.click('[data-action=roll][data-kind=d6]');
    await q.waitForFunction(() => !document.getElementById('dice-overlay') || document.getElementById('dice-overlay').hidden, null, { timeout: 5000 });
    await q.waitForFunction(() => document.querySelector('[data-testid=pos]').textContent.startsWith('4 '), null, { timeout: 8000 });
    assert.deepEqual(seen.slice(0, 4), [1, 2, 3, 4], '逐格移動');
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 8000 });
    assert.equal(await q.locator('#pawn .pawn-bit').count(), 0, '停在普通格：角色不做驚訝或開心');
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    console.log('✔ Phase 3 案例 B：擲出 4 逐格移動 1→2→3→4');

    // 案例 C：3 次後不能第 4 次
    await q.evaluate(() => { window.__cgpStore.random = () => 0; });
    for (let i = 0; i < 2; i++) {
      await q.click('[data-action=roll][data-kind=d6]');
      await q.waitForFunction((n) => document.querySelector('[data-testid=rolls]').textContent.startsWith(n + ' '), i + 2, { timeout: 8000 });
      await q.waitForFunction(() => !document.querySelector('.dice-btn.d6[disabled]') || document.querySelector('[data-testid=rolls]').textContent.startsWith('3'), null, { timeout: 8000 });
      await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 8000 });   // 等角色動畫（例如開寶箱）播完
      if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    }
    await q.waitForTimeout(400);
    assert.equal(await q.locator('[data-testid=rolls]').innerText(), '3 / 3');
    assert.ok(await q.locator('.dice-btn.d6').isDisabled(), '第 4 次不能擲');
    assert.match(await q.locator('.map-hint').innerText(), /3 次骰子用完/);
    await q.screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, '16-map.png') : path.join(require('os').tmpdir(), 'map.png'), fullPage: true });
    console.log('✔ Phase 3 案例 C：每天最多 3 次骰子');

    // 案例 D：隔天剩餘骰子仍在、次數重置
    await q.clock.setFixedTime(new Date('2026-11-07T09:00:00'));
    await q.reload();
    await q.goto(url + '#map-' + id);
    assert.match(await q.locator('.dice-btn.d6').innerText(), /×1/, '剩餘骰子隔天仍存在');
    assert.equal(await q.locator('[data-testid=rolls]').innerText(), '0 / 3');
    console.log('✔ Phase 3 案例 D：剩餘骰子隔天仍存在');
    await c3.close();
  }

  // ---------- 今日冒險出發：一個視窗勾選多位孩子一起結算；商店在地圖左下角 ----------
  {
    const c6 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    const q = await c6.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const ids = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '甲' }), b = s.addChild({ name: '乙' }), c = s.addChild({ name: '丙' });
      const it = s.addItem({ kind: 'bonus', name: '加分', points: 20 });
      s.recordItem(a.id, it.id); s.recordItem(b.id, it.id); s.recordItem(b.id, it.id); // 丙 0 分：未解鎖
      return [a.id, b.id, c.id];
    });
    await q.goto(url + '#child-' + ids[0]);
    await q.click('[data-action=enter-adventure]');
    await q.waitForSelector('#confirm .go-box');
    const rows = await q.$$eval('#confirm .go-row', (rs) => rs.map((r) => [r.className.replace('go-row ', ''), r.querySelector('input').checked, r.querySelector('input').disabled]));
    assert.deepEqual(rows, [['ready', true, false], ['ready', true, false], ['locked', false, true]], '可出發預設勾選、未解鎖不可勾');
    assert.match(await q.locator('#confirm [data-yes]').innerText(), /2 位一起出發/);
    assert.match(await q.locator('#confirm .go-row.locked').innerText(), /大於 0 才能出發/);
    // 取消勾選乙 → 只剩 1 位；再勾回來
    await q.click('#confirm .go-row:nth-child(2) input');
    assert.equal(await q.locator('#confirm [data-yes]').innerText(), '出發！');
    await q.click('#confirm .go-row:nth-child(2) input');
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.map-cta[href]');
    assert.ok(q.url().endsWith('#adventure-' + ids[0]), '回到按下按鈕的孩子');
    const st = await q.evaluate((ids) => ids.map((id) => !!window.__cgpStore.getSettlement(id)), ids);
    assert.deepEqual(st, [true, true, false], '甲乙一起結算、丙未結算');
    assert.deepEqual(await q.evaluate((ids) => ids.slice(0, 2).map((id) => window.__cgpStore.getStarBalance(id)), ids), [4, 8]);
    // 已出發的孩子再按：直接進大廳，不再跳視窗
    await q.goto(url + '#child-' + ids[1]);
    const btn = q.locator('[data-action=enter-adventure]');
    if (await btn.count()) { await btn.first().click(); await q.waitForSelector('.map-cta[href]'); assert.equal(await q.locator('#confirm[open]').count(), 0); }
    // 第二次開視窗：已出發顯示 ✅
    await q.evaluate((cid) => { const s = window.__cgpStore; const it = s.addItem({ kind: 'bonus', name: '再加', points: 5 }); s.recordItem(cid, it.id); }, ids[2]);
    await q.goto(url + '#child-' + ids[2]);
    await q.click('[data-action=enter-adventure]');
    await q.waitForSelector('#confirm .go-box');
    assert.deepEqual(await q.$$eval('#confirm .go-row', (rs) => rs.map((r) => r.className.replace('go-row ', ''))), ['done', 'done', 'ready']);
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.map-cta[href]');
    // 商店：地圖左下角大按鈕，不和右下角縮放鈕重疊、可開啟
    await q.click('.map-cta[href]');
    await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.hud [data-action=open-shop]').count(), 0, '上方不再有商店小按鈕');
    const box = await q.evaluate(() => {
      const v = document.querySelector('.map-view').getBoundingClientRect(), s = document.querySelector('.map-shop').getBoundingClientRect(), c = document.querySelector('.map-ctrl').getBoundingClientRect();
      return { left: s.left - v.left, bottom: v.bottom - s.bottom, w: s.width, overlap: s.right > c.left };
    });
    assert.ok(box.left < 20 && box.bottom < 20 && box.w >= 64 && !box.overlap, '商店在左下角：' + JSON.stringify(box));
    await q.waitForFunction(() => { const i = document.querySelector('.map-shop img'); return i && i.complete && i.naturalWidth === 384 && getComputedStyle(i).objectFit === 'contain'; }, null, { timeout: 8000 }); // 商店圖載入、contain
    await q.click('.map-shop');
    await q.waitForSelector('#confirm .shop-box');
    console.log('✔ 今日冒險出發：勾選多位孩子一起結算、未解鎖不可選、已出發打勾；商店在地圖左下角');
    await c6.close();
  }

  // ---------- Phase 4 第 1 步：命運格、命運卡、特殊任務 ----------
  {
    const c7 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    const q = await c7.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '甲', startPoints: 0 });
      const it = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).bag.d6 = 3; s.setPlayerTile(a.id, 10); s.save();
      return a.id;
    });
    await q.goto(url + '#map-' + id);
    await q.waitForSelector('#pawn');
    // 地圖：4 個命運格（暫用 🔮）＋圖例
    assert.deepEqual(await q.$$eval('.mtile.mt-fate', (els) => els.map((e) => +e.dataset.n)), [11, 14, 21, 27, 41, 44, 51, 66, 69, 76, 87, 93]);
    assert.equal(await q.locator('.mt-fate .tile-art img[src="images/tiles/fate.webp"]').count(), 12, '命運格用水晶球圖（第一～四區共 12 格）');
    await q.waitForFunction(() => [...document.querySelectorAll('.mt-fate img')].every((i) => i.complete && i.naturalWidth === 192));
    assert.match(await q.locator('.legend').innerText(), /命運/);
    // 擲 4 → 第 14 格命運格 → 後退 2 格到第 12 格（寶箱格不觸發）
    await q.evaluate(() => { const seq = [3.5 / 6, 0.8, 0.9]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#confirm[open]', { timeout: 10000 });
    const msg = await q.locator('#confirm').innerText();
    assert.match(msg, /命運卡[\s\S]*往回退了 2 格/);
    assert.match(msg, /停在第 14 格/, '2026-11-28：先在命運格跳出視窗，還沒倒退');
    assert.equal(await q.locator('#pawn').getAttribute('data-tile'), 'gold-01-014', '視窗出現時角色還在第 14 格');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => document.querySelector('#pawn') && document.querySelector('#pawn').getAttribute('data-tile') === 'gold-01-012', null, { timeout: 10000 });
    await q.waitForFunction(() => document.querySelector('[data-testid=pos]') && document.querySelector('[data-testid=pos]').innerText === '12 / 100', null, { timeout: 10000 });
    assert.equal(await q.locator('#confirm[open]').count(), 0, '倒退後不再跳第二次視窗');
    assert.equal(await q.locator('#pawn').getAttribute('data-tile'), 'gold-01-012');
    // 擲 2 → 第 14 格命運格 → 特殊任務：讚美與感謝（0.3）
    await q.evaluate(() => { const seq = [1.5 / 6, 0.3]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#confirm[open]', { timeout: 10000 });
    assert.match(await q.locator('#confirm').innerText(), /特殊任務[\s\S]*讚美[\s\S]*已加到任務頁/);
    await q.click('#confirm [data-yes]');
    // 抽到當天就能勾選完成；首頁本週進度有提醒
    await q.goto(url + '#home');
    await q.waitForSelector('[data-testid=special-remind]');
    assert.match(await q.locator('[data-testid=special-remind]').innerText(), /甲：🔮 特殊任務 1 項[\s\S]*讚美/);
    await q.click('[data-testid=special-remind] .special-remind');
    await q.waitForSelector('[data-testid=special]');
    assert.match(await q.locator('[data-testid=special]').innerText(), /到 11\/8 前完成/);
    const before = await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id);
    await q.click('[data-action=special-toggle]');
    await q.waitForSelector('.special-check.on');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id), before + 20);
    assert.match(await q.locator('.records').innerText(), /特殊任務：和所有家人說一句讚美的話和感謝的話/);
    await q.click('[data-action=special-toggle]');                 // 再點一次：取消勾選 → 提醒會收回成就
    await q.waitForSelector('#confirm[open]');
    assert.match(await q.locator('#confirm').innerText(), /取消[\s\S]*\+20[\s\S]*會一起收回成就[\s\S]*第一個特殊任務/);
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.special-check:not(.on)');
    assert.match(await q.locator('#toast').innerText(), /收回成就[\s\S]*第一個特殊任務/);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id), before);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getAchievements(cid).find((a) => a.id === 'special1').done, id), false);
    await q.click('[data-action=special-toggle]');
    await q.waitForSelector('.special-check.on');
    await q.click('[data-action=undo]');                           // 撤銷上一筆 → 提醒 → 恢復未完成
    await q.waitForSelector('#confirm[open]');
    assert.match(await q.locator('#confirm').innerText(), /撤銷「特殊任務：[\s\S]*會一起收回成就[\s\S]*第一個特殊任務/);
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.special-check:not(.on)');
    await q.screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, 'undo-revoke.png') : path.join(require('os').tmpdir(), 'ur.png') });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id), before);
    await q.click('[data-action=special-cancel]');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => !document.querySelector('[data-testid=special]'));
    const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, '任務頁不可橫向溢出');
    // 頁首按鈕：首頁機器人吉祥物 → 冒險大廳；冒險大廳機器人吉祥物 → 首頁；漂浮城堡 → 設定（360px 也顯示，沒有齒輪）
    await q.goto(url + '#home');
    assert.equal(await q.locator('.sky .castle-link').isVisible(), true, '360px 也看得到城堡');
    assert.equal(await q.locator('a.gear:not(.castle-link)').count(), 0, '齒輪已移除');
    assert.match(await q.locator('.mascot-link').innerText(), /冒險大廳/);
    await q.click('.mascot-link');
    await q.waitForSelector('.adv-hero .mascot-link');
    assert.match(await q.locator('.mascot-link').innerText(), /首頁/);
    await q.click('.mascot-link');
    await q.waitForSelector('.hero .mascot-link');
    await q.click('.sky .castle-link');
    await q.waitForSelector('[data-testid=pin]');
    console.log('✔ Phase 4：命運格 4 格、命運卡後退動畫、特殊任務當天可勾選 +20、再點取消、撤銷恢復、首頁提醒、取消任務');
    await c7.close();
  }

  // ---------- 新手上手：第一次打開跳新手導覽（含加到主畫面教學）→ 新增孩子 → 首頁新手任務依進度打勾 ----------
  for (const [dev, kind] of [['iPhone 13', 'iPhone'], ['Pixel 5', 'Android']]) {
    const c = await browser.newContext({ ...devices[dev], serviceWorkers: 'block', onboard: true });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    await q.waitForSelector('#tour[open] [data-testid=tour]', { timeout: 5000 });
    assert.match(await q.locator('#tour').innerText(), /歡迎來到親子集點冒險/);
    const pages = [];
    for (let k = 0; k < 6; k++) {
      pages.push(await q.locator('#tour h2').innerText());
      if (await q.locator('#tour [data-tour=done]').count()) break;
      await q.click('#tour [data-tour=next]');
    }
    assert.deepEqual(pages.slice(1, 4), ['① 記錄生活點數', '② 出發今日冒險', '③ 家長設定']);
    assert.match(pages[4], new RegExp(kind + '.*加到主畫面'), dev + '：依手機顯示加到主畫面教學');
    assert.match(await q.locator('#tour').innerText(), kind === 'iPhone' ? /分享[\s\S]*加入主畫面/ : /⋮[\s\S]*安裝應用程式/);
    if (SHOT_DIR) await q.locator('#tour .tour-box').screenshot({ path: path.join(SHOT_DIR, 'tour-install-' + kind + '.png') });
    assert.equal(await q.locator('#tour [data-tour=done]').innerText(), '開始：新增孩子');
    await q.click('#tour [data-tour=done]');
    await q.waitForSelector('#modal[open] input[name=name]');   // 直接帶到新增孩子
    await q.fill('#modal input[name=name]', '小新');
    await q.click('#modal-form button[type=submit]');
    // 2026-11-24 新家庭：新增第一個孩子後先問一次點數尺度（預設大額制 200）
    await q.waitForSelector('#confirm[open] [data-testid=scale-ask]');
    assert.match(await q.locator('[data-testid=scale-ask]').innerText(), /小額制[\s\S]*中額制[\s\S]*大額制[\s\S]*⭐40[\s\S]*飛行翼需要 100 點/);
    await q.click('[data-testid=scale-ask] input[value="20"]');
    assert.match(await q.locator('#scale-preview').innerText(), /⭐20[\s\S]*飛行翼需要 10 點/, '換算預覽即時更新');
    if (SHOT_DIR && kind === 'Android') await q.locator('[data-testid=scale-ask]').screenshot({ path: path.join(SHOT_DIR, 'scale-ask.png') });
    await q.click('[data-testid=scale-ask] input[value="200"]');
    await q.click('[data-testid=scale-ask] [data-yes]');
    assert.equal(await q.evaluate(() => window.__cgpStore.data.flags.scaleAsked), true);
    // 新增孩子後：引導設定加扣分（列出預設規則）
    await q.waitForSelector('#confirm[open] [data-testid=rules-guide]');
    assert.match(await q.locator('[data-testid=rules-guide]').innerText(), /下一步：設定加分扣分[\s\S]*加分 \d+ 條、每日任務 \d+ 條、扣分 \d+ 條[\s\S]*去設定加扣分/);
    if (SHOT_DIR && kind === 'Android') await q.locator('[data-testid=rules-guide]').screenshot({ path: path.join(SHOT_DIR, 'rules-guide.png') });
    if (kind === 'iPhone') {
      await q.click('[data-testid=rules-guide] [data-no]');   // 先用預設的 → 首頁新手任務第 2 步是設定加扣分
      await q.waitForSelector('[data-testid=onboard]');
      assert.equal(await q.locator('#tour').count(), 0);
      assert.match(await q.locator('[data-testid=onboard]').innerText(), /新手任務[\s\S]*1 \/ 5[\s\S]*設定加分扣分規則[\s\S]*去做/);
      await q.click('[data-testid=onboard] a.btn');
    } else {
      await q.click('[data-testid=rules-guide] [data-yes]');
    }
    await passPin(q);   // 第一次進設定：設家長密碼
    await q.waitForSelector('.tabs .tab.active >> text=加分');
    await q.goto(url + '#home'); await q.waitForSelector('[data-testid=onboard]');
    assert.match(await q.locator('[data-testid=onboard]').innerText(), /2 \/ 5[\s\S]*記錄第一筆加分[\s\S]*去做/);
    if (SHOT_DIR && kind === 'Android') await q.locator('[data-testid=onboard]').screenshot({ path: path.join(SHOT_DIR, 'onboard-steps.png') });
    await q.reload(); await q.waitForSelector('[data-testid=onboard]');
    assert.equal(await q.locator('#tour').count(), 0, '看過導覽後不再自動出現');
    assert.equal(await q.locator('#confirm[open]').count(), 0, '看過加扣分設定後不再跳引導');
    // 記一筆加分 → 3 / 5
    await q.click('[data-testid=onboard] a.btn');
    await q.waitForSelector('.score-btn.bonus');
    await q.locator('.score-btn.bonus').first().click();
    await q.goto(url + '#home'); await q.waitForSelector('[data-testid=onboard]');
    assert.match(await q.locator('[data-testid=onboard]').innerText(), /3 \/ 5[\s\S]*進入今日冒險/);
    // 再看一次玩法介紹；不用提示 → 收起
    await q.click('[data-action=tour-replay]');
    await q.waitForSelector('#tour[open]');
    assert.equal(await q.locator('#tour [data-tour=done]').count(), 0);
    await q.click('#tour [data-tour=skip]');
    await q.click('[data-action=tips-done]');
    await q.waitForFunction(() => !document.querySelector('[data-testid=onboard]'));
    await c.close();
  }
  console.log('✔ 新手上手：第一次打開跳導覽（iPhone／Android 各自的加到主畫面教學）、帶到新增孩子、新增後引導設定加扣分（設家長密碼）、首頁新手任務 5 步依進度打勾、可重看、可收起');

  // ---------- 木島正式地圖＋樹洞結局（2026-11-13 木島已開放） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true });
    await c.addInitScript(() => { window.__cgpFastEnding = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小安' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      const p = s.getPlayer(a.id); p.island = 'wood'; p.bag.d6 = 4; s.setPlayerTile(a.id, 6); s.save(); return a.id; });
    await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    assert.ok(await q.evaluate(() => window.CGPGame.WOOD_OPEN === true && !!window.CGPGame.BOARDS.wood && window.CGPGame.nextIsland('gold') === 'wood'), '木島已開放：金島通關後下一座是木島');
    {
      // 金島第 97 格擲 6 → 通關畫面 → 按「太棒了」後阿翔自動開始對話 → 好，出發！→ 抵達木島
      const kid = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小樂' }); const it = s.addItem({ kind: 'bonus', name: '大2', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
        const p = s.getPlayer(a.id); Object.keys(window.CGPGame.STORIES).forEach((k) => { p.story[k] = true; }); p.bag.d6 = 2; s.setPlayerTile(a.id, 97); p.maxReached = 97; s.random = () => 0.99; s.save(); return a.id; });
      await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
      assert.equal(await q.locator('#pilot').count(), 0, '還沒通關：阿翔不出現');
      await q.click('.dice-btn.d6');
      await q.waitForSelector('#clear-screen', { timeout: 15000 });
      await q.click('#clear-screen [data-clear-ok]');
      await q.waitForSelector('#pilot-talk', { timeout: 5000 });
      assert.equal(await q.locator('#pilot').count(), 1, '阿翔站在城堡旁');
      if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'pilot-auto.png') });
      await q.click('[data-pilot=next]'); await q.click('[data-pilot=go]');
      await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 8000 });
      assert.match(await q.locator('[data-testid=flight-arrive]').innerText(), /抵達木島，降落！/);
      assert.equal(await q.locator('#flight [data-trip-skip]').count(), 0, '第一次飛行不能略過');
      await q.click('[data-fl-ok]');
      assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos]; }, kid), ['wood', 0]);
      // 去過木島、再從金島飛過去：可以略過
      await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.islands.wood = { laps: 0, maxReached: 30 }; p.island = 'gold'; s.setPlayerTile(cid, 100); s.save(); }, kid);
      await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
      await q.waitForTimeout(800);
      if (!(await q.locator('#pilot-talk').count())) await q.locator('#pilot').click({ force: true });
      await q.waitForSelector('#pilot-talk');
      await q.click('[data-pilot=next]'); await q.click('[data-pilot=go]');
      await q.waitForSelector('#flight [data-trip-skip]', { timeout: 5000 });
      await q.click('[data-trip-skip]');
      await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 3000 });
      await q.click('[data-fl-ok]');
      await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    }
    assert.match(await q.locator('.plaque h1').innerText(), /木島/);
    assert.equal(await q.locator('.mtile').count(), 100, '木島 100 格');
    await q.waitForFunction(() => { const i = document.querySelector('.map-bg[data-region=wood-01]'); return i && i.complete && i.naturalWidth === 1080; }, null, { timeout: 10000 });
    assert.match(await q.locator('.map-bg[data-region=wood-04]').evaluate((i) => i.currentSrc || i.src), /images\/wood\/region04\.webp/);
    // 小精靈站在地圖預留的空地（第 8 格右上的草地）
    const elf = await q.locator('.story-guide[data-story=pinecone]').evaluate((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]);
    assert.deepEqual(elf, [670, 4905]);
    assert.equal(await q.locator('.story-guide.wood-elf').count(), 1, '2026-12-22 家長：小精靈全島只有一隻，只站在下一個還沒做的任務（第 8 格）');
    assert.equal(await q.locator('[data-testid=wood-treehouse]').count(), 0, '還沒蓋樹屋：地圖上沒有新樹屋');
    // 前面的任務做完，小精靈才移到下一個任務（各任務預留的空地）
    const elfAt = async (done, sid) => {
      await q.evaluate(([cid, ks]) => { const s = window.__cgpStore, p = s.getPlayer(cid); ks.forEach((k) => { p.story[k] = '2026-12-01'; }); s.save(); }, [id, done]);
      await q.reload(); await q.waitForSelector('.story-guide[data-story=' + sid + ']');
      assert.equal(await q.locator('.story-guide.wood-elf').count(), 1, sid + '：只有一隻小精靈');
      return q.locator('.story-guide[data-story=' + sid + ']').evaluate((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]);
    };
    assert.deepEqual(await elfAt(['pinecone'], 'woodpecker'), [792, 4446], '第 20 格右邊大樹下');
    assert.deepEqual(await elfAt(['woodpecker', 'flowers'], 'chorus'), [720, 2976], '第 50 格藤蔓吊橋右邊');
    assert.deepEqual(await elfAt(['chorus'], 'treehouse'), [300, 2480], '第 59 格樹屋村入口左邊的空草地；第 65 格的小精靈還沒出現');
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); ['pinecone', 'woodpecker', 'flowers', 'chorus'].forEach((k) => { delete p.story[k]; }); s.save(); }, id);
    await q.reload(); await q.waitForSelector('.story-guide[data-story=pinecone]');
    if (SHOT_DIR) await q.locator('#map-view').screenshot({ path: path.join(SHOT_DIR, 'wood-map.png') });
    // 第 97 格擲 6 → 第 100 格樹洞口：不放金島的通關畫面，改演樹洞結局
    await q.evaluate((cid) => { const s = window.__cgpStore; const p = s.getPlayer(cid); Object.keys(window.CGPGame.STORIES).forEach((k) => { p.story[k] = true; }); p.storyAsk = null; s.data.adventure.rolls = []; s.setPlayerTile(cid, 97); s.random = () => 0.99; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#wood-ending .we-talk', { timeout: 15000 });
    assert.equal(await q.locator('#clear-screen').count(), 0);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).islandClears.wood, id), 1, '通關紀錄在演出前就寫入');
    assert.equal(await q.locator('#wood-ending [data-we-skip]').count(), 0, '第一次不能略過');
    assert.match(await q.locator('#wood-ending .we-talk').innerText(), /小安[\s\S]*樹洞裡怎麼會有海浪聲/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'wood-end-talk.png') });
    await q.click('[data-we-next]');
    assert.match(await q.locator('#wood-ending .we-talk').innerText(), /森林小精靈[\s\S]*祕密隧道/);
    assert.match(await q.locator('#wood-ending .we-portrait img').getAttribute('src'), /elf/, '對話視窗有人物大圖');
    if (SHOT_DIR) { await q.waitForTimeout(400); await q.screenshot({ path: path.join(SHOT_DIR, 'wood-end-talk-elf.png') }); }
    await q.click('[data-we-next]');
    assert.match(await q.locator('#wood-ending .we-talk').innerText(), /那我們進去冒險吧/);
    await q.click('[data-we-next]');
    await q.waitForSelector('#wood-ending .we-frame.on', { timeout: 5000 });
    assert.equal(await q.locator('#wood-ending .we-frame').count(), 5, '5 張滑梯畫面');
    assert.equal(await q.locator('#wood-ending img[src*=characters]').count(), 0, '第一人稱：不顯示角色');
    await q.waitForSelector('[data-testid=wood-end-card]', { timeout: 10000 });
    const card = await q.locator('[data-testid=wood-end-card]').innerText();
    assert.match(card, /木島冒險完成！[\s\S]*究竟會通往什麼地方呢[\s\S]*神祕寶箱 ×1[\s\S]*成就「木島通關」[\s\S]*下一座島還在準備中，敬請期待！[\s\S]*下次出發會先回到「金島」繼續冒險。/);
    assert.ok(await q.evaluate((cid) => window.__cgpStore.getAchievements(cid).find((a) => a.id === 'woodClear1').done, id), '解鎖成就「木島通關」');
    assert.doesNotMatch(card, /水島|珊瑚/, '不提前揭露水島');
    assert.ok(await q.locator('[data-testid=wood-end-card] .we-crown img').evaluate((i) => /badge_woodClear1v2\.webp$/.test(i.src) && i.complete && i.naturalWidth === 256), '完成畫面用木島通關徽章圖');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'wood-end-card.png') });
    await q.click('[data-we-ok]');
    await q.waitForSelector('#wood-ending', { state: 'detached' });
    assert.equal(await q.locator('#ach-theater').count(), 0, '木島通關已在卡片上顯示，不再跳成就劇場');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.giftMysteryChest, id), 1, '神祕寶箱只發 1 個');
    // 第一次回金島：完整播放、不能略過
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.getPlayer(cid).bag.d6 = 3; s.random = () => 0.1; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#trip-back .we-frame.on', { timeout: 10000 });
    assert.equal(await q.locator('#trip-back [data-trip-skip]').count(), 0, '第一次回金島不能略過');
    await q.waitForSelector('[data-testid=trip-back-card]', { timeout: 8000 });
    await q.click('[data-trip-ok]');
    await q.waitForFunction(() => /停在第 \d+ 格/.test((document.getElementById('toast') || {}).textContent || '') || document.querySelector('.ev-pop, #ev-popup'), null, { timeout: 8000 });   // 等這一步的移動演完
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'wood'; s.setPlayerTile(cid, 0); s.save(); }, id);   // 回木島測第二次通關
    // 第二次通關：可以略過，獎勵改成能量星星；通關次數 2
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 97); s.random = () => 0.99; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.evaluate(() => { window.__cgpStore.random = () => 0.99; });   // 重新載入後要再設一次（擲 6 到第 100 格）
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#wood-ending [data-we-skip]', { timeout: 15000 });
    await q.click('[data-we-skip]');
    await q.waitForSelector('[data-testid=wood-end-card]');
    if (SHOT_DIR) { await q.waitForTimeout(500); await q.screenshot({ path: path.join(SHOT_DIR, 'wood-end-card-repeat.png') }); }
    assert.match(await q.locator('[data-testid=wood-end-card]').innerText(), /能量星星 \+10/);
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.islandClears.wood, p.bag.giftMysteryChest]; }, id), [2, 1]);
    await q.click('[data-we-ok]');
    // 2026-11-16：木島 → 回金島的過場（樹洞隧道 →「回到金島」）；第 2 次通關後的這一趟可以略過
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.getPlayer(cid).bag.d6 = 3; s.random = () => 0.1; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#trip-back [data-trip-skip]', { timeout: 10000 });
    await q.click('[data-trip-skip]');
    await q.waitForSelector('[data-testid=trip-back-card]', { timeout: 3000 });
    assert.match(await q.locator('[data-testid=trip-back-card]').innerText(), /回到金島！[\s\S]*小安 穿過樹洞隧道，回到金島的起點了[\s\S]*繼續冒險！/);
    assert.doesNotMatch(await q.locator('[data-testid=trip-back-card]').innerText(), /水島/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'trip-back.png') });
    await q.click('[data-trip-ok]');
    await q.waitForSelector('#trip-back', { state: 'detached' });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos]; }, id), ['gold', 1], '換島的這一擲從金島起點走 1 格');
    await c.close();
    console.log('✔ 木島正式地圖與樹洞結局：100 格與背景、小精靈站位、第 100 格對話 → 5 張第一人稱滑梯 → 木島冒險完成、獎勵不重複、第二次可略過；回金島過場可略過');
  }

  // ---------- 聖誕節特別活動（2026-12-23 家長改版；docs/XMAS_EVENT_PLAN.md） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', xmas: true });
    const q = await c.newPage();
    await q.clock.setFixedTime(new Date('2026-12-24T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const [a, b, e] = await q.evaluate(() => { const s = window.__cgpStore, it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.random = () => 0;   // 前方 10 格、往回走 1 格、7 種抽第 1 種
      return ['小安', '小樂', '小終'].map((n) => { const c = s.addChild({ name: n }); s.recordItem(c.id, it.id); s.settleToday(c.id); const p = s.getPlayer(c.id); p.tutorial = 'done'; s.save(); return c.id; }); });
    const shot = async (n) => { if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'xmas-' + n + '.png') }); };
    const santa = '[data-testid=xmas-santa]';
    const reload = async (id) => { await q.goto(url + '#home'); await q.goto(url + '#map-' + id); await q.waitForSelector('.map-hint'); };
    // 第一次進地圖：孩子前方 10～14 格（亂數 0 → 10 格）
    await q.evaluate((a) => { const s = window.__cgpStore, p = s.getPlayer(a); s.setPlayerTile(a, 10); p.bag.skates = 3; p.bag.d6 = 1; s.save(); }, a);
    await reload(a); await q.waitForSelector(santa);
    assert.equal(await q.locator(santa).getAttribute('data-pos'), '20', '孩子第 10 格 → 第 20 格');
    assert.equal(await q.locator(santa + ' img').getAttribute('src'), 'images/xmas/santa.webp');
    // 往回走：放到第 15 格；溜冰鞋 10 → 13 沒碰到，他走到第 14 格
    await q.evaluate((a) => { const s = window.__cgpStore; s.getPlayer(a).xmas.pos = 15; s.save(); }, a);
    await reload(a); await q.waitForSelector(santa + '[data-pos="15"]');
    await shot('map');
    await q.locator(santa).click({ force: true });
    await q.waitForSelector('[data-testid=xmas-say]');
    assert.match(await q.locator('[data-testid=xmas-say]').innerText(), /我在第 15 格，走過來碰到我/);
    const closeEv = async () => { await q.waitForTimeout(600); if (await q.locator('[data-testid=event] [data-yes]').count()) await q.click('[data-testid=event] [data-yes]'); };
    await q.click('[data-action=use-skates]'); await closeEv();
    await q.waitForFunction((a) => window.__cgpStore.getPlayer(a).xmas.pos === 14, a, { timeout: 8000 });
    await q.waitForTimeout(900);
    assert.equal(await q.locator('[data-testid=xmas-gift]').count(), 0, '還沒碰到');
    // 再溜 13 → 16：經過他那一格＝碰到 → 格子事件跑完才跳禮物盒
    await q.waitForFunction(() => { const b = document.querySelector('[data-action=use-skates]'); return b && !b.disabled; }, null, { timeout: 8000 });
    await q.click('[data-action=use-skates]'); await closeEv();
    await q.waitForSelector('[data-testid=xmas-gift]', { timeout: 10000 });
    assert.equal(await q.locator('dialog[open]').count(), 0, '格子事件視窗已經關了');
    assert.match(await q.locator('[data-testid=xmas-gift]').innerText(), /呵呵呵！小安，聖誕快樂！這是送你的神秘禮物，打開看看！/);
    assert.equal(await q.locator('[data-testid=xmas-got]').count(), 0, '點開之前看不到內容');
    await shot('box');
    const st0 = await q.evaluate((a) => window.__cgpStore.getStarBalance(a), a);
    await q.click('[data-testid=xmas-box]');
    await q.waitForSelector('[data-testid=xmas-got]:visible', { timeout: 4000 });
    assert.equal(await q.locator('[data-testid=xmas-got]').innerText(), '能量星星 ×10', '亂數 0 → 7 種的第 1 種');
    await shot('open');
    assert.equal(await q.evaluate((a) => window.__cgpStore.getStarBalance(a), a), st0 + 10);
    assert.ok(await q.evaluate((a) => window.__cgpStore.data.adventure.ledger.some((l) => l.childId === a && l.reason === '聖誕老公公的禮物' && l.delta === 10), a), '星星帳記「聖誕老公公的禮物」');
    // 聖誕賀卡（2026-12-24）：第一次一起收到，看完才出現「謝謝聖誕老公公」
    const card = '[data-testid=xmas-card]';
    assert.equal(await q.locator('[data-xmas-ok]').isVisible(), false, '先看賀卡');
    assert.match(await q.locator('[data-testid=xmas-card-open]').innerText(), /還有一張聖誕老公公寫給你的賀卡！/);
    await q.click('[data-testid=xmas-card-open]');
    await q.waitForSelector(card); await q.waitForTimeout(800);
    await shot('card');
    const cardText = await q.locator(card).innerText();
    assert.match(cardText, /親愛的小安：[\s\S]*我在北極一直看著你喔[\s\S]*12 月 24 日那天，你一天就得了 100 分！[\s\S]*你最常做的好事是「大」，一共 1 次！[\s\S]*你今年一共做了 1 件好事！[\s\S]*明年也要繼續加油[\s\S]*聖誕老公公[\s\S]*2026 年 12 月 24 日/);
    assert.ok(await q.locator('.xc-text').evaluate((t) => t.scrollHeight <= t.clientHeight + 1), '賀卡文字都在安全區裡、不用捲');
    await q.click('[data-xmas-card-ok]');
    await q.waitForSelector(card, { state: 'detached' });
    assert.equal(await q.locator('[data-testid=xmas-card-open]').count(), 0);
    await q.click('[data-xmas-ok]');
    await q.waitForSelector('[data-testid=xmas-say]');
    assert.match(await q.locator('[data-testid=xmas-say]').innerText(), /我回北極裝禮物囉/);
    await q.waitForSelector(santa, { state: 'detached', timeout: 4000 });
    assert.deepEqual(await q.evaluate((a) => { const x = window.__cgpStore.getPlayer(a).xmas; return [x.metDate, x.count, x.gift, x.pos]; }, a), ['2026-12-24', 1, false, null]);
    await reload(a); await q.waitForTimeout(700);
    assert.equal(await q.locator(santa).count(), 0, '今天已經碰到：不再出現');
    // #xmas-test：假裝 12-25 → 聖誕節不休息，又出現在前方 10 格
    await q.goto(url + '#xmas-test'); await q.waitForSelector('[data-testid=xmas-test]');
    await q.click('[data-xmas-date$="-12-25"]');
    await q.waitForFunction(() => /12-25/.test(document.querySelector('[data-testid=xmas-test-date]').textContent));
    await reload(a); await q.waitForSelector('[data-testid=xmas-banner]');
    await q.waitForSelector(santa + '[data-pos="26"]');
    // 12-25 保證：骰子和前進道具都用完還沒碰到 → 走到孩子身邊送神祕寶箱
    await q.evaluate((b) => { const s = window.__cgpStore, p = s.getPlayer(b); s.setPlayerTile(b, 5); for (let i = 0; i < 3; i++) s.data.adventure.rolls.push({ childId: b, date: s.today(), kind: 'base', value: 1 }); Object.keys(p.bag).forEach((k) => { p.bag[k] = 0; }); s.save(); }, b);
    await reload(b);
    await q.waitForSelector('[data-testid=xmas-gift]', { timeout: 8000 });
    assert.match(await q.locator('[data-testid=xmas-gift]').innerText(), /小樂，我走過來找你了！聖誕快樂！今天是聖誕節/);
    assert.equal(await q.locator(santa).getAttribute('data-beside'), 'met', '走到孩子身邊');
    await shot('walk');
    await q.click('[data-testid=xmas-box]');
    await q.waitForSelector('[data-testid=xmas-got]:visible', { timeout: 4000 });
    assert.equal(await q.locator('[data-testid=xmas-got]').innerText(), '神祕寶箱 ×1', '12-25～12-30 送神祕寶箱');
    assert.equal(await q.evaluate((b) => window.__cgpStore.getPlayer(b).bag.giftMysteryChest, b), 1);
    await q.click('[data-testid=xmas-card-open]'); await q.waitForSelector('[data-testid=xmas-card]'); await q.click('[data-xmas-card-ok]');
    await q.click('[data-xmas-ok]');
    // 12-26：12-25 碰到的孩子隔天就重新出現（2026-12-27 家長取消休息日）；平常日用完骰子不會走過來
    await q.goto(url + '#xmas-test'); await q.click('[data-xmas-date$="-12-26"]');
    await reload(b); await q.waitForSelector(santa + '[data-pos="15"]');
    assert.equal(await q.locator('[data-testid=xmas-gift]').count(), 0, '隔天重新出現在前方，還沒碰到');
    await q.evaluate((e) => { const s = window.__cgpStore, p = s.getPlayer(e); s.setPlayerTile(e, 12); for (let i = 0; i < 3; i++) s.data.adventure.rolls.push({ childId: e, date: s.today(), kind: 'base', value: 1 }); Object.keys(p.bag).forEach((k) => { p.bag[k] = 0; }); s.save(); }, e);
    await reload(e); await q.waitForSelector(santa + '[data-pos="22"]'); await q.waitForTimeout(1200);
    assert.equal(await q.locator('[data-testid=xmas-gift]').count(), 0, '平常日沒有保證，留在原地隔天接著走');
    // 已經在區域最後一格 → 站在孩子旁邊，點他拿禮物
    await q.evaluate((e) => { const s = window.__cgpStore; s.setPlayerTile(e, 30); s.save(); }, e);
    await reload(e); await q.waitForSelector(santa + '[data-beside="end"]');
    // 賀卡補寄：賀卡上線前就碰過的孩子進地圖直接打開；看過就不再跳
    await q.evaluate((e) => { const s = window.__cgpStore; Object.assign(s.getPlayer(e).xmas, { count: 1, metDate: '2026-12-26', gift: false, pos: null }); s.save(); }, e);
    await reload(e); await q.waitForSelector('[data-testid=xmas-card]', { timeout: 8000 });
    assert.match(await q.locator('[data-testid=xmas-card]').innerText(), /聖誕老公公寄來一張賀卡！[\s\S]*親愛的小終/);
    await shot('card-mail');
    await q.click('[data-xmas-card-ok]');
    await reload(e); await q.waitForTimeout(1300);
    assert.equal(await q.locator('[data-testid=xmas-card]').count(), 0, '看過就不再寄');
    // 家長設定：改成自己的話、先預覽再儲存；冒險回憶的賀卡跟著改
    await q.goto(url + '#rules-blessing'); await passPin(q);
    await q.waitForSelector('[data-testid=xmas-card-settings]');
    const kidBox = '.xmas-set-kid[data-kid="' + e + '"]', long = '爸爸媽媽好愛你！'.repeat(18) + '聖誕快樂喔！';
    assert.equal(long.length, 150);
    await q.fill(kidBox + ' textarea', long);
    await q.click(kidBox + ' [data-action=xmas-card-preview]');
    await q.waitForSelector('[data-testid=xmas-card]'); await q.waitForTimeout(800);
    assert.equal(await q.locator('[data-testid=xmas-card-msg]').innerText(), long, '預覽用還沒儲存的字');
    await shot('card-150');
    assert.ok(await q.locator('.xc-text').evaluate((t) => t.scrollHeight <= t.clientHeight + 1), '150 字也放得下');
    await q.click('[data-xmas-card-ok]');
    await q.locator(kidBox).scrollIntoViewIfNeeded(); await shot('card-settings');
    await q.click(kidBox + ' [data-action=xmas-card-save]');
    assert.equal(await q.evaluate((e) => window.__cgpStore.getXmasCardMsg(e), e), long);
    await q.goto(url + '#child-' + e);
    await q.locator('[data-testid=xmas-card-memory]').scrollIntoViewIfNeeded();
    assert.match(await q.locator('[data-testid=memories]').innerText(), /🎄 2026 聖誕賀卡/); await shot('card-memory');
    await q.click('[data-testid=xmas-card-memory]');
    assert.equal(await q.locator('[data-testid=xmas-card-msg]').innerText(), long, '冒險回憶的賀卡跟著改');
    await q.goto(url + '#home'); await q.waitForSelector('[data-testid=xmas-card]', { state: 'detached' });   // 換頁就關掉
    // 取消試玩：回到手機日期（12-24 也是活動日）；__cgpNoXmas 關掉時完全不出現
    await q.goto(url + '#xmas-test'); await q.click('[data-xmas-date=""]');
    await q.waitForFunction(() => /照手機日期/.test(document.querySelector('[data-testid=xmas-test-date]').textContent));
    await q.evaluate(() => { window.__cgpNoXmas = true; });
    await reload(e); await q.waitForTimeout(600);
    assert.equal(await q.locator(santa).count(), 0, '活動關掉：不出現');
    await c.close();
  }
  console.log('✔ 聖誕活動（改版）：前方 10 格出發、點他說在第幾格、往回走 1 格、經過就碰到、格子事件跑完才跳禮物盒、點開才看到（能量星星 ×10、星星帳）、回北極；12-25 照常出現、用完骰子走到身邊送神祕寶箱；12-26 隔天照常出現、平常日不保證；區域最後一格站在旁邊、關掉不出現；聖誕賀卡：開禮物盒一起收到、補寄、家長改話和預覽（150 字放得下）、冒險回憶再看');

  // ---------- 機器貓「點點」出場（2026-12-23；docs/MASCOT_DIANDIAN_PLAN.md） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', diandian: true });
    const q = await c.newPage();
    await q.clock.setFixedTime(new Date('2026-12-23T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const [a, b, poor] = await q.evaluate(() => { const s = window.__cgpStore;
      return [s.addChild({ name: '小安', startPoints: 250 }).id, s.addChild({ name: '小樂', startPoints: 150 }).id, s.addChild({ name: '小窮', startPoints: 5 }).id]; });
    // A. 設定頁導遊：每個分頁第一次打開才出現，按「知道了」收起；? 按鈕可以再看
    await q.goto(url + '#rules-bonus'); await passPin(q);
    await q.waitForSelector('[data-testid=dd-tip]');
    assert.match(await q.locator('[data-testid=dd-tip]').innerText(), /點點[\s\S]*每日任務/);
    assert.equal(await q.locator('[data-testid=dd-tip] img').getAttribute('src'), 'images/mascot/diandian_guide.webp');
    assert.equal(await q.evaluate(() => getComputedStyle(document.querySelector('.dd-face img')).objectFit), 'contain');
    if (process.env.SHOT_DIR) await q.screenshot({ path: path.join(process.env.SHOT_DIR, 'dd-tip.png') });
    await q.click('[data-action=dd-tip-ok]');
    await q.waitForSelector('[data-testid=dd-tip]', { state: 'detached' });
    assert.deepEqual(await q.evaluate(() => window.__cgpStore.data.flags.ddTips), { bonus: true });
    await q.goto(url + '#rules-penalty'); await q.waitForSelector('.tabs');
    assert.match(await q.locator('[data-testid=dd-tip]').innerText(), /扣分不用太重/, '另一個分頁第一次也說明');
    await q.goto(url + '#rules-bonus'); await q.waitForSelector('.tabs');
    assert.equal(await q.locator('[data-testid=dd-tip]').count(), 0, '看過的分頁不再自動出現');
    await q.click('[data-testid=dd-help]');
    await q.waitForSelector('[data-testid=dd-tip]');
    await q.click('[data-action=dd-tip-ok]');
    await q.waitForSelector('[data-testid=dd-tip]', { state: 'detached' });
    // rulesGuide 改由點點說
    await q.evaluate(() => { window.__cgpStore.addChild({ name: '小新' }); });
    // B. 寶物商店店長
    await q.goto(url + '#shop-' + a); await q.waitForSelector('[data-testid=treasure] [data-testid=dd-shop]');
    assert.match(await q.locator('[data-testid=dd-shop]').innerText(), /點點\s*歡迎光臨！小安，今天想換什麼寶物？/);
    assert.equal(await q.locator('[data-testid=dd-shop] img').getAttribute('src'), 'images/mascot/diandian_shop.webp');
    for (const t of ['shield', 'skates', 'wings']) {
      await q.click('[data-treasure=' + t + '] [data-action=buy-treasure]'); await q.click('#confirm [data-yes]');
      await q.waitForFunction((t) => /背包 ×1/.test(document.querySelector('[data-treasure=' + t + ']').textContent), t);
    }
    assert.match(await q.locator('[data-testid=dd-shop]').innerText(), /成交！飛行翼已經放進背包了！\s*這週的寶物都換完囉，下週再來看看吧！/);
    await q.goto(url + '#shop-' + poor); await q.waitForSelector('[data-testid=dd-shop]');
    assert.match(await q.locator('[data-testid=dd-shop]').innerText(), /還差一點點，再加油存一下！/);
    // C. 存星星：一個畫面依序列出每個孩子，點一下略過
    await q.evaluate(([a, b]) => { const s = window.__cgpStore, it = s.addItem({ kind: 'bonus', name: '點點測試', points: 50 }); s.recordItem(a, it.id); s.recordItem(b, it.id); }, [a, b]);
    await q.goto(url + '#adventure-' + a); await q.click('[data-action=enter-adventure]'); await q.waitForSelector('.go-box');
    await q.click('.go-box [data-yes]');
    await q.waitForSelector('[data-testid=dd-jar]');
    const jar = await q.evaluate(() => ({ rows: [...document.querySelectorAll('.dd-jar-list li b')].map((x) => x.textContent), say: document.querySelector('.dd-jar .dd-line').textContent, img: document.querySelector('.dd-jar-art img').getAttribute('src') }));
    assert.deepEqual(jar, { rows: ['小安', '小樂'], say: '大家今天都存好能量星星了，出發冒險吧！', img: 'images/loading.webp' });
    await q.waitForFunction(() => /⭐ \+[1-9]/.test(document.querySelector('.dd-plus').textContent));
    if (process.env.SHOT_DIR) await q.screenshot({ path: path.join(process.env.SHOT_DIR, 'dd-jar.png') });
    await q.click('[data-testid=dd-jar]');
    await q.waitForSelector('[data-testid=dd-jar]', { state: 'detached' });
    await q.waitForFunction(() => location.hash.startsWith('#adventure-'));
    const stars = await q.evaluate((a) => window.__cgpStore.getSettlement(a).stars, a);
    // 一個孩子：說孩子名字和顆數；減少動態效果直接顯示顆數，2 秒後自己收起
    await q.emulateMedia({ reducedMotion: 'reduce' });
    const solo = await q.evaluate(() => { const s = window.__cgpStore, c = s.addChild({ name: '小一' }), it = s.addItem({ kind: 'bonus', name: '點點一個', points: 50 }); s.recordItem(c.id, it.id); return c.id; });
    await q.goto(url + '#adventure-' + solo); await q.click('[data-action=enter-adventure]'); await q.waitForSelector('.go-box');
    await q.evaluate((solo) => { document.querySelectorAll('.go-row.ready input').forEach((i) => { if (i.value !== solo) { i.checked = false; i.dispatchEvent(new Event('change')); } }); }, solo);
    await q.click('.go-box [data-yes]');
    await q.waitForSelector('[data-testid=dd-jar].still');
    const st1 = await q.evaluate((solo) => window.__cgpStore.getSettlement(solo).stars, solo);
    assert.equal(await q.locator('.dd-jar .dd-line').textContent(), '小一今天存了 ' + st1 + ' 顆能量星星，出發冒險吧！');
    assert.equal(await q.locator('.dd-plus').textContent(), '⭐ +' + st1, '減少動態效果：直接顯示顆數');
    assert.equal(await q.locator('.dd-fly').count(), 0);
    await q.waitForSelector('[data-testid=dd-jar]', { state: 'detached', timeout: 4000 });
    await q.emulateMedia({ reducedMotion: 'no-preference' });
    // B. 星星商店店長
    await q.goto(url + '#map-' + a); await q.waitForSelector('[data-action=open-shop]');
    await q.click('[data-action=open-shop]'); await q.waitForSelector('.shop-box [data-testid=dd-shop]');
    assert.match(await q.locator('.shop-box [data-testid=dd-shop]').innerText(), /歡迎光臨！小安/);
    await q.click('.shop-box [data-buy=d6]');
    await q.waitForFunction(() => /成交！6 面骰已經放進背包了！/.test(document.querySelector('.shop-box [data-testid=dd-shop]').textContent));
    await q.click('.shop-box [data-no]');
    // D. 晚安提醒：還有骰子不跳
    await q.waitForTimeout(700);
    assert.equal(await q.locator('[data-testid=dd-night]').count(), 0, '還能擲骰：不跳');
    // 骰子用完，但還有溜冰鞋（前進次數還有）→ 不跳
    await q.evaluate((a) => { const s = window.__cgpStore, p = s.getPlayer(a); for (let i = 0; i < 3; i++) s.data.adventure.rolls.push({ childId: a, date: s.today(), kind: 'base', value: 1 }); p.bag.d6 = 1; p.bag.skates = 1; p.bag.shield = 0; p.bag.wings = 0; s.save(); }, a);
    await q.goto(url + '#map-' + b); await q.goto(url + '#map-' + a); await q.waitForSelector('.map-hint');
    await q.waitForTimeout(900);
    assert.equal(await q.locator('[data-testid=dd-night]').count(), 0, '還能用前進道具：不跳');
    assert.match(await q.locator('.map-hint').innerText(), /骰子用完了/);
    // 前進道具也沒了 → 跳一次
    await q.evaluate((a) => { const s = window.__cgpStore, p = s.getPlayer(a); p.bag.skates = 0; s.save(); }, a);
    await q.goto(url + '#map-' + b); await q.goto(url + '#map-' + a);
    await q.waitForSelector('[data-testid=dd-night]');
    assert.match(await q.locator('[data-testid=dd-night]').innerText(), /點點\s*小安，今天的骰子和前進道具都用完囉！明天再來冒險吧，晚安～/);
    assert.equal(await q.locator('[data-testid=dd-night] img').getAttribute('src'), 'images/mascot/diandian_sleep.webp');
    if (process.env.SHOT_DIR) await q.screenshot({ path: path.join(process.env.SHOT_DIR, 'dd-night.png') });
    await q.click('[data-testid=dd-night] [data-dd-ok]');
    await q.waitForSelector('[data-testid=dd-night]', { state: 'detached' });
    assert.equal(await q.evaluate((a) => window.__cgpStore.getPlayer(a).ddNight, a), '2026-12-23');
    assert.equal(await q.locator('.map-hint [data-testid=dd-mini]').count(), 1, '收起後提示文字旁有點點小頭像');
    await q.goto(url + '#map-' + b); await q.goto(url + '#map-' + a); await q.waitForSelector('.map-hint [data-testid=dd-mini]');
    await q.waitForTimeout(900);
    assert.equal(await q.locator('[data-testid=dd-night]').count(), 0, '每天只自動跳一次');
    assert.ok(stars > 0);
    await c.close();
  }
  console.log('✔ 機器貓點點：設定頁每個分頁第一次說明、看過不再出現、? 再看；寶物商店、星星商店店長招呼、成交、換完、不夠；存星星一個畫面列出每個孩子、點一下略過、減少動態效果直接顯示；骰子和前進道具都用完才跳晚安、每天一次、收起後留小頭像');

  // ---------- 載入畫面「準備中」與 App 開啟畫面（2026-12-22；docs/LOADING_SCREEN_PLAN.md） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    // App 開啟畫面：程式還沒下載好前就看得到（不靠 JS）；第一次畫首頁就消失
    let release; const gate = new Promise((r) => { release = r; });
    await q.route('**/js/app.js', async (route) => { await gate; await route.continue(); });
    const nav = q.goto(url);
    await q.waitForSelector('[data-testid=boot]');
    const boot = await q.evaluate(() => { const b = document.querySelector('[data-testid=boot]'), im = b.querySelector('img'), r = b.getBoundingClientRect();
      return { img: im.getAttribute('src'), fit: getComputedStyle(im).objectFit, card: getComputedStyle(b.querySelector('.boot-card')).backgroundColor, title: b.querySelector('b').textContent, stars: b.querySelectorAll('.boot-stars i').length,
        anim: getComputedStyle(b.querySelector('.boot-stars i')).animationName, full: r.width >= innerWidth - 1 && r.height >= innerHeight - 1 }; });
    assert.deepEqual(boot, { img: 'images/loading.webp', fit: 'contain', card: 'rgb(255, 255, 255)', title: '親子集點冒險', stars: 5, anim: 'bootStar', full: true }, '開啟畫面：白卡片插圖（contain）、標題、5 顆輪流亮的星星');
    if (process.env.SHOT_DIR) await q.screenshot({ path: path.join(process.env.SHOT_DIR, 'boot.png') });
    release(); await nav;
    await q.waitForFunction(() => !document.querySelector('[data-testid=boot]'));
    await q.unroute('**/js/app.js');
    // 減少動態效果：開啟畫面的星星不動
    await q.emulateMedia({ reducedMotion: 'reduce' });
    await q.evaluate(() => { document.getElementById('app').insertAdjacentHTML('afterbegin', '<div class="boot" data-testid="boot2"><div class="boot-stars"><i></i></div></div>'); });
    assert.equal(await q.evaluate(() => getComputedStyle(document.querySelector('[data-testid=boot2] i')).animationName), 'none', '開啟畫面：減少動態效果時星星靜止');
    await q.evaluate(() => document.querySelector('[data-testid=boot2]').remove());
    await q.emulateMedia({ reducedMotion: 'no-preference' });

    // 遊戲裡的「準備中」：CGPLoad.wait 時間軸（__cgpSlowLoad 讓下載假裝變慢）
    const run = (list, o, slow) => q.evaluate(([list, o, slow]) => new Promise((done) => {
      window.__cgpSlowLoad = slow; const t0 = Date.now(), log = [];
      const mo = new MutationObserver(() => { const el = document.getElementById('cgp-loading');
        const st = el ? el.getAttribute('data-done') + '|' + el.querySelectorAll('.ld-star.on').length + '|' + el.querySelector('.ld-msg').textContent + '|' + (el.classList.contains('out') ? 'out' : '') : 'none';
        if (!log.length || log[log.length - 1].st !== st) log.push({ t: Date.now() - t0, st }); });
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
      window.CGPLoad.wait(list, o).then(() => { mo.disconnect(); window.__cgpSlowLoad = 0; done({ t: Date.now() - t0, log, left: !!document.getElementById('cgp-loading') }); });
    }), [list, o, slow]);
    const imgs = ['images/loading.webp', 'images/mascot.webp', 'images/challenge_scroll.webp', 'images/challenge_medal.webp', 'images/challenge_done.webp'];
    // 很快：完全不出現
    let r = await run(imgs, { child: { name: '小快' } }, 0);
    assert.ok(r.t < 500 && r.log.every((x) => x.st === 'none') && !r.left, '0.5 秒內下載好：不出現 ' + JSON.stringify(r));
    // 慢 2 秒：0.5 秒後出現、星星一顆一顆亮、完成後淡出消失
    r = await run(imgs, { child: { name: '小慢' }, island: 'fire' }, 2000);
    const first = r.log.find((x) => x.st !== 'none');
    assert.ok(first && first.t >= 450 && first.t < 900, '超過 0.5 秒才出現 ' + JSON.stringify(r.log));
    assert.ok(r.log.some((x) => x.st.startsWith('1/5|1|小慢，冒險馬上開始！')) && r.log.some((x) => x.st.startsWith('3/5|3|')) && r.log.some((x) => x.st.startsWith('5/5|5|')), '星星照進度一顆一顆亮 ' + JSON.stringify(r.log));
    assert.ok(r.log.some((x) => x.st.endsWith('|out')) && !r.left && r.t >= 2000 && r.t < 3200, '下載完淡出、消失 ' + JSON.stringify(r));
    // 出現後至少 0.8 秒：慢 0.7 秒 → 0.5 秒出現，0.7 秒好了，還要撐到 1.3 秒才淡出
    r = await run(imgs.slice(0, 2), {}, 700);
    const out = r.log.find((x) => x.st.endsWith('|out')), shown = r.log.find((x) => x.st !== 'none');
    assert.ok(shown && out && out.t - shown.t >= 780 && shown.st.includes('|冒險馬上開始！|'), '至少顯示 0.8 秒；沒有孩子寫「冒險馬上開始！」 ' + JSON.stringify(r.log));
    // 影片一支算 3 個檔案
    r = await run(imgs.slice(0, 1), { child: { name: '小影' }, videos: ['flight'] }, 1500);
    assert.ok(r.log.some((x) => x.st.startsWith('1/4|1|')) && r.log.some((x) => x.st.startsWith('4/4|5|')), '影片算 3 個檔案 ' + JSON.stringify(r.log));
    // 下載失敗也算完成
    r = await run(['images/nope_404.webp', 'images/loading.webp'], {}, 0);
    assert.ok(!r.left && r.t < 1500, '下載失敗也算完成，不卡住 ' + JSON.stringify(r));
    // 最多等 10 秒：顯示「網路有點慢，先開始囉！」1 秒後開演
    r = await run(imgs.slice(0, 2), { child: { name: '小網' } }, 15000);
    const slowMsg = r.log.find((x) => x.st.includes('網路有點慢，先開始囉！'));
    assert.ok(slowMsg && slowMsg.t >= 9900 && slowMsg.t < 10600 && r.t >= 11000 && r.t < 12000 && !r.left, '10 秒上限 ' + JSON.stringify(r));
    // 島嶼底色、白卡片 contain、減少動態效果插圖不晃
    await q.emulateMedia({ reducedMotion: 'reduce' });
    const look = await q.evaluate(() => new Promise((done) => { window.__cgpSlowLoad = 1500;
      window.CGPLoad.wait(['images/loading.webp'], { island: 'water' }); window.__cgpSlowLoad = 0;
      setTimeout(() => { const el = document.getElementById('cgp-loading'), im = el.querySelector('.ld-card img');
        done({ bg: getComputedStyle(el).backgroundImage.includes('gradient'), card: getComputedStyle(el.querySelector('.ld-card')).backgroundColor, fit: getComputedStyle(im).objectFit, anim: getComputedStyle(im).animationName, still: el.classList.contains('still') }); }, 800); }));
    assert.deepEqual(look, { bg: true, card: 'rgb(255, 255, 255)', fit: 'contain', anim: 'none', still: true }, '島嶼底色、白卡片 contain、減少動態效果插圖不晃');
    if (process.env.SHOT_DIR) await q.screenshot({ path: path.join(process.env.SHOT_DIR, 'loading.png') });
    await q.waitForFunction(() => !document.getElementById('cgp-loading'));
    await q.emulateMedia({ reducedMotion: 'no-preference' });
    // 接在真的流程上：做菜小遊戲試玩先等圖（慢 1.5 秒）→ 載入畫面 → 選單
    await q.evaluate(() => { window.__cgpSlowLoad = 1500; });
    await q.goto(url + '#cook-test');
    await q.waitForSelector('#cgp-loading');
    assert.equal(await q.locator('#cgp-loading .ld-msg').textContent(), '冒險馬上開始！');
    await q.waitForSelector('#cgp-loading', { state: 'detached' });
    await q.waitForSelector('#cook-menu', { timeout: 10000 });
    assert.equal(await q.locator('#cgp-loading').count(), 0);
    await q.evaluate(() => { window.__cgpSlowLoad = 0; });
    await c.close();
  }
  console.log('✔ 載入畫面：App 開啟畫面（不靠 JS、白卡片插圖、5 顆星星輪流亮、首頁畫好就消失）、遊戲裡「準備中」0.5 秒後才出現、星星照進度亮（影片算 3 個）、至少 0.8 秒、失敗不卡、10 秒上限、島嶼底色、減少動態效果');

  // ---------- AI 短影片 V4 專機飛行（2026-12-22；docs/VIDEO_PLAN.md 第 2 節） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, video: true });
    await c.addInitScript(() => { window.__cgpFastEnding = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    assert.ok(await q.evaluate(() => !!window.CGPVideo && window.CGPVideo.can()), '測試瀏覽器可以播影片');
    const kid = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小樂' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      const p = s.getPlayer(a.id); Object.keys(window.CGPGame.STORIES).forEach((k) => { p.story[k] = true; }); p.bag.d6 = 2; s.setPlayerTile(a.id, 97); p.maxReached = 97; s.random = () => 0.99; s.save(); return a.id; });
    // 還沒飛過：冒險回憶不出現
    await q.goto(url + '#child-' + kid); await q.waitForSelector('.score-btn');
    assert.equal(await q.locator('[data-video-id=flight]').count(), 0, '還沒飛過：冒險回憶沒有專機（這個孩子所有任務都設成完成＝五島全通，第 100 格 3 支會在）');
    // 第一次飛：播影片（不能略過整段飛行，但影片 1 秒後有「略過 ▶」）
    await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#clear-screen', { timeout: 15000 });
    await q.click('#clear-screen [data-clear-ok]');
    await q.waitForSelector('#pilot-talk', { timeout: 5000 });
    await q.click('[data-pilot=next]'); await q.click('[data-pilot=go]');
    await q.waitForSelector('#flight .cgv video', { timeout: 5000 });
    await q.waitForFunction(() => { const v = document.querySelector('#flight .cgv video'); return v && v.src.startsWith('blob:') && v.currentTime > 0.3 && !v.paused; }, null, { timeout: 4000 });
    await q.waitForFunction(() => { const v = document.querySelector('#flight .cgv video'); return v && !v.muted; }, null, { timeout: 2000 });   // 2026-12-27 有聲版：音效開著，開始播之後打開聲音
    assert.deepEqual(await q.evaluate(() => { const v = document.querySelector('#flight .cgv video'); return [v.muted, v.playsInline, v.hasAttribute('controls'), v.loop, v.videoWidth, v.videoHeight, getComputedStyle(v).objectFit]; }), [false, true, false, false, 720, 1280, 'cover'], '靜音、playsinline、沒有控制列、不循環、720×1280、cover');
    assert.equal(await q.locator('#flight [data-trip-skip]').count(), 0, '第一次飛行不能略過整段');
    // 2026-12-27 後座坐著孩子的角色：畫布跟著影片時間重畫，後座的位置真的有畫到
    const kidDraw = () => q.evaluate(() => { const k = document.querySelector('.cgv .cgv-kid'); if (!k) return null;
      const d = k.getContext('2d').getImageData(0, 0, 720, 1280).data; let n = 0, out = 0; for (let y = 0; y < 1280; y += 4) for (let x = 0; x < 720; x += 4) if (d[(y * 720 + x) * 4 + 3] > 200) { n++; if (x < 100 || x > 420 || y < 380 || y > 680) out++; }
      return { id: k.dataset.kid, t: Number(k.dataset.t), n, out }; });
    const kd1 = await kidDraw();
    assert.equal(kd1.id, await q.evaluate((cid) => { const s = window.__cgpStore.getChild(cid); return window.CGP.isCharacter && window.CGP.isCharacter(s.avatar) ? s.avatar : document.querySelector('.cgv-kid').dataset.kid; }, kid));
    assert.ok(kd1.n > 200 && kd1.out === 0, '角色畫在後座：' + JSON.stringify(kd1));
    await q.waitForFunction((t) => Number(document.querySelector('.cgv-kid').dataset.t) > t, kd1.t, { timeout: 2000 });
    assert.ok(await q.locator('#flight .fl-msg').isVisible(), '「起飛，前往木島」文字疊在影片上');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'video-flight.png') });
    await q.waitForSelector('#flight [data-video-skip]', { timeout: 2000 });
    const blobUrl = await q.evaluate(() => document.querySelector('#flight .cgv video').src);
    await q.click('#flight [data-video-skip]');
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 6000 });
    assert.equal(await q.locator('.cgv').count(), 0, '略過後影片收掉');
    assert.equal(await q.evaluate(async (u) => { try { await fetch(u); return 'alive'; } catch (e) { return 'revoked'; } }, blobUrl), 'revoked', 'blob 網址已釋放');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.videoSeen(cid, 'flight'), kid), true, '略過也算看過');
    await q.click('[data-fl-ok]');
    // 冒險回憶：重看（全螢幕），可以略過，不影響存檔
    await q.goto(url + '#child-' + kid); await q.waitForSelector('[data-testid=memories]');
    const before = await q.evaluate(() => localStorage.getItem(window.CGP.STORAGE_KEY) || '');
    await q.click('[data-action=memory-play][data-video-id=flight]');
    await q.waitForSelector('.cgv-full video', { timeout: 3000 });
    await q.waitForSelector('.cgv-full .cgv-kid[data-t]', { timeout: 3000 });   // 重看也坐著孩子的角色
    await q.waitForSelector('.cgv-full [data-video-skip]', { timeout: 3000 });
    await q.click('.cgv-full [data-video-skip]');
    await q.waitForFunction(() => !document.querySelector('.cgv'));
    assert.equal(await q.evaluate(() => localStorage.getItem(window.CGP.STORAGE_KEY) || ''), before, '重看不改存檔');
    {   // 2026-12-23 家長回報「不能播」：影片還沒存進快取、網路慢（下載超過 1.5 秒）→ 先出「準備中」等下載好再播，不跳「不能播放」
      await q.evaluate(() => caches.delete('cgp-img-v1'));
      await q.route('**/video/rocket_v2.mp4', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.continue(); });
      await q.evaluate((cid) => { const s = window.__cgpStore; s.markVideoSeen(cid, 'rocket'); s.save(); }, kid);
      await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn'); await q.goto(url + '#child-' + kid); await q.waitForSelector('[data-testid=memories]');
      {
        await q.click('[data-action=memory-play][data-video-id=rocket]');
        await q.waitForSelector('[data-testid=loading]', { timeout: 3000 });
        await q.waitForSelector('.cgv-full video', { timeout: 15000 });
        await q.waitForFunction(() => { const v = document.querySelector('.cgv-full video'); return v && v.currentTime > 0.2; }, null, { timeout: 8000 });
        assert.equal(await q.locator('.toast', { hasText: '不能播放' }).count(), 0, '慢網路也能播');
        await q.waitForSelector('.cgv-full [data-video-skip]', { timeout: 3000 });
        await q.click('.cgv-full [data-video-skip]');
        await q.waitForFunction(() => !document.querySelector('.cgv'));
      }
      await q.unroute('**/video/rocket_v2.mp4');
    }
    // 第二次飛：影片檔不見（離線、檔案壞掉）→ 1.5 秒內改回原本的飛行圖，照樣抵達
    await q.route('**/video/flight_v2.mp4', (r) => r.fulfill({ status: 404, body: '' }));
    await q.evaluate(() => caches.delete('cgp-img-v1'));
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.islands.wood = { laps: 0, maxReached: 30 }; p.island = 'gold'; s.setPlayerTile(cid, 100); s.save(); }, kid);
    await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.waitForTimeout(800);
    if (!(await q.locator('#pilot-talk').count())) await q.locator('#pilot').click({ force: true });
    await q.waitForSelector('#pilot-talk');
    await q.click('[data-pilot=next]'); await q.click('[data-pilot=go]');
    await q.waitForSelector('#flight', { timeout: 3000 });
    const t0 = Date.now();
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 5000 });
    assert.ok(Date.now() - t0 < 4500, '影片不能播：很快改回靜態飛行圖');
    assert.equal(await q.locator('.cgv').count(), 0);
    await q.click('[data-fl-ok]');
    await q.unroute('**/video/flight_v2.mp4');
    // 去過的島再飛：影片播放時按「略過 ›」整段跳過（影片一起收掉）
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'gold'; s.setPlayerTile(cid, 100); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.waitForTimeout(800);
    if (!(await q.locator('#pilot-talk').count())) await q.locator('#pilot').click({ force: true });
    await q.waitForSelector('#pilot-talk');
    await q.click('[data-pilot=next]'); await q.click('[data-pilot=go]');
    await q.waitForSelector('#flight .cgv video', { timeout: 5000 });
    await q.waitForTimeout(1200);
    assert.equal(await q.locator('#flight [data-video-skip]').count(), 0, '有整段略過時，不另外出影片略過鈕');
    await q.click('#flight [data-trip-skip]');
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 3000 });
    assert.equal(await q.locator('.cgv').count(), 0);
    await q.click('[data-fl-ok]');
    await q.evaluate(() => localStorage.setItem('cgp-ach-sound', 'off'));   // 音效關掉：影片安靜播完
    // 不按略過、自然播完：降落圖淡入後收掉影片，接抵達卡片
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'gold'; s.setPlayerTile(cid, 100); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.waitForTimeout(800);
    if (!(await q.locator('#pilot-talk').count())) await q.locator('#pilot').click({ force: true });
    await q.waitForSelector('#pilot-talk');
    await q.click('[data-pilot=next]'); await q.click('[data-pilot=go]');
    await q.waitForSelector('#flight .cgv video', { timeout: 5000 });
    await q.waitForFunction(() => /飛過雲海/.test(document.querySelector('#flight .fl-msg').textContent), null, { timeout: 6000 });
    await q.waitForFunction(() => document.querySelector('#flight.near'), null, { timeout: 8000 });
    assert.equal(await q.locator('#flight .cgv').count(), 1, '降落圖淡入時影片還在最上面（停在最後一格）');
    assert.equal(await q.evaluate(() => document.querySelector('#flight .cgv video').muted), true, '音效關掉時影片沒有聲音');
    await q.evaluate(() => localStorage.removeItem('cgp-ach-sound'));
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 4000 });
    assert.equal(await q.locator('.cgv').count(), 0, '抵達時影片已收掉');
    await q.click('[data-fl-ok]');
    // 飛行圖（影片不能播時）：8 種角色都能畫進後座；不認得的角色用原圖
    assert.deepEqual(await q.evaluate(async () => { const src = 'images/earth/trip/pilot_fly.webp', out = [];
      for (const id of Object.keys(window.CGPVideo.KID)) { const u = await window.CGPVideo.seatedStill(src, id); out.push(u.startsWith('blob:')); URL.revokeObjectURL(u); }
      return [Object.keys(window.CGPVideo.KID).sort().join(), out.every(Boolean), (await window.CGPVideo.seatedStill(src, 'nobody')) === src]; }),
    [await q.evaluate(() => window.CGPGame.CHARACTERS.map((x) => x.id).sort().join()), true, true]);
    // 設定頁關掉「播放劇情動畫」：不播
    await q.goto(url + '#rules-limits'); await passPin(q);
    await q.waitForSelector('[data-testid=video-setting]');
    await q.click('[data-action=video-toggle]');
    assert.match(await q.locator('[data-testid=video-setting]').innerText(), /目前：關閉/);
    assert.equal(await q.evaluate(() => window.CGPVideo.can()), false);
    await q.click('[data-action=video-toggle]');
    assert.equal(await q.evaluate(() => window.CGPVideo.can()), true);
    // 減少動態效果：不播
    await q.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await q.evaluate(() => window.CGPVideo.can()), false, '減少動態效果時不播');
    await c.close();
  }
  console.log('✔ AI 短影片 V4 專機：blob 播放（靜音、playsinline、cover）、1 秒後可略過、略過算看過並釋放 blob、冒險回憶重看不改存檔、檔案不見改回飛行圖、整段略過一起收掉、自然播完接降落圖、設定開關與減少動態效果不播');

  // ---------- AI 短影片：第 100 格開幕 F1～F3（2026-12-22；docs/VIDEO_PLAN.md「每一鏡怎麼演」第 3 版） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, video: true });
    await c.addInitScript(() => {
      window.__cgpFastEnding = true;
      // 影片 4 倍速；記下每一句台詞當下的背景、影片
      window.__fnLog = []; window.__fnFlash = 0;
      const rec = () => {
        document.querySelectorAll('.cgv video').forEach((v) => { v.playbackRate = 4; });
        const f = document.getElementById('finale'), t = document.querySelector('#water-talk .we-line');
        if (f && f.querySelector('.fn-flash.on') && !document.querySelector('[data-testid=fn-tray]') && !f.classList.contains('framed')) window.__fnFlash++;
        const vid = document.querySelector('#finale .cgv');
        const row = (t ? t.textContent : '') + '｜' + (f ? f.getAttribute('data-bg') : '') + '｜' + (vid ? vid.getAttribute('data-video') : '');
        if (window.__fnLog[window.__fnLog.length - 1] !== row) window.__fnLog.push(row);
      };
      new MutationObserver(rec).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-bg', 'data-video', 'class'] });
    });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const before = await q.evaluate(() => localStorage.getItem(window.CGP.STORAGE_KEY) || '');
    const runFinale = async () => {
      await q.goto(url + '#finale-test');
      await q.waitForSelector('#water-talk', { timeout: 10000 });
      await q.evaluate(() => { window.__fnLog = []; window.__fnFlash = 0; });
      await q.click('#water-talk [data-talk="0"]');   // 從頭看
      const shots = {};
      for (let k = 0; k < 600 && !(await q.$('[data-testid=fn-tray]')); k++) {
        if (SHOT_DIR && !runFinale.shot) {   // 截圖（第一輪，有影片）：F1 播到一半、F2 定格配旁白、F3
          const st = await q.evaluate(() => { const v = document.querySelector('#finale .cgv video'), t = document.querySelector('#water-talk .we-line'); return { v: v ? v.closest('.cgv').getAttribute('data-video') + '@' + v.currentTime : '', t: t ? t.textContent : '' }; });
          if (!shots.f1 && /^fn_open@([3-9]|1)/.test(st.v)) { shots.f1 = 1; await q.screenshot({ path: path.join(SHOT_DIR, 'video-f1.png') }); }
          if (!shots.f2 && /大家開心/.test(st.t)) { shots.f2 = 1; await q.screenshot({ path: path.join(SHOT_DIR, 'video-f2-end.png') }); }
          if (!shots.f3 && /^fn_gather@[2-9]/.test(st.v)) { shots.f3 = 1; await q.screenshot({ path: path.join(SHOT_DIR, 'video-f3.png') }); }
        }
        if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {});
        await q.waitForTimeout(100);
      }
      await q.waitForSelector('[data-testid=fn-tray]', { timeout: 10000 });
      runFinale.shot = true;
      const log = await q.evaluate(() => window.__fnLog.slice());
      log.flash = await q.evaluate(() => window.__fnFlash);   // 拍照前有沒有白光
      await q.click('[data-testid=fn-auto]');
      await q.click('[data-testid=fn-shoot]');
      for (let k = 0; k < 80 && !(await q.$('[data-testid=earth-end-card]')); k++) { if (await q.$('#water-talk')) await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(150); }
      await q.click('[data-testid=earth-end-card] [data-earth-ok]');
      await q.waitForSelector('#clear-screen', { state: 'detached', timeout: 10000 });
      return log;
    };
    const at = (log, re) => log.findIndex((r) => re.test(r.split('｜')[0]));
    const row = (log, re) => log[at(log, re)] || '';
    // 1）三支都能播
    let log = await runFinale();
    const vids = log.map((r) => r.split('｜')[2]).filter((v, i, a) => v && v !== a[i - 1]);
    assert.deepEqual(vids, ['fn_open', 'fn_laugh', 'fn_gather'], '依序播 F1、F2、F3：' + vids.join(','));
    assert.equal(at(log, /天上傳來「轟——」/), -1, 'F1 播了：旁白第 10 句刪掉');
    assert.ok(at(log, /伊格尼，你說到做到/) > log.findIndex((r) => /fn_open$/.test(r)), '鏡 5 在 F1 之後');
    assert.match(row(log, /那我要一份火星套餐/), /｜rocket｜$/, '鏡 6 改在戶外 J-4');
    assert.match(row(log, /大家開心地笑了起來/), /｜laughEnd｜$/, '旁白停在 F2 最後一格');
    assert.ok(at(log, /以前我總是擔心|忘東忘西/) > at(log, /大家開心地笑了起來/), '鏡 2、3 移到 F2 之後');
    assert.ok(at(log, /小齒最近進步好多/) < log.findIndex((r) => /fn_gather$/.test(r)), 'F3 在鏡 3 之後');
    assert.match(row(log, /五座島的朋友都到齊了/), /｜lake｜$/, 'F3 播完接陸龜奶奶（J-6）');
    assert.equal(at(log, /森林的朋友們都來幫你慶祝了/), -1, 'F3 取代謝幕遊行');
    assert.equal(at(log, /finale_laugh|｜laugh｜/), -1, '室內 J-5 不再出現');
    assert.equal(await q.evaluate(() => localStorage.getItem(window.CGP.STORAGE_KEY) || ''), before, '家長試玩不寫存檔（也不記看過）');
    // 2）影片都壞掉：1.5 秒內改回原本的演法（F1 備案沒有白光、F2 備案在 J-4 上講、F3 備案照演遊行）
    await q.route('**/video/fn_*.mp4', (r) => r.fulfill({ status: 404, body: '' }));
    await q.evaluate(() => caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))));
    log = await runFinale();
    assert.ok(at(log, /天上傳來「轟——」/) >= 0, 'F1 不能播：照原本的旁白＋震動');
    assert.equal(log.flash, 0, 'F1 備案拿掉白光一閃');
    assert.match(row(log, /那我要一份火星套餐/), /｜rocket｜$/);
    assert.match(row(log, /大家開心地笑了起來/), /｜rocket｜$/, 'F2 不能播：旁白顯示在 J-4 上');
    assert.ok(at(log, /森林的朋友們都來幫你慶祝了/) > at(log, /小齒最近進步好多/), 'F3 不能播：照演謝幕遊行');
    assert.match(row(log, /五座島的朋友都到齊了/), /｜lake｜$/);
    await q.unroute('**/video/fn_*.mp4');
    // 3）真正的孩子：看過就記下來，第二次走靜態演出；冒險回憶列出 3 支
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小旅' }); const p = s.getPlayer(a.id); p.island = 'earth'; s.save(); return a.id; });
    await q.evaluate((cid) => { ['fn_open', 'fn_laugh', 'fn_gather'].forEach((id) => window.__cgpStore.markVideoSeen(cid, id)); }, kid);
    await q.goto(url + '#child-' + kid); await q.waitForSelector('[data-testid=memories]');
    assert.deepEqual(await q.$$eval('[data-testid=memories] [data-video-id]', (b) => b.map((x) => x.getAttribute('data-video-id'))), ['flight', 'fn_open', 'fn_laugh', 'fn_gather'], '看過的影片列在冒險回憶（在土島＝搭過專機）');
    await q.click('[data-video-id=fn_laugh]');
    await q.waitForSelector('.cgv-full.cgv-contain video', { timeout: 3000 });
    assert.equal(await q.evaluate(() => getComputedStyle(document.querySelector('.cgv-full video')).objectFit), 'contain', '橫的影片重看時完整顯示');
    await q.waitForFunction(() => !document.querySelector('.cgv'), null, { timeout: 8000 });
    await c.close();
  }
  console.log('✔ AI 短影片第 100 格：F1 → 鏡 5 → 鏡 6（戶外 J-4）→ F2 定格＋旁白 → 鏡 2、3 → F3 → 陸龜奶奶（J-6）；影片壞掉改回原本演法（F1 沒有白光、F2 在 J-4、F3 照演遊行）；試玩不存檔；冒險回憶列出看過的、橫的影片完整顯示');

  // ---------- 2026-11-28 家長回報：木島結局溜完滑梯直接到水島（不再回木島第 100 格、不再播第二次滑梯） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, water: true });
    await c.addInitScript(() => { window.__cgpFastEnding = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => {
      const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      const p = s.getPlayer(a.id); p.island = 'wood'; s.setPlayerTile(a.id, 99);
      ['ore', 'rail', 'tower', 'pinecone', 'woodpecker', 'flowers', 'chorus', 'treehouse', 'invite', 'party'].forEach((k) => { p.story[k] = '2026-11-17'; });
      p.bag.d6 = 3; s.save(); return a.id;
    });
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.evaluate(() => { window.__cgpStore.random = () => 0.5 / 6; });   // 擲 1 → 第 100 格
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#wood-ending', { timeout: 15000 });
    for (let k = 0; k < 3; k++) { await q.waitForSelector('#wood-ending [data-we-next]:not([hidden])'); await q.click('#wood-ending [data-we-next]'); }
    await q.waitForSelector('[data-testid=wood-end-card]', { timeout: 15000 });
    assert.match(await q.locator('[data-testid=wood-end-card]').innerText(), /溜滑梯會帶你直接滑到「水島」/);
    assert.doesNotMatch(await q.locator('[data-testid=wood-end-card]').innerText(), /還在準備中/, '要去水島時不寫「下一座島還在準備中」');
    const rolls0 = await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.d6, kid);
    await q.click('[data-we-ok]');
    await q.waitForSelector('[data-testid=water-open-card]', { timeout: 15000 });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos, p.bag.d6]; }, kid), ['water', 0, rolls0], '直接在水島第 0 格，不用再擲骰');
    console.log('✔ 木島 → 水島：溜完滑梯直接到水島（不回木島第 100 格、不重播滑梯）');
    await c.close();
  }

  // ---------- 2026-12-02 火山隧道快車灰盒原型（#tunnel-test）：挑戰版愛心歸零 → 洛洛最終救援、保底 ⭐1；主線版跑完冒險成功 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#tunnel-test');
    await q.waitForSelector('[data-testid=tunnel-menu]');
    await q.click('[data-mode=challenge]');
    await q.waitForSelector('[data-testid=tunnel-start]', { timeout: 20000 });
    await q.click('[data-start]');
    await q.evaluate(() => { window.__tunnelDebug.clearPowers(); });   // 等待時不要撿到防護罩擋掉碰撞
    assert.equal(await q.locator('.tg-hearts i:not(.lost)').count(), 3, '挑戰版 3 顆愛心');
    await q.evaluate(() => { window.__tunnelDebug.hit(); });
    assert.equal(await q.locator('.tg-hearts i:not(.lost)').count(), 2);
    await q.evaluate(() => { window.__tunnelDebug.hit(); });
    assert.equal(await q.locator('.tg-hearts i:not(.lost)').count(), 2, '碰撞保護 2 秒內不再扣');
    await q.waitForTimeout(3000);   // 2026-12-06：碰撞保護算遊戲時間，機器忙時掉幀，2.2 秒不一定夠 → 等 3 秒
    await q.evaluate(() => { window.__tunnelDebug.clearPowers(); window.__tunnelDebug.hit(); });
    await q.waitForTimeout(3000);
    await q.evaluate(() => { window.__tunnelDebug.clearPowers(); window.__tunnelDebug.timeScale = 4; window.__tunnelDebug.hit(); });
    await q.waitForFunction(() => window.__tunnelDebug && window.__tunnelDebug.state.state === 'FINAL_RESCUE', null, { timeout: 5000 });
    await q.waitForSelector('.tg-lolo.on', { timeout: 5000 });
    assert.match(await q.locator('.tg-lolo').innerText(), /休息|防護罩/);
    await q.waitForSelector('[data-testid=tunnel-result]', { timeout: 30000 });
    const res = await q.locator('[data-testid=tunnel-result]').innerText();
    assert.match(res, /救援抵達[\s\S]*洛洛幫助你安全抵達/);
    const st = await q.evaluate(() => window.__tunnelDebug.state);
    if (st.stars === 0) assert.match(res, /×1[\s\S]*保底/, '吃到 0 顆：保底 ⭐1');
    await q.click('[data-testid=tunnel-result] [data-ok]');
    await q.waitForFunction(() => !document.getElementById('tunnel-game'), null, { timeout: 5000 });
    // 王者挑戰版：選單有、HUD 是神祕寶箱、車速 1.5 倍
    await q.goto(url + '#home'); await q.goto(url + '#tunnel-test');
    await q.waitForSelector('[data-testid=tunnel-menu]');
    assert.match(await q.locator('[data-testid=tunnel-menu]').innerText(), /一般挑戰版[\s\S]*王者挑戰版/);
    await q.click('[data-mode=king]');
    await q.waitForSelector('[data-testid=tunnel-start]', { timeout: 20000 });
    assert.match(await q.locator('[data-testid=tunnel-start]').innerText(), /王者挑戰/);
    assert.match(await q.locator('.tg-hud img[alt=神祕寶箱]').getAttribute('src'), /mystery_chest/);
    await q.click('[data-start]');
    // 道具（2026-12-02）：防護罩 3 秒內撞到不扣愛心、HUD 倒數；飛起來會升空；加速變快
    await q.evaluate(() => { window.__tunnelDebug.clearPowers(); window.__tunnelDebug.power('shield'); });   // 先清掉跑道上的道具，等效果消失時車子才不會又吃到（2026-12-05 偶發失敗）
    const h0 = await q.locator('.tg-hearts i:not(.lost)').count();
    await q.evaluate(() => { window.__tunnelDebug.hit(); });
    assert.equal(await q.locator('.tg-hearts i:not(.lost)').count(), h0, '防護罩：撞到不扣愛心');
    assert.match(await q.locator('[data-testid=tunnel-fx]').innerText(), /防護罩 6/, '挑戰版效果時間加倍（3 → 6 秒）');
    await q.evaluate(() => { window.__tunnelDebug.power('fly'); });
    await q.waitForFunction(() => window.__tunnelDebug.fx.flyY > 2.5, null, { timeout: 5000 });
    await q.waitForFunction(() => window.__tunnelDebug.fx.shield === 0 && window.__tunnelDebug.fx.fly === 0 && window.__tunnelDebug.fx.flyY === 0, null, { timeout: 16000 });
    // 只看防護罩、飛起來這兩個效果消失：王者版跑道上有 10 個道具，機器慢時等待期間車子可能自己吃到別的道具（2026-12-05 偶發失敗）
    await q.waitForFunction(() => !/防護罩|飛起來/.test(document.querySelector('[data-testid=tunnel-fx]').innerText), null, { timeout: 3000 }).catch(() => {});
    assert.doesNotMatch(await q.locator('[data-testid=tunnel-fx]').innerText(), /防護罩|飛起來/, '時間到效果消失');
    await q.waitForFunction(() => window.__tunnelDebug.state.s > 130, null, { timeout: 20000 });
    await q.click('.tg-pause'); await q.click('[data-quit]');
    await q.waitForFunction(() => !document.getElementById('tunnel-game'), null, { timeout: 5000 });
    // 主線版：沒有愛心，快轉跑完
    await q.goto(url + '#home'); await q.goto(url + '#tunnel-test');
    await q.waitForSelector('[data-testid=tunnel-menu]');
    await q.click('[data-mode=story]');
    await q.waitForSelector('[data-testid=tunnel-start]', { timeout: 20000 });
    await q.click('[data-start]');
    assert.equal(await q.locator('.tg-hearts').count(), 0, '主線版沒有愛心');
    assert.ok((await q.evaluate(() => window.__tunnelDebug.state)).guides > 100, '沿路有引路標記');
    assert.match(await q.locator('.tg-tip').innerText(), /往左推/, '主線版有操作教學');
    // 2026-12-02 家長：搖桿停在左／右側就一直換跑道（不用來回推）
    const sb = await q.locator('.tg-stick').boundingBox(), cx = sb.x + sb.width / 2, cy = sb.y + sb.height / 2;
    await q.mouse.move(cx, cy); await q.mouse.down(); await q.mouse.move(cx - 60, cy, { steps: 3 });
    await q.waitForTimeout(150); await q.mouse.move(cx, cy, { steps: 2 }); await q.mouse.up();
    assert.equal((await q.evaluate(() => window.__tunnelDebug.state)).lane, -1, '推一下往左：換到左邊');
    await q.mouse.move(cx, cy); await q.mouse.down(); await q.mouse.move(cx + 60, cy, { steps: 3 });
    await q.waitForTimeout(750);
    assert.equal((await q.evaluate(() => window.__tunnelDebug.state)).lane, 1, '搖桿停在右側：從左邊一路換到右邊（2 條跑道）');
    await q.mouse.move(cx, cy, { steps: 2 }); await q.mouse.up();
    // 往上推住不放：落地就馬上再跳（2026-12-02 家長）
    const j0 = await q.evaluate(() => window.__tunnelDebug.state.jumps);
    await q.mouse.move(cx, cy); await q.mouse.down(); await q.mouse.move(cx, cy - 60, { steps: 3 });
    await q.waitForTimeout(2000); await q.mouse.move(cx, cy, { steps: 2 }); await q.mouse.up();
    assert.ok(await q.evaluate(() => window.__tunnelDebug.state.jumps) - j0 >= 2, '往上推住：連續跳');
    await q.waitForTimeout(300); await q.evaluate(() => { window.__tunnelDebug.timeScale = 12; });
    await q.waitForSelector('[data-testid=tunnel-result]', { timeout: 60000 });
    assert.match(await q.locator('[data-testid=tunnel-result]').innerText(), /冒險成功[\s\S]*安全抵達村莊/);
    await c.close();
    console.log('✔ 火山隧道快車原型：挑戰版 3 顆愛心、碰撞保護、愛心歸零洛洛最終救援（保底 ⭐1）；主線版沒有愛心、有教學、搖桿停在側邊連續換跑道、往上推住連續跳、跑完冒險成功；王者版、道具（防護罩不扣愛心、飛起來升空、時間到消失）');
  }

  // ---------- 2026-12-05 土島飛行學院試玩（#flight-test）：開始畫面 → 準備 → 倒數 → 飛行 → 暫停離開；離開後畫布、監聽都清掉，不寫存檔 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    await c.addInitScript(() => { window.__cgpFlightProbe = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const before = await q.evaluate(() => localStorage.getItem('cgp-data') || JSON.stringify(Object.keys(localStorage).sort()));
    await q.goto(url + '#flight-test');
    await q.waitForSelector('#flight-game');
    assert.match(await q.locator('#flight-game').innerText(), /土島飛行學院/);
    assert.equal(await q.locator('#flight-game [data-f=diag]:visible').count(), 0, '一般模式不顯示測試面板');
    assert.deepEqual(await q.locator('#flight-game [data-mode]').allInnerTexts(), ['主線任務版', '一般挑戰版', '👑 王者挑戰版'], '名稱比照隧道快車');
    assert.equal(await q.locator('#flight-game [data-mode=story]').getAttribute('aria-pressed'), 'true', '預設主線任務版');
    await q.click('#flight-game [data-mode=king]');   // 孩子可以自己選王者挑戰版（大人難度）
    assert.equal(await q.locator('#flight-game [data-mode=king]').getAttribute('aria-pressed'), 'true');
    await q.click('#flight-game button:has-text("不用全螢幕")');
    await q.waitForSelector('#flight-game [data-f=ready]:not([disabled])', { timeout: 30000 });
    await q.click('#flight-game [data-f=ready]');
    let st = '';
    for (let i = 0; i < 60 && st !== 'flying'; i++) { st = await q.evaluate(() => window.__cgpFlight.state()); if (st !== 'flying') await q.waitForTimeout(200); }
    assert.equal(st, 'flying');
    assert.match(await q.locator('#flight-game [data-f=stage]').innerText(), /紅土高原/);
    assert.deepEqual(await q.evaluate(() => { const x = window.__cgpFlight.snapshot(); return [x.mode, x.level, x.assist, x.chestKind, x.chest]; }), ['king', 'adult', false, 'mystery', 0], '王者挑戰版：空中神祕寶箱（還沒拿）');
    await q.click('#flight-game [data-f=pause]');
    await q.waitForSelector('#flight-game [data-f=mActs] button:has-text("繼續飛")');   // 外層 modal 沒有尺寸，等裡面的按鈕
    assert.equal(await q.evaluate(() => window.__cgpFlight.state()), 'paused');
    assert.equal(await q.locator('#flight-game [data-f=mActs] button:has-text("匯出紀錄")').count(), 0, '一般模式沒有匯出紀錄');
    await q.click('#flight-game [data-f=mActs] button:has-text("離開")');
    await q.waitForFunction(() => !document.getElementById('flight-game') && location.hash === '#home');
    assert.equal(await q.locator('canvas').count(), 0, '離開後畫布已移除');
    const after = await q.evaluate(() => localStorage.getItem('cgp-data') || JSON.stringify(Object.keys(localStorage).sort()));
    assert.equal(after, before, '試玩不寫存檔');
    // 主線任務版（小孩難度＋阿翔）：不碰搖桿 → 先跳偏離提示 → 阿翔遙控拉回 → 交還給孩子
    await q.goto(url + '#home'); await q.goto(url + '#flight-test');
    await q.waitForSelector('#flight-game [data-mode=story][aria-pressed=true]');
    await q.click('#flight-game button:has-text("不用全螢幕")');
    await q.waitForSelector('#flight-game [data-f=ready]:not([disabled])', { timeout: 30000 });
    await q.click('#flight-game [data-f=ready]');
    let sawDrift = false, sawAuto = false, handed = false;
    for (let i = 0; i < 150 && !handed; i++) {
      // 狀態和畫面在同一次讀取（同一個畫格）裡比對，避免讀完狀態後提示剛好消失
      const sn = await q.evaluate(() => { const x = window.__cgpFlight.snapshot(), d = document.querySelector('#flight-game [data-f=drift]'), a = document.querySelector('#flight-game [data-f=assist]');
        return { mode: x.mode, level: x.level, drift: x.drift, auto: x.autopilot, assists: x.assists, state: x.state, driftShown: !d.hidden && d.textContent, assistShown: !a.hidden && a.textContent }; });
      assert.equal(sn.mode + '/' + sn.level, 'story/kid');
      if (sn.drift && sn.state === 'flying') { sawDrift = true; assert.match(sn.driftShown || '', /一點/, '偏離提示文字'); }
      if (sn.auto && sn.state === 'flying') { sawAuto = true; assert.match(sn.assistShown || '', /阿翔/); }
      if (sawAuto && !sn.auto && sn.state === 'flying') handed = true;
      assert.notEqual(sn.state, 'missed', '阿翔協助時不應錯過金環');
      await q.waitForTimeout(200);
    }
    assert.ok(sawDrift, '有輕微偏離提示'); assert.ok(sawAuto, '阿翔有接手'); assert.ok(handed, '接手後交還給孩子');
    await q.click('#flight-game [data-f=pause]');
    await q.click('#flight-game [data-f=mActs] button:has-text("離開")');
    await q.waitForFunction(() => !document.getElementById('flight-game'));
    // 2026-12-06 一般挑戰版：3 次機會，用完阿翔救援（機身防護罩）到終點
    await q.goto(url + '#home'); await q.goto(url + '#flight-test');
    await q.click('#flight-game [data-mode=challenge]');
    await q.click('#flight-game button:has-text("不用全螢幕")');
    await q.waitForSelector('#flight-game [data-f=ready]:not([disabled])', { timeout: 30000 });
    await q.click('#flight-game [data-f=ready]');
    const flightState = () => q.evaluate(() => window.__cgpFlight.state());
    for (let n = 0; n < 3; n++) {
      let fs = '';
      for (let i = 0; i < 100 && fs !== 'flying'; i++) { fs = await flightState(); if (fs !== 'flying') await q.waitForTimeout(200); }
      await q.keyboard.down('ArrowRight');
      for (let i = 0; i < 200 && fs !== 'missed'; i++) { fs = await flightState(); if (fs !== 'missed') await q.waitForTimeout(150); }
      await q.keyboard.up('ArrowRight');
      assert.equal(fs, 'missed', '一直往右飛會錯過金環');
      const modal = await q.locator('#flight-game [data-f=mActs]').innerText();
      if (n < 2) { assert.match(await q.locator('#flight-game').innerText(), new RegExp('還有 [\\s\\S]*' + (2 - n) + ' 次機會')); await q.click('#flight-game [data-f=mActs] button:has-text("再試一次")'); }
      else { assert.match(modal, /交給阿翔/, '第 3 次失敗：阿翔救援'); await q.click('#flight-game [data-f=mActs] button:has-text("交給阿翔")'); }
    }
    await q.waitForFunction(() => window.__cgpFlight.snapshot().rescued === true);
    let fsEnd = '';
    for (let i = 0; i < 150 && fsEnd !== 'finished'; i++) { fsEnd = await flightState(); if (fsEnd !== 'finished') await q.waitForTimeout(200); }
    assert.equal(fsEnd, 'finished', '阿翔救援飛到終點');
    assert.match(await q.locator('#flight-game').innerText(), /救援抵達/);
    assert.deepEqual(await q.evaluate(() => { const x = window.__cgpFlight.snapshot(); return [x.rescued, x.won, x.passed]; }), [true, false, 0], '救援抵達：不算自己成功，金環照救援前算');
    await q.click('#flight-game [data-f=mActs] button:has-text("完成")');
    await q.waitForFunction(() => !document.getElementById('flight-game'));
    await c.close();
    console.log('✔ 土島飛行學院試玩：開始畫面選主線任務版／一般挑戰版／👑 王者挑戰版、飛行準備、倒數、紅土高原飛行、暫停離開；離開後畫布清掉、不寫存檔；主線任務版偏離提示、阿翔遙控拉回再交還；一般挑戰版 3 次機會用完阿翔救援抵達');
  }

  // ---------- 2026-12-05 土島第 6 批飛行學院試玩（#academy-test）：訓練一保養六步（工具影子板、拿錯工具、尼尼分心）、學員證典禮、訓練二專注飛行（尼尼分心）；不寫存檔 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    await c.addInitScript(() => { window.__cgpFlightProbe = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const before = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#academy-test');
    await q.waitForSelector('#academy-menu [data-part=maint]');
    const talk = async () => { await q.waitForSelector('#water-talk'); while (await q.$('#water-talk')) { await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); } };
    const tip = () => q.textContent('#academy-maint [data-a=tip]');
    const slot = (k) => q.click(`#academy-maint [data-slot=${k}]`), spot = (k) => q.click(`#academy-maint [data-spot=${k}]`, { force: true });
    const check = (k) => q.click(`#academy-maint [data-check="${k}"]`, { force: true });
    await q.click('[data-part=maint]'); await talk();
    // 2026-12-08 阿翔開場示範 6 樣工具（可以跳過）
    await q.waitForSelector('#academy-maint [data-demo=next]', { timeout: 15000 });
    assert.match(await tip(), /阿翔教官：「機身有泥巴，就用抹布輕輕擦掉/);
    await q.click('#academy-maint [data-demo=next]');
    await q.waitForFunction(() => /修補膠帶/.test(document.querySelector('#academy-maint [data-a=tip]').textContent));
    await q.click('#academy-maint [data-a=skipdemo]'); await talk();
    assert.match(await tip(), /第 1 步/);
    assert.equal(await q.locator('#academy-maint .am-fly').count(), 0, '跳過示範後飛行中的工具清掉');
    assert.equal(await q.locator('#academy-maint [data-slot] img.tl').count(), 6, '影子板 6 樣工具');
    // 第 1 步：沒拿工具、拿錯工具都會提示；拿錯的工具彈回影子板
    await spot('mud0'); assert.match(await tip(), /先從工具牆拿抹布/);
    await slot('inflator'); await spot('mud0'); assert.match(await tip(), /拿錯工具/);
    assert.equal(await q.locator('#academy-maint [data-slot=inflator].empty').count(), 0, '拿錯的工具彈回影子板');
    await slot('rag'); await spot('mud0'); await spot('mud1'); await spot('mud2');
    await slot('tape'); assert.match(await tip(), /不是抹布的影子/, '要先把用完的工具放回');
    await slot('rag'); await slot('tape'); await spot('scratch'); await slot('tape');
    assert.equal(await q.locator('#academy-maint .am-tapeon').count(), 1, '刮痕貼上修補膠帶');
    await slot('inflator'); for (let i = 0; i < 3; i++) await spot('tire'); assert.match(await tip(), /放回它的影子/); await slot('inflator');
    // 第 3 步：尼尼分心 → 點清單上的第 3 步
    await talk(); assert.match(await tip(), /做到第幾步/);
    await check(1); assert.match(await tip(), /閃閃的那一步/);
    await check(2); await talk();
    await spot('prop'); assert.match(await tip(), /不要用手摸/);
    await slot('flashlight'); await spot('prop'); await slot('flashlight');
    // 第 4 步：拿油尺看油量
    await spot('fuel'); assert.match(await tip(), /先從工具牆拿油尺/);
    await slot('dipstick'); await spot('fuel');
    await q.click('#academy-maint [data-fuel=low]'); assert.match(await tip(), /剛剛好/);
    await q.click('#academy-maint [data-fuel=ok]'); await slot('dipstick');
    // 第 5 步：尼尼把扳手留在機翼上 → 影子板空一格 → 放回去
    await spot('aileron'); await spot('tail'); await talk();
    assert.equal(await q.locator('#academy-maint [data-slot=wrench].empty').count(), 1, '影子板空了一格');
    await spot('wrench'); await slot('wrench');
    // 第 6 步：跳過 → 阿翔提醒 → 再檢查一次，逐項打勾
    await q.waitForSelector('#water-talk'); await q.click('#water-talk button:has-text("好啊，跳過吧")');
    await q.waitForSelector('#water-talk'); assert.match(await q.locator('#water-talk').innerText(), /最後檢查最容易發現漏掉的東西/);
    await q.click('#water-talk [data-talk]'); await q.waitForSelector('#water-talk button:has-text("我們再檢查一次")');
    await q.click('#water-talk button:has-text("我們再檢查一次")');
    await check(3); assert.match(await tip(), /先打勾第 1 步/);
    for (let k = 0; k < 6; k++) await check(k);
    await talk(); await q.waitForFunction(() => !document.getElementById('academy-maint'));
    assert.match(await q.locator('body').innerText(), /訓練一完成/);
    // 學員證典禮
    await q.click('[data-part=pass]'); await talk(); await q.waitForSelector('#academy-pass');
    assert.match(await q.locator('#academy-pass').innerText(), /學員證[\s\S]*小冒險家/);
    await q.click('#academy-pass [data-a=ok]'); await talk();
    // 訓練二：固定玩法（不選模式），飛行中尼尼分心
    await q.waitForSelector('#academy-menu:not([hidden]) [data-part=focus]');
    await q.click('[data-part=focus]');   // 開頭對話移到飛行畫面裡
    await q.waitForSelector('#flight-game button:has-text("不用全螢幕")');
    assert.match(await q.locator('#flight-game').innerText(), /訓練二：專注飛行[\s\S]*尼尼分心/);
    assert.equal(await q.locator('#flight-game [data-mode]').count(), 0, '訓練關卡不選模式');
    await q.click('#flight-game button:has-text("不用全螢幕")');
    // 2026-12-08 家長：開頭對話等 3D 飛行畫面出來再講（疊在飛行畫面上），講完才能開始倒數
    await q.waitForSelector('#water-talk [data-talk]', { timeout: 30000 });
    assert.match(await q.textContent('#water-talk .we-line'), /尼尼坐前座開飛機/);
    assert.equal(await q.locator('#flight-game canvas').count(), 1, '對話時後面已經是 3D 飛行畫面');
    assert.ok(await q.$eval('#flight-game [data-f=ready]', b => b.disabled), '對話講完前不能開始');
    while (await q.$('#water-talk [data-talk]')) { await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    await q.waitForSelector('#flight-game [data-f=ready]:not([disabled])', { timeout: 30000 });
    await q.click('#flight-game [data-f=ready]');
    await q.waitForFunction(() => window.__cgpFlight.snapshot().pilot === 'nini', null, { timeout: 8000 });   // 一開始尼尼自動駕駛
    assert.match(await q.locator('#flight-game [data-f=pilot]').innerText(), /尼尼駕駛中/);
    let seen = null;
    for (let i = 0; i < 80 && !seen; i++) {
      seen = await q.evaluate(() => { const x = window.__cgpFlight.snapshot(), n = document.querySelector('#flight-game [data-f=nini]');
        return x.distract && !/:done$/.test(x.distract) && !n.hidden ? { d: x.distract, text: n.textContent, mode: x.mode, pilot: x.pilot, critters: x.critters } : null; });
      if (!seen) await q.waitForTimeout(200);
    }
    assert.ok(seen, '飛行中尼尼分心'); assert.equal(seen.mode, 'lesson'); assert.match(seen.text, /尼尼：哇，好多鳥/);
    assert.equal(seen.pilot, 'me', '分心偏掉時換孩子駕駛'); assert.match(await q.locator('#flight-game [data-f=turn]').innerText(), /換你用搖桿修回航線/, '獨立的大泡泡'); assert.doesNotMatch(seen.text, /換你用搖桿/, '不混在尼尼的話裡'); assert.ok(seen.critters.includes('birds'), '3D 鳥群飛進畫面');
    await q.click('#flight-game [data-f=pause]');
    await q.click('#flight-game [data-f=mActs] button:has-text("離開")');
    await q.waitForFunction(() => !document.getElementById('flight-game'));
    await q.waitForSelector('#academy-menu:not([hidden])');
    assert.doesNotMatch(await q.locator('body').innerText(), /訓練二完成/, '中途離開不算完成');
    await q.click('#academy-menu [data-part=exit]');
    await q.waitForFunction(() => !document.getElementById('academy-menu'));
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '試玩不寫存檔');
    await c.close();
    console.log('✔ 土島飛行學院（第 6 批）試玩：訓練一保養六步（阿翔示範 6 樣工具可跳過、拿錯工具彈回、用完放回影子、尼尼分心看清單、油尺看油量、扳手歸位、最終檢查不能跳過）、學員證典禮、訓練二專注飛行（不選模式、尼尼分心）、中途離開不算完成、不寫存檔');
  }
  // ---------- 2026-12-06 土島第一章「火星前進基地」精簡版試玩（#base-test）：拖放 6 項設備（放錯彈回）、3 組電力連線（接錯提示）、日夜切換、尼尼探頭、第二章；不寫存檔 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const before = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#base-test');
    await q.click('#base-menu [data-part=full]');
    const next = async () => { await q.waitForSelector('#water-talk [data-talk]'); await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(40); };
    const tip = () => q.textContent('#earth-base [data-a=tip]');
    for (let i = 0; i < 2; i++) await next();   // 2026-12-06 開場：願意幫忙（選項）、物資艙打開
    // 階段一：真的用手指拖一次；放錯會彈回
    const it = await q.locator('#earth-base [data-item=habitat]').boundingBox(), sl = await q.locator('#earth-base [data-slot=habitat]').boundingBox();
    await q.mouse.move(it.x + it.width / 2, it.y + it.height / 2); await q.mouse.down();
    await q.mouse.move(sl.x + sl.width / 2, sl.y + sl.height / 2, { steps: 8 }); await q.mouse.up();
    assert.equal(await q.locator('#earth-base [data-slot=habitat].done').count(), 1, '拖到正確位置吸附');
    assert.match(await q.getAttribute('#earth-base [data-item=solar] img', 'src'), /solar_folded\.webp/, '物資艙裡是收合圖');
    await q.waitForSelector('#earth-base [data-slot=habitat] img[src$="base_habitat.webp"]');   // 放好後收合 → 展開
    await q.click('#earth-base [data-item=battery]'); await q.click('#earth-base [data-slot=food]', { force: true });
    assert.match(await tip(), /不是儲能電池的位置/);
    assert.equal(await q.locator('#earth-base [data-slot=food].done').count(), 0, '放錯不吸附');
    for (const id of ['battery', 'solar', 'antenna', 'water', 'food']) { await q.click(`#earth-base [data-item=${id}]`); await q.click(`#earth-base [data-slot=${id}]`, { force: true }); }
    await q.waitForFunction(() => !document.querySelector('#earth-base .eb-tray'));
    // 階段二：接錯提示；拖一條、點兩條
    await q.click('#earth-base [data-slot=solar]'); await q.click('#earth-base [data-slot=food]');
    assert.match(await tip(), /不用接在一起/);
    const s1 = await q.locator('#earth-base [data-slot=solar]').boundingBox(), s2 = await q.locator('#earth-base [data-slot=battery]').boundingBox();
    await q.mouse.move(s1.x + s1.width / 2, s1.y + s1.height / 2); await q.mouse.down();
    await q.mouse.move(s2.x + s2.width / 2, s2.y + s2.height / 2, { steps: 8 }); await q.mouse.up();
    await next();   // 伊格尼說明這條線、下一條要接什麼
    assert.equal(await q.locator('#earth-base .eb-slot.want').count(), 2, '下一條的兩端發亮');
    await q.click('#earth-base [data-slot=antenna]'); await q.click('#earth-base [data-slot=battery]');
    assert.match(await tip(), /等一下再接/);   // 一次接一條：照順序
    await q.click('#earth-base [data-slot=battery]'); await q.click('#earth-base [data-slot=habitat]'); await next();
    await q.click('#earth-base [data-slot=antenna]'); await q.click('#earth-base [data-slot=battery]'); await next();
    assert.equal(await q.locator('#earth-base svg line.flow').count(), 3, '3 條電線都有電流');
    assert.equal(await q.locator('#earth-base [data-slot=habitat].lit').count(), 1, '生活艙亮燈');
    await next(); await next();   // 電池說明、晚上怎麼辦
    // 階段三：晚上電池放電、燈還亮；切回白天完成
    await q.click('#earth-base [data-a=dn]');
    assert.equal(await q.evaluate(() => { const e = document.getElementById('earth-base'); return e.classList.contains('night') && e.classList.contains('discharging'); }), true, '晚上電池放電');
    assert.equal(await q.locator('#earth-base [data-slot=habitat].lit').count(), 1, '晚上生活艙還亮著');
    await q.click('#earth-base [data-a=dn]');
    for (let i = 0; i < 8; i++) await next();   // 白天儲存的電、呼叫火島 7 句（2026-12-10 改回草稿第 3～9 句）
    await q.waitForSelector('#earth-base .eb-peek');
    await q.waitForSelector('#water-talk .we-line');
    assert.match(await q.textContent('#water-talk .we-line'), /天啊/);
    while (await q.$('#earth-base')) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(40); }
    await q.waitForSelector('#base-menu:not([hidden])');
    assert.match(await q.locator('body').innerText(), /前進基地完成/);
    await q.click('#base-menu [data-part=exit]');
    await q.waitForFunction(() => !document.getElementById('base-menu'));
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '試玩不寫存檔');
    await c.close();
    console.log('✔ 土島火星前進基地試玩：拖放 6 項設備（放錯不吸附）、3 組電力連線（一次一條、兩端發亮、伊格尼說明、接錯提示、電流、亮燈）、日夜切換（晚上放電燈還亮）、呼叫火島、尼尼探頭、第二章演完、不寫存檔');
  }
  // ---------- 2026-12-07 土島萊莫的超市試玩（#market-test）：第 50 格找東西（真實秒數、翻了幾次）→ 分類（放錯提示）→ 區域標籤＋小標籤；第 50 格 16 樣全部亂放；第 55 格貨箱 10 樣 → 狐獴放錯（只點不算、要移回去）→ 再找一次並排；日記；不寫存檔 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const before = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#market-test');
    await q.click('#market-menu [data-part=all]');
    const next = async () => { await q.waitForSelector('#water-talk [data-talk]'); await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(40); };
    const tip = () => q.textContent('#market [data-a=tip]');
    const talkUntil = async (sel) => { while (!(await q.$(sel))) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); } };
    assert.match(await q.textContent('#water-talk .we-line'), /雞蛋放在哪裡/);
    assert.match(await q.getAttribute('#water-talk img', 'src'), /guest_tortoise_ask\.webp/, '陸龜奶奶問雞蛋');
    await next(); await next(); await q.waitForSelector('#water-talk .we-line');
    assert.match(await q.textContent('#water-talk .we-line'), /怎麼是麵包/);
    assert.match(await q.getAttribute('#water-talk img', 'src'), /lemo_confused\.webp/, '萊莫困惑的表情');
    await talkUntil('#market .mk-list');
    assert.equal(await q.locator('#market .mk-it').count(), 16, '整理前 16 樣全部亂放');
    // 階段一：點貨架放大；點錯東西有提示；3 樣找到才結束
    const find = async (zones) => {
      for (const z of zones) {
        await q.click(`#market [data-zone=${z}]`, { force: true });
        await q.waitForSelector('#market .mk-cu');
        for (const id of ['carrot', 'milk', 'toothpaste']) if (await q.$(`#market [data-zi=${id}]:not(.got):not(.gone)`)) await q.click(`#market [data-zi=${id}]`);
        if (await q.$('#market [data-zi=close]')) await q.click('#market [data-zi=close]');
      }
      await q.waitForFunction(() => !document.querySelector('#market .mk-list'));
    };
    await q.click('#market [data-zone=fruit]', { force: true });
    await q.click('#market [data-zi=egg]');
    assert.match(await tip(), /不是要找的東西/);
    await q.click('#market [data-zi=toothpaste]'); await q.click('#market [data-zi=close]');
    await find(['cold', 'grain', 'home']);
    assert.match(await tip(), /翻了 4 次貨架/, '記下翻了幾次（真實次數）');
    await next(); await next(); await next();
    // 2026-12-08 還沒有標籤：萊莫一次只介紹一區（那一區亮黃框），孩子把這一區的東西放好，再到下一區
    await q.waitForSelector('#water-talk .we-line'); assert.match(await q.textContent('#water-talk .we-line'), /一區一區來/); await next();
    await q.waitForSelector('#market [data-zone=cold].pickme'); assert.match(await q.textContent('#water-talk .we-line'), /冰箱/);
    assert.equal(await q.locator('#market .mk-zone.pickme').count(), 1, '一次只亮一區');
    await talkUntil('#market .mk-tray[data-z=cold] [data-drag=milk]');
    assert.equal(await q.locator('#market [data-zone=cold].pickme').count(), 1, '放東西時這一區繼續亮黃框');
    assert.equal(await q.locator('#market .mk-tray [data-drag]').count(), 6, '托盤有全部 6 樣，讓孩子自己選');
    // 真的用手指拖一次
    const it = await q.locator('#market .mk-tray [data-drag=milk]').boundingBox(), zv = await q.locator('#market [data-zone=cold]').boundingBox();
    await q.mouse.move(it.x + it.width / 2, it.y + it.height / 2); await q.mouse.down();
    await q.mouse.move(zv.x + zv.width / 2, zv.y + zv.height / 2, { steps: 8 }); await q.mouse.up();
    assert.equal(await q.locator('#market .mk-tray [data-drag=milk].used').count(), 1, '拖到正確的區');
    await q.click('#market .mk-tray [data-drag=carrot]'); await q.click('#market [data-zone=cold]', { force: true });
    assert.match(await tip(), /紅蘿蔔不是放冷藏區的/, '選到不是這一區的東西');
    assert.equal(await q.locator('#market .mk-tray [data-drag=carrot].used').count(), 0, '放錯不算');
    await q.click('#market .mk-tray [data-drag=egg]'); await q.click('#market [data-zone=fruit]', { force: true });
    assert.match(await tip(), /雞蛋要放冰冰的地方/);
    assert.equal(await q.locator('#market [data-zone=cold].pickme').count(), 1, '放錯時對的區亮黃框');
    await q.click('#market .mk-tray [data-drag=egg]'); await q.click('#market [data-zone=cold]', { force: true });
    const Z = { carrot: 'veg', apple: 'fruit', milk: 'cold', egg: 'cold', toast: 'grain', toothpaste: 'home', potato: 'veg', tomato: 'veg', broccoli: 'veg', mushroom: 'veg', banana: 'fruit', orange: 'fruit', chicken: 'cold', rice: 'grain', tissue: 'home', soap: 'home' };
    for (const [z, id] of [['veg', 'carrot'], ['fruit', 'apple'], ['grain', 'toast'], ['home', 'toothpaste']]) {
      await talkUntil(`#market .mk-tray[data-z=${z}] [data-drag=${id}]`);
      assert.equal(await q.locator(`#market [data-zone=${z}].pickme`).count(), 1, z + ' 亮黃框');
      await q.click(`#market .mk-tray [data-drag=${id}]`); await q.click(`#market [data-zone=${z}]`, { force: true });
    }
    await q.waitForFunction(() => !document.querySelector('#market .mk-tray'));
    const sort = async (ids) => { for (const id of ids) { await q.click(`#market .mk-tray [data-drag=${id}]`); await q.click(`#market [data-zone=${Z[id]}]`, { force: true }); } await q.waitForFunction(() => !document.querySelector('#market .mk-tray')); };
    await next(); await next();
    // 階段三：區域標籤（圖案＋文字＋顏色）貼木牌；貼錯有提示；再貼 6 張小標籤
    await q.waitForSelector('#market .mk-tray [data-drag=cold]');
    await q.click('#market .mk-tray [data-drag=cold]'); await q.click('#market [data-sign=veg]', { force: true });
    assert.match(await tip(), /這塊木牌下面放的是紅蘿蔔/);
    for (const z of ['cold', 'veg', 'fruit', 'grain', 'home']) { await q.click(`#market .mk-tray [data-drag=${z}]`); await q.click(`#market [data-sign=${z}]`, { force: true }); }
    assert.equal(await q.locator('#market .mk-sign.done .mk-card img').count(), 5, '5 張區域標籤都有圖案');
    assert.match(await q.textContent('#market [data-sign=grain]'), /穀物麵包區/);
    await q.waitForSelector('#market .mk-tray [data-drag=egg]');
    // 2026-12-07 家長選「先 D 再 C」：小標籤在正面特寫貨架上貼（點一區 → 特寫 → 商品下面的虛線格）
    await q.click('#market .mk-tray [data-drag=milk]'); await q.click('#market [data-zone=cold]', { force: true });
    await q.waitForSelector('#market .mk-cu.cu-cold .mk-lslot');
    await q.click('#market [data-lslot=egg]', { force: true });
    assert.match(await tip(), /這格上面是雞蛋/, '貼錯格有提示');
    const ZC = { milk: 'cold', egg: 'cold', carrot: 'veg', apple: 'fruit', toast: 'grain', toothpaste: 'home' };
    for (const z of ['cold', 'veg', 'fruit', 'grain', 'home']) {
      await q.waitForFunction((zz) => { const c = document.querySelector('#market .mk-cu'); return !c || c.classList.contains('cu-' + zz); }, z);
      if (!(await q.$(`#market .mk-cu.cu-${z}`))) await q.click(`#market [data-zone=${z}]`, { force: true });
      for (const id in ZC) if (ZC[id] === z) { await q.click(`#market .mk-tray [data-drag=${id}]`); await q.click(`#market [data-lslot=${id}]`, { force: true }); }
    }
    await q.waitForSelector('#water-talk .we-line');
    assert.match(await q.textContent('#water-talk .we-line'), /固定位置讓我們知道放在哪一格/);
    // 第 55 格：貨箱
    await talkUntil('#market [data-a=box]');
    await q.click('#market [data-a=box]');
    await sort(['potato', 'tomato', 'broccoli', 'mushroom', 'banana', 'orange', 'chicken', 'rice', 'tissue', 'soap']);
    assert.equal(await q.locator('#market .mk-it').count(), 16, '16 樣都上架');
    assert.equal(await q.locator('#market .mk-stage > .mk-lslot, #market .mk-stage > .mk-chip').count(), 0, '總覽不放小標籤（不擠）');
    // 階段五：狐獴小弟放錯牛奶、肥皂；只點一下不算，要移回原本的家
    await talkUntil('#market .mk-it[data-drag]');
    assert.equal(await q.locator('#market .mk-it[data-drag]').count(), 2);
    // 2026-12-08 點商品放大看（放對／放錯，不說答案）；提示鈕讓放錯的閃爍
    await q.click('#market .mk-it[data-it=banana]', { force: true });
    assert.match(await q.textContent('#market .mk-peek.ok'), /香蕉[\s\S]*位置是對的/);
    await q.click('#market [data-a=hint]');
    assert.equal(await q.locator('#market .mk-it.hint').count(), 2, '提示：放錯的 2 樣閃爍');
    await q.click('#market .mk-it[data-drag=milk]');
    assert.match(await q.textContent('#market .mk-peek.no'), /牛奶[\s\S]*不在自己的家/);
    assert.equal(await q.locator('#market .mk-it[data-drag=milk]').count(), 1, '只點一下不算');
    await q.click('#market [data-zone=grain]', { force: true });
    assert.match(await tip(), /牛奶要放冰冰的地方/);
    const m = await q.locator('#market .mk-it[data-drag=milk]').boundingBox(), zc = await q.locator('#market [data-zone=cold]').boundingBox();
    await q.mouse.move(m.x + m.width / 2, m.y + m.height / 2); await q.mouse.down();
    await q.mouse.move(zc.x + zc.width / 2, zc.y + zc.height / 2, { steps: 8 }); await q.mouse.up();
    await q.click('#market .mk-it[data-drag=soap]'); await q.click('#market [data-zone=home]', { force: true });
    assert.equal(await q.locator('#market .mk-it[data-drag]').count(), 0, '兩樣都回家了');
    // 階段六：再找一次；兩次真實數字並排
    await talkUntil('#market .mk-list');
    await q.click('#market [data-zone=veg]', { force: true });
    assert.equal(await q.locator('#market .mk-cu.cu-veg .cu-it').count(), 5, '蔬菜特寫 5 樣');
    assert.equal(await q.locator('#market .mk-cu.cu-veg .mk-chip').count(), 5, '貨箱裡的也自動貼好小標籤');
    await q.click('#market [data-zi=carrot]'); await q.click('#market [data-zi=close]');
    await find(['cold', 'home']);
    await q.waitForSelector('#market .mk-cmp');
    const cmp = await q.textContent('#market .mk-cmp');
    assert.match(cmp, /整理前.*整理後/); assert.match(cmp, /4\s*次.*3\s*次/, '翻貨架次數並排（4 → 3）');
    await q.click('#market [data-a=seen]');
    // 2026-12-08 家長：小板板改成萊莫一格一格畫圖、玩家把字卡拼到對的格子（放錯彈回去＋萊莫提示）
    await talkUntil('#market .mk-tray.words');
    assert.equal(await q.locator('#market .mk-bslot:not(.done)').count(), 3, '3 個空白格');
    await q.click('#market [data-drag=w0]'); await q.click('#market [data-bslot="2"]');
    assert.match(await tip(), /萊莫：這格畫的是貼了圖案的標籤/, '放錯：萊莫提示這格畫的是什麼');
    assert.equal(await q.locator('#market .mk-bslot.done').count(), 0, '放錯彈回去');
    for (const i of [0, 1, 2]) { await q.click(`#market [data-drag=w${i}]`); await q.click(`#market [data-bslot="${i}"]`); }
    // 2026-12-09 家長：拼完字卡後自己裝飾——「我的提醒」畫畫、貼貼紙
    await talkUntil('.bd-wrap');
    assert.match(await q.textContent('.bd-wrap .mk-board'), /東西都有自己的家/, '裝飾畫面有萊莫寫的 3 句話');
    const cvb = await q.locator('.bd-note canvas').boundingBox();
    await q.click('.bd-wrap [data-pen="1"]');
    await q.mouse.move(cvb.x + 40, cvb.y + 60); await q.mouse.down(); await q.mouse.move(cvb.x + 160, cvb.y + 80, { steps: 6 }); await q.mouse.up();
    assert.ok(await q.evaluate(() => { const c = document.querySelector('.bd-note canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; }), '提醒格畫上了');
    await q.click('.bd-tray [data-st="0"]'); await q.click('.bd-tray [data-st="4"]');
    assert.equal(await q.locator('.bd-card [data-placed]').count(), 2, '點一下就貼上');
    await q.click('.bd-card [data-placed="0"]');
    assert.equal(await q.locator('.bd-card [data-placed]').count(), 1, '點貼好的貼紙就拿掉');
    const cb = await q.locator('.bd-card').boundingBox(), sb = await q.locator('.bd-tray [data-st="1"]').boundingBox();
    await q.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await q.mouse.down(); await q.mouse.move(cb.x + cb.width * .84, cb.y + cb.height * .47, { steps: 8 }); await q.mouse.up();
    assert.equal(await q.locator('.bd-card [data-placed="1"]').count(), 1, '拖曳貼到字右邊的空白');
    const sb2 = await q.locator('.bd-tray [data-st="2"]').boundingBox();   // 2026-12-09 家長：貼紙要避開文字和圖畫
    await q.mouse.move(sb2.x + sb2.width / 2, sb2.y + sb2.height / 2); await q.mouse.down(); await q.mouse.move(cb.x + cb.width * .6, cb.y + cb.height * .3, { steps: 8 }); await q.mouse.up();
    assert.match(await q.textContent('.bd-tip'), /這裡有字或圖，不能貼/, '拖到字上：貼不上');
    assert.equal(await q.locator('.bd-card [data-placed="2"]').count(), 0, '壓到字的貼紙沒有貼上');
    const p1 = await q.getAttribute('.bd-card [data-placed="1"]', 'style'), pb = await q.locator('.bd-card [data-placed="1"]').boundingBox();
    await q.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2); await q.mouse.down(); await q.mouse.move(cb.x + cb.width * .6, cb.y + cb.height * .3, { steps: 8 });
    assert.equal(await q.locator('.bd-card [data-placed="1"].bad').count(), 1, '移到字上：貼紙變紅');
    await q.mouse.up();
    assert.equal(await q.getAttribute('.bd-card [data-placed="1"]', 'style'), p1, '放開：回到原來的位置');
    // 第 4 格右邊選角色（試玩：全部角色都能選，土島在前）
    assert.deepEqual((await q.$$eval('.bd-chars [data-ch]', (b) => b.map((x) => x.getAttribute('data-ch')))).slice(0, 5), ['lemo', 'lemo2', 'nini', 'axiang', 'xiaoli'], '土島角色在前');
    assert.ok(await q.$('.bd-char.empty'), '還沒選角色：顯示空格');
    await q.click('.bd-chars [data-ch=beluga]');
    assert.ok(await q.$('.bd-chars [data-ch=beluga].on'), '選了小白鯨');
    assert.match(await q.getAttribute('.bd-char img', 'src'), /beluga\.webp|^data:image\/png/, '格子裡是小白鯨（裁掉透明邊後會換成 data: 網址，看載入快慢）');
    await q.click('.bd-wrap [data-done]');
    await q.waitForSelector('#market [data-a=ok]');
    assert.match(await q.textContent('#market .mk-boardwrap'), /萊莫的小板板[\s\S]*東西都有自己的家/);
    assert.match(await q.getAttribute('#market .mk-board img', 'src'), /lemo_board_long\.webp/, '小板板正式圖（2026-12-09 加長版）');
    await q.click('#market [data-a=ok]');
    await q.waitForSelector('#market-menu:not([hidden])');
    await q.click('#market-menu [data-part=exit]');
    await q.waitForFunction(() => !document.getElementById('market-menu'));
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '試玩不寫存檔');
    await c.close();
    console.log('✔ 土島萊莫的超市試玩：陸龜奶奶開場、找東西（點錯提示、真實次數）、拖曳／點選分類（放錯提示）、區域標籤＋小標籤、16 樣亂放、貨箱 10 樣、萊莫逐區介紹＋放錯時對的區亮黃框、狐獴放錯（點商品放大看、提示鈕、只點不算、拖回家）、再找一次並排、萊莫的小板板、不寫存檔');
  }
  // ---------- 2026-12-08 土島第 3 批：第 65 格萊莫的購物清單（試玩 #market-test 與主線）：選怎麼辦（選錯回到選項）→ 自己做清單（比對不給答案）→ 照清單採買（數量對才能勾、數量改了勾勾取消）→ 分心事件照實際進度 → 結帳前檢查（多拿的要放回）→ 小板板（二）；主線中途離開接著做 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, story: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const tip = () => q.textContent('#market [data-a=tip]');
    const talkUntil = async (sel) => { for (let i = 0; i < 200 && !(await q.$(sel)); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); } assert.ok(await q.$(sel), '等到 ' + sel); };
    const talkDone = async () => { for (let i = 0; i < 200 && await q.$('#water-talk'); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); } assert.ok(!(await q.$('#water-talk')), '對話講完'); };
    const board3 = async (st, ch) => { for (const i of [0, 1, 2]) { await q.click(`#market [data-drag=w${i}]`); await q.click(`#market [data-bslot="${i}"]`); } await talkUntil('.bd-wrap'); for (const k of st || []) await q.click(`.bd-tray [data-st="${k}"]`); if (ch) await ch(); await q.click('.bd-wrap [data-done]'); await q.waitForSelector('#market [data-a=ok]'); };   // 小板板拼字卡：3 張都貼對 → 裝飾（st＝要點的貼紙）
    const ZONE = { carrot: 'veg', potato: 'veg', tomato: 'veg', egg: 'cold', milk: 'cold', apple: 'fruit' };
    const buy = async (id, n) => { await q.click(`#market [data-zone=${ZONE[id]}]`, { force: true }); await q.waitForSelector('#market .mk-cu'); for (let i = 0; i < n; i++) await q.click(`#market [data-zi=${id}]`); await q.click('#market [data-zi=close]'); };
    const writeList = async () => { for (const [id, n] of [['carrot', 2], ['potato', 3], ['tomato', 2], ['egg', 4], ['milk', 1]]) { await q.click(`#market [data-mk=pick][data-id=${id}]`); for (let i = 1; i < n; i++) await q.click(`#market [data-mk=plus][data-id=${id}]`); } };
    // 2026-12-09 第 65 格結尾：陸龜奶奶用說的（再說一次）→ 拿進奶奶的籃子（拿錯只提示）→ 結帳：嗶條碼（拖條碼槍或點槍再點條碼，沒對準提示）→ 計算機加總 → 收 20 元 → 計算機算找零 → 抽屜找 5 元
    const take = async (z, id, n) => { await q.click(`#market [data-zone=${z}]`, { force: true }); await q.waitForSelector('#market .mk-cu'); for (let i = 0; i < n; i++) await q.click(`#market [data-zi=${id}]`); await q.click('#market [data-zi=close]'); };
    const grannyCo = async (full) => {
      await talkUntil('#market .mk-shop [data-a=again]');
      assert.match(await q.textContent('#market .mk-bk'), /陸龜奶奶的籃子還是空的/, '奶奶用說的，沒有清單');
      if (full) {
        await q.click('#market [data-a=again]');
        await q.waitForFunction(() => /再說一次：我要買一條吐司、兩顆蘋果、一塊肥皂/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
        await talkDone();
        await take('fruit', 'apple', 1); await take('cold', 'milk', 1);
        await q.click('#market [data-a=done]'); assert.match(await tip(), /牛奶.*有說要買嗎/, '多拿的只提示');
        await q.click('#market [data-gb=milk]');
        await q.click('#market [data-a=done]'); assert.match(await tip(), /蘋果.*要幾顆/, '數量不對只提示');
        await take('fruit', 'apple', 1);
        await q.click('#market [data-a=done]'); assert.match(await tip(), /還少一樣/, '少拿只提示');
      } else await take('fruit', 'apple', 2);
      await take('grain', 'toast', 1); await take('home', 'soap', 1);
      await q.click('#market [data-a=done]');
      await talkUntil('#market [data-co=bar]');
      assert.equal(await q.locator('#market .co-wait').count(), 4, '4 件在櫃台上排隊');
      for (let k = 0; k < 4; k++) {
        await q.waitForSelector('#market .co-item.in [data-co=bar]');
        if (full && k === 0) {
          await q.click('#market [data-co=item]', { position: { x: 6, y: 6 } });
          assert.match(await tip(), /找找看條碼/, '沒點到條碼：提示');
          const gb = await q.locator('#market [data-co=gun]').boundingBox(), bb = await q.locator('#market [data-co=bar]').boundingBox();
          await q.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2); await q.mouse.down();
          await q.mouse.move(gb.x + gb.width / 2 + 20, gb.y + gb.height + 30, { steps: 4 }); await q.mouse.up();
          assert.match(await tip(), /找找看條碼/, '拖去別的地方：提示、條碼槍回原位');
          await q.waitForTimeout(400);
          const g2 = await q.locator('#market [data-co=gun]').boundingBox();
          await q.mouse.move(g2.x + g2.width / 2, g2.y + g2.height / 2); await q.mouse.down();
          await q.mouse.move(bb.x + bb.width / 2 + g2.width * 0.55, bb.y + bb.height / 2 + g2.height * 0.34, { steps: 10 }); await q.mouse.up();
          assert.match(await tip(), /嗶！吐司 15 元/, '拖條碼槍對準條碼：嗶');
        } else { await q.click('#market [data-co=gun]'); await q.click('#market [data-co=bar]'); }
        assert.match(await q.textContent('#market [data-co=scr]'), /\d 元/, '收銀機顯示品名和價錢');
        await q.waitForTimeout(1300);
      }
      await talkUntil('#market .cc-keys');
      assert.match(await q.textContent('#market .co-rcpt'), /吐司15 元蘋果9 元蘋果9 元肥皂12 元/);   // 2026-12-20 價格 ×3
      if (full) { await q.click('#market [data-k="7"]'); assert.match(await tip(), /不是這個鍵.*「1」/, '計算機：按錯只提示'); }
      for (const k of ['1', '5', '+', '9', '+', '9', '+', '1', '2', '=']) await q.click(`#market [data-k="${k}"]`);
      assert.match(await q.textContent('#market [data-cc=scr]'), /15＋9＋9＋12＝45/);
      await talkUntil('#market .co-q');
      assert.equal(await q.locator('#market .co-pay .co-coin.c50').count(), 1, '奶奶給一個 50 元');
      for (const k of ['5', '0', '−', '4', '5', '=']) await q.click(`#market [data-k="${k}"]`);
      assert.match(await q.textContent('#market [data-cc=scr]'), /50－45＝5/);
      await talkUntil('#market .co-drawer');
      if (full) {
        await q.click('#market [data-coin="1"]'); await q.click('#market [data-coin="1"]'); await q.click('#market [data-a=give]');
        assert.match(await tip(), /2 元，還不夠/);
        await q.click('#market [data-coin="10"]'); await q.click('#market [data-a=give]');
        assert.match(await tip(), /12 元，太多了/);
        for (let i = 0; i < 3; i++) await q.click('#market .co-tray [data-back="0"]');
      }
      await q.click('#market [data-coin="5"]'); await q.click('#market [data-a=give]');
      await q.waitForFunction(() => /找我 5 元，剛剛好/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
    };
    // 試玩：不寫存檔
    const before = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#market-test');
    await q.click('#market-menu [data-part="65"]');
    await q.waitForSelector('#water-talk .we-line');
    assert.match(await q.textContent('#water-talk .we-line'), /小莉打來的/);
    for (let i = 0; i < 20 && !(await q.$('#water-talk [data-talk="2"]')); i++) { await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    assert.equal(await q.locator('#water-talk [data-talk]').count(), 3, '三個選項');
    await q.click('#water-talk [data-talk="0"]');   // 隨便猜一猜：不扣分，回到選項
    await q.waitForFunction(() => /猜錯的話/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
    await q.click('#water-talk [data-talk]');
    await q.waitForSelector('#water-talk [data-talk="2"]');
    await q.click('#water-talk [data-talk="2"]');
    await talkUntil('#market .mk-make');
    assert.equal(await q.locator('#market .mk-make .row').count(), 0, '清單由孩子自己做，不給做好的清單');
    assert.equal(await q.locator('#market [data-mk=pick]').count(), 8, '8 樣食材裡挑');
    await q.click('#market [data-a=again]');   // 再問一次小莉
    await q.waitForFunction(() => /再說一次.*四顆雞蛋/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
    await talkDone();
    await q.click('#market [data-mk=pick][data-id=apple]');
    await q.click('#market [data-a=done]');
    assert.match(await tip(), /蘋果.*小莉有說要買嗎/, '寫錯只提示，不給答案');
    await q.click('#market [data-mk=del][data-id=apple]');
    await writeList();
    await q.click('#market [data-mk=minus][data-id=egg]');
    await q.click('#market [data-a=done]');
    assert.match(await tip(), /雞蛋.*數量/);
    await q.click('#market [data-mk=plus][data-id=egg]');
    await q.click('#market [data-a=done]');
    await talkUntil('#market .mk-rows');
    assert.equal(await q.locator('#market .mk-rows .r').count(), 5);
    await buy('carrot', 3);
    await q.click('#market [data-ck=carrot]');
    assert.match(await tip(), /拿太多了/, '數量不對不能勾');
    await q.click('#market [data-back=carrot]');
    await q.click('#market [data-ck=carrot]');
    assert.equal(await q.textContent('#market [data-ck=carrot]'), '✔');
    await buy('carrot', 1);
    assert.match(await tip(), /勾勾先拿掉/, '數量改了，勾勾自動取消');
    assert.equal(await q.textContent('#market [data-ck=carrot]'), '☐');
    await q.click('#market [data-back=carrot]'); await q.click('#market [data-ck=carrot]');
    await buy('apple', 1);   // 多拿一樣清單沒有的
    await buy('milk', 1); await q.click('#market [data-ck=milk]');
    // 第 2 樣打勾 → 分心事件：照實際進度說
    await q.waitForFunction(() => /衛生紙放在哪裡/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
    assert.match(await q.getAttribute('#water-talk img', 'src'), /guest_tortoise_ask\.webp/, '陸龜奶奶問衛生紙');
    for (let i = 0; i < 20 && !/打勾的是/.test(await q.textContent('#water-talk .we-line')); i++) { await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    assert.equal(await q.textContent('#water-talk .we-line'), '打勾的是紅蘿蔔、牛奶，還差馬鈴薯、番茄、雞蛋！', '照實際採買進度');
    await talkDone();
    // 2026-12-09 拿到的商品飛進購物籃；拿夠了架上變淡，放回去就恢復
    await q.click('#market [data-zone=veg]', { force: true }); await q.waitForSelector('#market .mk-cu');
    for (let i = 0; i < 3; i++) { assert.equal(await q.locator('#market [data-zi=potato].enough').count(), 0, '還沒拿夠不變淡'); await q.click('#market [data-zi=potato]'); }
    assert.ok(await q.$('#market .mk-fly'), '商品飛進購物籃');
    assert.equal(await q.locator('#market [data-zi=potato].enough').count(), 1, '拿夠 3 顆：架上變淡');
    await q.click('#market [data-back=potato]');
    assert.equal(await q.locator('#market [data-zi=potato].enough').count(), 0, '放回 1 顆：恢復');
    await q.click('#market [data-zi=potato]'); await q.click('#market [data-zi=close]'); await q.click('#market [data-ck=potato]');
    await buy('tomato', 2); await q.click('#market [data-ck=tomato]');
    await buy('egg', 4); await q.click('#market [data-ck=egg]');
    await q.waitForFunction(() => /清單上的都打勾了/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
    await talkDone();
    for (const id of ['carrot', 'potato', 'tomato', 'egg', 'milk']) await q.click(`#market [data-ck=${id}]`);
    assert.match(await tip(), /蘋果.*清單上沒有/, '結帳前檢查：多拿的要放回');
    assert.ok(await q.$('#market [data-back=apple].x'), '多拿的標出來');
    await q.click('#market [data-back=apple]');
    // 2026-12-19 家長：第 65 格拆開（陸龜奶奶移到第 59 格）：清單＋採買做完直接拿小板板（二）
    // 2026-12-09 小板板（二）新圖 lemo_board2：也改成拼字卡
    await talkUntil('#market .mk-tray.words');
    assert.match(await q.getAttribute('#market .mk-board img', 'src'), /lemo_board2_long\.webp/, '小板板（二）新圖（加長版）');
    await q.click('#market [data-drag=w2]'); await q.click('#market [data-bslot="0"]');
    assert.match(await tip(), /萊莫：這格畫的是想到要先寫一張清單/, '放錯：萊莫提示第二塊的格子');
    await board3();
    assert.match(await q.textContent('#market .mk-boardwrap'), /萊莫的小板板（二）[\s\S]*記錄已經完成的進度/);
    await q.click('#market [data-a=ok]');
    await q.waitForFunction(() => /把食材送去給小莉/.test(document.querySelector('#water-talk .we-line')?.textContent || ''), null, { timeout: 5000 });
    await talkDone();
    await q.waitForSelector('#market-menu:not([hidden])');
    // 第 59 格：陸龜奶奶買東西＋結帳，結尾叫孩子去第 65 格
    await q.click('#market-menu [data-part="65b"]');
    await grannyCo(true);
    for (let i = 0; i < 40 && !/走到第 65 格/.test((await q.textContent('#water-talk .we-line').catch(() => '')) || ''); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(80); }
    assert.match(await q.textContent('#water-talk .we-line'), /走到第 65 格/, '試玩：萊莫叫孩子去第 65 格');
    await talkDone();
    await q.waitForSelector('#market-menu:not([hidden])');
    await q.click('#market-menu [data-part=exit]');
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '試玩不寫存檔');
    // 主線（2026-12-19 家長拆開）：第 59 格陸龜奶奶走到就停 ⭐3；第 65 格走到就停，中途離開存進度、下次接著做，完成 ⭐3＋小板板（二）；都沒有天數卡片、不算劇情日
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小單' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
      ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55'].forEach((k) => { p.story[k] = s.today(); }); p.earth = { intro: true, base: true, seen: {}, market: {} };
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      p.bag.d6 = 10; p.bag.shield = 0; s.setPlayerTile(a.id, 56); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { pos: p.pos, day1: !!p.story.list65, done: !!p.story.market65, list: p.earth.list, b2: p.bag.lemoBoard2 || 0, stars: s.getStarBalance(cid), rest: s.fireRestToday(cid) }; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal((await st()).list, null, '舊存檔補上清單進度');
    assert.equal(await q.locator('.story-guide[data-story="market65"]').count(), 1, '萊莫站在第 59 格旁邊的草地');
    const six = () => q.evaluate(() => { const seq = [5.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await six(); await q.click('.dice-btn.d6');
    await q.waitForSelector('#market [data-a=exit]', { timeout: 15000 });
    assert.equal(await q.$('#earth-day'), null, '沒有天數卡片');
    assert.equal((await st()).pos, 59, '第 59 格走到就停');
    const s0 = await st();
    await grannyCo(false);
    for (let i = 0; i < 40 && !/走到第 65 格/.test((await q.textContent('#water-talk .we-line').catch(() => '')) || ''); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(80); }
    assert.match(await q.textContent('#water-talk .we-line'), /走到第 65 格/, '萊莫叫孩子去第 65 格');
    await talkDone();
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.market65, kid, { timeout: 10000 });
    await q.waitForFunction(() => !document.getElementById('market'));
    const sg = await st();
    assert.deepEqual([sg.done, sg.day1, sg.stars - s0.stars, sg.b2, sg.rest], [true, false, 3, 0, false], '陸龜奶奶 ⭐3、不算劇情日、還沒有小板板（二）');
    await six(); await q.click('.dice-btn.d6');
    await q.waitForSelector('#market [data-a=exit]', { timeout: 15000 });
    assert.equal((await st()).pos, 65, '第 65 格走到就停');
    await talkUntil('#market .mk-make');
    await writeList(); await q.click('#market [data-a=done]');
    await talkDone();
    await buy('egg', 2);
    await q.click('#market [data-a=exit]');
    await q.waitForFunction(() => !document.getElementById('market'));
    let s1 = await st();
    assert.deepEqual([s1.day1, s1.list.phase, s1.list.list.length, s1.list.basket], [false, 'shop', 5, { egg: 2 }], '中途離開不算完成、進度存起來');
    await q.click('.dice-btn.d6');   // 停在還沒完成的關卡：點骰子先開任務
    await q.waitForSelector('#market [data-a=exit]', { timeout: 15000 });
    await q.waitForFunction(() => /購物清單還在/.test(document.querySelector('#water-talk .we-line')?.textContent || ''), null, { timeout: 5000 });
    await talkDone();
    assert.match(await q.textContent('#market .mk-rows'), /2／4/, '接著做：購物籃還在');
    await buy('egg', 2); await q.click('#market [data-ck=egg]');
    await buy('milk', 1); await q.click('#market [data-ck=milk]');
    await talkDone();
    for (const [id, n] of [['carrot', 2], ['potato', 3], ['tomato', 2]]) { await buy(id, n); await q.click(`#market [data-ck=${id}]`); }
    await talkDone();
    const s2 = await st();
    for (const id of ['carrot', 'potato', 'tomato', 'egg', 'milk']) await q.click(`#market [data-ck=${id}]`);
    await talkUntil('#market .mk-tray.words');
    await board3([2, 6], async () => {
      const ids = await q.$$eval('.bd-chars [data-ch]', (b) => b.map((x) => x.getAttribute('data-ch')).filter(Boolean));
      assert.deepEqual(ids, ['lemo', 'lemo2', 'nini', 'axiang'], '主線：只有遇過的角色（還沒到第 65 格完成，沒有小莉）');
      await q.click('.bd-chars [data-ch=lemo2]');
    });
    await q.click('#market [data-a=ok]');
    await q.waitForFunction(() => /把食材送去給小莉/.test(document.querySelector('#water-talk .we-line')?.textContent || ''), null, { timeout: 5000 });
    await talkDone();
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.list65, kid, { timeout: 10000 });
    assert.equal(await q.$('#earth-day'), null, '沒有完成卡片');
    assert.deepEqual(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).boardArt[2].s.map((a) => a[0]), kid), [2, 6], '主線存下孩子貼的貼紙');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).boardArt[2].c, kid), 'lemo2', '主線存下選的角色');
    const s3 = await st();
    assert.deepEqual([s3.pos, s3.stars - s2.stars, s3.list, s3.b2, s3.rest], [65, 3, null, 1, false], '⭐3、清掉進度、小板板（二）、不算劇情日');
    await q.waitForSelector('[data-kind=lemoBoard2]');
    await q.waitForFunction(() => /^data:image\/png/.test(document.querySelector('[data-kind=lemoBoard2] img')?.src || ''), null, { timeout: 10000 });   // 2026-12-09 背包圖示＝孩子設計完的那塊
    await q.click('[data-kind=lemoBoard2]');
    await q.waitForFunction(() => /最後再檢查一次/.test(document.body.innerText));
    // 背包：看自己做的那塊（合成圖）、可以下載、可以再裝飾
    await q.waitForFunction(() => /^data:image\/png/.test(document.querySelector('.bd-view .bd-pic')?.src || ''));
    const dl = q.waitForEvent('download');
    await q.click('.bd-view [data-bd=dl]');
    assert.match((await dl).suggestedFilename(), /^lemo-board-2\.png$/, '下載小板板圖片');
    await q.click('.bd-view [data-bd=deco]');
    assert.equal(await q.locator('.bd-wrap:not(.bd-view) .bd-card [data-placed]').count(), 2, '再裝飾：之前貼的貼紙還在');
    await q.click('.bd-wrap:not(.bd-view) .bd-card [data-placed="2"]');
    await q.click('.bd-wrap:not(.bd-view) [data-done]');
    assert.deepEqual(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).boardArt[2].s.map((a) => a[0]), kid), [6], '再裝飾後存檔');
    await q.click('.bd-view [data-bd=ok]');
    assert.equal(await q.locator('.bd-wrap').count(), 0, '關掉');
    await c.close();
    console.log('✔ 土島第 3 批：第 65 格萊莫的購物清單（試玩＋主線）：選錯回到選項、自己做清單（比對只提示）、數量對才能勾、數量改了勾勾取消、分心事件照實際進度、結帳前檢查多拿的要放回、陸龜奶奶買東西（再說一次、拿錯提示）與結帳（拖條碼槍嗶條碼、計算機加總和找零、抽屜找錢）、小板板（二）拼字卡（新圖、放錯提示）；2026-12-19 拆開：第 59 格陸龜奶奶 ⭐3、第 65 格中途離開存進度、接著做 ⭐3＋小板板（二）、不算劇情日、背包看得到');
  }
  // ---------- 2026-12-19 土島小遊戲：完成飛行學院後小遊戲格是飛行學院（不再有抓住星星）；離開留著、王者 3 環＋空中寶箱、打不開改抓住星星 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, earthGame: 'flight' });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小飛' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
      ['earthBase', 'flight1', 'flight2', 'flight3'].forEach((k) => { p.story[k] = s.today(); }); p.earth = { intro: true, base: true, seen: {}, market: {} };
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      p.story.lemoMeet = s.today(); p.bag.d6 = 10; p.bag.shield = 0; s.setPlayerTile(a.id, 47); s.save(); return a.id; });
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    // 第 47 格擲 1 → 第 48 格（小遊戲格）
    await q.evaluate(() => { window.__cgpFlightFake = { outcome: 'exited' }; const seq = [0.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.1); });
    await q.click('.dice-btn.d6');
    await q.waitForFunction(() => /飛行學院留著/.test(document.getElementById('toast').textContent), null, { timeout: 15000 });   // 停在小遊戲格直接打開飛行學院；離開＝留著
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid).game, kid), 'flight', '完成飛行學院後：小遊戲格是飛行學院');
    await q.reload(); await q.waitForSelector('[data-action=play-minigame]');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid).game, kid), 'flight', '離開：留著等一下再玩');
    const fs0 = await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [window.__cgpStore.getStarBalance(cid), p.bag.giftMysteryChest]; }, kid);
    await q.evaluate(() => { window.__cgpFlightFake = { outcome: 'completed', mode: 'king', passed: 3, chest: 1, chestKind: 'mystery' }; });
    await q.click('[data-action=play-minigame]');
    await q.waitForFunction(() => /飛行學院（王者）：穿過 3 個金環，得到 ⭐8 能量星星、神祕寶箱 ×1/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    const fs1 = await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [window.__cgpStore.getStarBalance(cid), p.bag.giftMysteryChest]; }, kid);
    assert.deepEqual([fs1[0] - fs0[0], fs1[1] - fs0[1]], [8, 1], '王者 3 環 ⭐8＋神祕寶箱');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid), kid), null, '今天的小遊戲用掉了');
    // 打不開（手機不支援 3D）：今天改玩抓住星星
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames = s.data.adventure.minigames.filter((m) => m.childId !== cid);
      s.data.adventure.minigames.push({ id: 'mgfl', childId: cid, date: s.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'flight' }); s.save(); window.__cgpFlightFake = { outcome: 'error' }; }, kid);
    await q.reload(); await q.waitForSelector('[data-action=play-minigame]');
    await q.evaluate(() => { window.__cgpFlightFake = { outcome: 'error' }; });
    await q.click('[data-action=play-minigame]');
    await q.waitForSelector('#mg', { timeout: 5000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid).game, kid), undefined, '改成抓住星星');
    await c.close();
    console.log('✔ 土島小遊戲：完成飛行學院後小遊戲格是飛行學院（沒有抓住星星）、離開留著、王者 3 環 ⭐8＋神祕寶箱、打不開改抓住星星');
  }
  // ---------- 2026-12-19 土島小遊戲「萊莫的快手補貨」：試玩一般挑戰 3 關 × 3 位（拿錯只提示、彈回去）、王者挑戰限時（拿對幾樣）；主線第 65 格完成後小遊戲格可能是快手補貨（選一般／王者／等一下再玩） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, earthGame: 'market' });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; window.__cgpQuickSec = 12; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    /** 自動玩快手補貨：until＝停下的條件；wrong＝第一次先拿一樣錯的 */
    const qkAuto = async (until, o = {}) => {
      let wrongDone = !o.wrong, n = 0;
      for (let k = 0; k < 900 && !(await until()); k++) {
        if (await q.$('#water-talk [data-talk]')) { await q.click('#water-talk [data-talk]:last-child', { timeout: 1500 }).catch(() => {}); await q.waitForTimeout(60); continue; }
        const row = await q.$('[data-testid=qk-order] b[data-want]:not(.ok)');
        if (!row) { await q.waitForTimeout(80); continue; }
        const id = await row.getAttribute('data-want'), zone = await row.getAttribute('data-zone');
        if (!(await q.$('#market .mk-cu'))) { await q.click(`#market [data-zone=${zone}]`, { force: true, timeout: 1500 }).catch(() => {}); await q.waitForTimeout(60); continue; }
        if (!wrongDone) {
          const other = await q.$$eval('#market .mk-cu [data-zi]', (bs, want) => bs.map((b) => b.getAttribute('data-zi')).filter((x) => x !== 'close' && !want.includes(x)), await q.$$eval('[data-testid=qk-order] b[data-want]', (bs) => bs.map((b) => b.getAttribute('data-want'))));
          if (other.length) {
            await q.click(`#market [data-zi=${other[0]}]`);
            assert.match(await q.textContent('#market [data-a=tip]'), /沒有要買喔/, '拿錯：只提示');
            assert.equal(await q.locator('#market .qk-got').count(), 0, '拿錯的彈回去，沒有放進籃子');
            wrongDone = true; continue;
          }
        }
        if (await q.$(`#market .mk-cu [data-zi=${id}]`)) { await q.click(`#market .mk-cu [data-zi=${id}]`, { timeout: 1500 }).catch(() => {}); n++; }
        else await q.click('#market [data-zi=close]', { timeout: 1500 }).catch(() => {});
        await q.waitForTimeout(40);
      }
      return n;
    };
    await q.goto(url + '#market-test');
    await q.click('[data-testid=mk-quick-challenge]');
    let maxLv = 0;
    await qkAuto(async () => { const t = (await q.textContent('#market [data-a=step]').catch(() => '')) || ''; const m = t.match(/第 (\d) 關/); if (m) maxLv = Math.max(maxLv, +m[1]); return !!(await q.$('#market-menu:not([hidden])')); }, { wrong: true });
    assert.equal(maxLv, 3, '一般挑戰：3 關');
    await q.waitForFunction(() => /快手補貨：過了 3 關/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    await q.click('[data-testid=mk-quick-king]');
    const kt0 = Date.now();
    await qkAuto(async () => !!(await q.$('#market-menu:not([hidden])')));
    assert.ok(Date.now() - kt0 < 40000, '王者挑戰：時間到就結束');
    await q.waitForFunction(() => /王者挑戰|快手補貨：拿對 \d+ 樣，小遊戲會得到 ⭐\d/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    assert.match(await q.textContent('#toast'), /快手補貨：拿對 \d+ 樣/);
    await q.click('#market-menu [data-part=exit]');
    // 主線：小遊戲格是快手補貨 → 選擇畫面（等一下再玩留著）→ 一般挑戰 3 關 ⭐6＋一般寶箱
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小快' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
      ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'market65', 'list65'].forEach((k) => { p.story[k] = s.today(); }); p.earth = { intro: true, base: true, seen: {}, market: {} };
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      s.data.adventure.minigames.push({ id: 'mgqk', childId: a.id, date: s.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'market' });
      s.setPlayerTile(a.id, 74); s.save(); return a.id; });
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('[data-action=play-minigame]');
    await q.click('[data-action=play-minigame]');
    await q.waitForSelector('[data-testid=earth-choose]');
    assert.match(await q.textContent('[data-testid=earth-choose]'), /萊莫的快手補貨[\s\S]*一般挑戰版[\s\S]*王者挑戰版[\s\S]*2 分鐘/);
    await q.click('[data-testid=earth-mode-later]');
    await q.waitForFunction(() => /萊莫的快手補貨留著/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    const qs0 = await q.evaluate((cid) => [window.__cgpStore.getStarBalance(cid), window.__cgpStore.getPlayer(cid).bag.chest], kid);
    await q.click('[data-action=play-minigame]');
    await q.click('[data-testid=earth-mode-challenge]');
    await qkAuto(async () => !(await q.$('#market')));
    await q.waitForFunction(() => /萊莫的快手補貨：過了 3 關，得到 ⭐6 能量星星、一般寶箱 ×1/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    const qs1 = await q.evaluate((cid) => [window.__cgpStore.getStarBalance(cid), window.__cgpStore.getPlayer(cid).bag.chest], kid);
    assert.deepEqual([qs1[0] - qs0[0], qs1[1] - qs0[1]], [6, 1]);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid), kid), null, '今天的小遊戲用掉了');
    await c.close();
    console.log('✔ 土島小遊戲・萊莫的快手補貨：試玩一般挑戰 3 關（拿錯只提示、彈回去）、王者挑戰時間到結束算拿對幾樣；主線選擇畫面（等一下再玩留著）、一般挑戰 ⭐6＋一般寶箱');
  }
  // ---------- 2026-12-19 土島小遊戲「小莉的忙碌午餐」：試玩一般挑戰 3 關（2／3／4 位客人、送錯只提示、第 3 關收碗擦桌子）、王者挑戰限時（送對幾樣）；主線第 95 格試營運完成後小遊戲格可能是忙碌午餐 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, earthGame: 'resto' });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; window.__cgpQuickSec = 12; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    const ltip = () => q.textContent('#resto [data-a=tip]');
    /** 自動玩忙碌午餐：看點餐卡送餐；收碗、擦桌子也做；wrong＝第一次先送一樣沒點的 */
    const lunchAuto = async (until, o = {}) => {
      let wrongDone = !o.wrong, n = 0;
      for (let k = 0; k < 1500 && !(await until()); k++) {
        if (await q.$('#water-talk [data-talk]')) { await q.click('#water-talk [data-talk]:last-child', { timeout: 1500 }).catch(() => {}); await q.waitForTimeout(60); continue; }
        if (await q.$('#resto [data-t=sink]')) {
          const d = await q.$('#resto [data-drag^=bowl], #resto [data-drag^=spoon]');
          if (d) { await q.click(`#resto [data-drag="${await d.getAttribute('data-drag')}"]`, { force: true, timeout: 1500 }).catch(() => {}); await q.click('#resto [data-t=sink]', { force: true, timeout: 1500 }).catch(() => {}); }
          else await q.waitForTimeout(60);
          continue;
        }
        if (await q.$('#resto [data-drag=rag]')) {
          await q.click('#resto [data-drag=rag]');
          for (const s of [0, 1]) {
            if (!(await q.$(`#resto [data-stain="${s}"]`))) continue;
            const b = await q.locator(`#resto [data-stain="${s}"]`).boundingBox(), y = b.y + b.height / 2;
            await q.mouse.move(b.x + b.width / 2, y); await q.mouse.down();
            for (let i = 0; i < 4 && await q.$(`#resto [data-stain="${s}"]`); i++) { await q.mouse.move(b.x, y, { steps: 4 }); await q.mouse.move(b.x + b.width, y, { steps: 4 }); }
            await q.mouse.up();
          }
          continue;
        }
        const row = await q.$('#resto [data-testid=lunch-orders] .rs-ord:not(.done) b[data-want]:not(.ok)');
        if (!row || !(await q.$('#resto [data-guest]'))) { await q.waitForTimeout(80); continue; }
        const id = await row.getAttribute('data-want'), sd = await row.evaluate((b) => b.closest('[data-lside]').getAttribute('data-lside'));
        if (!wrongDone) {
          const has = await q.$$eval(`#resto [data-lside=${sd}] b[data-want]`, (bs) => bs.map((b) => b.getAttribute('data-want')));
          const other = ['soup', 'spoon', 'napkin'].find((x) => !has.includes(x));
          if (other) {
            await q.click(`#resto [data-drag=${other}]`); await q.click(`#resto [data-guest=${sd}]`, { force: true });
            assert.match(await ltip(), /沒有點喔/, '送錯：只提示');
            wrongDone = true; continue;
          }
        }
        await q.click(`#resto [data-drag=${id}]`, { timeout: 1500 }).catch(() => {}); await q.click(`#resto [data-guest=${sd}]`, { force: true, timeout: 1500 }).catch(() => {}); n++;
        await q.waitForTimeout(40);
      }
      return n;
    };
    await q.goto(url + '#resto-test');
    await q.click('[data-testid=rs-lunch-challenge]');
    let maxLv = 0, sawClean = false;
    await lunchAuto(async () => { const t = (await q.textContent('#resto [data-a=step]').catch(() => '')) || ''; const m = t.match(/第 (\d) 關/); if (m) maxLv = Math.max(maxLv, +m[1]); if (/收拾/.test(t)) sawClean = true; return !!(await q.$('#resto-menu:not([hidden])')); }, { wrong: true });
    assert.equal(maxLv, 3, '一般挑戰：3 關'); assert.ok(sawClean, '第 3 關要收拾');
    await q.waitForFunction(() => /忙碌午餐：過了 3 關/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    await q.click('[data-testid=rs-lunch-king]');
    const kt0 = Date.now();
    await lunchAuto(async () => !!(await q.$('#resto-menu:not([hidden])')));
    assert.ok(Date.now() - kt0 < 40000, '王者挑戰：時間到就結束');
    await q.waitForFunction(() => /忙碌午餐：送對 \d+ 樣，小遊戲會得到 ⭐\d/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    await q.click('#resto-menu [data-go=exit]');
    // 主線：小遊戲格是忙碌午餐 → 選擇畫面 → 王者挑戰（12 秒）結算
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小午' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
      ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'market65', 'list65', 'cookPrep', 'cookClass', 'resto1', 'resto2', 'resto3'].forEach((k) => { p.story[k] = s.today(); }); p.earth = Object.assign(p.earth || {}, { intro: true, base: true, seen: {}, market: {} });
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      s.data.adventure.minigames.push({ id: 'mglu', childId: a.id, date: s.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'resto' });
      s.setPlayerTile(a.id, 96); s.save(); return a.id; });
    assert.deepEqual(await q.evaluate((cid) => window.__cgpStore.earthGames(cid), kid), ['flight', 'market', 'resto'], '試營運完成：3 種土島小遊戲都開放');
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('[data-action=play-minigame]');
    await q.click('[data-action=play-minigame]');
    await q.waitForSelector('[data-testid=earth-choose]');
    assert.match(await q.textContent('[data-testid=earth-choose]'), /小莉的忙碌午餐[\s\S]*一般挑戰版[\s\S]*王者挑戰版[\s\S]*送對/);
    const ls0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    await q.click('[data-testid=earth-mode-king]');
    await lunchAuto(async () => !(await q.$('#resto')));
    await q.waitForFunction(() => /小莉的忙碌午餐（王者）：送對 \d+ 樣，得到 ⭐\d/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    const got = +(await q.textContent('#toast')).match(/送對 (\d+) 樣/)[1], ls1 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    assert.equal(ls1 - ls0, got >= 12 ? 8 : got >= 8 ? 5 : got >= 4 ? 3 : 1, '王者照送對幾樣給星');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid), kid), null, '今天的小遊戲用掉了');
    await c.close();
    console.log('✔ 土島小遊戲・小莉的忙碌午餐：試玩一般挑戰 3 關（送錯只提示、第 3 關收碗擦桌子）、王者挑戰時間到結束算送對幾樣；主線試營運完成後 3 種土島小遊戲都開放、王者照送對幾樣給星');
  }
  // ---------- 2026-12-10 超市小店員（試玩 #market-test 與主線）：前 4 位客人固定內容——陸龜奶奶用說的、土撥鼠爸爸拿了蘋果才改成香蕉（清單劃掉）、犰狳阿姨籃子有數量錯／多拿／少拿、狐獴小弟 10 元超過要放回一樣；主線第 65 格完成後在土島地圖道具列，每天第 1 次 ⭐5 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, story: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const tip = () => q.textContent('#market [data-a=tip]');
    const line = () => q.textContent('#water-talk .we-line').catch(() => '');
    const talkUntil = async (sel) => { for (let i = 0; i < 300 && !(await q.$(sel)); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); } assert.ok(await q.$(sel), '等到 ' + sel); };
    const Z = { apple: 'fruit', banana: 'fruit', orange: 'fruit', milk: 'cold', egg: 'cold', tissue: 'home', soap: 'home', carrot: 'veg', rice: 'grain', toast: 'grain' };
    const take = async (id, n, keep) => { await q.click(`#market [data-zone=${Z[id]}]`, { force: true }); await q.waitForSelector('#market .mk-cu'); for (let i = 0; i < n; i++) await q.click(`#market [data-zi=${id}]`); if (!keep) await q.click('#market [data-zi=close]'); };
    const keys = async (ks) => { for (const k of ks) await q.click(`#market [data-k="${k}"]`); };
    const pay = async (sum, sub, coins, drop) => {   // 結帳：點槍再點條碼 → 加總 →（狐獴放回一樣）→ 找零計算 → 抽屜
      await talkUntil('#market .co-item.in [data-co=bar]');
      while (!(await q.$('#water-talk'))) { await q.waitForSelector('#market .co-item.in [data-co=bar]'); await q.click('#market [data-co=gun]'); await q.click('#market [data-co=bar]'); await q.waitForTimeout(1300); }
      await talkUntil('#market .cc-keys'); await keys(sum);
      if (drop) await drop();
      await talkUntil('#market .co-q:has-text("收 ")'); await keys(sub);
      await talkUntil('#market .co-drawer'); for (const v of coins) await q.click(`#market [data-coin="${v}"]`); await q.click('#market [data-a=give]');
    };
    const pair1 = async () => {   // 陸龜奶奶＋土撥鼠爸爸（固定內容）
      await talkUntil('#market .mk-shop [data-a=again]');
      await take('banana', 1); await take('milk', 2); await take('tissue', 1); await q.click('#market [data-a=done]');
      await pay(['1', '2', '+', '9', '+', '9', '+', '1', '8', '='], ['5', '0', '−', '4', '8', '='], [1, 1]);
      await talkUntil('#market .gm-list');
      assert.match(await q.textContent('#market .gm-list'), /蘋果 2 顆雞蛋 1 顆/, '土撥鼠爸爸的清單');
      assert.equal(await q.locator('#market .mk-shop [data-a=again]').count(), 0, '有清單：沒有「再說一次」');
      await take('egg', 1); await take('apple', 1, true);
      await q.waitForFunction(() => /改變主意.*蘋果不要了，改成兩根香蕉/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
      assert.match(await q.getAttribute('#water-talk img', 'src'), /guest_marmot_oops\.webp/);
      await talkUntil('#market .gm-list s');
      assert.match(await q.textContent('#market .gm-list s'), /蘋果 2 顆/, '清單劃掉蘋果');
      assert.match(await q.textContent('#market .gm-list'), /香蕉 2 根/, '加上香蕉');
      await q.click('#market [data-a=done]'); assert.match(await tip(), /蘋果.*清單上沒有/, '拿了的蘋果要放回');
      await q.click('#market [data-gb=apple]'); await take('banana', 2); await q.click('#market [data-a=done]');
      await pay(['1', '2', '+', '1', '2', '+', '1', '8', '='], ['5', '0', '−', '4', '2', '='], [5, 1, 1, 1]);
    };
    // 試玩：不寫存檔
    const before = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#market-test');
    await q.click('#market-menu [data-g="tortoise,marmot"]');
    await pair1();
    await talkUntil('#market-menu:not([hidden])');
    await q.click('#market-menu [data-g="armadillo,meerkat"]');
    await talkUntil('#market .gm-list');
    assert.match(await q.getAttribute('#market .mk-shop [data-a=done]', 'class'), /primary/);
    assert.match(await q.textContent('#market .mk-shop [data-a=done]'), /檢查好了/);
    await q.click('#market [data-a=done]'); assert.match(await tip(), /橘子.*清單上沒有/, '多拿');
    await q.click('#market [data-gb=orange]'); await q.click('#market [data-a=done]'); assert.match(await tip(), /紅蘿蔔.*要 2 根.*有 1 根/, '數量錯');
    await take('carrot', 1); await q.click('#market [data-a=done]'); assert.match(await tip(), /肥皂.*還沒拿/, '少拿');
    await take('soap', 1); await q.click('#market [data-a=done]');
    await pay(['6', '+', '6', '+', '2', '1', '+', '1', '2', '='], ['5', '0', '−', '4', '5', '='], [5]);
    for (let i = 0; i < 100 && !/30 元零用錢/.test(await line()); i++) { if (await q.$('#water-talk [data-talk]') && !/30 元零用錢/.test(await line())) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    assert.match(await line(), /30 元零用錢/, '狐獴小弟帶零用錢');
    await pay(['1', '2', '+', '1', '5', '+', '9', '='], ['3', '0', '−', '2', '4', '='], [5, 1], async () => {
      await talkUntil('#market .co-picks');
      assert.match(await q.textContent('#market .co-drop'), /只有 30 元，總共 36 元/, '超過零用錢');
      await q.click('#market [data-drop="0"]');   // 放回橘子 12 元
      await q.waitForSelector('#market .co-q:has-text("放回橘子")'); await keys(['3', '6', '−', '1', '2', '=']);
      await q.waitForFunction(() => /橘子下次再買.*24 元/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
    });
    await talkUntil('#market-menu:not([hidden])');
    // 2026-12-12 小小職人打工（試玩）：工作卡 → 補貨上架／整理放錯 → 發薪水
    const ZONE = await q.evaluate(() => Object.fromEntries(window.__cgpMarket.ITEMS.map((it) => [it.id, it.zone])));
    const jobStart = async (name) => {
      await talkUntil('#market [data-testid=job-card]');
      assert.match(await q.textContent('#market [data-testid=job-card]'), new RegExp('今天的工作.*' + name), '工作卡');
      await q.click('#market [data-testid=job-card] [data-a=go]');
    };
    const stockAll = async () => {
      await talkUntil('#market [data-a=box]'); await q.click('#market [data-a=box]');
      assert.equal(await q.locator('#market .mk-tray [data-drag]').count(), 5, '貨箱 5 樣');
      const first = await q.getAttribute('#market .mk-tray [data-drag]', 'data-drag');
      const wrongZ = ['cold', 'veg', 'fruit', 'grain', 'home'].find((z) => z !== ZONE[first]);
      await q.click(`#market .mk-tray [data-drag=${first}]`); await q.click(`#market [data-zone=${wrongZ}]`, { force: true });
      assert.equal(await q.locator(`#market .mk-tray [data-drag=${first}].used`).count(), 0, '放錯不算');
      for (let i = 0; i < 5; i++) {
        const id = await q.getAttribute('#market .mk-tray [data-drag]:not(.used)', 'data-drag');
        await q.click(`#market .mk-tray [data-drag=${id}]`); await q.click(`#market [data-zone=${ZONE[id]}]`, { force: true });
      }
    };
    const tidyAll = async () => {
      await talkUntil('#market .mk-it[data-drag]');
      assert.equal(await q.locator('#market .mk-it[data-drag]').count(), 3, '3 樣放錯');
      for (let i = 0; i < 6 && await q.locator('#market .mk-it[data-drag]').count(); i++) {   // 放錯的商品可能疊在一起：直接觸發點擊事件，不靠座標
        const id = await q.getAttribute('#market .mk-it[data-drag]', 'data-drag');
        for (const ev of ['pointerdown', 'pointerup']) await q.dispatchEvent(`#market .mk-it[data-drag=${id}]`, ev, { pointerId: 1, clientX: 0, clientY: 0 });   // 點一下拿起來（不靠座標，避免點到疊在上面的別樣）
        await q.dispatchEvent(`#market [data-zone=${ZONE[id]}]`, 'click');   // 區域中間可能剛好有別的放錯商品
        await q.waitForTimeout(50);
      }
      assert.equal(await q.locator('#market .mk-it[data-drag]').count(), 0, '都回家了');
    };
    const takePay = async () => {
      await talkUntil('#market [data-testid=job-pay]');
      assert.match(await q.textContent('#market [data-testid=job-pay]'), /島嶼幣 \+10 元/, '發薪水');
      await q.click('#market [data-testid=job-pay] [data-a=take]');
    };
    // 2026-12-12 整理貨架每次不同：補貨後隨機一個小狀況（試玩可以指定）
    const evDo = async (ev) => {
      if (ev === 'blanket') {
        await talkUntil('#water-talk .btn:has-text("放到貨架上賣")');
        await q.click('#water-talk .btn:has-text("放到貨架上賣")');
        await q.waitForFunction(() => /不能賣/.test(document.querySelector('#water-talk')?.textContent || ''));
      } else if (ev === 'sign') {
        await talkUntil('#market .mk-tray.cards [data-drag]');
        const zid = await q.$eval('#market .mk-sign:not(.done)', (e) => e.getAttribute('data-sign'));
        const other = await q.$eval(`#market .mk-tray.cards [data-drag]:not([data-drag=${zid}])`, (e) => e.getAttribute('data-drag'));
        await q.click(`#market .mk-tray [data-drag=${other}]`); await q.click('#market .mk-sign:not(.done)', { force: true });
        assert.match(await q.textContent('#market [data-a=tip]'), /再看看/, '標籤貼錯：提示');
        await q.click(`#market .mk-tray [data-drag=${zid}]`); await q.click('#market .mk-sign:not(.done)', { force: true });
        await q.waitForFunction(() => !document.querySelector('#market .mk-sign:not(.done)'));
      } else if (ev === 'tilt') {
        await talkUntil('#market .mk-hintbar [data-a=hint]');
        assert.equal(await q.locator('#market .mk-it.tilt').count(), 3, '3 樣倒了');
        for (let i = 0; i < 3; i++) await q.click('#market .mk-it.tilt', { force: true });
        assert.equal(await q.locator('#market .mk-it.tilt').count(), 0, '都扶正了');
      } else {
        for (let i = 0; i < 2; i++) {
          await talkUntil('#market [data-a=stage][data-ask]');
          const zid = await q.getAttribute('#market [data-a=stage]', 'data-ask');
          const wrongZ = ['cold', 'veg', 'fruit', 'grain', 'home'].find((z) => z !== zid);
          await q.dispatchEvent(`#market [data-zone=${wrongZ}]`, 'click');
          assert.match(await q.textContent('#market [data-a=tip]'), /看看標籤再找找/, '問路點錯：提示');
          await q.dispatchEvent(`#market [data-zone=${zid}]`, 'click');
          await q.waitForFunction(() => !document.querySelector('#market [data-a=stage][data-ask]'));
        }
      }
    };
    for (const ev of ['blanket', 'sign', 'tilt', 'ask']) {
      await q.click(`#market-menu [data-part=job][data-job=shelf][data-ev=${ev}]`);
      await jobStart('整理貨架'); await stockAll(); await evDo(ev); await tidyAll(); await takePay();
      await talkUntil('#market-menu:not([hidden])');
    }
    await talkUntil('#market-menu:not([hidden])');
    await q.click('#market-menu [data-part=exit]');
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '試玩不寫存檔');
    // 主線：小小職人——第 65 格做完、停在超市格，萊莫問要不要打工；做完 10 元島嶼幣（12-20 從 8 元調高）、每天 1 次；道具列不再有「超市小店員」
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小店' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
      ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'list65', 'market65'].forEach((k) => { p.story[k] = s.today(); });
      p.earth = { intro: true, base: true, seen: {}, market: {} }; for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      p.bag.d6 = 10; p.bag.shield = 0; s.setPlayerTile(a.id, 62); s.save(); return a.id; });
    const js = () => q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return { pos: p.pos, coins: p.coins, job: p.job, n: p.jobCount.market }; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('[data-kind=clerk]').count(), 0, '道具列沒有超市小店員了');
    const ask = async () => {
      await q.evaluate(() => { const seq = [2.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
      await q.click('.dice-btn.d6');
      await q.waitForFunction(() => /要不要在超市打工/.test(document.querySelector('#water-talk')?.textContent || ''), null, { timeout: 15000 });
      assert.equal((await js()).pos, 65, '停在超市格');
    };
    await ask();
    await q.click('#water-talk .btn:not(.primary)');   // 下次再說
    await q.waitForFunction(() => !document.getElementById('water-talk'));
    assert.equal((await js()).job, null, '不打工：沒有開始');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 62); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await ask();
    await q.click('#water-talk .btn.primary');   // 好，我來幫忙！
    await q.waitForSelector('#market', { timeout: 15000 });
    await talkUntil('#market [data-testid=job-card]');
    const kind = (await js()).job.kind;
    assert.ok(['shelf', 'clerk'].includes(kind), '萊莫隨機指派');
    if (kind === 'clerk') {   // 小店員：前 2 位客人固定（陸龜奶奶＋土撥鼠爸爸）
      await q.click('#market [data-testid=job-card] [data-a=go]'); await pair1();
    } else {
      await jobStart('整理貨架'); await stockAll();
      // 小狀況是隨機的：看畫面上出現哪一種
      for (let i = 0; i < 300; i++) {
        if (await q.$('#water-talk .btn:has-text("放到貨架上賣")')) { await evDo('blanket'); break; }
        if (await q.$('#market .mk-tray.cards [data-drag]')) { await evDo('sign'); break; }
        if (await q.$('#market .mk-it.tilt')) { await evDo('tilt'); break; }
        if (await q.$('#market [data-a=stage][data-ask]')) { await evDo('ask'); break; }
        if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child');
        await q.waitForTimeout(60);
      }
      await tidyAll();
    }
    await takePay();
    for (let i = 0; i < 200 && await q.$('#market'); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).coins === 10, kid, { timeout: 10000 });
    const j1 = await js();
    assert.deepEqual([j1.coins, j1.job.paid, j1.n], [10, true, 1], '做完：島嶼幣 10 元、今天打過工');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 62); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.evaluate(() => { const seq = [2.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await q.click('.dice-btn.d6');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 65, kid, { timeout: 15000 });
    await q.waitForTimeout(1500);
    assert.ok(!/要不要在超市打工/.test(await q.evaluate(() => document.querySelector('#water-talk')?.textContent || '')), '今天打過工：不再問');
    await c.close();
    console.log('✔ 超市小店員（試玩）＋小小職人超市打工（試玩整理貨架＝補貨上架＋4 種小狀況（小被被、標籤掉了、商品倒了、客人問路）＋整理放錯；主線停在超市格才問、下次再說、隨機指派、10 元島嶼幣、每天 1 次）：陸龜奶奶用說的、土撥鼠爸爸拿了蘋果才改成香蕉（清單劃掉、拿的要放回）、犰狳阿姨籃子多拿／數量錯／少拿一起改正、狐獴小弟 10 元超過放回一樣再算');
  }
  // ---------- 2026-12-20 小小職人第 2a 批：五島全通後冒險大廳入口、職業選單（照島分組、5 種即將開放）、小小漁夫打工（不給星星、10 元）、每天 1 次 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小職' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; s.save(); return a.id; });
    const P = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { coins: p.coins, job: p.job, n: p.jobCount.fish, stars: s.getStarBalance(cid) }; }, kid);
    const s0 = (await P()).stars;
    await q.goto(url + '#adventure-' + kid); await q.waitForSelector('.adventure');
    assert.equal(await q.locator('[data-testid=little-pro]').count(), 0, '還沒五島全通：沒有小小職人');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).allClear = true; s.save(); }, kid);
    await q.goto(url + '#home'); await q.goto(url + '#adventure-' + kid); await q.waitForSelector('[data-testid=little-pro]');
    assert.match(await q.textContent('[data-testid=little-pro]'), /小小職人[\s\S]*今天可以打工 1 次・做完 🪙 10 元/);
    await q.click('[data-testid=little-pro]');
    await q.waitForSelector('#pro-menu');
    assert.deepEqual(await q.$$eval('#pro-menu .pro-isle h3', (x) => x.map((e) => e.textContent)), ['土島', '火島', '水島', '金島', '木島'], '照島分組');
    assert.deepEqual(await q.$$eval('#pro-menu [data-pro]', (x) => x.map((e) => e.getAttribute('data-pro'))), ['market', 'train', 'fish', 'gearmom'], '4 種可以做');
    assert.equal(await q.locator('#pro-menu [data-buy]').count(), 5, '5 種要先買工具（2b 批）');
    assert.match(await q.textContent('#pro-menu'), /小小飛行員[\s\S]*要飛行帽・🪙 50 元買/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'pro-menu.png') });
    await q.click('[data-testid=pro-close]');
    await q.waitForFunction(() => !document.getElementById('pro-menu'));
    // 小齒媽媽幫手（金島頁還沒幫小齒起床：陪吃飯）、萊莫超市：不在那座島也能從大廳進去；中途離開不算
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-gearmom]');
    await q.waitForSelector('[data-testid=pro-ask]');
    assert.match(await q.textContent('[data-testid=pro-ask]'), /小齒媽媽[\s\S]*今天的工作是──🍚 陪小齒吃飯/);
    await q.click('[data-testid=pro-ask-go]');
    await q.waitForSelector('#mg.gh-mg', { timeout: 10000 });
    await q.click('[data-gh=quit]');
    await q.waitForFunction(() => !document.getElementById('mg'), null, { timeout: 10000 });
    assert.deepEqual(await q.evaluate((cid) => { const j = window.__cgpStore.getPlayer(cid).job; return [j.place, j.kind, j.paid]; }, kid), ['gearmom', 'meal', false], '中途離開：沒領薪水');
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-market]');
    await q.waitForSelector('#market', { timeout: 15000 });
    for (let i = 0; i < 100 && !(await q.$('#market [data-a=exit]')); i++) await q.waitForTimeout(100);
    await q.dispatchEvent('#market [data-a=exit]', 'click');   // 萊莫的對話框可能蓋在上面
    for (let i = 0; i < 50 && await q.$('#market'); i++) { if (await q.$('#water-talk .btn.primary')) await q.click('#water-talk .btn.primary'); await q.waitForTimeout(100); }
    assert.equal(await q.locator('#market').count(), 0, '超市離開');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).job.place, kid), 'market', '大廳進超市：不用在土島');
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-train]');
    assert.match(await q.textContent('[data-testid=pro-ask]'), /洛洛[\s\S]*火島小小駕駛/);
    await q.click('[data-testid=pro-ask-no]');
    // 小小漁夫：漁夫爺爺開場 → 下次再說：工作已指派、沒領薪水
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-fish]');
    await q.waitForSelector('[data-testid=pro-ask]');
    assert.match(await q.textContent('[data-testid=pro-ask]'), /漁夫爺爺[\s\S]*小職，今天來幫爺爺撈魚好不好？撈完有島嶼幣 10 元/);
    await q.click('[data-testid=pro-ask-no]');
    await q.waitForFunction(() => !document.getElementById('pro-talk'));
    let st = await P();
    assert.deepEqual([st.job && st.job.place, st.job && st.job.paid, st.coins], ['fish', false, 0], '下次再說：還沒領薪水');
    // 再來一次：真的撈魚（5 個網用完就結算）
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-fish]');
    await q.click('[data-testid=pro-ask-go]');
    await q.waitForSelector('[data-fg=start]');
    assert.match(await q.textContent('#fg-tip'), /小小漁夫打工[\s\S]*打工這次不給星星/);
    await q.click('[data-fg=start]');
    const box = await q.locator('#fg-field').boundingBox();
    for (let i = 0; i < 5 && !(await q.$('.fg-result')); i++) {
      await q.mouse.move(box.x + 20 + i * 8, box.y + 20); await q.mouse.down(); await q.waitForTimeout(120); await q.mouse.up(); await q.waitForTimeout(250);
    }
    await q.waitForSelector('.fg-result', { timeout: 5000 });
    assert.match(await q.locator('.fg-result').innerText(), /今天的漁夫工作完成了/);
    assert.equal(await q.locator('.fg-result .mg-gain').count(), 0, '打工不顯示星星');
    await q.click('.fg-result [data-fg=done]');
    await q.waitForSelector('[data-testid=pro-paid]');
    assert.match(await q.textContent('[data-testid=pro-paid]'), /今天辛苦了，小職！[\s\S]*島嶼幣 \+10 元（現在 10 元）/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'pro-paid.png') });
    await q.click('[data-testid=pro-paid-ok]');
    st = await P();
    assert.deepEqual([st.coins, st.job.paid, st.n, st.stars], [10, true, 1, s0], '領到 10 元、不給星星');
    await q.waitForFunction(() => /今天當過小小漁夫了，明天再來/.test(document.querySelector('[data-testid=little-pro]')?.textContent || ''));
    await q.click('[data-testid=little-pro]');
    assert.equal(await q.locator('#pro-menu [data-pro]:disabled').count(), 4, '今天打過工：都不能選（買工具照樣可以按）');
    assert.match(await q.textContent('#pro-menu [data-testid=pro-fish]'), /今天做過了/);
    await q.click('[data-testid=pro-close]');
    await c.close();
    console.log('✔ 小小職人第 2a 批：五島全通後冒險大廳入口、職業選單（照島分組、4 種可做、5 種即將開放）、小齒媽媽幫手和萊莫超市不在那座島也能進（中途離開不算）、洛洛開場、小小漁夫（漁夫爺爺開場、下次再說不算、撈完不給星星、領 10 元）、所有職業每天 1 次');
  }
  // ---------- 2026-12-20 小小職人第 2b 批：選單裡買工具（50 元、不夠提示還差幾元）、要做過那格任務才能打工、小小海底尋寶家（伊格尼開場、中途離開不算、抓 2 隻章魚領 10 元） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小工' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.allClear = true; p.coins = 30; delete p.story.rail; s.save(); return a.id; });
    const P = () => q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return { coins: p.coins, tools: p.tools.slice(), job: p.job, n: p.jobCount.diver }; }, kid);
    await q.goto(url + '#adventure-' + kid); await q.waitForSelector('[data-testid=little-pro]');
    await q.click('[data-testid=little-pro]'); await q.waitForSelector('#pro-menu');
    assert.equal(await q.locator('#pro-menu .pro-img').count(), 9, '9 種職業都有圖');
    assert.deepEqual(await q.$$eval('#pro-menu [data-buy]', (x) => x.map((e) => e.getAttribute('data-buy'))), ['flightCap', 'diveSuit', 'mineLamp', 'gemLens', 'toolBelt']);
    await q.click('[data-testid=pro-buy-diver]');
    await q.waitForSelector('[data-testid=pro-buy]');
    assert.match(await q.textContent('[data-testid=pro-buy]'), /潛水裝[\s\S]*現在只有 30 元，還差 20 元/, '島幣不夠：提示還差幾元');
    await q.click('[data-testid=pro-buy-no]');
    await q.waitForSelector('#pro-menu');
    assert.deepEqual(await P().then((x) => [x.coins, x.tools]), [30, []]);
    await q.click('[data-testid=pro-close]');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).coins = 110; s.save(); }, kid);
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-buy-diver]');
    assert.match(await q.textContent('[data-testid=pro-buy]'), /要用 🪙 50 元買潛水裝嗎？買了以後就可以當小小海底尋寶家/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'pro-buy.png') });
    await q.click('[data-testid=pro-buy-yes]');
    await q.waitForSelector('#pro-menu [data-pro=diver]');
    await q.click('[data-testid=pro-buy-miner]'); await q.click('[data-testid=pro-buy-yes]');
    await q.waitForSelector('#pro-menu [data-testid=pro-miner].need');
    assert.deepEqual(await P().then((x) => [x.coins, x.tools]), [10, ['diveSuit', 'mineLamp']], '買了 2 樣：扣 100 元');
    assert.match(await q.textContent('#pro-menu [data-testid=pro-miner]'), /先到金島第 30 格幫忙轉軌道/, '還沒做過第 30 格：不能打工');
    assert.equal(await q.locator('#pro-menu [data-testid=pro-miner]:disabled').count(), 1);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'pro-menu-2b.png') });
    // 小小海底尋寶家：伊格尼開場 → 開始 → ✕ 中途離開不算
    await q.click('[data-testid=pro-diver]');
    await q.waitForSelector('[data-testid=pro-ask]');
    assert.match(await q.textContent('[data-testid=pro-ask]'), /伊格尼[\s\S]*小工，今天跟我坐潛水艇去深海尋寶！要找到 2 隻躲起來的章魚/);
    await q.click('[data-testid=pro-ask-go]');
    for (let i = 0; i < 100 && !(await q.$('[data-testid=tp2-hunt]')); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child').catch(() => {}); await q.waitForTimeout(80); }
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'pro-octo.png') });
    await q.click('[data-testid=pro-octo-quit]');
    await q.waitForFunction(() => !document.getElementById('fire-s5'));
    for (let i = 0; i < 20 && await q.$('#water-talk'); i++) { await q.click('#water-talk [data-talk]:last-child').catch(() => {}); await q.waitForTimeout(80); }
    assert.deepEqual(await P().then((x) => [x.coins, x.job.place, x.job.paid]), [10, 'diver', false], '中途離開：沒領薪水');
    // 小小礦工：做過第 30 格才能打工；齒輪叔叔開場 → 一般挑戰只玩今天抽到的那 1 關（標題「打工」）→ ✕ 離開不算
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).story.rail = '2026-11-01'; s.save(); }, kid);
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-miner]');
    assert.match(await q.textContent('[data-testid=pro-ask]'), /齒輪叔叔[\s\S]*來幫我轉軌道/);
    await q.click('[data-testid=pro-ask-go]');
    await q.waitForSelector('[data-testid=rg-start]', { timeout: 15000 });
    assert.match(await q.textContent('#railgame'), /礦車轉軌道・打工/);
    await q.click('[data-testid=rg-start]');
    const lv = await q.evaluate((cid) => window.__cgpStore.jobState(cid, 'miner').lv, kid);
    assert.match(await q.textContent('[data-testid=rg-level]'), new RegExp('第 ' + (lv + 1) + ' 關'), '玩今天抽到的那 1 關');
    await q.click('[data-testid=rg-quit]');
    await q.waitForFunction(() => !document.getElementById('railgame'));
    assert.deepEqual(await P().then((x) => [x.coins, x.job.place, x.job.paid]), [10, 'miner', false], '礦工中途離開：沒領薪水');
    // 再來一次：抓 2 隻章魚（每隻第一次噴墨躲開）
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-diver]'); await q.click('[data-testid=pro-ask-go]');
    let grabs = 0;
    for (let i = 0; i < 400 && !(await q.$('[data-testid=pro-paid]')); i++) {
      if (await q.$('#water-talk [data-talk]')) { await q.click('#water-talk [data-talk]:last-child').catch(() => {}); await q.waitForTimeout(60); continue; }
      if (await q.$('[data-testid=tp2-hunt]:not([data-busy="1"])')) {
        const box = await q.locator('[data-testid=tp2-hunt]').boundingBox();
        const sp = (await q.getAttribute('[data-testid=tp2-octo]', 'data-spot')).split(',').map(Number);
        await q.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await q.mouse.down();
        await q.mouse.move(box.x + box.width * sp[0] / 100, box.y + box.height * sp[1] / 100 + 30, { steps: 8 }); await q.mouse.up();
        await q.click('[data-testid=tp2-grab]'); grabs++;
        await q.waitForTimeout(150); continue;
      }
      await q.waitForTimeout(80);
    }
    await q.waitForSelector('[data-testid=pro-paid]');
    assert.ok(grabs >= 4, '2 隻章魚各夾 2 次');
    assert.match(await q.textContent('[data-testid=pro-paid]'), /伊格尼[\s\S]*今天辛苦了，小工！[\s\S]*島嶼幣 \+10 元（現在 20 元）/);
    await q.click('[data-testid=pro-paid-ok]');
    assert.deepEqual(await P().then((x) => [x.coins, x.job.paid, x.n]), [20, true, 1]);
    await c.close();
    console.log('✔ 小小職人第 2b 批：選單裡買工具（不夠提示還差幾元、買了扣 50 元）、沒做過第 30 格礦工不能打工、小小海底尋寶家（伊格尼開場、中途離開不算、抓 2 隻章魚領 10 元）');
  }
  // ---------- 2026-12-20 小小飛行員打工抽到「最後的飛行」：不再演飛行學員證典禮（家長 12-20；逐格重玩第 40 格同一套） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    await c.route('**/js/flight/**', (r) => r.abort());   // 不支援 3D：直接看結果
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小飛' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.allClear = true; p.tools = ['flightCap'];
      p.job = { date: s.today(), place: 'pilot', kind: 'flight3', paid: false }; s.save(); return a.id; });
    await q.goto(url + '#adventure-' + kid); await q.waitForSelector('[data-testid=little-pro]');
    await q.click('[data-testid=little-pro]'); await q.click('[data-testid=pro-pilot]');
    assert.match(await q.textContent('[data-testid=pro-ask]'), /阿翔教官[\s\S]*🛫 最後的飛行/);
    await q.click('[data-testid=pro-ask-go]');
    let pass = false, lines = '';
    for (let i = 0; i < 300 && !(await q.$('[data-testid=pro-paid]')); i++) {
      if (await q.$('#academy-pass')) { pass = true; await q.click('#academy-pass [data-a=ok]').catch(() => {}); }
      else if (await q.$('#water-talk [data-talk]')) { lines += (await q.locator('#water-talk .we-line').innerText().catch(() => '')) + '｜'; await q.click('#water-talk [data-talk]:last-child').catch(() => {}); }
      await q.waitForTimeout(80);
    }
    await q.waitForSelector('[data-testid=pro-paid]');
    assert.equal(pass, false, '沒有學員證典禮');
    assert.doesNotMatch(lines, /這是你們的飛行學員證|一千五百個小時/, '典禮台詞拿掉');
    assert.match(lines, /今天的綜合飛行完成了/);
    await q.click('[data-testid=pro-paid-ok]');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).coins, kid), 10);
    await c.close();
    console.log('✔ 小小飛行員打工抽到最後的飛行：不演飛行學員證典禮（阿翔一句話收尾）、領 10 元');
  }
  // ---------- 2026-12-09 土島第 4 批：第 78 格小莉的料理教室（試玩 #kitchen-test 與主線）：食譜 7 步（沒做完不能勾、不能跳步）、冰箱拿錯提示看食譜、到錯的地方提示、左右滑洗菜、沿虛線切 3 刀、下鍋、煮（還沒好提醒再等一下）、自己關火、盛 3 杓（空湯杓提示）、清潔歸位（影子放錯提示）；主線中途離開記住第幾步 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, story: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; window.__cgpCookMs = 2500; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const tip = () => q.textContent('#kitchen [data-a=tip]');
    const talkUntil = async (sel) => { for (let i = 0; i < 200 && !(await q.$(sel)); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); } assert.ok(await q.$(sel), '等到 ' + sel); };
    const talkDone = async () => { for (let i = 0; i < 200 && await q.$('#water-talk'); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); } assert.ok(!(await q.$('#water-talk')), '對話講完'); };
    const zone = (z) => q.click(`#kitchen [data-zone=${z}] >> nth=0`, { force: true });
    const give = async (id, t) => { await q.click(`#kitchen [data-drag=${id}]`); await q.click(`#kitchen ${t}`, { force: true }); };
    const scrub5 = async () => { for (let i = 0; i < 5; i++) await q.click('#kitchen [data-t=sink]', { force: true }); };
    const tipIs = (re) => q.waitForFunction((s) => new RegExp(s).test(document.querySelector('#kitchen [data-a=tip]')?.textContent || ''), re.source, { timeout: 8000 });
    const check = async (i) => { await q.waitForSelector(`#kitchen [data-ck="${i}"].ready`); await q.click(`#kitchen [data-ck="${i}"]`); await q.waitForSelector(`#kitchen [data-ck="${i}"].done`); };
    const intro = async () => { await q.waitForSelector('#water-talk', { timeout: 2000 }).catch(() => {}); await talkDone(); };   // 每一步開頭小莉說一句
    const FOODS = ['carrot', 'potato', 'tomato'];
    let autoBookClosed = false;
    const closeAutoBook = async () => {   // 家長 12-18：第 1 步開始先跳出食譜，關掉後提示可以再打開
      autoBookClosed = true;
      await q.waitForSelector('#kitchen .kc-rb', { timeout: 8000 });
      assert.match(await q.locator('#kitchen .kc-rb li.now').innerText(), /確認食材/);
      await q.click('#kitchen [data-a=bookx]');
      await tipIs(/點下面的「📖 看食譜」可以再看一次/);
    };
    const doPick = async () => {
      if (!autoBookClosed) await closeAutoBook();
      autoBookClosed = false;   // 下一次從第 1 步開始又會跳出來
      await zone('fridge');
      await q.click('#kitchen [data-food=egg]');
      assert.match(await tip(), /食譜上沒有雞蛋/, '拿錯：提示看食譜');
      assert.equal(await q.locator('#kitchen [data-a=book].want').count(), 1, '拿錯：「看食譜」按鈕發亮');
      await q.click('#kitchen [data-a=book]');
      assert.equal(await q.locator('#kitchen .kc-rb .kc-ing span').count(), 3, '食譜卡：3 樣食材');
      assert.equal(await q.locator('#kitchen .kc-rb li').count(), 7, '食譜卡：7 個步驟');
      await q.click('#kitchen [data-a=bookx]');
      assert.equal(await q.locator('#kitchen .kc-rb').count(), 0, '食譜卡關掉了');
      await q.click('#kitchen [data-food=carrot]'); await q.click('#kitchen [data-food=tomato]');
      await q.click('#kitchen [data-a=shut]');
      await zone('pantry'); await q.click('#kitchen [data-food=potato]');
      await check(0);
    };
    const doWash = async () => {
      await intro();
      await zone('stove'); assert.match(await tip(), /現在要去水槽/, '去錯地方：提示要去哪裡');
      await zone('sink');
      for (const id of FOODS) { await give(id, '[data-t=sink]'); await scrub5(); }
      await check(1);
    };
    const doCut = async (warn) => {
      await intro(); await zone('prep');
      // 砧板上的順序（照真實做法）：紅蘿蔔 切葉子→削皮 4 條→切 2 刀；馬鈴薯 削皮 4 條→切 3 刀；番茄 切蒂頭→切 2 刀
      // 家長 12-10：菜刀、削皮刀點一下拿著（跟著手指），刀口沿虛線移動才算一刀
      const PLAN = { carrot: [['cut', 1, /先把紅蘿蔔的葉子切掉/], ['peel', 4, /削皮/], ['cut', 2, /切 2 刀/]], potato: [['peel', 4, /削皮/], ['cut', 3, /切 3 刀/]], tomato: [['cut', 1, /先把番茄的蒂頭切掉/], ['cut', 2, /切 2 刀/]] };
      for (const [k, id] of FOODS.entries()) {
        await give(id, '[data-t=board]');
        for (const [act, [kind, n, re]] of PLAN[id].entries()) {
          await tipIs(re);
          const attr = kind === 'peel' ? 'data-peel' : 'data-cut', tool = kind === 'peel' ? 'peeler' : 'knife';
          assert.equal(await q.locator(`#kitchen [${attr}]`).count(), n, id + '：' + kind + ' 有 ' + n + ' 條虛線');
          if (!(await q.locator(`#kitchen [data-hold=${tool}]`).count())) {
            if (warn) { warn = false; await q.click(`#kitchen [${attr}="0"]`, { force: true }); assert.match(await tip(), /先點菜刀，拿起來再沿虛線切/, '沒拿刀：提醒'); assert.equal(await q.locator('#kitchen [data-cut="0"]').count(), 1, '沒拿刀點虛線不算'); }
            if (act === 0 && id === 'carrot') {   // 家長 12-10：按住刀子直接拖到虛線切下去（同一下，不用點兩次）
              const kb = await q.locator('#kitchen [data-t=knife]').boundingBox(), lb = await q.locator(`#kitchen [data-cut="0"][data-act="${act}"]`).boundingBox();
              await q.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await q.mouse.down();
              await q.mouse.move(lb.x + lb.width / 2, lb.y + 4, { steps: 6 }); await q.mouse.move(lb.x + lb.width / 2, lb.y + lb.height - 4, { steps: 6 }); await q.mouse.up();
              await q.waitForFunction(() => !document.querySelector('#kitchen [data-cut="0"][data-act="0"]'));
              continue;
            }
            await q.click('#kitchen [data-t=knife]', { force: true });
            assert.equal(await q.locator(`#kitchen [data-hold=${tool}]`).count(), 1, tool + ' 拿在手上');
          }
          for (let i = 0; i < n; i++) {
            const line = `#kitchen [${attr}="${i}"][data-act="${act}"]`;
            const b = await q.locator(line).boundingBox();
            if (kind === 'cut') { await q.mouse.move(b.x + b.width / 2, b.y + 4); await q.mouse.down(); await q.mouse.move(b.x + b.width / 2, b.y + b.height * 0.5, { steps: 4 }); await q.mouse.move(b.x + b.width / 2, b.y + b.height - 4, { steps: 4 }); }
            else { await q.mouse.move(b.x + 4, b.y + b.height / 2); await q.mouse.down(); await q.mouse.move(b.x + b.width * 0.5, b.y + b.height / 2, { steps: 4 }); await q.mouse.move(b.x + b.width - 4, b.y + b.height / 2, { steps: 4 }); }
            await q.mouse.up();
            await q.waitForFunction((s) => !document.querySelector(s), line);
          }
        }
        if (k < 2) {
          await tipIs(new RegExp('切好了！（' + (k + 1) + '／3）'));
          assert.match(await q.getAttribute('#kitchen .kc-stage img[src*=cutting_board]', 'src'), /cutting_board\.webp/, '切菜時砧板保持乾淨');
          assert.equal(await q.locator('#kitchen [data-hold]').count(), 0, '切好把刀放回去');
        }
      }
      await q.waitForSelector('#kitchen .kc-stage img[src*=cutting_board_dirty]', { timeout: 3000 });   // 3 樣都切完才變髒
      await check(2);
    };
    const doPot = async () => {
      await intro(); await zone('stove');
      await q.click('#kitchen [data-ck="3"]'); assert.match(await tip(), /鍋子裡還少了紅蘿蔔、馬鈴薯、番茄/, '漏掉食材：提示補上');
      for (const id of FOODS) await give(id, '[data-t=pot]');
      await q.click('#kitchen [data-ck="3"]'); assert.match(await tip(), /還沒加高湯/, '蔬菜放好還要加高湯');
      await give('broth', '[data-t=pot]'); assert.equal(await q.locator('#kitchen .kc-brothin').count(), 1, '鍋子裡有高湯');
      await check(3);
    };
    const doBoil = async () => {
      await intro();
      await q.click('#kitchen [data-t=knob]', { force: true });
      await q.waitForSelector('#kitchen .kc-fire');
      await q.click('#kitchen [data-t=pot]', { force: true }); assert.match(await tip(), /再等一下下/, '還沒煮好：提醒再等一下');
      await q.click('#kitchen [data-ck="4"]'); assert.match(await tip(), /耐心等一下下/, '還沒煮好不能勾');
      await tipIs(/加鹽和胡椒調味/);
      await q.click('#kitchen [data-ck="4"]'); assert.match(await tip(), /還沒加鹽和胡椒/, '還沒調味不能勾');
      await q.click('#kitchen [data-t=knob]', { force: true }); assert.match(await tip(), /先加鹽和胡椒調味，再關火/, '還沒調味不能關火');
      await give('sugar', '[data-t=pot]'); assert.match(await tip(), /食譜上沒有糖/, '加糖：提示食譜上沒有');
      await give('salt', '[data-t=pot]'); await give('pepper', '[data-t=pot]'); await tipIs(/把爐火關掉/);
      await q.click('#kitchen [data-ck="4"]'); assert.match(await tip(), /記得先把爐火關掉/, '煮好要自己關火');
      await q.click('#kitchen [data-t=knob]', { force: true });
      assert.equal(await q.locator('#kitchen .kc-fire').count(), 0, '關火了');
      await check(4);
    };
    const doServe = async () => {
      await intro();
      await give('ladle', '[data-t=bowl]'); assert.match(await tip(), /湯杓是空的/, '空湯杓：先舀湯');
      assert.equal(await q.locator('#kitchen [data-hold=ladle]').count(), 1, '湯杓拿在手上（跟著手指）');
      await q.waitForTimeout(3200); assert.equal(await q.locator('#kitchen .kc-tip.pop').count(), 0, '泡泡會自己消失');
      await q.click('#kitchen [data-a=hint]'); assert.equal(await q.locator('#kitchen .kc-bench.has .kc-tip.pop').count(), 1, '💡 提示：再跳一次說明泡泡');
      {   // 按住移動：從鍋子拖到湯碗（湯杓跟著手指，杓子碰到鍋子舀滿、碰到湯碗倒進去）
        await q.waitForTimeout(600);   // 等鏡頭移好
        const c = async (sel) => { const r = await q.locator(sel).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
        const [px, py] = await c('#kitchen [data-t=pot]'), [bx, by] = await c('#kitchen [data-t=bowl]');
        await q.mouse.move(px, py); await q.mouse.down(); await q.mouse.move(px + 5, py + 5, { steps: 3 }); assert.match(await tip(), /舀到湯了/, '拖到鍋子：舀滿');
        await q.mouse.move(bx, by, { steps: 12 }); await q.mouse.up(); assert.match(await tip(), /再盛一杓！（1／3）/, '拖到湯碗：倒進去');
      }
      for (let i = 0; i < 2; i++) { await give('ladle', '[data-t=pot]'); await give('ladle', '[data-t=bowl]'); }
      assert.equal(await q.locator('#kitchen .kc-bowl .kc-bit').count(), 12, '湯碗：湯底＋一塊一塊的料（每杓 4 塊）');
      for (const f of FOODS) assert.ok(await q.locator(`#kitchen .kc-bowl .kc-bit[data-bit=${f}]`).count() >= 3, '湯裡有' + f);
      await check(5);
    };
    const doClean = async () => {
      await intro(); await zone('sink');
      // 2026-12-10：洗鍋子、砧板要先點菜瓜布拿起來（沒拿就點水槽 → 提醒）；菜瓜布跟著手指，按在東西上刷
      await give('pot', '[data-t=sink]'); await q.click('#kitchen [data-t=sink]', { force: true }); assert.match(await tip(), /先點菜瓜布/, '沒拿菜瓜布：提醒');
      await q.click('#kitchen [data-t=sponge]', { force: true }); assert.equal(await q.locator('#kitchen [data-hold=sponge]').count(), 1, '菜瓜布拿在手上');
      for (let i = 0; i < 4; i++) await q.click('#kitchen [data-t=sink]', { force: true });
      assert.equal(await q.locator('#kitchen [data-in=sink] .kc-dirt').count(), 1, '還沒刷完：鍋子還是髒的');
      await q.click('#kitchen [data-t=sink]', { force: true });
      assert.equal(await q.locator('#kitchen [data-hold]').count(), 0, '洗好放下菜瓜布');
      // 家長 12-10：洗好在水槽換成乾淨的鍋子（髒的圖拿掉），一下子後收回檯面
      assert.equal(await q.locator('#kitchen [data-in=sink] img[src$="soup_pot.webp"]').count(), 1, '水槽裡是乾淨的鍋子');
      assert.equal(await q.locator('#kitchen [data-in=sink] .kc-dirt').count(), 0, '髒的圖拿掉');
      await q.waitForTimeout(1100); assert.equal(await q.locator('#kitchen [data-in=sink]').count(), 0, '洗好收回檯面');
      await give('board', '[data-t=sink]'); await q.click('#kitchen [data-t=sponge]', { force: true }); await scrub5();
      assert.equal(await q.locator('#kitchen [data-in=sink] img[src$="cutting_board.webp"]').count(), 1, '水槽裡是乾淨的砧板');
      await q.waitForTimeout(1100);
      await zone('prep');
      assert.equal(await q.locator('#kitchen .kc-hang').count(), 3, '工具掛在掛勾上（握把朝上垂下）');
      assert.equal(await q.locator('#kitchen img.kc-shadow').count(), 3, '工具的家：3 個影子');
      await give('knife', '[data-slot=ladle]'); assert.match(await tip(), /不是放菜刀的地方，看看影子的形狀/, '放錯影子：提示');
      for (const id of ['knife', 'ladle', 'board']) await give(id, `[data-slot=${id}]`);
      assert.equal(await q.locator('#kitchen img.kc-shadow').count(), 0, '3 樣都回家了');
      await check(6);
    };
    // 試玩：不寫存檔
    const before = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#kitchen-test');
    await q.click('#kitchen-menu [data-from="0"]');
    await talkDone();
    await closeAutoBook();
    assert.equal(await q.locator('#kitchen [data-ck]').count(), 7, '食譜 7 步隨時看得到');
    await q.click('#kitchen [data-ck="0"]'); assert.match(await tip(), /還有食材沒拿出來/, '沒做完不能勾');
    await q.click('#kitchen [data-ck="3"]'); assert.match(await tip(), /先做第 1 步「確認食材」/, '不能跳到後面');
    await doPick(); await doWash(); await doCut(true); await doPot(); await doBoil(); await doServe(); await doClean();
    await q.waitForSelector('#water-talk');
    assert.equal(await q.locator('#kitchen .kc-stage .kc-bowl').count(), 4, '結尾：圓桌上 4 碗蔬菜湯');
    assert.equal(await q.locator('#kitchen .kc-stage .kc-bowl .kc-bit').count(), 48, '每碗都有一塊一塊的料');
    await talkUntil('#kitchen-menu:not([hidden])');
    // 從中間開始（像中途離開再回來）：前面的步驟已經打勾
    await q.click('#kitchen-menu [data-from="4"]');
    await talkDone();
    assert.match(await q.textContent('#kitchen [data-a=step]'), /5／7 煮湯/);
    assert.equal(await q.locator('#kitchen [data-ck].done').count(), 4, '前 4 步已打勾');
    await q.click('#kitchen [data-a=exit]');
    await q.waitForSelector('#kitchen-menu:not([hidden])');
    await q.click('#kitchen-menu [data-from=exit]');
    await q.waitForFunction(() => !document.getElementById('kitchen-menu'));
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '試玩不寫存檔');
    // 主線：第 78 格走到就停；中途離開記住做到第幾步，下次接著做；完成 ⭐3
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小廚' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
      ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'market65', 'list65'].forEach((k) => { p.story[k] = s.today(); }); p.earth = { intro: true, base: true, seen: {}, market: {}, list: null };
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      p.bag.d6 = 10; p.bag.shield = 0; s.setPlayerTile(a.id, 75); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { pos: p.pos, day1: !!p.story.cookPrep, done: !!p.story.cookClass, cook: p.earth.cook, stars: s.getStarBalance(cid) }; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal((await st()).cook, null, '舊存檔補上料理進度');
    await q.evaluate(() => { const seq = [5.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#earth-day [data-a=ok]', { timeout: 15000 });
    assert.match(await q.textContent('#earth-day'), /第 1 天[\s\S]*確認食材、清洗、切菜/, '第 1 天開頭卡片');
    await q.click('#earth-day [data-a=ok]');
    await q.waitForSelector('#kitchen [data-a=exit]', { timeout: 15000 });
    assert.equal((await st()).pos, 78, '走到就停');
    await talkDone();
    await doPick(); await doWash();
    await intro();   // 第 3 步小莉的話說完再離開
    await q.click('#kitchen [data-a=exit]');
    await q.waitForFunction(() => !document.getElementById('kitchen'));
    const s1 = await st();
    assert.deepEqual([s1.done, s1.cook], [false, { done: 2 }], '中途離開不算完成、記住做到第 2 步');
    await q.click('.dice-btn.d6');   // 停在還沒完成的關卡：點骰子先開任務
    await q.waitForSelector('#kitchen [data-a=exit]', { timeout: 15000 });
    await q.waitForFunction(() => /接著做/.test(document.querySelector('#water-talk .we-line')?.textContent || ''), null, { timeout: 5000 });
    await talkDone();
    assert.match(await q.textContent('#kitchen [data-a=step]'), /3／7 切菜/, '從第 3 步接著做');
    const s1b = await st();
    await doCut(false);
    // 2026-12-10 拆天：第 1 天做到切菜＝完成卡片、⭐3、當天是劇情日
    await talkUntil('#earth-day [data-a=ok]');
    assert.match(await q.textContent('#earth-day'), /第 1 天完成[\s\S]*下次出發：下鍋煮蔬菜湯/, '第 1 天完成卡片');
    await q.click('#earth-day [data-a=ok]');
    await q.waitForFunction(() => !document.getElementById('kitchen') && !document.getElementById('earth-day'));
    const s2 = await st();
    assert.deepEqual([s2.day1, s2.done, s2.cook, s2.stars - s1b.stars], [true, false, { done: 3 }, 3], '第 1 天 ⭐3、進度留到第 2 天');
    await q.waitForFunction(() => /今天的劇情冒險完成了！下次出發：下鍋煮蔬菜湯/.test(document.body.innerText), null, { timeout: 5000 });
    // 隔天：擲骰先開第 2 天
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).earth.restDate = '2000-01-01'; s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#earth-day [data-a=ok]', { timeout: 15000 });
    assert.match(await q.textContent('#earth-day'), /第 2 天[\s\S]*下鍋、煮湯/, '第 2 天開頭卡片');
    await q.click('#earth-day [data-a=ok]');
    await q.waitForSelector('#kitchen [data-a=exit]', { timeout: 15000 });
    await q.waitForFunction(() => /菜都切好了/.test(document.querySelector('#water-talk .we-line')?.textContent || ''), null, { timeout: 5000 });
    await talkDone();
    assert.match(await q.textContent('#kitchen [data-a=step]'), /4／7/, '第 2 天從下鍋開始');
    await doPot(); await doBoil(); await doServe(); await doClean();
    await intro();
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.cookClass, kid, { timeout: 10000 });
    const s3 = await st();
    assert.deepEqual([s3.pos, s3.stars - s2.stars, s3.cook], [78, 3, null], '⭐3、清掉進度');
    // ---------- 2026-12-11 土島第 5 批：第 95 格綠洲餐廳（試玩 #resto-test 與主線）：拆 3 天；準備清單 7 項（沒做完不能勾、不能跳）、擺錯提示、到廚房掛工具、備料、菜單選做得出來的、掛招牌、找 3 個小問題；試營運點餐、煮一鍋盛兩碗、送到點餐的客人面前、收拾、擦桌子 ----------
    {
      const shot = async (n) => { if (process.env.RSHOT) await q.screenshot({ path: process.env.RSHOT + n + '.png' }); };
      const rtip = () => q.textContent('#resto [data-a=tip]');
      const talkTo = async (re) => { for (let i = 0; i < 300; i++) { const t = await q.evaluate(() => document.querySelector('#water-talk .we-line')?.textContent || ''); if (re.test(t)) return; if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child', { timeout: 2000 }).catch(() => {}); await q.waitForTimeout(60); } assert.fail('沒看到台詞 ' + re); };
      const rgive = async (id, t) => { await q.click(`#resto [data-drag=${id}] >> nth=0`, { force: true }); await q.click(`#resto ${t}`, { force: true }); };
      const rcheck = async (i) => { await q.waitForSelector(`#resto [data-ck="${i}"].ready`); await q.click(`#resto [data-ck="${i}"]`); await q.waitForSelector(`#resto [data-ck="${i}"].done`); };
      const ware = async () => { for (const k of ['bowl', 'bowl', 'spoon', 'spoon', 'napkin', 'napkin']) await rgive(k, `[data-ware=${k}] >> nth=0`); };
      const hang = async () => {
        await talkDone(); await q.waitForSelector('#kitchen'); await talkDone();
        assert.equal(await q.locator('#kitchen .kc-recipe').isVisible(), false, '整理廚房：不顯示食譜');
        await zone('prep');
        await give('knife', '[data-slot=board]'); assert.match(await tip(), /這裡不是放菜刀的地方/, '掛錯：提示看影子');
        for (const id of ['knife', 'ladle', 'board']) await give(id, `[data-slot=${id}]`);
        await talkDone(); await q.waitForSelector('#kitchen', { state: 'detached' });
      };
      const menuSignCheck = async () => {
        assert.equal(await q.locator('#resto [data-drag]').count(), 1, '菜單：只顯示做得出來的蔬菜湯（家長 12-12）');
        await rgive('soup', '[data-t=board]'); assert.equal(await q.locator('#resto .rs-card').count(), 1, '蔬菜湯卡貼上菜單板');
        await rcheck(4);
        await q.click('#resto [data-ck="4"]'); assert.match(await rtip(), /已經打勾了/);
        await rgive('sign', '[data-t=door]'); assert.equal(await q.textContent('#resto .rs-sign b'), '綠洲餐廳', '招牌寫上店名');
        await shot('sign');
        await rcheck(5);
        await talkDone();
        assert.equal(await q.locator('#resto .rs-dark').count(), 1, '最後檢查：燈沒開（畫面暗暗的）');
        await shot('check');
        await q.click('#resto [data-fix=none]', { force: true, position: { x: 30, y: 200 } }); assert.match(await rtip(), /沒問題/, '點錯地方：再找找看');
        await q.click('#resto [data-ck="6"]'); assert.match(await rtip(), /還有 3 個地方沒弄好/);
        for (const k of ['chair', 'peel', 'lamp']) await q.click(`#resto [data-fix=${k}]`, { force: true });
        assert.equal(await q.locator('#resto .rs-dark').count(), 0, '燈打開了');
        await rcheck(6);
      };
      const cleanUp = async () => {
        for (const id of ['bowlL', 'spoonL', 'bowlR', 'spoonR']) await rgive(id, '[data-t=sink]');
        await q.click('#resto [data-drag=rag]');
        assert.equal(await q.locator('#resto [data-hold=rag]').count(), 1, '抹布拿在手上');
        for (const k of [0, 1]) {
          const b = await q.locator(`#resto [data-stain="${k}"]`).boundingBox(), y = b.y + b.height / 2;
          await q.mouse.move(b.x + b.width / 2, y); await q.mouse.down();
          for (let i = 0; i < 4 && await q.$(`#resto [data-stain="${k}"]`); i++) { await q.mouse.move(b.x, y, { steps: 4 }); await q.mouse.move(b.x + b.width, y, { steps: 4 }); }
          await q.mouse.up();
        }
      };
      await q.goto(url + '#resto-test'); await q.reload(); await q.waitForSelector('#resto-menu');
      const before = await q.evaluate(() => localStorage.getItem('cgp-data'));
      await q.click('#resto-menu [data-go="1,0,3"]');
      await q.waitForFunction(() => /餐廳終於蓋好了/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
      await talkDone();
      // 第 1 天：1 擺桌椅
      assert.equal(await q.locator('#resto [data-ck]').count(), 7, '準備清單 7 項');
      await q.click('#resto [data-ck="0"]'); assert.match(await rtip(), /還沒擺到虛線/, '沒做完不能勾');
      await q.click('#resto [data-ck="2"]'); assert.match(await rtip(), /先做第 1 項「擺桌椅」/, '不能跳著做');
      await q.click('#resto [data-ck="5"]'); assert.match(await rtip(), /下次再做/, '第 2 天的項目：下次再做');
      await rgive('chair', '[data-slot=table]'); assert.match(await rtip(), /這是放桌子的位置/, '椅子放錯：提示');
      await rgive('table', '[data-slot=table]'); await rgive('chair', '[data-slot=chairL]'); await rgive('chair', '[data-slot=chairR]');
      await rcheck(0);
      // 2 準備餐具
      await rgive('spoon', '[data-ware=bowl] >> nth=0'); assert.match(await rtip(), /這裡不是放湯匙的地方/, '餐具放錯：看影子');
      await ware(); await shot('ware');
      await rcheck(1);
      // 3 整理廚房（沿用第 78 格的掛勾）
      await hang();
      await rcheck(2);
      // 4 備料（沿用第 78 格前 3 步）
      await talkDone(); await q.waitForSelector('#kitchen'); await talkDone();
      assert.equal(await q.locator('#kitchen [data-ck]').count(), 3, '備料：食譜只列 3 步');
      await doPick(); await doWash(); await doCut(false);
      await talkDone(); await q.waitForSelector('#kitchen', { state: 'detached' });
      await rcheck(3);
      await talkTo(/廚房和備料都準備好了/);   // 第 1 天結尾
      // 第 2 天：5 菜單、6 招牌、7 最後檢查
      await talkTo(/準備清單做了一半囉/); await talkDone();
      await menuSignCheck();
      await talkTo(/7 項全部打勾了/);   // 第 2 天結尾
      await talkTo(/開始試營運吧/); await talkDone();
      // 第 3 天：試營運
      await q.waitForSelector('#resto [data-bub=L]'); await shot('guests');
      await q.click('#resto [data-bub=L]'); await talkDone();
      assert.equal(await q.locator('#resto .rs-ord').count(), 2, '訂單卡 2 張');
      await q.click('#resto [data-bub=R]'); await talkDone();
      await talkDone(); await q.waitForSelector('#kitchen'); await talkDone();
      assert.equal(await q.locator('#kitchen [data-ck]').count(), 3, '試營運：做湯 3 步');
      await doPot(); await doBoil();
      await intro();
      assert.equal(await q.locator('#kitchen [data-t=bowl]').count(), 2, '盛兩碗');
      await q.waitForTimeout(600);
      for (let i = 0; i < 3; i++) { await give('ladle', '[data-t=pot]'); await give('ladle', '[data-bowl="0"]'); }
      await give('ladle', '[data-t=pot]'); await give('ladle', '[data-bowl="0"]'); assert.match(await tip(), /這碗已經滿了/, '滿了：盛到另一碗');
      await shot('bowls');
      for (let i = 0; i < 3; i++) { if (i) await give('ladle', '[data-t=pot]'); await give('ladle', '[data-bowl="1"]'); }
      await check(5);
      await talkDone(); await q.waitForSelector('#kitchen', { state: 'detached' });
      assert.match(await q.textContent('#resto .rs-orders'), /待送餐/, '訂單：待送餐');
      await rgive('soup', '[data-guest=L]'); await rgive('soup', '[data-guest=L]'); assert.match(await rtip(), /尼尼已經有湯了/, '送錯：已經有湯');
      await rgive('soup', '[data-guest=R]');
      assert.equal(await q.locator('#resto .rs-o img[src*=bowl_soup]').count(), 2, '送到桌上的是一碗湯（不是空碗）');
      await q.waitForFunction(() => /好好喝/.test(document.querySelector('#water-talk .we-line')?.textContent || '')); await shot('eat');
      await talkDone(); await talkDone();
      assert.match(await q.textContent('#resto .rs-orders'), /待收拾/, '訂單：待收拾');
      assert.equal(await q.locator('#resto .rs-o img[src*=bowl_used]').count(), 2, '吃完變髒碗');
      assert.equal(await q.locator('#resto .rs-t.pulse').count(), 4, '要收的碗、湯匙一閃一閃');
      await cleanUp();
      await q.waitForFunction(() => /試營運成功/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
      assert.equal(await q.locator('#resto .rs-ord.done').count(), 2, '兩張訂單都完成');
      await shot('done');
      await talkDone();
      // 試營運成功送 1 樣裝飾（家長 12-12）
      await q.waitForSelector('.rs-room');
      assert.match(await q.textContent('.rs-room [data-a=tip]'), /小莉送你一樣裝飾/, '送 1 樣裝飾');
      assert.equal(await q.locator('.rs-room .rs-good.gift').count(), 3, '每一款都免費可以挑');
      await q.click('.rs-room [data-tab=garland]'); await q.click('.rs-room [data-good=flags]');
      assert.match(await q.textContent('.rs-room [data-a=tip]'), /要選「.*」當謝禮嗎/, '2026-12-19 家長：先預覽，再按確定');
      assert.equal(await q.locator('.rs-room .rs-good.gift').count(), 3, '還沒確定：還可以換別款');
      await q.click('.rs-room [data-testid=rs-gift-ok]');
      assert.match(await q.textContent('.rs-room [data-a=tip]'), /已經擺進你的餐廳了/);
      assert.equal(await q.locator('.rs-room .rs-deco[data-deco=garland]').count(), 1, '彩旗掛上去了');
      assert.equal(await q.locator('.rs-room .rs-good.gift').count(), 0, '只送 1 樣');
      await q.click('.rs-room [data-good=lights]'); assert.match(await q.textContent('.rs-room [data-a=tip]'), /島幣還差 200 元/, '其他的要用島幣買（2026-12-20 每樣 200 元）');
      await q.click('.rs-room [data-a=exit]');
      await q.waitForSelector('#resto-menu:not([hidden])');
      // 我的餐廳試玩：有 400 元，買 2 樣就沒錢
      await q.click('#resto-menu [data-go=room]'); await q.waitForSelector('.rs-room');
      assert.match(await q.textContent('.rs-room [data-a=coin]'), /400 元/);
      await q.click('.rs-room [data-good=cactus]'); assert.match(await q.textContent('.rs-room [data-a=tip]'), /要花 200 元島幣買「開花仙人掌」嗎/);
      assert.equal(await q.locator('.rs-room .rs-deco.pv[data-deco=plant] img[src*=cactus]').count(), 1, '還沒買：先擺上去預覽');
      await q.click('.rs-room [data-buy=""]'); assert.match(await q.textContent('.rs-room [data-a=coin]'), /400 元/, '先不要：沒扣錢');
      assert.equal(await q.locator('.rs-room .rs-deco[data-deco=plant]').count(), 0, '先不要：預覽拿掉');
      await q.click('.rs-room [data-good=cactus]'); await q.click('.rs-room [data-buy=cactus]');
      assert.match(await q.textContent('.rs-room [data-a=coin]'), /200 元/, '買了扣 200 元');
      assert.equal(await q.locator('.rs-room .rs-deco[data-deco=plant] img[src*=cactus]').count(), 1, '買了直接擺上去');
      await q.click('.rs-room [data-good=cactus]'); assert.equal(await q.locator('.rs-room .rs-deco[data-deco=plant]').count(), 0, '再點一下拿下來');
      await q.click('.rs-room [data-a=exit]');
      await q.waitForSelector('#resto-menu:not([hidden])');
      await q.click('#resto-menu [data-go=exit]');
      assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '試玩不寫存檔');
      // 主線：第 95 格走到就停；第 1 天開頭卡片 → 做到一半離開記住 → 第 2 天（⭐3＋神奇骰子、劇情日）→ 第 3 天從收拾接著做（⭐3）
      const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小餐' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
        s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
        ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'list65', 'market65', 'cookPrep', 'cookClass'].forEach((k) => { p.story[k] = s.today(); }); p.earth = { intro: true, base: true, seen: {}, market: {}, split: true };
        for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
        p.bag.d6 = 10; p.bag.shield = 0; p.bag.magicDice = 0; s.setPlayerTile(a.id, 92); s.save(); return a.id; });
      const rst = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { pos: p.pos, d: [!!p.story.resto1, !!p.story.resto2, !!p.story.resto3], resto: p.earth.resto, dice: p.bag.magicDice, stars: s.getStarBalance(cid) }; }, kid);
      await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
      await q.evaluate(() => { const seq = [2.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
      await q.click('.dice-btn.d6');
      await q.waitForSelector('#earth-day [data-a=ok]', { timeout: 15000 });
      assert.match(await q.textContent('#earth-day'), /餐廳・第 1 天[\s\S]*擺桌椅/, '第 1 天開頭卡片');
      await q.click('#earth-day [data-a=ok]');
      await q.waitForSelector('#resto [data-a=exit]');
      assert.equal((await rst()).pos, 95, '走到就停');
      await q.waitForFunction((n) => new RegExp(n + '，餐廳終於蓋好了').test(document.querySelector('#water-talk .we-line')?.textContent || ''), '小餐');   // 叫孩子的名字
      await talkDone();
      await rgive('table', '[data-slot=table]'); await rgive('chair', '[data-slot=chairL]'); await rgive('chair', '[data-slot=chairR]'); await rcheck(0);
      await q.click('#resto [data-a=exit]');
      await q.waitForFunction(() => !document.getElementById('resto'));
      assert.deepEqual((await rst()).resto, { done: 1, t: 0 }, '中途離開：記住做到第 1 項');
      await q.click('.dice-btn.d6');
      await q.waitForSelector('#resto [data-a=exit]', { timeout: 15000 });
      assert.equal(await q.locator('#earth-day').count(), 0, '做到一半再來：不跳開頭卡片');
      await q.waitForFunction(() => /做到「擺桌椅」了/.test(document.querySelector('#water-talk .we-line')?.textContent || '')); await talkDone();
      assert.equal(await q.locator('#resto .rs-o img[src*=resto_table]').count(), 1, '擺好的桌子還在');
      await q.click('#resto [data-a=exit]'); await q.waitForFunction(() => !document.getElementById('resto'));
      // 跳到第 2 天（第 1 天的完成流程試玩已經測過）
      await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.story.resto1 = s.today(); p.earth.resto = { done: 4, t: 0 }; p.earth.restDate = '2000-01-01'; s.save(); }, kid);
      await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
      const s1 = await rst();
      await q.click('.dice-btn.d6');
      await q.waitForSelector('#earth-day [data-a=ok]', { timeout: 15000 });
      assert.match(await q.textContent('#earth-day'), /餐廳・第 2 天/, '第 2 天開頭卡片');
      await q.click('#earth-day [data-a=ok]');
      await q.waitForSelector('#resto'); await talkDone();
      await menuSignCheck();
      await talkDone();
      await q.waitForSelector('#earth-day [data-a=ok]');
      assert.match(await q.textContent('#earth-day'), /第 2 天完成[\s\S]*神奇骰子 ×1[\s\S]*下次出發：試營運/, '第 2 天完成卡片：神奇骰子');
      await q.click('#earth-day [data-a=ok]');
      const s2 = await rst();
      assert.deepEqual([s2.d, s2.stars - s1.stars, s2.dice - s1.dice, s2.resto], [[true, true, false], 3, 1, { done: 7, t: 0 }], '第 2 天 ⭐3＋神奇骰子 ×1');
      await q.waitForFunction(() => /今天的劇情冒險完成了！下次出發：餐廳試營運/.test(document.body.innerText), null, { timeout: 5000 });
      // 第 3 天：從收拾接著做（試營運做到第 3 段）
      await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.earth.resto = { done: 7, t: 3 }; p.earth.restDate = '2000-01-01'; s.save(); }, kid);
      await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
      await q.click('.dice-btn.d6');
      await q.waitForSelector('#resto [data-a=exit]', { timeout: 15000 });
      await talkDone(); await talkDone();
      await cleanUp();
      await q.waitForFunction(() => /試營運成功！謝謝你，小餐/.test(document.querySelector('#water-talk .we-line')?.textContent || ''));
      await talkDone();
      await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.resto3, kid, { timeout: 10000 });
      const s3 = await rst();
      assert.deepEqual([s3.pos, s3.stars - s2.stars, s3.resto], [95, 3, null], '第 3 天 ⭐3、清掉進度');
      // 試營運成功：送 1 樣裝飾（存檔）→ 主畫面「我的餐廳」→ 用島幣買、換
      await q.waitForSelector('.rs-room');
      await q.click('.rs-room [data-good=monstera]');
      assert.equal((await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).restoDeco.gift, kid)), false, '只是預覽：還沒送');
      await q.click('.rs-room [data-testid=rs-gift-ok]');
      const dk = () => q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return { coins: p.coins, d: p.restoDeco }; }, kid);
      assert.deepEqual((await dk()).d, { on: { plant: 'monstera', wall: null, garland: null }, own: ['monstera'], gift: true }, '送的裝飾存起來、擺上去');
      await q.click('.rs-room [data-a=exit]'); await q.waitForFunction(() => !document.querySelector('.rs-room'));
      await q.evaluate((cid) => window.__cgpStore.addCoins(cid, 206), kid);
      await q.goto(url + '#adventure-' + kid);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'five-lobby.png') }); await q.reload(); await q.waitForSelector('[data-testid=my-resto]');
      assert.match(await q.textContent('[data-testid=my-resto]'), /島幣 206 元/, '主畫面：我的餐廳＋島幣');
      await q.click('[data-testid=my-resto]'); await q.waitForSelector('.rs-room');
      assert.equal(await q.locator('.rs-room .rs-deco[data-deco=plant] img[src*=monstera]').count(), 1, '我的餐廳：擺著送的龜背芋');
      await q.click('.rs-room [data-tab=wall]'); await q.click('.rs-room [data-good=clock]'); await q.click('.rs-room [data-buy=clock]');
      await q.click('.rs-room [data-good=wreath]'); assert.match(await q.textContent('.rs-room [data-a=tip]'), /島幣還差 194 元/, '剩 6 元買不起');
      assert.deepEqual(await dk(), { coins: 6, d: { on: { plant: 'monstera', wall: 'clock', garland: null }, own: ['monstera', 'clock'], gift: true } }, '買太陽掛鐘扣 200 元、擺上去');
      await q.click('.rs-room [data-tab=plant]'); await q.click('.rs-room [data-good=monstera]');
      assert.equal((await dk()).d.on.plant, null, '拿下來也記住');
      await q.click('.rs-room [data-a=exit]'); await q.waitForFunction(() => !document.querySelector('.rs-room'));
      console.log('✔ 土島第 5 批：第 95 格綠洲餐廳（試玩＋主線）：準備清單 7 項（沒做完不能勾、不能跳、下次再做）、桌椅／餐具放錯提示、廚房掛工具（不顯示食譜）、備料 3 步、菜單只顯示做得出來的蔬菜湯、掛招牌（店名）、找 3 個小問題（燈、椅子、果皮）、試營運點餐（訂單卡）、煮一鍋盛兩碗（滿了提示）、送到點餐的客人（送錯提示）、收拾、擦桌子；主線開頭卡片、叫孩子名字、中途離開記住、第 2 天 ⭐3＋神奇骰子、第 3 天從收拾接著做 ⭐3；試營運成功送 1 樣裝飾、我的餐廳用島幣買、換裝飾');
      // ---------- 2026-12-20 我的餐廳 3a：進入今日冒險選餐廳日（星星換島嶼幣）→ 我的餐廳 → 萊莫超市採購 → 冰箱 ----------
      {
        const rk = await q.evaluate(() => {
          const s = window.__cgpStore, c = s.addChild({ name: '小餐' }), it = s.addItem({ kind: 'bonus', name: '餐廳日測試', points: 50 });
          s.recordItem(c.id, it.id);
          const p = s.getPlayer(c.id); p.earth.opened = true; p.story.resto3 = '2026-12-12'; p.restoDeco.gift = true;
          p.fridge = [{ id: 'milk', n: 1, d: 3 }]; s.save(); return c.id;
        });
        await q.goto(url + '#adventure-' + rk); await q.waitForSelector('[data-action=enter-adventure]');
        await q.evaluate(() => { window.__cgpRestoClosed = true; });   // 2026-12-22 已開放：自動測試設成還沒開放
        await q.click('[data-action=enter-adventure]'); await q.waitForSelector('.go-box');
        assert.equal(await q.locator('.go-box .go-day').count(), 0, '營業還沒開放：不能選餐廳日');
        await q.click('.go-box [data-no]');
        await q.evaluate(() => { delete window.__cgpRestoClosed; });
        await q.click('[data-action=enter-adventure]'); await q.waitForSelector('.go-box .go-day');
        assert.equal(await q.locator('.go-box .go-day input[value=adv]').isChecked(), true, '預設還是去冒險');
        assert.match(await q.textContent(`.go-box [data-day-for="${rk}"]`), /去冒險[\s\S]*開餐廳[\s\S]*星星換 🪙20 元（你有 0 元）/, '冒險日／餐廳日二選一，換多少錢');
        await q.click(`.go-box [data-day-for="${rk}"] [data-testid=pick-resto]`);
        await q.click('.go-box [data-yes]');
        await q.waitForSelector('[data-testid=resto-day]');
        assert.match(await q.textContent('.adv-status'), /餐廳日換到🪙20 元用掉 ⭐10/, '星星 10 顆換 20 元（最多 20 元）');
        assert.equal(await q.locator('a.map-cta').count(), 0, '餐廳日沒有「開始冒險」');
        if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'resto-day.png') });
        await q.click('.map-cta[data-action=my-resto]'); await q.waitForSelector('.rs-room [data-testid=rs-go-fridge]');
        await q.click('.rs-room [data-testid=rs-go-fridge]'); await q.waitForSelector('#pantry');
        assert.match(await q.textContent('#pantry [data-a=tip]'), /壞掉丟掉了：牛奶 1 份/, '放太久的牛奶丟掉');
        await q.click('#pantry [data-a=exit]'); await q.waitForSelector('.rs-room [data-testid=rs-go-shop]');
        await q.click('.rs-room [data-testid=rs-go-shop]'); await q.waitForSelector('#pantry [data-plus=egg]');
        await q.click('#pantry [data-plus=egg]');
        await q.click('#pantry [data-zone=grain]'); await q.click('#pantry [data-plus=flour]');
        assert.equal(await q.textContent('[data-testid=pn-total]'), '30');
        assert.match(await q.textContent('#pantry [data-a=tip]'), /總共 30 元，你只有 20 元/, '錢不夠提示');
        assert.ok(await q.locator('#pantry [data-a=pay]').isDisabled(), '錢不夠不能結帳');
        await q.click('#pantry [data-minus=flour]');
        if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'resto-shop.png') });
        await q.click('#pantry [data-a=pay]');
        await q.waitForFunction(() => /嗶！付了 18 元.*剩 2 元/.test(document.querySelector('#pantry [data-a=tip]').textContent));
        await q.click('#pantry [data-a=exit]'); await q.click('.rs-room [data-testid=rs-go-fridge]'); await q.waitForSelector('#pantry');
        assert.match(await q.textContent('#pantry'), /雞蛋還能放 3 天[\s\S]*6 份/, '冰箱：雞蛋 6 份');
        await q.click('#pantry [data-a=exit]'); await q.waitForSelector('.rs-room'); await q.click('.rs-room [data-a=exit]');
        assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.coins, p.restoDay.coins, p.fridge]; }, rk),
          [2, 20, [{ id: 'egg', n: 6, d: 1 }]], '存檔：島幣、冰箱');
        await q.evaluate((cid) => { window.__cgpRestoOpen = false; const s = window.__cgpStore; s.deleteChild(cid); s.save(); }, rk);
        console.log('✔ 我的餐廳 3a：營業開放前不能選餐廳日；進入今日冒險選 🎲 冒險日／🍽️ 餐廳日、星星換島嶼幣（顯示換幾元、你有幾元）；餐廳日沒有開始冒險、改去我的餐廳；冰箱壞掉提示；萊莫超市採購（分區、＋／－、錢不夠提示不能結帳、結帳放進冰箱）');
      }
      // ---------- 2026-12-12 小小職人：綠洲餐廳打工（試玩 5 種小狀況＋主線停在第 95 格小莉問）----------
      const jsay = () => q.evaluate(() => document.querySelector('#water-talk')?.textContent || '');
      const jgive = async (id, t) => { await q.click(`#resto [data-drag="${id}"] >> nth=0`, { force: true }); await q.click(`#resto ${t}`, { force: true }); };
      const jwipe = async () => {
        await q.click('#resto [data-drag=rag]');
        for (const k of [0, 1]) {
          if (!(await q.$(`#resto [data-stain="${k}"]`))) continue;
          const b = await q.locator(`#resto [data-stain="${k}"]`).boundingBox(), y = b.y + b.height / 2;
          await q.mouse.move(b.x + b.width / 2, y); await q.mouse.down();
          for (let i = 0; i < 4 && await q.$(`#resto [data-stain="${k}"]`); i++) { await q.mouse.move(b.x, y, { steps: 4 }); await q.mouse.move(b.x + b.width, y, { steps: 4 }); }
          await q.mouse.up();
        }
      };
      /** 打工從工作卡做到收下薪水：看畫面需要什麼就做什麼；第一次遇到的地方先故意做錯一次，確認有提示。回傳看到的小狀況 */
      const jobPlay = async (pay) => {
        await talkUntil('#resto [data-testid=job-card]');
        assert.match(await q.textContent('#resto [data-testid=job-card]'), /今天的工作.*(外場服務生|廚房幫手|收拾清潔)/, '工作卡');
        await q.click('#resto [data-testid=job-card] [data-a=go]');
        const [kind, ev] = (await q.getAttribute('#resto', 'data-job')).split(',');
        const seen = {}, wrong = {};
        const gs = () => q.$$eval('#resto [data-guest]', (a) => a.map((x) => [x.getAttribute('data-guest'), x.getAttribute('aria-label')]));
        for (let n = 0; n < 1500; n++) {
          if (!(await q.$('#resto'))) break;
          if (await q.$('#kitchen')) {   // 廚房幫手：沿用料理教室第 2～6 步；4 個碗只盛點的碗數
            const need = +(await q.getAttribute('#kitchen', 'data-need'));
            assert.equal(need, (await q.getAttribute('#resto', 'data-job')).split(',').slice(2).reduce((a, v) => a + +v, 0), '要盛的碗數＝點餐卡加起來');
            await talkDone(); await doWash(); await doCut(false); await doPot(); await doBoil();
            await intro(); await q.waitForTimeout(600);
            assert.equal(await q.locator('#kitchen [data-t=bowl]').count(), 4, '檯上有 4 個空碗');
            const scoop = async (k) => { await give('ladle', '[data-t=pot]'); await give('ladle', `[data-bowl="${k}"]`); };
            for (let k = 0; k < need; k++) await scoop(k);
            await give('ladle', '[data-t=pot]'); await give('ladle', `[data-bowl="${need}"]`);
            assert.match(await tip(), new RegExp('客人只點了 ' + need + ' 碗'), '盛太多碗：提示只要點的碗數');
            await give('ladle', '[data-bowl="0"]');
            for (let k = 0; k < need; k++) for (let i = k ? 1 : 2; i < 3; i++) await scoop(k);
            await check(5); await shot('job-kitchen');
            await talkDone(); await q.waitForSelector('#kitchen', { state: 'detached' }); seen.kitchen = need; continue;
          }
          if (await q.$('#resto [data-testid=job-pay]')) {
            assert.match(await q.textContent('#resto [data-testid=job-pay]'), new RegExp('島嶼幣 \\+' + pay + ' 元'), '發薪水');
            await q.click('#resto [data-testid=job-pay] [data-a=take]'); seen.pay = true; continue;
          }
          if (await q.$('#water-talk [data-talk]')) {
            const t = await jsay();
            if (/說什麼呢/.test(t) && !seen.spill) { seen.spill = true; await q.click('#water-talk .btn:has-text("怎麼這麼不小心")'); await q.waitForFunction(() => /不是故意的/.test(document.querySelector('#water-talk')?.textContent || '')); continue; }
            if (/要怎麼辦呢/.test(t) && !seen.forgot) { seen.forgot = true; await q.click('#water-talk .btn:has-text("自己留著")'); await q.waitForFunction(() => /不是我們的東西/.test(document.querySelector('#water-talk')?.textContent || '')); continue; }
            if (/沒有湯匙/.test(t)) seen.spoon = true;
            if (/有紙巾嗎/.test(t)) seen.napkin = true;
            if (/可以再來一碗嗎/.test(t)) seen.more = true;
            await q.click('#water-talk [data-talk]:last-child').catch(() => {}); await q.waitForTimeout(40); continue;
          }
          if (await q.$('#resto [data-drag^="g:"]')) {   // 帶位
            const id = await q.getAttribute('#resto [data-drag^="g:"] >> nth=0', 'data-drag'); await jgive(id, '[data-seat] >> nth=0'); seen.seat = true; continue;
          }
          if (await q.$('#resto [data-testid=order-pad]')) {   // 點餐：記幾碗
            const want = +(await q.getAttribute('#resto', 'data-ask'));
            if (!wrong.pad) { wrong.pad = true; await q.click(`#resto [data-pad="${want === 3 ? 1 : want + 1}"]`); assert.match(await q.textContent('#resto [data-a=tip]'), /不是這樣說的，再聽一次/, '點餐記錯：再聽一次'); continue; }
            await q.click(`#resto [data-pad="${want}"]`); seen.order = true; continue;
          }
          if (await q.$('#resto [data-bub]')) { await q.click('#resto [data-bub] >> nth=0', { force: true }); continue; }
          if (await q.$('#resto [data-testid=bill]')) {   // 結帳：算錢
            const tot = +(await q.getAttribute('#resto', 'data-bill')).split(',')[0];
            if (!wrong.bill) { wrong.bill = true; await q.click(`#resto [data-testid=bill] [data-sum]:not([data-sum="${tot}"]) >> nth=0`); assert.match(await q.textContent('#resto [data-a=tip]'), /20 元/, '算錯：提示一碗 20 元'); continue; }
            await q.click(`#resto [data-testid=bill] [data-sum="${tot}"]`); seen.bill = true; continue;
          }
          if (await q.$('#resto [data-testid=change]')) {   // 找錢
            let c = +(await q.getAttribute('#resto', 'data-bill')).split(',')[1];
            if (!wrong.chg) {
              wrong.chg = true; await q.click('#resto [data-testid=change] [data-a=chgok]');
              assert.match(await q.textContent('#resto [data-a=tip]'), /還不夠/, '找的錢不夠：提示');
              const over = Math.floor(c / 10) + 1;   // 2026-12-20 找錢變多（10～40 元）：多放一個 10 元一定太多
              for (let k = 0; k < over; k++) await q.click('#resto [data-coin="10"]');
              await q.click('#resto [data-a=chgok]');
              assert.match(await q.textContent('#resto [data-a=tip]'), /找太多了/, '找太多：提示');
              assert.match(await q.textContent('#resto [data-a=chg]'), new RegExp('×' + over), '同一種硬幣疊起來顯示×幾'); for (let k = 0; k < over; k++) await q.click('#resto [data-back="10"]');
            }
            for (const v of [10, 5, 1]) while (c >= v) { await q.click(`#resto [data-testid=change] [data-coin="${v}"]`); c -= v; }
            await q.click('#resto [data-testid=change] [data-a=chgok]'); seen.change = true; continue;
          }
          if (await q.$('#resto .rs-ord.want')) {   // 再來一碗：點點餐卡加一碗
            const name = ((await q.textContent('#resto [data-a=tip]')).match(/「(.+)」/) || [])[1];
            await q.click(`#resto .rs-ord:has-text("${name}")`); continue;
          }
          if (await q.$('#resto [data-drag=soup]')) {   // 送餐
            const t = await q.textContent('#resto [data-a=tip]'), g = await gs();
            const who = (t.match(/送到(.+)面前。$/) || [])[1];   // 補一碗、再來一碗：提示寫著送給誰
            let tgt = who && g.find((x) => x[1] === who);
            if (!tgt) {
              const ords = await q.$$eval('#resto [data-ord]', (a) => a.map((x) => [x.getAttribute('data-ord'), x.textContent]));
              const full = g.find((x) => ords.find((o) => o[0] === x[0] && /已送餐/.test(o[1])));
              if (full && !wrong.serve) { wrong.serve = true; await jgive('soup', `[data-guest="${full[0]}"]`); assert.match(await q.textContent('#resto [data-a=tip]'), /已經送齊了/, '送太多：提示看點餐卡'); continue; }
              tgt = g.find((x) => ords.find((o) => o[0] === x[0] && /待送餐/.test(o[1]))) || g[0];
            }
            await jgive('soup', `[data-guest="${tgt[0]}"]`); seen.serve = true; continue;
          }
          if (await q.$('#resto .rs-cab') && await q.$('#resto [data-guest]')) {   // 從餐具櫃拿湯匙／餐巾給客人
            const t = await q.textContent('#resto [data-a=tip]'), w = seen.spoon ? 'spoon' : 'napkin', tgt = (await gs()).find((x) => t.includes(x[1]));   // 客人說要湯匙還是紙巾（對話時記下來）
            if (!wrong.give) { wrong.give = true; await jgive('bowl', `[data-guest="${tgt[0]}"]`); assert.match(await q.textContent('#resto [data-a=tip]'), /要的不是碗/, '拿錯餐具：提示'); continue; }
            await jgive(w, `[data-guest="${tgt[0]}"]`); continue;
          }
          if (await q.$('#resto [data-drag=bag]')) { await jgive('bag', '[data-t=door2]'); seen.bag = true; continue; }
          if (await q.$('#resto [data-t=sink]')) { const id = await q.getAttribute('#resto .rs-cam [data-drag] >> nth=0', 'data-drag').catch(() => null); if (id) { await jgive(id, '[data-t=sink]'); seen.sink = true; continue; } }
          if (await q.$('#resto [data-drag=rag]')) { await jwipe(); seen.wipe = true; continue; }
          if (await q.$('#resto [data-ware]')) {
            const k = await q.getAttribute('#resto [data-ware] >> nth=0', 'data-ware');
            if (!wrong.ware) { wrong.ware = true; await jgive(k === 'bowl' ? 'spoon' : 'bowl', `[data-ware=${k}] >> nth=0`); assert.match(await q.textContent('#resto [data-a=tip]'), /看看影子的形狀/, '放錯櫃子：提示'); continue; }
            await jgive(k, `[data-ware=${k}] >> nth=0`); seen.shelf = true; continue;
          }
          await q.waitForTimeout(80);
        }
        assert.ok(seen.pay, '有發薪水（卡在：' + (await q.$('#resto') ? await q.textContent('#resto [data-a=tip]') + '｜' + await q.getAttribute('#resto', 'data-job') : '離開了') + '）');
        if (kind === 'waiter') assert.ok(seen.seat && seen.order && seen.serve && seen.bill, '外場服務生：帶位、點餐、送餐、結帳');
        else if (kind === 'kitchen') assert.ok(seen.kitchen >= 2 && seen.kitchen <= 3 && seen.serve, '廚房幫手：煮湯、盛 2～3 碗、送餐');
        else assert.ok(seen.sink && seen.wipe && seen.shelf, '收拾清潔：收碗、擦桌子、放回櫃子');
        assert.ok(seen[ev] || (ev === 'forgot' && seen.bag), '小狀況：' + ev);
        return { kind, ev };
      };
      await q.goto(url + '#resto-test'); await q.reload(); await q.waitForSelector('#resto-menu');
      const before2 = await q.evaluate(() => localStorage.getItem('cgp-data'));
      for (const [k, ev] of [['kitchen', 'spill'], ['clean', 'forgot'], ['waiter', 'spoon'], ['waiter', 'more'], ['kitchen', 'napkin']]) {
        await q.click(`#resto-menu [data-go="job,${k},${ev}"]`);
        const r = await jobPlay(10);
        assert.deepEqual([r.kind, r.ev], [k, ev], '試玩指定工作和小狀況');
        await q.waitForSelector('#resto-menu:not([hidden])', { timeout: 15000 });
      }
      await q.click('#resto-menu [data-go=exit]');
      assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before2, '打工試玩不寫存檔');
      // ---------- 2026-12-21 我的餐廳 3b：餐廳日 → 我的餐廳「開店營業」→ 開店準備（選菜、價格、份數）→（做菜遊戲另外測，這裡跳過）→ 帶位、點餐、送餐、結帳找錢、收拾 → 結算 ----------
      {
        const bk = await q.evaluate(() => {
          window.__cgpRestoOpen = true; window.__cgpBizCookDone = true;
          const s = window.__cgpStore, c = s.addChild({ name: '小營' }), it = s.addItem({ kind: 'bonus', name: '營業測試', points: 50 });
          s.recordItem(c.id, it.id);
          const p = s.getPlayer(c.id); p.earth.opened = true; p.story.resto3 = '2026-12-12'; p.restoDeco.gift = true;
          s.settleToday(c.id); s.chooseRestoDay(c.id);
          p.fridge = [{ id: 'carrot', n: 1, d: 0 }, { id: 'potato', n: 1, d: 0 }, { id: 'tomato', n: 1, d: 0 }, { id: 'milk', n: 6, d: 0 }, { id: 'ice', n: 6, d: 0 }];
          p.specials.teabag = 1; p.specials.pearl = 1;
          p.bizRep = 1; p.restoDeco.own = ['monstera', 'wreath', 'flags']; p.restoDeco.on = { plant: 'monstera', wall: 'wreath', garland: 'flags' };   // 家長 12-21：口碑好、裝飾擺滿 → 第一批客人進門會誇
          s.save(); return c.id;
        });
        await q.goto(url + '#adventure-' + bk); await q.waitForSelector('.map-cta[data-action=my-resto]');
        await q.click('.map-cta[data-action=my-resto]'); await q.waitForSelector('.rs-room [data-testid=rs-go-biz]');
        assert.match(await q.textContent('.rs-room [data-testid=rs-go-biz]'), /開店營業/);
        await q.click('.rs-room [data-testid=rs-go-biz]'); await q.waitForSelector('#biz [data-dish=soup]');
        assert.match(await q.textContent('#biz [data-dish=bbq]'), /材料不夠/, '烤肉開放了，但冰箱沒雞肉：材料不夠');
        assert.equal(await q.isChecked('#biz [data-on=soup]'), true);
        assert.equal(await q.textContent('[data-testid=bz-n-tea]'), '3', '奶茶：牛奶 6 份只夠 3 杯');
        await q.click('#biz [data-n="tea:1"]');
        assert.match(await q.textContent('#biz [data-a=tip]'), /只夠做 3 份/, '做太多：材料不夠提示');
        await q.click('#biz [data-lv="soup:0"]'); await q.click('#biz [data-n="soup:-1"]'); await q.click('#biz [data-n="soup:-1"]');
        assert.equal(await q.textContent('[data-testid=bz-n-soup]'), '4');
        if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'biz-plan.png') });
        assert.match(await q.textContent('#biz [data-testid=biz-rep]'), /口碑：好評！上次客人的小狀況處理得很好，今天會多來 1 位客人/, '3c：準備畫面看得到口碑（好評）');
        // 3c：固定今天的小狀況＝再多點 1 份（家長 12-21；有剩的那道菜）：點餐卡加 1 份 → 再送 → 結帳算 2 份（先點錯一次 → 口碑沒加分）
        await q.evaluate(() => {
          const s = window.__cgpStore, o = s.bizStart;
          s.bizStart = function () {
            const r = o.apply(this, arguments);
            if (r.ok) {
              const b = r.biz; b.guests.forEach((y) => { delete y.n; });   // 開店時如果剛好抽到「再多點 1 份」，先拿掉，只留這裡指定的
              const spare = (x) => x && x.dish && b.menu[x.dish].n > b.guests.filter((y) => y.dish === x.dish).length;
              const mate = (k) => b.guests[k % 2 ? k - 1 : k + 1];   // 同一批的另一位（兩位兩位進來）
              let i = b.guests.findIndex((x, k) => spare(x) && mate(k) && mate(k).dish);   // 同一批另一位也有點餐卡 → 可以先點錯
              if (i < 0) i = b.guests.findIndex((x) => spare(x));
              if (i < 0) { i = b.guests.findIndex((x) => x.dish); b.menu[b.guests[i].dish].n++; window.__bizBump = b.guests[i].dish; }   // 客人剛好把有買的菜都買光：測試多放 1 份
              const x = b.guests[i]; x.n = 2; x.paid = x.price * 2 <= 50 ? 50 : 100; b.ev = { kind: 'more', i, extra: true }; this.save();
            }
            s.bizStart = o; return r;
          };
        });
        await q.click('#biz [data-a=go]');
        await q.waitForSelector('#resto[data-biz]', { timeout: 15000 });
        const st0 = await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return { b: p.biz, coins: p.coins, fridge: p.fridge }; }, bk);
        const bump = await q.evaluate(() => window.__bizBump || '');   // 測試多放的 1 份（上面）
        assert.deepEqual([st0.b.menu.soup.price, st0.b.menu.soup.n - (bump === 'soup'), st0.b.menu.tea.price, st0.b.menu.tea.n - (bump === 'tea')], [15, 4, 25, 3], '菜單：湯便宜 15 元 4 碗、奶茶普通 25 元 3 杯');
        assert.deepEqual(st0.fridge, [{ id: 'ice', n: 3, d: 0 }], '開店扣材料：湯一鍋、奶茶 3 杯（牛奶 6、冰塊 3）');
        const names = { 土島田園蔬菜湯: 'soup', 黃金珍珠奶茶: 'tea' }, seen = {}, wrong = {};
        const gs = () => q.$$eval('#resto [data-guest]', (a) => a.map((x) => [x.getAttribute('data-guest'), x.getAttribute('aria-label')]));
        for (let n = 0; n < 2000 && !(await q.$('#biz [data-testid=biz-result]')); n++) {
          if (await q.$('#water-talk [data-talk]')) { const t = await jsay(); if (/太貴了|賣完/.test(t)) seen.left = true; if (/聽說這家店服務不錯/.test(t)) seen.praiseRep = true; if (/這家店好漂亮呀/.test(t)) seen.praiseDeco = true; await q.click('#water-talk [data-talk]:last-child').catch(() => {}); await q.waitForTimeout(40); continue; }
          if (!(await q.$('#resto'))) { await q.waitForTimeout(80); continue; }
          if (await q.$('#resto [data-drag^="g:"]')) { const id = await q.getAttribute('#resto [data-drag^="g:"] >> nth=0', 'data-drag'); await jgive(id, '[data-seat] >> nth=0'); seen.seat = true; continue; }
          if (await q.$('#resto [data-testid=order-pad]')) {
            const want = await q.getAttribute('#resto', 'data-ask');
            if (!wrong.pad) { wrong.pad = true; await q.click(`#resto [data-pad="${want === 'soup' ? 'tea' : 'soup'}"]`); assert.match(await q.textContent('#resto [data-a=tip]'), /不是點這個，再聽一次/, '點餐記錯：再聽一次'); continue; }
            await q.click(`#resto [data-pad="${want}"]`); seen.order = true; continue;
          }
          if (await q.$('#resto [data-bub]')) { await q.click('#resto [data-bub] >> nth=0', { force: true }); continue; }
          if (await q.$('#resto .rs-ord.want')) {   // 3c 再多點 1 份：點那位客人的點餐卡（先點錯另一張）
            const mi = await q.evaluate((cid) => { const b = window.__cgpStore.getPlayer(cid).biz; return b.guests[b.ev.i].g; }, bk);
            const cards = await q.$$eval('#resto [data-ord]', (a, g) => a.map((x) => [x.getAttribute('data-ord'), x.querySelector('img').getAttribute('src').includes(g)]), mi);
            const bad = cards.find((c) => !c[1]), good = cards.find((c) => c[1]);
            if (!wrong.ord && bad) { wrong.ord = true; await q.click(`#resto [data-ord="${bad[0]}"]`); assert.match(await q.textContent('#resto [data-a=tip]'), /要再多點 1 份喔/, '點錯點餐卡：提示'); continue; }
            await q.click(`#resto [data-ord="${good[0]}"]`); seen.ev = true; continue;
          }
          if (await q.$('#resto [data-testid=bill]')) {
            const tot = +(await q.getAttribute('#resto', 'data-bill')).split(',')[0];
            if (/吃了 2 份/.test(await q.textContent('#resto [data-testid=bill]'))) {   // 多點 1 份：算成 1 份是錯的
              seen.bill2 = true;
              if (!wrong.bill2) { wrong.bill2 = true; await q.click(`#resto [data-testid=bill] [data-sum="${tot / 2}"]`); assert.match(await q.textContent('#resto [data-a=tip]'), new RegExp('吃了 2 份，' + tot / 2 + '＋' + tot / 2 + '＝' + tot + ' 元'), '算成 1 份：提示 2 份要加起來'); continue; }
              await q.click(`#resto [data-testid=bill] [data-sum="${tot}"]`); continue;
            }
            if (!wrong.bill) { wrong.bill = true; await q.click(`#resto [data-testid=bill] [data-sum]:not([data-sum="${tot}"]) >> nth=0`); assert.match(await q.textContent('#resto [data-a=tip]'), new RegExp('一份 ' + tot + ' 元'), '算錯：提示菜單上的價錢'); continue; }
            await q.click(`#resto [data-testid=bill] [data-sum="${tot}"]`); seen.bill = true; continue;
          }
          if (await q.$('#resto [data-testid=change]')) {
            let c = +(await q.getAttribute('#resto', 'data-bill')).split(',')[1];
            for (const v of [10, 5, 1]) while (c >= v) { await q.click(`#resto [data-testid=change] [data-coin="${v}"]`); c -= v; }
            await q.click('#resto [data-testid=change] [data-a=chgok]'); seen.change = true; continue;
          }
          if (await q.$('#resto [data-drag^="dish:"]') && await q.$('#resto [data-guest]')) {
            const ords = await q.$$eval('#resto [data-ord]', (a) => a.map((x) => [x.getAttribute('data-ord'), x.textContent]));
            const tgt = (await gs()).find((g) => ords.find((o) => o[0] === g[0] && /待送餐/.test(o[1])));
            if (!tgt) { await q.waitForTimeout(80); continue; }
            const dn = ords.find((o) => o[0] === tgt[0])[1].match(/：(.+?)( ×\d)?待送餐/)[1], d = names[dn];
            if (!wrong.serve && await q.$(`#resto [data-drag="dish:${d === 'soup' ? 'tea' : 'soup'}"]`)) { wrong.serve = true; await jgive(`dish:${d === 'soup' ? 'tea' : 'soup'}`, `[data-guest="${tgt[0]}"]`); assert.match(await q.textContent('#resto [data-a=tip]'), /點的是「/, '送錯菜：提示看點餐卡'); continue; }
            await jgive(`dish:${d}`, `[data-guest="${tgt[0]}"]`); seen.serve = true;
            if (SHOT_DIR && !seen.shot) { seen.shot = true; await q.screenshot({ path: path.join(SHOT_DIR, 'biz-serve.png') }); }
            continue;
          }
          if (await q.$('#resto [data-t=sink]')) { const id = await q.getAttribute('#resto .rs-cam [data-drag] >> nth=0', 'data-drag').catch(() => null); if (id) { await jgive(id, '[data-t=sink]'); seen.sink = true; continue; } }
          if (await q.$('#resto [data-drag=napkin]') && await q.$('#resto [data-guest]')) {   // 3c 小狀況：要紙巾
            if (!wrong.ware) { wrong.ware = true; await jgive('spoon', '[data-guest] >> nth=0'); assert.match(await q.textContent('#resto [data-a=tip]'), /不是湯匙|需要喔/, '拿錯餐具：提示'); continue; }
            for (const sd of ['L', 'R']) if (await q.$('#resto [data-drag=napkin]') && await q.$(`#resto [data-guest="${sd}"]`)) await jgive('napkin', `[data-guest="${sd}"]`);
            seen.ev = true; continue;
          }
          if (await q.$('#resto [data-drag=rag]')) { await jwipe(); seen.ev = true; continue; }
          if (await q.$('#resto [data-drag=bag]')) { await jgive('bag', '[data-t=door2]'); seen.ev = true; continue; }
          await q.waitForTimeout(80);
        }
        assert.ok(await q.$('#biz [data-testid=biz-result]'), '營業完到結算（卡在：' + (await q.$('#resto') ? await q.textContent('#resto [data-a=tip]') : '') + '）');
        assert.ok(seen.seat && seen.order && seen.serve && seen.bill, '帶位、點餐、送餐、結帳');
        const st1 = await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return { b: p.biz, coins: p.coins }; }, bk);
        const inc = st1.b.guests.filter((x) => x.served).reduce((t, x) => t + x.price * (x.n || 1), 0);
        assert.deepEqual([st1.b.done, st1.b.result.income, st1.coins - st0.coins], [true, inc, inc - Math.min(5, inc)], '收入－水電瓦斯放進島嶼幣');
        const txt = await q.textContent('#biz [data-testid=biz-result]');
        assert.match(txt, new RegExp('收入＋' + inc + ' 元[\\s\\S]*水電＋瓦斯－' + Math.min(5, inc) + ' 元'), '結算畫面');
        assert.ok(seen.praiseRep && seen.praiseDeco, '口碑好：「聽說這家店服務不錯！」；裝飾擺滿：「這家店好漂亮呀！」');
        assert.deepEqual([st1.b.rep, st1.b.deco], [true, true]);
        assert.ok(seen.ev && seen.bill2, '3c：遇到客人小狀況（再多點 1 份、結帳算 2 份）');
        // 那一批只有 1 位客人時沒有別張點餐卡可以點錯 → 第一次就做對
        assert.deepEqual([st1.b.ev.kind, st1.b.ev.ok, st1.b.result.rep], wrong.ord ? ['more', false, 0] : ['more', true, 1], wrong.ord ? '點錯點餐卡一次 → 不算第一次就做對、口碑沒加分' : '第一次就做對 → 口碑好評');
        assert.match(await q.textContent('#biz [data-testid=biz-ev]'), /要再多點 1 份/);
        assert.match(await q.textContent('#biz [data-testid=biz-rep]'), wrong.ord ? /還沒有加分/ : /好評/);
        const sw = st1.b.result.swap;
        assert.ok(sw && ['milk', 'carrot', 'potato', 'tomato', 'mushroom', 'apple'].includes(sw.id), '做了 7 份、最多 5 位客人：一定有賣不完的 → 跟萊莫換材料');
        assert.match(await q.textContent('#biz [data-testid=biz-swap]'), new RegExp('萊莫：沒賣完的菜給我吧！我跟你換 .*' + sw.name));
        assert.ok(await q.evaluate(([cid, id]) => window.__cgpStore.getPlayer(cid).fridge.some((x) => x.id === id), [bk, sw.id]), '換到的材料放進冰箱');
        if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'biz-result.png') });
        await q.click('#biz [data-a=exit2]');
        await q.waitForSelector('.rs-room [data-testid=rs-go-biz]');
        assert.match(await q.textContent('.rs-room [data-testid=rs-go-biz]'), /看今天的結算/, '營業完：只能看結算');
        await q.click('.rs-room [data-a=exit]');
        await q.evaluate((cid) => { window.__cgpRestoOpen = false; window.__cgpBizCookDone = false; const s = window.__cgpStore; s.deleteChild(cid); s.save(); }, bk);
        console.log('✔ 我的餐廳 3b 營業：餐廳日開店準備（烤肉沒材料提示、材料不夠提示、選價格、份數）、開店扣材料；帶位、聽客人點什麼並記在點餐卡（記錯再聽一次）、從出餐台送菜（送錯提示）、結帳算錢（算錯提示菜單價錢）找錢、收拾湯碗；結算（收入－水電瓦斯 5 元放進島嶼幣）、營業完只能看結算；3c 口碑（準備畫面、結算；口碑好、裝飾擺滿第一批客人進門會誇）、客人小狀況再多點 1 份（點餐卡加 1 份、再送、結帳算 2 份；點錯 → 口碑沒加分）、沒賣完的菜跟萊莫換材料放進冰箱');
      }
      // ---------- 2026-12-22 綠洲餐廳試玩「我的餐廳營業」：指定小狀況（問廁所、再多點 1 份）、口碑好＋裝飾擺滿聽誇獎；用暫存資料，不動孩子的存檔 ----------
      {
        const before = await q.evaluate(() => JSON.stringify(window.__cgpStore.data));
        const DISH_N = await q.evaluate(() => Object.fromEntries(Object.entries(window.CGPGame.BIZ.DISHES).map(([k, v]) => [k, v.name])));
        const playBiz = async (kind) => {
          await q.goto(url + '#home'); await q.goto(url + '#resto-test'); await q.waitForSelector('[data-testid=rs-biz-' + kind + ']');
          await q.click('[data-testid=rs-biz-' + kind + ']'); await q.waitForSelector('#biz [data-a=go]');
          await q.click('#biz [data-a=go]'); await q.waitForSelector('#resto[data-biz]', { timeout: 15000 });
          const seen = { talk: [] };
          for (let n = 0; n < 2500 && !(await q.$('#biz [data-testid=biz-result]')); n++) {
            if (await q.$('#water-talk [data-talk]')) {
              seen.talk.push(await jsay());
              const good = await q.$('#water-talk [data-talk]:has-text("在後面"), #water-talk [data-talk]:has-text("對不起"), #water-talk [data-talk]:has-text("有沒有弄濕"), #water-talk [data-talk]:has-text("追出去")');
              await (good ? good.click() : q.click('#water-talk [data-talk]:last-child')).catch(() => {}); await q.waitForTimeout(40); continue;
            }
            if (!(await q.$('#resto'))) { await q.waitForTimeout(80); continue; }
            if (await q.$('#resto [data-drag^="g:"]')) { const id = await q.getAttribute('#resto [data-drag^="g:"] >> nth=0', 'data-drag'); await jgive(id, '[data-seat] >> nth=0'); continue; }
            if (await q.$('#resto [data-testid=order-pad]')) { await q.click(`#resto [data-pad="${await q.getAttribute('#resto', 'data-ask')}"]`); continue; }
            if (await q.$('#resto [data-bub]')) { await q.click('#resto [data-bub] >> nth=0', { force: true }); continue; }
            if (await q.$('#resto .rs-ord.want')) {
              const g = await q.evaluate(() => [...document.querySelectorAll('#resto [data-ord]')].map((x) => x.getAttribute('data-ord')));
              for (const sd of g) if (await q.$('#resto .rs-ord.want')) await q.click(`#resto [data-ord="${sd}"]`);
              continue;
            }
            if (await q.$('#resto [data-testid=bill]')) { seen.bill2 = seen.bill2 || /吃了 2 份/.test(await q.textContent('#resto [data-testid=bill]')); await q.click(`#resto [data-testid=bill] [data-sum="${(await q.getAttribute('#resto', 'data-bill')).split(',')[0]}"]`); continue; }
            if (await q.$('#resto [data-testid=change]')) { let c = +(await q.getAttribute('#resto', 'data-bill')).split(',')[1]; for (const v of [10, 5, 1]) while (c >= v) { await q.click(`#resto [data-testid=change] [data-coin="${v}"]`); c -= v; } await q.click('#resto [data-testid=change] [data-a=chgok]'); continue; }
            if (await q.$('#resto [data-drag^="dish:"]') && await q.$('#resto [data-guest]')) {   // 送菜：看點餐卡（菜名 → 代號）
              const ords = await q.$$eval('#resto [data-ord]', (a) => a.map((x) => [x.getAttribute('data-ord'), x.textContent]));
              const gs = await q.$$eval('#resto [data-guest]', (a) => a.map((x) => x.getAttribute('data-guest')));
              const tgt = gs.find((g) => ords.find((o) => o[0] === g && /待送餐/.test(o[1])));
              if (!tgt) { await q.waitForTimeout(80); continue; }
              const dn = ords.find((o) => o[0] === tgt)[1].match(/：(.+?)( ×\d)?待送餐/)[1];
              const d = Object.keys(DISH_N).find((k) => DISH_N[k] === dn);
              await jgive('dish:' + d, `[data-guest="${tgt}"]`); continue;
            }
            if (await q.$('#resto [data-t=sink]')) { const id = await q.getAttribute('#resto .rs-cam [data-drag] >> nth=0', 'data-drag').catch(() => null); if (id) { await jgive(id, '[data-t=sink]'); continue; } }
            if (await q.$('#resto [data-drag=napkin]') && await q.$('#resto [data-guest]')) { for (const sd of ['L', 'R']) if (await q.$('#resto [data-drag=napkin]') && await q.$(`#resto [data-guest="${sd}"]`)) await jgive('napkin', `[data-guest="${sd}"]`); continue; }
            if (await q.$('#resto [data-drag=rag]')) { await jwipe(); continue; }
            if (await q.$('#resto [data-drag=bag]')) { await jgive('bag', '[data-t=door2]'); continue; }
            await q.waitForTimeout(80);
          }
          assert.ok(await q.$('#biz [data-testid=biz-result]'), '營業試玩 ' + kind + ' 到結算');
          seen.result = await q.textContent('#biz [data-testid=biz-result]');
          await q.click('#biz [data-a=exit2]'); await q.waitForSelector('#resto-menu:not([hidden])');
          return seen;
        };
        const t1 = await playBiz('toilet');
        assert.ok(t1.talk.some((t) => /請問廁所在哪裡/.test(t)), '試玩：客人問廁所');
        assert.match(t1.result, /問廁所在哪裡・處理得很好/);
        const t2 = await playBiz('more');
        assert.ok(t2.talk.some((t) => /我要再多點 1 份/.test(t)), '試玩：客人要再多點 1 份');
        assert.ok(t2.bill2, '冰箱放滿、菜有剩：結帳算 2 份');
        const t3 = await playBiz('praise');
        assert.ok(t3.talk.some((t) => /聽說這家店服務不錯/.test(t)) && t3.talk.some((t) => /這家店好漂亮呀/.test(t)), '試玩：口碑好、裝飾擺滿，客人進門誇獎');
        await q.click('#resto-menu [data-go=exit]');
        assert.equal(await q.evaluate(() => JSON.stringify(window.__cgpStore.data)), before, '營業試玩不動孩子的存檔');
        console.log('✔ 綠洲餐廳試玩「我的餐廳營業」：指定小狀況（問廁所、再多點 1 份結帳算 2 份）、口碑好＋裝飾擺滿聽客人誇獎；暫存資料不動存檔');
      }
      // 主線：第 95 格三天做完、停在第 95 格 → 小莉問；下次再說 → 不開始；好 → 打工 → 10 元島嶼幣；同一天不再問
      const jst = () => q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return { pos: p.pos, coins: p.coins, job: p.job, n: p.jobCount.resto }; }, kid);
      const restoAsk = async () => {
        await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 92); s.save(); }, kid);
        await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
        await q.evaluate(() => { const seq = [2.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
        await q.click('.dice-btn.d6');
        await q.waitForFunction(() => /要不要來餐廳幫忙/.test(document.querySelector('#water-talk')?.textContent || ''), null, { timeout: 15000 });
        assert.equal((await jst()).pos, 95, '停在第 95 格');
        assert.match(await jsay(), /小餐！今天要不要來餐廳幫忙？做完有島嶼幣 10 元/, '小莉叫孩子的名字');
      };
      const c0 = (await jst()).coins;
      await restoAsk();
      await q.click('#water-talk .btn:not(.primary)');   // 下次再說
      await q.waitForFunction(() => !document.getElementById('water-talk'));
      assert.equal((await jst()).job, null, '不打工：沒有開始');
      await restoAsk();
      await q.click('#water-talk .btn.primary');   // 好，我來幫忙！
      await q.waitForSelector('#resto', { timeout: 15000 });
      const jr = await jobPlay(10);
      assert.equal((await jst()).job.kind, jr.kind, '小莉隨機指派，存起來');
      for (let i = 0; i < 200 && await q.$('#resto'); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child').catch(() => {}); await q.waitForTimeout(60); }
      await q.waitForFunction(([cid, n]) => window.__cgpStore.getPlayer(cid).coins === n, [kid, c0 + 10], { timeout: 10000 });
      const j2 = await jst();
      assert.deepEqual([j2.coins - c0, j2.job.paid, j2.n], [10, true, 1], '做完：島嶼幣 +10、今天打過工');
      await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 92); s.save(); }, kid);
      await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
      await q.evaluate(() => { const seq = [2.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
      await q.click('.dice-btn.d6');
      await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 95, kid, { timeout: 15000 });
      await q.waitForTimeout(1500);
      assert.ok(!/要不要來餐廳幫忙/.test(await jsay()), '今天打過工：不再問');
      console.log('✔ 小小職人：綠洲餐廳打工（試玩外場服務生、廚房幫手（洗菜、切菜、煮湯、4 個碗只盛點的 2～3 碗）、收拾清潔＋5 種小狀況：湯撒了要擦、客人忘了東西、少給了湯匙、客人要再來一碗、客人要紙巾；點餐記錯、算錯、找錢不夠／太多、送太多、拿錯餐具、櫃子放錯都有提示；主線停在第 95 格小莉問、下次再說、隨機指派、10 元島嶼幣、每天 1 次）');
    }
    await c.close();
    console.log('✔ 土島第 4 批：第 78 格小莉的料理教室（試玩＋主線）：食譜 7 步（沒做完不能勾、不能跳步）、冰箱拿錯提示看食譜（看食譜按鈕：食材＋步驟）、去錯地方提示、洗菜、拿菜刀、削皮刀沿虛線切 3 刀（沒拿刀提醒）、漏掉食材提示、煮（還沒好提醒、自己關火）、空湯杓提示、盛 3 杓、清潔歸位（影子放錯提示）、結尾 4 碗湯；從中間開始；主線中途離開記住第幾步、接著做；拆 2 天（開頭／完成卡片、第 1 天到切菜 ⭐3＋劇情日、隔天下鍋到清潔 ⭐3）');
  }
  // ---------- 2026-12-13 土島第 97 格「開幕大餐尋寶書」（js/book.js）：試玩 #trip-test 不寫存檔（火島頁走完翻到水島頁）；主線走到第 97 格打開書 → 小莉送書 → 碎片傳送 → 書上擲 6 面骰（只能用 6 面骰）→ 目標食材格（火島第 10 格）一定停、夾火山岩板 ⭐3 → 小遊戲格 → 第 15 格潛水艇下潛（圓窗變暗）→ 翻到水島頁 → 抓章魚 → 浮出水面 → 木島頁（撿魔法木棍、爬樹洞 12 層，中途離開從第 6 層接著爬、松鼠的榛果、樹冠寶箱、金色魔法隧道）→ 金島頁還沒做好，第 97 格照舊往前；背包看尋寶書 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, story: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true;
      window.__cgpWakeFast = true; window.__cgpWakePlan = { green: ['face', 'shoes'], refuse: Array(40).fill(true) }; });   // 幫小齒起床：快轉、小齒每次都抗拒（沒拖延的嚴重遲到＝耐心獎勵）
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const lines = [];
    const shot = async (n) => { if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, n + '.png') }); };
    const tsay = () => q.evaluate(() => { const w = document.querySelector('#water-talk'); return w ? (w.querySelector('.we-who')?.textContent || '') + '：' + (w.querySelector('.we-line')?.textContent || '') : ''; });
    const claw = async () => q.evaluate(() => { const r = document.querySelector('[data-testid=fcl-aim]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    async function flyTo(x, y) { const [cx, cy] = await claw(); await q.mouse.move(cx, cy); await q.mouse.down(); await q.mouse.move(x, y, { steps: 6 }); await q.mouse.up(); }
    async function press(id, re) { await q.click('[data-testid=' + id + ']'); await q.waitForFunction((src) => new RegExp(src).test(document.querySelector('#fcl-say').textContent), re.source, { timeout: 6000 }); }
    /** 岩板停住時，挑一塊在畫面中間（10%～85%，避開右下角裝載車）的 */
    async function pick(sel) {
      let k = null;
      for (let i = 0; i < 60 && k === null; i++) {   // 沒有就讓岩漿流一下，等它漂過來
        k = await q.$$eval(sel, (a) => { const e = a.find((x) => { const v = parseFloat(x.style.left); return v > 10 && v < (parseFloat(x.style.top) > 60 ? 55 : 85); }); return e ? e.getAttribute('data-k') : null; });
        if (k === null) { await q.evaluate(() => { window.__cgpLavaSpeed = 1; }); await q.waitForTimeout(300); await q.evaluate(() => { window.__cgpLavaSpeed = 0; }); await q.waitForTimeout(50); }
      }
      assert.ok(k !== null, '畫面中間有 ' + sel);
      return q.locator(`[data-testid=fcl-piece][data-k="${k}"]`).boundingBox();
    }
    let hunts = 0, rolled = 0, rollBook = true, winSeen = false, climbs = 0, nuts = 0, tunnel = 0, wakes = 0, flights = 0;
    const wakeOpt = {};
    /** 一路往下演：卡片按確定、對話按繼續、碎片點一下、娃娃機夾 3 塊（stop＝遇到這個選擇器就停） */
    async function play(stop) {
      for (const t0 = Date.now(); Date.now() - t0 < 600000;) {   // 試玩一次演三頁（火島、水島、木島），用時間限制
        if (stop && await q.$(stop)) return;
        if (await q.$('.bk-card [data-a=ok]')) { lines.push('書卡：' + (await q.textContent('.bk-card h2'))); await shot('book-card-' + lines.length); await q.click('.bk-card [data-a=ok]'); await q.waitForTimeout(80); continue; }
        if (await q.$('[data-testid=tp2-window]') && !(await q.$('#water-talk'))) { winSeen = true; }
        if (rollBook && await q.$('#book [data-testid=bk-roll]:not([disabled])') && !(await q.$('#fire-s5, #water-talk'))) {
          const t = await q.textContent('[data-testid=bk-roll]');
          if (/開始小遊戲/.test(t)) return 'mg';
          await q.click('[data-testid=bk-roll]'); rolled++; await q.waitForTimeout(120); continue;
        }
        if (await q.$('#earth-day')) { lines.push('卡片：' + (await q.textContent('#earth-day h2'))); await q.click('#earth-day [data-a=ok]'); await q.waitForTimeout(80); continue; }
        if (await q.$('#water-talk [data-talk]')) { const t = await tsay(); if (lines[lines.length - 1] !== t) lines.push(t); await q.click('#water-talk [data-talk]:last-child').catch(() => {}); await q.waitForTimeout(60); continue; }
        if (await q.$('#wake')) { wakes++; await wakeStep(q, wakeOpt); continue; }   // 2026-12-14 金島頁第 10 格：幫小齒起床（快轉）
        if (await q.$('#fs5-card-ok')) { lines.push('卡片：' + (await q.textContent('.fc-card h2'))); await q.click('#fs5-card-ok'); await q.waitForTimeout(60); continue; }
        if (await q.$('[data-testid=tp4-flight]')) { flights++; await q.waitForTimeout(150); continue; }
        if (await q.$('#climb[data-state=ready]')) {   // 爬樹洞：測試直接指定這一次搭得剛好
          if (stop && await q.$(stop)) return;   // 剛好在這時候爬到要停的那一層
          if (!climbs) await shot('trip-climb');
          await q.evaluate(() => { window.__cgpClimbNext = ['ok']; });
          await q.click('[data-testid=cl-tap]'); await q.waitForTimeout(60); await q.click('[data-testid=cl-tap]'); climbs++;
          await q.waitForTimeout(80); continue;
        }
        if (await q.$('#climb, [data-testid=tp3-tunnel]')) { if (await q.$('[data-testid=tp3-tunnel]')) tunnel = Math.max(tunnel, +(await q.getAttribute('[data-testid=tp3-tunnel]', 'data-n').catch(() => 0)) || 0); await q.waitForTimeout(150); continue; }
        if (await q.$('[data-testid=tp3-stick]')) { await shot('trip-stick'); await q.click('[data-testid=tp3-stick]', { force: true }); lines.push('點木棍'); continue; }
        if (await q.$('.tp3-nut:not(.got)')) { await q.click('.tp3-nut:not(.got)', { force: true }); nuts++; await q.waitForTimeout(60); continue; }
        if (await q.$('[data-testid=tp3-chest]')) { await shot('trip-chest'); await q.click('[data-testid=tp3-chest]', { force: true }); lines.push('點寶箱'); continue; }
        if (await q.$('[data-testid=trip-shard]')) { await shot('trip-shard'); assert.match(await q.textContent('[data-testid=trip-shard]'), /點碎片，出發火島！/); await q.click('[data-testid=trip-shard]', { force: true }); assert.match(await q.textContent('[data-testid=trip-count]', { timeout: 3000 }), /^[321]$/, '家長 12-19：倒數 3、2、1 再出發'); continue; }
        if (await q.$('#fire-claw:not(.teach)') && await q.$('[data-testid=fcl-grab]:not([disabled])')) {
          assert.equal(await q.textContent('#fcl-count'), '岩板 0 / 3');
          assert.equal(await q.locator('.fcw-lava').count(), 1, '一整片岩漿（不分河道）');
          const lx = () => q.$$eval('[data-testid=fcl-piece]', (a) => a.map((e) => parseFloat(e.style.left)));
          const x0 = await lx(); await q.waitForTimeout(700); const x1 = await lx();
          assert.ok(x0.every((v, i) => Math.abs(x1[i] - v) > 1), '岩板跟著岩漿漂');
          await q.evaluate(() => { window.__cgpLavaSpeed = 0; }); await q.waitForTimeout(100);   // 測試時停住，才對得準
          assert.deepEqual(await q.$$eval('[data-testid=fcl-piece]', (a) => a.map((x) => x.getAttribute('data-kind')).sort()), ['round_stone', 'slab_cracked', 'slab_cracked', 'slab_flat', 'slab_flat', 'slab_flat', 'slab_flat', 'slab_flat', 'volcanic_rock'], '平的岩板 5 塊＋干擾物 4 個');
          await shot('trip-claw');
          for (const [k, re] of [['slab_cracked', /裂開/], ['volcanic_rock', /好多洞/]]) {
            const bb = await pick(`[data-testid=fcl-piece][data-kind=${k}]`);
            await flyTo(bb.x + bb.width / 2, bb.y + bb.height / 2); await press('fcl-grab', re);
            await q.waitForFunction(() => !document.querySelector('#fcl-grab').disabled, null, { timeout: 5000 });
          }
          for (let k = 0; k < 3; k++) {
            const pb = await pick('[data-testid=fcl-piece]:not(.got):not([data-bad])');
            await flyTo(pb.x + pb.width / 2, pb.y + pb.height / 2); await press('fcl-grab', /夾到了/);
            const bb = await q.locator('[data-testid=fcl-bed]').boundingBox();
            await flyTo(bb.x + bb.width / 2, bb.y + bb.height / 2); await press('fcl-drop', k < 2 ? /放進車斗了/ : /3 塊火山岩板都放進車斗/);
          }
          await q.evaluate(() => { delete window.__cgpLavaSpeed; });
          await q.click('[data-testid=fcl-done]'); continue;
        }
        if (await q.$('[data-testid=tp2-hunt]:not([data-busy="1"])') && !(await q.$('#water-talk'))) {   // 第 2 天：拖潛水艇讓探照燈照到觸手，按「夾！」
          const box = await q.locator('[data-testid=tp2-hunt]').boundingBox();
          const sp = (await q.getAttribute('[data-testid=tp2-octo]', 'data-spot')).split(',').map(Number);
          if (!hunts) { await q.click('[data-testid=tp2-grab]'); assert.match(await q.textContent('#fs5-say'), /先把探照燈照到章魚的觸手/, '沒照到：提醒'); await shot('trip-hunt'); }
          await q.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await q.mouse.down();
          await q.mouse.move(box.x + box.width * sp[0] / 100, box.y + box.height * sp[1] / 100 + 30, { steps: 8 }); await q.mouse.up();
          assert.equal(await q.getAttribute('[data-testid=tp2-hunt]', 'data-lit'), '1', '探照燈照到章魚');
          await q.click('[data-testid=tp2-grab]'); hunts++;
          await q.waitForTimeout(100); continue;
        }
        if (!stop && !(await q.$('#fire-s5, #fire-claw, #earth-day, #water-talk, .bk-card, #book[data-busy="1"]')) && !(rollBook && await q.$('#book [data-testid=bk-roll]:not([disabled])'))) { await q.waitForTimeout(400); if (!(await q.$('#fire-s5, #fire-claw, #earth-day, #water-talk, .bk-card, #book[data-busy="1"]'))) return; }
        await q.waitForTimeout(80);
      }
      throw new Error('尋寶書沒演完：' + lines.slice(-3).join('｜'));
    }
    // 試玩：不寫存檔（火島頁 → 水島頁）
    const before = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#trip-test');
    await q.waitForSelector('[data-testid=trip-pick]', { timeout: 15000 });
    assert.equal(await q.locator('[data-testid=trip-pick] [data-page]').count(), 4, '試玩：選火島頁、水島頁、木島頁、金島頁');
    await q.evaluate(() => { window.__cgpBookDice = Array(16).fill(6); });   // 火島頁 0→6（退到 4）→10（目標）→15｜水島頁 0→6→8（一定停）→14→15｜木島頁 0→6→7（一定停）→13（退 2 格）→15｜金島頁 0→6→10（一定停）→15
    await q.click('[data-page="0"]');
    await play();
    await q.waitForFunction(() => location.hash === '#home', null, { timeout: 10000 });
    assert.ok(lines.includes('書卡：📖 開幕大餐尋寶書') && lines.includes('書卡：🪨 拿到火山岩板！') && lines.includes('書卡：📖 火島頁走完了！') && lines.includes('書卡：🐙 拿到深海章魚！') && lines.includes('書卡：📖 水島頁走完了！'), '試玩：送書、拿食材、翻頁（' + lines.filter((t) => /^書卡/.test(t)).join('、') + '）');
    assert.ok(lines.includes('萊莫：好厲害的書！……可是都在別的島上，要怎麼去呢？'), '萊莫擔心食材都在別的島上');
    assert.ok(lines.includes('伊格尼：小朋友！你怎麼來了？我還在修導航呢！'), '伊格尼叫孩子的名字');
    assert.ok(lines.includes('：（窗外越來越暗……什麼都看不見了）') && winSeen, '潛水艇下潛、圓窗變暗');
    assert.equal(hunts, 4, '2 隻章魚，每隻第一次噴墨躲開：夾 4 次');
    assert.ok(lines.includes('伊格尼：我要回火島繼續修導航了。開幕那天見！'), '浮出水面');
    assert.ok(lines.includes('點木棍') && lines.includes('書卡：🌰 拿到榛果！') && lines.includes('點寶箱') && lines.includes('書卡：📖 木島頁走完了！'), '試玩接著演木島頁：木棍、榛果、寶箱');
    assert.deepEqual([climbs, nuts, tunnel], [12, 4, 5], '爬樹洞 12 層、摘 4 串榛果、金色魔法隧道 5 張');
    assert.ok(lines.includes('小齒爸爸：咦？小朋友！你怎麼會從礦洞裡跑出來？') && wakes > 0 && lines.includes('卡片：💛 耐心獎勵') && lines.includes('書卡：🫖 拿到金礦紅茶包和黃金珍珠！'), '試玩接著演金島頁：小齒爸爸、幫小齒起床、耐心獎勵（' + lines.filter((t) => /卡/.test(t)).join('、') + '）');
    assert.ok(flights > 0 && lines.includes('阿翔教官：太厲害了！繫好安全帶，起飛囉！') && lines.includes('小莉：下一次，我們在餐廳廚房一起做黃金珍珠奶茶吧！') && lines.includes('書卡：📖 開幕大餐尋寶書走完了！'), '第 15 格小機場：專機飛回土島，書走完');
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '試玩不寫存檔');
    // 爬樹洞試玩 #climb-test（js/climb.js）：真的點一下讓木棍變長、再點一下停；連錯 3 次樹洞上面傳來提示；12 層爬到頂回首頁
    await q.goto(url + '#climb-test');
    await q.waitForSelector('#climb[data-state=ready]', { timeout: 10000 });
    assert.equal(await q.getAttribute('#climb', 'data-level'), '0');
    await q.click('[data-testid=cl-tap]'); await q.waitForTimeout(500);
    assert.equal(await q.getAttribute('#climb', 'data-state'), 'grow', '點一下：木棍開始變長');
    assert.ok(+(await q.getAttribute('#climb', 'data-notes')) >= 2, '木棍變長時一格一格響 Do、Re、Mi（家長 12-14）');
    await q.click('[data-testid=cl-tap]');
    await q.waitForSelector('#climb[data-state=ready]', { timeout: 8000 });
    await q.evaluate(() => { window.__cgpClimbNext = ['short', 'long', 'short']; });
    const sfxs = [];
    for (let k = 0; k < 3; k++) { await q.click('[data-testid=cl-tap]'); await q.waitForTimeout(60); await q.click('[data-testid=cl-tap]'); await q.waitForSelector('#climb[data-state=ready]', { timeout: 8000 }); sfxs.push(await q.getAttribute('#climb', 'data-sfx')); }
    assert.deepEqual(sfxs, ['snap', 'boing', 'snap'], '太短斷掉「喀＋咻」、太長彈回「咚嗡」');
    assert.match(await q.textContent('[data-testid=cl-say]'), /樹洞上面傳來吱吱的聲音/, '連錯 3 次：松鼠的聲音提示');
    assert.ok(+(await q.getAttribute('#climb', 'data-fails')) >= 3 && !/掉了/.test(await q.textContent('[data-testid=cl-level]')), '記下掉了幾根棍子，但上方只顯示層數，最後才結算（家長 12-14）');
    await shot('climb-hint');
    for (let k = 0; k < 14 && await q.$('#climb'); k++) {
      if (!(await q.$('#climb[data-state=ready]'))) { await q.waitForTimeout(150); continue; }
      await q.evaluate(() => { window.__cgpClimbNext = ['ok']; });
      await q.click('[data-testid=cl-tap]'); await q.waitForTimeout(60); await q.click('[data-testid=cl-tap]');
      await q.waitForFunction(() => !document.getElementById('climb') || ['ready', 'done'].includes(document.getElementById('climb').getAttribute('data-state')), null, { timeout: 8000 });
    }
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('climb'), null, { timeout: 10000 });
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '爬樹洞試玩不寫存檔');
    // 2026-12-14 幫小齒起床出門試玩 #wake-test（js/wake.js）：① 都順利、拖延 1 次（+3 分）→ 7:16 準時出門 ② 小齒每次都抗拒、沒拖延 → 7:35 中斷、沒做的事打 ✖、7:37 出門＋耐心獎勵
    for (const [plan, dawdle, re, tt] of [[{ green: ['face', 'shoes'], refuse: [] }, 1, /7:16 出門（準時出門）・小齒抗拒 0 次・拖延 1 次/, 'ok'], [{ green: ['face', 'shoes'], refuse: Array(40).fill(true) }, 0, /7:37 出門（嚴重遲到）・小齒抗拒 10 次・拖延 0 次・💛 耐心獎勵/, 'severe']]) {
      await q.evaluate((pl) => { window.__cgpWakeFast = true; window.__cgpWakeWait = 0.6; window.__cgpWakePlan = pl; }, plan);
      await q.goto(url + '#wake-test');
      await q.waitForSelector('#wake', { timeout: 10000 });
      const o = { dawdle }; let marks = null;
      for (let k = 0; k < 400 && await wakeStep(q, o); k++) {
        if (tt === 'severe') {   // 同一次讀：小遊戲可能剛好在兩次讀之間關掉
          const m = await q.evaluate(() => { const w = document.querySelector('#wake[data-task=severe]'); return w ? [...w.querySelectorAll('[data-testid=wk-list] li')].map((li) => li.className.replace(/\s*now\s*/, '')) : null; });
          if (m && m.length) marks = m;
        }
        if (tt === 'ok' && k === 0) await shot('wake-start');
      }
      await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('wake'), null, { timeout: 10000 });
      assert.match(await q.textContent('#toast'), re, '幫小齒起床試玩：' + tt);
      if (tt === 'severe') assert.ok(marks, '看到嚴重遲到的清單');
      if (marks) assert.deepEqual(marks.slice(0, 2).concat(marks.slice(-1)), ['ok', 'ok', 'skip'], '嚴重遲到：做完的打 ✔、沒做的打 ✖（' + marks.join(',') + '）');
    }
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '幫小齒起床試玩不寫存檔');
    // 2026-12-14 做黃金珍珠奶茶試玩 #tea-test：從存檔點 ②（第 6 步清潔歸位）開始做完 → 收尾 → 回選單，不寫存檔
    await q.evaluate(() => { window.__cgpTeaFast = true; });
    await q.goto(url + '#tea-test');
    await q.waitForSelector('#tea-menu', { timeout: 10000 });
    assert.equal(await q.locator('#tea-menu [data-from]').count(), 4, '試玩：完整版、從第 3 步、從第 6 步、離開');
    await q.click('#tea-menu [data-from="2"]');
    await q.waitForSelector('#tea[data-step="5"]', { timeout: 15000 });
    const tt = { lines: [] };
    await teaSteps(q, 5, 6, tt);
    for (let k = 0; k < 60 && !(await q.$('#earth-day')); k++) { if (await q.$('#water-talk')) await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(100); }
    assert.match(await q.textContent('#earth-day'), /試玩，不會存檔/);
    await q.click('#earth-day [data-a=ok]');
    await q.click('#tea-menu [data-from=exit]');
    await q.waitForFunction(() => location.hash === '#home', null, { timeout: 10000 });
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '做珍珠奶茶試玩不寫存檔');
    // 2026-12-21 我的餐廳開店做菜試玩 #cook-test（js/cook.js）：烤肉、蛋糕、章魚燒都能從頭做到完成卡片（做錯只給提示）；先試做錯一次看提示；不寫存檔
    for (const dish of ['bbq', 'cake', 'tako']) {
      await q.goto(url + '#cook-test');
      await q.evaluate(() => { window.__cgpCookFast = true; });
      await q.waitForSelector('#cook-menu', { timeout: 10000 });
      assert.equal(await q.locator('#cook-menu [data-dish]').count(), 4, '試玩：烤肉、蛋糕、章魚燒、返回');
      await q.click('[data-testid=cook-try-' + dish + ']');
      await q.waitForSelector('#cook[data-dish=' + dish + ']', { timeout: 10000 });
      assert.equal(await q.locator('#cook .ck-ck').count(), { bbq: 6, cake: 7, tako: 8 }[dish], dish + '：食譜步驟數');
      if (dish === 'bbq') {   // 2026-12-22 切材料改版：蔬菜放到生肉砧板、點虛線沒劃、拿錯刀都只給提示
        for (let k = 0; k < 20 && (await q.$('#water-talk')); k++) { await q.click('#water-talk [data-talk]', { force: true }); await q.waitForTimeout(60); }
        await q.waitForSelector('#cook [data-t=boardM]', { timeout: 5000 });
        assert.equal(await q.locator('#cook [data-ti=knifeM]').count() + await q.locator('#cook [data-ti=knifeV]').count(), 2, '肉刀、菜刀分開');
        await q.click('#cook [data-ti=broccoli]'); await q.click('#cook [data-t=boardM]');
        assert.match(await q.textContent('#cook [data-a=tip]'), /綠色的蔬菜砧板/, '蔬菜放到生肉砧板：提示放綠色砧板');
        await q.click('#cook [data-t=boardV]');
        await q.click('#cook [data-ti=knifeM]'); await q.click('#cook [data-t=vc0]', { force: true });
        assert.match(await q.textContent('#cook [data-a=tip]'), /綠色的菜刀/, '用肉刀切蔬菜：提示用綠色菜刀');
        await q.click('#cook [data-ti=knifeV]'); await q.click('#cook [data-t=vc0]', { force: true });
        assert.match(await q.textContent('#cook [data-a=tip]'), /沿白色虛線往下劃/, '只點虛線：提示沿虛線劃');
        await q.click('#cook [data-t=box]');
        for (let k = 0; k < 20 && !(await q.$('#water-talk')); k++) await q.waitForTimeout(60);
        assert.match(await q.textContent('#water-talk'), /骨頭先去掉/, '雞肉移到砧板並去骨');
      }
      if (dish === 'tako') {   // 2026-12-22 家長：切章魚也比照蔬菜湯：紅色肉刀沿虛線往下劃；拿菜刀、只點虛線都只給提示
        for (let k = 0; k < 20 && (await q.$('#water-talk')); k++) { await q.click('#water-talk [data-talk]', { force: true }); await q.waitForTimeout(60); }
        await q.waitForSelector('#cook [data-t=oc0]', { timeout: 5000 });
        await q.click('#cook [data-ti=knifeV]'); await q.click('#cook [data-t=oc0]', { force: true });
        assert.match(await q.textContent('#cook [data-a=tip]'), /紅色的肉刀/, '切章魚拿菜刀：提示用紅色肉刀');
        await q.click('#cook [data-ti=knifeM]'); await q.click('#cook [data-t=oc0]', { force: true });
        assert.match(await q.textContent('#cook [data-a=tip]'), /沿白色虛線往下劃/, '只點虛線：提示沿虛線劃');
      }
      if (dish === 'cake') {
        for (let k = 0; k < 20 && (await q.$('#water-talk')); k++) { await q.click('#water-talk [data-talk]', { force: true }); await q.waitForTimeout(60); }
        await q.waitForSelector('#cook [data-t=bowl]', { timeout: 5000 });
        await q.click('#cook [data-t=bowl]');
        assert.match(await q.textContent('#cook [data-a=tip]'), /先打蛋/, '沒拿雞蛋就點碗：提示先打蛋');
      }
      await cookSolve(q);
      await q.waitForFunction(() => !document.getElementById('cook'), null, { timeout: 10000 });
    }
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '開店做菜試玩不寫存檔');
    // 2026-12-18 礦車轉軌道試玩 #railgame-test（js/railgame.js）：從第 2 關開始，第一台故意開錯（繞回來、不扣分）→ 之後照 need() 切轉轍器 → 2 關都完成；不寫存檔
    await q.evaluate(() => { window.__cgpRailFast = 3; });
    await q.goto(url + '#railgame-test');
    await q.waitForSelector('[data-testid=rg-menu]', { timeout: 10000 });
    assert.equal(await q.locator('[data-testid=rg-menu] [data-from]').count(), 5, '試玩：從頭、第 2 關、第 3 關、轉轍器開場、回上一頁');
    assert.equal(await q.locator('[data-testid^=rg-mode-]').count(), 3, '模式：任務版、一般挑戰、王者挑戰');
    await q.click('[data-testid=rg-from-1]');
    await q.click('[data-testid=rg-start]');
    assert.equal(await q.locator('[data-testid^=rg-sw-]').count(), 2, '第 2 關有 2 個轉轍器');
    let rgWrong = false, rgNext = 0;
    for (let k = 0; k < 1500; k++) {
      if (await q.$('[data-testid=rg-end]')) break;
      if (await q.isVisible('[data-testid=rg-next]').catch(() => false)) {
        await q.click('[data-testid=rg-next]'); rgNext++;
        assert.equal(await q.locator('[data-testid^=rg-sw-]').count(), 3, '第 3 關有 3 個轉轍器');
        continue;
      }
      if (!rgWrong) rgWrong = (await q.textContent('[data-testid=rg-say]')).includes('繞一圈回來');
      const list = await q.evaluate(() => window.CGPRail.need());
      const done = new Set();
      for (const n of list) {
        if (done.has(n.k) || n.rest > 520) continue;
        done.add(n.k);
        const want = rgWrong ? n.dir : 1 - n.dir;   // 還沒開錯過：故意切錯
        if (n.now !== want) await q.click('[data-testid=rg-sw-' + n.k + ']', { timeout: 2000 }).catch(() => {});
      }
      await q.waitForTimeout(30);
    }
    assert.equal(rgNext, 1, '第 2 關完成後進第 3 關');
    assert.ok(rgWrong, '開錯車站：說「繞一圈回來」');
    assert.match(await q.textContent('.rg-card'), /礦車全部送到了！.*送對 14 台・繞回來 [1-9]\d* 次/s);
    await q.click('[data-testid=rg-end]');
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('railgame'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /礦車全部送到了！送對 14 台/);
    // 中途離開
    await q.goto(url + '#railgame-test');
    await q.waitForSelector('[data-testid=rg-menu]', { timeout: 10000 });
    await q.click('[data-testid=rg-from-0]');
    await q.click('[data-testid=rg-start]');
    await q.click('[data-testid=rg-quit]');
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('railgame'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /先玩到這裡/);
    // 2026-12-19 第 30 格開場：轉轍器卡在往落石的方向，礦車停在岔路前；點一下轉過來，礦車開到車站就結束
    await q.goto(url + '#railgame-test');
    await q.waitForSelector('[data-testid=rg-menu]', { timeout: 10000 });
    await q.click('[data-testid=rg-switch]');
    await q.waitForFunction(() => /轉到另一個方向試試看/.test((document.querySelector('[data-testid=rg-say]') || {}).textContent || ''), null, { timeout: 10000 });
    assert.equal(await q.getAttribute('[data-testid=rg-sw-0]', 'data-dir'), 'right', '開場：轉轍器卡在錯的方向');
    await q.click('[data-testid=rg-sw-0]', { force: true });
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('railgame'), null, { timeout: 15000 });
    assert.match(await q.textContent('#toast'), /轉轍器開場完成/);
    // 2026-12-19 王者挑戰：故意一直開錯 → 寶石碎光 → 齒輪叔叔說先告一段落
    await q.goto(url + '#railgame-test');
    await q.waitForSelector('[data-testid=rg-menu]', { timeout: 10000 });
    await q.click('[data-testid=rg-mode-king]');
    await q.click('[data-testid=rg-from-0]');
    await q.waitForSelector('[data-testid=rg-start]');
    assert.match(await q.textContent('.rg-card'), /王者挑戰：速度變快/);
    const rk = await railAuto(q, { wrong: true });
    assert.match(rk.card, /寶石都碎掉了.*齒輪叔叔：唉呀，放錯的寶石太多了，我們先告一段落，回去工作室整理吧！.*過了 0 關/s);
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('railgame'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /寶石碎光了：過了 0 關：小遊戲會得到 ⭐1/);
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '礦車轉軌道試玩不寫存檔');
    // 2026-12-18 分類寶石試玩 #gemsort-test（js/gemsort.js）：從第 2 關（看形狀）開始，先故意放錯一顆（彈回來），用拖的放對一顆，其他點寶石再點礦車 → 第 3 關（顏色和形狀都要對）→ 完成；不寫存檔
    await q.evaluate(() => { window.__cgpGemFast = 2; });
    await q.goto(url + '#gemsort-test');
    await q.waitForSelector('[data-testid=gs-menu]', { timeout: 10000 });
    assert.equal(await q.locator('[data-testid=gs-menu] [data-from]').count(), 4, '試玩：從頭、第 2 關、第 3 關、回上一頁');
    await q.click('[data-testid=gs-from-1]');
    await q.click('[data-testid=gs-start]');
    assert.match(await q.textContent('.gs-card'), /第 2 關：看形狀/);
    await q.click('[data-testid=gs-go]');
    const gsGem = async (id) => { const b = await q.locator('[data-testid=gs-gem][data-id="' + id + '"]').boundingBox(); return b && [b.x + b.width / 2, b.y + b.height / 2]; };
    const gsCart = async (k) => { const b = await q.locator('[data-testid=gs-cart-' + k + '] .gs-cartbtn').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    let gsWrong = false, gsDrag = false, gsNext = 0;
    for (let k = 0; k < 400; k++) {
      if (await q.$('[data-testid=gs-end]')) break;
      if (await q.isVisible('[data-testid=gs-next]').catch(() => false)) {
        assert.match(await q.textContent('.gs-card'), /下一關：顏色和形狀都要對/);
        await q.click('[data-testid=gs-next]'); gsNext++;
        assert.equal(await q.locator('.gs-cart .gs-rule b', { hasText: '其他' }).count(), 1, '第 3 關有一台「其他」');
        continue;
      }
      const list = (await q.evaluate(() => window.CGPGem.need())).filter((g) => g.state === 'belt' && g.x > 0.08 && g.x < 0.9);
      if (!list.length) { await q.waitForTimeout(80); continue; }
      const g = list[0], p = await gsGem(g.id); if (!p) continue;
      const cart = gsWrong ? g.cart : (g.cart + 1) % 3;   // 第一顆故意放錯
      if (gsWrong && !gsDrag) {   // 用拖的
        await q.mouse.move(p[0], p[1]); await q.mouse.down();
        const c = await gsCart(cart);
        for (let s = 1; s <= 6; s++) await q.mouse.move(p[0] + (c[0] - p[0]) * s / 6, p[1] + (c[1] - p[1]) * s / 6);
        await q.mouse.up(); gsDrag = true;
        assert.match(await q.textContent('[data-testid=gs-say]'), /放進「/, '拖到對的礦車');
        continue;
      }
      await q.mouse.click(p[0], p[1]);
      const c = await gsCart(cart); await q.mouse.click(c[0], c[1]);
      if (!gsWrong) {
        assert.match(await q.textContent('[data-testid=gs-say]'), /哎呀，這是.*再看看/, '放錯：彈回來');
        assert.equal(await q.locator('[data-testid=gs-gem][data-id="' + g.id + '"]').count(), 1, '放錯的寶石還在輸送帶上');
        gsWrong = true;
      }
    }
    assert.equal(gsNext, 1, '第 2 關完成後進第 3 關');
    assert.match(await q.textContent('.gs-card'), /寶石全部分好了！.*放對 18 顆・放錯再試 1 次/s);
    await q.click('[data-testid=gs-end]');
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('gemsort'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /寶石全部分好了！放對 18 顆/);
    // 2026-12-19 王者挑戰：放錯 5 次，寶石碎光 → 大石叔叔說先告一段落
    await q.goto(url + '#gemsort-test');
    await q.waitForSelector('[data-testid=gs-menu]', { timeout: 10000 });
    await q.click('[data-testid=gs-mode-king]');
    await q.click('[data-testid=gs-from-0]');
    assert.match(await q.textContent('.gs-card'), /王者挑戰：速度 2 倍/);
    await q.click('[data-testid=gs-start]'); await q.click('[data-testid=gs-go]');
    assert.equal(await q.locator('[data-testid=gs-lives] i:not(.broken)').count(), 5, '5 顆寶石生命');
    for (let k = 0; k < 400 && !(await q.$('[data-testid=gs-out]')); k++) {
      const list = (await q.evaluate(() => window.CGPGem.need())).filter((g) => g.state === 'belt' && g.x > 0.08 && g.x < 0.85);
      if (!list.length) { await q.waitForTimeout(60); continue; }
      const g = list[0], b = await q.locator('[data-testid=gs-gem][data-id="' + g.id + '"]').boundingBox(); if (!b) continue;
      await q.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await q.click('[data-testid=gs-cart-' + ((g.cart + 1) % 3) + '] .gs-cartbtn', { force: true, timeout: 2000 }).catch(() => {});
    }
    assert.match(await q.textContent('.gs-card'), /寶石都碎掉了.*大石叔叔：唉呀，放錯的寶石太多了，我們先告一段落，回去工作室整理吧！/s);
    await q.click('[data-testid=gs-out]');
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('gemsort'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /寶石碎光了：過了 0 關：小遊戲會得到 ⭐1/);
    await q.goto(url + '#gemsort-test');
    await q.waitForSelector('[data-testid=gs-menu]', { timeout: 10000 });
    await q.click('[data-testid=gs-from-0]');
    await q.click('[data-testid=gs-start]'); await q.click('[data-testid=gs-go]');
    await q.click('[data-testid=gs-quit]');
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('gemsort'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /先玩到這裡/);
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '分類寶石試玩不寫存檔');
    // 2026-12-15 綠洲餐廳正式開幕試玩 #finale-test：直接排大合照 → 拖一位到湖裡（問波浪）→ 幫我排好 → 拍照 → 土島完成卡片，不寫存檔
    await q.evaluate(() => { window.__cgpFastEnding = true; });
    await q.goto(url + '#finale-test');
    await q.waitForSelector('#water-talk', { timeout: 10000 });
    await q.click('#water-talk [data-talk="1"]');
    for (let k = 0; k < 80 && !(await q.$('[data-testid=fn-tray]')); k++) { if (await q.$('#water-talk')) await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(120); }
    await q.waitForSelector('[data-testid=fn-tray]', { timeout: 10000 });
    assert.ok(await q.isDisabled('[data-testid=fn-shoot]'), '還沒排完不能拍照');
    const fnDrag = async (id, fx, fy) => {
      await q.locator(`[data-testid=fn-chip-${id}]`).scrollIntoViewIfNeeded();
      const sc = await q.locator('#fn-scene').boundingBox(), ch = await q.locator(`[data-testid=fn-chip-${id}]`).boundingBox();
      await q.mouse.move(ch.x + ch.width / 2, ch.y + ch.height / 2); await q.mouse.down();
      await q.mouse.move(sc.x + sc.width * fx, sc.y + sc.height * fy, { steps: 8 }); await q.mouse.up(); await q.waitForTimeout(200);
    };
    await fnDrag('beluga', 0.75, 0.62);
    await q.waitForSelector('[data-testid=fn-wave-ask]', { timeout: 5000 });
    await q.click('[data-testid=fn-wave-1]');
    await q.waitForSelector('.fn-p.wave', { state: 'attached', timeout: 5000 });
    await q.click('[data-testid=fn-auto]');
    await q.waitForFunction(() => { const b = document.querySelector('[data-testid=fn-shoot]'); return b && !b.disabled; }, null, { timeout: 5000 });
    await q.click('[data-testid=fn-shoot]');
    for (let k = 0; k < 80 && !(await q.$('[data-testid=earth-end-card]')); k++) { if (await q.$('#water-talk')) await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(150); }
    await q.waitForSelector('[data-testid=fn-thumb]', { timeout: 10000 });
    assert.match(await q.textContent('[data-testid=earth-end-card]'), /土島冒險完成/);
    await q.click('[data-testid=earth-end-card] [data-earth-ok]');
    await q.waitForSelector('#clear-screen', { state: 'detached', timeout: 10000 });
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), before, '開幕試玩不寫存檔');
    await q.evaluate(() => { delete window.__cgpFastEnding; });
    await q.evaluate(() => { delete window.__cgpWakeWait; });
    // 主線
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小旅' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
      ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'list65', 'market65', 'cookPrep', 'cookClass', 'resto1', 'resto2', 'resto3'].forEach((k) => { p.story[k] = s.today(); }); p.earth = { intro: true, base: true, seen: {}, market: {}, split: true };
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      p.restoDeco = { gift: 'plant_cactus', own: ['plant_cactus'], on: {} };
      p.bag.d6 = 20; p.bag.d12 = 2; p.bag.shield = 0; s.setPlayerTile(a.id, 95); s.save(); return a.id; });
    const tst = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid), m = s.getPendingMinigame(cid); return { pos: p.pos, done: !!p.story.trip1, done2: !!p.story.trip2, book: Object.assign({}, p.earth.book), food: p.earth.food, stars: s.getStarBalance(cid), coins: p.coins, left: s.getRollsLeft(cid), mg: m && m.game }; }, kid);
    const dice = (...v) => q.evaluate((v) => { window.__cgpStore.random = () => (v.length ? v.shift() : 0.5); }, v);
    const newDay = () => q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = s.data.adventure.rolls.filter((r) => r.childId !== cid); s.save(); }, kid);   // 測試用：清掉今天的擲骰（當作隔天）
    const openBook = async () => { await q.click('[data-testid=open-book]'); await q.waitForSelector('#book, #fire-s5, #water-talk', { state: 'attached', timeout: 10000 }); };   // 地圖鏡頭移過去後才打開書
    const reopen = async () => { await q.goto(url + '#child-' + kid); await q.reload(); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn'); };
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await dice(1.5 / 6, 1.5 / 6, 0.75, 5.5 / 6, 0);   // 主地圖 2 → 第 97 格｜書上 2（第 2 格撿到 6 枚島嶼幣）｜6 → 第 8 格（撿到 3 枚）
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#water-talk', { timeout: 15000 });
    assert.equal((await tst()).pos, 97, '第 97 格走到就停');
    const c0 = (await tst()).coins, st0 = (await tst()).stars;
    lines.length = 0; hunts = 0; rolled = 0;
    await play();
    let t = await tst();
    assert.ok(lines.includes('書卡：📖 開幕大餐尋寶書'), '小莉送尋寶書');
    assert.deepEqual([rolled, t.book.pos, t.book.arr, t.coins - c0, t.left, t.done], [2, 8, 0, 9, 0, false], '書上擲 2 次：撿到 6＋3 枚島嶼幣（2026-12-20 改 3～6 元）、走到第 8 格；今天 3 次用完');
    assert.match(await q.textContent('[data-testid=bk-left]'), /今天的骰子用完了/);
    await reopen();
    assert.equal(await q.locator('[data-testid=open-book]').count(), 1, '第 97 格：擲骰按鈕變成「打開尋寶書」');
    assert.match(await q.textContent('.map-hint'), /開幕大餐尋寶書/);
    assert.equal(await q.evaluate((cid) => { try { window.__cgpStore.prepareRoll(cid, 'd12'); return 'ok'; } catch (e) { return e.message; } }, kid), '尋寶書上只能用 6 面骰喔！', '12 面骰不能用');
    // 隔天：8 → 擲 6 走過第 10 格一定停 → 娃娃機（演到一半離開）
    await newDay(); await reopen();
    // 12-15 家長：背包沒有 6 面骰 → 擲骰變灰、書上直接出現「🛒 買 1 顆 6 面骰（⭐5）」
    const d6Keep = await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid), n = p.bag.d6; p.bag.d6 = 0; s.save(); return n; }, kid);
    await reopen(); await openBook();
    await q.waitForSelector('#book [data-testid=bk-buy]:not([hidden])');
    assert.ok(await q.isDisabled('#book [data-testid=bk-roll]'), '沒有 6 面骰：擲骰按鈕變灰');
    assert.match(await q.textContent('[data-testid=bk-left]'), /沒有 6 面骰了！在這裡就能買（一顆 ⭐5/);
    const sb0 = (await tst()).stars;
    await q.click('#book [data-testid=bk-buy]');
    assert.deepEqual([await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.d6, kid), sb0 - (await tst()).stars, await q.isHidden('#book [data-testid=bk-buy]'), await q.isEnabled('#book [data-testid=bk-roll]')], [1, 5, true, true], '書上買到 1 顆（⭐−5），可以擲了');
    await q.evaluate(([cid, n]) => { const s = window.__cgpStore; s.getPlayer(cid).bag.d6 = n; s._ledger(cid, 5, '測試退回'); s.save(); }, [kid, d6Keep]);   // 還原，後面照原本的數字算
    await reopen(); await dice(5.5 / 6);
    lines.length = 0;
    await openBook();
    await play('[data-testid=fcl-grab]:not([disabled])');   // 演到娃娃機就離開（重新整理）
    t = await tst();
    assert.deepEqual([t.book.pos, t.done], [10, false], '走過第 10 格一定停（8＋6 → 10）');
    await reopen();
    lines.length = 0; rollBook = false;   // 今天還剩 2 次，先不擲
    await openBook();
    await play();   // 打開書：停在第 10 格還沒拿到 → 接著演娃娃機
    rollBook = true;
    t = await tst();
    assert.deepEqual([t.done, t.food, t.stars - st0, t.book.pos], [true, { slab: 1 }, 3, 10], '夾完：⭐3、火山岩板');
    assert.ok(lines.includes('書卡：🪨 拿到火山岩板！') && !lines.includes('書卡：📖 開幕大餐尋寶書'), '接著演，不再送一次書');
    // 10 → 13 小遊戲格（熔岩跳跳路，算今天的小遊戲）
    await reopen(); await dice(2.5 / 6);
    await openBook();
    await q.waitForSelector('#book [data-testid=bk-roll]:not([disabled])', { timeout: 10000 });
    assert.equal(await play(), 'mg', '小遊戲格：按鈕變成「開始小遊戲」');
    await shot('book-mg');
    t = await tst();
    assert.deepEqual([t.book.pos, t.mg], [13, 'lava'], '第 13 格：熔岩跳跳路');
    await q.click('[data-testid=bk-roll]');
    await q.waitForSelector('#mg', { timeout: 10000 });
    assert.equal(await q.locator('#book').count(), 0, '開始小遊戲時先闔上書');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPendingMinigame(cid).status = 'done'; s.save(); }, kid);   // 小遊戲本身另有測試
    // 13 → 15 終點：港口潛水艇 → 下潛 → 圓窗變暗 → 深海 → 翻到水島頁
    await reopen(); await dice(5.5 / 6);
    await openBook();
    lines.length = 0; winSeen = false; rollBook = false;   // 擲 1 次就好
    await q.click('#book [data-testid=bk-roll]:not([disabled])');
    await play();
    rollBook = true;
    t = await tst();
    assert.ok(lines.includes('伊格尼：看！這就是我的潛水艇！') && winSeen && lines.includes('書卡：📖 火島頁走完了！'), '火島頁終點：潛水艇、圓窗、翻頁');
    assert.deepEqual([t.book.page, t.book.pos], [1, 0], '翻到水島頁的第 0 格');
    await shot('book-water');
    // 水島頁：0 → 6 → 8（深海章魚）→ 14（今天的小遊戲玩過了）→ 15 浮出水面
    await newDay(); await reopen();
    await dice(5.5 / 6, 5.5 / 6, 5.5 / 6);
    const st2 = (await tst()).stars;
    lines.length = 0; hunts = 0;
    await openBook();
    await play();
    t = await tst();
    assert.deepEqual([t.done2, t.food, t.stars - st2, t.book.pos, hunts], [true, { slab: 1, octo: 1 }, 3, 14, 4], '水島頁第 8 格（目標）：抓 2 隻章魚 ⭐3，再走到第 14 格');
    assert.match(await q.textContent('[data-testid=bk-say]'), /今天的小遊戲已經玩過了/, '今天的小遊戲玩過了：小遊戲格只說一句話');
    await newDay(); await reopen(); await dice(0);
    await openBook();
    await play('[data-testid=tp3-stick]');   // 翻頁後接著演木島頁開場：演到撿木棍先停
    t = await tst();
    assert.ok(lines.includes('伊格尼：我要回火島繼續修導航了。開幕那天見！') && lines.includes('書卡：📖 水島頁走完了！'), '浮出水面、水島頁走完');
    assert.deepEqual([t.book.page, t.book.arr, t.left], [2, 1, 2], '翻到木島頁：還沒看完開場');
    // 木島頁開場：撿魔法木棍 → 爬樹洞（爬到第 8 層先離開：第 6 層有存檔）
    assert.equal(await play('#climb[data-level="8"][data-state=ready]'), undefined);
    assert.ok(lines.includes('點木棍'), '撿到魔法木棍');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).earth.tripStep, kid), 2, '爬過第 6 層：存檔');
    await reopen();
    lines.length = 0; climbs = 0; rollBook = false;
    await openBook();
    await play();
    rollBook = true;
    t = await tst();
    assert.ok(lines.includes('小旅：上次爬到一半了，接著往上爬！') && !lines.includes('點木棍'), '接著爬，不再撿一次木棍');
    assert.deepEqual([climbs, t.book.arr, await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).earth.tripStep, kid)], [6, 2, 0], '從第 6 層爬到頂；看完開場');
    // 木島頁：0 → 6 → 7（一定停，松鼠的榛果）
    await dice(5.5 / 6, 0);
    lines.length = 0; nuts = 0;
    await q.click('#book [data-testid=bk-roll]:not([disabled])');
    await play();
    t = await tst();
    assert.deepEqual([t.book.pos, t.food, nuts, t.left], [7, { slab: 1, octo: 1, nut: 1 }, 4, 0], '第 7 格：摘 4 串榛果');
    assert.ok(lines.includes('小松鼠：吱！（指指我手上的魔法木棍）木棍好用吧？') && lines.includes('書卡：🌰 拿到榛果！'), '原來木棍是松鼠放的');
    // 隔天：7 → 13（往下退 2 格）→ 15 樹冠寶箱 → 金色魔法隧道 → 翻到金島頁：走出礦洞遇到小齒爸爸 → 0 → 6
    await newDay(); await reopen(); await dice(5.5 / 6, 5.5 / 6, 5.5 / 6);
    lines.length = 0; tunnel = 0;
    await openBook();
    await play();
    t = await tst();
    assert.ok(lines.includes('點寶箱') && tunnel === 5 && lines.includes('書卡：📖 木島頁走完了！'), '樹冠寶箱、金色魔法隧道 5 張、木島頁走完');
    assert.ok(lines.includes('小齒爸爸：咦？小旅！你怎麼會從礦洞裡跑出來？') && lines.includes('小旅：好！我先去小齒家幫忙！'), '金島頁第 0 格：走出礦洞，小齒爸爸叫孩子的名字');
    assert.deepEqual([t.book.page, t.book.arr, t.book.pos, t.left], [3, 3, 6, 0], '翻到金島頁、看完開場，走到第 6 格');
    // 隔天：6 → 10（一定停）幫小齒起床（快轉；小齒每次都抗拒、沒拖延＝嚴重遲到＋耐心獎勵）→ ⭐3＋⭐3、金礦紅茶包和黃金珍珠 → 15 小機場 → 專機回土島 → 書走完
    await newDay(); await reopen(); await dice(5.5 / 6, 5.5 / 6);
    lines.length = 0; wakes = 0; flights = 0;
    const st4 = (await tst()).stars;
    await openBook();
    await play();
    t = await tst();
    const p4 = await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return { best: p.earth.wakeBest, wake: p.earth.wake, step: p.earth.tripStep, done: !!p.story.trip4 }; }, kid);
    assert.ok(wakes > 0 && lines.includes('卡片：💛 耐心獎勵') && lines.includes('書卡：🫖 拿到金礦紅茶包和黃金珍珠！'), '第 10 格：幫小齒起床、耐心獎勵、拿到食材（' + lines.filter((x) => /卡/.test(x)).join('、') + '）');
    assert.deepEqual([t.stars - st4, t.food, p4], [6, { slab: 1, octo: 1, nut: 1, pearl: 1 }, { best: { t: 67, refused: 10 }, wake: null, step: 0, done: true }], '⭐3＋耐心獎勵 ⭐3、最早出門紀錄 7:37');
    assert.ok(flights > 0 && lines.includes('阿翔教官：小旅！小莉說你在環島找食材，我來接你回土島！') && lines.includes('書卡：📖 開幕大餐尋寶書走完了！'), '第 15 格：阿翔的專機飛回土島，書走完');
    assert.deepEqual([t.book.page, await q.locator('#book').count()], [4, 0], '四頁都走完：闔上書');
    await q.waitForSelector('#pawn');
    assert.equal(await q.locator('[data-testid=open-book]').count(), 0, '書走完：不再打開尋寶書');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.waterTaskHere(cid), kid), 'trip5', '第 97 格換成第 5 天做珍珠奶茶');
    await q.click('.dice-btn.d6');
    await q.waitForFunction(() => /今天的四島之旅已經演過了/.test(document.getElementById('toast').textContent), null, { timeout: 10000 });
    // 背包：看尋寶書
    await reopen();
    await q.click('[data-kind=tripBook]');
    await q.waitForSelector('[data-testid=book-view]');
    assert.match(await q.textContent('#book-view .bk-island'), /金島頁 ✅/, '書走完：打開在金島頁');
    for (let k = 0; k < 3; k++) await q.click('#book-view [data-a=prev]');   // 書走完了：打開在最後一頁（金島頁），往前翻 3 頁到火島頁
    assert.match(await q.textContent('#book-view .bk-island'), /火島頁 ✅/);
    await shot('book-view');
    await q.click('#book-view [data-a=x]');
    // 2026-12-14 第 5 天（隔天）：和小莉做黃金珍珠奶茶。開場 → 做到第 2 步（存檔點 ①）離開 → 再點從第 3 步接著做（不再演開場）→ 收尾 → ⭐3、🧋 → 第 97 格放行
    await q.evaluate((cid) => { window.__cgpTeaFast = true; window.__cgpStore.getPlayer(cid).earth.tripDate = ''; window.__cgpStore.save(); }, kid);
    await newDay(); await reopen();
    const st5 = (await tst()).stars, to = { lines: [], shot };
    const talkUntil = async (sel) => { for (let k = 0; k < 60 && !(await q.$(sel)); k++) { if (await q.$('#water-talk')) { to.lines.push(await q.textContent('#water-talk .we-line').catch(() => '')); await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {}); } await q.waitForTimeout(100); } await q.waitForSelector(sel, { timeout: 10000 }); };
    await q.click('.dice-btn.d6');
    await talkUntil('#tea');
    assert.ok(to.lines.includes('小旅，你來了！金礦紅茶包和黃金珍珠都在這裡，我們來做黃金珍珠奶茶吧！') && to.lines.some((x) => /一共 6 步/.test(x)), '開場：小莉叫孩子的名字、萊莫念食譜');
    await teaSteps(q, 0, 2, to);
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.earth.tripStep, !!p.story.trip5]; }, kid), [1, false], '泡好茶：存檔點 ①');
    await q.waitForSelector('#water-talk', { timeout: 8000 });   // 第 3 步小莉先說話，說完再按離開
    for (let k = 0; k < 20 && await q.$('#water-talk'); k++) { await q.click('#water-talk [data-talk]', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(60); }
    await q.click('#tea [data-a=exit]');
    await q.waitForFunction(() => !document.getElementById('tea') && /接著做/.test(document.getElementById('toast').textContent), null, { timeout: 10000 });
    await reopen();
    to.lines.length = 0;
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#tea[data-step="2"]', { timeout: 15000 });
    assert.ok(!to.lines.length && !(await q.$('#fs5-scene')), '接著做：不再演開場，從第 3 步開始');
    await teaSteps(q, 2, 6, to);
    assert.equal(to.pop, 1, '封杯打勾後跳出珍珠奶茶小視窗');
    await talkUntil('#earth-day');
    assert.ok(to.lines.includes('（喝一口）哇！金礦紅茶好香，珍珠 QQ 的！小旅，你做得好棒！') && to.lines.some((x) => /清單全部打勾了/.test(x)), '收尾：小莉試喝、開幕清單全部打勾');
    assert.match(await q.textContent('#earth-day'), /做好黃金珍珠奶茶！[\s\S]*⭐ \+3 能量星星[\s\S]*走到第 100 格/);
    await q.click('#earth-day [data-a=ok]');
    const t5 = await tst();
    assert.deepEqual([t5.stars - st5, t5.food, await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [!!p.story.trip5, p.earth.tripStep, window.__cgpStore.waterTaskHere(cid)]; }, kid)],
      [3, { slab: 1, octo: 1, nut: 1, pearl: 1, tea: 1 }, [true, 0, null]], '⭐3、🧋 黃金珍珠奶茶、第 97 格放行');
    const tp = to.tips;
    assert.ok(/鍋子還沒裝水/.test(tp.ck0) && /先做第 1 步/.test(tp.skip0) && /煮珍珠用藍色的常溫水/.test(tp.red1) && /水太多了/.test(tp.over) && /珍珠還沒浮起來/.test(tp.knob), '第 1 步的提醒：' + JSON.stringify(tp));
    assert.ok(/泡茶要用熱水，按紅色的/.test(tp.blue2) && /要先按 🔒/.test(tp.lock) && /茶還太淡/.test(tp.bag) && /先倒紅茶，再倒牛奶/.test(tp.milk) && /珍珠用湯杓、冰塊用夾子/.test(tp.tool) && /先蓋杯蓋，再插吸管/.test(tp.straw) && /這是夾子的位置/.test(tp.hook), '第 2～6 步的提醒');
    await dice(0.5 / 6);
    await q.click('.dice-btn.d6');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 98, kid, { timeout: 10000 });
    console.log('✔ 第 97 格第 5 天做黃金珍珠奶茶：書走完當天先不做、隔天開場（叫孩子的名字）、6 步（飲水機按住裝水＋倒太多、熱水安全鎖、按錯鈕、茶太淡、先倒牛奶、工具拿錯、先插吸管、掛錯影子、不能跳步、沒做完不能勾）、存檔點 ① 離開再接著做、收尾 ⭐3＋🧋、第 97 格放行');
    console.log('✔ 土島第 97 格開幕大餐尋寶書：試玩不寫存檔（火島頁→水島頁→木島頁）、爬樹洞試玩（連錯 3 次有提示）；主線走到第 97 格、小莉送書、萊莫擔心、碎片傳送、書上只能用 6 面骰（12 面骰提醒）、撿島嶼幣、目標食材格一定停、中途離開接著演、火山岩板 ⭐3、小遊戲格算今天的小遊戲、第 15 格潛水艇下潛＋圓窗變暗、翻到水島頁、抓章魚 ⭐3、浮出水面、木島頁（撿木棍、爬樹洞中途離開從第 6 層接著爬、摘 4 串榛果、樹冠寶箱、金色隧道 5 張）、金島頁（走出礦洞遇到小齒爸爸、幫小齒起床＋耐心獎勵、阿翔的專機回土島）、書走完照舊往前、背包看尋寶書');
    await c.close();
  }
  // ---------- 2026-12-19 木島第 59 格「疊木頭蓋樹屋」試玩 #treehouse-test（js/treehouse.js，Matter.js 物理）：照設計圖仿拼（家長 12-19 改）。任務版 1 關（角落設計圖、拖曳、點一下再點位置、轉一轉、對齊輔助、掉下去回材料區、蓋好了還不像的提醒、重來、和設計圖一樣站穩 3 秒）、一般挑戰沒有對齊、按蓋好了 70% 以上過關、王者時間到算相似度；不寫存檔 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true });
    await c.addInitScript(() => { window.__cgpThFast = 2; window.__cgpQuickSec = 8; window.__cgpThPick = 0; });   // 題庫固定抽第 1 張
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    const snap = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#treehouse-test');
    await q.waitForSelector('[data-testid=th-menu]', { timeout: 10000 });
    await q.click('[data-testid=th-mode-story]');
    await q.click('[data-testid=th-from-0]');
    await q.waitForSelector('[data-testid=th-start]', { timeout: 15000 });   // 第一次玩才下載物理引擎
    assert.ok(await q.evaluate(() => !!window.Matter), 'Matter.js 從 js/vendor/ 載入');
    assert.match(await q.textContent('#treehouse .rg-card'), /照設計圖蓋[\s\S]*設計圖：小紅松鼠的小樹屋[\s\S]*長木板[\s\S]*屋頂[\s\S]*站穩 3 秒[\s\S]*自己對齊/);
    assert.equal(await q.locator('#treehouse .rg-card .th-card-plan img.th-plan-p').count(), 5, '開場卡片有設計圖（5 塊）');
    await q.click('[data-testid=th-start]');
    assert.match(await q.textContent('[data-testid=th-level]'), /任務版・第 1 關/);
    assert.match(await q.textContent('[data-testid=th-prog]'), /0 \/ 5 塊/);
    assert.equal(await q.locator('[data-testid=th-plan] img.th-plan-p').count(), 5, '右上角有設計圖小圖');
    await q.click('[data-testid=th-plan]');
    assert.ok(await q.evaluate(() => document.querySelector('[data-testid=th-plan]').classList.contains('big')), '點一下放大');
    await q.click('[data-testid=th-plan]');
    await q.waitForTimeout(300);   // 縮回去的動畫
    assert.deepEqual(await q.evaluate(() => window.CGPTreehouse.peek().counts), { block: 2, log: 1, plank: 1, roof: 1 }, '材料＝設計圖用到的木頭');
    const pt = (x, y) => q.evaluate(([x, y]) => window.CGPTreehouse.peek().toScreen(x, y), [x, y]);
    // 沒選木頭就點平台：提示先點木頭
    let p0 = await pt(450, 500); await q.mouse.click(p0.x, p0.y);
    assert.match(await q.textContent('[data-testid=th-say]'), /先點下面的木頭/);
    // 轉一轉＋拖曳：短木頭直放，拖到 x=330 放開；有半透明預覽；任務版吸到設計圖的 x=300
    await q.click('[data-testid=th-mat-block]');
    await q.click('[data-testid=th-rotate]');
    assert.match(await q.textContent('[data-testid=th-say]'), /短木頭直著放/);
    const mb = await q.locator('[data-testid=th-mat-block]').boundingBox();
    p0 = await pt(330, 400);
    await q.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2); await q.mouse.down();
    await q.mouse.move(p0.x, p0.y, { steps: 8 });
    assert.equal(await q.locator('#treehouse .th-piece.ghost').count(), 1, '放下前顯示預覽');
    await q.mouse.up();
    await q.waitForTimeout(600);
    let pk = await q.evaluate(() => window.CGPTreehouse.peek());
    assert.deepEqual([pk.pieces.length, pk.pieces[0].kind, pk.pieces[0].x, pk.pieces[0].a, pk.counts.block], [1, 'block', 300, 1.57, 1], '對齊輔助：吸到 x=300');
    assert.ok(pk.pieces[0].y > 700 && pk.pieces[0].y < 800, '落在平台上');
    // 點一下再點位置（還是選著短木頭、直放）：點 x=580 → 吸到 600
    p0 = await pt(580, 300); await q.mouse.click(p0.x, p0.y);
    await q.waitForTimeout(600);
    pk = await q.evaluate(() => window.CGPTreehouse.peek());
    assert.deepEqual([pk.pieces.length, pk.pieces[1].x, pk.counts.block], [2, 600, 0]);
    // 放到平台外：掉下去，回到材料區
    await q.evaluate(() => window.CGPTreehouse.drop('plank', 830, 1));
    await q.waitForFunction(() => /掉下去了！木頭回到材料區/.test(document.querySelector('[data-testid=th-say]').textContent), null, { timeout: 8000 });
    pk = await q.evaluate(() => window.CGPTreehouse.peek());
    assert.deepEqual([pk.pieces.length, pk.counts.plank], [2, 1], '掉下去的木頭回到材料區');
    await q.waitForFunction(() => /2 \/ 5 塊/.test(document.querySelector('[data-testid=th-prog]').textContent), null, { timeout: 8000 });
    // 還沒蓋完就按蓋好了：提醒還差幾塊
    await q.click('[data-testid=th-done]');
    await q.waitForFunction(() => /還差一點！對了 2 \/ 5 塊/.test(document.querySelector('[data-testid=th-say]').textContent), null, { timeout: 8000 });
    // 回上一步：收回最後放的那塊（回材料區）
    await q.click('[data-testid=th-undo]');
    await q.waitForFunction(() => /收回上一塊短木頭/.test(document.querySelector('[data-testid=th-say]').textContent), null, { timeout: 5000 });
    assert.deepEqual(await q.evaluate(() => [window.CGPTreehouse.peek().pieces.length, window.CGPTreehouse.peek().pieces[0].x, window.CGPTreehouse.peek().counts.block]), [1, 300, 1]);
    // 重來：木頭都回去
    await q.click('[data-testid=th-reset]');
    assert.deepEqual(await q.evaluate(() => [window.CGPTreehouse.peek().pieces.length, window.CGPTreehouse.peek().counts]), [0, { block: 2, log: 1, plank: 1, roof: 1 }]);
    assert.ok(await q.locator('[data-testid=th-undo]').isDisabled(), '沒有木頭時回上一步按不了');
    // 蓋得和設計圖一樣、站穩 3 秒 → 完成
    await thBuild(q, TH_HOUSE);
    await q.waitForFunction(() => /和設計圖一樣！穩穩站住/.test(document.querySelector('[data-testid=th-say]').textContent), null, { timeout: 8000 });
    await q.waitForSelector('[data-testid=th-end]', { timeout: 10000 });
    assert.match(await q.textContent('#treehouse .rg-card'), /樹屋蓋好了[\s\S]*一模一樣[\s\S]*小紅松鼠/);
    assert.equal(await q.locator('#treehouse .rg-card img.th-done').count(), 1);
    await q.click('[data-testid=th-end]');
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('treehouse'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /過了 1 關（試玩，不會存檔）/);
    // 題庫：一般挑戰每關 3 張（7、9、12 塊），王者 4 張（16 塊）；太寬的設計圖整張縮小到放得進平台
    const thInfo = await q.evaluate(() => { const T = window.CGPTreehouse; return { lv: T.LEVELS.map((p) => p.map((x) => x.plan.length)), king: T.KING.plans.map((x) => x.plan.length) }; });
    assert.deepEqual(thInfo, { lv: [[7, 7, 7], [9, 9, 9], [12, 12, 12]], king: [16, 16, 16, 16] });
    // 一般挑戰第 3 關（三層樓大樹屋，12 塊、縮小）：沒有對齊輔助；按蓋好了先問要不要交出去（2026-12-20 照相似度給星，沒有過關門檻）
    await q.goto(url + '#treehouse-test');
    await q.waitForSelector('[data-testid=th-menu]', { timeout: 10000 });
    await q.click('[data-testid=th-from-2]');
    assert.match(await q.textContent('#treehouse .rg-card'), /設計圖：三層樓大樹屋[\s\S]*共 3 關，每關 3 分鐘[\s\S]*60% 以下 ⭐1、60～79% ⭐2、80% 以上 ⭐3/);
    await q.click('[data-testid=th-start]');
    assert.match(await q.textContent('[data-testid=th-prog]'), /0 \/ 12 塊/);
    const thW = await q.evaluate(() => window.CGPTreehouse.peek().slots.map((t) => Math.round(t.x)));
    assert.ok(Math.min(...thW) > 260 && Math.max(...thW) < 640, '縮小後都在平台上：' + thW.join(','));
    await thBuild(q, [['block', 310, 0]]);
    assert.equal(await q.evaluate(() => window.CGPTreehouse.peek().pieces[0].x), 310, '一般挑戰不會自己對齊');
    await q.click('[data-testid=th-reset]');
    const T3 = [['block', 330, 0], ['block', 450, 0], ['block', 570, 0], ['plank', 330, 0], ['plank', 570, 0], ['block', 360, 1], ['block', 540, 1], ['plank', 450, 0], ['block', 400, 1]];
    await thBuild(q, T3.slice(0, 8));
    assert.match(await q.textContent('[data-testid=th-level]'), /第 3 關・⏱ \d:\d\d/, '每關倒數計時');
    await q.click('[data-testid=th-done]');
    await q.waitForSelector('[data-testid=th-more]', { timeout: 8000 });
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'th-submit-ask.png') });
    assert.match(await q.textContent('#treehouse .rg-card'), /現在和設計圖有 67% 像[\s\S]*對了 8 \/ 12 塊[\s\S]*這關會得到 ⭐2/);
    await q.click('[data-testid=th-more]');
    await thBuild(q, T3.slice(8));
    await q.click('[data-testid=th-done]');
    await q.waitForSelector('[data-testid=th-submit]', { timeout: 8000 });
    assert.match(await q.textContent('#treehouse .rg-card'), /75% 像/);
    await q.click('[data-testid=th-submit]');
    await q.waitForSelector('[data-testid=th-end]', { timeout: 10000 });
    assert.match(await q.textContent('#treehouse .rg-card'), /和設計圖有 75% 像！這關得到 ⭐2/);
    await q.click('[data-testid=th-end]');
    await q.waitForFunction(() => location.hash === '#home' && /過了 1 關：小遊戲會得到 ⭐2（試玩/.test(document.getElementById('toast').textContent), null, { timeout: 10000 });
    // 2026-12-20 限時：一般挑戰時間到照現在的相似度結算（沒放木頭 ⭐1）；任務版時間到，森林小精靈用魔法蓋完（算完成）
    await q.evaluate(() => { window.__cgpThLevelSec = 3; });
    await q.goto(url + '#treehouse-test');
    await q.waitForSelector('[data-testid=th-menu]', { timeout: 10000 });
    await q.click('[data-testid=th-from-2]');
    await q.click('[data-testid=th-start]');
    await q.waitForSelector('[data-testid=th-end]', { timeout: 15000 });
    assert.match(await q.textContent('#treehouse .rg-card'), /時間到！和設計圖有 0% 像！這關得到 ⭐1/);
    await q.click('[data-testid=th-end]');
    await q.waitForFunction(() => location.hash === '#home' && /小遊戲會得到 ⭐1（試玩/.test(document.getElementById('toast').textContent), null, { timeout: 10000 });
    await q.evaluate(() => { window.__cgpThLevelSec = 6; });
    await q.goto(url + '#treehouse-test');
    await q.waitForSelector('[data-testid=th-menu]', { timeout: 10000 });
    await q.click('[data-testid=th-mode-story]');
    await q.click('[data-testid=th-from-0]');
    assert.match(await q.textContent('#treehouse .rg-card'), /時間到了森林小精靈會用魔法幫忙蓋完/);
    await q.click('[data-testid=th-start]');
    await thBuild(q, TH_HOUSE.slice(0, 2));
    await q.waitForFunction(() => /森林小精靈：「我來用魔法幫你蓋完！/.test(document.querySelector('[data-testid=th-say]').textContent), null, { timeout: 15000 });
    if (SHOT_DIR) { await q.waitForTimeout(900); await q.screenshot({ path: path.join(SHOT_DIR, 'th-magic.png') }); }
    await q.waitForSelector('[data-testid=th-end]', { timeout: 15000 });
    assert.match(await q.textContent('#treehouse .rg-card'), /森林小精靈用魔法幫小朋友把「[^」]+」蓋好了/);
    assert.equal(await q.locator('#treehouse .th-piece.th-magic').count(), 5, '設計圖的 5 塊都變出來');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'th-magic-card.png') });
    await q.click('[data-testid=th-end]');
    await q.waitForFunction(() => location.hash === '#home' && /過了 1 關（試玩，不會存檔）/.test(document.getElementById('toast').textContent), null, { timeout: 10000 });
    await q.evaluate(() => { delete window.__cgpThLevelSec; });
    // 王者（雙子樹屋，16 塊、縮小）：放了一半按蓋好了，算相似度（%）
    await q.goto(url + '#treehouse-test');
    await q.waitForSelector('[data-testid=th-menu]', { timeout: 10000 });
    await q.click('[data-testid=th-mode-king]');
    await q.click('[data-testid=th-from-0]');
    assert.match(await q.textContent('#treehouse .rg-card'), /王者挑戰[\s\S]*最難的造型[\s\S]*幾 % 像/);
    await q.click('[data-testid=th-start]');
    assert.match(await q.textContent('[data-testid=th-prog]'), /0 \/ 16 塊/);
    await thBuild(q, [['block', 330, 0], ['block', 450, 0], ['block', 570, 0], ['plank', 330, 0], ['plank', 570, 0], ['block', 250, 1], ['block', 420, 1], ['block', 480, 1]]);
    await q.click('[data-testid=th-done]');
    await q.waitForSelector('[data-testid=th-end]', { timeout: 15000 });
    assert.match(await q.textContent('#treehouse .rg-card'), /雙子樹屋[\s\S]*50% 像[\s\S]*對了 8 \/ 16 塊/);
    await q.click('[data-testid=th-end]');
    await q.waitForFunction(() => document.getElementById('toast').textContent.includes('和設計圖有 50% 像：小遊戲會得到 ⭐3（試玩'), null, { timeout: 8000 });
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), snap, '試玩不動存檔');
    await c.close();
    console.log('✔ 木島第 59 格疊木頭蓋樹屋（試玩，照設計圖仿拼）：角落設計圖（點一下放大）、拖曳／點一下再點位置、預覽、轉一轉、任務版對齊輔助、掉下去回材料區、蓋好了還不像的提醒、回上一步、重來、一樣站穩 3 秒過關；一般挑戰不對齊、每關 3 分鐘、按蓋好了先問要不要交出去、照相似度給星（60% 以下 ⭐1、60～79% ⭐2、80% 以上 ⭐3）、時間到照現在結算；任務版時間到森林小精靈用魔法蓋完；題庫（7／9／12 塊各 3 張、王者 16 塊 4 張）、太寬的縮小；王者按蓋好了算相似度；不寫存檔');
  }

  // ---------- 2026-12-19 木島第 50 格「森林合唱團」試玩 #chorus-test（js/chorus.js）：任務版 2 關（記 3、4 個音，點錯重唱同一段）、一般 3 關（4、5、6 個）、王者點錯 3 次結束算最長幾個音；不寫存檔 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true });
    await c.addInitScript(() => { window.__cgpChFast = 4; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    await q.goto(url + '#chorus-test');
    await q.waitForSelector('[data-testid=ch-menu]', { timeout: 10000 });
    await q.click('[data-testid=ch-mode-story]');
    await q.click('[data-testid=ch-from-0]');
    assert.match(await q.textContent('#chorus .rg-card'), /森林合唱團[\s\S]*小鳥[\s\S]*青蛙[\s\S]*蟋蟀[\s\S]*要過 2 關/);
    await q.click('[data-testid=ch-start]');
    // 先聽：唱歌的歌手換圖，聽的時候點不到
    await q.waitForFunction(() => document.querySelector('#chorus .ch-singer.sing img[src*="_sing.webp"]'), null, { timeout: 5000 });
    assert.ok(await q.evaluate(() => [...document.querySelectorAll('#chorus .ch-singer')].every((b) => b.disabled)), '唱歌的時候點不到');
    assert.match(await q.textContent('[data-testid=ch-prog]'), /2 \/ 3 個音/);
    // 點錯：提示、重唱同一段（長度不變）
    await q.waitForFunction(() => (window.CGPChorus.peek() || {}).phase === 'input', null, { timeout: 8000 });
    const s0 = await q.evaluate(() => window.CGPChorus.peek().seq);
    await q.click(`[data-testid=ch-singer-${['bird', 'frog', 'cricket'].find((x) => x !== s0[0])}]`);
    assert.match(await q.textContent('[data-testid=ch-say]'), /差一點！第 1 個是(小鳥|青蛙|蟋蟀)/);
    await q.waitForFunction(() => (window.CGPChorus.peek() || {}).phase === 'sing', null, { timeout: 5000 });
    assert.deepEqual(await q.evaluate(() => window.CGPChorus.peek().seq), s0, '重唱同一段');
    const r1 = await chAuto(q, { stopAtNext: true });
    assert.match(await q.textContent('#chorus .rg-card'), /第 1 關完成[\s\S]*記 4 個音/);
    await q.click('[data-testid=ch-next]');
    const r2 = await chAuto(q);
    assert.match(r2.card, /排練成功[\s\S]*記住了 4 個音/);
    await q.click('[data-testid=ch-end]');
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('chorus'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /過了 2 關（試玩，不會存檔）/);
    // 王者：一直加長，到 5 個音以後故意點錯 3 次 → 結束，最長 4 個音 ⭐3
    await q.goto(url + '#chorus-test');
    await q.waitForSelector('[data-testid=ch-menu]', { timeout: 10000 });
    await q.click('[data-testid=ch-mode-king]');
    await q.click('[data-testid=ch-from-0]');
    assert.match(await q.textContent('#chorus .rg-card'), /王者挑戰[\s\S]*3 個/);
    await q.click('[data-testid=ch-start]');
    const rk = await chAuto(q, { kingWrong: 5 });
    assert.match(rk.card, /合唱結束[\s\S]*最長記住了 4 個音/);
    assert.equal(rk.wrongs, 3);
    await q.click('[data-testid=ch-end]');
    await q.waitForFunction(() => /最長記住 4 個音：小遊戲會得到 ⭐3（試玩/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    await c.close();
    console.log('✔ 木島第 50 格森林合唱團（試玩）：任務版 2 關（記 3、4 個音、聽的時候點不到、點錯提示並重唱同一段）、王者點錯 3 次結束算最長幾個音；不寫存檔');
  }

  // ---------- 2026-12-19 木島第 20 格「啄木鳥幫樹抓蟲」試玩 #woodpecker-test（js/woodpecker.js）：任務版 2 關（點小鳥寶寶／松鼠只提示、不算）、王者挑戰限時算抓幾隻；不寫存檔 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true });
    await c.addInitScript(() => { window.__cgpWpFast = 2.5; window.__cgpQuickSec = 8; window.__cgpWpFake = 0.5; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#home');
    await q.goto(url + '#woodpecker-test');
    await q.waitForSelector('[data-testid=wp-menu]', { timeout: 10000 });
    await q.click('[data-testid=wp-mode-story]');
    await q.click('[data-testid=wp-from-0]');
    assert.match(await q.textContent('.rg-card'), /啄木鳥幫樹抓蟲[\s\S]*要啄[\s\S]*不要啄[\s\S]*要過 2 關/);
    await q.click('[data-testid=wp-start]');
    assert.equal(await q.locator('#woodpecker .wp-hole').count(), 6, '第 1 關 6 個樹洞');
    let oopsSeen = false, lv2 = false;
    for (let k = 0; k < 1500 && !(await q.$('[data-testid=wp-end]:visible')); k++) {
      if (await q.$('[data-testid=wp-next]:visible')) { await q.click('[data-testid=wp-next]'); lv2 = true; assert.equal(await q.locator('#woodpecker .wp-hole').count(), 9, '第 2 關 9 個樹洞'); continue; }
      const p = await q.evaluate(() => window.CGPWood.peek());
      const fake = p.find((x) => !x.bug);
      if (fake && !oopsSeen) {
        const before = await q.textContent('[data-testid=wp-prog]');
        await q.click(`#woodpecker [data-hole="${fake.hole}"] .wp-pop`, { force: true, timeout: 1500 }).catch(() => {});
        if (/不是蟲喔/.test(await q.textContent('[data-testid=wp-say]'))) {
          oopsSeen = true; assert.equal(await q.textContent('[data-testid=wp-prog]'), before, '點到小鳥寶寶／松鼠不算');
          assert.match(await q.getAttribute('#woodpecker .wp-bird', 'src'), /wp_bird_sorry/, '家長 12-22：任務版啄錯也演啄木鳥抱歉');
          assert.match(await q.getAttribute(`#woodpecker [data-hole="${fake.hole}"] .wp-pop img`, 'src'), /_scared\.webp/, '被點到的小動物嚇一跳');
          assert.equal(await q.locator('[data-testid=wp-rest]:visible').count(), 0, '任務版不用休息');
        }
        continue;
      }
      const b = p.find((x) => x.bug);
      if (b) await q.click(`#woodpecker [data-hole="${b.hole}"] .wp-pop`, { force: true, timeout: 1500 }).catch(() => {});
      else await q.waitForTimeout(60);
    }
    assert.ok(lv2 && oopsSeen, '第 2 關有小鳥寶寶或松鼠，點到只提示');
    assert.match(await q.textContent('.rg-card'), /大樹的蟲都抓光了/);
    await q.click('[data-testid=wp-end]');
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('woodpecker'), null, { timeout: 10000 });
    assert.match(await q.textContent('#toast'), /抓到 1[4-9] 隻蟲・過了 2 關（試玩，不會存檔）/);
    // 王者挑戰：限時（測試 8 秒），時間到算抓幾隻
    await q.goto(url + '#woodpecker-test');
    await q.waitForSelector('[data-testid=wp-menu]', { timeout: 10000 });
    await q.click('[data-testid=wp-mode-king]');
    await q.click('[data-testid=wp-from-0]');
    assert.match(await q.textContent('.rg-card'), /王者挑戰：8 秒內/);
    await q.click('[data-testid=wp-start]');
    const kt0 = Date.now();
    let restSeen = false;
    for (let k = 0; k < 600 && !(await q.$('[data-testid=wp-end]:visible')); k++) {
      const p = await q.evaluate(() => window.CGPWood.peek());
      const fake = p.find((x) => !x.bug);
      if (fake && !restSeen) {   // 2026-12-19 家長：王者挑戰啄錯 → 啄木鳥抱歉、小動物嚇到、休息 2 秒（點蟲沒反應）
        await q.click(`#woodpecker [data-hole="${fake.hole}"] .wp-pop`, { force: true, timeout: 1500 }).catch(() => {});
        if (await q.isVisible('[data-testid=wp-rest]')) {
          restSeen = true;
          assert.match(await q.textContent('[data-testid=wp-rest]'), /休息 \d 秒/);
          assert.match(await q.getAttribute('#woodpecker .wp-bird', 'src'), /wp_bird_sorry/);
          assert.match(await q.getAttribute(`#woodpecker [data-hole="${fake.hole}"] .wp-pop img`, 'src'), /_scared\.webp/);
          assert.match(await q.textContent('[data-testid=wp-say]'), /嚇到(小鳥寶寶|小松鼠)了/);
          const before = await q.textContent('[data-testid=wp-prog]');
          for (let j = 0; j < 4 && await q.isVisible('[data-testid=wp-rest]'); j++) {
            const b2 = (await q.evaluate(() => window.CGPWood.peek())).find((x) => x.bug);
            if (b2) await q.click(`#woodpecker [data-hole="${b2.hole}"] .wp-pop`, { force: true, timeout: 1500 }).catch(() => {});
            if (await q.isVisible('[data-testid=wp-rest]')) assert.equal(await q.textContent('[data-testid=wp-prog]'), before, '休息中點蟲沒反應');
            await q.waitForTimeout(80);
          }
          await q.waitForSelector('[data-testid=wp-rest]', { state: 'hidden', timeout: 3000 });
          assert.match(await q.getAttribute('#woodpecker .wp-bird', 'src'), /wp_bird_(idle|peck)/, '休息完啄木鳥回來');
        }
        continue;
      }
      const b = p.find((x) => x.bug);
      if (b) await q.click(`#woodpecker [data-hole="${b.hole}"] .wp-pop`, { force: true, timeout: 1500 }).catch(() => {});
      else await q.waitForTimeout(60);
    }
    assert.ok(Date.now() - kt0 < 20000, '時間到就結束');
    assert.ok(restSeen, '王者挑戰啄錯有休息');
    const kn = +(await q.textContent('.rg-card')).match(/抓到了 (\d+) 隻蟲/)[1];
    assert.ok(kn > 0, '王者有抓到蟲');
    await q.click('[data-testid=wp-end]');
    await q.waitForFunction(() => /抓到 \d+ 隻蟲：小遊戲會得到 ⭐\d/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data-v1') === null || !/woodpecker/.test(localStorage.getItem('cgp-data-v1'))), true, '不寫存檔');
    await c.close();
    console.log('✔ 木島第 20 格啄木鳥幫樹抓蟲（試玩）：任務版 2 關（6／9 個樹洞、點小鳥寶寶或松鼠只提示不算）、王者挑戰啄錯休息 2 秒（啄木鳥抱歉、小動物嚇到、點蟲沒反應）、時間到算抓幾隻；不寫存檔');
  }
  // ---------- 2026-12-06 土島第 0 批（預覽）：火島第 100 格 → 火箭降落土島 → 前進基地＋第二章 ⭐3；已蓋好基地只演第二章；沙塵暴先跳視窗再後退；家長設定有土島預覽 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, story: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; window.__cgpFastEnding = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小土' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire';
      ['otis', 'farm', 'dongdong', 'igniDay1', 'igniDay2', 'igniDay3', 'rocketCrew', 'launch'].forEach((k) => { p.story[k] = s.today(); }); p.fire.intro = true; p.bag.d6 = 6; p.bag.shield = 0;
      s.setPlayerTile(a.id, 100); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { island: p.island, pos: p.pos, earth: p.earth, done: !!p.story.earthBase, stars: s.getStarBalance(cid) }; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    await q.click('[data-action=roll][data-kind=d6]');
    await q.waitForSelector('#earth-land', { timeout: 15000 });   // 火箭降落三格動畫
    await q.waitForSelector('#water-talk', { timeout: 15000 });
    assert.match(await q.locator('#water-talk .we-line').innerText(), /伊格尼|土島|火星|到了/);
    while (!(await q.$('#earth-base'))) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    let s0 = await st();
    assert.equal(s0.island, 'earth'); assert.equal(s0.pos, 0, '降落後停在土島第 0 格');
    assert.equal(s0.earth.intro, true, '降落演過就記住'); assert.equal(s0.done, false);
    await c.close();
    // 已蓋好基地（中途離開）→ 再進地圖只演第二章，完成 ⭐3
    const c2 = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, story: true });
    await c2.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; window.__cgpFastEnding = true; });
    const q2 = await c2.newPage();
    q2.on('pageerror', (e) => errors.push(e.message));
    await q2.goto(url);
    const k2 = await q2.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小基' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth'; p.earth = { intro: true, base: true, seen: {} }; p.bag.d6 = 6; p.bag.shield = 0;
      s.setPlayerTile(a.id, 0); s.save(); return a.id; });
    const st2 = () => q2.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { pos: p.pos, done: !!p.story.earthBase, stars: s.getStarBalance(cid) }; }, k2);
    const b0 = await st2();
    await q2.goto(url + '#child-' + k2); await q2.goto(url + '#map-' + k2);
    await q2.waitForSelector('#water-talk', { timeout: 15000 });
    assert.match(await q2.locator('#water-talk .we-line').innerText(), /天啊/, '只演第二章（從看到生物開始）');
    assert.equal(await q2.locator('#earth-land').count(), 0, '不再演降落'); assert.equal(await q2.locator('#earth-base .eb-tray').count(), 0, '不再搬設備（基地畫面只當第二章背景）');
    for (let i = 0; i < 40 && !(await st2()).done; i++) { if (await q2.$('#water-talk [data-talk]')) await q2.click('#water-talk [data-talk]:last-child'); await q2.waitForTimeout(80); }
    const b1 = await st2();
    assert.equal(b1.done, true, '第二章演完：前進基地完成'); assert.equal(b1.stars - b0.stars, 3, '⭐3');
    // 沙塵暴：第 8 格擲 1 → 第 9 格，先跳視窗再後退 2 格
    await q2.waitForFunction(() => !document.getElementById('water-talk'), null, { timeout: 10000 });
    await q2.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 8); s.random = () => 0.5 / 6; s.save(); }, k2);
    await q2.goto(url + '#child-' + k2); await q2.goto(url + '#map-' + k2);
    for (let i = 0; i < 20 && await q2.$('#water-talk'); i++) { await q2.click('#water-talk [data-talk]:last-child'); await q2.waitForTimeout(80); }
    await q2.click('.dice-btn.d6');
    await q2.waitForSelector('#confirm[open] [data-testid=event]', { timeout: 15000 });
    assert.match(await q2.locator('#confirm .ev').innerText(), /停在第 9 格[\s\S]*沙塵暴｜被風吹回[\s\S]*沙塵暴/);
    assert.ok(await q2.locator('#confirm .ev-card.ev-block .ev-emoji').count(), '沙塵暴先用 🌪️ 圖示');
    assert.equal(await q2.locator('#confirm .ev-art img').count(), 0, '還沒有沙塵暴圖：主圖不放破圖'); assert.equal(await q2.locator('#confirm .ev-art .ev-emoji.big').innerText(), '🌪️');
    if (SHOT_DIR) await q2.locator('#confirm .ev').screenshot({ path: path.join(SHOT_DIR, 'earth-sandstorm.png') });
    await q2.click('#confirm [data-yes]');
    await q2.waitForFunction(() => document.querySelector('#pawn').getAttribute('data-tile').endsWith('-007'), null, { timeout: 10000 });
    // 家長設定：土島預覽區（還沒正式開放）
    await q2.goto(url + '#rules-children'); await passPin(q2);
    const pre = await q2.evaluate(() => !window.CGPGame.EARTH_OPEN);   // 正式開放後設定裡不再有預覽區，試玩改用網址
    if (pre) {
      await q2.waitForSelector('[data-testid=earth-preview]');
      assert.match(await q2.locator('[data-testid=earth-preview]').innerText(), /土島預覽[\s\S]*打開土島預覽/);
    } else { await q2.waitForSelector('[data-action=add-child]'); assert.equal(await q2.locator('[data-testid=earth-preview]').count(), 0, '開放後沒有預覽區'); }
    // 2026-12-08 家長：設定裡有飛行學院、超市試玩入口；飛行學院有完整版（三項連著玩，中途離開就停）
    await q2.reload(); await passPin(q2);   // 地圖上的尼尼短句框會留著，重新整理再測試玩入口
    const tryout = (id) => (pre ? q2.click('[data-testid=earth-tryouts] a[href="#' + id + '"]') : q2.goto(url + '#' + id));
    if (pre) assert.match(await q2.locator('[data-testid=earth-tryouts]').innerText(), /飛行學院試玩[\s\S]*萊莫的超市試玩/);
    await tryout('market-test');
    await q2.waitForSelector('#market-menu [data-part=all]');
    await q2.click('#market-menu [data-part=exit]');
    await q2.goto(url + '#rules-children'); await passPin(q2);
    await tryout('academy-test');
    await q2.waitForSelector('#academy-menu [data-part=all]');
    await q2.click('#academy-menu [data-part=all]');
    await q2.waitForSelector('#academy-maint', { timeout: 15000 });
    for (let i = 0; i < 12 && await q2.$('#water-talk [data-talk]'); i++) { await q2.click('#water-talk [data-talk]:last-child'); await q2.waitForTimeout(60); }
    await q2.click('#academy-maint [data-a="exit"]');
    await q2.waitForSelector('#academy-menu:not([hidden]) [data-part=all]');
    await q2.waitForTimeout(500);
    assert.equal(await q2.locator('#water-talk').count(), 0, '完整版中途離開就停，不接著訓練二');
    await q2.click('#academy-menu [data-part=exit]');
    await c2.close();
    console.log('✔ 土島第 0 批（預覽）：火島第 100 格搭火箭降落土島第 0 格（降落動畫、記住已演）、已蓋好基地只演第二章 ⭐3、沙塵暴先跳視窗再後退 2 格、家長設定有土島預覽');
  }
  // ---------- 2026-12-07 土島第 1 批（預覽）：第 20 格訓練一走到就停（中途離開不算）、第 40 格訓練三（不支援 3D 直接演結尾）⭐3＋飛行學員證＋成就、第 45 格遇見萊莫（走到就停）⭐3 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, story: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    await c.route('**/js/flight/**', (r) => r.abort());   // 模擬手機不支援 3D：直接演結尾、照給星
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小飛' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth'; p.story.earthBase = s.today(); p.earth = { intro: true, base: true, seen: {} };
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      p.bag.d6 = 10; p.bag.shield = 0; s.setPlayerTile(a.id, 17); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { pos: p.pos, f1: !!p.story.flight1, f3: !!p.story.flight3, lemo: !!p.story.lemoMeet, pass: p.bag.flightPass || 0, stars: s.getStarBalance(cid) }; }, kid);
    const clickTalk = async () => { for (let i = 0; i < 60; i++) {
      if (await q.$('#academy-pass [data-a=ok]')) { assert.match(await q.locator('#academy-pass').innerText(), /學員證[\s\S]*小飛/); await q.click('#academy-pass [data-a=ok]'); }
      else if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child');
      else { await q.waitForTimeout(400); if (!(await q.$('#water-talk [data-talk]')) && !(await q.$('#academy-pass'))) return; }
      await q.waitForTimeout(60); } };
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    // 第 20 格：擲 6 也停在第 20 格，開訓練一；中途離開不算完成
    await q.evaluate(() => { const seq = [5.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#academy-maint', { timeout: 15000 });
    assert.equal((await st()).pos, 20, '走到就停');
    for (let i = 0; i < 12 && await q.$('#water-talk [data-talk]'); i++) { await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    await q.click('#academy-maint [data-a="exit"]');
    await q.waitForFunction(() => !document.getElementById('academy-maint'));
    assert.equal((await st()).f1, false, '中途離開不算完成');
    // 第 40 格：訓練三（不支援 3D）→ 典禮、學員證 → ⭐3、背包、成就
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.story.flight1 = p.story.flight2 = s.today(); s.setPlayerTile(cid, 38); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    const s38 = await st();
    await q.evaluate(() => { const seq = [1.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#water-talk', { timeout: 15000 });
    assert.match(await q.locator('#water-talk .we-line').innerText(), /綜合飛行/);
    await clickTalk();
    const s40 = await st();
    assert.deepEqual([s40.pos, s40.f3, s40.pass, s40.stars - s38.stars], [40, true, 1, 3], '訓練三 ⭐3＋飛行學員證');
    assert.ok(await q.evaluate((cid) => !!((window.__cgpStore.data.achievements || {})[cid] || {}).flightCadet, kid), '成就「飛行學員」');
    await q.waitForSelector('[data-kind=flightPass]');
    // 第 45 格：遇見萊莫（走到就停）
    await q.evaluate(() => { const seq = [4.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    for (let i = 0; i < 10 && await q.$('#confirm[open] [data-yes]'); i++) { await q.click('#confirm [data-yes]'); await q.waitForTimeout(300); }
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#water-talk', { timeout: 15000 });
    assert.match(await q.locator('#water-talk .we-line').innerText(), /飛機飛進彩虹/);
    assert.match(await q.locator('#water-talk img').first().getAttribute('src'), /earth\/npc\/lemo_box\.webp/, '萊莫土島版：抱著貨物箱登場');
    const said = [], pics = new Set();
    for (let i = 0; i < 30 && await q.$('#water-talk [data-talk]'); i++) { said.push(await q.locator('#water-talk .we-line').innerText()); pics.add(await q.locator('#water-talk img').first().getAttribute('src').catch(() => '')); await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    assert.ok(said.some((t) => /重新想想原本的任務是什麼/.test(t)), '尼尼用學院教的方法提醒萊莫');
    for (const k of ['box', 'wave', 'surprised', 'list']) assert.ok([...pics].some((p) => p && p.includes('lemo_' + k)), '萊莫表情 ' + k);
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.lemoMeet, kid, { timeout: 5000 });
    const s45 = await st();
    assert.deepEqual([s45.pos, s45.lemo, s45.stars - s40.stars], [45, true, 3], '遇見萊莫 ⭐3');
    await c.close();
    console.log('✔ 土島第 1 批（預覽）：第 20 格訓練一走到就停（中途離開不算）、第 40 格訓練三（不支援 3D 直接演結尾）⭐3＋飛行學員證＋成就「飛行學員」、第 45 格遇見萊莫（走到就停、尼尼提醒萊莫）⭐3');
  }

  // ---------- 2026-12-08 土島第 2 批（預覽）：第 50、55 格萊莫的超市走到就停（中途離開不算）、完成各 ⭐3、存找東西紀錄、第 55 格並排用第 50 格紀錄、成長日記進背包 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true, story: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小超' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth';
      ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet'].forEach((k) => { p.story[k] = s.today(); }); p.earth = { intro: true, base: true, seen: {} };
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      p.bag.d6 = 10; p.bag.shield = 0; s.setPlayerTile(a.id, 47); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { pos: p.pos, m50: !!p.story.market50, m55: !!p.story.market55, log: p.earth.market, diary: p.bag.lemoDiary || 0, stars: s.getStarBalance(cid) }; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.deepEqual((await st()).log, {}, '舊存檔補上超市紀錄');
    // 第 50 格：擲 6 也停在第 50 格，開超市（和試玩同一套）；右上角離開不算完成
    await q.evaluate(() => { const seq = [5.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#market [data-a=exit]', { timeout: 15000 });
    assert.equal((await st()).pos, 50, '走到就停');
    assert.match(await q.textContent('#water-talk .we-line'), /雞蛋放在哪裡/);
    for (let i = 0; i < 30 && !(await q.$('#market .mk-list')); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child'); await q.waitForTimeout(60); }
    await q.click('#market [data-a=exit]');
    await q.waitForFunction(() => !document.getElementById('market') && !document.getElementById('water-talk'));
    assert.equal((await st()).m50, false, '中途離開不算完成');
    // 玩法另有 #market-test 測試：這裡換成假的超市，只測主線接起來（給星、存紀錄、日記）
    await q.evaluate(() => { window.__mkCalls = []; window.__cgpMarket.play = (child, opt) => { window.__mkCalls.push(opt); return Promise.resolve(opt.part === '50' ? { done: true, findLog: { sec: 47, opens: 6 }, findLog2: null } : { done: true, findLog: null, findLog2: { sec: 15, opens: 3 } }); }; });
    const s0 = await st();
    await q.click('.dice-btn.d6');   // 停在還沒完成的關卡：點骰子先開任務（不擲骰）
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.market50, kid, { timeout: 10000 });
    const s50 = await st();
    assert.deepEqual([s50.pos, s50.stars - s0.stars, s50.log, s50.diary], [50, 3, { find1: { sec: 47, opens: 6 } }, 0], '第 50 格 ⭐3、存整理前紀錄');
    // 第 55 格：把第 50 格的紀錄帶進去並排；完成 ⭐3＋成長日記
    await q.evaluate(() => { const seq = [4.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    for (let i = 0; i < 10 && await q.$('#confirm[open] [data-yes]'); i++) { await q.click('#confirm [data-yes]'); await q.waitForTimeout(300); }
    await q.waitForTimeout(500);
    await q.click('.dice-btn.d6');
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.market55, kid, { timeout: 15000 });
    const s55 = await st();
    assert.deepEqual([s55.pos, s55.stars - s50.stars, s55.log.find2, s55.diary], [55, 3, { sec: 15, opens: 3 }, 1], '第 55 格 ⭐3、存整理後紀錄、萊莫的小板板');
    const calls = await q.evaluate(() => window.__mkCalls);
    assert.deepEqual(calls.map((o) => [o.part, o.findLog, o.exit]), [['50', null, true], ['55', { sec: 47, opens: 6 }, true]], '第 55 格拿第 50 格紀錄並排');
    await q.waitForSelector('[data-kind=lemoDiary]');
    await q.click('[data-kind=lemoDiary]');
    await q.waitForFunction(() => /東西都有自己的家/.test(document.body.innerText));
    await c.close();
    console.log('✔ 土島第 2 批（預覽）：第 50、55 格萊莫的超市走到就停（右上角離開不算完成）、各 ⭐3、存整理前／後找東西紀錄、第 55 格並排用第 50 格紀錄、成長日記進背包');
  }

  // ---------- 2026-12-03 火山隧道快車整合：家長設定先解鎖（要密碼）→ 小遊戲格開快車 → 開始畫面選王者 → 結算發星星、神祕寶箱、只一次 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小快' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire'; s.setPlayerTile(a.id, 7); s.save(); return a.id; });
    await q.goto(url + '#rules-limits'); await passPin(q);
    await q.waitForSelector('[data-testid=tunnel-unlock]');
    assert.match(await q.locator('[data-testid=tunnel-unlock]').innerText(), /火山隧道快車[\s\S]*還沒解鎖/);
    await q.click('[data-action=tunnel-unlock]');
    await q.waitForFunction(() => window.__cgpStore.data.settings.tunnelUnlock === true, null, { timeout: 5000 });
    assert.match(await q.locator('[data-testid=tunnel-unlock]').innerText(), /已解鎖/);
    const info = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid), m = s.data.adventure.minigames.find((x) => x.id === 'tn-e2e');
      return { stars: s.getStarBalance(cid), status: m.status, mstars: m.stars, gift: p.bag.giftMysteryChest, tunnel: m.tunnel || null }; }, kid);
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames.push({ id: 'tn-e2e', childId: cid, date: s.today(), tile: 7, status: 'pending', caught: 0, stars: 0, ts: 1, game: 'tunnel' }); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('.mg-resume');
    const before = await info();
    await q.click('.mg-resume');
    await q.waitForSelector('[data-testid=tunnel-choose]');
    assert.match(await q.locator('[data-testid=tunnel-choose]').innerText(), /一般挑戰[\s\S]*王者挑戰[\s\S]*等一下再玩/);
    await q.click('[data-testid=tunnel-choose] [data-mode=""]');   // 等一下再玩：小遊戲留著
    await q.waitForFunction(() => !document.getElementById('tunnel-game'), null, { timeout: 5000 });
    assert.equal((await info()).status, 'pending');
    await q.click('.mg-resume'); await q.waitForSelector('[data-testid=tunnel-choose]');
    await q.click('[data-testid=tunnel-choose] [data-mode=king]');
    await q.waitForSelector('[data-testid=tunnel-start]', { timeout: 20000 });
    await q.click('[data-start]');
    await q.evaluate(() => { window.__tunnelDebug.timeScale = 12; });
    await q.waitForSelector('[data-testid=tunnel-result]', { timeout: 60000 });
    assert.match(await q.locator('[data-testid=tunnel-result]').innerText(), /領取獎勵/);
    const shown = await q.evaluate(() => window.__tunnelDebug.state);
    await q.click('[data-testid=tunnel-result] [data-ok]');
    await q.waitForFunction(() => !document.getElementById('tunnel-game'), null, { timeout: 5000 });
    const after = await info();
    assert.equal(after.status, 'done');
    assert.equal(after.tunnel.mode, 'king');
    assert.equal(after.stars - before.stars, after.mstars, '星星入帳');
    assert.ok(after.mstars >= 1 && after.mstars <= 8);
    assert.equal(after.gift - before.gift, shown.chest, '王者版：拿到寶箱才給神祕寶箱');
    assert.equal(await q.locator('.mg-resume').count(), 0, '玩完不能再玩');
    await c.close();
    console.log('✔ 火山隧道快車整合：家長設定先解鎖（要密碼）、小遊戲格開快車、等一下再玩保留、開始畫面選王者、結算星星入帳與神祕寶箱、只結算一次');
  }

  // ---------- 2026-12-02 家長回報：水島結局演完直接划船去火島（不回水島第 100 格）；第 100 格小白鯨不能載出水島 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'water';
      Object.keys(window.CGPGame.STORIES).forEach((k) => { if (window.CGPGame.STORIES[k].island === 'water') p.story[k] = '2026-11-18'; });
      p.islandClears.water = 1; p.water.folkMet = true; p.water.welcomed = true; p.water.rulesSeen = true; p.storyAsk = null; p.bag.d6 = 3;
      s.setPlayerTile(a.id, 100); s.save(); return a.id; });
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.dice-btn.beluga').isDisabled(), true, '第 100 格：小白鯨不能載出水島');
    assert.match(await q.locator('.dice-btn.beluga').innerText(), /擲骰出發/);
    await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 99); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.evaluate(() => { window.__cgpStore.random = () => 0.5 / 6; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#water-talk', { timeout: 15000 });
    assert.match(await q.locator('#water-talk .we-line').innerText(), /搭我的船去火島/);
    await q.locator('#water-talk [data-talk]').last().click();
    await q.waitForSelector('[data-testid=water-end-card]', { timeout: 8000 });
    assert.match(await q.locator('[data-testid=water-end-card]').innerText(), /現在就划船載你去「火島」/);
    await q.click('[data-we-ok]');
    await q.waitForSelector('[data-testid=water-leave-card]', { timeout: 10000 });
    assert.match(await q.locator('[data-testid=water-leave-card]').innerText(), /出發去火島/);
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos]; }, kid), ['fire', 0], '演完直接到火島起點');
    await q.click('[data-trip-ok]');
    console.log('✔ 水島結局演完直接划船去火島（不回水島第 100 格）、第 100 格小白鯨不能載出水島');
    await c.close();
  }

  // ---------- 2026-11-28 火島骨架（預覽）：場景地圖、熔岩危險格先跳視窗再後退；沒開預覽時不會出現 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire'; s.setPlayerTile(a.id, 25); p.bag.d6 = 3; p.bag.shield = 0; s.save(); return a.id; });
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.match(await q.locator('.map-strip source').first().getAttribute('srcset'), /fire\/map\/scene02\.webp/, 'S2 山坡農園的正式圖');
    assert.match(await q.locator('.mtile[data-n="27"] .tile-art img').getAttribute('src'), /hazard_lava\.webp/, '岩漿流過的格子：岩漿圖示');
    assert.ok(await q.locator('.mtile[data-n="27"]').evaluate((el) => el.classList.contains('slab-fire-02')), '格子換成這張地圖的色系');
    // 2026-11-29 家長：還沒走到的場景不能先看（目前在 S2、最遠第 25 格 → ▶ 不能按，◀ 可以回 S1）
    assert.equal(await q.locator('.scene-nav [data-scene-go="1"]').isDisabled(), true, '還沒走到 S3，不能先看');
    assert.equal(await q.locator('.scene-nav [data-scene-go="-1"]').isDisabled(), false);
    await q.evaluate(() => { window.__cgpStore.random = () => 1.5 / 6; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#confirm[open] [data-testid=event]', { timeout: 15000 });
    assert.match(await q.locator('#confirm .ev').innerText(), /遇到小麻煩！[\s\S]*停在第 27 格[\s\S]*熔岩危險｜往後退[\s\S]*小心！[\s\S]*岩漿小溪/);
    assert.ok((await q.locator('#pawn').getAttribute('data-tile')).endsWith('-027'), '視窗出現時還在第 27 格');
    if (SHOT_DIR) await q.locator('#confirm .ev').screenshot({ path: path.join(SHOT_DIR, 'fire-hazard.png') });
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => document.querySelector('#pawn').getAttribute('data-tile').endsWith('-025'), null, { timeout: 10000 });
    console.log('✔ 火島骨架（預覽）：S2 正式圖、熔岩危險格先跳視窗再後退 2 格');
    await c.close();
  }

  // ---------- 2026-11-29 火島第 1、2 批劇情：洛洛登場、沿路短句、第 5 格奧提斯（經過就觸發）、第 30 格找黑塊（走到就停） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire'; s.setPlayerTile(a.id, 0); p.bag.d6 = 5; s.save(); return a.id; });
    /** 一句一句點完對話，回傳每句的「誰：台詞」 */
    async function talkThrough(n) {
      const got = [];
      for (let i = 0; i < n; i++) {
        await q.waitForSelector('#water-talk [data-talk]', { timeout: 15000 });
        got.push(await q.locator('#water-talk .we-who').innerText() + '：' + await q.locator('#water-talk .we-line').innerText());
        if (SHOT_DIR && i === 0) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-talk-' + n + '.png') });
        await q.locator('#water-talk [data-talk]').last().click();
        await q.waitForFunction((t) => { const el = document.querySelector('#water-talk .we-line'); return !el || el.textContent !== t; }, got[i].split('：').slice(1).join('：'), { timeout: 5000 }).catch(() => {});
      }
      return got;
    }
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.fire-lolo').count(), 1, '洛洛站在港口岩石上');
    const intro = await talkThrough(6);
    assert.equal(intro[0], '洛洛：奇怪……今天又冒黑煙了！');
    assert.match(intro[5], /^洛洛：我正想去火山那邊調查看看！你要去嗎？/);
    assert.match(intro[1], /^小安：你好，我看到你一直在觀察火山/);
    await q.waitForFunction(() => !document.querySelector('.fire-lolo'));
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).fire.intro, kid), true, '洛洛登場只播一次');
    // 第 1 → 5 格：沿路短句 3 句，接著奧提斯（經過就觸發）
    await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 1); s.save(); s.random = () => 3.5 / 6; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    const stars0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    assert.equal(await q.locator('#fire-otis-door').count(), 0, '第 1 格：奧提斯的門還關著');
    await q.click('.dice-btn.d6');
    const notes = await talkThrough(3);
    assert.deepEqual(notes, ['洛洛：這裡是港口村，大家都住在白色的房子裡喔！', '小安：大家走路的時候，都會抬頭看一下火山耶。', '洛洛：最近黑煙和巨響變多了，大家都有點擔心。']);
    await q.waitForSelector('#fire-otis-door', { timeout: 10000 });   // 2026-11-30：第 2 格起門就開著、奧提斯探頭
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-otis.png') });
    const otis = await talkThrough(3);
    assert.deepEqual(otis, ['小安：咦？剛剛是不是有人在看我們？', '洛洛：那是奧提斯爺爺，他習慣一個人住，不太喜歡跟人說話。', '小安：原來如此，繼續往前走吧！']);
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.otis, kid, { timeout: 10000 });
    assert.equal(await q.locator('#fire-otis-door').count(), 0, '奧提斯「砰」地關門：蓋圖拿掉');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid) - stars0, 3, '奧提斯 ⭐3');
    // 第 28 格擲出 6：走到第 30 格就停 → 米斯、魯莫 → 找黑塊 → 收進背包
    await q.waitForFunction(() => !document.querySelector('#water-talk') && !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 28); s.save(); s.random = () => 5.5 / 6; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.story-guide[data-story="farm"]').count(), 1, '米斯站在農田旁（頭上有！）');
    assert.equal(await q.locator('.story-guide[data-story="otis"]').count(), 0);
    await q.click('.dice-btn.d6');
    assert.deepEqual(await talkThrough(1), ['洛洛：前面的田好像發生了什麼事耶……我們去問問農夫吧！']);
    const farm = await talkThrough(6);
    assert.equal(farm[0], '米斯：可惡！到底是誰！');
    assert.equal(farm[3], '魯莫：昨天我在田附近看到岩石巨怪的腳印！');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, kid), 30, '走到第 30 格就停');
    await q.waitForSelector('.fire-find-panel .ff-lens');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-find.png') });
    /** 點一下東西：第一下放大鏡移過去，第二下在放大鏡裡點它（放大鏡正中央＝它的真實位置） */
    async function lensTap(id) {
      const b = await q.locator('.ff-art > .ff-scene [data-testid=ff-' + id + ']:not(.got)').first().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      const off = await q.evaluate(([x, y]) => { const l = document.querySelector('.ff-lens').getBoundingClientRect(); return Math.hypot(l.x + l.width / 2 - x, l.y + l.height / 2 - y); }, [x, y]);
      if (off > 3) {   // 放大鏡沒對準：先點離它最遠的角落把放大鏡移開，再點它（放大鏡移過去），最後在放大鏡正中央點它
        const a = await q.locator('.ff-art').boundingBox();
        await q.mouse.click(x - a.x > a.width / 2 ? a.x + 12 : a.x + a.width - 12, y - a.y > a.height / 2 ? a.y + 12 : a.y + a.height - 12);   // 角落是圓角：往內 12px 才點得到田地
        await q.mouse.click(x, y);
      }
      await q.mouse.click(x, y);
    }
    await q.waitForFunction(() => new Promise((r) => { const a = document.querySelector('.ff-art').getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => { const b = document.querySelector('.ff-art').getBoundingClientRect(); r(a.x === b.x && a.y === b.y && a.width === b.width); })); }), null, { timeout: 5000, polling: 100 });   // 面板進場動畫結束再量位置
    await q.waitForTimeout(300);
    await lensTap('volcanic_rock');
    await q.waitForSelector('.ff-look:not([hidden])');
    assert.match(await q.locator('.ff-look-say').innerText(), /普通的火山石/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-look.png') });
    await q.click('[data-ff-back]');
    assert.equal(await q.locator('.ff-look').isHidden(), true, '再找找：回到田裡');
    assert.equal(await q.locator('.ff-art > .ff-scene .ff-item').count(), 10, '田裡 10 樣東西');
    assert.equal(await q.locator('.ff-art > .ff-scene [data-testid=ff-black_block]').count(), 3, '其中 3 塊黑塊');
    for (let n = 1; n <= 2; n++) {   // 前兩塊：收起來，繼續找
      await lensTap('black_block');
      await q.waitForSelector('.ff-look:not([hidden]) [data-ff-back]');
      assert.match(await q.locator('.ff-look-say').innerText(), new RegExp('邊緣平平的……好像被切過一樣！還有 ' + (3 - n) + ' 塊'));
      assert.equal(await q.locator('[data-testid=ff-count]').innerText(), '黑塊 ' + n + ' / 3');
      await q.click('[data-ff-back]');
    }
    await lensTap('black_block');
    await q.waitForSelector('.ff-look:not([hidden]) [data-ff-ok]');
    assert.match(await q.locator('.ff-look-say').innerText(), /找到 3 塊了！/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-look-ok.png') });
    await q.click('[data-ff-ok]');
    const after = await talkThrough(4);
    assert.equal(after[0], '小安：這些黑塊的邊邊都好平……真的是石頭嗎？');
    assert.equal(after[3], '米斯：好吧……你們要小心一點，說不定牠會攻擊你們。');
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.farm, kid, { timeout: 10000 });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.fire.block, window.__cgpStore.getStarBalance(cid)]; }, kid), [true, stars0 + 6]);
    await q.waitForFunction(() => !document.querySelector('#water-talk') && !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    await q.evaluate(() => { const d = document.querySelector('#confirm[open] [data-yes]'); if (d) d.click(); });
    assert.match(await q.locator('[data-testid=item-bar]').innerText(), /奇怪的黑塊[\s\S]*故事物品/, '背包裡有故事物品');
    // 家長試玩 #find-test：直接開放大鏡找黑塊，不寫存檔
    await q.goto(url + '#find-test'); await q.reload();
    await q.waitForSelector('.fire-find-panel .ff-lens');
    await q.waitForTimeout(800);
    for (let n = 1; n <= 3; n++) { await lensTap('black_block'); await q.click('.ff-look:not([hidden]) ' + (n < 3 ? '[data-ff-back]' : '[data-ff-ok]')); }
    await q.waitForFunction(() => location.hash === '#home' && !document.getElementById('party-shade'));
    console.log('✔ 火島第 1、2 批劇情：洛洛登場、沿路短句、奧提斯 ⭐3、第 30 格找黑塊 ⭐3＋故事物品；#find-test 試玩');
    await c.close();
  }

  // ---------- 2026-11-30 火島第 3 批：沿路短句、第 55 格岩石巨怪四幕（偷看村莊、黑塊比一比、選怎麼問、取名）、咚咚的朋友 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire'; s.setPlayerTile(a.id, 50);
      p.fire.intro = true; p.fire.block = true; p.story.otis = p.story.farm = s.today(); p.bag.d12 = 3; s.save(); return a.id; });
    async function say(n) {   // 一句一句點完（點最後一個按鈕），回傳「誰：台詞」
      const got = [];
      for (let i = 0; i < n; i++) {
        await q.waitForSelector('#water-talk [data-talk]', { timeout: 15000 });
        const t = await q.locator('#water-talk .we-line').innerText();
        got.push(await q.locator('#water-talk .we-who').innerText() + '：' + t);
        await q.locator('#water-talk [data-talk]').last().click();
        await q.waitForFunction((t) => { const el = document.querySelector('#water-talk .we-line'); return !el || el.textContent !== t; }, t, { timeout: 5000 }).catch(() => {});
      }
      return got;
    }
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.story-guide[data-story="dongdong"]').count(), 1, '岩石巨怪站在第 55 格旁（頭上有！）');
    const stars0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    await q.evaluate(() => { window.__cgpStore.random = () => 4.5 / 12; });
    await q.click('.dice-btn.d12');
    assert.deepEqual(await say(1), ['洛洛：記得喔，我們是來問清楚的，不是來抓壞蛋的。'], '第 51 格那句已刪除');
    await q.waitForSelector('#fire-village');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, kid), 55, '走到第 55 格就停');
    const act1 = await say(5);
    assert.equal(act1[1], '小安：你為什麼要把石頭丟到農田裡呢？', '第 51 格已經起疑，第 55 格不重複「該不會……」');
    assert.ok(act1.every((l) => l.indexOf('咚咚：') !== 0), '取名前不叫咚咚');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-dd-act1.png') });
    await say(3);
    await q.waitForSelector('[data-testid=fv-houses]');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-dd-peek.png') });
    for (const sp of ['houses', 'field', 'alone']) { await q.click('[data-testid=fv-' + sp + ']'); await say(1); }
    assert.deepEqual(await say(2), ['洛洛：牠不是在做武器……牠在堆一座村莊。', '小安：牠好像……很想跟大家住在一起。']);
    await say(1);
    await q.waitForSelector('[data-testid=fv-block]');
    await q.waitForTimeout(400);
    const bb = await q.locator('[data-testid=fv-block]').boundingBox(), sb = await q.locator('.fv-stone').boundingBox();
    await q.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await q.mouse.down();
    await q.mouse.move(sb.x + sb.width / 2 - 10, sb.y + sb.height / 2, { steps: 8 }); await q.mouse.up();
    await q.waitForSelector('.fv-cmp.paired');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-dd-compare.png') });
    const act3 = await say(3);
    assert.equal(act3[2], '小安：難道，在農田裡丟怪石頭的並不是岩石巨怪？');
    // 第四幕：先選逼問 → 洛洛提醒 → 回到選項
    await q.waitForSelector('#water-talk [data-talk]');
    await q.locator('#water-talk [data-talk]').first().click();
    assert.deepEqual(await say(1), ['洛洛：等等，我們剛剛就是這樣嚇到牠的……換個方式問吧。']);
    await say(1);   // 這次選「先關心牠，再溫柔地問問看」
    const act4a = await say(2);
    await q.waitForSelector('#water-talk .we-line:text("岩石巨怪搖搖頭")');
    assert.equal(await q.locator('[data-testid=fv-pair]').count(), 0, '旁白出來前還沒有比較圖');
    await q.waitForSelector('#fv-mid [data-testid=fv-pair]');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-dd-pair.png') });
    const act4b = await say(2);   // 旁白＋「真的不一樣耶！」
    await q.waitForSelector('[data-testid=fv-pair]', { state: 'detached', timeout: 3000 });   // 「真的不一樣耶！」之後比較圖消失
    assert.equal(await q.locator('#water-talk .we-line').innerText(), '對不起，我們聽信傳聞，沒先問清楚就誤會你了。', '比較圖消失後才接道歉');
    const act4 = act4a.concat(act4b, await say(6));
    assert.equal(act4[2], '岩石巨怪：（岩石巨怪搖搖頭，把一顆自己的石頭和黑塊放在一起，比給你們看）');
    assert.equal(act4[7], '洛洛：你走路會發出咚咚咚的聲音……我們可以叫你「咚咚」嗎？');
    assert.equal(act4[8], '咚咚：（巨怪回頭，歪著頭，輕輕點了點頭）');
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.dongdong, kid, { timeout: 10000 });
    assert.deepEqual(await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return [p.fire.friend, s.getStarBalance(cid), !!document.getElementById('fire-village')]; }, kid), [true, stars0 + 3, false]);
    assert.ok(await q.evaluate((cid) => window.__cgpStore.getAchievements(cid).some((a) => a.id === 'dongdongFriend' && a.done), kid), '成就「咚咚的朋友」');
    // 第 65 格金屬門：從第 63 格擲到第 67 格 → 先停在 S3 第 65 格播完 5 句，才換到 S4
    await q.waitForFunction(() => !document.querySelector('#water-talk') && !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    await q.evaluate(() => { const d = document.querySelector('#confirm[open] [data-yes]'); if (d) d.click(); });
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); s.setPlayerTile(cid, 63); p.fire.seen.n63 = true; s.save(); s.random = () => 3.5 / 12; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.click('.dice-btn.d12');
    await q.waitForSelector('#water-talk [data-talk]', { timeout: 15000 });
    assert.equal(await q.locator('#map-world').getAttribute('data-scene'), 'fire-03', '金屬門對話時還在第 3 張地圖');
    assert.equal(await q.locator('#pawn').getAttribute('data-pos'), '65');
    const door = await say(5);
    assert.deepEqual([door[0], door[4]], ['洛洛：岩石後面……有一扇金屬門！', '小安：我們三個一起進去看看吧！']);
    await q.waitForFunction(() => document.querySelector('#map-world').getAttribute('data-scene') === 'fire-04', null, { timeout: 10000 });
    console.log('✔ 火島第 3 批：沿路短句、第 55 格四幕（偷看石頭村莊、黑塊比一比、選怎麼問、取名咚咚）⭐3、咚咚的朋友；第 65 格金屬門在 S3 播完才進 S4');
    await c.close();
  }

  // ---------- 2026-12-01 火島第 4 批＋第 1 天：沿路短句、第 80 格（黑塊放進缺口、情緒溫度計、深呼吸、倒數）、A 飛行夾爪 8 塊、B 緊急停機、劇情日 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire'; s.setPlayerTile(a.id, 75);
      p.fire.intro = true; p.fire.block = true; p.fire.friend = true; ['otis', 'farm', 'dongdong'].forEach((k) => { p.story[k] = s.today(); }); p.bag.d12 = 3; s.save(); return a.id; });
    async function say(n, pick) {
      const got = [];
      for (let i = 0; i < n; i++) {
        await q.waitForSelector('#water-talk [data-talk]', { timeout: 15000 });
        const t = await q.locator('#water-talk .we-line').innerText();
        got.push(await q.locator('#water-talk .we-who').innerText() + '：' + t);
        const btns = q.locator('#water-talk [data-talk]');
        await (pick != null && i === n - 1 ? btns.nth(pick) : btns.last()).click();
        await q.waitForFunction((t) => { const el = document.querySelector('#water-talk .we-line'); return !el || el.textContent !== t; }, t, { timeout: 5000 }).catch(() => {});
      }
      return got;
    }
    async function temp(v) { await q.waitForSelector('#fire-core.ask-temp'); await q.click('[data-testid=temp-' + v + ']'); }
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.story-guide[data-story="igniDay1"]').count(), 1, '發明家站在第 80 格旁');
    const stars0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    await q.evaluate(() => { window.__cgpStore.random = () => 4.5 / 12; });
    await q.click('.dice-btn.d12');
    assert.deepEqual(await say(1), ['小安：前面傳來「轟——」的聲音，就是我們在村子裡聽到的那種！']);
    await q.waitForSelector('#fire-core');
    const s1 = await say(9);
    assert.equal(s1[3], '發明家：又失敗了！怎麼又冒黑煙了！', '自我介紹前叫「發明家」');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-d1-core.png') });
    await say(1);
    await q.waitForSelector('[data-testid=fc-block]');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-d1-gap.png') });
    await q.click('[data-testid=fc-block]');   // 點一下也會自己放進缺口
    await q.waitForSelector('#fc-fit:not([hidden])');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).fire.block === false, kid, { timeout: 5000 });   // 黑塊還給伊格尼（「喀」之後）
    await say(6); await say(1);
    const rage = await say(2);
    assert.equal(rage[0], '發明家：可是……我就快成功了！現在不能停！啊啊啊！');
    await say(1);
    await temp(5); assert.match((await say(1))[0], /比煩躁還要生氣/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-d1-thermo.png') });
    await temp(10);
    await say(2);
    await say(1, 1); assert.deepEqual(await say(1), ['洛洛：大聲吼他，他會更急喔……']);
    await say(1, 0);   // 陪他一起深呼吸 5 次
    await say(1);
    await q.waitForSelector('[data-testid=fc-bubble]');
    for (let i = 0; i < 5; i++) {
      const b = await q.locator('[data-testid=fc-bubble]').boundingBox();
      await q.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await q.mouse.down(); await q.waitForTimeout(750); await q.mouse.up(); await q.waitForTimeout(150);
    }
    assert.match((await say(2))[0], /我不甘心/);
    await temp(1); await say(1); await temp(5);
    await say(2);
    await say(1, 0); await say(1);   // 先選大聲 → 提醒
    await say(1);   // 先聊聊他的火箭
    await say(3);
    await q.waitForSelector('[data-testid=fc-count]');
    const cheers = [];
    for (let i = 0; i < 10; i++) {
      await q.click('[data-testid=fc-count]');
      await q.waitForTimeout(120);
      assert.equal(await q.locator('#water-talk [data-talk]').count(), 0, '倒數時鼓勵的話不用按「好」');
      const pv = q.locator('#water-talk.passive');
      if (await pv.count()) { const t = (await pv.locator('.we-who').innerText()) + '：' + (await pv.locator('.we-line').innerText()); if (cheers[cheers.length - 1] !== t) cheers.push(t); }
    }
    assert.deepEqual(cheers, ['小安：慢慢來，我們陪著你。', '小安：你做得很好，再一下下就好。', '小安：肩膀放鬆，拳頭也鬆開來。']);
    await say(1); await temp(1);
    assert.deepEqual(await say(1), ['小安：你冷靜下來了，太好了！']);
    const intro = await say(5);
    assert.equal(intro[1], '伊格尼：我叫伊格尼。抱歉，我剛剛太急了。');
    await say(4); await say(1); await say(1); await say(1);
    // A 飛行夾爪
    await say(3);
    await q.waitForSelector('#fire-claw.teach #water-talk, #fire-claw.teach');
    await q.waitForSelector('#water-talk [data-talk]');
    assert.equal(await q.locator('.fcw-tag.aimtag').isVisible(), true, '說明時顯示「對準廢料」標籤');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-d1-claw.png') });
    await say(2);   // 伊格尼說明玩法（2 句；這時兩個標籤都出現）
    await q.waitForSelector('#fire-claw:not(.teach)');
    assert.deepEqual([await q.locator('.fcw-tag.aimtag').isVisible(), await q.locator('.fcw-tag.truck').isVisible()], [false, true], '操作時只留「裝載車」');
    const claw = async () => q.evaluate(() => { const r = document.querySelector('[data-testid=fcl-aim]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    async function flyTo(x, y) { const [cx, cy] = await claw(); await q.mouse.move(cx, cy); await q.mouse.down(); await q.mouse.move(x, y, { steps: 6 }); await q.mouse.up(); }
    async function press(id, re) { await q.click('[data-testid=' + id + ']'); await q.waitForFunction((src) => new RegExp(src).test(document.querySelector('#fcl-say').textContent), re.source, { timeout: 6000 }); }
    await q.waitForTimeout(300);
    const aim0 = await claw();
    await q.locator('.fcl-pad .rt').dispatchEvent('pointerdown'); await q.waitForTimeout(300); await q.locator('.fcl-pad .rt').dispatchEvent('pointerup');
    assert.ok((await claw())[0] > aim0[0] + 5, '方向鍵 ▶ 讓瞄準圈往右');
    const bed0 = await q.locator('[data-testid=fcl-bed]').boundingBox();   // 車斗那邊沒有碎片：先試一次夾空
    await flyTo(bed0.x + bed0.width / 2, bed0.y + bed0.height / 2); await press('fcl-grab', /沒夾到/);
    assert.ok(await q.locator('[data-testid=fcl-piece][data-bad=crop]').count() === 1, '干擾物裡有 1 個農作物');
    const cropB = await q.locator('[data-testid=fcl-piece][data-bad=crop]').boundingBox();   // 夾到農作物：提示、放回去
    await flyTo(cropB.x + cropB.width / 2, cropB.y + cropB.height / 2); await press('fcl-grab', /不能破壞農作物/);
    await q.waitForFunction(() => !document.querySelector('[data-bad=crop]').classList.contains('got') && !document.querySelector('#fcl-grab').disabled, null, { timeout: 5000 });
    for (let k = 0; k < 8; k++) {
      const pb = await q.locator('[data-testid=fcl-piece]:not(.got):not([data-bad])').first().boundingBox();
      await flyTo(pb.x + pb.width / 2, pb.y + pb.height / 2); await press('fcl-grab', /夾到了/);
      if (k === 0) { await flyTo(pb.x + pb.width / 2, pb.y + pb.height / 2 - 40); await press('fcl-drop', /要移到回收車的車斗上面/); }   // 還沒到車斗不能放
      const bb = await q.locator('[data-testid=fcl-bed]').boundingBox();
      await flyTo(bb.x + bb.width / 2, bb.y + bb.height / 2); await press('fcl-drop', k < 7 ? /放進車斗了/ : /都回收了/);
    }
    assert.equal(await q.locator('.fcw-pile img').count(), 8, '8 塊都在車斗裡');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-d1-claw-done.png') });
    await q.click('[data-testid=fcl-done]');
    assert.match((await say(2))[0], /8 塊都撿回來了/);
    // B 緊急停機
    await say(1); await say(1);
    await q.waitForSelector('#fc-pad [data-testid=fc-stop]');   // 2026-12-06 放在場景下方
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-d1-stop.png') });
    await q.click('[data-testid=fc-stop]');
    await say(3);
    // 收尾
    const end = await say(4);
    assert.equal(end[3], '伊格尼：明天我們搭隧道快車下山吧。');
    await q.waitForSelector('[data-testid=fire-day1-card]');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-d1-card.png') });
    await q.click('#fc-day-ok');
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.igniDay1, kid, { timeout: 10000 });
    assert.deepEqual(await q.evaluate((cid) => { const s = window.__cgpStore; return [s.getStarBalance(cid), s.fireRestToday(cid)]; }, kid), [stars0 + 3, true]);
    await q.waitForFunction(() => !document.getElementById('fire-core') && !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    assert.match(await q.locator('.map-page').innerText(), /今天的劇情冒險完成了/);
    // 家長試玩 #claw-test：直接開娃娃機，不寫存檔
    await q.goto(url + '#claw-test'); await q.reload();
    await q.waitForSelector('#fire-claw'); await say(2);
    await q.waitForSelector('#fire-claw:not(.teach)');
    console.log('✔ 火島第 4 批＋第 1 天：沿路短句、黑塊放進缺口、情緒溫度計（觀察 3 次、深呼吸、聊火箭、倒數）、飛行夾爪 8 塊、緊急停機、⭐3、劇情日');
    await c.close();
  }

  // ---------- 2026-12-03 火島第 5 批：第 80 格第 2 天（快車→廣場道歉、遙控器→冷卻故障、監控螢幕→奧提斯和祖傳石門）、第 3 天（石門點格子→道歉→安全檢查）、無人機遙控器、無人機載我 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpStoryTunnel = { result: 'arrive', stars: 6 }; window.__cgpDroneSecs = 4; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire'; s.setPlayerTile(a.id, 80);
      p.fire.intro = true; p.fire.friend = true; ['otis', 'farm', 'dongdong', 'igniDay1'].forEach((k) => { p.story[k] = '2026-11-01'; }); p.bag.d12 = 3; s.save(); return a.id; });
    const log = [];
    async function say(n, pick) {
      for (let i = 0; i < n; i++) {
        await q.waitForSelector('#water-talk [data-talk]', { timeout: 15000 });
        const t = await q.locator('#water-talk .we-line').innerText();
        log.push(await q.locator('#water-talk .we-who').innerText() + '：' + t);
        const btns = q.locator('#water-talk [data-talk]');
        await (pick != null && i === n - 1 ? btns.nth(pick) : btns.last()).click();
        await q.waitForFunction((t) => { const el = document.querySelector('#water-talk .we-line'); return !el || el.textContent !== t; }, t, { timeout: 5000 }).catch(() => {});
      }
    }
    /** 一直按「下一句」，直到出現 sel（或出現選擇題） */
    async function talkUntil(sel) {
      for (let i = 0; i < 120; i++) {
        if (await q.locator(sel).count()) return;
        if (await q.locator('#water-talk [data-talk]').count()) {
          if (await q.locator('#water-talk [data-talk]').count() > 1) return;   // 選擇題
          await say(1); continue;
        }
        await q.waitForTimeout(150);
      }
      throw new Error('等不到 ' + sel);
    }
    const shot = async (name) => { if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-d23-' + name + '.png') }); };
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.story-guide[data-story="igniDay2"]').count(), 1, '第 2 天：伊格尼站在第 80 格旁');
    assert.equal(await q.locator('.story-guide[data-story="igniDay3"]').count(), 0, '同一格只顯示一段');
    const stars0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    await q.click('.dice-btn.d12');   // 停在第 80 格：開始第 2 天（不擲骰）
    await q.waitForSelector('[data-testid=fire-day2-start]'); await shot('start');
    await q.click('#fs5-card-ok');
    await talkUntil('[data-testid=fs5-ride]'); await shot('garage');
    assert.deepEqual(log.slice(0, 2), ['伊格尼：這條隧道是我挖來運材料的，可以直接通到山腳下。', '洛洛：咚咚，你不一起去嗎？']);
    await q.click('[data-testid=fs5-ride]');
    await say(1);   // 要出發囉
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).fire.d2 === 1, kid, { timeout: 8000 });
    assert.equal(await q.evaluate((cid) => !!window.__cgpStore.getPlayer(cid).tunnelUnlocked, kid), true, '搭過主線快車：小遊戲格會出現快車');
    await talkUntil('#water-talk [data-talk] + [data-talk]'); await shot('choice-mis');
    assert.ok(log.includes('伊格尼：對不起。我不會再讓火箭發射實驗影響到別人了。'));
    await say(1, 0); assert.match(log[log.length - 1], /要對米斯說什麼/);
    await say(1); assert.match(log[log.length - 1], /生氣是可以的/);
    await say(1, 1);
    await talkUntil('[data-testid=fs5-remote]'); await shot('remote');
    assert.ok(log.includes('伊格尼：小安，這是飛行夾爪的遙控器，送給你。'), '第 17 句顯示孩子的名字');
    await q.click('[data-testid=fs5-remote]');
    await say(1); assert.match(log[log.length - 1], /得到「無人機遙控器」/);
    await talkUntil('[data-testid=fs5-monitor]'); await shot('monitor');
    assert.equal(await q.locator('#fire-s5').getAttribute('data-bg'), 'village_plaza_smoke', '巨響後火山冒濃煙');
    await q.locator('[data-testid=fs5-pipe]:not([data-bad])').first().dispatchEvent('click');
    assert.match(await q.locator('#fs5-say').innerText(), /這段是綠色的，很正常/);
    await q.locator('[data-testid=fs5-pipe][data-bad]').dispatchEvent('click');
    await talkUntil('#water-talk [data-talk] + [data-talk]');
    assert.equal(await q.locator('#fire-s5').getAttribute('data-bg'), 'gate_idle', '奧提斯家後院的石門');
    await shot('choice-otis');
    await say(1, 0); assert.match(log[log.length - 1], /要怎麼跟奧提斯爺爺說/);
    await say(1); assert.match(log[log.length - 1], /要先讓他放心/);
    await say(1, 1);
    await talkUntil('[data-testid=fire-day2-card]'); await shot('day2-card');
    assert.ok(log.includes('奧提斯：石門很久沒用了，要充一個晚上的能量才能打開。'));
    await q.click('#fs5-card-ok');
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.igniDay2, kid, { timeout: 10000 });
    await q.waitForFunction(() => !document.getElementById('fire-s5') && !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    assert.deepEqual(await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return [s.getStarBalance(cid), s.fireRestToday(cid), p.bag.droneRemote, p.bag.magicDice]; }, kid), [stars0 + 6 + 3, true, 1, 1], '快車 ⭐6＋第 2 天 ⭐3、劇情日、遙控器、神奇骰子');
    assert.match(await q.locator('.map-hint').innerText(), /下次出發：穿過祖傳石門/);
    assert.equal(await q.locator('.story-guide[data-story="igniDay3"]').count(), 1);
    await q.locator('.story-guide[data-story="igniDay3"]').click();   // 劇情日：點伊格尼不會接著演第 3 天
    await q.waitForTimeout(600);
    assert.equal(await q.locator('#fire-s5').count(), 0, '同一天不能接著看第 3 天');
    await shot('map-rest');
    // 無人機遙控器（劇情日照常可以玩；測試把 3 分鐘縮成 4 秒）
    assert.match(await q.locator('[data-action=use-drone]').innerText(), /玩一局/);
    await q.click('[data-action=use-drone]');
    await q.waitForSelector('#fire-claw.drone'); await say(1);
    assert.match(log[log.length - 1], /今天也拜託你了！小心別碰到作物喔！/);
    assert.deepEqual(await q.evaluate(() => ['', '[data-bad=stone]', '[data-bad=crop]'].map((b) => document.querySelectorAll('[data-testid=fcl-piece]' + (b ? b : ':not([data-bad])')).length)), [10, 5, 5], '黑塊 10、石頭 5、作物 5');
    await shot('drone');
    await q.waitForSelector('[data-testid=drone-result]', { timeout: 10000 });
    assert.match(await q.locator('[data-testid=drone-result]').innerText(), /0 分/);
    await q.click('[data-testid=fcl-done]');
    await q.waitForFunction(() => !document.getElementById('fire-claw'), null, { timeout: 5000 });
    assert.match(await q.locator('[data-action=use-drone]').innerText(), /遙控器充電中，明天再來/);
    // 第 3 天（隔天）
    await q.evaluate(() => { const s = window.__cgpStore, t = s.now().getTime(); s.now = () => new Date(t + 86400000); });
    await q.evaluate((cid) => { const s = window.__cgpStore, it = s.addItem({ kind: 'bonus', name: '大2', points: 100 }); s.recordItem(cid, it.id); s.settleToday(cid); s.getPlayer(cid).bag.droneRide = 2; s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.locator('.story-guide[data-story="igniDay3"]').click();
    await q.waitForSelector('[data-testid=fire-day3-start]'); await q.click('#fs5-card-ok');
    await talkUntil('[data-testid=fs5-gate]'); await shot('gate-glow');
    assert.equal(await q.locator('#fire-s5').getAttribute('data-bg'), 'gate_glow', '石門亮起來');
    await q.click('[data-testid=fs5-gate]');
    await q.waitForSelector('[data-testid=fs5-warp]'); await shot('warp');
    assert.match(await q.locator('[data-testid=fs5-warp]').innerText(), /傳送到火箭發射基地/);
    await q.locator('[data-testid=fs5-warp]').dispatchEvent('click');   // 按鈕一直在發光（Playwright 會等它停）
    await talkUntil('[data-testid=fs5-check]');
    assert.equal(await q.locator('#fire-s5').getAttribute('data-bg'), 'base_core', '傳送到基地');
    assert.ok(log.includes('魯莫：是我把猜的事說成真的，害你被趕走。對不起。'));
    await shot('check');
    for (const k of ['stop', 'tape', 'gear']) { await q.click('[data-testid=fs5-chk-' + k + ']'); await q.waitForTimeout(150); }
    await shot('check-done');
    await talkUntil('[data-testid=fire-day3-card]'); await shot('day3-card');
    assert.equal(log[log.length - 1], '小安：大家一起，出發！');
    await q.click('#fs5-card-ok');
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.igniDay3, kid, { timeout: 10000 });
    await q.waitForFunction(() => !document.getElementById('fire-s5') && !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.fireRestToday(cid), kid), false, '第 3 天看完可以照常擲骰');
    // 無人機載我：往前 1～3 格
    await q.click('[data-action=pick-drone]');
    assert.match(await q.locator('.map-hint').innerText(), /無人機載我/);
    await q.waitForSelector('.mtile.mt-pick[data-n="83"]');
    assert.deepEqual(await q.$$eval('.mtile.mt-pick', (els) => els.map((e) => +e.dataset.n).sort((x, y) => x - y)), [81, 82, 83], '只能往前 1～3 格');
    await shot('drone-pick');
    const db = await q.locator('.mtile[data-n="82"]').boundingBox();
    await q.mouse.click(db.x + db.width / 2, db.y + db.height / 2);
    await q.waitForSelector('#confirm[open]');
    assert.match(await q.locator('#confirm').innerText(), /無人機載你飛到第 82 格/);
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 82, kid, { timeout: 8000 });
    await q.waitForSelector('#pawn .pawn-drone');
    await shot('drone-carry');
    await q.waitForFunction(() => !document.querySelector('#pawn .pawn-drone') && !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.droneRide, kid), 1);
    // 2026-12-27 家長：每天最多 2 次，用完按鈕變灰、寫「今天已用完」
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).bag.droneRide = 2; s._logItem(cid, 'use', 'droneRide', 1, '背包', ''); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    const dr = q.locator('[data-action=pick-drone]');
    assert.equal(await dr.isDisabled(), true); assert.match(await dr.innerText(), /今天已用完/);
    console.log('✔ 火島第 5 批：第 2 天快車（主線星星、解鎖）→ 廣場道歉（選對米斯說的話）→ 收下遙控器 → 監控螢幕找紅色管線 → 奧提斯和祖傳石門 ⭐3＋神奇骰子、劇情日；無人機遙控器每天 1 局；第 3 天石門傳送按鈕、安全檢查 ⭐3 解鎖；無人機載我往前');
    await c.close();
  }

  // ---------- 2026-12-04 火島第 6 批：第 90 格火箭搶修隊（深呼吸、7 回合選人、感測器配對）、第 100 格安全發射（石門碎片、GO／NO GO、保護蓋＋長按、倒數、升空、待續、通關） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpLaunchFast = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire'; s.setPlayerTile(a.id, 90);
      p.fire.intro = true; p.fire.friend = true; ['otis', 'farm', 'dongdong', 'igniDay1', 'igniDay2', 'igniDay3'].forEach((k) => { p.story[k] = '2026-11-01'; }); p.bag.d12 = 3; s.save(); return a.id; });
    const log = [];
    async function say(n, pick) {
      for (let i = 0; i < n; i++) {
        await q.waitForSelector('#water-talk [data-talk]', { timeout: 15000 });
        const t = await q.locator('#water-talk .we-line').innerText();
        log.push(await q.locator('#water-talk .we-who').innerText() + '：' + t);
        const btns = q.locator('#water-talk [data-talk]');
        await (pick != null && i === n - 1 ? btns.nth(pick) : btns.last()).click();
        await q.waitForFunction((t) => { const el = document.querySelector('#water-talk .we-line'); return !el || el.textContent !== t; }, t, { timeout: 5000 }).catch(() => {});
      }
    }
    async function talkUntil(sel) {
      for (let i = 0; i < 160; i++) {
        if (await q.locator(sel).count()) return;
        if (await q.locator('#water-talk [data-talk]').count()) {
          if (await q.locator('#water-talk [data-talk]').count() > 1) return;
          await say(1); continue;
        }
        await q.waitForTimeout(150);
      }
      throw new Error('等不到 ' + sel);
    }
    const shot = async (name) => { if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'fire-b6-' + name + '.png') }); };
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.story-guide[data-story="rocketCrew"]').count(), 1, '第 90 格：伊格尼站在格子旁');
    const stars0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    await q.click('.dice-btn.d12');   // 停在第 90 格：開始搶修（不擲骰）
    await talkUntil('[data-testid=fc-bubble]'); await shot('crew-breathe');
    assert.deepEqual(log.slice(0, 2), ['：（大家來到修復區，管子冒著白煙，警示燈一直閃）', '伊格尼：讓開，我自己來！我一個人就能修好！']);
    for (let i = 0; i < 3; i++) {
      const b = await q.locator('[data-testid=fc-bubble]').boundingBox();
      await q.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await q.mouse.down(); await q.waitForTimeout(750); await q.mouse.up(); await q.waitForTimeout(150);
    }
    const ANS = { 大管子: 'dd', 冷卻水管: 'mis', 支架: 'rumo', 排氣口: 'lolo', 感測器: 'me', 冷卻槽: 'dd', 新水管: 'rumo' };
    for (let r = 0; r < 7; r++) {
      await talkUntil('[data-testid=f6-crew-dd]:not([disabled])');
      assert.equal(await q.locator('#water-talk [data-talk]').count(), 0, '伊格尼說狀況時不用按「好」，直接選人物');
      const last = await q.locator('#water-talk.passive .we-line').innerText(), key = Object.keys(ANS).find((k) => last.includes(k));
      assert.ok(key, '伊格尼在控制室說狀況：' + last);
      if (r === 0) {
        await shot('crew-pick');
        await q.click('[data-testid=f6-crew-mis]');   // 第 2 回合先選錯：提示、再選一次
        await q.waitForSelector('#water-talk.passive .we-line:text("要很大很大的力氣，誰的力氣最大？")');
        await q.waitForSelector('[data-testid=f6-crew-dd]:not([disabled])');
      }
      await q.click('[data-testid=f6-crew-' + ANS[key] + ']');
      if (ANS[key] === 'me') {
        await talkUntil('[data-testid=f6-sensor]'); await shot('crew-sensor');
        await q.click('[data-testid=f6-plug-circle]'); await q.click('[data-testid=f6-sock-tri]');
        assert.match(await q.locator('#fs5-say').innerText(), /形狀不一樣喔/);
        for (const k of ['circle', 'tri', 'square']) { await q.click('[data-testid=f6-plug-' + k + ']'); await q.click('[data-testid=f6-sock-' + k + ']'); }
        await q.waitForSelector('[data-testid=f6-sensor]', { state: 'detached', timeout: 5000 });
      } else if (r === 1) { await q.waitForSelector('#water-talk.passive .we-line:text("田裡的水管我修過好多次")'); await shot('crew-pose'); }
    }
    await talkUntil('[data-testid=f6-crew-card]'); await shot('crew-card');
    assert.equal(await q.locator('#fire-s5').getAttribute('data-bg'), 'repair_clear', '白煙散掉');
    assert.equal(log[log.length - 1], '伊格尼：我記得。我每天都會去田裡幫忙，直到修好。');
    await q.click('#fs5-card-ok');
    await q.waitForFunction((cid) => !!window.__cgpStore.getPlayer(cid).story.rocketCrew, kid, { timeout: 10000 });
    await q.waitForFunction(() => !document.getElementById('fire-s5') && !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    assert.deepEqual(await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return [s.getStarBalance(cid), !!p.fire.crew, s.fireRestToday(cid)]; }, kid), [stars0 + 3, false, false], '⭐3；選錯過一次不拿成就；不是劇情日');
    // 第 100 格
    await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 100); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    // 2026-12-22 AI 短影片 V3：這一段改成真的播火箭影片（4 倍速），記下每句台詞當下影片停在幾秒
    await q.evaluate(() => {
      delete window.__cgpNoVideo; window.__v3 = [];
      new MutationObserver(() => {
        const v = document.querySelector('#fire-s5 .cgv video'), t = document.querySelector('#water-talk .we-line');
        if (v) v.playbackRate = 4;
        const row = (t ? t.textContent : '') + '｜' + (v ? (v.closest('.cgv').classList.contains('on') ? 'on' : 'off') + '@' + v.currentTime.toFixed(2) + (v.paused ? 'p' : '') : '');
        const last = window.__v3[window.__v3.length - 1];
        if (!last || last.split('｜')[0] !== row.split('｜')[0]) window.__v3.push(row);
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    const chest0 = await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.giftMysteryChest || 0, kid);
    await q.click('.dice-btn.d12');
    await talkUntil('[data-testid=f6-shard-card]'); await shot('shard');
    assert.ok(log.includes('奧提斯：想念火島的時候，就握著石門碎片吧。'));
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.stoneShard, kid), 1, '收下古老石門碎片');
    await q.click('#fs5-card-ok');
    // 2026-12-23 家長：發射許可、倒數、升空影片的台詞自己帶過（沒有「好」按鈕），孩子只點 GO、按發射鈕
    const said = () => q.evaluate(() => window.__v3.map((r) => r.split('｜')[0]).filter(Boolean));
    await talkUntil('[data-testid=f6-go-0]:not([disabled])'); await shot('go');
    assert.equal(await q.locator('#fire-s5').getAttribute('data-bg'), 'mission_control');
    assert.deepEqual((await said()).slice(-2), ['這裡是控制中心！開始發射許可確認！', '天氣組？'], '洛洛點名自己帶過');
    // 2026-12-27 家長：自己帶過的台詞也可以點畫面直接換下一句（剛出現的 0.35 秒不算）；沒有 tap 的不受影響
    assert.deepEqual(await q.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = [];
      const w = window.__cgpTalkSeq([{ who: 'x', text: '一', passive: true, tap: true, auto: 9000 }, { who: 'x', text: '二', passive: true, auto: 9000 }]);
      const el = document.getElementById('water-talk'), t = () => el.querySelector('.we-line').textContent;
      out.push(getComputedStyle(el).pointerEvents); el.click(); out.push(t()); await wait(420); el.click(); out.push(t(), getComputedStyle(el).pointerEvents); await wait(420); el.click(); out.push(t()); el.remove(); return out;
    }), ['auto', '一', '二', 'none', '二']);
    for (let i = 0; i < 5; i++) {
      await q.waitForSelector('[data-testid=f6-go-' + i + ']:not([disabled])');
      assert.equal(await q.locator('#water-talk [data-talk]').count(), 0, '點名、喊 GO 都不用按「好」');
      await q.locator('[data-testid=f6-go-' + i + ']').dispatchEvent('click');
    }
    await q.waitForSelector('[data-testid=f6-lid]'); await shot('console');
    assert.ok((await said()).includes('火箭一切正常——GO！'));
    assert.ok((await said()).includes('全部 GO！發射許可：通過！'));
    assert.ok((await said()).includes('準備好了嗎？讓我們一起開始倒數！'));
    await q.locator('[data-testid=f6-lid]').dispatchEvent('click');
    await q.waitForSelector('[data-testid=f6-fire]:not([hidden])');
    const fb = await q.locator('[data-testid=f6-fire]').boundingBox();
    await q.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2);
    await q.mouse.down(); await q.waitForTimeout(40); await q.mouse.up();
    assert.match(await q.locator('#fs5-say').innerText(), /要一直按住喔/);
    if (SHOT_DIR) await q.evaluate(() => { window.__cgpLaunchFast = false; });   // 截圖時倒數用真實速度
    await q.mouse.down(); await q.waitForTimeout(400); await q.mouse.up();
    if (SHOT_DIR) {   // 2026-12-06 家長要看發射連續截圖：倒數每秒一張、升空後每句一張
      await talkUntil('#fire-s5.counting');
      for (let n = 10; n >= 0; n--) { await q.waitForSelector('#fire-s5[data-count="' + n + '"]', { timeout: 5000 }); await q.waitForTimeout(450); await shot('launch-' + String(10 - n).padStart(2, '0')); }
      for (let i = 0, last = ''; i < 8 && !(await q.locator('[data-testid=f6-nav]').count()); i++) {   // 台詞自己帶過：每換一句截一張
        await q.waitForFunction((last) => { const el = document.querySelector('#water-talk .we-line'); return el && el.textContent !== last; }, last, { timeout: 15000 });
        last = await q.locator('#water-talk .we-line').innerText(); await q.waitForTimeout(300); await shot('launch-talk-' + i);
      }
      await q.evaluate(() => { window.__cgpLaunchFast = true; });
    }
    if (SHOT_DIR) { await q.evaluate(() => { window.__cgpLaunchFast = false; }); await q.waitForSelector('[data-testid=f6-nav]', { timeout: 30000 }); await shot('nav'); await q.evaluate(() => { window.__cgpLaunchFast = true; }); }
    await q.waitForSelector('[data-testid=f6-tbc]', { timeout: 30000 });
    assert.ok((await said()).includes('咦？航線好像有一點點偏……應該沒關係吧？'), '導航螢幕那段也自己帶過');
    assert.ok((await said()).includes('自動發射程序啟動！最後十秒——大家一起數！'));
    assert.ok((await said()).includes('LIFTOFF！火箭成功升空！'));
    assert.equal(log.filter((x) => /LIFTOFF|有夢想很好|穿過雲層/.test(x)).length, 0, '升空後的台詞都不用按「好」');
    assert.match(await q.locator('#f6-clock').innerText(), /^T＋/);
    await q.waitForSelector('[data-testid=f6-tbc]', { timeout: 30000 }); await shot('tbc');
    assert.equal(await q.locator('#fire-s5').getAttribute('data-bg'), 'rocket_sky');
    {   // 2026-12-23 家長：V3 不停住、一口氣播完，升空後 5 句照影片時間當字幕換句；座艙藏起影片；待續卡片時影片已收掉
      const v3 = await q.evaluate(() => window.__v3.slice()), t = (re) => (v3.find((r) => re.test(r.split('｜')[0])) || '').split('｜')[1] || '';
      const sec = (x) => Number((x.match(/@([\d.]+)/) || [])[1]);
      const near = (re, want) => assert.ok(/^on@[\d.]+$/.test(t(re)) && Math.abs(sec(t(re)) - want) < 0.7, '第 ' + want + ' 秒換字幕、影片沒停：' + t(re));
      near(/LIFTOFF！火箭成功升空/, 11); near(/火箭已經離開發射塔/, 13); near(/出發——飛向火星/, 15); near(/大家用力揮手/, 16.8); near(/火箭穿過雲層/, 18.6);
      assert.ok(!v3.some((r) => /震動好大|通過最用力/.test(r)), '拿掉 2 句');
      const onT = v3.filter((r) => /｜on@/.test(r)).map((r) => sec(r.split('｜')[1]));
      assert.ok(onT.every((x, i) => !i || x >= onT[i - 1] - 0.05), '影片沒有倒退、跳段：' + onT.join(','));
      assert.match(t(/有夢想很好/), /^off@/, '座艙那段用靜態圖（影片播完才演）');
      assert.ok(v3.findIndex((r) => /火箭穿過雲層/.test(r)) < v3.findIndex((r) => /有夢想很好/.test(r)), '雲層字幕在座艙之前');
      assert.equal(await q.evaluate(() => window.CGPVideo.LIST.rocket.src), 'video/rocket_v2.mp4', '有聲版');
      assert.equal(await q.locator('#fire-s5 .cgv').count(), 0, '待續卡片時影片已收掉');
      assert.equal(await q.evaluate((cid) => window.__cgpStore.videoSeen(cid, 'rocket'), kid), true, '看過火箭影片');
    }
    await q.click('#fs5-card-ok');
    await q.waitForSelector('[data-testid=fire-end-card]'); await shot('clear');
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [!!p.story.launch, p.fire.launched, (p.islandClears || {}).fire, p.bag.stoneShard]; }, kid), [true, true, 1, 1]);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.giftMysteryChest || 0, kid), chest0 + 1, '第一次通關：神祕寶箱 ×1');
    assert.match(await q.locator('[data-testid=fire-end-card]').innerText(), /下次出發會前往「金島」/);
    await q.click('[data-fire-ok]');
    await q.waitForFunction(() => !document.getElementById('clear-screen') && !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    console.log('✔ 火島第 6 批：第 90 格深呼吸 3 次、7 回合選人（選錯提示）、感測器配對、白煙散掉 ⭐3；第 100 格石門碎片、GO／NO GO 5 組、保護蓋＋長按（放開提示）、倒數升空（AI 短影片 V3 有聲、不停住、字幕帶過）、導航螢幕、待續、通關寶箱');
    await c.close();
  }

  // ---------- 2026-12-01 家長回報：火島走到地圖最後幾格時，先在這張地圖說完沿路短句，再換下一張 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'fire'; s.setPlayerTile(a.id, 17);
      p.fire.intro = true; p.story.otis = s.today(); p.bag.d6 = 2; s.save(); return a.id; });
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.evaluate(() => { window.__cgpStore.random = () => 3.5 / 6; });   // 擲出 4：第 18 → 21 格（第 21 格是 S2）
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#water-talk [data-talk]', { timeout: 15000 });
    assert.match(await q.locator('#water-talk .we-line').innerText(), /聲音好像是從山那邊傳來的/);
    assert.equal(await q.locator('#map-world').getAttribute('data-scene'), 'fire-01', '第 18 格的短句在 S1 播');
    await q.locator('#water-talk [data-talk]').last().click();
    await q.waitForFunction(() => document.querySelector('#map-world').getAttribute('data-scene') === 'fire-02', null, { timeout: 10000 });
    await q.waitForSelector('#water-talk [data-talk]', { timeout: 15000 });
    assert.match(await q.locator('#water-talk .we-line').innerText(), /火山變得好大/, '換到 S2 後才播第 21 格');
    console.log('✔ 火島：走過地圖最後幾格，先在這張地圖說完沿路短句再換場景');
    await c.close();
  }

  // ---------- 水島（2026-11-17；預設未開放，water: true 才開）：入島、漁夫迎接、必要關卡、鯊魚、燈籠魚、萊莫、通關回金島 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true, wood: true, water: true });
    await c.addInitScript(() => { window.__cgpFastEnding = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const F6 = (n) => (n - 0.5) / 6, F12 = (n) => (n - 0.5) / 12;
    const kid = await q.evaluate(() => {
      const s = window.__cgpStore, a = s.addChild({ name: '小安' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      const p = s.getPlayer(a.id); p.island = 'wood'; s.setPlayerTile(a.id, 100);
      ['ore', 'rail', 'tower', 'pinecone', 'woodpecker', 'flowers', 'chorus', 'treehouse', 'invite', 'party'].forEach((k) => { p.story[k] = '2026-11-17'; });
      p.islandClears.wood = 1; p.bag.d6 = 20; p.bag.skates = 1; p.bag.wings = 1; p.bag.door = 1; p.bag.shield = 0; s.save(); return a.id;
    });
    // 對話一句一句點到底，直到出現 sel
    async function talkUntil(sel, ms = 15000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        if (!(await q.locator('#water-talk').count()) && await q.locator(sel).count() && await q.locator(sel).first().isVisible()) { await q.waitForTimeout(150); if (!(await q.locator('#water-talk').count())) return; }
        if (await q.locator('#water-talk [data-talk]').count()) { await q.locator('#water-talk [data-talk]').last().click(); await q.waitForTimeout(60); }
        else await q.waitForTimeout(120);
      }
      throw new Error('等不到 ' + sel);
    }
    // 等這一步全部演完：沒有對話、沒有任務視窗、角色沒在演出、骰子可以按
    async function idle(ms = 20000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        if (await q.locator('#water-talk [data-talk]').count()) { await q.locator('#water-talk [data-talk]').last().click(); await q.waitForTimeout(60); continue; }
        const busy = await q.evaluate(() => !!document.getElementById('party-shade') || document.body.classList.contains('pawn-acting') || !!document.querySelector('.dice-btn.d6[disabled]') || !!document.getElementById('water-talk'));
        if (!busy) { await q.waitForTimeout(200); if (!(await q.evaluate(() => !!document.getElementById('water-talk') || !!document.getElementById('party-shade')))) return; }
        await q.waitForTimeout(120);
      }
      throw new Error('畫面一直沒有空下來');
    }
    const setRand = (v) => q.evaluate((x) => { window.__cgpStore.random = () => x; }, v);
    const P = () => q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return { island: p.island, pos: p.pos, story: p.story, water: p.water, gift: p.bag.giftMysteryChest, clears: p.islandClears.water || 0 }; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    // 1. 木島第 100 格擲 6 → 水島開場 → 漁夫迎接（3 句＋拿魚桶）→ 走 1～6，經過第 4 格撿到牛奶瓶
    await setRand(F6(6));
    await q.click('.dice-btn.d6');
    await q.waitForSelector('[data-testid=water-open-card]', { timeout: 15000 });
    if (SHOT_DIR) { await q.waitForTimeout(700); await q.screenshot({ path: path.join(SHOT_DIR, '44-water-open.png') }); }
    assert.match(await q.locator('[data-testid=water-open-card]').innerText(), /歡迎來到水島[\s\S]*珊瑚淺灘/);
    await q.click('[data-trip-ok]');
    await q.waitForSelector('#water-talk');
    assert.match(await q.locator('#water-talk').innerText(), /漁夫爺爺[\s\S]*歡迎來到水島/);
    await q.click('#water-talk [data-talk]');
    assert.match(await q.locator('#water-talk').innerText(), /溜冰鞋、飛行翼和傳送門都不能用/);
    await q.click('#water-talk [data-talk]');
    assert.match(await q.locator('#water-talk').innerText(), /拿魚桶和泡泡網/);
    await q.click('#water-talk [data-talk]');
    await q.waitForSelector('#water-talk');
    assert.match(await q.locator('#water-talk').innerText(), /先在珊瑚灣撈 10 條魚/, '拿到魚桶就開始撈魚');
    await q.click('#water-talk [data-talk]');
    await q.waitForSelector('[data-fg=start]');
    assert.match(await q.locator('#fg-caught').innerText(), /0 \/ 10/);
    await q.click('[data-fg=later]');   // 等一下再撈：第 34 格會再接著撈
    await q.waitForSelector('#water-talk', { timeout: 8000 });   // 第 4 格：牛奶瓶
    assert.match(await q.locator('#water-talk').innerText(), /玻璃牛奶瓶/);
    await q.click('#water-talk [data-talk]');
    await q.waitForSelector('#confirm [data-testid=event]', { timeout: 8000 });   // 第 6 格是寶箱：事件視窗
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting') && !document.getElementById('water-talk'), null, { timeout: 8000 });
    let st = await P();
    assert.deepEqual([st.island, st.pos, st.water.bucket, st.water.bottle, st.water.welcomed], ['water', 6, true, true, true]);
    assert.equal(await q.locator('[data-action=use-skates]').count(), 0, '水島沒有溜冰鞋按鈕');
    assert.equal(await q.locator('.dice-btn.beluga').count(), 1, '換成小白鯨按鈕');
    assert.equal(await q.locator('.item-btn[data-kind=wings], .item-btn[data-kind=door]').count(), 0, '水島不顯示飛行翼、傳送門');
    assert.equal(await q.locator('#map-world').getAttribute('data-scene'), 'water-01');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'water-map.png') });
    // 2. 第 6 格擲 6 → 停在第 8 格（剩下 4 步作廢）→ 自動開拼圖 → 20 片拼完
    await setRand(F6(6));
    await q.click('.dice-btn.d6');
    await talkUntil('.memo-piece');
    assert.equal((await P()).pos, 8, '停在第 8 格');
    // 真的拼圖：放哪都可以（放錯不擋），提示會標出放錯的，拖曳可以移動或交換
    await q.click('.memo-piece[data-piece="1"]'); await q.click('.memo-slot[data-slot="0"]');
    assert.equal(await q.locator('.memo-slot[data-slot="0"]').getAttribute('data-piece-on'), '1', '放錯位置也可以放');
    await q.click('#memo-hint');
    assert.equal(await q.locator('.memo-slot.wrong').getAttribute('data-slot'), '0', '提示標出放錯的那片');
    const dragTo = async (from, to) => {
      const a = await q.locator(from).boundingBox(), b = await q.locator(to).boundingBox();
      await q.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await q.mouse.down();
      await q.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 20, { steps: 4 });
      await q.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await q.mouse.up();
    };
    await dragTo('.memo-slot[data-slot="0"]', '.memo-slot[data-slot="1"]');   // 拖到正確位置
    assert.deepEqual([await q.locator('.memo-slot[data-slot="0"]').getAttribute('data-piece-on'), await q.locator('.memo-slot[data-slot="1"]').getAttribute('data-piece-on')], [null, '1'], '拖曳移動拼片');
    await dragTo('.memo-piece[data-piece="0"]', '.memo-slot[data-slot="0"]');   // 從下面拖上去
    await q.click('#memo-hint');
    assert.equal(await q.locator('.memo-slot.hint').count(), 1, '都沒放錯時：提示亮出下一片的位置');
    { const hk = await q.locator('.memo-piece.on').getAttribute('data-piece'); await q.click('.memo-piece[data-piece="' + hk + '"]'); assert.equal(await q.locator('.memo-piece.on').count(), 1, '提示選好的碎紙再點一次，仍然維持選取'); }
    for (let k = 2; k < 20; k++) { await q.click('.memo-piece[data-piece="' + k + '"]'); await q.click('.memo-slot[data-slot="' + k + '"]'); }
    await q.waitForSelector('#scene-ok');
    if (SHOT_DIR) await q.locator('#story-panel').screenshot({ path: path.join(SHOT_DIR, 'water-memo.png') });
    await q.click('#scene-ok');
    await idle();
    assert.ok((await P()).story.memo, '拼圖完成');
    // 2b. 第 34 格小白鯨：魚桶是空的 → 撈魚（先不撈就留在關卡）→ 累積滿 10 條才餵
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.story.potion = '2026-11-17'; s.data.adventure.rolls = []; s.setPlayerTile(cid, 31); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await setRand(F6(3)); await q.click('.dice-btn.d6');
    await talkUntil('[data-fg=start]');
    assert.match(await q.locator('#fg-caught').innerText(), /0 \/ 10/, '劇情撈魚顯示累積 0 / 10');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, '48-water-fish-story.png') });
    await q.click('[data-fg=later]');
    await idle();
    st = await P();
    assert.deepEqual([st.pos, !!st.story.feed, st.water.fishCaught || 0], [34, false, 0], '先不撈：留在第 34 格');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).water.fishCaught = 10; s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('[data-story=feed]');
    { const gb = await q.locator('[data-story=feed]').boundingBox(); await q.mouse.click(gb.x + gb.width / 2, gb.y + gb.height / 2); }
    await talkUntil('.feed-one');
    for (let k = 0; k < 10; k++) await q.click('.feed-one[data-i="' + k + '"]');
    await idle();
    assert.equal(!!(await P()).story.feed, true, '撈滿 10 條後餵小白鯨完成');
    // 2b-2. 每天餵小白鯨（2026-12-08 家長：比照任務，開視窗一條一條餵）：魚桶 7 條 → 這次 5 條；第 10 次送一般寶箱
    await idle();
    const chestB = await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.belugaFeed = { stock: 7, count: 9 }; s.save(); return p.bag.chest || 0; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await q.click('[data-action=feed-beluga]');
    await talkUntil('.feed-one');
    assert.equal(await q.locator('.feed-one').count(), 5, '一次餵 5 條，一條一條點');
    assert.match(await q.locator('#feed-count').innerText(), /0 \/ 5/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'water-feed-daily.png') });
    for (let k = 0; k < 5; k++) await q.click('.feed-one[data-i="' + k + '"]');
    await talkUntil('[data-action=feed-beluga]:disabled');
    assert.deepEqual(await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return [p.belugaFeed.stock, p.belugaFeed.count, (p.bag.chest || 0), s.belugaFeedState(cid).fedToday]; }, kid), [2, 10, chestB + 1, true], '剩 2 條、第 10 次送一般寶箱、今天餵過了');
    assert.equal(await q.locator('#party-shade').count(), 0, '餵完視窗關掉');
    // 3. 鯊魚：第 47 格擲 1 → 48 → 免費 12 面骰 10 沒過、11 過關 → 第 49 格
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); ['potion', 'feed'].forEach((k) => { p.story[k] = '2026-11-17'; }); s.data.adventure.rolls = []; s.setPlayerTile(cid, 47); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await setRand(F6(1));
    await q.click('.dice-btn.d6');
    await talkUntil('#shark-start');
    assert.match(await q.locator('#shark-intro').innerText(), /擲出 11、12，或是花 ⭐5 顆能量星星/, '沒有防護罩：提示可以花 5 星');
    assert.equal(await q.locator('#shark-pay').count(), 1, '沒有防護罩時有「花能量星星直接過關」');
    if (SHOT_DIR) await q.locator('#story-panel').screenshot({ path: path.join(SHOT_DIR, '47a-water-shark-intro.png') });
    await q.click('#shark-start');
    await q.waitForSelector('#shark-roll', { state: 'visible' });
    await setRand(F12(10)); await q.click('#shark-roll');
    await q.waitForFunction(() => document.getElementById('shark-die').textContent === '10' && /再擲一次/.test(document.getElementById('shark-roll').textContent));
    if (SHOT_DIR) await q.locator('#story-panel').screenshot({ path: path.join(SHOT_DIR, '47-water-shark.png') });
    assert.equal((await P()).pos, 48);
    await setRand(F12(11)); await q.click('#shark-roll');
    await idle();
    st = await P();
    assert.deepEqual([st.pos, !!st.story.shark], [49, true], '鯊魚過關只到第 49 格');
    // 第二版：餵過小白鯨就能用呼喚貝殼，小白鯨出來一下就離開，不改存檔
    await q.waitForSelector('[data-action="call-beluga"]');
    const before = JSON.stringify(await P());
    await q.click('[data-action="call-beluga"]');
    await q.waitForSelector('#pawn .pawn-beluga-friend');
    if (SHOT_DIR) { await q.waitForTimeout(1300); await q.screenshot({ path: path.join(SHOT_DIR, '42-water-call-beluga.png') }); }
    await q.waitForSelector('#pawn .pawn-beluga-friend', { state: 'detached', timeout: 6000 });
    assert.equal(JSON.stringify(await P()), before, '呼喚貝殼不給獎勵、不改存檔');
    // 小白鯨載我：地圖上出現小白鯨載著角色前進，到了游走
    await setRand(F6(1));
    await q.click('[data-action="beluga-ride"]');
    await q.waitForSelector('#pawn .pawn-ride');
    if (SHOT_DIR) { await q.waitForTimeout(500); await q.screenshot({ path: path.join(SHOT_DIR, '43-water-beluga-ride.png') }); }
    await idle();
    await q.waitForSelector('#pawn .pawn-ride', { state: 'detached', timeout: 5000 });
    assert.equal((await P()).pos, 50, '小白鯨載 1 格');
    // 4. 燈籠魚：第 55 格擲 1 → 56 → 黑暗中拖燈照亮東西再點
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 55); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await setRand(F6(1));
    await q.click('.dice-btn.d6');
    await talkUntil('#lantern-dark');
    const art = await q.locator('#party-art').boundingBox();
    const first = q.locator('.lantern-item').first(), fb = await first.boundingBox();
    await q.mouse.click(fb.x + fb.width / 2, fb.y + fb.height / 2);   // 還沒照亮：點下去只會把燈移過去（燈在手指上方）
    assert.equal(await q.locator('.lantern-item.got').count(), 0, '沒照亮的東西點不到');
    for (let i = 0; i < 10; i++) {
      const it = q.locator('.lantern-item[data-i="' + i + '"]'), b = await it.boundingBox();
      await q.mouse.move(b.x + b.width / 2, Math.min(art.y + art.height - 2, b.y + b.height / 2 + 34)); await q.mouse.down(); await q.mouse.up();   // 先把燈移到東西上
      await q.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    }
    if (SHOT_DIR) await q.locator('#story-panel').screenshot({ path: path.join(SHOT_DIR, 'water-lantern.png') });
    await q.waitForSelector('#scene-ok', { timeout: 5000 });
    await q.click('#scene-ok');
    await idle();
    assert.ok((await P()).story.lantern, '燈籠魚找齊 10 樣');
    // 5. 萊莫：第 99 格擲 1 → 100 → 三階段 → 通關 3 箱 → 白鯨送回岸
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 99); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    const gift0 = (await P()).gift;
    await setRand(F6(1));
    await q.click('.dice-btn.d6');
    await talkUntil('.boss-spot');
    await q.click('#boss-hint');
    assert.match(await q.locator('#scene-sub').innerText(), /好像還沒找過/, '提示：提醒還沒找過的地方');
    assert.equal(await q.locator('.boss-spot.hint').count(), 1, '提示：那個地方發亮');
    for (const sp of ['bed', 'cupboard', 'desk', 'curtain', 'wardrobe']) { await talkUntil('.boss-spot[data-spot="' + sp + '"]:not(.seen)'); await q.click('.boss-spot[data-spot="' + sp + '"]'); }
    await talkUntil('.order-card');
    // 排錯：台詞要對應排錯的地方（家長截圖：洗一洗、晾乾、收好、弄髒了）
    for (const [o, c] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { await q.click('.order-card[data-c="' + c + '"]'); await q.click('.order-slot[data-o="' + o + '"]'); }
    await q.click('#order-check');
    await q.waitForSelector('#water-talk');
    assert.match(await q.locator('#water-talk .we-line').innerText(), /還沒弄髒就先洗/, '排錯第一張：說沒弄髒就洗');
    await q.locator('#water-talk [data-talk]').last().click();
    for (let o = 0; o < 4; o++) await q.click('.order-slot[data-o="' + o + '"]');   // 全部拿回來
    for (const [o, c] of [[0, 0], [1, 3], [2, 1], [3, 2]]) { await q.click('.order-card[data-c="' + c + '"]'); await q.click('.order-slot[data-o="' + o + '"]'); }
    await q.click('#order-check');
    await q.waitForSelector('#water-talk');
    assert.match(await q.locator('#water-talk .we-line').innerText(), /髒髒的就收起來/, '弄髒後直接收好：說會臭臭的');
    await q.locator('#water-talk [data-talk]').last().click();
    for (let o = 0; o < 4; o++) await q.click('.order-slot[data-o="' + o + '"]');
    for (let k = 0; k < 4; k++) { await q.click('.order-card[data-c="' + k + '"]'); await q.click('.order-slot[data-o="' + k + '"]'); }
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, '40-water-cards.png') });
    await q.click('#order-check');
    await talkUntil('#use-bottle');
    { // 拖曳牛奶瓶：先拖到別的地方會彈回來，再拖到瓶架上
      const bb = await q.locator('#use-bottle').boundingBox(), rb = await q.locator('#rack-spot').boundingBox();
      await q.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await q.mouse.down(); await q.mouse.move(bb.x + 20, bb.y - 60, { steps: 4 }); await q.mouse.up();
      assert.equal(await q.locator('#rack-spot.match').count(), 0, '沒拖到瓶架不算');
      await q.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await q.mouse.down(); await q.mouse.move(bb.x + 20, bb.y - 40, { steps: 3 });
      await q.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2, { steps: 8 }); await q.mouse.up();
      await q.waitForSelector('#rack-spot.match');
    }
    await talkUntil('.floor-box:not([disabled])');
    await q.click('.floor-box[data-b="0"]');
    await q.waitForSelector('#box-open', { timeout: 5000 });   // 點一個箱子就能打開（不用三個都看過）；2026-12-07 改成等它出現（偶發來不及顯示）
    if (SHOT_DIR) { await q.waitForTimeout(500); await q.locator('#story-panel').screenshot({ path: path.join(SHOT_DIR, 'water-boxes.png') }); }
    await q.click('#box-open');
    await q.waitForSelector('#water-talk');
    assert.match(await q.locator('#water-talk .we-line').innerText(), /扳手/, '開錯箱子：萊莫用對話框提醒（看得到）');
    await q.locator('#water-talk [data-talk]').last().click();
    assert.equal((await P()).clears, 0, '選錯箱子不會通關');
    await q.click('.floor-box[data-b="2"]'); await q.click('#box-open');
    if (SHOT_DIR) { await q.waitForTimeout(800); await q.locator('#story-panel').screenshot({ path: path.join(SHOT_DIR, '41-water-box-open.png') }); }
    await talkUntil('[data-testid=water-end-card]', 20000);
    if (SHOT_DIR) { await q.waitForTimeout(800); await q.screenshot({ path: path.join(SHOT_DIR, '45a-water-end-photo.png') }); await q.waitForTimeout(1800); await q.screenshot({ path: path.join(SHOT_DIR, '45-water-end.png') }); }
    assert.match(await q.locator('[data-testid=water-end-card]').innerText(), /水島冒險完成[\s\S]*神祕寶箱 ×1/);
    st = await P();
    assert.deepEqual([st.clears, st.gift - gift0, !!st.story.blanket], [1, 1, true], '第一次通關：1 個神祕寶箱');
    assert.ok(await q.evaluate((cid) => { const s = window.__cgpStore; s.checkAchievements(cid); return !!(s.data.achievements[cid] || {}).waterHero && !!(s.data.achievements[cid] || {}).waterClear1; }, kid), '6 個任務都完成：水島小英雄＋水島通關');
    assert.match(await q.locator('[data-testid=water-end-card]').innerText(), /小白鯨先送你回「金島」/);
    await q.click('[data-we-ok]');
    // 6. 2026-12-02 家長回報修正：通關卡片按完直接出發（不再回到水島第 100 格、等下一擲）：小白鯨送行 → 回金島
    await q.waitForSelector('[data-testid=water-leave-card]', { timeout: 10000 });
    if (SHOT_DIR) { await q.waitForTimeout(700); await q.screenshot({ path: path.join(SHOT_DIR, '46-water-leave.png') }); }
    assert.match(await q.locator('[data-testid=water-leave-card]').innerText(), /回到「金島」/);
    await q.click('[data-trip-ok]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).island === 'gold', kid, { timeout: 8000 });
    // 7. 第二次通關（沒重置）：不再演昏倒居民，漁夫說船還在修（火島未開放）
    const backToWater = (met) => q.evaluate(([cid, m]) => {
      const s = window.__cgpStore, p = s.getPlayer(cid);
      p.island = 'water'; Object.keys(window.CGPGame.STORIES).forEach((k) => { if (window.CGPGame.STORIES[k].island === 'water') p.story[k] = '2026-11-18'; });
      p.water.folkMet = m; p.water.welcomed = true; p.bag.d6 = 20; p.water.rulesSeen = true; p.storyAsk = null; s.data.adventure.rolls = []; s.setPlayerTile(cid, 99); s.save();
    }, [kid, met]);
    assert.equal((await P()).water.folkMet, true, '第一次通關後記下看過火島居民');
    await idle();
    await backToWater(true);
    await q.reload(); await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await setRand(F6(1)); await q.click('.dice-btn.d6');
    await q.waitForSelector('#water-talk', { timeout: 15000 });
    assert.match(await q.locator('#water-talk .we-line').innerText(), /船還在修/, '第二次通關（沒重置）：漁夫一句話');
    assert.equal(await q.locator('#wend-folk').count(), 0, '不再演昏倒居民');
    await q.locator('#water-talk [data-talk]').last().click();
    await q.waitForSelector('[data-testid=water-end-card]');
    assert.equal((await P()).clears, 2);
    await q.click('[data-we-ok]');
    await q.waitForSelector('[data-testid=water-leave-card]', { timeout: 10000 }); await q.click('[data-trip-ok]');
    // 8. 重置過（folkMet 清掉）：完整劇情，第二次以後可以按略過直接到通關卡片
    await idle();
    await backToWater(false);
    await q.reload(); await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('#pawn');
    await setRand(F6(1)); await q.click('.dice-btn.d6');
    await q.waitForSelector('#water-ending [data-trip-skip]', { timeout: 15000 });
    await q.click('#water-ending [data-trip-skip]');
    await q.waitForSelector('[data-testid=water-end-card]', { timeout: 8000 });
    assert.equal(await q.locator('#water-talk').count(), 0, '略過後沒有對話');
    await q.click('[data-we-ok]');
    await q.waitForSelector('[data-testid=water-leave-card]', { timeout: 10000 }); await q.click('[data-trip-ok]');
    assert.equal((await P()).island, 'gold', '演完直接回金島');
    // 9. 地圖起點旁的火島居民：通關過才出現，點了會道謝
    await idle();
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.getPlayer(cid).island = 'water'; s.setPlayerTile(cid, 1); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid); await q.waitForSelector('.fire-folk-npc');
    const folkBox = await q.locator('.fire-folk-npc').boundingBox();
    await q.mouse.click(folkBox.x + folkBox.width / 2, folkBox.y + folkBox.height * .6);
    await q.waitForFunction(() => /謝謝/.test(document.body.innerText), null, { timeout: 5000 });
    await c.close();
    console.log('✔ 水島：入島開場、漁夫迎接與魚桶、沿路對話、水島道具限制、關卡停下、拼圖、鯊魚 11／12 到 49、燈籠魚黑暗找東西、萊莫三階段與 3 箱、演完直接由小白鯨送回金島、第二次通關漁夫短版、重置後完整劇情可略過、起點火島居民道謝');
  }

  // ---------- 一般冒險事件視窗（2026-11-09）：卡片式、單一視窗整合多個事件；內容沿用事件原文 ----------
  for (const vp of [{ width: 360, height: 800 }, { width: 360, height: 560 }, { width: 1280, height: 800 }]) {
    const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: vp.width < 600, serviceWorkers: 'block' });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '甲', startPoints: 0 });
      const it = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).bag.d6 = 6; s.save();
      return a.id;
    });
    const roll = async (from, seq, setup) => {
      await q.evaluate(([cid, from, seq, setup]) => {
        const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, from);
        if (setup) { const ch = s._addMapChest(cid, 'milestone'); ch.n = setup; ch.tileId = s.getBoard(cid).tiles[setup].id; }
        s.random = () => (seq.length ? seq.shift() : 0); s.save();
      }, [id, from, seq, setup || 0]);
      await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
      await q.click('.dice-btn.d6');
      await q.waitForSelector('#confirm[open] [data-testid=event]', { timeout: 10000 });
      const ok = await q.evaluate(() => { const b = document.querySelector('#confirm [data-yes]').getBoundingClientRect(), d = document.querySelector('#confirm .ev').getBoundingClientRect();
        return b.bottom <= innerHeight && b.top >= 0 && d.top >= 0 && d.bottom <= innerHeight && d.right <= innerWidth && d.left >= 0; });
      assert.ok(ok, vp.width + 'x' + vp.height + '：視窗與按鈕都在畫面內');
      return q.locator('#confirm .ev').innerText();
    };
    const shot = async (name) => { if (SHOT_DIR) await q.locator('#confirm .ev').screenshot({ path: path.join(SHOT_DIR, 'event-' + name + '-' + vp.width + 'x' + vp.height + '.png') }); };
    const close = async () => { await q.click('#confirm [data-yes]'); await q.waitForSelector('#confirm[open]', { state: 'detached', timeout: 3000 }).catch(() => {}); };
    // 1. 命運卡後退：第 12 格擲 2 → 第 14 格 → 往回退 2 格
    let t = await roll(12, [1.5 / 6, 0.8, 0.9]);
    assert.match(t, /命運卡出現！[\s\S]*擲出 2・停在第 14 格[\s\S]*命運卡｜往回退[\s\S]*往回退了 2 格[\s\S]*繼續冒險！/);
    assert.ok(await q.locator('#confirm .ev.ev-fate .ev-card.ev-fate').count());
    await shot('fate'); await close();
    await q.waitForFunction(() => { const d = document.querySelector('.dice-btn.d6'); return d && !d.disabled && document.querySelector('#pawn').getAttribute('data-tile').endsWith('-012'); }, null, { timeout: 10000 });   // 2026-11-28：關掉視窗後才倒退，等倒退完
    // 2. 路障：第 10 格擲 1 → 第 11 格
    t = await roll(10, [0.5 / 6, 0.95, 0.4]);
    assert.match(t, /遇到小麻煩！[\s\S]*停在第 11 格[\s\S]*命運卡｜路障[\s\S]*這次沒有影響，下次繼續前進/);
    assert.ok(await q.locator('#confirm .ev.ev-block .ev-card.ev-block').count());
    await shot('block'); await close();
    // 3. 沿路撿到神祕寶箱＋命運卡路障（同一個視窗）：第 8 格擲 3，經過第 10 格的神祕寶箱，停在第 11 格命運格
    const bag0 = await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.mysteryChest || 0, id);
    t = await roll(8, [2.5 / 6, 0.95, 0.6], 10);
    assert.match(t, /冒險新發現！[\s\S]*擲出 3・停在第 11 格[\s\S]*神祕寶箱 ×1[\s\S]*黃金鑰匙[\s\S]*命運卡｜路障/);
    assert.equal(await q.locator('#confirm .ev-card').count(), 2, '兩個事件放在同一個視窗');
    assert.match(await q.locator('#confirm .ev-art img').getAttribute('src'), /mystery_chest/, '主圖用本次獲得的獎勵');
    await shot('multi'); await close();
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.mysteryChest || 0, id), bag0 + 1, '神祕寶箱只收 1 個，關閉視窗不會重複發放');
    // 4. 特殊任務（較長的文字）：第 12 格擲 2 → 第 14 格
    t = await roll(12, [1.5 / 6, 0.3]);
    assert.match(t, /命運卡出現！[\s\S]*命運卡｜特殊任務[\s\S]*已加到任務頁/);
    await shot('special'); await close();
    if (vp.height === 800 && vp.width === 360) {
      const types = await q.evaluate((cid) => window.__cgpStore.getBoard(cid).tiles.map((t) => t.type), id);
      // （區域終點木門只在後面區域還沒開放時才存在；金島四區都已開放，這個事件目前不會發生，不另外測）
      // 5. 今天的小遊戲已經玩完：停在小遊戲格 → 機會轉成神祕寶箱（不開始小遊戲）
      const mgTile = types.indexOf('minigame');
      await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames.push({ id: 'done1', childId: cid, date: s.today(), tile: 7, status: 'done', caught: 0, stars: 0, ts: 1 }); s.save(); }, id);
      t = await roll(mgTile - 1, [0.5 / 6]);
      assert.match(t, /成功前進！[\s\S]*停在第 \d+ 格[\s\S]*小遊戲[\s\S]*今天的小遊戲已經玩完了[\s\S]*神祕寶箱/);
      assert.equal(await q.locator('#mg').count(), 0, '不會開始小遊戲');
      await shot('minigame-over'); await close();
      // 6. 機會卡礦車前進 2 格，接著停在命運格（路障）：按「上車！」→ 同一個視窗兩張卡
      const ch = types.findIndex((x, i) => x === 'chance' && types[i + 2] === 'fate');
      assert.ok(ch > 0, '找得到礦車會停到命運格的機會格');
      await q.evaluate(([cid, from]) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, from); const seq = [0.5 / 6, 0, 0.95, 0.1]; s.random = () => (seq.length ? seq.shift() : 0); s.save(); }, [id, ch - 1]);
      await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
      await q.click('.dice-btn.d6');
      await q.waitForSelector('#cart-btn', { timeout: 10000 }); await q.click('#cart-btn');
      await q.waitForSelector('#confirm[open] [data-testid=event]', { timeout: 15000 });
      t = await q.locator('#confirm .ev').innerText();
      assert.match(t, new RegExp('遇到小麻煩！[\\s\\S]*停在第 ' + (ch + 2) + ' 格[\\s\\S]*機會[\\s\\S]*礦車[\\s\\S]*命運卡｜路障'));
      assert.equal(await q.locator('#confirm .ev-card').count(), 2, '機會卡和接著的命運卡在同一個視窗');
      await shot('cart-chain'); await close();
    }
    await c.close();
  }
  console.log('✔ 一般冒險事件視窗：命運卡後退、路障、撿到神祕寶箱＋命運卡合併一個視窗、特殊任務、小遊戲次數用完、礦車接著停在命運格；手機、矮螢幕、桌面都不超出畫面');

  // ---------- Phase 4 第 2 步：小遊戲「抓住星星」 ----------
  {
    const c8 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 760 }, serviceWorkers: 'block' });
    const q = await c8.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '甲' });
      const it = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).bag.d6 = 2; s.setPlayerTile(a.id, 4); s.save();
      return a.id;
    });
    await q.goto(url + '#map-' + id);
    await q.waitForSelector('#pawn');
    assert.match(await q.locator('.mt-minigame').first().getAttribute('title'), /抓住星星/);
    const before = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.evaluate(() => { const seq = [2.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
    await q.click('.dice-btn.d6');                                  // 擲 3 → 第 7 格小遊戲
    await q.waitForSelector('#mg .mg-star.first', { timeout: 10000 });
    await q.waitForFunction(() => { const i = getComputedStyle(document.getElementById('mg')).backgroundImage; return /minigame\/bg\.webp/.test(i); });
    // 第 1 顆在正中央，點到才開始計時
    const pos = await q.evaluate(() => {
      const f = document.getElementById('mg-field').getBoundingClientRect(), s = document.querySelector('.mg-star.first').getBoundingClientRect();
      return { x: (s.left + s.width / 2 - f.left) / f.width, w: document.querySelector('.mg-star.first').offsetWidth };
    });
    assert.ok(Math.abs(pos.x - 0.5) < 0.02 && pos.w >= 96, '第 1 顆在正中央且最大：' + JSON.stringify(pos));
    await q.waitForTimeout(1500);
    assert.equal(await q.locator('#mg-sec').innerText(), '10', '還沒點第 1 顆不計時');
    await q.click('.mg-star.first', { force: true });             // 第 1 顆有呼吸動畫
    // 再抓 2 顆
    for (let k = 0; k < 2; k++) {
      const st = q.locator('.mg-star:not(.first):not(.got):not(.miss)').first();
      await st.waitFor({ timeout: 5000 });
      await st.click({ force: true });
    }
    assert.equal(await q.locator('#mg-count').innerText(), '3');
    // 後 5 秒：一次出現 2 顆、縮小為 0.5 倍（約 39px）
    await q.waitForFunction(() => document.querySelectorAll('.mg-star.small:not(.got):not(.miss)').length >= 2, null, { timeout: 9000 });
    assert.equal(await q.evaluate(() => document.querySelector('.mg-star.small').offsetWidth), 39);
    // 結束：先排出抓到的銀色星星，再合成能量星星（每 3 顆合成 1 顆）
    await q.waitForSelector('.mg-step1', { timeout: 15000 });
    assert.match(await q.locator('.mg-step1').innerText(), /抓到 3 顆銀色星星/);
    assert.equal(await q.locator('.mg-step1 .mg-silver').count(), 3, '排出 3 顆銀色星星');
    assert.equal(await q.locator('.mg-step1 [data-mg=claim]').count(), 0, '第 1 個視窗還不能收下');
    await q.click('.mg-step1 [data-mg=merge]');
    await q.waitForSelector('.mg-step2');
    assert.match(await q.locator('.mg-step2').innerText(), /每 3 顆銀色星星合成 1 顆能量星星[\s\S]*\+1 能量星星/);
    assert.equal(await q.locator('.mg-step2 .mg-group').count(), 1, '合成 1 顆能量星星');
    await q.click('.mg-step2 [data-mg=claim]');
    await q.waitForFunction(() => !document.getElementById('mg'));
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), before + 1, '抓到 3 顆 → 1 顆能量星星');
    assert.equal(await q.locator('.mg-resume').count(), 0);
    // 稍後再玩 → 地圖出現「還沒玩完」按鈕，重新整理後仍可繼續
    await q.clock.setFixedTime(new Date('2026-11-07T10:00:00'));
    await q.evaluate((cid) => {
      const s = window.__cgpStore; const it = s.addItem({ kind: 'bonus', name: 'x', points: 10 });
      s.recordItem(cid, it.id); s.settleToday(cid); s.setPlayerTile(cid, 14);
      const seq = [2.5 / 6]; s.random = () => (seq.length ? seq.shift() : 0); s.save();
    }, id);
    await q.reload(); await q.waitForSelector('#pawn');
    await q.evaluate(() => { const seq = [2.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
    await q.click('.dice-btn.d6');                                  // 擲 3 → 第 17 格小遊戲
    await q.waitForSelector('#mg .mg-star.first', { timeout: 10000 });
    await q.click('#mg [data-mg=later]');
    await q.waitForSelector('.mg-resume');
    await q.reload(); await q.waitForSelector('.mg-resume');
    await q.click('.mg-resume');
    await q.waitForSelector('#mg .mg-star.first');
    const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, '小遊戲不可橫向溢出');
    console.log('✔ Phase 4：抓住星星（第 1 顆在中央、點到才計時、抓 3 得 3 星、稍後再玩與重新整理後繼續）');

    // 家長試玩網址 #minigame-test：不給星星、不算次數、不動存檔
    const snap = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#minigame-test'); await q.reload();       // 模擬直接開啟網址
    await q.waitForSelector('#mg.practice .mg-star.first');
    assert.match(await q.locator('#mg-tip').innerText(), /試玩模式/);
    await q.click('.mg-star.first', { force: true });
    await q.waitForSelector('.mg-step1', { timeout: 15000 });
    await q.click('.mg-step1 [data-mg=merge]');
    await q.waitForSelector('.mg-step2');
    assert.match(await q.locator('.mg-step2').innerText(), /試玩模式，不會真的得到星星/);
    assert.equal(await q.locator('.mg-step2 [data-mg=claim]').count(), 0);
    await q.click('.mg-step2 [data-mg=again]');
    await q.waitForSelector('#mg.practice .mg-star.first');
    assert.equal(await q.locator('#mg').count(), 1, '再玩一次只有一個遊戲畫面');
    await q.click('#mg [data-mg=later]');
    await q.waitForFunction(() => !document.getElementById('mg') && location.hash === '#home');
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), snap, '試玩不改變存檔');
    console.log('✔ Phase 4：試玩網址 #minigame-test（不給星星、可再玩一次、離開回首頁、存檔不變）');
    await c8.close();
  }

  // ---------- 寶物商店 Phase 2：冒險寶物商店（兌換頁） ----------
  {
    const c9 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
    const q = await c9.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const [id, id2] = await q.evaluate(() => {
      const s = window.__cgpStore;
      return [s.addChild({ name: '小安', startPoints: 250 }).id, s.addChild({ name: '小樂', startPoints: 150 }).id];
    });
    await q.goto(url + '#shop-' + id);
    await q.waitForSelector('[data-testid=treasure]');
    await q.waitForFunction(() => [...document.querySelectorAll('.treasure-art img')].every((i) => i.complete && i.naturalWidth === 256));
    const cards = await q.$$eval('.treasure-card', (cs) => cs.map((c) => [c.dataset.treasure, c.querySelector('.treasure-price').textContent.trim()]));
    assert.deepEqual(cards, [['skates', '點10 點'], ['shield', '點10 點'], ['luckyMedal', '點100 點'], ['wings', '點100 點'], ['starCall', '點50 點'], ['pineHide', '點50 點'], ['railLever', '點50 點'], ['gemPouch', '點50 點'], ['door', '點200 點']]);
    assert.equal(await q.evaluate(() => getComputedStyle(document.querySelector('.treasure-art img')).objectFit), 'contain');
    // 兌換防護罩
    await q.click('[data-treasure=shield] [data-action=buy-treasure]');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => /背包 ×1/.test(document.querySelector('[data-treasure=shield]').textContent));
    assert.match(await q.locator('[data-testid=total]').innerText(), /240/);   // 250 − 防護罩 10 點
    assert.match(await q.locator('[data-testid=treasure] h2').innerText(), /本週已兌換 1 \/ 3 件/);
    assert.match(await q.locator('.records').innerText(), /寶物：防護罩[\s\S]*-10/);
    // 再買 2 件 → 本週 3 件，全部按鈕停用並顯示原因
    for (const t of ['skates', 'wings']) {   // 2026-11-25 神奇骰子移到星星商店
      await q.click('[data-treasure=' + t + '] [data-action=buy-treasure]');
      await q.click('#confirm [data-yes]');
      await q.waitForFunction((t) => /背包 ×1/.test(document.querySelector('[data-treasure=' + t + ']').textContent), t);
    }
    const btns = await q.$$eval('.treasure-buy', (bs) => bs.map((b) => [b.disabled, b.textContent]));
    assert.ok(btns.every(([d, t]) => d && (t === '本週已兌換 3 件' || /後才能買$/.test(t))), JSON.stringify(btns));
    // 另一位孩子不受影響；點數不足顯示還差幾點
    await q.goto(url + '#shop-' + id2);
    await q.waitForSelector('[data-testid=treasure]');
    assert.equal(await q.locator('[data-treasure=wings] .treasure-buy').isDisabled(), false);
    // 確認視窗快速連點兩下：只兌換一次
    await q.click('[data-treasure=skates] [data-action=buy-treasure]');
    await q.dblclick('#confirm [data-yes]');
    await q.waitForTimeout(300);
    assert.deepEqual(await q.evaluate((cid) => [window.__cgpStore.getTotal(cid), window.__cgpStore.getPlayer(cid).bag.skates], id2), [140, 1], '連點不重複扣點');
    await q.evaluate((cid) => window.__cgpStore.updateChild(cid, { startPoints: 60 }), id2);   // 扣掉溜冰鞋 10 點 → 50 點
    await q.reload(); await q.waitForSelector('[data-testid=treasure]');
    assert.equal(await q.locator('[data-treasure=wings] .treasure-buy').innerText(), '還差 50 點');
    // 冒險大廳的背包
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.settlements.push({ id: 'st', childId: cid, date: s.today(), net: 1, baseStars: 0, bonusStars: 0, stars: 0, paidRecordIds: [], ts: 1 }); s.save(); }, id);   // 直接標記已出發（不新增紀錄）
    await q.goto(url + '#map-' + id);
    await q.waitForSelector('[data-testid=item-bar]');
    assert.match(await q.locator('.dice-btn.skates').innerText(), /×1/);
    assert.deepEqual(await q.$$eval('.item-btn', (els) => els.map((e) => e.dataset.kind)), ['wings', 'shield'], '背包道具在地圖道具列');
    // 星星呼喚：背包按一下 → 確認 → 馬上開始一局抓住星星（不占今天的 1 次）
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).bag.starCall = 1; s.save(); }, id);
    await q.reload(); await q.waitForSelector('.item-btn[data-kind=starCall]');
    assert.match(await q.locator('.item-btn[data-kind=starCall]').innerText(), /星星呼喚[\s\S]*×1・玩一局/);
    await q.click('.item-btn[data-kind=starCall]');
    assert.match(await q.locator('#confirm').innerText(), /星星呼喚[\s\S]*不占今天的 1 次小遊戲/);
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('#mg .mg-star.first');
    assert.match(await q.locator('#mg-tip').innerText(), /星星呼喚：額外一局/);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.starCall, id), 0);
    await q.click('#mg [data-mg=later]');
    await q.waitForFunction(() => !document.getElementById('mg'));
    assert.equal(await q.locator('.mg-resume').count(), 1, '稍後再玩：地圖出現繼續按鈕');
    // 撤銷最後一筆兌換 → 收回飛行翼、退點
    await q.goto(url + '#child-' + id);
    await q.click('[data-action=undo]');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.wings, id), 0);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id), 230);   // 250 − 防護罩 10 − 溜冰鞋 10
    const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0);
    console.log('✔ 寶物商店：6 款商品、兌換扣點進背包、每週 3 件、點數不足原因、背包顯示、撤銷收回道具');
    await c9.close();
  }

  // ---------- 寶物商店 Phase 3：家長密碼、神諭祝福、寶箱庫存 ----------
  {
    const c10 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
    const q = await c10.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const [k1, k2] = await q.evaluate(() => { const s = window.__cgpStore; return [s.addChild({ name: '小安' }).id, s.addChild({ name: '小樂' }).id]; });
    // 第一次進設定 → 設定密碼
    await q.goto(url + '#rules-blessing');
    await q.waitForSelector('[data-testid=pin] #pin-2');
    await q.fill('#pin-1', '1234'); await q.fill('#pin-2', '4321');
    await q.click('[data-action=pin-submit]');
    assert.equal(await q.locator('[data-testid=pin]').count(), 1, '兩次不同不能設定');
    await q.fill('#pin-1', '1234'); await q.fill('#pin-2', '1234');
    await q.click('[data-action=pin-submit]');
    await q.waitForSelector('[data-testid=blessing]');
    assert.equal(await q.locator('.bless-kind').count(), 5);
    await q.waitForFunction(() => [...document.querySelectorAll('.bless-art img')].length === 5 && [...document.querySelectorAll('.bless-art img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 8000 });   // 5 張獎勵圖都載入
    // 送小樂 神祕寶箱 ×2＋鼓勵的話；再送幸運星
    await q.click('.bless-kid:has(input[value="' + k2 + '"])');
    await q.click('.bless-kind:has(input[value=mysteryChest])');
    await q.selectOption('#bless-qty', '2');
    await q.fill('#bless-msg', '今天主動收玩具，好棒！');
    await q.click('[data-action=blessing-send]');
    assert.match(await q.locator('#confirm').innerText(), /小樂[\s\S]*神祕寶箱 ×2[\s\S]*主動收玩具/);
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.bless-hist li');
    await q.click('.bless-kind:has(input[value=luckyStar])');
    await q.click('[data-action=blessing-send]');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => document.querySelectorAll('.bless-hist li').length === 2);
    assert.match(await q.locator('.bless-hist').innerText(), /幸運星 ×1 → 小樂[\s\S]*神祕寶箱 ×2 → 小樂[\s\S]*主動收玩具/);
    assert.deepEqual(await q.evaluate((id) => [window.__cgpStore.getPlayer(id).bag.giftMysteryChest, window.__cgpStore.getStarBalance(id)], k2), [2, 10]);
    assert.equal(await q.evaluate((id) => window.__cgpStore.getPlayer(id).bag.giftMysteryChest, k1), 0, '小安不受影響');
    // 收回當天送錯的：送一般寶箱 ×1 → 按「收回」→ 背包歸零、紀錄顯示已收回、孩子不會看到
    await q.click('.bless-kind:has(input[value=chest])');
    await q.click('[data-action=blessing-send]');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => document.querySelectorAll('.bless-hist li').length === 3);
    assert.equal(await q.locator('[data-action=blessing-revoke]').count(), 3, '今天送的都可以收回');
    await q.click('.bless-hist li:first-child [data-action=blessing-revoke]');
    assert.match(await q.locator('#confirm').innerText(), /收回[\s\S]*一般寶箱 ×1[\s\S]*還沒用掉/);
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => /已收回 1 份/.test(document.querySelector('.bless-hist li:first-child').textContent));
    assert.equal(await q.locator('.bless-hist li:first-child [data-action=blessing-revoke]').count(), 0, '收回後不能再收');
    assert.equal(await q.evaluate((id) => window.__cgpStore.getPlayer(id).bag.chest, k2), 0);
    console.log('✔ 神諭祝福收回：當天可收回、只收回還沒用掉的、孩子不會看到');
    // 離開設定 → 自動上鎖；錯誤密碼進不去；寫入端也擋
    await q.goto(url + '#home');
    await q.goto(url + '#rules-children');
    await q.waitForSelector('[data-testid=pin] #pin-1');
    assert.equal(await q.locator('#pin-2').count(), 0);
    assert.equal(await q.evaluate(() => { try { window.__cgpStore.sendBlessing(window.__cgpStore.getChildren()[0].id, 'luckyStar', 1); return 'sent'; } catch (e) { return e.message; } }), '需要家長密碼才能執行');
    await q.fill('#pin-1', '0000'); await q.click('[data-action=pin-submit]');
    assert.equal(await q.locator('[data-testid=pin]').count(), 1, '錯誤密碼不能進入');
    // 忘記密碼 → 答對驗證題 → 重設
    await q.click('[data-action=pin-forgot]');
    const qs = await q.locator('.pin-quiz-q').innerText();
    const [x, y] = qs.match(/\d+/g).map(Number);
    await q.fill('#pin-quiz', String(x * y));
    await q.click('[data-action=pin-quiz]');
    await q.fill('#pin-1', '5678'); await q.fill('#pin-2', '5678');
    await q.click('[data-action=pin-submit]');
    await q.waitForSelector('.tabs');
    assert.ok(await q.evaluate(() => window.__cgpStore.checkParentPin('5678')));
    // 孩子端：進冒險大廳看到神諭祝福 → 收下 → 背包開神祕寶箱
    await q.goto(url + '#adventure-' + k2);
    await q.waitForSelector('#confirm .bless-box');
    const bt = await q.locator('#confirm .bless-box').innerText();
    assert.match(bt, /神諭祝福[\s\S]*神祕寶箱 ×2[\s\S]*主動收玩具[\s\S]*幸運星 ×1[\s\S]*\+10 能量星星/);
    assert.equal(await q.locator('#confirm .star-rain i').count(), 10, '幸運星：10 顆星星動畫');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => !document.querySelector('#confirm[open]'));
    await q.reload(); await q.waitForSelector('.map-card');
    assert.equal(await q.locator('#confirm[open]').count(), 0, '收下後不再跳出');
    await q.goto(url + '#map-' + k2); await q.waitForSelector('[data-testid=item-bar]');
    assert.match(await q.locator('.chest-btn[data-kind=giftMysteryChest]').innerText(), /神祕寶箱[\s\S]*×2/);
    await q.evaluate(() => { window.__cgpStore.random = () => 0.5; });
    await q.click('.chest-btn[data-kind=giftMysteryChest]');
    await q.waitForSelector('#confirm [data-testid=event]');   // 背包開寶箱：和擲骰事件同一種卡片式視窗
    assert.match(await q.locator('#confirm .ev').innerText(), /^打開神祕寶箱！\n+[\s\S]*×1\n已收入冒險背包[\s\S]*繼續冒險！$/);
    assert.equal(await q.locator('#confirm .ev-card.ev-reward').count(), 1);
    assert.equal(await q.locator('#confirm .ev-sub').count(), 0, '開背包寶箱沒有骰子資訊');
    if (SHOT_DIR) await q.locator('#confirm .ev').screenshot({ path: path.join(SHOT_DIR, 'event-bag-chest.png') });
    await q.click('#confirm [data-yes]');
    assert.match(await q.locator('.chest-btn[data-kind=giftMysteryChest]').innerText(), /×1/);
    const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0);
    console.log('✔ 寶物商店 Phase 3：家長密碼（設定、上鎖、錯誤、忘記重設）、神諭祝福發送與紀錄、孩子領取、神祕寶箱開箱');
    await c10.close();
  }

  // ---------- 寶物商店 Phase 4A：地圖上使用道具 ----------
  {
    const c12 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    const q = await c12.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '小安' });
      const it = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      Object.assign(s.getPlayer(a.id).bag, { magicDice: 1, rerollTicket: 1, door: 1, wings: 1, luckyMedal: 1, bonusPlay: 1, shield: 1 });
      s.setPlayerTile(a.id, 1); s.save();
      return a.id;
    });
    await q.goto(url + '#map-' + id);
    await q.waitForSelector('[data-testid=item-bar]');
    assert.deepEqual(await q.$$eval('.item-btn', (bs) => bs.map((b) => b.dataset.kind)),
      ['magicDice', 'wings', 'door', 'luckyMedal', 'bonusPlay', 'shield', 'rerollTicket']);
    // 神奇骰子＋命運重骰券：擲出 2 → 重擲 → 6（第 1 格 → 第 7 格，小遊戲）
    await q.evaluate(() => { const seq = [1.5 / 12, 0.5, 5.5 / 12]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await q.click('.item-btn[data-kind=magicDice]');
    await q.waitForSelector('#confirm .reroll-box', { timeout: 10000 });
    assert.match(await q.locator('#confirm .reroll-box').innerText(), /擲出 2[\s\S]*剩 1 張/);
    await q.evaluate(() => { const seq = [5.5 / 12]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await q.click('#confirm [data-reroll]');
    await q.waitForSelector('#mg .mg-star.first', { timeout: 10000 });     // 第 7 格：小遊戲
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, id), 7);
    assert.equal(await q.locator('#mg-sec').count(), 1);
    await q.click('#mg [data-mg=later]');
    assert.equal(await q.locator('[data-testid=rolls]').innerText(), '0 / 3', '神奇骰子不占每日次數');
    assert.ok(await q.locator('.item-btn[data-kind=magicDice]').count() === 0, '用完就不顯示');
    // 好運金牌：啟用
    await q.click('.item-btn[data-kind=luckyMedal]');
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.medal-on');
    // 再來 3 次：啟用 → 上方顯示額外次數
    await q.click('.item-btn[data-kind=bonusPlay]');
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.hud-bonus');
    assert.match(await q.locator('.hud-bonus').innerText(), /\+3/);
    // 傳送門：點地圖上的第 12 格（寶箱）→ 傳送，好運金牌讓寶箱效果 2 次
    await q.click('.item-btn[data-kind=door]');
    await q.waitForSelector('.map-view.picking');
    await q.evaluate(() => { window.__cgpStore.random = () => 0.1; });
    const pt = await q.evaluate(() => {
      const view = document.getElementById('map-view').getBoundingClientRect();
      const cand = [...document.querySelectorAll('.mtile')].map((el) => ({ n: +el.dataset.n, r: el.getBoundingClientRect() }))
        .filter((t) => t.n !== 7 && t.n < 100 && t.r.left > view.left + 10 && t.r.right < view.right - 60 && t.r.top > view.top + 10 && t.r.bottom < view.bottom - 10);
      const t = cand.find((c) => c.n === 5) || cand[0];
      return { n: t.n, x: t.r.left + t.r.width / 2, y: t.r.top + t.r.height / 2 };
    });
    await q.mouse.click(pt.x, pt.y);
    assert.match(await q.locator('#confirm').innerText(), new RegExp('傳送到第 ' + pt.n + ' 格'));
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((n) => document.querySelector('[data-testid=pos]').textContent.startsWith(n + ' '), pt.n, { timeout: 10000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.door, id), 0);
    await q.waitForSelector('#confirm[open]', { timeout: 10000 }).catch(() => {});
    if (await q.locator('#confirm[open] [data-yes]').count()) await q.click('#confirm [data-yes]');
    // 飛行翼：前進 20 格（不超過第 100 格）
    const before = await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, id);
    await q.evaluate(() => { window.__cgpStore.random = () => 0.5; });
    await q.click('.item-btn[data-kind=wings]');
    await q.waitForFunction((b) => +document.querySelector('[data-testid=pos]').textContent.split(' ')[0] === Math.min(100, b + 20), before, { timeout: 15000 });
    // 每日上限：傳送門今天已用 1 次 → 變灰；飛行翼顯示前進類剩餘次數（合計 5 次）
    await q.evaluate((cid) => { const s = window.__cgpStore; Object.assign(s.getPlayer(cid).bag, { door: 1, wings: 1, skates: 1 }); s.save(); }, id);
    await q.reload(); await q.waitForSelector('[data-testid=item-bar]');
    assert.ok(await q.locator('.item-btn[data-kind=door]').isDisabled(), '傳送門每天 1 次，用過就變灰');
    assert.match(await q.locator('.item-btn[data-kind=door]').innerText(), /今天已用/);
    assert.match(await q.locator('.item-btn[data-kind=wings]').innerText(), /今天剩 4 次/);
    await q.evaluate((cid) => { const s = window.__cgpStore; for (let i = 0; i < 4; i++) s._logItem(cid, 'use', 'skates', 1, '測試', ''); s.save(); }, id);
    await q.reload(); await q.waitForSelector('[data-testid=item-bar]');
    assert.ok(await q.locator('.item-btn[data-kind=wings]').isDisabled(), '前進類用滿 5 次：飛行翼變灰');
    assert.ok(await q.locator('.dice-btn.skates').isDisabled(), '溜冰鞋也變灰');
    assert.match(await q.locator('.dice-btn.skates').innerText(), /今天已用完/);
    const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0);
    console.log('✔ 寶物商店 Phase 4A：前進道具每日 5 次、傳送門每日 1 次；道具列、神奇骰子＋命運重骰券、好運金牌、再來 3 次、傳送門點選格子、飛行翼');
    await c12.close();
  }

  // ---------- 寶物商店 Phase 4B：地圖神祕寶箱、黃金鑰匙、寶物磁鐵、里程碑 ----------
  {
    const c13 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    const q = await c13.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '小安' });
      const it = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      s._addMapChest(a.id, 'milestone');
      Object.assign(s.getPlayer(a.id).bag, { skates: 1, magnet: 1 });
      s.setPlayerTile(a.id, 1); s.random = () => 0; s.save();      // 寶箱出現在前方 2 格（第 3 格）
      return a.id;
    });
    await q.goto(url + '#map-' + id);
    await q.waitForSelector('.map-chest[data-chest="3"]');
    assert.match(await q.locator('#toast').innerText(), /附近似乎藏著神祕寶物/);
    // 寶物磁鐵：列出前後 5 格內的寶箱
    await q.click('.item-btn[data-kind=magnet]');
    await q.waitForSelector('#confirm .magnet-box');
    assert.match(await q.locator('#confirm .magnet-box').innerText(), /第 3 格・神祕寶箱[\s\S]*前方 2 格[\s\S]*第 5 格・一般寶箱/);
    await q.click('#confirm [data-no]');
    // 溜冰鞋經過第 3 格 → 撿到神祕寶箱
    await q.evaluate(() => { window.__cgpStore.random = () => 0.3; });
    await q.click('.dice-btn.skates');
    await q.waitForSelector('#confirm[open]', { timeout: 10000 });
    assert.match(await q.locator('#confirm .ev').innerText(), /冒險新發現！[\s\S]*前進 3 格・停在第 4 格[\s\S]*神祕寶箱 ×1[\s\S]*黃金鑰匙打開[\s\S]*繼續冒險！/);
    await q.click('#confirm [data-yes]');
    assert.equal(await q.locator('.map-chest').count(), 0);
    // 背包：沒有鑰匙打不開；有鑰匙就能開
    await q.waitForSelector('.chest-btn[data-kind=mysteryChest]');
    assert.match(await q.locator('.chest-btn[data-kind=mysteryChest]').innerText(), /要黃金鑰匙/);
    await q.click('.chest-btn[data-kind=mysteryChest]');
    assert.match(await q.locator('#toast').innerText(), /黃金鑰匙/);
    await q.evaluate((cid) => { window.__cgpStore.getPlayer(cid).bag.goldenKey = 1; window.__cgpStore.save(); }, id);
    await q.reload(); await q.waitForSelector('.chest-btn[data-kind=mysteryChest]');
    await q.click('.chest-btn[data-kind=mysteryChest]');
    await q.waitForSelector('#confirm [data-testid=event]');
    assert.match(await q.locator('#confirm .ev').innerText(), /打開神祕寶箱！[\s\S]*用掉 1 把黃金鑰匙/);
    await q.click('#confirm [data-yes]');
    // 寶物磁鐵吸走第 5 格一般寶箱 → 地圖上那格的寶箱圖示消失（變普通石板）；新的一輪重新放滿
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).bag.magnet = 1; s.random = () => 0.1; s.save(); }, id);
    await q.reload(); await q.waitForSelector('.item-btn[data-kind=magnet]');
    assert.equal(await q.locator('.mtile[data-n="5"].mt-chest').count(), 1);
    await q.click('.item-btn[data-kind=magnet]');
    await q.click('#confirm .magnet-opt[data-id="gold-01-005"]');
    await q.waitForFunction(() => !!document.querySelector('.mtile[data-n="5"].looted'), null, { timeout: 8000 });
    assert.equal(await q.locator('.mtile[data-n="5"].mt-chest').count(), 0, '吸走後寶箱圖示消失');
    assert.equal(await q.locator('.mtile[data-n="5"] .tile-art').count(), 0);
    await q.waitForSelector('#confirm [data-testid=event]');   // 寶物磁鐵的結果也用卡片式視窗
    assert.match(await q.locator('#confirm .ev').innerText(), /寶物磁鐵吸到了！[\s\S]*第 5 格[\s\S]*×\d[\s\S]*繼續冒險！/);
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    await q.evaluate((cid) => { const s = window.__cgpStore; s._newLap(cid); s.save(); }, id);
    await q.reload(); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.mtile[data-n="5"].mt-chest').count(), 1, '新的一輪寶箱重新出現');
    // 里程碑：累計得分 +500 → 黃金鑰匙（提示訊息）
    await q.evaluate(() => { const s = window.__cgpStore; s.addItem({ kind: 'bonus', name: '超級幫忙', points: 500 }); });
    await q.goto(url + '#child-' + id);
    await q.fill('#score-search', '超級幫忙');
    await q.click('.score-btn:has-text("超級幫忙")');
    await q.waitForFunction(() => /黃金鑰匙/.test(document.getElementById('toast').textContent));
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.goldenKey, id), 1);
    console.log('✔ 寶物商店 Phase 4B：地圖神祕寶箱與提示、經過撿到、寶物磁鐵選單、鑰匙開箱、里程碑黃金鑰匙');
    await c13.close();
  }

  // ---------- Phase 5：結束今日冒險與今日小結 ----------
  {
    const c14 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    const q = await c14.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '小安' });
      const it = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).bag.d6 = 2; s.save();
      return a.id;
    });
    await q.goto(url + '#map-' + id);
    await q.evaluate(() => { const seq = [1.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0.5); });
    await q.click('.dice-btn.d6');
    await q.waitForFunction(() => document.querySelector('[data-testid=pos]').textContent.startsWith('2 '), null, { timeout: 10000 });
    if (await q.locator('#confirm[open] [data-yes]').count()) await q.click('#confirm [data-yes]');
    await q.click('[data-action=end-day]');
    assert.match(await q.locator('#confirm').innerText(), /結束今日冒險[\s\S]*2 次擲骰會作廢[\s\S]*道具會保留/);
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('#confirm .summary-box');
    const sum = await q.locator('#confirm .summary-box').innerText();
    assert.match(sum, /今天的冒險結束了[\s\S]*今天走了[\s\S]*2 格（第 0 → 2 格）[\s\S]*擲骰[\s\S]*1 次[\s\S]*能量星星[\s\S]*20 顆/);
    await q.click('#confirm [data-yes]');
    assert.equal(await q.locator('.dice-btn.d6').isDisabled(), true, '結束後不能擲骰');
    assert.match(await q.locator('.map-hint').innerText(), /已經結束/);
    assert.equal(await q.locator('[data-action=end-day]').count(), 0);
    // 冒險大廳：顯示已結束，可再看小結
    await q.goto(url + '#adventure-' + id);
    await q.click('.map-card [data-action=show-summary]');
    await q.waitForSelector('#confirm .summary-box');
    assert.match(await q.locator('#confirm .summary-box h2').innerText(), /今日小結/);
    await q.click('#confirm [data-yes]');
    assert.equal(await q.locator('.quick-row').count(), 0, '快速入口已移除');
    assert.equal(await q.locator('[data-testid=bag]').count(), 0, '背包移到地圖');
    assert.equal(await q.locator('.adv-status.ok .settle-log').count(), 1, '結算紀錄在綠底卡內');
    // 設定 → 孩子：解除今天的結束（家長密碼）
    await q.goto(url + '#rules-children');
    await passPin(q);
    await q.click('[data-action=reopen-day]');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((cid) => !window.__cgpStore.isAdventureEnded(cid), id);
    // 設定 → 孩子：重置今天的次數上限（骰子 3 次等重新計算，道具不退回）
    const rollsBefore = await q.evaluate((cid) => window.__cgpStore.getRollsToday(cid), id);
    assert.ok(rollsBefore > 0, '今天已經擲過骰子');
    await q.click('[data-action=reset-limits]');
    assert.match(await q.locator('#confirm').innerText(), /重置[\s\S]*骰子 3 次、小遊戲 1 次[\s\S]*不會退回/);
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((cid) => window.__cgpStore.getRollsToday(cid) === 0, id);
    assert.match(await q.locator('#toast').innerText(), /已重置/);
    // 設定 → 孩子：重新結算今天（結算後又加 20 分 → 補發 4 星）
    const bal0 = await q.evaluate((cid) => { const s = window.__cgpStore; const it = s.addItem({ kind: 'bonus', name: '補加分', points: 20 }); s.recordItem(cid, it.id); return s.getStarBalance(cid); }, id);
    await q.goto(url + '#rules-children'); await q.reload();
    await passPin(q);
    await q.click('[data-action=resettle-day]');
    assert.match(await q.locator('#confirm').innerText(), /重新結算[\s\S]*補發 ⭐4[\s\S]*只補發差額/);
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(([cid, b]) => window.__cgpStore.getStarBalance(cid) === b + 4, [id, bal0]);
    await q.click('[data-action=resettle-day]');
    assert.match(await q.locator('#confirm').innerText(), /沒有要補發的星星/);
    await q.click('#confirm [data-yes]');
    assert.equal(await q.evaluate(() => { try { window.__cgpStore.lockParent(); window.__cgpStore.reopenAdventure('x'); return 'ok'; } catch (e) { return e.message; } }), '需要家長密碼才能執行');
    await q.evaluate((cid) => { window.__cgpStore.endAdventure(cid); }, id);
    // 重新整理仍然鎖住；任務頁顯示已結束
    await q.goto(url + '#child-' + id); await q.reload();
    assert.match(await q.locator('[data-testid=adventure]').innerText(), /今日冒險已結束/);
    // 機器人吉祥物回首頁
    await q.click('.mascot-link');
    await q.waitForSelector('.hero .mascot-link');
    console.log('✔ Phase 5：結束今日冒險（作廢提示、今日小結、當天鎖住、冒險大廳再看小結、重新整理仍鎖住）、機器人吉祥物回首頁');
    await c14.close();
  }

  // ---------- 成就與金島通關畫面 ----------
  {
    const c16 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    const q = await c16.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '小安', startPoints: 1200 });
      const it = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).bag.d6 = 1; s.setPlayerTile(a.id, 97); s.save();
      return a.id;
    });
    await q.goto(url + '#child-' + id);
    await q.waitForSelector('[data-testid=achievements]');
    assert.match(await q.locator('#toast').innerText(), /解鎖成就[\s\S]*獲得 1000 分/);
    assert.equal(await q.locator('h1, .plaque').first().innerText().then((t) => /小孩/.test(t)), true, '頁面標題改為「小孩」');
    assert.match(await q.locator('.bottom-nav, nav').last().innerText(), /小孩/);
    assert.equal(await q.locator('[data-testid=achievements]').getAttribute('open'), null, '小孩頁面：全部成就預設收起');
    assert.match(await q.locator('[data-testid=achievements] summary').innerText(), /全部成就[\s\S]*已解鎖 5 \/ 28/);   // 冒險開始、獲得 1000 分、抵達水晶礦谷、抵達齒輪工坊、抵達金冠城堡
    assert.match(await q.locator('[data-testid=achievements] summary').innerText(), /最近：/, '摺疊時顯示最近得到的一個成就');
    assert.ok(await q.evaluate(() => { const d = document.querySelector('[data-testid=achievements]').getBoundingClientRect(), n = document.querySelector('[data-testid=achievements]').nextElementSibling.getBoundingClientRect(); return n.top - d.bottom >= 12; }), '和最近紀錄之間留間距，不疊在一起');
    assert.ok(await q.evaluate(() => { const d = document.querySelector('[data-testid=achievements]'), r = [...document.querySelectorAll('.panel h2')].find((x) => /最近紀錄/.test(x.textContent)); return d.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING; }), '在最近紀錄上方');
    // 冒險大廳不再顯示成就
    await q.goto(url + '#adventure-' + id);
    await q.waitForSelector('[data-testid=adventure], .adventure');
    assert.equal(await q.locator('[data-testid=achievements]').count(), 0, '冒險大廳移除成就區');
    // 首頁：最近得到的成就（最近 3 個），點一列進到小孩頁面並展開
    await q.goto(url + '#home');
    await q.waitForSelector('[data-testid=home-achievements]');
    assert.match(await q.locator('[data-testid=home-achievements]').innerText(), /最近得到的成就[\s\S]*小安[\s\S]*5 \/ 28/);
    assert.equal(await q.locator('[data-testid=home-achievements] .ach-mini').count(), 3);
    assert.ok(await q.evaluate(() => { const a = document.querySelector('[data-testid=home-achievements]'), w = document.querySelector('.week-card'); return a.compareDocumentPosition(w) & Node.DOCUMENT_POSITION_FOLLOWING; }), '在本週進度上方');
    await q.screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, 'home-achievements.png') : path.join(require('os').tmpdir(), 'ha.png'), fullPage: true });
    await q.click('[data-action=open-achievements][data-id="' + id + '"]');
    await q.waitForFunction(() => location.hash.startsWith('#child-'));
    await q.waitForSelector('[data-testid=achievements][open]');
    await q.locator('[data-testid=achievements]').screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, 'achievements.png') : path.join(require('os').tmpdir(), 'ach.png') });
    assert.equal(await q.locator('[data-testid=achievements] .ach').count(), 5, '展開只列已得到的 5 個成就');
    assert.equal(await q.locator('[data-testid=achievements] .ach:not(.done)').count(), 0, '不顯示未達成的成就');
    assert.equal(await q.locator('[data-testid=achievements] .ach-cat h3').count(), 2, '沒有成就的類別（收集）不顯示');
    // 點成就卡：比照得到成就的視窗（我的成就、大徽章、名稱、條件、達成日期、知道了；沒有音效按鈕與煙火）
    await q.click('[data-action=ach-info][data-id=reachR2]');
    await q.waitForSelector('#ach-theater.th-view[open]');
    assert.match(await q.locator('#ach-theater').innerText(), /我的成就[\s\S]*知道了[\s\S]*抵達水晶礦谷[\s\S]*走到第 31 格[\s\S]*達成/);
    assert.match(await q.locator('#ach-theater .th-main img').getAttribute('src'), /badge_reachR2\.webp$/);
    assert.ok((await q.locator('#ach-theater .th-main .badge').boundingBox()).width >= 190, '徽章放大');
    assert.equal(await q.locator('#ach-theater .th-sound, #ach-theater .th-burst, #ach-theater [data-th=collection]').count(), 0);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'ach-view.png') });
    await q.click('#ach-theater [data-th=close]');
    await q.waitForSelector('#ach-theater', { state: 'detached' });
    // 從第 97 格擲 6：走到第 100 格（全島終點，多的步數捨棄）
    await q.goto(url + '#map-' + id);
    await q.evaluate(() => { window.__cgpStore.random = () => 0.99; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('.map-fireworks', { state: 'attached', timeout: 10000 });   // 先在城堡門前放煙火彩帶，再顯示全螢幕慶祝
    await q.waitForTimeout(700);
    await q.locator('#map-view').screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, 'gold-fireworks.png') : path.join(require('os').tmpdir(), 'fw.png') });
    await q.waitForSelector('#clear-screen', { timeout: 10000 });
    assert.equal(await q.locator('.map-fireworks').count(), 0, '煙火結束後移除');
    assert.match(await q.locator('#clear-screen').innerText(), /金島冒險完成[\s\S]*神祕寶箱 ×1[\s\S]*金島通關/);
    if (SHOT_DIR) { await q.waitForTimeout(800); await q.screenshot({ path: path.join(SHOT_DIR, 'gold-clear-card.png') }); }
    await q.click('#clear-screen [data-clear-ok]');
    await q.waitForFunction(() => !document.getElementById('clear-screen'));
    assert.equal(await q.locator('#pawn').getAttribute('data-tile'), 'gold-04-100');
    assert.match(await q.locator('.map-hint').innerText(), /抵達金冠城堡[\s\S]*新的一輪/);
    assert.match(await q.locator('.legend').innerText(), /全島終點/);
    assert.doesNotMatch(await q.locator('.legend').innerText(), /區域終點/, '全島開放後沒有區域邊界');
    await q.screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, 'gold-end.png') : path.join(require('os').tmpdir(), 'ge.png') });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.giftMysteryChest, id), 1);
    assert.ok(await q.evaluate((cid) => window.__cgpStore.getAchievements(cid).find((a) => a.id === 'goldClear1').done, id));
    // 換島：模擬木島開放（複製金島地圖）→ 在終點再擲一次 → 前往木島起點，地圖標題換成木島
    await q.evaluate((cid) => {
      const G = window.CGPGame, g = G.buildGold(), s = window.__cgpStore;
      G.registerBoard('wood', { name: '木島', goalName: '精靈巨樹', totalTiles: 100, world: g.world, regions: g.regions,
        tiles: g.tiles.map((t) => Object.assign({}, t, { id: t.id.replace('gold', 'wood'), regionId: t.regionId.replace('gold', 'wood') })) });
      s.getPlayer(cid).bag.d6 = 1; s.data.adventure.rolls = []; s.random = () => 0.1; s.save();
    }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    assert.match(await q.locator('.map-hint').innerText(), /飛行員阿翔在城堡旁等你[\s\S]*前往「木島」/);
    // 2026-11-15：金島通關後，飛行員阿翔站在城堡旁；對話 →「好，出發！」→ 飛行過場 →「抵達木島，降落！」（不算次數）
    await q.evaluate(() => { window.__cgpFastEnding = true; });
    const rolls0 = await q.evaluate((cid) => [window.__cgpStore.getRollsLeft(cid), window.__cgpStore.getPlayer(cid).bag.d6], id);
    assert.equal(await q.locator('[data-action=take-flight]').count(), 0, '不再有搭專機按鈕');
    await q.waitForSelector('#pilot .story-bang');
    // 在終點擲骰：不擲，先找阿翔；選「等一下」阿翔留在原地
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#pilot-talk');
    assert.match(await q.locator('#pilot-talk').innerText(), /飛行員阿翔[\s\S]*我是飛行員阿翔！/);
    assert.equal(await q.locator('#pilot-talk .we-portrait img').count(), 1, '阿翔的半身大圖');
    if (SHOT_DIR) { await q.waitForTimeout(400); await q.screenshot({ path: path.join(SHOT_DIR, 'pilot-talk-1.png') }); }
    await q.click('[data-pilot=next]');
    assert.match(await q.locator('#pilot-talk').innerText(), /為了感謝你修好金島的能量塔，讓我駕駛「飛行者」，載你到木島去吧！[\s\S]*等一下[\s\S]*好，出發！/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'pilot-talk.png') });
    await q.click('[data-pilot=wait]');
    await q.waitForSelector('#pilot-talk', { state: 'detached' });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos, window.__cgpStore.getRollsLeft(cid), p.bag.d6]; }, id), ['gold', 100, rolls0[0], rolls0[1]], '等一下：留在金島終點，骰子沒有用掉');
    assert.equal(await q.locator('#pilot').count(), 1);
    // 點阿翔再出發
    await q.click('#pilot', { force: true });
    await q.waitForSelector('#pilot-talk');
    await q.click('[data-pilot=next]');
    await q.click('[data-pilot=go]');
    await q.waitForSelector('#flight .fl-frame');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).island, id), 'wood', '換島資料在過場開始前就寫入');
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 8000 });
    assert.match(await q.locator('[data-testid=flight-arrive]').innerText(), /抵達木島，降落！[\s\S]*開始木島冒險！/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'flight-arrive.png') });
    await q.click('[data-fl-ok]');
    await q.waitForSelector('#flight', { state: 'detached' });
    await q.waitForFunction(() => (document.querySelector('#pawn') || {}).dataset && /^wood-01-/.test(document.querySelector('#pawn').dataset.tile), null, { timeout: 10000 });
    assert.equal(await q.locator('[data-testid=pos]').innerText(), '0 / 100', '降落在木島起點');
    assert.deepEqual(await q.evaluate((cid) => [window.__cgpStore.getRollsLeft(cid), window.__cgpStore.getPlayer(cid).bag.d6], id), rolls0, '搭專機不算擲骰次數、不用骰子');
    assert.equal(await q.locator('#pilot').count(), 0, '到木島後阿翔不在這張地圖上');
    assert.match(await q.locator('.plaque h1').innerText(), /木島/);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).islands.gold.maxReached, id), 100, '金島進度保存');
    console.log('✔ 換島：木島開放後通關金島 → 飛行員阿翔對話（等一下／好，出發！）→ 飛行過場 → 抵達木島起點（不算次數）、地圖換成木島、金島進度保存');
    console.log('✔ 成就：冒險大廳成就區、解鎖提示、說明；金島通關全螢幕慶祝、第一次通關獎勵與成就');
    await c16.close();
  }

  // ---------- 首頁備份提醒 ----------
  {
    const c15 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, serviceWorkers: 'block', acceptDownloads: true });
    const q = await c15.newPage();
    await q.clock.setFixedTime(new Date('2026-11-01T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    await q.evaluate(() => window.__cgpStore.addChild({ name: '小安' }));
    await q.reload();
    assert.equal(await q.locator('[data-testid=backup-remind]').count(), 0, '剛開始用不提醒');
    await q.clock.setFixedTime(new Date('2026-11-09T10:00:00'));
    await q.reload();
    await q.waitForSelector('[data-testid=backup-remind]');
    assert.match(await q.locator('[data-testid=backup-remind]').innerText(), /還沒有備份過資料[\s\S]*立即匯出[\s\S]*明天再提醒/);
    const [dl] = await Promise.all([q.waitForEvent('download'), q.click('[data-testid=backup-remind] [data-action=export]')]);
    assert.match(dl.suggestedFilename(), /^child-points-backup-2026-11-09\.json$/);
    await q.waitForFunction(() => !document.querySelector('[data-testid=backup-remind]'));
    // 7 天後再提醒；按「明天再提醒」當天不再出現
    await q.clock.setFixedTime(new Date('2026-11-16T10:00:00'));
    await q.reload();
    await q.waitForSelector('[data-testid=backup-remind]');
    assert.match(await q.locator('[data-testid=backup-remind]').innerText(), /已經 7 天沒有備份了/);
    await q.click('[data-action=snooze-backup]');
    await q.waitForFunction(() => !document.querySelector('[data-testid=backup-remind]'));
    await q.reload();
    assert.equal(await q.locator('[data-testid=backup-remind]').count(), 0);
    console.log('✔ 備份提醒：滿 7 天提醒、立即匯出下載並消失、7 天後再提醒、明天再提醒');
    await c15.close();
  }

  // ---------- 設定：還原資料（每日自動備份、載入備份檔覆蓋） ----------
  {
    const c11 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
    const q = await c11.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const cid = await q.evaluate(() => { const s = window.__cgpStore; const c = s.addChild({ name: '小安', startPoints: 100 }); return c.id; });
    // 清空備份區後重建今天的自動備份（含小安 100 點）；備份放在 IndexedDB
    assert.equal(await q.evaluate(async () => { const s = window.__cgpStore; await s.snapReady; await s._snaps.clear(); s._snapIndex = []; await s.dailySnapshot(); return s._snaps.kind; }), 'indexeddb');
    await q.evaluate((id) => { const s = window.__cgpStore; const it = s.addItem({ kind: 'bonus', name: '加', points: 50 }); s.recordItem(id, it.id); }, cid);
    await q.goto(url + '#rules-backup');
    await passPin(q);
    const first = await q.$$eval('main .card', (cs) => cs[0].dataset.testid);
    assert.equal(first, 'restore', '還原資料在備份頁最上方');
    assert.match(await q.locator('[data-testid=restore]').innerText(), /今天開始時[\s\S]*載入備份檔（覆蓋全部資料）/);
    // 還原到今天開始時（加分前）
    await q.click('[data-testid=restore] .snap-row [data-action=restore-snap]');
    assert.match(await q.locator('#confirm').innerText(), /整個 App 還原[\s\S]*先自動備份/);
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.snap-row:has-text("還原前的狀態")');
    assert.equal(await q.evaluate((id) => window.__cgpStore.getTotal(id), cid), 100);
    // 再還原回來
    await q.click('.snap-row:has-text("還原前的狀態") [data-action=restore-snap]');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((id) => window.__cgpStore.getTotal(id) === 150, cid);
    // 刪除不要的備份：刪掉「還原前的狀態」，目前資料不變
    await q.waitForSelector('.snap-row:has-text("還原前的狀態")');
    const nSnap = await q.locator('.snap-row').count();
    await q.click('.snap-row:has-text("還原前的狀態") [data-action=delete-snap]');
    assert.match(await q.locator('#confirm').innerText(), /刪除[\s\S]*目前的資料不受影響/);
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((n) => document.querySelectorAll('.snap-row').length === n - 1, nSnap);
    await q.waitForFunction(() => /已刪除這份備份/.test(document.getElementById('toast').textContent));   // 等刪除完成、畫面重新整理後再操作
    assert.equal(await q.evaluate((id) => window.__cgpStore.getTotal(id), cid), 150, '刪除備份不影響目前資料');
    // 載入備份檔覆蓋全部資料
    const f = path.join(require('os').tmpdir(), 'cgp-restore-' + Date.now() + '.json');
    fs.writeFileSync(f, JSON.stringify({ children: [{ id: 'x1', name: '小樂', startPoints: 9 }] }));
    await q.setInputFiles('input[data-action=import]', f);
    await q.waitForFunction(() => /取代目前所有資料[\s\S]*先自動備份/.test(document.getElementById('confirm').textContent));   // 讀檔是非同步的
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => window.__cgpStore.getChildren().map((c) => c.name).join() === '小樂');
    console.log('✔ 還原資料：備份頁最上方、還原到今天開始時、可再還原回來、載入備份檔覆蓋前自動備份');
    await c11.close();
  }

  // ---------- 冒險大廳：依孩子所在島嶼輪換地圖關卡卡插圖 ----------
  {
    const c5 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    const q = await c5.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const ids = await q.evaluate(() => {
      const s = window.__cgpStore;
      return [s.addChild({ name: '丙' }).id, s.addChild({ name: '丁' }).id];
    });
    const art = async () => {
      await q.locator('.map-card .map-art img').scrollIntoViewIfNeeded();
      await q.waitForFunction(() => { const i = document.querySelector('.map-card .map-art img'); return i && i.complete && i.naturalWidth > 0; });
      return q.evaluate(() => ({
        island: document.querySelector('.map-card').dataset.island,
        src: document.querySelector('.map-card .map-art img').currentSrc.replace(location.origin + location.pathname.replace(/[^/]*$/, ''), ''),
        w: document.querySelector('.map-card .map-art img').naturalWidth,
        dots: [...document.querySelectorAll('.island-dots .dot.active')].map((d) => d.dataset.island)
      }));
    };
    // 預設在金島
    await q.goto(url + '#adventure-' + ids[0]);
    assert.deepEqual(await art(), { island: 'gold', src: 'images/islands/gold_v3.webp', w: 1200, dots: ['gold'] });
    const setIsland = (cid, island) => q.evaluate(([cid, island]) => {
      const s = window.__cgpStore; s.getPlayer(cid).island = island; s.save();
    }, [cid, island]);
    for (const island of ['wood', 'water', 'fire', 'earth', 'gold']) {
      await setIsland(ids[0], island);
      await q.reload();
      const a = await art();
      assert.equal(a.island, island);
      assert.equal(a.src, 'images/islands/' + island + '_v3.webp', island + ' 插圖');
      assert.equal(a.w, 1200);
      assert.deepEqual(a.dots, [island], island + ' 圓點');
      if (SHOT_DIR) await q.locator('.map-card').screenshot({ path: path.join(SHOT_DIR, '19-island-' + island + '.png') });
    }
    // 每個孩子各自依所在島嶼顯示
    await setIsland(ids[0], 'fire');
    await setIsland(ids[1], 'water');
    await q.goto(url + '#adventure-' + ids[0]); await q.reload();
    assert.equal((await art()).island, 'fire');
    await q.goto(url + '#adventure-' + ids[1]);
    assert.equal((await art()).island, 'water');
    // 未知島嶼代號 → 退回金島
    await setIsland(ids[1], 'unknown'); await q.reload();
    assert.equal((await art()).island, 'gold');
    const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, '冒險大廳出現橫向捲動');
    console.log('✔ 冒險大廳依所在島嶼輪換插圖：金／木／水／火／土、各孩子獨立、未知代號退回金島');
    await c5.close();
  }

  // ---------- 道具圖示：商店、背包（道具列）圖片載入、contain 不變形、價格與效果不變 ----------
  for (const width of [360, 430]) {
    const c4 = await browser.newContext({ ...devices['Pixel 5'], viewport: { width, height: 800 }, serviceWorkers: 'block' });
    const q = await c4.newPage();
    await q.clock.setFixedTime(new Date('2026-11-06T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore;
      const a = s.addChild({ name: '乙' });
      const b = s.addItem({ kind: 'bonus', name: '大加分', points: 100 });
      s.recordItem(a.id, b.id);
      s.recordItem(a.id, b.id);
      return a.id;
    });
    await q.goto(url + '#child-' + id);
    await q.click('[data-action=enter-adventure]');
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('.map-cta[href]');
    await q.click('.map-cta[href]');
    await q.waitForSelector('#pawn');
    assert.equal((await q.locator('[data-testid=stars]').innerText()).trim(), '40');

    // 圖片載入、正方形、object-fit: contain、白色圖示框、手機上至少 48px
    const checkArt = async (sel, label) => {
      const info = await q.$$eval(sel, (els) => els.map((img) => {
        const box = img.parentElement.getBoundingClientRect();
        return { src: img.getAttribute('src'), ok: img.complete && img.naturalWidth === 256 && img.naturalHeight === 256,
          fit: getComputedStyle(img).objectFit, bg: getComputedStyle(img.parentElement).backgroundColor, w: box.width, h: box.height };
      }));
      assert.deepEqual(info.map((i) => i.src).slice(0, 3), ['images/items/dice_6.webp', 'images/items/dice_12.webp', 'images/items/roller_skate.webp'], label + ' 圖片對應');
      for (const i of info) {
        assert.ok(i.ok, label + ' 圖片載入失敗：' + i.src);
        assert.equal(i.fit, 'contain', label + ' 應使用 contain');
        assert.equal(i.bg, 'rgb(255, 255, 255)', label + ' 應為白色圖示框');
        assert.ok(i.w >= 48 && Math.abs(i.w - i.h) < 1, label + ' 圖示框應為正方形且夠大：' + i.w + '×' + i.h);
      }
    };
    await q.waitForFunction(() => [...document.querySelectorAll('.dice-bar img')].every((i) => i.complete && i.naturalWidth));
    await checkArt('.dice-bar .item-art img', '道具列');
    const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, '道具列 ' + width + 'px 出現橫向捲動');

    // 商店：圖示＋名稱＋價格；價格 5／10／4 星不變
    await q.click('[data-action=open-shop]');
    await q.waitForFunction(() => [...document.querySelectorAll('#confirm .shop-row img')].every((i) => i.complete && i.naturalWidth));
    await checkArt('#confirm .shop-row .item-art img', '商店');
    const prices = await q.$$eval('#confirm [data-buy]', (bs) => bs.map((b) => b.getAttribute('data-buy') + b.textContent.trim()));
    assert.deepEqual(prices, ['d6⭐5', 'd12⭐10', 'skates⭐4', 'goldenKey⭐10', 'magnet⭐10', 'rerollTicket⭐15', 'magicDice⭐50', 'wings⭐100', 'magicShoes⭐40']);
    assert.match(await q.locator('#confirm [data-item=d12]').innerText(), /12 面骰/);
    if (SHOT_DIR) await q.locator('#confirm .shop-box').screenshot({ path: path.join(SHOT_DIR, '17-shop-items-' + width + '.png') });
    await q.click('#confirm [data-buy=d12]');
    assert.match(await q.locator('.shop-bal').innerText(), /目前有\s*30\b/);
    await q.click('#confirm [data-buy=skates]');
    assert.match(await q.locator('.shop-bal').innerText(), /目前有\s*26\b/);
    assert.match(await q.locator('#confirm [data-item=skates]').innerText(), /背包 ×1/);
    await q.click('#confirm [data-no]');
    assert.equal((await q.locator('[data-testid=stars]').innerText()).trim(), '26');
    assert.match(await q.locator('.dice-btn.d12').innerText(), /×1/);
    assert.match(await q.locator('.dice-btn.skates').innerText(), /×1/);
    assert.ok(await q.locator('.dice-btn.d6').isDisabled(), '沒有 6 面骰時不可按');
    if (SHOT_DIR) await q.locator('.dice-bar').screenshot({ path: path.join(SHOT_DIR, '18-dice-bar-' + width + '.png') });

    // 溜冰鞋：前進 3 格、不算擲骰次數、背包 -1（第 3 格是機會格，固定抽到「發現礦石 +2 星」）
    await q.evaluate(() => { window.__cgpStore.random = () => 0.3; });   // 5 種機會卡：0.3 → 發光礦石
    await q.click('.dice-btn.skates');
    await q.waitForFunction(() => document.querySelector('[data-testid=pos]') && document.querySelector('[data-testid=pos]').textContent.startsWith('3 '), null, { timeout: 8000 });
    await q.waitForSelector('.dice-btn.skates[disabled]');
    assert.equal(await q.locator('[data-testid=rolls]').innerText(), '0 / 3');
    assert.match(await q.locator('.dice-btn.skates').innerText(), /×0/);
    assert.equal((await q.locator('[data-testid=stars]').innerText()).trim(), '28');
    await checkArt('.dice-bar .item-art img', '使用後道具列');
    console.log('✔ 道具圖示 ' + width + 'px：商店與道具列圖片載入、contain、白框、價格 5／10／4、溜冰鞋前進 3 格不算擲骰');
    await c4.close();
  }

  // ---------- 金島第一區地圖：手機顯示、對齊、逐格移動、重新整理恢復、舊存檔遷移、第 30 格停止 ----------
  {
    const REGION = require('../js/board-gold.js');
    const REGION02 = require('../js/board-gold-02.js');
    const REGION03 = require('../js/board-gold-03.js');
    const REGION04 = require('../js/board-gold-04.js');
    for (const width of [360, 390, 430]) {
      const cx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      const q = await cx.newPage();
      q.on('pageerror', (e) => errors.push(e.message));
      await q.goto(url);
      const id = await q.evaluate(() => {
        const s = window.__cgpStore;
        const a = s.addChild({ name: '甲' });
        s.addChild({ name: '乙' });
        const b = s.addItem({ kind: 'bonus', name: '大加分', points: 200 });
        s.recordItem(a.id, b.id); s.settleToday(a.id);
        s.getPlayer(a.id).bag.d6 = 6; s.getPlayer(a.id).bag.d12 = 2; s.save();
        return a.id;
      });
      await q.goto(url + '#map-' + id);
      await q.waitForSelector('#map-world img.map-bg');
      await q.waitForFunction(() => document.querySelector('#map-world img.map-bg').complete);
      // 頁面不橫向溢出（地圖內部拖曳除外）
      const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(over <= 0, width + 'px 不可橫向溢出');
      // 背景保持 4:5、不裁切
      const bgRatio = await q.evaluate(() => { const r = document.querySelector('.map-bg').getBoundingClientRect(); return r.width / r.height; });
      assert.ok(Math.abs(bgRatio - 0.8) < 0.002, '背景維持 4:5');
      // 格子事件圖示：圖片載入、contain、白框；角色在起點時起點旗讓位
      await q.waitForFunction(() => [...document.querySelectorAll('.map-world .tile-art img, .legend img')].every((i) => i.complete && i.naturalWidth === 192));
      const arts = await q.evaluate(() => {
        const z = (el) => el.getBoundingClientRect().width;
        const icons = [...document.querySelectorAll('.map-world .tile-art')];
        return {
          types: icons.map((el) => (el.closest('.mtile') ? el.closest('.mtile').className.match(/mt-(\w+)/)[1] : 'start')),
          fit: [...new Set(icons.map((el) => getComputedStyle(el.querySelector('img')).objectFit))],
          bg: [...new Set(icons.map((el) => getComputedStyle(el).backgroundColor))],
          px: Math.round(z(document.querySelector('.mt-chest .tile-art')) * 10) / 10,
          legend: [...document.querySelectorAll('.legend img')].map((i) => i.getAttribute('src').split('/').pop()),
          startHere: document.querySelector('.mstart').classList.contains('here')
        };
      });
      const count = (t) => arts.types.filter((x) => x === t).length;
      assert.deepEqual([count('start'), count('chest'), count('chance'), count('fate'), count('minigame'), count('boundary'), count('end')], [1, 15, 16, 12, 11, 0, 1], '格子圖示數量（第一～四區；第 100 格為全島終點旗）');
      assert.deepEqual(arts.fit, ['contain']); assert.deepEqual(arts.bg, ['rgb(255, 255, 255)']);
      assert.deepEqual(arts.legend, ['chest.webp', 'chance.webp', 'fate.webp', 'minigame.webp', 'finish.webp'], '全島開放：圖例顯示全島終點旗');
      assert.ok(arts.startHere, '角色在起點：起點旗讓位');
      console.log('  ・' + width + 'px 預設縮放：格子圖示約 ' + arts.px + 'px');
      // 30 格依 JSON 座標、與背景同一縮放：比對畫面位置
      async function checkAlign(label) {
        const m = await q.evaluate(() => {
          const bg = document.querySelector('.map-bg').getBoundingClientRect();
          const tiles = [...document.querySelectorAll('.mtile')].map(el => {
            const r = el.getBoundingClientRect();
            return { n: +el.dataset.n, cx: (r.left + r.width / 2 - bg.left) / bg.width, cy: (r.top + r.height / 2 - bg.top) / bg.height, w: r.width };
          });
          const pawn = document.getElementById('pawn'), pr = pawn.querySelector('img').getBoundingClientRect();
          const tile = document.querySelector('.mtile[data-n="' + pawn.dataset.pos + '"]');
          return { tiles, bgw: bg.width, pawnW: pr.width, pawnFeet: { x: pr.left + pr.width / 2, y: pr.bottom },
            tileC: tile ? (() => { const r = tile.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })() : null };
        });
        assert.equal(m.tiles.length, 100, label + '：100 格（第一～四區）');
        for (const t of m.tiles) {
          // 對照第一區背景：1～30 格用第一區 JSON；31～55 格用長地圖總覽座標換算（y 以第一區背景上緣為 0，第二區在其上方為負值）
          const j = t.n <= 30 ? REGION.tiles[t.n - 1] : (() => { const r = t.n <= 55 ? REGION02.tiles[t.n - 31] : t.n <= 80 ? REGION03.tiles[t.n - 56] : REGION04.tiles[t.n - 81]; return { x: r.gx / 1080, y: (r.gy - 4050) / 1350 }; })();
          assert.ok(Math.abs(t.cx - j.x) * m.bgw < 1.5 && Math.abs(t.cy - j.y) * m.bgw * 1.25 < 1.5, label + '：第 ' + t.n + ' 格對齊座標');
        }
        const tileW = m.tiles[0].w;
        if (m.tileC) {
          assert.ok(Math.abs(m.pawnFeet.x - m.tileC.x) < 2, label + '：角色水平對齊格子中心');
          assert.ok(Math.abs(m.pawnFeet.y - m.tileC.y) < tileW * 0.25, label + '：角色腳底在格子中心');
        }
        assert.ok(m.pawnW < tileW * 1.2, label + '：角色寬度不超過約一格，不擋相鄰多格');
        return tileW;
      }
      const tw = await checkAlign(width + 'px 預設');
      assert.ok(tw >= 30, width + 'px：格子在手機上至少 30px 寬（實際 ' + tw.toFixed(1) + 'px）');
      await q.screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, 'region-' + width + '.png') : path.join(require('os').tmpdir(), 'r.png') });
      // 縮放後仍對齊
      await q.click('[data-map=in]'); await q.waitForTimeout(100);
      await checkAlign(width + 'px 放大');
      await q.click('[data-map=out]'); await q.click('[data-map=out]'); await q.click('[data-map=out]'); await q.waitForTimeout(100);
      await checkAlign(width + 'px 縮小');
      // 拖曳地圖
      const vb = await q.locator('#map-view').boundingBox();
      await q.mouse.move(vb.x + vb.width / 2, vb.y + vb.height / 2); await q.mouse.down();
      await q.mouse.move(vb.x + vb.width / 2 + 40, vb.y + vb.height / 2 + 60, { steps: 4 }); await q.mouse.up();
      await checkAlign(width + 'px 拖曳後');

      if (width === 390) {
        // 逐格移動：擲 4 → 1、2、3、4（起點在第 1 格前的沙灘）
        await q.click('[data-map=follow]');
        await q.evaluate(() => { const seq = [3.5 / 6]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
        const seen = [];
        await q.exposeFunction('__seenTile', (v) => seen.push(v));
        await q.evaluate(() => new MutationObserver(() => window.__seenTile(document.getElementById('pawn').dataset.tile))
          .observe(document.getElementById('pawn'), { attributes: true, attributeFilter: ['data-tile'] }));
        await q.click('[data-action=roll][data-kind=d6]');
        await q.waitForFunction(() => document.querySelector('[data-testid=pos]').textContent.startsWith('4 '), null, { timeout: 8000 });
        assert.deepEqual(seen.slice(0, 4), ['gold-01-001', 'gold-01-002', 'gold-01-003', 'gold-01-004'], '依序逐格移動');
        if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
        await checkAlign('移動後');
        // 重新整理恢復位置（以穩定格子 ID 保存）
        const saved = await q.evaluate((cid) => JSON.parse(localStorage.getItem('cgp-data')).adventure.players[cid].tileId, id);
        assert.equal(saved, 'gold-01-004');
        await q.reload(); await q.waitForSelector('#pawn');
        assert.equal(await q.locator('#pawn').getAttribute('data-tile'), 'gold-01-004', '重新整理後恢復位置');
        assert.deepEqual(await q.$$eval('.map-world .here', (els) => els.map((e) => e.dataset.tile)), ['gold-01-004'], '只有角色所在格標記 here');
        await checkAlign('重新整理後');
        // 舊存檔只有整數格號 → 遷移成穩定 ID
        await q.evaluate((cid) => {
          const d = JSON.parse(localStorage.getItem('cgp-data'));
          delete d.adventure.players[cid].tileId; d.adventure.players[cid].pos = 12;
          localStorage.setItem('cgp-data', JSON.stringify(d));
        }, id);
        await q.reload(); await q.waitForSelector('#pawn');
        assert.equal(await q.locator('#pawn').getAttribute('data-tile'), 'gold-01-012', '舊整數格號遷移');
        assert.equal(await q.locator('[data-testid=pos]').innerText(), '12 / 100');
        // 第 100 格（全島終點）安全停止：從第 97 格擲 12，只走到 100，多餘步數捨棄
        await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 97); s.save(); }, id);
        await q.reload(); await q.waitForSelector('#pawn');
        await q.evaluate(() => { window.__cgpStore.random = () => 0.99; }); // 重新整理後才固定亂數（擲出 12）
        await q.click('[data-action=roll][data-kind=d12]');
        await q.waitForSelector('#clear-screen', { timeout: 8000 });
        assert.match(await q.locator('#clear-screen').innerText(), /金島冒險完成/);
        await q.click('#clear-screen [data-clear-ok]');
        await q.waitForFunction(() => !document.getElementById('clear-screen'));
        assert.equal(await q.locator('#pawn').getAttribute('data-tile'), 'gold-04-100');
        assert.match(await q.locator('.map-hint').innerText(), /從起點開始新的一輪/);
        assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.d12, id), 1, '只扣一顆骰子');
        await q.screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, 'region-end.png') : path.join(require('os').tmpdir(), 'r2.png') });
      }
      await cx.close();
      console.log('✔ 金島第一～四區地圖 ' + width + 'px：100 格對齊、縮放拖曳、不橫向溢出' + (width === 390 ? '、逐格移動、重新整理恢復、舊存檔遷移、第 100 格通關停止' : ''));
    }
  }

  // ---------- 金島劇情：第 5 格礦工求助、第 30 格礦車轉轍；機會卡礦車上車 ----------
  {
    const cs = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true });
    const q = await cs.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小樂' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).bag.d6 = 5; s.setPlayerTile(a.id, 3); s.save(); return a.id; });
    await q.goto(url + '#map-' + id);
    await q.waitForSelector('.story-guide[data-story=ore] .story-bang');
    assert.equal(await q.locator('.story-guide[data-story=rail]').count(), 1, '兩個劇情點都有技師導遊');
    await q.evaluate(() => {   // 點技師：請孩子幫忙（2026-11-20 家長台詞）；技師可能在鏡頭邊緣，直接送「按下＋放開」給地圖
      const el = document.querySelector('.story-guide[data-story=ore]'), o = { bubbles: true, pointerId: 7, clientX: 10, clientY: 10, isPrimary: true };
      document.getElementById('map-view').setPointerCapture = () => {};
      el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); });
    await q.waitForSelector('#tech-bubble');
    assert.match(await q.locator('#tech-bubble').innerText(), /抱歉，我的金礦石掉得到處都是，能幫我撿回來嗎/);
    const stars0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    // 擲 2 → 第 5 格：鏡頭移過去、技師說明、撿回 5 顆礦石
    await q.evaluate(() => { window.__cgpStore.random = () => 1.5 / 6; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('.story-ore', { timeout: 15000 });
    assert.equal(await q.locator('.story-ore').count(), 5);
    assert.match(await q.locator('#story-panel').innerText(), /撿回金礦石[\s\S]*0 \/ 5/);
    // 回歸：撿到一半點商店 → 任務中商店不能開；切到別頁再回來，沒撿的礦石還在、可以接著撿完
    await q.locator('.story-ore').first().evaluate((o) => o.scrollIntoView({ block: 'center' }));   // 底部導覽列較高：先捲到畫面中間再點，避免點到導覽列
    await q.locator('.story-ore').first().click({ force: true });
    await q.click('.map-shop', { force: true });
    await q.waitForTimeout(300);
    assert.equal(await q.locator('#confirm[open]').count(), 0, '任務進行中商店不會打開');
    assert.equal(await q.locator('body.story-on').count(), 1);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.waitForFunction(() => document.querySelectorAll('#map-world .story-ore:not(.got)').length === 4, null, { timeout: 5000 });
    assert.match(await q.locator('#story-panel').innerText(), /1 \/ 5/);
    for (const o of await q.$$('.story-ore:not(.got)')) { await o.evaluate((x) => x.scrollIntoView({ block: 'center' })); await o.click({ force: true }); }
    await q.waitForFunction(() => /礦石都找回來了[\s\S]*⭐3/.test((document.getElementById('tech-bubble') || {}).textContent || ''), null, { timeout: 8000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    assert.ok(await q.evaluate((cid) => !!window.__cgpStore.getPlayer(cid).story.ore, id));
    assert.ok(await q.evaluate(([cid, s0]) => window.__cgpStore.getStarBalance(cid) >= s0 + 3, [id, stars0]), '完成任務得到 ⭐3');
    assert.equal(await q.locator('.story-guide[data-story=ore]').count(), 0, '完成後導遊離開');
    // 第 30 格（2026-12-19）：走到就停；齒輪叔叔叫孩子名字 → 轉轍器開場 → 中途離開不算 → 再擲骰接著做 → 任務版 2 關 → 軌道接通 ⭐3
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 27); s.save(); window.__cgpRailFast = 4; }, id);
    await q.reload(); await q.waitForSelector('.story-guide[data-story=rail]');
    await q.evaluate(() => { window.__cgpRailFast = 4; window.__cgpStore.random = () => 5.5 / 6; });
    await q.evaluate(() => {   // 記下齒輪叔叔說過的每一句（泡泡 3 秒多就消失，機器慢時不一定看得到）
      window.__bub = []; new MutationObserver(() => { const b = document.getElementById('tech-bubble'); if (b && window.__bub[window.__bub.length - 1] !== b.textContent) window.__bub.push(b.textContent); })
        .observe(document.body, { childList: true, subtree: true, characterData: true }); });
    await q.click('.dice-btn.d6');
    await q.waitForFunction(() => /齒輪叔叔[\s\S]*小樂，轉轍器卡住了，礦車過不去/.test(window.__bub.join('｜')), null, { timeout: 15000 });
    await q.waitForSelector('#railgame.rg-switch1', { timeout: 15000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, id), 30, '擲 6 也停在第 30 格');
    await q.click('[data-testid=rg-quit]');
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting') && /先完成「礦車轉軌道」才能繼續前進/.test(document.body.innerText), null, { timeout: 15000 });
    assert.equal(await q.locator('.story-guide[data-story=rail]').count(), 1, '齒輪叔叔還在');
    assert.equal(await q.evaluate((cid) => !!window.__cgpStore.getPlayer(cid).story.rail, id), false, '中途離開不算完成');
    await q.click('.dice-btn.d6');   // 停在關卡上：點擲骰直接開任務（不擲骰）
    await q.waitForSelector('#railgame.rg-switch1', { timeout: 15000 });
    await railAuto(q);   // 開場：點轉轍器轉過來
    await q.waitForSelector('[data-testid=rg-start]', { timeout: 15000 });
    assert.match(await q.evaluate(() => window.__bub.join('｜')), /每台礦車要開到同顏色的車站/, '齒輪叔叔說明怎麼玩');
    assert.match(await q.textContent('.rg-card'), /要過 2 關/);
    const rs = await railAuto(q);
    assert.equal(rs.next, 1, '任務版：第 1 關完成後只再玩第 2 關');
    assert.match(rs.card, /礦車全部送到了/);
    await q.waitForSelector('#scene-art.solved', { timeout: 8000 });
    assert.match(await q.locator('#story-panel').innerText(), /礦車都送到了[\s\S]*太好了/);
    await q.click('#scene-ok');
    await q.waitForFunction(() => /礦車都開到水晶礦谷了[^｜]*⭐3/.test(window.__bub.join('｜')), null, { timeout: 8000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    assert.ok(await q.evaluate((cid) => !!window.__cgpStore.getPlayer(cid).story.rail, id));
    // 2026-12-19 第 48 格：大石叔叔（新圖）叫孩子名字 → 分類寶石任務版 2 關（看顏色、看形狀）→ ⭐3，叫孩子去第 53 格；完成後解鎖分類寶石小遊戲
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 45); s.getPlayer(cid).allClear = true; s.save(); }, id);   // 2026-12-21 3c：五島全通後第一次完成 → ⭐3 或 🪙6 二選一
    await q.reload(); await q.waitForSelector('.story-guide[data-story=gemsort] img[src*="gold/miner"]');
    await q.evaluate(() => { window.__cgpGemFast = 3; window.__cgpStore.random = () => 5.5 / 6;
      window.__bub = []; new MutationObserver(() => { const b = document.getElementById('tech-bubble'); if (b && window.__bub[window.__bub.length - 1] !== b.textContent) window.__bub.push(b.textContent); })
        .observe(document.body, { childList: true, subtree: true, characterData: true }); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('[data-testid=gs-start]', { timeout: 20000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, id), 48, '擲 6 也停在第 48 格');
    assert.match(await q.evaluate(() => window.__bub.join('｜')), /大石叔叔[\s\S]*小樂，你就是齒輪叔叔說的小幫手吧/);
    assert.match(await q.textContent('.gs-card'), /要過 2 關/);
    let gsNext48 = 0;
    for (let k = 0; k < 600 && !(await q.$('[data-testid=gs-end]')); k++) {
      for (const t of ['gs-start', 'gs-go', 'gs-next']) if (await q.isVisible('[data-testid=' + t + ']').catch(() => false)) { if (t === 'gs-next') gsNext48++; await q.click('[data-testid=' + t + ']'); }
      const list = (await q.evaluate(() => window.CGPGem.need())).filter((g) => g.state === 'belt' && g.x > 0.08 && g.x < 0.9);
      if (!list.length) { await q.waitForTimeout(60); continue; }
      const g = list[0], b = await q.locator('[data-testid=gs-gem][data-id="' + g.id + '"]').boundingBox(); if (!b) continue;
      await q.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await q.click('[data-testid=gs-cart-' + g.cart + '] .gs-cartbtn', { force: true, timeout: 2000 }).catch(() => {});
    }
    assert.equal(gsNext48, 1, '任務版：看顏色完成後只再玩看形狀');
    await q.click('[data-testid=gs-end]');
    await q.waitForSelector('#story-reward [data-reward=coin]', { timeout: 10000 });
    assert.match(await q.textContent('#story-reward'), /小樂，「分類寶石」完成了！選一個獎勵[\s\S]*⭐ 能量星星 ×3[\s\S]*🪙 島嶼幣 ×6/);
    const coin48 = await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).coins, id);
    await q.click('#story-reward [data-reward=coin]');
    await q.waitForFunction(() => /分好了！[^｜]*第 53 格[^｜]*🪙6/.test(window.__bub.join('｜')), null, { timeout: 10000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    assert.ok(await q.evaluate((cid) => !!window.__cgpStore.getPlayer(cid).story.gemsort, id));
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).coins, id), coin48 + 6, '五島全通後選 🪙6');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.getPlayer(cid).allClear = false; s.save(); }, id);
    assert.deepEqual(await q.evaluate((cid) => window.__cgpStore.goldGames(cid), id), ['rail', 'gem']);
    // 2026-12-19 金島小遊戲：完成第 30 格後，小遊戲格可能是礦車轉軌道；開始畫面選一般／王者，等一下再玩會留著；王者寶石碎光照過關數結算（⭐1）
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames = s.data.adventure.minigames.filter((m) => m.childId !== cid);
      s.data.adventure.minigames.push({ id: 'mgrail', childId: cid, date: s.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'rail' }); s.save(); }, id);
    await q.reload(); await q.waitForSelector('[data-action=play-minigame]');
    const mgS0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('[data-action=play-minigame]');
    await q.waitForSelector('[data-testid=gold-choose]');
    assert.match(await q.textContent('[data-testid=gold-choose]'), /礦車轉軌道[\s\S]*一般挑戰版[\s\S]*王者挑戰版[\s\S]*兩種都算今天的 1 次小遊戲/);
    await q.click('[data-testid=gold-mode-later]');
    await q.waitForFunction(() => /礦車轉軌道留著/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    await q.click('[data-action=play-minigame]');
    await q.click('[data-testid=gold-mode-king]');
    await q.waitForSelector('[data-testid=rg-start]');
    const mk = await railAuto(q, { wrong: true });
    assert.match(mk.card, /齒輪叔叔：唉呀，放錯的寶石太多了/);
    await q.waitForFunction(() => /礦車轉軌道（王者）：過了 0 關，得到 ⭐1/.test(document.getElementById('toast').textContent), null, { timeout: 8000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), mgS0 + 1);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid), id), null, '今天的小遊戲用掉了');
    // 劇情完成後再進地圖：導遊不再出現
    await q.reload(); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.story-guide:not(.gear-house)').count(), 0);
    // 機會卡礦車：先按「上車！」才前進（第 3 格機會格：從第 1 格擲 2，機會卡抽到礦車）
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 1); s.save(); }, id);
    await q.reload(); await q.waitForSelector('#pawn');
    await q.evaluate(() => { const seq = [1.5 / 6, 0]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#cart-panel', { timeout: 10000 });
    assert.match(await q.locator('#cart-panel').innerText(), /礦車來了[\s\S]*上車/);
    assert.equal(await q.locator('#pawn').getAttribute('data-pos'), '3', '按上車前還在機會格');
    await q.click('#cart-btn');
    await q.waitForFunction(() => document.getElementById('pawn').dataset.pos === '5', null, { timeout: 8000 });
    // 回到起點開始新的一輪：2026-12-15 起不再詢問整座島重置，任務維持已完成
    await q.waitForTimeout(4500);   // 等前一段的演出結束
    const doneN = await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); s.setPlayerTile(cid, 100); p.maxReached = 100; s._startNext(cid); s.save(); return Object.keys(p.story).length; }, id);
    assert.ok(doneN >= 2);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForSelector('#pawn'); await q.waitForTimeout(1200);
    assert.equal(await q.locator('#story-reset').count(), 0, '回到起點不再問重置');
    assert.equal(await q.evaluate((cid) => Object.keys(window.__cgpStore.getPlayer(cid).story).length, id), doneN, '任務維持已完成');
    console.log('✔ 金島劇情：齒輪叔叔導遊提示、第 5 格撿礦石、第 30 格走到就停（叫名字、轉轍器開場、中途離開不算、礦車轉軌道任務版 2 關）、第 48 格大石叔叔分類寶石任務版 2 關、各 ⭐3（五島全通後可選 🪙6）、不重複；機會卡礦車按上車才前進；回到起點不再問重置');
    await cs.close();
  }

  // ---------- 金島第 53 格：齒輪小屋「吃飯好行為大挑戰」（2026-11-19） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true });
    await c.addInitScript(() => { window.__cgpMealIds = ['sit', 'tool', 'eyes', 'tool', 'time'];   /* 測試指定題目順序（不經過抽題） */ window.__cgpMealWait = 1200; window.__cgpMealCalm = 1500; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小齒的朋友' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      const p = s.getPlayer(a.id); ['ore', 'rail'].forEach((k) => { p.story[k] = '2026-11-18'; }); p.bag.d6 = 1; s.setPlayerTile(a.id, 49); p.maxReached = 49; s.random = () => 0.99; s.save(); return a.id; });   // 擲 6 停在第 55 格（不到第 56 格的能源塔開場）
    // 小屋可能在鏡頭外：直接送出「按下＋放開」給地圖（地圖接管觸控，放開時判斷點到什麼）
    const tapHouse = () => q.evaluate(() => { const el = document.getElementById('gear-house'), o = { bubbles: true, pointerId: 7, clientX: 10, clientY: 10, isPrimary: true };
      const v = document.getElementById('map-view'); v.setPointerCapture = () => {};   // 模擬的指標沒有真的手指，略過擷取
      el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); });
    const info = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return { meal: p.story.meal || null, stars: s.getStarBalance(cid), plays: p.gearHouse.plays, gift: p.bag.giftMysteryChest, chest: p.bag.chest }; }, id);
    await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('#gear-house').count(), 1, '地圖上有齒輪小屋');
    assert.equal(await q.locator('#gear-house .story-bang').count(), 1, '任務還沒完成：頭上有「！」');
    const before = await info();
    // 經過第 53 格：媽媽請孩子幫忙 → 等一下（任務留著）
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#gh-call [data-call=later]', { timeout: 15000 });   // 2026-11-20：媽媽先在地圖上喊人
    assert.match(await q.locator('#gh-call').innerText(), /媽媽[\s\S]*可以來幫我個忙嗎/);
    assert.equal(await q.locator('#mg').count(), 0, '還沒進小屋');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'gear-call.png') });
    await q.click('[data-call=later]');
    await q.waitForSelector('#gh-call', { state: 'detached' });
    assert.equal((await info()).meal, null, '選等一下：任務還沒完成');
    // 點小屋再進去
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, id), 55);
    await tapHouse();
    await q.click('#gh-call [data-call=ok]');
    await q.waitForSelector('#mg [data-talk=ok]');
    assert.match(await q.locator('#gh-talk').innerText(), /我得去工坊幫小齒的爸爸拿個東西，可以幫我陪小齒吃飯嗎/);
    assert.equal(await q.locator('#gh-talk [data-talk=later]').count(), 0, '地圖上答應過了：只有「好啊！」');
    await q.click('[data-talk=ok]');
    assert.match(await q.locator('#gh-talk').innerText(), /我有教小齒吃飯的時候，要注意 6 個吃飯好行為，如果他忘記了，幫我提醒他喔/);
    await q.click('[data-talk=next]');
    assert.match(await q.locator('#gh-talk').innerText(), /點選下面 6 個按鈕，就能提醒小齒/);
    await q.click('[data-talk=go]');
    await q.waitForSelector('#gh-prog:text("1 / 5")');
    // 第 1 題「屁股坐」：還沒出問題先按 → 提醒還吃得很好；12 秒（測試 1.2 秒）沒提醒 → 嗆咳 → 玩家角色喊媽媽 → 媽媽跑回來陪 → 恢復呼吸 → 仍要按「屁股坐」
    await q.click('[data-rule=eyes]');
    assert.match(await q.locator('#gh-line').innerText(), /吃得很好/);
    await q.waitForSelector('#gh-talk [data-talk=next]', { timeout: 6000 });
    assert.match(await q.locator('#gh-talk').innerText(), /小齒的朋友[\s\S]*媽媽！小齒嗆到了/);
    assert.equal(await q.locator('#gh-scene').getAttribute('data-state'), 'cough');
    await q.click('[data-talk=next]');
    assert.match(await q.locator('#gh-talk').innerText(), /媽媽[\s\S]*用力咳嗽/);
    assert.equal(await q.locator('#gh-talk .we-portrait img[src*="mom"]').count(), 1, '媽媽出現在對話框（畫面裡不放媽媽）');
    await q.click('[data-talk=next]');
    assert.match(await q.locator('#gh-talk').innerText(), /咳出來了，呼吸恢復正常/);
    await q.click('[data-talk=next]');
    assert.equal(await q.locator('.gh-after-ico').count(), 0, '嗆咳不疊後果圖示');
    await q.click('[data-rule=sit]');
    await q.waitForSelector('#gh-line.gh-ok');
    assert.match(await q.locator('#gh-line').innerText(), /邊走邊吃會有危險/);
    // 第 2 題「用餐具」：直接選對
    await q.waitForSelector('#gh-prog:text("2 / 5")');
    await q.waitForSelector('#gh-line.gh-cue');
    await q.click('[data-rule=tool]');
    await q.waitForSelector('#gh-line.gh-ok');
    // 第 3 題「眼睛看」：選錯 → 溫和引導 → 再選對
    await q.waitForSelector('#gh-prog:text("3 / 5")');
    await q.waitForSelector('#gh-line.gh-cue');
    await q.click('[data-rule=mouth]');
    await q.waitForSelector('#gh-line.gh-hint');
    assert.match(await q.locator('#gh-line').innerText(), /眼睛在看哪裡/);
    await q.click('[data-rule=eyes]');
    await q.waitForSelector('#gh-line.gh-ok');
    // 第 4 題「用餐具」（可以重複，但不連續）
    await q.waitForSelector('#gh-prog:text("4 / 5")');
    await q.waitForSelector('#gh-line.gh-cue');
    await q.click('[data-rule=tool]');
    await q.waitForSelector('#gh-line.gh-ok');
    // 第 5 題「30分鐘吃完」：沒提醒 → 後果換成黃昏的圖 → 再選對
    await q.waitForSelector('#gh-prog:text("5 / 5")');
    await q.waitForSelector('#gh-line.gh-after', { timeout: 6000 });
    assert.match(await q.locator('#gh-scene .gh-layer:last-child img').getAttribute('src'), /dusk\.webp$/, '後果換成黃昏的圖');
    assert.match(await q.locator('#gh-line').innerText(), /天色變黃昏了，湯也涼掉了/);
    await q.click('[data-rule=time]');
    await q.waitForSelector('#gh-talk [data-talk=done]', { timeout: 5000 });
    assert.match(await q.locator('#gh-talk').innerText(), /謝謝你陪小齒吃飯！你真是個好幫手/);
    await noHScroll('齒輪小屋');
    await q.click('[data-talk=done]');
    await q.waitForSelector('#mg', { state: 'detached' });
    const after = await info();
    assert.ok(after.meal, '任務完成');
    assert.equal(after.stars, before.stars + 3, '第一次完成 ⭐3');
    assert.deepEqual([after.gift, after.chest], [1, 0], '第一次完成：免鑰匙神祕寶箱');
    assert.match(await q.locator('#toast').innerText(), /神祕寶箱/);
    assert.match(await q.locator('#tech-bubble').innerText(), /齒輪叔叔[\s\S]*謝謝你陪我家小齒吃飯！我是小齒的爸爸/);
    assert.equal(after.plays, 1, '選等一下那次沒有開始，不算一局');
    await q.waitForTimeout(600);
    assert.equal(await q.locator('#gear-house .story-bang').count(), 0, '完成後小屋沒有「！」');
    // 再玩一次：中途離開沒有獎勵；玩完給一般寶箱（每天 1 個），當天再玩沒有寶箱
    await q.evaluate(() => { window.__cgpMealIds = ['tool']; });
    await tapHouse();
    await q.waitForSelector('#mg [data-talk=ok]');
    await q.click('[data-gh=quit]');
    await q.waitForSelector('#mg', { state: 'detached' });
    assert.deepEqual([(await info()).stars, (await info()).chest], [after.stars, 0], '中途離開沒有獎勵');
    const replay = async () => {
      await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
      await tapHouse();
      await q.waitForSelector('#mg [data-talk=ok]');
      await q.click('[data-talk=ok]'); await q.click('[data-talk=next]'); await q.click('[data-talk=go]');
      await q.waitForSelector('#gh-line.gh-cue');
      await q.click('[data-rule=tool]');
      await q.waitForSelector('#gh-talk [data-talk=done]', { timeout: 5000 });
      await q.click('[data-talk=done]');
      await q.waitForSelector('#mg', { state: 'detached' });
    };
    await replay();
    assert.deepEqual([(await info()).stars, (await info()).gift, (await info()).chest], [after.stars, 1, 1], '重玩：一般寶箱，不給星星');
    await replay();
    assert.equal((await info()).chest, 1, '當天再玩：沒有寶箱');
    assert.match(await q.locator('#toast').innerText(), /今天的寶箱已經拿過了/);
    // 家長試玩網址
    await q.goto(url + '#gear-test');
    await q.waitForSelector('#mg.gh-mg');
    assert.match(await q.locator('#mg').innerText(), /試玩模式/);
    await q.click('[data-gh=quit]');
    await q.waitForFunction(() => location.hash === '#home');
    await c.close();
  }
  console.log('✔ 齒輪小屋：經過第 53 格媽媽請幫忙、可以等一下再點小屋；一局 5 題、選錯有引導、沒提醒播一次後果；屁股坐嗆咳由玩家角色喊媽媽；第一次 ⭐3＋神祕寶箱、重玩一般寶箱每天 1 個；#gear-test 試玩');

  // ---------- 火島小遊戲《熔岩跳跳路》V1.0（2026-11-22；火島未開放，用一筆火島小遊戲紀錄測正式流程） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    await c.addInitScript(() => { window.__cgpLavaSpeed = 0; });   // 障礙物停住，測試結果固定
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小火' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.data.adventure.minigames.push({ id: 'lv-e2e', childId: a.id, date: s.today(), tile: 7, status: 'pending', caught: 0, stars: 0, ts: 1, game: 'lava' }); s.getPlayer(a.id).lavaDemo = '2026-11-01'; s.save(); return a.id; });   // 已看過洛洛示範（示範另外測）
    const info = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid), m = s.data.adventure.minigames.find((x) => x.id === 'lv-e2e');
      return { stars: s.getStarBalance(cid), status: m.status, lava: m.lava || null, mstars: m.stars, bag: JSON.stringify(p.bag) }; }, id);
    const st = async () => q.evaluate(() => window.__cgpLava.debug());
    const key = async (k) => { await q.keyboard.press(k); await q.waitForTimeout(260); };
    // 找一欄：rock 排都沒有落石；needLava＝那一排平台排「沒有」平台（用來測掉進岩漿）
    const pickCol = (lay, lavaRow) => { for (let col = 0; col < 6; col++) {
      const ok = lay.every((r, k) => r.t !== 'rock' || r.xs.every((x) => Math.abs(col - x) >= 0.75));
      const lava = lavaRow == null || lay[lavaRow].xs.every((x) => !(col + 0.5 >= x - 0.1 && col + 0.5 <= x + lay[lavaRow].w + 0.1));
      if (ok && lava) return col; } return -1; };
    const walkTo = async (col) => { let p = await st(); while (Math.round(p.px - 0.5) !== col) { await key(Math.round(p.px - 0.5) < col ? 'ArrowRight' : 'ArrowLeft'); p = await st(); } };
    await q.goto(url + '#map-' + id); await q.waitForSelector('.mg-resume');
    const before = await info();
    await q.click('.mg-resume');
    await q.waitForSelector('#mg.lv-mg #lv-talk [data-talk=next]');
    assert.match(await q.locator('#lv-talk').innerText(), /洛洛[\s\S]*哇，是火島常見的落石流和岩漿/);
    await q.click('[data-talk=next]'); await q.click('[data-talk=go]');
    assert.equal(await q.locator('.lv-field .lv-lane').count(), 6, '簡易版 6 排');
    assert.equal(await q.evaluate(() => getComputedStyle(document.querySelector('.lv-field')).width), await q.evaluate(() => document.querySelector('.lv-lane').getBoundingClientRect().width + 'px'));
    let lay = await q.evaluate(() => window.__cgpLava.layout());
    assert.deepEqual(lay.map((r) => r.t), ['goal', 'rock', 'safe', 'rock', 'rock', 'start']);
    // 故意撞落石 1 次：還有 2 次機會、回到起點
    let bad = -1; for (let col = 0; col < 6 && bad < 0; col++) if (lay[4].xs.some((x) => Math.abs(col - x) < 0.6)) bad = col;
    await walkTo(bad); await key('ArrowUp');
    assert.deepEqual([(await st()).fails, (await st()).row], [1, 5], '撞到落石：失敗 1 次、回到起點');
    assert.equal(await q.locator('#lv-hearts').innerText(), '❤️❤️🤍');
    await q.waitForTimeout(1100);   // 復位保護結束
    await walkTo(pickCol(lay));
    for (let k = 0; k < 5; k++) await key('ArrowUp');
    await q.waitForSelector('#lv-talk [data-talk=next]', { timeout: 3000 });
    assert.match(await q.locator('#lv-talk').innerText(), /太棒了！你成功穿過落石/);
    assert.deepEqual([(await info()).lava, (await info()).status, (await info()).stars], [{ easy: 'clear' }, 'pending', before.stars], '簡易版成績先存起來、還沒發星');
    // 中途關掉 App：回來直接到「領 10 星／挑戰困難版」
    await q.reload(); await q.waitForSelector('.mg-resume'); await q.click('.mg-resume');
    await q.waitForSelector('#lv-talk [data-talk=next]');
    assert.match(await q.locator('#lv-talk').innerText(), /太棒了！你成功穿過落石/);
    await q.click('[data-talk=next]');
    assert.match(await q.locator('#lv-talk').innerText(), /要不要挑戰更刺激的困難版[\s\S]*領取 5 星[\s\S]*繼續挑戰困難版/);
    await q.click('[data-talk=hard]');
    await q.waitForSelector('#lv-level:text("困難版")');
    assert.equal(await q.locator('.lv-field .lv-lane').count(), 8, '困難版 8 排');
    lay = await q.evaluate(() => window.__cgpLava.layout());
    assert.deepEqual(lay.map((r) => r.t), ['goal', 'steam', 'plat', 'plat', 'safe', 'rock', 'rock', 'start']);
    assert.equal(await q.locator('#lv-hearts').innerText(), '❤️❤️❤️', '每關獨立 3 次機會');
    // 走到安全區，再連續跳進沒有平台的岩漿 3 次 → 洛洛救援
    await walkTo(pickCol(lay, 3));
    for (let k = 0; k < 3; k++) await key('ArrowUp');
    assert.equal((await st()).row, 4, '到中途安全區');
    for (let k = 0; k < 3; k++) { await key('ArrowUp'); assert.deepEqual([(await st()).fails, (await st()).row], [k + 1, 4], '掉進岩漿：回到中途安全區'); await q.waitForTimeout(1100); }
    await q.waitForSelector('#lv-talk [data-talk=next]', { timeout: 3000 });
    assert.match(await q.locator('#lv-talk').innerText(), /這段路有點難呢/);
    await q.click('[data-talk=next]');
    assert.match(await q.locator('#lv-talk').innerText(), /我給你一個防護罩/);
    await q.click('[data-talk=next]');
    await q.waitForSelector('#lv-me.shielded');
    await q.waitForSelector('#lv-talk [data-talk=done]', { timeout: 6000 });
    assert.match(await q.locator('#lv-talk').innerText(), /得到 ⭐5 能量星星/);
    await noHScroll('熔岩跳跳路');
    await q.click('[data-talk=done]');
    await q.waitForSelector('#mg', { state: 'detached' });
    const after = await info();
    assert.deepEqual([after.status, after.mstars, after.stars - before.stars, after.lava.outcome], ['done', 5, 5, 'hardRescue'], '困難版救援：保留簡易版的 5 星、只結算一次');
    assert.equal(after.bag, before.bag, '洛洛的防護罩不動背包');
    assert.equal(await q.locator('.mg-resume').count(), 0, '兩關只用掉今天這一次小遊戲');
    // 第 3 關「熔岩王者路」（2026-11-24）：困難版正常過關後可選；8 排、沒有中途安全區、平台會下沉、蒸氣一格一個；重新整理回到選擇
    const kid3 = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小王者' }); const it = s.addItem({ kind: 'bonus', name: '大3', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).lavaDemo = '2026-11-01';
      s.data.adventure.minigames.push({ id: 'lv-king', childId: a.id, date: s.today(), tile: 7, status: 'pending', caught: 0, stars: 0, ts: 2, game: 'lava', lava: { easy: 'clear', hard: 'clear' } }); s.save(); return a.id; });
    await q.goto(url + '#map-' + kid3); await q.waitForSelector('.mg-resume'); await q.click('.mg-resume');
    await q.waitForSelector('#lv-talk [data-talk=next]');
    assert.match(await q.locator('#lv-talk').innerText(), /困難版也難不倒你/);
    await q.click('[data-talk=next]');
    assert.match(await q.locator('#lv-talk').innerText(), /熔岩王者路[\s\S]*領取 7 星[\s\S]*挑戰熔岩王者路/);
    await q.click('[data-talk=king]');
    await q.waitForSelector('#lv-level:text("熔岩王者路")');
    lay = await q.evaluate(() => window.__cgpLava.layout());
    assert.deepEqual(lay.map((r) => r.t), ['goal', 'steam', 'plat', 'plat', 'rock', 'rock', 'rock', 'start'], '王者路沒有中途安全區');
    assert.equal(await q.locator('#lv-hearts').innerText(), '❤️❤️❤️❤️❤️', '王者路 5 次機會（2026-11-30 家長）');
    assert.equal(await q.locator('.lv-vent.one').count(), 6, '蒸氣孔一格一個');
    assert.ok(lay[2].sink.length === 3, '第 3 排平台會下沉');
    await q.evaluate(() => { window.__cgpLava.setTime(4.6); });   // 第 0 塊平台此時沉下去
    await q.waitForTimeout(150);
    assert.equal(await q.locator('i.lv-plat[data-sink="down"]').count(), 1, '同一排一次只沉一塊');
    await q.click('[data-lv=quit]');
    await q.waitForSelector('#mg', { state: 'detached' });
    assert.deepEqual(await q.evaluate(() => { const m = window.__cgpStore.data.adventure.minigames.find((x) => x.id === 'lv-king'); return [m.status, m.lava.hard]; }), ['pending', 'clear'], '中途離開：保留到困難版的成績');
    // 家長試玩網址
    await q.goto(url + '#lava-test'); await q.waitForSelector('#mg.lv-mg');
    assert.match(await q.locator('#mg').innerText(), /試玩模式/);
    // 洛洛示範（2026-11-23）：沒看過會先示範，可以跳過；示範時角色是洛洛、不算失敗
    await q.evaluate(() => { window.__cgpLavaSpeed = 1; });
    await q.click('[data-talk=next]'); await q.click('[data-talk=next]');
    assert.match(await q.locator('#lv-talk').innerText(), /先看我示範一次/);
    await q.click('[data-talk=demo]');
    await q.waitForSelector('#lv-skip:not([hidden])');
    assert.match(await q.locator('#lv-me img').getAttribute('src'), /lolo\.webp$/);
    await q.click('#lv-skip');
    await q.waitForSelector('#lv-talk [data-talk=next]');
    assert.match(await q.locator('#lv-talk').innerText(), /等落石過去再跳/);
    await q.click('[data-talk=next]'); await q.click('[data-talk=go]');
    assert.match(await q.locator('#lv-me img').getAttribute('src'), /characters\/v2\/roundear\.webp$/, '試玩用預設冒險夥伴');
    assert.equal(await q.locator('#lv-hearts').innerText(), '❤️❤️❤️', '示範不算失敗');
    await q.click('[data-lv=quit]');
    await q.waitForFunction(() => location.hash === '#home');
    await c.close();
  }
  console.log('✔ 熔岩跳跳路：簡易版 6×6、困難版 6×8；撞落石／掉岩漿扣機會並回安全區；簡易版過關先存成績（重新整理保留）；困難版救援 5 星、只結算一次、不動背包；#lava-test 試玩');

  // ---------- 木島劇情「森林派對」（用測試假地圖：複製金島格子當木島）：小精靈導遊、第 8 格找松果、第 40 格採花摘莓果、第 65 格邀請卡、第 92 格布置派對 ----------
  {
    const cw = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true });
    const q = await cw.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => {
      const G = window.CGPGame, g = G.buildGold(), s = window.__cgpStore;
      G.registerBoard('wood', { name: '木島', goalName: '精靈巨樹', totalTiles: 100, world: g.world, regions: g.regions,
        tiles: g.tiles.map((t) => Object.assign({}, t, { id: t.id.replace('gold', 'wood'), regionId: t.regionId.replace('gold', 'wood') })) });
      const a = s.addChild({ name: '小樂' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      const p = s.getPlayer(a.id); p.island = 'wood'; p.tileId = 'wood-01-006'; p.bag.d6 = 8; s.save(); return a.id; });
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);   // 用 hash 換頁，保留假地圖
    await q.waitForSelector('.story-guide.wood-elf[data-story=pinecone] .story-bang');
    assert.match(await q.locator('.plaque h1').innerText(), /木島/);
    assert.equal(await q.locator('.wood-elf').count(), 1, '2026-12-22 家長：小精靈全島只有一隻，站在下一個任務（第 8 格）');
    assert.equal(await q.locator('.gold-tech').count(), 0, '木島沒有金島技師');
    await q.click('.story-guide[data-story=pinecone]', { force: true });
    await q.waitForSelector('#tech-bubble');
    assert.match(await q.locator('#tech-bubble').innerText(), /第 8 格/);
    const stars0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    // 擲 2 → 第 8 格：落葉找松果（劇情版：25 堆、看 3 秒、找齊 5 顆，翻錯不會失敗）
    await q.evaluate(() => { window.__cgpStore.random = () => 1.5 / 6; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#mg.leaf-mg [data-leaf=start]', { timeout: 15000 });
    assert.match(await q.locator('#mg-tip').innerText(), /找回松果/);
    assert.equal(await q.locator('#leaf-msg').isVisible(), false, '開始前提示框是空的，不顯示白色小圓點');
    assert.equal(await q.locator('#mg-tip [data-mg=later]').count(), 0, '劇情版不能稍後再玩');
    await q.click('[data-leaf=start]');
    assert.equal(await q.locator('.leaf-pile').count(), 25);
    assert.equal(await q.locator('.leaf-pile[data-pine]').count(), 5);
    assert.equal(await q.locator('.leaf-pile[data-squirrel]').count(), 2, '2 隻松鼠干擾物');
    assert.equal(await q.locator('.leaf-grid.peek').count(), 1, '先亮出松果位置');
    assert.ok(await q.evaluate(() => [...document.querySelectorAll('.leaf-pile')].every((p) => getComputedStyle(p.querySelector('.leaf-under')).opacity === '1')), '先看時 25 堆全部掀開（松果、松鼠、泥土都看得到）');
    assert.match(await q.locator('#leaf-msg').innerText(), /記住松果的位置/);
    await q.waitForSelector('.leaf-grid:not(.peek)', { timeout: 6000 });
    for (let k = 0; k < 4; k++) await q.locator('.leaf-pile:not([data-pine]):not([data-squirrel])').nth(k).click();   // 翻錯 4 次也不會失敗
    assert.equal(await q.locator('.leaf-pile.empty').count(), 4);
    await q.locator('.leaf-pile[data-squirrel]').first().click();   // 翻到松鼠：提示、劇情版不會失敗
    assert.match(await q.locator('#leaf-msg').innerText(), /松鼠在吃松果/);
    assert.equal(await q.locator('.leaf-pile.caught').count(), 1);
    for (const o of await q.$$('.leaf-pile[data-pine]')) await o.click();
    await q.waitForFunction(() => /松果都找回來了[\s\S]*⭐3/.test((document.getElementById('tech-bubble') || {}).textContent || ''), null, { timeout: 8000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    assert.ok(await q.evaluate(([cid, s0]) => window.__cgpStore.getStarBalance(cid) >= s0 + 3 && !!window.__cgpStore.getPlayer(cid).story.pinecone, [id, stars0]), '完成松果任務 ⭐3');
    assert.equal(await q.locator('.story-guide[data-story=pinecone]').count(), 0, '完成後小精靈離開');
    // 2026-12-19 第 20 格：森林小精靈帶路，走到就停（擲 6 也停）→ 叫孩子名字 → 啄木鳥幫樹抓蟲任務版 2 關 → ⭐3
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 16); s.random = () => 5.5 / 6; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForSelector('.story-guide.wood-elf[data-story=woodpecker] img');
    await q.evaluate(() => { window.__cgpWpFast = 2.5; window.__cgpWpFake = 0;
      window.__bub = []; new MutationObserver(() => { const b = document.getElementById('tech-bubble'); if (b && window.__bub[window.__bub.length - 1] !== b.textContent) window.__bub.push(b.textContent); })
        .observe(document.body, { childList: true, subtree: true, characterData: true }); });
    const wpS0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('.dice-btn.d6');
    await q.waitForSelector('[data-testid=wp-start]', { timeout: 20000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, id), 20, '擲 6 也停在第 20 格');
    assert.match(await q.evaluate(() => window.__bub.join('｜')), /小樂，你看！蟲在咬大樹/);
    assert.match(await q.textContent('.rg-card'), /要過 2 關/);
    await q.click('[data-testid=wp-start]');
    let wpNext20 = 0;
    for (let k = 0; k < 1500 && !(await q.$('[data-testid=wp-end]:visible')); k++) {
      if (await q.$('[data-testid=wp-next]:visible')) { wpNext20++; await q.click('[data-testid=wp-next]'); continue; }
      const b = (await q.evaluate(() => window.CGPWood.peek())).find((x) => x.bug);
      if (b) await q.click(`#woodpecker [data-hole="${b.hole}"] .wp-pop`, { force: true, timeout: 1500 }).catch(() => {});
      else await q.waitForTimeout(60);
    }
    assert.equal(wpNext20, 1, '任務版 2 關');
    await q.click('[data-testid=wp-end]');
    await q.waitForFunction(() => /大樹的蟲都抓光了[^｜]*⭐3/.test(window.__bub.join('｜')), null, { timeout: 10000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    assert.ok(await q.evaluate(([cid, s0]) => window.__cgpStore.getStarBalance(cid) >= s0 + 3 && !!window.__cgpStore.getPlayer(cid).story.woodpecker, [id, wpS0]), '完成啄木鳥任務 ⭐3');
    assert.equal(await q.locator('.story-guide[data-story=woodpecker]').count(), 0, '完成後小精靈離開');
    // 第 40 格：採花摘莓果（視窗：點 5 朵花＋5 顆莓果，飛進籃子）
    const SD = process.env.SHOT_DIR;
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 38); s.random = () => 1.5 / 6; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForSelector('.story-guide.wood-elf[data-story=flowers] img');
    await q.click('.dice-btn.d6');
    await q.waitForSelector('.party-panel .meadow-item', { timeout: 15000 });
    assert.match(await q.locator('#story-panel').innerText(), /採花摘莓果[\s\S]*🌸 0 \/ 5[\s\S]*🍓 0 \/ 5/);
    assert.equal(await q.locator('.meadow-flower').count(), 5); assert.equal(await q.locator('.meadow-berries').count(), 5);
    if (SD) await q.locator('#story-panel').screenshot({ path: path.join(SD, 'party-40.png') });
    for (const it of await q.$$('.meadow-item')) await it.click({ force: true });
    await q.waitForSelector('#scene-ok', { timeout: 5000 });
    assert.match(await q.locator('#story-panel').innerText(), /籃子裝滿了/);
    await q.click('#scene-ok');
    await q.waitForFunction(() => /好漂亮的花和莓果/.test((document.getElementById('tech-bubble') || {}).textContent || ''), null, { timeout: 8000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    assert.ok(await q.evaluate((cid) => !!window.__cgpStore.getPlayer(cid).story.flowers, id));
    // 2026-12-19 第 50 格：森林小精靈指揮合唱團，走到就停（擲 6 也停）→ 叫孩子名字 → 森林合唱團任務版 2 關 → ⭐3
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 46); s.random = () => 5.5 / 6; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForSelector('.story-guide.wood-elf[data-story=chorus] img');
    await q.evaluate(() => { window.__cgpChFast = 4;
      window.__bub = []; new MutationObserver(() => { const b = document.getElementById('tech-bubble'); if (b && window.__bub[window.__bub.length - 1] !== b.textContent) window.__bub.push(b.textContent); })
        .observe(document.body, { childList: true, subtree: true, characterData: true }); });
    const chS0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('.dice-btn.d6');
    await q.waitForSelector('[data-testid=ch-start]', { timeout: 20000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, id), 50, '擲 6 也停在第 50 格');
    assert.match(await q.evaluate(() => window.__bub.join('｜')), /小樂，森林合唱團要在派對上表演/);
    await q.click('[data-testid=ch-start]');
    const ch50 = await chAuto(q);
    assert.match(ch50.card, /排練成功/);
    await q.click('[data-testid=ch-end]');
    await q.waitForFunction(() => /排練成功！合唱團答應來森林派對表演[^｜]*⭐3/.test(window.__bub.join('｜')), null, { timeout: 10000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    assert.ok(await q.evaluate(([cid, s0]) => window.__cgpStore.getStarBalance(cid) >= s0 + 3 && !!window.__cgpStore.getPlayer(cid).story.chorus, [id, chS0]), '完成合唱團任務 ⭐3');
    assert.equal(await q.locator('.story-guide[data-story=chorus]').count(), 0, '完成後小精靈離開');
    // 2026-12-19 第 59 格：森林小精靈帶路蓋樹屋，走到就停（擲 6 也停）→ 叫孩子名字 → 疊木頭蓋樹屋任務版 1 關 → ⭐3 → 地圖上多一間新樹屋
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 55); s.random = () => 5.5 / 6; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForSelector('.story-guide.wood-elf[data-story=treehouse] img');
    assert.equal(await q.locator('[data-testid=wood-treehouse]').count(), 0);
    await q.evaluate(() => { window.__cgpThFast = 2;
      window.__bub = []; new MutationObserver(() => { const b = document.getElementById('tech-bubble'); if (b && window.__bub[window.__bub.length - 1] !== b.textContent) window.__bub.push(b.textContent); })
        .observe(document.body, { childList: true, subtree: true, characterData: true }); });
    const thS0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('.dice-btn.d6');
    await q.waitForSelector('[data-testid=th-start]', { timeout: 25000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).pos, id), 59, '擲 6 也停在第 59 格');
    assert.match(await q.evaluate(() => window.__bub.join('｜')), /小樂，小紅松鼠想住在樹屋村/);
    await q.click('[data-testid=th-start]');
    await thBuild(q, TH_HOUSE);
    await q.waitForSelector('[data-testid=th-end]', { timeout: 10000 });
    await q.click('[data-testid=th-end]');
    await q.waitForFunction(() => /樹屋蓋好了！小紅松鼠搬進新家[^｜]*⭐3/.test(window.__bub.join('｜')), null, { timeout: 10000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    assert.ok(await q.evaluate(([cid, s0]) => window.__cgpStore.getStarBalance(cid) >= s0 + 3 && !!window.__cgpStore.getPlayer(cid).story.treehouse, [id, thS0]), '完成樹屋任務 ⭐3');
    assert.equal(await q.locator('.story-guide[data-story=treehouse]').count(), 0, '完成後小精靈離開');
    assert.equal(await q.locator('[data-testid=wood-treehouse] img[src*="th_map.webp"]').count(), 1, '地圖空草地上多一間新樹屋');
    // 第 65 格：做邀請卡（拖曳花瓣、樹葉到卡片上，6 個以上）→ 送給兔子、刺蝟、貓頭鷹
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 63); s.random = () => 1.5 / 6; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForSelector('.story-guide[data-story=invite]');
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#invite-area', { timeout: 15000 });
    assert.ok(await q.locator('#invite-done').isDisabled(), '還沒貼滿 6 個不能完成');
    const area = await q.locator('#invite-area').boundingBox();
    for (let k = 0; k < 4; k++) {   // 拖曳 4 個貼紙到卡片上
      const src = await q.locator(k % 2 ? '.sticker-src[data-sticker=leaf]' : '.sticker-src[data-sticker=petal]').boundingBox();
      await q.mouse.move(src.x + src.width / 2, src.y + src.height / 2); await q.mouse.down();
      await q.mouse.move(area.x + area.width * (0.25 + k * 0.15), area.y + area.height * 0.5, { steps: 6 }); await q.mouse.up();
    }
    // 拖到卡片外面：不會貼上
    const src0 = await q.locator('.sticker-src[data-sticker=petal]').boundingBox();
    await q.mouse.move(src0.x + 20, src0.y + 20); await q.mouse.down(); await q.mouse.move(src0.x + 20, src0.y - 5, { steps: 4 }); await q.mouse.move(5, 5, { steps: 4 }); await q.mouse.up();
    assert.equal(await q.locator('.card-sticker').count(), 4, '拖到卡片外面不算');
    await q.click('.sticker-src[data-sticker=petal]'); await q.click('.sticker-src[data-sticker=leaf]');   // 點一下也會貼上
    assert.equal(await q.locator('.card-sticker').count(), 6);
    // 在白色內框畫圖：預設粉紅；換粉藍再畫一筆；上一步收回最後一筆；橡皮擦
    const inked = () => q.evaluate(() => { const c = document.getElementById('invite-draw'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
    const stroke = async (y0, y1) => { const b = await q.locator('#invite-draw').boundingBox(); await q.mouse.move(b.x + b.width * 0.2, b.y + b.height * y0); await q.mouse.down(); await q.mouse.move(b.x + b.width * 0.8, b.y + b.height * y1, { steps: 8 }); await q.mouse.up(); };
    assert.equal(await q.locator('.pen-color').count(), 6, '5 種粉彩顏色＋橡皮擦');
    await stroke(0.2, 0.25);
    const ink1 = await inked(); assert.ok(ink1 > 50, '畫得出線條');
    await q.click('.pen-color[data-color="#9fd3f5"]');
    await stroke(0.8, 0.85);
    const ink2 = await inked(); assert.ok(ink2 > ink1);
    await q.click('#invite-undo'); assert.ok(Math.abs(await inked() - ink1) < ink1 * 0.1, '上一步收回最後一筆');
    await q.click('.pen-eraser'); await stroke(0.22, 0.23);
    assert.ok(await inked() < ink1, '橡皮擦擦掉線條'); assert.equal(await q.locator('.card-sticker').count(), 6, '橡皮擦不影響貼紙');
    await q.click('#invite-undo'); assert.ok(Math.abs(await inked() - ink1) < ink1 * 0.1, '橡皮擦也能上一步');
    await q.click('.pen-color[data-color="#c9adf0"]'); await stroke(0.6, 0.5);
    // 最多 20 張貼紙
    for (let k = 0; k < 16; k++) await q.click('.sticker-src[data-sticker=' + (k % 2 ? 'leaf' : 'petal') + ']');
    assert.equal(await q.locator('.card-sticker').count(), 20);
    assert.equal(await q.locator('#invite-count').innerText(), '20 / 20');
    // 全部清除後還能用上一步復原
    await q.click('#invite-clear');
    assert.equal(await q.locator('.card-sticker').count(), 0); assert.equal(await inked(), 0);
    assert.ok(await q.locator('#invite-done').isDisabled());
    await q.click('#invite-undo');
    assert.equal(await q.locator('.card-sticker').count(), 20); assert.ok(await inked() > ink1);
    if (SD) await q.locator('#story-panel').screenshot({ path: path.join(SD, 'party-65-card.png') });
    await q.click('#invite-done');
    await q.waitForSelector('.invite-friend');
    // 做好後可以下載整張卡片（PNG）
    await q.evaluate(() => { window.__cgpNoShare = true; });
    await q.waitForTimeout(300);
    const [dl] = await Promise.all([q.waitForEvent('download'), q.click('#invite-save')]);
    assert.equal(dl.suggestedFilename(), 'forest-party-card.png');
    const dlPath = await dl.path();
    const png = fs.readFileSync(dlPath);
    assert.equal(png.slice(1, 4).toString(), 'PNG');
    if (SD) fs.copyFileSync(dlPath, path.join(SD, 'party-65-download.png'));
    for (const f of await q.$$('.invite-friend')) await f.click({ force: true });   // 動物有浮動動畫
    if (SD) await q.locator('#story-panel').screenshot({ path: path.join(SD, 'party-65-send.png') });
    await q.waitForSelector('#scene-ok', { timeout: 5000 });
    await q.click('#scene-ok');
    await q.waitForFunction(() => /大家都收到邀請卡了/.test((document.getElementById('tech-bubble') || {}).textContent || ''), null, { timeout: 8000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    // 第 92 格：布置森林派對（選裝飾再點 10 個空位）→ 換成派對完成的畫面 → 四個都完成解鎖「木島小英雄」
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 90); s.random = () => 1.5 / 6; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForSelector('.story-guide[data-story=party]');
    await q.click('.dice-btn.d6');
    await q.waitForSelector('.party-art.party-free', { timeout: 15000 });
    assert.equal(await q.locator('#party-shade').count(), 1, '有遮罩擋住後面的地圖');
    const camBefore = await q.evaluate(() => document.querySelector('.map-world, #map-world, .board') ? document.querySelector('.map-world, #map-world, .board').getAttribute('style') : '');
    const artBox = await q.locator('#party-art').boundingBox();
    const spots = [[0.3, 0.2], [0.45, 0.3], [0.15, 0.25], [0.3, 0.62], [0.4, 0.6], [0.75, 0.62], [0.82, 0.66], [0.1, 0.8], [0.55, 0.85], [0.7, 0.2]];   // 樹上、長桌、舞台、草地
    const decos = ['vase', 'pinecone', 'juice', 'basket', 'balloons'];
    for (let k = 0; k < 10; k++) {
      await q.click('.deco-src[data-deco=' + decos[k % 5] + ']');
      await q.mouse.click(artBox.x + artBox.width * spots[k][0], artBox.y + artBox.height * spots[k][1]);
      assert.equal(await q.locator('.party-deco').count(), k + 1, '點哪裡就放哪裡（含樹上）');
      if (k === 0) { await q.mouse.move(8, 400); await q.mouse.down(); await q.mouse.move(8, 300, { steps: 4 }); await q.mouse.up();   // 在視窗外面拖：地圖不會動
        assert.equal(await q.evaluate(() => document.querySelector('.map-world, #map-world, .board') ? document.querySelector('.map-world, #map-world, .board').getAttribute('style') : ''), camBefore, '遮罩外拖曳不會動到地圖'); }
      if (k === 6 && SD) await q.locator('#story-panel').screenshot({ path: path.join(SD, 'party-92.png') });
    }
    assert.equal(await q.locator('.party-deco').count(), 10);
    assert.ok(await q.locator('#party-ok').isEnabled(), '放滿 10 個才能按布置好了');
    // 拖著移動：把樹上的第一個拖到草地
    const d0 = q.locator('.party-deco').first(); const before = await d0.getAttribute('style'); const b0 = await d0.boundingBox();
    await q.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2); await q.mouse.down(); await q.mouse.move(artBox.x + artBox.width * 0.5, artBox.y + artBox.height * 0.75, { steps: 5 }); await q.mouse.up();
    assert.equal(await q.locator('.party-deco').count(), 10, '移動不會多放');
    assert.match(await q.locator('.party-deco').last().getAttribute('style'), /left: 50(\.\d)?%; top: 75(\.\d)?%/, '裝飾跟著手指移到新位置');
    assert.notEqual(await q.locator('.party-deco').last().getAttribute('style'), before);
    // 收回一個 → 不能完成 → 再放一個
    await q.click('#party-undo');
    assert.equal(await q.locator('.party-deco').count(), 9); assert.ok(await q.locator('#party-ok').isDisabled());
    await q.mouse.click(artBox.x + artBox.width * 0.6, artBox.y + artBox.height * 0.4);
    if (SD) await q.locator('#story-panel').screenshot({ path: path.join(SD, 'party-92-full.png') });
    await q.click('#party-ok');
    await q.waitForSelector('.party-art.party-done', { timeout: 5000 });
    assert.match(await q.locator('#party-bg').getAttribute('src'), /party_done/);
    assert.equal(await q.locator('.party-deco').count(), 0);
    assert.match(await q.locator('#story-panel').innerText(), /森林派對開始囉[\s\S]*謝謝大家/);
    if (SD) { await q.waitForTimeout(500); await q.locator('#story-panel').screenshot({ path: path.join(SD, 'party-92-done.png') }); }
    await q.click('#scene-ok');
    await q.waitForFunction(() => /謝謝你幫忙準備森林派對/.test((document.getElementById('tech-bubble') || {}).textContent || ''), null, { timeout: 8000 });
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    assert.ok(await q.evaluate((cid) => window.__cgpStore.getAchievements(cid).find((a) => a.id === 'woodHero').done, id), '解鎖木島小英雄');
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    assert.equal(await q.locator('.story-guide:not(.gear-house)').count(), 0, '全部完成後沒有導遊');
    // 木島小遊戲格：落葉找松果計分版（3 回合 4／5／6 顆；每回合翻錯 3 次進下一回合；每 2 顆換 1 星）
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 4); s.random = () => 2.5 / 6; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.evaluate(() => { window.__cgpWoodGame = 'leaf'; });   // 2026-12-19 完成第 20、50 格後木島小遊戲三種平分：這段固定測落葉找松果
    await q.click('.dice-btn.d6');                     // 擲 3 → 第 7 格小遊戲
    await q.waitForSelector('#mg.leaf-mg [data-leaf=start]', { timeout: 15000 });
    assert.match(await q.locator('#mg-tip').innerText(), /落葉找松果[\s\S]*3 回合/);
    const starsMg = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('[data-leaf=start]');
    const roundPlay = async (no, pine, wrongOnly) => {
      await q.waitForFunction((n) => (document.getElementById('leaf-round') || {}).textContent === '第 ' + n + ' / 3 回合' && !!document.querySelector('.leaf-grid:not(.peek)'), no, { timeout: 8000 });
      assert.equal(await q.locator('.leaf-pile[data-pine]').count(), pine);
      assert.equal(await q.locator('.leaf-pile[data-squirrel]').count(), 2);
      if (wrongOnly) {   // 翻到松鼠 1 次＋空地 2 次 = 翻錯 3 次
        await q.locator('.leaf-pile[data-squirrel]').first().click();
        assert.equal(await q.locator('.leaf-heart.off').count(), 1, '翻到松鼠算翻錯 1 次');
        for (let k = 0; k < 2; k++) await q.locator('.leaf-pile:not([data-pine]):not([data-squirrel]):not(.open)').first().click();
      }
      else for (const o of await q.$$('.leaf-pile[data-pine]')) await o.click();
    };
    await roundPlay(1, 4, true);                      // 第 1 回合翻錯 3 次：0 顆，沒找到的松果亮出來
    assert.equal(await q.locator('.leaf-pile.missed').count(), 4);
    assert.match(await q.locator('#leaf-msg').innerText(), /翻錯 3 次/);
    await roundPlay(2, 5, false);
    await roundPlay(3, 6, false);
    // 結算比照抓住星星：第 1 個視窗排出松果 → 換成能量星星 → 第 2 個視窗每 2 顆換 1 星
    await q.waitForSelector('.leaf-step1 [data-mg=merge]', { timeout: 8000 });
    assert.match(await q.locator('.leaf-step1').innerText(), /找到 11 \/ 15 顆松果[\s\S]*換成能量星星/);
    assert.equal(await q.locator('.leaf-step1 .leaf-pine').count(), 11, '一顆顆排出找到的松果');
    await q.click('.leaf-step1 [data-mg=merge]');
    await q.waitForSelector('.leaf-result [data-mg=claim]', { timeout: 8000 });
    assert.match(await q.locator('.leaf-result').innerText(), /換成能量星星[\s\S]*每 2 顆松果換 1 顆能量星星[\s\S]*\+6 能量星星/);
    assert.equal(await q.locator('.leaf-result .mg-group').count(), 6, '11 顆松果每 2 顆一組（2026-11-25）');
    await q.click('[data-mg=claim]');
    await q.waitForFunction(() => !document.getElementById('mg'));
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), starsMg + 6, '11 顆松果 → 6 星');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.data.adventure.minigames.filter((m) => m.childId === cid && m.game === 'leaf' && m.status === 'done').pop().squirrels, id), 1, '這局翻到 1 隻松鼠（成就「怎麼都是松鼠」用）');
    // 家長試玩 #leaf-test：不給星星、不算次數
    const snapLeaf = await q.evaluate(() => localStorage.getItem('cgp-data'));
    await q.goto(url + '#leaf-test'); await q.reload();
    await q.waitForSelector('#mg.leaf-mg [data-leaf=start]');
    assert.match(await q.locator('#mg-tip').innerText(), /試玩模式/);
    await q.click('[data-mg=later]');
    await q.waitForFunction(() => !document.getElementById('mg') && location.hash === '#home');
    assert.equal(await q.evaluate(() => localStorage.getItem('cgp-data')), snapLeaf, '試玩不動存檔');
    console.log('✔ 木島小遊戲：落葉找松果 3 回合、翻錯 3 次進下一回合、11 顆換 6 星、家長試玩 #leaf-test');
    // 2026-12-19 木島小遊戲：完成第 20 格後小遊戲格可能是啄木鳥幫樹抓蟲；先選一般／王者，等一下再玩會留著；王者限時算抓幾隻
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames = s.data.adventure.minigames.filter((m) => m.childId !== cid);
      s.data.adventure.minigames.push({ id: 'mgwp', childId: cid, date: s.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'woodpecker' }); s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('[data-action=play-minigame]');
    await q.evaluate(() => { window.__cgpWpFast = 2.5; window.__cgpQuickSec = 6; window.__cgpWpFake = 0; });
    const wpMg0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('[data-action=play-minigame]');
    await q.waitForSelector('[data-testid=wood-choose]');
    assert.match(await q.textContent('[data-testid=wood-choose]'), /啄木鳥幫樹抓蟲[\s\S]*一般挑戰版[\s\S]*王者挑戰版[\s\S]*1 分鐘[\s\S]*30 隻以上有神祕寶箱[\s\S]*兩種都算今天的 1 次小遊戲/);
    await q.click('[data-testid=wood-mode-later]');
    await q.waitForFunction(() => /啄木鳥幫樹抓蟲留著/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    await q.click('[data-action=play-minigame]');
    await q.click('[data-testid=wood-mode-king]');
    await q.click('[data-testid=wp-start]');
    let wpKingGot = 0;
    for (let k = 0; k < 600 && !(await q.$('[data-testid=wp-end]:visible')); k++) {
      const b = (await q.evaluate(() => window.CGPWood.peek())).find((x) => x.bug);
      if (b) { await q.click(`#woodpecker [data-hole="${b.hole}"] .wp-pop`, { force: true, timeout: 1500 }).catch(() => {}); }
      else await q.waitForTimeout(60);
    }
    wpKingGot = +(await q.textContent('.rg-card b'));
    await q.click('[data-testid=wp-end]');
    const wpKingStars = await q.evaluate((n) => window.CGPGame.woodKingStars(n), wpKingGot);
    await q.waitForFunction(([n, st]) => document.getElementById('toast').textContent.includes('啄木鳥幫樹抓蟲（王者）：抓到 ' + n + ' 隻蟲，得到 ⭐' + st), [wpKingGot, wpKingStars], { timeout: 8000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), wpMg0 + wpKingStars);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid), id), null, '今天的小遊戲用掉了');
    console.log('✔ 木島小遊戲：啄木鳥幫樹抓蟲（選一般／王者、等一下再玩留著、王者限時照抓到幾隻給星）');
    // 森林合唱團小遊戲：王者點錯 3 次結束，照最長記住幾個音給星
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames = s.data.adventure.minigames.filter((m) => m.childId !== cid);
      s.data.adventure.minigames.push({ id: 'mgch', childId: cid, date: s.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'chorus' }); s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('[data-action=play-minigame]');
    await q.evaluate(() => { window.__cgpChFast = 4; });
    const chMg0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('[data-action=play-minigame]');
    await q.waitForSelector('[data-testid=wood-choose]');
    assert.match(await q.textContent('[data-testid=wood-choose]'), /森林合唱團[\s\S]*一般挑戰版[\s\S]*點錯 3 次結束[\s\S]*記住 8 個音以上有神祕寶箱/);
    await q.click('[data-testid=wood-mode-king]');
    await q.click('[data-testid=ch-start]');
    await chAuto(q, { kingWrong: 4 });
    await q.click('[data-testid=ch-end]');
    await q.waitForFunction(() => document.getElementById('toast').textContent.includes('森林合唱團（王者）：最長記住 3 個音，得到 ⭐1'), null, { timeout: 8000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), chMg0 + 1);
    console.log('✔ 木島小遊戲：森林合唱團（王者點錯 3 次結束、照最長記住幾個音給星）');
    // 疊木頭蓋樹屋小遊戲：王者照最難的設計圖蓋，時間到照相似度給星（雙子樹屋，只放對中間那塊短木頭：1／16＝6%）
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames = s.data.adventure.minigames.filter((m) => m.childId !== cid);
      s.data.adventure.minigames.push({ id: 'mgth', childId: cid, date: s.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'treehouse' }); s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('[data-action=play-minigame]');
    await q.evaluate(() => { window.__cgpThFast = 2; window.__cgpQuickSec = 8; window.__cgpThPick = 0; });
    const thMg0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('[data-action=play-minigame]');
    await q.waitForSelector('[data-testid=wood-choose]');
    assert.match(await q.textContent('[data-testid=wood-choose]'), /疊木頭蓋樹屋[\s\S]*一般挑戰版[\s\S]*2 分鐘[\s\S]*90% 以上像有神祕寶箱/);
    await q.click('[data-testid=wood-mode-king]');
    await q.click('[data-testid=th-start]', { timeout: 15000 });
    await thBuild(q, [['block', 450, 0]]);
    await q.waitForSelector('[data-testid=th-end]', { timeout: 15000 });
    await q.click('[data-testid=th-end]');
    await q.waitForFunction(() => document.getElementById('toast').textContent.includes('疊木頭蓋樹屋（王者）'), null, { timeout: 8000 });
    assert.match(await q.textContent('#toast'), /疊木頭蓋樹屋（王者）：和設計圖有 6% 像，得到 ⭐1/);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), thMg0 + 1);
    console.log('✔ 木島小遊戲：疊木頭蓋樹屋（王者時間到照相似度給星）');
    // 木島機會卡「前進 2 格」：藤蔓垂下來，按「抓住！」才前進（效果同金島礦車）
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.getPlayer(cid).bag.d6 = 2; s.setPlayerTile(cid, 1); s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.evaluate(() => { const seq = [1.5 / 6, 0]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#cart-panel', { timeout: 10000 });
    assert.match(await q.locator('#cart-panel').innerText(), /藤蔓垂下來了[\s\S]*額外前進 2 格[\s\S]*抓住/);
    assert.equal(await q.locator('#pawn').getAttribute('data-pos'), '3', '按抓住前還在機會格');
    await q.click('#cart-btn');
    await q.waitForFunction(() => document.getElementById('pawn').dataset.pos === '5', null, { timeout: 8000 });
    console.log('✔ 木島機會卡：藤蔓「抓住！」才前進 2 格');
    console.log('✔ 木島劇情森林派對（假地圖）：小精靈導遊、第 8 格找松果、第 20 格走到就停啄木鳥抓蟲 2 關、第 40 格採花摘莓果、第 50 格走到就停森林合唱團 2 關、第 59 格走到就停疊木頭蓋樹屋（地圖多一間新樹屋）、第 65 格拖曳貼紙做邀請卡並送給 3 隻動物、第 92 格布置派對、各 ⭐3、木島小英雄');
    await cw.close();
  }

  // ---------- 擲骰後只拿到獎勵：也用一般冒險事件視窗（2026-11-09），獎勵依實際結果、按鈕不重複發放 ----------
  {
    const cr = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await cr.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小樂' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      const p = s.getPlayer(a.id); p.bag.d6 = 3; s.setPlayerTile(a.id, 3); s.save(); return a.id; });
    await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    // 第 5 格寶箱得到 ⭐3：一張奶油黃卡，主圖是能量星星
    await q.evaluate(() => { const seq = [1.5 / 6, 0.1, 0.0]; window.__cgpStore.random = () => (seq.length ? seq.shift() : 0); });
    const s0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#confirm [data-testid=event]', { timeout: 15000 });
    assert.match(await q.locator('#confirm .ev').innerText(), /^冒險新發現！\n+擲出 2・停在第 5 格[\s\S]*能量星星 ×3\n已存入能量星星[\s\S]*繼續冒險！$/);
    assert.equal(await q.locator('#confirm .ev-card.ev-reward').count(), 1);
    assert.match(await q.locator('#confirm .ev-art img').getAttribute('src'), /star\.webp/);
    const s1 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    assert.equal(s1, s0 + 3, '顯示前就已發放');
    if (SHOT_DIR) await q.locator('#confirm .ev').screenshot({ path: path.join(SHOT_DIR, 'event-reward.png') });
    await q.click('#confirm [data-yes]');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), s1, '按「繼續冒險！」不會重複發放');
    // 好運金牌＋寶箱（2026-11-24 改版）：寶箱升級成神祕寶箱，開出溜冰鞋；卡片註明好運金牌
    await q.evaluate((cid) => { const s = window.__cgpStore; const p = s.getPlayer(cid); p.bag.luckyMedal = 1; p.medalArmed = true; s.setPlayerTile(cid, 10); s.save(); const seq = [1.5 / 6, 0.1, 0.9, 0.6]; s.random = () => (seq.length ? seq.shift() : 0); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    const sk0 = await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.skates, id);
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#confirm [data-testid=event]', { timeout: 15000 });
    assert.match(await q.locator('#confirm .ev').innerText(), /冒險新發現！[\s\S]*停在第 12 格[\s\S]*溜冰鞋 ×1[\s\S]*好運金牌：寶箱升級成神祕寶箱/);
    assert.equal(await q.locator('#confirm .ev-card.ev-reward').count(), 1);
    assert.ok(await q.evaluate(() => { const b = document.querySelector('.ev-btn').getBoundingClientRect(); return b.bottom <= innerHeight && b.top >= 0; }), '按鈕在畫面內');
    if (SHOT_DIR) await q.locator('#confirm .ev').screenshot({ path: path.join(SHOT_DIR, 'event-medal.png') });
    await q.click('#confirm [data-yes]');
    assert.equal(await q.locator('#confirm[open]').count(), 0);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.skates, id), sk0 + 1, '溜冰鞋只收 1 雙');
    console.log('✔ 擲骰只拿到獎勵：改用冒險事件視窗（每樣獎勵一張卡、好運金牌註明）、依實際結果顯示、按鈕不重複發放');
    await cr.close();
  }

  // ---------- 2026-11-29 魔法鞋改版：在地圖上點前後 3 格內發亮的格子（像傳送門）、任務格擋住往前、不占前進道具次數 ----------
  {
    const cm = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await cm.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小樂' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      const p = s.getPlayer(a.id); p.bag.magicShoes = 1; s.setPlayerTile(a.id, 3); s.random = () => 0; s.save(); return a.id; });
    await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.click('.item-btn[data-kind=magicShoes]');
    await q.waitForSelector('.map-view.picking');
    assert.match(await q.locator('.map-page').innerText(), /魔法鞋：點地圖上發亮的格子/);
    assert.deepEqual(await q.$$eval('.mtile.mt-pick', (els) => els.map((e) => +e.dataset.n).sort((x, y) => x - y)), [1, 2, 4, 5], '往後 1、2 格，往前到第 5 格任務格');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'magic-shoes-pick.png') });
    const moves0 = await q.evaluate((cid) => window.__cgpStore.getItemLimitsToday(cid).move, id);
    // 點第 1 格（往後 2 格）
    const box = await q.locator('.mtile[data-n="1"]').boundingBox();
    await q.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await q.waitForSelector('#confirm[open]');
    assert.match(await q.locator('#confirm').innerText(), /魔法鞋往後走到第 1 格/);
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 1, id, { timeout: 15000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.magicShoes, id), 0);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getItemLimitsToday(cid).move, id), moves0, '不占前進道具次數');
    console.log('✔ 魔法鞋：地圖上點前後 3 格內發亮的格子、任務格擋住往前、可以往後、不占前進道具次數');
    await cm.close();
  }

  // ---------- 金島小遊戲（木島上線前）：也會出現落葉找松果 ----------
  {
    const cg = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', goldGame: 'leaf' });
    const q = await cg.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小樂' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).bag.d6 = 1; s.setPlayerTile(a.id, 4); s.random = () => 2.5 / 6; s.save(); return a.id; });
    await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn');
    await q.click('.dice-btn.d6');                     // 擲 3 → 金島第 7 格小遊戲
    await q.waitForSelector('#mg.leaf-mg [data-leaf=start]', { timeout: 15000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPendingMinigame(cid).game, id), 'leaf');
    // 松果躲躲：背包按一下 → 確認 → 馬上開始一局落葉找松果（不占今天的 1 次）
    await q.click('#mg [data-mg=later]');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames = s.data.adventure.minigames.filter((m) => m.childId !== cid); s.getPlayer(cid).bag.pineHide = 1; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForSelector('.item-btn[data-kind=pineHide]');
    assert.match(await q.locator('.item-btn[data-kind=pineHide]').innerText(), /松果躲躲[\s\S]*×1・玩一局/);
    await q.click('.item-btn[data-kind=pineHide]');
    assert.match(await q.locator('#confirm').innerText(), /松果躲躲[\s\S]*落葉找松果[\s\S]*不占今天的 1 次小遊戲/);
    await q.click('#confirm [data-yes]');
    await q.waitForSelector('#mg.leaf-mg [data-leaf=start]');
    assert.match(await q.locator('#mg-tip').innerText(), /松果躲躲：額外一局/);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.pineHide, id), 0);
    console.log('✔ 金島小遊戲：木島上線前也會出現落葉找松果；松果躲躲馬上玩一局');
    await cg.close();
  }

  // ---------- 2026-11-24：好習慣升級（提醒 → 升級 → 典禮 → 新挑戰 → 今天我也有做到 → 回到練習） ----------
  {
    const cz = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await cz.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const ids = await q.evaluate(() => {
      const s = window.__cgpStore, C = window.CGP;
      const a = s.addChild({ name: '小安' }), b = s.addChild({ name: '小樂' });
      const brush = s.data.items.find(i => i.name === '刷牙');
      brush.createdAt = new Date(2020, 0, 1).getTime();
      const ws = C.weekStartKey(s.now());
      for (let k = 1; k <= 4; k++) for (let d = 0; d < 7; d++) {
        const day = C.addDaysKey(ws, -7 * k + d);
        s.data.records.push({ id: 'g' + k + d, childId: a.id, type: 'task', refId: brush.id, name: '刷牙', points: 5, date: day, stars: 0, ts: 1 });
      }
      s.save(); return { a: a.id, b: b.id, brush: brush.id };
    });
    await q.goto(url + '#home');
    await q.waitForSelector('[data-testid=grad-remind]');
    assert.match(await q.locator('[data-testid=grad-remind]').innerText(), /小安的「刷牙」已連續 4 週完成 100%，要讓它升級嗎？[\s\S]*升級[\s\S]*先問問孩子[\s\S]*再等等/);
    if (SHOT_DIR) await q.locator('[data-testid=grad-remind]').screenshot({ path: path.join(SHOT_DIR, 'grad-remind.png') });
    await q.click('[data-testid=grad-remind] [data-action=grad-yes]');
    await q.waitForSelector('#confirm[open] [data-testid=grad-confirm]');
    assert.match(await q.locator('[data-testid=grad-confirm]').innerText(), /不再加分[\s\S]*升級典禮[\s\S]*神祕寶箱[\s\S]*每週約少 35 分/);
    await q.fill('[data-testid=grad-confirm] input[name=note]', '你每天都記得，好厲害！');
    if (SHOT_DIR) await q.locator('[data-testid=grad-confirm]').screenshot({ path: path.join(SHOT_DIR, 'grad-confirm.png') });
    await q.fill('[data-testid=grad-confirm] input[name=pin]', '1234');   // 還沒有家長密碼：在這裡設定
    await q.click('[data-testid=grad-confirm] [data-yes]');
    await q.waitForFunction((x) => window.__cgpStore.isGraduated(x.a, x.brush), ids);
    assert.equal(await q.locator('[data-testid=grad-remind]').count(), 0);
    // 典禮：打開小孩頁播一次
    await q.goto(url + '#child-' + ids.a);
    await q.waitForSelector('[data-testid=grad-ceremony]');
    assert.match(await q.locator('[data-testid=grad-ceremony]').innerText(), /升級典禮[\s\S]*好習慣升級獎狀[\s\S]*「刷牙」[\s\S]*刷牙高手[\s\S]*你每天都記得，好厲害！[\s\S]*神祕寶箱已經放進背包/);
    if (SHOT_DIR) await q.locator('[data-testid=grad-ceremony] .gc-stage').screenshot({ path: path.join(SHOT_DIR, 'grad-ceremony.png') });
    await q.click('[data-testid=grad-ceremony] [data-gc=ok]');
    await q.waitForSelector('#confirm[open] [data-testid=new-challenge]');
    assert.match(await q.locator('[data-testid=new-challenge]').innerText(), /要不要挑戰一個新任務[\s\S]*\+6/);
    await q.click('[data-testid=new-challenge] [data-nc="0"]');
    await q.waitForSelector('#confirm[open] [data-testid=new-challenge-ok]');
    await q.fill('[data-testid=new-challenge-ok] input[name=pin]', '1234');
    await q.click('[data-testid=new-challenge-ok] [data-yes]');
    await q.waitForFunction((a) => window.__cgpStore.data.items.some(i => Array.isArray(i.childIds) && i.childIds[0] === a && i.points === 6), ids.a);
    assert.equal(await q.evaluate((x) => window.__cgpStore.getPendingCeremonies(x.a).length, ids), 0, '典禮只播一次');
    // 已升級的好習慣：從任務移走；今天我也有做到不加分
    await q.waitForSelector('[data-testid=habits]');
    assert.match(await q.locator('[data-testid=habits]').innerText(), /已升級的好習慣[\s\S]*銀刃衛士[\s\S]*刷牙[\s\S]*今天我也有做到/);
    assert.equal(await q.locator('.tasks .task-name', { hasText: '刷牙' }).count(), 0, '刷牙不在任務按鈕');
    const t0 = await q.evaluate((a) => window.__cgpStore.getTotal(a), ids.a);
    await q.click('[data-testid=habits] [data-action=habit-done]');
    await q.waitForSelector('[data-testid=habits] .habit-check.on');
    assert.equal(await q.evaluate((a) => window.__cgpStore.getTotal(a), ids.a), t0, '不加點數');
    if (SHOT_DIR) await q.locator('[data-testid=habits]').screenshot({ path: path.join(SHOT_DIR, 'grad-habits.png') });
    // B 不受影響
    assert.equal(await q.evaluate((x) => window.__cgpStore.getTodayTasks(x.b).some(t => t.task.id === x.brush), ids), true);
    // 回到練習：徽章保留
    await q.click('[data-testid=habits] [data-action=grad-back]');
    await q.waitForSelector('#confirm[open] [data-testid=grad-back]');
    await q.fill('[data-testid=grad-back] input[name=pin]', '0000');
    await q.click('[data-testid=grad-back] [data-yes]');
    assert.match(await q.locator('[data-testid=grad-back] .form-error').innerText(), /不正確/);
    await q.fill('[data-testid=grad-back] input[name=pin]', '1234');
    await q.click('[data-testid=grad-back] [data-yes]');
    await q.waitForFunction((x) => !window.__cgpStore.isGraduated(x.a, x.brush), ids);
    assert.equal(await q.locator('[data-testid=habits]').count(), 0);
    assert.equal(await q.evaluate((a) => window.__cgpStore.getHabitBadges(a).length, ids.a), 1, '徽章保留');
    console.log('✔ 好習慣升級：家長提醒、升級確認（家長的話）、升級典禮、新挑戰、今天我也有做到不加分、回到練習保留徽章');
    await cz.close();
  }

  // ---------- 2026-11-09：能量星星在現實生活的用途（加分另外給星星、冒險每日上限、用星星兌換獎勵） ----------
  {
    const cz = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await cz.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小安' }); s.save(); return a.id; });
    // 1. 2026-11-09 家長決定：拿掉「記錄時另外給能量星星」，加分清單上方只剩點數篩選
    await q.goto(url + '#child-' + id);
    await q.waitForSelector('.score-btn.bonus');
    assert.equal(await q.locator('[data-testid=extra-stars], .star-chip').count(), 0, '不再有另外給星星的選擇列');
    await q.locator('.score-btn.bonus').first().click();
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), 0, '一般加分不給星星');
    // 2. 設定 → 冒險上限：要家長密碼；＋／－調整；恢復預設
    await q.goto(url + '#rules-limits');
    await passPin(q);
    await q.waitForSelector('[data-testid=limits]');
    assert.match(await q.locator('[data-testid=limits]').innerText(), /不會過度沉迷[\s\S]*每日擲骰次數[\s\S]*預設 3[\s\S]*松果躲躲/);
    await q.click('[data-action=limit-step][data-key=dice][data-d="1"]');
    await q.click('[data-action=limit-step][data-key=dice][data-d="1"]');
    assert.equal(await q.locator('[data-testid=limit-dice]').innerText(), '5');
    assert.equal(await q.evaluate(() => window.__cgpStore.getLimits().dice), 5);
    if (SHOT_DIR) await q.locator('[data-testid=limits]').screenshot({ path: path.join(SHOT_DIR, 'limits.png') });
    await q.click('[data-action=limits-reset]'); await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => window.__cgpStore.getLimits().dice === 3);
    // 3. 兌換頁：用能量星星兌換「愛的飛高高／5 顆」（新安裝預設就有）
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.ledger.push({ id: 'gift', childId: cid, date: s.today(), delta: 8, reason: '測試', ts: 1 }); s.save(); }, id);
    await q.goto(url + '#shop-' + id);
    await q.waitForSelector('[data-testid=star-rewards]');
    assert.match(await q.locator('[data-testid=star-rewards]').innerText(), /用能量星星兌換[\s\S]*能量星星：\s*8[\s\S]*愛的飛高高[\s\S]*5 顆/);
    if (SHOT_DIR) await q.locator('[data-testid=star-rewards]').screenshot({ path: path.join(SHOT_DIR, 'star-rewards.png') });
    const total0 = await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id);
    await q.click('.star-reward [data-action=redeem]');
    assert.match(await q.locator('#confirm').innerText(), /⭐5 顆能量星星兌換「愛的飛高高」/);
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((cid) => window.__cgpStore.getStarBalance(cid) === 3, id);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id), total0, '生活點數不變');
    assert.match(await q.locator('.records').last().innerText(), /愛的飛高高[\s\S]*−⭐5/);
    // 4. 2026-11-24 設定 → 點數尺度：舊家庭不跳詢問；改成自訂 20 分 → 寶物價格與預覽換算
    await q.goto(url + '#rules-scale');
    await passPin(q);
    await q.waitForSelector('[data-testid=scale]');
    assert.equal(await q.locator('#confirm[open] [data-testid=scale-ask]').count(), 0);
    await q.click('[data-testid=scale] input[value=custom]');
    await q.fill('#scale-custom', '20');
    assert.match(await q.locator('#scale-preview').innerText(), /（20 分）[\s\S]*⭐20[\s\S]*飛行翼需要 10 點/);
    if (SHOT_DIR) await q.locator('[data-testid=scale]').screenshot({ path: path.join(SHOT_DIR, 'scale-settings.png') });
    await q.click('[data-action=save-scale]');
    assert.match(await q.locator('#confirm').innerText(), /從 200 分改成 20 分/);
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => window.__cgpStore.getTypicalDay() === 20);
    assert.equal(await q.evaluate(() => window.__cgpStore.treasurePrice('wings')), 10);
    console.log('✔ 能量星星：加分清單不再有另外給星星、冒險每日上限設定（家長密碼、＋－、恢復預設）、用星星兌換愛的飛高高、點數尺度設定');
    await cz.close();
  }

  // ---------- 金島第三區：能源主塔與技師 ----------
  {
    const ct = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const q = await ct.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小樂' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.getPlayer(a.id).bag.d6 = 1; s.setPlayerTile(a.id, 76); s.getPlayer(a.id).maxReached = 76; s.save(); return a.id; });
    await q.goto(url + '#map-' + id); await q.waitForSelector('#gold-tower');
    assert.equal(await q.locator('#gold-tower.lit').count(), 0, '還沒走到第 80 格：未通電');
    // 已在齒輪工坊、塔還沒通電：技師主動求助（只一次）
    await q.waitForSelector('#tech-bubble', { timeout: 5000 });
    assert.match(await q.locator('#tech-bubble').innerText(), /能源塔沒電了[\s\S]*第 80 格/);
    assert.equal(await q.locator('.mtile[data-n="80"].mt-switch .switch-ico').count(), 1, '第 80 格標示能源開關');
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting'), null, { timeout: 10000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).towerIntro, id), true);
    await q.reload(); await q.waitForSelector('#gold-tower'); await q.waitForTimeout(1200);
    assert.equal(await q.locator('#tech-bubble').count(), 0, '技師求助只出現一次');
    await q.click('.gold-tech');
    await q.waitForSelector('#tech-bubble');
    assert.match(await q.locator('#tech-bubble').innerText(), /沒電[\s\S]*第 80 格/);
    // 擲 5：76 → 81，經過第 80 格 → 鏡頭移到主塔 → 孩子連點充電 → 通電
    await q.evaluate(() => { window.__cgpStore.random = () => 4.5 / 6; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#charge-panel', { timeout: 10000 });
    assert.match(await q.locator('#charge-panel').innerText(), /快幫能源塔充電/);
    for (let k = 0; k < 9; k++) await q.click('#charge-btn');
    assert.equal(await q.locator('#gold-tower.just-lit').count(), 0, '還沒充滿不會通電');
    assert.match(await q.locator('#charge-count').innerText(), /9 \/ 10/);
    await q.click('#charge-btn');
    await q.waitForSelector('#gold-tower.just-lit', { timeout: 10000 });
    assert.equal(await q.locator('#charge-panel').count(), 0, '充滿後面板關閉');
    await q.waitForFunction(() => /通電了/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    await q.waitForSelector('#tech-bubble', { timeout: 5000 });   // 通電時技師自動說台詞
    assert.match(await q.locator('#tech-bubble').innerText(), /謝謝你[\s\S]*能源塔亮起來了/);
    assert.ok(await q.evaluate(() => { const t = document.getElementById('gold-tower').getBoundingClientRect(), v = document.getElementById('map-view').getBoundingClientRect(); return t.left >= v.left - 20 && t.right <= v.right + 20 && t.top < v.bottom && t.bottom > v.top; }), '鏡頭移到主塔，整座塔在畫面內');
    assert.ok(await q.evaluate(() => document.body.classList.contains('pawn-acting')), '演出期間暫停骰子');
    await q.waitForFunction(() => !document.body.classList.contains('pawn-acting') && !!document.querySelector('#gold-tower.lit:not(.just-lit)'), null, { timeout: 10000 });
    if (await q.locator('#confirm[open]').count()) await q.click('#confirm [data-yes]');
    await q.reload(); await q.waitForSelector('#gold-tower');
    assert.equal(await q.locator('#gold-tower.lit').count(), 1, '重新整理後仍是通電');
    assert.equal(await q.locator('#gold-tower.just-lit').count(), 0, '通電動畫只播一次');
    await q.click('.gold-tech', { force: true });
    await q.waitForSelector('#tech-bubble');
    assert.match(await q.locator('#tech-bubble').innerText(), /謝謝你[\s\S]*金冠城堡/);
    console.log('✔ 能源主塔：技師主動求助一次、第 80 格開關標示、連點充電後通電、技師台詞、重新整理保持通電');
    await ct.close();
  }

  // ---------- 設定 → 備份：封存舊紀錄 ----------
  {
    const ca = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', acceptDownloads: true });
    const q = await ca.newPage();
    await q.clock.setFixedTime(new Date('2026-11-07T10:00:00'));
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
    await q.goto(url);
    const id = await q.evaluate(() => {
      const s = window.__cgpStore, a = s.addChild({ name: '小安', startPoints: 100 });
      const it = s.addItem({ kind: 'bonus', name: '舊加分', points: 30 });
      ['2026-03-03', '2026-03-10', '2026-04-20'].forEach((d) => s.addRecordOn(a.id, it.id, d));
      s.addRecordOn(a.id, it.id, '2026-11-06');
      return a.id;
    });
    const total = await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id);
    await q.goto(url + '#rules-backup');
    await passPin(q);
    await q.waitForSelector('[data-testid=archive]');
    // 匯出目前規則表（CSV）
    const [rdl] = await Promise.all([q.waitForEvent('download'), q.click('[data-action=export-rules]')]);
    assert.equal(rdl.suggestedFilename(), 'child-points-rules-2026-11-07.csv');
    const rcsv = require('fs').readFileSync(await rdl.path(), 'utf8');
    assert.match(rcsv, /^\uFEFF規則ID,規則類型,適用對象,任務或行為,點數變動,計算頻率,額外獎勵\r\n/);
    assert.match(rcsv, /舊加分,30,每次/);
    assert.match(await q.locator('#toast').innerText(), /已匯出 \d+ 條規則/);
    assert.equal(await q.locator('#archive-date').inputValue(), '2026-05-01', '預設保留最近 6 個月');
    assert.equal(await q.locator('#archive-date').getAttribute('max'), '2026-11-01', '本週與本月不能封存');
    assert.match(await q.locator('[data-testid=archive-count]').innerText(), /會封存 3 筆/);
    await q.fill('#archive-date', '2026-04-01');
    await q.locator('#archive-date').dispatchEvent('change');
    await q.waitForFunction(() => /會封存 2 筆/.test(document.querySelector('[data-testid=archive-count]').textContent));
    await q.click('[data-action=archive]');
    assert.match(await q.locator('#confirm').innerText(), /封存 4\/1 以前的 2 筆[\s\S]*生活 2 筆、冒險 0 筆[\s\S]*點數、等級、能量星星、成就都不變/);
    const [dl] = await Promise.all([q.waitForEvent('download'), q.click('#confirm [data-yes]')]);
    assert.equal(dl.suggestedFilename(), 'child-points-archive-before-2026-04-01.json');
    const file = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    assert.deepEqual([file.type, file.records.length, file.cutoff, typeof file.adventure], ['cgp-archive', 2, '2026-04-01', 'object'], '封存檔包含被移除的生活與冒險紀錄');
    await q.waitForFunction(() => /已封存/.test(document.querySelector('[data-testid=archive]').textContent));
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id), total, '目前點數不變');
    assert.equal(await q.evaluate(() => window.__cgpStore.data.records.length), 2, '只移除 4/1 以前的 2 筆');
    await q.reload(); await passPin(q);
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getTotal(cid), id), total, '重新整理後點數仍不變');
    console.log('✔ 封存舊紀錄：預設 6 個月、本週本月不能封存、選日期更新筆數、下載封存檔、點數不變');
    await ca.close();
  }

  // ---------- 星光成就劇場：成就解鎖演出 ----------
  {
    async function unlockOn(opts, startPoints) {
      const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', theater: true, ...opts });
      const q = await c.newPage();
      q.on('pageerror', (e) => errors.push(e.message));
      q.on('dialog', (d) => { errors.push('不應出現原生對話框：' + d.message()); d.dismiss(); });
      await q.goto(url);
      const id = await q.evaluate((p) => window.__cgpStore.addChild({ name: '小樂', startPoints: p }).id, startPoints);
      await q.goto(url + '#report'); await q.goto(url + '#home');
      await q.waitForSelector('#ach-theater[open]');
      return { c, q, id };
    }
    const fitsScreen = (q) => q.evaluate(() => { const r = document.querySelector('.th-card').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; });
    // 單一成就：成就解鎖！主徽章、名稱、兩個按鈕；音效開關；按「繼續冒險」關閉
    {
      const { c, q, id } = await unlockOn({}, 1000);
      assert.match(await q.locator('#ach-theater h2').innerText(), /^🎉 成就解鎖！$/);
      assert.match(await q.locator('#ach-theater .th-name').innerText(), /獲得 1000 分/);
      assert.match(await q.locator('#ach-theater .th-main .badge-img img').getAttribute('src'), /images\/badges\/badge_earn1000\.webp$/, '主徽章用正式徽章圖');
      assert.ok(await q.locator('#ach-theater .th-main .badge-img img').evaluate((im) => im.complete && im.naturalWidth === 256), '徽章圖載入成功');
      assert.equal(await q.locator('#ach-theater .th-mini').count(), 0, '單一成就沒有小徽章列');
      assert.equal(await q.locator('#toast:not([hidden])').filter({ hasText: '解鎖成就' }).count(), 0, '不再用綠色提示');
      assert.ok(await fitsScreen(q), '直式不超出畫面');
      assert.ok(await q.evaluate(() => { const r = document.querySelector('.th-actions').getBoundingClientRect(); const n = document.querySelector('.bottom-nav').getBoundingClientRect(); return document.querySelector('#ach-theater').matches(':modal') && r.bottom <= innerHeight; }), '在底部導覽列之上');
      await q.click('[data-th=sound]');
      assert.equal(await q.locator('[data-th=sound]').getAttribute('aria-pressed'), 'false');
      assert.equal(await q.evaluate(() => localStorage.getItem('cgp-ach-sound')), 'off', '音效關閉會記住');
      await q.click('[data-th=close]');
      await q.waitForFunction(() => !document.getElementById('ach-theater'));
      assert.ok(await q.evaluate((cid) => window.__cgpStore.getAchievements(cid).find((a) => a.id === 'earn1000').done, id), '成就已記錄');
      // 重新整理：不再演出、不重複發放
      await q.reload(); await q.waitForTimeout(500);
      assert.equal(await q.locator('#ach-theater').count(), 0, '重新整理後不再演出');
      assert.equal(await q.evaluate(() => JSON.parse(localStorage.getItem('cgp-data')).achievements[Object.keys(JSON.parse(localStorage.getItem('cgp-data')).achievements)[0]].earn1000 ? 1 : 0), 1);
      await c.close();
    }
    // 同時 2 個：哇！一次解鎖 2 個成就！主徽章是最高階（2000），小徽章可點選切換
    {
      const { c, q } = await unlockOn({}, 2000);
      assert.match(await q.locator('#ach-theater h2').innerText(), /一次解鎖 2 個成就/);
      assert.match(await q.locator('#ach-theater .th-name').innerText(), /獲得 2000 分/, '主徽章是最高階');
      assert.equal(await q.locator('#ach-theater .th-mini').count(), 2);
      await q.click('.th-mini >> nth=1');
      assert.match(await q.locator('#ach-theater .th-name').innerText(), /獲得 1000 分/, '點小徽章查看');
      // 手機返回鍵：安全關閉，留在原頁
      await q.goBack();
      await q.waitForFunction(() => !document.getElementById('ach-theater'));
      assert.equal(new URL(q.url()).hash, '#home', '返回鍵只關閉劇場');
      await c.close();
    }
    // 同時 5 個、10 個：主徽章 5000／10000，其他橫向排列；直式與橫式都不超出畫面；只有「繼續冒險」，關閉後留在原頁
    {
      const { c, q, id } = await unlockOn({}, 5000);
      assert.match(await q.locator('#ach-theater h2').innerText(), /一次解鎖 5 個成就/);
      assert.match(await q.locator('#ach-theater .th-more-title').innerText(), /另外 4 個成就/);
      assert.ok(await fitsScreen(q));
      // 2026-11-12：不再有「查看我的成就收藏」；只有「繼續冒險」＋說明去哪裡看，按了留在原本的頁面
      assert.equal(await q.locator('#ach-theater [data-th=collection]').count(), 0);
      assert.match(await q.locator('#ach-theater .th-where').innerText(), /「小孩」頁的「🏆 全部成就」/);
      const hash0 = await q.evaluate(() => location.hash);
      await q.click('#ach-theater [data-th=close]');
      await q.waitForSelector('#ach-theater', { state: 'detached' });
      assert.equal(await q.evaluate(() => location.hash), hash0, '關閉後留在原本的頁面');
      await c.close();
    }
    for (const dev of ['Pixel 5', 'Pixel 5 landscape']) {
      const { c, q } = await unlockOn({ ...devices[dev] }, 10000);
      assert.match(await q.locator('#ach-theater h2').innerText(), /一次解鎖 10 個成就/);
      assert.match(await q.locator('#ach-theater .th-name').innerText(), /獲得 10000 分/);
      assert.equal(await q.locator('#ach-theater .th-mini').count(), 10);
      assert.match(await q.locator('#ach-theater .th-main img').getAttribute('src'), /badge_earn10000\.webp$/, '分數金牌每個分數各一張圖');
      assert.ok(await q.evaluate(() => { const s = document.querySelector('.th-strip'); return s.scrollWidth > s.clientWidth; }), '數量多：橫向捲動');
      assert.ok(await fitsScreen(q), dev + '：不超出畫面');
      assert.ok(await q.evaluate(() => { const b = document.querySelector('[data-th=close]').getBoundingClientRect(); return b.bottom <= innerHeight && b.top >= 0; }), dev + '：按鈕不用捲動就看得到');
      await q.waitForTimeout(1600);   // 等主徽章彈出動畫跑完再截圖
      await q.screenshot({ path: SHOT_DIR ? path.join(SHOT_DIR, 'theater-' + (dev.includes('landscape') ? 'landscape' : 'portrait') + '.png') : path.join(require('os').tmpdir(), 'th.png') });
      await q.click('[data-th=close]');
      await q.waitForFunction(() => !document.getElementById('ach-theater'));
      await c.close();
    }
    // 減少動態效果：直接顯示最後畫面（沒有光柱與粒子）
    {
      const { c, q } = await unlockOn({ reducedMotion: 'reduce' }, 1000);
      assert.equal(await q.locator('#ach-theater.still').count(), 1);
      assert.equal(await q.locator('.th-burst').isVisible(), false);
      await c.close();
    }
    console.log('✔ 星光成就劇場：單一／2／5／10 個成就、主徽章最高階、小徽章點選、橫向捲動、直式橫式、音效開關、返回鍵、查看收藏、減少動態、重新整理不重複');
  }

  // ---------- 離線快取：圖片放在不跟版本走的快取，升版不重抓；離線時從快取開 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'allow' });
    await c.addInitScript(() => { window.__cgpPrecacheDelay = 300; });
    const q = await c.newPage();
    REQ_LOG.length = 0;
    await q.goto(url, { waitUntil: 'domcontentloaded' });
    await q.waitForSelector('#app .page');
    assert.ok(!REQ_LOG.includes('/fonts/jf-openhuninn-2.0.woff2'), '第一次開啟：畫面出來前不下載 2MB 字型');
    await q.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });
    await q.waitForFunction(() => document.documentElement.classList.contains('font-on'), null, { timeout: 20000 });   // 頁面載完後才套用粉圓體
    const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const ver = swSrc.match(/var CACHE = '([^']+)'/)[1];
    const imgCount = (swSrc.split('];')[0].match(/'images\/[^']+'/g) || []).length;
    const cached = () => q.evaluate(async () => { const keys = await caches.keys(); const out = {}; for (const k of keys) out[k] = (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname); return out; });
    const shellImgs = (swSrc.split('];')[0].match(/'(images\/[^']+|fonts\/[^']+)'/g) || []).map((x) => '/' + x.slice(1, -1));
    for (let t = 0; ; t++) {   // 頁面載完後背景下載完清單裡的圖與字型（waitForFunction 不會等 async 判斷，改用輪詢）
      const missing = await q.evaluate(async (list) => { if (!(await caches.keys()).includes('cgp-img-v1')) return list.length; const have = new Set((await (await caches.open('cgp-img-v1')).keys()).map((r) => new URL(r.url).pathname)); return list.filter((u) => !have.has(u)).length; }, shellImgs);
      if (!missing) break;
      assert.ok(t < 180, '背景下載逾時，還差 ' + missing + ' 個');
      await q.waitForTimeout(500);
    }
    let cs = await cached();
    assert.ok(cs['cgp-img-v1'].includes('/images/gold/region01.webp'), '圖片放在圖片快取');
    assert.ok(cs['cgp-img-v1'].length >= imgCount, '背景下載後所有 SHELL 圖片都進快取');
    assert.ok(!cs[ver].some((u) => /\.webp$/.test(u)), '版本快取只放程式與頁面');
    // 模擬升版：只換 CACHE 名稱 → 程式重抓、圖片不重抓
    REQ_LOG.length = 0;
    SW_OVERRIDE = swSrc.replace(ver, 'cgp-shell-test-next');
    await q.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    for (let t = 0; ; t++) {   // 新版安裝完成、舊版快取已刪
      if (await q.evaluate(async () => { const k = await caches.keys(); return k.length === 2 && k.includes('cgp-shell-test-next') && !!(await (await caches.open('cgp-shell-test-next')).match('js/app.js')); })) break;
      assert.ok(t < 60, '新版安裝逾時'); await q.waitForTimeout(500);
    }
    await q.waitForTimeout(1500);   // 等伺服器把請求記完
    const imgReq = REQ_LOG.filter((p) => p.startsWith('/images/')).length;
    assert.ok(REQ_LOG.includes('/js/app.js'), '升版會重抓程式：' + REQ_LOG.join(' '));
    assert.ok(imgReq < imgCount / 3, '升版不重抓全部圖片（實際 ' + imgReq + ' / ' + imgCount + '）');
    SW_OVERRIDE = null;
    // 離線：重新整理仍能開，地圖背景從快取載入
    await q.waitForTimeout(500);
    await c.setOffline(true);
    await q.reload();
    await q.waitForFunction(() => document.getElementById('app').children.length > 0, null, { timeout: 10000 });
    const ok = await q.evaluate(() => new Promise((res) => { const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(0); im.src = 'images/gold/region01.webp'; }));
    assert.equal(ok, 1080, '離線時圖片從快取載入');
    await c.close();
    console.log('✔ 離線快取：圖片獨立快取、升版只重抓程式（圖片請求 ' + imgReq + ' / ' + imgCount + '）、離線可開啟並顯示圖片');
  }

  // ---------- 新手：第一次出發送 ⭐5、冒險教學 5 步、新手任務買 6 面骰再送 1 顆、商店跳動提醒（2026-11-19） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', onboard: true });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; s.data.flags.tourSeen = true; s.data.flags.tipsDone = true; const a = s.addChild({ name: '新手' }); const it = s.addItem({ kind: 'bonus', name: '幫忙', points: 15 }); s.recordItem(a.id, it.id); s.save(); return a.id; });
    await q.reload();
    await q.goto(url + '#child-' + id);
    await q.click('[data-action=enter-adventure]');
    assert.match(await q.locator('#confirm .go-tip').innerText(), /30 分以上/, '15 分出發：提示建議 30 分以上');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction(() => /新手禮 ⭐5/.test(document.body.innerText), null, { timeout: 5000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id), 8, '15 分 3 星＋新手禮 5 星');
    await q.goto(url + '#map-' + id);
    await q.waitForSelector('#coach', { timeout: 6000 });
    assert.match(await q.locator('#coach').innerText(), /能量星星/);
    assert.equal(await q.locator('.map-shop.call .shop-call').count(), 1, '沒有骰子、星星夠：商店跳動提醒');
    await q.click('#coach [data-coach=next]');
    assert.match(await q.locator('#coach').innerText(), /商店/);
    assert.equal(await q.locator('.map-shop.coach-ring').count(), 1, '商店發光');
    await q.click('.map-shop', { force: true });
    await q.waitForSelector('#confirm #coach');
    assert.match(await q.locator('#confirm #coach').innerText(), /新手任務/);
    await q.click('#confirm [data-buy=d6]');
    assert.match(await q.locator('#confirm .shop-bonus').innerText(), /完成新手任務/);
    assert.deepEqual(await q.evaluate((cid) => [window.__cgpStore.getPlayer(cid).bag.d6, window.__cgpStore.getStarBalance(cid)], id), [2, 3], '買 1 顆送 1 顆');
    await q.click('#confirm [data-no]');
    await q.waitForSelector('.dice-btn.d6.coach-ring', { timeout: 5000 });
    assert.match(await q.locator('#coach').innerText(), /擲骰子/);
    await q.evaluate(() => { window.__cgpStore.random = () => 0.05; });   // 擲 1 → 第 1 格（普通格）
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#pawn.coach-ring', { timeout: 10000 });
    assert.match(await q.locator('#coach').innerText(), /往前走幾格/);
    await q.click('#coach [data-coach=next]');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).tutorial, id), 'done');
    await q.reload(); await q.goto(url + '#map-' + id); await q.waitForTimeout(1500);
    assert.equal(await q.locator('#coach').count(), 0, '教完不再出現');
    await c.close();
    console.log('✔ 新手：出發提示 30 分、新手禮 ⭐5、冒險教學 5 步、新手任務買 1 送 1、商店跳動提醒');
  }

  // ---------- 撈魚手感：緩衝 0.5 秒、每秒 −20、河豚 −35（同一網一次）、水母立刻破、魚跟著網子走、放開才算（2026-11-19） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    await c.addInitScript(() => { window.__cgpFishHook = (api) => { window.__fish = api; }; });   // 停住的魚用 caught=true「暫停」：主迴圈不移動、不碰網子
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url + '#fish-test');
    await q.waitForSelector('[data-fg=start]');
    await q.waitForFunction(() => window.__fish);
    await q.click('[data-fg=start]');
    const fieldBox = await q.locator('#fg-field').boundingBox();
    const park = () => q.evaluate(() => { window.__fish.mobs.forEach((m) => { if (!m.held && !m.flee && !m.el.classList.contains('fg-got')) { m.caught = true; m.parked = true; m.sp = 0; m.vx = 0; m.vy = 0; } }); });
    const place = (kind, dx, dy) => q.evaluate(([k, x, y]) => { const m = window.__fish.mobs.find((v) => (v.kind === k || (k === 'fish' && (v.kind === 'clown' || v.kind === 'tang'))) && v.parked); m.parked = false; m.caught = false; m.x = x; m.y = y; m.phase = 0; return true; }, [kind, dx, dy]);
    const unplace = (kind) => q.evaluate((k) => { window.__fish.mobs.forEach((m) => { if (m.kind === k && !m.parked) { m.parked = true; m.caught = true; } }); }, kind);
    const net = () => q.evaluate(() => { const n = window.__fish.net(); return n ? { dur: Math.round(n.dur), x: n.x, y: n.y } : null; });
    const cx = fieldBox.x + 150, cy = fieldBox.y + 300;   // 滑鼠：網子就在游標位置
    await park();
    // 1. 緩衝與時間耗損
    await q.mouse.move(cx, cy); await q.mouse.down(); await q.waitForTimeout(350);
    assert.equal((await net()).dur, 100, '前 0.5 秒不扣');
    await q.waitForTimeout(1150);
    let n1 = await net(); assert.ok(n1.dur <= 85 && n1.dur >= 70, '約 1.5 秒：剩 80% 左右（實際 ' + n1.dur + '）');
    await q.mouse.up();
    // 2. 魚跟著網子走、放開才算
    await place('fish', 150, 300);
    await q.mouse.move(cx, cy); await q.mouse.down(); await q.waitForTimeout(200); await park();   // 罩住後補的新魚也停住
    assert.equal(await q.locator('.fg-held').count(), 1, '網子罩住魚');
    await q.mouse.move(cx + 60, cy + 120, { steps: 8 }); await q.waitForTimeout(150);
    const held = await q.evaluate(() => { const m = window.__fish.mobs.find((v) => v.held), n = window.__fish.net(); return Math.hypot(m.x - n.x, m.y - n.y); });
    assert.ok(held < 30, '魚跟著網子移動（離網子中心 ' + Math.round(held) + 'px）');
    assert.match(await q.locator('#fg-caught').innerText(), /🐟 0/, '還沒放開不算');
    await q.mouse.up(); await q.waitForTimeout(200);
    assert.match(await q.locator('#fg-caught').innerText(), /🐟 1/, '放開才撈到');
    // 3. 河豚 −35，同一網只扣一次
    await q.waitForTimeout(500); await park();
    await place('puffer', 150, 300);
    await q.mouse.move(cx, cy); await q.mouse.down(); await q.waitForTimeout(150);
    const p1 = (await net()).dur; assert.ok(p1 <= 66 && p1 >= 60, '碰到河豚扣 35（剩 ' + p1 + '）');
    await q.waitForTimeout(400);
    const p2 = (await net()).dur; assert.ok(p2 >= p1 - 10, '同一隻河豚不重複扣（' + p1 + ' → ' + p2 + '）');
    await q.mouse.up();
    await unplace('puffer');
    // 4. 水母：碰到立刻破、網裡的魚逃走不算
    await place('fish', 150, 300);
    await q.mouse.move(cx, cy); await q.mouse.down(); await q.waitForTimeout(200); await park();
    assert.equal(await q.locator('.fg-held').count(), 1);
    await place('jelly', 150, 300); await q.waitForTimeout(100);
    assert.equal(await net(), null, '碰到水母立刻破');
    assert.equal(await q.locator('.fg-flee').count(), 1, '網裡的魚逃走');
    await q.mouse.up(); await q.waitForTimeout(200);
    assert.match(await q.locator('#fg-caught').innerText(), /🐟 1/, '破網的魚不算');
    assert.match(await q.locator('#fg-nets').innerText(), /×1/, '用了 4 個網，剩 1 個');
    // 5. 最後一網用完就結算
    await unplace('jelly'); await park();
    await q.mouse.move(cx, cy); await q.mouse.down(); await q.waitForTimeout(150); await q.mouse.up();
    await q.waitForSelector('.fg-result', { timeout: 3000 });
    assert.match(await q.locator('.fg-result').innerText(), /撈魚成果[\s\S]*捕獲 1 條[\s\S]*破掉 1 個/);
    await c.close();
    console.log('✔ 撈魚：緩衝 0.5 秒、每秒 −20、河豚 −35 一次、水母立刻破、魚跟著網子走、放開才算、5 網用完結算');
  }

  // ---------- 水島正式開放＋木島第 70 格起預先下載水島圖（2026-11-19） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    assert.equal(await q.evaluate(() => window.CGPGame.WATER_OPEN && !!window.CGPGame.BOARDS.water), true, '水島正式開放');
    const id = await q.evaluate(() => { const s = window.__cgpStore; s.data.flags.tourSeen = true; s.data.flags.tipsDone = true; const a = s.addChild({ name: '預載' }); const p = s.getPlayer(a.id); p.island = 'wood'; p.pos = 60; p.tileId = window.CGPGame.BOARDS.wood.tiles[60].id; s.save(); return a.id; });
    const got = () => q.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /images\/water\//.test(n)).map((n) => n.replace(/^.*images\/water\//, '')));
    await q.goto(url + '#map-' + id); await q.waitForTimeout(800);
    assert.deepEqual(await got(), [], '第 60 格還不下載');
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.pos = 75; p.tileId = window.CGPGame.BOARDS.wood.tiles[75].id; s.save(); }, id);
    await q.goto(url + '#child-' + id); await q.goto(url + '#map-' + id);
    await q.waitForFunction(() => ['scene01_v2', 'fish/jelly_v3'].every((f) => performance.getEntriesByType('resource').some((e) => e.name.indexOf('images/water/' + f) >= 0)), null, { timeout: 8000 }).catch(() => {});   // 背景下載有先後，等最後一張也開始再檢查
    const list = await got();
    for (const f of ['trip/f1_exit.webp', 'scene01_v2.webp', 'npc/fisherman.webp', 'items/fish_bucket.webp', 'task/memo_map.webp', 'fish/clown.webp', 'fish/jelly_v3.webp']) assert.ok(list.includes(f), '第 75 格預先下載 ' + f + '（實際：' + list.join(' ') + '）');
    await c.close();
    console.log('✔ 水島正式開放；木島第 70 格起在背景先下載水島開場、第一場景、漁夫、魚桶、藏寶圖、撈魚圖');
  }

  // ---------- 2026-12-15 五島全通第 1 批：大廳稱號、土島第 100 格阿翔每日專機、金島專機回土島、呼叫專機 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; window.__cgpFastEnding = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, G = window.CGPGame, a = s.addChild({ name: '小王' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.data.flags.tourSeen = true; s.data.flags.tipsDone = true;
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done';
      G.ISLAND_ORDER.forEach((k) => { G.storiesOf(k).forEach((id) => { p.story[id] = '2026-12-01'; }); p.islandClears[k] = 1; if (k !== 'earth') p.islands[k] = { laps: 1, maxReached: 100 }; });
      p.allClear = true; p.title = G.FIVE_TITLE; p.earth.intro = true; p.earth.base = true; p.earth.opened = true; p.fire.intro = true; p.water.welcomed = true;
      p.island = 'earth'; s.setPlayerTile(a.id, 100); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos, p.flyDay === window.__cgpStore.today()]; }, kid);
    // 1. 大廳名字旁的稱號
    await q.goto(url + '#adventure-' + kid);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'five-lobby.png') });
    assert.match(await q.locator('[data-testid=five-title]').first().innerText(), /🏆 五島冒險王/);
    // 2. 土島第 100 格（2026-12-20 只搭專機）：進地圖阿翔主動來問、骰子換成「搭阿翔的專機」→ 選火島 → 專機過場 → 火島第 0 格
    await q.evaluate(() => { window.__cgpNoStory = false; });   // 阿翔主動來問屬於劇情自動演出
    await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#pilot .story-bang');
    await q.waitForSelector('#pilot-talk', { timeout: 5000 });
    assert.match(await q.locator('.map-hint').innerText(), /第 100 格不擲骰，點飛行員阿翔選要坐專機去哪裡/);
    assert.equal(await q.locator('.dice-bar [data-action=roll]').count(), 0, '第 100 格沒有擲骰按鈕');
    assert.equal(await q.locator('[data-testid=pilot-call]').count(), 1, '改成「搭阿翔的專機」');
    assert.match(await q.locator('#pilot-talk').innerText(), /小王，今天要坐專機去哪裡？/);
    assert.equal(await q.locator('#pilot-talk [data-testid=pilot-map] .pp-isle').count(), 5, '新五島地圖上 5 個島框（金木水火＋回土島第 0 格）');
    assert.match(await q.locator('[data-testid=pilot-home]').innerText(), /土島[\s\S]*回第 0 格・免費/);
    assert.match(await q.locator('[data-testid=pilot-fire]').innerText(), /火島[\s\S]*免費/);
    assert.equal(await q.locator('#pilot-talk .pp-me img').count(), 1, '孩子的圓形頭像在土島');
    assert.ok(await q.locator('[data-testid=pilot-go]').isDisabled(), '還沒選島：出發按不了');
    if (SHOT_DIR) { await q.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; }); await q.screenshot({ path: path.join(SHOT_DIR, 'five-pilot-pick.png') }); }
    if (SHOT_DIR) await q.evaluate(() => { window.__cgpFastEnding = false; });
    await q.click('#pilot-talk [data-pilot-to=fire]');
    assert.match(await q.locator('[data-testid=pilot-info]').innerText(), /前往火島・今天的免費專機/);
    assert.match(await q.locator('[data-testid=pilot-go]').innerText(), /出發去火島/);
    if (SHOT_DIR) { await q.waitForTimeout(1000); await q.screenshot({ path: path.join(SHOT_DIR, 'five-pilot-picked.png') }); }
    await q.click('[data-testid=pilot-go]');
    await q.waitForSelector('#flight .fl-fly');   // 2026-12-20 選完島：全螢幕飛行圖
    assert.deepEqual(await st(), ['fire', 0, true], '先寫入：已在火島第 0 格、今天的專機用掉了');
    if (SHOT_DIR) { await q.waitForTimeout(2200); await q.screenshot({ path: path.join(SHOT_DIR, 'five-pilot-fly.png') }); }
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 12000 });
    if (SHOT_DIR) await q.evaluate(() => { window.__cgpFastEnding = true; });
    assert.match(await q.locator('[data-testid=flight-arrive]').innerText(), /抵達火島，降落！/);
    await q.click('[data-fl-ok]');
    await q.waitForSelector('#flight', { state: 'detached' });
    assert.equal(await q.locator('[data-testid=pos]').innerText(), '0 / 100');
    // 3. 回土島第 100 格：免費的飛過了 → 4 島按鈕「🎫 加班 300 元」→ 確認卡（明天再說不扣錢／付 300 元出發）
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'earth'; p.coins = 650; s.setPlayerTile(cid, 100); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#pilot');
    assert.equal(await q.locator('#pilot .story-bang').count(), 0, '今天用過：沒有「！」');
    await q.waitForTimeout(900);
    assert.equal(await q.locator('#pilot-talk').count(), 0, '今天問過了，不再主動跳出');
    await q.click('[data-testid=pilot-call]');
    await q.waitForSelector('#pilot-talk');
    assert.match(await q.locator('#pilot-talk').innerText(), /島嶼幣 650 元/);
    assert.match(await q.locator('[data-testid=pilot-wood]').innerText(), /🎫 加班 300 元/);
    if (SHOT_DIR) { await q.waitForTimeout(500); await q.screenshot({ path: path.join(SHOT_DIR, 'five-pilot-paid.png') }); }
    assert.equal(await q.locator('[data-testid=pilot-wood].off').count(), 0, '錢夠：島框不變灰');
    await q.click('[data-testid=pilot-wood]'); await q.click('[data-testid=pilot-go]');
    assert.match(await q.locator('#pilot-talk').innerText(), /今天的免費專機飛過囉！要付 300 元請我加班嗎？[\s\S]*現在有 650 元/);
    if (SHOT_DIR) await q.waitForTimeout(500);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'five-pilot-overtime.png') });
    await q.click('[data-testid=pilot-pay-no]');
    await q.waitForSelector('#pilot-talk', { state: 'detached' });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos, p.coins]; }, kid), ['earth', 100, 650], '明天再說：不扣錢、不移動');
    await q.click('#pilot', { force: true });
    await q.waitForSelector('#pilot-talk');
    await q.click('[data-testid=pilot-wood]'); await q.click('[data-testid=pilot-go]'); await q.click('[data-testid=pilot-pay]');
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 8000 });
    assert.match(await q.locator('[data-testid=flight-arrive]').innerText(), /抵達木島，降落！/);
    await q.click('[data-fl-ok]');
    await q.waitForSelector('#flight', { state: 'detached' });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos, p.coins]; }, kid), ['wood', 0, 350], '付 300 元加班');
    // 錢不夠：按鈕變灰寫「還差 N 元」，阿翔說明天再來；回土島第 0 格免費
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'earth'; p.coins = 100; s.setPlayerTile(cid, 100); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    await q.click('[data-testid=pilot-call]');
    await q.waitForSelector('#pilot-talk');
    assert.match(await q.locator('#pilot-talk').innerText(), /今天的專機飛過囉，明天再來載你！/);
    assert.equal(await q.locator('[data-testid=pilot-gold].off').count(), 1, '錢不夠：島框變灰');
    await q.click('[data-testid=pilot-gold]', { force: true });
    assert.match(await q.locator('[data-testid=pilot-info]').innerText(), /還差 200 元/);
    assert.ok(await q.locator('[data-testid=pilot-go]').isDisabled(), '變灰的島不能選');
    assert.match(await q.locator('[data-testid=pilot-gold]').innerText(), /還差 200 元/);
    if (SHOT_DIR) { await q.waitForTimeout(500); await q.screenshot({ path: path.join(SHOT_DIR, 'five-pilot-short.png') }); }
    await q.click('[data-testid=pilot-home]'); await q.click('[data-testid=pilot-go]');
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 8000 });
    assert.match(await q.locator('[data-testid=flight-arrive]').innerText(), /回到土島第 0 格/);
    await q.click('[data-fl-ok]');
    await q.waitForSelector('#flight', { state: 'detached' });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos, p.coins]; }, kid), ['earth', 0, 100], '回第 0 格不扣錢');
    // 4. 金島第 100 格：全通後多「回土島」，過場先演金島小機場
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'gold'; s.setPlayerTile(cid, 100); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    await q.click('#pilot', { force: true });
    await q.waitForSelector('#pilot-talk');
    await q.click('[data-pilot=next]');
    assert.match(await q.locator('#pilot-talk').innerText(), /等一下[\s\S]*回土島[\s\S]*好，出發！/);
    await q.click('[data-pilot=earth]');
    await q.waitForSelector('#flight .fl-start');
    assert.deepEqual((await st()).slice(0, 2), ['earth', 0]);
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 8000 });
    assert.match(await q.locator('[data-testid=flight-arrive]').innerText(), /抵達土島，降落！/);
    await q.click('[data-fl-ok]');
    await q.waitForSelector('#flight', { state: 'detached' });
    assert.equal(await q.locator('#story-reset').count(), 0, '回到起點不再問整座島重置');
    // 5. 呼叫專機（背包）：飛去過的島，扣 1 個
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.bag.airplane = 2; s.setPlayerTile(cid, 30); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    await q.click('[data-action=use-airplane]');
    await q.waitForSelector('#pilot-talk');
    assert.match(await q.locator('#pilot-talk').innerText(), /要飛去哪一島的起點/);
    assert.equal(await q.locator('#pilot-talk [data-plane-to]:not([data-plane-to=""])').count(), 4, '去過的四島');
    await q.click('#pilot-talk [data-plane-to=water]');
    await q.waitForSelector('[data-testid=flight-arrive]', { timeout: 8000 });
    assert.match(await q.locator('[data-testid=flight-arrive]').innerText(), /抵達水島，降落！/);
    await q.click('[data-fl-ok]');
    await q.waitForSelector('#flight', { state: 'detached' });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.island, p.pos, p.bag.airplane]; }, kid), ['water', 0, 1]);
    assert.ok(await q.locator('[data-action=use-airplane]').isDisabled(), '每天只能用 1 個');
    await c.close();
    console.log('✔ 五島全通第 1 批：大廳稱號、土島第 100 格只搭阿翔專機（主動來問、新五島地圖選島（島框、頭像、飛機游標、出發）、每天第 1 次免費、加班 300 元確認卡、錢不夠變灰、回第 0 格免費）、金島專機回土島、呼叫專機飛去過的島');
  }

  // ---------- 2026-12-25 小遊戲道具補齊：6 個新道具（商店沒解鎖變灰、解鎖後能買；背包點一下 → 確認 → 開對的遊戲） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 740 }, serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小具', startPoints: 900 }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.data.flags.tourSeen = true; s.data.flags.tipsDone = true;
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.story.rail = '2026-12-01'; s.save(); return a.id; });
    const NEW = ['railLever', 'gemPouch', 'birdWhistle', 'chorusBaton', 'woodKit', 'trainTicket'];
    await q.goto(url + '#shop-' + kid);
    await q.waitForSelector('[data-treasure=trainTicket]');
    assert.deepEqual(await q.$$eval('.treasure-card.locked', (cs) => cs.map((x) => x.dataset.treasure)), NEW.slice(1), '只有礦車轉軌道解鎖');
    assert.equal(await q.locator('[data-treasure=trainTicket] .treasure-buy').innerText(), '完成火島第 80 格後才能買');
    assert.ok(await q.locator('[data-treasure=trainTicket] .treasure-buy').isDisabled());
    await q.waitForFunction((ids) => ids.every((id) => { const i = document.querySelector('[data-treasure=' + id + '] img'); return i.complete && i.naturalWidth === 256; }), NEW);
    assert.equal(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, '寬 360 不會左右捲');
    if (SHOT_DIR) { await q.locator('[data-treasure=pineHide]').evaluate((n) => n.scrollIntoView()); await q.screenshot({ path: path.join(SHOT_DIR, 'items-shop.png') }); }
    await q.click('[data-treasure=railLever] [data-action=buy-treasure]');
    await q.waitForSelector('#confirm [data-yes]'); await q.click('#confirm [data-yes]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).bag.railLever === 1, kid);
    // 背包：沒解鎖的（這裡直接塞進背包）不能按、寫第幾格後；解鎖後全部能玩
    await q.evaluate(([cid, ids]) => { const s = window.__cgpStore, p = s.getPlayer(cid); ids.forEach((id) => { p.bag[id] = 1; }); s.save(); }, [kid, NEW]);
    await q.goto(url + '#map-' + kid);
    await q.waitForSelector('.item-btn[data-kind=woodKit]');
    assert.ok(await q.locator('.item-btn[data-kind=woodKit]').isDisabled());
    assert.match(await q.locator('.item-btn[data-kind=woodKit]').innerText(), /樹屋積木箱[\s\S]*完成木島第 59 格後/);
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); ['gemsort', 'woodpecker', 'chorus', 'treehouse'].forEach((k) => { p.story[k] = '2026-12-01'; }); p.tunnelUnlocked = '2026-12-01'; s.save(); }, kid);
    for (const [id, game, title] of [['railLever', 'rail', '礦車轉軌道'], ['gemPouch', 'gem', '分類寶石'], ['birdWhistle', 'woodpecker', '啄木鳥幫樹抓蟲'], ['chorusBaton', 'chorus', '森林合唱團'], ['woodKit', 'treehouse', '疊木頭蓋樹屋'], ['trainTicket', 'tunnel', '火山隧道快車']]) {
      await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
      await q.waitForSelector('.item-btn[data-kind=' + id + ']:not([disabled])');
      if (SHOT_DIR && id === 'railLever') { await q.locator('[data-testid=item-bar]').evaluate((n) => n.scrollIntoView()); await q.screenshot({ path: path.join(SHOT_DIR, 'items-bag.png') }); }
      await q.click('.item-btn[data-kind=' + id + ']');
      assert.ok((await q.locator('#confirm').innerText()).includes('「' + title + '」（不占今天的 1 次小遊戲'), title);
      await q.click('#confirm [data-yes]');
      await q.waitForSelector('button[data-mode=king]:visible', { timeout: 15000 });
      assert.deepEqual(await q.evaluate((cid) => { const m = window.__cgpStore.getPendingMinigame(cid); return [m.game, m.bonus]; }, kid), [game, true]);
      assert.equal(await q.evaluate(([cid, k]) => window.__cgpStore.getPlayer(cid).bag[k], [kid, id]), 0);
      assert.ok((await q.locator('body').innerText()).includes('額外一局，不占今天的 1 次小遊戲'), id + '：開始畫面寫不占今天的 1 次');
      await q.click('button[data-mode=""]:visible');
      await q.waitForSelector('button[data-mode=king]', { state: 'detached' });
      await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames = s.data.adventure.minigames.filter((m) => m.childId !== cid); s.save(); }, kid);
    }
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getMinigamesToday(cid).length, kid), 0, '不占今天的 1 次');
    console.log('✔ 小遊戲道具補齊：6 個新道具沒解鎖變灰、解鎖後能買、各自開對的遊戲');
    await c.close();
  }

  // ---------- 2026-12-20 土島小遊戲道具：萊莫的購物籃（選快手補貨／忙碌午餐，額外一局）、飛行學員證（每天多飛 1 次，不會用掉） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; window.__cgpFastEnding = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, G = window.CGPGame, a = s.addChild({ name: '小籃' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.data.flags.tourSeen = true; s.data.flags.tipsDone = true;
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done';
      ['gold', 'wood', 'water', 'fire'].forEach((k) => { G.storiesOf(k).forEach((id) => { p.story[id] = '2026-12-01'; }); p.islandClears[k] = 1; });
      ['earthBase', 'flight1', 'flight2', 'flight3', 'list65'].forEach((id) => { if (G.STORIES[id]) p.story[id] = '2026-12-01'; });
      p.earth.intro = true; p.earth.base = true; p.fire.intro = true; p.water.welcomed = true;
      p.bag.lemoBasket = 2; p.bag.flightPass = 1;
      p.island = 'earth'; s.setPlayerTile(a.id, 70); s.save(); return a.id; });
    const mgs = () => q.evaluate((cid) => window.__cgpStore.data.adventure.minigames.filter((m) => m.childId === cid).map((m) => [m.game, m.status, !!m.bonus]), kid);
    await q.goto(url + '#map-' + kid);
    await q.waitForSelector('[data-action=use-lemobasket]');
    await q.click('[data-action=use-lemobasket]');
    await q.waitForSelector('#basket-pick');
    assert.ok(await q.locator('[data-testid=basket-resto]').isDisabled(), '忙碌午餐還沒解鎖（第 95 格之後）');
    assert.match(await q.locator('#basket-pick').innerText(), /第 95 格之後解鎖/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'earth-basket-pick.png') });
    await q.click('[data-testid=basket-market]');
    await q.waitForSelector('[data-testid=earth-choose]');
    assert.match(await q.locator('[data-testid=earth-choose]').innerText(), /萊莫的購物籃：額外一局[\s\S]*額外一局，不占今天的 1 次小遊戲/);
    await q.click('[data-testid=earth-mode-later]');
    await q.waitForSelector('[data-testid=earth-choose]', { state: 'detached' });
    assert.deepEqual(await mgs(), [['market', 'pending', true]], '購物籃：額外一局（bonus）');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.lemoBasket, kid), 1, '用掉 1 個');
    // 飛行學員證：先把額外一局收掉，再多飛一次（假成績），學員證不會用掉、今天的 1 次小遊戲還在
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.minigames = s.data.adventure.minigames.filter((m) => m.childId !== cid); s.save();
      window.__cgpFlightFake = { outcome: 'completed', mode: 'challenge', passed: 3 }; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    assert.ok(await q.locator('[data-action=use-lemobasket]').isDisabled(), '購物籃每天 1 個');
    await q.click('[data-action=use-flightpass]');
    await q.click('#confirm [data-yes]');
    await q.waitForFunction((cid) => window.__cgpStore.data.adventure.minigames.some((m) => m.childId === cid && m.game === 'flight' && m.status !== 'pending'), kid, { timeout: 8000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.flightPass, kid), 1, '學員證不會用掉');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getMinigamesToday(cid).length, kid), 0, '不占今天的 1 次小遊戲');
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    assert.ok(await q.locator('[data-action=use-flightpass]').isDisabled(), '每天多飛 1 次');
    assert.match(await q.locator('[data-action=use-flightpass]').innerText(), /今天已多飛過/);
    assert.equal(await q.evaluate((cid) => !!window.__cgpStore.getPlayer(cid).earthBest.flightEasy, kid), true, '一般挑戰 3 個金環：飛行好手成就');
    await c.close();
    console.log('✔ 土島小遊戲道具：萊莫的購物籃（沒解鎖的變灰、選快手補貨開額外一局、每天 1 個）、飛行學員證（多飛一次不會用掉、每天 1 次）、飛行一般挑戰 3 金環記成就');
  }

  // ---------- 2026-12-15 五島全通第 2 批：火島第 0 格潛水艇 → 水島、水島第 0 格爬樹洞（每天第一次 ⭐3）→ 木島、木島結局打開樹冠寶箱 → 金島 ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; window.__cgpFastEnding = true; window.__cgpClimbLevels = 3; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, G = window.CGPGame, a = s.addChild({ name: '小路' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.data.flags.tourSeen = true; s.data.flags.tipsDone = true;
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done';
      G.ISLAND_ORDER.forEach((k) => { G.storiesOf(k).forEach((id) => { p.story[id] = '2026-12-01'; }); p.islandClears[k] = 1; p.islands[k] = { laps: 1, maxReached: 100 }; });
      p.allClear = true; p.title = G.FIVE_TITLE; p.earth.intro = true; p.earth.base = true; p.earth.opened = true; p.fire.intro = true; p.water.welcomed = true; p.water.rulesSeen = true; p.bag.shield = 0;
      p.island = 'fire'; s.setPlayerTile(a.id, 0); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return [p.island, p.pos, s.getStarBalance(cid)]; }, kid);
    /** 地圖上的東西可能在鏡頭外：直接送出「按下＋放開」給地圖（地圖接管觸控，放開時判斷點到什麼） */
    const tapMap = (sel) => q.evaluate((sl) => { const el = document.querySelector(sl), o = { bubbles: true, pointerId: 7, clientX: 10, clientY: 10, isPrimary: true };
      document.getElementById('map-view').setPointerCapture = () => {};
      el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); }, sel);
    /** 把跨島過場點完：對話、寶箱、爬樹洞（測試指定剛好）、星星卡片 */
    const playCross = async (way) => {
      let climbs = 0, chest = 0, card = '';
      await q.waitForSelector('[data-testid=cross-' + way + ']', { timeout: 10000 });
      for (let k = 0; k < 400; k++) {
        if (!(await q.$('[data-testid=cross-' + way + ']')) && !(await q.$('#climb')) && !(await q.$('[data-testid=tp3-tunnel]'))) break;
        if (await q.$('#climb[data-state=ready]')) { await q.evaluate(() => { window.__cgpClimbNext = ['ok']; }); await q.click('[data-testid=cl-tap]'); await q.waitForTimeout(60); await q.click('[data-testid=cl-tap]'); climbs++; await q.waitForTimeout(80); continue; }
        if (await q.$('#fs5-card-ok')) { card = await q.textContent('.fc-card'); await q.click('#fs5-card-ok'); continue; }
        if (await q.$('[data-testid=tp3-chest]')) { await q.click('[data-testid=tp3-chest]', { force: true }); chest++; continue; }
        if (await q.$('#water-talk [data-talk]')) { await q.click('#water-talk [data-talk]:last-child', { force: true, timeout: 2000 }).catch(() => {}); await q.waitForTimeout(40); continue; }
        await q.waitForTimeout(120);
      }
      return { climbs, chest, card };
    };
    // 1. 火島第 0 格：碼頭的潛水艇（全通後才有）→ 問 → 下潛 → 深海 → 水島第 0 格
    await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#cross-sub .story-bang');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'five-fire-sub.png') });
    await tapMap('#cross-sub');
    await q.waitForSelector('#pilot-talk');
    assert.match(await q.locator('#pilot-talk').innerText(), /小路，坐伊格尼的潛水艇去水島嗎？[\s\S]*等一下[\s\S]*好，出發！/);
    await q.click('[data-cross=go]');
    await playCross('sub');
    assert.deepEqual((await st()).slice(0, 2), ['water', 0], '潛水艇到水島第 0 格');
    // 2. 水島第 0 格：發光的小樹洞 → 爬樹洞（測試 3 層）→ 木島第 0 格，今天第一次 ⭐3
    await q.waitForSelector('#cross-climb .story-bang');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'five-water-hole.png') });
    const s0 = (await st())[2];
    await tapMap('#cross-climb');
    await q.waitForSelector('#pilot-talk');
    assert.match(await q.locator('#pilot-talk').innerText(), /爬樹洞去木島嗎？（今天第一次爬到頂送 ⭐3）/);
    await q.click('[data-cross=go]');
    const cl = await playCross('climb');
    assert.equal(cl.climbs, 3, '爬 3 層');
    assert.match(cl.card, /今天第一次爬樹洞成功[\s\S]*⭐ \+3/);
    assert.deepEqual(await st(), ['wood', 0, s0 + 3], '到木島第 0 格、⭐3');
    // 同一天再爬一次：只當交通
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'water'; s.setPlayerTile(cid, 0); s.save(); }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    await tapMap('#cross-climb');
    await q.waitForSelector('#pilot-talk');
    assert.match(await q.locator('#pilot-talk').innerText(), /今天已經拿過星星了，這次只當交通/);
    await q.click('[data-cross=go]');
    assert.equal((await playCross('climb')).card, '', '第 2 次沒有星星卡片');
    assert.deepEqual(await st(), ['wood', 0, s0 + 3]);
    // 3. 木島第 100 格（全通後）先二選一，再演選的那條路（12-15 家長）：選水島 → 樹洞溜滑梯結局；選金島 → 樹冠寶箱 → 金色隧道 → 金島第 0 格
    const toWood97 = async () => {
      await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'wood'; s.setPlayerTile(cid, 97); p.bag.d6 = 1; s.data.adventure.rolls = []; s.save(); }, kid);
      await q.goto(url + '#child-' + kid); await q.reload(); await q.evaluate(() => { window.__cgpStore.random = () => 0.99; }); await q.goto(url + '#map-' + kid);
      await q.click('.dice-btn.d6');
      await q.waitForSelector('#wood-choice', { timeout: 15000 });
      assert.equal(await q.$('#wood-ending'), null, '先問，還沒演結局');
    };
    await toWood97();
    assert.match(await q.locator('#wood-choice').innerText(), /走進樹洞去水島[\s\S]*爬上樹冠去金島/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'five-wood-choice.png') });
    await q.click('[data-wc=slide]');
    await q.waitForSelector('#wood-ending', { timeout: 5000 });
    assert.match(await q.locator('#wood-ending .we-line').innerText(), /海浪聲/, '選水島：從樹洞隧道溜滑梯演起');
    await toWood97();
    await q.click('[data-wc=canopy]');
    const cn = await playCross('canopy');
    assert.equal(cn.chest, 1, '點開寶箱');
    assert.deepEqual((await st()).slice(0, 2), ['gold', 0], '金色隧道到金島第 0 格');
    assert.equal(await q.$('#wood-ending'), null, '選金島：不演溜滑梯');
    await c.close();
    console.log('✔ 五島全通第 2 批：火島潛水艇 → 水島、水島爬樹洞 → 木島（每天第一次 ⭐3）、木島結局樹冠寶箱 → 金島');
  }

  // ---------- 2026-12-15 五島全通第 3 批 3a：逐格重玩（金島） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', replay: true, story: true });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小重' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.data.flags.tourSeen = true; s.data.flags.tipsDone = true;
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done';
      ['ore', 'rail', 'tower'].forEach((id) => { p.story[id] = '2026-12-01'; }); p.towerIntro = true; p.maxReached = 100; p.goldClears = 1; p.bag.d6 = 5;
      s.setPlayerTile(a.id, 2); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return [p.pos, p.coins, !!p.replayHold]; }, kid);
    await q.goto(url + '#map-' + kid);
    await q.evaluate(() => { window.__cgpStore.random = () => 5.5 / 6; });
    // 1. 擲 6：經過第 5 格「礦工求助」→ 停下來問 → 跳過 → 走完剩下 3 格
    await q.evaluate(() => { document.getElementById('toast').textContent = ''; });   // 清掉上一次的提示，closeEv 才不會看到舊的
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    assert.match(await q.locator('#replay-ask').innerText(), /小重，要重玩「礦工求助」嗎？[\s\S]*⭐3[\s\S]*🪙6[\s\S]*跳過，繼續走[\s\S]*重玩/);
    assert.deepEqual(await st(), [5, 0, true], '停在第 5 格');
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'replay-ask.png') });
    await q.click('[data-replay=skip]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 8 && !document.body.classList.contains('pawn-acting'), kid, { timeout: 10000 });
    assert.deepEqual(await st(), [8, 0, false], '跳過：走完剩下步數');
    // 2. 第 77 格擲 5：經過第 80 格「能源主塔」→ 重玩 → 塔變暗、充電、亮起 → 選 🪙6 → 走完剩下 2 格
    const closeEv = async (n) => {   // 等移動流程整個跑完（最後的提示或停下那格的事件視窗），事件視窗按掉
      await q.waitForFunction((t) => !!document.querySelector('#confirm[open]') || document.getElementById('toast').textContent.indexOf('停在第 ' + t + ' 格') >= 0, n, { timeout: 10000 });
      if (await q.$('#confirm[open]')) await q.click('#confirm [data-yes]');
    };
    await closeEv(8);
    await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 77); s.save(); s.random = () => 4.5 / 6; }, kid);
    await q.goto(url + '#home'); await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#gold-tower.lit');
    await q.evaluate(() => { document.getElementById('toast').textContent = ''; });   // 清掉上一次的提示，closeEv 才不會看到舊的
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    assert.match(await q.locator('#replay-ask').innerText(), /能源主塔/);
    await q.click('[data-replay=play]');
    await q.waitForSelector('#charge-panel', { timeout: 10000 });
    assert.equal(await q.locator('#gold-tower.lit').count(), 0, '重玩：塔先變暗');
    for (let k = 0; k < 10; k++) await q.click('#charge-btn');
    await q.waitForSelector('#replay-reward', { timeout: 15000 });
    assert.match(await q.locator('#replay-reward').innerText(), /「能源主塔」又完成一次了[\s\S]*能量星星 ×3[\s\S]*島嶼幣 ×6/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'replay-reward.png') });
    await q.click('[data-reward=coin]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 82 && !document.body.classList.contains('pawn-acting'), kid, { timeout: 10000 });
    assert.deepEqual(await st(), [82, 6, false], '島嶼幣 +6、走完剩下 2 格');
    assert.equal(await q.locator('#gold-tower.lit').count(), 1, '塔又亮了');
    // 3. 今天問過：再經過不問
    await closeEv(82);
    await q.evaluate((cid) => { const s = window.__cgpStore; s.setPlayerTile(cid, 77); s.save(); }, kid);
    await q.goto(url + '#home'); await q.goto(url + '#map-' + kid);
    await q.evaluate(() => { window.__cgpStore.random = () => 4.5 / 6; });
    await q.evaluate(() => { document.getElementById('toast').textContent = ''; });   // 清掉上一次的提示，closeEv 才不會看到舊的
    await q.click('.dice-btn.d6');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 82, kid, { timeout: 10000 });
    assert.equal(await q.$('#replay-ask'), null, '今天問過不再問');
    // 4. 第 28 格擲 4：經過第 30 格「礦車轉軌道」→ 重玩劇情（齒輪叔叔站出來、轉轍器開場＋任務版 2 關）→ 選 ⭐3
    await closeEv(82);
    const s0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 28); s.save(); }, kid);
    await q.goto(url + '#home'); await q.goto(url + '#map-' + kid);
    await q.evaluate(() => { window.__cgpStore.random = () => 3.5 / 6; });
    await q.evaluate(() => { document.getElementById('toast').textContent = ''; });   // 清掉上一次的提示，closeEv 才不會看到舊的
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    assert.match(await q.locator('#replay-ask').innerText(), /礦車轉軌道/);
    await q.evaluate(() => { window.__cgpRailFast = 4; });
    await q.click('[data-replay=play]');
    await q.waitForSelector('#railgame.rg-switch1', { timeout: 15000 });
    assert.equal(await q.locator('.story-guide[data-story=rail]').count(), 1, '重玩：齒輪叔叔站出來');
    await railAuto(q);
    await q.waitForSelector('[data-testid=rg-start]', { timeout: 10000 });
    await railAuto(q);
    await q.waitForSelector('#scene-art.solved', { timeout: 8000 });
    await q.click('#scene-ok');
    await q.waitForSelector('#replay-reward', { timeout: 20000 });
    await q.click('[data-reward=star]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 32, kid, { timeout: 10000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid), s0 + 3, '選 ⭐3');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).story.rail, kid), '2026-12-01', '任務紀錄不變');
    await c.close();
    console.log('✔ 五島全通第 3 批 3a：逐格重玩（經過已完成任務格停下問、跳過走完剩下步數、重玩能源塔選島嶼幣、重玩礦車轉轍選星星、今天不再問）');
  }
  // ---------- 2026-12-16 五島全通第 3 批 3b：逐格重玩（水島、火島） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', replay: true, story: true, wood: true, water: true, fire: true });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小水' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.data.flags.tourSeen = true; s.data.flags.tipsDone = true;
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done';
      p.island = 'water'; p.islandClears.water = 1; Object.assign(p.water, { welcomed: true, rulesSeen: true, bucket: true, bottle: true });
      p.story.memo = '2026-12-01'; p.maxReached = 100; p.bag.d6 = 5;
      s.setPlayerTile(a.id, 6); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return [p.island, p.pos, p.coins, !!p.replayHold]; }, kid);
    await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#pawn');
    await q.evaluate(() => { window.__cgpStore.random = () => 2.5 / 6; document.getElementById('toast').textContent = ''; });
    // 1. 水島第 6 格擲 3：經過第 8 格「神祕紙條」→ 重玩拼圖 → 選 ⭐3 → 走到第 9 格
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    assert.deepEqual(await st(), ['water', 8, 0, true], '水島：停在第 8 格問');
    const s0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid);
    await q.click('[data-replay=play]');
    for (let t = 0; t < 40 && !(await q.$('.memo-piece')); t++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]').catch(() => {}); await q.waitForTimeout(250); }   // 對話點完開拼圖
    for (let k = 0; k < 20; k++) { await q.click('.memo-piece[data-piece="' + k + '"]'); await q.click('.memo-slot[data-slot="' + k + '"]'); }
    await q.waitForSelector('#scene-ok');
    await q.click('#scene-ok');
    for (let t = 0; t < 40 && !(await q.$('#replay-reward')); t++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]').catch(() => {}); await q.waitForTimeout(250); }   // 拼完的對話點完 → 選獎勵
    await q.click('[data-reward=star]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 9 && !document.body.classList.contains('pawn-acting'), kid, { timeout: 10000 });
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), kid), s0 + 3, '水島重玩選 ⭐3');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).story.memo, kid), '2026-12-01', '任務紀錄不變');
    // 2. 火島第 78 格擲 4：經過第 80 格「伊格尼和火箭」三天一組 → 問的時候提醒比較長 → 跳過 → 第 82 格
    await q.waitForFunction(() => !document.getElementById('water-talk') && !document.querySelector('#replay-reward'), null, { timeout: 8000 });
    if (await q.$('#confirm[open]')) await q.click('#confirm [data-yes]');
    await q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); p.island = 'fire'; p.islandClears.fire = 1; p.fire.intro = true; p.fire.friend = true; p.fire.block = true; for (let n = 1; n <= 100; n++) p.fire.seen['n' + n] = true;
      ['otis', 'farm', 'dongdong', 'igniDay1', 'igniDay2', 'igniDay3'].forEach((id) => { p.story[id] = '2026-12-01'; }); s.data.adventure.rolls = []; s.setPlayerTile(cid, 78); s.save(); s.random = () => 3.5 / 6; }, kid);
    await q.goto(url + '#home'); await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#pawn');
    await q.waitForTimeout(800);
    await q.evaluate(() => { document.getElementById('toast').textContent = ''; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    assert.match(await q.locator('#replay-ask').innerText(), /小水，要重玩「伊格尼和火箭」嗎？[\s\S]*一次演完，比較長/);
    assert.deepEqual(await st(), ['fire', 80, 0, true], '火島：停在第 80 格問');
    await q.click('[data-replay=skip]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 82 && !document.body.classList.contains('pawn-acting'), kid, { timeout: 10000 });
    assert.deepEqual(await st(), ['fire', 82, 0, false], '跳過：走完剩下步數');
    await c.close();
    console.log('✔ 五島全通第 3 批 3b：逐格重玩（水島重玩拼圖選星星、火島三天一組提醒比較長、跳過走完剩下步數）');
  }
  // ---------- 2026-12-16 五島全通第 3 批 3c：逐格重玩（土島） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', replay: true, story: true, wood: true, water: true, fire: true });
    await c.addInitScript(() => { window.__cgpFireOpen = true; window.__cgpEarthOpen = true; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    const talkUntil = async (sel) => { for (let i = 0; i < 150 && !(await q.$(sel)); i++) { if (await q.$('#water-talk [data-talk]')) await q.click('#water-talk [data-talk]:last-child', { timeout: 3000 }).catch(() => {}); await q.waitForTimeout(80); } assert.ok(await q.$(sel), '等到 ' + sel); };
    await q.goto(url);
    const kid = await q.evaluate(() => { const s = window.__cgpStore, a = s.addChild({ name: '小土' }), it = s.addItem({ kind: 'bonus', name: '大', points: 100 });
      s.data.flags.tourSeen = true; s.data.flags.tipsDone = true;
      s.recordItem(a.id, it.id); s.settleToday(a.id); const p = s.getPlayer(a.id); p.tutorial = 'done'; p.island = 'earth'; p.islandClears.earth = 1;
      ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'list65', 'market65', 'cookPrep', 'cookClass', 'resto1', 'resto2', 'resto3', 'trip1', 'trip2', 'trip3', 'trip4', 'trip5'].forEach((k) => { p.story[k] = '2026-12-01'; });
      p.earth = { intro: true, base: true, seen: {}, market: {}, split: true };
      for (let i = 0; i <= 100; i++) p.earth.seen['n' + i] = true;
      p.maxReached = 99; p.bag.d6 = 9; p.bag.shield = 0; s.setPlayerTile(a.id, 0); s.save(); return a.id; });
    const st = () => q.evaluate((cid) => { const s = window.__cgpStore, p = s.getPlayer(cid); return [p.island, p.pos, p.coins, !!p.replayHold]; }, kid);
    await q.goto(url + '#child-' + kid); await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#pawn');
    await q.waitForTimeout(800);
    // 1. 第 0 格出發：先問「火星前進基地」→ 跳過 → 走完 3 步
    await q.evaluate(() => { window.__cgpStore.random = () => 2.5 / 6; document.getElementById('toast').textContent = ''; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    assert.match(await q.locator('#replay-ask').innerText(), /小土，要重玩「火星前進基地」嗎？/);
    assert.deepEqual(await st(), ['earth', 0, 0, true], '停在第 0 格問');
    await q.click('[data-replay=skip]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 3 && !document.body.classList.contains('pawn-acting'), kid, { timeout: 10000 });
    // 2. 第 43 格擲 2：停在第 45 格「學院外遇見萊莫」→ 重玩對話 → 選 🪙6
    await q.waitForFunction(() => !!document.querySelector('#confirm[open]') || document.getElementById('toast').textContent.indexOf('停在第 3 格') >= 0, null, { timeout: 10000 });   // 等移動流程跑完
    if (await q.$('#confirm[open]')) await q.click('#confirm [data-yes]');
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 43); s.save(); s.random = () => 1.5 / 6; }, kid);
    await q.goto(url + '#home'); await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#pawn');
    await q.waitForTimeout(800);
    await q.evaluate(() => { document.getElementById('toast').textContent = ''; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    assert.match(await q.locator('#replay-ask').innerText(), /學院外遇見萊莫/);
    await q.click('[data-replay=play]');
    await talkUntil('#replay-reward');
    await q.click('[data-reward=coin]');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 45 && !document.body.classList.contains('pawn-acting'), kid, { timeout: 10000 });
    assert.deepEqual(await st(), ['earth', 45, 6, false], '島嶼幣 +6');
    assert.equal(await q.evaluate((cid) => window.__cgpStore.getPlayer(cid).story.lemoMeet, kid), '2026-12-01', '任務紀錄不變');
    // 3. 第 48 格擲 2：停在第 50 格重玩超市 → 中途離開 → 不給獎勵
    await q.waitForTimeout(500);
    for (let t = 0; t < 10 && (await q.$('#confirm[open], #water-talk')); t++) { if (await q.$('#confirm[open]')) await q.click('#confirm [data-yes]'); else await q.click('#water-talk [data-talk]:last-child', { timeout: 3000 }).catch(() => {}); await q.waitForTimeout(300); }
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 48); s.save(); s.random = () => 1.5 / 6; }, kid);
    await q.goto(url + '#home'); await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#pawn');
    await q.waitForTimeout(800);
    await q.evaluate(() => { document.getElementById('toast').textContent = ''; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    await q.click('[data-replay=play]');
    await talkUntil('#market [data-a=exit]');
    await q.$eval('#market [data-a=exit]', (b) => b.click());   // 對話框蓋在上面：直接按離開
    for (let t = 0; t < 20 && (await q.$('#market')); t++) { const y = await q.$('#market [data-a=yes], #market [data-a=leave], #confirm[open] [data-yes]'); if (y) await y.click().catch(() => {}); await q.waitForTimeout(300); }
    await q.waitForFunction(() => document.getElementById('toast').textContent.indexOf('下次經過再來重玩吧') >= 0, null, { timeout: 10000 });
    assert.equal(await q.$('#replay-reward'), null, '中途離開不給獎勵');
    await q.waitForFunction((cid) => window.__cgpStore.getPlayer(cid).pos === 50 && !document.body.classList.contains('pawn-acting'), kid, { timeout: 10000 });
    assert.deepEqual(await st(), ['earth', 50, 6, false]);
    // 4. 第 96 格擲 1：停在第 97 格「四島之旅」→ 2026-12-16 改成選一頁重做（特產 ×3）→ 選水島頁 → 中途闔上書不給特產
    await q.waitForTimeout(500);
    for (let t = 0; t < 10 && (await q.$('#confirm[open], #water-talk')); t++) { if (await q.$('#confirm[open]')) await q.click('#confirm [data-yes]'); else await q.click('#water-talk [data-talk]:last-child', { timeout: 3000 }).catch(() => {}); await q.waitForTimeout(300); }
    await q.evaluate((cid) => { const s = window.__cgpStore; s.data.adventure.rolls = []; s.setPlayerTile(cid, 96); s.save(); s.random = () => 0.5 / 6; }, kid);
    await q.goto(url + '#home'); await q.goto(url + '#map-' + kid);
    await q.waitForSelector('#pawn');
    await q.waitForTimeout(800);
    await q.evaluate(() => { document.getElementById('toast').textContent = ''; });
    await q.click('.dice-btn.d6');
    await q.waitForSelector('#replay-ask', { timeout: 10000 });
    assert.match(await q.locator('#replay-ask').innerText(), /小土，要重玩「四島之旅」嗎？選尋寶書的一頁重新走一次，可以拿到那座島的特產 ×3！/);
    assert.doesNotMatch(await q.locator('#replay-ask').innerText(), /比較長|🪙6/);
    assert.deepEqual(await st(), ['earth', 97, 6, true], '停在第 97 格問');
    await q.click('[data-replay=play]');
    await q.waitForSelector('#trip-pick');
    assert.equal(await q.locator('#trip-pick [data-page]:not([data-page="-1"])').count(), 4, '四頁可以選');
    assert.match(await q.locator('#trip-pick').innerText(), /火山香料 0\/9[\s\S]*章魚 0\/9[\s\S]*榛果 0\/9[\s\S]*紅茶包 0\/9・🟡 黃金珍珠 0\/9/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'trip-pick.png') });
    await q.click('#trip-pick [data-page="1"]');
    await q.waitForSelector('[data-testid=bk-roll]', { timeout: 15000 });
    assert.match(await q.locator('[data-testid=bk-left]').innerText(), /重玩：骰子不限次數/);
    assert.equal(await q.locator('[data-testid=book]').getAttribute('data-page'), 'water', '只開水島頁');
    await q.click('[data-testid=bk-close]');
    await q.waitForFunction(() => !document.querySelector('[data-testid=book]'), null, { timeout: 10000 });
    await q.waitForFunction((cid) => !window.__cgpStore.getPlayer(cid).replayHold, kid, { timeout: 10000 });
    assert.deepEqual(await q.evaluate((cid) => { const p = window.__cgpStore.getPlayer(cid); return [p.pos, p.coins, p.specials.octo]; }, kid), [97, 6, 0], '中途闔上書：沒有特產');
    await c.close();
    console.log('✔ 五島全通第 3 批 3c：逐格重玩（土島第 0 格出發前先問、跳過走完；第 45 格重玩遇見萊莫選島嶼幣；第 50 格重玩超市中途離開不給獎勵；第 97 格四島之旅選一頁重做、中途闔上書沒有特產）');
  }
  // ---------- 2026-12-16 金島第 53 格：齒輪小屋重玩小齒起床（尋寶書金島頁做過才有；寶箱每天 1 個） ----------
  {
    const c = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', story: true });
    await c.addInitScript(() => { window.__cgpWakeFast = true; window.__cgpWakeWait = 0.6; window.__cgpWakePlan = { green: ['face', 'shoes'], refuse: [] }; });
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(url);
    const id = await q.evaluate(() => { const s = window.__cgpStore; const a = s.addChild({ name: '小起' }); const it = s.addItem({ kind: 'bonus', name: '大', points: 100 }); s.recordItem(a.id, it.id); s.settleToday(a.id);
      s.data.flags.tourSeen = true; s.data.flags.tipsDone = true;
      const p = s.getPlayer(a.id); p.tutorial = 'done'; ['ore', 'rail', 'meal', 'trip4'].forEach((k) => { p.story[k] = '2026-12-01'; }); p.gearHouse.giftDone = '2026-12-01'; p.towerIntro = true;
      s.setPlayerTile(a.id, 60); p.maxReached = 60; s.save(); return a.id; });
    const tapHouse = () => q.evaluate(() => { const el = document.getElementById('gear-house'), o = { bubbles: true, pointerId: 7, clientX: 10, clientY: 10, isPrimary: true };
      const v = document.getElementById('map-view'); v.setPointerCapture = () => {};
      el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); });
    const chest = () => q.evaluate((cid) => window.__cgpStore.getPlayer(cid).bag.chest, id);
    await q.goto(url + '#map-' + id); await q.waitForSelector('#pawn'); await q.waitForTimeout(600);
    const c0 = await chest(), s0 = await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id);
    await tapHouse();
    await q.waitForSelector('#gear-pick', { timeout: 10000 });
    assert.match(await q.locator('#gear-pick').innerText(), /小起，你來啦！[\s\S]*陪小齒吃飯[\s\S]*幫小齒起床出門[\s\S]*完成送 🧰 一般寶箱[\s\S]*下次再來/);
    if (SHOT_DIR) await q.screenshot({ path: path.join(SHOT_DIR, 'gear-pick.png') });
    await q.click('[data-gp=wake]');
    await q.waitForSelector('#wake', { timeout: 10000 });
    const o = { dawdle: 0 };
    for (let k = 0; k < 400 && await wakeStep(q, o); k++);
    await q.waitForFunction(() => !document.getElementById('wake') && !document.body.classList.contains('pawn-acting'), null, { timeout: 15000 });
    assert.match(await q.textContent('#toast'), /出門！[\s\S]*一般寶箱/);
    assert.deepEqual([await chest() - c0, await q.evaluate((cid) => window.__cgpStore.getStarBalance(cid), id) - s0], [1, 0], '一般寶箱 +1、不給星星');
    // 同一天再點：起床的寶箱拿過了；選「下次再來」
    await tapHouse();
    await q.waitForSelector('#gear-pick', { timeout: 10000 });
    assert.match(await q.locator('[data-gp=wake]').innerText(), /今天的寶箱拿過了/);
    assert.match(await q.locator('[data-gp=meal]').innerText(), /完成送 🧰 一般寶箱/, '吃飯的寶箱另外算');
    await q.click('[data-gp=later]');
    await q.waitForSelector('#gear-pick', { state: 'detached' });
    assert.equal(await chest() - c0, 1);
    await c.close();
    console.log('✔ 金島第 53 格齒輪小屋：重玩小齒起床（選吃飯或起床、完成送一般寶箱每天 1 個、和吃飯各算各的、不給星星）');
  }

  assert.deepEqual(errors, [], '頁面不得出現 JS 錯誤或原生對話框');
  await browser.close();
  server.close();
  console.log('全部 E2E 測試通過');
}

main().catch((e) => { console.error(e); process.exit(1); });
