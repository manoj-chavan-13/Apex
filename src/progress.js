function fxTone(from, to, length, delay = 0, amount = 0.071) {
  if (!A || muted) return;
  let t = audio.currentTime + delay,
    o = audio.createOscillator(),
    m = audio.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  m.gain.setValueAtTime(0.0001, t);
  m.gain.exponentialRampToValueAtTime(amount, t + 0.008);
  m.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(m);
  m.connect(A.bus.ui);
  o.start(t);
  o.stop(t + length + 0.02);
  o.onended = () => {
    o.disconnect();
    m.disconnect();
  };
}
const achievements = [
  ["First victory", "Win an event", () => save.wins >= 1, 150],
  ["Speed demon", "Reach 180 km/h", () => save.stats.peak >= 180, 200],
  ["Perfect driver", "Finish a clean event", () => save.clean > 0, 180],
  [
    "Drift master",
    "Slide for 500 m in total",
    () => save.driftTotal >= 500,
    350,
  ],
  [
    "Road explorer",
    "Discover 20 places",
    () =>
      Object.values(save.seen).reduce((n, v) => n + max(0, v.length - 1), 0) >=
      20,
    350,
  ],
  ["Marathon racer", "Drive 42.2 km", () => save.stats.km >= 42.195, 500],
  ["Collector", "Own four vehicles", () => save.own.length >= 4, 300],
  [
    "Summit champion",
    "Finish every tour stage",
    () => save.series.length >= tourOrder.length,
    1500,
  ],
];
function grant(g, cr, xp, why) {
  save.coins += cr;
  save.xp += xp;
  if (g) {
    g.earned += cr;
    g.xpEarned += xp;
    if (why) g.recap.push(why + "  +" + (cr ? cr + " CR" : xp + " XP"));
  }
  let l = level();
  if (l > save.paidLevel) {
    let amount = (l - save.paidLevel) * 250;
    save.paidLevel = l;
    save.coins += amount;
    if (g) {
      g.earned += amount;
      g.recap.push("Level " + l + "  +" + amount + " CR");
    } else tell("Level " + l + "  ·  +" + amount + " CR");
  }
}
function badges(g) {
  for (let [i, [title, desc, reached, cr]] of achievements.entries())
    if (!save.badges.includes(i) && reached()) {
      save.badges.push(i);
      grant(g, cr, 75, title);
      tell(title + "   +" + cr + " CR  /  +75 XP");
      keep();
    }
}
function claim(i) {
  if (!save.pending) return;
  save.pending = false;
  save.numberOfCards++;
  let g = game?.won ? game : null;
  if (i === 0) grant(g, 200, 0, "Purse");
  else if (i === 1) grant(g, 0, 300, "Driver XP");
  else save.boostReserve = 35;
  if (g) g.card = i;
  keep();
  fxTone(610, 1390, 0.25);
}
function finish(reason, win = false) {
  let g = game;
  if (g.over) return;
  g.over = reason;
  g.outTime = performance.now() / 1000;
  let finished = g.ix === g.path.length && g.mode > 0,
    position = g.rivals.length
      ? finished
        ? 1 + g.rivals.filter((x) => x.done && !x.out).length
        : rank(g)
      : 0;
  g.finalPlace = position;
  g.won = win && position <= 1;
  g.classified = finished && position > 1 && win;
  if (g.splits?.length) {
    let k = id + "-" + g.mode;
    save.laps[k] = min(save.laps[k] || Infinity, ...g.splits);
  }
  if (g.classified) g.over = "Finished in position " + position;
  if (!g.won) save.stats.losses++;
  player.v = player.vx = player.vz = player.rpm = 0;
  player.boost = false;
  if (g.won || g.classified) {
    addStanding(g);
    let k = [id, g.mode, g.target].join("-"),
      previous = save.bestTimes[k];
    g.record = !previous || g.t < previous;
    save.bestTimes[k] = min(previous || Infinity, g.t);
    let place = position ? [0, 250, 150, 80, 40][position] : 0,
      base = 250 + Math.round(g.length * 0.09);
    if (g.classified) base = Math.round(base * 0.38);
    let tier = [0.9, 1, 1.2][g.difficulty];
    grant(g, Math.round(base * tier), g.won ? 300 : 120, "Finish");
    if (place) grant(g, place, 0, "Position " + position);
    if (!g.hits && !g.recovered) {
      save.clean++;
      grant(g, 100, 30, "Clean drive");
    }
    if (g.peak >= 150)
      grant(g, min(150, Math.floor(g.peak * 0.4)), 15, "Top speed");
    if (g.drift > 25)
      grant(g, min(200, Math.floor(g.drift * 0.45)), 15, "Drift");
    if (g.won) {
      save.wins++;
      if (save.day !== new Date().toDateString()) {
        save.day = new Date().toDateString();
        grant(g, 150, 65, "Daily win");
      }
      if (
        g.mode === 17 &&
        !save.series.includes(id) &&
        tourOrder.indexOf(id) <= save.series.length
      ) {
        save.series.push(id);
        grant(g, 500, 220, "Tour stage " + save.series.length);
        if (save.series.length === 3 && !save.own.includes(7)) {
          save.own.push(7);
          g.recap.push("Terra RS unlocked");
        }
        if(save.series.length===11){grant(g,1500,500,"Maharashtra finale"); if(!save.own.includes(10)){save.own.push(10);g.recap.push("Sahyadri S unlocked")}}
        if (save.series.length === 10 && !save.own.includes(6)) {
          save.own.push(6);
          g.recap.push("Astra HX unlocked");
        }
      }
      if (save.pending) claim(0);
      save.pending = true;
    }
  }
  badges(g);
  keep();
  page = "end";
  audioGate(false);
  if (g.won) {
    fxTone(315, 1210, 0.49);
    burst("ui", 3000, 0.44, 0.089);
  } else {
    fxTone(245, 61, 0.72);
    burst("ui", 148, 0.65, 0.14);
  }
  drawUI();
}
function seasonUpdate(g, dt) {
  if (g.t < 0) return;
  if (g.checkAt <= g.t) {
    g.checkAt = g.t + 1.2;
    badges(g);
    if (g.t >= g.saveAt) {
      g.saveAt = g.t + 18;
      park();
      keep();
    }
  }
  if (save.autoSky && g.mode === 0 && g.t >= g.nextSky) {
    const choices=id===10?[0,1,2,3,4,7,8]:id===3?[0,1,6]:[2,5].includes(id)?[0,1,3,5,7]:[0,1,2,3,4,7];
    weather=choices[(choices.indexOf(weather)+1+Math.floor(rand()*3))%choices.length];
    g.nextSky += 120 + rand() * 125;
    tell(map[0] + "  /  " + weatherNames[weather]);
  }
}

;
