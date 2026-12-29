// Metres, SI. A single world-locked rut and drainage field is shared with the
// asphalt shader. Taking samples on the wheel tracks keeps the two sides distinct.
function depressionAt(x,z) {
  return .48*sin(x*.68+sin(z*.83)*1.7)+.32*cos(z*.78+x*.24)+.2*sin(x*1.84-z*1.25);
}
function patchAt(x,z) {
  return sin(x*.419+z*.587)*cos(z*.73-x*.375);
}
function pavementRelief(x,z,dirt) {
  const grain=sin(.79*x+1.91*z)+.53*sin(2.9*x-z*3.27)+.24*cos(x*6.71+z*3.12);
  const hole=smoothBand((patchAt(x,z)-.918)*12.2);
  const channel=smoothBand((depressionAt(x,z)-.48)*2.55);
  return dirt?.024*grain-.045*hole-.037*channel:.002*grain-.021*hole-.009*channel;
}
function readTyreSurface(o,x,z,r,inside,speed,dt) {
  const road=!!r.e&&r.d<r.e.w,loose=!road||r.e.kind==="dirt";
  const hardIce=!road&&id===5&&river(x,z)<0;
  const ford=road&&isFord(r.e,x,z);
  const wet=ford?1:(skyState.film??skyState.water)*(inside?.17:1);
  const dirt=loose&&id!==5&&!hardIce;
  const rut=depressionAt(x,z);
  const hollow=smoothBand((patchAt(x,z)-.918)*12.2);
  const pool=wet*smoothBand((rut-.88+.59*wet)*4.6);
  let type=hardIce?"Ice":id===5||skyState.ice>.62?"Snow":dirt?
      (id===3?"Sand":wet>.31?"Mud":"Gravel"):id===8?"Stone":wet>.12?"Wet asphalt":"Asphalt";
  const joints=type==="Stone"?sin(x*25.1)*sin(z*22.7):0;
  const texture=sin(.79*x+1.91*z)+.53*sin(2.9*x-z*3.27)+.24*cos(x*6.71+z*3.12);
  let depth=dirt?.019*texture-.024*hollow:
    .0038*joints+.0014*texture-(r.e?.kind==="track"?.002:.022)*hollow;
  depth=pavementRelief(x,z,loose);
  if(!road)type=id===0&&x>1086?"Sand":wet>.33?"Mud":"Grass";
  if(ford)type="Ford";
  const impact=cl(abs(depth-(o.micro??depth))/max(dt,.001)/2.2);
  o.micro=depth;o.bump=max(impact,(o.bump||0)*Math.exp(-dt*18));
  o.surface=type;o.loose=dirt;o.film=wet;o.pool=pool;
  o.fluid=ford?1:cl(wet*.26+pool*.96+wet*.21*hollow);
  o.rough=cl(abs(texture)*(dirt?.43:.046)+hollow*.64+abs(joints)*.21);
  o.speed=speed;
  return depth;
}
function tyreFriction(p,o,front,s,tread){
  const winter=o.surface==="Ice"||o.surface==="Snow";
  const wet=o.film;
  const roadGrip=o.surface==="Wet asphalt"||o.surface==="Asphalt";
  const base=roadGrip?1.08-.31*wet:gripBase[o.surface]??.78;
  const compound=o.loose?tread[2]:winter?tread[3]:mix(tread[0],tread[1],wet);
  const drain=(p.spec.tyre===2?.51:1)*(1+.006*(100-p.tire));
  const hydro=cl((s-19)/29)*o.fluid*wet*drain;
  o.aqua=cl(hydro*(roadGrip?.51:.18),0,.64);
  const soil=o.loose&&(save.car===4||save.car===5||save.car===7)?1.26:1;
  const skiff=1-.29*cl(skyState.ice)*(winter?0:1);
  const staticLoad=p.spec.mass*gravity*(front?p.spec.bias:1-p.spec.bias)*.5;
  const sensitivity=cl(1-.079*(o.load/staticLoad-1),.83,1.06);
  return base*compound*soil*skiff*sensitivity*(1-o.aqua)*p.spec.grip*
    (.54+.0046*p.tire)*(.75+.0025*p.suspension);
}
// Rack position is the bicycle-model centre angle. Inside wheel turns further.
function rackAngle(centre,x,base) {
  return Math.atan2(base*Math.tan(centre),max(.42,base-x*Math.tan(centre)));
}
function blendRoadState(p,dt,speed) {
  let wet=0,scrub=0,dust=0,shock=0;
  for(const c of p.contact) {
    if(c.load<100) continue;
    wet+=c.fluid*.25;
    scrub=max(scrub,cl(abs(c.angle)*2.65+.71*c.slip-.085));
    dust+=c.loose?.25:0;
    shock=max(shock,c.bump,cl(abs(c.rate)*.46));
  }
  const a=-Math.expm1(-dt*14);
  p.tyreSpray=mix(p.tyreSpray||0,wet,a);
  p.scrub=mix(p.scrub||0,scrub,a);
  p.jolt=max((p.jolt||0)*Math.exp(-dt*15),shock);
  p.grime=cl((p.grime||0)+dt*cl(speed/20)*(dust*(.013+.038*wet)+.00016-.016*skyState.water*(1-dust)));
}

// Oriented segment capsules keep glancing blows tangent to a rail. The axis
// aligned bounds are only used for insertion and early rejection.
function solidRail(a,b,radius,kind="Guardrail"){
  const dx=b.x-a.x,dz=b.z-a.z,inv=1/max(.0001,dx*dx+dz*dz);
  const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5,w=abs(dx)*.5+radius,d=abs(dz)*.5+radius;
  index(solids,{x,z,w,d,kind,rail:true,dx,dz,inv,radius},x-w-5,z-d-5,x+w+5,z+d+5);
}
function railProfile(){
  const g=new T.BufferGeometry(),v=[],faces=[],uv=[];
  const section=[[.18,-.5],[-.38,-.32],[-.43,-.19],[.15,0],[-.43,.19],[-.38,.32],[.18,.5]];
  for(let n=0;n<section.length;n++){
    let [x,y]=section[n];
    v.push(x,y,-.5,x,y,.5);
    uv.push(0,n/6,1,n/6);
    if(n){let i=2*n;faces.push(i-2,i,i-1,i,i+1,i-1)}
  }
  g.setAttribute("position",new T.Float32BufferAttribute(v,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(faces);g.computeVertexNormals();return g;
}

