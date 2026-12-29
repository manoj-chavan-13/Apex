// Camera space is right handed with -Z forward. All distance tests in metres.
// Reuse the primary depth buffer for screen-space occlusion, shafts and velocities.
function cameraOptics(){
  const previousVP=new T.Matrix4(),vp=new T.Matrix4(),prevEye=V(1e6,0,0);
  let stamp=-1,lastMode="",valid=false;
  const uniforms={
    gtShadow:{value:null},gtTransform:{value:new T.Matrix4()},gtOccluders:{value:0},
    gtViewToWorld:{value:new T.Matrix4()},gtLightDir:{value:V()},gtMist:{value:new T.Vector4()},
    oldClip:{value:new T.Matrix4()},
    gtLamp0:{value:V()},gtLamp1:{value:V()},gtBeam:{value:V()},
    gtOutput:{value:new T.Vector2()},gtColor:{value:new T.Color()},
    gtSun:{value:V()},gtBody:{value:V()},
    gtShaft:{value:0},gtScatter:{value:0},gtFocus:{value:6},
    gtShutter:{value:0},gtHDR:{value:0}
  };
  function advance(cam,p,sky,lamps,post,pressure,cin,hdr){
    const u=uniforms,t=performance.now()*.001,dt=t-stamp;
    const mode=page+"/"+camera+"/"+Boolean(localLook)+"/"+cin;
    cam.updateMatrixWorld();
    const view=cam.matrixWorldInverse;
    const consistent=valid&&mode===lastMode&&dt>.001&&dt<.085&&prevEye.distanceToSquared(cam.position)<100;
    u.gtShutter.value=consistent?cl(.0078/dt,.075,.6):0;
    u.oldClip.value.multiplyMatrices(previousVP,cam.matrixWorld);
    u.gtBody.value.set(p.x,p.y+.7,p.z).applyMatrix4(view);
    u.gtFocus.value=cl(u.gtBody.value.length(),1.8,90);
    u.gtHDR.value=Number(hdr);
    const sun=u.gtSun.value.copy(sky.uniforms.sun.value).transformDirection(view);
    const forward=-sun.z;
    if(forward>.16){
      sun.applyMatrix4(cam.projectionMatrix);
      sun.x=.5+.5*sun.x;sun.y=.5+.5*sun.y;
    }
    const mist=cl(.36*skyState.cloud+.78*skyState.haze+.76*skyState.dust+.67*skyState.water+.32*skyState.ice);
    u.gtViewToWorld.value.copy(cam.matrixWorld);u.gtLightDir.value.copy(sky.uniforms.sun.value);
    const fogDensity=(id===4?.00048:id===10?.00032:.00021)+.0044*mist*mist;
    u.gtMist.value.set(post>=1&&pressure<3?fogDensity:0,t,sky.uniforms.night.value,p.y);
    u.gtShaft.value=forward>.16&&post>=2&&pressure<2?
      cl(1.16-hypot(sun.x-.5,sun.y-.5)*1.51)*mist*(1-sky.uniforms.night.value)*(1-skyState.cloud*.63):0;
    u.gtLamp0.value.copy(lamps[0].position).applyMatrix4(view);
    u.gtLamp1.value.copy(lamps[1].position).applyMatrix4(view);
    u.gtBeam.value.copy(lamps[0].target.position).sub(lamps[0].position).transformDirection(view);
    u.gtColor.value.copy(lamps[0].color);
    u.gtOutput.value.set(lamps[0].intensity/6.2,lamps[1].intensity/6.2);
    u.gtScatter.value=post>=1&&pressure<=2&&save.pro.visualWeather?
      mist*(.18+.82*sky.uniforms.night.value)*cl(u.gtOutput.value.length()):0;
    vp.multiplyMatrices(cam.projectionMatrix,view);
    previousVP.copy(vp);prevEye.copy(cam.position);lastMode=mode;valid=true;stamp=t;
  }
  return {uniforms,advance};
}
const opticalFunctions=`
uniform mat4 oldClip,gtViewToWorld,gtTransform;
uniform float gtOccluders;
uniform sampler2D gtShadow;
uniform vec3 gtLightDir;
uniform vec4 gtMist;
// Integrate the participating medium from the camera to the first hit.
// Packed sun depth attenuates in-scattering inside real geometry shadows.
vec3 valleyFog(vec3 pos,vec3 image){
  if(gtMist.x<.00001)return image;
  float reach=min(195.,length(pos));
  vec3 dir=normalize(mat3(gtViewToWorld)*pos);
  float mu=dot(dir,gtLightDir);
  float phase=.59/pow(max(.102,1.55-1.44*mu),1.5);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float ds=reach*.125,transmit=1.;
  vec3 scatter=vec3(0.);
  for(int i=0;i<8;i++){
    float l=ds*(float(i)+jitter);
    vec3 pt=gtViewToWorld[3].xyz+dir*l;
    float bank=.63+.21*sin(pt.x*.053+pt.z*.071+gtMist.y*.17)+.16*cos(pt.z*.171-pt.y*.32);
    float depth=ds*gtMist.x*bank*exp(-max(0.,pt.y-gtMist.w-1.5)*.051);
    float stepT=exp(-depth),lit=1.;
    vec3 light=(gtTransform*vec4(pt,1.)).xyz;
    if(gtOccluders>.5&&all(greaterThan(light,vec3(.0)))&&all(lessThan(light,vec3(1.)))){
      float sampleZ=dot(texture2D(gtShadow,light.xy),vec4(5.9371814e-8,.000015199,.003890991,.99609375));
      lit=.14+.86*step(light.z-.001,sampleZ);
    }
    vec3 hue=mix(vec3(.48,.587,.702)+.36*vec3(1.,.826,.63)*phase*lit,vec3(.065,.09,.14),gtMist.z);
    scatter+=transmit*(1.-stepT)*hue;
    transmit*=stepT;
  }
  return image*transmit+scatter;
}
uniform vec3 gtLamp0,gtLamp1,gtBeam,gtColor,gtSun,gtBody;
uniform vec2 gtOutput;
uniform float gtShaft,gtScatter,gtFocus,gtShutter,gtHDR;
float conePower(vec3 d){
  float r=length(d);
  float angle=dot(gtBeam,d)/max(.001,r);
  return smoothstep(.917,.989,angle)*smoothstep(.0,1.82,r)*(1.-smoothstep(17.,45.,r))/(1.+.024*r*r);
}
vec3 mistLight(vec3 pos,vec2 uv){
  float dist=length(pos);
  vec3 light=vec3(0.);
  if(gtScatter>.015&&dist>1.){
    float reach=min(dist,46.);
    vec3 ray=pos/max(dist,.0001);
    // Stratified view-ray integration stops on the first opaque surface.
    float sum=0.;
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    for(int j=0;j<9;j++){
      float k=(float(j)+.22+.56*noise)/9.;
      vec3 at=ray*reach*k;
      sum+=conePower(at-gtLamp0)*gtOutput.x+conePower(at-gtLamp1)*gtOutput.y;
    }
    light+=gtColor*(sum*reach*.00193*gtScatter);
  }
  if(gtShaft>.002){
    vec2 delta=gtSun.xy-uv;
    float occ=0.;
    for(int i=0;i<7;i++){
      vec2 spot=uv+delta*(float(i)+.5)*.053;
      occ+=smoothstep(1000.,2550.,depth(spot));
    }
    light+=vec3(.028,.024,.019)*occ*gtShaft*pow(max(0.,1.-length(delta)*1.48),3.);
  }
  return light;
}
vec2 cameraTrail(vec3 pos,vec2 uv){
  if(speed<.001||gtShutter<=.0)return vec2(0.);
  vec4 old=oldClip*vec4(pos,1.);
  if(old.w<.01)return vec2(0.);
  float mask=smoothstep(2.45,3.6,length(pos-gtBody));
  vec2 v=(old.xy/old.w*.5+.5-uv)*gtShutter*speed*mask;
  return v*min(1.,18./max(.001,length(v/px)));
}
`;
const compositeMain=`
void main(){
  vec2 q=coord;
  vec3 pos=sampleVS(q);float d=-pos.z;
  vec3 c=texture2D(img,q).rgb;
  float coc=abs(d-gtFocus)/max(d,.001);
  float blur=cin*smoothstep(.26,.94,coc);
  vec2 trail=cameraTrail(pos,q);
  float oc=0.;
  // Use the shorter of each opposing depth difference to avoid reconstructing
  // a surface normal between silhouettes at different depths.
  vec3 aoNormal=vec3(0.,0.,1.);
  if(ao>.001&&d<76.){
    vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
    vec3 l=pos-sampleVS(q-dx),r=sampleVS(q+dx)-pos;
    vec3 u=sampleVS(q+dy)-pos,b=pos-sampleVS(q-dy);
    vec3 n=cross(abs(l.z)<abs(r.z)?l:r,abs(u.z)<abs(b.z)?u:b);
    aoNormal=n/max(length(n),.00000001);
  }
  vec3 sum=c;
  float weight=1.;
  if(ao>.001||blur>.003||dot(trail,trail)>1.e-9){
    for(int i=0;i<8;i++){
      float angle=float(i)*2.39996;
      vec2 dir=vec2(cos(angle),sin(angle));
      if(ao>.001&&d<76.&&(ao>.5||mod(float(i),2.)<.5)){
        float band=mod(float(i)*.375,1.);
        float rad=(.19+.94*band)/max(.05,d);
        vec2 radius=dir*min(vec2(32.)*px,vec2(rad*.5)/projectionScale);
        vec3 delta=sampleVS(q+radius)-pos;
        float ds=max(.001,length(delta));
        float facing=max(0.,dot(aoNormal,delta)/ds-.071);
        oc+=facing*(1.-smoothstep(.17,1.89,ds))*smoothstep(.004,.036,ds);
      }
      if(blur>.003||dot(trail,trail)>1.e-9){
        vec2 st=q+dir*px*(blur*3.36)+trail*((float(i)+.5)/8.-.5);
        float k=smoothstep(-.24,-.024,(depth(st)-d)/max(1.,d));
        sum+=texture2D(img,st).rgb*k;weight+=k;
      }
    }
  }
  if(ao<=.5)oc*=2.;
  c=mix(c,sum/weight,clamp(blur+length(trail/px)*.16,0.,1.));
  if(aa>.0){
    vec3 l=texture2D(img,q-vec2(px.x,0.)).rgb,r=texture2D(img,q+vec2(px.x,0.)).rgb;
    vec3 u=texture2D(img,q+vec2(0.,px.y)).rgb,b=texture2D(img,q-vec2(0.,px.y)).rgb;
    vec3 lum=vec3(.299,.587,.114);vec2 edge=vec2(dot(u-b,lum),dot(l-r,lum));float strength=length(edge);
    vec2 stepUV=edge/(strength+.0001)*px*.66;
    vec3 smoothed=(texture2D(img,q+stepUV).rgb+texture2D(img,q-stepUV).rgb)*.5;
    c=mix(c,smoothed,aa*smoothstep(.04,.21,strength)*.85);
  }
  c=wetMirror(q,c,d);
  c*=1.-min(.36,oc*.109*ao);
  c=valleyFog(pos,c)+mistLight(pos,q);
  if(halo>.0&&d>1.){
    vec3 bright=vec3(0.);
    for(int i=0;i<6;i++){
      float a=float(i)*1.0472;
      vec3 s=texture2D(img,q+vec2(cos(a),sin(a))*px*3.5).rgb;
      bright+=clamp(s-vec3(.86+.4*gtHDR),vec3(.0),vec3(2.6));
    }
    c+=bright*halo*.025;
  }
  c*=vec3(1.012,1.,.993);
  c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.034);
  c=max(c,vec3(0.));float gtL=dot(c,vec3(.299,.587,.114));c=mix(vec3(gtL),c,1.1)*mix(vec3(.95,.99,1.06),vec3(1.06,1.,.93),smoothstep(.1,.8,gtL));
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  if(gtHDR>.5){
    #include <tonemapping_fragment>
  }
  #include <encodings_fragment>
}`;

