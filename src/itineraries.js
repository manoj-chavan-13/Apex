function touringCard() {
  let event = signature[id],
    record = save.bestTimes[[id, 17, event.goals.at(-1)].join("-")];
  return (
    '<div class="signature"><div><em>Local event　 /　 ' +
    map[0] +
    "</em><h2>" +
    event.name +
    "</h2><p>" +
    event.copy +
    (record ? "　 Best " + fmt(record) : "") +
    "</p></div>" +
    btn("Prepare　 ↗", "choose", 17, "go") +
    "</div>"
  );
}
const signature = [
  {
    name: "Shiba after dark",
    goals: [1, 10, 3, 2],
    copy: "Stay clear of collisions through downtown.",
    clean: true,
  },
  {
    name: "Vermilion span",
    goals: [1, 2, 3],
    copy: "Reach 165 km/h on the coast before the final gate.",
    speed: 165,
  },
  {
    name: "Summit switchbacks",
    goals: [1, 2, 9, 8],
    copy: "Accumulate 120 m of drift on the northern passes.",
    drift: 120,
  },
  {
    name: "Salt flats",
    goals: [8, 7, 6],
    copy: "Cross the western sand trail against the clock.",
    pace: 25,
  },
  {
    name: "Mill courier",
    goals: [8, 7],
    copy: "Deliver the farm supplies without damaging the car.",
    clean: true,
  },
  {
    name: "Whiteout",
    goals: [1, 2, 3],
    copy: "Race the clock across ice in a snowstorm.",
    pace: 14,
    storm: true,
  },
  {
    name: "Orchid bay relay",
    goals: [1, 2, 3, 4],
    copy: "Beat the relay deadline on the jungle road.",
    pace: 18,
  },
  {
    name: "Night freight",
    goals: [1, 10, 4, 5],
    copy: "Avoid contact at the freight terminal.",
    clean: true,
  },
  {
    name: "Stone arch",
    goals: [6, 7, 8, 9],
    copy: "Keep the bodywork intact through the old town.",
    clean: true,
  },
  {
    name: "Qualifying lap",
    goals: [1, 2, 3, 4, 5, 6, 7, 8, 9, 2, 1, 0],
    copy: "Complete the outer circuit against the qualifying clock.",
    pace: 21,
  },
  { name:"Monsoon express", goals:[1,2,10,3,4], copy:"Cross the sea link and clear the Ghats before the Pune deadline. Heavy monsoon rain.", pace:16, monsoon:true },
];
function eventText(m) {
  return m === 17 ? signature[id].name : modes[m];
}
function launchScreen(i, phase) {
  if(i===10&&!trackStills[10])regionCover();
  const splash = $("loading");
  splash.hidden = false;
  if(phase>0&&splash.dataset.country===String(i)&&splash.querySelector(".rail span")){
    const bar=splash.querySelector(".rail span");bar.style.width=phase*25+"%";
    const text=splash.querySelector("small");
    if(text)text.textContent=["Preparing route","Building roads","Building scenery","Setting up cameras","Ready"][phase];
    return;
  }
  splash.dataset.country=String(i);
  splash.style.background =
    'linear-gradient(90deg,#050b12f7,#050b12b0 47%,#050b1244),url("' +
    trackStills[i] +
    '") center / cover';
  splash.innerHTML =
    '<div class="travelTitle"><em>APEX / MOTORING CLUB</em><h2>' +
    maps[i][0] +
    "</h2><p>" +
    maps[i][1] +
    "　 ·　 " +
    cars[save.car][0] +
    '</p><div class="rail"><span style="width:' +
    phase * 25 +
    '%"></span></div><small>' +
    [
      "Preparing route",
      "Building roads",
      "Building scenery",
      "Setting up cameras",
      "Ready",
    ][phase] +
    "</small><p>" +
    [
      "Use M to plan a route in free roam.",
      "Stop near a workshop and press E to repair.",
      "Shift gives a short burst of nitro.",
      "Use C to cycle through camera views.",
    ][i % 4] +
    "</p></div>";
}
const nextPaint = () =>
  new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
async function buildTravel(i, stage = false) {
  if (switching) return;
  switching = true;
  launchScreen(i, 0);
  await nextPaint();
  park();
  trafficGrid.clear();trackLog.length=0;
  view?.dispose();
  smallAudioList.length=0;if(A?.others)for(const ch of A.others)ch.a=null;
  view = null;
  game = null;
  page = "home";
  id = i;
  launchScreen(i, 1);
  await nextPaint();
  network();
  save.lastMap = id;
  keep();
  if (save.conditions[id]) [time, weather] = save.conditions[id];
  trafficInitial = traffic.map((a) => ({ ...a }));
  traffic = traffic.slice(0, Math.floor(traffic.length * options.density));
  spawn();
  updateWeather(0, true);
  sceneSeed = seed;
  launchScreen(i, 2);
  await nextPaint();
  view = await scene();
  launchScreen(i, 3);
  await nextPaint();
  if (stage) {
    mode = 17;
    target = 4;
    page = "prep";
  }
  drawUI();
  // Let the actual first camera and materials become resident under the loading layer.
  view.frame(performance.now()*.001,0,player);
  launchScreen(i, 4);
  await nextPaint();
  $("loading").hidden = true;
  resetPacing();
  switching = false;
}
let switching = false;

function plot(canvas, mini = false) {
  let ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height,
    p = player,
    scale = mini ? 0.33 : (min(w, h) * mapScale) / 4900;
  ctx.fillStyle = "#0c1823";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (!mini) {
    ctx.translate(panX, panY);
    ctx.rotate(bearing);
    if (mapLayer)
      for (let x = -2500; x < 2500; x += 50)
        for (let z = -2500; z < 2500; z += 50) {
          let y = ground(x, z);
          ctx.fillStyle =
            river(x, z) < 0
              ? "#225b79"
              : "hsl(152,19%," + cl(23 + y * 0.14, 9, 49) + "%)";
          ctx.fillRect(x * scale, z * scale, 50 * scale + 1, 50 * scale + 1);
        }
  }
  if (mini) {
    ctx.rotate(p.yaw - PI);
    ctx.translate(-p.x * scale, -p.z * scale);
  }
  for (let e of edges) {
    ctx.beginPath();
    for (let q of e.ps) ctx.lineTo(q.x * scale, q.z * scale);
    ctx.strokeStyle = e.kind === "dirt" ? "#b69060" : "#688093";
    ctx.lineWidth = mini ? 6 : 3;
    ctx.stroke();
  }
  for (let r of page === "prep"
    ? prep(mode, target)
    : game?.path.slice(game.ix) || []) {
    ctx.beginPath();
    for (let q of r.e.ps) ctx.lineTo(q.x * scale, q.z * scale);
    ctx.strokeStyle = "#c6fb45";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  for (let q of points) {
    ctx.fillStyle = save.seen[id].includes(q.i) ? "#adf2fd" : "#fff";
    ctx.beginPath();
    ctx.arc(q.x * scale, q.z * scale, 5, 0, PI * 2);
    ctx.fill();
    if (!mini) {
      ctx.font = "bold 14px Arial";
      ctx.fillText(q.i + 1, q.x * scale + 7, q.z * scale - 6);
    }
  }
  if (game?.police) {
    ctx.fillStyle = "#ff475d";
    ctx.beginPath();
    ctx.arc(game.police.x * scale, game.police.z * scale, 6, 0, PI * 2);
    ctx.fill();
  }
  for (let car of game?.rivals || []) {
    ctx.fillStyle = "#fddd72";
    ctx.beginPath();
    ctx.arc(car.x * scale, car.z * scale, 4, 0, PI * 2);
    ctx.fill();
  }
  ctx.translate(p.x * scale, p.z * scale);
  ctx.rotate(-p.yaw);
  ctx.fillStyle = "#ff663d";
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(8, -8);
  ctx.lineTo(-8, -8);
  ctx.fill();
  ctx.restore();
}

const seq = (n) => String(n).padStart(2, "0"),
  money = (n) => Math.round(n).toLocaleString("en-US"),
  today = () => new Date().toDateString(),
  xpProgress = () => Math.floor((save.xp % 500) / 5);

;
