// Material layers, kept independent from the deterministic map RNG.
const asphaltGLSL = `
float gtRut(vec2 p){
 return .48*sin(p.x*.68+sin(p.y*.83)*1.7)+.32*cos(p.y*.78+p.x*.24)+.2*sin(p.x*1.84-p.y*1.25);
}
float gtPatch(vec2 p){return sin(p.x*.419+p.y*.587)*cos(p.y*.73-p.x*.375);}
float gtHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
function roadFinish(mat,weatherUniforms,kind) {
  const dirt=kind==="dirt",stone=id===8&&!dirt;
  mat.customProgramCacheKey=()=>"surface/"+kind+"/"+id;
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,weatherUniforms);
    sh.vertexShader="varying vec3 gtTarmac;\n"+sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n gtTarmac=position;");
    sh.fragmentShader="uniform float water,ice,gtGlass;uniform mat4 gtPlane;uniform sampler2D gtSurface;varying vec3 gtTarmac;\n"+asphaltGLSL+
      sh.fragmentShader.replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        vec2 gtXZ=gtTarmac.xz;
        float gtD=length(vViewPosition);
        float gtDetail=1.-smoothstep(12.,69.,gtD);
        float gtWave=gtRut(gtXZ);
        float gtPool=water*smoothstep(.88-.59*water,1.09739-.59*water,gtWave);
        float gtDip=smoothstep(.918,1.,gtPatch(gtXZ));
        float gtChips=gtHash(floor(gtXZ*68.))-.5;
        float gtGrit=texture2D(roughnessMap,gtXZ*.84).g;
        float gtAggregate=(gtGrit-.79)*.26+gtChips*.31;
        float gtStripe=clamp((diffuseColor.g-.16)*3.,0.,1.);
        float gtEdge=abs(vUv.x-.5)*2.;
        float gtWheel=abs(fract(vUv.x*4.)-.5);
        float gtEdgeDust=smoothstep(.872,1.,gtEdge)*(.14+gtGrit*.18);
        vec3 groundGrain=vec3(.149,.112,.071);
        diffuseColor.rgb*=1.+gtDetail*gtAggregate+.052*gtWave;
        diffuseColor.rgb*=1.-.28*gtDip-.22*gtStripe*gtDetail*step(.875,gtGrit);
        diffuseColor.rgb=mix(diffuseColor.rgb,groundGrain,gtEdgeDust*(1.-gtStripe));
        ${dirt?`
          float tracks=smoothstep(.18,.38,abs(fract(vUv.x*2.+.03*gtWave)-.5));
          diffuseColor.rgb*=.91+.23*tracks+.12*gtDip;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.44,.38,.29),water);
          roughnessFactor=mix(.95,.26,gtPool);
        `:stone?`
          vec2 cobble=gtXZ*vec2(4.,6.5);
          cobble.x+=mod(floor(cobble.y),2.)*.5;
          vec2 span=abs(fract(cobble)-.5);
          float gap=smoothstep(.40,.48,max(span.x,span.y));
          float tone=.74+gtHash(floor(cobble))*.61;
          diffuseColor.rgb*=mix(1.,tone*(1.-gap*.44),gtDetail*(1.-gtStripe));
          roughnessFactor=mix(.84,.23,water);
        `:`
          diffuseColor.rgb*=1.-.32*water+.08*gtPool;
          roughnessFactor=mix(roughnessFactor,.083,gtPool);
        `}
        float powder=ice*(.076+.38*smoothstep(.05,.2,gtWheel)+.052*gtWave);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.72,.76),powder);
        roughnessFactor=clamp(roughnessFactor+.09*gtDetail*gtAggregate,.064,1.);
      `).replace("#include <normal_fragment_maps>",`
        vec3 gtDryNormal=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,gtDryNormal,.84*gtPool));
      `).replace("#include <tonemapping_fragment>",`
        if(gtGlass*gtPool>.015&&gtD<52.){
          vec4 reflected=gtPlane*vec4(gtTarmac,1.);
          vec2 q=reflected.xy/(2.*max(.001,reflected.w))+.5;
          float clip=1.-smoothstep(.4,.495,max(abs(q.x-.5),abs(q.y-.5)));
          float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          vec3 roadImage=texture2D(gtSurface,q+normal.xz*.0025*gtAggregate).rgb;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,roadImage,clip*gtGlass*gtPool*(.19+.49*pow(grazing,3.))*(1.-smoothstep(13.,52.,gtD)));
        }
        #include <tonemapping_fragment>
      `);
  };
  return mat;
}
function conditionPaint(group,paint){
  const condition={value:new T.Vector3()},sites={value:Array.from({length:6},()=>new T.Vector3(0,0,0))};
  group.finishState=(p,clean)=>{
    condition.value.set(clean?0:p.grime||0,clean?0:skyState.water,clean?0:p.damage*.01||0);
    const dents=clean?null:p.dents;
    for(let j=0;j<6;j++){
      const d=dents?.[dents.length-1-j];
      sites.value[j].set(d?.u||0,d?.v||0,d?.force||0);
    }
  };
  paint.customProgramCacheKey=()=>"enamel-r4";
  paint.onBeforeCompile=sh=>{
    sh.uniforms.gtCondition=condition;sh.uniforms.gtSites=sites;
    sh.vertexShader="varying vec3 gtPanel;\n"+sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ngtPanel=position;");
    sh.fragmentShader=`varying vec3 gtPanel;
      uniform vec3 gtCondition,gtSites[6];
      float enamelGrain(vec2 p){
        vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+31.32);return fract((v.x+v.y)*v.z);
      }
      `+sh.fragmentShader.replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        vec2 guv=vec2(gtPanel.x*.92+gtPanel.z,gtPanel.y+.17*gtPanel.x);
        float fine=enamelGrain(floor(guv*610.));
        float spot=enamelGrain(floor(guv*44.));
        float nearField=1.-smoothstep(2.,9.,length(vViewPosition));
        float muck=gtCondition.x*(1.-smoothstep(.16,.97,gtPanel.y+spot*.134))*(.44+.38*spot);
        float damage=0.;
        if(gtCondition.z>.001){
          for(int i=0;i<6;i++){
            vec2 dv=gtPanel.xz-gtSites[i].xy;
            float power=gtSites[i].z;
            float radial=dot(dv,dv)+pow(abs(gtPanel.y-.62),2.);
            damage=max(damage,power*(1.-smoothstep(.03,.3+power*.47,radial)));
          }
        }
        float grooves=sin(guv.y*483.+sin(guv.x*11.)*1.3+gtPanel.z*9.);
        float scrape=damage*smoothstep(.52,.965,grooves)*(.43+.57*fine);
        diffuseColor.rgb*=1.+nearField*(fine-.5)*.065;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.24,.198),scrape);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.081,.044)*(.58+.55*spot),muck);
        roughnessFactor=clamp(roughnessFactor+.44*muck+.35*damage-.063*gtCondition.y,.06,.99);
      `);
  };
}
function wheelSurface(){
  // Circumferential water channels, diagonal sipes and shoulder blocks.
  const relief=tex(c=>{
    c.fillStyle="#d3d3d3";c.fillRect(0,0,512,512);
    c.lineJoin="round";
    for(let i=-1;i<9;i++){
      let x=i*64;
      for(let side of [-1,1]){
        c.strokeStyle="#171717";c.lineWidth=9;c.beginPath();
        c.moveTo(x+4,256+side*32);c.lineTo(x+34,256+side*153);
        c.lineTo(x+26,256+side*256);c.stroke();
        c.lineWidth=3;c.beginPath();c.moveTo(x+28,256+side*79);
        c.lineTo(x+49,256+side*165);c.stroke();
      }
    }
    for(let y of [61,128,219,290,379,446]){
      c.fillStyle="#242424";c.fillRect(0,y,512,10);
      c.fillStyle="#eeeeee";c.fillRect(0,y+10,512,2);
    }
  },8,1);
  relief.encoding=T.LinearEncoding;
  const skin=detailChannels(relief,8,1,.9,.955,0);
  return new T.MeshStandardMaterial({color:0x111216,map:relief,roughness:1,...skin});
}
function tyreCasing(){
  const points=[[.29,-.158],[.337,-.163],[.372,-.158],[.406,-.152],
    [.427,-.143],[.433,-.126],[.433,.126],[.427,.143],[.406,.152],
    [.372,.158],[.337,.163],[.29,.158],[.288,.136],[.288,-.136],[.29,-.158]];
  return new T.LatheGeometry(points.map(a=>new T.Vector2(...a)),56);
}
// One instanced trunk and branch mesh per grove cell, no separate draw per branch.
function groveSkeleton(pine,variant=0){
  const pts=[],idx=[],uv=[];
  function branch(x,y,z,dx,dy,dz,r0,r1){
    const axis=V(dx,dy,dz).normalize(),u=V().crossVectors(axis,V(0,0,1)).normalize();
    const v=V().crossVectors(axis,u),base=pts.length/3;
    for(let j=0;j<2;j++)for(let i=0;i<6;i++){
      let a=i*PI/3,r=j?r1:r0,c=r*cos(a),s=r*sin(a);
      pts.push(x+dx*j+u.x*c+v.x*s,y+dy*j+u.y*c+v.y*s,z+dz*j+u.z*c+v.z*s);
      uv.push(i/6,j);
    }
    for(let i=0;i<6;i++){
      let a=base+i,b=base+(i+1)%6;
      idx.push(a,b,a+6,b,b+6,a+6);
    }
  }
  // Recursive paired forks. Build a few complete skeletons once per region.
  let n=107+variant*93;
  const random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  const lean=(random()-.5)*.054;
  function fork(x,y,z,a,l,up,r,depth){
    const dx=l*cos(a),dz=l*sin(a),dy=l*up;
    branch(x,y,z,dx,dy,dz,r,r*.54);
    if(depth)for(let side of [-1,1]){
      let t=.58+random()*.42;
      fork(x+dx*t,y+dy*t,z+dz*t,a+side*(.48+random()*.65),l*(.43+random()*.17),
        up*.72+.3+random()*.37,r*.55,depth-1);
    }
  }
  branch(0,0,0,lean,.8,.008,.024,.003);
  for(let j=0;j<9;j++){
    const y=.202+j*.054,a=j*2.399+random()*.4;
    fork(lean*y/.8,y,.01*y,a,pine?.167-.009*j:.112+.047*random(),pine?.19:.7+random()*.51,.009,2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pts,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}


// Derive tangent normals and packed occlusion, roughness and conductivity from
// a single periodic height field. Use linear textures for every data channel.
function detailChannels(height,repeatX,repeatY,depth,rough,metal){
  const canvas=height.image,n=canvas.width,m=canvas.height;
  const pixels=canvas.getContext('2d').getImageData(0,0,n,m).data;
  const nm=new Uint8Array(n*m*4),orm=new Uint8Array(n*m*4);
  for(let y=0;y<m;y++)for(let x=0;x<n;x++){
    const i=y*n+x,o=4*i,a=pixels[o]/255;
    const left=pixels[4*(y*n+(x+n-1)%n)],right=pixels[4*(y*n+(x+1)%n)];
    const above=pixels[4*(((y+m-1)%m)*n+x)],below=pixels[4*(((y+1)%m)*n+x)];
    const dx=(left-right)*depth/255,dy=(below-above)*depth/255,inv=127/sqrt(1+dx*dx+dy*dy);
    nm[o]=128+inv*dx;nm[o+1]=128+inv*dy;nm[o+2]=128+inv;
    orm[o]=178+a*77;orm[o+1]=cl(rough+.13*(.5-a))*255;orm[o+2]=255*metal;
    nm[o+3]=orm[o+3]=255;
  }
  function channel(bytes){
    const t=new T.DataTexture(bytes,n,m,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
    t.generateMipmaps=t.flipY=t.needsUpdate=true;t.repeat.set(repeatX,repeatY);return t;
  }
  const packed=channel(orm);
  return {normalMap:channel(nm),aoMap:packed,roughnessMap:packed,metalnessMap:packed};
}
function buildingSurfaces(box,materials,facades) {
  box.setAttribute('uv2',box.attributes.uv);
  const grain=tex(c=>{
    const noise=c.createImageData(512,512),a=noise.data;
    for(let j=0;j<512;j++)for(let i=0;i<512;i++){
      let k=(512*j+i)*4;
      a[k]=a[k+1]=a[k+2]=132+58*(rand()-.5)+43*reliefNoise(i*.046,j*.057)+24*reliefNoise(i*.21,j*.21);
      a[k+3]=255;
    }
    c.putImageData(noise,0,0);
  },2,2);
  grain.encoding=T.LinearEncoding;
  const base=detailChannels(grain,2,2,.59,.91,0);
  for(const m of materials)m.setValues({...base,normalScale:new T.Vector2(.59,.59)});
  const windowRelief=tex(c=>{
    c.fillStyle='#ccc';c.fillRect(0,0,512,512);
    for(let i=0;i<5;i++){
      c.fillStyle='#262626';c.fillRect(9+i*102,61,85,339);
      c.fillStyle='#666';c.fillRect(14+i*102,66,75,330);
      c.fillStyle='#ddd';c.fillRect(8+i*102,399,88,11);
    }
  },1,1);
  const trim=detailChannels(windowRelief,1,1,.86,.72,.48);
  for(const m of facades)m.setValues({...trim,normalScale:new T.Vector2(.64,.64)});
  grain.dispose();windowRelief.dispose();
}
