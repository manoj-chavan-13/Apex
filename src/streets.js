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
        solidRail(at(e,j-2,u),at(e,j+2,u),.23);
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
      b(concrete,0,.061,0,1.12,.22,4.075,box,0,slope);
      b(turf,0,.185,0,.91,.06,4.055,box,0,slope);
      if(s%32===0&&river(q.x,q.z)>25&&!e.viaduct){
        const h=6+2*sin(s);
        b(wood,0,h*.5,0,.34,h,.34,rebar);
        fronds(q.x,q.y+h,q.z,h);
        solid(q.x,q.z,.23,.23,"Palm");
      } else if(s%12===0)b(amber,0,.32,0,.13,.16,.13);
      solidRail(sample(e,s-2),sample(e,s+2),.52,'Median');
    }
  }
  for(let [i,e] of edges.entries()){
    if(e.span)span(e);
    if(e.toll)toll(e);
    if(e.viaduct)viaduct(e);
    if(id===0&&e.w>8)median(e);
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
  return {placard,local};
}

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
  // Stable per-floor lighting and recessed panes. Instance position supplies
  // the variation so a building remains unchanged when its cell streams back.
  m.onBeforeCompile=sh=>{
    sh.vertexShader='varying float floorSeed;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      floorSeed=0.;
      #ifdef USE_INSTANCING
        float floors=max(1.,floor(length(instanceMatrix[1].xyz)/3.35+.5));
        vUv.y*=floors;
        floorSeed=fract(dot(instanceMatrix[3].xyz,vec3(.00637,.24377,.0581)));
      #endif
    `);
    sh.fragmentShader='varying float floorSeed;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float floorT=fract(vUv.y);
      float paneX=fract(vUv.x*5.);
      float paneMask=step(.09,paneX)*step(paneX,.91)*step(.217,floorT)*step(floorT,.89);
      float room=fract(floorSeed*37.37+floor(vUv.x*5.)*.477+floor(vUv.y)*.643);
      float blinds=1.-.21*step(.52,room)*smoothstep(.13,.64,floorT);
      float shade=1.-.25*smoothstep(.74,.92,floorT);
      float glare=pow(clamp(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),0.,1.),3.);
      diffuseColor.rgb*=mix(.94+.13*floorSeed,blinds*shade*(.57+.56*room),paneMask);
      diffuseColor.rgb+=vec3(.067,.092,.127)*glare*paneMask;
      roughnessFactor=mix(.78,.137+.068*room,paneMask);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=mix(.038,1.24,smoothstep(.32,.72,room))*blinds;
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

