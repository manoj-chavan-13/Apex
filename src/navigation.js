let sceneSeed,
  mode = 0,
  target = 4,
  photoAngle = 1,
  returnPage = "home",
  last = performance.now(),
  accumulator = 0,
  preview = save.car;
let guide = null,
  smoothSpeed = 0,
  signalMode = 0,
  lightOverride = 0,
  navZoom = 1,
  openMapMode = 0,
  navDrag = null,
  lastNav = 0;
function activeRoad(p) {
  let r = near(p.x, p.z);
  if (r.e) return r;
  let nearest = 1e12;
  for (let e of edges)
    for (let a of e.seg) {
      let u = cl(((p.x - a.x) * a.dx + (p.z - a.z) * a.dz) / a.len2),
        x = a.x + u * a.dx,
        z = a.z + u * a.dz,
        d = hypot(p.x - x, p.z - z);
      if (d < nearest) {
        nearest = d;
        r = { x, z, e, d, ang: a.ang, s: a.s + a.len * u };
      }
    }
  return r;
}
const roadName = (e) => e.name || (e.kind === "dirt"
    ? "Gravel trail"
    : e.kind === "track"
      ? "Raceway"
      : (e.w >= 8 ? "Route " : "Road ") +
        String(edges.indexOf(e) + 1).padStart(2, "0") +
        " · " +
        map[0]);
const speedSign = (e) => e.limit || (e.kind === "dirt"
    ? 45
    : e.kind === "track"
      ? 0
      : e.w >= 8
        ? 110
        : e.w < 5
          ? 50
          : 75);
function units(d) {
  if(save.pro.imperial)return d>320?(d/1609.344).toFixed(1)+" mi":Math.round(d*3.28084)+" ft";
  return d >= 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d) + " m";
}
function itinerary(r, to) {
  let options = [r.e.a, r.e.b].map((j) => {
    let quick=!!save.scenic && !game?.mode;
    let path = route(j, to,quick),
      end = j === r.e.a ? 0 : r.e.length,
      meters = abs(end - r.s) + path.reduce((n, a) => n + a.e.length, 0);
    return {
      meters,score:routingCost(r.e,abs(end-r.s),quick)+path.reduce((s,a)=>s+routingCost(a.e,a.e.length,quick),0),
      legs: [
        { e: r.e, from: r.s, end, dir: end ? 1 : -1, to: j },
        ...path.map((a) => ({
          ...a,
          from: a.dir > 0 ? 0 : a.e.length,
          end: a.dir > 0 ? a.e.length : 0,
        })),
      ],
    };
  });
  return options[0].score < options[1].score ? options[0] : options[1];
}
function compass(a) {
  return ["S", "SE", "E", "NE", "N", "NW", "W", "SW"][
    ((Math.round((a * 4) / PI) % 8) + 8) % 8
  ];
}
function getGuide() {
  let p = player,
    g = game,
    now = performance.now(),
    r = activeRoad(p),
    goal = g.path[g.ix],
    off = r.d > r.e.w + 4;
  let nav = {
    r,
    goal,
    off,
    steps: [],
    turn: "",
    arrow: "↑",
    road: roadName(r.e),
    limit: speedSign(r.e),
    meters: 0,
    eta: 0,
  };
  if (goal) {
    // Both the GPS estimate and the ordered checkpoints use this same leg list.
    const onEventRoad=g.mode && goal.e===r.e;
    const steps=onEventRoad
      ? [{...goal,from:r.s,end:goal.dir>0?goal.e.length:0}]
      : itinerary(r,goal.to).legs.slice();
    let old = guide?.steps || [],
      rerouted =
        guide?.goal?.to === goal.to &&
        old.length &&
        !old.slice(0, 2).some((a) => a.e === r.e);
    if (rerouted && now - lastNav > 2500) {
      lastNav = now;
      tell("Off route · New route calculated");
    }
    for (let leg of g.path.slice(g.ix + 1))
      steps.push({
        ...leg,
        from: leg.dir > 0 ? 0 : leg.e.length,
        end: leg.dir > 0 ? leg.e.length : 0,
      });
    nav.meters = steps.reduce((n, a) => n + abs(a.from - a.end), r.d);
    nav.eta =
      steps.reduce(
        (n, a) =>
          n + abs(a.from - a.end) / max(9, (speedSign(a.e) || 135) / 4.6),
        r.d / 7,
      ) * [1, 1.03, 1.18, 1.25, 1.42, 1.4, 1.31, 1.33, 1.56][weather];
    nav.steps = steps;
    let leg = steps[0],
      left = abs(leg.end - leg.from),
      dir = r.ang + (leg.dir === 1 ? 0 : PI);
    nav.turn = "Continue straight";
    nav.distance = left;
    nav.next = pois[leg.to] || "Junction";
    if (off) {
      let bearing = atan2(r.x - p.x, r.z - p.z) - p.yaw;
      nav.arrow = cos(bearing) < -0.65 ? "↶" : sin(bearing) > 0 ? "↰" : "↱";
      nav.turn = "Return to the road";
      nav.distance = r.d;
    } else if (cos(dir - p.yaw) < -0.4 && left > 15) {
      nav.arrow = "↶";
      nav.turn = "Turn around";
      nav.distance = 0;
    } else if (steps.length === 1) {
      nav.turn = left < 150 ? "Destination ahead" : "Continue to destination";
      nav.arrow = "⚑";
    } else {
      let b = steps[1],
        before = pathPosition(leg, leg.e.length - 13),
        after = pathPosition(b, 13),
        diff = after.yaw - before.yaw,
        turn = atan2(sin(diff), cos(diff));
      if (abs(turn) > 2.65) {
        nav.arrow = "↶";
        nav.turn = "Make a U-turn";
      } else if (abs(turn) > 0.32) {
        nav.arrow = turn > 0 ? "↰" : "↱";
        nav.turn =
          (leg.e.w >= 8 && b.e.w < 8
            ? "Exit "
            : abs(turn) < 0.73
              ? "Bear "
              : "Turn ") + (turn > 0 ? "left" : "right");
      }
      nav.next = roadName(b.e);
    }
  }
  guide = nav;
  return nav;
}
function drawNavigator(canvas, kind) {
  if(kind && save.pro.relief && canvas.id==="atlas")return reliefMap(canvas,guide||getGuide(),kind===1);
  let g = game,
    p = player,
    n = guide || getGuide(),
    mini = kind === 0,
    expand = kind === 1,
    ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  let sc = mini
    ? mix(0.83, 0.42, cl(abs(p.v) / 66)) * navZoom
    : expand
      ? 0.63 * mapScale
      : (min(w, h) / 5050) * mapScale;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#101d27";
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w * 0.5, h * (mini ? 0.62 : 0.5));
  if (!mini) ctx.translate(panX, panY);
  ctx.rotate(mini ? (save.mapMode === 1 ? 0 : p.yaw - PI) : bearing);
  if (mini || expand) ctx.translate(-p.x * sc, -p.z * sc);
  let cx = mini || expand ? p.x : 0,
    cz = mini || expand ? p.z : 0,
    step = mini ? 64 : 100,
    range=mini?hypot(w,h)*.66/sc:hypot(w+abs(panX),h+abs(panY))/sc;
  if(!mini||mapLayer){
    if(!canvas.terrainLayer||canvas.layer!==mapLayer||canvas.region!==id){
      const cache=document.createElement("canvas");
      cache.width=cache.height=Math.ceil(5400/step);
      const x=cache.getContext("2d");
      for(let i=0;i<cache.width;i++)for(let j=0;j<cache.height;j++){
        let a=i*step-2700,b=j*step-2700;
        x.fillStyle=river(a,b)<0?"#154666":mapLayer?
          "hsl("+[205,161,153,38,128,199,165,210,69,156,102][id]+",24%,"+cl(18+ground(a,b)*.13,10,42)+"%)":"#162632";
        x.fillRect(i,j,1,1);
      }
      canvas.terrainLayer=cache;canvas.layer=mapLayer;canvas.region=id;
    }
    let w=canvas.terrainLayer.width*step*sc;
    ctx.drawImage(canvas.terrainLayer,-2700*sc,-2700*sc,w,w);
  }
  ctx.lineJoin = ctx.lineCap = "round";
  function onScreen(e){return !mini&&!expand||e.highX>=cx-range&&e.lowX<=cx+range&&e.highZ>=cz-range&&e.lowZ<=cz+range}
  ctx.save();ctx.scale(sc,sc);
  function roadPath(e){
    if(!e.path2d){
      const line=new Path2D();line.moveTo(e.ps[0].x,e.ps[0].z);
      for(let j=1;j<e.ps.length;j++)line.lineTo(e.ps[j].x,e.ps[j].z);
      e.path2d=line;
    }
    return e.path2d;
  }
  for(let pass=0;pass<2;pass++)for(const e of edges){
    if(!onScreen(e))continue;
    ctx.lineWidth=(cl(e.w*sc*2,mini?6:3,34)+(pass?0:3))/sc;
    ctx.strokeStyle=pass?(e.kind==="dirt"?"#a38662":e.w>=8?"#9ba8af":"#627785"):"#0c1720";
    ctx.stroke(roadPath(e));
  }
  for(const a of n.steps){
    if(!onScreen(a.e))continue;
    let e=a.e,lo=min(a.from,a.end),hi=max(a.from,a.end);
    let path;
    if(lo===0&&hi===e.length)path=roadPath(e);
    else{
      path=new Path2D();
      const start=sample(e,lo,0,{},false),end=sample(e,hi,0,{},false);
      path.moveTo(start.x,start.z);
      for(let i=Math.floor(lo/e.step)+1;i<e.ps.length&&i*e.step<hi;i++)path.lineTo(e.ps[i].x,e.ps[i].z);
      path.lineTo(end.x,end.z);
    }
    ctx.lineWidth=(mini?11:8)/sc;ctx.strokeStyle="#092f3d";ctx.stroke(path);
    ctx.strokeStyle=save.pro.accessible?"#68bcff":"#65ecbb";
    ctx.lineWidth=(mini?6:4.5)/sc;ctx.stroke(path);
  }
  ctx.restore();
  let pins = ["G", "F", "◆", "+", "★", "P", "S", "▲", "D", "◇"];
  canvas.pins = [];
  for (let [ix, leg] of g.path.slice(g.ix + 1).entries()) {
    let q = points[leg.to],
      r = mini ? 7 : 5;
    ctx.beginPath();
    ctx.arc(q.x * sc, q.z * sc, r, 0, PI * 2);
    ctx.strokeStyle = "#ffcd4b";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (let q of points) {
    if(mini&&dist2(p,q)>range*range)continue;
    let dest = q.i === n.goal?.to,
      found = save.seen[id].includes(q.i),
      x = q.x * sc,
      z = q.z * sc;
    if (mini && hypot(x - p.x * sc, z - p.z * sc) < 23) continue;
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(mini ? (save.mapMode === 1 ? 0 : PI - p.yaw) : -bearing);
    if(!mini){let m=ctx.getTransform();canvas.pins.push([m.e,m.f,q.i])}
    if(dest&&mini&&!deviceBudget.reduced.matches){
      const radius=22+2*sin(game.t*4);
      ctx.beginPath();ctx.arc(0,0,radius,0,2*PI);ctx.strokeStyle="#ffd491a8";ctx.lineWidth=2;ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, dest ? 18 : mini ? 12 : 11, 0, PI * 2);
    ctx.fillStyle = dest
      ? save.pro.accessible
        ? "#ffe04a"
        : "#fa693f"
      : found
        ? "#dee9ed"
        : "#354959";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0d1924";
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold " + (mini ? 17 : 13) + "px Arial";
    ctx.fillStyle = found && !dest ? "#071420" : "white";
    ctx.fillText(dest ? "⚑" : mini ? pins[q.i] || "•" : q.i + 1, 0, 0);
    if (expand || (!mini && mapScale > 1.7)) {
      ctx.fillStyle = "#f7f9fa";
      ctx.font = "bold 13px Arial";
      ctx.strokeText(pois[q.i], 0, 24);
      ctx.fillText(pois[q.i], 0, 24);
    }
    ctx.restore();
  }
  for (let a of [...traffic, ...g.rivals, ...(g.police ? [g.police] : [])]) {
    if(a.done||a.sleeping||mini&&dist2(a,p)>range*range) continue;
    if (!mini && !expand && traffic.includes(a)) continue;
    ctx.beginPath();
    ctx.arc(
      a.x * sc,
      a.z * sc,
      a === g.police ? 8 : traffic.includes(a) ? 2.7 : 5,
      0,
      PI * 2,
    );
    ctx.fillStyle =
      a === g.police ? "#ff5057" : traffic.includes(a) ? "#cedbe1" : "#ffc271";
    ctx.fill();
  }
  ctx.translate(p.x * sc, p.z * sc);
  ctx.rotate(-p.yaw);
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(13, -13);
  ctx.lineTo(0, -7);
  ctx.lineTo(-13, -13);
  ctx.closePath();
  ctx.fillStyle = "white";
  ctx.strokeStyle = "#102334";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
function mapInput(el, e) {
  let box = el.getBoundingClientRect(),
    x = ((e.clientX - box.left) * el.width) / box.width,
    y = ((e.clientY - box.top) * el.height) / box.height;
  let pin = el.pins?.find((a) => hypot(a[0] - x, a[1] - y) < 20);
  if (pin && !game.mode) act("route", pin[2]);
}
let navMotion=null;
function easeAtlas(scale,rotation,x,y){
  let el=$("atlas");
  if(!el)return;
  const a=mapScale,b=bearing,c=panX,d=panY,start=performance.now();
  if(navMotion)cancelAnimationFrame(navMotion.frame);
  navMotion={scale,rotation,frame:0};
  const step=now=>{
    if(!el.isConnected){navMotion=null;return}
    const t=deviceBudget.reduced.matches?1:cl((now-start)/195);
    const k=1-(1-t)**3;
    mapScale=mix(a,scale,k);bearing=mix(b,rotation,k);panX=mix(c,x,k);panY=mix(d,y,k);
    drawNavigator(el,page==="expanded"?1:2);
    if(t<1)navMotion.frame=requestAnimationFrame(step);
    else navMotion=null;
  };
  navMotion.frame=requestAnimationFrame(step);
}
function mapTools() {
  return (
    btn("−", "scale", 0.74) +
    btn("+", "scale", 1.35) +
    btn("Rotate", "rotate") +
    btn(save.pro.relief?"2D map":"3D relief","relief")+
    (game.mode?"":btn(save.scenic?"Route · Fastest":"Route · Shortest","routeType"))+
    btn("Reset", "center") +
    (save.pro.relief?"":btn(mapLayer ? "Roads" : "Terrain", "layer")) +
    (game.mode ? "" : btn("Clear route", "clearNav"))
  );
}
function largeNav() {
  let n = getGuide();
  ui.innerHTML =
    '<div class="navigator ' +
    (page === "expanded" ? "floating" : "") +
    '"><div class="row"><b>' +
    map[0] +
    " / GPS</b><div>" +
    mapTools() +
    "</div><div>" +
    btn(
      page === "expanded" ? "Full map" : "Nearby",
      "page",
      page === "expanded" ? "gps" : "expanded",
    ) +
    btn("Resume", "page", "drive", "go") +
    '</div></div><div class="geo"><canvas id="atlas" width="1040" height="800"></canvas><div class="where"><em>' +
    (game.mode ? "Event route" : "Destinations") +
    "</em><p>" +
    (n.goal
      ? units(n.meters) + " · " + Math.ceil(n.eta / 60) + " min"
      : "Select a marker to navigate") +
    "</p>" +
    pois
      .map(
        (name, i) =>
          '<div class="row split"><span>' +
          (i + 1) +
          ". " +
          name +
          "</span>" +
          (game.mode
            ? ""
            : "<div>" +
              btn("GPS", "route", i) +
              (save.seen[id].includes(i) ? btn("Travel", "jump", i) : "") +
              "</div>") +
          "</div>",
      )
      .join("") +
    "</div></div></div>";
  drawNavigator($("atlas"), page === "expanded" ? 1 : 2);
}

const ui = $("ui"),
  btn = (txt, a, n = "", cls = "", disabled = false) =>
    `<button data-a="${a}" data-n="${n}" class="${cls}" ${disabled ? "disabled" : ""}>${txt}</button>`,
  fmt = (t) =>
    Math.floor(max(0, t) / 60) +
    ":" +
    (max(0, t) % 60).toFixed(1).padStart(4, "0"),
  level = () => 1 + Math.floor(save.xp / 500),
  bar = (id) => '<div class="bar"><div id="' + id + '"></div></div>';

// Oblique orthographic relief for the atlas. Coordinates stay selectable in screen space.
let reliefCache=null;
function reliefMap(canvas,guide,nearby){
  let c=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
  const center=nearby?player:{x:0,y:0,z:0},scale=(nearby?.6:W/6440)*mapScale,ct=cos(bearing),st=sin(bearing);
  const project=(x,z,h)=>{
    let dx=x-center.x,dz=z-center.z,y=(h-center.y);
    return [W/2+panX+(ct*dx-st*dz)*scale,H*.54+panY+(.68*(st*dx+ct*dz)-1.8*y)*scale];
  };
  if(reliefCache?.edges!==edges){
    const step=48,N=106,grid=[];
    for(let i=0;i<=N;i++){
      let row=[];
      for(let j=0;j<=N;j++){
        let x=(j-53)*step,z=(i-53)*step;
        let water=river(x,z)<0;
        row.push({x,z,y:water?sea():land(x,z),water});
      }
      grid.push(row);
    }
    let tiles=[];
    for(let i=0;i<N;i++)for(let j=0;j<N;j++){
      let a=grid[i][j],b=grid[i][j+1],d=grid[i+1][j],e=grid[i+1][j+1];
      let hue=[199,154,150,34,109,197,143,207,72,161,133][id];
      let lum=cl(21+.062*a.y+.46*(a.y-b.y)+.31*(d.y-a.y),11,53);
      tiles.push({x:a.x,z:a.z,pts:[a,b,e,d],color:a.water?'#185674':'hsl('+hue+',22%,'+lum+'%)'});
    }
    reliefCache={edges,tiles,grid,angle:null};
  }
  let {tiles,grid}=reliefCache;
  if(reliefCache.angle!==bearing){
    tiles.sort((a,b)=>(a.x-b.x)*st+(a.z-b.z)*ct);reliefCache.angle=bearing;
  }
  c.fillStyle='#0b1821';c.fillRect(0,0,W,H);
  c.lineJoin='round';c.lineWidth=1.4;
  for(let row of grid)for(let q of row)q.v=project(q.x,q.z,q.y);
  for(let t of tiles){
    const [x,z]=t.pts[0].v;
    if(x< -120*scale||x>W+120*scale||z< -260*scale||z>H+260*scale)continue;
    c.beginPath();
    for(let p of t.pts)c.lineTo(...p.v);
    c.closePath();c.strokeStyle=c.fillStyle=t.color;c.fill();c.stroke();
  }
  const drawLine=(e,from,end,col,width)=>{
    let steps=Math.ceil(abs(end-from)/14);
    c.beginPath();for(let j=0;j<=steps;j++){
      let q=sample(e,mix(from,end,j/max(1,steps)));c.lineTo(...project(q.x,q.z,q.y));
    }
    c.strokeStyle=col;c.lineWidth=width;c.stroke();
  };
  for(let e of edges)drawLine(e,0,e.length,e.kind==='dirt'?'#c69667':'#a5b9c4',cl(e.w*scale*2,2,15));
  for(let r of guide.steps)drawLine(r.e,r.from,r.end,save.pro.accessible?'#65bdff':'#5af7d2',6);
  canvas.pins=[];
  const places=['Garage','Fuel','Event','Repair','Finish','Rest','Service','Vista','Dealer'];
  for(let q of points){
    let [x,y]=project(q.x,q.z,ground(q.x,q.z)),dest=q.i===guide.goal?.to;
    canvas.pins.push([x,y,q.i]);
    c.fillStyle=dest?'#ffc548':save.seen[id].includes(q.i)?'#fff':'#92a8ba';
    c.beginPath();c.arc(x,y,dest?15:11,0,2*PI);c.fill();
    c.textAlign='center';c.fillStyle='#0c151b';c.font='bold 13px Arial';c.fillText(q.i+1,x,y+4);
    if(q.i<9||dest||mapScale>1.75){
      let text=dest||mapScale>1.75?pois[q.i]:places[q.i];
      c.strokeStyle='#0a1318';c.lineWidth=3;c.strokeText(text,x,y-18);c.fillStyle='white';c.fillText(text,x,y-18);
    }
  }
  let [x,y]=project(player.x,player.z,player.y);
  c.save();c.translate(x,y);c.rotate(atan2(ct*sin(player.yaw)-st*cos(player.yaw),.68*(st*sin(player.yaw)+ct*cos(player.yaw)))*-1);
  c.beginPath();c.moveTo(0,18);c.lineTo(12,-13);c.lineTo(0,-7);c.lineTo(-12,-13);c.closePath();
  c.strokeStyle='#10212a';c.lineWidth=3;c.stroke();c.fillStyle='#ffb536';c.fill();c.restore();
}

;

