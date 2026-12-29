// Collapse static subassemblies by material. Keep independently moving parts separate.
function batchFixed(root, accept) {
  let entries = new Map();
  for (let o of root.children.slice()) {
    if (
      !o.isMesh ||
      o.isInstancedMesh ||
      !accept(o) ||
      o.material.transparent ||
      o.isSprite
    )
      continue;
    let key = o.material.id + ":" + o.geometry.id;
    if (!entries.has(key)) entries.set(key, []);
    entries.get(key).push(o);
  }
  for (let os of entries.values())
    if (os.length >= 4) {
      let batch = new T.InstancedMesh(
        os[0].geometry,
        os[0].material,
        os.length,
      );
      os.forEach((o, i) => {
        o.updateMatrix();
        batch.setMatrixAt(i, o.matrix);
        root.remove(o);
      });
      batch.frustumCulled = false;
      root.add(batch);
    }
}
function arcBank(e, s) {
  if (e.kind === "dirt" || id === 0 || id === 7) return 0;
  const seg=e.seg,step=e.step;
  let a=seg[cl(Math.floor((s-14)/step),0,seg.length-1)].ang,
      b=seg[cl(Math.floor((s+14)/step),0,seg.length-1)].ang;
  return (
    cl(s / 30) * cl((e.length - s) / 30) * cl(sin(b - a) * 0.28, -0.071, 0.071)
  );
}
function roadY(q, x, z) {
  let r = near(x, z);
  if (r.e !== q || r.d > q.w + 2) return ground(x, z);
  return (
    ground(x, z) +
    arcBank(q, r.s) * ((x - r.x) * -cos(r.ang) + (z - r.z) * sin(r.ang))
  );
}

function near(x,z,out={}){
  let best=1e12,hit=null,u=0;
  const bucket=roads[key(x,z)]||noList;
  for(let j=0;j<bucket.length;j++){
    const a=bucket[j],dx=x-a.x,dz=z-a.z;
    if(dx*dx+dz*dz>2*(best+a.len2))continue;
    const t=cl((dx*a.dx+dz*a.dz)*a.invLength2);
    const ox=dx-a.dx*t,oz=dz-a.dz*t,d=ox*ox+oz*oz;
    if(d<best){best=d;hit=a;u=t}
  }
  out.d=sqrt(best);out.e=hit?.e;
  if(hit){
    out.x=hit.x+hit.dx*u;out.z=hit.z+hit.dz*u;
    out.s=hit.s+u*hit.len;out.ang=hit.ang;
  }else out.s=out.ang=0;
  return out;
}
function sample(e, s, offset=0,out={},elevation=true) {
  s = Number.isFinite(s) ? cl(s, 0, e.length) : 0;
  let a = e.seg[Math.max(0, min(e.seg.length - 1, Math.floor(s / e.step) || 0))],
    u = cl((s - a.s) / a.len),
    x = a.x + a.dx * u - cos(a.ang) * offset,
    z = a.z + a.dz * u + sin(a.ang) * offset;
  out.x=x;out.z=z;out.ang=a.ang;if(elevation)out.y=ground(x,z);return out;
}
function link(a, b, via = [], w = map[8], kind = "road") {
  let start = points[a],
    end = points[b],
    curve = new T.CatmullRomCurve3(
      [start, ...via.map(([x, z]) => ({ x, z })), end].map((q) =>
        V(q.x, 0, q.z),
      ),
    ),
    n = Math.ceil(curve.getLength() / 4.8),
    ps = curve.getSpacedPoints(n),
    e = { a, b, w, kind, seg: [], length: 0, ps };
  e.ordinal=edges.length;
  edges.push(e);
  start.links.push(e);
  end.links.push(e);
  for (let i = 0; i < n; i++) {
    let p = ps[i],
      q = ps[i + 1],
      dx = q.x - p.x,
      dz = q.z - p.z,
      len = hypot(dx, dz),
      s = {
        x: p.x,
        z: p.z,
        dx,
        dz,
        len,
        invLength2:1/max(1e-12,len*len),
        len2: max(1e-12,len*len),
        s: e.length,
        ang: atan2(dx, dz),
        e,
      };
    e.seg.push(s);
    e.length += len;
    index(
      roads,
      s,
      min(p.x, q.x) - 115,
      min(p.z, q.z) - 115,
      max(p.x, q.x) + 115,
      max(p.z, q.z) + 115,
    );
  }
  e.step = e.length / n;
  e.lowX=e.lowZ=Infinity;e.highX=e.highZ=-Infinity;
  for(let q of ps){
    e.lowX=min(e.lowX,q.x);e.lowZ=min(e.lowZ,q.z);e.highX=max(e.highX,q.x);e.highZ=max(e.highZ,q.z)
  }
  return e;
}
function network() {
  trafficInitial = null;
  map = maps[id];
  weather = map[7];
  time = map[6];
  seed = 321 + id;
  edges = [];
  roads = {};
  solids = {};
  districtRoads();
  save.seen[id] ??= [0];
  save.tokens[id] ??= [];
  traffic = Array.from({ length: map[9] }, (_, i) => {
    const e=edges[(i*17)%edges.length],row=Math.floor(i/edges.length),
          dir=(row+e.ordinal)%2?1:-1,
          s=e.length*(.13+.74*((row*.61803+e.ordinal*.173+rand()*.069)%1));
    const kind=(id===0?[0,1,0,0,3,0,4,0,2,0,4,0]:id===10?[0,3,0,4,2,4,0,1,3,4,0,0]:[0,0,4,0,2])[i%(id===4?5:12)];
    return {
      kind,
      uid:i,
      e,
      dir,
      s,
      v: 10,
      cap: kind
        ? 13 + rand() * 6
        : e.w >= 8
          ? 20 + rand() * 10
          : 12 + rand() * 10,
      lane: e.w>=8?5.7:min(2,e.w*.47),
      stop: 0,
      ...sample(e,s,dir*laneHand()*(e.w>=8?5.7:min(2,e.w*.47))),
    };
  });
}
function routingCost(e,meters,preferFast){
  return preferFast ? meters/(max(18,speedSign(e)||135)/3.6)+3.5:meters
}
const computedRoutes=new WeakMap();
function route(a, b,preferFast=false) {
  const tag=a*512+b*2+Number(preferFast);
  let saved=computedRoutes.get(points);
  if(!saved){saved=new Map();computedRoutes.set(points,saved)}
  if(saved.has(tag))return saved.get(tag).slice();
  let d = points.map(() => Infinity),
    prev = [],
    todo = new Set(points);
  d[a] = 0;
  while (todo.size) {
    let p=null;
    for(let q of todo)if(!p||d[q.i]<d[p.i])p=q;
    if(p.i===b||d[p.i]===Infinity)break;
    todo.delete(p);
    for (let e of p.links) {
      let j = e.a === p.i ? e.b : e.a;
      let cost=routingCost(e,e.length,preferFast);
      if (d[j] > d[p.i] + cost) {
        d[j] = d[p.i] + cost;
        prev[j] = [p.i, e];
      }
    }
  }
  let path = [];
  while (b !== a) {
    if(!prev[b])return [];
    let [i, e] = prev[b];
    path.unshift({ e, dir: e.a === i ? 1 : -1, to: b });
    b = i;
  }
  saved.set(tag,path.slice());
  return path;
}

;

