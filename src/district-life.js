// District lots are aligned with the tangent of the edge owning the frontage.
// All dimensions are metres. A spatial index keeps the tree pass out of buildings.
function* dressWorld(ctx) {
  const {S,put,box,cyl,cone,steel,white,wood,oxide,slate,concrete,panes,ochre,leaf,lamp,chalk,
    skyGlass,mesh,cord,fronds,precinct,reserve,windowMats,flowTime,street,facades,lots,reserved,kit,rock}=ctx;
  const {local,placard}=kit,city=id===0,village=id===10,forest=id===4;
  const bins=new Map(),walks=[],motions=[],plane=new T.PlaneGeometry(),hip=new T.ConeGeometry(.707107,1,4);
  hip.rotateY(PI/4);
  function occupied(x,z,r){
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      const items=bins.get(key(x+64*u,z+64*v));
      if(items)for(const q of items)if((x-q.x)**2+(z-q.z)**2<(q.r+r)**2)return true;
    }
    return false;
  }
  function claim(q,r) {
    if(river(q.x,q.z)<r+13||reserved(q.x,q.z)||occupied(q.x,q.z,r))return false;
    let b=key(q.x,q.z);
    if(!bins.has(b))bins.set(b,[]);
    q.r=r;bins.get(b).push(q);lots.push(q);return true;
  }
  function panel(b,title,h,z,w=6,fill='#124747',size=1.03){
    b(placard(title,fill,'#fff5de',w,size),0,h,z,w,size,1,plane);
  }
  function palm(x,z,h){
    const y=land(x,z);
    put(wood,x,y+h*.48,z,.32,h*1.05,.32,cyl);
    fronds(x,y+h,z,h);solid(x,z,.19,.19,"Palm");
  }
  // Woven wire is cut out in both the colour and depth passes.
  const net=new T.MeshStandardMaterial({map:tex(c=>{
    c.clearRect(0,0,512,512);c.strokeStyle="#52695b";c.lineWidth=3;
    for(let j=-512;j<1025;j+=42)for(let s of [-1,1]){
      c.beginPath();c.moveTo(j,0);c.lineTo(j+512*s,512);c.stroke();
    }
  },4,1),alphaTest:.33,side:T.DoubleSide,roughness:.69});
  const tile=new T.MeshStandardMaterial({map:tex(c=>{
    c.fillStyle='#75382a';c.fillRect(0,0,512,512);
    for(let y=0;y<512;y+=32)for(let x=0;x<512;x+=16){
      const ramp=c.createLinearGradient(x,y,x+16,y);
      ramp.addColorStop(0,'#713c32');ramp.addColorStop(.47,rand()>.5?'#b16850':'#c27756');ramp.addColorStop(1,'#512b22');
      c.fillStyle=ramp;c.fillRect(x,y,16,30);
    }
  },2,1),roughness:.86});
  tile.bumpMap=tile.map;tile.bumpScale=.021;
  const shopTitles=city?['MARINA   HOTEL','BAKEHOUSE','ATELIER  36','SEABIRD   CAFÉ','THE  ARCADE','MARKET  HALL','NORTHBANK','PIER   08']:
    village?['सोनवाडी  •  चहा','ग्रामपंचायत','किराणा भंडार','शेतकरी सेवा','दूध डेअरी','महाराष्ट्र  बँक','सह्याद्री खानावळ','फल बाजार']:
    ['RANGER  STATION','THE CEDAR INN','MOUNTAIN RESCUE','TRAIL SUPPLY'];
  function frontage(e,s,k,d){
    const q=sample(e,s,k*d);
    q.ang+=k*PI/2;q.y=land(q.x,q.z);
    return q;
  }
  function raised(q,w,d,label) {
    const f=sin(q.ang),c=cos(q.ang);
    const point=(x,z)=>({x:q.x+c*x+f*z,z:q.z-f*x+c*z});
    const p=[point(-w,-d),point(w,-d),point(w,d),point(-w,d)];
    for(let i=0;i<4;i++)solidRail(p[i],p[(i+1)%4],.13,label);
    return local(q);
  }
  function tower(q,n,outer){
    const w=outer?28:20+rand()*5,d=outer?25:16+rand()*2,b=raised(q,w/2,d/2,"Building");
    const height=(q.x>700||q.z< -750?24:q.x< -1100?6:13);
    const floors=3+Math.floor(rand()**1.4*height),h=floors*3.35+4;
    const m=facades[n%5],edge=n%2?chalk:steel;
    b(concrete,0,.5,0,w,6,d);
    b(panes,0,2.08,d*.5,w*.95,3.7,.21);
    b(edge,0,4.07,0,w+.42,.65,d+.4);
    b(m,0,4.35+floors*1.675,0,w,floors*3.35,d);
    for(let j=0;j<floors;j++){
      const y=4.35+j*3.35;

      if(!outer&&n%3&&j%2===0){
        b(edge,0,y,d*.5+.46,w+.1,.24,1.17);
        b(skyGlass,0,y+.62,d*.5+1.02,w,.93,.065);
      }
    }
    for(let k of [-1,1]){
      b(edge,k*(w*.5-.64),h*.5,0,1.32,h+1.6,d+.5);
      if(!outer)b(edge,k*w*.25,2,d/2+.25,.42,4,.46);
    }
    b(edge,0,h+.49,0,w+.4,.5,d+.54);
    b(steel,0,h+2.1,-2,w*.47,3.1,d*.5);
    if(n%4===0)b(lamp,0,h+3.9,-2,.34,.46,.34,cyl);
    if(!outer){
      b(slate,0,3.56,d/2+1.2,w*.79,.24,2.42);
      b(steel,0,2,d/2+.18,4,4,.29);
      for(let k of [-1,1])b(panes,k*.93,1.65,d/2+.363,1.76,3.12,.08);
      panel(b,shopTitles[n%8],3.1,d/2+2.43,7.7,n%3===0?'#963e2b':'#193e49',.89);
      if(n%3===1){
        b(wood,5,.47,d/2+3,3,.13,.58);b(wood,5,.86,d/2+2.73,3,.69,.1);
        for(let u of [3.8,6.2])b(steel,u,.22,d/2+3,.13,.48,.48);
      }
    }
  }
  function cottage(q,n,market){
    const b=raised(q,5.75,4.6,market?'Shop':'House'),levels=market||forest?1:1+(n%3?1:0),h=levels*3.18;
    const wall=forest?wood:[white,chalk,concrete,white][n%4];
    b(concrete,0,-1.65,0,11.8,3.82,9.74);
    for(let j=0;j<levels;j++){
      const y=j*3.18;
      b(wall,0,y+1.94,0,11.6,3.19,9.4);
      for(let k of [-1,1]){
        b(wood,3.44*k,y+1.99,4.74,2.85,1.88,.15);
        b(panes,3.44*k,y+2,4.84,2.59,1.61,.083);
        b(white,3.44*k,y+2,4.9,.082,1.65,.09);
        b(panes,5.82*k,y+2,0,.14,1.59,3.21);
        b(wall,k*4.58,y+1.92,6,.31,3.24,.31);
      }
      b(wood,0,y+1.69,4.76,1.57,2.76,.17);
      b(white,0,y+.38,5.49,10,.2,1.99);
      if(j)b(steel,0,y+1.02,6.44,9.7,.96,.12);
    }
    b(white,0,h+.38,.72,12.2,.31,11.8);
    b(forest?slate:n%5?tile:steel,0,h+1.97,.59,12.94,3.06,12.6,hip);
    b(concrete,0,.14,6.72,3.64,.27,.93);
    if(market){
      b(n%2?oxide:ochre,0,2.85,6.1,9,.12,2.81,box,0,.23);
      panel(b,shopTitles[n%shopTitles.length],3.36,6.75,8.3,n%2?'#99391a':'#145552');
      b(wood,-2,.7,7.39,4,1.38,.98);
      for(let j=0;j<7;j++)b(j%2?ochre:leaf,j*.52-3.5,1.46,7.41,.41,.38,.52,rock,j);
    }else if(village){
      for(let k of [-1,1]){
        b(chalk,4.35*k,.39,7.95,4.67,.81,.36);
        b(leaf,4.35*k,1.02,8.01,4.87,.71,.81,rock);
      }
      if(n%2)palm(q.x+cos(q.ang)*4+sin(q.ang)*6,q.z-sin(q.ang)*4+cos(q.ang)*6,7);
    }
  }
  // Waterfront landmarks. The wheel faces the long axis of Festival Causeway.
  if(forest)ravineFalls(ctx);
  if(city){
    const cx=-268,cz=-1140,cy=land(cx,cz);
    reserve(cx,cz,61);
    const rotor=new T.Group();rotor.position.set(cx,cy+52,cz);S.add(rotor);
    for(let k of [-1,1]){
      mesh(new T.TorusGeometry(46,.52,6,104),white,0,0,2.2*k,rotor);
      for(let m of [-1,1])cord(steel,[V(cx+m*18,cy-1,cz+9*k),V(cx,cy+52,cz+4*k)],1.07);
    }
    const pods=[];
    for(let i=0;i<24;i++){
      const a=i*PI/12,x=sin(a)*46,y=cos(a)*46;
      const bar=mesh(cyl,white,x*.5,y*.5,0,rotor);bar.scale.set(.29,46,.29);bar.rotation.z=-a;
      const cab=mesh(cyl,i%2?oxide:skyGlass,x,y,0,rotor);cab.scale.set(4.34,3.26,4.34);pods.push(cab);
    }
    put(concrete,cx,cy,cz,56,2,28);solid(cx,cz,27,13,'Observation wheel');
    motions.push(t=>{rotor.rotation.z=t*.031;for(const o of pods)o.rotation.z=-rotor.rotation.z});
    for(let j=0;j<6;j++){
      let x=-1720+j*404,z=-2070-140*sin(j),y=land(x,z),mast=new T.Group();
      mast.position.set(x,y+107,z);S.add(mast);
      put(white,x,y+52,z,5,111,5,cyl);solid(x,z,2,2,"Wind turbine");
      for(let k=0;k<3;k++){
        const a=k*2*PI/3,blade=mesh(cone,white,22*sin(a),22*cos(a),3,mast);
        blade.scale.set(3.54,45,1.79);blade.rotation.z=-a;
      }
      motions.push(t=>mast.rotation.z=t*(.54+j*.031));
    }
  }
  if(village){
    const court=new T.MeshStandardMaterial({color:0x477860,roughness:.91});
    const x=920,z=1455,y=land(x,z);
    reserve(x,z,53);
    const b=local({x,y,z,ang:0});
    b(concrete,0,-2,0,77,4.2,55);
    b(court,-19,.13,0,31,.088,46);
    for(let k of [-1,1]){
      b(white,-19+k*8.5,.192,0,.126,.02,31);
      b(white,-19,.192,15.5*k,17,.02,.12);
      b(white,-19,.192,8*k,17,.02,.12);
      b(net,-19,2.19,k*22,30,4.31,1,plane);
    }
    b(net,-19,.87,0,19,1.55,1,plane);
    b(white,-19,.188,0,.09,.02,16);
    b(white,16,.23,4,28,.21,31);
    b(new T.MeshPhysicalMaterial({color:0x32b2cc,roughness:.106,clearcoat:.9}),16,.344,4,26,.101,29);
    b(chalk,16,2.08,-19,35,4.22,11);b(panes,16,2.28,-13.49,32,3.73,.21);
    b(tile,16,6,-19,39,3.8,16,hip);b(placard('SPORTS CLUB'),16,4.37,-11,11,1.42,1,plane);
    solid(x,z,38,27,'Club wall');
    for(let u of [-35,0,35])palm(x+u,z+27,8.1);
    precinct(210,1740,21,(b,h)=>{
      b(chalk,0,.7,0,21,1.5,19);
      b(white,0,4,0,13,5,13);
      for(let j=0;j<6;j++)b(j%2?ochre:oxide,0,7.4+j*1.84,0,13-j*2,2.15,13-j*2,hip);
      b(ochre,0,18,0,1.3,4,1.3,cone);h(0,0,7,7);
    });
    const cane=new T.MeshStandardMaterial({map:tex(c=>{
      c.clearRect(0,0,512,512);
      for(let n=0;n<65;n++){
        const u=rand()*512,t=54+rand()*128;c.strokeStyle=n%2?'#899335':'#3b632a';
        c.beginPath();c.lineWidth=4;c.moveTo(u,512);c.lineTo(u,t);c.stroke();
        for(let k=0;k<6;k++){
          const y=t+k*38,tip=u+(k%2?1:-1)*(26+rand()*87);
          c.fillStyle=['#718232','#9ba951','#5d772d'][k%3];
          c.beginPath();c.moveTo(u,y);c.quadraticCurveTo(tip,y-100,tip,y-27);
          c.quadraticCurveTo(tip,y-77,u,y+18);c.fill();
        }
      }
    },1,1),alphaTest:.36,side:T.DoubleSide,roughness:.91});
    for(let a of [8,14,23,24,25,26]){
      let e=edges[a];
      for(let s=57;s<e.length-51;s+=92){
        const k=sin(s)>.0?1:-1,q=sample(e,s,k*(e.w+43));
        if(near(q.x,q.z).d<32||!claim(q,25))continue;
        for(let j=-7;j<=7;j++)for(let r=-4;r<=4;r++){
          let x=q.x+3.35*j,z=q.z+5.12*r,h=land(x,z);
          if(near(x,z).d<11||river(x,z)<8)continue;
          put(cane,x,h+.91,z,5.46,2.46,1,plane,PI/2+.06*sin(r));
        }
      }
    }
    for(let n of [2,5,12,17]){
      const q=points[n];
      precinct(q.x+45,q.z+45,7,(b,h)=>{
        for(let k of [-3,3])for(let l of [-3,3]){b(concrete,k,6,l,.64,13,.64);h(k,l,.33,.33)}
        b(concrete,0,14,0,11,4,11,cyl);b(skyGlass,0,16,0,11,.56,11,cyl);
      });
    }
  }
  for(let [j,e] of edges.entries()){
    yield .506+.152*j/edges.length;
    const market=village&&[0,1,2,26,27].includes(j),estate=village&&[5,6,19,20].includes(j);
    for(let k of [-1,1]){
      if(city||village&&e.kind==='road'){
        for(let s=31;s<e.length-28;s+=city?22:41){
          const p=sample(e,s,k*(e.w+5.1));
          if(river(p.x,p.z)<25||reserved(p.x,p.z)||!hasVerge(p,e)||e.viaduct)continue;
          if(city&&(j<3||j>=6&&j<=8)||estate)palm(p.x,p.z,7.4+rand()*4);
          if(city&&j<3&&k===1){
            const q=sample(e,s,67);
            if(river(q.x,q.z)>25)palm(q.x,q.z,8.35);
          }
          if(rand()<(city?.88:market?.79:.23)){
            const n=city?1+Math.floor(rand()*3):2;
            for(let i=0;i<n;i++)walks.push({e,s,k,phase:s+j+rand()*22,i,mode:0});
          }
        }
      }
      for(let row=0;row<(city||estate?2:1);row++){
        for(let s=42;s<e.length-33;s+=(city?32:forest?146:estate||market?21:39)+rand()*6){
          if(e.viaduct||tunnelAt(e,s)||city&&j<3&&k===1)continue;
          if(forest&&(e.kind==='dirt'||rand()<.86)||village&&!estate&&!market&&rand()<(e.kind==='dirt'?.95:.46))continue;
          const l=city?20+row*36:15+row*24,q=frontage(e,s,k,e.w+l),r=city?row?18.9:14.5:8.1;
          if(forest&&abs(land(q.x+6,q.z)-q.y)>2.4)continue;
          if(!hasVerge(q,e)||!claim(q,r))continue;
          const n=Math.floor(rand()*72);
          if(city)tower(q,n,row);else cottage(q,n,market&&n%3!==0||forest&&n%2);
        }
      }
      if(!city)for(let s=74;s<e.length-50;s+=237){
        let p=sample(e,s,k*(e.w+12));
        if(river(p.x,p.z)>25&&!reserved(p.x,p.z)&&!occupied(p.x,p.z,6))walks.push({e,s,k,phase:s*j+rand()*7,i:0,mode:1});
      }
    }
  }
  function hasVerge(p,e){const r=near(p.x,p.z);return r.e===e&&r.d>e.w+3}
  const updateBodies=neighbourhood(S,walks);
  {/* trackside: kerbs, sponsor boards, crowd */
    const o=new T.Object3D(),c=new T.Color(),box=new T.BoxGeometry(1,1,1);
    const bulk=(cap,cast)=>{const m=new T.InstancedMesh(box,new T.MeshStandardMaterial({roughness:.8}),cap);m.count=0;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=cast;S.add(m);return m};
    const put=(m,x,y,z,a,w,ht,d,col)=>{if(m.count>=m.instanceMatrix.count)return;o.position.set(x,y,z);o.rotation.set(0,a,0);o.scale.set(w,ht,d);o.updateMatrix();m.setColorAt(m.count,c.setHex(col));m.setMatrixAt(m.count++,o.matrix)};
    const kerbs=bulk(9000,false),fans=bulk(6000,false),heads=bulk(6000,false),steps=bulk(600,true);
    const boards=['VAYU TYRES','KAVERI COLA','NOVA FUEL','SAHYADRI BANK'].map((name,i)=>{
      const cv=document.createElement('canvas');cv.width=512;cv.height=96;const g=cv.getContext('2d');
      g.fillStyle=['#c8102e','#0b5d3b','#14336b','#e8a200'][i];g.fillRect(0,0,512,96);g.fillStyle='#fff';g.font='bold 54px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(name,256,50);
      return new T.MeshStandardMaterial({map:new T.CanvasTexture(cv),side:T.DoubleSide,roughness:.6})});
    const plane=new T.PlaneGeometry(9,1.5),kit=[0xd33a2c,0x2f6fb5,0xf2efe6,0xe9a321,0x2e8b57,0x6a3d9a];
    let n=0,made=0,stands=0;
    for(const e of edges){
      if(e.kind==='dirt'||e.viaduct)continue;
      for(let s=8;s<e.length-8;s+=2){
        if(tunnelAt(e,s))continue;
        const bend=Math.sin(sample(e,s+8).ang-sample(e,s-8).ang);
        if(Math.abs(bend)<.09)continue;
        for(const k of [-1,1]){const q=sample(e,s,k*(e.w+.3));
          if(near(q.x,q.z).d<e.w)continue;
          put(kerbs,q.x,q.y+k*(e.w+.3)*arcBank(e,s)+.14,q.z,q.ang,.6,.09,2.05,(n+(s>>1))%2?0xf4f1ea:0xc4161c)}
      }
      for(let s=60;s<e.length-60;s+=150,n++){
        if(tunnelAt(e,s))continue;
        const k=n%2?1:-1,b=sample(e,s,k*(e.w+4.5));
        if(made<140&&near(b.x,b.z).d>e.w+3){const m=new T.Mesh(plane,boards[n%4]);m.position.set(b.x,b.y+1.3,b.z);m.rotation.y=b.ang+PI/2;S.add(m);made++}
        const q=sample(e,s+40,-k*(e.w+12));
        if(stands>=25||near(q.x,q.z).d<e.w+9||!claim(q,9))continue;
        stands++;
        const fx=Math.sin(q.ang),fz=Math.cos(q.ang),ox=-Math.cos(q.ang)*-k,oz=Math.sin(q.ang)*-k;
        for(let row=0;row<5;row++){
          const bx=q.x+ox*(row-2),bz=q.z+oz*(row-2),top=q.y+.45*(row+1);
          put(steps,bx,(top+q.y)/2,bz,q.ang,1,top-q.y+.1,18,0x8b8d91);
          for(let j=0;j<40;j++){const u=(j-19.5)*.44,x=bx+fx*u,z=bz+fz*u,col=kit[(j*7+row*3+n)%6];
            put(fans,x,top+.38,z,q.ang,.24,.65,.36,col);put(heads,x,top+.84,z,q.ang,.22,.24,.22,j%3?0x9c664a:0xc99274)}
        }
      }
    }
  }
  const animate=(t,p)=>{for(const fn of motions)fn(t);updateBodies(t,p)};
  animate.occupied=occupied;return animate;
}

// One instanced skin for moving figures. Work and GPU uploads are limited to the
// streets close to the current car. Motion is a function of simulation time.
function neighbourhood(scene,walks){
  const limit=mobileGPU?38:92,
    profile=[[0,-.54],[.27,-.52],[.36,-.42],[.38,-.2],[.47,.18],[.5,.4],[.36,.52],[0,.55]].map(a=>new T.Vector2(a[0],a[1])),
    mat=new T.MeshStandardMaterial({roughness:.82}),
    make=geo=>{const m=new T.InstancedMesh(geo,mat,limit*18);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.userData.n=0;scene.add(m);return m},
    ball=make(new T.SphereGeometry(.5,14,10)),tube=make(new T.LatheGeometry(profile,12));
  const obj=new T.Object3D(),color=new T.Color(),up=new T.Vector3(0,1,0),dir=new T.Vector3(),turn=new T.Quaternion(),
    kits=[0xa8432c,0x3d6087,0xe6dcc4,0xc8912f,0x3f5e48,0x6e2c3e,0x27324a,0x7d8288],
    skins=[0xb98062,0x9c664a,0x7e4f38,0xc99274],trousers=[0x273544,0x343338,0x6b6252,0x1d2430];
  let x=0,y=0,z=0,heading=0,ca,sa,size=1,then=-100,F=null;
  function set(mesh,u,v,w,a,b,d,tint){
    obj.position.set(x+(ca*u+sa*w)*size,y+v*size,z+(-sa*u+ca*w)*size);
    obj.scale.set(a*size,b*size,d*size);
    if(F){obj.position.sub(F.pivot).applyQuaternion(F.q).add(F.pivot).add(F.off);obj.quaternion.premultiply(F.q)}
    obj.updateMatrix();
    mesh.setColorAt(mesh.userData.n,color.setHex(tint));mesh.setMatrixAt(mesh.userData.n++,obj.matrix);
  }
  function part(u,v,w,a,b,d,tint,angle=0){obj.rotation.set(angle,heading,0,"YXZ");set(ball,u,v,w,a,b,d,tint)}
  /* limb from a lower point to an upper point, both in body space */
  function bone(low,high,a,d,tint){
    dir.set(high[0]-low[0],high[1]-low[1],high[2]-low[2]);const len=dir.length();
    obj.quaternion.setFromAxisAngle(up,heading).multiply(turn.setFromUnitVectors(up,dir.normalize()));
    set(tube,(low[0]+high[0])/2,(low[1]+high[1])/2,(low[2]+high[2])/2,a,len,d,tint);
  }
  for(let q of walks)q.base=sample(q.e,q.s,q.k*(q.e.w+(q.mode?12:1.6)));
  return (t,p)=>{
    if(Math.abs(t-then)<.034)return;then=t;ball.userData.n=tube.userData.n=0;
    const r=mobileGPU?113:196;let shown=0;
    for(const q of walks){
      if(shown>=limit)break;
      if((p.x-q.base.x)**2+(p.z-q.base.z)**2>r*r)continue;
      if(q.down&&(t-q.down.t>25||t<q.down.t))q.down=null;
      const a=(q.down?q.down.t:t)*(q.mode?.17:.078)+q.phase,walk=q.mode||q.i!==2;
      const track=q.s+(walk?sin(a)*(q.mode?4:14):.23),side=q.k*(q.e.w+(q.mode?12:1.08+q.i*.68));
      const pt=sample(q.e,track,side);
      heading=pt.ang+(walk?cos(a)<0?PI:0:PI/2*q.k);
      x=pt.x;z=pt.z;ca=cos(heading);sa=sin(heading);
      F=null;
      const speed=Math.hypot(p.vx||0,p.vz||0),gy=q.mode?land(x,z):pt.y+side*arcBank(q.e,track);
      if(!q.down&&speed>2.5&&Math.hypot(p.x-x,p.z-z)<2.1&&Math.abs((p.y??gy)-gy)<2.5){
        q.down={t,speed,nx:p.vx/speed,nz:p.vz/speed};
        p.vx*=.93;p.vz*=.93; /* action-reaction: gaadi bhi dheemi hoti hai */
      }
      if(q.down){
        /* gravity 9.8: hawa me uchhaal, phir zameen par friction se ghisatna */
        const D=q.down,dt=t-D.t,vh=Math.min(D.speed*.55,14),vy=Math.min(1.2+D.speed*.16,5),air=2*vy/9.8,
          slide=Math.min(Math.max(0,dt-air),vh*.5/7),dist=vh*Math.min(dt,air)+vh*.5*slide-3.5*slide*slide,
          lift=Math.max(0,vy*dt-4.9*dt*dt)+.14*Math.min(1,dt*3);
        F={q:new T.Quaternion().setFromAxisAngle(new T.Vector3(D.nz,0,-D.nx),PI/2*Math.min(1,dt/.45)),
           pivot:new T.Vector3(x,gy+.19,z),off:new T.Vector3(D.nx*dist,lift,D.nz*dist)};
      }
      if(q.mode){
        y=land(x,z);if(y<0)continue;
        shown++;size=1;
        const stride=sin(t*6.9+q.phase)*cos(a),coat=id===4?0x986746:q.phase%3>1?0xede2ce:0x47392e;
        part(0,1,0,.77,.89,1.75,coat);part(0,1.33,.78,.45,.94,.47,coat,.56);
        part(0,1.64,1.15,.47,.47,.71,coat);part(0,1.55,1.45,.36,.27,.25,0x302726);
        for(let k of [-1,1]){
          part(.2*k,1.86,1.02,.12,.35,.22,coat);
          for(let j of [-1,1])part(.22*k,.51,.53*j,.13,1.13,.18,coat,stride*.23*k*j);
        }
        continue;
      }
      shown++;
      const seed=Math.floor(q.phase*97),woman=seed%5<2,gait=walk?Math.abs(cos(a)):0,f=t*6.4+q.phase,
        skin=skins[seed%4],top=kits[seed%8],legs=woman?top:trousers[(seed>>2)%4],
        hair=seed%11===0?0x8d8a86:0x1b1512;
      size=.9+(seed%13)*.014-(woman?.04:0);
      y=pt.y+side*arcBank(q.e,track)+.187+.003*q.e.ordinal+.025*gait*Math.abs(cos(f));
      bone([0,.9,0],[0,1.47,.02],woman?.34:.41,.23,top);
      part(0,.94,0,woman?.33:.3,.2,.22,legs);
      part(0,1.01,0,woman?.34:.31,.045,.23,0x17120f);part(0,1.43,.045,.15,.05,.13,0xe9e4da);
      bone([0,1.42,.01],[0,1.57,.02],.1,.1,skin);
      part(0,1.66,.025,.2,.26,.22,skin);part(0,1.72,-.005,.225,.19,.235,hair);
      part(0,1.645,.137,.035,.06,.045,skin);
      for(let k of [-1,1])part(.045*k,1.685,.128,.024,.016,.012,0x140f0d);
      if(woman){bone([0,.42,0],[0,.98,0],.42,.32,top);bone([0,1.22,-.14],[0,1.68,-.09],.1,.09,hair)}
      for(let k of [-1,1]){
        const swing=sin(f)*k*.46*gait,bend=.8*gait*Math.max(0,cos(f)*k),
          hip=[.095*k,.93,0],knee=[.1*k,.93-.43*cos(swing),.43*sin(swing)],
          ankle=[.1*k,knee[1]-.43*cos(swing-bend),knee[2]+.43*sin(swing-bend)];
        bone(knee,hip,.165,.175,legs);bone(ankle,knee,.12,.13,woman?skin:legs);
        part(ankle[0],ankle[1]-.025,ankle[2]+.065,.12,.09,.27,0x1d1a19);
        const reach=-swing*.8,sh=[(woman?.2:.235)*k,1.4,0],
          elbow=[.27*k,1.4-.3*cos(reach),.3*sin(reach)],
          wrist=[.28*k,elbow[1]-.27*cos(reach+.28),elbow[2]+.27*sin(reach+.28)];
        part(sh[0],sh[1],0,.13,.14,.14,top);
        bone(elbow,sh,.105,.11,top);bone(wrist,elbow,.075,.08,skin);
        part(wrist[0],wrist[1]-.05,wrist[2],.065,.11,.085,skin);
      }
    }
    F=null;
    for(const m of [ball,tube]){m.count=m.userData.n;m.visible=m.count>0;
      if(m.count){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}}
  };
}

// Leaves and pollen stay world locked as the camera moves. Only the time,
// local wind and eye origin change on the CPU.
function floatingSeeds(scene){
  const n=mobileGPU?186:470,g=new T.BufferGeometry(),p=new Float32Array(n*3);
  for(let i=0;i<p.length;i++)p[i]=rand();
  g.setAttribute('position',new T.BufferAttribute(p,3));
  const u={phase:{value:0},eye:{value:V()},wind:{value:1},strength:{value:0}};
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`uniform float phase,wind,strength;uniform vec3 eye;varying vec3 tag;
    void main(){
      float leaf=step(.77,position.x),a=phase*(.61+position.z)*2.1+61.*position.y;
      vec3 cell=vec3(49.,16.,53.);
      vec3 delta=vec3(phase*.58*wind+sin(a)*.33,-phase*(.118+.837*leaf),.56*cos(a*.4));
      vec3 w=mod(position*cell+delta-eye+.5*cell,cell)-.5*cell;
      vec4 v=viewMatrix*vec4(eye+w,1.);
      gl_Position=projectionMatrix*v;gl_PointSize=clamp((leaf*36.+7.)/max(-v.z,.12),1.,17.);
      tag=vec3(a,leaf,strength*smoothstep(1.,5.,-v.z)*(1.-smoothstep(9.,22.,length(w))));
    }`,
    fragmentShader:`varying vec3 tag;
    void main(){
      vec2 q=2.*gl_PointCoord-1.;float a=tag.x;
      q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
      float d=length(q*vec2(1.,1.+tag.y*1.18));
      if(d>1.)discard;
      gl_FragColor=vec4(mix(vec3(.72,.63,.41),vec3(.38,.28,.061),tag.y),tag.z*(.19+.57*tag.y)*(1.-smoothstep(.6,1.,d)));
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`});
  const points=new T.Points(g,m);points.frustumCulled=false;scene.add(points);
  return (t,p)=>{
    u.eye.value.set(p.x,p.y+3.5,p.z);u.phase.value=t;u.wind.value=1+skyState.storm;
    u.strength.value=(id===4?1:id===10?.61:.25)*(1-.9*skyState.water);
    points.visible=!p.inBore&&p.y>-.5&&budget.load<4;g.setDrawRange(0,Math.ceil(n*[.29,.63,1][save.pro.particles]));
  };
}

// The rock shelf juts into the north rim of the glacial lake. The stream ribbon
// uses a local tangent texture to carry foam over the lip and down the face.
function ravineFalls({S,mesh,put,rock,concrete,flowTime}){
  const x=-521,z=-441;
  const curtains=[],vectors=new Uint8Array(64*64*4);
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    const k=(64*j+i)*4;
    vectors[k]=128+18*sin(i*.25+j*.43);vectors[k+1]=210+42*sin(j*.062+i*.19);
    vectors[k+2]=128+104*cos(i*.6);vectors[k+3]=255;
  }
  const field=new T.DataTexture(vectors,64,64,T.RGBAFormat);
  field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
  for(let i=-4;i<=4;i++){
    const y=26+5*cos(i*2.46);
    put(concrete,x+6*i,y*.34,z-6-abs(i)*1.3,15,y*1.4,16,rock,i*.1);
  }
  for(let k=0;k<3;k++){
    const pos=[],uv=[],idx=[];
    for(let j=0;j<=36;j++){
      const t=j/36,h=23-24*t*t,l=z-10+25*t;
      for(let i=0;i<=10;i++){
        const u=i/10,s=u-.5,n=j*11+i;
        pos.push(x+(k-1)*5.6+s*(5.7+t)+sin(t*6+k)*.69,h+cos(k)*.43+.14*sin(19*u+t),l+.36*cos(8*u+t+k));
        uv.push(u,t);
        if(j&&i)idx.push(n-12,n-1,n,n-12,n,n-11);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=new T.ShaderMaterial({uniforms:{vf:{value:field},elapsed:flowTime,phase:{value:k}},
      transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`varying vec2 v;varying float dist;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);dist=-p.z;gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying vec2 v;varying float dist;uniform float elapsed,phase;uniform sampler2D vf;
      void main(){
        vec3 field=texture2D(vf,v).xyz;vec2 speed=vec2(field.r-.5,field.g);
        float clock=fract(elapsed*.73+phase*.221);
        vec2 p=v-speed*clock,q=v-speed*fract(clock+.5);
        float a=sin(p.y*68.+p.x*15.)*cos(p.x*192.+p.y*19.);
        float b=sin(q.y*68.+q.x*15.)*cos(q.x*192.+q.y*19.);
        float spray=.45+.29*mix(a,b,abs(2.*clock-1.))+.32*field.b;
        float edge=smoothstep(.0,.14,min(v.x,1.-v.x))*(1.-smoothstep(790.,1250.,dist));
        gl_FragColor=vec4(mix(vec3(.17,.38,.43),vec3(.9,.97,1.),spray),edge*spray);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`});
    m.userData.fallField=field;
    curtains.push(mesh(g,m));
  }
  curtains[0].material.addEventListener('dispose',()=>field.dispose());
}
function roadsideBotany(put,edges,box,wood,placard,sway,plotGeo) {
  const signFace=new T.PlaneGeometry();
  if(id===10){
    for(let [j,title] of [[0,'बाजार पेठ    ↑   Market'],[1,'ग्रामपंचायत    ↑'],[10,'कोट्रा   ↑   Kotra'],[19,'सोनवाडी   ↑   Sonwadi'],[22,'डोंगर मंदिर   ↑']]){
      const e=edges[j],p=sample(e,83,-e.w-4.1);
      put(placard(title,'#155642','#edf6de',5.18,1.28),p.x,p.y+2.85,p.z,5.18,1.28,1,signFace,p.ang+PI);
      for(let k of [-1,1]){
        const a=sample(e,83,-e.w-4.1+k*1.8);
        put(wood,a.x,a.y+1.19,a.z,.13,3.5,.13);solid(a.x,a.z,.09,.09,'Sign post');
      }
    }
  }
  if(id!==4&&id!==10)return;
  const tuft=tex(c=>{
    c.clearRect(0,0,512,512);
    for(let j=0;j<127;j++){
      const u=rand()*512,v=65+rand()*379,w=rand()*51-26;
      c.beginPath();c.strokeStyle=j%2?'#708338':'#4d642b';c.lineWidth=2.4;
      c.moveTo(u,512);c.quadraticCurveTo(u,419,u+w,v);c.stroke();
      c.fillStyle=j%3===0?'#ffda67':j%5===1?'#c091df':'#fffcdb';
      for(let k=0;k<5;k++){let a=2*PI*k/5;
        c.beginPath();c.arc(u+w+cos(a)*4.5,v+sin(a)*4.5,3.4,0,2*PI);c.fill()}
      c.fillStyle='#f4af21';c.fillRect(u+w-2,v-2,4,4);
    }
  },1,1);
  const flower=new T.MeshStandardMaterial({map:tuft,roughness:.86,side:T.DoubleSide,alphaTest:.33});
  sway(flower,.047);
  for(let e of edges)for(let d=36;d<e.length-24;d+=8+rand()*13){
    if(rand()>(e.ordinal===0?.96:.38)||tunnelAt(e,d))continue;
    const k=rand()<.5?1:-1;
    for(let j=0;j<4;j++){
      const p=sample(e,d+j*1.5,k*(e.w+2.8+rand()*5)),y=land(p.x,p.z);
      if(y<.1||near(p.x,p.z).d<e.w+1.5)continue;
      put(flower,p.x,y+.255,p.z,1.6+rand()*1.1,.53+rand()*.31,1,plotGeo,p.ang+rand()*1.82);
    }
  }
}
