import * as THREE from './vendor/three.module.min.js';
import {createWorld} from './world.js';
import {createAircraft} from './aircraft.js';
import {coursePoint, gates, createFlight, stepFlight, retryFlight, guidance} from './flight.js';
import {createRunRecord} from './record.js';

const $ = id => document.getElementById(id);
const stages = ['森林山谷', '河流瀑布', '彩虹隧道'];
const route = p => {const v=coursePoint(p);return new THREE.Vector3(v.x,v.y,v.z)};
const input = {x: 0, y: 0, pointer: null};
const keys = new Set();
const clamp = THREE.MathUtils.clamp;
let state = 'home';
let session = null;
let lastRun = null;
let lastCleanup = null;
let frameId = 0;
let generation = 0;
let runLog = null;
let countdownTimer = 0;
let requestedMode = 'fullscreen';
let fullscreenSettled = false;
let sceneReady = false;
let sessionsStarted = 0;
let sessionsDisposed = 0;
let panelFocus;
let testMode = new URLSearchParams(location.search).get('test') === '1';
const pageReady = {ms: performance.now()};
function setPhase(next) {
  state=next;
  $('game').dataset.phase=next;
  $('preflight').hidden=next!=='preparing';
  $('countdown').hidden=next!=='countdown';
}
function resourceSizes() {
  const entries=[...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
    .filter(entry=>entry.entryType==='navigation' || new URL(entry.name,location.href).origin===location.origin);
  return {
    resourceCount:entries.length,
    responseBodyBytes:entries.reduce((sum,entry)=>sum+(entry.encodedBodySize||0),0),
    transferBytes:entries.reduce((sum,entry)=>sum+(entry.transferSize||0),0)
  };
}
if (document.readyState !== 'complete') addEventListener('load', () => {pageReady.ms = performance.now()}, {once:true});

function humanBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n/1024).toFixed(1) + ' KiB';
  return (n/1048576).toFixed(2) + ' MiB';
}
function sceneInventory(scene) {
  const geometries=new Set(), materials=new Set(), textures=new Set(), arrays=new Set();
  for (const obj of Array.from(scene.children)) obj.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    for (const attr of [node.instanceMatrix,node.instanceColor]) if (attr) arrays.add(attr.array);
    if (node.material) for (const m of [].concat(node.material)) materials.add(m);
  });
  for (const g of geometries) {
    for (const a of Object.values(g.attributes)) arrays.add(a.array ?? a.data.array);
    if (g.index) arrays.add(g.index.array);
  }
  for (const m of materials) for (const entry of Object.values(m)) if (entry?.isTexture) textures.add(entry);
  const geometryBytes = [...arrays].reduce((sum,a)=>sum+a.byteLength,0);
  const textureBytes = [...textures].reduce((sum,tex)=>sum + tex.image.width*tex.image.height*4,0);
  return {geometries,materials,textures,geometryBytes,textureBytes};
}
function disposeScene(scene) {
  const items=sceneInventory(scene);
  scene.traverse(o=>{if (o.isInstancedMesh) o.dispose?.()});
  for (const tex of items.textures) tex.dispose();
  for (const g of items.geometries) g.dispose();
  for (const m of items.materials) m.dispose();
  scene.clear();
}
function gateModel(scene, g, idx, shared) {
  const group=new THREE.Group();
  group.position.set(g.x,g.y,g.z);
  const hoop=new THREE.Mesh(shared.ring,shared.gold);
  group.add(hoop);
  // Four ivory cuffs mark the opening even against the rainbow's many arches.
  for(let i=0;i<4;i++) {
    const cuff=new THREE.Mesh(shared.cuff,shared.ivory);
    cuff.rotation.z=i*Math.PI/2-.095;
    group.add(cuff);
  }
  const sign=document.createElement('canvas'); sign.width=128; sign.height=64;
  const ctx=sign.getContext('2d');
  ctx.fillStyle='#244f43'; ctx.beginPath(); ctx.roundRect(2,2,124,60,28);ctx.fill();
  ctx.lineWidth=4;ctx.strokeStyle='#ffe299';ctx.stroke();
  ctx.fillStyle='#fff2c0';ctx.font='bold 38px sans-serif';ctx.textAlign='center';
  ctx.textBaseline='middle';ctx.fillText('0'+(idx+1),64,34);
  const tex=new THREE.CanvasTexture(sign);tex.colorSpace=THREE.SRGBColorSpace;
  const badge=new THREE.Mesh(shared.sign,new THREE.MeshBasicMaterial({map:tex,transparent:true}));
badge.position.set(0,g.radius+.38,0);group.add(badge);
  scene.add(group);return group;
}
function newSession(renderer, startedAt) {
  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0xcbe4dc,40,152);
  const camera=new THREE.PerspectiveCamera(55,1,.15,195);
  scene.add(new THREE.HemisphereLight(0xfffae0,0xbcc8a0,1.66));
  const sun=new THREE.DirectionalLight(0xffeed0,2.15);
  sun.position.set(-32,50,18);scene.add(sun);
  const world=createWorld(THREE,scene,route);
  const aircraft=createAircraft(THREE); scene.add(aircraft.model);
  aircraft.model.rotation.order='YXZ';
  const gateRadius=gates[0].radius;
  const shared={
    ring:new THREE.TorusGeometry(gateRadius,.145,8,60),
    cuff:new THREE.TorusGeometry(gateRadius,.159,8,4,.19),
    sign:new THREE.PlaneGeometry(1.25,.625),
    gold:new THREE.MeshLambertMaterial({color:0xf4b739,emissive:0x553008,emissiveIntensity:.22}),
    ivory:new THREE.MeshLambertMaterial({color:0xfff1b4})
  };
  const rings=gates.map((g,i)=>gateModel(scene,g,i,shared));
  // Small fixed lights describe the course through the bends. They have no collision or steering effect.
  const trailGeometry=new THREE.IcosahedronGeometry(.19,1);
  const trailMaterial=new THREE.MeshLambertMaterial({color:0xffeab0,emissive:0xf9a739,emissiveIntensity:.55});
  const lights=gates.map((g,i)=>{
    const from=i?gates[i-1].at:0;
    const count=Math.max(2,Math.floor((g.at-from)*300/5.3));
    const mesh=new THREE.InstancedMesh(trailGeometry,trailMaterial,count);
    const matrix=new THREE.Matrix4();
    for(let j=0;j<count;j++){
      const point=coursePoint(from+(j+.65)*(g.at-from)/count);
      mesh.setMatrixAt(j,matrix.makeTranslation(point.x,point.y,point.z));
    }
    scene.add(mesh);return mesh;
  });
  const flight=createFlight();
  const inventory=sceneInventory(scene);
  const ratio=Math.min(devicePixelRatio||1,1.5);
  const stats={fps:0,averageFps:0,frames:0,drawCalls:0,triangles:0,
    geometryBytes:inventory.geometryBytes,textureBytes:inventory.textureBytes,
    loadMs:0,pageLoadMs:Math.round(pageReady.ms),pixelRatio:ratio,renderWidth:0,renderHeight:0,
    dprReductions:0,slowFramesOver50ms:0,longestFrameMs:0,
    fullSeconds:0,secondsAtLeast30Fps:0,minFramesInFullSecond:null};
  return {scene,camera,world,aircraft,rings,lights,renderer,stats,startedAt,flight,
    wallTime:0,target:new THREE.Vector3(),prev:0,frameHistogram:new Uint32Array(501),
    secondBucket:0,bucketFrames:0,controlsUsed:{touch:0,mouse:0,pen:0,keyboard:0},
    pathHistory:[],sampleTime:0,sampleFrames:0,slowWindows:0,cooldown:0,toastUntil:0,stage:-1,
    guidanceCache:null,guidanceAt:-1,hudSignature:'',lastCheckpoint:0};
}
function resize() {
  if (!session) return;
  const {renderer,camera,stats}=session;
  const width=Math.max(1,$('viewport').clientWidth), height=Math.max(1,$('viewport').clientHeight);
  renderer.setPixelRatio(stats.pixelRatio);
  renderer.setSize(width,height,false);
  stats.renderWidth=renderer.domElement.width;stats.renderHeight=renderer.domElement.height;
  camera.aspect=width/height;camera.updateProjectionMatrix();
  if (['paused','preparing','countdown','missed'].includes(state)) renderer.render(session.scene,camera);
}
function steerAxes() {
  const key=(code,letter)=>Number(keys.has(code)||keys.has(letter));
  let x=clamp(input.x+key('ArrowRight','d')-key('ArrowLeft','a'),-1,1);
  let y=clamp(input.y+key('ArrowUp','w')-key('ArrowDown','s'),-1,1);
  const size=Math.max(1,Math.hypot(x,y));
  return {x:x/size,y:y/size};
}
function pose(s,dt,snap=false) {
  const f=s.flight, p=f.progress, position=f.position;
  const forward=new THREE.Vector3(Math.sin(f.heading),0,-Math.cos(f.heading));
  const aircraft=s.aircraft.model;
  aircraft.position.set(position.x,position.y,position.z);
  aircraft.rotation.set(f.pitch,-f.heading,f.bank,'YXZ');

  // Place the camera on the pilot's recent track so tight turns also work in portrait.
  const back=clamp(8.25/Math.max(s.camera.aspect,.33),8.1,17.5);
  const trail=s.pathHistory;
  if(!trail.length)trail.push(aircraft.position.clone().addScaledVector(forward,-24));
  if(trail.at(-1).distanceToSquared(aircraft.position)>.55)trail.push(aircraft.position.clone());
  while(trail.length>48)trail.shift();
  const cameraPos=aircraft.position.clone().addScaledVector(forward,-back);
  let current=aircraft.position,remaining=back;
  for(let i=trail.length-1;i>=0;i--){
    const previous=trail[i], length=previous.distanceTo(current);
    if(length>=remaining && length>0){cameraPos.copy(current).lerp(previous,remaining/length);break}
    remaining-=length;current=previous;
  }
  const cameraP=-cameraPos.z/300;
  const interior=THREE.MathUtils.smoothstep(cameraP,.62,.68)*(1-THREE.MathUtils.smoothstep(cameraP,.93,.98));
  cameraPos.y+=THREE.MathUtils.lerp(back*.23+1.1,2.25,interior);
  const follow=snap?1:1-Math.exp(-dt*8);
  s.camera.position.lerp(cameraPos,follow);
  if(interior>.01){
    const center=coursePoint(-s.camera.position.z/300);
    const dx=s.camera.position.x-center.x,dy=s.camera.position.y-center.y;
    const distance=Math.hypot(dx,dy);
    if(distance>4.65){
      const scale=THREE.MathUtils.lerp(1,4.65/distance,interior);
      s.camera.position.x=center.x+dx*scale;s.camera.position.y=center.y+dy*scale;
    }
  }
  const look=aircraft.position.clone().addScaledVector(forward,3.5);
  look.y+=.8;
  s.target.lerp(look,follow);s.camera.lookAt(s.target);
  s.rings.forEach((ring,i)=>{ring.visible=i===f.passed});
  s.lights.forEach((mesh,i)=>{mesh.visible=i===f.passed});
  s.world.update(f.elapsed,p);s.aircraft.update(f.elapsed);
}
function getGuide(s) {
  if(!s.guidanceCache || s.flight.elapsed-s.guidanceAt>=.1 || s.lastCheckpoint!==s.flight.passed) {
    s.guidanceCache=guidance(s.flight);
    s.guidanceAt=s.flight.elapsed;
  }
  return s.guidanceCache;
}
function hud(s) {
  const f=s.flight;
  const stage=Math.min(2,f.passed);
  if(s.stage!==stage){s.stage=stage;$('flightStage').textContent=stages[stage]}
  const seconds=Math.floor(f.elapsed);
  $('flightClock').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  $('flightTrack').style.width=(f.progress*100)+'%';
  $('gateCount').textContent=f.passed+' / 3';
  $('retryCount').textContent='重試 '+f.retries+' 次';
  if(f.passed<3){
    const g=getGuide(s);
    const target=g.target||g;
    const dx=target.x-f.position.x,dz=f.position.z-target.z,dy=target.y-f.position.y;
    const error=Math.atan2(dx,Math.max(.1,dz))-f.heading;
    const horizontal=error>.10?'右轉':error<-.10?'左轉':'保持航向';
    const vertical=dy>1?'爬升':dy< -1?'下降':'保持高度';
    const approach=f.passed===2&&f.progress>=.64&&f.progress<.93?'沿隧道彎道':'對準光點';
    const distance=Math.max(0,Math.round(f.position.z-gates[stage].z));
    const signature=[stage,horizontal,vertical,distance,approach].join('/');
    if(signature!==s.hudSignature){
      $('guideTitle').textContent='檢查點 0'+(stage+1);
      $('guideRange').textContent='前方 '+distance+' m';
      $('guideInstruction').textContent=approach+'　'+horizontal+' · '+vertical;
      s.hudSignature=signature;
    }
  }
  if(f.elapsed>s.toastUntil)$('toast').hidden=true;
}
function testPanel() {
  for (const id of ['diagBtn','gameDiagBtn']) $(id).setAttribute('aria-pressed',String(testMode));
  $('lastExportBtn').hidden=!testMode || !lastRun || state!=='home';
  $('diag').hidden=!testMode || !session || !['paused','flying'].includes(state);
  if($('diag').hidden) return;
  const m=session.stats;
  $('diag').innerHTML='<b>飛行遙測</b><dl>'+[
    ['即時 FPS',m.fps?m.fps.toFixed(1):'取樣中'],['平均 FPS',m.averageFps?m.averageFps.toFixed(1):'取樣中'],
    ['Draw calls',m.drawCalls],['三角面',m.triangles.toLocaleString('zh-TW')],
    ['模型緩衝',humanBytes(m.geometryBytes)],['貼圖像素',humanBytes(m.textureBytes)],
    ['起飛載入',m.loadMs+' ms'],['繪圖尺寸',m.renderWidth+' × '+m.renderHeight]
  ].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
}
function updateStats(s,dt) {
  const m=s.stats;
  m.frames++;s.wallTime+=dt;s.sampleTime+=dt;s.sampleFrames++;
  const bucket=Math.floor(s.wallTime);
  if(bucket>s.secondBucket) {
    const completed=bucket-s.secondBucket;
    const frames=s.bucketFrames;
    const minimum=completed>1?0:frames;
    m.fullSeconds+=completed;
    if(frames>=30)m.secondsAtLeast30Fps++;
    m.minFramesInFullSecond=Math.min(m.minFramesInFullSecond??minimum,minimum);
    s.secondBucket=bucket;s.bucketFrames=0;
  }
  s.bucketFrames++;
  const frameMs=dt*1000;
  m.longestFrameMs=Math.max(m.longestFrameMs,Math.round(frameMs));
  if(frameMs>50)m.slowFramesOver50ms++;
  s.frameHistogram[Math.min(500,Math.round(frameMs))]++;
  m.drawCalls=s.renderer.info.render.calls;m.triangles=s.renderer.info.render.triangles;
  m.averageFps=m.frames/s.wallTime;
  if(s.sampleTime<.5) return;
  m.fps=s.sampleFrames/s.sampleTime;s.sampleFrames=0;s.sampleTime=0;
  s.slowWindows=m.fps<29?s.slowWindows+1:0;
  if(s.slowWindows>=3 && s.wallTime>s.cooldown && m.pixelRatio>.65) {
    m.pixelRatio=Math.max(.65,+(m.pixelRatio*.8).toFixed(2));
    m.dprReductions++;s.cooldown=s.wallTime+2;s.slowWindows=0;resize();
  }
  testPanel();
}
function frame(now) {
  frameId=0;
  const s=session;if(!s||state!=='flying')return;
  const dt=s.prev ? (now-s.prev)/1000 : 0;
  s.prev=now;
  const axes=steerAxes();
  stepFlight(s.flight,Math.min(dt,.25),axes.x,axes.y);
  pose(s,Math.min(.2,dt));
  s.renderer.render(s.scene,s.camera);
  if(dt>0)updateStats(s,dt);
  hud(s);
  if(s.flight.status==='missed'){missed();return}
  if(s.flight.status==='won'){finish();return}
  if(s.flight.passed>s.lastCheckpoint){
    s.lastCheckpoint=s.flight.passed;
    $('toast').textContent='✓ 通過檢查點 0'+s.flight.passed;
    $('toast').hidden=false;s.toastUntil=s.flight.elapsed+1.45;
  }
  frameId=requestAnimationFrame(frame);
}
function statsSnapshot(s) {
  const stats={...s.stats};let cumulative=0;
  for(let i=0;stats.frames && i<s.frameHistogram.length;i++){
    cumulative+=s.frameHistogram[i];
    if(cumulative>=stats.frames*.95){stats.p95FrameMs=i;break}
  }
  return stats;
}
function snapshot() {
  const s=session,f=s?.flight;
  const record=f?{
    elapsed:f.elapsed,progress:f.progress,position:{...f.position},heading:f.heading,bank:f.bank,pitch:f.pitch,
    activeCheckpoint:f.passed<3?f.passed+1:null,passed:f.passed,attempted:f.attempts.length,
    won:f.status==='won',reason:f.reason,retries:f.retries,
    checkpointResults:f.attempts.map(a=>({...a})),guidance:f.passed<3?guidance(f):null,
    stats:statsSnapshot(s),controlsUsed:{...s.controlsUsed},assets:s.assets,
    surface:{width:innerWidth,height:innerHeight,devicePixelRatio}
  }:lastRun||{elapsed:0,progress:0,passed:0,won:false,stats:{}};
  return {...record,...runLog?.fields(state,record),state,rendererAlive:!!s,rafActive:!!frameId,
    sessionsStarted,sessionsDisposed,cleanup:s?null:lastCleanup?{...lastCleanup}:null};
}
window.woodFlight={snapshot};
function stopLoop() {cancelAnimationFrame(frameId);frameId=0}
function release() {
  stopLoop();resetControls();
  if(!session)return;
  const s=session, r=s.renderer;
  session=null;
  r.domElement.removeEventListener('webglcontextlost',contextLost);
  disposeScene(s.scene);
  r.renderLists.dispose();r.dispose();
  lastCleanup={geometries:r.info.memory.geometries,textures:r.info.memory.textures,framesScheduled:0};
  r.forceContextLoss();r.domElement.remove();
  sessionsDisposed++;
}
function openModal(title,body,actions) {
  if($('modal').hidden)panelFocus=document.activeElement;
  resetControls();
  $('modalTitle').textContent=title;$('modalBody').innerHTML=body;
  const parent=$('modalActions'); parent.replaceChildren();
  for(const [action,label,primary] of actions) {
    const b=document.createElement('button');b.type='button';b.dataset.action=action;b.textContent=label;
    b.className=primary?'primary':'secondary';parent.append(b);
  }
  $('modal').hidden=false;parent.querySelector('button')?.focus({preventScroll:true});
}
function closeModal() {
  $('modal').hidden=true;
  if(panelFocus?.isConnected && panelFocus.offsetParent) panelFocus.focus({preventScroll:true});
}
function home(reason='user-exit') {
  const previous=state;
  generation++;clearTimeout(countdownTimer);countdownTimer=0;
  resetControls();
  if(runLog && previous!=='home' && previous!=='finished'){
    runLog.end(reason==='user-exit'?'exited':'incomplete');
    lastRun=snapshot();
  }
  release();closeModal();setPhase('home');
  $('game').hidden=true;$('home').hidden=false;$('toast').hidden=true;$('startBtn').disabled=false;
  testPanel();$('startBtn').focus({preventScroll:true});
  if(document.fullscreenElement && requestedMode==='fullscreen')document.exitFullscreen?.().catch(()=>{});
}
function contextLost(event) {
  event.preventDefault();home('context-lost');
  openModal('3D 畫面已中斷','<p>瀏覽器已釋放繪圖資源。可回到起飛區重新載入航線。</p>',[['close','回到起飛區',true]]);
}
function updateReady() {
  $('prepareReadyBtn').disabled=!sceneReady||!fullscreenSettled;
}
async function requestDisplay(mode, log){
  const willRequest=mode==='fullscreen'&&!document.fullscreenElement&&typeof document.documentElement.requestFullscreen==='function';
  const request=log.fullscreenRequest(mode==='windowed'?'windowed-button':'fullscreen-button',willRequest);
  let result, detail;
  try{
    if(mode==='windowed'){
      if(document.fullscreenElement)await document.exitFullscreen();
      result='skipped';
    }else if(document.fullscreenElement)result='already-fullscreen';
    else if(!document.documentElement.requestFullscreen)result='unsupported';
    else {
      await document.documentElement.requestFullscreen({navigationUI:'hide'});
      result='entered';
    }
  }catch(error){result='rejected';detail=error?.name||'Error'}
  log.fullscreenResult(request,result,detail);return result;
}
async function selectDisplay(mode,log,ticket) {
  const result=await requestDisplay(mode, log);
  if(ticket!==generation){
    if(result==='entered' && (state==='home'||requestedMode==='windowed') && document.fullscreenElement)
      document.exitFullscreen?.().catch(()=>{});
    return;
  }
  fullscreenSettled=true;
  $('fullscreenNote').textContent=document.fullscreenElement?'等手機的全螢幕提示消失，再試試搖桿。':
    mode==='windowed'?'目前使用一般瀏覽器畫面。':'目前使用一般瀏覽器畫面，一樣可以試飛。';
  updateReady();
}
async function start(mode='fullscreen') {
  if(state!=='home' && state!=='finished')return;
  const ticket=++generation, startedAt=performance.now();
  release();lastRun=null;closeModal();
  requestedMode=mode;sceneReady=false;fullscreenSettled=false;
  runLog=createRunRecord();setPhase('preparing');runLog.preparationStarted();
  $('startBtn').disabled=true;$('home').hidden=true;$('game').hidden=false;
  $('toast').hidden=true;$('fullscreenNote').textContent='正在準備飛行畫面…';
  $('practiceFeedback').textContent='試著推一推搖桿';updateReady();testPanel();
  // requestFullscreen must run under the button's user activation.
  void selectDisplay(mode,runLog,ticket);
  await new Promise(resolve=>requestAnimationFrame(resolve));
  if(ticket!==generation)return;
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',stencil:false});
    renderer.setClearColor(0xcbe7e2,0);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.domElement.setAttribute('aria-label','木島第三人稱 3D 飛行畫面');
    $('viewport').replaceChildren(renderer.domElement);
    session=newSession(renderer,startedAt);sessionsStarted++;
    renderer.domElement.addEventListener('webglcontextlost',contextLost);
    resize();pose(session,0,true);renderer.render(session.scene,session.camera);hud(session);
    $('toast').hidden=true;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    if(ticket!==generation || !session)return;
    sceneReady=true;session.stats.loadMs=Math.round(performance.now()-startedAt);
    session.assets=resourceSizes();
    session.stats.drawCalls=renderer.info.render.calls;session.stats.triangles=renderer.info.render.triangles;
    updateReady();testPanel();
  } catch(error) {
    console.error(error);
    if(renderer && !session){renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()}
    home('load-error');openModal('無法啟動 3D 飛行','<p>此瀏覽器無法建立 WebGL 畫面。請使用開啟硬體加速的 Chrome 再試一次。</p>',[['close','回到起飛區',true]]);
  }
}
function cancelCountdown(){
  if(state!=='countdown')return;
  clearTimeout(countdownTimer);countdownTimer=0;setPhase('preparing');
  runLog.preparationStarted();updateReady();
}
function readyForTakeoff(){
  if(state!=='preparing'||!sceneReady||!fullscreenSettled||document.hidden)return;
  resetControls();runLog.preparationCompleted();setPhase('countdown');
  let remaining=3;
  function tick(){
    if(state!=='countdown')return;
    if(document.hidden){cancelCountdown();return}
    if(remaining===0){
      countdownTimer=0;setPhase('flying');runLog.flightStarted();session.prev=0;testPanel();
      frameId=requestAnimationFrame(frame);return;
    }
    $('countdown').textContent=String(remaining--);
    countdownTimer=setTimeout(tick,1000);
  }
  tick();
}
function pause() {
  if(state!=='flying')return;stopLoop();setPhase('paused');
  openModal('飛行已暫停','<p>'+stages[session.stage]+'　·　已飛行 '+Math.floor(session.flight.elapsed)+' 秒</p>',[['resume','繼續飛行',true],['export','匯出目前紀錄',false],['exit','離開飛行',false]]);
}
function resume() {
  if(state!=='paused'||document.hidden)return;
  closeModal();setPhase('flying');session.prev=0;
  frameId=requestAnimationFrame(frame);
}
function missed() {
  setPhase('missed');stopLoop();testPanel();
  const s=session,f=s.flight,n=f.passed+1;
  const tunnel=f.reason==='tunnel';
  const detail=tunnel?'整架飛機都已飛出彩虹隧道側界。':'飛機通過檢查平面時，未進入圓環。';
  openModal(tunnel?'偏離彩虹隧道':'錯過檢查點 0'+n,
    '<p>'+detail+'</p><p>已通過 <strong>'+f.passed+' / 3</strong>。從本段進場處重試，再次挑戰檢查點 0'+n+'。</p>',
    [['retry','重試第 '+n+' 點',true],['export','匯出本次紀錄',false],['exit','離開飛行',false]]);
}
function retry() {
  if(state!=='missed'||!session||document.hidden)return;
  const s=session;retryFlight(s.flight);
  s.pathHistory.length=0;s.guidanceCache=null;s.hudSignature='';s.prev=0;
  s.sampleTime=0;s.sampleFrames=0;s.slowWindows=0;
  resetControls();closeModal();setPhase('flying');
  $('toast').textContent='重新進場 · 檢查點 0'+(s.flight.passed+1);
  $('toast').hidden=false;s.toastUntil=s.flight.elapsed+1.2;
  pose(s,0,true);hud(s);testPanel();
  frameId=requestAnimationFrame(frame);
}
function finish() {
  if(!session || session.flight.status!=='won' || session.flight.passed!==3)return;
  setPhase('finished');stopLoop();resetControls();runLog.end('completed');lastRun=snapshot();release();lastRun=snapshot();testPanel();
  const body='<p>已依序通過 <strong>3 / 3</strong> 座檢查點。</p><ul class="result-list">'+
    stages.map(name=>'<li><span>'+name+'</span><b>✓ 通過</b></li>').join('')+'</ul>'+
    '<p>飛行 '+lastRun.elapsed.toFixed(1)+' 秒 · 重試 '+lastRun.retries+' 次</p>'+
    (testMode?'<p>全程平均 <strong>'+lastRun.stats.averageFps.toFixed(1)+' FPS</strong></p>':'');
  openModal('航線挑戰通關',body,[['replay','再飛一次',true],['exit','回到起飛區',false],['export','匯出測試紀錄',false]]);
}
function exportRun() {
  if(!session && !lastRun)return;
  const exportedAt=new Date().toISOString();
  const data={prototype:'木島飛行學院 V0.3',threeRevision:THREE.REVISION,exported:exportedAt,exportedAt,
    browser:navigator.userAgent,display:{width:innerWidth,height:innerHeight,devicePixelRatio},...snapshot()};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='wood-island-v03-'+data.sessionId+'-'+Date.now()+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function resetControls() {
  const joy=$('joy');
  runLog?.stopJoystick();
  if(input.pointer!==null && joy.hasPointerCapture(input.pointer))joy.releasePointerCapture(input.pointer);
  input.pointer=null;input.x=input.y=0;keys.clear();$('stick').style.transform='';
}
function steer(e) {
  if(input.pointer!==e.pointerId)return;
  const r=$('joy').getBoundingClientRect(), range=r.width*.31;
  let x=(e.clientX-r.left-r.width/2)/range,y=(e.clientY-r.top-r.height/2)/range;
  const scale=Math.max(1,Math.hypot(x,y));x/=scale;y/=scale;
  input.x=x;input.y=-y;$('stick').style.transform='translate('+x*range+'px,'+y*range+'px)';
  runLog.joystick(state==='preparing'?'practice':'flight',x,-y);
  if(state==='preparing'){
    const horizontal=Math.abs(x)>.12?(x>0?'右轉':'左轉'):'';
    const vertical=Math.abs(y)>.12?(y>0?'下降':'爬升'):'';
    $('practiceFeedback').textContent=[horizontal,vertical].filter(Boolean).join('、')||'搖桿回到中央';
  }
}
$('joy').addEventListener('pointerdown',e=>{
  if((state!=='flying'&&state!=='preparing')||input.pointer!==null)return;
  if(state==='flying'&&Object.hasOwn(session.controlsUsed,e.pointerType))session.controlsUsed[e.pointerType]++;
  e.preventDefault();input.pointer=e.pointerId;$('joy').setPointerCapture(e.pointerId);steer(e);
});
$('joy').addEventListener('pointermove',steer);
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('joy').addEventListener(type,e=>{
  if(e.pointerId!==input.pointer)return;
  resetControls();if(state==='preparing')$('practiceFeedback').textContent='搖桿已回正';
});
function toggleTest(){testMode=!testMode;testPanel()}
$('startBtn').addEventListener('click',()=>start('fullscreen'));
$('windowedBtn').addEventListener('click',()=>start('windowed'));
$('prepareReadyBtn').addEventListener('click',readyForTakeoff);
$('prepExitBtn').addEventListener('click',()=>home());
$('lastExportBtn').addEventListener('click',exportRun);
$('pauseBtn').addEventListener('click',pause);
$('diagBtn').addEventListener('click',toggleTest);$('gameDiagBtn').addEventListener('click',toggleTest);
$('helpBtn').addEventListener('click',()=>openModal('飛行操作','<p>飛機自動向前。搖桿往左或右輕推可以微調航向，推遠才會轉得快。上推爬升、下拉下降。放手後機身回平，沿當前航向繼續飛。</p><p>沿光點依序穿過三座金環。彩虹隧道外緣多留了 1 公尺讓你轉回來。整架飛機都越過這段距離，或錯過金環時，可以重試本段，已通過的檢查點會保留。</p><p>電腦支援方向鍵、WASD 與 Esc 暫停。測試模式可檢視 FPS，並在暫停、重試或通關時匯出紀錄。</p>',[['close','知道了',true]]));
document.addEventListener('fullscreenchange',()=>{
  const active=!!document.fullscreenElement;
  runLog?.fullscreenChange(active);
  if(!active && state==='countdown')cancelCountdown();
  if(!active && state==='flying')pause();
  if(state==='preparing'&&!active)$('fullscreenNote').textContent='目前使用一般瀏覽器畫面。';
  resize();
});
$('modalActions').addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.action;
  if(action==='retry')retry();else if(action==='resume')resume();else if(action==='replay')start(requestedMode);else if(action==='exit')home();
  else if(action==='close')closeModal();else if(action==='export')exportRun();
});
addEventListener('keydown',e=>{
  if(e.key==='Tab'&&!$('modal').hidden){
    const b=[...$('modalActions').querySelectorAll('button')],i=b.indexOf(document.activeElement);
    if((e.shiftKey&&i<=0)||(!e.shiftKey&&i===b.length-1)){e.preventDefault();b[e.shiftKey?b.length-1:0].focus()}return;
  }
  if(e.key==='Escape'){
    if(state==='flying')pause();else if(state==='paused')resume();else if(state==='home')closeModal();return;
  }
  if(state!=='flying')return;
  const key=e.key.length===1?e.key.toLowerCase():e.key;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(key)){
    e.preventDefault();if(!keys.has(key))session.controlsUsed.keyboard++;keys.add(key);
  }
});
addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
addEventListener('resize',resize);
function interrupted(){
  resetControls();
  if(state==='countdown')cancelCountdown();else if(state==='flying')pause();
}
addEventListener('blur',interrupted);
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupted()});
window.visualViewport?.addEventListener('resize',resize);
addEventListener('pagehide',()=>home('page-hide'));
testPanel();
