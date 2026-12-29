// World-space mirror for oceans and lakes. Draw only when the visible water
// surface can contribute. Keep its own projection for temporally staggered updates.
function makeWaterMirror(ocean,scene,camera,skyMesh,flow,cull,road=null) {
  const mat=ocean.material,enabled=ocean.visible&&id!==5&&gfx.reflect>=2;
  const virtual=new T.PerspectiveCamera(),matrix=new T.Matrix4();
  const position=V(),direction=V(),target=V(),up=V(),plane=new T.Plane();
  const clip=new T.Vector4(),corner=new T.Vector4(),last=V(1e5,0,0);
  const currents=road?null:catchment();
  const uniform={gtCurrent:{value:currents},gtWake:{value:V()},gtLive:{value:0},gtClock:flow,gtView:{value:matrix},gtMirror:{value:null}};
  let shore=sea(),rt=null,next=-1;
  if(road)Object.assign(road,{gtGlass:uniform.gtLive,gtPlane:uniform.gtView,gtSurface:uniform.gtMirror});
  if(!road){
  mat.roughness=id===5?.3:.16;mat.metalness=.013;
  mat.customProgramCacheKey=()=>"coast/"+id+"/"+Number(enabled);
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,uniform);
    sh.vertexShader="uniform float gtClock;varying vec3 gtOceanXYZ;\n"+
      sh.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        ${id===5?"":`transformed.z+=.044*sin(position.x*.042+position.y*.027+gtClock*.84)
                         +.037*cos(position.y*.058+gtClock*1.21);`}
        gtOceanXYZ=(modelMatrix*vec4(transformed,1.)).xyz;
      `);
    sh.fragmentShader="varying vec3 gtOceanXYZ;uniform float gtClock,gtLive;uniform mat4 gtView;uniform sampler2D gtMirror,gtCurrent;uniform vec3 gtWake;\n"+
      sh.fragmentShader.replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        vec3 flowSample=texture2D(gtCurrent,gtOceanXYZ.xz/6144.+.5).rgb;
        vec2 velocity=(flowSample.rg*2.-1.)*flowSample.b*2.4;
        float cycle=fract(gtClock*.1875);
        vec2 gtSwell=gtOceanXYZ.xz-velocity*cycle*5.33333;
        vec2 gtOther=gtOceanXYZ.xz-velocity*fract(cycle+.5)*5.33333;
        float gtCross=sin(dot(gtSwell,vec2(.48,.81))+gtClock*.8);
        vec2 gtRipple=vec2(cos(gtSwell.x*.599-gtClock+gtCross),sin(gtSwell.y*.763+gtClock+gtCross));
        vec2 eddy=vec2(cos(gtOther.x*.599-gtClock+gtCross),sin(gtOther.y*.763+gtClock+gtCross));
        gtRipple=mix(gtRipple,eddy,abs(cycle*2.-1.));
        vec2 distanceToCar=gtOceanXYZ.xz-gtWake.xy;
        float wakeLength=length(distanceToCar);
        gtRipple+=gtWake.z*distanceToCar/max(.1,wakeLength)*cos(9.*wakeLength-gtClock*8.)*exp(-.26*wakeLength)*4.;
        ${id===5?"":`normal=normalize(normal+mat3(viewMatrix)*vec3(gtRipple.x,0.,gtRipple.y)*.046);`}
      `).replace("#include <tonemapping_fragment>",`
        ${enabled?`
        vec4 gtHit=gtView*vec4(gtOceanXYZ,1.);
        if(gtLive>.001&&gtHit.w>.01){
          vec2 st=.5+.5*gtHit.xy/gtHit.w;
          float edge=smoothstep(.0,.08,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
          vec2 ripple=gtRipple*.004+normal.xy*.013;
          vec3 bounce=texture2D(gtMirror,clamp(st+ripple,.002,.998)).rgb;
          float angle=clamp(abs(dot(normal,normalize(vViewPosition))),.0,1.);
          float fres=.14+.8*pow(1.-angle,4.);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,bounce,gtLive*edge*fres);
        }
        `:""}
        #include <tonemapping_fragment>
      `);
  };
  }
  function update(t,p,dt){
    if(!road)uniform.gtWake.value.set(p.x,p.z,p.y<.31?cl(abs(p.v)/13):0);
    const track=road?near(p.x,p.z):null;
    if(road){
      if(!track.e||track.d>track.e.w+1||road.water.value<.115||p.inBore||p.y<.5){uniform.gtLive.value=0;return}
      const y=groundContact(p.x,p.z,track)+.07+track.e.ordinal*.003;
      if(abs(y-shore)>.31)next=-1;
      shore=y;
    }
    if(!enabled)return;
    const spacing=mobileGPU?.18:gfx.reflect>2?.065:.127;
    const active=budget.load<3&&camera.position.y>shore+.42&&
      (road||river(p.x,p.z)<scene.fog.far*.63||id===1||id===6||page==="photo");
    uniform.gtLive.value=approach(uniform.gtLive.value,active&&rt?1:0,8,dt);
    if(!active||(t<next&&last.distanceToSquared(camera.position)<400&&!pendingCapture))return;
    next=t+spacing*(1+budget.load);
    if(!rt){
      const dim=road?(mobileGPU?232:512):mobileGPU?320:gfx.reflect>2?864:536;
      rt=new T.WebGLRenderTarget(dim,Math.round(dim*.62),{
        type:R.capabilities.isWebGL2&&R.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,
        depthBuffer:true,generateMipmaps:false
      });
      uniform.gtMirror.value=rt.texture;
    }
    camera.updateMatrixWorld();last.copy(camera.position);
    position.copy(last);position.y=2*shore-position.y;
    camera.getWorldDirection(direction);direction.y*=-1;
    up.set(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;
    virtual.position.copy(position);virtual.up.copy(up);
    virtual.lookAt(target.copy(position).add(direction));
    virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    // Oblique near plane clips scenery under the reflecting plane.
    plane.normal.set(0,1,0);plane.constant=-shore+.03;
    plane.applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const m=virtual.projectionMatrix.elements;
    corner.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    const denom=clip.dot(corner);
    if(abs(denom)<.0001)return;
    clip.multiplyScalar(2/denom);
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1-.0003;m[14]=clip.w;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    matrix.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    const previous=R.getRenderTarget(),tone=R.toneMapping,auto=R.shadowMap.autoUpdate,
      update=R.shadowMap.needsUpdate;
    // No target may be read while it is attached to the active framebuffer.
    if(road)uniform.gtMirror.value=null;
    try{
      R.shadowMap.autoUpdate=R.shadowMap.needsUpdate=false;
      skyMesh.position.copy(position);ocean.visible=false;cull(virtual,true);
      R.toneMapping=T.NoToneMapping;R.setRenderTarget(rt);R.render(scene,virtual);
    }finally{
      if(road)uniform.gtMirror.value=rt.texture;
      R.setRenderTarget(previous);R.toneMapping=tone;skyMesh.position.copy(last);
      R.shadowMap.autoUpdate=auto;R.shadowMap.needsUpdate=update;ocean.visible=true;
    }
  }
  return {update,dispose(){currents?.dispose();rt?.dispose();uniform.gtMirror.value=null}};
}


// A vector field in world coordinates, R/G signed tangent, B speed. On the
// coast the alongshore current turns towards the beach, sheltered lakes eddy.
function catchment(){
  const dim=192,bytes=new Uint8Array(dim*dim*4);
  for(let j=0;j<dim;j++)for(let i=0;i<dim;i++){
    const x=(i+.5)*6144/dim-3072,z=(j+.5)*6144/dim-3072;
    let vx=1,vz=(riverAxis(x+4)-riverAxis(x-4))*.125;
    const seaBreeze=id===0?smoothBand((x-1060)/160):0;
    const lake=id===4?smoothBand((216-hypot(x+520,z+245))/185):
      id===10?smoothBand((168-hypot(x-1150,z-1056))/125):0;
    vx=mix(vx,-1,seaBreeze);vz=mix(vz,.36+.29*cos(z*.01),seaBreeze);
    vx=mix(vx,-sin(z*.013),lake);vz=mix(vz,cos(x*.013),lake);
    if(id===4&&x>1670){vx=.46*sin(z*.004);vz=1}
    const r=Math.max(.01,hypot(vx,vz)),n=(j*dim+i)*4;
    bytes[n]=127.5+126*vx/r;bytes[n+1]=127.5+126*vz/r;
    bytes[n+2]=(1-lake*.77)*(160+39*sin(z*.01+x*.007));bytes[n+3]=255;
  }
  const tex=new T.DataTexture(bytes,dim,dim,T.RGBAFormat);
  tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
