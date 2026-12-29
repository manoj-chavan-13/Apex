// Fictional layouts in metres. South is +Z. Indices 0–9 are the original POI roles.
function laneHand(){return id===0 || id===10 ? -1 : 1}
function smoothBand(t){t=cl(t);return t*t*(3-2*t)}
function maharashtraHeight(x,z){
  const high=smoothBand((x+575+64*sin(z/520))/1850);
  return 8+119*high + (0.6+high*4)*sin(z/290+x/550)+2.4*sin(x/360)
    + 4*smoothBand((z-500)/600)*cos((x+z)/190);
}
function coastOfIndia(x,z){
  return min(x+2075+43*cos(z/315), (hypot((x+1560)/443,(z+231)/309)-1)*340);
}
function tunnelAt(e,s){
  if(!e) return false;
  if(e.bore) return s>e.bore[0] && s<e.bore[1];
  return e===edges[1] && ((id===1 && s>735 && s<906)||(id===2 && s>338 && s<460));
}
function indiaRoads(){
  const towns=[
    [-1500,240],[-1500,-710],[-510,-1280],[1310,-1310],[2020,60],
    [1940,1490],[710,1750],[-565,1580],[-1500,1160],[-1930,-1270],
    [470,-1190],[260,190],[1300,270],[-640,490],[-1880,680],
    [-945,-465],[820,940],[2110,-1080],[-1260,675],[25,1280]
  ];
  points=towns.map(([x,z],i)=>({x,z,i,links:[]}));
  pois=['Worli Garage','Bandra Fuel','Khalapur','Talegaon Workshop','Pune Central',
    'Hadapsar Rest Area','Baramati Service','Raigad Lookout','Dadar Motors','Juhu Beach',
    'Lonavala','Khandala Falls','Pavana Lake Road','Panvel','Marine Drive',
    'Navi Mumbai','Mulshi Farms','Hinjawadi','Parel','Tamhini View'];
  const road=(a,b,name,w,limit,via=[],props={})=>Object.assign(link(a,b,via,w,props.trail?'dirt':'road'),{name,limit},props);
  road(0,1,'Worli Sea Link',8.6,80,[],{span:true});
  road(1,2,'Eastern Freeway',8.6,80,[[-1310,-870],[-860,-962]],{viaduct:[150,610]});
  road(2,10,'Mumbai–Pune Expressway',9,100,[[-150,-1330],[155,-1290]],{toll:179,bore:[534,770]});
  road(10,3,'Kamshet Expressway',9,100,[[780,-1080],[1040,-1110]],{bore:[205,347]});
  road(3,4,'Pimpri Highway',8.5,80,[[1640,-851],[1755,-305]]);
  road(4,5,'Solapur Road',7.1,60,[[1835,590],[2120,1090]]);
  road(5,6,'Deccan Plateau Road',4.9,60,[[1570,1720],[1270,1560]]);
  road(6,19,'Cane Valley',4,45,[[545,1530],[218,1580]]);
  road(19,7,'Tamhini Ghat',4.6,40,[[-140,1440],[-312,1290],[-440,1420]]);
  road(7,8,'Konkan Highway',6,65,[[-870,1490],[-1110,1270]]);
  road(8,14,'Shivaji Park Road',5,40,[[-1780,970]]);
  road(14,0,'Marine Drive',7.5,50,[[-1840,423]]);
  road(1,9,'Western Express Highway',7.8,60,[[-1780,-890]]);
  road(9,2,'Thane Bypass',7.8,75,[[-1530,-1540],[-940,-1510]]);
  road(0,18,'Dr Ambedkar Road',6.4,50,[[-1365,385]]);
  road(18,8,'Dadar Road',6.3,40,[[-1420,901]]);
  road(18,13,'Harbour Road',6.5,50,[[-998,632]]);
  road(0,13,'Eastern Flyover',8,65,[[-1090,181]],{viaduct:[130,548]});
  road(1,15,'BKC Link',6,50,[[-1230,-681]]);
  road(15,2,'Thane Creek Road',6,60,[[-681,-737]]);
  road(15,13,'Sion Road',6.5,50,[[-823,77]]);
  road(13,11,'Old Pune Road',5,55,[[-330,352],[-50,470]]);
  road(11,10,'Khandala Ghat',4.6,40,[[391,-62],[45,-230],[610,-480],[-42,-736],[396,-921]]);
  road(11,12,'Pavana Reservoir',5.2,45,[[668,63],[954,353]]);
  road(12,4,'Baner Road',7,60,[[1670,265]]);
  road(12,3,'Dehu Road',6.7,60,[[1195,-278],[1375,-832]]);
  road(3,17,'IT Park Road',6,60,[[1810,-1390]]);
  road(17,4,'Pune Ring Road',8,70,[[2180,-579]]);
  road(7,13,'Raigad Road',4.8,50,[[-750,1050]]);
  road(19,11,'Forest trail',3.9,35,[[176,897],[27,730]],{trail:true});
  road(19,16,'Farm track',3.8,35,[[320,1070],[510,1190]],{trail:true});
  road(16,6,'Mill Road',4.5,45,[[965,1220]]);
  road(16,12,'Mulshi Road',5,50,[[1115,747]]);
  road(16,5,'Sugar Cooperative Road',4.8,50,[[1330,1050],[1490,1230]]);
  road(8,18,'Parsi Colony',4.2,30,[[-1185,1060],[-1115,845]]);
}
function localRoads(){
  const add=(x,z,name)=>{let i=points.length;points.push({x,z,i,links:[]});pois.push(name);return i};
  const joins=(a,b,name,w,via=[],meta={})=>Object.assign(link(a,b,via,w,meta.track||'road'),{name},meta);
  const names=[
    ['Ginza Avenue','Shiba Loop','Bayshore Route','Toranomon Street'],
    ['Pacific Highway','Vermilion Strait','Bay Vista Drive','Cypress Way'],
    ['Oberland Road','Grimsel Climb','Glacier Road','Summit Trail'],
    ['Emirates Road','Desert Freeway','Oasis Highway','Hatta Road'],
    ['Cedar Lane','North Fork','Grain Road','Millbrook Road'],
    ['Glacier Road','Skating Fjord','Frostline','North Pier'],
    ['Reef Boulevard','Harbour Way','Beach Road','Caldera Climb'],
    ['Freight Avenue','Pier Link','Foundry Road','Railway Street'],
    ['Via San Carlo','Ponte Vecchio','Rocca Lane','Strada Alta'],
    ['Pit Straight','Laurel Esses','North Straight','The Carousel']
  ][id];
  names.forEach((n,j)=>edges[j].name=n);
  if(id===0){
    const b=add(-590,-860,'Akasa Station'),c=add(-575,-304,'Ginza East');
    joins(11,b,'Shibuya Road',5,[[-970,-838]]);
    joins(b,2,'Station Avenue',5,[[-313,-981]]);
    joins(8,c,'Ginza Route',5,[[-900,-238]]);
    joins(c,1,'Sakura Avenue',5,[[ -350,-302]]);
    joins(0,c,'Museum Street',4.5);
    edges[1].bore=[180,393]; edges[2].viaduct=[170,887];edges[0].limit=50;
  }else if(id===1){
    let a=add(-1130,470,'Cypress Beach'),b=add(-1134,-865,'Seal Point');
    joins(7,a,'Oceanfront Drive',5.3,[[-1130,870]]);
    joins(a,8,'Cypress Shore',5.3,[[-1070,159]]);
    joins(8,b,'Bluff Road',4.8,[[-1170,-347]]);
    joins(b,9,'Breakwater Trail',4.2,[[-1115,-1120]]);
  }else if(id===2){
    let a=add(2050,-480,'Glacier Overlook');
    joins(3,a,'East Col',4.2,[[1930,-1200],[1800,-990],[2110,-823],[1830,-656]]);
    joins(a,4,'Avalanche Gallery',4.4,[[1990,-233],[1700,-166]],{bore:[104,292]});
  }else if(id===3){
    let a=add(-1460,-855,'Wadi Camp'),b=add(-992,-1650,'Falcon Dunes');
    joins(8,a,'Wadi trail',4.2,[[-1600,-205],[-1700,-563]],{track:'dirt'});
    joins(a,b,'Falcon Run',4.2,[[-1060,-1165],[-1310,-1425]],{track:'dirt'});
    joins(b,2,'Oasis Road',5.2,[[-668,-1740]]);
    edges[2].viaduct=[310,1270];
  }
}
function districtOf(x,z){
  if(id!==10) return map[0];
  if(x<-1180) return z<0?'Bandra · Mumbai':'Worli · Mumbai';
  if(x<-460) return z<-910?'Khalapur':'Navi Mumbai';
  if(z>870 && x<1690) return 'Rural Maharashtra';
  if(x<1190) return z<-960?'Lonavala':'Western Ghats';
  return z<-810?'Talegaon':'Pune';
}
// Dedicated illustrated atlas relief. Generated from the same road and coastline data.
function regionCover(){
  const before=[id,map,points,edges,roads,pois];
  id=10;map=maps[10];edges=[];roads={};indiaRoads();
  let c=document.createElement('canvas');c.width=1280;c.height=720;
  const x=c.getContext('2d');
  x.translate(692,331);x.scale(.256,.183);
  for(let i=-2800;i<2400;i+=21)for(let j=-1900;j<2200;j+=29){
    const coast=coastOfIndia(i,j),h=maharashtraHeight(i,j),k=maharashtraHeight(i+17,j+23)-h;
    x.fillStyle=coast<0?'#125674':'hsl('+(144-h*.31)+',28%,'+cl(26+h*.14+k*.9,11,75)+'%)';
    x.fillRect(i,j,22,30);
  }
  for(let e of edges){
    x.beginPath(); for(let p of e.ps)x.lineTo(p.x,p.z);
    x.strokeStyle=e.w>=8?'#ffd596':'#e0ead1a6';x.lineWidth=e.w>=8?12:6;x.stroke();
  }
  for(let i of [0,10,4,16]){let p=points[i];x.fillStyle='white';x.beginPath();x.arc(p.x,p.z,24,0,PI*2);x.fill()}
  trackStills[10]=c.toDataURL('image/jpeg',.9);
  [id,map,points,edges,roads,pois]=before;
}

;
