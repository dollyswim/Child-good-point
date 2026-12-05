// 飛行學院：照家長提供的 V0.3 原型搬入（2026-12-05，來源 labs/flight-v03/aircraft.js）。
// 唯一修改（2026-12-05 端端回饋「螺旋槳太慢像故障」）：轉速 23 → 52 弧度／秒，加半透明旋轉殘影圓盤。
// Two draws: the hand-painted airframe and its separately animated propeller.
export function createAircraft(THREE) {
  const model = new THREE.Group();
  model.name = "Wood Island · Sunbird";
  const paint = {
    butter: 0xffdb77, cream: 0xffedab, ivory: 0xfff4cf,
    gold: 0xfabd53, honey: 0xd78b3c, coral: 0xe66c48,
    tomato: 0xc95335, teal: 0x286a68, pine: 0x254b4a,
    glass: 0x63aaa9, glint: 0xd1eee1, rubber: 0x413c35,
    brass: 0xc79957
  };
  const material = new THREE.MeshLambertMaterial({vertexColors: true});
  const colorCache = new Map();
  function batch() {
    return {position: [], normal: [], color: [], index: []};
  }
  const body = batch();
  const prop = batch();
  function append(target, geometry, color, matrix) {
    if (matrix) geometry.applyMatrix4(matrix);
    const positions = geometry.getAttribute("position");
    const normals = geometry.getAttribute("normal");
    const source = geometry.getIndex();
    const count = source ? source.count : positions.count;
    const vertexMap = new Map();
    for (let i = 0; i < count; i += 3) {
      const indices = source
        ? [source.getX(i), source.getX(i + 1), source.getX(i + 2)]
        : [i, i + 1, i + 2];
      const hex = typeof color === "function" ? color(i / 3) : color;
      if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex));
      const rgb = colorCache.get(hex);
      for (const id of indices) {
        const key = id + "/" + hex;
        if (!vertexMap.has(key)) {
          vertexMap.set(key, target.position.length / 3);
          target.position.push(positions.getX(id), positions.getY(id), positions.getZ(id));
          target.normal.push(normals.getX(id), normals.getY(id), normals.getZ(id));
          target.color.push(rgb.r, rgb.g, rgb.b);
        }
        target.index.push(vertexMap.get(key));
      }
    }
    geometry.dispose();
  }
  function finish(target) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(target.position, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(target.normal, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(target.color, 3));
    geometry.setIndex(target.index);
    geometry.computeBoundingSphere();
    return new THREE.Mesh(geometry, material);
  }
  const vec = (x,y,z) => new THREE.Vector3(x,y,z);
  function ellipsoid(target, x,y,z, rx,ry,rz, color, segments = 14) {
    const matrix = new THREE.Matrix4().makeScale(rx,ry,rz);
    matrix.setPosition(x,y,z);
    append(target, new THREE.SphereGeometry(1,segments,10), color, matrix);
  }
  function curve(points, radius, color) {
    const path = new THREE.CatmullRomCurve3(points);
    append(body, new THREE.TubeGeometry(path,Math.max(5,points.length * 2),radius,5,false), color);
  }
  function strut(from,to,radius,color) {
    const direction = to.clone().sub(from);
    const rotation = new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),direction.clone().normalize());
    const transform = new THREE.Matrix4().compose(from.clone().lerp(to,.5),rotation,vec(1,1,1));
    append(body,new THREE.CylinderGeometry(radius,radius,direction.length(),8),color,transform);
  }
  // Loft cross-sections with continuous surface normals, then split vertices only where paint changes.
  function loft(target, rows, sides, point, color, flip = false) {
    const positions = [], indices = [];
    for (const row of rows) {
      for (let j=0; j<sides; j++) positions.push(...point(row,Math.PI*2*j/sides));
    }
    for (let k=0; k<rows.length-1; k++) {
      for (let j=0; j<sides; j++) {
        const a = k*sides+j, b = k*sides+(j+1)%sides;
        const c = a+sides, d = b+sides;
        indices.push(...(flip ? [a,c,b,c,d,b] : [a,b,c,c,b,d]));
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    append(target, geometry, typeof color === "function" ? triangle => {
      const cell = Math.floor(triangle/2);
      const k = Math.floor(cell/sides);
      return color(rows[k], rows[k+1], Math.PI*2*((cell%sides)+.5)/sides);
    } : color);
  }
  function fuselagePoint([z,mid,rx,ry], a) {
    return [rx*Math.cos(a),mid+ry*Math.sin(a),z];
  }
  const hull = [
    [-1.395,.018,.02,.025],[-1.36,.02,.30,.29],[-1.25,.023,.39,.35],
    [-.99,.017,.432,.39],[-.69,.012,.452,.42],[-.42,.015,.446,.424],
    [-.16,.025,.424,.397],[.14,.044,.369,.343],[.48,.067,.29,.278],
    [.80,.095,.21,.214],[1.11,.118,.143,.146],[1.43,.133,.086,.085],
    [1.58,.144,.04,.052],[1.62,.15,.006,.008]
  ];
  loft(body,hull,32,fuselagePoint,(_a,_b,angle) => {
    const height = Math.sin(angle);
    if (height < -.73) return paint.gold;
    if (height < -.21 && height > -.43) return paint.teal;
    return paint.cream;
  });
  const cowling = [
    [-1.48,.02,.03,.026],[-1.467,.02,.272,.25],[-1.44,.02,.355,.327],
    [-1.388,.02,.395,.362],[-1.35,.02,.40,.37],[-1.30,.02,.407,.373],
    [-1.22,.02,.405,.365],[-1.202,.02,.395,.356]
  ];
  loft(body,cowling,28,fuselagePoint,(a) => a[0] < -1.388 ? paint.gold : a[0] < -1.30 ? paint.coral : paint.butter);
  for (let j=0; j<8; j++) {
    const a=Math.PI*2*j/8;
    ellipsoid(body,.401*Math.cos(a),.02+.37*Math.sin(a),-1.328,.015,.015,.021,paint.ivory,8);
  }

  const wingStations = [
    // Half-span distance, chord center, half-chord, thickness.
    [0,-.365,.50,.127],[.37,-.365,.497,.128],[.68,-.348,.475,.124],
    [1.13,-.305,.43,.109],[1.45,-.268,.383,.09],[1.58,-.252,.366,.085],
    [1.69,-.24,.350,.082],[1.76,-.229,.338,.077],[1.86,-.219,.326,.073],
    [2.03,-.196,.294,.068],[2.14,-.179,.26,.062],[2.23,-.171,.204,.055],
    [2.29,-.171,.116,.037],[2.309,-.17,.032,.016],[2.312,-.17,.002,.002]
  ];
  function wingBase(x) { return -.063 + .13*(Math.abs(x)/2.312)**1.7; }
  function wingPoint([x,z,chord,h], a) {
    const c=Math.cos(a);
    return [x,wingBase(x)+h*Math.sin(a)*(1-.26*c),z+chord*c];
  }
  const mirrorRow = ([x,...rest]) => [-x,...rest];
  const mirrored = rows => [...rows.slice(1).reverse().map(mirrorRow),...rows];
  loft(body,mirrored(wingStations),20,wingPoint,(a,b,angle) => {
    const x = Math.abs((a[0]+b[0])*.5);
    if (x>1.58 && x<1.69) return paint.ivory;
    if (x>1.69 && x<1.76) return paint.coral;
    if (x>1.76 && x<1.86) return paint.ivory;
    if (x>2.14) return paint.teal;
    return Math.sin(angle) < -.12 ? paint.gold : paint.butter;
  },true);
  function wingSurface(x,z) {
    const absX = Math.abs(x);
    let i=1;
    while (i<wingStations.length-1 && wingStations[i][0]<absX) i++;
    const a=wingStations[i-1],b=wingStations[i],t=(absX-a[0])/(b[0]-a[0]);
    const lerp = (v,w) => v+(w-v)*t;
    const c = THREE.MathUtils.clamp((z-lerp(a[1],b[1]))/lerp(a[2],b[2]),-1,1);
    return wingBase(x)+lerp(a[3],b[3])*Math.sqrt(1-c*c)*(1-.26*c);
  }
  // A curved painted roundel follows the airfoil instead of hovering over it.
  function roundel(x,z) {
    const positions = [x,wingSurface(x,z)+.007,z], indices=[], sides=22;
    const bands = [[.062,paint.coral],[.113,paint.ivory],[.149,paint.teal]];
    for (let ring=0; ring<bands.length; ring++) {
      for (let j=0;j<sides;j++) {
        const angle=2*Math.PI*j/sides;
        const px=x+bands[ring][0]*Math.cos(angle),pz=z+bands[ring][0]*Math.sin(angle);
        positions.push(px,wingSurface(px,pz)+.007,pz);
        const a=1+ring*sides+j,b=1+ring*sides+(j+1)%sides;
        if (ring===0) indices.push(0,b,a);
        else indices.push(a-sides,b,a,b-sides,b,a-sides);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    append(body,geometry,i=>bands[i<sides ? 0 : i<3*sides ? 1 : 2][1]);
  }
  for (const side of [-1,1]) {
    roundel(1.16*side,-.365);
    const hinge = [[.84,-.005],[1.12,.018],[1.49,.03],[1.88,.035],[2.04,.018]];
    curve(hinge.map(([x,z])=>vec(side*x,wingSurface(x,z)+.002,z)),.006,paint.honey);
  }

  // Glazed cockpit with a continuous sill, rear bow and molded reflection.
  ellipsoid(body,0,.353,-.47,.367,.125,.612,paint.teal,24);
  const canopy = {x:.342,y:.34,z:.558,height:.37,center:-.46};
  const canopyRows = [-.999,-.95,-.82,-.64,-.42,-.24,0,.23,.45,.65,.82,.95,.999]
    .map(k=>[canopy.center+k*canopy.z,canopy.height,canopy.x*Math.sqrt(1-k*k),canopy.y*Math.sqrt(1-k*k)]);
  loft(body,canopyRows,24,fuselagePoint,(_a,_b,angle) => Math.sin(angle)>.72 ? 0x8cc7be : paint.glass);
  function canopyBow(k,width,color) {
    const points=[], radius=Math.sqrt(1-k*k);
    for(let j=0;j<=12;j++) {
      const a=Math.PI*j/12;
      points.push(vec((canopy.x+.005)*radius*Math.cos(a),canopy.height+(canopy.y+.005)*radius*Math.sin(a),canopy.center+k*canopy.z));
    }
    curve(points,width,color);
  }
  canopyBow(.48,.022,paint.cream);
  canopyBow(-.56,.018,paint.cream);
  const glint=[];
  for(let j=0;j<=5;j++){
    const k=-.36+j*.088, r=Math.sqrt(1-k*k), a=2.04+.12*j/5;
    glint.push(vec((canopy.x+.009)*r*Math.cos(a),canopy.height+(canopy.y+.009)*r*Math.sin(a),canopy.center+k*canopy.z));
  }
  curve(glint,.015,paint.glint);

  const tailPlane = [
    [0,1.135,.285,.072],[.27,1.155,.268,.07],[.52,1.20,.222,.06],
    [.69,1.244,.182,.052],[.74,1.26,.169,.048],[.82,1.271,.135,.04],
    [.88,1.276,.083,.028],[.896,1.277,.004,.003]
  ];
  loft(body,mirrored(tailPlane),16,([x,z,chord,h],a) => [x,.17+.045*Math.abs(x)+h*Math.sin(a),z+chord*Math.cos(a)],
    (a,b) => { const d=Math.abs((a[0]+b[0])*.5); return d>.74 ? paint.coral : d>.69 ? paint.ivory : paint.butter; },true);
  // A swept, thick, elliptical tailfin remains recognizable from the chase camera.
  const fin = [
    [.14,1.10,.10,.47],[.25,1.105,.098,.429],[.41,1.14,.089,.368],
    [.54,1.19,.082,.297],[.59,1.205,.080,.274],[.64,1.225,.076,.253],
    [.735,1.255,.065,.214],[.8,1.27,.051,.16],[.835,1.275,.03,.096],[.848,1.275,.003,.004]
  ];
  loft(body,fin,18,([y,z,w,chord],a)=>[w*Math.cos(a),y,z+chord*Math.sin(a)],
    (a) => a[0]>=.64 ? paint.coral : a[0]>=.54 ? paint.ivory : paint.teal,true);

  // Soft dark rubber with a brass wheel hub and simple V struts.
  for (const side of [-1,1]) {
    const axle=vec(side*.535,-.47,-.61);
    strut(vec(side*.22,-.23,-.82),axle,.034,paint.teal);
    strut(vec(side*.28,-.175,-.27),axle,.025,paint.brass);
    ellipsoid(body,axle.x,axle.y,axle.z,.087,.167,.167,paint.rubber);
    ellipsoid(body,side*.603,axle.y,axle.z,.029,.089,.089,paint.gold,12);
  }
  ellipsoid(body,0,-.005,1.373,.046,.072,.07,paint.rubber,10);

  const airframe=finish(body);
  airframe.name="Sunbird · glazed clay airframe";
  model.add(airframe);
  const bladeRows = [[.045,.0,.038,.033],[.19,-.012,.061,.037],[.36,-.045,.096,.039],
    [.52,-.084,.104,.033],[.68,-.107,.095,.029],[.728,-.11,.088,.026],
    [.79,-.104,.073,.02],[.832,-.089,.048,.016],[.853,-.08,.005,.004]];
  for(const direction of [-1,1]){
    loft(prop,bladeRows,12,([r,x,w,depth],a)=>[direction*(x+w*Math.cos(a)),direction*r,depth*Math.sin(a)],
      (a)=>a[0]>=.728 ? paint.gold : a[0]>=.68 ? paint.ivory : paint.teal,true);
  }
  ellipsoid(prop,0,0,-.052,.144,.144,.179,paint.teal,18);
  ellipsoid(prop,0,0,-.206,.069,.069,.042,paint.brass,12);
  const rotor=finish(prop);
  rotor.name="Sunbird · spinner and propeller";
  rotor.position.set(0,.02,-1.515);
  model.add(rotor);
  // 旋轉殘影：淡淡的圓盤，讓高速轉動看起來是連續的（不受手機每秒格數影響）
  const blur=new THREE.Mesh(new THREE.CircleGeometry(.86,32),
    new THREE.MeshBasicMaterial({color:0xfff4cf,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide}));
  blur.name="Sunbird · propeller blur";
  blur.position.set(0,.02,-1.53);
  model.add(blur);
  function update(time) { rotor.rotation.z=time*52+.46; }
  update(0);
  return {model,update};
}
