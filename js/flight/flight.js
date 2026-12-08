// 飛行學院：照家長提供的 V0.3 原型搬入（2026-12-05，來源 labs/flight-v03/flight.js）。
// 2026-12-05 家長：原型難度 = 大人版；另做小孩版（彎道幅度減半、金環變大、隧道出界放寬、輕微偏離提示）。
// 任務版（assist）再加上：嚴重偏離時阿翔遠端遙控 2 秒，拉回標準線再還給孩子。
// 大人版的手感、航線、判定都照原型（makeCourse('adult') 與原本的 coursePoint、gates 完全相同）。
import {buildTunnelCheck} from './tunnel.js';
// World units are metres. Forward is -Z and positive heading turns towards +X.
const LENGTH=300, SPEED=11.0, TURN_RATE=.60, CLIMB_RATE=5.1;
const TURN_DEAD_ZONE=.05;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const LEVELS=Object.freeze({
  adult:Object.freeze({id:'adult',name:'大人版',swing:1,radius:4.5,tunnelMargin:1,hint:false,severe:Infinity,chestOff:4.6}),
  // 小孩版：航線左右、上下擺動減半；金環半徑 4.5 → 6.5；隧道出界多容許 2 公尺；
  // 偏離 3.5 公尺起提示、偏離 8 公尺算嚴重（2026-12-05 家長：原 2／6 太容易跳提示，加大）
  kid:Object.freeze({id:'kid',name:'小孩版',swing:.5,radius:6.5,tunnelMargin:3,hint:true,hintAt:3.5,severe:8,chestOff:4.2})
});
const MID_Y=12;   // 縮小上下擺動時的中心高度
const AUTO_SECONDS=2, AUTO_COOLDOWN=1.2;
// 空中寶箱（2026-12-05 家長）：彩虹隧道出口和第 3 個金環之間、航線右上方（不在航線上），飛過去碰到才拿得到；
// 去拿寶箱可能來不及回到第 3 環（比較難）。主線任務版不放寶箱。
const CHEST_AT=.965, CHEST_UP=1.3, CHEST_REACH=2;
const knots=[[0,0,11],[.08,2.1,12.1],[.235,14,17.3],[.36,6,14.5],
  [.52,-13,8.6],[.615,-11.2,11.6],[.67,-8,12.6],[.743,6.8,14.5],
  [.805,12.8,15],[.86,5.8,13.5],[.93,-8.2,11],[1,-11,12.2]];
function makeCurve(swing){
  const k=swing===1?knots:knots.map(([t,x,y])=>[t,x*swing,MID_Y+(y-MID_Y)*swing]);
  return t=>curvePoint(k,t);
}
function curvePoint(knots,t) {
  t=clamp(t,0,1);let i=0;
  while(i<knots.length-2 && t>knots[i+1][0])i++;
  const a=knots[i], b=knots[i+1], prev=knots[Math.max(0,i-1)], next=knots[Math.min(knots.length-1,i+2)];
  const span=b[0]-a[0],u=(t-a[0])/span,u2=u*u,u3=u2*u;
  function coord(k){
    return (2*u3-3*u2+1)*a[k]+(u3-2*u2+u)*span*(b[k]-prev[k])/(b[0]-prev[0])+
      (-2*u3+3*u2)*b[k]+(u3-u2)*span*(next[k]-a[k])/(next[0]-a[0]);
  }
  return {x:coord(1),y:coord(2),z:-t*LENGTH};
}
const reentries=[0,.32,.605];
/** 一種難度的航線：point(t)、3 個金環、隧道出界判定 */
export function makeCourse(level='adult'){
  const cfg=LEVELS[level]||LEVELS.adult, point=makeCurve(cfg.swing);
  return {level:cfg.id, cfg, point,
    gates:[.235,.52,1].map(at=>({at,...point(at),radius:cfg.radius})),
    chest:(c=>({at:CHEST_AT,x:c.x+cfg.chestOff,y:c.y+CHEST_UP,z:c.z,reach:CHEST_REACH}))(point(CHEST_AT)),
    tunnelDeparture:buildTunnelCheck(point,cfg.tunnelMargin)};
}
const ADULT=makeCourse('adult');
export const coursePoint=ADULT.point;
export const gates=ADULT.gates;
export function createFlight(course=ADULT,opts={}){
  // 2026-12-06 家長：一般挑戰版的一般寶箱放在航道上（王者版維持在航線右上方，要繞過去拿）
  if(opts.chest==='chest'){const c=course.point(CHEST_AT);course={...course,chest:{...course.chest,x:c.x,y:c.y}};}
  // 2026-12-06：挑戰版 3 次、王者版 5 次機會，用完阿翔救援（lives 0＝不限）
  return {course,assist:!!opts.assist,lives:opts.lives||0,misses:0,rescue:false,rescuePassed:null,position:course.point(0),heading:0,bank:0,pitch:0,progress:0,elapsed:0,
    passed:0,attempts:[],retries:0,status:'flying',reason:null,
    offset:0,drift:null,autopilot:0,autoElapsed:0,assistCooldown:0,assists:0,
    chest:opts.chest?{kind:opts.chest,taken:false,takenAt:null}:null,
    events:(opts.distractions||[]).map(e=>({...e,state:'wait',t:0,doneAt:null})),distract:null,focusFixed:0,
    nini:!!opts.nini,niniFlying:false};   // 2026-12-08 訓練二：尼尼自動駕駛，分心偏掉才換孩子修回航線
}
// 訓練二「專注飛行」（土島第 30 格，2026-12-05）：飛到 at 時尼尼分心，飛機往 side 那邊偏 PUSH 秒；
// 孩子要自己用搖桿修回標準線（離線 FIX_AT 公尺內）才算修好。提示不會自動幫忙轉（分鏡 4-3）。
// 四次分心（分鏡 4-3），都避開金環（.235、.52）和彩虹隧道（.67 起）
export const FOCUS_EVENTS=Object.freeze([
  Object.freeze({at:.06,kind:'birds',side:1}),Object.freeze({at:.31,kind:'plane',side:-1}),
  Object.freeze({at:.40,kind:'balloon',side:1}),Object.freeze({at:.555,until:.585,kind:'bridge',side:-1})]);
export const FOCUS_PUSH=1.3, FOCUS_TURN=.26, FOCUS_FIX_AT=1.6, FOCUS_SHOW_DONE=2.6, FOCUS_WAIT=3.5;
function focus(f,dt){
  let ev=f.distract;
  if(ev && ev.state==='done' && f.elapsed-ev.doneAt>FOCUS_SHOW_DONE) f.distract=ev=null;
  if(!ev || ev.state==='done'){   // 上一次已修好（還在顯示修好的話）也可以開始下一次
    const next=f.events.find(e=>e.state==='wait' && f.progress>=e.at);
    if(!next) return;
    if(next.until && f.progress>next.until){ next.state='skip'; return; }   // 太晚才輪到（例如橋已經飛過去了）：這次不出現
    next.state='push'; next.t=0; f.distract=next; return;
  }
  ev.t+=dt;
  if(ev.state==='push'){
    f.heading=clamp(f.heading+FOCUS_TURN*ev.side*dt,-.99,.99);   // 被分心：機頭慢慢偏過去
    if(ev.t>=FOCUS_PUSH) ev.state='fix';
  } else if(ev.state==='fix' && f.assist && f.autopilot<=0 && !ev.helped && ev.t>FOCUS_PUSH+FOCUS_WAIT && f.offset>=FOCUS_FIX_AT){
    f.autopilot=AUTO_SECONDS;f.autoElapsed=0;f.assists++;f.drift=null;   // 偏掉一直沒修回來：阿翔遙控拉回航線
  } else if(ev.state==='fix' && f.offset<FOCUS_FIX_AT && f.autopilot<=0 && (ev.steered || ev.helped)){
    const a=f.course.point(f.progress), b=f.course.point(Math.min(1,f.progress+.01));
    if(!ev.helped && Math.abs(Math.atan2(b.x-a.x,a.z-b.z)-f.heading)>.3) return;   // 自己修：機頭也要轉回航線方向（阿翔拉回來的就直接算結束，免得卡住）
    ev.state='done'; ev.doneAt=f.elapsed; if(!ev.helped) f.focusFixed++;
  }
}
export function guidance(f){
  const gate=f.course.gates[Math.min(2,f.passed)];
  const t=Math.min(gate.at,f.progress+.048);
  return {target:f.course.point(t),gate:{...gate}};
}
function missed(f,reason,distance){
  f.reason=reason;f.status='missed';f.misses++;
  f.attempts.push({checkpoint:f.passed+1,passed:false,reason,distance,elapsed:f.elapsed,progress:f.progress});
}
function advance(f,dt,x,y){
  const start={...f.position}, gate=f.course.gates[f.passed],p=f.position, auto=f.autopilot>0||f.niniFlying;
  f.heading=clamp(f.heading+TURN_RATE*x*dt,-.99,.99);
  p.x=clamp(p.x+Math.sin(f.heading)*SPEED*dt,-37,37);
  p.y=clamp(p.y+CLIMB_RATE*y*dt,6.4,24);
  p.z-=Math.cos(f.heading)*SPEED*dt;
  const ease=1-Math.exp(-5.7*dt);
  f.bank+=(-.61*x-f.bank)*ease; f.pitch+=(.33*y-f.pitch)*ease;
  f.elapsed+=dt;f.progress=clamp(-p.z/LENGTH,0,1);
  if(auto){   // 阿翔遙控：把飛機穩穩拉回標準線
    const line=f.course.point(f.progress), k=1-Math.exp(-2.4*dt);
    p.x+=(line.x-p.x)*k; p.y+=(line.y-p.y)*k;
  }
  if(f.passed===2 && !auto){
    const distance=f.course.tunnelDeparture(f);
    if(distance!==null){missed(f,'tunnel',distance);return}
  }
  const chest=f.chest, spot=f.course.chest;
  if(chest && !chest.taken && !f.rescue && f.passed===2 && Math.hypot(p.x-spot.x,p.y-spot.y,p.z-spot.z)<spot.reach){
    chest.taken=true; chest.takenAt=f.elapsed;
  }
  if(start.z>=gate.z && p.z<=gate.z){
    const mix=(start.z-gate.z)/(start.z-p.z);
    const d=Math.hypot(start.x+(p.x-start.x)*mix-gate.x,start.y+(p.y-start.y)*mix-gate.y);
    if(d>=gate.radius && !auto){missed(f,'gate',d);return}
    f.attempts.push({checkpoint:f.passed+1,passed:true,reason:'gate',distance:d,elapsed:f.elapsed,progress:f.progress});
    f.passed++;if(f.passed===gates.length)f.status='won';
  }
}
// 偏離多遠、往哪邊修正（給提示用）；任務版判斷要不要請阿翔接手
function watch(f){
  const cfg=f.course.cfg, p=f.position, line=f.course.point(f.progress);
  const dx=p.x-line.x, dy=p.y-line.y;
  f.offset=Math.hypot(dx,dy);
  f.drift=null;
  const chasing=f.chest && !f.chest.taken && f.passed===2 && f.progress>.9;   // 去拿寶箱時不提示偏離
  if(cfg.hint && f.autopilot<=0 && !f.niniFlying && !chasing){
    if(Math.abs(dx)>=cfg.hintAt && Math.abs(dx)>=Math.abs(dy)) f.drift=dx>0?'left':'right';
    else if(Math.abs(dy)>=cfg.hintAt) f.drift=dy>0?'down':'up';
  }
  if(!f.assist || f.niniFlying || f.autopilot>0 || f.assistCooldown>0 || f.status!=='flying') return;
  let severe=f.offset>=cfg.severe;
  const gate=f.course.gates[f.passed], ahead=p.z-gate.z;
  if(!severe && gate && ahead>0 && ahead<22){   // 照現在的方向飛下去會不會錯過金環
    const px=p.x+Math.tan(f.heading)*ahead;
    severe=Math.hypot(px-gate.x,p.y-gate.y)>gate.radius;   // 預測會飛出金環才接手（原本 .8 倍半徑就接手）
  }
  if(severe){f.autopilot=AUTO_SECONDS;f.autoElapsed=0;f.assists++;f.drift=null;}
}
export function stepFlight(f,dt,x=0,y=0){
  if(f.status!=='flying'||dt<=0)return;
  {  // 訓練二：這次分心有沒有阿翔幫忙、孩子有沒有自己動搖桿（沒動搖桿、航線剛好彎回來不算修好）
    const ev=f.distract;
    if(ev && ev.state!=='done'){ if(f.autopilot>0) ev.helped=true; else if(Math.hypot(x,y)>.2) ev.steered=true; }
  }
  if(f.assistCooldown>0)f.assistCooldown=Math.max(0,f.assistCooldown-dt);
  if(f.autopilot>0){   // 阿翔遙控中：搖桿暫時沒作用，自動朝前方標準線飛
    ({x,y}=autoSteer(f));
    f.autoElapsed+=dt;
    // 至少 2 秒；時間到而且回到線上才還給孩子（救援時一路遙控到終點）
    if(f.rescue) f.autopilot=1;
    else if(f.autoElapsed>=AUTO_SECONDS && f.offset<1.2){f.autopilot=0;f.assistCooldown=AUTO_COOLDOWN;}
    else f.autopilot=Math.max(.01,AUTO_SECONDS-f.autoElapsed);
  }
  // 訓練二：沒有分心（或已修好）時尼尼駕駛，搖桿沒作用；分心偏掉時換孩子駕駛
  const ev=f.distract;
  f.niniFlying=f.nini && f.autopilot<=0 && !f.rescue && !(ev && ev.state!=='done');
  if(f.niniFlying) ({x,y}=autoSteer(f));
  const mag=Math.max(1,Math.hypot(x,y));x/=mag;y/=mag;
  // Give the thumb room to correct yaw near centre, especially while climbing.
  const travel=Math.max(0,(Math.abs(x)-TURN_DEAD_ZONE)/(1-TURN_DEAD_ZONE));
  const turn=Math.sign(x)*travel*(.58+.42*travel);
  const n=Math.ceil(dt*120);
  for(let i=0;i<n && f.status==='flying';i++)advance(f,dt/n,turn,y);
  watch(f);
  if(f.events.length && f.status==='flying'){
    focus(f,dt);
    const e2=f.distract;   // 這一步剛開始分心：馬上換孩子駕駛（不要等到下一幀才更新畫面上的「誰在開」）
    if(f.niniFlying && e2 && e2.state!=='done') f.niniFlying=false;
  }
}
function autoSteer(f){   // 自動駕駛（阿翔遙控、尼尼駕駛）：朝前方標準線飛
  const p=f.position, ahead=f.course.point(clamp(f.progress+.04,0,1)), line=f.course.point(f.progress);
  const want=clamp(Math.atan2(ahead.x-p.x,Math.max(.1,p.z-ahead.z)),-.99,.99);
  return {x:clamp((want-f.heading)*2.5,-1,1), y:clamp((line.y-p.y)*.5,-1,1)};
}
export function retryFlight(f){
  if(f.status!=='missed')return;
  const t=reentries[f.passed];f.position=f.course.point(t);
  f.progress=t;f.heading=0;f.pitch=f.bank=0;f.retries++;f.reason=null;f.status='flying';
  f.autopilot=0;f.autoElapsed=0;f.assistCooldown=0;f.drift=null;f.offset=0;
  // 這一段還沒修好的分心事件重來（已修好的保留）
  for(const e of f.events) if(e.state!=='done'){e.state='wait';e.t=0;}
  if(f.distract && f.distract.state!=='done') f.distract=null;
}

/** 還剩幾次機會（lives 0＝不限，回傳 Infinity） */
export function livesLeft(f){return f.lives?Math.max(0,f.lives-f.misses):Infinity}
/** 機會用完：阿翔遠端遙控，從這一段一路飛到終點（金環自動通過、寶箱不能再拿）（比照火山隧道快車洛洛救援） */
export function rescueFlight(f){
  if(f.status!=='missed')return;
  const passed=f.passed; retryFlight(f); f.retries--;
  f.rescue=true;f.rescuePassed=passed;f.autopilot=1;f.autoElapsed=0;f.drift=null;
}
/** 寶箱算不算數：一般寶箱碰到就算；神祕寶箱要自己成功抵達終點才算（2026-12-06 家長；救援抵達、中途離開都不算） */
export function chestKept(f){return !!(f.chest && f.chest.taken && (f.chest.kind!=='mystery' || (f.status==='won' && !f.rescue)))}
