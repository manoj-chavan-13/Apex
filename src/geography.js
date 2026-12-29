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

function sea() {
  return [0, -23, -130, 0, -35, -56, -11, -8, 0, 0, 0][id];
}
function bay(x, z) {
  return (hypot((x - 527) / 486, (z + 205) / 414) - 1) * 400;
}
function ground(x, z) {
  if(id===10) return maharashtraHeight(x,z);
  let y =
    map[5] *
    (0.72 * sin(x / 370) + 0.62 * cos(z / 425) + 0.28 * sin((x + z) / 230));
  if (id === 2) return y * 0.77 - z * 0.057 + 16 * sin(z / 248);
  if (id === 9)
    return (
      y * 0.41 +
      27 * Math.tanh((-z - 280) / 239) -
      13 * Math.tanh((-z - 1090) / 290)
    );
  if (id === 1) {
    let k = cl(1 - abs(x) / 420) * cl((110 - z) / 480) * cl((1440 + z) / 550);
    let h = mix(y, 6 + 2 * cos((z + 655) / 185), k * k * (3 - 2 * k));
    return -19 + 3 * Math.log1p(Math.exp((h + 19) / 3));
  }
  if (id === 6) {
    let k = cl((950 - hypot(x, z + 220)) / 480);
    return mix(y * 0.59 + 10, 1.6 + 2.7 * sin(z / 180), k * k * (3 - 2 * k));
  }
  return y;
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
function river(x, z) {
  if(id===10) return coastOfIndia(x,z);
  if(id===2) return (hypot((x+700)/260,(z-484)/210)-1)*230;
  let d = [1, 4, 5, 6, 7].includes(id)
    ? abs(z + 610 + 105 * sin(x / 325)) - [0, 85, 0, 0, 35, 120, 110, 65][id]
    : 1e5;
  if (id === 1)
    d = min(
      d,
      abs(z + 640) - 195 + abs(x) * 0.23,
      x + 1360 + 85 * sin(z * 0.004),
    );
  if (id === 6)
    d = min(d, bay(x, z), 2050 - hypot(x, z) + 110 * sin(z * 0.007));
  return d;
}
function land(x, z) {
  let r = near(x, z),
    f = cl((r.d - (r.e?.w || 0) - 13) / 85),
    h = ground(x, z),
    water = river(x, z);
  let hills =
    (sin(x * 0.018 + sin(z * 0.01)) +
      cos(z * 0.022) +
      0.4 * sin((x - z) * 0.045)) *
    [0.25, 5, 29, 6, 4, 7, 9, 0.4, 3, 1, 5][id];
  if (id === 1) water = min(water, x + 1360 + 85 * sin(z * 0.004));
  if (id === 6) water = min(water, 2050 - hypot(x, z) + 110 * sin(z * 0.007));
  const ridges=abs(sin(.007*x+.004*z+.64*cos(.021*z))*cos(.006*z+.3*sin(x*.01)));
  const range=smoothBand((r.d-(r.e?.w||0)-17)/180);
  if(id===10){
    const ghat=smoothBand((x+660)/760)*smoothBand((1520-x)/601)*smoothBand((1500-z)/953);
    hills*=.25+ghat;
    hills+=ghat*range*(145*ridges+38*sin(z*.007));
  }else if(id===2)hills+=range*(156*ridges+48*sin(z*.007));
  else if(id===1)hills+=range*smoothBand((x+830)/1000)*ridges*70;
  else if(id===3)hills+=range*(12+13*sin(x*.012+z*.018+2*sin(z*.004)))**1.1;
  else if(id===6||id===5||id===4||id===8)hills+=range*ridges*(id===6?73:id===5?58:25);
  let base = h - 0.31 + f * hills;
  if(r.e?.viaduct){
    const [a,b]=r.e.viaduct;
    base-=9*smoothBand(min(r.s-a,b-r.s)/83)*smoothBand((64-r.d)/36);
  }
  if (r.e && r.d < r.e.w + 3)
    base +=
      arcBank(r.e, r.s) *
      ((x - r.x) * -cos(r.ang) + (z - r.z) * sin(r.ang)) *
      cl((r.e.w + 3 - r.d) / 3);
  if ([1, 4, 5, 6, 7].includes(id)) base = max(sea() + 0.78, base);
  let fade = cl((water + 18) / 39);
  return water < 21 ? mix(sea() - 9, base, fade * fade * (3 - 2 * fade)) : base;
}
function sample(e, s, offset=0,out={},elevation=true) {
  s = cl(s, 0, e.length);
  let a = e.seg[min(e.seg.length - 1, Math.floor(s / e.step))],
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
  if(id===10)indiaRoads();
  else {
  const layouts = [
    [
      [0, 0],
      [0, -560],
      [0, -1200],
      [1150, -1200],
      [1150, 0],
      [1150, 1150],
      [0, 1150],
      [-1150, 1150],
      [-1150, 0],
      [-1150, -1200],
    ],
    [
      [0, 0],
      [0, -350],
      [400, -1500],
      [1540, -1330],
      [1700, 120],
      [1100, 1460],
      [-220, 1520],
      [-910, 990],
      [-980, 20],
      [-970, -1290],
    ],
    [
      [0, 0],
      [0, -410],
      [-200, -1510],
      [1400, -1250],
      [1600, 100],
      [1230, 1200],
      [120, 1590],
      [-1390, 1200],
      [-1580, 0],
      [-1400, -1310],
    ],
    [
      [0, 0],
      [0, -1000],
      [0, -2100],
      [2000, -2100],
      [2000, 0],
      [2000, 1800],
      [0, 1800],
      [-2200, 1800],
      [-2200, 0],
      [-2200, -2100],
    ],
    [
      [0, 0],
      [0, -300],
      [120, -1420],
      [1280, -1110],
      [1430, 250],
      [890, 1420],
      [-290, 1160],
      [-1230, 1570],
      [-1510, 120],
      [-1230, -1480],
    ],
    [
      [0, 0],
      [0, -270],
      [0, -1450],
      [1250, -1480],
      [1450, -50],
      [1530, 1230],
      [0, 1600],
      [-1120, 1370],
      [-1670, 0],
      [-1090, -1350],
    ],
    [
      [0, 0],
      [0, -325],
      [0, -1420],
      [1100, -1100],
      [1550, 0],
      [990, 1230],
      [0, 1500],
      [-930, 1130],
      [-1510, 0],
      [-1010, -990],
    ],
    [
      [0, 0],
      [0, -370],
      [0, -1250],
      [1810, -1250],
      [1810, 0],
      [1810, 980],
      [0, 980],
      [-950, 980],
      [-950, 0],
      [-950, -1250],
    ],
    [
      [0, 0],
      [0, -270],
      [300, -1250],
      [1090, -890],
      [1150, 0],
      [990, 900],
      [0, 1400],
      [-1050, 1180],
      [-1300, 0],
      [-1000, -1020],
    ],
    [
      [0, 0],
      [0, -550],
      [0, -1700],
      [1450, -1650],
      [1620, 0],
      [1550, 1250],
      [0, 1250],
      [-1290, 1250],
      [-1290, 0],
      [-1300, -1700],
    ],
  ];
  points = layouts[id].map(([x, z], i) => ({ x, z, i, links: [] }));
  let city = id === 0 || id === 7,
    dirt = [3, 4, 6].includes(id);
  link(
    0,
    1,
    id === 6
      ? [
          [12, -95],
          [-5, -215],
        ]
      : id === 9
        ? [
            [-16, -216],
            [66, -405],
          ]
        : id === 4
          ? [[48, -140]]
          : [],
    id === 2 ? 7 : map[8],
    id === 9 || id === 2 ? "track" : "road",
  );
  link(
    1,
    2,
    [
      [],
      [
        [0, -520],
        [0, -875],
        [28, -1030],
        [210, -1280],
      ],
      [
        [350, -630],
        [-440, -820],
        [360, -1100],
      ],
      [],
      [[-170, -780]],
      [[290, -850]],
      [
        [-70, -495],
        [-245, -690],
        [-235, -920],
        [35, -1180],
      ],
      [],
      [
        [250, -530],
        [70, -900],
      ],
      [
        [-116, -720],
        [-60, -874],
        [158, -1010],
        [110, -1200],
        [-165, -1390],
      ],
    ][id],
  );
  for (let i = 2; i <= 9; i++) {
    if (city && (i === 3 || i === 8)) continue;
    let j = i === 9 ? 2 : i + 1,
      a = points[i],
      b = points[j],
      x = (a.x + b.x) / 2,
      z = (a.z + b.z) / 2,
      via =
        city || id === 3
          ? []
          : [[x + sin(i * id) * 155, z + cos(i + id) * 130]];
    if (id === 9 && i === 3)
      via = [
        [1160, -1180],
        [1760, -730],
        [1320, -400],
      ];
    if (id === 2 && i === 8)
      via = [
        [-1100, -300],
        [-1750, -660],
        [-1020, -920],
      ];
    link(
      i,
      j,
      via,
      id === 1 && i >= 7 ? 9 : map[8],
      id === 9 ? "track" : "road",
    );
  }
  for (let j of [4, 6, 8])
    link(
      0,
      j,
      city || id === 3 || id === 9
        ? []
        : [[points[j].x * 0.5 + 100, points[j].z * 0.5 + 90]],
      dirt && j === 8 ? 4 : map[8],
      dirt && j === 8 ? "dirt" : "road",
    );
  if (city) {
    for (let j of [4, 8]) {
      let x = points[j].x,
        z = points[1].z;
      points.push({ x, z, i: points.length, links: [] });
      let n = points.length - 1,
        e = edges.find(
          (e) => (e.a === j && e.b === j + 1) || (e.b === j && e.a === j - 1),
        );
      link(1, n, [], 5);
      link(n, j, [], 5);
      link(n, j === 4 ? 3 : 9, [], 5);
    }
  } else link(1, 4, [[points[4].x * 0.46, -460]], 4, dirt ? "dirt" : "road");
  // Secondary routes and destination loops
  const districtNames = [
    "Exchange",
    "Coast road",
    "Snowline",
    "Dune camp",
    "Mill trail",
    "Glacier loop",
    "Orchid bay",
    "Dry dock",
    "Citadel",
    "Paddock",
  ];
  const spur = points.length,
    branch = (x, z) => {
      let i = points.length;
      points.push({ x, z, i, links: [] });
      return i;
    };
  let east = points[4],
    south = points[6],
    west = points[8],
    aX = east.x * 0.51,
    aZ = south.z * 0.5,
    bX = west.x * 0.55;
  let a0 = branch(aX, aZ),
    a1 = branch(bX, aZ),
    rough = [3, 4, 6].includes(id),
    w2 = [6, 5, 4, 5, 4, 6, 4, 7, 3.8, 7][id],
    pave = rough ? "dirt" : id === 9 ? "track" : "road";
  let turns = [
    [[east.x * 0.52, 180]],
    [
      [east.x * 0.73, 225],
      [east.x * 0.46, 453],
    ],
    [
      [1290, 275],
      [820, 289],
      [1180, 499],
      [740, 565],
    ],
    [
      [1450, 290],
      [1300, 810],
    ],
    [
      [1250, 456],
      [820, 401],
    ],
    [
      [890, 210],
      [1200, 440],
    ],
    [
      [1160, 290],
      [1070, 580],
    ],
    [[aX, 0.36 * aZ]],
    [
      [784, 178],
      [866, 375],
    ],
    [
      [1440, 312],
      [1050, 125],
      [894, 415],
    ],
  ][id];
  link(4, a0, turns, w2, pave);
  link(a0, 6, [[aX * 0.43, south.z * 0.69]], w2, pave);
  link(6, a1, [[bX * 0.52, south.z * 0.74]], w2, pave);
  link(a1, 8, [[bX * 1.5, aZ * 0.57]], w2, pave);
  if (id === 9) {
    let straight = branch(235, 0 - 220);
    link(1, straight, [[200, -485]], 6, "track");
    link(straight, 0, [[210, -65]], 6, "track");
  }
  if (id === 0 || id === 7) {
    let cross = branch(points[3].x * 0.52, (points[1].z + points[2].z) / 2);
    link(2, cross, [[points[3].x * 0.52, points[2].z + 85]], 5);
    link(cross, 10, [[points[3].x - 105, points[cross].z]], 5);
  }
  pois = [
    "Tour garage",
    "Fuel station",
    map[2],
    "Workshop",
    map[3],
    "Rest stop",
    "Service station",
    "Lookout",
    "Dealership",
    "Old crossing",
  ];
  for (let j = 10; j < points.length; j++)
    pois.push(
      j === spur
        ? districtNames[id]
        : j === spur + 1
          ? "West fork"
          : j === 10
            ? "East junction"
            : j === 11
              ? "West junction"
              : "Connector " + (j + 1),
    );
  localRoads();
  }
  save.seen[id] ??= [0];
  save.tokens[id] ??= [];
  traffic = Array.from({ length: map[9] }, (_, i) => {
    let e = edges[i % edges.length],
      dir = i % 2 ? 1 : -1,
      s = e.length * (0.1 + 0.8 * rand());
    let kind =
      id===10 ? [0,3,0,1,0,4,0,2,0,3,0,4,2][i%13] : id===0 && i%9===2 ? 4 : id === 7 && i % 3 === 0
        ? 2
        : id === 0 && i % 6 === 0
          ? 1
          : [1, 3, 4].includes(id) && i % 12 === 0
            ? 2
            : 0;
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
