// Frame scheduler, resource budgets and instrument sampling.
const deviceBudget = Object.freeze({
  cores:navigator.hardwareConcurrency||6, ram:navigator.deviceMemory||8,
  modest:(navigator.hardwareConcurrency||6)<=4 || (navigator.deviceMemory||8)<=4,
  handheld:mobileGPU, reduced:matchMedia('(prefers-reduced-motion: reduce)')
});
const performanceState = {
  load:0, avg:0, jitter:0, frames:0, elapsed:0, slow:0, spare:0, cool:0,
  cadence:0, sampleCount:0, monitorTime:0, monitorFrames:0, total:0,
  meanFPS:0, elapsedCPU:0, elapsedPhysics:0, active:0, chunks:0,
  particles:0, traffic:0, visible:0, rendered:0, lastAudio:-1, lastMix:-1,
  paused:false, nextTiles:0, assigned:0
};
const budget=performanceState;
const targetHz=()=>save.pro.limit || (mobileGPU&&deviceBudget.modest?30:60);
const approach=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt));
const dist2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const wrappedAngle=(d)=>atan2(sin(d),cos(d));
const noList=Object.freeze([]);
function resetBudget(){
  Object.assign(budget,{load:0,avg:0,jitter:0,frames:0,elapsed:0,slow:0,spare:0,cool:1.5,cadence:0});
  ratioTrim=1;
}
function resetPacing(){
  last=performance.now();accumulator=deadline=0;resetPose();
  Object.assign(budget,{frames:0,elapsed:0,slow:0,spare:0,avg:0,jitter:0,
    monitorTime:0,monitorFrames:0,total:0,meanFPS:0,elapsedCPU:0,elapsedPhysics:0});
}
function chooseProfile(i){
  if(i===6){save.pro.presetName=6;return}
  const auto=i===5, saver=i===7;
  let q=auto?(deviceBudget.modest?1:mobileGPU?1:2):saver?0:min(i,3);
  quality=q;
  for(let k in gfx)gfx[k]=q;
  if(auto){
    gfx.tex=deviceBudget.ram>=4?2:1;
    gfx.shadow=q;gfx.reflect=q;
    if(mobileGPU){gfx.post=1;gfx.ao=deviceBudget.modest?0:1}
  }
  if(i===0||saver){gfx.tex=1;gfx.range=1;gfx.detail=1;gfx.reflect=saver?0:1}
  const hadSaver=save.pro.presetName===7;
  save.pro.presetName=i;
  save.pro.resolution=0;save.adapt=auto||saver;
  save.scale=saver?.85:i===4?1.15:1;
  if(saver||auto&&deviceBudget.modest&&mobileGPU)save.pro.limit=30;
  else if(hadSaver)save.pro.limit=60;
  save.pro.bloom=q>=2;save.pro.blur=i===4;save.pro.dof=q>0;
  save.pro.particles=q===0?0:q===3?2:1;
  if(saver)save.mirror=false;
  if(i===4)save.mirror=true;
  resetBudget();
}
// Only seed a new profile. Never replace saved manual settings on reload.
if(!save.graphics)chooseProfile(5);
function budgetStep(dt){
  if(!save.adapt||dt<=0||dt>1||page!=="drive"||game.t<.75)return;
  const b=budget, ms=dt*1000,target=1000/targetHz();
  if(!b.avg)b.avg=ms;
  b.avg=approach(b.avg,min(ms,target*4),3,dt);
  b.jitter=approach(b.jitter,abs(ms-b.avg),2.2,dt);
  b.cool=max(0,b.cool-dt);b.elapsed+=dt;b.frames++;
  if(b.elapsed<1.15)return;
  const measured=b.elapsed*1000/b.frames;
  const load=max(measured,b.avg*.83+measured*.17);
  b.slow=load>target*1.125||b.jitter>target*.39?b.slow+1:0;
  b.spare=load<target*1.042&&b.jitter<target*.135?b.spare+1:0;
  b.elapsed=b.frames=0;
  if(b.cool>0)return;
  let delta=0;
  if(b.slow>=2||load>target*1.7)delta=1;
  else if(b.spare>=6)delta=-1;
  if(!delta)return;
  const level=cl(b.load+delta,0,7);
  if(level===b.load)return;
  b.load=level;b.slow=b.spare=0;b.cool=delta===1?2.3:7;
  const next=[1,1,1,.91,.84,.77,.71,.65][level];
  if(next!==ratioTrim){ratioTrim=next;size()}
}
function meters(now,ms,phys,dt){
  if(!save.pro.stats||page!=="drive"||!dt)return;
  const b=budget;
  b.monitorTime+=dt;b.monitorFrames++;b.total+=dt;b.meanFPS++;
  b.elapsedCPU+=performance.now()-ms;b.elapsedPhysics+=phys;
  if(b.monitorTime<.5)return;
  const el=$("performance"),n=b.monitorFrames;
  if(el){
    const t=performance.memory?.usedJSHeapSize;
    el.textContent=[
      (n/b.monitorTime).toFixed(1)+" FPS    AVG "+(b.meanFPS/b.total).toFixed(1)+"    "+(1000*b.monitorTime/n).toFixed(1)+" ms",
      "CPU "+(b.elapsedCPU/n).toFixed(1)+"   PHYS "+(b.elapsedPhysics/n).toFixed(2)+"   GPU "+(stats.gpu==null?"—":stats.gpu.toFixed(1))+" ms",
      R.info.render.calls+" calls   "+Math.round(R.info.render.triangles/1000)+"k tris   "+b.active+" objects",
      b.traffic+" traffic   "+b.visible+" models   "+b.chunks+" tiles   "+b.particles+" FX",
      realPixels+"   "+profiles[save.pro.presetName]+(save.adapt?" · A"+b.load:""),
      R.info.memory.geometries+" geo   "+R.info.memory.textures+" textures"+(t?"   "+Math.round(t/1048576)+" MB JS":"")
    ].join("\n");
  }
  b.monitorFrames=b.monitorTime=b.elapsedCPU=b.elapsedPhysics=0;
}
function clearCounters(){
  while(gpuQueue.length)gl.deleteQuery(gpuQueue.pop());
  stats.gpu=null;
}

function buildRenderer() {
  try {
    return new T.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
    });
  } catch (err) {
    $("loading").innerHTML =
      '<div class="travelTitle"><h2>WebGL required</h2><p>Open this file in a browser with hardware acceleration and WebGL enabled.</p></div>';
    throw err;
  }
}
const R = buildRenderer();
R.domElement.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  worldEpoch++;
  if (page === "drive") act("page", "pause");
  park();
  keep();
  $("loading").hidden = false;
  $("loading").innerHTML =
    '<div class="travelTitle"><h2>Graphics interrupted</h2><p>Waiting for the graphics device.</p></div>';
});
R.domElement.addEventListener("webglcontextrestored",()=>{
  gpuQueue.length=0;stats.gpu=null;switching=false;
  if(view)refreshWorld();else travel(id);
});
$("world").append(R.domElement);
R.outputEncoding = T.sRGBEncoding;
R.toneMapping = T.ACESFilmicToneMapping;
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;

let realPixels = "",
  pixelWarning = "",
  stats = {
    fps: 0,
    frames: 0,
    time: 0,
    lastCpu: 0,
    draws: 0,
    tris: 0,
    physics: 0,
    gpu: null,
  },
  gpuQueue = [];
const gl = R.getContext(),
  timers = R.capabilities.isWebGL2
    ? gl.getExtension("EXT_disjoint_timer_query_webgl2")
    : null;
R.info.autoReset = false;
const bufferCap=min(R.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
let displaySignature="",resizePending=false;
function deferResize(){
  if(resizePending)return;
  resizePending=true;
  requestAnimationFrame(()=>{resizePending=false;size();lastStill=0;stickBounds=null});
}
function size(){
  let w = max(1, innerWidth),
    h = max(1, innerHeight),
    pref = save.pro.resolution;
  let base = pref
    ? pref / min(w, h)
    : min(devicePixelRatio, mobileGPU ? (deviceBudget.modest?1.15:1.55) : 1.92) *
      [0.78, 0.93, 1, 1.13][gfx.aa];
  let wanted = base * save.scale * ratioTrim;
  let maxSize=bufferCap;
  let maxArea = mobileGPU ? 8400000 : 14000000,
    factor = min(wanted, maxSize / max(w, h), sqrt(maxArea / (w * h)));
  pixelWarning = factor < wanted - 0.001 ? "Hardware or memory cap" : "";
  let sig=w+"x"+h+"@"+factor;
  if(displaySignature===sig)return;
  displaySignature=sig;
  R.setDrawingBufferSize(w,h,factor);
  R.domElement.style.width=w+"px";
  R.domElement.style.height=h+"px";
  realPixels = R.domElement.width + " × " + R.domElement.height;
}
size();
onresize = deferResize;
function timeGPU() {
  if (!timers || !save.pro.stats||page!=="drive") return;
  if (
    gpuQueue.length &&
    gl.getQueryParameter(gpuQueue[0], gl.QUERY_RESULT_AVAILABLE)
  ) {
    let q = gpuQueue.shift();
    if (!gl.getParameter(timers.GPU_DISJOINT_EXT))
      stats.gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
    gl.deleteQuery(q);
  }
  if (gpuQueue.length < 4 && (budget.monitorFrames%4===0)) {
    let q = gl.createQuery();
    if(!q)return false;
    gl.beginQuery(timers.TIME_ELAPSED_EXT, q);
    gpuQueue.push(q);
    return true;
  }
}
function rasterMode(i){
  const before=[gfx.tex,gfx.shadow,gfx.reflect].join();
  chooseProfile(+i);
  size();
  if([gfx.tex,gfx.shadow,gfx.reflect].join()!==before)refreshWorld();
}
async function refreshWorld(){
  if(switching)return;
  const priorSeed=seed;
  switching=true;
  try{
    launchScreen(id,2);await nextPaint();
    view?.dispose();view=null;solids={};seed=sceneSeed;
    view=await scene();resetPose();size();drawUI();
    $("loading").hidden=true;
  }catch(e){showFailure(e)}
  finally{seed=priorSeed;switching=false;resetPacing()}
}
// Split deterministic world generation into cooperative, cancellable slices.
let worldEpoch=0;
async function scene(){
  const ticket=++worldEpoch, tasks=assembleScene();
  let next=performance.now()+7;
  for(;;){
    if(ticket!==worldEpoch||gl.isContextLost()){tasks.return();throw Error("Graphics device interrupted")}
    let item=tasks.next();
    if(item.done)return item.value;
    if(performance.now()<next)continue;
    const meter=$("loading").querySelector(".rail span");
    if(meter)meter.style.width=(50+25*item.value)+"%";
    await new Promise(resolve=>requestAnimationFrame(resolve));
    next=performance.now()+(mobileGPU?6:9);
  }
}
function* assembleScene() {
  const S = new T.Scene(),
    cam = new T.PerspectiveCamera(60, 1, 0.12, 4000),
    cube = new T.WebGLCubeRenderTarget([64, 128, 256, 512][gfx.reflect], {
      type: R.extensions.has("EXT_color_buffer_float")
        ? T.HalfFloatType
        : T.UnsignedByteType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
  S.fog = new T.Fog(0xbfd8e6, 180, 1250);
  const mesh = (g, m, x = 0, y = 0, z = 0, par = S) => {
      const o = new T.Mesh(g, m);
      o.position.set(x, y, z);
      par.add(o);
      return o;
    },
    std = (o) => new T.MeshStandardMaterial(o);
  const sky = new T.ShaderMaterial({
    side: T.BackSide,
    fog: false,
    uniforms: {
      sun: { value: V(0.5, 0.5, -0.7) },
      night: { value: 0 },
      cloud: { value: 0.2 },
      time: { value: 0 },
      haze: { value: new T.Color() },
      fg: { value: 0 },
    },
    vertexShader:
      "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:daySky,
  });
  const dome = mesh(new T.SphereGeometry(900, 32, 16), sky);
  const dot = new T.CanvasTexture(
    (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const x = c.getContext("2d"),
        g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "#fff");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      return c;
    })(),
  );

  // Merge fixed trim within one coordinate system, keeping the deformable shell,
  // roof, instruments, wheels, lamp switches and livery in their own drawables.
  function consolidate(group, skip = 0, exceptions = []) {
    const byMaterial = new Map();
    for (let m of group.children.slice(skip)) {
      if (
        !m.isMesh ||
        m.isInstancedMesh ||
        m.name ||
        m.material.transparent ||
        exceptions.includes(m) ||
        m.children.length
      )
        continue;
      let mat = m.material;
      if (!byMaterial.has(mat)) byMaterial.set(mat, []);
      byMaterial.get(mat).push(m);
    }
    for (let [mat, parts] of byMaterial) {
      if (parts.length < 3) continue;
      let coord = [],
        normal = [],
        uv = [],
        idx = [],
        base = 0,
        casts = false;
      for (let child of parts) {
        child.updateMatrix();
        let g = child.geometry,
          attr = g.attributes,
          s = attr.position.count,
          pt = new T.Vector3(),
          n = new T.Matrix3().getNormalMatrix(child.matrix);
        for (let i = 0; i < s; i++) {
          pt.fromBufferAttribute(attr.position, i).applyMatrix4(child.matrix);
          coord.push(pt.x, pt.y, pt.z);
          pt.fromBufferAttribute(attr.normal, i).applyMatrix3(n).normalize();
          normal.push(pt.x, pt.y, pt.z);
          uv.push(attr.uv?.getX(i) || 0, attr.uv?.getY(i) || 0);
        }
        for (let i = 0; i < (g.index?.count || s); i++)
          idx.push(base + (g.index?.getX(i) ?? i));
        base += s;
        casts ||= child.castShadow;
        group.remove(child);
        if (g !== box) g.dispose();
      }
      let merged = new T.BufferGeometry();
      for (let [key, items, size] of [
        ["position", coord, 3],
        ["normal", normal, 3],
        ["uv", uv, 2],
      ])
        merged.setAttribute(key, new T.Float32BufferAttribute(items, size));
      merged.setIndex(idx);
      let pack = mesh(merged, mat, 0, 0, 0, group);
      pack.castShadow = casts;
      pack.receiveShadow = true;
    }
  }

  // Isolate existing surfaces on their own hinges. Indexed faces share the original skin buffers.
  function hinges(root,paint,liner,metal){
    const hinges=[],shell=root.children[0],glass=root.children[1];
    function pivot(x,y,z,kind,sign){
      const joint=new T.Group();
      joint.position.set(x,y,z);joint.name=kind;
      root.add(joint);hinges.push({joint,kind,sign,slot:root.children.length-1});
      return joint;
    }
    const left=pivot(-.94,.79,.71,'doors',1),right=pivot(.94,.79,.71,'doors',-1);
    const hood=pivot(0,.95,.92,'hood',-1);
    for(let original of [shell,glass]){
      let geo=original.geometry,a=geo.attributes.position,idx=geo.index.array;
      const groups=[[],[],[],[]];
      for(let j=0;j<idx.length;j+=3){
        const u=idx[j],v=idx[j+1],w=idx[j+2];
        const x=(a.getX(u)+a.getX(v)+a.getX(w))/3;
        const y=(a.getY(u)+a.getY(v)+a.getY(w))/3;
        const z=(a.getZ(u)+a.getZ(v)+a.getZ(w))/3;
        const door=z>-.79&&z<.71&&y>.294&&abs(x)>(original===glass?.669:.795);
        const lid=original===shell&&z>.93&&z<2.106&&y>.48&&abs(x)<.697;
        groups[door?(x<0?1:2):lid?3:0].push(u,v,w);
      }
      geo.fullSkin=geo.index;geo.setIndex(groups[0]);
      for(let k=1;k<=3;k++){
        if(!groups[k].length)continue;
        const moved=new T.BufferGeometry(),axis=[null,left,right,hood][k];
        for(let key of Object.keys(geo.attributes))moved.setAttribute(key,geo.attributes[key]);
        moved.setIndex(groups[k]);
        const obj=mesh(moved,original.material,-axis.position.x,-axis.position.y,-axis.position.z,axis);
        obj.castShadow=true;
      }
    }
    const bay=new T.Group();root.add(bay);
    const bayIndex=root.children.length-1;
    const block=(group,mat,x,y,z,w,h,d)=>{
      const o=mesh(box,mat,x,y,z,group);o.scale.set(w,h,d);return o
    };
    block(bay,liner,0,.42,1.515,1.47,.12,1.26);
    block(bay,liner,0,.533,1.49,.82,.18,.74);
    for(let k of [-1,1]){
      const door=k<0?left:right;
      block(door,liner,-.077*k,-.145,-.76,.065,.476,1.23);
      block(door,metal,-.118*k,-.054,-.92,.047,.034,.255);
      block(bay,metal,.275*k,.65,1.44,.21,.14,.58).rotation.z=k*.19;
      for(let i=0;i<4;i++){
        const t=mesh(cyl,metal,.462*k,.594,1.18+.136*i,bay);
        t.rotation.z=PI/2;t.scale.set(.079,.231,.079);
      }
    }
    const anim={hood:0,doors:0};
    const motion=(dt,inside)=>{
      for(let key of ["hood","doors"]){
        if(inside)springAxis(anim,key,+displayPanels[key],10.5,dt);
        else anim[key]=anim[key+"V"]=0;
      }
      for(let h of hinges){
        const v=anim[h.kind]*h.sign;
        if(h.kind==="doors")h.joint.rotation.y=v*.97;
        else h.joint.rotation.x=v*.99;
      }
      bay.visible=anim.hood>.005;
    };
    motion(0,false);root.hingeMotion=motion;root.hingeList=hinges;root.baySlot=bayIndex;
  }
  function expedition(g,index,paint,glass,trim,rubber,alloy,brakes,led){
    const old=new T.Group(),wheels=new Set(g.wheels.map(q=>q.steering));
    for(const c of [...g.children])if(!wheels.has(c))old.add(c);
    old.visible=false;g.add(old);
    const van=index===5,z=g.wheels.map(q=>q.steering.position.z),
      back=Math.max(...z),front=Math.min(...z),rear=back+.62,nose=front-.72,roof=van?2.14:1.9;
    const add=(geo,m,x,y,zz)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,zz);o.castShadow=o.receiveShadow=true;g.add(o);return o};
    const box=(w,h,d,m,x,y,zz)=>add(new T.BoxGeometry(w,h,d),m,x,y,zz);
    /* side profile extruded across the width, with bevelled edges */
    const hull=(pts,width,m)=>{const s=new T.Shape();pts.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));
      const geo=new T.ExtrudeGeometry(s,{depth:width-.14,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:3});
      geo.translate(0,0,-(width-.14)/2);geo.rotateY(-Math.PI/2);return add(geo,m,0,0,0)};
    const hood=van?nose+.55:front+.45,screen=hood+(van?.32:.42);
    hull([[nose,.55],[rear,.55],[rear,1.25],[nose+.05,van?1.3:1.2]],1.82,paint);
    hull([[hood,1.2],[rear-.02,1.2],[rear-.08,roof],[screen,roof]],1.72,paint);
    const w0=screen+.08,w1=rear-.2,n=van?3:2,step=(w1-w0)/n;
    for(const k of [-1,1]){
      for(let i=0;i<n;i++)box(.02,roof-1.5,step-.09,glass,k*.866,(roof+1.3)/2,w0+step*(i+.5));
      box(.2,.1,.14,trim,k*1.02,1.38,hood+.2);
      for(const zz of z)box(.2,.12,1.05,trim,k*.91,.98,zz);
      box(.26,.07,back-front-1,trim,k*.9,.52,(front+back)/2);
      box(.34,.17,.04,led,k*.6,.98,nose-.08);
      box(.14,.42,.05,brakes,k*.76,1.08,rear+.08);
      box(.05,.07,rear-screen-.3,trim,k*.66,roof+.2,(screen+rear)/2);
      for(const zz of [screen+.25,rear-.3])box(.05,.14,.05,trim,k*.66,roof+.11,zz);
    }
    const a=Math.atan2(screen-hood,roof-1.2);
    box(1.52,(roof-1.2)*.82,.02,glass,0,(roof+1.2)/2,(hood+screen)/2-.09).rotation.x=a;
    box(1.4,roof-1.56,.02,glass,0,(roof+1.34)/2,rear+.025);
    box(.9,.3,.05,trim,0,.98,nose-.07);
    for(const zz of [nose,rear])box(1.86,.2,.2,trim,0,.6,zz);
    box(.46,.13,.02,led,.02,.86,rear+.32);
    const spare=add(new T.CylinderGeometry(.4,.4,.22,28),rubber,0,1.12,rear+.18);spare.rotation.x=Math.PI/2;
    const hub=add(new T.CylinderGeometry(.19,.19,.02,20),van?paint:alloy,0,1.12,rear+.3);hub.rotation.x=Math.PI/2;
    if(van){const board=add(T.CapsuleGeometry?new T.CapsuleGeometry(.2,1.8,4,12):new T.SphereGeometry(1,20,12),std({color:0xc98a4b,roughness:.6}),0,roof+.33,(screen+rear)/2);
      if(T.CapsuleGeometry){board.rotation.x=Math.PI/2;board.scale.set(1.7,1,.4)}else board.scale.set(.36,.09,1.2);}
  }
  function referenceScenery(){
    const horizon=new T.Group(),blades=[],snow=id===4,city=id===0;
    let seed=7;const r=()=>(seed=seed*16807%2147483647)/2147483647;
    const range=(radius,height,low,high,cap,phase)=>{
      const geo=new T.CylinderGeometry(radius,radius+650,1,220,14,true),p=geo.attributes.position,col=[],
        A=new T.Color(low),B=new T.Color(high),C=new T.Color(0xf4efe8),c=new T.Color();
      for(let i=0;i<p.count;i++){
        const u=p.getY(i)+.5,q=Math.atan2(p.getZ(i),p.getX(i)),
          ridge=.55+.22*Math.sin(q*5+phase)+.13*Math.sin(q*13+phase*2)+.07*Math.abs(Math.sin(q*37))+.03*Math.sin(q*89),
          gully=Math.sin(q*61+u*9)*Math.sin(q*23-u*17);
        p.setY(i,-30+u*height*ridge*(1+.08*gully*u*(1-u)*4));
        c.copy(A).lerp(B,Math.min(1,u*1.2)).offsetHSL(0,0,gully*.045);
        if(cap&&u+gully*.14>.62)c.lerp(C,.92);
        col.push(c.r,c.g,c.b);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
      horizon.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})));
    };
    if(snow){range(2500,900,0x6f7f86,0xa9836a,true,1.3);range(1900,330,0x2f4a2c,0x55703a,false,4)}
    else{range(2500,city?520:680,0x66808c,city?0x4f6b63:0x8b918f,false,city?2:5);range(2000,260,0x42603f,0x6d8450,false,.7)}
    if(city){const white=new T.MeshBasicMaterial({color:0xe9eef0,fog:false});
      for(let i=0;i<5;i++){const q=-2.5+i*.45,m=new T.Group();m.position.set(Math.cos(q)*1880,0,Math.sin(q)*1880);m.lookAt(0,0,0);
        const mast=new T.Mesh(new T.CylinderGeometry(2,4,130,8),white);mast.position.y=215;m.add(mast);
        const rotor=new T.Group();rotor.position.set(0,280,5);
        for(let b=0;b<3;b++){const arm=new T.Group(),blade=new T.Mesh(new T.BoxGeometry(5,62,1),white);blade.position.y=31;arm.add(blade);arm.rotation.z=b*2.094;rotor.add(arm)}
        m.add(rotor);blades.push(rotor);horizon.add(m)}}
    S.add(horizon);
    if(!city){const count=snow?9000:3000,f=new T.InstancedMesh(new T.IcosahedronGeometry(.09,0),new T.MeshBasicMaterial(),count),
        o=new T.Object3D(),tones=[0xf5d327,0xf5d327,0xffffff,0x9b6fd0].map(v=>new T.Color(v)),at={};
      let n=0;for(let i=0;i<count*3&&n<count;i++){const e=edges[Math.floor(r()*edges.length)],side=r()<.5?-1:1;
        sample(e,r()*e.len,side*((e.w||8)+2+r()*r()*26),at);
        if(near(at.x,at.z).d<(e.w||8)+1.5||river(at.x,at.z)<2)continue;
        o.position.set(at.x,land(at.x,at.z)+.14,at.z);o.scale.setScalar(.6+r()*.8);o.updateMatrix();
        f.setMatrixAt(n,o.matrix);f.setColorAt(n,tones[n%4]);n++}
      f.count=n;f.frustumCulled=false;S.add(f);}
    return (t,p)=>{horizon.position.set(p.x,0,p.z);for(const b of blades)b.rotation.z=t*.7};
  }
  function car(color, index = 0, lite = false) {
    const g = new T.Group(),
      paint = new T.MeshPhysicalMaterial({
        color,
        clearcoat: 1,
        clearcoatRoughness: 0.085,
        roughness: 0.19,
        metalness: 0.46,
        envMap: cube.texture,
        envMapIntensity: 1.04,
      }),
      glass = new T.MeshPhysicalMaterial({
        color: 0x0c1a26,
        metalness: 0.36,
        roughness: 0.055,
        clearcoat: 1,
        transparent: true,
        opacity: lite ? 1 : 0.78,
        envMap: cube.texture,
        side: T.DoubleSide,
      }),
      trim = std({ color: 0x10151a, roughness: 0.4 }),
      rubber = std({ color: 0x07090b, roughness: 0.96 }),
      alloy = std({
        color: 0xaeb7c0,
        metalness: 0.87,
        roughness: 0.26,
        envMap: cube.texture,
      }),
      brakes = std({
        color: 0x980719,
        emissive: 0xff0810,
        emissiveIntensity: 1.3,
      }),
      led = new T.MeshBasicMaterial({ color: 0xe8fbff }),
      H = [1.41, 1.39, 1.52, 1.24, 1.65, 1.69, 1.22, 1.5, 1.27, 1.53, 1.61][index],
      truck = [4, 5, 7, 9, 10].includes(index);
    let blackPipe = std({ color: 0x030304, roughness: 0.91 }),
      caliperMat = std({ color: 0xc81a27, roughness: 0.3, metalness: 0.44 }),
      upholstery = std({ color: 0x141a1d, roughness: 0.73 });
    g.glow = [];
    g.wheels = [];g.mirrorPods=[];
    if(!lite)conditionPaint(g,paint);
    g.paint = paint;
    g.brakes = brakes;
    g.model = index;
    function loft(rows, mat, shape) {
      let ring = new T.CatmullRomCurve3(
          shape.map(([x, y]) => V(x, y, 0)),
          true,
          "catmullrom",
          0.37,
        ),
        n = lite ? 16 : 48,
        steps = lite ? rows.length : rows.length * 4,
        ps = [],
        uv = [],
        idx = [];
      let paths = [0, 1, 2, 3].map(
        (k) =>
          new T.CatmullRomCurve3(
            rows.map((r, i) => V(i, r[k], 0)),
            false,
            "catmullrom",
            0.36,
          ),
      );
      for (let j = 0; j <= steps; j++) {
        let [z, w, b, h] = paths.map((c) => c.getPoint(j / steps).y);
        for (let i = 0; i < n; i++) {
          let a = ring.getPoint(i / n);
          ps.push(a.x * w, b + (h - b) * a.y, z);
          uv.push(i / n, j / steps);
          if (j) {
            let u = (j - 1) * n + i,
              v = (j - 1) * n + ((i + 1) % n);
            idx.push(u, u + n, v, v, u + n, v + n);
          }
        }
      }
      for (let i = 1; i < n - 1; i++) {
        let k = steps * n;
        idx.push(0, i, i + 1, k, k + i + 1, k + i);
      }
      let geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(ps, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      mat.side = T.DoubleSide;
      let o = mesh(geo, mat, 0, 0, 0, g);
      o.castShadow = true;
      return o;
    }
    let section = [
      [0, 1],
      [0.62, 0.985],
      [0.89, 0.94],
      [0.99, 0.81],
      [1, 0.64],
      [0.96, 0.4],
      [0.93, 0.12],
      [0.79, 0],
      [0, 0],
      [-0.79, 0],
      [-0.93, 0.12],
      [-0.96, 0.4],
      [-1, 0.64],
      [-0.99, 0.81],
      [-0.89, 0.94],
      [-0.62, 0.985],
    ];

    const classic = index === 1,
      exotic = [3, 6, 8].includes(index),
      touring = [2, 9, 7, 10].includes(index);
    let profiles = [
      [-2.39, 0.83, 0.36, 0.88],
      [-2.31, 0.97, 0.29, 0.99],
      [-2.06, 1.025, 0.22, 1.035],
      [-1.47, 1.055, 0.19, 1.065],
      [-0.85, 0.994, 0.19, 1.005],
      [0.25, 0.968, 0.18, 0.976],
      [0.85, 0.99, 0.19, 0.955],
      [1.43, 1.032, 0.2, 0.951],
      [1.99, 0.966, 0.23, 0.793],
      [2.31, 0.818, 0.27, 0.686],
      [2.37, 0.68, 0.36, 0.56],
    ];
    if (classic || truck || index === 2) {
      profiles[0] = [-2.405, 0.91, 0.3, 1.004];
      profiles[1] = [-2.32, 0.997, 0.25, 1.045];
      profiles[8] = [1.99, 1.001, 0.23, truck ? 1.04 : 0.978];
      profiles[9] = [2.31, 0.928, 0.22, truck ? 1.03 : 0.942];
      profiles[10] = [2.37, 0.893, 0.25, truck ? 0.959 : 0.86];
      section = [
        [0, 1],
        [0.72, 1],
        [0.94, 0.97],
        [0.99, 0.9],
        [1, 0.64],
        [0.985, 0.4],
        [0.94, 0.11],
        [0.82, 0],
        [0, 0],
        [-0.82, 0],
        [-0.94, 0.11],
        [-0.985, 0.4],
        [-1, 0.64],
        [-0.99, 0.9],
        [-0.94, 0.97],
        [-0.72, 1],
      ];
    }
    if (exotic) {
      profiles[2][3] = 1.083;
      profiles[3][1] = 1.114;
      profiles[4][1] = 0.953;
      profiles[5][1] = 0.916;
      profiles[6][3] = 0.919;
      profiles[7][3] = 0.924;
      profiles[8][3] = 0.772;
    }
    if (index === 6) {
      profiles[5][3] = 0.917;
      profiles[10][3] = 0.52;
    }
    if(index===10){
      profiles[0]=[-2.39,.87,.32,.97]; profiles[1][3]=1.09;
      profiles[2][3]=1.117;profiles[5][3]=1.042;profiles[7][3]=1.012;
    }
    const pearl=index===0||index===3;
    const rimFinish=pearl?alloy.clone():alloy;
    if(pearl){
      profiles[0]=[-2.39,.882,.301,.949];
      profiles[1]=[-2.319,.992,.229,1.013];
      profiles[3][1]=index===3?1.092:1.065;
      profiles[5][1]=index===3?.966:.993;
      profiles[8]=[1.99,.99,.19,.824];
      profiles[9]=[2.299,.906,.231,index===0?.746:.708];
      profiles[10]=[2.375,.704,.252,index===0?.711:.647];
      rimFinish.color.set(index===0?0xb40d22:0x151619);
    }
    loft(profiles, paint, section);

    let rear = truck
      ? -2.04
      : index === 2
        ? -1.45
        : classic
          ? -1.58
          : exotic
            ? -2.01
            : -1.8;
    loft(
      [
        [rear, 0.72, 0.91, 1.02],
        [
          truck ? -1.79 : classic ? -1.25 : exotic ? -1.07 : -1.14,
          0.802,
          0.92,
          H - 0.08,
        ],
        [-0.65, 0.81, 0.91, H],
        [-0.03, 0.79, 0.88, H - 0.018],
        [0.34, 0.785, 0.89, H - 0.128],
        [classic ? 0.84 : exotic ? 1.27 : 1.03, 0.798, 0.9, 0.965],
      ],
      glass,
      [
        [0, 1],
        [0.65, 0.99],
        [0.81, 0.91],
        [0.96, 0.32],
        [1, 0],
        [0, 0],
        [-1, 0],
        [-0.96, 0.32],
        [-0.81, 0.91],
        [-0.65, 0.99],
      ],
    );
    loft(
      [
        [truck ? -1.78 : -1.06, 0.53, H - 0.116, H - 0.056],
        [-0.64, 0.635, H - 0.04, H + 0.013],
        [-0.03, 0.62, H - 0.053, H - 0.005],
        [0.19, 0.565, H - 0.11, H - 0.05],
      ],
      paint,
      section,
    );
    function line(points, r, m, par = g) {
      return mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points.map((p) => V(...p))),
          lite ? 5 : 14,
          r,
          lite ? 4 : 8,
          false,
        ),
        m,
        0,
        0,
        0,
        par,
      );
    }
    function oval(x, y, z, w, h, d, m, par = g) {
      let o = mesh(new T.SphereGeometry(1, 16, 9), m, x, y, z, par);
      o.scale.set(w, h, d);
      return o;
    }
    for (let k of [-1, 1]) {
      line(
        [
          [k * 0.8, 0.96, 0.99],
          [k * 0.682, H - 0.09, 0.22],
          [k * 0.63, H - 0.023, -0.06],
          [k * 0.66, H - 0.021, -0.69],
          [k * 0.84, 1.02, rear],
        ],
        0.036,
        paint,
      );
      line(
        [
          [k * 0.14, 0.807, -2.402],
          [k * 0.65, 0.816, -2.41],
          [k * 0.862, 0.84, -2.352],
          [k * 0.98, 0.885, -2.13],
        ],
        0.072,
        trim,
      );
      line(
        [
          [k * 0.16, 0.828, -2.46],
          [k * 0.68, 0.84, -2.467],
          [k * 0.88, 0.862, -2.393],
          [k * 0.99, 0.89, -2.15],
        ],
        0.023,
        brakes,
      );
      if (lite || classic || truck)
        line(
          [
            [k * 0.38, 0.63, 2.354],
            [k * 0.735, 0.664, 2.327],
            [k * 0.934, 0.739, 2.016],
          ],
          0.057,
          trim,
        );
      if (lite || classic || truck)
        line(
          [
            [k * 0.38, 0.653, 2.405],
            [k * 0.742, 0.683, 2.37],
            [k * 0.955, 0.77, 2.035],
          ],
          0.019,
          led,
        );
      line(
        [
          [k * 0.923, 0.222, -1.04],
          [k * 1.01, 0.202, 0],
          [k * 0.94, 0.21, 1.06],
        ],
        0.066,
        trim,
      );
      if (!lite) {
        const pod=new T.Group();pod.position.set(k*1.055,1.12,.51);
        pod.side=k;pod.name="sideMirror"+k;g.add(pod);g.mirrorPods.push(pod);
        line([[-k*.28,-.10,.04],[-k*.022,-.026,-.01]],.035,trim,pod);
        oval(0,0,0,.15,.064,.104,paint,pod);
        oval(k*.002,0,-.065,.136,.044,.05,alloy,pod);
        line(
          [
            [k * 0.96, 0.912, 0.81],
            [k * 0.986, 0.71, 0.89],
            [k * 0.98, 0.342, 0.77],
            [k * 0.967, 0.325, -0.62],
            [k * 1.016, 0.79, -0.85],
            [k * 0.98, 0.94, -0.83],
          ],
          0.005,
          trim,
        );
        oval(k * 0.38, 1.012, -0.56, 0.22, 0.29, 0.105, upholstery);
        oval(k * 0.38, 1.222, -0.6, 0.141, 0.118, 0.09, upholstery);
        for (let z of [-1.46, 1.45]) {
          let arch = [];
          for (let j = 0; j <= 14; j++) {
            let a = (j * PI) / 14;
            arch.push([
              k * (1.028 + 0.004 * sin(a)),
              0.428 + 0.46 * sin(a),
              z + 0.492 * cos(a),
            ]);
          }
          line(arch, 0.032, paint);
        }
        for (let j = 0; j < 2; j++) {
          let x = k * ((index===3?.094:.59) + .188 * j);
          let exhaust = mesh(
            new T.TorusGeometry(0.081, 0.014, 9, 24),
            alloy,
            x,
            0.395,
            -2.486,
            g,
          );
          oval(x, 0.395, -2.489, 0.079, 0.079, 0.012, blackPipe);
        }
      }
      for (let z of [-1.46, 1.45]) {
        let steering = new T.Group(),
          w = new T.Group();
        steering.position.set(k * 0.928, 0.438, z);
        g.add(steering);
        steering.add(w);
        if (!lite) {
          w.scale.x = 0.87;
          w.scale.y = w.scale.z = index === 5 ? 1.032 : 1;
        }
        g.wheels.push({ w, steering, z });
        function disc(r, d, x, m, par = w) {
          let o = mesh(
            new T.CylinderGeometry(r, r, d, lite ? 18 : 44),
            m,
            k * x,
            0,
            0,
            par,
          );
          o.rotation.z = PI / 2;
          return o;
        }
        if(lite) disc(.434,.308,0,rubber);
        else {
          const wall=mesh(tyreCasing(),rubber,0,0,0,w);
          wall.rotation.z=PI/2;
          for(let r of [.327,.386,.403]){
            const ring=mesh(new T.TorusGeometry(r,.0028,5,48),rubber,k*(r<.38?.164:.155),0,0,w);
            ring.rotation.y=PI/2;
          }
        }
        disc(0.303, 0.023, 0.157, trim);
        if (lite) {
          disc(0.257, 0.032, 0.165, alloy);
          continue;
        }
        const rotor=std({color:0x686a6c,metalness:.8,roughness:.39,emissive:0xe9410c,emissiveIntensity:0});
        disc(.263,.021,.177,rotor);
        g.wheels[g.wheels.length-1].rotor=rotor;
        disc(0.087, 0.064, 0.197, trim);
        disc(0.047, 0.068, 0.198, rimFinish);
        for (let r of [0.307, 0.288, 0.109])
          mesh(
            new T.TorusGeometry(r, 0.012, 7, 36),
            rimFinish,
            k * 0.197,
            0,
            0,
            w,
          ).rotation.y = PI / 2;
        for (let i = 0; i < 10; i++) {
          let a = pearl?Math.floor(i/2)*PI*.4+(i%2?.061:-.061):(i * PI) / 5;
          const cant=pearl?(i%2?.32:-.15):.22;
          line(
            [
              [k * 0.226, 0.06 * cos(a), 0.06 * sin(a)],
              [k * 0.206, 0.166 * cos(a + cant*.54), 0.166 * sin(a + cant*.54)],
              [k * 0.205, 0.299 * cos(a + cant), 0.299 * sin(a + cant)],
            ],
            pearl?.017:0.022,
            rimFinish,
            w,
          );
        }
        oval(k * 0.19, 0.015, 0.213, 0.026, 0.115, 0.048, caliperMat, steering);
      }
    }
    if (lite || classic || truck)
      oval(0, 0.457, 2.346, 0.687, 0.131, 0.062, trim);
    oval(0, 0.473, -2.39, 0.96, 0.163, 0.059, trim);
    if (!lite) {
      line(
        [
          [-0.95, 0.288, 2.17],
          [0, 0.247, 2.461],
          [0.95, 0.288, 2.17],
        ],
        0.043,
        trim,
      );
      line(
        [
          [-0.9, 0.954, -2.315],
          [0, 1.028, -2.358],
          [0.9, 0.954, -2.315],
        ],
        0.034,
        trim,
      );
      if(index!==3)for (let i = -3; i <= 3; i++)
        line(
          [
            [i * 0.14, 0.247, -2.41],
            [i * 0.14, 0.34, -2.47],
            [i * 0.14, 0.435, -2.43],
          ],
          0.024,
          trim,
        );
      let plate = tex(
        (x) => {
          x.fillStyle = "#0c1319";
          x.fillRect(0, 0, 512, 512);
          x.fillStyle = "white";
          x.font = "italic bold 134px Arial";
          x.textAlign = "center";
          x.fillText("APEX", 256, 308);
        },
        1,
        1,
      );
      mesh(
        new T.BoxGeometry(0.5, 0.146, 0.024),
        id===10?registration(index):std({ map: plate }),
        0,
        0.635,
        -2.457,
        g,
      );
      oval(0, 0.976, 0.61, 0.827, 0.104, 0.213, trim);
      mesh(
        new T.TorusGeometry(0.161, 0.021, 9, 32),
        rubber,
        .365*laneHand(),
        1.065,
        0.322,
        g,
      );
      for (let i of [-1, 1]) {
        let sp = new T.Sprite(
          new T.SpriteMaterial({
            map: dot,
            color: 0xff2413,
            blending: T.AdditiveBlending,
            depthWrite: false,
            opacity: 0.43,
          }),
        );
        sp.position.set(i * 0.69, 0.835, -2.51);
        sp.scale.set(0.85, 0.35, 1);
        g.add(sp);
        g.glow.push(sp);
      }
    }
    if (!lite) {
      let shadeMat = std({
          color: 0x111518,
          metalness: 0.6,
          roughness: 0.3,
          envMap: cube.texture,
        }),
        stripeMat = std({ color: 0xf1eee9, roughness: 0.45 }),
        wing = new T.Group(),
        stripes = new T.Group(),
        kit = new T.Group();
      g.add(wing, stripes, kit);
      let panel = (x, y, z, w, h, d, m, par) => {
        let o = mesh(box, m, x, y, z, par);
        o.scale.set(w, h, d);
        return o;
      };
      for (let k of [-1, 1]) {
        panel(k * 0.64, 1.108, -2.075, 0.054, 0.268, 0.163, shadeMat, wing);
        panel(k * 0.993, 1.246, -2.102, 0.037, 0.15, 0.29, shadeMat, wing);
        line(
          [
            [k * 0.955, 0.172, -1.03],
            [k * 1.065, 0.154, 0],
            [k * 0.966, 0.179, 1.03],
          ],
          0.057,
          shadeMat,
          kit,
        );
        line(
          [
            [k * 0.959, 0.226, 1.93],
            [k * 0.823, 0.195, 2.31],
            [0, 0.191, 2.485],
          ],
          0.042,
          shadeMat,
          kit,
        );
        for (let j = 0; j < 6; j++) {
          let x = k * (0.093 + j * 0.018);
          line(
            [
              [x, classic || truck || index === 2 ? 0.97 : 0.696, 2.31],
              [x, classic || truck || index === 2 ? 1.05 : 0.803, 1.98],
              [x, 0.957, 1.43],
              [x, 0.966, 1.04],
            ],
            0.012,
            stripeMat,
            stripes,
          );
          line(
            [
              [x, H - 0.038, 0.18],
              [x, H + 0.011, -0.1],
              [x, H + 0.022, -0.63],
              [x, H - 0.04, -1.04],
            ],
            0.012,
            stripeMat,
            stripes,
          );
        }
        panel(k * 0.3, 0.746, -2.408, 0.168, 0.037, 0.035, led, g).name =
          "reverse";
        let indicator = panel(
          k * 0.867,
          0.788,
          -2.397,
          0.115,
          0.047,
          0.05,
          new T.MeshBasicMaterial({ color: 0xff9212 }),
          g,
        );
        indicator.name = "blink" + k;
      }
      const airBrake=panel(0, 1.227, -2.1, 2, 0.065, 0.233, shadeMat, wing);airBrake.rotation.x=.095;
      panel(0, 0.875, 0.61, 1.47, 0.19, 0.44, upholstery, g);
      let gauge = tex(
        (x) => {
          x.fillStyle = "#111a1f";
          x.fillRect(0, 0, 512, 512);
          x.strokeStyle = "#fff";
          x.lineWidth = 8;
          for (let i = 0; i < 28; i++) {
            let a = i * 0.16 + 2.54;
            x.beginPath();
            x.moveTo(256 + 189 * cos(a), 265 + 189 * sin(a));
            x.lineTo(256 + 212 * cos(a), 265 + 212 * sin(a));
            x.stroke();
          }
          x.fillStyle = "#ef6031";
          x.font = "italic bold 102px Arial";
          x.textAlign = "center";
          x.fillText("GT", 256, 296);
        },
        1,
        1,
      );
      panel(
        .37*laneHand(),
        1.04,
        0.46,
        0.376,
        0.171,
        0.01,
        new T.MeshBasicMaterial({ map: gauge }),
        g,
      );
      panel(.365*laneHand(), 1.066, 0.32, 0.295, 0.034, 0.046, trim, g);
      oval(.365*laneHand(), 1.05, 0.316, 0.064, 0.063, 0.044, rubber);

      const ink = new T.MeshBasicMaterial({ color: 0xff4426 }),
        spokes = new T.Group(),
        raceNumbers = new T.Group(),
        flames = new T.Group(),
        bezel = std({ color: 0x232730, metalness: 0.58, roughness: 0.37 });
      g.add(spokes, raceNumbers, flames);
      let emblem = tex(
        (x) => {
          x.clearRect(0, 0, 512, 512);
          x.fillStyle = "#ece9d8";
          x.beginPath();
          x.arc(256, 256, 248, 0, 2 * PI);
          x.fill();
          x.fillStyle = "#15181b";
          x.textAlign = "center";
          x.font = "italic 900 245px Arial";
          x.fillText(String(index + 11), 242, 335);
        },
        1,
        1,
      );
      let mural = std({
        map: emblem,
        transparent: true,
        alphaTest: 0.4,
        roughness: 0.3,
        side: T.DoubleSide,
      });
      const tire=wheelSurface();
      for (let k of [-1, 1]) {
        // Multi-layer rear lenses, boot seam, handles and quarter details
        line(
          [
            [k * 0.21, 0.789, -2.462],
            [k * 0.56, 0.8, -2.468],
            [k * 0.85, 0.819, -2.408],
          ],
          0.009,
          brakes,
        );
        oval(
          k * (exotic ? 0.94 : 0.991),
          0.819,
          -0.559,
          0.02,
          0.029,
          0.144,
          bezel,
        );
        line(
          [
            [k * (exotic ? 0.949 : 1.001), 0.824, -0.682],
            [k * (exotic ? 0.943 : 1), 0.824, -0.464],
          ],
          0.015,
          alloy,
        );
        line(
          [
            [k * 0.944, 0.294, -2.197],
            [k * 0.861, 0.258, -2.396],
            [k * 0.412, 0.258, -2.432],
            [k * 0.054, 0.259, -2.431],
          ],
          0.023,
          bezel,
        );
        if (touring || truck) {
          line(
            [
              [k * 0.785, 0.956, -0.46],
              [k * 0.68, H - 0.03, -0.49],
            ],
            0.044,
            trim,
          );
          line(
            [
              [k * 0.96, 0.86, -0.92],
              [k * 0.97, 0.66, -1.019],
              [k * 0.956, 0.42, -0.99],
            ],
            0.008,
            trim,
          );
        }
        if (index === 4 || index === 5) {
          line(
            [
              [k * 0.556, H, -1.48],
              [k * 0.55, H + 0.085, -1.3],
              [k * 0.55, H + 0.092, -0.25],
              [k * 0.546, H, 0.011],
            ],
            0.026,
            alloy,
          );
          panel(k * 0.918, 0.491, 2.26, 0.153, 0.243, 0.244, bezel, g);
        }
        if (exotic) {
          oval(k * 0.974, 0.59, -0.72, 0.047, 0.201, 0.297, trim);
          for (let j = 0; j < 3; j++)
            line(
              [
                [k * 0.99, 0.522 + j * 0.061, -0.867],
                [k * 0.998, 0.51 + j * 0.061, -0.55],
              ],
              0.012,
              alloy,
            );
        }
        if (classic) {
          for (let v = 0; v < 2; v++) {
            let x = k * (0.564 + v * 0.228);
            mesh(
              new T.TorusGeometry(0.091, 0.016, 8, 26),
              alloy,
              x,
              0.757,
              2.427,
              g,
            );
            oval(x, 0.756, 2.424, 0.087, 0.087, 0.026, led);
          }
          for (let j = 0; j < 3; j++)
            panel(
              k * (0.498 + j * 0.132),
              0.778,
              -2.484,
              0.072,
              0.145,
              0.047,
              brakes,
              g,
            );
        }
        if (index === 6 || index === 8)
          for (let j = 0; j < 6; j++)
            line(
              [
                [k * 0.3, 1.065, -1.97 + j * 0.077],
                [k * 0.79, 1.068, -1.97 + j * 0.077],
              ],
              0.015,
              trim,
            );
        let plate = mesh(
          new T.PlaneGeometry(0.467, 0.467),
          mural,
          k * (exotic ? 0.977 : 1.008),
          0.623,
          -0.06,
          raceNumbers,
        );
        plate.rotation.y = (k * PI) / 2;
        line(
          [
            [k * 0.943, 0.319, 0.89],
            [k * 0.964, 0.305, -0.26],
            [k * 0.975, 0.326, -0.93],
          ],
          0.021,
          stripeMat,
          raceNumbers,
        );
        for (let j = 0; j < 2; j++) {
          let m = new T.MeshBasicMaterial({
            map: dot,
            transparent: true,
            color: j ? 0xffb428 : 0x6cbfff,
            blending: T.AdditiveBlending,
            depthWrite: false,
            side: T.DoubleSide,
          });
          let o = mesh(
            new T.ConeGeometry(0.082, 0.72, 11),
            m,
            k * ((index===3?.094:.59) + .188 * j),
            0.397,
            -2.796,
            flames,
          );
          o.rotation.x = -PI / 2;
          let flare = new T.Sprite(
            new T.SpriteMaterial({
              map: dot,
              color: j ? 0xff993b : 0x77cfff,
              opacity: 0.77,
              depthWrite: false,
              blending: T.AdditiveBlending,
            }),
          );
          flare.position.set(o.position.x, 0.39, -2.62);
          flare.scale.set(0.57, 0.44, 1);
          flames.add(flare);
        }
      }
      if (classic || truck) {
        panel(0, 0.675, 2.38, 1.73, 0.368, 0.047, trim, g);
        for (let k = 0; k < 5; k++)
          panel(0, 0.559 + k * 0.056, 2.407, 0.865, 0.014, 0.02, alloy, g);
        line(
          [
            [-0.918, 0.41, 2.33],
            [-0.686, 0.408, 2.428],
            [0, 0.392, 2.45],
            [0.686, 0.408, 2.428],
            [0.918, 0.41, 2.33],
          ],
          0.056,
          alloy,
        );
      }
      if (classic) oval(0, 0.977, 1.55, 0.419, 0.052, 0.496, paint);
      if (index === 8 || index === 7)
        for (let k of [-1, 1])
          line(
            [
              [k * 0.628, 1, -0.793],
              [-k * 0.608, H - 0.074, -1.23],
            ],
            0.022,
            oxide,
          );
      for (let { w, steering } of g.wheels) {
        let k = Math.sign(steering.position.x),
          hoop = mesh(
            new T.CylinderGeometry(0.436, 0.436, 0.274, 48, 1, true),
            tire,
            0,
            0,
            0,
            w,
          );
        hoop.geometry.setAttribute("uv2",hoop.geometry.attributes.uv);
        hoop.rotation.z = PI / 2;
        for (let i = 0; i < 5; i++) {
          let a = i * PI * 0.4;
          oval(
            k * 0.238,
            0.073 * cos(a),
            0.073 * sin(a),
            0.012,
            0.013,
            0.013,
            alloy,
            w,
          );
        }
        let second = new T.Group();
        w.add(second);
        for (let i = 0; i < 5; i++) {
          let a = i * PI * 0.4;
          panel(
            k * 0.228,
            0.192 * cos(a),
            0.192 * sin(a),
            0.028,
            0.25,
            0.058,
            alloy,
            second,
          ).rotation.x = a;
        }
        w.userData.altIndex = w.children.indexOf(second);
      }
      g.instrument = mesh(
        new T.BoxGeometry(0.006, 0.057, 0.007),
        ink,
        .366*laneHand(),
        1.047,
        0.45,
        g,
      );

      // Sculpted fascia, heat exchangers, separate running lights and panel work.
      // Keep everything behind the trim grouped so repaint and damage stay independent.
      let nose = new T.Group(),
        deck = new T.Group(),
        seams = new T.Group();
      g.add(nose, deck, seams);
      const intakeTex = tex(
        (ctx) => {
          ctx.fillStyle = "#06080a";
          ctx.fillRect(0, 0, 512, 512);
          for (let j = 0; j < 26; j++)
            for (let i = -1; i < 26; i++) {
              let x = (i + (j % 2 ? 0.5 : 0)) * 22,
                y = j * 19;
              ctx.beginPath();
              for (let v = 0; v <= 6; v++) {
                let a = (v * PI) / 3 + PI / 6;
                ctx.lineTo(x + 11 * cos(a), y + 11 * sin(a));
              }
              ctx.lineWidth = 3.5;
              ctx.strokeStyle = "#31373c";
              ctx.stroke();
              ctx.lineWidth = 1;
              ctx.strokeStyle = "#5b6469";
              ctx.stroke();
            }
        },
        2,
        1,
      );
      const basket = std({
          map: intakeTex,
          roughness: 0.64,
          metalness: 0.34,
          side: T.DoubleSide,
        }),
        blackEdge = std({ color: 0x090d13, roughness: 0.32, metalness: 0.31 });
      const carbonTex = tex(
        (ctx) => {
          for (let j = 0; j < 64; j++)
            for (let i = 0; i < 64; i++) {
              let reverse = (i + j) % 4 < 2;
              ctx.fillStyle = reverse ? "#242933" : "#14191e";
              ctx.fillRect(8 * i, 8 * j, 8, 8);
              ctx.fillStyle = "#383d45";
              ctx.fillRect(i * 8, j * 8, reverse ? 8 : 1, reverse ? 1 : 8);
            }
        },
        3,
        1,
      );
      const weave = std({ map: carbonTex, roughness: 0.34, metalness: 0.53 });
      function fascia(points, material, parent) {
        let g2 = new T.BufferGeometry(),
          col = [],
          idx = [],
          uv = [];
        for (let [x, y, z] of points) {
          col.push(x, y, z);
          uv.push((x + 1) / 2, (y - 0.2) * 2.4);
        }
        for (let i = 1; i < points.length - 1; i++) idx.push(0, i, i + 1);
        g2.setAttribute("position", new T.Float32BufferAttribute(col, 3));
        g2.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        g2.setIndex(idx);
        g2.computeVertexNormals();
        material.side = T.DoubleSide;
        return mesh(g2, material, 0, 0, 0, parent);
      }
      if(pearl)fitCoupe({index,nose,deck,seams,wing,kit,line,oval,mesh,paint,blackEdge,basket,weave,led,brakes,fascia,alloy,blackPipe});
      else if (!classic && !truck) {
        let mouth = exotic ? 0.432 : 0.486;
        let grille = [
          [-0.54, 0.289, 2.411],
          [-0.449, mouth, 2.422],
          [0, mouth + 0.009, 2.432],
          [0.449, mouth, 2.422],
          [0.54, 0.289, 2.411],
          [0, 0.283, 2.419],
        ];
        fascia(grille, basket, nose);
        line([...grille, grille[0]], 0.012, blackEdge, nose);
        line(
          [
            [-0.94, 0.236, 2.134],
            [-0.79, 0.225, 2.358],
            [0, 0.222, 2.48],
            [0.79, 0.225, 2.358],
            [0.94, 0.236, 2.134],
          ],
          0.028,
          weave,
          nose,
        );
        for (let side of [-1, 1]) {
          let hood = exotic ? 0.04 : 0,
            indexHeight = index === 2 ? 0.15 : 0;
          let port = [
            [0.56, 0.317, 2.411],
            [0.592, 0.516, 2.401],
            [0.806, 0.55, 2.342],
            [0.883, 0.485, 2.277],
            [0.84, 0.304, 2.328],
          ].map(([a, b, c]) => [a * side, b, c]);
          fascia(port, basket, nose);
          line([...port, port[0]], 0.02, blackEdge, nose);
          for (let j = 0; j < 3; j++)
            line(
              [
                [side * 0.602, 0.35 + 0.055 * j, 2.416],
                [side * 0.712, 0.35 + j * 0.061, 2.394],
                [side * 0.842, 0.35 + 0.063 * j, 2.35],
              ],
              0.008,
              bezel,
              nose,
            );
          let lineOfLamps = [
            [side * 0.388, 0.65 + indexHeight, 2.405],
            [side * 0.667, 0.672 + indexHeight, 2.396],
            [side * 0.861, 0.713 + indexHeight, 2.253],
            [side * 0.946, 0.773 + indexHeight, 2.035],
          ];
          line(lineOfLamps, 0.06, blackEdge, nose);
          line(
            lineOfLamps.map(([x, y, z]) => [x, y + 0.037, z + 0.047]),
            0.0155,
            led,
            nose,
          );
          for (let j = 0; j < 3; j++) {
            let x = side * (0.49 + j * 0.081);
            oval(
              x,
              0.649 + 0.009 * j + indexHeight,
              2.454,
              0.027,
              0.021,
              0.018,
              led,
              nose,
            );
          }
          if (index !== 2) {
            let crease = [
              [side * 0.372, 0.686, 2.285],
              [side * 0.487, 0.802, 1.94],
              [side * 0.589, 0.957 - hood, 1.36],
              [side * 0.645, 0.971 - hood, 1.002],
            ];
            line(crease, 0.006, blackEdge, seams);
            line(
              crease.map(([x, y, z]) => [x + side * 0.027, y + 0.007, z]),
              0.012,
              paint,
              seams,
            );
          }
        }
      }
      for (let k of [-1, 1]) {
        let side = exotic ? 0.935 : 0.979;
        line(
          [
            [k * 0.785, 0.949, 0.91],
            [k * 0.869, 0.965, 0.34],
            [k * 0.88, 0.979, -0.62],
            [k * 0.839, 1.019, -1.09],
          ],
          0.015,
          blackEdge,
          seams,
        );
        line(
          [
            [k * side, 0.365, 0.855],
            [k * (side + 0.021), 0.391, 0.06],
            [k * (side + 0.044), 0.558, -0.89],
          ],
          0.018,
          paint,
          seams,
        );
        line(
          [
            [k * 0.53, 0.928, -2.244],
            [k * 0.797, 0.902, -2.302],
            [k * 0.896, 0.704, -2.335],
            [k * 0.902, 0.498, -2.312],
          ],
          0.007,
          blackEdge,
          deck,
        );
        line(
          [
            [k * 0.159, 0.775, -2.461],
            [k * 0.53, 0.781, -2.471],
            [k * 0.761, 0.794, -2.462],
            [k * 0.884, 0.823, -2.379],
          ],
          0.011,
          brakes,
          deck,
        );
        line(
          [
            [k * 0.18, 0.289, -2.459],
            [k * 0.437, 0.279, -2.464],
            [k * 0.789, 0.286, -2.435],
            [k * 0.933, 0.324, -2.31],
          ],
          0.023,
          weave,
          deck,
        );
      }
      coachDetails({g,index,H,trim,alloy,paint,line,oval,mesh,brakes,rubber,led,nose,deck});
      let scratches = [];
      for (let side of [-1, 1]) {
        let scrape = new T.Group();
        g.add(scrape);
        scratches.push(scrape);
        for (let j = 0; j < 5; j++) {
          let h = 0.465 + j * 0.025;
          line(
            [
              [side * 0.976, h, 0.51 - j * 0.1],
              [side * 0.987, h + 0.025, -0.28],
              [side * 1.011, h - 0.013, -0.48 - j * 0.09],
            ],
            j === 2 ? 0.007 : 0.003,
            alloy,
            scrape,
          );
        }
      }
      g.wear = (p) => {
        let front = cl((p.crush?.[0] || 0) * 0.01),
          rear = cl((p.crush?.[1] || 0) * 0.01);
        nose.position.z = -front * 0.24;
        nose.rotation.z = front * 0.084;
        nose.position.y = -front * 0.067;
        deck.position.z = rear * 0.19;
        deck.rotation.z = -rear * 0.05;
        scratches[0].visible = p.crush?.[3] > 7;
        scratches[1].visible = p.crush?.[2] > 7;
      };

      g.accessories = (s, p, t) => {
        caliperMat.color.set([0xce2322, 0xf9af22, 0x288bea][s.caliper || 0]);
        upholstery.color.set([0x171b22, 0x844928, 0x661d1b][s.cabin || 0]);
        led.color.set(
          p.crush?.[0] > 58
            ? 0x42494a
            : [0xf3fafe, 0xc4ebff, 0xffd49f][s.beams || 0],
        );
        led.color.multiplyScalar(
          showroomPages.includes(page)
            ? previewLamp
              ? 2.4
              : 0.56
            : headlights()
              ? 1.24
              : 0.61,
        );
        raceNumbers.visible = !!s.number;
        flames.visible = !!p.boost && page === "drive" && game?.t >= 0;
        flames.scale.x = 1;
        flames.children.forEach((o, j) => {
          if (o.isMesh) {
            o.scale.y = 0.55 + 0.45 * sin(54 * t + j) ** 2;
            o.position.z = -2.44 - o.scale.y * 0.36;
          }
        });
        if(g.lastSpokes!==s.spokes){g.lastSpokes=s.spokes;
        for (let q of g.wheels) {
          let w = q.w;
          w.children[w.userData.altIndex].visible = !!s.spokes;
          for (let o of w.children)
            if (o.geometry?.type === "TubeGeometry") o.visible = !s.spokes;
        }
        }
        g.instrument.rotation.z = 2.16 - p.rpm * 0.00056;
      };

      g.styleCar = (a,p,t,dt) => {
        g.accessories(a, p, t);
        if(g.wearKey!==p.damage){g.wearKey=p.damage;g.wear(p);g.breakGlass?.(p)}
        const deploy=page==="drive"&&a.wing?cl((abs(p.v)-25)/22)*(p.brake?1:.26):0;
        airBrake.rotation.x=approach(airBrake.rotation.x,.095-deploy*.53,8,dt);
        wing.position.y=approach(wing.position.y,deploy*.091,9,dt);
        g.hingeMotion?.(dt,page==="garage");
        const coded=a.finish+4*(a.tint+4*(a.roof+2*(a.rims+4*(a.wing+2*(a.kit+2*a.stripes)))));
        if(coded!==g.styling){g.styling=coded;
        paint.roughness = [0.13, 0.74, 0.08][a.finish];
        paint.metalness = [0.49, 0.09, 0.15][a.finish];
        paint.clearcoat = [1, 0.04, 1][a.finish];
        glass.opacity = [0.84, 0.97, 0.52][a.tint];
        wing.visible = !!a.wing;
        kit.visible = !!a.kit;
        stripes.visible = !!a.stripes;
        g.children[2].material = a.roof ? shadeMat : paint;
        rimFinish.color.set([0xbec9d2, 0x17181b, 0xbf8a42,0xbd0d25][a.rims]);
        }
        const blinkFrame=signalMode*(sin(t*10)>0?1:0),reverse=p.gear<0;
        if(g.lastBlink===blinkFrame&&g.lastReverse===reverse)return;
        g.lastBlink=blinkFrame;g.lastReverse=reverse;
        for (let o of g.children) {
          if (o.name === "reverse") o.visible = p.gear < 0;
          if (o.name.startsWith("blink"))
            o.visible =
              Number(o.name.slice(5)) === -signalMode &&
              sin(t * 10) > 0;
        }
      };
    }
    let contact = mesh(
      new T.PlaneGeometry(3.85, 7),
      new T.MeshBasicMaterial({
        color: 0x000000,
        map: dot,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      }),
      0,
      0.016,
      0,
      g,
    );
    contact.rotation.x = -PI / 2;
    contact.renderOrder = 2;
    if (!lite) {
      let heel = new T.MeshBasicMaterial({
        map: dot,
        color: 0x000000,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      for (let k of [-1, 1])
        for (let z of [-1.46, 1.45]) {
          let tirePatch = mesh(
            new T.PlaneGeometry(1, 1.64),
            heel,
            0.927 * k,
            0.039,
            z,
            g,
          );
          tirePatch.rotation.x = -PI / 2;
          tirePatch.renderOrder = 3;
        }
      for (let obj of g.children)
        if (obj.isGroup && !g.wheels.some((w) => w.steering === obj))
          consolidate(obj);
    }
    consolidate(g, 3, [g.instrument]);
    if(!lite)hinges(g,paint,blackPipe,alloy);
    if(index===4||index===5)expedition(g,index,paint,glass,trim,rubber,alloy,brakes,led);
    S.add(g);
    return g;
  }

  dome.scale.setScalar(3.6);
  const sun = new T.DirectionalLight(0xffebce, 2),
    ambient = new T.HemisphereLight(0xfffaff, 0x8e9087, 1);
  sun.castShadow = gfx.shadow > 0;
  sun.shadow.mapSize.setScalar([512, 1024, 2048, 3072][gfx.shadow]);
  sun.shadow.normalBias = 0.023;
  Object.assign(sun.shadow.camera, {
    left: -64,
    right: 64,
    top: 64,
    bottom: -64,
    far: 400,
  });
  sun.shadow.bias = -0.0004;
  S.add(sun, sun.target, ambient);
  let box = new T.BoxGeometry(),
    cone = new T.ConeGeometry(0.5, 1, 10),
    cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    rock = new T.DodecahedronGeometry(0.55),
    groups = new Map(),
    obj = new T.Object3D(),
    worldStatic = [];
  function put(mat, x, y, z, w, h, d, geo = box, angle = 0, tilt = 0) {
    const ix=Math.floor(x/230),iz=Math.floor(z/230),cell=ix*10000+iz;
    let entry=groups.get(cell);
    if(!entry){
      entry={x:(ix+.5)*230,z:(iz+.5)*230,parts:new Map(),bounds:new T.Box3(),resident:false};
      groups.set(cell,entry);
    }
    const k=mat.id*1048576+geo.id;
    let chunk=entry.parts.get(k);
    if(!chunk){chunk={mat,geo,list:[],radius:0};entry.parts.set(k,chunk)}
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(tilt, angle, 0, "YXZ");
    obj.updateMatrix();
    // Affine transform, final row implicit.
    const a=obj.matrix.elements;
    chunk.list.push(a[0],a[1],a[2],a[4],a[5],a[6],a[8],a[9],a[10],a[12],a[13],a[14]);
    let r=.88*sqrt(w*w+h*h+d*d);
    const lo=entry.bounds.min,hi=entry.bounds.max;
    lo.x=min(lo.x,x-r);lo.y=min(lo.y,y-r);lo.z=min(lo.z,z-r);
    hi.x=max(hi.x,x+r);hi.y=max(hi.y,y+r);hi.z=max(hi.z,z+r);
    chunk.radius=max(chunk.radius,r);
  }
  // Road signals and later district scenery share these materials.
  let steel = std({ color: 0x596269, metalness: 0.32 }),
    slate = std({ color: 0x26313d, metalness: 0.31 }),
    white = std({ color: 0xe0dfd4 }),
    wood = std({ color: 0x664736 }),
    leaf = std({ color: id === 5 ? 0x9cb8b6 : id === 6 ? 0x39702d : 0x254937 }),
    oxide = std({ color: 0xb2482d }),
    lamp = new T.MeshBasicMaterial({ color: 0xffdfaf }),
    stone = std({ color: id === 3 ? 0xad6842 : 0x777975, flatShading: true });
  function grain(color, n = 54000) {
    return tex(
      (x) => {
        let im = x.createImageData(512, 512),
          v = im.data,
          c = color
            .slice(1)
            .match(/../g)
            .map((n) => parseInt(n, 16));
        for (let i = 0; i < v.length; i += 4) {
          v[i] = c[0];
          v[i + 1] = c[1];
          v[i + 2] = c[2];
          v[i + 3] = 255;
        }
        for (let i = 0; i < n; i++) {
          let white = rand() < 0.5,
            a = (rand() * 512) | 0,
            b = (rand() * 512) | 0,
            w = 1 + ((rand() * 4) | 0),
            h = 1 + ((rand() * 4) | 0);
          for (let j = b; j < b + h; j++)
            for (let k = a; k < a + w; k++) {
              let o = ((j & 511) * 512 + (k & 511)) * 4;
              for (let z = o; z < o + 3; z++)
                v[z] = white ? v[z] * 0.925 + 19 : v[z] * 0.87;
            }
        }
        x.putImageData(im, 0, 0);
      },
      1,
      1,
    );
  }
  const asphaltSurfaces=new Map();
  function* surface(kind,base,repeat,progress) {
    let savedSeed = seed;
    seed = 1531 + kind.length * 3 + repeat;
    let N = (
        mobileGPU
          ? [256, 384, 768, 1024]
          : [
              256,
              512,
              kind === "road" ? 1024 : 768,
              kind === "road" ? 2048 : 1024,
            ]
      )[gfx.tex],
      c = document.createElement("canvas");
    const token=kind+"|"+base+"|"+N,stored=asphaltSurfaces.get(token);
    if(stored){
      c.width=c.height=N;c.getContext("2d").drawImage(stored.map.image,0,0);
      const copy=stored.map.clone();copy.image=c;copy.needsUpdate=true;
      seed=savedSeed;return {...stored,map:copy};
    }
    c.width = c.height = N;
    let x = c.getContext("2d"),
      im = x.createImageData(N, N),
      data = im.data,
      noise = new Float32Array(N * N),
      rgb = base.match(/\w\w/g).map((s) => parseInt(s, 16));
    for (let f of [4, 12, 47, 155, 510]) {
      let grid = new Float32Array(f*f),
        amp = kind === "road" ? (f < 40 ? 7 : 18) : kind === "water" ? 15 : 27;
      for(let z=0;z<grid.length;z++)grid[z]=rand()-.5;
      for (let j = 0; j < N; j++) {
        if(!(j%64))yield progress;
        let v = (j * f) / N,
          y = v | 0,
          b = v - y,
          l = y * f,
          m = ((y + 1) % f) * f;
        for (let i = 0; i < N; i++) {
          let u = (i * f) / N,
            k = u | 0,
            a = u - k,
            r = (k + 1) % f;
          noise[j * N + i] +=
            amp *
            mix(
              mix(grid[l + k], grid[l + r], a),
              mix(grid[m + k], grid[m + r], a),
              b,
            );
        }
      }
    }
    for (let j = 0; j < N * N; j++) {
      if((j&131071)===0)yield progress;
      let q = noise[j] + (rand() - 0.5) * (kind === "water" ? 1 : 32);
      for (let i = 0; i < 3; i++) data[j * 4 + i] = rgb[i] + q;
      data[j * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    function make(cv) {
      let t = new T.CanvasTexture(cv);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.anisotropy = min(R.capabilities.getMaxAnisotropy(),[1,4,8,16][gfx.tex]);
      return t;
    }
    let albedo = make(c);
    albedo.encoding = T.sRGBEncoding;
    let img = document.createElement("canvas");
    img.width = img.height = N;
    let cx = img.getContext("2d");
    for (let j = 0; j < N * N; j++) {
      if((j&131071)===0)yield progress;
      let f = noise[j];
      data[4 * j] = cl(230 + f, 135, 255);
      data[4 * j + 1] = cl(208 + f * 2, 80, 255);
      data[4 * j + 2] = cl(130 + f, 40, 230);
    }
    cx.putImageData(im, 0, 0);
    let orm = make(img),
      norm = document.createElement("canvas");
    norm.width = norm.height = N;
    for (let j = 0; j < N * N; j++) {
      if((j&131071)===0)yield progress;
      let a = noise[j],
        b = noise[(j + 1) % noise.length],
        d = noise[(j + N) % noise.length];
      data[j * 4] = 128 + (a - b) * 4;
      data[j * 4 + 1] = 128 + (d - a) * 4;
      data[j * 4 + 2] = 252;
    }
    norm.getContext("2d").putImageData(im, 0, 0);
    seed = savedSeed;
    const heights=document.createElement("canvas");heights.width=heights.height=N;
    for(let j=0;j<N*N;j++)data[4*j]=data[4*j+1]=data[4*j+2]=cl(128+noise[j]*4.6,0,255);
    heights.getContext('2d').putImageData(im,0,0);
    const relief=kind==='rock'?8:kind==='soil'?.049:kind==='water'?0:.004;
    let result={
      ...(relief?{displacementMap:make(heights),displacementScale:relief,displacementBias:-relief*.502}:{}),
      map: albedo,
      normalMap: make(norm),
      roughnessMap: orm,
      metalnessMap: orm,
      aoMap: orm,
      aoMapIntensity: 0.7,
    };
    if(kind==="road"){
      const neutral=document.createElement("canvas");neutral.width=neutral.height=N;
      neutral.getContext("2d").drawImage(c,0,0);let template=albedo.clone();template.image=neutral;
      asphaltSurfaces.set(token,{...result,map:template});
    }
    return result;
  }
  function canopy(variant) {
    let c = document.createElement("canvas");
    c.width = 768;
    c.height = 1024;
    let x = c.getContext("2d", { willReadFrequently: true }),
      clusters = new Map(),
      pine = [2, 4, 5].includes(id),
      snow = id === 5;
    x.translate(384, 1024);
    x.scale(0.59, 0.84);
    x.translate(-384, -1024);
    function limb(x0, y0, len, a, depth) {
      let X = x0 + len * sin(a),
        Y = y0 - len * cos(a);
      x.strokeStyle = depth > 2 ? "#443831" : "#554936";
      x.lineCap = "round";
      x.lineWidth = 1 + depth ** 2 * 0.57;
      x.beginPath();
      x.moveTo(x0, y0);
      x.quadraticCurveTo((X + x0) / 2 + len * 0.05, (Y + y0) / 2, X, Y);
      x.stroke();
      if (depth) {
        for (let i = -1; i <= 1; i++)
          limb(
            X,
            Y,
            len * (0.58 + rand() * 0.21),
            a * 0.78 + i * (0.36 + rand() * 0.56),
            depth - 1,
          );
      } else {
        let tone = cl(Math.floor((Y + 40) / 228), 0, 4),
          slot = tone * 4 + ((X + Y) & 3),
          sprite = clusters.get(slot);
        if (!sprite) {
          sprite = document.createElement("canvas");
          sprite.height = 84;
          sprite.width = 116;
          let leaf = sprite.getContext("2d", { willReadFrequently: true });
          for (let k = 0; k < 140; k++) {
            let b = rand() * 6.28,
              r = sqrt(rand()),
              xx = 58 + cos(b) * r * 48,
              yy = 42 + sin(b) * r * 34,
              lit = (42 - yy) / 70 + rand() * 0.45 + 0.024 * (2 - tone);
            leaf.fillStyle =
              snow && lit > 0.39
                ? "#d6e0e2"
                : pine
                  ? lit > 0.4
                    ? "#456447"
                    : lit > 0.14
                      ? "#2f523d"
                      : "#183528"
                  : lit > 0.48
                    ? "#81934b"
                    : lit > 0.26
                      ? "#586e34"
                      : lit > 0.07
                        ? "#385326"
                        : "#223921";
            leaf.beginPath();
            leaf.ellipse(xx, yy, 3 + rand() * 5, 2 + rand() * 2, b, 0, 7);
            leaf.fill();
          }
          clusters.set(slot, sprite);
        } else {
          for (let i = 0; i < 700; i++) rand();
        }
        x.drawImage(sprite, X - 58, Y - 42);
      }
    }
    if (pine) {
      x.fillStyle = "#493629";
      x.fillRect(376, 85, 16, 940);
      for (let j = 0; j < 18; j++)
        for (let side of [-1, 1])
          limb(
            384,
            830 - j * 41,
            112 - j * 5.6,
            side * (1.55 + rand() * 0.48),
            3,
          );
    } else {
      limb(384, 1024, 327, (variant - 1) * 0.06, 5);
      for (let k of [-1, 1]) limb(384, 715, 162, k * 0.8, 4);
    }
    let edge = x.createLinearGradient(0, 0, 768, 0);
    edge.addColorStop(0, "#0000");
    edge.addColorStop(0.09, "black");
    edge.addColorStop(0.91, "black");
    edge.addColorStop(1, "#0000");
    x.resetTransform();
    x.globalCompositeOperation = "destination-in";
    x.fillStyle = edge;
    x.fillRect(0, 0, 768, 1024);
    let t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    return std({
      map: t,
      alphaTest: 0.39,
      side: T.DoubleSide,
      roughness: 0.95,
    });
  }
  let crowns=[];
  for(let i=0;i<3;i++){crowns.push(canopy(i));yield .016*(i+1)}
  const woody=[0,1,2].map(i=>groveSkeleton(id===4&&i!==2,i));
  const bark=std({color:0x493b2c,roughness:.93});
  let foliage=new T.PlaneGeometry(1,1,3,3),
    street = [],
    windowMats = [];

  // Fold each crown in depth so that changing the view exposes a varied silhouette.
  const canopyPos=foliage.attributes.position;
  for(let j=0;j<canopyPos.count;j++){
    let u=canopyPos.getX(j),v=canopyPos.getY(j);
    canopyPos.setZ(j,.79*cos(u*4.8)*sin(3.14*(v+.5))+.21*u);
  }
  foliage.computeVertexNormals();
  let turf = yield* surface(
    "soil",
    "#" + (id === 1 ? 0x5f673b : map[4]).toString(16).padStart(6, "0"),
    590,.05,
  );

  // One shared surface, coarse horizon and streamed near patches. Each tile samples
  // the same global height field as the tires. The outer edge is always the coarse grid.
  const earthMat = std({ ...turf, vertexColors: true, roughness: 0.98 }),
    terrainTiles = [],
    tileSpan = 384;
  terrainFinish(earthMat);
  function* heightTile(b, n) {
    const g = new T.PlaneGeometry(tileSpan, tileSpan, n, n);
    g.rotateX(-PI / 2);
    const p = g.attributes.position,
      c = [],
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      if(n>16&&i>0&&i%((n+1)*2)===0)yield;
      let x = p.getX(i) + b.x,
        z = p.getZ(i) + b.z,
        h = land(x, z);
      if (
        n > 16 &&
        (i % (n + 1) === 0 || i % (n + 1) === n || i <= n || i >= n * (n + 1))
      ) {
        const pos=b.base.attributes.position;
        const u=(i%(n+1))*16/n,v=Math.floor(i/(n+1))*16/n;
        const m=min(15,Math.floor(u)),l=min(15,Math.floor(v)),j=l*17+m;
        h=mix(mix(pos.getY(j),pos.getY(j+1),u-m),mix(pos.getY(j+17),pos.getY(j+18),u-m),v-l);
      }
      p.setY(i, h);
      uv.setXY(i, x / 6144, -z / 6144);
      let a =
          0.84 +
          0.13 * sin(x * 0.015 + sin(z * 0.02)) * cos(z * 0.03) +
          0.076 * sin((x + z) * 0.082) +
          0.09 * cos(z * 0.004 + x * 0.007),
        salt = id === 0 || id===10 ? cl(1 - abs(river(x, z) - 14) / 18) : 0,
        field =
          (id===10 && (x>510||z>810))
            ? 0.22 * sin(Math.floor(z / 90) * 17 + Math.floor(x / 154) * 0.92)
            : 0;
      c.push(
        a + salt * 2.3 + field,
        a + 0.75 * salt + field * 0.3,
        a + salt * 1.9 - field * 0.44,
      );
    }
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    g.setAttribute("uv2", uv);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  for (let i = -8; i < 8; i++)
    for (let j = -8; j < 8; j++) {
      if((j+8)%4===0)yield .05+.13*((i+8)*16+j+8)/256;
      let b = { x: (i + 0.5) * tileSpan, z: (j + 0.5) * tileSpan };
      b.base = heightTile(b,16).next().value;
      b.o = mesh(b.base, earthMat, b.x, 0, b.z);
      b.o.receiveShadow = true;
      b.o.updateMatrix();b.o.matrixAutoUpdate=false;
      terrainTiles.push(b);
    }
  // Collision heights stay available while individual fine terrain levels stream.
  const terrainJobs={pick:null,iterator:null,task:0,closed:false,queued:[],stamp:-1,x:1e8,z:1e8};
  const whenIdle=window.requestIdleCallback?(cb=>window.requestIdleCallback(cb,{timeout:85})):(cb=>setTimeout(cb,12));
  function stopTiles(){
    const j=terrainJobs;j.closed=true;
    if(j.task)(window.cancelIdleCallback||window.clearTimeout).call(window,j.task);
    j.iterator?.return();j.iterator=null;j.queued.length=0;
  }
  function refineTiles(deadline){
    const j=terrainJobs;j.task=0;
    if(j.closed||document.hidden||page!=="drive"&&page!=="photo"&&page!=="replay")return;
    if(!j.iterator){
      if(!j.queued.length)return;
      j.pick=j.queued.shift();
      j.iterator=heightTile(j.pick,[32,48,64,80][gfx.detail]);
    }
    const end=performance.now()+(mobileGPU?.85:1.75);
    do {
      const item=j.iterator.next();
      if(item.done){
        const b=j.pick;
        if(!j.closed&&b.want){
          b.high?.dispose();b.high=item.value;b.o.geometry=b.high;b.level=gfx.detail;
        }else item.value.dispose();
        j.iterator=j.pick=null;break;
      }
    }while(performance.now()<end&&(!deadline||deadline.timeRemaining()>.4));
    if(!j.closed&&(j.iterator||j.queued.length))j.task=whenIdle(refineTiles);
  }
  function streamTiles(p,t){
    const j=terrainJobs;
    if(t-j.stamp<.19&&dist2(j,p)<16**2&&j.gfx===gfx.detail){
      if(!j.task&&(j.iterator||j.queued.length))j.task=whenIdle(refineTiles);
      return;
    }
    j.stamp=t;j.x=p.x;j.z=p.z;j.gfx=gfx.detail;j.queued.length=0;
    const ahead=cl((p.v||0)*2.6,-95,205),
      x=p.x+sin(p.yaw)*ahead,z=p.z+cos(p.yaw)*ahead;
    let count=0;
    for(const b of terrainTiles){
      const d=dist2(b,p),lead=(b.x-x)**2+(b.z-z)**2;
      b.o.visible=d<(S.fog.far+361)**2;
      if(b.o.visible)count++;
      b.want=d<491**2||lead<486**2;
      if(d>765**2&&b.high){
        b.o.geometry=b.base;b.high.dispose();b.high=null;
      }
      if(b.want&&b!==j.pick&&(!b.high||b.level!==gfx.detail)){
        b.priority=d*.64+lead*.36;j.queued.push(b);
      }
    }
    budget.chunks=count;
    j.queued.sort((a,b)=>a.priority-b.priority);
    if(!j.task&&(j.iterator||j.queued.length))j.task=whenIdle(refineTiles);
  }

  const ocean = mesh(
    new T.PlaneGeometry(
      6800,
      6800,
      gfx.detail < 1 ? 80 : 160,
      gfx.detail < 1 ? 80 : 160,
    ),
    std({
      ...(yield* surface(
        "water",
        id === 5
          ? "#87bece"
          : id === 6
            ? "#1dabb1"
            : id === 1
              ? "#205c78"
              : "#12566c",
        180,.18,
      )),
      normalScale: new T.Vector2(0.24, 0.34),
      roughness: 0.27,
      metalness: 0.32,
      envMap: cube.texture,
    }),
    0,
    sea(),
  );
  ocean.rotation.x = -PI / 2;
  ocean.visible = true;
  let ridge = new T.PlaneGeometry(
    7600,
    7600,
    gfx.detail < 1 ? 132 : 220,
    gfx.detail < 1 ? 132 : 220,
  );
  ridge.rotateX(-PI / 2);
  let rp = ridge.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    if((i&4095)===0)yield .18+.018*i/rp.count;
    let x = rp.getX(i),
      z = rp.getZ(i),
      r = hypot(x, z),
      amp = id===4 ? 1440 : id===10 ? 885 : 780;
    let h = 0;
    for (let j = 1; j < 60; j *= 2)
      h +=
        abs(sin(x * j * 0.0037 + cos(z * j * 0.002)) * cos(z * j * 0.004)) / j;
    rp.setY(
      i,
      -90 +
        cl((r - 2270) / 960) *
          amp *
          (0.25 + h * 0.69) *
          (id===0?1.-smoothBand((x-550)/1600):1),
    );
  }
  ridge.computeVertexNormals();
  const alpineTint=[];
  for(let i=0;i<rp.count;i++){
    const x=rp.getX(i),z=rp.getZ(i),h=rp.getY(i),slope=1-ridge.attributes.normal.getY(i);
    const cut=reliefNoise(x*.005,z*.004)*130;
    const snowCap=id===4?smoothBand((h-585+cut-430*slope)/153):0;
    const stony=smoothBand((h+cut*1.05-210+875*slope)/385);
    alpineTint.push(mix(.12+stony*.39,1.65,snowCap),mix(.235+stony*.23,1.69,snowCap),mix(.112+stony*.29,1.78,snowCap));
  }
  ridge.setAttribute("color",new T.Float32BufferAttribute(alpineTint,3));
  ridge.setAttribute("uv2", ridge.attributes.uv);
  let ridgeMesh = mesh(
    ridge,
    std({
      ...(yield* surface("rock","#d4d3cc",115,.19)),vertexColors:true,
      roughness: 0.97,
    }),
  );
  ridgeMesh.material.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <fog_fragment>",
      "gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(0.,4050.,length(vViewPosition)));",
    );
  };
  let roadWeather = { water: { value: 0 }, ice: { value: 0 } };
  function groundMaterial(material,kind) {
    return roadFinish(material,roadWeather,kind);
  }
  const mats = {};
  function* asphalt(e,progress) {
    let k = e.kind + (e.w >= 8 ? "wide" : "two");
    if (mats[k]) return mats[k];
    let surf = yield* surface(
        "road",
        e.kind === "dirt" ? "#896449" : id === 5 ? "#737d86" : "#393b3d",
        1,progress,
      ),
      t = surf.map,
      x = t.image.getContext("2d");
    x.scale(t.image.width / 512, t.image.width / 512);
    if (e.kind !== "dirt") {
      for (let a of [100, 171, 341, 412]) {
        let gr = x.createLinearGradient(a - 28, 0, a + 28, 0);
        gr.addColorStop(0, "#0000");
        gr.addColorStop(0.5, "#10131844");
        gr.addColorStop(1, "#0000");
        x.fillStyle = gr;
        x.fillRect(a - 28, 0, 56, 512);
      }
      for (let i = 0; i < 18; i++) {
        let u = rand() * 512,
          v = rand() * 512;
        x.strokeStyle = "#15171c55";
        x.beginPath();
        x.moveTo(u, v);
        for (let j = 0; j < 6; j++)
          x.lineTo((u += rand() * 10 - 5), (v += rand() * 8));
        x.stroke();
      }
      for(let j=0;j<4;j++){
        let y=rand()*490,u=rand()*420;
        x.fillStyle="#1018231a";x.fillRect(u,y,20+rand()*40,7+rand()*26);
        x.fillStyle="#e7dfbf14";x.fillRect(u,y+1,19+rand()*40,.8);
      }
      x.fillStyle = "#e1e1d3ec";
      for (let u of [10, 497]) x.fillRect(u, 0, 5, 512);
      if (e.w >= 8 && id !== 9)
        for (let u of [128, 384]) x.fillRect(u, 0, 4, 170);
      x.fillStyle = [0,2,3,9,10].includes(id) ? "#e9e8dc" : "#ebc476";
      if (id !== 9 && e.kind !== "track")
        for (let u of [251, 258]) x.fillRect(u, 0, 3, 512);
      if (id === 9 || e.kind === "track")
        for (let i = 0; i < 8; i++) {
          x.fillStyle = i % 2 ? "white" : "#b21e18";
          for (let u of [0, 492]) x.fillRect(u, i * 64, 20, 64);
        }
    }
    for(let j=0;j<840;j++){
      x.fillStyle=j%2?"#24242444":"#99826d11";
      x.fillRect(rand()*512,rand()*512,1.5*rand(),.25+rand()*2);
    }
    return (mats[k] = groundMaterial(
      std({
        ...surf,
        normalScale: new T.Vector2(e.kind==="dirt"?.85:.21,e.kind==="dirt"?.49:.21),
        roughness: 0.77,
        side: T.DoubleSide,
        envMap: cube.texture,
      }),e.kind,
    ));
  }
  let tokens = [],
    signals = [],
    gate = new T.Group();
  S.add(gate);
  let neon = new T.MeshBasicMaterial({ color: 0x50f6ff }),
    gold = new T.MeshBasicMaterial({ color: 0xffbc42 });
  for (let side of [-1, 1])
    mesh(new T.BoxGeometry(0.32, 7, 0.32), neon, side * 8, 3.5, 0, gate);
  mesh(new T.BoxGeometry(16, 0.38, 0.32), neon, 0, 7, 0, gate);
  function sign(txt, q, w = 5) {
    let t = tex(
      (x) => {
        x.fillStyle = "#114947";
        x.fillRect(0, 0, 512, 512);
        x.strokeStyle = "white";
        x.lineWidth = 9;
        x.strokeRect(9, 9, 494, 494);
        x.fillStyle = "white";
        x.font = "bold 113px Arial";
        x.textAlign = "center";
        x.fillText(txt, 256, 294, 435);
      },
      1,
      1,
    );
    let m = mesh(
      new T.BoxGeometry(w, 1.6, 0.12),
      std({ map: t, emissiveMap: t, emissive: 0x606060 }),
      q.x,
      q.y + 3.6,
      q.z,
    );
    m.rotation.y = q.ang;
    put(steel, q.x, q.y + 1.6, q.z, 0.15, 3.2, 0.15);
    solid(q.x, q.z, 0.14, 0.14, "Sign");
  }

  function hasClearance(q, e, padding = 0) {
    for (let a of roads[key(q.x, q.z)] || []) {
      if (a.e === e) continue;
      let dx = q.x - a.x,
        dz = q.z - a.z,
        t = cl((dx * a.dx + dz * a.dz) / a.len2),
        X = dx - a.dx * t,
        Z = dz - a.dz * t;
      if (X * X + Z * Z < (a.e.w + padding) ** 2) return false;
    }
    return true;
  }
  function findVerge(e, far, s, off, pad) {
    for (let j = 0; j < 46; j += 2) {
      let q = sample(e, far ? e.length - s - j : s + j, off);
      if (hasClearance(q, e, pad) && near(q.x, q.z).d >= e.w - 0.5) return q;
    }
  }
  const armco=railProfile();
  const galvanised=std({color:0xa5a7a8,metalness:.52,roughness:.38,side:T.DoubleSide});
  const catseye=new T.MeshBasicMaterial({color:0xffbd50});
  for (let [i, e] of edges.entries()) {
    yield .2+.18*i/edges.length;
    let ar = [],
      uv = [],
      ix = [],
      s = 0;
    const dirt=e.kind==='dirt',across=dirt?10:6,along=dirt?4:2;
    const rows=(e.ps.length-1)*along;
    for(let row=0;row<=rows;row++) {
      s=e.length*row/rows;
      const a=sample(e,s-1.8),b=sample(e,s+1.8),p=sample(e,s);
      const angle=atan2(b.x-a.x,b.z-a.z);
      for(let col=0;col<=across;col++){
        const t=col/across,u=(2*t-1)*e.w,x=p.x+cos(angle)*u,z=p.z-sin(angle)*u;
        ar.push(x,roadY(e,x,z)+.065+i*.003+pavementRelief(x,z,dirt),z);
        uv.push(t,s/(e.w>=8?15.5:10.5));
        const k=row*(across+1)+col,m=k-across-1;
        if(row&&col)ix.push(m-1,k-1,m,k-1,k,m);
      }
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(ar, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(ix);
    geo.setAttribute("uv2", geo.attributes.uv);
    geo.computeVertexNormals();
    let road = mesh(geo, (yield* asphalt(e,.2+.18*i/edges.length)));
    road.receiveShadow = true;
    e.token = sample(e, e.length * 0.55, 1.8*laneHand());
    tokens.push(
      mesh(
        new T.TorusGeometry(0.72, 0.125, 8, 24),
        gold,
        e.token.x,
        e.token.y + 1.3,
        e.token.z,
      ),
    );
    for (let side of [-1, 1]) {
      let end = side === 1 ? e.b : e.a,
        off = laneHand()*side * (e.w + 1.7),
        q = findVerge(e, side === 1, 25, off, 2.8);
      if (q) sign(pois[end] || "Centre", q);
      if (points[end].links.length >= 3) {
        let a = findVerge(e, side === 1, 12, off, 0.75);
        if (!a) continue;
        put(steel, a.x, a.y + 2.5, a.z, 0.2, 5, 0.2);
        solid(a.x, a.z, 0.16, 0.16, "Signal");
        const angle=a.ang+(side===1?PI:0);
        put(steel,a.x,a.y+4.28,a.z,.54,1.49,.44,box,angle);
        const lamps=[];
        for(let j=0;j<3;j++){
          const m=new T.MeshBasicMaterial({color:0x181e23});
          const o=mesh(new T.CircleGeometry(.187,14),m,a.x+.231*sin(angle),a.y+4.74-.46*j,a.z+.231*cos(angle));
          o.rotation.y=angle;lamps.push(m);
          put(slate,o.position.x+.083*sin(angle),o.position.y+.199,o.position.z+.083*cos(angle),.49,.053,.265,box,angle);
        }
        signals.push({lamps,end,e});
      }
    }
    for (let j = 18; j < e.length - 16; j += 5) {
      let q = sample(e, j),
        bridge = !e.ford && river(q.x, q.z) < 28,
        tunnel =
          tunnelAt(e,j);
      if (
        bridge ||
        tunnel ||
        (id === 6 && i === 0) ||
        (id === 2 && i === 0) ||
        (id === 2 && i > 3 && i < 9) ||
        id === 9
      ) {
        for (let side of [-1, 1]) {
          let p = sample(e, j, (e.w + 0.5) * side),
            h = tunnel ? 7 : 1;
          if (
            ![-2, 0, 2].every((ds) => {
              let u = sample(e, j + ds, (e.w + 0.5) * side);
              return hasClearance(u, e, 1.1) && near(u.x, u.z).d > e.w - 0.26;
            })
          )
            continue;
          const start=sample(e,j-2.5,(e.w+.5)*side),end=sample(e,j+2.5,(e.w+.5)*side);
          const run=dist(start,end),grade=-atan2(end.y-start.y,max(.1,run));
          const angle=atan2(end.x-start.x,end.z-start.z);
          const roadLevel=p.y+arcBank(e,j)*(e.w+.5)*side+.065+i*.003;
          if(tunnel){
            put(stone,p.x,roadLevel+h/2-.13,p.z,.48,h+.25,run+.31,box,angle,grade);
            put(white,p.x,roadLevel+.75,p.z,.516,.18,run+.17,box,angle,grade);
          }else{
            put(steel,p.x,roadLevel+.29,p.z,.157,1.24,.168,box,angle);
            put(galvanised,p.x,roadLevel+.69,p.z,.282,.427,run+.134,armco,angle,grade);
            if(bridge||id===9)put(galvanised,p.x,roadLevel+.282,p.z,.282,.36,run+.134,armco,angle,grade);
            if((j-18)%15===0)put(catseye,p.x,roadLevel+.947,p.z,.193,.09,.09,box,angle);
          }
          solidRail(start,end,tunnel?.258:.158,tunnel?"Tunnel wall":"Guardrail");
        }
        if (tunnel) {
          if ((j-18)%20===0) street.push(V(q.x,q.y+5.95,q.z));
          put(stone, q.x, q.y + 7, q.z, e.w * 2 + 2, 1, 5.6, box, q.ang);
          put(lamp, q.x, q.y + 6.4, q.z, 2, 0.12, 0.35, box, q.ang);
        }
        if (bridge) {
          if(e.wood)for(let n=-5;n<5;n++){
            const v=sample(e,j+.25+n*.5);
            put(wood,v.x,v.y+.048+i*.003,v.z,2*e.w,.14,.477,box,v.ang);
          }
          put(e.wood?wood:steel, q.x, q.y - 0.65, q.z, e.w * 2, 1, 5.5, box, q.ang);
          if (j % 20 === 18) put(steel, q.x, q.y - 23, q.z, 3, 45, 3);
        }
      }
      if (
        !(id === 1 && i === 1 && j < 610) &&
        !(id === 6 && i === 0) &&
        (j - 18) % 45 === 0 &&
        e.kind !== "dirt"
      ) {
        let a = sample(e, j, e.w + 2.6);
        if (!hasClearance(a, e, 1)) continue;
        put(steel, a.x, a.y + 4, a.z, 0.17, 8, 0.17);
        let X = a.x + cos(a.ang) * 2.75,
          Z = a.z - sin(a.ang) * 2.75;
        street.push(V(X, a.y + 7.78, Z));
        put(steel, a.x, a.y + 2.1, a.z, 0.28, 4.2, 0.28, cyl);
        put(
          steel,
          (X + a.x) / 2,
          a.y + 8,
          (Z + a.z) / 2,
          3,
          0.11,
          0.15,
          box,
          a.ang,
        );
        put(steel, X, a.y + 8, Z, 1.35, 0.18, 0.52, box, a.ang);
        put(lamp, X, a.y + 7.89, Z, 1.16, 0.05, 0.43, box, a.ang);
        solid(a.x, a.z, 0.12, 0.12, "Streetlight");
      }
    }
  }
  const districtSites = [],
    motors = [],
    localLights = [],
    panes = std({ envMap:cube.texture, envMapIntensity:.76,color: 0x365062, metalness: 0.59, roughness: 0.22 }),
    chalk = std({ color: 0xd4c7ae, roughness: 0.86 }),
    redClay = std({ color: 0x993e29, roughness: 0.78 }),
    ochre = std({ color: 0xe89220, metalness: 0.24, roughness: 0.49 }),
    bronze = std({ color: 0xb18d55, metalness: 0.67, roughness: 0.31 }),
    concrete = std({ map: grain("#908e88", 35000), roughness: 0.9 }),
    litGlass = new T.MeshBasicMaterial({ color: 0xffe5b6 });
  function roadside(e, side) {
    let urban = [0, 7, 8].includes(id) || id===10&&e.limit<=60,
      width = urban ? 3.15 : id === 9 ? 2.2 : 1.12,
      pts = [],
      uvs = [],
      tri = [];
    let sections = Math.max(2, Math.ceil((e.length - 32) / 5));
    for (let i = 0; i <= sections; i++) {
      let atS = 16 + ((e.length - 32) * i) / sections;
      for (let k = 0; k < 4; k++) {
        let q = sample(
          e,
          atS,
          side * (e.w + [-0.09, 0.12, width, width + 0.3][k]),
        );
        let edgeY=roadY(e,q.x,q.z)+e.ordinal*.003;
        pts.push(
          q.x,
          hasClearance(q, e, 0.75)
            ? edgeY +
                [0.045, urban ? 0.2 : 0.06, urban ? 0.19 : 0.015, -0.34][k]
            : edgeY - 0.14,
          q.z,
        );
        uvs.push(k / 3, atS / 3);
        if (k < 3 && i) {
          let a = 4 * i + k;
          tri.push(a - 4, a, a + 1, a - 4, a + 1, a - 3);
        }
      }
      if (i % 4 === 0 && !urban && e.kind !== "dirt") {
        let p = sample(e, atS, side * (e.w + 0.48));
        if (!hasClearance(p, e, 0.55)) continue;
        put(white, p.x, p.y + 0.33, p.z, 0.12, 0.72, 0.13, box, p.ang);
        put(slate, p.x, p.y + 0.61, p.z, 0.135, 0.18, 0.16, box, p.ang);
        put(ochre, p.x, p.y + 0.63, p.z, 0.144, 0.065, 0.166, box, p.ang);
      }
      if (urban && i % 5 === 2) {
        let p = sample(e, atS, side * (e.w + 0.34));
        for (let u = -3; u <= 3; u++) {
          let pos = sample(e, atS + u * 0.11, side * (e.w + 0.33));
          put(
            steel,
            pos.x,
            roadY(e,pos.x,pos.z)+.213+e.ordinal*.003,
            pos.z,
            0.29,
            0.014,
            0.068,
            box,
            p.ang,
          );
        }
      }
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(tri);
    geo.computeVertexNormals();
    let o = mesh(geo, urban ? paving : verge);
    o.receiveShadow = true;
  }
  asphaltSurfaces.clear();
  let paving = std({ map: grain("#898780"), side: T.DoubleSide }),
    verge = std({
      map: grain(id === 5 ? "#ccd3d9" : id === 3 ? "#c89b69" : "#827566"),
      side: T.DoubleSide,
    });
  for (const [ix,e] of edges.entries()){yield .38+.09*ix/edges.length; for(let k of [-1,1])roadside(e,k)}

  const junction = std({ map: grain("#393b3d"), roughness: 0.77 });
  for (let p of points) {
    let pad = mesh(
      new T.CircleGeometry(max(...p.links.map((e) => e.w)) * 1.13, 32),
      junction,
      p.x,
      ground(p.x, p.z) + 0.197,
      p.z,
    );
    pad.rotation.x = -PI / 2;
    pad.rotation.z = 0;pad.receiveShadow=true;
    let v = pad.geometry.attributes.position;
    for (let j = 0; j < v.count; j++)
      v.setZ(j, ground(p.x + v.getX(j), p.z - v.getY(j)) - ground(p.x, p.z));
  }
  let facades = Array.from({ length: 5 }, (_, i) => {
    let paint = (x, lit) => {
      x.fillStyle = lit
        ? "black"
        : ["#928575", "#6a747c", "#b4a28b", "#ad9880", "#72828b"][i];
      x.fillRect(0, 0, 512, 512);
      for (let j = 0; j < 5; j++) {
        let a = j * 102 + 9;
        let gl = x.createLinearGradient(0, 54, 0, 426);
        gl.addColorStop(0, "#263541");
        gl.addColorStop(0.45, "#647888");
        gl.addColorStop(1, "#24313a");
        x.fillStyle = lit ? (rand() < 0.35 ? "#ffc177" : "black") : gl;
        x.fillRect(a, 49, 84, 354);
        x.fillStyle = lit ? "black" : "#26323b";
        x.fillRect(a + 41, 49, 2, 356);
        x.fillRect(a, 137, 84, 10);
        if (!lit) {
          x.fillStyle = "#080e1744";
          x.fillRect(a, 48, 84, 41);
          x.fillRect(a - 2, 418, 88, 21);
          x.fillStyle = "#cdcecb";
          x.fillRect(a - 2, 405, 88, 12);
          x.fillStyle = "#11182366";
          x.fillRect(0, 491, 512, 21);
        }
      }
    };
    let m = std({
      envMap:cube.texture,envMapIntensity:.48,
      map: tex((x) => paint(x, false), 1, 1),
      emissiveMap: tex((x) => paint(x, true), 1, 1),
      emissive: 0xffffff,
      roughness: 0.51,
      metalness: 0.18,
    });
    facadeFinish(m,i);windowMats.push(m);
    return m;
  });
  buildingSurfaces(box,[concrete,chalk,wood,oxide],facades);
  // District landmarks use local coordinates. Reserve their ground before placing infill.

  // Course art, positioned from the same samples used for the racing line and traffic.
  const ember = std({ color: 0xc93821, roughness: 0.46, metalness: 0.28 }),
    rope = std({ color: 0x7c3027, metalness: 0.57 }),
    snow = std({ color: 0xe3e8ee }),
    skyGlass = std({ envMap:cube.texture,envMapIntensity:.89,color: 0x15415a, roughness: 0.18, metalness: 0.4 });
  function reservedRoute(x, z) {
    if (id === 2 && abs(x) < 57 && z < 0 && z > -425) return true;
    if (id === 1 && abs(x) < 26 && z < -335 && z > -948) return true;
    if (id === 6 && x > 12 && z < 22 && z > -430) return true;
    if (id === 9 && z < 0 && z > -560 && near(x, z).d < 35) return true;
    return false;
  }
  function cord(mat, pts, r = 0.13) {
    let o = mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts),
        max(6, pts.length * 3),
        r,
        7,
        false,
      ),
      mat,
    );
    o.castShadow = true;
    return o;
  }
  function board(txt, x, y, z, w, h, a, accent = "#ffd343") {
    let cv = document.createElement("canvas");
    cv.width = 1024;
    cv.height = 192;
    let b = cv.getContext("2d");
    b.fillStyle = "#101924";
    b.fillRect(0, 0, 1024, 192);
    b.fillStyle = accent;
    b.fillRect(0, 179, 1024, 12);
    b.save();
    b.transform(1, 0, -0.38, 1, 0, 0);
    for (let i = 0; i < 3; i++) b.fillRect(88 + i * 38, 28, 26, 112);
    b.restore();
    b.font = "italic 900 102px Arial";
    b.fillStyle = "#fff";
    b.textAlign = "center";
    b.fillText(txt, 569, 119, 760);
    let t = new T.CanvasTexture(cv);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    let o = mesh(
      new T.PlaneGeometry(w, h),
      std({ map: t, side: T.DoubleSide, emissiveMap: t, emissive: 0x777777 }),
      x,
      y,
      z,
    );
    o.rotation.y = a;
    put(
      slate,
      x - 0.16 * sin(a),
      y,
      z - 0.16 * cos(a),
      w + 0.08,
      h + 0.08,
      0.23,
      box,
      a,
    );
  }
  function gantry(e, s, txt) {
    let p = sample(e, s),
      w = e.w + 2;
    for (let k of [-1, 1]) {
      let r = sample(e, s, k * w);
      for (let side of [-1, 1])
        put(
          steel,
          r.x + sin(p.ang) * side * 0.45,
          p.y + 3.84,
          r.z + cos(p.ang) * side * 0.45,
          0.21,
          8,
          0.21,
        );
      solid(r.x, r.z, 0.56, 0.56, "Race tower");
      for (let a = 0; a < 8; a++)
        put(
          steel,
          r.x,
          p.y + 0.48 + a * 0.96,
          r.z,
          0.11,
          1.32,
          0.1,
          box,
          p.ang,
          a % 2 ? 0.73 : -0.73,
        );
    }
    put(steel, p.x, p.y + 7.05, p.z, 2 * w + 0.5, 0.16, 1.3, box, p.ang);
    put(steel, p.x, p.y + 8.78, p.z, 2 * w + 0.5, 0.15, 1.3, box, p.ang);
    for (let k of [-1, 1])
      board(
        txt,
        p.x + sin(p.ang) * k * 0.6,
        p.y + 7.91,
        p.z + cos(p.ang) * k * 0.6,
        2 * w + 0.2,
        1.63,
        p.ang + (k < 0 ? PI : 0),
      );
  }
  function cliff(x, z, r, h, tint, phase) {
    // Tapered radial ridges with fluting, scree, and vegetation on ledges.
    let shape = [],
      ix = [],
      col = [],
      uv = [],
      N = 48,
      L = 26,
      y = land(x, z) - 14;
    for (let j = 0; j <= L; j++)
      for (let i = 0; i <= N; i++) {
        let k = (i * 2 * PI) / N,
          u = j / L,
          b =
            sin(7 * k + phase + 1.2 * u) +
            0.53 * sin(13 * k + 4 * u) +
            0.31 * cos(23 * k + 6 * u);
        let w =
            r *
            (0.01 + Math.pow(1 - u, 0.63)) *
            (0.84 + 0.14 * b + 0.05 * cos(j * 1.2 + k * 5)),
          dx = w * cos(k) + r * 0.22 * sin(phase + u * 3) * u,
          dz = w * sin(k) + r * 0.23 * u;
        let yy = h * u + (2 + sin(k * 3) * 1.3) * sin(j * 0.5 + phase + k * 5);
        shape.push(x + dx, y + yy, z + dz);
        uv.push((i / N) * 3, u * 5);
        let c = new T.Color(tint).multiplyScalar(
          0.63 + 0.25 * sin(k * 9 + u) + 0.17 * rand(),
        );
        if ((id === 2 || id === 5) && u > 0.86 + sin(k * 4) * 0.04)
          c.lerp(new T.Color(0xe4e8ed), 0.75);
        if (id !== 3 && id !== 5 && u < 0.68 && b > 0.62)
          c.lerp(new T.Color(0x284623), 0.59);
        col.push(c.r, c.g, c.b);
        let n = j * (N + 1) + i;
        if (i && j) ix.push(n - N - 2, n - 1, n, n - N - 2, n, n - N - 1);
      }
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(shape, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    let o = mesh(
      g,
      std({
        map: ridgeMesh.material.map,
        vertexColors: true,
        roughness: 0.97,
        side: T.DoubleSide,
      }),
    );
    o.castShadow = o.receiveShadow = true;
    solid(x, z, r * 0.52, r * 0.52, "Cliff");
    districtSites.push({ x, z, r: r * 0.8 });
  }
  const palmBlade = (() => {
    let a = [],
      u = [],
      f = [];
    for (let i = 0; i <= 23; i++) {
      let t = i / 23,
        d = 0.48 * Math.pow(sin(PI * t), 0.7) * (i % 2 ? 0.76 : 1);
      for (let j of [-1, 0, 1]) {
        a.push(
          j * d,
          1.64 * t - 2.98 * t * t - 0.25 * abs(j) * sin(PI * t),
          4.1 * t - 0.14 * abs(j),
        );
        u.push(j * 0.5 + 0.5, t);
      }
      if (i) {
        let n = i * 3;
        for (let j = 0; j < 2; j++) {
          let v = n + j;
          f.push(v - 3, v, v + 1, v - 3, v + 1, v - 2);
        }
      }
    }
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(u, 2));
    g.setIndex(f);
    g.computeVertexNormals();
    return g;
  })();
  const palmLeaf=tex(c=>{
    c.clearRect(0,0,512,512);c.fillStyle='#eeeeee';c.fillRect(247,0,18,512);
    for(let j=0;j<37;j++)for(let k of [-1,1]){
      const y=j*13-25;
      c.fillStyle=j%3?'#eeeac4':'#faffef';
      c.beginPath();c.moveTo(256,y);
      c.quadraticCurveTo(256+k*177,y+36,256+k*256,y+146);
      c.lineTo(256+k*108,y+63);c.lineTo(256,y+16);c.fill();
    }
  },1,1);
  let frondM = [0x38632e, 0x6d8d3d, 0x224a2b].map((color) =>
    std({ color,map:palmLeaf,alphaTest:.35, side: T.DoubleSide, roughness: 0.81 }),
  );
  function fronds(x, y, z, h) {
    for (let l = 0; l < 13; l++) {
      let d = 0.52 + h * 0.038 + rand() * 0.14;
      put(
        frondM[l % 3],
        x,
        y,
        z,
        d,
        d,
        d,
        palmBlade,
        l * 2.4 + x,
        (l % 3) * 0.29 - 0.45,
      );
    }
  }
  if (id === 1) {
    // Solana viaduct. The 380 m catenary run follows the actual drivable deck.
    let e = edges[1],
      s0 = 105,
      s1 = 464;
    for (let k of [-1, 1]) {
      let points = [],
        a0 = sample(e, s0, k * 10.25),
        a1 = sample(e, s1, k * 10.25);
      for (let s = 32; s < 553; s += 4) {
        let p = sample(e, s, k * 10.25),
          t = cl((s - s0) / (s1 - s0)),
          h =
            s < s0
              ? mix(5, 69, (s - 32) / (s0 - 32))
              : s > s1
                ? mix(69, 5, (s - s1) / (553 - s1))
                : 69 - 55 * 4 * t * (1 - t);
        points.push(V(p.x, p.y + h, p.z));
        if (s % 12 === 8)
          put(rope, p.x, p.y + (h + 1) * 0.5, p.z, 0.105, h - 1, 0.105, cyl);
        put(ember, p.x, p.y + 0.4, p.z, 0.42, 1.1, 4.3, box, p.ang);
        put(rope, p.x, p.y - 1.21, p.z, 1.14, 2.1, 4.13, box, p.ang);
        if (s % 8 === 0)
          put(ember, p.x, p.y - 1.42, p.z, 0.62, 4.7, 0.48, box, p.ang, 0.96);
      }
      cord(ember, points, 0.335);
    }
    for (let s of [s0, s1]) {
      let p = sample(e, s);
      for (let k of [-1, 1]) {
        let q = sample(e, s, 10.25 * k);
        put(concrete, q.x, sea() - 0.8, q.z, 7, 10, 11);
        for (let i = 0; i < 6; i++) {
          let w = 3.25 - 0.23 * i;
          put(ember, q.x, p.y + 6 + i * 11.7, q.z, w, 11.85, w * 1.27);
          for (let j of [-1, 1])
            put(
              rope,
              q.x + j * w * 0.38,
              p.y + 6 + i * 11.7,
              q.z,
              0.25,
              11.86,
              w * 1.32,
            );
        }
        put(ember, q.x, (p.y + sea()) / 2, q.z, 4, p.y - sea() + 3, 5);
        put(lamp, q.x, p.y + 70.9, q.z, 0.58, 0.6, 0.58);
        solid(q.x, q.z, 1.68, 2.12, "Bridge pylon");
      }
      for (let h of [16, 34, 52, 67]) {
        put(ember, p.x, p.y + h, p.z, 20, 2.9, 2.5, box, p.ang);
        for (let k of [-1, 1]) {
          let ar = [];
          for (let j = 0; j <= 10; j++) {
            let q = sample(e, s, k * (3 + j * 0.67));
            ar.push(V(q.x, p.y + h - 1.14 - 4 * (j / 10) ** 3, q.z));
          }
          cord(ember, ar, 0.65);
        }
      }
    }
    for (let j = 0; j < 5; j++) {
      let q = sample(e, 573 + 18 * j, -10);
      board(
        "›  ›  ›",
        q.x,
        q.y + 2.4,
        q.z,
        5,
        2.18,
        q.ang + PI - 0.31,
        "#31fac2",
      );
      put(steel, q.x, q.y + 0.84, q.z, 0.2, 2, 0.2);
    }
  }
  if (id === 2 || id === 9) {
    let e = edges[0],
      cloth = [0x344e68, 0x792e20, 0xe6bd65, 0x30343b, 0xbdb7aa, 0x417887].map(
        (color) => std({ color }),
      ),
      skin = [0xb68462, 0x815643, 0xd5ab8d].map((color) => std({ color })),
      headG = new T.SphereGeometry(0.5, 6, 5);
    gantry(e, 86, id === 9 ? "VELOCITY   /   GP" : "ALPINE PASS    02");
    gantry(e, e.length - 48, id === 9 ? "THE ASCENT" : "PASS   /   NORTH");
    for (let k of [-1, 1]) {
      for (let s = 109; s < (id === 2 ? 310 : 205); s += 6) {
        let base = sample(e, s, (e.w + 5) * k);
        for (let j = 0; j < 6; j++) {
          let q = sample(e, s, k * (e.w + 5 + j * 0.99)),
            h = base.y + 1.1 + j * 0.57;
          put(concrete, q.x, h - 2.11, q.z, 1.08, 4.2, 6.25, box, q.ang);
          put(slate, q.x, h + 0.1, q.z, 0.95, 0.17, 6.1, box, q.ang);
          if (j === 5)
            put(steel, q.x, h + 1.25, q.z, 0.12, 2.6, 6.22, box, q.ang);
          for (let l = -3; l < 4; l++) {
            if (rand() < 0.23) continue;
            let fan = sample(e, s + l * 0.8, k * (e.w + 5 + j * 0.99)),
              v = 0.78 + rand() * 0.28;
            put(
              cloth[Math.floor(rand() * 6)],
              fan.x,
              h + 0.62,
              fan.z,
              0.44,
              v,
              0.4,
              cyl,
            );
            put(
              skin[l + 3 < 3 ? 0 : l % 2 ? 2 : 1],
              fan.x,
              h + 0.65 + v * 0.63,
              fan.z,
              0.28,
              0.34,
              0.28,
              headG,
            );
            if (rand() < 0.38)
              put(
                skin[0],
                fan.x + 0.17,
                h + 1.16,
                fan.z,
                0.097,
                0.64,
                0.11,
                cyl,
                fan.ang,
                rand() - 0.54,
              );
          }
        }
        solid(base.x, base.z, 2, 3, "Grandstand");
      }
      for (let s = 55; s < e.length - 50; s += 72) {
        let q = sample(e, s, k * (e.w + 14));
        board(
          ["SUMMIT", "HORIZON  /  GT", "APEX", "NORTHSTAR"][
            Math.floor(s / 72) % 4
          ],
          q.x,
          q.y + 7.7,
          q.z,
          9,
          2.65,
          q.ang + PI - k * 0.48,
          s % 3 ? "#ffc83b" : "#ee4b36",
        );
        put(slate, q.x, q.y + 2.8, q.z, 0.55, 8, 0.55);
        solid(q.x, q.z, 0.4, 0.4, "Pylon");
      }
    }
    if (id === 2) {
      for (let [x, z, r, h] of [
        [-211, -415, 107, 309],
        [198, -274, 87, 223],
        [-372, -576, 120, 357],
        [480, -397, 114, 214],
        [-75, -1094, 91, 273],
      ]) {
        if (near(x, z).d > r + 15) cliff(x, z, r, h, 0x968878, x);
      }
      for (let [x, z] of [
        [-84, -306],
        [128, -422],
        [-161, -663],
      ]) {
        while (near(x, z).d < 23) x += Math.sign(x) * 19;
        let y = land(x, z),
          roof = new T.ConeGeometry(0.5, 1, 8);
        put(chalk, x, y + 6, z, 13, 17, 13, cyl);
        solid(x, z, 6, 6, "Tower");
        districtSites.push({ x, z, r: 16 });
        for (let i = 0; i < 4; i++) {
          let w = 16 - i * 2;
          put(chalk, x, y + 16 + i * 7, z, w * 0.65, 7, w * 0.65, cyl);
          for (let j = 0; j < 8; j++) {
            let v = (j * PI) / 4;
            put(
              oxide,
              x + w * 0.334 * cos(v),
              y + 16 + i * 7,
              z + w * 0.334 * sin(v),
              0.65,
              6,
              0.65,
              cyl,
            );
          }
          put(redClay, x, y + 20 + i * 7, z, w, 5, w, roof, PI / 8);
          put(bronze, x, y + 18 + i * 7, z, w, 0.36, w, cyl);
        }
        put(bronze, x, y + 45, z, 0.6, 8, 0.6, cyl);
        put(lamp, x, y + 49, z, 1, 1, 1, headG);
      }
    }
  }
  if (id === 9 || id === 4) {
    let e = edges[1];
    for (let s = 110; s < e.length - 80; s += 45) {
      let q = sample(e, s),
        next = sample(e, s + 40),
        delta = sin(next.ang - q.ang);
      if (abs(delta) > 0.09) {
        let p = sample(e, s, (delta > 0 ? 1 : -1) * (e.w + 2.6));
        board(
          delta > 0 ? "‹  ‹  ‹" : "›  ›  ›",
          p.x,
          p.y + 1.86,
          p.z,
          5.4,
          1.65,
          p.ang + PI,
          "#84ee6b",
        );
        put(steel, p.x, p.y + 0.6, p.z, 0.16, 1.8, 0.16);
        solid(p.x, p.z, 0.24, 0.24, "Turn marker");
      }
    }
    for (let j = 0; j < 12; j++) {
      let q = sample(e, 80 + j * 87, (j % 2 ? 1 : -1) * (e.w + 34));
      if (near(q.x, q.z).d > 21 && river(q.x, q.z) > 16)
        precinct(q.x, q.z, 12, lodge);
    }
  }
  if (id === 6) {
    for (let s = 27; s < 310; s += 23) {
      let p = sample(edges[0], s, 13 + rand() * 5),
        y = land(p.x, p.z),
        h = 7 + rand() * 5;
      if (y < sea() + 0.2) continue;
      let pts = [
        V(p.x, y - 0.4, p.z),
        V(p.x + 0.26, y + h * 0.37, p.z + 0.53),
        V(p.x + 1.8, y + h, p.z + 0.7),
      ];
      cord(wood, pts, 0.21);
      fronds(p.x + 1.8, y + h, p.z + 0.7, h);
      solid(p.x, p.z, 0.23, 0.23, "Palm");
    }
    cliff(-236, -310, 124, 295, 0x637455, 3);
    cliff(-430, -405, 153, 321, 0x708564, 5);
    cliff(352, -860, 133, 300, 0x62776b, 7);
    // Sculpted catwalk, stepped cabins, side glazing and mast
    let boat = new T.Group();
    S.add(boat);
    boat.position.set(144, sea(), -297);
    boat.rotation.y = -0.42;
    let hull = new T.Shape();
    hull.moveTo(-22, 4);
    hull.lineTo(-19, -1.5);
    hull.lineTo(12, -1.5);
    hull.quadraticCurveTo(17, -0.3, 24, 5.6);
    hull.quadraticCurveTo(2, 3, -22, 4);
    let hullG = new T.ExtrudeGeometry(hull, {
      depth: 8,
      bevelEnabled: true,
      bevelSize: 0.64,
      bevelThickness: 0.7,
      bevelSegments: 4,
    });
    mesh(hullG, white, 0, 0, -4, boat);
    for (let l = 0; l < 3; l++) {
      let w = 33 - 7 * l;
      for (let [m, y, h] of [
        [white, 4.3, 0.61],
        [skyGlass, 5.42, 1.79],
        [white, 6.34, 0.41],
      ]) {
        let a = mesh(box, m, -3 + l, y + l * 2.1, 0, boat);
        a.scale.set(w + (m === white ? 1.76 : 0), h, 7.94 - l * 0.8);
      }
    }
    let mast = mesh(cyl, white, -1, 12, 0, boat);
    mast.scale.set(0.42, 9, 0.42);
    mesh(new T.SphereGeometry(1.14, 12, 8), white, -3, 11.7, 0, boat);
    motors.push(boat);
  }
  if (id === 3 || id === 5) {
    for (let k of [-1, 1])
      for (let i = 0; i < 4; i++) {
        let x = k * (220 + i * 35),
          z = -211 - 420 * i;
        if (near(x, z).d > 161)
          cliff(
            x,
            z,
            104 + rand() * 35,
            90 + rand() * (id === 3 ? 110 : 230),
            id === 3 ? 0xb56233 : 0xadbac8,
            z,
          );
      }
  }

  function reserve(x, z, r) {
    if (
      reservedRoute(x, z) ||
      near(x, z).d < r + 11 ||
      river(x, z) < r + 8 ||
      districtSites.some((q) => hypot(q.x - x, q.z - z) < q.r + r)
    )
      return false;
    districtSites.push({ x, z, r });
    return true;
  }
  function precinct(x, z, r, build) {
    if (!reserve(x, z, r)) return;
    let y = land(x, z);
    function add(m, u, v, w, a, b, c, geo = box, angle = 0, tilt = 0) {
      put(m, x + u, y + v, z + w, a, b, c, geo, angle, tilt);
    }
    function block(u, w, a, b) {
      solid(x + u, z + w, a, b, "Structure");
    }
    function brace(m, p, q, width) {
      let a = V(...p),
        b = V(...q),
        d = b.clone().sub(a),
        mid = a.clone().lerp(b, 0.5),
        l = d.length();
      let geo = new T.CylinderGeometry(width, width, l, 8);
      let o = mesh(geo, m, x + mid.x, y + mid.y, z + mid.z);
      o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
      o.castShadow = true;
    }
    build(add, block, brace, y);
  }
  const reserved = (x, z) =>
    reservedRoute(x, z) ||
    districtSites.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + 4) ** 2);
  function beacon(b, h) {
    b(white, 0, 3, 0, 9, 9, 9, cyl);
    for (let k = 0; k < 5; k++)
      b(
        k % 2 ? redClay : white,
        0,
        7 + k * 4,
        0,
        7 - k * 0.63,
        4.1,
        7 - k * 0.63,
        cyl,
      );
    b(slate, 0, 25.3, 0, 7, 0.44, 7, cyl);
    b(litGlass, 0, 27, 0, 3.6, 3.2, 3.6, cyl);
    for (let i = 0; i < 12; i++) {
      let a = (i * PI) / 6;
      b(slate, 2 * sin(a), 27, 2 * cos(a), 0.15, 3.5, 0.15, cyl);
    }
    b(redClay, 0, 29.5, 0, 5.7, 2.2, 5.7, cone);
    b(slate, 0, 31, 0, 0.12, 3, 0.12, cyl);
    h(0, 0, 4.5, 4.5);
  }
  function tower(b, h) {
    for (let i = 0; i < 4; i++) {
      let radius = 31 - i * 4;
      for (let j = 0; j < 9; j++) {
        let H = i * 34 + j * 3.8;
        b(panes, 0, H, 0, radius, 3.81, radius, cyl);
        b(titanium, 0, H + 1.69, 0, radius + 0.6, 0.22, radius + 0.6, cyl);
      }
      for (let j = 0; j < 10; j++) {
        let a = (j * PI) / 5;
        b(
          steel,
          sin(a) * radius * 0.5,
          15.3 + i * 34,
          cos(a) * radius * 0.5,
          0.56,
          34.5,
          0.56,
          cyl,
        );
      }
    }
    b(steel, 0, 146, 0, 1, 24, 1, cyl);
    b(litGlass, 0, 159, 0, 0.72, 1, 0.72, cyl);
    h(0, 0, 15.5, 15.5);
  }
  const titanium = std({ color: 0xa2afbb, metalness: 0.43, roughness: 0.38 });
  function castle(b, h) {
    b(chalk, 0, 5, 0, 29, 20, 18);
    b(slate, 0, 18, 0, 24, 9, 16);
    for (let a of [-1, 1])
      for (let c of [-1, 1]) {
        b(concrete, 14 * a, 9, 9 * c, 8, 26, 8, cyl);
        b(slate, 14 * a, 26, 9 * c, 10, 10, 10, cone);
        for (let j = 0; j < 7; j++)
          b(
            chalk,
            14 * a + 3.7 * sin(j * 0.898),
            22,
            9 * c + 3.7 * cos(j * 0.898),
            1.6,
            2,
            1.5,
          );
      }
    for (let i = -5; i <= 5; i++) {
      b(chalk, i * 2.5, 15, 0, 1.5, 2.4, 18.2);
      for (let a of [-1, 1]) b(slate, i * 2.4, 9, a * 9.04, 0.75, 3, 0.2);
    }
    h(0, 0, 18, 13);
  }
  function yard(b, h, tr) {
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 2 + (i % 2); j++) {
        let u = 3 * i,
          v = 1.35 + j * 2.72;
        b(
          [oxide, panes, ochre, slate, white][(i + j + 2) % 5],
          u,
          v,
          0,
          2.85,
          2.68,
          11.5,
        );
        for (let k = -2; k <= 2; k++)
          b(steel, u + k * 0.56, v, 5.78, 0.075, 2.66, 0.08);
      }
    for (let u of [-10, 10]) {
      b(ochre, u, 12, 0, 0.97, 28, 1.2);
      b(ochre, u, 12, 8, 0.97, 28, 1.2);
      tr(ochre, [u, 0, 0], [u, 23, 8], 0.18);
      tr(ochre, [u, 0, 8], [u, 23, 0], 0.18);
    }
    for (let v of [23, 26]) b(ochre, 0, v, 4, 43, 0.58, 1.2);
    for (let k = -10; k < 10; k++)
      tr(ochre, [k * 2, 23, 4], [k * 2 + 2, 26, 4], 0.11);
    b(panes, 10, 21, 4, 3.2, 3, 3.2);
    for (let u of [-1, 1]) b(steel, u, 19, 4, 0.09, 8, 0.09);
    b(ochre, 0, 15, 4, 3, 0.6, 1);
    h(0, 0, 11, 9);
  }
  function lodge(b, h) {
    b(wood, 0, 2, 0, 14, 9, 9);
    for (let i = 0; i < 16; i++)
      b(i % 2 ? wood : bronze, 0, 0.3 + i * 0.38, 0, 14.1, 0.08, 9.12);
    for (let k of [-1, 1]) {
      b(
        id === 5 ? white : slate,
        0,
        8,
        k * 2.7,
        16,
        0.45,
        7.1,
        box,
        0,
        k * 0.59,
      );
      for (let j = -2; j <= 2; j++)
        b(j === 0 ? wood : panes, j * 2.67, 3.5, k * 4.59, 1.98, 3.2, 0.15);
      b(wood, 0, 1.61, k * 5.36, 15, 0.3, 2.2);
      for (let j = -3; j <= 3; j++)
        b(wood, j * 2.25, 0.4, k * 6, 0.21, 4, 0.21);
    }
    b(concrete, 4, 8, 1, 1.1, 6, 1);
    h(0, 0, 7, 6);
  }
  function terrace(b, h) {
    for (let j = 0; j < 11; j++) {
      b(concrete, j * 0.94, 1 + j * 0.6, 0, 1.17, 3 + j * 0.4, 42);
      for (let k = 0; k < 34; k++)
        b(
          (j + k) % 6 === 0 ? white : j % 4 ? oxide : slate,
          j * 0.94,
          2.91 + j * 0.8,
          k * 1.21 - 20,
          0.65,
          0.47,
          0.85,
        );
    }
    for (let u of [-18, -9, 0, 9, 18]) b(steel, 11, 6, u, 0.48, 17, 0.48, cyl);
    b(white, 5, 14, 0, 16, 0.42, 45);
    b(slate, -2.8, 13.6, 0, 0.45, 1, 45);
    h(5, 0, 6.3, 21);
  }
  function oasis(b, h) {
    for (let j = 0; j < 7; j++) {
      let w = 24 - j * 2.4;
      b(
        j % 2 ? redClay : stone,
        sin(j) * 2,
        1 + j * 4,
        cos(j),
        w,
        7,
        w * 0.82,
        rock,
        j * 0.14,
      );
    }
    h(0, 0, 11, 10);
  }
  function farm(b, h, tr) {
    b(oxide, 0, 3, 0, 13, 9, 11);
    for (let k of [-1, 1]) {
      b(steel, 0, 9, k * 3, 14.5, 0.4, 7.8, box, 0, k * 0.48);
      b(white, 0, 3, k * 5.57, 5, 6, 0.2);
      for (let l of [-1, 1])
        tr(wood, [l * 2.4, 0.2, k * 5.7], [-l * 2.4, 5.8, k * 5.7], 0.13);
    }
    b(titanium, 10, 6, 0, 6, 17, 6, cyl);
    b(steel, 10, 16, 0, 6, 3, 6, cone);
    for (let i = 0; i < 8; i++)
      b(steel, 10, i * 1.84, 0, 6.07, 0.09, 6.07, cyl);
    h(2, 0, 11, 6);
  }
  for (let n of [0, 1, 3, 6, 8]) {
    let p = points[n],
      e = p.links[0],
      s = e.a === n ? 48 : e.length - 48,
      q = sample(e, s, -e.w - 17);
    precinct(q.x, q.z, 13, (b, h, tr, y) => {
      b(concrete, 0, -0.65, 0, 22, 1.3, 15);
      b(steel, 0, 5.36, 0, 21, 0.9, 13);
      b(n === 1 ? ochre : oxide, 0, 5.63, 0, 21.1, 0.31, 13.1);
      for (let x of [-7, 7])
        for (let z of [-4, 4]) {
          b(white, x, 2, z, 0.44, 6, 0.44, cyl);
          b(lamp, x, 4.8, z, 2, 0.16, 0.6);
          h(x, z, 0.24, 0.24);
        }
      for (let x of [-5, 0, 5]) {
        b(slate, x, 0.2, 0, 2.4, 0.4, 1.3);
        b(n === 1 ? ochre : titanium, x, 1.23, 0, 1.18, 2.2, 0.65);
        b(slate, x, 1.73, 0, 1.22, 0.69, 0.7);
        h(x, 0, 1.2, 0.66);
      }
      sign(pois[n], { x: q.x, y: y + 3.5, z: q.z, ang: q.ang }, 7);
    });
  }

  yield .49;
  const flowTime={value:0};
  const animateCity=cityKit({put,box,cyl,cone,steel,white,wood,oxide,slate,concrete,panes,ochre,leaf,lamp,chalk,skyGlass,mesh,cord,cliff,fronds,precinct,reserve,windowMats,flowTime,hasClearance,grain,street,sway,facades});
  const lots=[];
  const seeds=floatingSeeds(S);
  const life=yield* dressWorld({S,put,box,cyl,cone,steel,white,wood,oxide,slate,concrete,panes,ochre,leaf,lamp,chalk,skyGlass,mesh,cord,cliff,fronds,precinct,reserve,windowMats,flowTime,hasClearance,grain,street,facades,lots,reserved,kit:animateCity,rock});
  let roughRock = new T.IcosahedronGeometry(0.57, 1);
  let roughPos = roughRock.attributes.position;
  for (let i = 0; i < roughPos.count; i++) {
    let v = V().fromBufferAttribute(roughPos, i);
    v.multiplyScalar(0.97 + 0.22 * sin(v.x * 14 + v.y * 2) * sin(v.z * 9));
    roughPos.setXYZ(i, v.x, v.y, v.z);
  }
  roughRock.computeVertexNormals();
  const quarry=yield* surface("rock","#c0b5a3",1,.67);
  stone.setValues({...quarry,displacementScale:.075,displacementBias:-.037,roughness:.93});
  roughRock.setAttribute("uv2",roughRock.attributes.uv);
  yield .68;
  for (
    let i = 0;
    i <
    Math.round(
      (id===10 ? 6850 : id === 4 ? 9000 : id === 0 ? 700 : 3800) * (mobileGPU ? 0.71 : 1),
    );
    i++
  ) {
    if(i%196===0)yield .68+.11*i/9000;
    let e = edges[i % edges.length],
      q = sample(
        e,
        rand() * e.length,
        ((i+Math.floor(i/edges.length)) % 2 ? 1 : -1) * (e.w + 5 + rand() ** 2 * 200),
      ),
      { x, z } = q,
      y = land(x, z),
      r = near(x, z),
      h = 4 + rand() * 10;
    if (
      reserved(x, z) ||
      r.d < (r.e?.w || 0) + 3 ||
      river(x, z) < 18 ||
      life.occupied(x,z,3) ||
      (y < -12 && id === 6)
    )
      continue;
    if (id === 3 || rand() < 0.12) {
      let w = 1 + rand() * (id === 3 ? 9 : 2);
      if (r.d < w + 11) continue;
      put(stone, x, y, z, w, w * (id === 3 ? 1.9 : 1), w, roughRock, i);
      solid(x, z, w * 0.4, w * 0.4, "Rock");
      continue;
    }
    put(
      wood,
      x,
      y + h * (id === 6 ? 0.399 : 0.143),
      z,
      0.23,
      h * (id === 6 ? 0.82 : 0.3),
      0.23,
      cyl,
    );
    solid(x, z, 0.32, 0.32, "Tree");
    if (id === 6) {
      if (i % 4 === 0) {
        fronds(x, y + h * 0.8, z, h);
        continue;
      }
      for (let k = 0; k < 10; k++) {
        let a = (k * PI) / 5;
        for (let j = 0; j < 4; j++) {
          let t = 0.45 + j * 0.82;
          put(
            leaf,
            x + sin(a) * t,
            y + h * 0.79 + 0.4 * t - 0.14 * t * t,
            z + cos(a) * t,
            1.15 - 0.18 * j,
            0.23,
            1.38,
            rock,
            a,
            0.21 * j - 0.25,
          );
        }
      }
    } else {
      let mat = crowns[i % 3];
      if (r.d<74) put(bark,x,y-.14,z,h,h,h,woody[i%3],i);
      for (let a = 0; a < 2; a++)
        put(
          mat,
          x,
          y + h * 0.54,
          z,
          h * 1.24,
          h * 1.15,
          1,
          foliage,
          i + (a * PI) / 2,
        );
    }
  }

  // Verge detail is shared across the world. No collision is added to soft grasses.
  let botanical = [];
  const gust={value:1};
  function sway(mat, gain) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWind=flowTime;shader.uniforms.gtGust=gust;
      shader.vertexShader =
        "uniform float uWind,gtGust;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.x+= sin(uWind*1.6+instanceMatrix[3].z*.1+instanceMatrix[3].x*.14)*uv.y*gtGust*" +
            gain.toFixed(4) +
            ";\n#endif\n",
        );
    };
    mat.customProgramCacheKey = () => String(gain);
  }
  for (let m of crowns) sway(m, 0.013);
  for (let m of frondM)sway(m,.055);
  let tuft = tex(
    (x) => {
      x.clearRect(0, 0, 512, 512);
      let colors =
        id === 3
          ? ["#b99559", "#e2be7d", "#a16a43"]
          : id === 5
            ? ["#d6dae0", "#fff", "#9ca5b2"]
            : ["#4f622e", "#728046", "#9b9756", "#344826"];
      for (let i = 0; i < 420; i++) {
        let u = rand() * 512,
          h = 38 + rand() ** 2 * 380;
        let dx = rand() * 125 - 65;
        x.fillStyle = colors[i % colors.length];
        x.beginPath();
        x.moveTo(u, 512);
        x.quadraticCurveTo(u + dx * 0.3, 512 - h * 0.72, u + dx, 512 - h);
        x.lineTo(u + 5, 512);
        x.fill();
      }
    },
    1,
    1,
  );
  let mGrass = std({
    map: tuft,
    transparent: false,
    alphaTest: 0.42,
    side: T.DoubleSide,
  });
  sway(mGrass, 0.03);
  let plotGeo = new T.PlaneGeometry(1, 1);
  roadsideBotany(put,edges,box,wood,animateCity.placard,sway,plotGeo);
  const speedPlates = {};
  function mileage(e, d) {
    let pos = sample(e, d, laneHand()*(e.w + 1.8)),
      v = speedSign(e) || 130;
    if (near(pos.x, pos.z).d <= e.w + 0.4 || river(pos.x, pos.z) < 0) return;
    if (!speedPlates[v]) {
      let t = tex(
        (x) => {
          x.fillStyle = "#b52619";
          x.fillRect(0, 0, 512, 512);
          x.fillStyle = "white";
          x.beginPath();
          x.arc(256, 256, 212, 0, PI * 2);
          x.fill();
          x.fillStyle = "#18212e";
          x.font = "bold 201px Arial";
          x.textAlign = "center";
          x.fillText(v, 256, 325, 375);
        },
        1,
        1,
      );
      speedPlates[v] = new T.MeshBasicMaterial({ map: t, side: T.DoubleSide });
    }
    put(steel, pos.x, pos.y + 1.34, pos.z, 0.095, 2.68, 0.095, cyl);
    put(
      speedPlates[v],
      pos.x,
      pos.y + 2.24,
      pos.z,
      1.18,
      1.18,
      1,
      diskShape,
      pos.ang + PI,
    );
    solid(pos.x, pos.z, 0.12, 0.12, "Speed sign");
  }
  let diskShape = new T.CircleGeometry(0.5, 24);
  for (let e of edges) {
    yield .80+.06*edges.indexOf(e)/edges.length;
    if (e.kind !== "dirt" && id !== 9) mileage(e, min(120, e.length * 0.39));
    if (![0, 7, 8].includes(id))
      for (let s = 25; s < e.length - 22; s += 2.5 + rand() * 6) {
        let k = rand() < 0.5 ? -1 : 1,
          q = sample(e, s, k * (e.w + 2 + rand() ** 2 * 13)),
          y = land(q.x, q.z);
        if (
          river(q.x, q.z) < 21 ||
          reserved(q.x, q.z) ||
          near(q.x, q.z).d < e.w + 1
        )
          continue;
        let w = 1 + rand() * 4,
          h = 0.24 + rand() * (id === 5 ? 0.21 : 0.9);
        for (let a of [0, 1.48])
          put(mGrass, q.x, y + h * 0.45, q.z, w, h, 1, plotGeo, q.ang + a);
      }
    if ([0, 7, 8].includes(id))
      for (let dir of [1, -1])
        for (let k = -Math.floor(e.w) + 1; k < e.w; k += 1.28) {
          let q = sample(e, dir > 0 ? 14 : e.length - 14, k);
          put(
            white,
            q.x,
            q.y + 0.178,
            q.z,
            0.61,
            0.02,
            2.5,
            box,
            q.ang,
            -Math.atan(
              (sample(e, dir > 0 ? 15 : e.length - 13, k).y -
                sample(e, dir > 0 ? 13 : e.length - 15, k).y) /
                2,
            ),
          );
        }
  }
  if (id === 9) {
    for (let i = 0; i < 14; i++) {
      let s = 23 + i * 6.2,
        x = i % 2 ? 2.31 : -2.31,
        q = sample(edges[0], s, x);
      for (let k of [-1, 1]) {
        let v = sample(edges[0], s, x + k * 1.43);
        put(white, v.x, v.y + 0.12, v.z, 0.155, 0.02, 1.57, box, q.ang);
      }
      put(white, q.x, q.y + 0.122, q.z, 3, 0.026, 0.21, box, q.ang);
    }
  }
  const puddles=makeWaterMirror(ocean,S,cam,dome,flowTime,cull,roadWeather);
  const coastalMirror=makeWaterMirror(ocean,S,cam,dome,flowTime,cull);
  const birds = new T.Group();
  S.add(birds);
  let birdShape = new T.BufferGeometry();
  birdShape.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        -1, 0.31, 0.12, -0.53, 0.2, -0.19, 0, 0, 0, -0.53, 0.2, -0.19, 0, 0,
        -0.18, 0, 0, 0.2, 0, 0, 0, 0.53, 0.2, -0.19, 1, 0.31, 0.12, 0, 0, 0.2,
        0.53, 0.2, -0.19, 0, 0, -0.18,
      ],
      3,
    ),
  );
  let birdMat = new T.MeshBasicMaterial({
    color: 0x293038,
    side: T.DoubleSide,
  });
  for (let j = 0; j < 11; j++)
    mesh(
      birdShape,
      birdMat,
      j * 3,
      cos(j) * 1.4,
      abs(j - 5) * 3 + sin(j),
      birds,
    );
  const refView=referenceScenery();
  function landscape(t, p) { refView(t,p);
    flowTime.value = t; life(t,p);seeds(t,p);
    gust.value=.82+.16*sin(t*.71)+skyState.storm*1.72+skyState.dust*1.43;
    streamTiles(p,t);
    birds.visible = ![0, 7].includes(id) && weather < 2;
    birds.position.set(
      120 * cos(t * 0.046),
      p.y + 47 + 3 * sin(t * 0.16),
      -207 + 85 * sin(t * 0.046),
    );
    birds.rotation.y = -t * 0.046;
  }

  let residentCount=0;const packedCells=Array.from(groups.values());
  const geoMaterials=new Set(),regionTextures=new Set(),residentCells=new Set();
  const pendingCells=[],boundsScratch=new T.Vector3();
  for(const [ix,cell] of packedCells.entries()){
    if(ix%8===0)yield .86+.047*ix/packedCells.length;
    cell.parts=Array.from(cell.parts.values());
    for(const part of cell.parts){
      part.data=Float32Array.from(part.list);part.list=null;
      geoMaterials.add(part.mat);geoMaterials.add(part.geo);
      part.soft=part.geo===plotGeo||part.geo===foliage;
      part.grass=part.geo===plotGeo;
      for(let key in part.mat)if(part.mat[key]?.isTexture&&part.mat[key]!==cube.texture)regionTextures.add(part.mat[key]);
    }
    cell.bounds.getSize(boundsScratch);cell.radius=boundsScratch.length()*.5;
  }
  groups.clear();
  {
    /* fine surface grain on every opaque material that has no relief map of its own */
    const n=256,cv=document.createElement('canvas');cv.width=cv.height=n;
    const cx=cv.getContext('2d'),im=cx.createImageData(n,n);
    let s=11;const rnd=()=>(s=s*16807%2147483647)/2147483647;
    const layers=[8,32,128].map(k=>({k,v:Float32Array.from({length:k*k},rnd)}));
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let h=0,amp=.57;
      for(const {k,v} of layers){
        const u=x*k/n,w=y*k/n,i=u|0,j=w|0,a=u-i,b=w-j,at=(p,q)=>v[(q%k)*k+p%k],
          top=at(i,j)*(1-a)+at(i+1,j)*a,bot=at(i,j+1)*(1-a)+at(i+1,j+1)*a;
        h+=amp*(top*(1-b)+bot*b);amp*=.5;
      }
      const o=(y*n+x)*4;im.data[o]=im.data[o+1]=im.data[o+2]=h*255;im.data[o+3]=255;
    }
    cx.putImageData(im,0,0);
    const grain=new T.CanvasTexture(cv);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=4;
    const rough=m=>{
      if(!m||!m.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.transparent||m.normalMap||m.bumpMap||m.emissive.getHex()||m.metalness>.4)return;
      m.bumpMap=grain;m.bumpScale=.035;m.needsUpdate=true;
    };
    geoMaterials.forEach(rough);
    S.traverse(o=>{if(o.isMesh){(Array.isArray(o.material)?o.material:[o.material]).forEach(rough);o.receiveShadow=true}});
  }
  const maskedDepth=new Map();
  const uploadMatrix=new T.Matrix4();
  function attachCell(c){
    if(c.resident)return;
    const parent=new T.Group();parent.matrixAutoUpdate=false;
    for(let b of c.parts){
      const a=b.data, count=a.length/12;
      const o=new T.InstancedMesh(b.geo,b.mat,count);
      o.frustumCulled=false;o.receiveShadow=true;o.matrixAutoUpdate=false;
      for(let i=0,k=0;i<count;i++,k+=12){
        uploadMatrix.set(a[k],a[k+3],a[k+6],a[k+9],a[k+1],a[k+4],a[k+7],a[k+10],a[k+2],a[k+5],a[k+8],a[k+11],0,0,0,1);
        o.setMatrixAt(i,uploadMatrix);
      }
      if(b.mat.alphaTest>0&&b.mat.map){
        if(!maskedDepth.has(b.mat)){
          const d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:b.mat.map,alphaTest:b.mat.alphaTest,side:T.DoubleSide});
          d.onBeforeCompile=b.mat.onBeforeCompile;d.customProgramCacheKey=b.mat.customProgramCacheKey;
          maskedDepth.set(b.mat,d);geoMaterials.add(d);
        }
        o.customDepthMaterial=maskedDepth.get(b.mat);
      }
      b.o=o;parent.add(o);
    }
    c.node=parent;c.resident=true;residentCells.add(c);S.add(parent);
  }
  function detachCell(c){
    S.remove(c.node);c.node=null;c.resident=false;
    for(let b of c.parts){b.o.dispose?.();b.o=null}
    residentCells.delete(c);
  }
  let sectorTime=-10,sectorX=1e8,sectorZ=1e8,lastRange=0;
  function streamDistricts(p,t){
    let radius=S.fog.far;
    if(t-sectorTime>.16||abs(sectorX-p.x)+abs(sectorZ-p.z)>22||abs(radius-lastRange)>48){
      sectorTime=t;sectorX=p.x;sectorZ=p.z;lastRange=radius;
      pendingCells.length=0;
      let px=p.x+cl((p.vx||0)*2,-190,190),pz=p.z+cl((p.vz||0)*2,-190,190);
      for(const c of packedCells){
        const d=dist2(c,p),predicted=(c.x-px)**2+(c.z-pz)**2;
        c.distance=d;
        if(c.resident&&d>(radius+610)**2)detachCell(c);
        if(!c.resident&&min(predicted,d)<(radius+335)**2){
          if(d<390**2)attachCell(c);
          else{c.priority=d+predicted;pendingCells.push(c)}
        }
        if(c.resident)adjustCell(c,d,radius);
      }
      pendingCells.sort((a,b)=>b.priority-a.priority);
    }
    const cap=performance.now()+(mobileGPU?.8:1.5);
    while(pendingCells.length){
      const c=pendingCells.pop();attachCell(c);adjustCell(c,c.distance,radius);
      if(performance.now()>=cap)break;
    }
  }
  function adjustCell(c,d2,radius){
    const d=max(0,sqrt(d2)-163),level=budget.load;
    for(const b of c.parts){
      let range=b.grass?[90,180,260,320][gfx.detail]*(level>=4?.7:1)
        :b.geo===foliage?min(radius+120,1230*[.62,.85,1,1.38][gfx.detail]):radius+112;
      if(woody.includes(b.geo))range=[0,36,88,145][gfx.detail]*(level>=3?.42:1);
      if(b.geo===palmBlade)range=min(range,mobileGPU?415:715);
      if(b.mat.alphaTest>0&&b.geo!==foliage)range=min(range,390);
      const show=d<range&&!(d>360&&b.radius<.22)&&!(d>750&&b.radius<.67);
      const o=b.o;
      o.visible=show;o.castShadow=show&&d<108&&!b.grass;
      if(b.soft){
        let fraction=d<95?1:d>700?.5:d>300?.75:1;
        if(level>=5&&d>130)fraction*=.79;
        o.count=Math.max(1,Math.ceil(b.data.length/12*fraction));
      }
    }
  }
  // Surround the grid before control is handed to the driver.
  for(let c of packedCells){
    if(dist2(c,player)<435*435){attachCell(c);adjustCell(c,dist2(c,player),1100)}
  }
  let playerCar = car(cars[save.car][8], save.car),
    trafficModels = [],
    lights = [];
  for (let i = 0; i < (mobileGPU ? 10 : 16); i++) {
    if(!(i%3))yield .91+i*.003;
    let carAI = car(
      [0xa2a7ab, 0x244577, 0x8b261c, 0x252933, 0xe2ded2][i % 5],
      id === 7 ? 4 : i % 6,
      true,
    );
    trafficModels.push(carAI);
  }
  for (let side of [-1, 1]) {
    let l = new T.SpotLight(0xfff5cf, 2, 105, 0.42, 0.55, 1);
    S.add(l, l.target);
    lights.push(l);
  }
  let pools = Array.from({ length: 3 }, () => {
    let l = new T.PointLight(0xffc586, 0, 22, 1.75);
    S.add(l);
    return l;
  });
  function commercial(bus) {
    let root = new T.Group();
    S.add(root);
    let paint = bus ? std({ color: 0x247675, roughness: 0.39 }) : oxide;
    function part(m, x, y, z, w, h, d) {
      let o = mesh(box, m, x, y, z, root);
      o.scale.set(w, h, d);
      o.castShadow = true;
      return o;
    }
    let cabin = new T.Shape();
    cabin.moveTo(-1.17, 0.49);
    cabin.lineTo(-1.17, 2.73);
    cabin.quadraticCurveTo(-1.17, 3.08, -0.85, 3.08);
    cabin.lineTo(0.85, 3.08);
    cabin.quadraticCurveTo(1.17, 3.08, 1.17, 2.73);
    cabin.lineTo(1.17, 0.49);
    cabin.closePath();
    let hull = new T.ExtrudeGeometry(cabin, {
      depth: bus ? 8.26 : 2.25,
      bevelThickness: 0.085,
      bevelSize: 0.075,
      bevelSegments: 4,
    });
    mesh(hull, paint, 0, 0, bus ? -4.13 : 1.88, root).castShadow = true;
    part(slate, 0, 0.57, 0, 2.33, 0.42, 8.55);
    part(panes, 0, 2.17, 4.236, 2.21, 1.39, 0.045);
    part(steel, 0, 2.18, 4.268, 0.038, 1.39, 0.04);
    if (!bus) {
      part(chalk, 0, 2.06, -1.29, 2.47, 2.77, 5.8);
      for (let k of [-1, 1]) {
        part(steel, 0.58 * k, 2.01, -4.22, 0.065, 2.58, 0.07);
        for (let j = -12; j <= 12; j++)
          part(titanium, k * 1.241, 2.1, -1.28 + j * 0.22, 0.022, 2.55, 0.042);
      }
    } else {
      part(white, 0, 3.22, -0.35, 1.72, 0.28, 3.6);
      part(panes, 0, 2.2, -4.23, 2.24, 1.17, 0.04);
    }
    for (let k of [-1, 1]) {
      for (let j = 0; j < (bus ? 7 : 2); j++)
        part(panes, 1.256 * k, 2.18, 3.55 - j * 1.17, 0.04, 1.36, 1.094);
      part(lamp, 0.87 * k, 0.98, 4.244, 0.46, 0.23, 0.08);
      part(oxide, 0.93 * k, 0.76, -4.31, 0.38, 0.22, 0.08);
      for (let z of [-2.72, 2.79]) {
        let tire = mesh(cyl, slate, 1.15 * k, 0.525, z, root);
        tire.rotation.z = PI / 2;
        tire.scale.set(1.05, 0.3, 1.05);
        let rim = mesh(cyl, titanium, k * 1.31, 0.525, z, root);
        rim.rotation.z = PI / 2;
        rim.scale.set(0.65, 0.055, 0.65);
      }
    }
    for (let i = 0; i < 5; i++)
      part(slate, 0, 0.77 + i * 0.122, 4.247, 1.18, 0.071, 0.056);
    if(id===10)part(registration(bus?4:3,true),0,1,-4.34,.58,.147,.04);
    consolidate(root);
    return root;
  }
  yield .96;
  let buses = Array.from({ length: 3 }, () => commercial(true)),
    trucks = Array.from({ length: 4 }, () => commercial(false));
  function smallVehicle(k){
    let o=localTraffic(k,mesh,box,cyl,white,panes,steel,lamp,oxide,consolidate);S.add(o);return o;
  }
  let autos=Array.from({length:id===10?6:0},()=>smallVehicle(3)),bikes=Array.from({length:laneHand()<0?6:0},()=>smallVehicle(4));
  const fleetSets=[trafficModels,buses,trucks,autos,bikes];
  for(let [j,list] of fleetSets.entries())for(let root of list){
    root.blinkers=[];
    for(let k of [-1,1]){
      let w=[.84,1,1,.54,.167][j],l=[2.47,4.37,4.37,1.32,.844][j];
      let o=mesh(box,new T.MeshBasicMaterial({color:0xffa219}),k*w,j===4?.7:.845,-l,root);
      o.scale.set(j===4?.05:.14,.068,.036);root.blinkers.push(o);
    }
  }
  function spareCar(j){
    const source=fleetSets[j][0];
    if(!source)return;
    const o=source.clone(),nodes=new Map();
    function pair(x,y){nodes.set(x,y);for(let i=0;i<x.children.length;i++)pair(x.children[i],y.children[i])}
    pair(source,o);
    o.blinkers=source.blinkers.map(m=>nodes.get(m));
    if(source.wheels){
      o.wheels=source.wheels.map(m=>({w:nodes.get(m.w)}));
      o.brakes=source.brakes.clone();
      o.traverse(m=>{if(m.material===source.brakes)m.material=o.brakes});
    }
    o.visible=false;o.last=null;S.add(o);fleetSets[j].push(o);probeModels.push(o);
  }
  const trafficList=[],assignedSlots=new Set();
  const occupants=new Map();
  function placeTraffic(p,dt){
    const ghost=page==="replay"&&p.actors;
    const range=[205,305,400,490][gfx.detail],cutoff=min(S.fog.far+43,range);
    trafficList.length=0;
    const candidates=ghost?p.actors:trafficGrid.actors;
    if(!ghost&&trafficGrid.actors.length===0&&game){
      trafficGrid.rebuild(player,game);
    }
    assignedSlots.clear();
    for(const a of candidates){
      if(a===player||a.done||a.sleeping)continue;
      const d=dist2(p,a);
      if(d>cutoff*cutoff)continue;
      a.visualDistance=d;
      trafficList.push(a);
    }
    trafficList.sort((a,b)=>a.visualDistance-b.visualDistance);
    const counts=[0,0,0,0,0];
    for(let a of trafficList){
      let j=a.kind||0;
      if(counts[j]===fleetSets[j].length&&a.visualDistance<125**2)spareCar(j);
      if(counts[j]++>=fleetSets[j].length)continue;
      const key=ghost?a.actor:a;
      assignedSlots.add(key);
    }
    for(let [k,o] of occupants)if(!assignedSlots.has(k)){o.visible=false;o.last=null;occupants.delete(k)}
    for(let list of fleetSets)for(let o of list)if(!o.last)o.visible=false;
    for(let a of trafficList){
      const id=ghost?a.actor:a;
      if(!assignedSlots.has(id))continue;
      const j=a.kind||0;
      let o=occupants.get(id);
      if(!o){
        o=fleetSets[j].find(m=>!m.visible);
        if(!o)continue;
        occupants.set(id,o);
      }
      o.visible=true;
      const k=!ghost&&a.cadence>1/120?cl(((a.pending||0)+accumulator)/a.cadence):1;
      if(k<1&&a.prevX!=null)o.position.set(mix(a.prevX,a.x,k),mix(a.prevY,a.y,k)+.105,mix(a.prevZ,a.z,k));
      else o.position.set(a.x,a.y+.105,a.z);
      let direction = a.ang + (a.dir < 0 ? PI : 0)+(a.skew||0),
        delta = direction - o.rotation.y;
      o.rotation.y =
        o.last===id
          ? o.rotation.y + atan2(sin(delta), cos(delta)) * -Math.expm1(-dt*12)
          : direction;
      o.last = id;
      o.rotation.z=a.kind===4?cl((a.indicator||0)*.16,-.21,.21):0;
      o.blinkers.forEach((b,j)=>b.visible=!!a.indicator&&(j===0?1:-1)===a.indicator&&sin(clock*10)>0);
      if(o.wheels&&a.visualDistance<180**2) {
        o.wheels.forEach((w) => (w.w.rotation.x += dt * a.v * 2.28));
        o.brakes.emissiveIntensity = approach(o.brakes.emissiveIntensity,a.braking?4:.84,19,dt);
      }
    }
    budget.visible=occupants.size;
  }
  let patrol = car(0x172435, 2, true),
    flashers = [];
  for (let k of [-1, 1]) {
    let mat = new T.MeshBasicMaterial({ color: k < 0 ? 0x165bff : 0xff2031 }),
      bar = mesh(box, mat, k * 0.285, 1.58, -0.33, patrol);
    bar.scale.set(0.54, 0.104, 0.225);
    flashers.push(bar);
    let stripe = mesh(box, white, k * 0.997, 0.676, -0.015, patrol);
    stripe.scale.set(0.025, 0.16, 1.95);
  }
  const plumes=makeTyreEffects(S,lights),pods=looseMirrors(S);
  function environmentFrame(g,p,dt,t,wet) {
    let cop = page === "replay" ? p.police : g?.police;
    patrol.visible = !!cop;
    if (cop) {
      patrol.position.set(cop.x, cop.y + 0.12, cop.z);
      patrol.rotation.y = cop.ang;
      flashers.forEach((o, i) => (o.visible = Math.floor(t * 9) % 2 === i));
    }
  }

  let rainGeo = new T.BufferGeometry(),
    rainPos = new Float32Array(5400);
  for (let i = 0; i < rainPos.length; i++) rainPos[i] = rand() * 60 - 30;
  rainGeo.setAttribute("position", new T.BufferAttribute(rainPos, 3));
  let rain = new T.Points(
    rainGeo,
    new T.PointsMaterial({
      size: id === 5 ? 0.17 : 0.07,
      color: id === 3 ? 0xd9b27d : 0xe6f7ff,
      transparent: true,
      opacity: 0.8,
    }),
  );
  const weatherMotion={value:0},weatherWind={value:0};
  rain.material.onBeforeCompile=shader=>{
    shader.uniforms.uFall=weatherMotion;shader.uniforms.uDrift=weatherWind;
    shader.vertexShader="uniform float uFall,uDrift;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed.y=mod(position.y-uFall+30.,60.)-30.;transformed.x=mod(position.x+uDrift+30.,60.)-30.;");
  };
  rain.frustumCulled=false;
  S.add(rain);
  let debris = Array.from({ length: 24 }, () => mesh(box, gold, 0, -500));
  for(const o of debris){o.visible=false;o.impulse=V()}
  const flake=std({color:0x292e35,metalness:.43,roughness:.4});
  const glitter=new T.MeshBasicMaterial({color:0xccecf4,transparent:true,opacity:.72});
  function sparks(p) {
    const amount=cl((p.dv||0)/23),count=Math.ceil(3+amount*(debris.length-3)*(1-budget.load*.069));
    for(let j=0;j<count;j++){
      const o=debris[j],chip=j%4===0,glass=p.d>23&&j%4===1;
      o.visible=true;o.material=chip||p.kind==="Tree"?flake:glass?glitter:gold;
      o.position.set(p.x,p.y+.44+rand()*.46,p.z);
      o.scale.set(chip?.092:.019,chip?.054:.016,chip?.124:.055+amount*.16);
      const velocity=1+amount*9;
      o.vel=o.impulse.set((rand()-.5+p.nx*.53)*velocity+p.vx*.16,rand()*velocity*.76,(rand()-.5+p.nz*.53)*velocity+p.vz*.16);
      o.life=.17+rand()*.49+amount*.3;
    }
  }
  yield .985;
  let shellGeo = playerCar.children[0].geometry,
    bodyPos = shellGeo.attributes.position,
    original = bodyPos.array.slice(),
    lastDamage = -1;
  let lastLight = -1,
    lastCapture = -99;
  const optics=cameraOptics();
  const hdrCap=R.capabilities.isWebGL2&&R.extensions.has("EXT_color_buffer_float");
  let hdr=false;
  const makeTarget=(useHDR)=>new T.WebGLRenderTarget(16,16,{
      type:useHDR?T.HalfFloatType:T.UnsignedByteType,
      generateMipmaps:false,
      depthTexture: new T.DepthTexture(16,16)
    });
  let targetRT=makeTarget(false),
    screenScene = new T.Scene(),
    screenCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2),
    screenMat = new T.ShaderMaterial({
      uniforms: {
        ...optics.uniforms,
        img: { value: targetRT.texture },
        depthTex: { value: targetRT.depthTexture },
        px: { value: new T.Vector2() },
        aa:{value:0},
        roadShine: {value:0},
      projectionScale:{value:new T.Vector2()},
      ao: { value: 0 },
        speed: { value: 0 },
        cin: { value: 0 },
        halo: { value: 0 },
      },
      vertexShader:
        "varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 coord;uniform sampler2D img,depthTex;uniform float ao,speed,cin,aa,halo,roadShine;uniform vec2 px,projectionScale;
float depth(vec2 q){return .12/(1.-texture2D(depthTex,q).x*.99997);}
vec3 sampleVS(vec2 q){float z=depth(q);return vec3((q*2.-1.)*projectionScale*z,-z);}
vec3 wetMirror(vec2 q,vec3 c,float d){
  if(roadShine<.01||d<2.||d>91.||q.y>.56)return c;
  vec3 pos=sampleVS(q),vx=sampleVS(q+vec2(px.x,0.))-pos,vy=sampleVS(q+vec2(0.,px.y))-pos;
  vec3 norm=cross(vx,vy);norm/=max(length(norm),.00000001);
  if(norm.y<.82)return c;
  vec3 ray=reflect(normalize(pos),norm);float k=.35;
  vec2 point=q;
  for(int j=0;j<14;j++){
    k=k*1.31+.36;
    vec3 v=pos+ray*k;
    if(v.z>-.2)break;
    point=.5+.5*(v.xy/(-v.z*projectionScale));
    if(any(lessThan(point,vec2(.015)))||any(greaterThan(point,vec2(.985))))break;
    float dz=-v.z-depth(point);
    if(dz>.015&&dz<.28+.07*k&&point.y>q.y+.012){
      float fres=pow(1.-clamp(dot(-normalize(pos),norm),0.,1.),3.);
      float weight=smoothstep(.01,.19,min(point.x,1.-point.x));
      vec3 image=texture2D(img,point).rgb;
      image+=texture2D(img,point+px*vec2(1.,3.)).rgb;
      image+=texture2D(img,point-px*vec2(1.,3.)).rgb;
      return mix(c,image/3.,roadShine*weight*(.09+.29*fres));
    }
  }
  return c;
}
${opticalFunctions}
${compositeMain}`,
      depthTest: false,
      depthWrite: false,
    });
  let screenQuad = new T.Mesh(new T.PlaneGeometry(2, 2), screenMat);
  screenScene.add(screenQuad);
  const supportDepth=R.capabilities.isWebGL2||R.extensions.has("WEBGL_depth_texture");
  function present(p, cin) {
    const pressure=cin?0:budget.load;
    const ao=max(0,gfx.ao-(pressure>=2?2:pressure>=1?1:0));
    const aa=max(0,gfx.aa-(pressure>=5?2:0));
    const post=max(0,gfx.post-(pressure>=3?2:pressure>=1?1:0));
    if (!supportDepth||(!ao&&!post&&!aa)){
      R.render(S, cam);
      return;
    }
    let w = R.domElement.width,
      h = R.domElement.height;
    let u = screenMat.uniforms;
    const useHDR=hdrCap&&gfx.post>=2&&w*h<=(mobileGPU?2600000:9300000);
    if(hdr!==useHDR){
      targetRT.dispose();hdr=useHDR;targetRT=makeTarget(hdr);
      u.img.value=targetRT.texture;u.depthTex.value=targetRT.depthTexture;
    }
    if(targetRT.width!==w||targetRT.height!==h)targetRT.setSize(w,h);
    optics.advance(cam,p,sky,lights,post,pressure,cin,hdr);
    u.px.value.set(1 / w, 1 / h);
    u.roadShine.value=pressure===0&&gfx.reflect>=2 && post>=2 && R.capabilities.isWebGL2?(skyState.film??skyState.water)*(gfx.reflect===3?1:.62):0;
    let tan=Math.tan(cam.fov*PI/360);u.projectionScale.value.set(tan*cam.aspect,tan);
    u.aa.value = aa / 3;
    u.ao.value = ao * 0.48;
    u.halo.value = save.pro.bloom&&pressure<1 ? post * 0.4 : 0;
    u.cin.value =
      cin && save.pro.dof ? (page === "photo" ? lens.dof : gfx.post * 0.31) : 0;
    u.speed.value =
      cin||pressure>0||deviceBudget.reduced.matches|| !save.pro.blur ? 0 : cl((abs(p.v) - 30) / 43) * post * 0.32;
    const oldTone=R.toneMapping;
    try {
      if(hdr)R.toneMapping=T.NoToneMapping;
      R.setRenderTarget(targetRT);R.render(S,cam);
    }finally{
      R.setRenderTarget(null);R.toneMapping=oldTone;
    }
    u.gtShadow.value=sun.shadow.map?.texture||null;
    u.gtOccluders.value=Number(!!u.gtShadow.value&&sun.castShadow);
    u.gtTransform.value.copy(sun.shadow.matrix);
    R.render(screenScene,screenCam);
  }

  let capture = new T.CubeCamera(0.5, 4000, cube),
    fresh = true,
    lastCar = save.car;
  let room,
    studioCam,
    studioCube,
    mirrorCar,
    reflectionOf,
    displayKey = "",
    roomType = "",
    roomReady = false;
  function makeRoom() {
    room = new T.Scene();
    studioCam = new T.PerspectiveCamera(35, 1, 0.035, 120);
    studioCube = new T.WebGLCubeRenderTarget(256, {
      type: R.extensions.has("EXT_color_buffer_float")
        ? T.HalfFloatType
        : T.UnsignedByteType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
    const white = new T.MeshBasicMaterial({ color: 0xfff6df }),
      cold = new T.MeshBasicMaterial({ color: 0xd8ebff }),
      black = std({ color: 0x121a21, roughness: 0.46, metalness: 0.3 }),
      titan = std({ color: 0x505963, metalness: 0.48, roughness: 0.33 }),
      clay = std({ color: 0x95312a, roughness: 0.65 }),
      lightGrey = std({ color: 0x979998, roughness: 0.84 }),
      gls = std({
        color: 0x709ab2,
        transparent: true,
        opacity: 0.19,
        roughness: 0.17,
        metalness: 0.32,
      });
    let B = (x, y, z, w, h, d, m, par = room) => {
      let a = mesh(box, m, x, y, z, par);
      a.scale.set(w, h, d);
      return a;
    };
    room.background = new T.Color(0x15202a);
    let floor = std({
        map:grain("#51575a",27000),
        transparent: true,
        opacity: 0.81,
        metalness: 0.26,
        roughness: 0.43,
        normalScale: new T.Vector2(0.12, 0.12),
      }),
      tile = new T.PlaneGeometry(42, 42);
    tile.setAttribute("uv2", tile.attributes.uv);
    let slab = mesh(tile, floor, 0, -0.002, 0, room);
    slab.rotation.x = -PI / 2;
    slab.receiveShadow = true;
    slab.renderOrder = 1;
    for (let j = -7; j <= 7; j++) {
      B(j * 2, 0, 0, 0.009, 0.004, 26, black);
      B(0, 0, j * 2, 26, 0.004, 0.009, black);
    }
    let workshop = (room.shop = new T.Group());
    room.add(workshop);
    let lounge = (room.lounge = new T.Group());
    room.add(lounge);
    const floorMap=floor.map,veins=pearlGallery(lounge,B);
    const polish=veins.clone();polish.repeat.set(7,7);polish.needsUpdate=true;
    room.finish=(show)=>{
      floor.map=show?polish:floorMap;floor.roughness=show?.19:.43;floor.opacity=show?.754:.81;
      floor.color.setHex(show?0x97a1b6:0xffffff);
    };
    room.cleanup=()=>{floorMap.dispose();polish.dispose()};
    for (let k of [-1, 1]) {
      B(0, 3.6, k * 11, 29, 7.2, 0.3, black);
      B(k * 13, 3.6, 0, 0.3, 7.2, 22, titan);
      for (let j = -6; j <= 6; j++) {
        B(
          j * 2,
          3.12,
          k * 10.79,
          1.96,
          6.16,
          0.12,
          j % 3 === 0 ? titan : black,
        );
        B(
          j * 2,
          2.62,
          k * 10.68,
          0.034,
          5.22,
          0.04,
          j % 4 === 0 ? white : titan,
        );
        B(j * 2, 5.61, k * 10.45, 2, 0.07, 0.14, white);
        B(j * 2, 2.4, k * 10.46, 1.92, 3.9, 0.04, gls, lounge);
      }
      for (let j = -4; j <= 4; j++) {
        B(
          k * 12.65,
          3.65,
          j * 2.38,
          0.16,
          5.5,
          2.29,
          j % 3 === 0 ? lightGrey : titan,
        );
        B(k * 12.5, 3.63, j * 2.38, 0.15, 5.54, 0.07, black);
        B(k * 12.2, 1.4, j * 2.38, 0.13, 0.055, 2.38, cold);
      }
      for (let j = -3; j <= 3; j++) {
        B(k * 4.9, 6.45, j * 3, 0.3, 0.5, 2.96, black);
        B(k * 3.2, 5.98, j * 2.7, 0.26, 0.095, 2.52, white);
        B(k * 0.99, 5.95, j * 2.7, 0.18, 0.075, 2.55, cold);
      }
      B(k * 3.96, 0.015, 0, 0.036, 0.018, 13.4, white);
      B(k * 4.16, 0.01, 0, 0.016, 0.012, 13.4, titan);
      for (let z of [-7, 7]) {
        B(k * 6.15, 3.4, z, 0.45, 6.8, 0.41, black);
        B(k * 6.15, 3.2, z - k * 0.22, 0.08, 5.8, 0.03, cold);
      }
      for (let j = -4; j <= 4; j++) {
        let x = j * 1.45;
        B(x, 0.69, k * 9.37, 1.4, 1.31, 1.12, j % 2 ? clay : black, workshop);
        B(x, 1.39, k * 9.37, 1.47, 0.08, 1.23, titan, workshop);
        for (let h = 0; h < 5; h++) {
          B(
            x,
            0.24 + h * 0.245,
            k * 8.793,
            1.32,
            0.212,
            0.045,
            black,
            workshop,
          );
          B(
            x,
            0.32 + h * 0.245,
            k * 8.757,
            1.17,
            0.018,
            0.026,
            lightGrey,
            workshop,
          );
        }
      }
      for (let j of [-1, 1]) {
        B(k * 8.7, 1.94, j * 2, 0.36, 3.88, 0.46, clay, workshop);
        B(k * 8.7, 2.1, j * 1.75, 0.18, 3.55, 0.05, titan, workshop);
        B(k * 8.7, 0.33, j * 1.19, 3.8, 0.17, 0.3, black, workshop);
      }
      B(k * 8.7, 3.91, 0, 0.38, 0.36, 4.5, titan, workshop);
      for (let j = -8; j <= 8; j++)
        B(k * 11.98, 2.45, j * 0.43, 0.22, 4.9, 0.14, clay, lounge);
      B(0, 2.62, k * 10.2, 16, 0.04, 0.05, cold, lounge);
    }

    let wall = std({ color: 0x272e31, metalness: 0.61, roughness: 0.45 }),
      cab = std({ color: 0x9d251d, metalness: 0.28 }),
      compound = std({ color: 0x090b0e, roughness: 0.89 }),
      spare = new T.TorusGeometry(0.337, 0.111, 12, 36),
      ribGeometry = new T.BoxGeometry(0.055, 6.6, 0.11);
    let ribs = new T.InstancedMesh(ribGeometry, wall, 180);
    workshop.add(ribs);
    let ribI = 0;
    for (let k of [-1, 1]) {
      for (let j = 0; j < 90; j++)
        ribs.setMatrixAt(
          ribI++,
          new T.Matrix4().makeTranslation(-12.46 + j * 0.28, 3.37, k * 10.54),
        );
      for (let l of [-1, 1]) {
        let X = 6 * k,
          Z = l * 7.92;
        for (let u of [-1, 1])
          B(X + u * 1.49, 1.525, Z, 0.073, 3.05, 0.63, titan, workshop);
        for (let j = 0; j < 3; j++) {
          B(X, 0.226 + j * 0.98, Z, 3.03, 0.09, 0.74, titan, workshop);
          for (let i = -4; i <= 4; i++) {
            let tire = mesh(
              spare,
              compound,
              X + i * 0.299,
              0.688 + j * 0.98,
              Z,
              workshop,
            );
            tire.rotation.y = PI / 2;
          }
        }
        B(k * 4, 0.546, l * 6.49, 1.36, 1.06, 0.65, cab, workshop);
        B(k * 4, 1.1, l * 6.49, 1.4, 0.07, 0.7, titan, workshop);
        for (let j = 0; j < 6; j++)
          B(
            k * 4,
            0.17 + j * 0.144,
            l * 6.143,
            1.236,
            0.027,
            0.031,
            titan,
            workshop,
          );
      }
      for (let j = -3; j <= 3; j++)
        B(k * 2.8, 0.003, j * 1.05, 0.086, 0.005, 0.64, lightGrey, workshop);
    }
    let soft = new T.SpotLight(0xfff8e9, 2.2, 14, 0.73, 0.75, 1.2);
    soft.position.set(0.5, 6, 1);
    room.add(soft, soft.target);

    B(0, 7, 0, 28, 0.34, 23, black);
    for (let j = -4; j <= 4; j++) {
      B(0, 6.48, j * 2.44, 26, 0.26, 0.21, titan);
      B(0, 6.28, j * 2.44, 26, 0.06, 0.32, black);
    }
    const mark = tex(
      (x) => {
        x.fillStyle = "#101820";
        x.fillRect(0, 0, 512, 512);
        x.fillStyle = "#f1f3ee";
        x.font = "italic 900 126px Arial";
        x.textAlign = "center";
        x.fillText("APEX", 256, 286);
        x.fillStyle = "#ff613b";
        x.fillRect(86, 334, 340, 12);
      },
      1,
      1,
    );
    for (let k of [-1, 1]) {
      let panel = mesh(
        new T.PlaneGeometry(5.8, 2.35),
        new T.MeshBasicMaterial({ map: mark }),
        0,
        3.3,
        10.09 * k,
        room,
      );
      panel.rotation.y = k === 1 ? PI : 0;
    }
    room.add(new T.HemisphereLight(0xe2eeff, 0x6a6257, 0.8));
    for (let i of [-1, 1]) {
      let light = new T.SpotLight(
        i > 0 ? 0xffedda : 0xc5e1ff,
        3.6,
        20,
        0.78,
        0.7,
        1.3,
      );
      light.position.set(3 * i, 5.6, 2 * i);
      light.castShadow = i > 0;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -0.0006;
      room.add(light, light.target);
    }
    let rim = new T.DirectionalLight(0xfff6df, 0.91);
    rim.position.set(-3, 4, -6);
    room.add(rim);
    for (let root of [room, workshop, lounge])
      batchFixed(root, (o) => o.geometry === box);
    room.probe = new T.CubeCamera(0.1, 70, studioCube);
    room.probe.position.y = 1.16;
  }

  let thumbScene, thumbCamera;
  let nextThumb=0;
  function thumbnails() {
    let el = ui.querySelector("canvas[data-preview]:not([data-drawn])");
    if (!el) return;
    nextThumb=performance.now()*.001+(mobileGPU?.12:.055);
    let i = Number(el.dataset.preview),
      c = save.paint[i] || cars[i][8],
      cache = carFrames.get(i),
      ctx = el.getContext("2d");
    el.dataset.drawn = 1;
    if (cache && cache.c===c && cache.finish===JSON.stringify(style(i))) {
      ctx.drawImage(cache.frame, 0, 0);
      return;
    }
    if (!thumbScene) {
      thumbScene = new T.Scene();
      thumbScene.background = new T.Color(0x171c22);
      thumbCamera = new T.PerspectiveCamera(23, 2.5, 0.1, 30);
      thumbCamera.position.set(5.4, 2.14, 3.76);
      thumbCamera.lookAt(0, 0.7, 0);
      let d = new T.DirectionalLight(0xffeddf, 2.6);
      d.position.set(3, 6, 4);
      thumbScene.add(d, new T.HemisphereLight(0xf7fbff, 0x7f7d77, 1.2));
    }
    let model = car(c,i,i!==0&&i!==3);
    if(model.styleCar)model.styleCar(style(i),{rpm:810,v:0,crush:[0,0,0,0],gear:1,damage:0,dents:[],corners:[0,0,0,0]},0,0);
    model.paint.color.set(c).convertSRGBToLinear();
    model.scale.z = [1, 1.07, 1.08, 1.03, 1.1, 1.06, 1.07, 0.92, 1.11, 0.86, 0.89][i];
    model.traverse((o) => {
      if (o.material?.envMap) o.material.envMap = studioCube.texture;
    });
    thumbScene.add(model);
    let d = R.getPixelRatio();
    R.setViewport(0, 0, 240 / d, 96 / d);
    R.render(thumbScene, thumbCamera);
    ctx.drawImage(
      R.domElement,
      0,
      R.domElement.height - 96,
      240,
      96,
      0,
      0,
      240,
      96,
    );
    R.setViewport(0, 0, innerWidth, innerHeight);
    let frame = document.createElement("canvas");
    frame.width = 240;
    frame.height = 96;
    frame.getContext("2d").drawImage(el, 0, 0);
    carFrames.set(i, { c, frame,finish:JSON.stringify(style(i)) });
    thumbScene.remove(model);
    model.traverse((o) => {
      if (o.geometry && o.geometry !== box) o.geometry.dispose();
      if(o.material)for(const m of Object.values(o.material)){
        if(m?.isTexture&&m!==dot&&!m.isRenderTargetTexture&&m!==studioCube.texture&&m!==cube.texture)m.dispose();
      }
      o.material?.dispose();
    });
  }

  const studioRotation=new T.Quaternion(),studioWish=new T.Quaternion();
  let studioReveal=0;
  let showroomShadow=-1;
  function renderStudio(t, dt, g) {
    if (!room) makeRoom();
    let showroom = page==="home"||page==="showroom";
    room.shop.visible = !showroom;
    room.lounge.visible = showroom;
    if (roomType !== String(showroom)) {
      roomType = String(showroom);room.finish(showroom);
      g.visible = false;
      if (mirrorCar) mirrorCar.visible = false;
      room.probe.update(R, room);
    }
    if (g.parent !== room) {
      room.add(g);
      roomReady = false;
    }
    g.position.set(0, 0.012, 0);
    g.rotation.set(0, 0, 0);
    g.visible = true;
    if(reflectionOf!==g||!roomReady)g.traverse((o) => {
      if (o.material?.envMap) o.material.envMap = studioCube.texture;
    });
    g.glow.forEach((o) => (o.visible = previewLamp));
    if (reflectionOf !== g) {
      studioReveal=deviceBudget.reduced.matches?0:1;
      if(mirrorCar)room.remove(mirrorCar);
      mirrorCar = g.clone();
      room.add(mirrorCar);
      reflectionOf = g;
    }
    mirrorCar.visible = inspect !== "inside";
    mirrorCar.scale.y = -1;
    mirrorCar.position.y = -0.014;
    g.children.forEach((o, i) => (mirrorCar.children[i].visible = o.visible));
    for(let h of g.hingeList)mirrorCar.children[h.slot].quaternion.copy(h.joint.quaternion);
    if(!showroom&&autoSpin)spin+=.17*dt;
    let home = page === "home",
      ang = home
        ? 0.86 + sin(t * 0.18) * 0.26
        : spin,
      zoom = home ? 7.56 : distanceCam,
      eye = V(sin(ang) * zoom, home ? 1.55 : liftCam, cos(ang) * zoom),
      look = V(0, 0.74, 0);
    if (!home && inspect === "inside") {
      eye.set(.365*laneHand(), 1.187, -0.3);
      look.set(.365*laneHand(), 1.028, 0.85);
    }
    if (!home && inspect === "wheel") {
      eye.set(2.43, 0.62, 1.86);
      look.set(1, 0.43, 1.46);
    }
    let w = innerWidth,
      h = innerHeight;
    studioCam.aspect = w / h;
    if(studioReveal>0&&inspect!=="inside"){
      eye.multiplyScalar(1+.092*studioReveal);
      eye.y+=studioReveal*.29;
      studioReveal=max(0,studioReveal-dt*1.62);
    }
    studioCam.fov =
      inspect === "inside" && !home
        ? 74
        : cl(35 * max(1, (1.31 * h) / w), 35, 92);
    if(roomReady){
      studioCam.position.lerp(eye,1-Math.exp(-dt*10));
      studioRotation.copy(studioCam.quaternion);studioCam.lookAt(look);studioWish.copy(studioCam.quaternion);
      studioCam.quaternion.copy(studioRotation).slerp(studioWish,1-Math.exp(-dt*19));
    }else{studioCam.position.copy(eye);studioCam.lookAt(look)}
    studioCam.setViewOffset(
      w,
      h,
      -w * (w < 740 && h > w ? 0 : home ? 0.14 : 0.153),
      w < 740 && h > w ? h * (home ? 0.115 : 0.19) : home ? 0 : h * 0.051,
      w,
      h,
    );
    studioCam.updateProjectionMatrix();
    roomReady = true;
    R.toneMappingExposure = previewLamp ? 0.91 : 0.83;
    if(!home&&t>nextThumb) thumbnails();
    let previousAuto=R.shadowMap.autoUpdate;
    R.shadowMap.autoUpdate=false;
    if(t>showroomShadow||studioReveal>.01||displayPanels.hood||displayPanels.doors){
      R.shadowMap.needsUpdate=true;showroomShadow=t+.21;
    }
    try{R.render(room,studioCam)}finally{R.shadowMap.autoUpdate=previousAuto}
  }

  let cabScene,
    cabCam,
    driverWheel,
    counterTex,
    sideGauge,
    clockNeedle,
    lastDial = -1;
  function cabin() {
    cabScene = new T.Scene();
    cabCam = new T.PerspectiveCamera(60, 1, 0.015, 6);
    let hide = std({ color: 0x161a1d, roughness: 0.83 }),
      insert = std({ color: 0x4b5256, roughness: 0.35, metalness: 0.42 }),
      bright = std({ color: 0x9da2a6, roughness: 0.26, metalness: 0.37 }),
      stitch = new T.MeshBasicMaterial({ color: 0xe5c364 });
    cabScene.add(new T.HemisphereLight(0xe8eeff, 0x5c646d, 0.89));
    let l = new T.DirectionalLight(0xffe3cc, 1.16);
    l.position.set(1, 3, 1);
    cabScene.add(l);
    function upholstered(x, y, z, w, h, d, m, par = cabScene) {
      let o = mesh(new T.SphereGeometry(1, 36, 15), m, x, y, z, par);
      o.scale.set(w, h, d);
      return o;
    }
    function trimStrip(points, r, m, par = cabScene) {
      return mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points.map((p) => V(...p))),
          24,
          r,
          8,
        ),
        m,
        0,
        0,
        0,
        par,
      );
    }
    upholstered(0.28*laneHand(), -0.63, -0.94, 1.41, 0.39, 0.39, hide);
    upholstered(0, -0.311, -0.716, 0.297, 0.165, 0.135, hide);
    for (let k of [-1, 1]) {
      trimStrip(
        [
          [k * 0.29, -0.196, -0.745],
          [k * 0.45, -0.248, -0.73],
          [k * 0.66, -0.252, -0.71],
          [k * 0.91, -0.177, -0.66],
        ],
        0.012,
        insert,
      );
      trimStrip(
        [
          [k * 0.3, -0.218, -0.748],
          [k * 0.45, -0.27, -0.73],
          [k * 0.66, -0.274, -0.71],
          [k * 0.91, -0.2, -0.66],
        ],
        0.002,
        stitch,
      );
      trimStrip(
        [
          [k * 0.82, -0.36, -0.78],
          [k * 0.805, -0.145, -0.785],
          [k * 0.682, 0.126, -0.737],
          [k * 0.546, 0.393, -0.611],
        ],
        0.045,
        hide,
      );
      let dial = mesh(
        new T.TorusGeometry(0.072, 0.004, 8, 56),
        bright,
        k * 0.153,
        -0.236,
        -0.575,
        cabScene,
      );
      let face = tex(
        (x) => {
          x.fillStyle = "#080c0f";
          x.fillRect(0, 0, 512, 512);
          x.lineWidth = 6;
          for (let i = 0; i <= 45; i++) {
            let a = 2.31 + (4.8 * i) / 45;
            x.strokeStyle = i > 37 ? "#ff6142" : "#e2e5e7";
            x.beginPath();
            x.moveTo(
              256 + cos(a) * (i % 5 ? 205 : 184),
              256 + sin(a) * (i % 5 ? 205 : 184),
            );
            x.lineTo(256 + cos(a) * 232, 256 + sin(a) * 232);
            x.stroke();
            if (i % 5 === 0) {
              x.font = "bold 41px Arial";
              x.textAlign = "center";
              x.fillStyle = x.strokeStyle;
              x.fillText(
                (i / 5) * (k > 0 ? 40 : 1),
                256 + cos(a) * 145,
                269 + sin(a) * 145,
              );
            }
          }
        },
        1,
        1,
      );
      mesh(
        new T.CircleGeometry(0.07, 48),
        new T.MeshBasicMaterial({ map: face }),
        k * 0.153,
        -0.236,
        -0.574,
        cabScene,
      );
      let z = new T.Group();
      z.position.set(k * 0.153, -0.236, -0.57);
      cabScene.add(z);
      let n = mesh(
        new T.BoxGeometry(0.058, 0.003, 0.003),
        new T.MeshBasicMaterial({ color: 0xff7136 }),
        0.029,
        0,
        0,
        z,
      );
      if (k < 0) clockNeedle = z;
      else sideGauge = z;
    }
    counterTex = tex(() => {}, 1, 1);
    mesh(
      new T.PlaneGeometry(0.144, 0.09),
      new T.MeshBasicMaterial({ map: counterTex }),
      0,
      -0.207,
      -0.555,
      cabScene,
    );
    driverWheel = new T.Group();
    cabScene.add(driverWheel);
    driverWheel.position.set(0, -0.252, -0.396);
    driverWheel.rotation.order = "XYZ";
    driverWheel.rotation.x = -0.23;
    mesh(new T.TorusGeometry(0.171, 0.016, 12, 64), hide, 0, 0, 0, driverWheel);
    mesh(
      new T.TorusGeometry(0.155, 0.0015, 6, 64),
      insert,
      0,
      0,
      0,
      driverWheel,
    );
    for (let k of [-1, 1])
      trimStrip(
        [
          [0, -0.008, 0.013],
          [k * 0.092, -0.03, 0.003],
          [k * 0.166, 0.002, 0],
        ],
        0.019,
        insert,
        driverWheel,
      );
    trimStrip(
      [
        [0, -0.038, 0],
        [0, -0.165, 0],
      ],
      0.018,
      insert,
      driverWheel,
    );
    upholstered(0, 0, 0.02, 0.063, 0.051, 0.029, hide, driverWheel);
    mesh(
      new T.BoxGeometry(0.011, 0.032, 0.034),
      stitch,
      0,
      0.17,
      0.002,
      driverWheel,
    );
  }
  function cockpitPass(p, t) {
    if (!cabScene) cabin();
    let w = innerWidth / innerHeight;
    cabCam.aspect = w;
    cabCam.fov = (w<1?83:60)+(camera===8?-8:0);cabCam.position.y=(camera===8?-.052:0)+cl((p.heave||0)*.26,-.035,.035)-shiftLoad(p)*.005;
    cabCam.updateProjectionMatrix();
    driverWheel.rotation.z = -p.steer * 1.76;
    sideGauge.rotation.z = 3.97 - cl(abs(p.v) / 100) * 4.8;
    clockNeedle.rotation.z = 3.97 - cl(p.rpm/(p.spec?.rpm||9000)) * 4.8;
    cabScene.children[0].intensity = headlights() ? 0.37 : 0.89;
    cabScene.children[1].intensity = headlights() ? 0.46 : 1.16;
    if (t - lastDial > 0.054) {
      lastDial = t;
      let x = counterTex.image.getContext("2d");
      x.fillStyle = "#091015";
      x.fillRect(0, 0, 512, 512);
      x.fillStyle = "#ffce38";
      x.font = "bold 69px Arial";
      x.textAlign = "center";
      x.fillText("APEX     " + (p.gear < 0 ? "R" : p.gear), 256, 103);
      x.fillStyle = "white";
      x.font = "italic bold 212px Arial";
      x.fillText(shownSpeed(abs(p.v)*3.6),240,320);
      x.font = "bold 55px Arial";
      x.fillText(speedUnit(),256,416);
      counterTex.needsUpdate = true;
    }
    let ac = R.autoClear;
    R.autoClear = false;
    R.clearDepth();
    R.render(cabScene, cabCam);
    R.autoClear = ac;
  }

  // Keep a bounded history of short skid ribbons, plus world-space route markings.
  let skidData = new Float32Array(3 * 6 * 220).fill(-500),
    skidG = new T.BufferGeometry(),
    skidIndex = 0,
    skidPrev = null,
    prevSession = null;
  skidG.setAttribute("position", new T.BufferAttribute(skidData, 3));
  let skids = mesh(
    skidG,
    new T.MeshBasicMaterial({
      color: 0x101318,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.51,
      depthWrite: false,
    }),
  );
  skids.frustumCulled = false;
  let arrowG = new T.BufferGeometry();
  arrowG.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        -0.92, 0, -1.22, 0, 0, 0.98, 0, 0, 1.87, -0.92, 0, -1.22, 0, 0, 1.87,
        -1.03, 0, -0.42, 0.92, 0, -1.22, 0, 0, 0.98, 0, 0, 1.87, 0.92, 0, -1.22,
        0, 0, 1.87, 1.03, 0, -0.42,
      ],
      3,
    ),
  );
  let routePaint = [0x7dfb95, 0xffc443, 0xff5742].map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.73,
        depthWrite: false,
      }),
  );
  let arrows = Array.from({ length: 23 }, () => mesh(arrowG, routePaint[0]));
  function footPrint(p, side, w) {
    let x = p.x - sin(p.yaw) * 1.46*vehicleScale(save.car) + cos(p.yaw) * (side * 0.94 + w),
      z = p.z - cos(p.yaw) * 1.46*vehicleScale(save.car) - sin(p.yaw) * (side * 0.94 + w);
    const r=near(x,z);
    const inside=r.e&&r.d<r.e.w;
    return [x,inside?groundContact(x,z,r)+.091+.003*r.e.ordinal+pavementRelief(x,z,r.e.kind==="dirt"):land(x,z)+.039,z];
  }
  function marks(p, g) {
    if (g !== prevSession) {
      prevSession = g;
      plumes.reset(g);
      for(const bit of debris){bit.visible=false;bit.vel=null}
      skidData.fill(-500);
      skidPrev = null;
      skidG.attributes.position.needsUpdate = true;
    }
    if (page === "drive") {
      if (p.air>.035 || !(p.contact?.some(w=>w.loose&&w.load>250&&abs(p.v)>1.3) || p.slip || p.scrub>.57 || (p.brake && p.v > 13 && !options.assist)))
        skidPrev = null;
      else if (!skidPrev || dist(skidPrev, p) > 0.38) {
        if (skidPrev && dist(skidPrev, p) < 6)
          for (let k of [-1, 1]) {
            let a = footPrint(skidPrev, k, -0.109),
              b = footPrint(skidPrev, k, 0.109),
              c = footPrint(p, k, -0.109),
              d = footPrint(p, k, 0.109);
            skidData.set(
              [...a, ...b, ...d, ...a, ...d, ...c],
              18 * (skidIndex++ % 220),
            );
            skidG.attributes.position.needsUpdate = true;
          }
        skidPrev = { x: p.x, z: p.z, yaw: p.yaw };
      }
    }
    let sections =
        page === "drive" && save.line && g.path[g.ix] ? guide?.steps || [] : [],
      idx = 0,
      prior = 0;
    for (let [j, o] of arrows.entries()) {
      let m = 9 + j * 7;
      while (
        idx < sections.length &&
        prior + abs(sections[idx].from - sections[idx].end) < m
      ) {
        prior += abs(sections[idx].from - sections[idx].end);
        idx++;
      }
      let step = sections[idx];
      o.visible = !!step;
      if (!step) continue;
      let a = step.from + (m - prior) * step.dir,
        at = sample(step.e, a, min(step.e.w * 0.41, 2) * step.dir * laneHand()),
        ang = at.ang + (step.dir === -1 ? PI : 0),
        next = sample(step.e, a + step.dir * 24);
      let grade =
        (ground(at.x + sin(ang), at.z + cos(ang)) -
          ground(at.x - sin(ang), at.z - cos(ang))) *
        0.5;
      let bend = (abs(sin(next.ang - at.ang)) * abs(p.v)) / 13;
      o.position.set(at.x, roadY(step.e, at.x, at.z) + 0.207, at.z);
      o.rotation.set(-Math.atan(grade), ang, 0, "YXZ");
      o.material = routePaint[bend > 0.99 ? 2 : bend > 0.46 ? 1 : 0];
    }
    for (let o of motors) {
      o.position.y = sea() + sin(clock * 1.13) * 0.25;
      o.rotation.z = sin(clock * 0.68) * 0.012;
    }
  }
  let mCam = new T.PerspectiveCamera(44, 4.25, 0.32, 3900),
    mRT = new T.WebGLRenderTarget(510, 120),
    mScene = new T.Scene(),
    mMat = new T.MeshBasicMaterial({
      map: mRT.texture,
      toneMapped: false,
      depthWrite: false,
      depthTest: false,
    }),
    mQuad = mesh(new T.PlaneGeometry(2, 2), mMat, 0, 0, 0, mScene),
    mirrorTick = 0;
  mRT.texture.repeat.x = -1;
  mRT.texture.offset.x = 1;
  let frustum = new T.Frustum(),
    product = new T.Matrix4();
  function cull(camera, limit) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      product.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    for(let c of residentCells){
      c.node.visible=(!limit||c.distance<570*570)&&frustum.intersectsBox(c.bounds);
    }
  }
  function rear(p, f, g, t) {
    let div = $("rearGlass");
    if (!div || !div.offsetWidth) return;
    let rect = div.getBoundingClientRect();
    if (t > mirrorTick) {
      mirrorTick = t + (budget.load>1?.1:.062);
      mCam.position.set(p.x - f.x * 2.4, p.y + 1.64, p.z - f.z * 2.4);
      let target = mCam.position.clone().addScaledVector(f, -26);
      target.y -= 1.2;
      mCam.lookAt(target);
      let prior = g.visible;
      g.visible = false;
      let au = R.shadowMap.autoUpdate;
      R.shadowMap.autoUpdate = false;
      cull(mCam, true);
      R.setRenderTarget(mRT);
      R.render(S, mCam);
      R.setRenderTarget(null);
      R.shadowMap.autoUpdate = au;
      g.visible = prior;
    }
    R.setViewport(
      rect.left,
      innerHeight - rect.bottom,
      rect.width,
      rect.height,
    );
    let clear = R.autoClear;
    R.autoClear = false;
    R.render(mScene, screenCam);
    R.autoClear = clear;
    R.setViewport(0, 0, innerWidth, innerHeight);
  }

  let face=-1,probeReader=cube,probeWriter=null,shadowAt=-1,shadowBand=-1,streetTick=-1;
  let convolution=null,indirect=null,iblTime=-99;
  const probeMats=[],probeModels=[...trafficModels,...trucks,...buses,...autos,...bikes,patrol];
  function refreshProbe(p,t,g,base,cock,hood){
    if(!gfx.reflect&&face<0&&!fresh)return;
    if(face<0){
      const gap=[Infinity,8,2.6,1.1][gfx.reflect]*(budget.load>=2?2:1);
      if(!fresh&&lastLight===weather+time*10&&t-lastCapture<gap&&dist2(p,capture.position)<(gfx.reflect>1?55:120)**2)return;
      lastLight=weather+time*10;lastCapture=t;face=0;
      if(!probeWriter){
        probeWriter=new T.WebGLCubeRenderTarget(cube.width,{
          type:cube.texture.type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
        });
        for(let o of probeModels)o.traverse(m=>{if(m.material?.envMap===cube.texture)probeMats.push(m.material)});
        probeMats.push(...Object.values(mats),ocean.material,skyGlass,panes,...facades);
      }
      capture.position.copy(base);capture.position.y+=2;capture.updateMatrixWorld(true);
    }
    const previous=R.getRenderTarget(),shadow=R.shadowMap.autoUpdate,tone=R.toneMapping;
    const needShadow=R.shadowMap.needsUpdate;
    R.shadowMap.autoUpdate=R.shadowMap.needsUpdate=false;
    const q=capture.children[face];g.visible=false;
    for(const o of probeModels){o.wasVisible=o.visible;o.visible=false}
    dome.position.copy(capture.position);
    const restoreTiles=[];
    try{
      cull(q,true);
      for(const b of terrainTiles)if(b.o.visible&&dist2(b,p)>470*470){restoreTiles.push(b);b.o.visible=false}
      R.toneMapping=T.NoToneMapping;
      probeWriter.texture.generateMipmaps=face===5;
      R.setRenderTarget(probeWriter,face);R.render(S,q);
    }finally{
      R.setRenderTarget(previous);R.toneMapping=tone;
      R.shadowMap.autoUpdate=shadow;R.shadowMap.needsUpdate=needShadow;
      dome.position.copy(cam.position);g.visible=!cock&&!hood;
      for(const o of probeModels)o.visible=o.wasVisible;
      for(let b of restoreTiles)b.o.visible=true;
    }
    if(++face===6){
      face=-1;
      const old=probeReader;probeReader=probeWriter;probeWriter=old;
      // Integrate irradiance from a finished linear HDR sky/scene cube, never
      // the live write target. Keep it across subsequent face updates.
      if(hdrCap&&gfx.reflect>1&&budget.load<2&&t-iblTime>(mobileGPU?26:12)){
        convolution??=new T.PMREMGenerator(R);
        const environment=convolution.fromCubemap(probeReader.texture);
        const previousEnv=indirect;
        indirect=environment;S.environment=environment.texture;
        previousEnv?.dispose();iblTime=t;
      }
      for(let mat of probeMats)mat.envMap=probeReader.texture;
      g.traverse(o=>{if(o.material?.envMap)o.material.envMap=probeReader.texture});
    }
  }
  function setShadowBudget(t,p){
    const band=max(gfx.shadow?1:0,gfx.shadow-(budget.load>=5?1:0));
    if(band!==shadowBand){
      shadowBand=band;
      let pixels=[512,1024,2048,3072][band];
      if(mobileGPU&&budget.load>=4)pixels=min(pixels,768);
      if(sun.shadow.mapSize.x!==pixels){
        sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.setScalar(pixels)
      }
      let span=[34,46,61,71][band],c=sun.shadow.camera;
      c.left=c.bottom=-span;c.right=c.top=span;c.updateProjectionMatrix();shadowAt=-1;
    }
    R.shadowMap.autoUpdate=false;
    const rate=budget.load>3?18:mobileGPU||budget.load>0?30:60;
    if(t>=shadowAt||fresh||p.hit>.1){
      R.shadowMap.needsUpdate=true;
      shadowAt=t+1/rate-.001;
    }
  }
  const followRig={initialized:false,prev:V(),pos:V(),velocity:V(),offset:V(),aim:V(),rotation:new T.Quaternion(),desired:new T.Quaternion()};
  function dampRig(p,base,dest,aim,dt,fixed,hard){
    const rig=followRig,cut=hard||!rig.initialized||base.distanceToSquared(rig.prev)>24*24;
    rig.snap=cut||fixed;
    if(fixed||cut){
      rig.pos.copy(dest).sub(base);rig.aim.copy(aim).sub(base);rig.velocity.set(0,0,0);
      rig.initialized=true;
    }else{
      const freq=cl(17*save.follow,8,40),decay=Math.exp(-freq*dt);
      const target=rig.offset.copy(dest).sub(base);
      for(let axis of ["x","y","z"]){
        const delta=rig.pos[axis]-target[axis],step=(rig.velocity[axis]+freq*delta)*dt;
        rig.pos[axis]=target[axis]+(delta+step)*decay;
        rig.velocity[axis]=(rig.velocity[axis]-freq*step)*decay;
      }
      rig.aim.lerp(rig.offset.copy(aim).sub(base),-Math.expm1(-dt*23));
    }
    cam.position.copy(base).add(rig.pos);aim.copy(base).add(rig.aim);rig.prev.copy(base);
  }
  let phaseOfSignals=-1;
  const mistWish=new T.Color();
  function frame(t, dt, snapshot = player) {
    if(id!==5)ocean.material.map.offset.set(t*.019,t*.007);
    if(id!==5)ocean.material.normalMap.offset.set(-t*.014,t*.022);
    let p = page==="end"?aftermath(snapshot,game,t):snapshot,
      menu = !game,
      drive = page === "drive",
      n =
        time === 0
          ? (clock / 180 + 0.24) % 1
          : [0, 0.19, 0.468, 0.71, 0.031][time],
      a = 2 * PI * n,
      night = cl((0.15 - sin(a)) * 4),
      wet = skyState.water > 0.04,
      skyWet = skyState.water,
      obscure = cl(skyState.dust + skyState.haze + skyState.ice);
    let u = sky.uniforms;
    u.time.value = t;
    u.sun.value.set(cos(a), sin(a), -0.35).normalize();
    u.night.value = night;
    u.cloud.value = cl(skyState.cloud + (id === 2 ? 0.13 : 0));
    u.fg.value = obscure * 0.69;
    const tone = night>.5?0x14213a:skyState.dust>.3?0xc5986d:wet?0x96a5ad:sin(a)<.3?(id===2?0xf4c6bf:0xf7c792):id===6?0xabdeee:0xb6c5d5;
    mistWish.set(tone);
    S.fog.color.lerp(mistWish,fresh?1:-Math.expm1(-dt*1.3));
    S.fog.near = 80 - 62 * obscure;
    S.fog.far = max(
      240,
      (id===4?1890:id===0?1580:1700) -
        400 * skyState.cloud -
        640 * skyWet -
        865 * obscure -
        130 * skyState.storm,
    );
    u.haze.value.copy(S.fog.color);
    
    const moon=night>.8?-1:1;
    sun.position.set(p.x+cos(a)*moon*128,p.y+max(19,abs(sin(a))*128),p.z-44.8*moon);
    sun.target.position.set(p.x, p.y, p.z);
    sun.intensity =
      (1 - night) * 2.09 * (1 - 0.57 * skyWet - 0.29 * obscure) +
      0.16 +
      skyState.flash * 2;
    sun.color.set(0xffb382).lerp(mistWish.set(0xfff2db),smoothBand((sin(a)-.16)/.34));
    sun.color.lerp(mistWish.set(0xa9c3fe),night);
    ambient.intensity = 0.76 - night * 0.32 + 0.62 * skyState.flash;
    windowMats.forEach((m) => (m.emissiveIntensity = night * 1.15));
    lamp.color.setRGB(.76+night*1.94,.67+night*1.47,.51+night*.89);
    ambient.color.setRGB(.91-night*.41,.96-night*.31,1.03+night*.12);
    ambient.groundColor.setRGB(.27+Number(id===3)*.16,.244,.195+Number(id===5)*.22);
    roadWeather.water.value = skyState.film??skyWet;
    roadWeather.ice.value = skyState.ice;
    Object.values(mats).forEach((m) => {
      m.roughness = .89-roadWeather.water.value*.47;
      m.metalness = .008;
      if (m.color) m.color.setScalar(1 + skyState.ice * 0.32);
    });
    const signalPhase=Math.floor(clock/9)*2+Number(clock%9>7.65);
    if(signalPhase!==phaseOfSignals){
      phaseOfSignals=signalPhase;
      for(const {lamps,end,e} of signals){
        const active=red(end,e)?0:clock%9>7.65?1:2;
        for(let j=0;j<3;j++)lamps[j].color.setHex([0xff2e12,0xffac14,0x1ef084][j]).multiplyScalar(active===j?2.12:.036);
      }
    }
    R.toneMappingExposure = mix(
      R.toneMappingExposure,
      0.78 + night * 0.58 + (wet ? 0.11 : 0),
      -Math.expm1(-dt*2),
    );
    let focus = V(p.x, p.y, p.z);
    const under=near(p.x,p.z);
    if(under.e && tunnelAt(under.e,under.s) && under.d<under.e.w+1){
      ambient.intensity*=.55;
      R.toneMappingExposure=mix(R.toneMappingExposure,1.67,cl(dt*4));
    }
    const inBore=!!(under.e&&tunnelAt(under.e,under.s)&&under.d<under.e.w+1);
    if((night>.02||inBore)&&t>streetTick){
      streetTick=t+.24;
      for(let k=0;k<pools.length&&k<street.length;k++){
        let best=k;
        for(let j=k+1;j<street.length;j++)if(street[j].distanceToSquared(focus)<street[best].distanceToSquared(focus))best=j;
        if(best!==k)[street[k],street[best]]=[street[best],street[k]];
      }
    }
    pools.forEach((l, i) => {
      if (street[i]) l.position.copy(street[i]);
      l.intensity=approach(l.intensity,(inBore?1:night)*3.8*(.55+.45*save.pro.light),6,dt);
    });
    S.fog.far *= [0.52, 0.8, 1, 1.6][gfx.range];
    S.fog.near=min(S.fog.near,S.fog.far*.35);
    let inRoom = showroomPages.includes(page),
      model = page === "showroom" ? preview : save.car;
    let g = playerCar;
    if (lastCar !== model) {
      g.parent?.remove(g);
      g.traverse((o) => {
        if(o.isInstancedMesh)o.dispose?.();if(o.geometry&&o.geometry!==box&&o.geometry!==cyl&&!o.isSprite) o.geometry?.dispose();
        if (o.material) {
          if (o.material.map && o.material.map !== dot)
            o.material.map.dispose();
          for(const prop of ["bumpMap","roughnessMap","normalMap","alphaMap","aoMap","metalnessMap"])o.material[prop]?.dispose();
          if (o.material !== oxide) o.material.dispose();
        }
      });
      lastCar = model;
      g = playerCar = car(cars[model][8], model);
      shellGeo = g.children[0].geometry;
      bodyPos = shellGeo.attributes.position;
      original = bodyPos.array.slice();
      lastDamage=-1;
    }
    if(lastDamage!==p.damage){crumpleModel(g,p);lastDamage=p.damage}
    g.scale.set(
      1,
      1,
      [1, 1.07, 1.08, 1.03, 1.1, 1.06, 1.07, 0.92, 1.11, 0.86, 0.89][model],
    );
    g.position.set(
      p.x,
      p.y +
        0.076 +
        (style(model).ride === 1
          ? -0.035
          : style(model).ride === 2
            ? 0.055
            : 0) +
        (p.road&&under.e?under.e.ordinal*.003:0)+
        (p.heave || 0),
      p.z,
    );
    g.rotation.set(
      p.pitch+.006*shiftLoad(p),
      p.yaw,
      p.roll + (page === "end" && p.damage > 90 && !p.rollover ? 0.165 : 0),
      "YXZ",
    );
    g.paint.color
      .set(save.paint[model] || cars[model][8])
      .convertSRGBToLinear()
      .multiplyScalar(1 - p.damage * 0.005);
    g.brakes.emissiveIntensity=approach(g.brakes.emissiveIntensity,p.brake?4:1,28,dt);
    g.glow.forEach((o) => (o.visible = headlights() || p.brake));
    g.wheels.forEach(({w,steering,z,rotor})=>{
      const j=(z>0?0:2)+(steering.position.x>0?1:0),
        bend=p.corners?.[j]||0,corner=p.contact?.[j];
      const offset=p["strut"+j]??corner?.y??0;
      const contactZ=z*vehicleScale(model);
      const lift=(p.roll||0)*steering.position.x-(p.pitch||0)*contactZ;
      const patch=page==="drive"?(corner?.delta||0):lift;
      const groundTravel=.438-(p.heave||0)+offset*.21+cl(patch-lift,-.113,.113)-bend*.035;
      const travel=mix(groundTravel,.327,cl((p.air||0)/.15));
      steering.position.y=cl(inRoom?.438:travel,.319,.534);
      if(drive||page==="replay"||page==="end"){
        w.rotation.x=page==="end"?p.wheelArc||0:(p["phase"+j]??p.wheelArc??0);
      }
      steering.rotation.y=(z>0?rackAngle(p.wheelSteer||0,steering.position.x,platforms[model][4]):0)+bend*.068*Math.sign(steering.position.x);
      steering.rotation.z=bend*.22*Math.sign(steering.position.x);
      const squeeze=inRoom?0:cl(((corner?.load||0)-2800)/358000,-.005,.018);
      steering.scale.y=1-squeeze;
      steering.scale.x=1+squeeze*.55;
      if(rotor)rotor.emissiveIntensity=approach(rotor.emissiveIntensity,cl(((corner?.heat||0)-.32)*1.7)**2*2.1,5,dt);
    });
    let originalFinish = page === "garage" && stock;
    g.styleCar(originalFinish ? baseStyle() : style(model), p,t,dt);
    g.finishState?.(p,inRoom);
    pods.update(g,p,dt,inRoom);
    if (originalFinish) g.paint.color.set(cars[model][8]).convertSRGBToLinear();
    if (inRoom) {
      followRig.initialized=false;
      if (soundRunning) audioGate(false);
      renderStudio(t, dt, g);
      return;
    }
    S.fog.far*=budget.load>=6?.82:budget.load>=4?.93:1;
    streamDistricts(p,t);
    landscape(t, p);
    if (g.parent !== S) {
      S.add(g);
      g.traverse((o) => {
        if (o.material?.envMap) o.material.envMap = probeReader.texture;
      });
      fresh = true;
      roomReady = false;
    }
    let f = V(sin(p.yaw), -sin(p.pitch), cos(p.yaw)),
      right = V(-cos(p.yaw), 0, sin(p.yaw)),
      base = g.position.clone(),
      dest = base.clone(),
      aim = base.clone(),
      intro = drive && game.t < -0.58,
      finale = page === "end",
      cock = !localLook && drive && !intro && (camera===2||camera===8),
      hood = !localLook && drive && !intro && camera === 3;
    if (page === "photo" || page === "replay") {
      let still = page === "photo",
        angle = still
          ? photoAngle
          : reel.angle === 0
            ? PI
            : reel.angle === 1
              ? 0.83 + reel.at * 0.21
              : 2.42;
      let distance = still ? lens.distance : reel.angle === 2 ? 17 : 7.5;
      if (still) {
        dest.x += lens.dx;
        aim.x += lens.dx;
        dest.z += lens.dz;
        aim.z += lens.dz;
      }
      dest
        .addScaledVector(f, cos(angle) * distance)
        .addScaledVector(right, sin(angle) * distance);
      dest.y += still ? lens.lift : reel.angle === 2 ? 9 : 2.3;
      aim.y += 0.81;
    } else if (drive && !intro && (localLook || camera === 6)) {
      let sign = localLook ? -1 : 1;
      dest.addScaledVector(f, sign * 2.66);
      dest.y += localLook ? 1.28 : 0.62;
      aim.copy(dest).addScaledVector(f, sign * 20);
    } else if (drive && !intro && camera === 7) {
      dest
        .addScaledVector(f, -6 + cos(t * 0.25) * 3.5)
        .addScaledVector(right, 5.6 * sin(t * 0.25));
      dest.y += 2.58 + 1.1 * sin(t * 0.35);
      aim.y += 0.81;
    } else if (finale || intro) {
      let phase = intro
          ? cl((game.t + 3) / 2.42)
          : cl((t - game.outTime) / 4.6),
        eased = phase * phase * (3 - 2 * phase),
        ang = intro
          ? 1.06 + eased * 2.09
          : game.won
            ? 2.26 - eased * 1.32
            : -1.16 - eased * 0.82;
      dest
        .addScaledVector(f, cos(ang) * 7.1)
        .addScaledVector(right, sin(ang) * 7.1);
      dest.y += intro
        ? 1.13 + 1.67 * eased
        : game.won
          ? 1.04 + eased * 0.86
          : 2.56 + eased * 1.62;
      aim.y += 0.82;
      if (finale)
        aim.addScaledVector(
          V(
            cos(ang) * right.x - sin(ang) * f.x,
            0,
            cos(ang) * right.z - sin(ang) * f.z,
          ),
          2.35,
        );
    } else if (menu || page === "photo") {
      let ang = page === "photo" ? photoAngle : 2.35 + 0.34 * sin(t * 0.25);
      dest
        .addScaledVector(f, cos(ang) * 7.85)
        .addScaledVector(right, sin(ang) * 7.85);
      dest.y += 2.15;
      aim.y += 0.8;
      if (menu) aim.addScaledVector(right, -2.45);
    } else if (cock || hood) {
      dest.addScaledVector(f, hood ? 1.35 : -0.17);
      if(cock)dest.addScaledVector(right,-.365*laneHand());
      dest.y += hood ? 1.24 : 1.235;
      aim.copy(dest).addScaledVector(f, 18);
    } else {
      dest
        .addScaledVector(f, camera === 1 ? -13 : camera === 5 ? -5.41 : -7.3)
        .addScaledVector(
          right,
          camera === 4
            ? 4.7
            : p.steer * 0.42 + cl((p.sideSlip || 0) * 0.095, -1.1, 1.1),
        );
      dest.y += camera === 1 ? 5 : camera === 5 ? 1.86 : 2.85;
      const slipYaw=cl((p.sideSlip||0)/max(8,abs(p.v)),-.8,.8);
      aim.addScaledVector(f,6+cl(abs(p.v)/48)*2.1);
      aim.addScaledVector(right,-slipYaw*2.9-cl((p.yawRate||0)*.58,-.83,.83));
      aim.y += 0.8;
    }
    if(drive&&!localLook&&!intro && lookAround.active){
      const az=p.yaw+lookAround.azimuth;
      dest.copy(base).add(V(-sin(az)*7.2,2.3+lookAround.pitch,-cos(az)*7.2));
      aim.copy(base).add(V(0,.9,0));cock=hood=false;
    }
    g.visible = !cock && !hood;
    const attached=cock||hood||localLook||drive&&camera===6;
    if(drive&&!attached&&!intro&&!lookAround.active){
      const motion=deviceBudget.reduced.matches?0:save.pro.shake;
      dest.addScaledVector(f,-cl((p.ax||0)*.026,-.3,.28)*motion);
      dest.addScaledVector(right,cl((p.ay||0)*.026,-.36,.36)*motion);
      dest.y+=motion*(cl(-(p.ax||0)*.009,-.08,.15)+.32*(p.heave||0));
      aim.y+=cl((p.ax||0)*.008,-.09,.09)*motion;
    }
    if(cock)dest.y+=cl((p.heave||0)*.29,-.045,.039);
    dampRig(p,base,dest,aim,dt,attached,fresh||followRig.attached&&!attached||page==="photo"&&pendingCapture);
    followRig.attached=attached;
    if(!attached && (drive || page==="replay" || finale || page==="photo")) {
      let span = cam.position.distanceTo(base);
      for (let j = 2.55; j < span; j += 0.48) {
        let k = j / span,
          x = mix(base.x, cam.position.x, k),
          z = mix(base.z, cam.position.z, k),
          y = mix(base.y + 1.35, cam.position.y, k);
        let obstacle = y<land(x,z)+.31 || (solids[key(x, z)] || []).some(
          (o) =>
            abs(o.x - x) < o.w + 0.25 &&
            abs(o.z - z) < o.d + 0.25 &&
            y <
              ground(x, z) +
                (o.kind === "Guardrail"
                  ? 1.32
                  : o.kind === "Rock"
                    ? o.w * 2
                    : 12),
        );
        if (obstacle) {
          cam.position.lerpVectors(
            base,
            cam.position,
            max(2.4, j - 0.37) / span,
          );
          cam.position.y = max(base.y + 1.81, cam.position.y);
          break;
        }
      }
    }
    cam.position.y = max(
      cam.position.y,
      land(cam.position.x, cam.position.z) + 0.55,
    );
    if((drive||finale)&&!deviceBudget.reduced.matches){
      const intensity=save.pro.shake*(p.hit||0);
      cam.position.y+=save.pro.shake*(p.jolt||0)*sin(37*t)*.036;
      cam.position.y+=intensity*(.091*sin(t*77)+.046*sin(t*141)+.1)
        +save.pro.shake*sin(t*36)*cl(abs(p.v)/80)*(p.road?.003:.025);
      cam.position.addScaledVector(right,intensity*.128*sin(t*58));
    }
    followRig.rotation.copy(cam.quaternion);
    cam.lookAt(aim);
    if(!followRig.snap&&!lookAround.active){
      followRig.desired.copy(cam.quaternion);
      cam.quaternion.copy(followRig.rotation).slerp(followRig.desired,1-Math.exp(-dt*cl(28*save.follow,17,48)));
    }
    cam.aspect = innerWidth / innerHeight;
    cam.fov = mix(
      cam.fov,
      cam.aspect < 0.89 && !cock
        ? min(88, 60 + (1 - cam.aspect) * 38)
        : menu || finale
          ? 39
          : intro
            ? 44
            : save.pro.fov + abs(p.v) * 0.15 + (p.boost ? 4 : 0),
      fresh ? 1 : -Math.expm1(-dt*6.5),
    );
    if (page === "photo") cam.fov = lens.fov;
    cam.updateProjectionMatrix();
    dome.position.copy(cam.position);
    lights.forEach((l, i) => {
      l.position
        .copy(base)
        .addScaledVector(f, 2.5)
        .addScaledVector(right, i ? -0.68 : 0.68);
      l.position.y += 0.84;
      l.target.position.copy(base).addScaledVector(f, 33);
      l.color.set([0xfff7e5, 0xcfe9ff, 0xffd194][style(model).beams || 0]);
      let failed=p.dents?.some(d=>d.v>1.5 && d.force>.58 && (i===0?d.u<=.18:d.u>=-.18));
      l.intensity=approach(l.intensity,headlights()&&!failed?6.2:0,16,dt);
    });
    placeTraffic(p, dt);
    environmentFrame(game, p, dt, t, wet);
    let goal = game?.path[game.ix];
    gate.visible = !!goal && page !== "photo" && page !== "replay";
    if (goal) {
      let q = points[goal.to];
      gate.position.set(q.x, ground(q.x, q.z), q.z);
      gate.rotation.y = atan2(p.x - q.x, p.z - q.z);
      gate.scale.x = (goal.e.w + 1) / 8;
      neon.color.set(
        game.ix === game.path.length - 1
          ? 0xffca32
          : save.pro.accessible
            ? 0x38afff
            : 0x53ede2,
      );
    }
    tokens.forEach((o, i) => {
      o.visible =
        page !== "photo" && page !== "replay" && !save.tokens[id].includes(i);
      o.rotation.y = t * 2;
    });
    rain.visible =
      save.pro.visualWeather && skyWet + skyState.ice + skyState.dust > 0.04;
    rain.material.size =
      skyState.ice > 0.3 ? 0.16 : skyState.dust > 0.3 ? 0.27 : 0.066;
    rain.material.color.set(skyState.dust > 0.3 ? 0xdcbc85 : 0xe6f7ff);
    rain.material.opacity = cl(
      skyWet + skyState.ice * 0.85 + skyState.dust * 0.32,
    );
    rainGeo.setDrawRange(0,Math.floor([420,1100,1800][save.pro.particles]*(1-budget.load*.078)));
    rain.position.copy(cam.position);
    if(rain.visible){
      weatherMotion.value=(weatherMotion.value+dt*(skyState.ice+skyState.dust>.2?4:24))%60;
      weatherWind.value=(weatherWind.value+dt*(.8+skyState.dust*13+skyState.storm*3))%60;
    }
    for (let o of debris)
      if (o.vel) {
        if((o.life-=dt)<=0){o.vel=null;o.visible=false;continue}
        o.rotation.x+=dt*17;o.rotation.z+=dt*24;
        o.position.addScaledVector(o.vel, dt);
        o.vel.y -= dt * 18;
        if (o.position.y < p.y - 2) o.visible = false;
        else o.visible = true;
      }
    puddles.update(t,p,dt);
    coastalMirror.update(t,p,dt);
    refreshProbe(p,t,g,base,cock,hood);
    fresh=false;
    marks(p, game);
    plumes.update(g,p,dt,t,night);
    setShadowBudget(t,p);
    cull(cam, false);
    if(save.pro.stats&&drive&&budget.monitorTime+dt>=.5){
      let count=0;
      S.traverseVisible(o=>{if(o.isMesh||o.isPoints||o.isSprite)count+=o.isInstancedMesh?o.count:1});
      budget.active=count;
      budget.particles=(rain.visible?rainGeo.drawRange.count:0)+debris.filter(o=>o.visible).length+plumes.count;
    }
    present(
      p,
      menu || page === "replay" || page === "photo" || finale || intro,
    );
    R.shadowMap.autoUpdate=true;
    if (cock) cockpitPass(p, t);
    if (drive && save.mirror && !touchOn() && !save.pro.hideHud) rear(p, f, g, t);
  }
  function dispose() {
    pods.clear();puddles.dispose();coastalMirror.dispose();stopTiles();clearCounters();
    if(A?.others)for(let ch of A.others)ch.a=null;
    smallAudioList.length=0;
    reliefCache=null;
    terrainTiles.forEach((b) => b.base.dispose());
    mQuad.geometry.dispose();
    mMat.dispose();
    mRT.dispose();
    targetRT.dispose();
    screenMat.dispose();
    screenQuad.geometry.dispose();
    let all = new Set();
    for(let asset of geoMaterials)all.add(asset);
    for(let tex of regionTextures)all.add(tex);
    for(let c of residentCells)detachCell(c);
    pendingCells.length=0;packedCells.length=0;
    R.renderLists.dispose();
    all.add(glitter);all.add(flake);
    for (let root of [S, room, cabScene])
      root?.traverse((o) => {
        if (o.geometry) all.add(o.geometry);
        if (o.material) {
          all.add(o.material);
          for (let m of Object.values(o.material)) if (m?.isTexture&&!m.isRenderTargetTexture&&m!==cube.texture&&m!==studioCube?.texture&&m!==probeReader.texture) all.add(m);
        }
        if (o.isInstancedMesh) o.dispose?.();
        o.shadow?.map?.dispose();
      });
    room?.cleanup?.();studioCube?.dispose();
    all.forEach((m) => m.dispose());
    if(probeReader!==cube)probeReader.dispose();if(probeWriter&&probeWriter!==cube)probeWriter.dispose();
    cameraSlotsClear();
    indirect?.dispose();convolution?.dispose();cube.dispose();
    sun.shadow.map?.dispose();
  }
  function cameraSlotsClear(){occupants.clear();trafficList.length=0;probeMats.length=0;probeModels.length=0}
  return { frame, dispose, sparks, cam, S };
}

;

