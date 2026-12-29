// Region directory. Borrow only the network builder, restore the running scene before painting.
let survey = null;
const regionAdvice = [
  "Sedan",
  "Sport",
  "Rally",
  "Off-road",
  "Rally",
  "SUV",
  "Sport",
  "Muscle",
  "Compact",
  "Supercar",
  "Rally · Rain tyres",
];
const scenicRoutes={
  0:[["Palm Esplanade",0,2],["Festival Causeway",8,9]],
  4:[["Alpine meadow",0,1],["River ford",15,16]],
  10:[["Market road",0,1],["Hillside villas",14,19]]
};
function inspectRegion(i) {
  
  const previous = [
    id,
    map,
    points,
    edges,
    roads,
    solids,
    pois,
    traffic,
    trafficInitial,
    weather,
    time,
    seed,
  ];
  try {
    id = i;
    network();
    let paths = modes.map((_, k) => prep(k, 4).map((r) => edges.indexOf(r.e))),
      geometry = edges.map((e) =>
        e.ps
          .filter((p, i, l) => i % 3 === 0 || i === l.length - 1)
          .map((p) => [p.x, p.z]),
      );
    let env = save.conditions[i] || [time, weather],
      lengths = edges.map((e) => e.length);
    let coords = points.map((p) => [p.x, p.z]),
      bound = coords.reduce((b, p) => max(b, abs(p[0]), abs(p[1])), 0);
    survey = {
      i,
      paths,
      routes:points.map((a)=>points.map((b)=>route(a.i,b.i,save.scenic).map(r=>r.e.ordinal))),
      geometry,
      coords,
      bound,
      places: pois.slice(),
      lengths,
      regionKm: lengths.reduce((a, b) => a + b, 0) / 1000,
      when: env[0],
      sky: env[1],
      spawn: 0,
      goal: -1,
      zoom: 1,
      angle: 0,
      event: 0,
      from: 0,
    };
  } finally {
    [
      id,
      map,
      points,
      edges,
      roads,
      solids,
      pois,
      traffic,
      trafficInitial,
      weather,
      time,
      seed,
    ] = previous;
  }
}
function selectBox(name, label, items, pick, offset = 0) {
  return (
    "<label><small>" +
    label +
    '</small><select data-region="' +
    name +
    '">' +
    items
      .map(
        (v, i) =>
          '<option value="' +
          (i + offset) +
          '" ' +
          (i + offset === pick ? "selected" : "") +
          ">" +
          v +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function showAtlas(head) {
  
  if (!survey) inspectRegion(id);
  let s = survey,
    i = s.i,
    list = s.event?s.paths[s.event]:(s.routes[s.spawn][s.goal]||[]),
    m = maps[i],
    modeNames = modes.slice();
  modeNames[17] = signature[i].name;
  let km = list.reduce((n, e) => n + s.lengths[e], 0) / 1000;
  let cards = maps
    .map(
      (m, j) =>
        '<button data-a="survey" data-n="' +
        j +
        '" class="' +
        (j === i ? "picked" : "") +
        '"><img alt="" src="' +
        trackStills[j] +
        '"><strong><small>' +
        seq(destinationKeys.indexOf(j)+1) + "　/　"+m[1]+"</small>" + m[0] +
        "</strong></button>",
    )
    .join("");
  ui.innerHTML =
    head +
    '<div class="tourBoard"><div class="vista"><em>DESTINATION　 /　 ' +
    seq(destinationKeys.indexOf(i)+1)+"　 "+m[1] +
    "</em><h1>" +
    m[0] +
    "</h1><p>"+destinationCopy[i]+"</p><p>" +
    s.regionKm.toFixed(1) +
    " km of roads　 /　 " +
    s.places.length +
    " destinations　 /　 " +
    [
      "Hard",
      "Easy",
      "Expert",
      "Moderate",
      "Moderate",
      "Expert",
      "Easy",
      "Hard",
      "Hard",
      "Expert",
      "Hard",
    ][i] +
    "</p><small>Suggested class　" +
    regionAdvice[i] +
    '</small><div class="tripOptions">' +
    selectBox("event", "Drive", modeNames, s.event) +
    selectBox("sky", "Weather", weatherNames, s.sky) +
    selectBox("when", "Light", times, s.when) +
    (s.event
      ? "<p>" + km.toFixed(2) + " km　 /　 " + list.length + " gates</p>"
      : selectBox("spawn", "Start", s.places, s.spawn) +
        selectBox("goal", "GPS", ["No waypoint", ...s.places], s.goal, -1)) +
    "</div>" +
    (s.event?"":'<div class="quickRoute">'+scenicRoutes[i].map(([name,a,b],n)=>btn(name,"scenicPair",n,s.spawn===a&&s.goal===b?"on":"")).join("")+"</div>")+
    btn(
      s.event ? "Prepare event　→" : "Enter map　→",
      "depart",
      "",
      "go",
    ) +
    '</div><div class="mapPod"><canvas id="surveyRoads" width="660" height="570"></canvas><div>' +
    btn("−", "mapScale", 0.8) +
    btn("＋", "mapScale", 1.25) +
    btn("Rotate", "rotateMap") +
    btn("Fit", "fitMap") +
    '</div></div></div><div class="worldRail">' +
    cards +
    "</div>";
  $("shade").style.display = "none";
  ui.style.backgroundImage =
    'linear-gradient(90deg,rgba(5,10,18,.97),rgba(6,14,24,.6) 40%,rgba(0,0,0,.12) 80%),linear-gradient(0deg,#080f19,transparent 48%),url("' +
    trackStills[i] +
    '")';
  const bar = ui.querySelector(".worldRail"),
    pick = bar.querySelector(".picked");
  bar.scrollLeft = pick.offsetLeft - bar.clientWidth / 2 + pick.clientWidth / 2;
  paintSurvey();
}
function paintSurvey() {
  let el = $("surveyRoads");
  if (!el) return;
  let c = el.getContext("2d"),
    s = survey,
    scale = (s.zoom * 232) / s.bound;
  c.clearRect(0, 0, 660, 570);
  c.save();
  c.translate(330, 285);
  c.rotate(s.angle);
  let paths = s.event?s.paths[s.event]:(s.routes[s.spawn][s.goal]||[]);
  for (let pass of [0, 1])
    s.geometry.forEach((l, i) => {
      if (+paths.includes(i) !== pass) return;
      c.strokeStyle = pass ? "#ffc974" : "#bcd6df";
      c.lineWidth = pass ? 7 : 3;
      c.beginPath();
      for (let [x, z] of l) c.lineTo(x * scale, z * scale);
      c.stroke();
    });
  s.pick = [];
  s.coords.forEach(([x, z], j) => {
    let highlighted =
      j === (s.event ? 0 : s.spawn) || (!s.event && j === s.goal);
    c.save();
    c.translate(x * scale, z * scale);
    c.rotate(-s.angle);
    let pos = c.getTransform();
    s.pick.push([pos.e, pos.f]);
    c.fillStyle = highlighted ? "#deff52" : "#eef7fa";
    c.beginPath();
    c.arc(0, 0, highlighted ? 17 : 12, 0, PI * 2);
    c.fill();
    c.font = "bold 16px Arial";
    c.textAlign = "center";
    c.fillStyle = "#132330";
    c.fillText(j + 1, 0, 6);
    if (highlighted) {
      c.font = "bold 19px Arial";
      c.fillStyle = "#e4ff73";
      c.shadowColor = "#071019";
      c.shadowBlur = 5;
      c.fillText(s.places[j], 0, -22);
    }
    c.restore();
  });
  c.restore();
}
async function depart() {
  if (switching) return;
  let s = survey;
  save.conditions[s.i] = [s.when, s.sky];
  keep();
  if (s.i !== id && (await travel(s.i)) === false) return;
  time = s.when;
  weather = s.sky;
  updateWeather(0, true);
  saveSettings();
  mode = s.event;
  target = 4;
  if (mode) {
    page = "prep";
    drawUI();
    return;
  }
  resumeWorld = false;
  start(0);
  const initialLeg=s.routes[s.spawn]?.[s.goal]?.[0];
  let e = edges[initialLeg]||points[s.spawn].links[0],
    q = pathPosition(
      { e, dir: e.a === s.spawn ? 1 : -1 },
      s.spawn === 0 ? 38 : 22,
      1.96*laneHand(),
    );
  Object.assign(player, q);
  traffic = traffic.filter((a) => dist(a, player) > 32);
  chassis(player);
  resetPose();
  if (s.goal >= 0 && s.goal !== s.spawn) act("route", s.goal);
  else drawUI();
}
ui.addEventListener("change", (e) => {
  let key = e.target.dataset.region;
  if (!key) return;
  survey[key] = Number(e.target.value);
  showAtlas(ribbon());
});
ui.addEventListener("click", (e) => {
  if (e.target.id !== "surveyRoads" || survey.event) return;
  let el = e.target,
    b = el.getBoundingClientRect(),
    x = ((e.clientX - b.left) * el.width) / b.width,
    y = ((e.clientY - b.top) * el.height) / b.height;
  let j = survey.pick.findIndex(([a, z]) => hypot(x - a, y - z) < 26);
  if (j < 0) return;
  survey.goal = j === survey.goal ? -1 : j;
  showAtlas(ribbon());
});

const medalColors = [
  "#ffcd34",
  "#80ded5",
  "#ef6256",
  "#53b3ff",
  "#df8aff",
  "#f3f5fa",
];
function crest() {
  return (
    '<span class="badgeIcon" style="background:' +
    medalColors[save.mark] +
    '">' +
    save.driver.substring(0, 2).toUpperCase() +
    "</span>"
  );
}
function xpTrack() {
  return (
    '<div class="xpTrack"><div style="width:' + xpProgress() + '%"></div></div>'
  );
}
function ribbon() {
  let nav = [
    ["home", "Drive"],
    ["worlds", "World map"],
    ["events", "Events"],
    ["tour", "Career"],
    ["garage", "Garage"],
    ["showroom", "Dealership"],
    ["settings", "Settings"],
  ];
  return (
    '<header class="ribbon"><div class="wordmark"><i></i>APEX<span>GT</span></div><div class="row">' +
    nav.map(([k, v]) => btn(v, "page", k, page === k ? "on" : "")).join("") +
    "</div>" +
    btn(
      crest() +
        "<span>" +
        save.driver +
        "　LV " +
        level() +
        xpTrack() +
        "</span><b>" +
        money(save.coins) +
        " <i>CR</i></b>",
      "page",
      "profile",
      "account",
    ) +
    iconKey("full","Toggle fullscreen",'data-a="fullscreen"',"expandView") +
    "</header>"
  );
}
function home(){return paddockHome()}
function showcaseRail(i) {
  let data = performanceData(i),
    vals = [
      ...data,
      capacity(i),
      Math.round((1 + spec(i)[3] * 0.06) * cars[i][5] * 89),
    ];
  return (
    '<div class="fleetRail"><div class="specRail">' +
    ["Speed cap", "Est. launch", "Grip", "Braking", "Nitro", "Handling"]
      .map(
        (s, j) =>
          "<div><small>" +
          s +
          "</small><b>" +
          vals[j] +
          '</b><div><span style="width:' +
          cl(Number(vals[j]) / [440, 18, 165, 19, 165, 150][j]) * 100 +
          '%"></span></div></div>',
      )
      .join("") +
    '</div><div class="carousel">' +
    [0,3,...cars.map((v,j)=>j).filter(j=>j!==0&&j!==3)]
      .map(j => {
        const v=cars[j];
        return btn(
          '<div class="modelLabel">' +
            v[0] +
            "<span>" +
            (save.own.includes(j) ? "✓" : v[2] + " CR") +
            '</span></div><canvas data-preview="' +
            j +
            '" width="240" height="96"></canvas>',
          "model",
          j,
          i === j ? "current" : "",
        );
      })
      .join("") +
    "</div></div>"
  );
}
function pauseDeck(g, p) {
  let n = getGuide(),
    left = n.goal
      ? units(n.meters) + " to " + pois[g.path.at(-1).to]
      : save.seen[id].length + " of " + points.length + " discovered";
  return (
    '<div class="pauseDeck"><div class="menuStack"><em>' +
    map[0] +
    "　/　" +
    eventText(g.mode) +
    "</em><h1>Paused</h1>" +
    btn("Resume <span>ESC</span>", "page", "drive", "go") +
    fullButton() +
    btn("Restart " + (g.mode ? "event" : "drive"), "retry") +
    btn("Change vehicle", "page", "swap") +btn("Change map","destinations") +
    btn("World map <span>M</span>", "page", "gps") +
    btn("Photo mode", "page", "photo") +
    replayButton() +
    btn("Recover car <span>R</span>", "recover") +
    btn("Controls", "page", "controls") +
    btn("Settings", "page", "settings") +
    btn("Return to garage", "endgarage") +
    btn("Main menu", "quit") +
    "</div>" +
    '<div class="pauseRight"><em>Session　 /　 ' +
    fmt(g.t) +
    "</em><h2>" +
    cars[save.car][0] +
    "</h2><small>" +
    Math.round(100 - p.damage) +
    "% body　 /　 " +
    Math.round(p.fuel) +
    "% fuel　 /　 "+Math.round(p.engine)+"% engine　 /　 "+Math.round(p.tire)+"% tyres　 /　 "+Math.round(p.suspension)+"% suspension　 /　 "+Math.round(100*(p.hydraulic??1))+"% brakes　 /　 "+Math.round(p.temperature??78)+'°C</small><canvas width="680" height="380" id="pauseGPS"></canvas><div class="row"><b>' +
    n.road +
    "</b><span>" +
    left +
    "</span></div></div></div>"
  );
}
function cards() {
  return (
    '<div class="chooser"><em>Claim one bonus</em><div>' +
    [
      ["Credits", "+200 CR"],
      ["Driver XP", "+300 XP"],
      ["Next drive", "Full nitro"],
    ]
      .map(([s, v], i) =>
        btn("<small>" + s + "</small><b>" + v + "</b>", "claim", i),
      )
      .join("") +
    "</div></div>"
  );
}
function finishDeck(g, p) {
  let wreck = p.damage >= 100 || p.engine <= 0,
    timeOut = g.over === "Time expired",
    type = g.won
      ? "gold"
      : wreck
        ? "wreck"
        : timeOut
          ? "timed"
          : g.classified
            ? "podium"
            : "failed";
  let title = g.won
    ? g.rivals.length
      ? "Race won"
      : "Challenge complete"
    : wreck
      ? "Vehicle destroyed"
      : timeOut
        ? "Time expired"
        : g.classified
          ? "Race finished"
          : "Mission failed";
  let summary = g.won
    ? g.record
      ? "Personal best"
      : "Finish confirmed"
    : wreck
      ? "Engine offline　 /　 Recovery required"
      : timeOut
        ? "Checkpoint " + g.ix + " of " + g.path.length + " reached"
        : g.over;
  let stats = [
    ["Time", fmt(g.t)],
    ["Distance", (g.trip / 1000).toFixed(2) + " km"],
    ["Top speed", shownSpeed(g.peak)+" "+speedUnit()],
    ["Drift", Math.floor(g.drift) + " m"],
    ["Damage", Math.round(p.damage) + "%"],
    ["Impacts", g.hits || 0],
  ];
  if (g.splits?.length) stats.push(["Fastest lap", fmt(min(...g.splits))]);
  return (
    '<div class="finishDeck ' +
    type +
    '"><div class="finishCopy"><em>' +
    map[0] +
    "　/　" +
    eventText(g.mode) +
    "</em><h1>" +
    title +
    '</h1>' + (wreck?'<p class="cause">'+g.over+(p.lastCrash?' · '+p.lastCrash.kind+' · '+p.lastCrash.energy+' kJ':'')+'</p>':'')+'<div class="keyline">' +
    (g.finalPlace
      ? "P" + g.finalPlace + " / " + (g.rivals.length + 1) + "　"
      : "") +
    summary +
    '</div><div class="rowsOfStats">' +
    stats
      .map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>")
      .join("") +
    "</div>" +
    '<div class="earnings"><b>+' +
    money(g.earned) +
    " CR</b><b>+" +
    g.xpEarned +
    " XP</b><small>LV " +
    level() +
    "</small></div>" +
    xpTrack() +
    raceReport(g, p) +
    '<p class="reasons">' +
    (g.recap.join("　·　 ") || "") +
    "</p>" +
    (g.won && save.pending
      ? cards()
      : g.card === 2
        ? "<p>Full nitro reserved for your next drive.</p>"
        : "") +
    '<div class="outActs">' +
    btn("Retry", "retry", "", "" + (g.won ? "" : "go")) +
    btn("Continue", "resultContinue", "", g.won ? "go" : "") +
    replayButton() +
    (wreck ? btn("Repair & free roam", "rebuild") : "") +
    (g.won && g.mode === 17 && save.series.length < 3
      ? btn("Next stage", "stage", tourOrder[save.series.length])
      : "") +
    btn("Garage", "endgarage") +btn("Change map","destinations")+
    btn("Main menu", "quit") +
    "</div></div>" +
    '<div class="stamp">' +
    (g.finalPlace
      ? "P" + g.finalPlace
      : g.won
        ? "✓"
        : timeOut
          ? "00"
          : wreck
            ? "×"
            : "DNF") +
    "</div></div>"
  );
}
function career() {
  return (
    "<em>Career　 /　 " +
    save.series.length +
    ' of 3</em><h2>Summit tour</h2><p>Win each local challenge in order to open the next stage and receive 500 CR and 220 XP. Stage 1 awards the Terra RS and stage 2 awards the Astra HX. The Maharashtra finale awards the Sahyadri S and an extra 1,500 CR.</p><div class="stages">' +
    tourOrder
      .map((j, k) => {
        let unlocked = k <= save.series.length,
          done = save.series.includes(j);
        return btn(
          "<em>" +
            seq(k + 1) +
            "</em><b>" +
            maps[j][0] +
            "</b><span>" +
            signature[j].name +
            "</span><small>" +
            (done ? "✓ Replay" : unlocked ? "Enter　↗" : "Locked") +
            "</small>",
          "stage",
          j,
          k === save.series.length ? "on" : "",
          !unlocked,
        );
      })
      .join("") +
    "</div>"
  );
}
function profilePanel() {
  let records = Object.entries(save.bestTimes)
    .map(([k, v]) => {
      let [a,b]=k.split("-").map(Number);if(!maps[a])return "";
      return (
        '<div class="line"><span>' +
        maps[a][0] +
        "　/　" +
        (b === 17 ? signature[a].name : modes[b]) +
        "</span><b>" +
        fmt(v) +
        "</b></div>" +
        (save.laps[a + "-" + b]
          ? "<small>Best lap　" + fmt(save.laps[a + "-" + b]) + "</small>"
          : "")
      );
    })
    .join("");
  return (
    "<em>Driver profile　/　" +
    (storeOK ? "Local save" : "Session only") +
    '</em><div class="row"><div class="row">' +
    btn(crest(), "mark") +
    '<input id="driverName" maxlength="18" value="' +
    save.driver +
    '" aria-label="Driver name">' +
    btn("Save name", "rename") +
    "</div><b>" +
    money(save.coins) +
    " CR</b></div><h2>Level " +
    level() +
    "　/　" +
    save.xp +
    " XP</h2>" +
    xpTrack() +
    "<p>" +
    save.wins +
    " wins　·　" +
    save.stats.losses +
    " losses　·　" +
    save.stats.km.toFixed(1) +
    " km driven　·　" +
    Math.round(save.stats.peak) +
    " km/h peak　·　" +
    save.stats.crashes +
    " impacts　·　" +
    Object.values(save.tokens).flat().length +
    " route tokens</p>" +
    (save.pending ? cards() : "") +
    '<div class="row">' +
    btn(
      save.login === today() ? "Check-in claimed" : "Claim daily 100 CR",
      "login",
      "",
      "go",
      save.login === today(),
    ) +
    btn("Summit tour　" + save.series.length + " / 3", "page", "tour") +
    "</div><p>First daily win　 /　 " +
    (save.day === today() ? "Claimed" : "150 CR & 65 XP") +
    '　·　 Each new level earns 250 CR.</p><h2>Achievements</h2><div class="awards">' +
    achievements
      .map(
        ([title, detail, fn, pay], i) =>
          '<div class="' +
          (save.badges.includes(i) ? "unlocked" : "") +
          '"><b>' +
          title +
          "</b><span>" +
          detail +
          "</span><small>" +
          (save.badges.includes(i) ? "✓ Earned" : pay + " CR + 75 XP") +
          "</small></div>",
      )
      .join("") +
    "</div><h2>Personal bests</h2>" +
    (records || "<p>Complete a timed event to set a record.</p>") +
    boards() +
    '<h2>Save data</h2><div class="row">' +
    btn("Export save", "backup") +
    '<label class="fileLabel">Import save<input hidden id="restore" type="file" accept=".json,application/json"></label></div><p id="restoreStatus">Progress is stored in this browser. Export a copy before moving the file.</p>'
  );
}
function controlsPanel() {
  return (
    glyph("keys")+'<em>Driving guide</em><h2>Controls</h2><div class="stages">' +
    [
      "Throttle",
      "Brake / Reverse",
      "Steer left",
      "Steer right",
      "Handbrake",
      "Nitro",
    ]
      .map((name, i) => {
        let k = ["KeyW", "KeyS", "KeyA", "KeyD", "Space", "ShiftLeft"][i];
        return btn(
          "<b>" +
            name +
            "</b><span>" +
            (rebind === k ? "Press key" : save.binds[k] || k) +
            "</span><small>Rebind</small>",
          "bind",
          k,
        );
      })
      .join("") +
    "</div><p>C　Change camera　 /　 L　Headlights　 /　 M　Route map　 /　 N　Nearby map<br>R　Return to road　 /　 Esc　Pause or resume　 /　 E　Service at a stop<br>Q and E　Shift down and up in manual mode</p><p>"+glyph("wheel")+" Hold the wide pedal to reverse. Tap the dial to hold throttle. Drag across the road to look around.</p><p>"+glyph("gamepad")+" Left stick steers. Right stick orbits. Use the triggers to drive, A to slide, B for nitro and the D-pad for lights, indicators and horn.</p>" +
    keyDesk() +
    btn("Reset driving keys", "resetKeys")
  );
}
function displayPanel() {
  let toggles = [
    ["line", "Racing line"],
    ["mirror", "Rear mirror"],
    ["autoSky", "Changing weather in free roam"],
  ];
  return (
    '<h2>Display & driving aids</h2><div class="optionRow">' +
    fullButton() +
    btn(
      "Render scale　" + Math.round(save.scale * 100) + "%",
      "cycle",
      "scale",
    ) +
    btn(
      "Follow speed　" + Math.round(save.follow * 100) + "%",
      "cycle",
      "follow",
    ) +
    btn(
      "Map　" + ["Heading up", "North up", "Hidden"][save.mapMode],
      "cycle",
      "mapMode",
    ) +
    toggles
      .map(([k, n]) => btn(n + "　" + (save[k] ? "On" : "Off"), "toggle", k))
      .join("") +
    "</div><p>Rear mirror appears on wide screens. Resolution scales the 3D view independently of the HUD.</p>"
  );
}
function swapPanel() {
  return (
    "<em>Session　 /　 " +
    map[0] +
    "</em><h2>Change vehicle</h2><p>" +
    (game.mode
      ? "Choosing a different vehicle restarts this event."
      : "Changing cars keeps your position and current route.") +
    '</p><div class="grid">' +
    save.own
      .map((i) =>
        btn(
          "<em>" +
            cars[i][1] +
            "</em><b>" +
            cars[i][0] +
            "</b>" +
            performanceData(i)[0] +
            " km/h",
          "swapCar",
          i,
          i === save.car ? "on" : "",
          i === save.car,
        ),
      )
      .join("") +
    "</div>" +
    btn("Leave session for showroom", "dealer")
  );
}
function shortcuts(a, n) {
  let i = Number(n);
  switch (a) {
    case "mark":
      save.mark = (save.mark + 1) % medalColors.length;
      break;
    case "rename":
      save.driver = goodName($("driverName").value);
      break;
    case "backup":
      backup();
      return true;
    case "stage":
      if (tourOrder.indexOf(i) <= save.series.length) travel(i, true);
      return true;
    case "cycle": {
      let seqs = {
          scale: [0.65, 0.85, 1, 1.15],
          follow: [0.7, 1, 1.35],
          mapMode: [0, 1, 2],
        },
        l = seqs[n];
      save[n] = l[(l.indexOf(save[n]) + 1) % l.length];
      if(n==="scale"){save.pro.presetName=6;size()}
      break;
    }
    case "fullscreen":
      screenMode();
      return true;
    case "fullHelp":
      fullHelp();
      return true;
    case "adaptive":
      save.adapt = !save.adapt;
      resetBudget();
      size();
      break;
    case "touchChoice":
      save[n] = (save[n] + 1) % 3;
      break;
    case "toggle":
      save[n] = !save[n];
      break;
    case "model":
      if (game && !save.own.includes(i)) {
        park();
        game = null;
        spawn();
      }
      if (page === "showroom" || !save.own.includes(i)) {
        page = "showroom";
        preview = i;
      } else save.car = i;
      inspect = "orbit";
      stock = false;
      break;
    case "claim":
      claim(i);
      break;
    case "login":
      if (save.login !== today()) {
        save.login = today();
        grant(null, 100, 0);
        fxTone(550, 1270, 0.24);
      }
      break;
    case "resetKeys":
      save.binds = {};
      save.bindings = {};
      rewire = "";
      rebind = "";
      break;
    case "dealer":
      park();
      if (game.mode === 17) weather = game.weatherBefore;
      game = null;
      spawn();
      page = "showroom";
      preview = save.car;
      break;
    case "swapCar":
      if (save.own.includes(i)) {
        save.car = i;
        keep();
        if (game.mode) {
          weather = game.weatherBefore;
          start(game.mode, game.target);
          return true;
        }
        chassis(player);
        player.n = min(player.n, capacity(i));
        page = "drive";
      }
      break;
    case "resultContinue":
      if (game.mode === 17) weather = game.weatherBefore;
      game = null;
      spawn();
      page = "events";
      break;
    default:
      return false;
  }
  keep();
  drawUI();
  return true;
}

function drawUI() {
  if(page!=="drive"&&ui.dataset.screen==="drive"){dropInput();flushSave();clearCounters()}
  const previousScreen=ui.dataset.screen;
  ui.classList.toggle("arrive",previousScreen!==page);
  let scrolled =
    ui.dataset.screen === page
      ? ui.querySelector(".panel,aside")?.scrollTop
      : 0;
  if (scrolled && ["settings", "garage", "showroom", "controls"].includes(page))
    requestAnimationFrame(() => {
      let panel = ui.querySelector(".panel,aside");
      if (panel) panel.scrollTop = scrolled;
    });
  if (page !== "worlds") ui.style.backgroundImage = "";
  if(page!=="garage")displayPanels.doors=displayPanels.hood=false;
  if (page === "drive" && ui.dataset.screen !== "drive") {
    resetPacing();
    accumulator = 0;
    deadline = 0;
    resetPose();
  }
  lastStill = 0;
  applyVisualOptions();
  ui.classList.remove("trayOpen"); lookAround.active=false;lookAround.id=null;
  clearTouches();
  localLook = false;
  ui.dataset.input = touchOn() ? "touch" : "keyboard";
  if (page !== "drive" && soundRunning) audioGate(false);
  let g = game,
    p = player,
    c = cars[save.car],
    u = parts(),
    html = "",
    head = ribbon();
  ui.dataset.screen = page;
  ui.scrollTop = 0;
  $("shade").style.display = g ? "none" : "block";
  if (page === "pause") {
    ui.innerHTML = pauseDeck(g, p);
    drawNavigator($("pauseGPS"), 1);
    return;
  }
  if (page === "end") {
    ui.innerHTML = finishDeck(g, p);
    return;
  }
  if (page === "swap") html = swapPanel();
  if (page === "controls") html = controlsPanel();
  if (page === "tour") html = career();
  if (page === "profile") html = profilePanel();
  if (page === "garage" || page === "showroom") {
    $("shade").style.display = "none";
    uiStudio(g ? "" : head);
    return;
  }
  if (page !== "drive" && soundRunning) audioGate(false);
  if (page === "drive") {
    drivingScreen();
    return;
  }
  if (page === "gps" || page === "expanded") {
    largeNav();
    return;
  }
  if (page === "photo" || page === "replay") {
    mediaTools();
    return;
  }
  if (page === "home") html = home();
  if (page === "worlds") {
    showAtlas(head);
    return;
  }
  if (page === "events")
    html =
      touringCard() +
      '<div class="grid">' +
      modes
        .map((n, i) =>
          i === 17
            ? ""
            : btn("<b>" + n + "</b>" + descriptions[i], "choose", i),
        )
        .join("") +
      "</div>";
  if (page === "prep") html = eventCard();
  if (page === "settings")
    html =
      '<h2>Settings</h2><div class="row">' +
      btn("Weather · " + weatherNames[weather], "weather") +
      btn("Time · " + times[time], "time") +
      btn(muted ? "Sound off" : "Sound on", "mute") +
      "</div><p>W / ↑ accelerate · S / ↓ brake and reverse · A / D steer · Space handbrake · Shift boost · C camera · R recover · M full map · N nearby map · L lights · Esc pause · E service</p><p>Discover a point in free roam to unlock fast travel. Stop near a fuel station or workshop to service your car.</p>";
  if (page === "settings")
    html +=
      "<h2>Graphics　 /　 " +
      profiles[save.pro.presetName] +
      '</h2><div class="optionRow">' +
      [5,7,0,1,2,3,4,6]
        .map(i=>btn(profiles[i],"preset",i,i===save.pro.presetName?"on":""),
        )
        .join("") +
      "</div>";
  if (page === "settings")
    html +=
      '<div class="grid">' +
      '' +
      Object.keys(gfx)
        .map((k, i) =>
          btn(
            [
              "Textures",
              "AA / render scale",
              "Scenery & terrain",
              "Shadows",
              "Draw distance",
              "Vehicle & water reflections",
              "Ambient occlusion",
              "Post-processing",
            ][i] +
              " · " +
              ["Low", "Medium", "High", "Ultra"][gfx[k]],
            "graphics",
            k,
          ),
        )
        .join("") +
      "</div>";
  if (page === "settings")
    html += controlDesk() + displayPanel() + touchOptions() + prefs() + mixer();
  ui.innerHTML =
    (g ? "" : head) +
    (page === "home"
      ? html
      : (g ? '<div class="cover">' : "") +
        '<section class="panel">' +
        html +
        (g
          ? '<div class="bottomActions">' +
            btn("Back to pause", "page", "pause") +
            btn("Resume drive", "page", "drive", "go") +
            "</div>"
          : "") +
        "</section>" +
        (g ? "</div>" : ""));
  if ($("trackName"))
    $("trackName").textContent = localSong?.title || "None selected";
  if ($("layout")) {
    mapScale = 1;
    panX = panY = bearing = 0;
    plot($("layout"));
  }
}
function service() {
  return [0, 1, 3, 5, 6, 8].find(
    (i) => dist(player, points[i]) < 24 && abs(player.v) < 2,
  );
}
function drivingScreen() {
  dashState.navAt=dashState.lastAt=dashState.windAt=-1000;dashState.ready=false;dashState.lastLap=-1;
  guide = null;
  smoothSpeed = abs(player.v) * 3.6;
  ui.innerHTML =
    '<canvas hidden width="960" height="540" id="windGlass"></canvas>' +
    (save.pro.stats ? '<small id="performance"></small>' : "") +
    `${save.mirror && !touchOn() ? '<div id="rearGlass"></div>' : ""}<div id="dash" hidden><span id="dial"></span><div id="wheel"><div>APEX</div></div></div>
<div class="gpsPod" ${save.mapMode === 2 ? "hidden" : ""}><div class="maneuver" id="maneuver"><b id="arrow"></b><div><strong id="turn"></strong><div id="next"></div></div></div>
<button aria-label="Open nearby map" data-a="page" data-n="expanded" class="miniShell"><canvas width="434" height="340" id="mini"></canvas><span id="compass"></span><span id="roadName"></span></button>
<div class="navStrip"><span id="eta"></span><div>${btn("−", "miniZoom", 0.8)}${btn("+", "miniZoom", 1.22)}${btn("GPS", "page", "gps")}</div></div></div>
<div class="raceLine"><em id="eventTitle"></em><strong id="objective"></strong><div id="timer"></div><div class="progressline"><div id="eventFill"></div></div></div>
${cockpitTools()}
<div id="toast"></div><div id="count"></div>
<div class="speedPod"><canvas id="tach" width="560" height="374"></canvas><div id="speedLimit"></div><div class="readout"><span id="gearNum"></span><b id="speed"></b><small id="speedUnitLabel">KM/H</small></div><div id="rpmText"></div><div id="signals"></div><div id="nitroLine"><span id="nitroFill"></span></div></div>
<div class="telemetry"><div id="surface"></div><div id="status"></div><div id="fuelRail"><i></i></div><div id="service"></div></div>
<div id="controlSlot">${inputs()}</div>`;
  hud();
}
const dashState={navAt:-1,windAt:-1,ready:false,rpm:0,lastAt:0,lastLap:-1};
function textGauge(id,value,pulse=false){
  const o=$(id);if(!o)return;
  const text=String(value??"");
  if(o.textContent===text)return;
  o.textContent=text;
  if(pulse&&text&&o.animate&&!deviceBudget.reduced.matches){
    o.getAnimations().forEach(anim=>anim.cancel());
    o.animate([{opacity:.27,translate:"0 5px",scale:"1.065"},{opacity:1,translate:"0 0",scale:"1"}],
      {duration:id==="count"?330:206,easing:"cubic-bezier(.15,.76,.24,1)"});
  }
}
function tachometer(p){
  const dial=$("tach"),x=dial.getContext("2d"),maxRPM=p.spec?.rpm||8000;
  const start=PI*.947,span=PI*1.106,reading=cl(dashState.rpm/maxRPM);
  if(!dial.base||dial.maxRPM!==maxRPM){
    const cache=document.createElement("canvas");cache.width=560;cache.height=374;
    const c=cache.getContext("2d");c.translate(280,286);
    const ticks=[];
    for(let i=0;i<80;i++){
      let a=start+span*i/80;let line=new Path2D();line.arc(0,0,225,a,a+span*.83/80);
      c.strokeStyle=i>=72?"#943d32":"#67727c";c.lineWidth=i%10?13:21;c.stroke(line);ticks.push(line);
    }
    c.font="bold 22px Arial";c.textBaseline="middle";c.textAlign="center";
    for(let i=0;i<=8;i++){
      const a=start+i*span/8;c.fillStyle=i>=7?"#ff865d":"#e0e6e9";
      c.fillText(Math.round(i*maxRPM/800)/10,192*cos(a),192*sin(a));
    }
    dial.ticks=ticks;dial.base=cache;dial.maxRPM=maxRPM;
  }
  const code=Math.round(reading*340)+(p.boost?500:0);
  if(dial.prev===code)return;
  dial.prev=code;x.clearRect(0,0,560,374);x.drawImage(dial.base,0,0);
  x.save();x.translate(280,286);
  for(let i=0;i<80*reading;i++){
    x.lineWidth=i%10?13:21;
    x.strokeStyle=i>=72?"#fb6441":p.boost?"#61e5ec":"#f6fbff";x.stroke(dial.ticks[i]);
  }
  x.rotate(start+span*reading);x.fillStyle="#ffae52";
  x.beginPath();x.moveTo(169,0);x.lineTo(246,5);x.lineTo(246,-5);x.fill();x.restore();
  $("gearNum").classList.toggle("shiftHint",reading>.89);
}
function headlights() {
  return (
    lightOverride === 1 || (lightOverride===0 && player?.inBore) ||
    (lightOverride === 0 &&
      ([2, 3, 4].includes(time) ||
        weather >= 2 ||
        (time === 0 && sin(((clock / 180 + 0.24) % 1) * 2 * PI) < 0.22)))
  );
}
function hud() {
  let now=performance.now(),step=cl((now-dashState.lastAt)/1000,.001,.115);
  const refresh=now-dashState.navAt>(mobileGPU?88:62)||!guide||guide.goal!==game.path[game.ix];
  dashState.lastAt=now;
  if(refresh)dashState.navAt=now;
  dashState.rpm=dashState.ready?approach(dashState.rpm,player.rpm,28,step):player.rpm;
  dashState.ready=true;
  const lap=game.splits?.length||0;
  if(lap>0&&lap!==dashState.lastLap&&dashState.lastLap>=0)tell("Lap "+lap+"  /  "+fmt(game.splits[lap-1]));
  dashState.lastLap=lap;
  let p = player,
    g = game,
    n=refresh?getGuide():guide,
    s = service(),
    v = hypot(p.vx, p.vz) * 3.6;
  smoothSpeed=approach(smoothSpeed,v,32,step);
  if (abs(v - smoothSpeed) < 1) smoothSpeed = v;
  textGauge("speed",shownSpeed(smoothSpeed));textGauge("speedUnitLabel",speedUnit());
  textGauge("gearNum",p.gear<0?"R":p.gear,true);
  textGauge("rpmText",(options.manual?"MT":"AT")+"　"+Math.round(p.rpm)+" RPM");
  if(!save.pro.hideHud)tachometer(p);
  if(now-dashState.windAt>31){rainGlass();dashState.windAt=now}
  if(!refresh)return;
  $("speedLimit").hidden = !n.limit;
  textGauge("speedLimit",shownSpeed(n.limit));
  $("speedLimit").className = n.limit && v > n.limit + 2 ? "over" : "";
  textGauge("signals", [
    p.hand ? "P BRAKE" : "",
    p.absOn ? "ABS" : "",
    p.tcOn ? "TCS" : "",
    p.stable ? "ESC" : "",
    headlights() ? "LIGHTS" : "",
    signalMode !== 0 && sin(performance.now() * 0.01) > 0
      ? signalMode > 0
        ? "▶"
        : "◀"
      : "",
    p.boost ? "BOOST" : "",
  ]
    .filter(Boolean)
    .join("　"));
  $("nitroFill").style.transform="scaleX("+cl(p.n/capacity(save.car))+")";
  textGauge("eventTitle",
    eventText(g.mode) +
    (g.rivals.length ? "　P" + rank(g) + " / " + (g.rivals.length + 1) : ""),true);
  let mission = signature[id],
    counter =
      g.mode === 18
        ? g.rivals.every((r) => r.out)
          ? "Finish the race"
          : "Cut in " + Math.ceil(max(0, g.knockAt - g.t)) + " s"
        : g.mode === 19
          ? ["Reach 36 km/h", "Brake to a stop", "Cross the first gate"][
              g.lesson
            ]
          : g.mode === 4 || (g.mode === 17 && mission.drift)
            ? Math.round(g.drift) +
              " / " +
              (g.mode === 4 ? 80 : mission.drift) +
              " m slide"
            : g.mode === 5 || (g.mode === 17 && mission.speed)
              ? shownSpeed(g.peak)+" / "+shownSpeed(g.mode===5?155:mission.speed)+" "+speedUnit()
              : g.police
                ? "Patrol " +
                  Math.round(g.police.margin) +
                  " m · " +
                  Math.floor((g.police.capture / 3) * 100) +
                  "% held"
                : g.mode === 12
                  ? "Lap " + min(2, 1 + g.splits.length) + " / 2"
                  : g.mode
                    ? "Gate " + g.ix + " / " + g.path.length
                    : "";
  textGauge("objective",counter||(!g.mode?districtOf(p.x,p.z):""),counter.startsWith("Gate")||counter.startsWith("Lap"));
  textGauge("timer",
    (g.mode
      ? isFinite(g.limit)
        ? "Remaining " + fmt(g.limit - g.t)
        : fmt(g.t)
      : "") +
    (g.mode && counter && !counter.includes("Gate")
      ? "　Gate " + g.ix + "/" + g.path.length
      : "") +
    (g.splits?.length ? "　Best " + fmt(min(...g.splits)) : "") +
    (g.earned ? "　+" + g.earned + " CR" : ""));
  $("eventFill").parentElement.hidden = !g.mode;
  $("eventFill").style.transform="scaleX("+cl(1-n.meters/max(1,g.length))+")";
  $("maneuver").hidden = !n.goal;
  textGauge("arrow",n.arrow,true);
  textGauge("turn",n.turn+(n.distance?" · "+units(n.distance).replace(" "," "):""));
  textGauge("next",n.next||"");textGauge("roadName",n.road);textGauge("compass",compass(p.yaw));
  textGauge("eta", n.goal
    ? units(n.meters) +
      " · " +
      Math.floor(n.eta / 60) +
      "m " +
      Math.floor(n.eta % 60) +
      "s"
    : map[0]);
  textGauge("surface",
    (p.surface || "Asphalt") +
    "　 /　 " +
    (weather === 4 && id === 5
      ? "Blizzard"
      : weather === 4 && id === 3
        ? "Sandstorm"
        : weatherNames[weather]));
  const state=$("status"),stamp=[Math.round(p.fuel),Math.round(p.damage),Math.round(p.temperature??78)].join("/");
  if(stamp!==state.dataset.key){
    state.innerHTML=statusHUD(p);state.dataset.key=stamp;
    $("fuelRail").firstElementChild.style.transform="scaleX("+cl(p.fuel/100)+")";
    if(dashState.previousHealth!=null&&p.damage>dashState.previousHealth&&state.animate&&!deviceBudget.reduced.matches)
      state.animate([{backgroundColor:"#fb633880"},{backgroundColor:"transparent"}],330);
    dashState.previousHealth=p.damage;
  }
  $("status").title="Engine "+Math.round(p.engine)+"% · Tyres "+Math.round(p.tire)+"% · Suspension "+Math.round(p.suspension)+"%";
  for(let k of ui.querySelectorAll("[data-a=turn]"))k.classList.toggle("active",Number(k.dataset.n)===signalMode);
  textGauge("toast",now<until?notice:"",true);
  textGauge("count",g.t<0?Math.ceil(-g.t):g.mode&&g.t<.65?"GO":"",true);
  $("dash").hidden = true;
  if (camera===2||camera===8) {
    $("wheel").style.transform = "rotate(" + p.steer * 75 + "deg)";
    $("dial").textContent = Math.round(v) + " km/h　" + p.gear;
  }
  let label =
    s == null
      ? ""
      : s === 1
        ? "Refuel"
        : s === 3
          ? "Repair"
          : s === 5
            ? "Rest"
            : s === 8
              ? g.mode
                ? ""
                : "Dealer"
              : "Service";
  if ($("service").dataset.last !== label) {
    $("service").innerHTML = label ? btn("E · " + label, "service") : "";
    $("service").dataset.last = label;
  }
  if(!save.pro.hideHud&&save.mapMode!==2)drawNavigator($("mini"),0);
}

;

