function pathPosition(r, s, side = 0) {
  let q = sample(r.e, r.dir > 0 ? s : r.e.length - s, side * r.dir);
  return { ...q, yaw: q.ang + (r.dir < 0 ? PI : 0) };
}
function gridStart(g) {
  let first = g.path[0];
  if (!first) return;
  Object.assign(player, pathPosition(first, 20, 1.85 * laneHand()));
  let legs = g.mode === 12 ? 2 : 1;
  g.splits = [];
  g.lapStart = 0;
  g.hits = 0;
  g.lastLap = 0;
  g.penalty = 0;
  g.segment = 0;
  g.ends = g.path.map((r, i) =>
    g.path.slice(0, i + 1).reduce((a, b) => a + b.e.length, 0),
  );
  g.lapGates = g.path.length / legs;
  for (let [j, a] of g.rivals.entries()) {
    let s = g.mode === 8 ? 20 : 31 + j * 10,
      lane = (j % 2 ? 1.9 : -1.85)*laneHand();
    Object.assign(a, pathPosition(first, s, lane), {
      s,
      lane,
      dir: first.dir,
      name: ["Sora", "Rafi", "Sage"][j],
      progress: s,
    });
  }
  traffic = traffic.filter((o) => dist(o, player) > 65);
  if (g.mode === 16) {
    g.police = {
      ...pathPosition(first, 0, -1),
      v: 0,
      dir: 1,
      trail: [],
      capture: 0,
      margin: 20,
      alert: 0,
    };
    g.limit = 75 + g.length / 14;
  }
}
function pursuit(g, p, dt) {
  let a = g.police;
  if (!a) return;
  if (!a.trail.length || dist(a.trail[a.trail.length - 1], p) > 2.1)
    a.trail.push({ x: p.x, z: p.z, y: p.y });
  let d = dist(a, p);
  a.v += cl(
    [28, 34, 41][options.difficulty] + cl((d - 28) * 0.15, -13, 12) - a.v,
    -11 * dt,
    7.2 * dt,
  );
  let movement = dt * a.v;
  while (a.trail.length && movement > 0) {
    let pt = a.trail[0],
      gap = dist(a, pt);
    if (gap < 0.001) {
      a.trail.shift();
      continue;
    }
    let moved = min(movement, gap);
    a.ang = atan2(pt.x - a.x, pt.z - a.z);
    a.x = mix(a.x, pt.x, moved / gap);
    a.z = mix(a.z, pt.z, moved / gap);
    a.y = mix(a.y, pt.y, moved / gap);
    movement -= moved;
    if (moved === gap) a.trail.shift();
  }
  a.margin = dist(p, a);
  a.capture = cl(
    a.capture + dt * (a.margin < 9 && abs(p.v) < 9 ? 1 : -0.8),
    0,
    3,
  );
  if (a.capture >= 3) finish("Stopped by patrol");
  if (a.trail.length > 650) a.trail.splice(0, a.trail.length - 650);
}
function remainingDistance(g, p) {
  let current = g.path[g.ix];
  if (!current) return 0;
  let r = near(p.x, p.z),
    other = 0;
  for (let j = g.ix + 1; j < g.path.length; j++) other += g.path[j].e.length;
  return (
    other +
    (r.e === current.e
      ? (current.to === r.e.a ? r.s : r.e.length - r.s) + r.d
      : dist(p, points[current.to]))
  );
}
function rank(g) {
  if (!g.rivals.length) return 1;
  let elapsed = g.length - remainingDistance(g, player);
  return g.rivals.reduce(
    (a, b) => a + (!b.out && b.progress > elapsed ? 1 : 0),
    1,
  );
}
function chip(s, v) {
  return '<div class="measure"><small>' + s + "</small><b>" + v + "</b></div>";
}
function routeAdvice(g, p) {
  let leg = g.path[g.ix];
  if (!leg) return { name: map[0], angle: 0 };
  let q = points[leg.to],
    r = near(p.x, p.z),
    d = remainingDistance(g, p),
    look = q;
  if (leg.e === r.e) {
    let dir = leg.to === r.e.b ? 1 : -1;
    look = sample(r.e, r.s + dir * max(30, abs(p.v) * 1.7));
  }
  let a = atan2(look.x - p.x, look.z - p.z) - p.yaw,
    angle = atan2(sin(a), cos(a));
  let eta = Math.ceil(d / cl(abs(p.v), 12, 45));
  return {
    name:
      (abs(angle) > 2.4
        ? "↶ "
        : angle > 0.31
          ? "← "
          : angle < -0.31
            ? "→ "
            : "↑ ") +
      (pois[q.i] || "Junction") +
      "　" +
      (d > 999 ? (d / 1000).toFixed(1) + " km" : Math.ceil(d) + " m") +
      " · " +
      Math.floor(eta / 60) +
      "m " +
      (eta % 60) +
      "s",
    angle,
  };
}

const modes = [
  "Free roam",
  "Timed delivery",
  "Circuit race",
  "Clean run",
  "Drift challenge",
  "Speed trap",
  "Grand tour",
  "Checkpoint sprint",
  "Drag duel",
  "Precision time trial",
  "Street race",
  "Traffic escape",
  "Two-lap cup",
  "Cross-country",
  "Vehicle test",
  "Distance sprint",
  "Police pursuit",
  "Local challenge",
  "Elimination",
  "Driving school",
];
function spawn(i = 0) {
  let p = points[i],
    e = p.links[0],
    a = sample(e, e.a === i ? 0 : e.length);
  let spot = sample(e, e.a===i ? 38 : e.length-38, (e.a===i?2:-2)*laneHand());
  player = {
    x: spot.x,
    z: spot.z,
    y: spot.y,
    yaw: spot.ang + (e.a === i ? 0 : PI),
    vx: 0,
    vz: 0,
    v: 0,
    steer: 0,
    roll: 0,
    pitch: 0,
    damage: 0,
    engine: 100,
    suspension: 100,
    tire: 100,
    fuel: 100,
    n: capacity(save.car) * 0.65,
    hit: 0,
    gear: 1,
    rpm: 900,
    shift: 0,
    slip: false,
    road: true,
  };
}
function start(mode = 0, target = 4) {
  signalMode=0;
  guide = null;
  lastShift = 1;
  prevLoad = 0;
  if (trafficInitial)
    traffic = trafficInitial
      .slice(0, Math.floor(trafficInitial.length*options.density*(mobileGPU?.79:1)*(time===3&&id!==0?.75:1)))
      .map((a) => ({ ...a }));
  spawn();
  manualGear = 1;
  if (resumeWorld && save.parking[id]) {
    Object.assign(player, JSON.parse(JSON.stringify(save.parking[id])));
    player.y = ground(player.x, player.z);
  }
  player.n = save.boostReserve
    ? capacity(save.car)
    : min(capacity(save.car), player.n);
  resumeWorld = false;
  let goals = goalsFor(mode, target),
    path = [],
    i = 0;
  for (let j of goals) {
    path.push(...route(i, j));
    i = j;
  }
  let length = path.reduce((s, p) => s + p.e.length, 0);
  game = {
    mode,
    xpEarned: 0,
    recap: [],
    difficulty: options.difficulty,
    saveAt: 15,
    checkAt: 1,
    nextSky: 120,
    path,
    ix: 0,
    t: mode ? -3 : 0,
    length,
    limit:
      mode === 1
        ? length / 18 + 30
        : [7, 9, 13, 15].includes(mode)
          ? length / [16, 21, 25][options.difficulty] + 25
          : Infinity,
    drift: 0,
    peak: 0,
    earned: 0,
    over: "",
    won: false,
    target: goals.at(-1),
    rivals: [],
    trip: 0,
  };
  if ([2, 8, 10, 12, 18].includes(mode))
    for (let j = 0; j < (mode === 8 ? 1 : 3); j++)
      game.rivals.push({
        ix: 0,
        s: 12 + j * 12,
        v: 0,
        cap:
          (mode === 8 ? 40 : 29 + j * 3) * [0.78, 1, 1.25][options.difficulty],
        lane: j % 2 ? -2 : 2,
        ...sample(path[0].e, 12 + j * 12, j % 2 ? -2 : 2),
        dir: 1,
        stop: 0,
      });
  gridStart(game);
  if (!mode) traffic = traffic.filter((t) => dist(t, player) > 18);
  game.weatherBefore = weather;
  if (mode === 17) {
    let a = signature[id];
    if(a.monsoon) weather=8;
    if (a.storm) weather = 4;
    if (a.pace)
      game.limit = length / (a.pace * [0.85, 1, 1.15][options.difficulty]) + 22;
  }
  if (!mode)
    player.y =
      near(player.x, player.z).d < map[8]
        ? ground(player.x, player.z)
        : land(player.x, player.z) + 0.2;
  save.boostReserve = 0;
  keep();
  page = "drive";
  beginSession();
  sound();
  if (mode) fxTone(535, 498, 0.155);
  drawUI();
}

;

