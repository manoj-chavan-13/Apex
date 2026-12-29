// Local +Z is the nose. Positive body X is driver's left.
function contactBody(p,x,z,energy,damage,kind){
  const c=cos(p.yaw),s=sin(p.yaw);
  const u=cl((x-p.x)*c-(z-p.z)*s,-1.06,1.06);
  const v=cl(((x-p.x)*s+(z-p.z)*c)/vehicleScale(save.car),-2.45,2.45);
  const load=cl(damage/48,0.018,1);
  let index=(v>0?0:2)+(u>0?1:0);
  let closeness=cl(1.25-hypot(abs(u)-.89,abs(v)-1.45)*.8);
  p.corners[index]=cl(p.corners[index]+load*closeness*.74);
  p.coolant=cl(p.coolant-load*(v>1.55?.51:.038));
  p.hydraulic=cl(p.hydraulic-load*(.12+.24*closeness),.37,1);
  p.damper-=cl(damage*.026,0,2.2);
  p.rollRate+=cl(-u*damage*.039,-2.55,2.55);
  const dents=p.dents;
  let panel=dents.find(d=>hypot(d.u-u,d.v-v)<.46);
  if(panel)panel.force=cl(panel.force+load);
  else{
    if(dents.length>=16)dents.sort((a,b)=>b.force-a.force).pop();
    dents.push({u,v,force:load});
  }
  if(v>1 && load>.25)p.crackAt=cl(.5-u*.31,.16,.84);
  if(energy>18000)burst('impact',3300,.26,.22*load,1.82);
  if(kind==='Guardrail'||kind==='Median')burst('impact',1830,.24+load*.7,.35*load,2.23);
}
function vehicleScale(i){return [1,1.07,1.08,1.03,1.1,1.06,1.07,.92,1.11,.86,.89][i]||1}
function coolingModel(p,dt,speed){
  let rain=skyState.water,heat=cl((p.temperature-77)/22);
  let ambient=id===3?39:id===5?-8:24;
  let load=.48+1.01*p.throttle+cl(p.rpm/p.spec.rpm)*.62+(p.boost?.88:0);
  let loss=(.0035+heat*(.016+.00026*speed+.006*rain)*p.coolant)*(p.temperature-ambient);
  p.temperature=cl(p.temperature+dt*(load-loss),ambient,146);
  if(p.temperature>116){
    p.engine=max(0,p.engine-dt*(p.temperature-116)*.092);
    if(p.temperature>=139||p.engine===0){p.engine=0;finish("Overheated · engine seized")}
  }
  if(signalMode){
    if(abs(p.steer)>.39) p.cancelSignal=true;
    if(p.cancelSignal && abs(p.steer)<.06 && speed>3){signalMode=0;p.cancelSignal=false}
  }
}
// Local plastic deformation of the body, glazing, bumper trim, grille and lamps.
// Work is done only when the damage state changes.
function crumpleModel(g,p){
  if(!g.shells){
    g.shells=[];
    for(let child of g.children){
      if(!child.isMesh||child.geometry.type!=='BufferGeometry'||child.material?.map?.isCanvasTexture&&child.geometry.attributes.position.count<120)continue;
      if(child.position.lengthSq()>.0001||child.scale.x!==1||child.rotation.x!==0)continue;
      let geo=child.geometry;
      g.shells.push({geo,rest:geo.attributes.position.array.slice(),glass:child===g.children[1]});
    }
  }
  let dents=p.dents||[];
  for(let {geo,rest,glass} of g.shells){
    const a=geo.attributes.position;
    for(let j=0;j<a.count;j++){
      const x=rest[j*3],y=rest[j*3+1],z=rest[j*3+2];
      let dx=0,dy=0,dz=0;
      for(let d of dents){
        let lateral=abs(d.v)<1.74,du=x-d.u,dv=z-d.v;
        let r2=(lateral?du*du*2.4+dv*dv:du*du*1.22+dv*dv*.82)+(y-.68)**2;
        let k=d.force*cl(1-r2/(.72+1.27*d.force))**2;
        if(k<=0)continue;
        let fold=.52+.21*cos(z*15.3+x*4.7)+.19*sin(x*26.4+y*19);
        dx-=Math.sign(d.u)*k*(lateral?.38:.09)*(.73+.4*fold);
        dz-=Math.sign(d.v)*k*(lateral?.09:.59)*(.66+.52*fold);
        dy+=k*(fold-.37)*(.13+.26*cl(y))* (glass?-.7:1);
      }
      if(!dents.length&&p.crush){
        dx-=Math.sign(x)*.0014*(p.crush[x>0?2:3]||0)*cl((abs(x)-.59)*2.4);
        dz-=Math.sign(z)*.0036*(p.crush[z>0?0:1]||0)*cl(abs(z)-1.21);
      }
      a.setXYZ(j,x+cl(dx,-.43,.43),y+cl(dy,-.25,.28),z+cl(dz,-.64,.64));
    }
    // Restitch the hood and door normals over the full shared skin.
    const cut=geo.index;
    if(geo.fullSkin)geo.setIndex(geo.fullSkin);
    a.needsUpdate=true;geo.computeVertexNormals();
    if(geo.fullSkin)geo.setIndex(cut);
    geo.computeBoundingSphere();
  }
}
function coachDetails({g,index,H,trim,alloy,paint,line,oval,mesh,brakes,rubber,led,nose,deck}){
  let family=index===10,classic=index===1,exotic=[3,6,8].includes(index);
  // Sheet-metal shut lines, flush door pulls and beltline surfacing
  for(let k of [-1,1]){
    let trimLine=family||classic?alloy:trim;
    line([[.835*k,1.005,-1.62],[.899*k,.965,-.68],[.896*k,.934,.33],[.85*k,.931,.88]],.011,trimLine);
    for(let z of (family||[2,4,5,7,9].includes(index)?[-.77,.225]:[-.43])){
      oval(k*.991,.82,z,.019,.038,.153,trim);
      oval(k*1.005,.838,z,.022,.022,.137,alloy);
    }
    if(classic||family||index===4||index===5){
      line([[k*.004,.893,2.389],[k*.38,.894,2.39],[k*.81,.85,2.349]],.028,alloy,nose);
      for(let j=0;j<6;j++)
        line([[k*.015,.409+j*.051,2.406],[k*.312,.415+j*.051,2.41],[k*.544,.441+j*.051,2.393]],.013,j%2?alloy:trim,nose);
      if(classic)for(let j=0;j<2;j++){
        let x=k*(.58+j*.195);
        mesh(new T.TorusGeometry(.089,.013,8,28),alloy,x,.748,2.412,nose);
        oval(x,.748,2.405,.085,.085,.022,led,nose);
      }
    }
    if(family || index===4||index===5){
      line([[k*.62,H-.05,-1.61],[k*.62,H+.048,-1.44],[k*.62,H+.074,-.68],[k*.61,H+.056,-.19],[k*.6,H-.042,.06]],.034,alloy);
      line([[k*.812,.943,-.55],[k*.769,H-.05,-.58]],.041,trim);
      line([[k*1.008,.354,-.91],[k*.994,.302,.12],[k*.998,.35,.93]],.069,rubber);
      line([[k*.835,.927,-2.337],[k*.78,1.11,-2.018],[k*.69,H-.2,-1.899]],.033,brakes,deck);
    }
    if(exotic){
      for(let j=0;j<5;j++)
        line([[k*.862,.989,-1.23-j*.092],[k*.986,.907,-1.27-j*.092],[k*1.029,.861,-1.309-j*.092]],.014,trim);
      line([[k*.14,.933,.82],[k*.288,.874,1.42],[k*.41,.715,2.117]],.008,trim,nose);
    }
    const a=new T.MeshBasicMaterial({color:0xff8d10});
    let blink=oval(k*.857,.787,2.332,.085,.032,.043,a);blink.name='blink'+k;
    let marker=oval(k*1.106,1.113,.591,.069,.007,.025,a);marker.name='blink'+k;
  }
  if(id===10){
    let mat=registration(index);
    mesh(new T.BoxGeometry(.525,.127,.024),mat,0,index===0||index===3?.234:.485,index===0||index===3?2.548:2.438,nose);
  }
  let broken=[];
  for(let k of [-1,1]){
    let group=new T.Group();g.add(group);broken.push(group);
    const chip=new T.MeshBasicMaterial({color:0xe9f8fe,transparent:true,opacity:.67});
    for(let j=0;j<8;j++){
      let d=j*.786,l=.09+.045*sin(3*j),x=.752*k;
      line([[x,1.098,-.14], [x-.01*k,1.11+.047*sin(d),-.146+.049*cos(d)],
        [x-.018*k,1.098+l*sin(d),-.14+l*cos(d)]],.0024,chip,group);
    }
    group.visible=false;
  }
  g.breakGlass=p=>{broken[0].visible=p.crush?.[3]>24;broken[1].visible=p.crush?.[2]>24};
}
function registration(index,commercial=false){
  let t=tex(c=>{
    c.fillStyle=commercial?'#ffcc41':'#f2f3ef';c.fillRect(0,0,512,512);
    c.fillStyle='#184184';c.fillRect(0,0,43,512);
    c.save();c.scale(1,4);c.fillStyle='white';c.font='bold 17px Arial';c.fillText('IND',5,88);
    c.fillStyle='#121820';c.font='bold 56px Arial';c.fillText('MH '+(index%2?'12':'02')+' GT '+(1643+index*193),55,85,447);c.restore()
  },1,1);return new T.MeshStandardMaterial({map:t,roughness:.32});
}
function localTraffic(kind,mesh,box,cyl,solidPaint,glazing,metal,light,red,consolidate){
  let root=new T.Group(),rubber=new T.MeshStandardMaterial({color:0x141619,roughness:.84});
  let paint=new T.MeshStandardMaterial({color:kind===3?0xe9ad22:0x902526,roughness:.31,metalness:.28});
  const block=(m,x,y,z,w,h,d,geo=box)=>{
    let o=mesh(geo,m,x,y,z,root);o.scale.set(w,h,d);o.castShadow=true;return o;
  };
  const oval=new T.SphereGeometry(.5,16,10);
  function wheel(x,z){
    let tire=mesh(new T.TorusGeometry(.226,.075,9,21),rubber,x,.31,z,root);
    tire.rotation.y=PI/2;
    block(metal,x,.31,z,.374,.118,.374,cyl).rotation.z=PI/2;
  }
  if(kind===3){
    // Three-wheeled passenger auto, curved cowling, open sides and vinyl hood.
    for(let k of [-1,1]){
      wheel(k*.576,-.765);
      block(rubber,k*.627,1.26,-.84,.047,.94,.082);
      block(metal,k*.53,1.245,.71,.055,.94,.055).rotation.x=-.18;
      block(red,k*.53,.682,-1.279,.112,.191,.048);
      block(metal,k*.601,.84,.08,.032,.043,1.33);
    }
    wheel(0,.974);
    block(rubber,0,.517,-.24,1.28,.35,2.054);
    block(rubber,0,.828,-.958,1.308,.733,.59);
    block(paint,0,1.112,-.995,1.326,.24,.589);
    block(rubber,0,.818,-.551,1.13,.155,.49);
    block(rubber,0,.841,.295,.631,.25,.39);
    block(rubber,0,.78,.884,1.172,.815,.824,oval);
    block(paint,0,1.022,.87,1.193,.437,.823,oval);
    block(glazing,0,1.364,.816,1.049,.576,.1).rotation.x=-.21;
    block(rubber,0,1.683,-.221,1.521,.39,2.462,oval);
    block(paint,0,1.563,-.185,1.322,.123,2.011);
    block(rubber,0,1.43,-1.131,1.25,.556,.12);
    block(glazing,0,1.383,-1.202,.866,.32,.031);
    block(light,0,.814,1.288,.247,.214,.1,oval);
    block(registration(6,true),0,.765,-1.287,.474,.11,.033);
  }else{
    wheel(0,-.738);wheel(0,.737);
    block(metal,0,.385,0,.269,.197,1.43);
    block(rubber,0,.719,-.299,.395,.17,.885,oval);
    block(paint,0,.761,.153,.475,.427,.68,oval);
    block(paint,0,.854,.675,.41,.426,.24,oval);
    block(light,0,.895,.788,.256,.176,.076,oval);
    block(red,0,.673,-.808,.241,.083,.133);
    for(let k of [-1,1]){
      block(metal,k*.092,.626,.64,.048,.741,.048,cyl).rotation.x=-.27;
      block(rubber,k*.189,.65,-.121,.159,.544,.197,oval).rotation.x=.33;
      block(rubber,k*.244,1.101,.189,.139,.623,.162,oval).rotation.x=-.83;
    }
    block(rubber,0,1.123,-.071,.504,.737,.38,oval).rotation.x=.26;
    block(solidPaint,0,1.605,.059,.365,.407,.385,oval);
    block(glazing,0,1.627,.189,.37,.155,.234,oval);
  }
  consolidate(root);return root;
}

// Energy remaining after the impulse is bled into a short, obstructable skid.
// Only the presentation pose moves after classification. Race clocks and rewards are sealed.
function aftermath(p,g,t){
  if(!g?.wreckMomentum||p.rollover)return p;
  const v=g.wreckMomentum, speed=hypot(v.x,v.z);
  if(speed<.4)return p;
  const duration=cl(speed/18,.22,1.45), f=cl((t-g.outTime)/duration);
  if(!v.stop){
    const span=min(18,speed*duration*.47),dx=v.x/speed,dz=v.z/speed;
    v.stop=span;
    for(let d=.22;d<span;d+=.22){
      const x=p.x+d*dx,z=p.z+d*dz;
      if((solids[key(x,z)]||[]).some(o=>{
        const nearX=max(0,abs(o.x-x)-o.w),nearZ=max(0,abs(o.z-z)-o.d);
        return nearX*nearX+nearZ*nearZ<1.18;
      })||traffic.some(o=>hypot(o.x-x,o.z-z)<2.65)){
        v.stop=max(.01,d-.33);break;
      }
    }
  }
  let d=(2*f-f*f)*v.stop,x=p.x+v.x*d/speed,z=p.z+v.z*d/speed;
  return {...p,x,z,y:groundContact(x,z),wheelArc:(p.wheelArc||0)+d/Math.max(.3,p.spec?.radius||.34),
    pitch:p.pitch+.078*sin(12*f)*(1-f),yaw:p.yaw+cl(p.yawRate*.26,-.72,.72)*f,hit:(1-f)*p.hit};
}
function speedTable(e,s){
  if(!e.table)return 0;
  return .078*smoothBand(1-abs(s-e.table)/1.43);
}

;

// Detached parts share their source meshes. The original child stays in its
// slot so garage animation and replay can restore the same hinge hierarchy.
function looseMirrors(scene) {
  let previous=null,owner=null;
  const airborne=[];
  function clear() {
    for(const part of airborne)scene.remove(part.object);
    airborne.length=0;previous=null;owner=null;
  }
  function update(g,p,dt,inRoom) {
    if(owner!==g||previous!==game){clear();owner=g;previous=game}
    for(const mirror of g.mirrorPods||[]){
      let k=mirror.side;
      const strike=p.dents?.find(d=>k*d.u>.7&&abs(d.v-.51)<.79&&d.force>.44);
      const off=!inRoom&&Boolean(strike);
      if(off&&mirror.visible&&(p.hit||0)>.16&&!mirror.lost&&
          (page==="drive"||page==="end")){
        g.updateMatrixWorld(true);
        const object=mirror.clone(),world=V();
        mirror.getWorldPosition(world);
        object.position.copy(world);mirror.getWorldQuaternion(object.quaternion);
        const speed=cl(strike.force)*2.8;
        const velocity=V((p.vx||0)*.63+cos(p.yaw)*k*speed,1.1+speed*.32,
                         (p.vz||0)*.63-sin(p.yaw)*k*speed);
        scene.add(object);
        airborne.push({object,velocity,side:k,time:4.7});
        mirror.lost=true;
      }
      if(!strike)mirror.lost=false;
      mirror.visible=!off;
    }
    for(let i=airborne.length-1;i>=0;i--){
      const a=airborne[i],v=a.velocity,o=a.object;
      if(inRoom||page==="replay"||!p.dents?.length||(a.time-=dt)<0){
        scene.remove(o);airborne.splice(i,1);continue;
      }
      const pos=o.position;
      v.y-=9.81*dt;
      pos.addScaledVector(v,dt);
      const h=groundContact(pos.x,pos.z)+.185;
      if(pos.y<h){
        pos.y=h;v.y=abs(v.y)>.73?-v.y*.27:0;
        v.x*=.79;v.z*=.79;
      }
      if(v.lengthSq()>.24){o.rotateX(dt*8.1);o.rotateZ(dt*6.28*a.side)}
    }
  }
  return {clear,update};
}

