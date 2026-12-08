// 飛行學院：會動的「分心的東西」（2026-12-08 家長：要和背景同一種黏土風、會動、不要躲在角落；訓練三也要出現）。
// 和場景一樣用程式做的 3D 小模型（Lambert 材質、圓球和方塊拼成）：鳥群（拍翅膀）、別的飛機（螺旋槳轉）、
// 熱氣球（慢慢飄）、小火車（貼著地面跑、冒煙）。
// spawn(kind, side)：從 side 那一側（1＝右、-1＝左）進來，在飛機前方畫面中間的高度橫越過去再離開；約 7 秒後自己收掉。
// 位置跟著飛機往前（每一幀用飛機的 z 當基準），所以孩子一定看得到；高度在航線上方，不擋金環。
export function createCritters(THREE, scene, groundAt) {
  const LIFE = 7;
  // 共用的幾何、材質都掛在一個看不到的群組（在場景裡），關卡結束時 disposeScene 會一起收掉
  const keep = new THREE.Group(); keep.visible = false; keep.name = 'Distraction parts'; scene.add(keep);
  const mats = new Map();
  function mat(color) {
    if (!mats.has(color)) { const m = new THREE.MeshLambertMaterial({color}); mats.set(color, m); keep.add(new THREE.Mesh(geo.box, m)); }
    return mats.get(color);
  }
  const geo = {
    ball: new THREE.SphereGeometry(1, 12, 8),
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
    cone: new THREE.ConeGeometry(1, 1, 10)
  };
  function part(g, color, x, y, z, sx, sy, sz, parent) {
    const m = new THREE.Mesh(geo[g], mat(color));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m;
  }

  // ---------- 模型 ----------
  function bird(parent, x, y, z) {   // 一隻鳥：圓身體＋大頭（兩側大眼睛、黃色鳥嘴）＋兩片會拍的翅膀（掛在支點上，轉支點就是拍翅膀）
    const b = new THREE.Group(); b.position.set(x, y, z); parent.add(b);
    part('ball', 0x5b4636, 0, 0, 0, .38, .3, .55, b);
    part('ball', 0x6b5140, 0, .18, -.5, .3, .28, .3, b);   // 頭（大一點）
    part('ball', 0xf6c7a0, 0, .06, -.2, .28, .2, .32, b);   // 淺色肚子
    part('cone', 0xf2a43a, 0, .14, -.88, .12, .3, .12, b).rotation.x = -Math.PI / 2;   // 鳥嘴
    [-1, 1].forEach(s => {   // 兩側眼睛：白底＋黑眼珠（側身飛過時看得到）
      part('ball', 0xffffff, s * .27, .26, -.6, .13, .13, .13, b);
      part('ball', 0x1d1510, s * .37, .27, -.63, .07, .08, .07, b);
    });
    const wings = [-1, 1].map(s => {
      const hinge = new THREE.Group(); hinge.position.set(s * .25, .08, 0); b.add(hinge);
      part('ball', 0x7a5c44, s * .55, 0, 0, .6, .07, .3, hinge);
      return {hinge, s};
    });
    b.userData.flap = t => wings.forEach(w => { w.hinge.rotation.z = w.s * Math.sin(t * 11 + x) * .7; });
    return b;
  }
  function makeBirds() {
    const g = new THREE.Group();
    const list = [[0, 0, 0], [-1.6, -.5, 1.2], [1.6, -.4, 1.1], [-3, -1, 2.4], [3.1, -.9, 2.3], [.2, -1.3, 2.6]].map(p => bird(g, ...p));
    g.userData.tick = t => list.forEach(b => { b.userData.flap(t); b.position.y += Math.sin(t * 3 + b.position.x) * .004; });
    g.scale.setScalar(3.2);
    return g;
  }
  function makePlane() {   // 紅白小飛機（機頭朝 -z），螺旋槳會轉
    const g = new THREE.Group();
    part('ball', 0xe0533d, 0, 0, 0, .55, .55, 1.9, g);
    part('ball', 0xbfe6f5, 0, .42, -.35, .36, .3, .6, g);   // 座艙
    part('box', 0xfaf4ea, 0, -.1, -.1, 4.4, .14, .9, g);   // 主翼
    part('box', 0xfaf4ea, 0, .05, 1.6, 1.7, .1, .45, g);   // 水平尾翼
    part('box', 0xe0533d, 0, .5, 1.65, .1, .9, .55, g);   // 垂直尾翼
    part('ball', 0xffd84d, 0, 0, -1.95, .22, .22, .22, g);
    const prop = new THREE.Group(); prop.position.set(0, 0, -2.05); g.add(prop);
    part('box', 0x6b5a4a, 0, 0, 0, .14, 1.7, .05, prop);
    g.userData.tick = (t, dt) => { prop.rotation.z += dt * 28; g.rotation.z = Math.sin(t * 1.3) * .12; };
    g.scale.setScalar(1.5);
    return g;
  }
  function makeBalloon() {   // 條紋熱氣球：球面每一圈換顏色＋吊籃
    const g = new THREE.Group();
    const sphere = new THREE.SphereGeometry(2.6, 16, 12);
    const cols = [0xe8564a, 0xffd84d, 0x4fb3e8, 0xffffff], pos = sphere.attributes.position, colors = [];
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i)), k = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8) % 4;
      c.setHex(cols[k]); colors.push(c.r, c.g, c.b);
    }
    sphere.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const env = new THREE.Mesh(sphere, new THREE.MeshLambertMaterial({vertexColors: true}));
    env.userData.own = true;   // 熱氣球自己的球面：收掉時一起釋放
    env.scale.set(1, 1.15, 1); env.position.y = 3.2; g.add(env);
    part('cone', 0xe8564a, 0, .55, 0, 1.2, 1.2, 1.2, g).rotation.x = Math.PI;   // 下面收口
    part('box', 0x9a6a3a, 0, -1.3, 0, 1.1, .8, 1.1, g);   // 吊籃
    [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]].forEach(([x, z]) => part('cyl', 0x6b4a2a, x, -.45, z, .04, 1, .04, g));
    g.userData.tick = t => { g.rotation.y = Math.sin(t * .5) * .3; };
    return g;
  }
  function makeTrain() {   // 小火車：火車頭＋2 節車廂，每節各自貼地；煙囪冒煙
    const g = new THREE.Group();
    function car(color, z, loco) {
      const c = new THREE.Group(); c.position.z = z; g.add(c);
      part('box', color, 0, .9, 0, 1.5, 1.1, 2.2, c);
      part('box', 0xfaf4ea, 0, 1.55, 0, 1.6, .18, 2.3, c);   // 車頂
      [-.7, .7].forEach(x => [-.65, .65].forEach(zz => part('cyl', 0x3a2e2a, x, .3, zz, .32, .18, .32, c).rotation.z = Math.PI / 2));
      if (loco) {
        part('cyl', 0x3a2e2a, 0, 2, -.6, .22, .9, .22, c);   // 煙囪
        part('ball', 0xffd84d, 0, .9, -1.15, .3, .3, .1, c);   // 車燈
      } else part('box', 0xbfe6f5, 0, 1.05, 0, 1.55, .4, 1.6, c);   // 車窗
      return c;
    }
    const cars = [car(0xd9453b, 0, true), car(0x3f8f5a, 2.5), car(0x3f6fb8, 5)];
    const puffs = [0, 1, 2, 3].map(i => part('ball', 0xffffff, 0, 2.6, -.6, .4, .4, .4, g));
    g.userData.cars = cars;
    g.userData.tick = t => puffs.forEach((p, i) => {
      const u = (t * .9 + i / 4) % 1;
      p.position.set(Math.sin(i * 2) * .3, 2.6 + u * 2.4, -.6 + u * 1.6);
      p.scale.setScalar(.35 + u * .6); p.material = mat(u > .7 ? 0xf3ece4 : 0xffffff);
    });
    g.scale.setScalar(1.7);
    return g;
  }
  const MAKE = {birds: makeBirds, plane: makePlane, balloon: makeBalloon, train: makeTrain};

  // ---------- 出現、移動、離開 ----------
  const live = [];
  function spawn(kind, side) {
    const obj = (MAKE[kind] || makeBirds)();
    obj.name = 'Distraction ' + kind;
    scene.add(obj);
    live.push({kind, side: side || 1, obj, t: 0});
  }
  const ease = u => u * u * (3 - 2 * u);
  /** 每一幀：plane＝飛機位置、heading＝機頭方向、center＝航線中心點（同一個 z 附近） */
  function update(dt, elapsed, plane, center) {
    for (let i = live.length - 1; i >= 0; i--) {
      const c = live[i], o = c.obj, s = c.side;
      c.t += dt;
      const u = Math.min(1, c.t / LIFE), e = ease(u);
      if (c.kind === 'train') {   // 地上：從那一側斜斜開到航線下方再開過去，每節車廂各自貼地
        const ahead = 62 - u * 12, x = center.x + s * (18 - e * 22), z = plane.z - ahead;   // 遠一點：畫面上在飛機前方的地上，不被搖桿蓋住
        o.position.set(x, 0, z); o.rotation.y = s * .45;   // 機頭（-z）偏向要去的那一側
        o.updateMatrixWorld(true);
        const p = new THREE.Vector3();
        o.userData.cars.forEach(car => { car.getWorldPosition(p); car.position.y = (groundAt(p.x, p.z) + .1) / o.scale.y; });
      } else if (c.kind === 'balloon') {   // 慢慢從旁邊飄進畫面、一邊往上升
        const x = center.x + s * (9 - u * 12), z = plane.z - 30 + u * 4;
        o.position.set(x, center.y - 6.5 + u * 3 + Math.sin(c.t * 1.4) * .4, z);
      } else if (c.kind === 'birds') {   // 2026-12-08 家長：鳥撞到飛機會墜機，鳥群在前方「下面遠遠的」地方側身飛過，看得到眼睛和嘴巴
        const x = center.x + s * (18 - u * 38), z = plane.z - 72 + u * 4;
        o.position.set(x, center.y - 8 + Math.sin(c.t * 2) * .5, z);
        o.rotation.y = s * Math.PI / 2;   // 頭朝要去的那一側：側身給孩子看
      } else {   // 別的飛機：從那一側飛進來，橫越前方畫面
        const x = center.x + s * (10 - u * 21), z = plane.z - 26 + u * 3;   // 直式手機畫面窄：從畫面邊緣進來，大部分時間在畫面中間
        o.position.set(x, center.y - 1.5 + Math.sin(c.t * 2) * .6, z);
        o.rotation.y = s * 1.0;   // 頭（-z）轉向要去的那一側（同時也跟著往前飛）
      }
      o.userData.tick?.(elapsed, dt);
      o.visible = true;
      if (u >= 1) { drop(o); live.splice(i, 1); }
    }
  }
  function drop(o) {
    scene.remove(o);
    o.traverse(m => { if (m.userData.own) { m.geometry.dispose(); m.material.dispose(); } });
  }
  function clear() { live.splice(0).forEach(c => drop(c.obj)); }
  Object.values(geo).forEach(g => keep.add(new THREE.Mesh(g, mat(0xffffff))));
  return {spawn, update, clear, get count() { return live.length; }, kinds: () => live.map(c => c.kind)};
}
