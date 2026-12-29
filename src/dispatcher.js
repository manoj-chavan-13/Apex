const profiles = [
  "Performance",
  "Balanced",
  "High",
  "Ultra",
  "Cinematic",
  "Automatic",
  "Custom",
  "Battery Saver",
];
function menuSlide(text, key, value, min, max, step = 1, group = "tweak") {
  return (
    '<label class="audioRange"><span>' +
    text +
    '</span><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" data-' +
    group +
    '="' +
    key +
    '" value="' +
    value +
    '"><output>' +
    value +
    "</output></label>"
  );
}
function keyDesk() {
  return (
    '<div class="optionRow">' +
    Object.entries(commandKeys)
      .map(([k, name]) =>
        btn(
          name + " · " + (rewire === k ? "Press key" : save.bindings[k] || k),
          "rewire",
          k,
        ),
      )
      .join("") +
    "</div>"
  );
}
function controlDesk() {
  let v = save.pro;
  function toggle(list) {
    return (
      '<div class="optionRow">' +
      list
        .map(([k, name]) =>
          btn(
            name + "　" + (v[k] ? "On" : "Off"),
            "togglePro",
            k,
            v[k] ? "on" : "",
          ),
        )
        .join("") +
      "</div>"
    );
  }
  return (
    '<h2>Display</h2>'+toggle([["imperial","MPH speedometer"],["hideHud","Hide instruments"]])+
    menuSlide("Field of view","fov",v.fov,44,88)+menuSlide("Look sensitivity","cameraGain",v.cameraGain,.3,2,.05)+
    "<h2>Render output</h2><p>Drawing buffer　" +
    realPixels +
    "　" +
    pixelWarning +
    '</p><div class="optionRow">' +
    [0, 720, 1080, 1440, 2160]
      .map((x, i) =>
        btn(
          ["Auto", "720p", "1080p", "1440p", "2160p · 4K"][i],
          "pixels",
          x,
          x === v.resolution ? "on" : "",
        ),
      )
      .join("") +
    '</div><p>Fixed outputs use the short edge of the display. Selecting one sets the scale to 100% and turns off adaptive graphics.</p><p>High and Ultra reflections add a live water view. High post-processing enables HDR on compatible devices. Automatic reduces effects before resolution. Battery Saver caps the display at 30 FPS.</p><div class="optionRow">' +
    btn("Frame limit　" + (v.limit || "Display"), "proCycle", "limit") +
    btn(
      "Street lighting　" + ["Subtle", "Normal", "Bright"][v.light],
      "proCycle",
      "light",
    ) +
    btn(
      "Precipitation　" + ["Low", "Medium", "High"][v.particles],
      "proCycle",
      "particles",
    ) +
    "</div>" +
    toggle([
      ["visualWeather", "Weather & light beams"],
      ["bloom", "Bloom"],
      ["blur", "Camera motion blur"],
      ["dof", "Cinematic focus"],
      ["stats", "Performance overlay"],
    ]) +
    "<h2>Vehicle dynamics</h2>" +
    btn(
      "Handling　" + (v.sim ? "Simulation" : "Assisted"),
      "togglePro",
      "sim",
      "go",
    ) +
    toggle([
      ["abs", "ABS"],
      ["tcs", "Traction control"],
      ["esc", "Stability"],
      ["steerAssist", "Steering aid"],
      ["autoWipe", "Wipers"],
    ]) +
    "<p>Assisted mode adds steering and stability help. The global Assist switch below enables all four aids. Use simulation with Assist off to control each one separately.</p>" +
    '<h2>Touch steering</h2><div class="optionRow">' +
    ["Buttons", "Analog pad", "Wheel", "Tilt / calibrate"]
      .map((n, i) => btn(n, "steerMode", i, v.steering === i ? "on" : ""))
      .join("") +
    "</div>" +
    "<p>Hold the phone in its neutral position when selecting tilt. Tilt permission may require a secure site.</p>" +
    menuSlide("Button opacity", "opacity", v.opacity, 0.32, 1, 0.02) +
    menuSlide("Pad height", "padLift", v.padLift, 0, 80, 2) +
    menuSlide("Side inset", "offset", v.offset, 0, 72, 2) +
    menuSlide("Pad dead zone", "dead", v.dead, 0, 0.4, 0.01) +
    "<h2>Comfort & accessibility</h2>" +
    toggle([
      ["haptic", "Vibration"],
      ["contrast", "High contrast"],
      ["accessible", "Blue / yellow cues"],
      ["soundtrack", "Original score"],
    ]) +
    menuSlide("HUD scale", "hud", v.hud, 0.75, 1.3, 0.05) +
    menuSlide("Impact shake", "shake", v.shake, 0, 1, 0.05) +
    glyph("keys")+"<h2>Keyboard commands</h2>" +
    keyDesk() +
    "<p>Press Esc to cancel a binding. F toggles fullscreen. N opens the local map.</p>" +
    btn("Restore keys", "resetKeys")
  );
}
function applyVisualOptions() {
  let v = save.pro;
  ui.classList.toggle("readable", v.contrast);
  ui.classList.toggle("alternate", v.accessible);ui.classList.toggle("cleanView",v.hideHud);
  for (let k of ["hud", "opacity", "padLift", "offset"])
    ui.style.setProperty(
      "--" + k,
      v[k] + (["offset", "padLift"].includes(k) ? "px" : ""),
    );
}
function replayButton() {
  return trackLog.length > 1 ? btn("Instant replay", "replay") : "";
}
function mediaTools() {
  let still = page === "photo",
    span = still ? 0 : trackLog.at(-1).t - trackLog[0].t;
  let html = still
    ? '<div class="photoDrag"></div><div class="lensTools"><em>Photo mode　 /　 Drag to orbit</em>' +
      menuSlide("Distance", "distance", lens.distance, 3, 42, 0.1, "lens") +
      menuSlide("Elevation", "lift", lens.lift, 0.45, 20, 0.05, "lens") +
      menuSlide("Field of view", "fov", lens.fov, 19, 90, 1, "lens") +
      menuSlide("East", "dx", lens.dx, -42, 42, 0.25, "lens") +
      menuSlide("South", "dz", lens.dz, -42, 42, 0.25, "lens") +
      (gfx.post && save.pro.dof
        ? menuSlide("Focus blur", "dof", lens.dof, 0, 1, 0.05, "lens")
        : "") +
      '<div class="row">' +
      btn("−", "orbit", -1) +
      btn("+", "orbit", 1) +
      btn("Capture PNG", "capture", "", "go") +
      btn("Close", "page", "pause") +
      "</div></div>"
    : '<div class="playBar"><em>Replay　 /　 ' +
      span.toFixed(1) +
      " seconds　 /　 " +
      ["Chase", "Orbit", "Crane"][reel.angle] +
      '</em><input aria-label="Replay time" id="scrub" type="range" min="0" max="1000" value="0"><div class="row">' +
      [0, 0.25, 0.5, 1]
        .map((n) =>
          btn(n ? n + "×" : "Pause", "rate", n, n === reel.rate ? "on" : ""),
        )
        .join("") +
      btn("Angle", "angle") +
      btn("Capture PNG", "capture") +
      btn("Back", "page", reel.prior, "go") +
      "</div></div>";
  ui.innerHTML = html;
}
function raceReport(g, p) {
  let h = p.lastCrash;
  let summary = h
    ? "Last contact　" +
      h.kind +
      "　 /　 " +
      ["Front", "Rear", "Left", "Right"][h.slot] +
      "　 /　 " +
      h.speed +
      " km/h closing　 /　 " +
      h.energy +
      " kJ"
    : "";
  if (p.damage > 0)
    summary +=
      (summary ? "<br>" : "") +
      "Engine " +
      Math.round(p.engine) +
      "%　 Tires " +
      Math.round(p.tire) +
      "%　 Suspension " +
      Math.round(p.suspension) +
      "%";
  if (g.rivals.length)
    summary +=
      "<br>" +
      [...g.rivals]
        .sort(
          (a, b) =>
            b.progress - a.progress ||
            (a.result || Infinity) - (b.result || Infinity),
        )
        .map(
          (a) =>
            a.name +
            " " +
            (a.out
              ? "OUT"
              : a.result
                ? fmt(a.result)
                : Math.floor(100 * cl(a.progress / g.length)) + "%"),
        )
        .join("　 /　 ");
  return summary ? '<p class="raceReport">' + summary + "</p>" : "";
}
function proAction(a, n) {
  let v = save.pro,
    i = Number(n),
    old = ui.querySelector(".panel")?.scrollTop || 0;
  switch (a) {
    case "pixels":
      v.resolution = i;
      resetBudget();save.scale=1;
      save.adapt = false;
      v.presetName = 6;
      size();
      break;
    case "preset":
      rasterMode(i);
      break;
    case "proCycle": {
      let seq = n === "limit" ? [30, 60, 90, 120, 144, 0] : [0, 1, 2];
      v[n] = seq[(seq.indexOf(v[n]) + 1) % seq.length];
      if(n==="limit")resetPacing();
      break;
    }
    case "togglePro":
      v[n] = !v[n];
      if(n==="stats"){clearCounters();resetPacing()}
      if (["blur", "bloom", "dof"].includes(n)) v.presetName = 6;
      break;
    case "steerMode":
      if (i === 3) {
        activateTilt();
        return true;
      }
      window.removeEventListener("deviceorientation", readTilt);
      v.steering = i;
      break;
    case "rewire":
      rebind = "";
      rewire = n;
      break;
    case "replay":
      if (trackLog.length > 1) {
        reel = { at: 0, rate: 1, angle: 0, prior: page };
        page = "replay";
        drawUI();
      }
      return true;
    case "angle":
      reel.angle = (reel.angle + 1) % 3;
      mediaTools();
      return true;
    case "rate":
      reel.rate = i;
      mediaTools();
      return true;
    case "capture":
      pendingCapture = true;
      return true;
    case "previewSound":
      enginePreview();
      return true;
    case "previewLight":
      previewLamp = !previewLamp;
      break;
    case "scenicPair": {
      const [,a,b]=scenicRoutes[survey.i][i];
      survey.spawn=a;survey.goal=b;survey.event=0;survey.zoom=1;
      showAtlas(ribbon());return true;
    }
    case "survey":
      inspectRegion(i);
      showAtlas(ribbon());
      return true;
    case "mapScale":
      survey.zoom = cl(survey.zoom * i, 0.62, 2.7);
      paintSurvey();
      return true;
    case "rotateMap":
      survey.angle += PI / 6;
      paintSurvey();
      return true;
    case "fitMap":
      survey.zoom = 1;
      survey.angle = 0;
      paintSurvey();
      return true;
    case "depart":
      depart().catch(showFailure);
      return true;
    case "rebuild": {
      let p = player;
      weather = game.weatherBefore;
      start(0);
      Object.assign(player, { x: p.x, y: p.y, z: p.z, yaw: p.yaw });
      resetMechanical(player);
      recover();
      traffic = traffic.filter((a) => dist(a, player) > 22);
      park();
      return true;
    }
    default:
      return false;
  }
  saveSettings();
  drawUI();
  let panel = ui.querySelector(".panel");
  if (panel) panel.scrollTop = old;
  return true;
}
ui.addEventListener("input", (e) => {
  let t = e.target,
    k = t.dataset.lens || t.dataset.tweak;
  if (t.id === "scrub") {
    reel.at =
      (trackLog.at(-1).t - trackLog[0].t) * min(0.99999, +t.value / 1000);
    return;
  }
  if (!k) return;
  (t.dataset.lens ? lens : save.pro)[k] = +t.value;
  t.nextElementSibling.textContent = t.value;
  if (t.dataset.tweak) {
    applyVisualOptions();
    keep();
  }
});
let orbitPointer = null;
ui.addEventListener("pointerdown", (e) => {
  if (e.target.classList.contains("photoDrag")) {
    orbitPointer = e.pointerId;
    e.target.setPointerCapture(e.pointerId);
  }
});
ui.addEventListener("pointermove", (e) => {
  if (orbitPointer === e.pointerId && page === "photo") {
    photoAngle += (e.movementX || 0) * 0.012;
    lens.lift = cl(lens.lift + (e.movementY || 0) * 0.034, 0.45, 20);
    let el = ui.querySelector("[data-lens=lift]");
    el.value = lens.lift;
    el.nextElementSibling.textContent = lens.lift.toFixed(1);
  }
});
ui.addEventListener("lostpointercapture", (e) => {
  if (orbitPointer === e.pointerId) orbitPointer = null;
});

// Each score stem is decoded only on first playback. External user audio takes precedence.
let retryMusicAfter=0;
let recordPlayers = [],
  playingStem = -1;
function musicUpdate() {
  let k =
    !muted &&
    !document.hidden &&
    audio?.state === "running" &&
    save.pro.soundtrack &&
    !localSong
      ? page === "drive"
        ? 1
        : !game || page === "end"
          ? 0
          : -1
      : -1;
  if(k!==playingStem && (k<0||performance.now()>=retryMusicAfter)) {
    recordPlayers[playingStem]?.pause();
    playingStem = k;
    if (k >= 0) {
      let el = (recordPlayers[k] ??= new Audio(originalMusic[k]));
      el.loop = true;
      el.volume = 0;
      el.play().catch(() => {
        if(playingStem===k){playingStem=-1;retryMusicAfter=performance.now()+5000}
      });
    }
  }
  if (k>=0&&k===playingStem) {
    let el = recordPlayers[k];
    const amt=cl(levels.master*options.master*levels.music*(k?.42:.57));
    if(abs(el.volume-amt)>.001)el.volume=cl(mix(el.volume,amt,.32));
  }
}
function playMotorNote(out, frequency, curve, duration, level, type) {
  if (!A || muted || !audio) return;
  let v = audio.createGain(),
    o = audio.createOscillator(),
    t = audio.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(frequency, t);
  for (let [delta, f] of curve)
    o.frequency.exponentialRampToValueAtTime(f * frequency, t + delta);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(level, t + 0.022);
  v.gain.setTargetAtTime(0.0001, t + duration * 0.8, duration * 0.054);
  o.connect(v);
  v.connect(out);
  o.start();
  o.stop(t + duration);
  o.onended = () => {
    o.disconnect();
    v.disconnect();
  };
}
function horn() {
  if (!A) return;
  for (let f of [382, 486])
    playMotorNote(A.bus.traffic, f, [[0.14, 0.993]], 0.37, 0.055, "sawtooth");
}
function enginePreview() {
  if (!A) return;
  let i = page === "showroom" ? preview : save.car,
    f = engineSets[i][0] * 7.6;
  for (let h of [1, 1.53, 2, 3, 4.97])
    playMotorNote(
      A.master,
      h * f,
      [
        [0.14, 1.43],
        [0.42, 4.7],
        [0.57, 5.3],
        [1.09, 2.4],
        [1.55, 1.04],
      ],
      1.84,
      (0.08 * levels.engine * options.engine) / h,
      h === 1 ? "triangle" : "sine",
    );
}
function rainGlass() {
  let el = $("windGlass");
  if (!el) return;
  let wet = skyState.water > 0.05 && (camera===2||camera===8) && save.pro.visualWeather,
    cracked = player.crush?.[0] > 35;
  el.hidden = (camera!==2&&camera!==8) || (!wet && !cracked);
  if (el.hidden) return;
  let x = el.getContext("2d"),
    t = game.t;
  x.clearRect(0, 0, 960, 540);
  if (wet) {
    const sweep=save.pro.autoWipe?.5-.5*cos(t*(4.7+skyState.water*2.8)):0;
    const count=Math.floor((mobileGPU?127:190)*skyState.water);
    const dark=new Path2D(),bright=new Path2D();
    const wiper=-PI+.13+sweep*1.67;
    const dropTimes=el.dropTimes??=new Float32Array(200).fill(-100);
    for(let i=0;i<count;i++){
      let px=(i*177.612)%960,py=(i*119.3+max(0,t)*(17+i%14))%440;
      const r=.96+i%6*.51;
      if(save.pro.autoWipe)for(let base of [337,770]){
        let dx=px-base,dy=py-478;
        if(dx*dx+dy*dy<352*352&&abs(atan2(dy,dx)-wiper)<.165)dropTimes[i]=t;
      }
      if(t-dropTimes[i]<.5+.21*sin(i))continue;
      dark.moveTo(px+r*cos(.23),py+r*sin(.23));dark.arc(px,py,r,.23,PI*1.32);
      bright.moveTo(px+r*cos(PI*1.39),py+r*sin(PI*1.39));bright.arc(px,py,r,PI*1.39,2*PI);
    }
    x.lineWidth=1.75;x.strokeStyle="rgba(25,43,61,.3)";x.stroke(dark);
    x.strokeStyle="rgba(255,255,255,.48)";x.stroke(bright);
    if (save.pro.autoWipe)
      for (let j of [337, 770]) {
        let a = -PI + 0.13 + sweep * 1.67;
        x.lineCap = "round";
        x.strokeStyle = "#10161d";
        x.lineWidth = 5;
        x.beginPath();
        x.moveTo(j, 478);
        x.lineTo(j + cos(a) * 352, 478 + sin(a) * 352);
        x.stroke();
        x.lineWidth = 9;
        x.beginPath();
        x.moveTo(j + cos(a) * 118, 478 + sin(a) * 118);
        x.lineTo(j + cos(a) * 353, 478 + sin(a) * 353);
        x.stroke();
      }
  }
  if (cracked) {
    const breakX=960*(player.crackAt??.78);
    x.strokeStyle = "#effaffb3";
    x.lineWidth = 1.3;
    for (let i = 0; i < 17; i++) {
      x.beginPath();
      x.moveTo(breakX,140);
      for (let j = 1; j < 6; j++) {
        let radius = j * (12 + (i % 4) * 7);
        x.lineTo(
          breakX + radius * cos(i * 0.43) + sin(j * 3.1 + i) * 10,
          140 + radius * sin(i * 0.43) + cos(j * 2 + i) * 9,
        );
      }
      x.stroke();
    }
  }
}
function showFailure(error) {
  let el = $("loading");
  el.hidden = false;
  el.innerHTML =
    '<div class="travelTitle"><em>APEX GT</em><h2>Drive interrupted</h2><p></p><button class="go">Reload game</button></div>';
  el.querySelector("p").textContent =
    error.message || "The scene could not be loaded.";
  el.querySelector("button").onclick = () => location.reload();
}
async function travel(i, stage = false) {
  try {
    return await buildTravel(i, stage);
  } catch (error) {
    console.error(error);
    showFailure(error);
    return false;
  }
}

function act(a, n) {
  if (switching) return;
  let i = Number(n),
    p = player,
    g = game;
  if(a==="destinations"){
    park();audioGate(false);game=null;page="worlds";survey=null;drawUI();return;
  }
  if(driverTools(a,n))return;
  if (a === "fullscreen" || a === "fullHelp") {
    shortcuts(a, n);
    return;
  }
  if (a === "miniZoom") {
    navZoom = cl(navZoom * i, 0.5, 2.6);
    hud();
    return;
  }
  if (a === "lights") {
    lightOverride = (lightOverride + 1) % 3;
    tell(
      ["Automatic headlights", "Headlights on", "Headlights off"][
        lightOverride
      ],
    );
    return;
  }
  if (a === "cam") {
    camera=options.camera=(camera+1)%9;saveSettings();
    tell(
      [
        "Chase",
        "Wide",
        "Cockpit",
        "Hood",
        "Side",
        "Close",
        "Bumper",
        "Cinematic","Dashboard",
      ][camera],
    );
    return;
  }
  if (a === "clearNav") {
    g.path = [];
    g.ix = 0;
    guide = null;
    drawUI();
    return;
  }
  if (a === "page" && ["gps", "expanded"].includes(n)) {
    mapScale = 1;
    bearing = panX = panY = 0;
  }
  if (a !== "bind" && a !== "rewire") rebind = rewire = "";
  Object.keys(K).forEach((k) => (K[k] = false));
  cue();
  if (a === "bind") rewire = "";
  if (a === "rewire") rebind = "";
  if (proAction(a, n)) return;
  if (shortcuts(a, n)) return;
  if (handleExtra(a, n)) return;
  switch (a) {
    case "page":
      if (n === "worlds") survey = null;
      if (n === "showroom") preview = save.car;
      inspect = "orbit";
      stock = false;
      autoSpin = n === "showroom";
      if (["garage", "showroom"].includes(n)) {
        spin = 0.96;
        liftCam = 1.71;
        distanceCam = 7.15;
      }
      if (n === "pause") {
        panX = panY = bearing = 0;
        mapScale = 1;
      }
      if (n === "drive" && page === "garage" && game) chassis(player);
      page = n;
      break;
    case "travel":
      travel(i);
      return;
    case "choose":
      target = 4;
      mode = i;
      page = "prep";
      break;
    case "start":
      start(i, Number($("target")?.value || target));
      return;
    case "buy":
      if (!save.own.includes(i)) {
        if (save.coins < cars[i][2]) return;
        save.coins -= cars[i][2];
        save.own.push(i);
        systemNotice(cars[i][0]+" added to your garage");
      }
      save.car = i;
      badges(null);
      keep();
      break;
    case "part": {
      let u = (save.parts[save.car] = spec(save.car)),
        cost = (u[i] + 1) * 200;
      if (u[i] < 3 && save.coins >= cost) {
        u[i]++;
        save.coins -= cost;
        keep();
      }
      break;
    }
    case "paint":
      stock = false;
      save.paint[save.car] = n;
      keep();
      break;
    case "quality":
      ratioTrim = 1;
      quality = (quality + 1) % 4;
      Object.keys(gfx).forEach((k) => (gfx[k] = quality));
    case "graphics":
      resetBudget();
      save.pro.presetName = 6;
      if (a === "graphics") gfx[n] = (gfx[n] + 1) % 4;
      size();
      if(a==="quality"||["tex","shadow","reflect"].includes(n))refreshWorld();
      break;
    case "weather":
      weather = (weather + 1) % weatherNames.length;
      updateWeather(0, true);
      break;
    case "time":
      time = (time + 1) % 5;
      break;
    case "mute":
      muted = !muted;
      applyMix();
      break;
    case "cam":
      camera=options.camera=(camera+1)%9;saveSettings();
      break;
    case "orbit":
      photoAngle += i * 0.35;
      break;
    case "recover":
      recover();
      page = "drive";
      break;
    case "retry":
      weather = g.weatherBefore;
      start(g.mode, g.target);
      return;
    case "reward":
      claim(i);
      break;
    case "quit":
      if (g?.mode === 17) weather = g.weatherBefore;
      park();
      game = null;
      spawn();
      page = "home";
      break;
    case "jump": {
      if (g.mode || !save.seen[id].includes(i)) return;
      let q = points[i];
      Object.assign(p, {
        x: q.x,
        z: q.z,
        y: ground(q.x, q.z),
        v: 0,
        vx: 0,
        vz: 0,
      });
      p.pitch = p.roll = 0;
      traffic=traffic.filter(a=>dist2(a,p)>28*28);trafficGrid.clear();
      resetPose();
      chassis(p);
      g.ix = 0;
      g.path = [];
      page = "drive";
      break;
    }
    case "route": {
      if (g.mode) return;
      guide = null;
      g.path = [{ e: points[i].links[0], to: i }];
      g.ix = 0;
      page = "drive";
      break;
    }
    case "service": {
      let j = service();
      if (j == null) return;
      if (j === 8) {
        if (g.mode) return tell("Dealer available in free roam");
        page = "garage";
        break;
      }
      if (j === 5) {
        time = (time + 1) % 5;
        tell("Time changed");
        break;
      }
      if (j !== 3) p.fuel = 100;
      if (j !== 1) {
        resetMechanical(p);
      }
      tell("Service complete");
      break;
    }
  }
  saveSettings();
  drawUI();
}
ui.onclick = (e) => {
  if (!audio || audio.state === "suspended") sound();
  musicUpdate();
  let b = e.target.closest("[data-a]");
  if(b&&!switching){
    act(b.dataset.a, b.dataset.n);
    musicUpdate();
  }
};

// Pointer, orientation and controller input all feed the same analog axes.
let padLast = [],
  rewire = "",
  localLook = false,
  previewLamp = false;
function padInput() {
  let a = analogue,
    pad;
  try {
    const pads=navigator.getGamepads?.();if(pads)for(let j=0;j<pads.length;j++){if(pads[j]?.connected){pad=pads[j];break}}
  } catch {}
  a.axis = a.gas = a.brake = 0;
  a.hand = a.nos = false;
  if (!pad) {
    padLast.length=0;if(padView)localLook=!!held.KeyB||!!K.KeyB;padView=false;
    return;
  }
  let x = pad.axes[0] || 0,
    zone = save.pro.dead;
  a.axis = Math.sign(x) * cl((abs(x) - zone) / (1 - zone));
  let pressed = (i) => !!pad.buttons[i]?.pressed;
  let wheel = /wheel|driving force|g29|g920/i.test(pad.id);
  a.gas =
    wheel && pad.axes.length > 2
      ? cl((1 - pad.axes[1]) * 0.5)
      : pad.buttons[7]?.value || 0;
  a.brake =
    wheel && pad.axes.length > 2
      ? cl((1 - pad.axes[2]) * 0.5)
      : pad.buttons[6]?.value || 0;
  if(!activeTouches.size&&(abs(a.axis)>.08||a.gas>.1||a.brake>.1||pad.buttons.some(b=>b.pressed)))changeDevice("gamepad");
  if(pressed(10)||padView)localLook=pressed(10)||!!held.KeyB||!!K.KeyB;
  padView=pressed(10);
  if(pressed(14)&&!padLast[14])turnSignal(-1);
  if(pressed(15)&&!padLast[15])turnSignal(1);
  if(pressed(12)&&!padLast[12])act("lights");
  if(pressed(13)&&!padLast[13])horn();
  if(lookAround.id===null && !wheel){
    let x=pad.axes[2]||0,y=pad.axes[3]||0;
    lookAround.active=hypot(x,y)>max(.24,zone);
    lookAround.azimuth=x*3.14*save.pro.cameraGain;lookAround.pitch=y*1.53;
  }
  a.hand = pressed(0);
  a.nos = pressed(1);
  if (a.brake > 0.05) switchCruise(false);
  if (options.manual) {
    if (pressed(4) && !padLast[4]) manualGear = max(1, manualGear - 1);
    if (pressed(5) && !padLast[5]) manualGear = min(6, manualGear + 1);
  }
  if (pressed(2) && !padLast[2]) act("cam");
  if (pressed(3) && !padLast[3]) recover();
  if (pressed(9) && !padLast[9]) act("page", "pause");
  padLast.length=pad.buttons.length;for(let j=0;j<pad.buttons.length;j++)padLast[j]=pad.buttons[j].pressed;
}
async function activateTilt() {
  try {
    if (!window.DeviceOrientationEvent) throw Error();
    if (
      typeof DeviceOrientationEvent.requestPermission === "function" &&
      (await DeviceOrientationEvent.requestPermission()) !== "granted"
    )
      throw Error();
    tiltZero = null;
    tiltReady = false;
    let timeout = setTimeout(() => {
      if (!tiltReady && save.pro.steering === 3) {
        save.pro.steering = 0;
        keep();
        drawUI();
        systemNotice("No motion data. Steering buttons enabled.");
      }
    }, 2600);
    window.addEventListener("deviceorientation", readTilt);
    save.pro.steering = 3;
    keep();
    drawUI();
  } catch {
    save.pro.steering = 0;
    keep();
    drawUI();
    systemNotice(
      "Tilt is unavailable. Use a secure site or the touch controls.",
    );
  }
}
function readTilt(e) {
  let orientation = screen.orientation?.angle ?? window.orientation ?? 0;
  let angle =
    abs(orientation) % 180 === 90
      ? orientation === 90
        ? -e.beta
        : e.beta
      : e.gamma;
  if (!Number.isFinite(angle) || e.gamma == null || e.beta == null) return;
  if (tiltZero == null) tiltZero = angle;
  tiltValue = cl((angle - tiltZero) / 26, -1, 1);
  tiltReady = true;
}
function wheelInput(e, el) {
  let r = (stickBounds??=el.getBoundingClientRect()),
    a = atan2(
      e.clientX - r.left - r.width * 0.5,
      r.top + r.height * 0.5 - e.clientY,
    );
  if (e.type === "pointerdown") {
    sharedStick.start = a;
    sharedStick.twist = 0;
  } else {
    sharedStick.twist = cl(
      sharedStick.twist +
        atan2(sin(a - sharedStick.start), cos(a - sharedStick.start)),
      -2,
      2,
    );
    sharedStick.start = a;
  }
  sharedStick.x = sharedStick.twist / 2;
  el.style.setProperty("--twist", sharedStick.twist + "rad");
}
function systemNotice(t) {
  let el = $("fullNote");
  if (!el) {
    el = document.createElement("div");
    el.id = "fullNote";
    document.body.append(el);
  }
  el.textContent = t;
  clearTimeout(el.wait);
  el.wait = setTimeout(() => el.remove(), 3600);
}
const commandKeys = {
  KeyC: "Camera",
  KeyR: "Recover",
  KeyL: "Headlights",
  KeyH: "Horn",
  KeyZ:"Left indicator",KeyG:"Right indicator",KeyT:"Reset camera",
  KeyM: "Map",
  KeyB: "Look back",
  KeyQ: "Shift down",
  KeyE: "Shift up / service",
  KeyX: "Wipers",
  KeyV: "Photo mode",
};
function routedKey(k) {
  return (
    Object.keys(commandKeys).find((j) => (save.bindings[j] || j) === k) || k
  );
}
function keyDown(e) {
  if(switching)return;
  if (e.target?.matches?.("input,select,textarea") && e.code !== "Escape")
    return;
  if (rebind || rewire) {
    let code = e.code,
      what = rewire || rebind,
      others = [
        ...Object.keys(commandKeys),
        ...["KeyW", "KeyS", "KeyA", "KeyD", "Space", "ShiftLeft"],
      ];
    if (code !== "Escape" && !e.repeat) {
      if (
        (rewire && !/^(Key[A-Z]|Digit\d)$/.test(code)) ||
        !/^(Key[A-Z]|Digit\d|Space|ShiftLeft|ShiftRight)$/.test(code) ||
        ["KeyF", "KeyN"].includes(code) ||
        others.some(
          (k) =>
            k !== what && (save.bindings[k] || save.binds[k] || k) === code,
        )
      )
        systemNotice("This key is reserved or assigned.");
      else {
        (rewire ? save.bindings : save.binds)[what] = code;
        keep();
      }
    }
    rewire = rebind = "";
    drawUI();
    return;
  }
  if (e.code === "Escape" && !e.repeat) {
    if (page === "replay") {
      page = reel.prior;
      drawUI();
      return;
    }
    if (page === "photo") {
      page = "pause";
      drawUI();
      return;
    }
    if (!game) {
      act("page", "home");
      return;
    }
    if (!game.over)
      act(
        "page",
        ["settings", "controls", "swap"].includes(page)
          ? "pause"
          : page === "drive"
            ? "pause"
            : "drive",
      );
    return;
  }
  if (!game || game.over || e.ctrlKey || e.metaKey) return;
  let code = routedKey(e.code);
  if (
    ["expanded", "gps"].includes(page) &&
    ["KeyM", "KeyN"].includes(code) &&
    !e.repeat
  ) {
    act("page", "drive");
    return;
  }
  if (switching||page !== "drive") return;
  if (/Arrow|Space/.test(code)) e.preventDefault();
  if(!e.repeat)changeDevice("keyboard");
  let mapped = bound(e.code);
  K[mapped] = true;
  if (mapped === "KeyS" || code === "ArrowDown") switchCruise(false);
  if (e.repeat) return;
  if (
    commandKeys[code] &&
    save.bindings[code] &&
    save.bindings[code] !== e.code
  )
    return;
  switch (code) {
    case "KeyZ":turnSignal(-1);break;
    case "KeyG":turnSignal(1);break;
    case "KeyT":camera=options.camera=0;lookAround.active=false;localLook=false;saveSettings();break;
    case "KeyH":
      horn();
      break;
    case "KeyC":
      act("cam");
      break;
    case "KeyM":
      act("page", "gps");
      break;
    case "KeyN":
      act("page", "expanded");
      break;
    case "KeyR":
      recover();
      break;
    case "KeyB":
      localLook = true;
      break;
    case "KeyX":
      save.pro.autoWipe = !save.pro.autoWipe;
      keep();
      tell(save.pro.autoWipe ? "Wipers auto" : "Wipers off");
      break;
    case "KeyV":
      act("page", "photo");
      break;
    case "KeyL":
      act("lights");
      break;
    case "KeyQ":
      if (options.manual) manualGear = max(1, manualGear - 1);
      break;
    case "KeyE":
      if (service() != null) act("service");
      else if (options.manual) manualGear = min(6, manualGear + 1);
      break;
  }
}
onkeydown = keyDown;
window.addEventListener("focus", () => {
  if (page === "drive") last = performance.now();
});
onkeyup = (e) => {
  K[bound(e.code)] = false;
  if (routedKey(e.code) === "KeyB") localLook = false;
};
onblur = () => {
  dropInput();
  if (page === "drive") act("page", "pause");
};
window.addEventListener("gamepaddisconnected",()=>{
  analogue.hand=analogue.nos=false;analogue.axis=analogue.brake=analogue.gas=0;
  if(padView)localLook=false;
  padView=false;padLast.length=0;if(lookAround.id===null)lookAround.active=false;
});
window.addEventListener("orientationchange", () => {
  tiltZero = null;
  tiltValue = 0;
});

function bound(code) {
  return (
    Object.keys(save.binds).find((k) => save.binds[k] === code) ||
    (save.binds[code] ? "unused" : code)
  );
}
ui.oninput = (e) => {
  let k = e.target.dataset.level;
  if (k) {
    levels[k] = Number(e.target.value) / 100;
    e.target.nextElementSibling.textContent = e.target.value + "%";
    applyMix();
    saveSettings();
  }
};
ui.onchange = (e) => {
  if (e.target.id === "restore") {
    restore(e.target.files[0]);
    return;
  }
  if (e.target.id === "musicFile") {
    selectTrack(e.target.files[0]);
    return;
  }
  let k = e.target.id,
    v = Number(e.target.value);
  if (k === "compare") comparison = v;
  else if (k === "entry") save.car = v;
  else if (k === "target") target = v;
  else return;
  keep();
  drawUI();
};
let mapFrame=0;
function requestAtlas(el){
  if(mapFrame)return;
  mapFrame=requestAnimationFrame(()=>{
    mapFrame=0;if(el.isConnected)drawNavigator(el,page==="expanded"?1:2);
  });
}
ui.addEventListener("pointerdown", (e) => {
  let el = e.target;
  if (el.id !== "atlas" && !el.classList.contains("dragcar")) return;
  if(navMotion){cancelAnimationFrame(navMotion.frame);navMotion=null}
  el.setPointerCapture(e.pointerId);
  dragState = { pointer:e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, el };
});
ui.onpointermove = (e) => {
  if (!dragState||dragState.pointer!==e.pointerId) return;
  let { x, y, el } = dragState,
    dx = e.clientX - x,
    dy = e.clientY - y;
  dragState.x = e.clientX;
  dragState.y = e.clientY;
  if (el.id === "atlas") {
    panX += (dx * el.width) / el.clientWidth;
    panY += (dy * el.height) / el.clientHeight;
    requestAtlas(el);
  } else {
    spin += dx * 0.012;
    liftCam = cl(liftCam + dy * 0.015, 0.35, 5);
    inspect = "orbit";
    autoSpin = false;
  }
};
for (let ev of ["pointerup", "pointercancel", "lostpointercapture"])
  ui.addEventListener(ev, (e) => {
    let d = dragState;
    if(d && d.pointer!==e.pointerId)return;
    dragState = null;
    if (
      ev === "pointerup" &&
      d?.el.id === "atlas" &&
      hypot(e.clientX - d.x0, e.clientY - d.y0) < 5
    )
      mapInput(d.el, e);
  });
ui.onwheel = (e) => {
  if (e.target.id === "atlas") {
    e.preventDefault();
    easeAtlas(cl((navMotion?.scale??mapScale)*Math.exp(-e.deltaY*.001),.7,9),bearing,panX,panY);
  } else if (e.target.classList.contains("dragcar")) {
    inspect = "orbit";
    distanceCam = cl(distanceCam + e.deltaY * 0.006, 4.7, 10.5);
  }
};
addEventListener("pagehide", () => {
  park();
  flushSave();
});

initDevice();
let lastStill = 0,
  lastViewport = "",
  hudTime = 0,
  deadline = 0;
const fixedStep = 1 / 120;
let lastPage="", prevPaint=-Infinity;
const movingPages=new Set(["drive","home","garage","showroom","end","photo","replay"]);
function loop(now){
  if(!view||document.hidden||switching||gl.isContextLost()){last=now;return}
  const driving=page==="drive",moving=movingPages.has(page);
  const changed=page!==lastPage||lastStill!==page||lastViewport!==realPixels;
  if(!moving&&!changed&&!pendingCapture){last=now;return}
  if(changed){deadline=now;lastPage=page;lastViewport=realPixels;lastStill=page}
  let cap=save.pro.limit;
  if(!driving&&page!=="replay")cap=min(cap||60,mobileGPU?30:60);
  if(cap&&!pendingCapture&&now+.6<deadline)return;
  const period=cap?1000/cap:0;
  deadline=now-deadline>period*1.25?now+period:deadline+period;
  let elapsed=max(0,(now-last)*.001);
  last=now;
  if(elapsed>.8&&driving){elapsed=.1;accumulator=0} // slow frame: skip the lost time, keep playing
  const dt=min(elapsed,.067),startTime=performance.now();
  R.info.reset();
  let physicsMS=0;
  if(driving){
    if(changed){hudTime=0;budget.monitorFrames=0;budget.monitorTime=0}
    padInput();
    if(page!=="drive")return;
    budgetStep(elapsed);
    // Keep elapsed time through normal dropped frames. Never simulate a long interruption.
    accumulator=min(accumulator+min(elapsed,.1),fixedStep*12);
    const steps=min(8,Math.floor((accumulator+1e-10)/fixedStep));
    const timerStart=save.pro.stats?performance.now():0;
    for(let j=0;j<steps&&page==="drive";j++){
      if(j===steps-1)previousFrame=pose(player,reusablePose);
      accumulator=max(0,accumulator-fixedStep);
      tick(fixedStep);
      if(page==="drive")recordPose();
    }
    if(timerStart)physicsMS=performance.now()-timerStart;
    if(page==="drive"){
      if(now-hudTime>=1000/30-.5){hud();hudTime=now}
      const changedGear=player.gear!==lastShift;
      if(changedGear||now-budget.lastAudio>=19){driveAudio(player,now*.001,dt);budget.lastAudio=now}
    }
  }else accumulator=0;
  const q=timeGPU();
  try{
    view.frame(now*.001,dt,viewPose(cl(accumulator/fixedStep),dt));
  }finally{if(q)gl.endQuery(timers.TIME_ELAPSED_EXT)}
  if(pendingCapture)exportFrame();
  if(now-budget.lastMix>80||changed){musicUpdate();budget.lastMix=now}
  if(!changed)meters(now,startTime,physicsMS,elapsed);
  prevPaint=now;
}
function nextFrame(now){
  try {
    loop(now);
  } catch (e) {
    console.error(e);
    if (!switching) {
      switching = true;
      showFailure(e);
    }
  }
}
R.setAnimationLoop(nextFrame);
travel(save.lastMap ?? 0);

