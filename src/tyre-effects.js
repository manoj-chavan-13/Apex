// GPU sprites, one draw for all four tyres. Particle type and colour are
// set at birth, so a plume does not change colour when crossing the road edge.
function makeTyreEffects(scene,lamps) {
  const cap=mobileGPU?220:440;
  const pos=new Float32Array(cap*3),vel=new Float32Array(cap*3);
  const tint=new Float32Array(cap*3),data=new Float32Array(cap*4);
  const life=new Float32Array(cap),span=new Float32Array(cap),floor=new Float32Array(cap);
  const credit=new Float32Array(6),origin=V();
  const geo=new T.BufferGeometry();
  for(const [name,arr,n] of [["position",pos,3],["tone",tint,3],["params",data,4]])
    geo.setAttribute(name,new T.BufferAttribute(arr,n).setUsage(T.DynamicDrawUsage));
  const lightA={value:V()},lightB={value:V()},aim={value:V()},level={value:0},scale={value:1},ambient={value:1};
  const shader=new T.ShaderMaterial({
    uniforms:{lightA,lightB,aim,level,scale,ambient},
    vertexShader:`attribute vec3 tone;
      attribute vec4 params;
      uniform float scale,level,ambient;
      uniform vec3 lightA,lightB,aim;
      varying vec4 plume;
      varying vec2 shape;
      float beam(vec3 v){
        float len=length(v);
        return smoothstep(.927,.992,dot(v,aim)/max(len,.001))*(1.-smoothstep(5.,36.,len));
      }
      void main(){
        if(params.x<.0001){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        vec4 v=modelViewMatrix*vec4(position,1.);
        float lit=level*(beam(position-lightA)+beam(position-lightB));
        float fade=smoothstep(.9,2.2,-v.z)*(1.-smoothstep(49.,94.,-v.z));
        plume=vec4(tone*(ambient+.65*lit)+lit*vec3(.22,.206,.172),params.x*fade);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(params.y*scale*projectionMatrix[1][1]/max(.5,-v.z),1.,118.);
        shape=params.zw;
      }`,
    fragmentShader:`varying vec4 plume;varying vec2 shape;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float a=shape.y,c=cos(a),s=sin(a);
        q=mat2(c,s,-s,c)*q;
        float r=length(q);
        float alpha;
        if(shape.x>5.5){alpha=1.-smoothstep(.56,.8,abs(q.x)+abs(q.y)*1.15);}
        else if(shape.x>4.5){
          alpha=1.-smoothstep(.68,.88,abs(q.y)*2.+q.x*q.x);
        }else if(shape.x>2.5){
          alpha=1.-smoothstep(.31,.86,length(q*vec2(1.72,1.)));
        }else{
          float textureNoise=sin(q.y*10.+a)*sin(q.x*13.-a)+.47*sin(q.x*19.-q.y*9.);
          alpha=pow(max(0.,1.-r*r),2.)*(.8+.14*textureNoise);
        }
        if(alpha<.007)discard;
        gl_FragColor=vec4(plume.rgb,plume.a*alpha);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
    transparent:true,depthWrite:false
  });
  const points=new T.Points(geo,shader);points.frustumCulled=false;points.visible=false;
  points.renderOrder=6;scene.add(points);
  let write=0,count=0,lastGame=null,random=147;
  const randFX=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
  const colors=[[.51,.548,.604],[.44,.291,.165],[.091,.095,.105],[.59,.692,.766],[.125,.069,.032],[.254,.243,.043],[.203,.174,.141]];
  function emit(type,x,y,z,vx,vy,vz,ground,amount){
    let i=write;write=(write+1)%cap;
    const j=i*3,k=i*4;
    pos[j]=x;pos[j+1]=y;pos[j+2]=z;
    vel[j]=vx;vel[j+1]=vy;vel[j+2]=vz;
    const variation=.79+.36*randFX();
    for(let a=0;a<3;a++)tint[j+a]=colors[type][a]*variation;
    floor[i]=ground;
    life[i]=span[i]=(.68+.54*randFX())*([1.5,1.95,2.5,.47,.41,1.66,.68][type]);
    data[k]=.1;data[k+1]=amount;data[k+2]=type;data[k+3]=randFX()*6.28;
  }
  function reset(g){
    lastGame=g;write=count=0;credit.fill(0);life.fill(0);data.fill(0);points.visible=false;
  }
  function update(vehicle,p,dt,t,night) {
    if(lastGame!==game)reset(game);
    if(page!=="drive"&&page!=="end"){points.visible=false;return}
    const rate=[.34,.75,1][save.pro.particles]*(1-budget.load*.091);
    const f=sin(p.yaw),h=cos(p.yaw),speed=abs(p.v),wet=skyState.water;
    const windX=(1+skyState.dust*6+skyState.storm*2)*(1+.44*sin(t*.53));
    const driving=page==="drive"&&game?.t>=0;
    if(driving&&p.contact&&p.air<.036&&!p.rollover){
      vehicle.updateMatrixWorld(true);
      for(const wheel of vehicle.wheels){
        const sign=Math.sign(wheel.steering.position.x),front=wheel.z>0;
        const i=(front?0:2)+(sign>0?1:0);
        const o=p.contact[i];
        if(!o||o.load<90)continue;
        const scrub=cl((abs(o.angle)-.084)*3.1+o.slip*.83+(p.hand&&!front?.55:0));
        const rotation=abs(o.omega)*(p.spec?.radius||.34);
        const travel=cl((max(speed,rotation)-1)/18);
        const spray=(o.fluid||0)*travel;
        const airborne=o.loose?travel*(1-o.film*.71):0;
        const slip=scrub*cl((max(speed,rotation)-.4)/6)*(1-o.film*.8);
        credit[i]=min(5,credit[i]+dt*rate*(spray*68+airborne*43+slip*57));
        if(credit[i]<1)continue;
        origin.setFromMatrixPosition(wheel.steering.matrixWorld);
        const surface=(o.groundY??p.y)+.104+(p.road?(.003*(near(origin.x,origin.z).e?.ordinal||0)):0);
        while(credit[i]>=1){
          credit[i]--;
          const kind=o.surface==="Ford"?3:o.surface==="Gravel"&&randFX()<.24?6:randFX()*(spray+airborne+slip)<spray?
            (o.loose?4:3):o.loose?(o.film>.38?4:1):0;
          const side=sign*(.38+randFX()*(kind>2?3.1:1.21));
          const drift=cl(speed/28),kick=cl(rotation/30);
          const back=-(.3+randFX())*(1+kick*5)*Math.sign(p.v||1);
          const vside=side+(p.sideSlip||0)*.13;
          const a=(randFX()-.5)*.21,offset=(randFX()-.5)*min(1.4,dt*speed);
          emit(kind,origin.x+h*a+f*offset,surface+.026,origin.z-f*a+h*offset,
              h*vside+f*back+(p.vx||0)*.12,
              kind>2?1+randFX()*(1+drift*3.36):.51+randFX()*.94,
              -f*vside+h*back+(p.vz||0)*.12,surface,
              kind>2?.038+.066*randFX():.22+.18*randFX());
        }
      }
      if(!p.inBore&&speed>7&&oasisLeaves()&&p.contact.some(o=>o.loose)){
        credit[5]+=dt*rate*7;
        if(credit[5]>1){
          credit[5]--;emit(5,p.x-f*1.8,p.y+.21,p.z-h*1.8,windX,1.9+randFX()*2,.5-randFX(),p.y,.12);
        }
      }
    }
    if(driving&&((p.engine<34||p.temperature>118)||(speed<3&&p.throttle>.5))){
      const fail=p.engine<34||p.temperature>118;
      credit[4]+=dt*rate*(fail?24:11);
      if(credit[4]>1){
        credit[4]--;const r=fail?1.58:-2.46;
        emit(fail?2:0,p.x+f*r,p.y+(fail?.98:.39),p.z+h*r,-f*1.25,fail?1.95:.44,-h*1.25,p.y,fail?.53:.21);
      }
    }
    const lastCount=count;count=0;
    for(let i=0;i<cap;i++){
      if(life[i]<=0)continue;
      const j=i*3,k=i*4,type=data[k+2],drop=type===3||type===4||type===6;
      const age=cl(1-(life[i]-=dt)/span[i]);
      const air=drop?.58:type===5?1.57:2.33;
      vel[j]+=(windX-vel[j])*dt*air;vel[j+2]+=(.28-vel[j+2])*dt*air;
      vel[j+1]+=dt*(drop?-12.6:type===5?-4.1:type===2?.52:-.14);
      for(let a=0;a<3;a++)pos[j+a]+=dt*vel[j+a];
      if(life[i]<=0||pos[j+1]<floor[i]){life[i]=data[k]=0;continue}
      data[k]=(1-age)*(drop?.69:type===5?.93:(type===2?.51:.32)*min(1,age*9));
      if(type<3)data[k+1]+=dt*(type===2?1.28:1.74);
      data[k+3]+=dt*(type===5?7.32:.7);count++;
    }
    if(!count&&!lastCount){points.visible=false;return}
    points.visible=count>0;
    lightA.value.copy(lamps[0].position);lightB.value.copy(lamps[1].position);
    aim.value.copy(lamps[0].target.position).sub(lightA.value).normalize();
    level.value=(lamps[0].intensity+lamps[1].intensity)/12.4;
    ambient.value=.9-.68*night+skyState.flash*.5;
    scale.value=R.domElement.height*.5;
    for(let key of ["position","tone","params"])geo.attributes[key].needsUpdate=true;
  }
  function oasisLeaves(){return id===2||id===4||id===6||id===10}
  return {update,reset,get count(){return count}};
}

