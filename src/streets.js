// Architectural kit and civil works. Placement, tangent and setbacks all use the drive graph.
function cityKit({put,box,cyl,cone,steel,white,wood,oxide,slate,concrete,panes,ochre,leaf,
                  lamp,chalk,skyGlass,mesh,cord,cliff,fronds,precinct,reserve,windowMats,flowTime,
                  hasClearance,grain,street,sway,facades}) {
  const material=(color,roughness=.74,metalness=.06)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const line=material(0xeee8ce),tar=material(0x23272b),amber=material(0xffbb28),cream=material(0xdec9a8),
    stainless=material(0x8f9592,.32,.66), indigo=material(0x125186), turf=material(0x456427);
  calmTraffic({put,box,amber,tar});
  const panels=new Map(), blade=new T.PlaneGeometry(),rebar=new T.CylinderGeometry(.5,.5,1,8);
  function placard(text,fill='#115b54',ink='#fff',width=7,height=1.65){
    let key=text+fill;
    if(panels.has(key))return panels.get(key);
    let t=tex(c=>{
      c.fillStyle=fill;c.fillRect(0,0,512,512);
      c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(7,13,498,486);
      c.translate(256,256);c.scale(1,width/height);
      let rows=text.split('|');
      c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
      rows.forEach((l,j)=>{
        c.font='bold '+(rows.length===1?46:35)+'px Arial, sans-serif';
        c.fillText(l,0,(j-(rows.length-1)*.5)*49,462);
      });
    },1,1);
    let m=new T.MeshStandardMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.23,roughness:.43});
    panels.set(key,m);windowMats.push(m);return m;
  }
  function at(e,s,u=0){
    let p=sample(e,s,u);
    p.y+=u*arcBank(e,s)+.066+edges.indexOf(e)*.003;
    return p;
  }
  function local(p,a=p.ang){
    let c=cos(a),s=sin(a);
    return (m,u,y,v,w,h,d,geo=box,angle=0,tilt=0)=>
      put(m,p.x+c*u+s*v,p.y+y,p.z-s*u+c*v,w,h,d,geo,a+angle,tilt);
  }
  function pole(e,s,u,h,w=.18,mat=steel){
    let p=at(e,s,u);
    put(mat,p.x,p.y+h/2-.18,p.z,w,h+.36,w,cyl);
    solid(p.x,p.z,w*.55,w*.55,'Pole');
  }
  function direction(e,s,left,right){
    let p=at(e,s),b=local(p),w=e.w+.95;
    for(let k of [-1,1])pole(e,s,k*w,7.8,.34);
    b(steel,0,7.35,0,2*w,.42,.42);
    b(steel,0,6.16,0,2*w,.17,.13);
    for(let k of [-1,1]){
      let x=k*e.w*.49,txt=k<0?left:right;
      b(slate,x,7,0,e.w*.92,2.4,.16);
      b(placard(txt,id===10?'#166248':id===0?'#075c45':'#114487'),x,7,-.1,e.w*.91,2.33,1,blade,PI);
      b(lamp,x,8.36,-.58,1.6,.1,.33);
    }
  }
  function crossing(e,reverse){
    if(e.kind!=='road'||e.length<90)return;
    let atS=reverse?e.length-17:17;
    let p=at(e,atS);
    if(!hasClearance(p,e,e.w*.75))return;
    for(let u=-e.w+.68;u<e.w-.4;u+=.93){
      let q=at(e,atS,u),b=local(q);
      b(line,0,.025,0,.465,.018,3,box,0,-Math.atan2(ground(q.x+sin(q.ang),q.z+cos(q.ang))-q.y+.07,1));
    }
    for(let i=0;i<2*e.w-.5;i+=1){
      let q=at(e,atS+(reverse?-3:3),-e.w+i+.5);
      local(q)(line,0,.02,0,1.02,.016,.3);
    }
  }
  function span(e){
    // Paired concrete pylons and fan stays along both outer edges
    for(let s of [312,604]){
      let c=at(e,s);
      for(let k of [-1,1]){
        let q=at(e,s,k*(e.w+1.8)),y=q.y;
        put(concrete,q.x,sea()+1,q.z,7,13,9,cyl);
        put(cream,q.x,y+31,q.z,2.45,89,4.6,box,q.ang);
        put(stainless,q.x,y+71,q.z,2.58,2.22,4.75,box,q.ang);
        put(oxide,q.x,y+75.6,q.z,.64,.5,.64,cyl);
        for(let j=1;j<=11;j++)for(let d of [-1,1]){
          const r=at(e,s+d*(10+j*11.4),k*(e.w+.43));
          const top=V(q.x,y+32+j*3.6,q.z),end=V(r.x,r.y+.6,r.z);
          cord(white,[top,top.clone().lerp(end,.5).add(V(0,-.3,0)),end],.107);
        }
      }
      local(c)(cream,0,58,0,2*e.w+4,2.54,3.6);
      local(c)(concrete,0,-1.5,0,2*e.w+8,2.6,5.5);
    }
  }
  function toll(e){
    let s=e.toll,p=at(e,s),b=local(p);
    b(steel,0,5.92,0,e.w*2+5,.68,17);
    b(indigo,0,6.31,0,e.w*2+5.15,.47,17.12);
    b(placard('टोल नाका   •   KHALAPUR   /   टोल प्लाज़ा','#114479'),0,6.2,-8.65,15,1.26,1,blade,PI);
    for(let u of [-e.w-.85,e.w+.85]){
      for(let j of [-5,5])pole(e,s+j,u,5.9,.6,cream);
      let q=at(e,s,u);
      local(q)(white,0,1.3,0,1.5,2.6,3.4);
      local(q)(panes,0,1.72,0,1.54,1.18,3.46);
      solid(q.x,q.z,.82,1.86,'Toll booth');
    }
    for(let u of [-.75,-.25,.25,.75]){
      b(lamp,u*e.w,5.51,0,2,.1,4);
      b(placard('↓      OPEN','#066742'),u*e.w,5,-8.37,2.2,.78,1,blade,PI);
    }
    for(let i=0;i<6;i++){
      let q=at(e,s-41-i*4);
      local(q)(i%2?amber:line,0,.035,0,e.w*1.87,.028,.28);
    }
  }
  function viaduct(e){
    let [start,end]=e.viaduct;
    for(let j=start;j<end;j+=4){
      let q=at(e,j),b=local(q),rise=cl((sample(e,j+2).y-sample(e,j-2).y)/4,-.22,.22);
      b(concrete,0,-.76,0,e.w*2+1,1.23,4.23,box,0,-rise);
      if(!((j-start)%28)){
        b(concrete,0,-6,0,2.83,10,2.26,cyl);
        b(steel,0,-1.8,0,2*e.w-1.2,.98,2);
      }
      for(let k of [-1,1]){
        let u=k*(e.w+.22),l=at(e,j,u);
        local(l)(concrete,0,.52,0,.42,1.25,4.25,box,0,-rise);
        local(l)(amber,0,.8,0,.44,.13,.46);
        for(let v=-2;v<2;v+=1){
          let g=at(e,j+v,u);
          solid(g.x,g.z,.29,.38,'Guardrail');
        }
      }
    }
  }
  function median(e){
    e.split=true;
    // Short physical medians with clearance at junctions and marked openings
    for(let s=84;s<e.length-44;s+=4){
      if(s%360<45||tunnelAt(e,s)||e.toll&&abs(s-e.toll)<30)continue;
      let q=at(e,s),b=local(q);
      if(!hasClearance(q,e,10))continue;
      let slope=-Math.atan2(sample(e,s+2).y-sample(e,s-2).y,4);
      b(concrete,0,.27,0,.46,.66,4.15,box,0,slope);
      b(s%8?white:tar,0,.58,0,.32,.23,4.13,box,0,slope);
      if(s%16===0)b(amber,0,.76,0,.15,.16,.13);
      for(let k=-2;k<2;k++){
        let v=sample(e,s+k);
        solid(v.x,v.z,.28,.28,'Median');
      }
    }
  }
  for(let [i,e] of edges.entries()){
    if(e.span)span(e);
    if(e.toll)toll(e);
    if(e.viaduct)viaduct(e);
    if((id===10&&[2,3,4,27].includes(i))||(id===3&&i===2))median(e);
    if(id===10&&e.limit<=60){
      if(points[e.a].links.length>=3)crossing(e,false);
      if(points[e.b].links.length>=3)crossing(e,true);
    }
    if(e.bore){
      for(let s=e.bore[0];s<e.bore[1]+2;s+=7.5){
        let q=at(e,s),b=local(q);
        for(let k of [-1,1]){
          b(concrete,k*(e.w+.18),3.38,0,.55,6.9,7.6);
          b(amber,k*(e.w-.125),.96,0,.05,.18,7.64);
          b(steel,k*(e.w-1.5),6.17,0,3.35,.55,7.6,box,0,0);
          b(lamp,k*e.w*.57,5.83,0,.28,.16,4.4);
        }
        if((s-e.bore[0])%30===0)street.push(V(q.x,q.y+5.35,q.z));
      }
    }
  }
  const panelGeo=new T.BoxGeometry();
  function storefront(p,a,name,ink){
    let b=local(p,a);
    b(panes,0,1.6,6.08,8,3.18,.14);
    for(let j=-2;j<=2;j++)b(steel,j*2,1.6,6.19,.085,3.2,.1);
    b(steel,0,3.74,6.57,8.42,1.1,.37);
    b(placard(name,ink),0,3.74,6.79,8.25,1.03,1,blade);
    for(let k=0;k<10;k++)b(k%2?white:oxide,k*.81-3.64,3.01,6.94,.815,.12,1.65,box,0,.22);
    for(let k of [-1,1]){
      b(cream,4.68*k,2.25,6.02,.67,4.56,.52);
      b(lamp,3.8*k,2.69,6.36,.34,.13,.31);
    }
  }
  const shops=[
    ['駅前食堂','東京書店','珈琲店','中央ホテル','青空電気'],['SURF SUPPLY','BAY DINER','POINT INN'],
    ['BÄCKEREI','BERGHAUS','ALPENHOTEL'],['مقهى الرمال','WADI MARKET','فندق الواحة'],
    ['SEED & GRAIN','MILL HOUSE'],['LODGE  68°','FJORD CAFÉ'],['PORT MARKET','PACIFIC DIVE'],
    ['FREIGHT DEPOT','PIER TOOLS'],['PANETTERIA','CASA ALTA'],['PIT SERVICE','TRACKSIDE'],
    ['सह्याद्री चहा','हॉटेल विसावा','जनरल स्टोअर्स','नाश्ता केंद्र','अन्नपूर्णा भोजनालय','दूध डेअरी']
  ][id];
  function shopRow(x,z,a,i,high=false){
    if(!reserve(x,z,10.7)) return;
    let p={x,z,y:land(x,z)},b=local(p,a),h=high?14+((i*19)%23):4.4+(i%3)*3.1;
    let floors=max(1,Math.floor(h/3.4)),w=11+i%4;
    b(concrete,0,-.87,0,w+.42,2.06,12.44);
    for(let f=0;f<floors;f++){
      let y=(f+.5)*h/floors;
      b(facades[i%5],0,y,0,w,h/floors,12,panelGeo);
      if(f && f%2){
        b(cream,0,y-1.5,6.57,w*.76,.2,1.3);
        b(panes,0,y-1,7.13,w*.74,.86,.12);
        b(stainless,0,y-.57,7.17,w*.76,.054,.14);
      }
    }
    storefront(p,a,shops[i%shops.length],['#9c4726','#116459','#17406a'][i%3]);
    b(chalk,0,h,0,w+.42,.23,12.44);b(concrete,1,h+.89,-2,4,2,3.66);
    if(id===10){
      b(tar,-3,h+1,-1.5,1.78,2,1.78,cyl);
      for(let n=0;n<5;n++)b(steel,-3,h+.2+n*.34,-1.5,1.83,.06,1.83,cyl);
      b(stainless,-3,h+2,-1.5,1,.2,1,cyl);
    }
    solid(x,z,w*.48,6,'Building');
  }
  function apartment(x,z,t,n){
    if(!reserve(x,z,16))return;
    let h=3.15*n,p={x,z,y:land(x,z)},b=local(p,0);
    b(concrete,0,-1.49,0,20,3.43,17);
    let face=facades[t%5];
    for(let j=0;j<n;j++){
      let y=j*3.15;
      b(face,0,y+1.575,0,18,3.16,15);
      b(cream,0,y,0,19.13,.24,16.54);
      if(j%2===0)for(let k of [-1,1]){
        b(panes,k*5.7,y+.61,8.19,5.18,1.05,.16);
        b(white,k*5.7,y+1.14,8.22,5.2,.074,.19);
      }
    }
    for(let u of [-9,-2,2,9])b(t%2?white:chalk,u,h/2,0,.6,h+1.3,16.22);
    b(slate,0,h+.32,0,19.8,.64,17);
    b(chalk,-2,h+1.42,-1,9,3,9);
    b(steel,3,h+4,-1,.16,8,.16,cyl);
    b(oxide,3,h+8,-1,.35,.31,.35);
    solid(x,z,9.4,8.22,'Building');
  }
  if(id===10){
    direction(edges[0],95,'वांद्रे   ↑   Bandra|सागरी सेतू   •   SEA LINK','पुणे   ↑   Pune|Keep left   •   डावीकडे चला');
    direction(edges[1],405,'खालापूर    ↑|Khalapur','लोणावळा    ↑|Lonavala');
    direction(edges[2],83,'सावधान  •  टोल नाका|TOLL PLAZA','धीरे चलें   •   SLOW|SPEED   40');
    direction(edges[3],488,'पुणे    ↑   PUNE|द्रुतगती मार्ग','तळेगाव   ↑|Talegaon');
    for(let i of [0,1,4,5,10,11,12,13,14,15,16,17,18,19,24,26,27]){
      let e=edges[i];for(let s=49,j=i;s<e.length-50;s+=43,j++){
        let k=j%2?1:-1,p=sample(e,s,k*(e.w+17));
        if(p.x< -610||p.x>1350){
          if(j%3===1||i===14||i===11)shopRow(p.x,p.z,p.ang+k*PI/2,j,j%4===1);
          else{
            let q=sample(e,s,k*(e.w+37+(j%3)*22));
            apartment(q.x,q.z,j,6+j%22);
          }
        }
      }
    }
    for(let i of [6,7,8,9,21,22,23,28,31,32,33]){
      let e=edges[i];
      for(let j=0;j<3;j++){
        let k=j%2?1:-1,p=sample(e,105+j*33,k*(e.w+21));
        shopRow(p.x,p.z,p.ang+k*PI/2,i+j);
      }
    }
    for(let i of [5,7,14,16,19]){
      let p=points[i];
      precinct(p.x+64,p.z-55,10,(b,h)=>{
        for(let j=0;j<6;j++){
          let x=3.1*cos(j*PI/3),z=3.1*sin(j*PI/3);
          b(concrete,x,5.7,z,.61,15,.61,cyl);h(x,z,.32,.32);
        }
        for(let j=1;j<4;j++)b(concrete,0,3.55*j,0,7.35,.35,7.35,cyl);
        b(chalk,0,14,0,10,5,10,cyl);b(indigo,0,14.6,0,10.1,.5,10.1,cyl);
        b(steel,0,16.67,0,10.5,.4,10.5,cyl);
      });
    }
    const cane=material(0x698236),crop=new T.ConeGeometry(.5,1,5);sway(cane,.095);
    for(let i of [6,7,29,30,31,32,33]){
      let e=edges[i];
      for(let j=0;j<6;j++){
        let p=sample(e,(j+.5)*e.length/6,(j%2?1:-1)*54);
        if(!reserve(p.x,p.z,23))continue;
        for(let k=-10;k<=10;k++)for(let l=-9;l<=9;l++){
          let x=p.x+k*1.74,z=p.z+l*1.7+.34*sin(k),y=land(x,z),h=2.16+.65*rand();
          put(k%3?cane:turf,x,y+h*.42,z,1.59,h,1.37,crop,k*.33,.2);
        }
      }
    }
    for(let j=0;j<11;j++){
      const q=sample(edges[22],edges[22].length*(.04+j*.087),j%2?120:-136);
      if(near(q.x,q.z).d>83)cliff(q.x,q.z,58,62+rand()*74,0x554c40,j*3);
    }
  }else if(id===0){
    direction(edges[0],127,'新宿   ↑   Shinjuku|首都高速','銀座   ↑   Ginza|都心環状線');
    direction(edges[1],92,'芝公園  ↑  Shiba|トンネル','東京駅  ↑|Tokyo Station');
    for(let j=0;j<115;j++)apartment(1800*rand()-900,1650*rand()-1030,j,8+j%32);
  }else if(id===1){
    direction(edges[0],148,'NORTH   1|Pacific Coast','Bay Vista  ↑|Point Reyes');
  }else if(id===2){
    direction(edges[1],178,'Grimselpass   ↑|PASSSTRASSE','Tunnel   ↑|Licht einschalten');
  }else if(id===3){
    direction(edges[0],273,'دبي    ↑    DUBAI|E 66','حتا    ↑    HATTA|E 44');
    for(let j=0;j<19;j++)apartment(124+(j%4)*43,-460+99*Math.floor(j/4),j,7+j%9);
  }
  // Canopy rows along humid coasts. Individual foliage batches share the blade mesh.
  if([1,6,10,3].includes(id))for(let i of (id===10?[0,1,10,11,12,14,15]:[0,1,8])){
    let e=edges[i];for(let s=24;s<e.length;s+=24){
      const p=sample(e,s,(s%48?1:-1)*(e.w+5+rand()*7));
      if(near(p.x,p.z).d<e.w+4||river(p.x,p.z)<22)continue;
      let y=land(p.x,p.z),h=6+5*rand();
      put(wood,p.x,y+h*.47,p.z,.48,h*1.08,.48,cyl);
      fronds(p.x,y+h,p.z,h);solid(p.x,p.z,.23,.23,'Palm');
    }
  }
  if(id!==10 && id!==9)for(let i=0;i<min(14,edges.length);i++){
    let e=edges[i],k=i%2?1:-1;
    let q=sample(e,72,k*(e.w+17));shopRow(q.x,q.z,q.ang+k*PI/2,i,id===0);
  }
  // A spillway cut into a natural basalt wall. Water streaks flow in world time.
  if([10,2,6,4].includes(id)){
    const sprays=tex(c=>{
      c.clearRect(0,0,512,512);
      for(let j=0;j<520;j++){
        let x=rand()*512,y=rand()*512;
        c.fillStyle='rgba(230,248,255,'+(.05+rand()*.48)+')';
        for(let k of [-512,0])c.fillRect(x,y+k,1+rand()*6,36+rand()*192);
      }
    },2,4);
    let falling=new T.MeshBasicMaterial({map:sprays,transparent:true,depthWrite:false,opacity:.8,side:T.DoubleSide});
    let e=edges[id===10?22:1];
    for(let j=0;j<2;j++){
      let s=j===0?112:212,q=sample(e,s,52);
      if(!reserve(q.x,q.z,24))continue;
      let y=land(q.x,q.z),a=q.ang+PI/2,b=local({...q,y},a);
      cliff(q.x,q.z,19,76,0x544f47,1+j);
      for(let k=-3;k<=3;k++)b(falling,k*1.13,18,16+cos(k),1.67,40+7*cos(k),1,blade,0,.23);
      b(leaf,0,1.25,16,13,2.3,6,cyl);b(concrete,0,1.38,7,13,2,16);solid(q.x,q.z,12,12,'Rock');
    }
    return ()=>{sprays.offset.y=flowTime.value*.45};
  }
  return ()=>{};
}

// Real-size strata and talus. UV checks come from the normal-mapped earth material.
function terrainFinish(m){
  m.onBeforeCompile=shader=>{
    const biome=id===3?'vec3(.41,.235,.131)':id===5?'vec3(.44,.5,.54)':id===10?'vec3(.108,.088,.073)':'vec3(.21,.184,.157)';
    shader.vertexShader='varying vec3 bankXYZ; varying float gradeV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n bankXYZ=(modelMatrix*vec4(position,1.)).xyz; gradeV=1.-clamp(normal.y,0.,1.);');
    shader.fragmentShader='varying vec3 bankXYZ; varying float gradeV;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 bed=vec2((bankXYZ.x+bankXYZ.z*.47)*.053,bankXYZ.y*.124);
      float fleck=texture2D(map,bed*.224).g;
      float ribs=sin(bankXYZ.y*2.13+sin(bankXYZ.z*.047)*1.21+fleck*4.);
      float dark=.89+.12*ribs+.18*texture2D(map,bed).r;
      float cliffMix=smoothstep(.055,.37,gradeV+fleck*.066);
      vec3 rockColor=${biome}*dark*(.67+fleck*.8);
      diffuseColor.rgb=mix(diffuseColor.rgb,rockColor,cliffMix);
      float soilPatch=texture2D(map,bankXYZ.xz*.0067).g;
      diffuseColor.rgb*=.77+soilPatch*.48;
      ${id===2?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.8,.84),smoothstep(121.,214.,bankXYZ.y+soilPatch*27.-gradeV*55.));':''}
    `);
  };
  m.customProgramCacheKey=()=>'strata'+id;
}
function facadeFinish(m,i){
  // Window masks leave the opaque mullions rough. A light-dependent pane changes with view.
  m.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float paneX=fract(vUv.x*5.);
      float paneMask=step(.09,paneX)*step(paneX,.91)*step(.217,vUv.y)*step(vUv.y,.89);
      float glare=pow(clamp(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),0.,1.),3.);
      diffuseColor.rgb+=vec3(.084,.121,.15)*glare*paneMask;
      roughnessFactor=mix(roughnessFactor,.19,paneMask);
    `);
  };
  m.customProgramCacheKey=()=>'architecturalGlass';
}
function calmTraffic({put,box,amber,tar}){
  for(let e of edges){
    if(e.kind!=='road'||e.length<180||!((id===10 && e.limit<=50 && e.w>=4.5)||(id===8&&e.a%3===0)))continue;
    e.table=56;
    for(let j=-6;j<=6;j++)for(let k=0;k<12;k++){
      let u=(k-5.5)*e.w*.161,p=sample(e,e.table+j*.225,u);
      put((k+(j<0?1:0))%2?amber:tar,p.x,p.y+u*arcBank(e,e.table)+.06+edges.indexOf(e)*.003+speedTable(e,e.table+j*.225),p.z,e.w*.164,.04,.252,box,p.ang);
    }
  }
}

;
