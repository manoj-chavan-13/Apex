let gfx = {
  tex: 2,
  aa: 2,
  detail: 2,
  shadow: 2,
  range: 2,
  reflect: 2,
  ao: 2,
  post: 2,
};
Object.assign(levels, save.mixer || {});
const options = {
  difficulty: 1,
  steer: 1,
  braking: 1,
  damage: 1,
  density: 1,
  engine: 1,
  ambience: 1,
  master: 1,
  assist: 0,
  manual: 0,
  camera: 0,
  click: 1,
  ...save.options,
};
if (!save.graphics && mobileGPU) {
  save.preset = 2;
  gfx.shadow = 1;
  gfx.reflect = 1;
  gfx.aa = 1;
  gfx.range = 1;
  gfx.detail = 1;
  gfx.tex = 2;
}
if (
  !save.graphics &&
  ((navigator.hardwareConcurrency || 6) <= 4 ||
    (navigator.deviceMemory || 8) < 5)
) {
  for (let k of Object.keys(gfx)) gfx[k] = 1;
  save.preset = 1;
}
Object.assign(gfx, save.graphics || {});
quality = save.preset ?? 2;
muted = save.silent || false;
camera = options.camera;
if (!save.pro.presetName && quality !== 0)
  save.pro.presetName = save.graphics
    ? Object.values(gfx).every((x) => x === quality)
      ? quality
      : 6
    : 5;
if (!save.graphics) save.adapt = true;

save.styles ??= {};
save.stats ??= { km: 0, crashes: 0, losses: 0, peak: 0 };
save.parking ??= {};
save.conditions ??= {};
save.binds ??= {};
const displayPanels={doors:false,hood:false};
function springAxis(state,axis,goal,omega,dt){
  const key=axis+"V",v=state[key]||0,delta=(state[axis]??goal)-goal,
    step=(v+omega*delta)*dt,k=Math.exp(-omega*dt);
  state[axis]=goal+(delta+step)*k;
  state[key]=(v-omega*step)*k;
  return state[axis]
}
function shiftLoad(p){
  return p.shift>0&&p.spec?.shift>0?sin(PI*cl(p.shift/p.spec.shift)):0;
}
let spin = 0.84,
  liftCam = 1.63,
  distanceCam = 7.15,
  autoSpin = false,
  inspect = "orbit",
  tab = "body",
  stock = false,
  comparison = save.car,
  mapScale = 1,
  panX = 0,
  panY = 0,
  bearing = 0,
  mapLayer = 0,
  dragState = null,
  rebind = "",
  resumeWorld = false,
  manualGear = 1;
const showroomPages = ["garage", "showroom", "home"],
  finishes = ["Metallic", "Matte", "Gloss"],
  labels = [
    "Engine",
    "Tires",
    "Brakes",
    "Suspension",
    "Turbo",
    "Transmission",
    "Weight reduction",
    "Differential",
    "ECU", "Nitrous tank",
  ],
  palette = [
    "#e43420",
    "#ffb61b",
    "#216dc8",
    "#006d63",
    "#10151b",
    "#f1f0ea",
    "#844065",
    "#788682",
  ];
const baseStyle = () => ({
    finish: 0,
    rims: 0,
    tint: 0,
    roof: 0,
    wing: 0,
    stripes: 0,
    kit: 0,
    number: 0,
    spokes: 0,
  }),
  style = (i) =>
    (save.styles[i] ??= {
      ...baseStyle(),
      wing: +[0,3,7,8].includes(i),rims:i===3?1:i===0?3:0,tint:i===3?1:0,
      stripes: +[1, 7, 8].includes(i),
      kit: +[0,3, 6, 8].includes(i),
    }),
  spec = (i) =>
    Array.from(
      { length: 10 },
      (_, k) => save.parts[i]?.[k] ?? (k === 0 ? save.upgrades?.[i] || 0 : 0),
    );
function performanceData(i, u = spec(i)) {
  let q = buildSpec(i);
  return [
    Math.round(q.vmax * 3.6),
    min(
      (q.torque * powerCurve(0.52) * q.final * ratios[0] * 0.91) /
        (q.radius * q.mass),
      q.grip * 10.59 * (q.drive === 0 ? 0.6 : q.drive === 1 ? 0.54 : 1),
    ).toFixed(2),
    Math.round(100 * q.grip),
    q.braking,
  ];
}
function saveSettings() {
  save.mixer = levels;
  Object.assign(save, {
    graphics: gfx,
    options,
    preset: quality,
    silent: muted,
  });
  save.conditions[id] = [time, weather];
  keep();
}
function park() {
  if (game && !game.mode && !game.over) {
    let { x, z, yaw, n, fuel, tire, damage, engine, suspension } = player;
    save.parking[id] = {
      x,
      z,
      yaw,
      n,
      fuel,
      tire,
      damage,
      engine,
      suspension,
      align: player.align,grime:player.grime||0,
      crush: player.crush?.slice(),
      corners:player.corners?.slice(),dents:player.dents?.map(d=>({...d})),
      temperature:player.temperature,coolant:player.coolant,hydraulic:player.hydraulic,crackAt:player.crackAt,
    };
    keep();
  }
}
function cue() {
  if (!audio || !A || muted || !options.click) return;
  let o = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  o.frequency.setValueAtTime(580, t);
  o.frequency.exponentialRampToValueAtTime(320, t + 0.044);
  gain.gain.setValueAtTime(0.026 * options.master, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
  o.connect(gain);
  gain.connect(A.bus.ui);
  o.start();
  o.stop(t + 0.08);
}
function uiStudio(head) {
  let shop = page === "showroom",
    i = shop ? preview : save.car,
    c = cars[i],
    own = save.own.includes(i),
    u = spec(i),
    s = style(i);
  let row = (n, v) =>
    '<div class="row split"><small>' + n + "</small><b>" + v + "</b></div>";
  let html =
    "<em>" +
    (shop
      ? "Showroom　 /　 " + (i + 1) + " of " + cars.length
      : "Workshop　 /　 " + c[1]) +
    "</em><h2>" +
    c[0] +
    "</h2>";
  let platform = buildSpec(i);
  html +=
    '<small class="mechanical">' +
    Math.round(platform.mass) +
    " kg　 /　 " +
    hpOf(platform) +
    " hp　 /　 " +
    Math.round(platform.torque) +
    " Nm　 /　 " +
    (platform.drive === 0 ? "RWD" : platform.drive === 1 ? "FWD" : "AWD") +
    "　 /　 " +
    ratios.length +
    ' gears</small><div class="row">' +
    btn("Rev engine", "previewSound") +
    btn(previewLamp ? "Lights off" : "Lights on", "previewLight") +
    "</div>";
  const serviceState=game?player:save.parking[id];
  if(!shop&&serviceState){
    html+='<div class="serviceBand">'+glyph("wrench")+'<b>'+Math.round(100-serviceState.damage)+'% body　 ·　 '+Math.round(serviceState.engine)+'% engine</b>'+
      ((serviceState.damage>0||serviceState.tire<100||serviceState.suspension<100)?btn("Repair","repairGarage"):'')+'</div>';
  }
  if (shop) {
    html +=
      '<div class="row">' +
      btn("←", "browse", -1) +
      "<small>" +
      c[1] +
      "</small>" +
      btn("→", "browse", 1) +
      '</div><div class="row split"><small>Compare with</small><select id="compare">' +
      cars
        .map(
          (v, j) =>
            '<option value="' +
            j +
            '" ' +
            (comparison === j ? "selected" : "") +
            ">" +
            v[0] +
            "</option>",
        )
        .join("") +
      "</select></div>";
    let vals = performanceData(i),
      ref = performanceData(comparison);
    html +=
      ["Speed cap · km/h", "Est. launch · m/s²", "Grip index", "Braking · m/s²"]
        .map((v, j) => row(v, vals[j] + "　<span>" + ref[j] + "</span>"))
        .join("") +
      "<p>" +
      (own
        ? "Owned"
        : c[2] +
          " CR　 ·　 " +
          (save.coins < c[2]
            ? c[2] - save.coins + " CR needed"
            : "Available")) +
      "</p>" +
      btn(
        own ? "Select and customize" : "Buy for " + c[2] + " CR",
        "purchase",
        i,
        "go",
        !own && save.coins < c[2],
      );
  } else {
    html +=
      '<div class="row">' +
      [
        ["body", "Design"],
        ["tune", "Tune"],
        ["fleet", "Collection"],
      ]
        .map(([a, l]) => btn(l, "tab", a, tab === a ? "on" : ""))
        .join("") +
      "</div>";
    if (tab === "body")
      html +=
        '<div class="colors">' +
        palette
          .map(
            (v) =>
              '<button title="' +
              v +
              '" data-a="paint" data-n="' +
              v +
              '" style="background:' +
              v +
              ";border-color:" +
              ((save.paint[i] || c[8]) === v ? "white" : "transparent") +
              '"></button>',
          )
          .join("") +
        "</div>" +
        '<div class="row inspectionKeys">'+btn(displayPanels.doors?"Close doors":"Open doors","articulate","doors",displayPanels.doors?"on":"")
          +btn(displayPanels.hood?"Close hood":"Open hood","articulate","hood",displayPanels.hood?"on":"")+'</div>'+
        [
          ["finish", "Finish", finishes],
          ["rims", "Wheels", ["Alloy", "Graphite", "Bronze", "Rosso"]],
          ["spokes", "Five-spoke rims"],
          ["number", "Race number"],
          ["tint", "Glass", ["Smoke", "Dark", "Light"]],
          ["roof", "Black roof"],
          ["stripes", "Race stripes"],
          ["wing", "Rear wing"],
          ["kit", "Splitter & skirts"],
          ["caliper", "Calipers", ["Rosso", "Gold", "Azure"]],
          ["cabin", "Trim", ["Graphite", "Cognac", "Merlot"]],
          ["beams", "Headlamp tone", ["Pearl", "Ice", "Amber"]],
          ["ride", "Ride height", ["Factory", "Low", "Raised"]],
          ["compound", "Tire compound", ["Road", "Track", "Rain", "Trail"]],
          ["aero", "Aero setup", ["Stock", "Tour", "Sport", "Race"]],
        ]
          .map(
            ([a, l, arr]) =>
              '<div class="row line"><span>' +
              l +
              "</span>" +
              btn(
                a === "number" && level() < 2
                  ? "Level 2"
                  : (arr || ["Off", "On"])[s[a] || 0],
                "style",
                a,
                "",
                a === "number" && level() < 2,
              ) +
              "</div>",
          )
          .join("") +
        btn(stock ? "Show custom build" : "Preview factory finish", "stock");
    if (tab === "tune")
      html +=
        "<p>" +
        performanceData(i)[0] +
        " km/h cap　 ·　 " +
        performanceData(i)[1] +
        " m/s²</p>" +
        labels
          .map((l, k) => {
            let v = u[k],
              cost = 200 * (v + 1);
            return (
              '<div class="row line"><span>' +
              l +
              "　" +
              v +
              "/3</span>" +
              btn(
                v === 3 ? "Max" : cost + " CR",
                "part",
                k,
                "",
                v >= 3 || save.coins < cost,
              ) +
              "</div>"
            );
          })
          .join("") +
        "<p>Available balance　 " +
        save.coins +
        " CR</p>";
    if (tab === "fleet")
      html +=
        '<div class="fleet">' +
        save.own
          .map((j) => btn(cars[j][0], "buy", j, i === j ? "on" : ""))
          .join("") +
        (game
          ? btn("Leave for showroom", "dealer")
          : btn("Visit showroom", "page", "showroom")) +
        "</div>";
  }
  ui.innerHTML =
    (head ||
      '<div class="dealerHead">' +
        btn("Return to drive", "page", "drive") +
        "<b>" +
        save.coins +
        " CR</b></div>") +
    "<aside>" +
    html +
    '</aside><div class="inspection">' +
    ["Front", "Side", "Rear", "Wheel", "Inside"]
      .map((n, j) => btn(n, "inspect", j))
      .join("") +
    btn("−", "zoom", 1) +
    btn("+", "zoom", -1) +
    btn(autoSpin ? "Stop" : "Orbit", "spin") +
    (game ? btn("Drive", "page", "drive", "go") : "") +
    '</div><div class="dragcar" aria-label="Drag to rotate the car"></div>' +
    showcaseRail(i);
  let strip = ui.querySelector(".carousel"),
    pick = strip.querySelector(".current");
  strip.scrollLeft =
    pick.offsetLeft - strip.clientWidth / 2 + pick.clientWidth / 2;
}
function prep(mode, target) {
  let seq = goalsFor(mode, target),
    path = [],
    a = 0;
  for (let j of seq) {
    path.push(...route(a, j));
    a = j;
  }
  return path;
}
function goalsFor(m, t) {
  if(m===13)return id===4?[1,15,16,17,6]:id===10?[18,13,12,14,17]:[6,15,16,24,23];
  if(m===6)return id===10?[1,14,17,10,11,12,13,0,4,3,19,5,6,7,8,9,15,2,1,0]:
     id===4?[1,15,16,7,8,9,10,11,12,0]:[1,2,11,20,21,22,19,18,17,16,24,23,0];
  if((m===2||m===12||m===18)&&id===0){
    const lap=[1,4,5,0];return m===12?[...lap,...lap]:lap;
  }
  if (m === 18) return [1, 2, 3, 4, 0];
  if (m === 19) return [1];
  if (m === 16) return [1, 2, 3, 4, 5];
  if (m === 17) return signature[id].goals;
  return [
    [],
    [t],
    [1, 2, 3, 4, 0],
    [1, 2, 9],
    [1, 2],
    [1],
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 2, 1, 0],
    [8, 7, 6],
    [1],
    [8, 9, 2],
    [1, 2, 3, 4],
    [8, 7, 6, 5, 4],
    [1, 2, 3, 4, 0, 1, 2, 3, 4, 0],
    [1, 4, 5],
    [8],
    [1, 2, 9, 8],
  ][m];
}
function eventCard() {
  let path = prep(mode, target),
    km = path.reduce((n, r) => n + r.e.length, 0) / 1000;
  return (
    "<em>" +
    map[0] +
    " / " +
    weatherNames[mode===17&&signature[id].monsoon?8:weather] +
    " / " +
    times[time] +
    "</em><h2>" +
    eventText(mode) +
    '</h2><div class="two"><canvas class="bigmap" id="layout" width="540" height="510"></canvas><div><p>' +
    (mode === 17 ? signature[id].copy : descriptions[mode]) +
    "</p><p>" +
    km.toFixed(2) +
    " km　 ·　 " +
    path.length +
    " gates　 ·　 " +
    ([2, 10, 12, 18].includes(mode) ? 3 : mode === 8 ? 1 : 0) +
    " rivals</p><p>" +
    ["Relaxed", "Sport", "Expert"][options.difficulty] +
    "　 ·　 " +
    (mode ? 250 + Math.round(km * 90) + " CR" : "Exploration") +
    "</p><small>Vehicle　 /　 " +
    (map[8] < 6 ? "Handling recommended" : "Speed recommended") +
    '</small><p><select id="entry">' +
    save.own
      .map(
        (i) =>
          '<option value="' +
          i +
          '" ' +
          (save.car === i ? "selected" : "") +
          ">" +
          cars[i][0] +
          " · " +
          performanceData(i)[0] +
          " km/h</option>",
      )
      .join("") +
    "</select></p>" +
    (mode === 1
      ? '<select id="target">' +
        pois
          .slice(1)
          .map(
            (n, i) =>
              '<option value="' +
              (i + 1) +
              '" ' +
              (target === i + 1 ? "selected" : "") +
              ">" +
              n +
              "</option>",
          )
          .join("") +
        "</select> "
      : "") +
    btn("Start drive", "start", mode, "go") +
    "</div></div>"
  );
}
const descriptions = [
  "Explore freely. Find gold rings, workshops and viewpoints.",
  "Deliver the package before time runs out.",
  "Beat three rivals around the inner loop.",
  "Finish without taking damage.",
  "Slide 80 m before the finish.",
  "Reach 155 km/h before the first gate.",
  "Complete a full perimeter journey.",
  "Beat the checkpoint clock.",
  "Beat one rival to the first gate.",
  "Follow the western route and finish within the time limit.",
  "Outrun three opponents to the east district.",
  "Stay clear of traffic until the finish.",
  "Win two laps of the inner circuit.",
  "Clear the cross-country route before time expires.",
  "Reach the western gate and record your top speed.",
  "Complete the northern route before the clock expires.",
  "Clear five gates. Stay moving or the patrol will stop you after three seconds at close range.",
  "Local challenge",
  "Every 38 seconds the last driver is out. Be first at the finish.",
  "Accelerate to 36 km/h. Brake to a stop, then cross the first gate.",
];
function prefs() {
  return (
    '<h2>Driving & sound</h2><div class="grid">' +
    Object.keys(options)
      .map((k) =>
        btn(
          k +
            " · " +
            (k === "difficulty"
              ? ["Relaxed", "Sport", "Expert"][options[k]]
              : k === "camera"
                ? [
                    "Chase",
                    "Wide",
                    "Cockpit",
                    "Hood",
                    "Side",
                    "Close",
                    "Bumper",
                    "Cinematic","Dashboard",
                  ][options[k]]
                : ["assist", "manual", "click"].includes(k)
                  ? options[k]
                    ? "On"
                    : "Off"
                  : Math.round(options[k] * 100) + "%"),
          "opt",
          k,
        ),
      )
      .join("") +
    '</div><small>Remap a driving key　 /　 Q and E shift in manual</small><div class="row">' +
    ["KeyW", "KeyS", "KeyA", "KeyD", "Space", "ShiftLeft"]
      .map((k, j) =>
        btn(
          ["Gas", "Brake", "Left", "Right", "Drift", "Boost"][j] +
            " · " +
            (rebind === k ? "Press key" : save.binds[k] || k),
          "bind",
          k,
        ),
      )
      .join("") +
    "</div>"
  );
}
function handleExtra(a, n) {
  let v = Number(n),
    s = style(save.car);
  switch (a) {
    case "opt": {
      let list =
        n === "difficulty"
          ? [0, 1, 2]
          : n === "camera"
            ? [0, 1, 2, 3, 4, 5, 6, 7, 8]
            : ["assist", "manual", "click"].includes(n)
              ? [0, 1]
              : ["engine", "ambience", "master"].includes(n)
                ? [0, 0.25, 0.5, 0.75, 1]
                : n === "density"
                  ? [0, 0.5, 1]
                  : [0.5, 0.75, 1, 1.25, 1.5];
      options[n] = list[(list.indexOf(options[n]) + 1) % list.length];
      if (n === "camera") camera = options.camera;
      if(n==="density")maintainTraffic();
      applyMix();
      saveSettings();
      break;
    }
    case "bind":
      rebind = n;
      break;
    case "inspect":
      inspect = ["orbit", "orbit", "orbit", "wheel", "inside"][v];
      autoSpin = false;
      spin = [0.01, 1.571, 3.14, 1, 1][v];
      break;
    case "spin":
      inspect = "orbit";
      autoSpin = !autoSpin;
      break;
    case "zoom":
      inspect = "orbit";
      distanceCam = cl(distanceCam + 0.65 * v, 4.7, 10.5);
      break;
    case "style":
      s[n] =
        ((s[n] || 0) + 1) %
        (["aero", "compound","rims"].includes(n)
          ? 4
          : [
                "ride",
                "cabin",
                "caliper",
                "beams",
                "finish",
                "rims",
                "tint",
              ].includes(n)
            ? 3
            : 2);
      stock = false;
      keep();
      break;
    case "stock":
      stock = !stock;
      break;
    case "browse":
      preview = (preview + v + cars.length) % cars.length;
      break;
    case "purchase":
      if (!save.own.includes(v)) {
        if (save.coins < cars[v][2]) return true;
        save.coins -= cars[v][2];
        save.own.push(v);
      }
      save.car = v;
      badges(null);
      page = "garage";
      tab = "body";
      keep();
      break;
    case "tab":
      tab = n;
      stock = false;
      break;
    case "compassReset":easeAtlas(1,0,0,0);return true;
    case "scale":
      easeAtlas(cl((navMotion?.scale??mapScale)*v,.7,9),bearing,panX,panY);return true;
    case "rotate":
      easeAtlas(mapScale,(navMotion?.rotation??bearing)+PI/4,panX,panY);return true;
    case "center":
      easeAtlas(1,0,0,0);return true;
    case "layer":
      mapLayer = 1 - mapLayer;
      break;
    case "continue":
      resumeWorld = true;
      start(0);
      return true;
    case "endgarage":
      park();
      if (game?.mode === 17) weather = game.weatherBefore;
      game = null;
      spawn();
      page = "garage";
      break;
    default:
      return false;
  }
  drawUI();
  return true;
}

;

