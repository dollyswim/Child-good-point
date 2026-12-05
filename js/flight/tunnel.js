// 飛行學院：照家長提供的 V0.3 原型搬入（2026-12-05，來源 labs/flight-v03/tunnel.js）。
// 唯一修改：buildTunnelCheck 可傳入出界容許距離（小孩版放寬；不傳就是原型的 1 公尺）。
// Dimensions are shared with the visible arch and longitudinal rail meshes.
export const tunnel = Object.freeze({
  start:.67, end:.93, segments:46, railRadius:6.57, railThickness:.31,
  portalInner:6.24, portalSpacing:.30, portalBands:7, portalThickness:.178,
  recoveryMargin:1
});

// Conservative local-space bounds of triangle groups from the rendered aircraft.
// Splitting each tapered wing keeps a tilted wing's vertical reach distinct from its span.
// The last box encloses the complete rotating propeller sweep.
const boxes=[
  [-.44,-.38,-1.49,.44,.41,-.99],[-.52,-.5,-1.25,.54,.71,.48],
  [-.64,-.64,-1,-.19,-.15,-.25],[.19,-.64,-.85,.64,-.15,-.15],
  [-.37,-.3,.14,.37,.41,.91],[-.28,-.12,.79,.28,.41,1.63],
  [-2.32,-.02,-.44,-2.14,.12,.09],[-2.15,-.1,-.66,-1.44,.12,.12],
  [-1.46,-.19,-.87,-.37,.1,.14],[.37,-.19,-.87,1.46,.1,.14],
  [1.44,-.1,-.66,2.15,.12,.12],[2.14,-.02,-.44,2.32,.12,.09],
  [-.9,.11,.88,-.27,.26,1.43],[.27,.11,.88,.9,.26,1.43],
  [-.1,.25,.68,.1,.85,1.53],[-.86,-.84,-1.77,.86,.88,-1.39]
];
const boundsRadius=Math.max(...boxes.map(box=>Math.hypot(
  Math.max(Math.abs(box[0]),Math.abs(box[3])),
  Math.max(Math.abs(box[1]),Math.abs(box[4])),
  Math.max(Math.abs(box[2]),Math.abs(box[5]))
)));
const beyond=(v,min,max)=>v<min?v-min:v>max?v-max:0;

function touchesBox(a,b,box,radius){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  let lo=0,hi=1;
  // Squared distance to a box is convex along a segment. Its derivative locates
  // the nearest point even when a wing face intersects between two rail samples.
  for(let n=0;n<12;n++){
    const t=(lo+hi)*.5;
    const x=beyond(a.x+dx*t,box[0],box[3]);
    const y=beyond(a.y+dy*t,box[1],box[4]);
    const z=beyond(a.z+dz*t,box[2],box[5]);
    const distance2=x*x+y*y+z*z;
    if(distance2<=radius*radius)return true;
    const slope=x*dx+y*dy+z*dz;
    // A tangent is a lower bound on the minimum over the remaining interval.
    const edge=slope>0?lo:hi;
    if(distance2+2*slope*(edge-t)>radius*radius)return false;
    if(slope>0)hi=t;else lo=t;
  }
  return true; // Preserve contact when the final sub-millimetre interval is ambiguous.
}

function toLocal(point,flight,r){
  const x=point.x-flight.position.x,y=point.y-flight.position.y,z=point.z-flight.position.z;
  const xx=r.ch*x+r.sh*z,zz=-r.sh*x+r.ch*z;
  const yy=r.cp*y+r.sp*zz;
  return {x:r.cb*xx+r.sb*yy,y:-r.sb*xx+r.cb*yy,z:-r.sp*y+r.cp*zz};
}
function planeAt(curve,p){
  const point=curve(p),a=curve(p-.001),b=curve(p+.001);
  return pos=>(pos.x-point.x)*(b.x-a.x)+(pos.y-point.y)*(b.y-a.y)+(pos.z-point.z)*(b.z-a.z);
}

export function buildTunnelCheck(curve,margin=tunnel.recoveryMargin){
  const {start,end,segments}=tunnel;
  const points=Array.from({length:segments+1},(_,i)=>curve(start+(end-start)*i/segments));
  const entrySide=planeAt(curve,start),exitSide=planeAt(curve,end);
  const radius=tunnel.railRadius+tunnel.railThickness+margin;
  const rim=tunnel.portalInner+(tunnel.portalBands-1)*tunnel.portalSpacing+tunnel.portalThickness+margin;
  const sections=points.slice(1).map((b,i)=>({a:points[i],b,radius}));
  for(const p of [points[0],points.at(-1)])sections.push({a:p,b:p,radius:rim});
  for(const section of sections){
    const {a,b}=section;
    section.dx=b.x-a.x;section.dy=b.y-a.y;section.dz=b.z-a.z;
    section.length2=section.dx**2+section.dy**2+section.dz**2;
  }
  return function departure(f){
    const p=f.position;
    // Past the forward-facing outlet is normal course continuation. The tilted
    // portal planes agree with the visible hoops at both ends of the curve.
    if(entrySide(p)<0||exitSide(p)>0)return null;
    let closest=Infinity,rotation=null;
    for(const section of sections){
      const {a,b,dx,dy,dz,length2,radius:r}=section;
      const x=p.x-a.x,y=p.y-a.y,z=p.z-a.z;
      const u=length2?Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/length2)):0;
      const dist2=(x-u*dx)**2+(y-u*dy)**2+(z-u*dz)**2;
      if(dist2<=r*r)return null;
      closest=Math.min(closest,dist2);
      if(dist2>(r+boundsRadius)**2)continue;
      if(!rotation)rotation={ch:Math.cos(f.heading),sh:Math.sin(f.heading),
        cp:Math.cos(f.pitch),sp:Math.sin(f.pitch),cb:Math.cos(f.bank),sb:Math.sin(f.bank)};
      const localA=toLocal(a,f,rotation),localB=toLocal(b,f,rotation);
      if(boxes.some(box=>touchesBox(localA,localB,box,r)))return null;
    }
    return Math.sqrt(closest);
  };
}
