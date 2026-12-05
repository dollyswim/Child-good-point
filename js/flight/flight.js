// 飛行學院：照家長提供的 V0.3 原型原樣搬入（2026-12-05，來源 labs/flight-v03/flight.js，內容未改）。
import {buildTunnelCheck} from './tunnel.js';
// World units are metres. Forward is -Z and positive heading turns towards +X.
const LENGTH=300, SPEED=11.0, TURN_RATE=.60, CLIMB_RATE=5.1;
const TURN_DEAD_ZONE=.05;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const knots=[[0,0,11],[.08,2.1,12.1],[.235,14,17.3],[.36,6,14.5],
  [.52,-13,8.6],[.615,-11.2,11.6],[.67,-8,12.6],[.743,6.8,14.5],
  [.805,12.8,15],[.86,5.8,13.5],[.93,-8.2,11],[1,-11,12.2]];
export function coursePoint(t) {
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
export const gates=[.235,.52,1].map(at=>({at,...coursePoint(at),radius:4.5}));
const tunnelDeparture=buildTunnelCheck(coursePoint);
const reentries=[0,.32,.605];
export function createFlight(){
  return {position:coursePoint(0),heading:0,bank:0,pitch:0,progress:0,elapsed:0,
    passed:0,attempts:[],retries:0,status:'flying',reason:null};
}
export function guidance(f){
  const gate=gates[Math.min(2,f.passed)];
  const t=Math.min(gate.at,f.progress+.048);
  return {target:coursePoint(t),gate:{...gate}};
}
function missed(f,reason,distance){
  f.reason=reason;f.status='missed';
  f.attempts.push({checkpoint:f.passed+1,passed:false,reason,distance,elapsed:f.elapsed,progress:f.progress});
}
function advance(f,dt,x,y){
  const start={...f.position}, gate=gates[f.passed],p=f.position;
  f.heading=clamp(f.heading+TURN_RATE*x*dt,-.99,.99);
  p.x=clamp(p.x+Math.sin(f.heading)*SPEED*dt,-37,37);
  p.y=clamp(p.y+CLIMB_RATE*y*dt,6.4,24);
  p.z-=Math.cos(f.heading)*SPEED*dt;
  const ease=1-Math.exp(-5.7*dt);
  f.bank+=(-.61*x-f.bank)*ease; f.pitch+=(.33*y-f.pitch)*ease;
  f.elapsed+=dt;f.progress=clamp(-p.z/LENGTH,0,1);
  if(f.passed===2){
    const distance=tunnelDeparture(f);
    if(distance!==null){missed(f,'tunnel',distance);return}
  }
  if(start.z>=gate.z && p.z<=gate.z){
    const mix=(start.z-gate.z)/(start.z-p.z);
    const d=Math.hypot(start.x+(p.x-start.x)*mix-gate.x,start.y+(p.y-start.y)*mix-gate.y);
    if(d>=gate.radius){missed(f,'gate',d);return}
    f.attempts.push({checkpoint:f.passed+1,passed:true,reason:'gate',distance:d,elapsed:f.elapsed,progress:f.progress});
    f.passed++;if(f.passed===gates.length)f.status='won';
  }
}
export function stepFlight(f,dt,x=0,y=0){
  if(f.status!=='flying'||dt<=0)return;
  const mag=Math.max(1,Math.hypot(x,y));x/=mag;y/=mag;
  // Give the thumb room to correct yaw near centre, especially while climbing.
  const travel=Math.max(0,(Math.abs(x)-TURN_DEAD_ZONE)/(1-TURN_DEAD_ZONE));
  const turn=Math.sign(x)*travel*(.58+.42*travel);
  const n=Math.ceil(dt*120);
  for(let i=0;i<n && f.status==='flying';i++)advance(f,dt/n,turn,y);
}
export function retryFlight(f){
  if(f.status!=='missed')return;
  const t=reentries[f.passed];f.position=coursePoint(t);
  f.progress=t;f.heading=0;f.pitch=f.bank=0;f.retries++;f.reason=null;f.status='flying';
}
