// 飛行學院場景：土島版（2026-12-05）。
// 由家長提供的 V0.3 原型 world.js（木島森林）改成土島：紅砂岩台地、仙人掌、耐旱灌木、綠洲河岸、
// 紅土屋（植栽屋頂）、紅色岩石的瀑布。航線、彩虹隧道照原型（判定不受影響）。
// 2026-12-05 家長照片參考重做：仙人掌（巨人柱、風琴管、仙人掌片）、遠方尖塔岩群＋綠點土丘、少量深綠杜松。
import {tunnel as tunnelShape} from './tunnel.js';
// All scenery is generated once. Instances in the same stretch of valley share a draw.
export function createWorld(THREE, scene, route) {
  const root = new THREE.Group();
  root.name = 'Earth Island';
  scene.add(root);
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  let seed = 326197;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const between = (a, b) => a + (b - a) * random();
  const choose = list => list[Math.floor(random() * list.length)];
  const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
  const smooth = (a,b,n) => {
    const d = clamp((n-a)/(b-a), 0, 1);
    return d*d*(3-2*d);
  };
  const asColor = c => new THREE.Color(c);
  const vec = (x,y,z) => new THREE.Vector3(x,y,z);
  const axis = vec(0,1,0);
  const stamp = new THREE.Object3D();
  const surface = new THREE.MeshLambertMaterial({color: 0xffffff});
  const geometry = {
    round: new THREE.SphereGeometry(1, 9, 6),
    pebble: new THREE.IcosahedronGeometry(1, 0),
    wood: new THREE.CylinderGeometry(.8,1,1,8),
    cap: new THREE.SphereGeometry(1,12,5,0,tau,0,PI/2),
    plank: new THREE.BoxGeometry(1,1,1),
    bead: new THREE.SphereGeometry(1,7,4),
    // 2026-12-05 家長照片參考：仙人掌、岩柱用有直條稜線的柱子；頂端用同樣粗細的圓頂（不再像大球）
    // 手機效能：12 邊、柱子不做上下蓋（被圓頂、地面、上一層岩石蓋住）
    rib: ribbed(new THREE.CylinderGeometry(1,1,1,12,1,true)),
    tip: ribbed(new THREE.SphereGeometry(1,12,3,0,tau,0,PI/2))
  };
  function ribbed(g) {   // 6 條稜：半徑隨角度起伏
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      if(Math.hypot(x,z)<1e-4) continue;
      const k=1+.1*Math.cos(Math.atan2(z,x)*6);
      p.setX(i,x*k); p.setZ(i,z*k);
    }
    g.computeVertexNormals();
    return g;
  }
  // Smooth vertex normals give the low-poly rocks the same matte finish as the plants.
  const peb = geometry.pebble;
  for (let i=0; i<peb.attributes.position.count; i++) {
    const n = vec(0,0,0).fromBufferAttribute(peb.attributes.position,i).normalize();
    peb.attributes.normal.setXYZ(i,n.x,n.y,n.z);
  }
  const chunks = new Map();
  const stretch = 40;
  function chunk(z) {
    const key = Math.floor(z/stretch);
    if (!chunks.has(key)) {
      const group = new THREE.Group();
      group.name = 'Valley ' + key;
      root.add(group);
      chunks.set(key,{group,batches:new Map(),z:key*stretch});
    }
    return chunks.get(key);
  }
  function place(form, color, x,y,z, sx,sy,sz, rx=0,ry=0,rz=0, quaternion) {
    const batches = chunk(z).batches;
    if (!batches.has(form)) batches.set(form, []);
    stamp.position.set(x,y,z);
    stamp.scale.set(sx,sy,sz);
    if (quaternion) stamp.quaternion.copy(quaternion);
    else stamp.rotation.set(rx,ry,rz);
    stamp.updateMatrix();
    batches.get(form).push([stamp.matrix.clone(),asColor(color)]);
  }
  function branch(color, a,b, radius) {
    const delta = b.clone().sub(a);
    const length = delta.length();
    const q = new THREE.Quaternion().setFromUnitVectors(axis,delta.normalize());
    place('wood',color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,radius,length,radius,0,0,0,q);
  }
  const lineX = z => route(clamp(-z/300,0,1)).x;
  const riverX = z => lineX(z) + sin(z*.037+1.8)*3.3 + sin(z*.071-.5)*1.45;
  const riverW = z => 3.4 + sin(z*.048)*.72 + sin(z*.087+1)*.29;
  const fields = (x,z) => sin(x*.089+z*.032)*.46 + cos(z*.087-x*.059)*.34 + sin(z*.026+x*.029)*.20;
  // 大峽谷（2026-12-05 家長照片參考）：第 2 個金環前後一段，兩側高紅岩壁，右壁有瀑布落進藍綠水潭
  const CANYON0=-96, CANYON1=-196, FALLS_Z=-124;
  const inCanyon = z => smooth(CANYON0+12,CANYON0-6,z)*smooth(CANYON1-12,CANYON1+6,z);
  function ground(x,z) {
    const d = Math.abs(x-riverX(z))-riverW(z);
    const n = fields(x,z), flat = 1-.75*inCanyon(z);   // 峽谷谷底比較平，山坡交給岩壁
    return -.46 + smooth(-1.35,.65,d)*.93 + smooth(.15,3.4,d)*(.83+n*.58)
      + flat*(smooth(3,19,d)*(3.4+2.5*n) + smooth(15,42,d)*(8.5+7*n))
      + smooth(38,79,d)*(8+8*n);
  }
  function coloredMesh(name,positions,indices,colors,group=root, uv, material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    if (colors) geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    if (uv) geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo,material || new THREE.MeshLambertMaterial({vertexColors:!!colors,side:THREE.DoubleSide}));
    mesh.name = name;
    group.add(mesh);
    return mesh;
  }
  const grassA = asColor('#d98d58'), grassB = asColor('#e9b27a');   // 紅土（原型是草地）
  const oasisA = asColor('#8fbb64'), oasisB = asColor('#b5d27a');   // 河邊一小圈綠洲草地
  const bankA = asColor('#ecd3a0'), bankB = asColor('#f1dcae');
  const waterbed = asColor('#6da893');
  const landMat = new THREE.MeshLambertMaterial({vertexColors:true});
  const cross = [-105,-78,-57,-42,-31,-23,-17,-12,-8,-5,-2.7,-1.5,-.4,0,.55,1.15,1.7,2.5,3.4,4.7,6.6,9,12,16,22,30,40,54,74,100];
  // Terrain cross sections follow the river so that the shoreline remains smooth on bends.
  function riverOffset(marker,width) {
    if (marker===0) return 0;
    const a=Math.abs(marker);
    const d=a<=1.15 ? a/1.15*width : width+a-1.15;
    return Math.sign(marker)*d;
  }
  for (let block=40;block>=-320;block-=stretch) {
    const pos=[],color=[],idx=[];
    const profile=Array.from(new Set([...cross,...cross.map(v=>-v)])).sort((a,b)=>a-b);
    for (let k=0;k<=16;k++) {
      const z=block-k*stretch/16, center=riverX(z), width=riverW(z);
      for (const s of profile) {
        const off=riverOffset(s,width), x=center+off, d=Math.abs(off)-width;
        const h=ground(x,z);
        pos.push(x,h,z);
        const n=clamp(.5+fields(x,z)*.47,0,1);
        const c=waterbed.clone().lerp(bankA.clone().lerp(bankB,n),smooth(-1.2,.15,d))
          .lerp(oasisA.clone().lerp(oasisB,n),smooth(.25,1.2,d))
          .lerp(grassA.clone().lerp(grassB,n),smooth(2.2,6.5,d));
        color.push(c.r,c.g,c.b);
      }
    }
    const stride=profile.length;
    for(let k=0;k<16;k++) for(let j=0;j<stride-1;j++){
      const a=k*stride+j;
      idx.push(a,a+1,a+stride,a+1,a+stride+1,a+stride);
    }
    coloredMesh('Red earth riverbanks',pos,idx,color,chunk(block-1).group,null,landMat);
  }

  function canvasTexture(width,height,draw) {
    const canvas=document.createElement('canvas');
    canvas.width=width; canvas.height=height;
    draw(canvas.getContext('2d'),width,height);
    const texture=new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture) texture.colorSpace=THREE.SRGBColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    return texture;
  }
  const streamTexture=canvasTexture(128,256,(ctx,w,h)=>{
    ctx.fillStyle='#78cbbd'; ctx.fillRect(0,0,w,h);
    ctx.lineCap='round';
    for(let i=0;i<50;i++){
      const x=random()*w, y=random()*h, len=between(3,14);
      ctx.strokeStyle=choose(['#9bdbcb','#85cfbe','#6cbeb4','#b9e6d2']);
      ctx.lineWidth=between(.7,2);
      for (let wrap=-1;wrap<=0;wrap++) {
        ctx.beginPath();ctx.moveTo(x,y+wrap*h);
        ctx.quadraticCurveTo(x+1.4,y+len*.4+wrap*h,x-.5,y+len+wrap*h);
        ctx.stroke();
      }
    }
  });
  const riverMat=new THREE.MeshLambertMaterial({map:streamTexture,vertexColors:true});
  for(let block=40;block>=-320;block-=stretch) {
    const pos=[],idx=[],colors=[],uv=[];
    for(let k=0;k<=20;k++) {
      const z=block-k*2, w=riverW(z), center=riverX(z);
      for(let q=0;q<=4;q++) {
        const u=q/4, off=(u*2-1)*w;
        pos.push(center+off,.13,z);
        const c=asColor(q===0 || q===4?'#fff3d8':'#d0efed');
        colors.push(c.r,c.g,c.b); uv.push(u*1.5,-z*.085);
      }
    }
    for(let k=0;k<20;k++) for(let j=0;j<4;j++){
      const a=k*5+j; idx.push(a,a+1,a+5,a+1,a+6,a+5);
    }
    coloredMesh('Moving river',pos,idx,colors,chunk(block-1).group,uv,riverMat);
  }
  const shadowTexture=canvasTexture(32,32,(ctx,w,h)=>{
    const grad=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    grad.addColorStop(0,'rgba(110,52,28,.42)'); grad.addColorStop(.48,'rgba(110,56,32,.24)');grad.addColorStop(1,'rgba(110,60,36,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  });
  const shadowMat=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  geometry.shadow=new THREE.PlaneGeometry(1,1).rotateX(-PI/2);
  function shadow(x,z,r) {
    const slopeX=(ground(x+.5,z)-ground(x-.5,z));
    const slopeZ=(ground(x,z+.5)-ground(x,z-.5));
    const q=new THREE.Quaternion().setFromUnitVectors(axis,vec(-slopeX,1,-slopeZ).normalize());
    place('shadow','#ffffff',x,ground(x,z)+.045,z,r*2.3,1,r*2,0,0,0,q);
  }
  // 原型的樹改成仙人掌（位置照原型）：巨人柱（有手臂）、風琴管（一叢細柱）；2026-12-05 照家長照片重做
  const cactusColors=['#5f8a4e','#6c9655','#57824c','#77a05a'];
  const juniperColors=['#3e6b47','#4a7650','#365f40','#557f55'];
  const leafColors=[
    ['#8a9a62','#a2ad6e','#b9bf82'],['#7f9460','#97a86f','#aebb80'],
    ['#9a9a64','#b0aa72','#c4bd86'],['#7e9a72','#94ad82','#aec290'],
    ['#a39a5c','#b7ac6a','#cbbf7e']
  ];
  function stem(c,a,b,r) {   // 有稜的莖，從 a 長到 b，b 端是同樣粗的圓頂
    const d=b.clone().sub(a), len=d.length();
    const q=new THREE.Quaternion().setFromUnitVectors(axis,d.normalize());
    place('rib',c,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,len,r,0,0,0,q);
    place('tip',c,b.x,b.y,b.z,r,r*.75,r,0,0,0,q);
  }
  function saguaro(x,z,h) {   // 巨人柱：一根主幹＋1～2 隻往上彎的手臂
    const y=ground(x,z)-.13, c=choose(cactusColors), r=h*.07;
    shadow(x,z,h*.2);
    stem(c,vec(x,y,z),vec(x,y+h,z),r);
    const phase=random()*tau, arms=random()<.7?2:1;
    for(let k=0;k<arms;k++){
      const a=phase+k*PI+between(-.5,.5), ar=r*.68, base=h*between(.34,.55), out=h*between(.13,.18), up=h*between(.2,.32);
      const s0=vec(x+cos(a)*r*.6,y+base,z+sin(a)*r*.6), e=vec(x+cos(a)*out,y+base+ar*.5,z+sin(a)*out);
      const d=e.clone().sub(s0), q=new THREE.Quaternion().setFromUnitVectors(axis,d.clone().normalize());
      place('rib',c,(s0.x+e.x)/2,(s0.y+e.y)/2,(s0.z+e.z)/2,ar,d.length(),ar,0,0,0,q);
      place('round',c,e.x,e.y,e.z,ar*1.02,ar*1.02,ar*1.02);   // 手肘
      stem(c,e,vec(e.x,e.y+up,e.z),ar);
    }
    if(random()<.35) place('bead','#f7efc8',x,y+h+r*.72,z,r*.55,r*.3,r*.55);   // 頂上的白花
  }
  function organPipe(x,z,h) {   // 風琴管：一叢從底部長出來、微微往外斜的細柱
    const y=ground(x,z)-.13, c=choose(cactusColors), n=4+Math.floor(random()*4);
    shadow(x,z,h*.24);
    place('round',c,x,y,z,h*.09,h*.05,h*.09);
    for(let i=0;i<n;i++){
      const a=random()*tau, d=h*between(.01,.07), lean=between(.03,.15), hh=h*between(.5,1), r=h*between(.034,.048);
      const b=vec(x+cos(a)*d,y,z+sin(a)*d);
      stem(c,b,vec(b.x+cos(a)*hh*lean,y+hh,b.z+sin(a)*hh*lean),r);
    }
  }
  function tree(x,z,h,slender=false) {
    if(!slender && random()<.4) saguaro(x,z,h*.82);
    else organPipe(x,z,h*(slender?.72:.85));
  }
  function juniper(x,z,s) {   // 深綠色的矮杜松（照片裡山腳、河邊的樹）
    const y=ground(x,z);
    shadow(x,z,s*.8);
    branch('#7a5a3c',vec(x,y-.1,z),vec(x,y+s*.55,z),s*.1);
    for(let i=0;i<4;i++)
      place('pebble',choose(juniperColors),x+between(-.3,.3)*s,y+s*(.7+i*.2),z+between(-.3,.3)*s,
        s*between(.42,.6)*(1-i*.13),s*between(.38,.5),s*between(.42,.58)*(1-i*.13),0,random()*tau);
  }
  function bush(x,z,r,palette) {
    const y=ground(x,z);
    for(let i=0;i<3;i++){
      const a=i*tau/3+.5;
      place('pebble',palette[i],x+cos(a)*r*.28,y+r*(.38+.12*i),z+sin(a)*r*.29,r*.74,r*(.56+.04*i),r*.72,.16,a);
    }
  }
  function rocks(x,z,size,n) {
    for(let i=0;i<n;i++) {
      const a=random()*tau, d=size*between(.08,1.2);
      const px=x+d*cos(a), pz=z+d*sin(a), r=size*between(.32,.67);
      place('pebble',choose(['#c46e48','#d68a5c','#b45f3f','#e0a374']),px,ground(px,pz)+r*.17,pz,r*1.26,r*.8,r,between(-.4,.4),a);
    }
  }
  function flowers(x,z,size) {
    const palette=choose([['#ffe08a','#f39b4a'],['#f3a6b8','#ffe1a0'],['#f7c66b','#e9764d']]);   // 沙漠野花
    const n=3+Math.floor(random()*3);
    for(let i=0;i<n;i++) {
      const px=x+between(-.7,.7)*size, pz=z+between(-.6,.6)*size;
      const r=between(.095,.14)*size, y=ground(px,pz)+r*1.55;
      place('bead','#8a9a5a',px-.035,y-.10,pz,r*1.9,r*.95,r*1.7,.3,random()*3);
      for(let j=0;j<4;j++){
        const a=j*PI/2+.38;
        place('bead',palette[0],px+cos(a)*r*.68,y,pz+sin(a)*r*.68,r*.77,r*.43,r*.77,0,a);
      }
      place('bead',palette[1],px,y+r*.24,pz,r*.5,r*.43,r*.5);
    }
  }
  // 原型的蘑菇改成仙人掌片（扁扁的橢圓片疊在一起，少數開花）；2026-12-05 照家長照片重做
  function mushrooms(x,z,s) {
    s*=1.7;   // 比原型的蘑菇大一點，從飛機上看得到
    const y=ground(x,z), c=choose(['#8fb37a','#9dbc84','#a9c07e','#86ab73']);
    shadow(x,z,s*.7);
    const pad=(px,py,pz,r,ry,rz,flower)=>{
      place('round',c,px,py,pz,r*.8,r,r*.2,0,ry,rz);
      if(flower) place('bead',choose(['#ffd86b','#f6a3b5','#f7c36b']),px-Math.sin(rz)*r*.95,py+Math.cos(rz)*r*.95,pz,r*.16,r*.2,r*.16);
    };
    const n=2+Math.floor(random()*2);
    for(let i=0;i<n;i++){
      const r=s*between(.3,.42), ry=random()*tau, rz=between(-.35,.35);
      const px=x+between(-.45,.45)*s, pz=z+between(-.35,.35)*s, py=y+r*.85;
      pad(px,py,pz,r,ry,rz,false);
      const kids=1+Math.floor(random()*2);
      for(let k=0;k<kids;k++){
        const side=k===0?-1:1, cr=r*between(.72,.88), crz=rz+side*between(.35,.6);
        const ox=Math.cos(ry)*side*r*.42, oz=-Math.sin(ry)*side*r*.42;
        pad(px+ox-Math.sin(crz)*cr*.85,py+r*.9+Math.cos(crz)*cr*.8,pz+oz,cr,ry+between(-.3,.3),crz,random()<.45);
      }
    }
  }

  // Clusters leave clear sightlines down the river. The outer trees form the ridge skyline.
  for(let z=24;z>=-337;z-=2.25) {
    for(const side of [-1,1]) {
      const center=riverX(z), w=riverW(z);
      const pz=z+between(-1.8,1.8);
      const x=center+side*(w+between(4.4,19.9));
      const distance=Math.abs(x-lineX(pz));
      const cliff=side===1 && Math.abs(pz-FALLS_Z)<9;   // 瀑布水潭那一段不種
      if(distance>7.7 && !(Math.abs(pz+14)<5 && side===1) && !cliff) {
        const small=1-.4*inCanyon(pz);   // 峽谷裡的仙人掌矮一點，岩壁顯得更高
        if(random()<.63) tree(x,pz,between(4.3,8.7)*small,random()<.20);
        else if(random()<.35) juniper(x,pz,between(1.8,3));
        else bush(x,pz,between(1.2,2.3),choose(leafColors));
      }
      if(random()<.63 && !cliff) {
        const xx=center+side*(w+between(19,37));
        if(!(inCanyon(pz)>.2 && Math.abs(xx-lineX(pz))>20)) tree(xx,pz,between(6.5,11.0)*(1-.4*inCanyon(pz)),random()<.39);   // 峽谷裡岩壁會擋住
      }
      if(random()<.47) {
        const xx=center+side*(w+between(.7,4.4));
        const roll=random();
        if(roll<.22) mushrooms(xx,pz,between(.65,1.35));
        else if(roll<.46) flowers(xx,pz,between(.9,1.5));
        else if(roll<.72) rocks(xx,pz,between(.7,1.6),3);
        else bush(xx,pz,between(.5,1.3),choose(leafColors));
      }
    }
  }
  // 遠方紅砂岩：下面是點綴深綠灌木的紅土斜坡，上面是高低不齊、有直紋和橫向岩層的尖塔岩柱
  // （2026-12-05 家長照片參考：原本方塊台地看起來像房子）
  const rockBands=['#c0603a','#cf7348','#b35434','#d9875a','#c86a42'];
  function butte(x,z,h) {
    const g=Math.min(ground(x,z),ground(x-h*.5,z),ground(x+h*.5,z)), y0=g-h*.22, W=h*between(.75,1.05), D=W*between(.65,.95), ry=random()*tau;
    // 半埋在地裡的紅土丘（斜坡），上面點綴深綠小灌木
    place('round','#b65a38',x,y0,z,W,h*.55,D,0,ry);
    for(let i=0;i<18;i++){
      const a=random()*tau, rr=Math.sqrt(random())*.92;
      const lx=cos(a)*W*rr, lz=sin(a)*D*rr;
      const px=x+lx*cos(ry)+lz*sin(ry), pz=z-lx*sin(ry)+lz*cos(ry);
      const py=y0+h*.55*Math.sqrt(Math.max(0,1-rr*rr));
      if(py>ground(px,pz)+.3) place('pebble',choose(juniperColors),px,py+h*.012,pz,h*.032,h*.028,h*.032,0,random()*tau);
    }
    // 寬底座＋緊靠在一起、高低不齊的岩柱（中間的縫看起來像直紋）
    const baseTop=g+h*between(.42,.55);
    column(x,z,y0+h*.3,baseTop,W*.34);
    const n=2+Math.floor(random()*3);
    for(let i=0;i<n;i++){
      const lx=between(-.24,.24)*W, lz=between(-.14,.14)*D;
      const px=x+lx*cos(ry)+lz*sin(ry), pz=z-lx*sin(ry)+lz*cos(ry);
      column(px,pz,baseTop-h*.05,g+h*between(.72,1.05),h*between(.1,.15));
      const a=random()*tau, r=h*between(.06,.09);
      column(px+cos(a)*r*1.6,pz+sin(a)*r*1.6,baseTop-h*.05,g+h*between(.62,.88),r);
    }
  }
  function column(x,z,bottom,top,r) {   // 一根岩柱：3 層顏色不同、往上變細的岩層，頂上一塊不規則的岩石
    const seg=(top-bottom)/3, sq=between(.7,1), ry=random()*tau, start=Math.floor(random()*rockBands.length);
    for(let k=0;k<3;k++){
      const rk=r*(1-k*.12);
      place('rib',rockBands[(start+k)%rockBands.length],x,bottom+seg*(k+.5),z,rk,seg*1.02,rk*sq,0,ry+k*.4,0);
    }
    place('pebble',rockBands[(start+3)%rockBands.length],x,top,z,r*.82,r*.42,r*.78*sq,0,ry);
  }
  for(let z=40;z>-405;z-=14) {
    for(const side of [-1,1]) {
      const bx=lineX(z)+side*between(40,105), bz=z+between(-4,4), bh=between(18,36);
      if(inCanyon(bz)<.05) butte(bx,bz,bh);
    }
  }
  // 峽谷岩壁：每 5 公尺一段，三層往後退的直壁（有直紋的岩柱並排）＋中間的斜坡平台，最上層顏色比較淡
  // 岩壁離航線 26 公尺以上（金環、隧道判定都不變），兩端逐漸變矮接回原本的山坡
  const wallTiers=[['#a9503a','#b85c3e','#9c4a34'],['#c06a46','#cd7a50','#b8623f'],['#d9a27a','#e0b08a','#cf9670']];
  const wallFace=(z,side)=>lineX(z)+side*(27+2.2*sin(z*.13+side)+1.4*sin(z*.31));
  for(let z=CANYON0+8;z>=CANYON1-8;z-=4.6){
    const k=inCanyon(z); if(k<.05) continue;
    for(const side of [-1,1]){
      const fx=wallFace(z,side), g=ground(fx,z)-1.5, top=g+k*between(64,74);   // 家長：峽谷要比仙人掌高很多
      const t1=g+(top-g)*between(.34,.42), t2=g+(top-g)*between(.72,.8);
      // 山腳的斜坡（碎石坡）＋小灌木
      if(!(side===1 && Math.abs(z-FALLS_Z)<7)) place('round','#b8653f',fx-side*1.5,g,z,6.5,3+k*3,4.2,0,between(-.3,.3));   // 瀑布水潭那裡不放
      if(random()<.6) place('pebble',choose(juniperColors),fx-side*between(4,6),ground(fx-side*5,z)+.6,z+between(-2,2),.9,.7,.9,0,random()*tau);
      const tiers=[[fx+side*3,g,t1,5.2,0],[fx+side*7.5,t1-1.2,t2,5.6,1],[fx+side*12,t2-1.2,top,5.8,2]];
      for(const [x,b,t,r,i] of tiers){
        if(t-b<.6) continue;
        place('rib',choose(wallTiers[i]),x,(b+t)/2,z+between(-.6,.6),r,t-b,r*between(.9,1.1),0,random()*tau,0);
        // 每層上方的岩層平台（深綠杜松點綴）
        place('pebble',choose(wallTiers[Math.min(2,i+1)]),x-side*2.4,t,z,3.4,.9,3.1,0,random()*tau);
        if(i<2 && random()<.55) place('pebble',choose(juniperColors),x-side*between(2.6,4),t+.7,z+between(-1.5,1.5),1,.8,1,0,random()*tau);
      }
    }
  }
  // Crowned with overlapping clay shingles, each cottage has a circular window and timber door.
  function cottage(x,z,s,roof) {
    const y=ground(x,z);
    shadow(x,z,s*1.56);
    place('wood','#e2a06a',x,y+s*.83,z,s*1.03,s*1.75,s*.98);   // 紅土牆
    place('wood','#c97f4e',x,y+s*1.59,z,s*1.12,s*.22,s*1.08);
    place('cap',roof,x,y+s*1.69,z,s*1.51,s*1.12,s*1.46);
    for(let i=0;i<11;i++){
      const a=i*tau/11;
      place('round',i%2===0?roof:'#a9c86e',x+cos(a)*s*1.1,y+s*1.83,z+sin(a)*s*1.1,s*.48,s*.225,s*.41,0,a);
    }
    place('round','#654e3c',x-s*.28,y+s*.57,z+s*.85,s*.4,s*.64,s*.145);
    place('round','#ce9562',x-s*.28,y+s*.55,z+s*.93,s*.291,s*.51,s*.12);
    place('bead','#f4cb6b',x-s*.14,y+s*.53,z+s*1.05,s*.06,s*.06,s*.05);
    place('round','#69543b',x+s*.52,y+s*1.02,z+s*.77,s*.31,s*.33,s*.15);
    place('round','#f7d87e',x+s*.53,y+s*1.03,z+s*.88,s*.236,s*.247,s*.097);
    place('plank','#987047',x+s*.53,y+s*1.03,z+s*.974,s*.038,s*.42,s*.02);
    place('plank','#987047',x+s*.53,y+s*1.03,z+s*.973,s*.40,s*.036,s*.02);
    place('wood','#b98453',x+s*.64,y+s*2.48,z-s*.24,s*.19,s*1.04,s*.20,-.10);
    place('wood','#d4a277',x+s*.64,y+s*3.02,z-s*.29,s*.24,s*.16,s*.25);
    for(let i=0;i<3;i++) {
      const zz=z+s*(1.18+i*.25);
      place('plank','#c79a65',x-s*.26,ground(x-s*.26,zz)+s*.11,zz,s*(.88+.09*i),s*.16,s*.30,0,.035*i);
    }
  }
  const pathMat=new THREE.MeshLambertMaterial({vertexColors:true});
  function footpath(near,far,side) {
    const pos=[],colors=[],idx=[],steps=Math.ceil((near-far)/1.4);
    for(let k=0;k<=steps;k++) {
      const z=near+(far-near)*k/steps;
      const center=riverX(z)+side*(riverW(z)+3.15+.80*sin(z*.125));
      const width=.64+.11*cos(z*.19);
      for(const j of [-1,-.70,.70,1]){
        const x=center+j*width;
        pos.push(x,ground(x,z)+.094,z);
        const c=asColor(Math.abs(j)===1?'#d9a56c':'#f3d6a4');
        colors.push(c.r,c.g,c.b);
      }
    }
    for(let k=0;k<steps;k++)for(let j=0;j<3;j++){
      const a=k*4+j;idx.push(a,a+1,a+4,a+1,a+5,a+4);
    }
    coloredMesh('Sandy desert path',pos,idx,colors,chunk((near+far)/2).group,null,pathMat);
  }
  footpath(11,-21,1);footpath(-5,-44,-1);footpath(-64,-96,1);
  footpath(-141,-164,-1);footpath(-283,-315,-1);
  for(const [z,side,s,roof] of [[-14,1,1.72,'#8fb466'],[-31,-1,1.46,'#9cc070'],[-89,1,1.58,'#86ad5e'],[-155,-1,1.43,'#a2c477'],[-193,1,1.37,'#8db86a'],[-299,-1,1.65,'#96bb6c']]){   // 植栽屋頂（綠色）
    const x=riverX(z)+side*(riverW(z)+4.4);
    cottage(x,z,s,roof);
    flowers(x-side*1.6,z+2.0,1.8);
  }
  // 原型第一座橋旁的老橡樹；土島改成一棵特別高的老仙人掌（位置照原型）
  const oakZ=-37, oakX=riverX(oakZ)-riverW(oakZ)-9.6, oakY=ground(oakX,oakZ);
  tree(oakX,oakZ,12.5);
  for(let i=0;i<0;i++){   // 原型的樹根，仙人掌不需要
    const a=tau*i/6+.31;
    const ex=oakX+cos(a)*2.15,ez=oakZ+sin(a)*2.15;
    branch('#956940',vec(ex,ground(ex,ez)-.1,ez),vec(oakX,oakY+1.75,oakZ),.40);
  }
  let last;
  for(let i=0;i<0;i++) {   // 原型掛在樹上的燈串，土島不用
    const progress=i/10, x=oakX-3.5+progress*7,z=oakZ+1.95;
    const point=vec(x,oakY+7.50-sin(progress*PI)*1.55,z);
    if(last)branch('#886c43',last,point,.038);
    if(i%2===1)place('round','#ffdc8a',x,point.y-.16,z,.15,.21,.15);
    last=point;
  }
  mushrooms(oakX+2.4,oakZ+2.2,1.75);
  function bridge(z,angle) {
    const center=riverX(z), width=riverW(z)+1.7, posts=[];
    const xyz=(u,d,h)=>vec(center+u,.80+.39*cos(u/width*PI*.5)+h,z+u*angle+d);
    for(let i=0;i<23;i++) {
      const u=-width+(i+.5)*width*2/23,p=xyz(u,0,0);
      place('plank',choose(['#c69a69','#b9885c','#d2a36d']),p.x,p.y,p.z,width*2/23*.95,.18,1.74,-.03,-angle*.3,0);
    }
    for(const side of [-1,1]) {
      posts.length=0;
      for(let i=0;i<5;i++){
        const u=-width+i*width*.5,p=xyz(u,side*.78,.51);
        place('wood','#aa7c51',p.x,p.y,p.z,.102,.98,.102);
        posts.push(xyz(u,side*.78,.93));
      }
      for(let i=1;i<posts.length;i++) branch('#b98c69',posts[i-1],posts[i],.054);
    }
  }
  bridge(-7,-.15); bridge(-71,.18); bridge(-180,-.21); bridge(-307,.15);

  const fallsTexture=canvasTexture(64,128,(ctx,w,h)=>{
    ctx.fillStyle='#a4dbd4';ctx.fillRect(0,0,w,h);
    for(let i=0;i<62;i++){
      const x=between(0,w),y=between(0,h),len=between(9,36);
      ctx.fillStyle=choose(['#bcece1','#c5f0e2','#8acfc9','#d7f6e9']);
      for(let k=-1;k<=0;k++)ctx.fillRect(x,y+k*h,between(.5,2.3),len);
    }
  });
  const fallsMat=new THREE.MeshLambertMaterial({map:fallsTexture,side:THREE.DoubleSide});
  // 峽谷瀑布（2026-12-05 家長照片參考）：從右邊岩壁中上層的缺口直直落下，越往下越寬，
  // 落進岩壁腳下的大水潭（藍綠色、白色水花），水潭再流成小溪進大河。水源在峽谷上方的高地。
  function canyonFalls(z) {
    const fx=wallFace(z,1), g=ground(fx,z)-1.5, lip=g+46, face=fx-2.6, W=7.5;
    // 缺口後面的深色凹槽、兩邊的綠色青苔
    place('rib','#7d3a2a',fx+.5,(g+lip)/2+1,z,2.4,lip-g+2,2.6,0,0,0);
    for(const s of [-1,1]) for(let i=0;i<5;i++)
      place('pebble',choose(['#5f8a4d','#6f9a55','#4f7a45']),face+.9,g+2+i*4.2+between(-1,1),z+s*(W*.5+between(.3,1.2)),.45,1.1,.5,0,random()*tau);
    // 水：缺口上方一小段平流 → 邊緣 → 直直落下
    const pos=[],uv=[],idx=[],cols=6;
    const rows=[[lip+.5,fx+5,.5],[lip+.3,fx+1.5,.56],[lip+.1,face+.4,.62],[lip-1.4,face-.2,.68],
      [g+30,face-.45,.78],[g+15,face-.55,.92],[g+2.2,face-.7,1.08],[g+.5,face-.75,1.15]];
    let v=0;
    rows.forEach(([y,xx,w],k)=>{
      if(k) v+=Math.hypot(y-rows[k-1][0],xx-rows[k-1][1])/(2*W*.6);
      for(let j=0;j<=cols;j++){ const u=j/cols; pos.push(xx-Math.sin(u*PI)*.15,y,z+(u-.5)*W*w); uv.push(u*1.6,v); }
    });
    for(let k=0;k<rows.length-1;k++) for(let j=0;j<cols;j++){ const a=k*(cols+1)+j; idx.push(a,a+cols+1,a+1,a+1,a+cols+1,a+cols+2); }
    coloredMesh('Canyon waterfall',pos,idx,null,chunk(z).group,uv,fallsMat);
    // 大水潭＋水花＋潭邊的大石頭
    const px=face-5.5, py=Math.max(ground(px,z),g+.6)+.12;
    place('round','#7fd0c8',px,py,z,6.2,.18,6.8);
    place('round','#d4f1ea',face-1.4,py+.2,z,2.6,.6,W*.62);
    for(let j=0;j<22;j++) place('bead',choose(['#e8f8f0','#d4f1ea','#ffffff']),face-between(.4,3.2),py+between(.3,1),z+between(-1,1)*W*.6,between(.5,.9),between(.35,.7),between(.5,.8));
    for(let j=0;j<7;j++){ const a=between(.6,5.6); place('pebble',choose(['#b86a48','#9c5a3c','#c98a62']),px+Math.cos(a)*6.6,py,z+Math.sin(a)*7,between(.6,1.3),between(.4,.8),between(.6,1.2),0,random()*tau); }
    // 水潭流進大河的小溪
    const spos=[],suv=[],sidx=[],sx0=px-5.5,sz0=z+1.5,sx1=riverX(z+5)+riverW(z+5)*.5,sz1=z+5;
    for(let k=0;k<=10;k++){
      const t=k/10, cx=sx0+(sx1-sx0)*t, cz=sz0+(sz1-sz0)*t+Math.sin(t*PI)*1.6, w=1.3*(1-.35*t);
      const cy=Math.max(ground(cx,cz)+.12,.16);
      spos.push(cx,cy,cz-w,cx,cy,cz+w); suv.push(0,t*4,1,t*4);
    }
    for(let k=0;k<10;k++){ const a=k*2; sidx.push(a,a+1,a+2,a+1,a+3,a+2); }
    coloredMesh('Canyon creek',spos,sidx,null,chunk(z).group,suv,fallsMat);
  }
  canyonFalls(FALLS_Z);

  // Form a single precomputed mesh from rails, repeated arches, and concentric entrance bands.
  const railPos=[],railNormal=[],railColor=[],railIdx=[];
  function tube(points,r,color,reference,facets=7) {
    const start=railPos.length/3,c=asColor(color);
    for(let i=0;i<points.length;i++) {
      const delta=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const n=delta.clone().cross(reference).normalize(),b=delta.clone().cross(n).normalize();
      for(let j=0;j<facets;j++){
        const a=tau*j/facets,nx=n.clone().multiplyScalar(cos(a)).addScaledVector(b,sin(a));
        const p=points[i].clone().addScaledVector(nx,r);
        railPos.push(p.x,p.y,p.z);railNormal.push(nx.x,nx.y,nx.z);railColor.push(c.r,c.g,c.b);
      }
    }
    for(let i=0;i<points.length-1;i++) for(let j=0;j<facets;j++){
      const a=start+i*facets+j,k=start+i*facets+(j+1)%facets;
      railIdx.push(a,k,a+facets,k,k+facets,a+facets);
    }
  }
  const spectrum=['#e98b86','#efab76','#eed077','#abcf90','#82c8bc','#83b6cf','#ad9bca'];
  function frame(p) {
    const path=route(p).clone();
    const t=route(Math.min(1,p+.001)).clone().sub(route(Math.max(0,p-.001))).normalize();
    const right=t.clone().cross(axis).normalize();
    const up=right.clone().cross(t).normalize();
    return {path,t,right,up};
  }
  function hoopPoint(f,a,r) {
    return f.path.clone().addScaledVector(f.right,cos(a)*r).addScaledVector(f.up,sin(a)*r);
  }
  const p0=tunnelShape.start,p1=tunnelShape.end;
  for(const p of [p0,p1]) {
    const f=frame(p);
    for(const side of [-1,1]) {
      for(let i=0;i<5;i++) {
        const world=f.path.clone().addScaledVector(f.right,side*(5.5+i*.47));
        const yy=f.path.y-4.7+.5*sin(i*.85);
        place('round','#f6ecd3',world.x,yy,world.z,1.23,1.0+.25*sin(i),1.07);
      }
    }
  }
  // 2026-12-07 家長：實心彩虹管 → 半透明光環（一圈一個顏色，紅橙黃綠藍靛紫輪流；邊緣與拱腳淡出）。只是外觀，判定在 tunnel.js。
  const glowPos=[],glowColor=[],glowIdx=[];
  const bandColors=spectrum.map(asColor);
  function glowRing(p,rIn,rOut,alpha,c) {
    const f=frame(p),A=40,R=14,start=glowPos.length/3;
    for(let i=0;i<=A;i++){
      const s=i/A,a=-.76+(PI+1.52)*s,tip=Math.min(1,s/.12,(1-s)/.12);
      for(let j=0;j<=R;j++){
        const u=j/R,q=hoopPoint(f,a,rOut+(rIn-rOut)*u);   // u：0 外緣 → 1 內緣
        const edge=Math.pow(Math.sin(PI*u),.55);
        glowPos.push(q.x,q.y,q.z); glowColor.push(c.r,c.g,c.b,alpha*edge*tip*tip*(3-2*tip));
      }
    }
    for(let i=0;i<A;i++) for(let j=0;j<R;j++){
      const v=start+i*(R+1)+j; glowIdx.push(v,v+1,v+R+1,v+1,v+R+2,v+R+1);
    }
  }
  const RINGS=26;   // 2026-12-07 家長：間距縮短一半（原 13）
  // 半透明不寫深度，會照建立順序畫：先建出口那頭（遠）、最後建入口（近），近的才會蓋在遠的上面（飛機一定往出口飛）
  for(let k=RINGS;k>=0;k--){
    const portal=k===0||k===RINGS;
    glowRing(p0+(p1-p0)*k/RINGS,portal?6.1:6.25,portal?8.5:7.45,portal?.78:.62,bandColors[k%7]);
  }
  const glowGeo=new THREE.BufferGeometry();
  glowGeo.setAttribute('position',new THREE.Float32BufferAttribute(glowPos,3));
  glowGeo.setAttribute('color',new THREE.Float32BufferAttribute(glowColor,4));
  glowGeo.setIndex(glowIdx);
  const glow=new THREE.Mesh(glowGeo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  glow.name='Rainbow light rings'; glow.renderOrder=5; root.add(glow);
  // Wide clay chevrons lie below the flight path. They use the rail mesh's
  // existing vertex buffers and material, with no input or collision updates.
  for(let i=1;i<=7;i++){
    const f=frame(p0+(p1-p0)*i/8);
    const heel=f.path.clone().addScaledVector(f.up,-3.8).addScaledVector(f.t,-.85);
    const tip=f.path.clone().addScaledVector(f.up,-3.1).addScaledVector(f.t,1.05);
    const arrow=[heel.clone().addScaledVector(f.right,-1.15),tip,heel.clone().addScaledVector(f.right,1.15)];
    tube(arrow.map(p=>p.clone().addScaledVector(f.up,-.10)),.23,'#4a8375',f.up,6);
    tube(arrow,.16,'#fff1aa',f.up,6);
  }
  // Two checkered flags distinguish the exit arch from the repeated rings.
  const exit=frame(p1);
  for(const side of [-1,1]){
    const foot=exit.path.clone().addScaledVector(exit.right,5.7*side).addScaledVector(exit.up,1.35);
    const peak=foot.clone().addScaledVector(exit.up,2.9);
    tube([foot,peak],.10,'#b78046',exit.t,6);
    const flagPoint=(column,row)=>peak.clone().addScaledVector(exit.right,side*column*.60)
      .addScaledVector(exit.up,-row*.60-column*.06).addScaledVector(exit.t,.15*sin(column*1.6));
    for(let column=0;column<3;column++)for(let row=0;row<2;row++){
      const start=railPos.length/3,c=asColor((column+row)%2?'#3f6659':'#fff1c0');
      const corners=[flagPoint(column,row),flagPoint(column,row+1),flagPoint(column+1,row+1),flagPoint(column+1,row)];
      if(side<0)corners.reverse();
      for(const p of corners){
        railPos.push(p.x,p.y,p.z);railNormal.push(-exit.t.x,-exit.t.y,-exit.t.z);railColor.push(c.r,c.g,c.b);
      }
      railIdx.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  const tunnel=coloredMesh('Curved rainbow tunnel',railPos,railIdx,railColor);
  tunnel.geometry.setAttribute('normal',new THREE.Float32BufferAttribute(railNormal,3));

  // Cloud groups sit behind the ridges and above the playable corridor.
  for(let z=12;z>=-413;z-=21) {
    const x=lineX(z)+choose([-1,1])*between(15,66),y=between(23,39);
    const s=between(1.1,2.1);
    if(inCanyon(z)>.05) continue;   // 峽谷裡的雲會卡進岩壁
    for(let i=0;i<4;i++){
      const r=(i===1?2.9:between(1.3,2.3))*s;
      place('round','#fff4ea',x+(i-1.5)*2.18*s,y+(i===1?.65:0)*s,z+sin(i*2)*.32*s,r*1.20,r*.66,r*.77,.06,i);
    }
  }
  for(const item of chunks.values()){
    for(const [form,instances] of item.batches) {
      const mesh=new THREE.InstancedMesh(geometry[form],form==='shadow'?shadowMat:surface,instances.length);
      mesh.name='Shared '+form;
      instances.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m); if(form!=='shadow')mesh.setColorAt(i,c);});
      mesh.computeBoundingSphere?.();
      item.group.add(mesh);
    }
    item.batches.clear();
  }
  function update(t,progress) {
    streamTexture.offset.y=(t*.067)%1;
    fallsTexture.offset.y=1-(t*.69)%1;   // 2026-12-05 家長：原本看起來往上流 → 改成往下流
    const z=-300*progress;
    for(const c of chunks.values()) c.group.visible=c.z<z+34 && c.z+stretch>z-185;
    tunnel.visible=glow.visible=z<-48 && z>-321;
  }
  update(0,0);
  return {update, ground};   // ground：小火車要貼著地面跑
}
