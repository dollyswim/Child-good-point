// 飛行學院：App 的飛行關卡（2026-12-05，土島版試玩）。
// 由家長提供的 V0.3 原型 app.js 改寫成 App 模組：
// - 飛行手感（gentle-turn-1）、三座金環、彩虹隧道判定、飛機模型都沿用原型（flight.js、tunnel.js、aircraft.js 原樣）。
// - 流程照原型 V0.3：開始 → 全螢幕（可略過）→ 飛行準備（可試搖桿，飛機不動、不計時）→ 倒數 3、2、1 → 飛行。
// - 錯過金環或飛出隧道：從這一段重試，已通過的金環保留；不扣星、不限次數。
// - 和原型不同：畫面由這支程式自己建立，可以重複開關；關掉時移除所有事件監聽器、釋放 3D 資源。
// - 測試模式（opts.test）才顯示 FPS 面板和「匯出紀錄」，孩子平常看不到。
// 用法：import('js/flight/game.js').then(m => m.open({ test, replay })) → Promise<結果>
import * as THREE from '../vendor/three-0.160.1.module.min.js';
import {createWorld} from './world.js';
import {createCritters} from './critters.js';   // 2026-12-08 會動的分心的東西（3D 黏土風）
import {createAircraft} from './aircraft.js';
import {makeCourse, createFlight, stepFlight, retryFlight, guidance, livesLeft, rescueFlight, chestKept} from './flight.js';
import {createRunRecord} from './record.js';

const STAGES = ['紅土高原', '峽谷瀑布', '彩虹隧道'];
// 三種模式，名稱比照火山隧道快車（2026-12-05 家長：統一）
// 主線任務版＝小孩版難度＋阿翔遠端遙控；一般挑戰版＝小孩版難度；王者挑戰版＝大人版難度（原型）
export const MODES = Object.freeze({
  story: Object.freeze({name: '主線任務版', level: 'kid', assist: true, chest: null}),
  // 2026-12-06 家長：比照火山隧道快車，一般挑戰 3 次、王者挑戰 5 次機會；最後一次失敗由阿翔救援到終點
  challenge: Object.freeze({name: '一般挑戰版', level: 'kid', assist: false, chest: 'chest', lives: 3}),
  king: Object.freeze({name: '👑 王者挑戰版', level: 'adult', assist: false, chest: 'mystery', lives: 5})
});
// 空中寶箱圖（和火山隧道快車同一套）
const CHEST_IMG = {chest: 'images/chest.webp', mystery: 'images/fire/tunnel/mystery_chest.webp'};
const CHEST_NAME = {chest: '一般寶箱', mystery: '神祕寶箱'};
const clamp = THREE.MathUtils.clamp;
let opened = null;   // 同一時間只開一個

const CSS = `
#flight-game{position:fixed;inset:0;z-index:9000;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;
  background:linear-gradient(180deg,#b9a8dc 0%,#d9b9d6 22%,#f3cfae 48%,#f2d9c2 100%);color:#fff8ec;font-family:inherit}
#flight-game .cgf-view,#flight-game .cgf-view canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
#flight-game button{font:inherit;cursor:pointer}
#flight-game .cgf-top{position:absolute;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);display:flex;flex-direction:column;gap:8px;pointer-events:none}
#flight-game .cgf-row{display:flex;align-items:center;gap:8px}
#flight-game .cgf-pill{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 14px;border-radius:20px;background:#6b3b2bd9;font-weight:800;font-size:16px}
#flight-game .cgf-pause{pointer-events:auto;margin-left:auto;width:44px;height:44px;border-radius:50%;border:2px solid #fff3dc99;background:#6b3b2bd9;color:#fff;font-size:16px;font-weight:900}
#flight-game .cgf-bar{display:flex;align-items:center;gap:10px;height:30px;padding:0 12px;border-radius:16px;background:#6b3b2bc7;font-weight:800;font-size:14px}
#flight-game .cgf-track{flex:1;height:8px;border-radius:4px;background:#ffffff40;overflow:hidden}
#flight-game .cgf-track b{display:block;height:100%;width:0;background:#ffd36b;border-radius:4px}
#flight-game .cgf-guide{align-self:flex-start;padding:7px 12px;border-radius:14px;background:#6b3b2bc7;font-size:14px;line-height:1.5}
#flight-game .cgf-guide b{color:#ffd36b;font-size:16px}
#flight-game .cgf-toast{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 150px);transform:translateX(-50%);padding:8px 18px;border-radius:20px;background:#3f7a52e6;font-weight:900;font-size:17px;pointer-events:none;white-space:nowrap}
#flight-game .cgf-diag{position:absolute;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 196px);padding:8px 12px;border-radius:12px;background:#2b2b2bcc;font:12px/1.6 ui-monospace,monospace;pointer-events:none}
#flight-game .cgf-diag dl{display:grid;grid-template-columns:1fr 1fr;gap:0 14px;margin:4px 0 0}
#flight-game .cgf-diag div{display:flex;justify-content:space-between}#flight-game .cgf-diag dd{margin:0}
#flight-game .cgf-joy{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 34px);width:150px;height:150px;margin-left:-75px;border-radius:50%;
  background:radial-gradient(circle,#ffffff2e 0 40%,#6b3b2b66 41%);border:3px solid #fff3dccc;touch-action:none}
#flight-game .cgf-joy:before,#flight-game .cgf-joy:after{content:"";position:absolute;left:50%;top:50%;background:#fff3dc55;transform:translate(-50%,-50%)}
#flight-game .cgf-joy:before{width:70%;height:2px}#flight-game .cgf-joy:after{width:2px;height:70%}
#flight-game .cgf-stick{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;background:#fff1cf;box-shadow:0 3px 0 #c98f52;pointer-events:none}
#flight-game .cgf-joylabel{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);text-align:center;font-size:13px;font-weight:700;text-shadow:0 1px 2px #6b3b2b;pointer-events:none}
#flight-game .cgf-feedback{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 196px);transform:translateX(-50%);padding:6px 16px;border-radius:18px;background:#6b3b2bd9;font-weight:800;pointer-events:none;white-space:nowrap}
#flight-game .cgf-card{position:absolute;left:14px;right:14px;top:calc(env(safe-area-inset-top,0px) + 16px);max-width:460px;margin:0 auto;padding:18px 20px;border-radius:20px;background:#fff7ea;color:#5a3424;box-shadow:0 6px 20px #6b3b2b55}
#flight-game .cgf-card h2{margin:0 0 6px;font-size:23px}
#flight-game .cgf-card p{margin:6px 0;line-height:1.55}
#flight-game .cgf-card ul{margin:8px 0;padding:0;list-style:none}
#flight-game .cgf-card li{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px dashed #e3c7a8}
#flight-game .cgf-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
#flight-game .cgf-btn{min-height:46px;padding:0 20px;border-radius:24px;border:0;background:#ffd36b;color:#5a3424;font-weight:900;font-size:17px;box-shadow:0 3px 0 #d39a3d}
#flight-game .cgf-btn:disabled{opacity:.5}
#flight-game .cgf-btn.sub{background:#f1e2cf;box-shadow:0 3px 0 #d6bc9c;font-size:15px}
#flight-game .cgf-count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:120px;font-weight:900;color:#fff;text-shadow:0 4px 0 #c46e48,0 0 24px #6b3b2b;pointer-events:none}
#flight-game .cgf-shade{position:absolute;inset:0;background:#3b201566}
#flight-game .cgf-modal .cgf-card{top:50%;transform:translateY(-50%)}
#flight-game .cgf-levels{display:flex;flex-direction:column;gap:8px;margin:10px 0 4px}
#flight-game .cgf-level{min-height:52px;padding:6px 14px;border-radius:16px;border:3px solid #ead3b6;background:#fff;color:#5a3424;font-weight:900;font-size:18px}
#flight-game .cgf-level[aria-pressed=true]{border-color:#e9a23b;background:#fff1c9}
#flight-game .cgf-arrow{position:absolute;width:86px;height:86px;margin:-43px 0 0 -43px;pointer-events:none;filter:drop-shadow(0 3px 4px #0006);animation:cgfNudge .7s ease-in-out infinite}
#flight-game .cgf-arrow svg{width:100%;height:100%;display:block}
#flight-game .cgf-arrow.right{left:calc(100% - 64px);top:50%;--r:0deg}
#flight-game .cgf-arrow.left{left:64px;top:50%;--r:180deg}
#flight-game .cgf-arrow.up{left:50%;top:250px;--r:-90deg}
#flight-game .cgf-arrow.down{left:50%;top:calc(100% - 280px);--r:90deg}
@keyframes cgfNudge{0%,100%{transform:rotate(var(--r)) translateX(-6px)}50%{transform:rotate(var(--r)) translateX(8px)}}
#flight-game .cgf-drift{position:absolute;left:50%;top:44%;transform:translateX(-50%);padding:8px 18px;border-radius:20px;background:#b8741ee6;font-weight:900;font-size:20px;pointer-events:none;white-space:nowrap}
#flight-game .cgf-assist{position:absolute;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 200px);display:flex;align-items:center;gap:10px;max-width:420px;margin:0 auto;padding:8px 14px;border-radius:18px;background:#2f6f8fe6;font-weight:900;font-size:17px;pointer-events:none}
#flight-game .cgf-assist i{flex:none;width:52px;height:52px;border-radius:50%;border:2px solid #fff;background:#fff url(images/gold/pilot2.webp) no-repeat -14px 2px/84px auto}   /* 2026-12-05 家長：頭像要對準阿翔的臉 */
#flight-game .cgf-nini{background:#8a4fa3e6}
#flight-game .cgf-pilot{position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 150px);padding:4px 14px;border-radius:14px;background:#8a4fa3d9;color:#fff;font-weight:900;font-size:15px;pointer-events:none;white-space:nowrap}
#flight-game .cgf-pilot.me{background:#e8862fe6;animation:cgfPulse .8s ease-in-out infinite alternate}
@keyframes cgfPulse{to{transform:translateX(-50%) scale(1.08)}}
#flight-game .cgf-fw{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#flight-game .cgf-fw i{position:absolute;width:13px;height:13px;border-radius:50%;opacity:0;animation:cgfFw 1.2s ease-out forwards;box-shadow:0 0 8px currentColor}
@keyframes cgfFw{0%{opacity:1;transform:translate(0,0) scale(1.2)}70%{opacity:1}100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) + 30px)) scale(.6)}}
#flight-game .cgf-arrive{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);padding:12px 26px;border-radius:24px;border:3px solid #fff;background:#3f8f5af2;color:#fff;font-weight:900;font-size:30px;white-space:nowrap;pointer-events:none;box-shadow:0 8px 20px #0005;animation:cgfPop .4s ease-out}
@keyframes cgfPop{from{transform:translate(-50%,-50%) scale(.4)}}
#flight-game .cgf-turn{position:absolute;left:50%;top:63%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 40px);padding:10px 20px;border-radius:22px;border:3px solid #fff;background:#ffd84df2;color:#5a3a10;font-weight:900;font-size:24px;line-height:1.3;text-align:center;pointer-events:none;box-shadow:0 6px 16px #0004;animation:cgfPulse .7s ease-in-out infinite alternate}   /* 2026-12-08 家長：換孩子修回航線的提醒用獨立的大泡泡 */
#flight-game .cgf-nini i{background:#fff url(images/earth/npc/nini_peek.webp) no-repeat center 30%/140%}   /* 2026-12-06 尼尼正式圖（探頭圖只有頭） */
#flight-game .cgf-nini i.ax{background:#fff url(images/gold/pilot2.webp) no-repeat -14px 2px/84px auto}   /* 2026-12-08 家長：阿翔說的話用阿翔的頭像 */
#flight-game .cgf-nini i.me{background:#fff no-repeat center 18%/cover;display:flex;align-items:center;justify-content:center;font-size:22px}   /* 孩子說的話用孩子的角色 */
#flight-game .cgf-nini.ax{background:#2f6f8fe6}
#flight-game .cgf-nini.me{background:#c9762ee6}
#flight-game .cgf-cheer{font-weight:900;color:#ffe29a}
#flight-game [hidden]{display:none!important}
`;

function injectStyle() {
  if (document.getElementById('cgf-style')) return;
  const st = document.createElement('style'); st.id = 'cgf-style'; st.textContent = CSS;
  document.head.appendChild(st);
}

// 場景裡所有幾何、材質、貼圖（離開時一起釋放；測試面板也用來算記憶體）
function sceneInventory(scene) {
  const geometries = new Set(), materials = new Set(), textures = new Set(), arrays = new Set();
  for (const obj of Array.from(scene.children)) obj.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    for (const attr of [node.instanceMatrix, node.instanceColor]) if (attr) arrays.add(attr.array);
    if (node.material) for (const m of [].concat(node.material)) materials.add(m);
  });
  for (const g of geometries) {
    for (const a of Object.values(g.attributes)) arrays.add(a.array ?? a.data.array);
    if (g.index) arrays.add(g.index.array);
  }
  for (const m of materials) for (const entry of Object.values(m)) if (entry?.isTexture) textures.add(entry);
  const geometryBytes = [...arrays].reduce((sum, a) => sum + a.byteLength, 0);
  const textureBytes = [...textures].reduce((sum, tex) => sum + tex.image.width * tex.image.height * 4, 0);
  return {geometries, materials, textures, geometryBytes, textureBytes};
}
function disposeScene(scene) {
  const items = sceneInventory(scene);
  scene.traverse(o => { if (o.isInstancedMesh) o.dispose?.(); });
  for (const tex of items.textures) tex.dispose();
  for (const g of items.geometries) g.dispose();
  for (const m of items.materials) m.dispose();
  scene.clear();
}
function humanBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KiB';
  return (n / 1048576).toFixed(2) + ' MiB';
}
// 金環（照原型：金色圓環＋4 個白色標記＋編號牌）
function gateModel(scene, g, idx, shared) {
  const group = new THREE.Group();
  group.position.set(g.x, g.y, g.z);
  group.add(new THREE.Mesh(shared.ring, shared.gold));
  for (let i = 0; i < 4; i++) {
    const cuff = new THREE.Mesh(shared.cuff, shared.ivory);
    cuff.rotation.z = i * Math.PI / 2 - .095;
    group.add(cuff);
  }
  const sign = document.createElement('canvas'); sign.width = 128; sign.height = 64;
  const ctx = sign.getContext('2d');
  ctx.fillStyle = '#6b3b2b'; ctx.beginPath(); ctx.roundRect(2, 2, 124, 60, 28); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffe299'; ctx.stroke();
  ctx.fillStyle = '#fff2c0'; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'center';
  ctx.textBaseline = 'middle'; ctx.fillText(g.finish ? '終點' : '0' + (idx + 1), 64, 34);
  const tex = new THREE.CanvasTexture(sign); tex.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Mesh(shared.sign, new THREE.MeshBasicMaterial({map: tex, transparent: true}));
  badge.position.set(0, g.radius + .38, 0); group.add(badge);
  if (g.finish) finishFlags(group, g.radius);
  scene.add(group); return group;
}

// 2026-12-08 家長：終點要看得出來——最後一個金環兩側立黑白格子旗、上面掛格子橫幅（遠遠就看得到，一直顯示）
function finishFlags(group, r) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#2b2b2b' : '#ffffff'; x.fillRect(i * 8, j * 8, 8, 8); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
  const flagMat = new THREE.MeshBasicMaterial({map: tex, side: THREE.DoubleSide});
  const pole = new THREE.MeshLambertMaterial({color: 0xb78046});
  const poleGeo = new THREE.CylinderGeometry(.12, .12, r * 2 + 3, 8), flagGeo = new THREE.PlaneGeometry(2.6, 1.3);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(poleGeo, pole); p.position.set(s * (r + .55), .2, 0); group.add(p);
    const f = new THREE.Mesh(flagGeo, flagMat); f.position.set(s * (r + .55 + 1.3), r + .95, 0); f.rotation.y = s * .25; f.userData.wave = s; group.add(f);
  }
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(r * 2 + 1.1, .9), flagMat); banner.position.set(0, r + 1.25, -.05); group.add(banner);
  group.userData.flags = group.children.filter(m => m.userData.wave);
}

// 空中寶箱：面向鏡頭的寶箱圖（拿到前才顯示）
function chestSprite(scene, course, kind) {
  if (!kind) return null;
  const tex = new THREE.TextureLoader().load(CHEST_IMG[kind]);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false}));
  sprite.scale.set(2.4, 2.4, 1);
  sprite.position.set(course.chest.x, course.chest.y, course.chest.z);
  sprite.visible = false;
  scene.add(sprite);
  return sprite;
}

/**
 * 開啟飛行關卡。
 * @param {{test?:boolean, replay?:boolean, title?:string, mode?:'story'|'challenge'|'king', modes?:string[], sound?:boolean}} opts
 *   test：顯示 FPS 面板與匯出紀錄；replay：通關後可以「再飛一次」；mode：開始畫面預設選哪個模式；
 *   modes：開始畫面可以選哪些模式（預設三個都有；只有一個就不顯示選擇）；sound：偏離提示音。
 * @returns {Promise<{outcome:'completed'|'exited'|'error', won:boolean, rescued:boolean（機會用完由阿翔救援抵達，passed＝救援前自己通過的金環）, passed:number, retries:number, elapsed:number, mode:string, level:'kid'|'adult', assists:number, chestKind:'chest'|'mystery'|null, chest:0|1, sessionId:string|null, error?:string}>}
 */
// 訓練二結算：尼尼分心幾次、孩子自己修回幾次（其餘是阿翔幫忙拉回來）
function focusLine(n, fixed) {
  if (!n) return '';
  return '<p>👀 尼尼分心 ' + n + ' 次，' + (fixed >= n ? '你每次都自己把飛機修回航線了！' : fixed ? '你自己修回 ' + fixed + ' 次，其他是阿翔幫忙拉回來的。' : '阿翔幫忙拉回來了，下次試試自己用搖桿修回航線！') + '</p>';
}
export function open(opts = {}) {
  if (opened) return opened;
  injectStyle();
  opened = new Promise(resolve => run(opts, result => { opened = null; resolve(result); }));
  return opened;
}

function run(opts, done) {
  const testMode = !!opts.test;
  const el = document.createElement('div');
  el.id = 'flight-game'; el.setAttribute('role', 'application'); el.setAttribute('aria-label', '飛行學院');
  el.innerHTML =
    '<div class="cgf-view"></div>' +
    '<div class="cgf-top" hidden><div class="cgf-row"><span class="cgf-pill" data-f="stage"></span><button type="button" class="cgf-pause" data-f="pause" aria-label="暫停">❚❚</button></div>' +
    '<div class="cgf-bar"><span class="cgf-track"><b data-f="track"></b></span><span data-f="clock">00:00</span><span data-f="gates">0 / 3</span></div>' +
    '<div class="cgf-guide" data-f="guide"></div></div>' +
    '<div class="cgf-arrow" data-f="arrow" hidden><svg viewBox="0 0 100 100"><path d="M14 36h40V14l38 36-38 36V64H14z" fill="#ffd84d" stroke="#7a4a12" stroke-width="6" stroke-linejoin="round"/></svg></div>' +
    '<div class="cgf-drift" data-f="drift" hidden></div>' +
    '<div class="cgf-assist" data-f="assist" hidden><i role="img" aria-label="阿翔"></i><span data-f="assistText"></span></div>' +
    '<div class="cgf-pilot" data-f="pilot" hidden></div>' +
    '<div class="cgf-fw" data-f="fw" hidden></div><div class="cgf-arrive" data-f="arrive" hidden></div>' +
    '<div class="cgf-turn" data-f="turn" hidden>🕹️ 飛機偏掉了！<br>換你用搖桿修回航線！</div>' +
    '<div class="cgf-assist cgf-nini" data-f="nini" hidden><i role="img" aria-label="尼尼"></i><span data-f="niniText"></span></div>' +
    '<div class="cgf-toast" data-f="toast" hidden></div>' +
    '<div class="cgf-diag" data-f="diag" hidden></div>' +
    '<div class="cgf-feedback" data-f="feedback" hidden></div>' +
    '<div class="cgf-joy" data-f="joy" hidden aria-label="搖桿"><div class="cgf-stick" data-f="stick"></div></div>' +
    '<div class="cgf-joylabel" data-f="joylabel" hidden>左右轉彎・上下升降</div>' +
    '<div class="cgf-count" data-f="count" hidden></div>' +
    '<div class="cgf-card" data-f="prep" hidden><h2>🛩️ 飛行準備</h2><p data-f="note">正在準備飛行畫面……</p>' +
    '<p>👉 左右推搖桿：轉彎<br>👆 上下推搖桿：爬升、下降<br>✋ 放開搖桿：機身回平，照原本方向飛</p>' +
    '<div class="cgf-acts"><button type="button" class="cgf-btn" data-f="ready" disabled>準備好了，開始倒數</button><button type="button" class="cgf-btn sub" data-f="prepExit">離開</button></div></div>' +
    '<div class="cgf-modal" data-f="modal" hidden><div class="cgf-shade"></div><div class="cgf-card"><h2 data-f="mTitle"></h2><div data-f="mBody"></div><div class="cgf-acts" data-f="mActs"></div></div></div>';
  document.body.appendChild(el);
  const $ = name => el.querySelector('[data-f="' + name + '"]');

  // ---- 事件監聽：全部登記，離開時一次移除 ----
  const offs = [];
  function on(target, type, fn, o) { target.addEventListener(type, fn, o); offs.push(() => target.removeEventListener(type, fn, o)); }

  let state = 'home', session = null, frameId = 0, countdownTimer = 0, generation = 0;
  let runLog = null, lastRun = null, requestedMode = 'fullscreen', fullscreenSettled = false, sceneReady = false, closed = false, talking = false, talked = false;
  // 模式：孩子在開始畫面自己選（opts.modes 可限制能選哪些）
  // 飛行學院訓練關卡（opts.lesson）：固定一種玩法，不讓孩子選模式
  const MODE = opts.lesson ? {...MODES, lesson: Object.freeze({chest: null, assist: false, level: 'kid', ...opts.lesson})} : MODES;
  const modeList = opts.lesson ? ['lesson'] : (opts.modes || Object.keys(MODES)).filter(m => MODE[m]);
  if (!modeList.length) modeList.push('challenge');
  let mode = modeList.includes(opts.mode) ? opts.mode : modeList[0];
  let audio = null, lastBeep = 0;
  const input = {x: 0, y: 0, pointer: null};
  const keys = new Set();

  function setPhase(next) {
    state = next; el.dataset.phase = next;
    $('prep').hidden = next !== 'preparing';
    $('count').hidden = next !== 'countdown';
    const inGame = ['preparing', 'countdown', 'flying', 'paused', 'missed'].includes(next);
    $('joy').hidden = !inGame; $('joylabel').hidden = !inGame;
    $('feedback').hidden = next !== 'preparing';
    el.querySelector('.cgf-top').hidden = !['countdown', 'flying', 'paused', 'missed'].includes(next);
  }

  function newSession(renderer, startedAt) {
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xf2d9c2, 55, 190);   // 土島：暖色的霧（原型是淡綠 40～152；推遠一點讓紅岩看得到）
    const camera = new THREE.PerspectiveCamera(55, 1, .15, 230);
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0xd8a77a, 1.66));
    const sun = new THREE.DirectionalLight(0xffe6c4, 2.15);
    sun.position.set(-32, 50, 18); scene.add(sun);
    const course = makeCourse(MODE[mode].level);
    const route = p => { const v = course.point(p); return new THREE.Vector3(v.x, v.y, v.z); };
    const gates = course.gates;
    const world = createWorld(THREE, scene, route);
    const critters = createCritters(THREE, scene, world.ground);
    const aircraft = createAircraft(THREE); scene.add(aircraft.model);
    // 2026-12-06 家長：阿翔救援時機身罩上藍色防護罩（和火山隧道快車同一種：半透明藍色球）
    const shield = new THREE.Mesh(new THREE.SphereGeometry(2.7, 24, 16), new THREE.MeshBasicMaterial({color: 0x5ab4ff, transparent: true, opacity: 0, depthWrite: false}));
    shield.visible = false; aircraft.model.add(shield);
    aircraft.model.rotation.order = 'YXZ';
    const gateRadius = gates[0].radius;
    const shared = {
      ring: new THREE.TorusGeometry(gateRadius, .145, 8, 60),
      cuff: new THREE.TorusGeometry(gateRadius, .159, 8, 4, .19),
      sign: new THREE.PlaneGeometry(1.25, .625),
      gold: new THREE.MeshLambertMaterial({color: 0xf4b739, emissive: 0x553008, emissiveIntensity: .22}),
      ivory: new THREE.MeshLambertMaterial({color: 0xfff1b4})
    };
    const rings = gates.map((g, i) => gateModel(scene, {...g, finish: i === gates.length - 1}, i, shared));
    // 航線上的小光點：只是指路，沒有判定
    const trailGeometry = new THREE.IcosahedronGeometry(.19, 1);
    const trailMaterial = new THREE.MeshLambertMaterial({color: 0xffeab0, emissive: 0xf9a739, emissiveIntensity: .55});
    const lights = gates.map((g, i) => {
      const from = i ? gates[i - 1].at : 0;
      const count = Math.max(2, Math.floor((g.at - from) * 300 / 5.3));
      const mesh = new THREE.InstancedMesh(trailGeometry, trailMaterial, count);
      const matrix = new THREE.Matrix4();
      for (let j = 0; j < count; j++) {
        const point = course.point(from + (j + .65) * (g.at - from) / count);
        mesh.setMatrixAt(j, matrix.makeTranslation(point.x, point.y, point.z));
      }
      scene.add(mesh); return mesh;
    });
    const inventory = sceneInventory(scene);
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const stats = {fps: 0, averageFps: 0, frames: 0, drawCalls: 0, triangles: 0,
      geometryBytes: inventory.geometryBytes, textureBytes: inventory.textureBytes,
      loadMs: 0, pixelRatio: ratio, renderWidth: 0, renderHeight: 0,
      dprReductions: 0, slowFramesOver50ms: 0, longestFrameMs: 0,
      fullSeconds: 0, secondsAtLeast30Fps: 0, minFramesInFullSecond: null};
    return {scene, camera, world, critters, scenery: (opts.lesson && opts.lesson.scenery || []).map(e => ({...e, shown: false})), aircraft, shield, rings, lights, renderer, stats, startedAt, flight: createFlight(course, {assist: MODE[mode].assist, chest: MODE[mode].chest, distractions: MODE[mode].distractions, nini: MODE[mode].nini, lives: MODE[mode].lives}), mode, chestSprite: chestSprite(scene, course, MODE[mode].chest), wasAuto: false, lastDrift: null,
      wallTime: 0, target: new THREE.Vector3(), prev: 0, frameHistogram: new Uint32Array(501),
      secondBucket: 0, bucketFrames: 0, controlsUsed: {touch: 0, mouse: 0, pen: 0, keyboard: 0},
      pathHistory: [], sampleTime: 0, sampleFrames: 0, slowWindows: 0, cooldown: 0, toastUntil: 0, stage: -1,
      guidanceCache: null, guidanceAt: -1, hudSignature: '', lastCheckpoint: 0};
  }
  function resize() {
    if (!session) return;
    const {renderer, camera, stats} = session;
    const view = el.querySelector('.cgf-view');
    const width = Math.max(1, view.clientWidth), height = Math.max(1, view.clientHeight);
    renderer.setPixelRatio(stats.pixelRatio);
    renderer.setSize(width, height, false);
    stats.renderWidth = renderer.domElement.width; stats.renderHeight = renderer.domElement.height;
    camera.aspect = width / height; camera.updateProjectionMatrix();
    if (['paused', 'preparing', 'countdown', 'missed'].includes(state)) { renderer.render(session.scene, camera); session.critters.drawTop(renderer, camera); }
  }
  function steerAxes() {
    const key = (code, letter) => Number(keys.has(code) || keys.has(letter));
    const x = clamp(input.x + key('ArrowRight', 'd') - key('ArrowLeft', 'a'), -1, 1);
    const y = clamp(input.y + key('ArrowUp', 'w') - key('ArrowDown', 's'), -1, 1);
    const size = Math.max(1, Math.hypot(x, y));
    return {x: x / size, y: y / size};
  }
  // 飛機姿態與第三人稱攝影機（照原型：攝影機沿最近的飛行軌跡跟隨，隧道裡壓低鏡位）
  function pose(s, dt, snap = false) {
    const f = s.flight, p = f.progress, position = f.position;
    const forward = new THREE.Vector3(Math.sin(f.heading), 0, -Math.cos(f.heading));
    const aircraft = s.aircraft.model;
    aircraft.position.set(position.x, position.y, position.z);
    aircraft.rotation.set(f.pitch, -f.heading, f.bank, 'YXZ');
    const back = clamp(8.25 / Math.max(s.camera.aspect, .33), 8.1, 17.5);
    const trail = s.pathHistory;
    if (!trail.length) trail.push(aircraft.position.clone().addScaledVector(forward, -24));
    if (trail.at(-1).distanceToSquared(aircraft.position) > .55) trail.push(aircraft.position.clone());
    while (trail.length > 48) trail.shift();
    const cameraPos = aircraft.position.clone().addScaledVector(forward, -back);
    let current = aircraft.position, remaining = back;
    for (let i = trail.length - 1; i >= 0; i--) {
      const previous = trail[i], length = previous.distanceTo(current);
      if (length >= remaining && length > 0) { cameraPos.copy(current).lerp(previous, remaining / length); break; }
      remaining -= length; current = previous;
    }
    const cameraP = -cameraPos.z / 300;
    const interior = THREE.MathUtils.smoothstep(cameraP, .62, .68) * (1 - THREE.MathUtils.smoothstep(cameraP, .93, .98));
    cameraPos.y += THREE.MathUtils.lerp(back * .23 + 1.1, 2.25, interior);
    const follow = snap ? 1 : 1 - Math.exp(-dt * 8);
    s.camera.position.lerp(cameraPos, follow);
    if (interior > .01) {
      const center = f.course.point(-s.camera.position.z / 300);
      const dx = s.camera.position.x - center.x, dy = s.camera.position.y - center.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 4.65) {
        const scale = THREE.MathUtils.lerp(1, 4.65 / distance, interior);
        s.camera.position.x = center.x + dx * scale; s.camera.position.y = center.y + dy * scale;
      }
    }
    const look = aircraft.position.clone().addScaledVector(forward, 3.5);
    look.y += .8;
    s.target.lerp(look, follow); s.camera.lookAt(s.target);
    s.rings.forEach((ring, i) => { ring.visible = i === f.passed || (i === s.rings.length - 1 && f.passed < i); });
    const fin = s.rings[s.rings.length - 1].userData.flags; if (fin) fin.forEach(m => { m.rotation.y = m.userData.wave * (.25 + Math.sin(f.elapsed * 4 + m.userData.wave) * .2); });
    s.lights.forEach((mesh, i) => { mesh.visible = i === f.passed; });
    s.world.update(f.elapsed, p); s.aircraft.update(f.elapsed);
    s.critters.update(dt || 0, f.elapsed, position, f.course.point(p), s.camera);
    if (s.shield) {   // 救援防護罩：淡入後輕輕閃
      const want = f.rescue ? .32 + Math.sin(f.elapsed * 6) * .06 : 0, m = s.shield.material;
      m.opacity += (want - m.opacity) * Math.min(1, (dt || .016) * 5);
      s.shield.visible = m.opacity > .01;
    }
    if (s.chestSprite) {
      const c = f.course.chest;
      s.chestSprite.visible = !!f.chest && !f.chest.taken && f.passed === 2 && f.progress > .6;
      s.chestSprite.position.set(c.x, c.y + Math.sin(f.elapsed * 2.4) * .22, c.z);
      s.chestSprite.material.rotation = Math.sin(f.elapsed * 1.7) * .12;
    }
  }
  function getGuide(s) {
    if (!s.guidanceCache || s.flight.elapsed - s.guidanceAt >= .1 || s.lastCheckpoint !== s.flight.passed) {
      s.guidanceCache = guidance(s.flight);
      s.guidanceAt = s.flight.elapsed;
    }
    return s.guidanceCache;
  }
  // 上方資訊：哪一段、時間、通過幾個金環、往哪裡飛（提示只是文字，不會自動轉向）
  function hud(s) {
    const f = s.flight;
    const stage = Math.min(2, f.passed);
    if (s.stage !== stage) { s.stage = stage; $('stage').textContent = '✈️ ' + STAGES[stage]; }
    const seconds = Math.floor(f.elapsed);
    $('clock').textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    $('track').style.width = (f.progress * 100) + '%';
    $('gates').textContent = '⭕ ' + f.passed + ' / 3' + (f.lives ? '　' + '❤️'.repeat(livesLeft(f)) + '🤍'.repeat(f.lives - livesLeft(f)) : '');
    if (f.passed < 3) {
      const g = getGuide(s);
      const target = g.target || g;
      const dx = target.x - f.position.x, dz = f.position.z - target.z, dy = target.y - f.position.y;
      const error = Math.atan2(dx, Math.max(.1, dz)) - f.heading;
      const horizontal = error > .10 ? '右轉' : error < -.10 ? '左轉' : '保持方向';
      const vertical = dy > 1 ? '爬升' : dy < -1 ? '下降' : '保持高度';
      const approach = f.passed === 2 && f.progress >= .64 && f.progress < .93 ? '沿著隧道轉彎' : '對準光點';
      const distance = Math.max(0, Math.round(f.position.z - f.course.gates[stage].z));
      const signature = [stage, horizontal, vertical, distance, approach].join('/');
      if (signature !== s.hudSignature) {
        $('guide').innerHTML = '<b>金環 0' + (stage + 1) + '</b>　前方 ' + distance + ' 公尺<br>' + approach + '：' + horizontal + '・' + vertical;
        s.hudSignature = signature;
      }
    }
    if (f.elapsed > s.toastUntil) $('toast').hidden = true;
    driftHud(s);
  }
  // 小孩版：輕微偏離 → 偏離那一側的邊框亮黃光＋「往右一點」＋嘟嘟聲；任務版嚴重偏離 → 阿翔遙控
  const DRIFT_TEXT = {left: '往左一點', right: '往右一點', up: '飛高一點', down: '飛低一點'};
  function driftHud(s) {
    const f = s.flight, auto = f.autopilot > 0, drift = state === 'flying' ? f.drift : null;
    if (drift !== s.lastDrift) {
      s.lastDrift = drift;
      $('arrow').hidden = !drift; $('drift').hidden = !drift;
      if (drift) { $('arrow').className = 'cgf-arrow ' + drift;   // 2026-12-05 家長：邊框黃光怪怪的 → 改成指向要修正方向的大箭頭
         $('drift').textContent = DRIFT_TEXT[drift]; beep(660, .12, 2); }
    }
    if (auto !== s.wasAuto) {
      s.wasAuto = auto;
      if (auto) { $('assistText').textContent = f.rescue ? '阿翔：別擔心，我帶你飛到終點！' : '阿翔：我來幫你！遙控拉回航線～'; $('assist').hidden = false; beep(520, .18, 1); }
      else { $('assistText').textContent = '阿翔：交給你囉！'; s.assistHideAt = f.elapsed + 1.3; }
    }
    if (!auto && s.assistHideAt && f.elapsed > s.assistHideAt) { $('assist').hidden = true; s.assistHideAt = 0; }
    focusHud(s); scenery(s); pilotHud(s);
  }
  // 訓練二：尼尼分心（畫面上方出現尼尼的話＋場景裡出現讓她分心的東西）；孩子自己修回航線後換成修好的話
  function focusHud(s) {
    const ev = state === 'flying' ? s.flight.distract : null, key = ev ? ev.kind + ':' + (ev.state === 'done' ? 'done' : 'on') : '';
    if (key === s.focusKey) return;
    s.focusKey = key;
    const lines = opts.lesson && opts.lesson.lines || {};
    $('turn').hidden = !(ev && ev.state !== 'done' && s.flight.nini);   // 換孩子修回航線：獨立的大泡泡
    if (!ev) { $('nini').hidden = true; return; }
    const L = lines[ev.kind] || {};
    clearTimeout(s.sayTimer);
    if (ev.state === 'done') {
      // 修好的話可以好幾句（例如「我」提醒、尼尼回答），一句一句換，每句換成說話的人的頭像
      const seq = ev.helped ? ['阿翔：我幫你們拉回來了！下次試試自己修回航線。'] : [].concat(L.fixed || '回到航線了！');
      if (!ev.helped) seq[seq.length - 1] += /^尼尼：/.test(seq[seq.length - 1]) ? '　換我開！' : '　尼尼：換我開！';
      const next = i => { say(seq[i]); if (i + 1 < seq.length) s.sayTimer = setTimeout(() => { if (s.focusKey === key) next(i + 1); }, 1500); };
      next(0); beep(880, .1, 2); return;
    }
    // 2026-12-08 家長：尼尼駕駛，分心偏掉才換孩子修回航線
    say(L.say || '尼尼：咦？那是什麼？'); $('nini').hidden = false; beep(440, .16, 2);
    s.critters.spawn(ev.kind, ev.side);   // 讓尼尼分心的東西從那一側飛進畫面
  }
  // 上方對話泡泡：照開頭的名字換頭像（阿翔／我／尼尼）
  function say(text) {
    const who = /^阿翔：/.test(text) ? 'ax' : /^我：/.test(text) ? 'me' : 'nini', i = $('nini').querySelector('i');
    $('niniText').textContent = text;
    $('nini').classList.remove('ax', 'me'); i.className = ''; i.style.backgroundImage = ''; i.textContent = '';
    if (who !== 'nini') { $('nini').classList.add(who); i.className = who; }
    if (who === 'me') { if (opts.kidImg) i.style.backgroundImage = 'url("' + opts.kidImg + '")'; else i.textContent = '🙂'; }
    i.setAttribute('aria-label', who === 'ax' ? '阿翔' : who === 'me' ? '我' : '尼尼');
  }
  // 訓練三：同樣的東西當會動的風景（飛機不會偏、尼尼不說話）
  function scenery(s) {
    for (const e of s.scenery) if (!e.shown && s.flight.progress >= e.at) { e.shown = true; s.critters.spawn(e.kind, e.side); }
  }
  // 誰在開飛機（訓練二）
  function pilotHud(s) {
    const f = s.flight, who = !f.nini || state !== 'flying' ? '' : f.autopilot > 0 ? '' : f.niniFlying ? 'nini' : 'me';
    if (who === s.pilotWho) return;
    s.pilotWho = who; $('pilot').hidden = !who;
    if (who) { $('pilot').textContent = who === 'nini' ? '👧 尼尼駕駛中' : '🕹️ 換你駕駛！'; $('pilot').classList.toggle('me', who === 'me'); }
  }
  function clearDriftHud(s) {
    $('arrow').hidden = $('drift').hidden = $('assist').hidden = $('nini').hidden = true;
    if (!s) $('fw').hidden = $('arrive').hidden = true;   // 開始／結束時收掉終點煙火
    if (s) { s.lastDrift = null; s.wasAuto = false; s.assistHideAt = 0; s.focusKey = ''; s.pilotWho = null; $('pilot').hidden = true; $('turn').hidden = true; }
  }
  // 輕輕的嘟嘟聲（跟著 App 的音效開關；同一種聲音 1.5 秒內不重複）
  function beep(freq, secs, times, always) {
    if (!opts.sound) return;
    try {
      const now = performance.now(); if (!always && now - lastBeep < 1500) return; lastBeep = now;
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      for (let i = 0; i < times; i++) {
        const t = audio.currentTime + i * (secs + .06), o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .02); g.gain.linearRampToValueAtTime(0, t + secs);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + secs + .02);
      }
    } catch (e) { /* 沒有聲音也能玩 */ }
  }
  function testPanel() {
    $('diag').hidden = !testMode || !session || !['paused', 'flying'].includes(state);
    if ($('diag').hidden) return;
    const m = session.stats;
    $('diag').innerHTML = '<b>飛行遙測（測試模式）</b><dl>' + [
      ['即時 FPS', m.fps ? m.fps.toFixed(1) : '取樣中'], ['平均 FPS', m.averageFps ? m.averageFps.toFixed(1) : '取樣中'],
      ['Draw calls', m.drawCalls], ['三角面', m.triangles.toLocaleString('zh-TW')],
      ['模型緩衝', humanBytes(m.geometryBytes)], ['貼圖像素', humanBytes(m.textureBytes)],
      ['起飛載入', m.loadMs + ' ms'], ['繪圖尺寸', m.renderWidth + ' × ' + m.renderHeight]
    ].map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') + '</dl>';
  }
  // 效能統計（照原型；連續偏慢時自動降低解析度）
  function updateStats(s, dt) {
    const m = s.stats;
    m.frames++; s.wallTime += dt; s.sampleTime += dt; s.sampleFrames++;
    const bucket = Math.floor(s.wallTime);
    if (bucket > s.secondBucket) {
      const completed = bucket - s.secondBucket, frames = s.bucketFrames, minimum = completed > 1 ? 0 : frames;
      m.fullSeconds += completed;
      if (frames >= 30) m.secondsAtLeast30Fps++;
      m.minFramesInFullSecond = Math.min(m.minFramesInFullSecond ?? minimum, minimum);
      s.secondBucket = bucket; s.bucketFrames = 0;
    }
    s.bucketFrames++;
    const frameMs = dt * 1000;
    m.longestFrameMs = Math.max(m.longestFrameMs, Math.round(frameMs));
    if (frameMs > 50) m.slowFramesOver50ms++;
    s.frameHistogram[Math.min(500, Math.round(frameMs))]++;
    m.drawCalls = s.renderer.info.render.calls; m.triangles = s.renderer.info.render.triangles;
    m.averageFps = m.frames / s.wallTime;
    if (s.sampleTime < .5) return;
    m.fps = s.sampleFrames / s.sampleTime; s.sampleFrames = 0; s.sampleTime = 0;
    s.slowWindows = m.fps < 29 ? s.slowWindows + 1 : 0;
    if (s.slowWindows >= 3 && s.wallTime > s.cooldown && m.pixelRatio > .65) {
      m.pixelRatio = Math.max(.65, +(m.pixelRatio * .8).toFixed(2));
      m.dprReductions++; s.cooldown = s.wallTime + 2; s.slowWindows = 0; resize();
    }
    testPanel();
  }
  function frame(now) {
    frameId = 0;
    const s = session; if (!s || state !== 'flying') return;
    const dt = s.prev ? (now - s.prev) / 1000 : 0;
    s.prev = now;
    const axes = steerAxes();
    stepFlight(s.flight, Math.min(dt, .25) * (s.flight.rescue ? 2.5 : 1), axes.x, axes.y);   // 救援時快轉到終點
    pose(s, Math.min(.2, dt));
    s.renderer.render(s.scene, s.camera); s.critters.drawTop(s.renderer, s.camera);
    if (dt > 0) updateStats(s, dt);
    if (!s.arrivedAt) hud(s);   // 抵達終點放煙火時，不再更新提示（收掉「換你修回航線」等）
    if (s.flight.status === 'missed') { missed(); return; }
    if (s.flight.status === 'won') {
      if (!s.arrivedAt) { s.arrivedAt = now; celebrate(s); }
      if (now - s.arrivedAt < 2200) { s.flight.position.z -= 11 * Math.min(dt, .1); frameId = requestAnimationFrame(frame); return; }   // 飛機繼續往前滑，放煙火
      finish(); return;
    }
    const chest = s.flight.chest;
    if (chest && chest.taken && !s.chestToasted) { s.chestToasted = true; toast((chest.kind === 'mystery' ? '✨ 拿到神祕寶箱！飛到終點才算喔' : '🎁 拿到一般寶箱！'), 1.8); beep(880, .1, 3, true); }
    if (s.flight.passed > s.lastCheckpoint) {
      s.lastCheckpoint = s.flight.passed;
      toast('✓ 通過金環 0' + s.flight.passed, 1.45);
    }
    frameId = requestAnimationFrame(frame);
  }
  // 2026-12-08 家長：抵達終點放煙火＋「抵達終點！」
  function celebrate(s) {
    const box = $('fw'); box.innerHTML = ''; box.hidden = false;
    const cols = ['#ff5a5a', '#ffd84d', '#4fb3e8', '#7ad36b', '#ff8ad8', '#ffffff'];
    [[28, 30, 0], [72, 24, 350], [50, 42, 700], [20, 52, 1050], [80, 48, 1300]].forEach(([x, y, delay]) => {
      for (let i = 0; i < 18; i++) {
        const d = document.createElement('i'), a = i / 18 * Math.PI * 2, r = 80 + (i % 3) * 26;
        d.style.cssText = 'left:' + x + '%;top:' + y + '%;--dx:' + (Math.cos(a) * r).toFixed(0) + 'px;--dy:' + (Math.sin(a) * r).toFixed(0) + 'px;background:' + cols[(i + delay) % cols.length] + ';animation-delay:' + delay + 'ms';
        box.appendChild(d);
      }
    });
    $('arrive').textContent = s.flight.rescue ? '🏁 阿翔帶你抵達終點！' : '🏁 抵達終點！'; $('arrive').hidden = false;
    $('toast').hidden = true; clearDriftHud(s); $('turn').hidden = $('pilot').hidden = true; beep(660, .12, 3, true);
  }
  function toast(text, secs) {
    $('toast').textContent = text; $('toast').hidden = false;
    if (session) session.toastUntil = session.flight.elapsed + secs;
  }
  function statsSnapshot(s) {
    const stats = {...s.stats}; let cumulative = 0;
    for (let i = 0; stats.frames && i < s.frameHistogram.length; i++) {
      cumulative += s.frameHistogram[i];
      if (cumulative >= stats.frames * .95) { stats.p95FrameMs = i; break; }
    }
    return stats;
  }
  function snapshot() {
    const s = session, f = s?.flight;
    const record = f ? {
      elapsed: f.elapsed, progress: f.progress, passed: f.rescue ? f.rescuePassed : f.passed, won: f.status === 'won' && !f.rescue, rescued: f.rescue, reason: f.reason, retries: f.retries,
      mode: s.mode, level: f.course.level, assist: f.assist, chestKind: f.chest ? f.chest.kind : null, chest: chestKept(f) ? 1 : 0, assists: f.assists, autopilot: f.autopilot > 0, drift: f.drift, offset: +f.offset.toFixed(2),
      focusFixed: f.focusFixed, focusSeen: f.events.filter(e => e.state !== 'wait' && e.state !== 'skip').length, distract: f.distract ? f.distract.kind + ':' + f.distract.state : null, pilot: f.nini ? (f.niniFlying ? 'nini' : 'me') : null, critters: s.critters.kinds(),
      checkpointResults: f.attempts.map(a => ({...a})), stats: statsSnapshot(s), controlsUsed: {...s.controlsUsed},
      surface: {width: innerWidth, height: innerHeight, devicePixelRatio}
    } : lastRun || {elapsed: 0, progress: 0, passed: 0, won: false, retries: 0, mode, level: MODE[mode].level, assists: 0, chestKind: MODE[mode].chest, chest: 0, stats: {}};
    return {...record, ...runLog?.fields(state, record), state, rendererAlive: !!s, rafActive: !!frameId};
  }
  function stopLoop() { cancelAnimationFrame(frameId); frameId = 0; }
  // 釋放 3D 資源（照原型 release）
  function release() {
    stopLoop(); resetControls();
    if (!session) return;
    const s = session, r = s.renderer;
    session = null;
    r.domElement.removeEventListener('webglcontextlost', contextLost);
    disposeScene(s.scene);
    r.renderLists.dispose(); r.dispose();
    r.forceContextLoss(); r.domElement.remove();
  }
  function openModal(title, body, actions) {
    resetControls();
    $('mTitle').textContent = title; $('mBody').innerHTML = body;
    const parent = $('mActs'); parent.replaceChildren();
    for (const [action, label, primary] of actions) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.action = action; b.textContent = label;
      b.className = 'cgf-btn' + (primary ? '' : ' sub'); parent.append(b);
    }
    $('modal').hidden = false;
  }
  function closeModal() { $('modal').hidden = true; }

  // ---- 結束：關掉畫面、移除監聽、回報結果 ----
  function close(outcome, error) {
    if (closed) return;
    closed = true;
    if (talking && opts.lesson && opts.lesson.cancelTalk) opts.lesson.cancelTalk();   // 開頭對話還沒講完就離開
    generation++; clearTimeout(countdownTimer); countdownTimer = 0;
    if (runLog && state !== 'finished') runLog.end(outcome === 'completed' ? 'completed' : 'exited');
    const snap = lastRun || snapshot();
    release();
    offs.forEach(off => off()); offs.length = 0;
    if (document.fullscreenElement && requestedMode === 'fullscreen') document.exitFullscreen?.().catch(() => {});
    el.remove();
    if (audio) audio.close().catch(() => {});
    done({outcome, won: !!snap.won, rescued: !!snap.rescued, passed: snap.passed || 0, retries: snap.retries || 0, elapsed: snap.elapsed || 0,
      mode: snap.mode || mode, level: snap.level || MODE[mode].level, assists: snap.assists || 0, focusFixed: snap.focusFixed || 0, focusSeen: snap.focusSeen,
      chestKind: MODE[snap.mode || mode].chest, chest: snap.chest || 0,
      sessionId: runLog ? runLog.sessionId : null, error});
  }
  function contextLost(event) {
    event.preventDefault();
    release(); setPhase('home');
    openModal('3D 畫面中斷了', '<p>手機把 3D 畫面收回去了，請離開後再試一次。</p>', [['exit', '好', true]]);
  }
  function updateReady() { $('ready').disabled = !sceneReady || !fullscreenSettled || talking; }
  async function requestDisplay(mode, log) {
    const willRequest = mode === 'fullscreen' && !document.fullscreenElement && typeof document.documentElement.requestFullscreen === 'function';
    const request = log.fullscreenRequest(mode === 'windowed' ? 'windowed-button' : 'fullscreen-button', willRequest);
    let result, detail;
    try {
      if (mode === 'windowed') result = 'skipped';
      else if (document.fullscreenElement) result = 'already-fullscreen';
      else if (!document.documentElement.requestFullscreen) result = 'unsupported';
      else { await document.documentElement.requestFullscreen({navigationUI: 'hide'}); result = 'entered'; }
    } catch (error) { result = 'rejected'; detail = error?.name || 'Error'; }
    log.fullscreenResult(request, result, detail); return result;
  }
  async function selectDisplay(mode, log, ticket) {
    await requestDisplay(mode, log);
    if (ticket !== generation) return;
    fullscreenSettled = true;
    // 全螢幕提示是手機系統自己跳的，網頁關不掉；請孩子等它消失再試搖桿
    $('note').textContent = document.fullscreenElement ? '等手機的全螢幕提示消失，再試試搖桿。' : '試著推一推搖桿，飛機還不會動喔。';
    updateReady();
  }
  // 開始：建立 3D 畫面，進入「飛行準備」
  async function start(mode) {
    if (state !== 'home' && state !== 'finished') return;
    const ticket = ++generation, startedAt = performance.now();
    release(); lastRun = null; closeModal();
    requestedMode = mode; sceneReady = false; fullscreenSettled = false;
    runLog = createRunRecord(); setPhase('preparing'); runLog.preparationStarted();
    $('note').textContent = '正在準備飛行畫面……'; $('feedback').textContent = '試著推一推搖桿';
    $('toast').hidden = true; clearDriftHud(null); updateReady(); testPanel();
    void selectDisplay(mode, runLog, ticket);   // 全螢幕一定要在按鈕的點擊裡要求
    await new Promise(r => requestAnimationFrame(r));
    if (ticket !== generation) return;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false});
      renderer.setClearColor(0xf2d9c2, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.setAttribute('aria-label', '土島 3D 飛行畫面');
      el.querySelector('.cgf-view').replaceChildren(renderer.domElement);
      session = newSession(renderer, startedAt);
      renderer.domElement.addEventListener('webglcontextlost', contextLost);
      resize(); pose(session, 0, true); renderer.render(session.scene, session.camera); hud(session);
      await new Promise(r => requestAnimationFrame(r));
      if (ticket !== generation || !session) return;
      sceneReady = true; session.stats.loadMs = Math.round(performance.now() - startedAt);
      session.stats.drawCalls = renderer.info.render.calls; session.stats.triangles = renderer.info.render.triangles;
      updateReady(); testPanel();
      // 2026-12-08 家長：開頭對話（阿翔、尼尼說明）疊在 3D 飛行畫面上，不是土島地圖
      if (opts.lesson && opts.lesson.before && !talked) {
        talked = talking = true; updateReady();
        try { await opts.lesson.before(); } finally { talking = false; if (ticket === generation) updateReady(); }
      }
    } catch (error) {
      console.error(error);
      if (renderer && !session) { renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); }
      setPhase('home');
      openModal('這支手機不支援 3D 畫面', '<p>飛行訓練需要 3D 畫面（WebGL）。</p>', [['error', '好', true]]);
    }
  }
  function cancelCountdown() {
    if (state !== 'countdown') return;
    clearTimeout(countdownTimer); countdownTimer = 0; setPhase('preparing');
    runLog.preparationStarted(); updateReady();
  }
  function readyForTakeoff() {
    if (state !== 'preparing' || !sceneReady || !fullscreenSettled || talking || document.hidden) return;
    resetControls(); runLog.preparationCompleted(); setPhase('countdown');
    let remaining = 3;
    function tick() {
      if (state !== 'countdown') return;
      if (document.hidden) { cancelCountdown(); return; }
      if (remaining === 0) {
        countdownTimer = 0; setPhase('flying'); runLog.flightStarted(); session.prev = 0; testPanel();
        frameId = requestAnimationFrame(frame); return;
      }
      $('count').textContent = String(remaining--);
      countdownTimer = setTimeout(tick, 1000);
    }
    tick();
  }
  function pause() {
    if (state !== 'flying') return; stopLoop(); setPhase('paused'); clearDriftHud(session);
    openModal('暫停一下', '<p>' + STAGES[session.stage] + '・已經飛了 ' + Math.floor(session.flight.elapsed) + ' 秒</p>',
      [['resume', '繼續飛', true]].concat(testMode ? [['export', '匯出紀錄', false]] : []).concat([['exit', '離開', false]]));
  }
  function resume() {
    if (state !== 'paused' || document.hidden) return;
    closeModal(); setPhase('flying'); session.prev = 0;
    frameId = requestAnimationFrame(frame);
  }
  function missed() {
    setPhase('missed'); stopLoop(); testPanel(); clearDriftHud(session);
    const f = session.flight, n = f.passed + 1, tunnel = f.reason === 'tunnel', left = livesLeft(f);
    if (left <= 0) {   // 機會用完：阿翔救援（比照火山隧道快車洛洛救援）
      openModal('機會用完了！', '<p>' + (tunnel ? '整架飛機都飛出隧道外面了。' : '飛機沒有從金環中間穿過去。') + '</p><p>🧑‍✈️ 阿翔：別擔心，我遠端遙控，帶你安全飛到終點！</p>' +
        (f.chest && f.chest.kind === 'mystery' && f.chest.taken ? '<p>（神祕寶箱要自己飛到終點才算，這次拿不到）</p>' : f.chest && !f.chest.taken ? '<p>（救援時拿不到空中' + CHEST_NAME[f.chest.kind] + '）</p>' : ''),
        [['rescue', '好，交給阿翔', true]].concat(testMode ? [['export', '匯出紀錄', false]] : []));
      return;
    }
    openModal(tunnel ? '飛出彩虹隧道了！' : '沒穿過金環 0' + n,
      '<p>' + (tunnel ? '整架飛機都飛出隧道外面了。' : '飛機沒有從金環中間穿過去。') + '</p><p>已經通過 <b>' + f.passed + ' / 3</b>。沒關係，從這一段再試一次！</p>' + (f.lives ? '<p>還有 ' + '❤️'.repeat(left) + ' ' + left + ' 次機會</p>' : '') +
      (opts.lesson && opts.lesson.cheer ? '<p class="cgf-cheer">' + opts.lesson.cheer[Math.floor(Math.random() * opts.lesson.cheer.length)] + '</p>' : ''),
      [['retry', '再試一次', true]].concat(testMode ? [['export', '匯出紀錄', false]] : []).concat([['exit', '離開', false]]));
  }
  function retry() {
    if (state !== 'missed' || !session || document.hidden) return;
    const s = session; retryFlight(s.flight);
    s.critters.clear(); s.scenery.forEach(e => { if (e.at > s.flight.progress) e.shown = false; });   // 重新進場：後面的風景再出現一次
    s.pathHistory.length = 0; s.guidanceCache = null; s.hudSignature = ''; s.prev = 0;
    s.sampleTime = 0; s.sampleFrames = 0; s.slowWindows = 0;
    resetControls(); closeModal(); setPhase('flying');
    toast('重新進場・金環 0' + (s.flight.passed + 1), 1.2);
    pose(s, 0, true); hud(s); testPanel();
    frameId = requestAnimationFrame(frame);
  }
  function rescue() {
    if (state !== 'missed' || !session || document.hidden) return;
    const s = session; rescueFlight(s.flight);
    s.pathHistory.length = 0; s.guidanceCache = null; s.hudSignature = ''; s.prev = 0;
    resetControls(); closeModal(); setPhase('flying');
    toast('🧑‍✈️ 阿翔救援中……', 2);
    pose(s, 0, true); hud(s); testPanel();
    frameId = requestAnimationFrame(frame);
  }
  function finish() {
    if (!session || session.flight.status !== 'won' || session.flight.passed !== 3) return;
    if (session.flight.rescue) {   // 救援抵達：照救援前通過的金環算
      setPhase('finished'); stopLoop(); resetControls(); runLog.end('completed'); lastRun = snapshot(); release(); clearDriftHud(null);
      openModal('🧑‍✈️ 救援抵達', '<p>阿翔幫助你安全飛到終點！</p><p>自己穿過 <b>' + lastRun.passed + ' / 3</b> 個金環</p>' +
        (lastRun.chestKind ? '<p>' + (lastRun.chest ? (lastRun.chestKind === 'mystery' ? '✨ ' : '🎁 ') + '拿到空中' + CHEST_NAME[lastRun.chestKind] + '！' : '空中' + CHEST_NAME[lastRun.chestKind] + '這次沒拿到，下次試試看～') + '</p>' : ''),
        [['done', '完成', true]].concat(opts.replay ? [['replay', '再飛一次', false]] : []).concat(testMode ? [['export', '匯出紀錄', false]] : []));
      return;
    }
    setPhase('finished'); stopLoop(); resetControls(); runLog.end('completed'); lastRun = snapshot(); release(); clearDriftHud(null);
    const body = '<p>依序穿過 <b>3 / 3</b> 個金環！</p><ul>' +
      STAGES.map(name => '<li><span>' + name + '</span><b>✓</b></li>').join('') + '</ul>' +
      '<p>' + MODE[lastRun.mode].name + '・飛了 ' + lastRun.elapsed.toFixed(1) + ' 秒・重試 ' + lastRun.retries + ' 次</p>' +
      (lastRun.assists ? '<p>🧑‍✈️ 阿翔遠端幫忙了 ' + lastRun.assists + ' 次</p>' : '') +
      (MODE[lastRun.mode].distractions ? focusLine(lastRun.focusSeen ?? MODE[lastRun.mode].distractions.length, lastRun.focusFixed || 0) : '') +
      (lastRun.chestKind ? '<p>' + (lastRun.chest ? (lastRun.chestKind === 'mystery' ? '✨ ' : '🎁 ') + '拿到空中' + CHEST_NAME[lastRun.chestKind] + '！' : '空中' + CHEST_NAME[lastRun.chestKind] + '這次沒拿到，下次試試看～') + '</p>' : '') +
      (testMode ? '<p>平均 ' + (lastRun.stats.averageFps || 0).toFixed(1) + ' FPS</p>' : '');
    openModal('🎉 飛行成功！', body, [['done', '完成', true]].concat(opts.replay ? [['replay', '再飛一次', false]] : []).concat(testMode ? [['export', '匯出紀錄', false]] : []));
  }
  function exportRun() {
    const data = {prototype: '飛行學院（土島版，App 內）', basedOn: 'V0.3', threeRevision: THREE.REVISION, exportedAt: new Date().toISOString(),
      browser: navigator.userAgent, display: {width: innerWidth, height: innerHeight, devicePixelRatio}, ...snapshot()};
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
    const a = document.createElement('a'); a.href = url; a.download = 'earth-flight-' + data.sessionId + '-' + Date.now() + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function resetControls() {
    const joy = $('joy');
    runLog?.stopJoystick();
    if (input.pointer !== null && joy.hasPointerCapture(input.pointer)) joy.releasePointerCapture(input.pointer);
    input.pointer = null; input.x = input.y = 0; keys.clear(); $('stick').style.transform = '';
  }
  function steer(e) {
    if (input.pointer !== e.pointerId) return;
    const r = $('joy').getBoundingClientRect(), range = r.width * .31;
    let x = (e.clientX - r.left - r.width / 2) / range, y = (e.clientY - r.top - r.height / 2) / range;
    const scale = Math.max(1, Math.hypot(x, y)); x /= scale; y /= scale;
    input.x = x; input.y = -y; $('stick').style.transform = 'translate(' + x * range + 'px,' + y * range + 'px)';
    runLog.joystick(state === 'preparing' ? 'practice' : 'flight', x, -y);
    if (state === 'preparing') {
      const horizontal = Math.abs(x) > .12 ? (x > 0 ? '右轉' : '左轉') : '';
      const vertical = Math.abs(y) > .12 ? (y > 0 ? '下降' : '爬升') : '';
      $('feedback').textContent = [horizontal, vertical].filter(Boolean).join('、') || '搖桿回到中間';
    }
  }

  // ---- 事件 ----
  const joy = $('joy');
  on(joy, 'pointerdown', e => {
    if ((state !== 'flying' && state !== 'preparing') || input.pointer !== null) return;
    if (state === 'flying' && Object.hasOwn(session.controlsUsed, e.pointerType)) session.controlsUsed[e.pointerType]++;
    e.preventDefault(); input.pointer = e.pointerId; joy.setPointerCapture(e.pointerId); steer(e);
  });
  on(joy, 'pointermove', steer);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(joy, type, e => {
    if (e.pointerId !== input.pointer) return;
    resetControls(); if (state === 'preparing') $('feedback').textContent = '搖桿回到中間';
  });
  on($('ready'), 'click', readyForTakeoff);
  on($('prepExit'), 'click', () => close('exited'));
  on($('pause'), 'click', pause);
  on($('mActs'), 'click', e => {
    const action = e.target.closest('button')?.dataset.action;
    if (action === 'retry') retry();
    else if (action === 'rescue') rescue();
    else if (action === 'resume') resume();
    else if (action === 'replay') start(requestedMode);
    else if (action === 'export') exportRun();
    else if (action === 'exit') close('exited');
    else if (action === 'done') close('completed');
    else if (action === 'error') close('error', 'webgl');
    else if (action === 'fullscreen' || action === 'windowed') { closeModal(); start(action); }
  });
  on(document, 'fullscreenchange', () => {
    const active = !!document.fullscreenElement;
    runLog?.fullscreenChange(active);
    if (!active && state === 'countdown') cancelCountdown();
    if (!active && state === 'flying') pause();
    resize();
  });
  on(window, 'keydown', e => {
    if (e.key === 'Escape') { if (state === 'flying') pause(); else if (state === 'paused') resume(); return; }
    if (state !== 'flying') return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(key)) {
      e.preventDefault(); if (!keys.has(key)) session.controlsUsed.keyboard++; keys.add(key);
    }
  });
  on(window, 'keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  on(window, 'resize', resize);
  if (window.visualViewport) on(window.visualViewport, 'resize', resize);
  function interrupted() {
    resetControls();
    if (state === 'countdown') cancelCountdown(); else if (state === 'flying') pause();
  }
  on(window, 'blur', interrupted);
  on(document, 'visibilitychange', () => { if (document.hidden) interrupted(); });
  on(window, 'pagehide', () => close('exited'));

  // 開始畫面：孩子自己選模式（只留名稱，比照隧道快車），再選全螢幕或一般畫面（全螢幕必須由孩子按按鈕觸發）
  setPhase('home');
  openModal(opts.title || '🛩️ 土島飛行學院',
    '<p>' + (opts.lesson && opts.lesson.intro || '飛機會自己往前飛，用搖桿控制方向和高度，依序穿過 3 個金環。最後一段要飛過彩虹隧道喔！') + '</p>' +
    (modeList.length > 1 ? '<div class="cgf-levels">' + modeList.map(m => '<button type="button" class="cgf-level" data-mode="' + m + '">' + MODE[m].name + '</button>').join('') + '</div>' : ''),
    [['fullscreen', '全螢幕開始', true], ['windowed', '不用全螢幕', false], ['exit', '離開', false]]);
  function markMode() { el.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode))); }
  markMode();
  on($('mBody'), 'click', e => {
    const b = e.target.closest('[data-mode]'); if (b && state === 'home') { mode = b.dataset.mode; markMode(); }
  });

  // 自動測試用：讀目前狀態
  if (testMode || window.__cgpFlightProbe) window.__cgpFlight = {snapshot, state: () => state};
}
