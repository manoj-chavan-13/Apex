// Pearl editions. All the front and rear fittings follow the existing crush
// groups so impact displacement is carried through to ducts, lamps and trim.
function fitCoupe({index,nose,deck,seams,wing,kit,line,oval,mesh,paint,blackEdge,basket,weave,led,brakes,fascia,alloy,blackPipe}){
  const gt=index===0,accent=gt?new T.MeshStandardMaterial({color:0x9b0e1c,metalness:.49,roughness:.24}):weave;
  const rib=new T.MeshStandardMaterial({color:0x272a2e,roughness:.36,metalness:.65});
  const wings=gt?[.96,1.24]:[1.042,1.283];
  for(let k of [-1,1]){
    const shape=rows=>rows.map(([u,h,v])=>[k*u,h,v]);
    const stroke=(coords,m,r=.012,parent=nose)=>line(shape(coords),r,m,parent);
    const face=(coords,m,parent=nose)=>fascia(shape(coords),m,parent);
    // Rolled perimeter, recessed woven core and curved vertical vanes.
    const high=gt?.801:.681,low=gt?.264:.318;
    const outline=[[.025,high-.034,2.429],[.067,high,2.431],[.232,high+.003,2.411],
      [.299,high-.03,2.403],[.353,high-.127,2.391],[.316,low+.071,2.432],
      [.271,low+.008,2.454],[.082,low,2.471],[.036,low+.054,2.471],[.022,high-.127,2.46]];
    face(outline,basket);
    stroke([...outline,outline[0]],paint,.034);
    stroke([...outline,outline[0]].map(([x,y,z])=>[x,y,z+.032]),accent,.0097);
    for(let j=0;j<6;j++){
      const x=.059+j*.0438;
      stroke([[x,high-.024,2.462-x*.15],[x+.012,high-.153,2.488-x*.16],[x+.007,low+.052,2.491-x*.09],[x,low+.008,2.469-x*.081]],rib,.014);
    }
    face([[.395,.282,2.42],[.536,.515,2.38],[.788,.519,2.331],[.914,.275,2.28],[.752,.227,2.359]],basket);
    stroke([[.381,.282,2.442],[.546,.535,2.392],[.801,.535,2.341],[.944,.274,2.264]],paint,.026);
    for(let j=0;j<3;j++)stroke([[.53+j*.026,.308+j*.066,2.427],[.826-j*.028,.316+j*.068,2.359]],blackEdge,.012);
    face([[.34,.655,2.408],[.501,.736,2.366],[.896,.788,2.15],[.93,.759,2.082],[.824,.645,2.314],[.547,.608,2.403]],blackEdge);
    for(let j=0;j<2;j++){
      let x=.466+.173*j,y=.644+.022*j,z=2.433-.049*j;
      oval(k*(x+.059),y+.017,z-.021,.043,.043,.02,rib,nose);
      stroke([[x,y+.039,z],[x+.05,y,z],[x+.119,y+.012,z-.021],[x+.163,y+.071,z-.066]],led,.0113);
    }
    stroke([[.008,.194,2.496],[.467,.188,2.451],[.881,.192,2.36],[1.033,.207,2.112]],weave,.043);
    stroke([[.008,.187,2.531],[.467,.179,2.495],[.881,.188,2.403],[1.051,.201,2.141]],accent,.011);
    stroke([[1.024,.173,1.056],[1.047,.159,-.31],[1.047,.179,-1.047]],accent,.016,kit);
    stroke([[.203,.75,2.207],[.315,.872,1.824],[.429,.934,1.303],[.59,.954,.881]],paint,.012);
    face([[1.009,.893,.931],[1.016,.886,.553],[1.015,.801,.66],[1.02,.385,.729]],weave,seams);
    if(!gt){
      face([[.221,.873,1.728],[.367,.878,1.708],[.353,.928,1.345],[.183,.925,1.356]],blackEdge);
      face([[1.044,.224,-.996],[1.008,.611,-.698],[1.003,.672,-.562],[1.006,.234,-.233]],weave,seams);
      for(let j=0;j<3;j++)stroke([[.218,.894+j*.015,1.63-j*.092],[.35,.897+j*.015,1.61-j*.092]],rib,.009);
    }
    const [edge,h]=wings;
    face([[edge,h-.061,-1.911],[edge,h+.121,-1.963],[edge,h+.153,-2.249],[edge,h-.076,-2.221]],weave,wing);
    stroke([[.361,.982,-2.203],[.425,1.089,-2.073],[.396,h,-2.13]],blackEdge,.025,wing);
    face([[.285,.856,-2.447],[.901,.91,-2.312],[.843,.753,-2.412],[.461,.731,-2.484]],blackEdge,deck);
    stroke([[.288,.833,-2.483],[.424,.766,-2.497],[.737,.783,-2.493],[.877,.882,-2.412]],brakes,.018,deck);
    stroke([[.549,.781,-2.499],[.63,.869,-2.47]],brakes,.013,deck);
    stroke([[.896,.474,-2.382],[.797,.561,-2.432],[.55,.556,-2.461],[.473,.482,-2.475]],weave,.048,deck);
    for(let j=0;j<4;j++){
      const x=.434+j*.127;
      face([[x,.492,-2.444],[x,.257,-2.508],[x,.159,-2.464],[x,.145,-2.104],[x,.291,-2.063]],weave,deck);
    }
  }
}

// Matching cut slabs in the front gallery. Procedural warped veins share a
// relief field with the polish. The separate workshop retains its tooling.
function pearlGallery(lounge,B){
  const marble=tex(c=>{
    const d=c.createImageData(512,512);
    for(let j=0;j<512;j++)for(let i=0;i<512;i++){
      const x=i/512,y=j/512;
      const streak=reliefNoise(x*5+y*3,y*8)+.18*reliefNoise(x*34,y*36)+.04*reliefNoise(x*154,y*151);
      const lane=abs(sin((x*.91+y*.56+.112*streak)*9.1));
      let v=228+streak*26-63*Math.exp(-lane*37)-14*Math.exp(-lane*6),n=(j*512+i)*4;
      d.data[n]=v-5;d.data[n+1]=v;d.data[n+2]=v+6;d.data[n+3]=255;
    }
    c.putImageData(d,0,0);
  },1,1);
  const stone=new T.MeshPhysicalMaterial({map:marble,roughness:.34,clearcoat:.48,clearcoatRoughness:.27,emissive:0x262d37,emissiveMap:marble});
  const line=new T.MeshBasicMaterial({color:new T.Color(1.24,1.35,1.45)});
  const rail=new T.MeshStandardMaterial({color:0x4d565c,roughness:.32,metalness:.6});
  for(let s of [-1,1]){
    for(let j=-3;j<=3;j++){
      const x=j*3.22;
      B(x,3.72,9.56*s,3.202,7.52,.21,stone,lounge);
      B(x+1.52,3.7,9.39*s,.052,7.26,.09,line,lounge);
      B(11.79*s,3.65,x,.25,7.6,3.2,j%2===0?line:stone,lounge);
    }
    B(0,.067,s*9.25,22,.28,.31,rail,lounge);
    B(0,.231,s*9.23,22,.029,.32,line,lounge);
  }
  return marble;
}
