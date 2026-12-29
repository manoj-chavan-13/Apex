// Save schema 4. Only whitelisted primitives are migrated.
const defaultPro = {
  resolution: 0,
  imperial:false, hideHud:false, fov:58, relief:false, cameraGain:1,
  limit: 60,
  sim: false,
  abs: true,
  tcs: false,
  esc: true,
  steerAssist: false,
  haptic: true,
  dead: 0.13,
  steering: 0,
  padLift: 0,
  offset: 0,
  opacity: 0.92,
  contrast: false,
  accessible: false,
  hud: 1,
  shake: 0.66,
  bloom: true,
  blur: false,
  dof: true,
  stats: false,
  autoWipe: true,
  visualWeather: true,
  particles: 1,
  assistProfile: 0,
  presetName: 0,
  soundtrack: true,
  roomLight: 1,
  wind: 1,
  light: 1,
};
function migratePro(d, raw) {
  let v = raw.pro || {};
  d.pro = { ...defaultPro };
  d.version = 5;
  for (let [k, value] of Object.entries(defaultPro)) {
    if (typeof value === "boolean") {
      if (typeof v[k] === "boolean") d.pro[k] = v[k];
    } else if (Number.isFinite(v[k]))
      d.pro[k] = cl(
        v[k],
        0,
        {
          resolution: 2160,
          fov:88, cameraGain:2,
          limit: 144,
          dead: 0.4,
          steering: 3,
          padLift: 100,
          offset: 100,
          hud: 1.35,
          particles: 2,
          roomLight: 2,
          light: 2,
          presetName: 7,
        }[k] || 1,
      );
  }
  for(const key of ["presetName","steering","particles","light","roomLight"])d.pro[key]=Math.floor(d.pro[key]);
  if (![0, 720, 1080, 1440, 2160].includes(d.pro.resolution))
    d.pro.resolution = 0;
  if (![0, 30, 60, 90, 120, 144].includes(d.pro.limit)) d.pro.limit = 60;
  d.pro.fov=cl(d.pro.fov,44,88);
  d.pro.hud = cl(d.pro.hud, 0.75, 1.35);
  d.pro.opacity = cl(d.pro.opacity, 0.32, 1);
  if (!raw.pro && d.stick) d.pro.steering = 1;
  d.bindings = {};
  d.laps = {};
  for (let k of [
    "KeyH",
    "KeyC",
    "KeyR",
    "KeyM",
    "KeyL",
    "KeyB",
    "KeyV",
    "KeyQ",
    "KeyE",
    "KeyX","KeyZ","KeyG","KeyT",
  ])
    if (/^(Key[A-Z]|Digit\d)$/.test(raw.bindings?.[k]))
      d.bindings[k] = raw.bindings[k];
  for (let [k, value] of Object.entries(raw.laps || {}))
    if (/^(?:\d|10)-\d+$/.test(k) && value > 0 && Number.isFinite(value))
      d.laps[k] = value;
  for (let i = 0; i < cars.length; i++) {
    let s = d.styles[i];
    if (s)
      for (let k of ["ride", "caliper", "beams", "compound", "aero", "cabin"])
        s[k] = Math.floor(
          cl(
            Number(raw.styles?.[i]?.[k]) || 0,
            0,
            k === "compound" || k === "aero" ? 3 : 2,
          ),
        );
  }
  return d;
}
let skyState = {
  water: 0,
  ice: 0,
  haze: 0,
  storm: 0,
  dust: 0,
  cloud: 0,
  flash: 0,
  bolt: 8,
};
function updateWeather(dt, init = false) {
  let s = skyState,
    snow = weather === 5 || (weather === 4 && id === 5),
    dust = weather === 6 || (weather === 4 && id === 3),
    storm = (weather === 4 || weather === 8) && !snow && !dust;
  let destination = {
    water: storm ? 1 : weather === 2 ? 0.54 : weather === 7 ? 0.88 : 0,
    ice: snow ? 1 : 0,
    haze: weather === 3 ? 1 : weather === 8 ? 0.34 : 0,
    storm: storm ? 1 : 0,
    dust: dust ? 1 : 0,
    cloud: [0.2, 0.68, 0.76, 0.64, 0.94, 0.9, 0.76, 0.92, 0.98][weather],
  };
  for (let k in destination)
    s[k] = mix(s[k], destination[k], init ? 1 : 1 - Math.exp(-dt * 0.68));
  if (init) {
    s.bolt = 5;
    s.flash = 0;
  }
  // Rainfall responds quickly. Standing water drains after the rain stops.
  const fall=s.water>(s.film||0)?1.12:id===3?.113:.046;
  s.film=init||s.film==null?s.water:mix(s.film,s.water,-Math.expm1(-dt*fall));
  s.flash = max(0, s.flash - dt * 4.2);
  if (s.storm > 0.45 && (s.bolt -= dt) < 0) {
    s.bolt = 6 + Math.random() * 13;
    s.flash = 1;
    s.thunder = 0.8 + Math.random() * 1.4;
  }
  if (s.thunder > 0 && (s.thunder -= dt) <= 0)
    burst("environment", 97, 2.7, 0.53, 0.72, "lowpass");
}
const analogue = { axis: 0, gas: 0, brake: 0, hand: false, nos: false };
let tiltReady = false,
  tiltZero = null,
  tiltValue = 0;
function tiltInput() {
  return touchOn() && save.pro.steering === 3 && tiltReady ? tiltValue : 0;
}
function haptic(intensity) {
  if (!save.pro.haptic) return;
  try {
    let pad = navigator.getGamepads?.()[0],
      motor = pad?.vibrationActuator;
    if (motor)
      motor
        .playEffect("dual-rumble", {
          duration: Math.floor(55 + 125 * intensity),
          weakMagnitude: intensity * 0.55,
          strongMagnitude: intensity,
        })
        .catch(() => {});
    else if (touchOn()) navigator.vibrate?.(Math.round(16 + 35 * intensity));
  } catch {}
}
let previousFrame = null,
  lastRecorded = -2,
  trackLog = [],
  reel = { at: 0, rate: 1, angle: 0, prior: "pause" },
  lens = { distance: 7.6, lift: 2.1, fov: 43, dx: 0, dz: 0, dof: 0.65 };
const reusablePose={},renderPose={};
const poseKeys=[
    "x",
    "y",
    "z",
    "roll",
    "yaw",
    "pitch",
    "heave",
    "steer",
    "wheelArc",
    "v",
    "rpm",
    "gear",
    "hit",
    "damage",
    "brake",
    "boost",
    "wheelSteer",
    "yawRate",
    "spin",
  "grime","tyreSpray","scrub","jolt","phase0","phase1","phase2","phase3","strut0","strut1","strut2","strut3","ax","ay","sideSlip","shift"
];
function pose(p,v={}){
  for(let k of poseKeys)v[k]=p[k]||0;
  return v;
}
function resetPose() {
  previousFrame=null;for(const key in renderPose)delete renderPose[key];
}
function beginSession() {
  trafficGrid.clear();resetPacing();
  chassis(player);
  smallAudioList.length=0;nextSpatialRefresh=-1;
  updateWeather(0, true);
  game.knockAt = 38;
  trackLog = [];
  lastRecorded = -2;
  resetPose();
  if (game.mode === 19) game.lesson = 0;
}
function recordPose() {
  if (game.t < 0 || game.t - lastRecorded < 0.049) return;
  lastRecorded = game.t;
  let sample = pose(player);
  sample.t = game.t;
  const latest=trackLog[trackLog.length-1];
  if(latest&&latest.damage===player.damage){sample.crush=latest.crush;sample.corners=latest.corners;sample.dents=latest.dents}
  else{sample.crush=player.crush.slice();sample.corners=player.corners.slice();sample.dents=player.dents.map(d=>({...d}))}
  sample.police = game.police
    ? {
        x: game.police.x,
        z: game.police.z,
        y: game.police.y,
        ang: game.police.ang,
      }
    : null;
  sample.actors = [...game.rivals, ...traffic]
    .filter((a) => !a.done && dist(player, a) < 180)
    .slice(0, 18)
    .map((a) => ({
      actor:a.uid??a.name,x:a.x,
      y: a.y,
      z: a.z,
      v: a.v,
      ang: a.ang,
      dir: a.dir,
      kind: a.kind,
      braking: a.braking,
    }));
  trackLog.push(sample);
  if (trackLog.length > 600) trackLog.shift();
}
function between(a,b,alpha,target={}){
  const out=Object.assign(target,b);
  for(let k of poseKeys){
    if(k==="gear"||k==="brake"||k==="boost"||k==="damage"||k==="hit")continue;
    const from=a[k]||0,to=b[k]||0;
    out[k]=k==="yaw"?from+wrappedAngle(to-from)*alpha:mix(from,to,alpha);
  }
  return out;
}
function viewPose(frac, dt) {
  if (page !== "replay" || trackLog.length < 2)
    return page === "drive" && previousFrame
      ? between(previousFrame,player,frac,renderPose)
      : player;
  let span = trackLog.at(-1).t - trackLog[0].t;
  reel.at = (reel.at + dt * reel.rate) % max(span, 0.001);
  let lo=1,hi=trackLog.length-1,stamp=trackLog[0].t+reel.at;
  while(lo<hi){let mid=(lo+hi)>>1;if(trackLog[mid].t<stamp)lo=mid+1;else hi=mid}
  const a=trackLog[lo-1],b=trackLog[lo],blend=cl((stamp-a.t)/max(.00001,b.t-a.t));
  const v=between(a,b,blend);
  v.actors=b.actors.map(n=>{
    const old=a.actors.find(m=>m.actor===n.actor);
    if(!old||dist2(old,n)>180)return n;
    return {...n,x:mix(old.x,n.x,blend),y:mix(old.y,n.y,blend),z:mix(old.z,n.z,blend),ang:old.ang+wrappedAngle(n.ang-old.ang)*blend};
  });
  if ($("scrub")) $("scrub").value = Math.floor((1000 * reel.at) / span);
  return { ...player, ...v };
}
let pendingCapture = false;
function exportFrame() {
  pendingCapture = false;
  R.domElement.toBlob((blob) => {
    if (!blob) {
      tell("Image capture unavailable");
      return;
    }
    let a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Apex-" + map[0] + "-" + Date.now() + ".png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, "image/png");
}

const carFrames = new Map(),
  tourOrder = destinationKeys,
  capacity = (i) =>
    [100, 123, 89, 106, 114, 102, 135, 94, 115, 85, 78][i] + spec(i)[4] * 7 + spec(i)[9]*14;
const goodName = (x) =>
  String(x || "Driver")
    .replace(/[^a-zA-Z0-9 ._-]/g, "")
    .trim()
    .slice(0, 18) || "Driver";

// Keep a separate leaderboard per route and difficulty. A shorter delivery
// must never displace results for another destination on the same map.
function restoreStandings(raw) {
  let rows = [];
  for (let r of Array.isArray(raw) ? raw.slice(0, 400) : []) {
    if (
      !r ||
      !Number.isInteger(r.id) ||
      !maps[r.id] ||
      !Number.isInteger(r.car) ||
      !cars[r.car] ||
      !Number.isInteger(r.mode) ||
      r.mode < 1 ||
      r.mode > 19
    )
      continue;
    if (
      !Number.isFinite(r.t) ||
      r.t <= 0 ||
      r.t > 100000 ||
      ![0, 1, 2].includes(r.difficulty)
    )
      continue;
    rows.push({
      id: r.id,
      car: r.car,
      mode: r.mode,
      t: r.t,
      difficulty: r.difficulty,
      driver: goodName(r.driver),
      dest: Math.floor(cl(Number(r.dest) || 0, 0, 19)),
    });
  }
  return rows;
}
function addStanding(g) {
  if (g.t <= 0 || !g.mode) return;
  save.standings.unshift({
    id,
    car: save.car,
    mode: g.mode,
    t: g.t,
    difficulty: g.difficulty,
    driver: save.driver,
    dest: g.target,
  });
  if (save.standings.length > 400) save.standings.pop();
}
function boards() {
  let buckets = new Map();
  for (let r of save.standings) {
    let key = [r.id, r.mode, r.dest, r.difficulty].join("/");
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(r);
  }
  let result =
    "<h2>Local leaderboards</h2><p>Five fastest times per route and difficulty from the last 400 recorded finishes on this device.</p>";
  if (!buckets.size) return result + "<p>Finish an event to record a time.</p>";
  for (let runs of buckets.values()) {
    let r = runs[0],
      title = r.mode === 17 ? signature[r.id].name : modes[r.mode];
    result +=
      '<details class="standings"><summary>' +
      maps[r.id][0] +
      "　 /　 " +
      title +
      (r.mode === 1 ? " #" + (r.dest + 1) : "") +
      "　 /　 " +
      ["Relaxed", "Sport", "Expert"][r.difficulty] +
      "</summary>" +
      runs
        .sort((a, b) => a.t - b.t)
        .slice(0, 5)
        .map(
          (q, i) =>
            '<div class="row line"><span>' +
            seq(i + 1) +
            "　 " +
            q.driver +
            "　 ·　 " +
            cars[q.car][0] +
            "</span><b>" +
            fmt(q.t) +
            "</b></div>",
        )
        .join("") +
      "</details>";
  }
  return result;
}

function normalizeSave(raw) {
  let d = {},
    valid = Number.isFinite,
    obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {}),
    num = (n, limit = 1e9, fallback = 0) =>
      valid(n) ? cl(n, 0, limit) : fallback,
    list = (a, n) => [
      ...new Set(
        (Array.isArray(a) ? a : []).filter(
          (k) => Number.isInteger(k) && k >= 0 && k < n,
        ),
      ),
    ],
    whole = (v, n = 1e9) => Math.floor(num(v, n));
  raw = obj(raw);
  if(raw.worldSet!=="ridge5"){
    raw={...raw,worldSet:"ridge5",lastMap:0,seen:{},tokens:{},conditions:{},parking:{},
      bestTimes:{},laps:{},series:[],standings:[],badges:(Array.isArray(raw.badges)?raw.badges:[]).filter(n=>n!==7&&n!==4),
      paint:{...raw.paint,0:"#e8edf5",3:"#f7f6f2"},styles:{...raw.styles,0:undefined,3:undefined}};
  }
  d.worldSet="ridge5";
  for (let k of [
    "xp",
    "coins",
    "wins",
    "boostReserve",
    "clean",
    "podiums",
    "driftTotal",
    "numberOfCards",
  ])
    d[k] = whole(raw[k]);
  d.lastMap =
    Number.isInteger(raw.lastMap) && maps[raw.lastMap] ? raw.lastMap : 0;
  d.own = list([0, 3, 4, 5, ...list(raw.own, cars.length)], cars.length);
  d.car = d.own.includes(raw.car) ? raw.car : 0;
  d.touch = whole(raw.touch, 2);
  d.stick = !!raw.stick;
  d.lefty = !!raw.lefty;
  d.padSize = whole(raw.padSize ?? 1, 2);
  d.wide = raw.wide !== false;
  d.adapt = raw.adapt ?? mobileGPU;
  d.driver = goodName(raw.driver);
  d.mark = whole(raw.mark, 5);
  d.stats = {};
  for (let k of ["crashes", "losses", "km", "peak"])
    d.stats[k] = num(raw.stats?.[k]);
  for (let k of [
    "paint",
    "styles",
    "parts",
    "seen",
    "tokens",
    "bestTimes",
    "parking",
    "conditions",
    "binds",
    "badges",
    "mixer",
    "options",
  ])
    d[k] = {};
  for (let j = 0; j < cars.length; j++) {
    let c = raw.paint?.[j];
    if (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)) d.paint[j] = c;
    let style = raw.styles?.[j];
    if (style) {
      let a = (d.styles[j] = {});
      for (let k of [
        "finish",
        "rims",
        "tint",
        "wing",
        "kit",
        "stripes",
        "roof",
        "number",
        "spokes",
      ])
        a[k] = whole(style[k],k==="rims"?3:["finish","tint"].includes(k)?2:1);
    }
    d.parts[j] = Array.from({ length: 10 }, (_, i) =>
      whole(raw.parts?.[j]?.[i] ?? (i === 0 ? raw.upgrades?.[j] : 0), 3),
    );
    d.seen[j] = [...new Set([0, ...list(raw.seen?.[j], 40)])];
    d.tokens[j] = list(raw.tokens?.[j], 100);
    let env = raw.conditions?.[j];
    if (Array.isArray(env) && env.length === 2)
      d.conditions[j] = [whole(env[0], 4), whole(env[1], 8)];
    let park = raw.parking?.[j];
    if (
      park &&
      [
        "x",
        "z",
        "yaw",
        "n",
        "fuel",
        "damage",
        "tire",
        "engine",
        "suspension",
      ].every((k) => valid(park[k])) &&
      abs(park.x) < 2450 &&
      abs(park.z) < 2450 &&
      park.damage < 100 &&
      park.engine > 0 &&
      park.fuel > 0
    ) {
      let p = (d.parking[j] = {
        x: park.x,
        z: park.z,
        yaw: park.yaw,grime:num(park.grime,1),
        align: cl(Number(park.align) || 0, -1, 1),
        corners:[0,1,2,3].map(k=>num(park.corners?.[k],1)),
        temperature:num(park.temperature,138,78),coolant:num(park.coolant,1,1),hydraulic:num(park.hydraulic,1,1),crackAt:num(park.crackAt,1,.5),
        dents:(Array.isArray(park.dents)?park.dents:[]).slice(0,16).filter(o=>o&&valid(o.u)&&valid(o.v)&&valid(o.force)).map(o=>({u:cl(o.u,-1.06,1.06),v:cl(o.v,-2.45,2.45),force:cl(o.force)})),
        crush: [0, 1, 2, 3].map((i) => num(park.crush?.[i], 100)),
      });
      for (let k of ["n", "fuel", "damage", "tire", "engine", "suspension"])
        p[k] = num(park[k], k === "n" ? 210 : 100);
    }
  }
  for (let [k, v] of Object.entries(obj(raw.bestTimes)))
    if (/^(?:\d|10)-(?:\d|1[0-9])-\d{1,2}$/.test(k) && valid(v) && v > 0)
      d.bestTimes[k] = v;
  for (let k of ["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "Space"])
    if (
      /^(Key[A-Z]|Digit\d|Arrow(Up|Left|Right|Down)|Shift(Left|Right)|Space)$/.test(
        raw.binds?.[k],
      )
    )
      d.binds[k] = raw.binds[k];
  for (let k of Object.keys(levels))
    if (valid(raw.mixer?.[k])) d.mixer[k] = num(raw.mixer[k], 1);
  for (let k of [
    "difficulty",
    "steer",
    "braking",
    "damage",
    "density",
    "engine",
    "ambience",
    "master",
    "assist",
    "manual",
    "camera",
    "click",
  ])
    if (valid(raw.options?.[k]))
      d.options[k] = ["steer", "braking", "damage"].includes(k)
        ? cl(raw.options[k], 0.5, 1.5)
        : ["difficulty", "camera"].includes(k)
          ? whole(raw.options[k], k === "camera" ? 8 : 2)
          : num(raw.options[k], 1);
  if (raw.graphics) {
    d.graphics = {};
    for (let k of [
      "tex",
      "aa",
      "detail",
      "shadow",
      "range",
      "reflect",
      "ao",
      "post",
    ])
      d.graphics[k] = whole(raw.graphics[k] ?? 2, 3);
  }
  d.preset = whole(raw.preset ?? 2, 3);
  d.silent = !!raw.silent;
  d.series=[];for(const n of tourOrder){if(!raw.series?.includes?.(n))break;d.series.push(n)}
  d.badges = list(raw.badges, 8);
  d.day = String(raw.day || "").slice(0, 32);
  d.login = String(raw.login || "").slice(0, 32);
  d.paidLevel = max(1, whole(raw.paidLevel ?? 1 + Math.floor(d.xp / 500)));
  d.line = raw.line !== false;d.scenic=!!raw.scenic;
  d.mirror =
    raw.mirror ?? (!mobileGPU && (navigator.hardwareConcurrency || 6) >= 6);
  d.mapMode = whole(raw.mapMode, 2);
  d.follow = [0.7, 1, 1.35].includes(raw.follow) ? raw.follow : 1;
  d.scale = [0.65, 0.75, 0.84, 0.85, 1, 1.15].includes(raw.scale) ? raw.scale : 1;
  d.pending = !!raw.pending;
  d.autoSky = !!raw.autoSky;
  d.standings = restoreStandings(raw.standings);
  return migratePro(d, raw);
}
let storeOK = true,
  save;
try {
  for (let k of ["apexRidge5","apexRidge5_last","apexWorld", "apexWorld_last", "apex_ultimate_v1"]) {
    let s = localStorage.getItem(k);
    if (!s) continue;
    try {
      let a = JSON.parse(s);
      if (Array.isArray(a?.own) && Number.isFinite(a.xp)) {
        save = normalizeSave(a);
        break;
      }
    } catch {}
  }
} catch {
  storeOK = false;
}
save ??= normalizeSave({});
let deferredSave=0;
function keep(){
  if(page==="drive"&&!document.hidden){
    if(!deferredSave)deferredSave=setTimeout(flushSave,350);
    return;
  }
  flushSave();
}
function flushSave(){
  clearTimeout(deferredSave);deferredSave=0;
  try {
    let str = JSON.stringify(save),
      old = localStorage.apexRidge5;
    if(old===str)return;
    if (old && old !== str) {
      try {
        let prior = JSON.parse(old);
        if (Array.isArray(prior?.own)) localStorage.apexRidge5_last = old;
      } catch {}
    }
    localStorage.apexRidge5 = str;
    storeOK = true;
  } catch {
    storeOK = false;
  }
}
function backup() {
  let b = new Blob(
      [JSON.stringify({ edition: "APEX", version: 5, career: save }, null, 2)],
      { type: "application/json" },
    ),
    url = URL.createObjectURL(b);
  let a = document.createElement("a");
  a.download = "Apex-Velocity-5.json";
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
async function restore(file) {
  let field = $("restoreStatus");
  if (!file || !field) return;
  try {
    if (file.size > 500000) throw Error();
    let src = JSON.parse(await file.text()),
      raw = src.career || src;
    if (
      !Array.isArray(raw.own) ||
      !Number.isFinite(raw.coins) ||
      !Number.isFinite(raw.xp)
    )
      throw Error();
    let candidate = normalizeSave(raw);
    if (
      !confirm(
        "Load " +
          candidate.driver +
          " · " +
          candidate.coins +
          " CR? This will replace the current local career.",
      )
    )
      return;
    let prev = save;
    save = candidate;
    keep();
    if (!storeOK) {
      save = prev;
      throw Error();
    }
    location.reload();
  } catch {
    field.textContent =
      "Could not import this save. Your current career has been kept.";
  }
}

const parts = () =>
  (save.parts[save.car] ??= [save.upgrades?.[save.car] || 0, 0, 0, 0]);
let trafficInitial;
let id = 10,
  map,
  points,
  edges,
  roads,
  solids,
  pois,
  traffic,
  weather,
  time,
  clock = 0,
  player,
  game,
  view,
  page = "home",
  camera = 0,
  quality = 1,
  muted = false,
  notice = "",
  until = 0,
  weatherNames = [
    "Clear",
    "Overcast",
    "Rain",
    "Fog",
    "Thunderstorm",
    "Snow",
    "Dust storm",
    "Heavy rain",
    "Monsoon",
  ],
  times = ["Cycle", "Day", "Sunset", "Night", "Dawn"];
function tell(s) {
  notice = s;
  until = performance.now() + 3300;
}
function index(table, item, x, z, X, Z) {
  for (let i = Math.floor(x / 64); i <= Math.floor(X / 64); i++)
    for (let j = Math.floor(z / 64); j <= Math.floor(Z / 64); j++) {
      let k = i * 10000 + j;
      (table[k] ??= []).push(item);
    }
}
function solid(x, z, w, d, kind) {
  index(
    solids,
    { x, z, w, d, kind },
    x - w - 5,
    z - d - 5,
    x + w + 5,
    z + d + 5,
  );
}

;

