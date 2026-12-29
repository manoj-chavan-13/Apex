function tex(f, rx, ry) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  f(c.getContext("2d", { willReadFrequently: true }));
  const t = new T.CanvasTexture(c);
  t.encoding = T.sRGBEncoding;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}
const noise = (x, base, cols, n) => {
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) {
    x.fillStyle = cols[i % cols.length];
    x.fillRect(
      Math.random() * 512,
      Math.random() * 512,
      2 + Math.random() * 3,
      2 + Math.random() * 3,
    );
  }
};
const levels = {
  master: 1,
  engine: 0.83,
  tires: 0.68,
  environment: 0.58,
  traffic: 0.65,
  impact: 0.8,
  ui: 0.6,
  music: 0.45,
};
let localSong = null,
  songURL = "",
  lastShift = 1,
  prevLoad = 0,
  lastImpact = -10,
  soundRunning = false;
function sound() {
  if (audio) {
    if(audio.state==="suspended")audio.resume().catch(()=>{});
    return;
  }
  try {
    const c = (audio = new (
      window.AudioContext || window.webkitAudioContext
    )({latencyHint:"interactive"}));
    function gain(out, value = 0) {
      let n = c.createGain();
      n.gain.value = value;
      n.connect(out);
      return n;
    }
    let limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 12;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.22;
    limiter.connect(c.destination);
    let master = gain(limiter, 0.74),
      play = gain(master),
      bus = {};
    for (let k of Object.keys(levels))
      if (k !== "master") bus[k] = gain(k === "ui" ? master : play, levels[k]);
    let noiseBuffer = c.createBuffer(
        1,
        Math.floor(c.sampleRate * 4.37),
        c.sampleRate,
      ),
      d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    function filter(f, q, type = "lowpass") {
      let a = c.createBiquadFilter();
      a.type = type;
      a.frequency.value = f;
      a.Q.value = q;
      return a;
    }
    function layer(out, f, q, type = "bandpass") {
      let l = gain(out),
        b = c.createBufferSource(),
        a = filter(f, q, type);
      b.buffer = noiseBuffer;
      b.loop = true;
      b.connect(a);
      a.connect(l);
      b.start(0, Math.random() * 3);
      return { l, a, b };
    }
    function tone(out, shape = "sine") {
      let l = gain(out),
        o = c.createOscillator();
      o.type = shape;
      o.connect(l);
      o.start();
      return { o, l };
    }
    let exhaust = filter(1000, 0.55);
    exhaust.connect(bus.engine);
    let motor = Array.from({ length: 6 }, () => tone(exhaust)),
      turbo = tone(bus.engine),
      turboAir = layer(bus.engine, 3600, 0.65),
      brake = layer(bus.tires, 1700, 5),
      scrub = layer(bus.tires, 480, 0.65),
      tread = layer(bus.tires, 400, 0.7),
      wind = layer(bus.environment, 350, 0.5, "lowpass"),
      weatherBed = layer(bus.environment, 3800, 0.8),
      scape = layer(bus.environment, 550, 0.72),
      rattle = layer(bus.engine, 135, 3),
      siren = tone(bus.traffic);
    let echo = c.createConvolver(),
      ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.37), c.sampleRate);
    for (let i = 0; i < 2; i++) {
      let d = ir.getChannelData(i);
      for (let j = 0; j < d.length; j++)
        d[j] =
          (Math.random() * 2 - 1) *
          Math.pow(1 - j / d.length, 4) *
          (j < c.sampleRate * 0.026 ? 0 : 1);
    }
    echo.buffer = ir;
    let verb = gain(play);
    bus.engine.connect(echo);
    bus.tires.connect(echo);
    bus.impact.connect(echo);
    echo.connect(verb);
    let others = Array.from({ length: 5 }, () => {
      let pan = c.createStereoPanner();
      pan.connect(bus.traffic);
      return {
        pan,
        motor: tone(pan, "triangle"),
        hiss: layer(pan, 880, 0.8),
        a: null,
      };
    });
    A = {
      master,
      play,
      bus,
      motor,
      turbo,
      turboAir,
      brake,
      scrub,
      tread,
      wind,
      weatherBed,
      rolling:{car:-1,bank:tone(exhaust),spray:layer(bus.tires,2570,.58),
        gravel:layer(bus.tires,740,.57),wet:0,lastVent:-1,lastStrike:-1,lastPool:-1},
      scape,
      rattle,
      siren,
      verb,
      others,
      exhaust,
      noiseBuffer,
      filter,
    };
    applyMix();
    if (localSong) connectSong();
  } catch (e) {
    audio = null;
    A = null;
    tell("Audio unavailable in this browser");
  }
}
function applyMix() {
  if (!A) return;
  let t = audio.currentTime;
  A.master.gain.setTargetAtTime(
    muted ? 0 : levels.master * 0.76 * options.master,
    t,
    0.028,
  );
  for (let [k, n] of Object.entries(A.bus))
    n.gain.setTargetAtTime(
      levels[k] *
        (k === "engine"
          ? options.engine
          : k === "environment"
            ? options.ambience
            : 1),
      t,
      0.028,
    );
}
function audioGate(on) {
  if (!A) return;
  soundRunning = on;
  A.play.gain.setTargetAtTime(on ? 1 : 0, audio.currentTime, 0.021);
  if (localSong) {
    if (on) localSong.play().catch(() => {});
    else localSong.pause();
  }
}
function connectSong() {
  if (!A || !localSong || localSong.linked) return;
  let src = audio.createMediaElementSource(localSong);
  src.connect(A.bus.music);
  localSong.linked = src;
}
function selectTrack(file) {
  if (!file) return;
  sound();
  if (localSong) {
    localSong.pause();
    localSong.linked?.disconnect();
    URL.revokeObjectURL(songURL);
  }
  songURL = URL.createObjectURL(file);
  localSong = new Audio(songURL);
  localSong.loop = true;
  localSong.title = file.name;
  connectSong();
  if ($("trackName")) $("trackName").textContent = file.name;
}
let oneShots=0;
function burst(category, hz, dur, amount, q = 0.9, kind = "bandpass", stereo=0) {
  if(!A?.bus?.[category])return;
  if (!A || muted) return;
  if(oneShots>=14||audio.state!=="running")return;oneShots++;
  let t = audio.currentTime,
    n = audio.createBufferSource(),
    v = audio.createGain(),
    f = A.filter(hz, q, kind);
  n.buffer = A.noiseBuffer;
  n.connect(f);
  f.connect(v);
  const pan=stereo&&audio.createStereoPanner?audio.createStereoPanner():null;
  if(pan){pan.pan.value=cl(stereo,-1,1);v.connect(pan);pan.connect(A.bus[category])}
  else v.connect(A.bus[category]);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(max(0.001, amount), t + 0.004);
  v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.start(t, Math.random() * 2);
  n.stop(t + dur + 0.01);
  n.onended = () => {
    oneShots--;pan?.disconnect();
    n.disconnect();
    v.disconnect();
    f.disconnect();
  };
}
function hitSound(speed, kind) {
  if (!A || audio.currentTime - lastImpact < 0.105) return;
  lastImpact = audio.currentTime;
  let w = cl(speed / 28, 0.06, 1);
  burst(
    "impact",
    kind === "Tree" ? 120 : kind === "Building" ? 86 : 166,
    0.23 + w * 0.57,
    w * 2.3,
    0.85,
    "lowpass",
  );
  burst(
    "impact",
    kind === "Guardrail" ? 1650 : kind === "Vehicle" ? 660 : 355,
    0.17 + w * 0.43,
    w * 0.9,
    1.3,
  );
  if (speed > 21) burst("impact", 5650, 0.75, 0.49 * w, 1.1);
}
const engineSets = [
  [4, 1.16, 0.92, 0.38],
  [8, 0.78, 1.38, 0.62],
  [6, 0.84, 0.84, 0.28],
  [10, 1.27, 1.04, 0.5],
  [6, 0.71, 1.12, 0.61],
  [8, 0.67, 1.26, 0.64],
  [12, 1.39, 1.03, 0.43],
  [4, 1.03, 1.03, 0.74],
  [8, 1.48, 1.22, 0.71],
  [4, 1.26, 0.83, 0.3],
  [3,1.29,0.83,0.38],
];
const smallAudioList=[];let nextSpatialRefresh=-1;
function driveAudio(p, t, dt) {
  if (!A) return;
  let on = !muted && page === "drive" && game && !game.over;
  if (!!on !== soundRunning) audioGate(!!on);
  if (!on) return;
  let at = audio.currentTime,
    set = (p, v, k = 0.054) => p.setTargetAtTime(v, at, k),
    vol = (n, v) => set(n.l.gain, v),
    freq = (n, v) => set(n.o.frequency, v, 0.032);
  let [cyl, bright, bass, throat] = engineSets[save.car],
    v = hypot(p.vx, p.vz),
    rpm = p.rpm,
    r = cl(rpm / (p.spec?.rpm||7800)),
    load = cl(
      (p.throttle || 0) * (0.72 + 0.28 * (1 - r)) +
        0.13 * cl((p.accel || 0) / 8),
    ),
    pulse =
      ((rpm * cyl) / 120) * (1 + 0.003 * sin(t * 19) + 0.0025 * sin(t * 33)),
    coast = !p.throttle && v > 10,
    shift = p.shift > 0,
    level =
      (0.06 + 0.091 * load + 0.04 * r + (coast ? 0.02 : 0)) *
      (shift ? 0.32 : 1);
  let amps = [
    bass * 0.58,
    1,
    0.5 * bright,
    0.29 * bright,
    0.22 * throat,
    0.14 * load,
  ];
  A.motor.forEach((x, i) => {
    freq(x, max(24, pulse * [0.5, 1, 2, 3, 4.012, 6][i]));
    vol(x, level * amps[i]);
  });
  set(A.exhaust.frequency, 330 + bright * (r * 2100 + load * 1800));
  if (p.boost && !p.wasBoost) burst("engine", 1250, 0.49, 0.34);
  p.wasBoost = p.boost;
  let turbo = spec(save.car)[4];
  freq(A.turbo, 680 + 2100 * r);
  vol(A.turbo, (p.boost ? 0.019 : 0.003 * turbo) * r * load);
  vol(A.turboAir, (p.boost ? 0.094 : 0.014 * turbo) * load * r);
  if (lastShift !== p.gear) {
    burst("engine", lastShift < p.gear ? 178 : 293, 0.14, 0.31);
    if (turbo && lastShift < p.gear) burst("engine", 3100, 0.27, 0.076 * turbo);
    lastShift = p.gear;
  }
  if (prevLoad > 0.52 && load < 0.05 && r > 0.59 && throat > 0.38)
    burst("engine", 140, 0.12, 0.55, 1.7);
  physicalMix(p,r,load,v,t,vol,freq,set);
  prevLoad = load;
  let s = p.surface || "Asphalt",
    mixes = {
      Asphalt: [640, 0.065],
      Gravel: [1440, 0.23],
      Mud: [245, 0.32],
      Snow: [980, 0.13],
      Ice: [1750, 0.088],
      Sand: [390, 0.17],
      Stone: [430, 0.19],
      "Wet asphalt": [2440, 0.165],
    },
    [hz, levelT] = mixes[s] || mixes.Asphalt,
    roll = cl(v / 36),
    slip = max(p.scrub||0,cl((abs(p.sideSlip || 0) - .7)/7))*cl(v/9);
  set(A.tread.a.frequency, hz * (0.6 + roll));
  vol(
    A.tread,
    levelT*(p.air>.03?0:roll)*(s === "Stone" ? 1 + 0.37 * sin(game.trip * 16) : 1),
  );
  set(
    A.brake.a.frequency,
    1030 + 560 * slip + 170 * sin(t * 21) + 45 * sin(t * 41),
  );
  vol(A.brake, (slip * 0.235 + cl(-(p.accel || 0) / 12) * 0.052) * cl(v / 10));
  vol(A.scrub, cl(v / 20) * (0.022 * abs(p.steer) + 0.15 * slip));
  vol(A.rattle, cl((58 - p.engine) / 58) * (0.09 + r * 0.17));
  let road = near(p.x, p.z),
    inTunnel =
      !!road.e && road.d<road.e.w+1 && tunnelAt(road.e,road.s);
  mechanicalAmbience(p,t,road,inTunnel);
  set(A.verb.gain, inTunnel ? 0.49 : 0.015, 0.16);
  let wind = cl(v / 82),
    storm = weather === 4 || weather===8;
  vol(A.wind, 0.38 * wind * wind + (storm ? 0.16 : 0));
  set(A.wind.a.frequency, 200 + wind * 850);
  set(A.weatherBed.a.frequency, id === 5 ? 1100 : id === 3 ? 690 : 3400);
  vol(
    A.weatherBed,
    (skyState.water * 0.14 + skyState.dust * 0.11 + skyState.ice * 0.04) *
      (inTunnel ? 0.18 : 1),
  );
  let shore = [1, 6].includes(id) || id===10 && p.x < -1200,
    woods = [2, 4].includes(id) || id===10 && p.x>=0 && p.x<1100;
  set(
    A.scape.a.frequency,
    [260, 620, 980, 320, 1650, 860, 480, 149, 380, 460, 545][id],
  );
  vol(
    A.scape,
    (shore
      ? 0.055 + 0.034 * sin(t * 0.75)
      : woods
        ? 0.021 + 0.009 * sin(t * 0.42)
        : id === 7
          ? 0.067
          : 0.026) * (inTunnel ? 0.19 : 1),
  );
  let close=smallAudioList;
  if(t>nextSpatialRefresh||!close.length){
    nextSpatialRefresh=t+.10;close.length=0;
    for(let a of trafficGrid.actors)if(a!==player&&!a.done&&!a.sleeping&&dist2(p,a)<12100)close.push(a);
    if(game.police)close.push(game.police);
    close.sort((a,b)=>dist2(p,a)-dist2(p,b));
    if(close.length>5)close.length=5;
  }
  for (let ch of A.others) {
    if (!close.includes(ch.a)) ch.a = null;
  }
  for (let a of close)
    if (!A.others.some((ch) => ch.a === a)) {
      let ch = A.others.find((ch) => !ch.a);
      if (ch) ch.a = a;
    }
  for (let ch of A.others) {
    let a = ch.a;
    if (!a) {
      vol(ch.motor, 0);
      vol(ch.hiss, 0);
      continue;
    }
    let d = max(1, dist(a, p)),
      dx = (a.x - p.x) / d,
      dz = (a.z - p.z) / d,
      radial =
        (sin(a.ang||0)*(a.dir??1)*(a.v||0)-p.vx)*dx+
        (cos(a.ang||0)*(a.dir??1)*(a.v||0)-p.vz)*dz,
      att = 1 / (1 + (d / 13) ** 1.65);
    set(ch.pan.pan, cl(-cos(p.yaw) * dx + sin(p.yaw) * dz, -1, 1));
    freq(
      ch.motor,
      ([72,36,44,123,161][a.kind||0]) * (1 + (a.v||0) / 16) * cl(343 / (343 + radial), 0.72, 1.4),
    );
    vol(ch.motor, (a.kind===4?.061:a.kind===1?.106:.079) * att);
    vol(ch.hiss, 0.12 * att * cl((a.v||0) / 27));
  }
  freq(A.siren, 690 + 265 * sin(t * 5));
  vol(A.siren, game.police ? 0.047 / (1 + game.police.margin / 35) : 0);
}
function mixer() {
  return (
    "<h2>Audio mix</h2>" +
    Object.keys(levels)
      .map(
        (k) =>
          '<label class="audioRange"><span>' +
          ({
            ui: "Interface",
            impact: "Collisions",
            environment: "Environment",
          }[k] || k.charAt(0).toUpperCase() + k.slice(1)) +
          '</span><input type="range" min="0" max="100" data-level="' +
          k +
          '" value="' +
          Math.round(levels[k] * 100) +
          '"><output>' +
          Math.round(levels[k] * 100) +
          "%</output></label>",
      )
      .join("") +
    '<p>Local driving music · <span id="trackName"></span></p><input type="file" accept="audio/*" id="musicFile"><p>Selecting a file replaces the original score for this session. Local tracks play only during a drive.</p>'
  );
}

// Short, event-driven sounds use the existing mixer and share its audio context.
function mechanicalAmbience(p,t,road,inTunnel){
  if(!A||muted||page!=='drive')return;
  let k=game;
  if(k.fadingWeather==null){k.fadingWeather=t;k.nextChirp=t+2;k.nextCar=t+4;k.nextClack=t;}
  if(signalMode && t>k.nextClack){
    k.nextClack=t+.318; burst('engine',1200,.046,.13,2.8);
  }
  if(p.temperature>110&&t>(k.overheatWarn||0)){
    k.overheatWarn=t+4;fxTone(1225,1225,.09,0,.055);
  }
  if(road.e?.table && abs(road.s-road.e.table)<1.8 && t>(k.bumpAt||0)&&abs(p.v)>2){
    k.bumpAt=t+.6;
    burst('tires',128,.16,.08+cl(abs(p.v)/32)*.4,1.8,'lowpass');
  }
  if(inTunnel)return;
  if(t>k.nextChirp){
    k.nextChirp=t+3+Math.random()*9;
    if((id===2||id===4||id===6||id===10&&p.x>0)&&time!==3&&skyState.water<.45&&abs(p.v)<13){
      let a=audio.createOscillator(),b=audio.createGain(),c=audio.createStereoPanner();
      const now=audio.currentTime;
      c.pan.value=Math.random()*1.6-.8;a.connect(b);b.connect(c);c.connect(A.bus.environment);
      for(let j=0;j<3;j++){
        let u=now+j*.153;
        a.frequency.setValueAtTime(2290+240*j,u);
        a.frequency.exponentialRampToValueAtTime(3600-327*j,u+.108);
        b.gain.setValueAtTime(.00001,u);b.gain.exponentialRampToValueAtTime(.011,u+.042);b.gain.exponentialRampToValueAtTime(.00001,u+.117);
      }
      a.start();a.stop(now+.5);a.onended=()=>{a.disconnect();b.disconnect();c.disconnect()};
    }
  }
  if(t>k.nextCar){
    k.nextCar=t+4+Math.random()*7;
    if([10,0,7].includes(id)){
      let a=traffic.find(o=>o.braking&&dist(p,o)<45);
      if(a){
        let d=dist(p,a);
        playMotorNote(A.bus.traffic,a.kind===3?573:366,[[.12,.98]],.173,.034/(1+d/15),'triangle');
      }
    }
  }
}

;

// A short impulse train models the uneven pressure pulses of individual banks.
// These harmonics come from firing intervals, without sampled engine loops.
function exhaustModel(context,profile,cylinders){
  const real=new Float32Array(25),imag=new Float32Array(25);
  const offset=[.023,.16,.047,.028,.071,.092,.019,.12,.012,.036,.064][profile]||.045;
  for(let h=1;h<real.length;h++){
    const decay=Math.exp(-h/(cylinders+3))*.76;
    for(let k=0;k<cylinders;k++){
      const phase=2*PI*h*(k+offset*(k%2?1:-1))/cylinders;
      const gain=decay*(1+.07*sin(k*3.4+profile))/cylinders;
      real[h]+=cos(phase)*gain;imag[h]+=sin(phase)*gain;
    }
  }
  return context.createPeriodicWave(real,imag);
}
function physicalMix(p,r,load,speed,t,vol,freq,set){
  const pack=A.rolling;
  const cylinders=engineSets[save.car][0];
  if(pack.car!==save.car){
    pack.car=save.car;
    pack.bank.o.setPeriodicWave(exhaustModel(audio,save.car,cylinders));
  }
  freq(pack.bank,max(7,p.rpm/120));
  const revCut=p.rpm>(p.spec?.rpm||8100)?(.5+.45*sin(68*t)):1;
  vol(pack.bank,(.042+.057*load+.026*r)*(p.shift>0?.23:1)*revCut*(p.engine>0?1:0));
  const wet=p.tyreSpray||0,air=p.air>.03;
  const speedMix=cl(speed/39);
  set(pack.spray.a.frequency,1560+2810*speedMix);
  vol(pack.spray,air?0:speedMix*wet*(.116+.132*speedMix));
  const loadChange=cl((prevLoad-load)*2);
  if(loadChange>.38&&r>.4&&spec(save.car)[4]&&t>pack.lastVent+.51){
    pack.lastVent=t;burst('engine',2730,.19,.108*loadChange,1.72);
  }
  let loudest=0,side=0,dirt=0;
  if(p.contact)for(let i=0;i<4;i++){
    const o=p.contact[i];
    if(o.load<75)continue;
    const kick=max(o.bump||0,cl(abs(o.rate)*.46));
    if(kick>loudest){loudest=kick;side=i%2?-1:1}
    if(o.loose)dirt+=.25;
  }
  vol(pack.gravel,dirt*speedMix*(.048+.11*loudest));
  set(pack.gravel.a.frequency,620+cl(speed/28)*935);
  if(loudest>.31&&t>pack.lastStrike+.108&&!air&&speed>2.8){
    pack.lastStrike=t;
    burst("tires",93+54*loudest,.102,.37*loudest,1.68,"lowpass",side*.7);
    if(dirt>.1)burst("tires",1560,.146,.19*loudest*dirt,1.4,"bandpass",side*.56);
  }
  if(wet-pack.wet>.075&&t>pack.lastPool+.22&&speed>6){
    pack.lastPool=t;burst("tires",3310,.265,.23*wet*speedMix,.56);
  }
  pack.wet=wet;
}

