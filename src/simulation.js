// SI units, yaw measured from +Z towards +X. Positive lateral force acts left.
// kg, N·m, redline, front drive fraction, wheelbase, front static load, CG height,
// Cd*A, wheel radius, corner spring rate in kN/m, damper ratio, final drive.
const platforms = [
  [1375, 411, 7410, 0, 2.64, 0.51, 0.47, 0.62, 0.34, 33, 0.38, 3.57],
  [1780, 618, 6800, 0, 2.84, 0.55, 0.55, 0.77, 0.36, 39, 0.32, 3.45],
  [1685, 465, 6900, 0.48, 2.88, 0.55, 0.53, 0.63, 0.35, 36, 0.41, 3.63],
  [1430, 752, 8380, 0.3, 2.71, 0.42, 0.406, 0.61, 0.348, 49, 0.42, 3.23],
  [2210, 505, 6360, 0.54, 2.97, 0.56, 0.78, 0.96, 0.39, 37, 0.31, 3.97],
  [1990, 551, 6680, 0.5, 2.86, 0.52, 0.77, 1.03, 0.429, 32, 0.36, 4.4],
  [1495, 944, 8850, 0.34, 2.78, 0.44, 0.39, 0.6, 0.354, 58, 0.46, 3.17],
  [1390, 467, 7800, 0.48, 2.58, 0.54, 0.52, 0.73, 0.347, 39, 0.4, 3.96],
  [1160, 671, 8700, 0, 2.69, 0.44, 0.37, 0.74, 0.338, 61, 0.48, 3.57],
  [1215, 289, 6910, 1, 2.55, 0.62, 0.54, 0.68, 0.316, 29, 0.35, 3.79],
  [1255,232,6500,1,2.6,0.6,0.575,0.74,0.325,32,0.38,4.14],
];
const ratios = [3.39, 2.21, 1.62, 1.25, 1.01, 0.82],
  gravity = 9.81;
function buildSpec(i) {
  let [
      mass,
      torque,
      rpm,
      drive,
      L,
      bias,
      cg,
      drag,
      radius,
      spring,
      damp,
      final,
    ] = platforms[i],
    s = style(i),
    u = spec(i);
  mass *= 1 - 0.037 * u[6];
  torque *= 1 + 0.073 * u[0] + 0.053 * u[4] + 0.028 * u[8];
  rpm += 110 * u[8];
  cg += (s.ride || 0) === 1 ? -0.035 : s.ride === 2 ? 0.055 : 0;
  return {
    mass,
    torque,
    rpm,
    drive,
    L,
    bias,
    cg,
    drag: drag * (1 - 0.022 * (s.aero || 0)),
    radius,
    spring: spring * 1000 * (1 + 0.14 * u[3]),
    damp: damp + 0.025 * u[3],
    final,
    down: (i === 8 ? 0.98 : i === 6 ? 0.56 : 0.14) + 0.08 * (s.aero || 0),
    vmax: cars[i][3] + 3 * u[0] + 1.8 * u[8],
    inertia: mass * (L * L + 1.72 * 1.72) * 0.162,
    tyre: s.compound || 0,
    grip: cars[i][5] * (1 + 0.06 * u[1] + 0.019 * u[7]),
    braking: cars[i][6] + u[2],
    diff: u[7],
    shift: 0.24 - u[5] * 0.045,
  };
}
function powerCurve(f) {
  return cl(0.55 + 0.44 * sin(PI * 0.81 * cl(f)) + 0.018 * cl(f), 0.52, 1);
}
function hpOf(q) {
  let best = 0;
  for (let i = 1; i <= 100; i++)
    best = max(best, (powerCurve(i / 100) * q.torque * q.rpm * i) / 100 / 7121);
  return Math.round(best);
}
function chassis(p) {
  let q = buildSpec(save.car);
  p.spec = q;
  p.vy = p.yawRate = p.rollRate = p.heave = p.damper = p.air = p.spin = 0;
  p.wheelArc = 0;
  p.contact = Array.from({ length: 4 }, () => ({
    phase:0,omega:0,heat:0,
    y: 0,
    rate: 0,
    load: 0,
    slip: 0,
  }));
  p.ax = p.ay = p.jolt = p.tyreSpray = p.scrub = 0;
  p.grime ??= 0;
  p.align = p.align || 0;
  p.crush = p.crush || [0, 0, 0, 0];
  p.lastFloor = p.y;
  p.dents??=[]; p.corners??=[0,0,0,0];
  p.hydraulic??=1;p.coolant??=1;p.temperature??=78;
  p.cancelSignal=false;
  p.shift = 0;
  p.rollover = null;
  p.lockReverse = 0;
}
function groundContact(x, z, r) {
  if (!r) r = near(x, z);
  if (r.e && r.d < r.e.w + 0.46) {
    let offset = (x - r.x) * -cos(r.ang) + (z - r.z) * sin(r.ang);
    return ground(x, z) + offset * arcBank(r.e, r.s)+speedTable(r.e,r.s);
  }
  const h=land(x,z)-.054;
  return id===5?max(sea()-.063,h):h;
}
const floorOffsets=new Float64Array(4),wheelRoad={},centreRoad={},gateRoad={};
const compounds=[[1,1,1,1],[1.095,.78,.77,.66],[.95,1.18,.9,.95],[.87,1.01,1.37,1.45]];
const gripBase={Grass:.58,Ford:.39,Ice:.2,Snow:.54,Sand:.44,Gravel:.7,Mud:.43,Stone:.87,Asphalt:1.08};
function driveStep(p, g, dt) {
  if (!p.spec) chassis(p);
  let q = p.spec,
    c = cars[save.car],
    r = near(p.x,p.z,centreRoad),
    on = !!r.e && r.d <= r.e.w,
    trail = on && r.e.kind === "dirt",
    ice = id === 5 && !on && river(p.x, p.z) < 0;
  let f = sin(p.yaw),
    h = cos(p.yaw),
    v = p.vx * f + p.vz * h,
    l = p.vx * h - p.vz * f,
    s = abs(v);
  let gas = K.KeyW || K.ArrowUp || held.KeyW || controlsAuto ? 1 : analogue.gas,
    br = K.KeyS || K.ArrowDown || held.KeyS ? 1 : analogue.brake,
    hand = K.Space || held.Space || analogue.hand;
  let turn =
    sharedStick.id !== null
      ? sharedStick.x
      : cl(
          +!!(K.KeyD || K.ArrowRight || held.KeyD) -
            +!!(K.KeyA || K.ArrowLeft || held.KeyA) +
            analogue.axis +
            tiltInput(),
          -1,
          1,
        );
  let boost = !!(
    (K.ShiftLeft || K.ShiftRight || held.ShiftLeft || analogue.nos) &&
    p.n > 0 &&
    gas &&
    !br &&
    p.engine > 20
  );
  p.hit = max(0, p.hit - 2.4 * dt);
  p.shift = max(0, p.shift - dt);
  p.boost = boost;
  p.road = on;
  p.sideSlip = l;
  p.hand = !!hand;
  p.brake = !!(br || hand);
  let rain = cl(skyState.film??skyState.water),
    snow = cl(skyState.ice),
    wet = rain > 0.15;
  p.inBore=on&&tunnelAt(r.e,r.s);
  if(p.inBore)rain*=.27;
  p.surface = ice
    ? "Ice"
    : id === 5 || snow > 0.6
      ? "Snow"
      : !on || trail
        ? id === 3
          ? "Sand"
          : wet
            ? "Mud"
            : "Gravel"
        : id === 8
          ? "Stone"
          : wet
            ? "Wet asphalt"
            : "Asphalt";
  let mu=0;
  const tread=compounds[q.tyre]||compounds[0];
  let controls = save.pro,
    arcade = !controls.sim,
    steeringHelp = arcade || options.assist || controls.steerAssist;
  let fwd = q.L * (1 - q.bias),
    back = q.L * q.bias;
  let heights=floorOffsets, camber=on?arcBank(r.e,r.s):0,
    floor = groundContact(p.x, p.z, r),
    fd = 0,
    bank = 0;
  for (let j = 0; j < 4; j++) {
    let a = j < 2 ? fwd : -back,
      b = j % 2 ? 0.81 : -0.81,
      wx = p.x + f * a + h * b,
      wz = p.z + h * a - f * b;
    const track=near(wx,wz,wheelRoad);
    const o=p.contact[j];
    let y=groundContact(wx,wz,track);
    o.worldX=wx;o.worldZ=wz;o.groundY=y;
    y+=readTyreSurface(o,wx,wz,track,p.inBore,s,dt);
    heights[j]=cl(y-floor,-.82,.82);
    o.delta=heights[j];
    fd += ((j < 2 ? 1 : -1) * heights[j]) / (q.L * 2);
    bank += ((j % 2 ? 1 : -1) * heights[j]) / 3.24;
  }
  if(on&&isFord(r.e,p.x,p.z))p.surface="Ford";
  else if(!on&&!ice&&snow<.6)p.surface=id===0&&p.x>1086?"Sand":wet?"Mud":"Grass";
  let climb = cl(fd, -0.48, 0.48),
    inAir = p.air > 0.026;
  let intendedSteer = turn * options.steer,
    scale = steeringHelp
      ? min(0.587, 0.0135 + (q.L * 13.2) / (v * v + 53))
      : min(0.615, 0.044 + (q.L * 18) / (v * v + 61));
  p.steer = mix(
    p.steer,
    cl(intendedSteer, -1, 1),
    -Math.expm1(-dt*(turn?Math.sign(turn)!==Math.sign(p.steer)?15:10.8:15.6)),
  );
  let wheel = -p.steer * scale + p.align * 0.038;
  p.wheelSteer = wheel;
  if (br && s < 0.33 && !gas) p.lockReverse += dt;
  else if (!br || v > 0.33) p.lockReverse = 0;
  let reverse = br && v <= 0.24 && !gas && (v < -0.06 || p.lockReverse > 0.23);
  let gear = reverse ? -1 : options.manual ? manualGear : max(1, p.gear),
    rpmAt = (k) => (s / (2 * PI * q.radius)) * 60 * q.final * ratios[k - 1];
  if (!options.manual && !reverse && p.shift <= 0) {
    if (gear < 6 && rpmAt(gear) > q.rpm * 0.948) gear++;
    else if (
      gear > 1 &&
      rpmAt(gear) < q.rpm * (gas ? 0.46 : 0.3) &&
      rpmAt(gear - 1) < q.rpm * 0.9
    )
      gear--;
  }
  if (p.gear !== gear && p.shift === 0) {
    p.gear = gear;
    p.shift = q.shift;
  }
  let ratio = q.final * (p.gear < 0 ? 3.14 : ratios[p.gear - 1]),
    throttle = reverse ? br * 0.56 : gas;
  p.rpm = mix(
    p.rpm,
    cl(
      max(
        875 + (s < 5 ? throttle * 1475 : 0),
        (s * ratio * 60) / (PI * 2 * q.radius) + p.spin * 1550,
      ),
      875,
      q.rpm + 190,
    ),
    cl(dt * 17),
  );
  p.throttle = throttle;
  coolingModel(p,dt,s); if(g.over)return 0;
  let thrust =
    ((throttle * q.torque * powerCurve(p.rpm / q.rpm) * ratio * 0.91) /
      q.radius) *
    (p.shift > 0 ? 0.16 : 1) *
    (reverse ? -1 : 1) *
    (boost ? 1.57 : 1) *
    (0.29 + 0.0071 * p.engine)*(1-.65*cl((p.temperature-105)/31));
  if (p.rpm > q.rpm || v > q.vmax + (boost ? 16 : 0) || (v < -13 && reverse))
    thrust = 0;
  let stop = (!reverse && br > 0) || (gas && v < -0.22) ? br || gas : 0;
  if (stop && !hand) thrust = 0;
  let drag = 0.6125 * q.drag * v * s,
    rr =
      s < 0.02
        ? 0
        : Math.sign(v) *
          q.mass *
          gravity *
          (p.surface === "Sand"
            ? 0.109
            : p.surface === "Mud"
              ? 0.085
              : trail || !on
                ? 0.048
                : 0.014);
  // Resist relative velocity in water independently of the driven axle.
  const fording=p.surface==="Ford"&&!inAir;
  if(fording){
    const flow=v-.78*f;
    drag+=cl(49*flow*abs(flow),-q.mass*s/dt,q.mass*s/dt);
  }
  let transfer = cl((p.ax * q.cg) / q.L, -2.8, 2.8),
    cross = cl((p.ay * q.cg) / 1.62, -4.15, 4.15),
    down = (q.down * v * v) / q.mass;
  let fx = 0,
    fy = 0,
    moment = 0,
    spin = 0,
    normal = 0;
  p.absOn = p.tcOn = p.stable = false;
  let pitchTarget =
    -Math.atan(climb) - (p.ax * q.mass * q.cg) / (q.spring * q.L * q.L);
  let rollTarget = Math.atan(bank) - (p.ay * q.mass * q.cg) / (q.spring * 2.75);
  const barRate=(arcade?.112:.077)*q.spring;
  const rollDelta=[heights[0]-heights[1]+1.62*bank,heights[2]-heights[3]+1.62*bank];
  let sprung = q.mass * 0.25,
    omega = sqrt(q.spring / sprung);
  for (let j = 0; j < 4; j++) {
    let o = p.contact[j],
      front = j < 2,
      a = front ? fwd : -back,
      b = j % 2 ? 0.81 : -0.81;
    let load = cl(
      (gravity + down) * (front ? q.bias : 1 - q.bias) +
        (front ? -transfer : transfer),
      0.6,
      18,
    );
    let corner = cl(0.5 - ((j % 2 ? 1 : -1) * cross) / gravity, 0.04, 0.96),
      ideal = q.mass * load * corner;
    let target = cl(
      (ideal - sprung * gravity) / q.spring +
        (heights[j] - a * climb - b * bank) * 0.52,
      -0.12,
      0.16,
    );
    o.rate +=
      ((target - o.y-.064*p.corners[j])*omega*omega*(1-.39*p.corners[j])-2*omega*q.damp*o.rate*(1-.58*p.corners[j]))*dt;
    o.y = cl(o.y + o.rate * dt, -0.14, 0.2);
    const compression=target-o.y-.064*p.corners[j];
    const damper=2*q.damp*sqrt(q.spring*sprung);
    const pulse=cl(compression*q.spring*.49+damper*o.rate*.24,-ideal*.85,ideal*.74);
    const antiRoll=cl(rollDelta[j>>1]*barRate*(j%2?-1:1),-.29*ideal,.29*ideal);
    o.load=inAir?0:max(0,ideal+pulse+antiRoll);
    if(inAir)o.rate-=dt*5.6;
    normal += o.load;
    const localMu=tyreFriction(p,o,front,s,tread);
    mu+=localMu*.25;
    let grip = o.load * localMu * (front ? 0.997 : 1.014)*(1-.49*p.corners[j]),
      driveShare =
        (front ? q.drive : 1 - q.drive) *
        mix(0.5, corner, 0.21 + 0.17 * q.diff);
    let drive = thrust * driveShare,
      brake =
        q.mass * q.braking * options.braking * p.hydraulic * (1-.3*p.corners[j]) * stop * (front ? 0.315 : 0.185);
    let longitudinal =
      drive - Math.sign(v) * min(brake, (q.mass * s * 0.25) / dt);
    if (hand && !front)
      longitudinal -=
        Math.sign(v) * min(q.mass * 4.3, (q.mass * s * 0.25) / dt);
    let slip = (abs(longitudinal) - grip) / max(700, grip);
    o.slip = mix(o.slip, cl(slip), cl(dt * 15));
    if (slip > 0 && brake && s > 3 && (controls.abs || options.assist)) {
      p.absOn = true;
      longitudinal *= (.92*grip)/max(.0001,abs(longitudinal));
    }
    if (slip > 0 && !brake && drive && (controls.tcs || options.assist) && !hand) {
      p.tcOn = true;
      longitudinal *= (0.91 * grip) / abs(longitudinal);
    } else if (drive) spin = max(spin, o.slip);
    let steer = (front ? rackAngle(wheel,b,q.L) : 0) + p.corners[j]*(j%2?-.037:.037),
      local = v - p.yawRate * b,
      side = l + p.yawRate * a - local * Math.tan(steer);
    let slipAngle = Math.atan2(side, max(3.5, abs(local)));
    // Angular velocity follows the longitudinal contact speed, braking slip and driven axle.
    const blocked=hand&&!front;
    const idleRoll=local*(1-cl(o.slip*(brake?(p.absOn?.12:.86):0)));
    const driveSpin=drive&&!p.tcOn?Math.sign(drive)*o.slip*min(24,5+abs(drive)/660):0;
    const targetOmega=blocked?0:inAir?o.omega*Math.exp(-dt*.3):idleRoll/q.radius+driveSpin;
    o.omega=approach(o.omega,targetOmega,blocked?38:29,dt);
    o.phase+=dt*o.omega;
    o.heat=cl(o.heat+dt*(min(grip,brake)*abs(local)/310000-(.059+s*.0027+rain*.15)*o.heat));
    p["phase"+j]=o.phase;p["strut"+j]=o.y;
    // Contact patch relaxation length is larger on loose ground.
    const length=o.loose?.54:front?.25:.32;
    o.angle=approach(o.angle||0,slipAngle,max(4,s)/length,dt);
    slipAngle=o.angle;o.steer=steer;
    let longitudinalLimit = grip * (1 - 0.13 * o.slip),
      X = cl(longitudinal, -longitudinalLimit, longitudinalLimit);
    let limit =
      sqrt(max(0, grip * grip - X * X * 0.94)) * (!front && hand ? 0.16 : 1);
    let sideForce =
      -limit *
      Math.tanh(slipAngle * (front ? 10.5 : 11.5)) *
      (1 - cl(abs(slipAngle) - (o.loose?.34:.19))*(o.loose?.18:.34))*
      (1-.11*cl(o.slip)*(front?.58:1));
    fx += X * cos(steer) - sideForce * sin(steer);
    let Y = sideForce * cos(steer) + X * sin(steer);
    fy += Y;
    moment += Y * a - (X*cos(steer)-sideForce*sin(steer))*b;
  }
  blendRoadState(p,dt,s);
  p.spin = spin;
  let yawAim = cl((v * Math.tan(wheel)) / q.L, -1.5, 1.5);
  let esc = options.assist || controls.esc || arcade;
  if (!inAir) {
    moment +=
      q.inertia *
      ((yawAim - p.yawRate) * cl(1 - s / 8) * 14 - p.yawRate * 0.29);
    if (!hand && esc && s > 5) {
      let gain = arcade ? 3.4 : 1.9;
      p.stable = abs(l) > 1.84 || abs(p.yawRate - yawAim) > 0.28;
      moment += q.inertia * (cl(yawAim, -1.25, 1.25) - p.yawRate) * gain;
      fy -= q.mass * l * (arcade ? 1.72 : 0.74);
    }
  }
  // A straight rolling tire can oppose a shallow crossfall without yawing under throttle.
  if (on && !inAir && !hand) {
    let holding =
      min(mu * 0.095, 0.085) * cl(1 - abs(l) / 1.7) * cl(1 - abs(wheel) * 3);
    fy += q.mass * gravity * cl(bank, -holding, holding);
  }
  if(fording)fy-=cl(132*(l-.78*h)*abs(l-.78*h),-q.mass*8,q.mass*8);
  let ax =
      (fx - drag - (inAir ? 0 : rr)) / q.mass - (inAir ? 0 : gravity * climb),
    ay = fy / q.mass - (inAir ? 0 : gravity * bank);
  if (abs(v) < 0.28 && !throttle && !inAir) {
    ax = -v / dt;
    if (abs(l) < 0.26) ay = -l / dt;
  }
  if(s<.18 && abs(l)<.22 && !throttle && !inAir){
    p.yawRate*=Math.exp(-dt*18);moment=0;
  }
  p.ax = mix(p.ax, cl(ax,-24,22), dt * 9);
  p.ay = mix(p.ay, cl(ay,-23,23), dt * 9);
  p.accel = ax;
  p.vx += dt * (f * ax + h * ay);
  p.vz += dt * (h * ax - f * ay);
  p.yawRate = cl(p.yawRate + (moment / q.inertia) * dt, -2.7, 2.7);
  p.yaw += p.yawRate * dt;
  p.v = p.vx * sin(p.yaw) + p.vz * cos(p.yaw);
  p.wheelArc=(p.phase0+p.phase1+p.phase2+p.phase3)*.25;
  p.slip = s > 6 && (abs(l) > max(1.6, s * 0.092) || !!(hand && turn));
  p.pitch = mix(p.pitch, pitchTarget, dt * 9);
  p.rollRate += ((rollTarget - p.roll) * 59 - p.rollRate * 9) * dt;
  p.roll += p.rollRate * dt;
  let prev = p.lastFloor ?? floor,
    roadSpeed = cl((floor - prev) / dt, -13, 13);
  p.lastFloor = floor;
  if (!inAir && p.y <= floor+.042 && (roadSpeed >= p.vy-.38 || (s<8 && abs(p.vy)<2))) {
    p.vy = mix(p.vy, roadSpeed, 0.42);
    p.y = floor;
  } else {
    p.vy -= gravity * dt;
    p.y += dt * p.vy;
    if (p.y <= floor) {
      let hard = max(0, roadSpeed - p.vy);
      p.y = floor;
      p.vy = roadSpeed;
      if (hard > 2) {
        p.damper -= min(3, hard * 0.27);
        p.hit = max(p.hit, cl(hard * 0.04));
        burst("impact", 118, 0.18, 0.18);
        if (hard > 8) {
          p.suspension = max(0, p.suspension - (hard - 8) * 5);
          p.damage = min(100, p.damage + (hard - 8) * 2.4);
          if (p.damage >= 100) finish("Hard landing");
        }
      }
    }
  }
  p.air = max(0, p.y - floor);
  if(!p.air&&Math.abs(p.v)>42&&Math.random()<dt*2.5) view.sparks({x:p.x-sin(p.yaw)*1.4,y:p.y,z:p.z-cos(p.yaw)*1.4,kind:"Underbody",nx:0,nz:0,d:3,dv:4,vx:p.vx,vz:p.vz});
  let vibration =
    .60*(p.contact[0].micro+p.contact[1].micro+p.contact[2].micro+p.contact[3].micro)*.25;
  p.damper +=
    ((vibration - p.heave) * omega * omega - 2 * omega * q.damp * p.damper) *
    dt;
  p.heave = cl(p.heave + p.damper * dt, -0.1, 0.12);
  if (!p.rollover && !inAir && abs(bank) > 0.28 && abs(l) > 13 && q.cg > 0.6)
    startRoll(p, l);
  return s;
}
function startRoll(p, side) {
  if (!p.rollover) p.rollover = { angle: 0, dir: Math.sign(side) || 1, t: 0 };
}
function rolloverStep(p, dt) {
  let o = p.rollover;
  o.t += dt;
  let f = cl(o.t / 1.32);
  o.angle = PI * o.dir * (1 - (1 - f) ** 1.5);
  p.roll = o.angle;
  p.y = groundContact(p.x, p.z) + 0.67 * sin(f * PI) + 1.22 * f;
  p.vx *= Math.exp(-dt * 3.2);
  p.vz *= Math.exp(-dt * 3.2);
  p.v = hypot(p.vx, p.vz);
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  if (f === 1) {
    p.damage = 100;
    p.engine = 0;
    finish("Rollover · vehicle disabled");
  }
}

// A capsule approximation in the horizontal plane. Resolve the leading contact in
// short swept increments, then apply the equal and opposite impulse to traffic.
function contactImpulse(p, nx, nz, x, z, kind, other) {
  const q = p.spec,
    rx = x - p.x,
    rz = z - p.z,
    lever = rz * nx - rx * nz;
  let ovx = 0,
    ovz = 0,
    om = 0;
  if (other) {
    om = [1560,10340,7950,664,285][other.kind||0];
    ovx = sin(other.ang) * other.dir * other.v;
    ovz = cos(other.ang) * other.dir * other.v;
  }
  let contactVx = p.vx + p.yawRate * rz - ovx,
    contactVz = p.vz - p.yawRate * rx - ovz;
  let closing = -(contactVx * nx + contactVz * nz);
  if (closing <= 0) return;
  let e = other
    ? 0.078
    : kind === "Guardrail"
      ? 0.125
      : kind === "Tree"
        ? 0.038
        : 0.045;
  let impulse =
    ((1 + e) * closing) /
    (1 / q.mass + (lever * lever) / q.inertia + (om ? 1 / om : 0));
  const rail=kind==="Guardrail"||kind==="Median";
  const friction=rail?.126:other?.36:kind==="Tree"?.43:.31;
  const arm=rz*nz+rx*nx;
  const tangentMass=1/(1/q.mass+arm*arm/q.inertia+(om?1/om:0));
  let tangent = cl(
    (contactVx*nz-contactVz*nx)*tangentMass,
    -impulse*friction,
    impulse*friction,
  );
  p.vx += (impulse * nx - tangent * nz) / q.mass;
  p.vz += (impulse * nz + tangent * nx) / q.mass;
  p.yawRate = cl(p.yawRate + (lever * impulse - tangent*(rz*nz+rx*nx)) / q.inertia, -3.4, 3.4);
  if (other) {
    let vx = ovx - (impulse * nx-tangent*nz) / om,
      vz = ovz - (impulse * nz+tangent*nx) / om;
    other.v = cl(
      (sin(other.ang) * vx + cos(other.ang) * vz) * other.dir,
      0,
      58,
    );
    other.push = cl(
      (cos(other.ang) * vx - sin(other.ang) * vz) * other.dir * 0.21,
      -1.8,
      1.8,
    );
    other.stop = cl(closing / 10, 0.4, 3); other.skew=cl(other.push*.28,-.36,.36);
  }
  if (closing < 1.65 || p.hitLock > 0) return;
  let fore = rx * sin(p.yaw) + rz * cos(p.yaw),
    side = rx * cos(p.yaw) - rz * sin(p.yaw),
    slot = abs(fore) > 1 ? (fore > 0 ? 0 : 1) : side > 0 ? 2 : 3;
  let dv = impulse / q.mass,
    energy = 0.5 * impulse * closing * (1 - e),
    d = cl(
      (options.damage *
        (energy / 8500 + 0.26 * dv) *
        (kind === "Guardrail" ? 0.8 : 1)) /
        cars[save.car][7],
      0.15,
      100,
    );
  contactBody(p,x,z,energy,d,kind);
  p.hitLock = 0.136;
  p.hit = cl(dv / 15, 0.14, 1);
  p.crush[slot] = min(100, p.crush[slot] + d * 1.77);
  p.damage = cl(p.damage + d, 0, 100);
  p.engine = max(
    0,
    p.engine - d * (slot === 0 ? 1.07 : slot === 1 ? 0.47 : 0.65),
  );
  p.tire = max(0, p.tire - d * (slot >= 2 ? 0.93 : 0.45));
  p.suspension = max(0, p.suspension - d * (slot >= 2 ? 1.22 : 0.66));
  p.align = cl(p.align + Math.sign(side) * d * 0.009, -1, 1);
  p.lastCrash = {
    kind,
    slot,
    energy: Math.round(energy / 1000),
    speed: Math.round(closing * 3.6),
  };
  save.stats.crashes++;
  game.hits = (game.hits || 0) + 1;
  hitSound(closing, kind);
  // Material-specific transients and tangential contact at the struck side.
  const scrape=abs(contactVx*nz-contactVz*nx);
  const pan=cl(-side,-.94,.94);
  if(scrape>3&&closing>1.9)
    burst("impact",kind==="Guardrail"?2220:819,.18+cl(scrape/42)*.47,cl(scrape/65)*.58,1.03,"bandpass",pan);
  if(d>18&&kind!=="Tree")
    burst("impact",5080,.195+cl(d/90)*.3,.25*cl(d/42),1.6,"highpass",pan);
  haptic(cl(dv / 26, 0.1, 1));
  view.sparks({x,y:p.y,z,kind,nx,nz,d,dv,vx:p.vx,vz:p.vz});
  tell(
    kind + " · " + p.lastCrash.energy + " kJ  /  " + Math.ceil(d) + "% damage",
  );
  if (
    abs(cos(p.yaw) * nx - sin(p.yaw) * nz) > 0.7 &&
    dv * q.cg > 14 &&
    p.damage < 100
  ) {
    startRoll(p, side);
    return;
  }
  if (p.damage >= 100 || p.engine <= 0) {
    game.wreckMomentum = { x: p.vx, z: p.vz };
    finish("Engine stalled · vehicle wrecked");
  } else if (
    game.mode === 3 ||
    (game.mode === 17 && signature[id].clean) ||
    (game.mode === 11 && other)
  )
    finish("Clean run lost");
}
const contactLengths=[1.32,3.31,3.36,.72,.69],contactRadii=[2.014,2.24,2.24,1.67,1.32];
const trafficSpan=[2.4,4.4,4.4,1.4,1.1];
function advanceBody(p, dt) {
  p.hitLock = max(0, (p.hitLock || 0) - dt);
  let f = sin(p.yaw),
    h = cos(p.yaw);
  let n = cl(Math.ceil(hypot(p.vx,p.vz)*dt/.43),1,6), extent=2.4*vehicleScale(save.car)-1.005;
  for (let j = 0; j < n && !game.over; j++) {
    p.x += (dt * p.vx) / n;
    p.z += (dt * p.vz) / n;
    for (let o of solids[key(p.x,p.z)]||noList) {
      if(((o.kind==="Guardrail"||o.kind==="Median")&&p.air>1.23)||abs(p.x-o.x)>o.w+extent+1.03||abs(p.z-o.z)>o.d+extent+1.03)continue;
      for(let section=1;section>=-1;section--){
        const offset=section*extent;
        let x = p.x + f * offset,
          z = p.z + h * offset,
          dx = x - o.x,
          dz = z - o.z,
          X = dx - cl(dx, -o.w, o.w),
          Z = dz - cl(dz, -o.d, o.d),
          d = X*X+Z*Z;
        if(o.rail){
          const t=cl((dx*o.dx+dz*o.dz)*o.inv,-.5,.5);
          X=dx-o.dx*t;Z=dz-o.dz*t;
          d=X*X+Z*Z;
          if(d>=(1.022+o.radius)**2)continue;
          d=sqrt(d);
          if(d<1e-5){
            const dir=(Math.sign((p.x-o.x)*o.dz-(p.z-o.z)*o.dx)||1)*sqrt(o.inv);
            X=dir*o.dz;Z=-dir*o.dx;
          }else{X/=d;Z/=d}
          d-=o.radius;
        }else if(d>=1.022*1.022)continue;
        else if ((d=sqrt(d)) < 1e-5) {
          let u = o.w - abs(dx),
            v = o.d - abs(dz);
          X = u < v ? Math.sign(dx) || 1 : 0;
          Z = u >= v ? Math.sign(dz) || 1 : 0;
          d = -min(u, v);
        } else {
          X /= d;
          Z /= d;
        }
        p.x += X * min(.72,1.024-d);
        p.z += Z * min(.72,1.024-d);
        contactImpulse(p, X, Z, x - X, z - Z, o.kind, null);
        if (game.over) return;
      }
    }
    for(let other of trafficGrid.contacts){
      if(other.done||other.sleeping||dist2(p,other)>(other.kind?100:36)||abs(p.y-other.y)>2.4)continue;
      const sx=sin(other.ang),sz=cos(other.ang),len=contactLengths[other.kind||0],rr=contactRadii[other.kind||0];
      let best=rr*rr,nx=0,nz=0,x=0,z=0;
      for(let section=-1;section<=1;section++){
        const shift=section*extent,X=p.x+shift*f,Z=p.z+shift*h;
        const u=cl((X-other.x)*sx+(Z-other.z)*sz,-len,len);
        let dx=X-other.x-u*sx,dz=Z-other.z-u*sz,d=dx*dx+dz*dz;
        if(d>=best)continue;
        x=X;z=Z;best=d;
        if(d<1e-9){const sign=Math.sign((p.x-other.x)*sz-(p.z-other.z)*sx)||1;nx=sz*sign;nz=-sx*sign}
        else{let inv=1/sqrt(d);nx=dx*inv;nz=dz*inv}
      }
      if(best<rr*rr){
        best=sqrt(best);
        p.x += nx * min(.62,rr-best+.002);
        p.z += nz * min(.62,rr-best+.002);
        contactImpulse(p, nx, nz, x - nx, z - nz, "Vehicle", other);
        if (game.over) return;
      }
    }
  }
  p.v = p.vx * f + p.vz * h;
}
function resetMechanical(p) {
  p.damage = 0; p.grime=0;
  p.corners=[0,0,0,0];p.coolant=1;p.hydraulic=1;p.dents=[];p.temperature=78;p.crackAt=.5;
  p.tire = p.engine = p.suspension = p.fuel = 100;
  p.align = 0;
  p.crush = [0, 0, 0, 0];
  p.lastCrash = null;
  p.hit = 0;
  chassis(p);
}

// Race gates are backed by ordered sector checks, so a GPS shortcut or a reset
// cannot validate an entire timed leg. Free navigation remains unrestricted.
function stageGate(g, p, leg) {
  if (!g.mode) return dist2(p,points[leg.to])<324;
  if (g.sectorLeg !== g.ix) {
    g.sectorLeg = g.ix;
    g.sector = min(73, leg.e.length * 0.55);
    g.routeWarning = false;
  }
  let r = near(p.x,p.z,gateRoad),
    s = leg.dir === 1 ? r.s : leg.e.length - r.s;
  if (
    r.e === leg.e &&
    r.d < leg.e.w + 12 &&
    s >= g.sector - 12 &&
    s < g.sector + 36
  ) {
    g.sector += 84;
    g.routeWarning = false;
  }
  if (g.sector < leg.e.length - 20) {
    if ((s > g.sector + 45 && r.e === leg.e) || dist2(p,points[leg.to])<324) {
      if (!g.routeWarning) tell("Missed sector · R returns to the route");
      g.routeWarning = true;
    }
    return false;
  }
  let dest = points[leg.to],
    end = (leg.approach??=pathPosition(leg,leg.e.length-6)),
    approach = (p.x - dest.x) * sin(end.yaw) + (p.z - dest.z) * cos(end.yaw);
  return (
    dist(p, dest) < min(16, leg.e.w + 7) &&
    approach >= -9 &&
    p.vx * sin(end.yaw) + p.vz * cos(end.yaw) > -0.8
  );
}
function returnToCourse() {
  trafficGrid.clear();
  let g = game,
    p = player,
    leg = g.path[g.ix];
  g.recovered = true;
  if (!leg || !g.mode) oldRecovery();
  else {
    let r = near(p.x, p.z),
      q = r.e === leg.e ? (leg.dir > 0 ? r.s : leg.e.length - r.s) : 0;
    let s = cl(
      q,
      max(3, (g.sector || 73) - 92),
      min(leg.e.length - 22, (g.sector || 73) - 6),
    );
    Object.assign(p, pathPosition(leg, s, 1.68*laneHand()));
    g.routeWarning = false;
    g.t += g.t < 0 ? 0 : 2;
    tell("Back on course · 2 s penalty");
  }
  Object.assign(p, {
    v: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    roll: 0,
    pitch: 0,
    hit: 0,
    road: true,
  });
  chassis(p);
  resetPose();
}
function opponentSegment(r,s){
  let index=cl(Math.floor((r.dir>0?s:r.e.length-s)/r.e.step),0,r.e.seg.length-1);
  let seg=r.e.seg[index];
  return r.dir>0?(seg.facing??={yaw:seg.ang}):(seg.reverseFacing??={yaw:seg.ang+PI});
}
function updateOpponents(dt, roadPace, allCars) {
  let g = game;
  for (let j=0;j<g.rivals.length;j++){const a=g.rivals[j];
    let r = g.path[a.ix];
    if (!r || a.done) continue;
    let gap = r.e.length - a.s,
      point=opponentSegment(r,a.s),
      goal = a.cap * roadPace;
    a.stop -= dt;
    let line = 0,
      brake = [8.5, 9.7, 10.2][j] * roadPace;
    for (let range of [16, 44, 82, 130]) {
      let q = opponentSegment(r, min(r.e.length, a.s + range)),
        b = opponentSegment(r, min(r.e.length, a.s + range + 15)),
        curve = abs(atan2(sin(b.yaw - q.yaw), cos(b.yaw - q.yaw))) / 15;
      let corner = sqrt(((8.8 + j * 0.54) * roadPace) / max(0.0001, curve));
      goal = min(goal, sqrt(corner * corner + 2 * brake * max(0, range - 10)));
      if (range === 16) line = cl(sin(b.yaw - q.yaw) * 3, -1, 1) * (r.e.w - 2);
    }
    let next = g.path[a.ix + 1];
    if (next) {
      let after = opponentSegment(next, 12),
        end = opponentSegment(r, r.e.length - 12),
        angle = abs(atan2(sin(after.yaw - end.yaw), cos(after.yaw - end.yaw)));
      goal = min(
        goal,
        sqrt(max(7, 29 - 11 * angle) ** 2 + 2 * brake * max(0, gap - 14)),
      );
    }
    let wanted = cl(
      (a.preference ??= a.lane) + line * 0.66,
      -r.e.w + 1.55,
      r.e.w - 1.55,
    );
    let forward = sin(point.yaw),
      south = cos(point.yaw);
    for (let o of trafficGrid.around(a)) {
      if (o === a || o.done) continue;
      let x = o.x - a.x,
        z = o.z - a.z,
        d = x * forward + z * south,
        side = -x * south + z * forward;
      if (d > 0 && d < 29 && abs(side) < 2.3) {
        let alt = a.lane < 0 ? 1.84 : -1.84;
        let free = !allCars.some(
          (b) =>
            b !== a &&
            b !== o &&
            !b.done &&
            dist(a, b) < 10 &&
            abs((b.z - a.z) * forward - (b.x - a.x) * south + a.lane - alt) <
              2.2,
        );
        if (free && gap > 25 && r.e.w >= 4) {
          a.passUntil = g.t + 1.7 + j * 0.35;
          a.passLane = alt;
        }
        if (!free || d < 9)
          goal = min(goal, max(0, (d - 4.4) * 1.35 + max(0, o.v) * 0.55));
      }
    }
    if (a.passUntil > g.t) wanted = a.passLane;
    if(r.e.split){
      // Choose a lane before the first raised section and avoid straddling the median.
      const sign=Math.sign(a.lane)||laneHand();
      wanted=sign*cl(abs(wanted),1.84,r.e.w-1.62);
    }
    if (a.stop > 0) goal = 0;
    a.braking = goal < a.v - 1;
    a.v = cl(
      a.v +
        cl(
          goal - a.v,
          -dt * brake,
          dt * (6.6 + j * 0.28) * (1 - 0.45 * (a.v / a.cap) ** 2),
        ),
      0,
      a.cap,
    );
    a.s += a.v * dt;
    a.progress = (g.ends[a.ix - 1] || 0) + a.s;
    if (a.s >= r.e.length) {
      a.s -= r.e.length;
      r = g.path[++a.ix];
      if (!r) {
        a.done = true;
        a.v = 0;
        a.progress = g.length;
        a.result = g.t;
        continue;
      }
    }
    if(a.dir!==r.dir)a.ang+=PI;
    a.dir = r.dir;
    a.push = (a.push || 0) * Math.exp(-2.5 * dt);
    a.lane += cl(wanted + a.push - a.lane, -dt * 3.28, dt * 3.28);
    let q = pathPosition(r, a.s, a.lane),
      dx = q.x - a.x,
      dz = q.z - a.z,
      alpha = min(1, ((a.v + 4) * dt) / max(0.01, hypot(dx, dz)));
    a.x += dx * alpha;
    a.z += dz * alpha;
    a.y = ground(a.x, a.z)+arcBank(r.e,r.dir>0?a.s:r.e.length-a.s)*r.dir*a.lane;
    a.ang+=cl(wrappedAngle(q.ang-a.ang),-dt*3.45,dt*3.45);
  }
  if (g.mode === 18 && g.t >= g.knockAt) {
    let active = g.rivals.filter((o) => !o.out),
      progress = g.length - remainingDistance(g, player),
      last = active.sort((a, b) => a.progress - b.progress)[0];
    if (!last) return;
    if (last.progress >= progress) {
      finish("Eliminated in last place");
      return;
    }
    last.done = last.out = true;
    last.v = 0;
    tell(last.name + " eliminated");
    g.knockAt += 38;
  }
}

function red(node, e) {
  let s = e.seg[e.a === node ? 0 : e.seg.length - 1];
  return (
    points[node].links.length >= 3 &&
    (Math.floor(clock / 9) + node) % 2 === (abs(s.dx) > abs(s.dz) ? 1 : 0)
  );
}
const trafficGrid={
  pool:[], cells:new Map(), actors:[],contacts:[], near:[],sample:{}, turn:0,
  rebuild(p,g){
    this.cells.clear();this.actors.length=this.contacts.length=0;
    let next=0;
    for(let list of [traffic,g.rivals]){
      for(let a of list){
        if(a.done)continue;
        let d2=dist2(a,p);
        if(list===traffic){
          const cutoff=1100+(7-budget.load)*72;
          // Keep nearby actors and every race opponent active. Park only outside sight.
          a.sleeping=d2>cutoff*cutoff && (a.uid%10)<max(0,budget.load-2);
          if(a.sleeping)continue;
        }
        this.actors.push(a);
        if(d2<27*27)this.contacts.push(a);
      }
    }
    this.actors.push(p);
    for(let a of this.actors){
      const k=Math.floor(a.x/48)*10000+Math.floor(a.z/48);
      let bin=this.cells.get(k);
      if(!bin){bin=(this.pool[next]??=[]);next++;bin.length=0;this.cells.set(k,bin)}
      bin.push(a);
    }
    for(let i=next;i<this.pool.length;i++)this.pool[i].length=0;
    budget.traffic=this.actors.length-1;
  },
  around(a){
    let result=this.near;result.length=0;
    const k=Math.floor(a.x/48)*10000+Math.floor(a.z/48);
    for(let x=k-10000;x<=k+10000;x+=10000)for(let z=x-1;z<=x+1;z++){
      let cell=this.cells.get(z);
      if(cell)for(let j=0;j<cell.length;j++)result.push(cell[j]);
    }
    return result;
  },
  clear(){
    this.turn=0;this.actors.length=this.contacts.length=this.near.length=0;
    this.cells.clear();for(const b of this.pool)b.length=0;
  }
};
function maintainTraffic(){
  if(!trafficInitial)return;
  const count=Math.floor(trafficInitial.length*options.density*(mobileGPU?.79:1)*(time===3&&id!==0?.75:1));
  if(!game){traffic=trafficInitial.slice(0,count).map(a=>({...a}));return}
  if(count===0)traffic=[];
  else{
    if(traffic.length>count)traffic=traffic.slice().sort((a,b)=>dist2(player,a)-dist2(player,b)).slice(0,count);
    for(let candidate of trafficInitial){
      if(traffic.length>=count)break;
      if(dist2(candidate,player)>490**2&&!traffic.some(a=>a.uid===candidate.uid||dist2(a,candidate)<130))traffic.push({...candidate});
    }
  }
  trafficGrid.clear();
}
function carsStep(dt) {
  let p = player;
  const grid=trafficGrid,frame=grid.turn++;
  if(frame%4===0)grid.rebuild(p,game);
  const allCars=grid.actors;
  let roadPace =
    1 -
    0.26 * skyState.water -
    0.17 * skyState.haze -
    0.25 * skyState.dust -
    0.39 * skyState.ice;
  for(let a of traffic){
    if(a.sleeping)continue;
    const d2=dist2(a,p),period=d2<105**2?1:d2<330**2?3:d2<750**2?8:18;
    a.pending=(a.pending||0)+dt;
    if(period>1 && (frame+a.uid)%period!==0 && a.pending<period*dt)continue;
    const step=a.pending;
    a.pending=0;
    a.prevX=a.x;a.prevY=a.y;a.prevZ=a.z;a.cadence=period*dt;
    let e = a.e,
      n = a.dir > 0 ? e.b : e.a,
      left = a.dir > 0 ? e.length - a.s : a.s,
      goal =
        left < 38
          ? red(n, e)
            ? max(0, (left - 9) * 0.7)
            : 8
          : min(a.cap, (speedSign(e) || 130) / 3.6),
      blocked = false;
    let neighbors=grid.around(a);
    let angle = a.ang + (a.dir < 0 ? PI : 0),
      sx = sin(angle),
      sz = cos(angle);
    for (let b of neighbors) {
      if (a === b) continue;
      let x = b.x - a.x,
        z = b.z - a.z,
        h = x * sx + z * sz;
      if (h > 0 && h < 25 && abs(x * sz - z * sx) < 2.45) {
        let gap=(trafficSpan[a.kind||0]+trafficSpan[b.kind||0]);
        let projected=(b===p?p.vx*sx+p.vz*sz:cos(b.ang-angle)*b.dir*b.v);
        goal=min(goal,max(0,min((h-gap-.7)*1.5,projected+(h-gap-2-a.v*.94)*.68)));
        if(b.stop>.3 && h<14)goal=0;
        blocked = true;
      }
    }
    let safe = blocked && a.lane>4.8 && !neighbors.some(
      (o) =>
        o !== a &&
        abs((o.x - a.x) * sx + (o.z - a.z) * sz) < 13 &&
        abs((o.x - a.x) * -sz + (o.z - a.z) * sx - laneHand()*(2 - a.lane)) < 2.4,
    );
    if (blocked && safe && (!a.kind||a.kind===4) && e.w >= 8 && left > 65 && a.lane>4.8) a.pass = 4.2;
    a.pass = max(0, (a.pass || 0) - step);
    let targetLane=e.w>=8 && !(a.pass && left>45)? min(5.72,e.w-1.53):min(e.w*.47,2);
    if(targetLane>4&&a.lane<4&&neighbors.some(o=>o!==a&&abs((o.x-a.x)*sx+(o.z-a.z)*sz)<10&&abs(-(o.x-a.x)*sz+(o.z-a.z)*sx-laneHand()*(targetLane-a.lane))<2.2))targetLane=2;
    a.indicator=abs(targetLane-a.lane)>.43?Math.sign(targetLane-a.lane)*laneHand():0;
    a.lane=approach(a.lane,targetLane,1.16,step);
    a.skew=(a.skew||0)*Math.exp(-step*2.5);
    if(e.toll!=null && abs(a.s-e.toll)<73)goal=min(goal,9.5+abs(a.s-e.toll)*.15);
    a.push = (a.push || 0) * Math.exp(-2 * step);
    if(e.table && abs(e.table-a.s)<35)goal=min(goal,5+abs(e.table-a.s)*.45);
    goal *= roadPace;
    a.braking = goal < a.v - 1;
    a.stop -= step;
    a.v = cl(a.v + cl((a.stop > 0 ? 0 : goal) - a.v, -9 * step, 3 * step), 0, 32);
    a.s += a.v * step * a.dir;
    if (a.s > e.length || a.s < 0) {
      let list = points[n].links.filter((b) => b !== e);
      a.e = list[Math.floor(rand() * list.length)] || e;
      const previousDir=a.dir;
      a.dir = a.e.a === n ? 1 : -1;
      const remainder=abs(a.s-(a.s<0?0:e.length));
      a.s = a.dir>0?remainder:a.e.length-remainder;
      if(previousDir!==a.dir)a.ang+=PI;
    }
    let q=sample(a.e,a.s,a.dir*(laneHand()*a.lane+a.push),grid.sample,false),
      d = hypot(q.x - a.x, q.z - a.z);
    let maxStep = (a.v + 3.6) * step;
    if (d > maxStep) {
      let t = maxStep / d;
      q.x = mix(a.x, q.x, t);
      q.z = mix(a.z, q.z, t);
    }
    q.y=ground(q.x,q.z)+arcBank(a.e,a.s)*a.dir*(laneHand()*a.lane+a.push);
    a.x=q.x;a.y=q.y;a.z=q.z;
    let delta=wrappedAngle(q.ang-a.ang);
    a.ang+=cl(delta,-2.8*step,2.8*step);
  }
  updateOpponents(dt, roadPace, allCars);
}
function tick(dt) {
  let p = player,
    g = game;
  let count = Math.ceil(-g.t);
  g.t += dt;
  if (count > 0 && Math.ceil(-g.t) !== count)
    fxTone(
      count === 1 ? 1170 : 535,
      count === 1 ? 1320 : 498,
      count === 1 ? 0.37 : 0.155,
    );
  if (g.t < 0) {
    p.rpm =
      900 +
      (K.KeyW || K.ArrowUp || held.KeyW || controlsAuto ? 2150 : 150) *
        (0.8 + 0.19 * sin(g.t * 8));
    return;
  }
  seasonUpdate(g, dt);
  clock += dt;
  carsStep(dt);
  if (g.over) return;
  pursuit(g, p, dt);
  if (g.over) return;
  updateWeather(dt);
  if (p.rollover) {
    rolloverStep(p, dt);
    return;
  }
  let spd = driveStep(p, g, dt),
    boost = p.boost;
  if (g.over) return;

  if (p.slip) {
    g.drift += spd * dt;
    save.driftTotal += spd * dt;
    p.n = min(capacity(save.car), p.n + dt * 9);
    p.tire = max(0, p.tire - dt * 0.22);
  }
  if (boost) p.n = max(0, p.n - dt * 19.5);
  p.fuel = max(0, p.fuel - dt * (0.003 + spd * 0.003 + (boost ? 0.12 : 0)));
  g.trip += spd * dt;
  save.stats.km += (spd * dt) / 1000;
  save.stats.peak = max(save.stats.peak, spd * 3.6);
  g.peak = max(g.peak, spd * 3.6);
  advanceBody(p, dt);
  if (g.over) return;
  if (
    abs(p.x) > 2450 ||
    abs(p.z) > 2450 ||
    (!p.road && land(p.x, p.z) < sea() + 0.3 && river(p.x, p.z) < 0 && id !== 5)
  ) {
    recover();
    return;
  }
  if (p.fuel <= 0) return finish("Out of fuel");
  if (g.t > g.limit) return finish("Time expired");
  if(!(g.scanFrame=(g.scanFrame===undefined?0:(g.scanFrame+1)%4))){
  for (let i=0;i<points.length;i++)
    if (dist2(p,points[i])<676 && !save.seen[id].includes(i)) {
      save.seen[id].push(i);
      grant(g, 50, 70);
      tell("Discovered " + pois[i] + " · +50 CR");
      keep();
    }
  for (let i = 0; i < edges.length; i++)
    if (dist2(p,edges[i].token)<16 && !save.tokens[id].includes(i)) {
      save.tokens[id].push(i);
      grant(g, 75, 0);
      tell("Route token · +75 CR");
      keep();
    }
  }
  if (g.mode === 19) {
    if (g.lesson === 0 && spd > 10) g.lesson = 1;
    if (g.lesson === 1 && spd < 0.6 && p.brake) g.lesson = 2;
  }
  let target = g.path[g.ix];
  if (target && stageGate(g, p, target)) {
    g.ix++;
    guide = null;
    if ([2, 12].includes(g.mode) && g.ix % g.lapGates === 0) {
      g.splits.push(g.t - g.lapStart);
      g.lapStart = g.t;
    }
    if (g.ix === g.path.length) {
      if (!g.mode) {
        tell("Destination reached");
        g.path = [];
        g.ix = 0;
      } else if (g.mode === 19 && g.lesson < 2)
        finish("Complete a stop before the gate");
      else if (g.mode === 17 && g.peak < (signature[id].speed || 0))
        finish("Speed target missed");
      else if (g.mode === 17 && g.drift < (signature[id].drift || 0))
        finish("Drift target missed");
      else if (g.mode === 4 && g.drift < 80) finish("Drift target missed");
      else if (g.mode === 5 && g.peak < 155) finish("Speed target missed");
      else finish("Event complete", true);
    } else {
      fxTone(630, 1010, 0.16);
      tell("Checkpoint " + g.ix + " / " + g.path.length);
    }
  }
}
function oldRecovery() {
  if (game) game.recovered = true;
  let p = player,
    r = near(p.x, p.z);
  if (!r.e) {
    let a = points.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b));
    r = near(a.x, a.z);
  }
  if (abs(r.x) > 2430 || abs(r.z) > 2430) {
    r = sample(edges[0], 50, 1.8*laneHand());
  }
  Object.assign(p, {
    x: r.x,
    z: r.z,
    y: ground(r.x, r.z),
    yaw: r.ang + (cos(p.yaw - r.ang) < 0 ? PI : 0),
    vx: 0,
    vz: 0,
    v: 0,
  });
  tell("Returned to road");
}
function recover() {
  returnToCourse();
}

;

