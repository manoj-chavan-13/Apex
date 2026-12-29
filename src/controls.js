const T = THREE,
  V = (...p) => new T.Vector3(...p),
  $ = (id) => document.getElementById(id),
  { sin, cos, abs, min, max, hypot, atan2, PI, sqrt } = Math,
  cl = (v, a = 0, b = 1) => min(b, max(a, v)),
  mix = (a, b, t) => a + (b - a) * t,
  dist = (a, b) => hypot(a.x - b.x, a.z - b.z),
  key = (x, z) => Math.floor(x / 64) * 10000 + Math.floor(z / 64),
  K = {};
let audio,
  A,
  seed = 18;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const maps = [
  [
    "Tokyo Midnight",
    "Japan · Shuto district",
    "Shiba Crossing",
    "Shinjuku Towers",
    0x54615f,
    2,
    3,
    2,
    9,
    78,
  ],
  [
    "Pacific Coast Highway",
    "United States · California",
    "Marina Bay",
    "Point Reyes",
    0x9a985e,
    18,
    2,
    0,
    8,
    34,
  ],
  [
    "Alpine Pass",
    "Switzerland · Bernese Alps",
    "Aare Village",
    "Summit Pass",
    0x68704f,
    49,
    2,
    0,
    5.6,
    20,
  ],
  [
    "Arabian Desert Highway",
    "UAE · Dubai hinterland",
    "Al Marmoom",
    "Hatta Foothills",
    0xc69a65,
    12,
    2,
    0,
    8,
    18,
  ],
  [
    "Greenhaven",
    "Forest & countryside",
    "Mill Farm",
    "Cedar Lake",
    0x648243,
    19,
    1,
    1,
    5,
    23,
  ],
  [
    "Northlight",
    "Arctic world",
    "Glacier Town",
    "Ice Lagoon",
    0xdbe8ee,
    30,
    1,
    4,
    6,
    19,
  ],
  [
    "Caldera",
    "Tropical island",
    "Port Azul",
    "Reef Point",
    0x527b39,
    20,
    1,
    0,
    7,
    27,
  ],
  [
    "Ironport",
    "Industrial city",
    "Freight Terminal",
    "Pier 12",
    0x757574,
    3,
    3,
    2,
    8,
    48,
  ],
  [
    "Bellacorte",
    "Historic town",
    "Market Square",
    "Castle Hill",
    0x89945b,
    22,
    2,
    0,
    4,
    25,
  ],
  [
    "Velocity Park",
    "Racing capital",
    "Pit Lane",
    "North Chicane",
    0x608440,
    10,
    2,
    1,
    8,
    0,
  ],
  ["Indian Grand Tour","India · Maharashtra","Khalapur","Pune Central",0x65753e,18,1,7,8.6,86],
];
const cars = [
  ["Raven S1", "Sport", 0, 67, 8.1, 1, 11, 1, "#eb3f21"],
  ["Vortex R", "Classic muscle", 700, 76, 9, 0.88, 10, 1.12, "#2076cc"],
  ["Spectre GT", "Sedan", 1300, 70, 7.6, 1.1, 12, 1.2, "#e2e7ed"],
  ["Apex R12", "Supercar", 3000, 96, 12, 1.2, 14, 0.88, "#ffc32b"],
  ["Terra V8", "SUV", 950, 58, 7, 0.9, 10, 1.42, "#668178"],
  ["Dune X", "Off-road", 1600, 62, 8.5, 0.94, 11, 1.55, "#e0a36b"],
  ["Astra HX", "Hypercar", 4500, 106, 13.6, 1.23, 15, 0.87, "#cf8924"],
  ["Terra RS", "Rally", 1900, 74, 9.8, 1.15, 13, 1.28, "#147b68"],
  ["Orion LM", "Race", 3650, 93, 12.5, 1.32, 15, 0.95, "#1147bd"],
  ["Hatch S", "Hot hatch", 450, 60, 7.7, 1.04, 11, 1.08, "#e1e6eb"],
  ["Sahyadri S", "Compact crossover", 580, 56, 6.3, 1.015, 10.7, 1.11, "#ef9341"],
];

const touchDevice =
  navigator.maxTouchPoints > 0 || matchMedia("(any-pointer:coarse)").matches;
const mobileGPU =
  touchDevice &&
  (Math.min(screen.width, screen.height) < 900 ||
    matchMedia("(pointer:coarse)").matches);
const canFull = () =>
  !!(
    (document.fullscreenEnabled &&
      document.documentElement.requestFullscreen) ||
    (document.webkitFullscreenEnabled &&
      document.documentElement.webkitRequestFullscreen)
  );
const nativeFull = () =>
  !!(document.fullscreenElement || document.webkitFullscreenElement);
const isFull = () =>
  nativeFull() || matchMedia("(display-mode: fullscreen)").matches;
const touchOn = () => save.touch === 1 || (save.touch === 0 && activeDevice==="touch");
const activeTouches = new Map(),
  held = {},
  sharedStick = { id: null, x: 0 };
let controlsAuto = false,
  ratioTrim = 1,
  budgetTime = 0,
  budgetFrames = 0;
function fullButton(short = false) {
  if (!canFull() && !isFull())
    return btn(
      short
        ? "⛶"
        : document.body.classList.contains("immersive")
          ? "Exit immersive view"
          : "Immersive view",
      "fullscreen",
      "",
      "expandView",
    );
  let label = isFull() ? "Exit full screen" : "Full screen";
  return (
    '<button class="expandView" title="' +
    label +
    '" aria-label="' +
    label +
    '" data-a="fullscreen">' +
    (short ? (isFull() ? "⊟" : "⛶") : label) +
    "</button>"
  );
}
function fullHelp() {
  let n = $("fullNote");
  if (!n) {
    n = document.createElement("div");
    n.id = "fullNote";
    document.body.append(n);
  }
  n.textContent =
    "This browser limits fullscreen. Try the browser’s full-screen command or open the hosted game from your home screen.";
  clearTimeout(n.wait);
  n.wait = setTimeout(() => n.remove(), 5800);
}
async function screenMode() {
  if (document.body.classList.contains("immersive")) return fallbackFull();
  try {
    if (nativeFull()) {
      screen.orientation?.unlock?.();
      await (document.exitFullscreen || document.webkitExitFullscreen).call(
        document,
      );
    } else if (canFull()) {
      let root = document.documentElement;
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      if (touchOn() && save.wide)
        try {
          await screen.orientation?.lock?.("landscape");
        } catch {}
    } else fallbackFull();
  } catch {
    fallbackFull();
  }
}
function fallbackFull() {
  let on = document.body.classList.toggle("immersive");
  if (on) {
    window.scrollTo(0, 1);
    fullHelp();
  }
  fitScreen();
}
function fitScreen() {
  if (!view) return;
  deferResize();
  for (let el of ui.querySelectorAll("button[data-a=fullscreen]")) {
    let s = document.body.classList.contains("immersive")
      ? "Exit immersive view"
      : nativeFull()
        ? "Exit full screen"
        : "Full screen";
    el.title = s;
    el.setAttribute("aria-label", s);
    if(!el.querySelector("svg"))el.textContent=el.textContent.length>3?s:nativeFull()?"⊟":"⛶";
  }
}
function touchOptions() {
  let s = ["Auto", "Always", "Off"][save.touch];
  return (
    '<h2>Touch & performance</h2><div class="optionRow">' +
    btn("Touch controls　" + s, "touchChoice", "touch") +
    btn(
      "Layout　" + (save.lefty ? "Left pedals" : "Right pedals"),
      "toggle",
      "lefty",
    ) +
    btn(
      "Controls　" + ["Compact", "Regular", "Large"][save.padSize],
      "touchChoice",
      "padSize",
    ) +
    btn(
      "Landscape in fullscreen　" + (save.wide ? "Prefer" : "Off"),
      "toggle",
      "wide",
    ) +
    btn("Adaptive graphics　" + (save.adapt ? "On" : "Off"), "adaptive") +
    "</div><p>Hold the tall pedal for throttle. The speed dial holds throttle until you brake. Hold the mirror for rear view. The sliders icon opens indicators, horn, lights and recovery.</p>"
  );
}
function inputs(){return drivePad()}
function switchCruise(value) {
  controlsAuto = value;
  let b = $("cruiseBtn");
  if (b) {
    b.classList.toggle("engaged", value);
    b.setAttribute("aria-pressed", String(value));
    b.title=value?"Disengage cruise":"Cruise throttle";
  }
}
let stickBounds=null;
function dropInput(){
  for(let k in K)delete K[k];
  analogue.axis=analogue.gas=analogue.brake=0;
  analogue.nos=analogue.hand=false;
  localLook=padView=lookAround.active=false;lookAround.id=null;
  tiltZero=null;tiltValue=0;dragState=null;
  clearTouches();
}
function clearTouches() {
  stickBounds=null;
  for(let [id,node] of activeTouches){
    if(node.hasPointerCapture?.(id))try{node.releasePointerCapture(id)}catch{}
  }
  activeTouches.clear();
  for (let k in held) delete held[k];
  sharedStick.id = null;
  sharedStick.x = 0;
  switchCruise(false);
  let el = $("stickSlot");
  if(el){el.style.setProperty("--slide","0px");el.style.setProperty("--twist","0rad")}
  ui.querySelectorAll(".pressed").forEach((el) =>
    el.classList.remove("pressed"),
  );
}
function stickMove(e) {
  let el = $("stickSlot");
  if (!el || sharedStick.id !== e.pointerId) return;
  if (save.pro.steering === 2) return wheelInput(e, el);
  let r = (stickBounds??=el.getBoundingClientRect()),
    v = cl((e.clientX - r.left - r.width / 2) / (r.width * 0.345), -1, 1);
  sharedStick.x = Math.sign(v) * Math.pow(cl((abs(v) - 0.045) / 0.955), 1.23);
  el.style.setProperty("--slide", v * r.width * 0.318 + "px");
}
function fingerDown(e) {
  let b = e.target.closest("[data-k],#stickSlot,[data-gear],[data-cruise]");
  if (!b || page !== "drive") return;
  e.preventDefault();
  if (!audio || audio.state === "suspended") sound();
  if (b.dataset.cruise) {
    switchCruise(!controlsAuto);
    return;
  }
  if (b.dataset.gear) {
    manualGear = cl(manualGear + Number(b.dataset.gear), 1, 6);
    return;
  }
  if (b.id === "stickSlot" && sharedStick.id !== null) return;
  try {
    b.setPointerCapture(e.pointerId);
  } catch {}
  activeTouches.set(e.pointerId, b);
  b.classList.add("pressed");
  if (b.id === "stickSlot") {
    stickBounds=b.getBoundingClientRect();
    sharedStick.id = e.pointerId;
    stickMove(e);
  } else {
    if (b.dataset.k === "KeyS") switchCruise(false);
    held[b.dataset.k] = true;
    if(b.dataset.k==="KeyB")localLook=true;
  }
}
function fingerUp(e) {
  let b = activeTouches.get(e.pointerId);
  if (!b) return;
  activeTouches.delete(e.pointerId);
  if (e.pointerId === sharedStick.id) {
    stickBounds=null;
    sharedStick.id = null;
    sharedStick.x = 0;
    b.style.setProperty("--twist", "0rad");
    b.style.setProperty("--slide", "0px");
  }
  if (![...activeTouches.values()].includes(b)) {
    b.classList.remove("pressed");
    if (b.dataset.k) delete held[b.dataset.k];
    if(b.dataset.k==="KeyB")localLook=false;
  }
}
function initDevice() {
  if (save.pro.steering === 3) {
    if (
      window.DeviceOrientationEvent &&
      typeof DeviceOrientationEvent.requestPermission !== "function"
    )
      window.addEventListener("deviceorientation", readTilt);
    else save.pro.steering = 0;
  }

  ui.onpointerdown = fingerDown;
  ui.addEventListener("pointermove", stickMove);
  for (let ev of ["lostpointercapture", "pointerup", "pointercancel"])
    window.addEventListener(ev, fingerUp, true);
  ui.addEventListener("contextmenu", (e) => {
    if (page === "drive" || e.target.closest(".dragcar")) e.preventDefault();
  });
  document.addEventListener("visibilitychange", () => {
    dropInput();resetPacing();
    if(document.hidden){
      if(page==="drive")act("page","pause");
      flushSave();musicUpdate();
      if(audio?.state==="running")audio.suspend().catch(()=>{});
      R.setAnimationLoop(null);
    }else{
      if(audio?.state==="suspended")audio.resume().catch(()=>{});
      R.setAnimationLoop(nextFrame);
    }
  });
  window.addEventListener("orientationchange", () => {
    clearTouches();
    setTimeout(fitScreen, 200);
  });
  for (let ev of ["fullscreenchange", "webkitfullscreenchange"])
    document.addEventListener(ev, () => {
      clearTouches();
      fitScreen();
    });
  window.visualViewport?.addEventListener("resize", fitScreen);
  window.addEventListener("keydown", (e) => {
    if (
      e.code === "KeyF" &&
      !e.repeat &&
      !rebind &&
      !e.ctrlKey &&
      !e.metaKey &&
      !["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
    ) {
      e.preventDefault();
      screenMode();
    }
  });
}

;
