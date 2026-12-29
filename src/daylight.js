// Analytic sky radiance. Atmospheric path length depends on elevation, with
// wavelength-dependent extinction and a forward scattering aerosol lobe.
const daySky=`varying vec3 p;
uniform vec3 sun,haze;
uniform float night,cloud,time,fg;
float H(vec2 q){
  vec3 v=fract(q.xyx*.1031);v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float N(vec2 q){
 vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 return mix(mix(H(i),H(i+vec2(1.,0.)),f.x),mix(H(i+vec2(0.,1.)),H(i+1.),f.x),f.y);
}
float bank(vec2 uv){
  mat2 warp=mat2(1.72,1.17,-1.17,1.72);
  float sum=.0,weight=.517;
  for(int j=0;j<5;j++){
    sum+=weight*N(uv);
    uv=warp*uv+vec2(.37,1.12);
    weight*=.493;
  }
  return sum;
}
void main(){
  vec3 d=normalize(p);
  float y=clamp(d.y,0.,1.),mu=clamp(dot(d,sun),-1.,1.);
  float path=1./(.11+y*.94);
  float solar=1./(.057+max(sun.y,0.));
  vec3 beta=vec3(.062,.133,.289);
  vec3 sunLight=exp(-beta*solar*.62)*vec3(1.12,1.05,1.);
  vec3 ray=(1.-exp(-beta*path))*vec3(2.08,2.44,2.59)*(.86+.34*mu*mu);
  float g=.805;
  float mie=(1.-g*g)/pow(max(.01,1.+g*g-2.*g*mu),1.5);
  vec3 c=ray*(.46+.54*sunLight)+sunLight*(.054+.041*fg)*mie;
  float twilight=1.-smoothstep(.03,.42,abs(sun.y));
  c=mix(c,vec3(1.55,.624,.298)*(.65+.35*mu),twilight*pow(1.-y,4.)*.8);
  c+=sunLight*(14.*smoothstep(.999915,.999975,mu)+.79*pow(max(mu,0.),440.));
  vec3 deep=mix(vec3(.043,.071,.117),vec3(.0025,.005,.017),sqrt(y));
  deep+=vec3(.68,.81,1.)*(.94*smoothstep(.9997,.99983,-mu)+.16*pow(max(0.,-mu),126.));
  deep+=smoothstep(.99914,.99981,H(floor(d.xz/(y+.27)*280.)))*.81*(1.-cloud);
  c=mix(c,deep,night);
  if(d.y>.0){
    vec2 q=d.xz/(y+.117)*1.34+vec2(time*.007,time*.002);
    float v=bank(q);
    float cover=smoothstep(.77-cloud*.64,1.02-cloud*.61,v);
    float edge=clamp((v-N(q+sun.xz*.14))*.46+.61,.28,.97);
    vec3 vapor=mix(vec3(.35,.41,.48),vec3(1.21,1.18,1.13),edge);
    vapor*=mix(vec3(1.),vec3(1.16,.705,.494),twilight*.62);
    vapor*=1.-.56*cloud;
    vapor+=sunLight*pow(max(.0,mu),13.)*cover*(1.-cover);
    c=mix(c,vapor*(1.-night*.94),cover);
  }
  c=mix(c,haze,max(fg,.99-smoothstep(.0,.226,y)));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

