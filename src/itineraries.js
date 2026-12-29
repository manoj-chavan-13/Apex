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
const signature = {
  0:{name:"The waterfront run",goals:[1,4,7,8,9],clean:true,copy:"Reach Wheel Plaza via the waterfront and Festival Causeway without a collision."},
  4:{name:"Glacier climb",goals:[1,15,16,7],pace:13,copy:"Climb from the meadow through the ford to Eagle Crag before time expires."},
  10:{name:"Sonwadi monsoon",goals:[1,14,17,10],pace:13,monsoon:true,copy:"Carry the market delivery through hillside lanes and rain to Kotra."}
};
function eventText(m) {
  return m === 17 ? signature[id].name : modes[m];
}
function launchScreen(i, phase) {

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
  if(!destinationKeys.includes(i))i=0;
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

