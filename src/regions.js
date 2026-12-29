// Preserve original location keys in the save, with one road graph per destination.
function laneHand(){return id===4?1:-1}
function smoothBand(t){t=cl(t);return t*t*(3-2*t)}
function tunnelAt(e,s){return !!e?.bore&&s>e.bore[0]&&s<e.bore[1]}
function districtOf(x,z){
 if(id===0)return x>780?'Palm Esplanade':z< -675?'North Shore':x< -790?'West End':'Civic Quarter';
 if(id===4)return z< -1000?'Snowline':x< -920?'Cedar Hollow':z>770?'Alpine Meadow':'River Gorge';
 return x< -840?'Devrai':z< -850?'Kotra Hills':x>850?'Cane Valley':'Sonwadi';
}
function riverAxis(x){
 return id===0?-565+72*sin(x*.0027):id===4?-260+145*sin(x*.0036)+41*sin(x*.009):-530+92*cos(x*.005);
}
function river(x,z){
 const d=abs(z-riverAxis(x));
 if(id===0)return min(1185+46*sin(z*.0024)-x,d-76);
 if(id===4)return min(d-17,(hypot((x+520)/252,(z+245)/209)-1)*220,abs(x-1880+123*cos(z*.004))-13);
 return min(d-22,(hypot((x-1150)/178,(z-1056)/140)-1)*152);
}
function sea(){return 0}
function ground(x,z){
 if(id===0){
   const coast=smoothBand((1190-x)/250);
   return 1.8+coast*(4.8+1.2*cos(z*.005))+smoothBand((-x-640)/1300)*(25+6*sin(z*.004));
 }
 if(id===4){
   const rise=smoothBand((-z-300)/1800);
   const valley=smoothBand(abs(z-riverAxis(x))/435);
   const ford=smoothBand((176-abs(x-250))/87)*(1-smoothBand((abs(z-riverAxis(x))-18)/95));
   return mix(4.9+valley*(14+174*rise+9*sin(x*.0037-z*.0017)+10*cos(x*.0021+z*.005)), -.142,ford);
 }
 return 5+smoothBand(abs(z-riverAxis(x))/373)*(8+4*sin(z*.0041)+3*cos(x*.006)+55*smoothBand((-x-550)/1480));
}
function reliefNoise(x,z){
 let a=0,w=.53;
 for(let k=0;k<4;k++){
   a+=w*sin(x+.67*cos(z*.88))*cos(z+.56*sin(x));
   let X=x*1.71-z*1.03;x=X+1.13;z=z*1.92+X*.29+7;w*=.49;
 }
 return a;
}
function land(x,z){
 const r=near(x,z),edge=r.d-(r.e?.w||0),water=river(x,z);
 let base=ground(x,z)-.32;
 if(edge<4&&r.e){
   base+=arcBank(r.e,r.s)*((x-r.x)*-cos(r.ang)+(z-r.z)*sin(r.ang))*cl((4-edge)/4);
   base+=.281*smoothBand((edge+3.9)/3.9)*(1-smoothBand((edge-.86)/3.14));
 }
 if(r.e?.viaduct){
   const [a,b]=r.e.viaduct;
   base-=8*smoothBand(min(r.s-a,b-r.s)/88)*smoothBand((68-r.d)/37);
 }
 const biome=id===4?1:id===10?.26:.036;
 if(edge>3){
   const f=smoothBand((edge-3)/90);
   const mountains=(id===4?1:id===0?smoothBand((-x-1000)/840):smoothBand((-x-895)/960));
   const ridge=1-abs(reliefNoise(x*.008,z*.007)*1.61);
   base+=f*biome*(19*reliefNoise(x*.022,z*.026)+3.5*reliefNoise(x*.132,z*.17));
   base+=mountains*smoothBand((edge-25)/84)*(id===4?151:174)*ridge*ridge;
 }
 if(id===0&&x>1080&&z> -447)base=mix(base,max(.02,water*.036),smoothBand((x-1080)/64));
 const fade=smoothBand((water+min(12,id===4?7:12))/(id===0?35:25));
 return mix(id===4?-2.4:-5,base,fade);
}
function isFord(e,x,z){return !!e?.ford&&abs(z-riverAxis(x))<22}
function districtRoads(){
 let nodes=[],names=[];
 const mark=(x,z,label)=>{let i=nodes.length;nodes.push({x,z,i,links:[]});names.push(label);return i};
 function stations(rows){for(let [x,z,n] of rows)mark(x,z,n);points=nodes;pois=names}
 const join=(a,b,name,w,via=[],kind="road",limit=60,props={})=>
   Object.assign(link(a,b,via,w,kind),{name,limit},props);
 if(id===0){
   stations([[1010,1280,"Marina Garage"],[1010,360,"Seafront Fuel"],[1010,-280,"Palm Exchange"],[410,-280,"Centre Workshop"],[410,360,"Exchange Square"],[410,1280,"Beach Hotel"],[-175,1280,"Central Service"],[-175,360,"Arts District"],[-175,-280,"Civic Motors"],[-175,-1030,"Wheel Plaza"],[410,-1030,"Glass Pier"],[990,-1030,"North Beach"],[-825,-1030,"University"],[-825,-280,"Market Street"],[-825,360,"Grand Cinema"],[-825,1280,"West Rail"],[-1480,1280,"Freight Yard"],[-1480,360,"Hillside"],[-1480,-280,"West Hospital"],[-1480,-1030,"Stadium"],[875,-1640,"Harbour Point"],[-175,-1640,"Summit Mall"],[-1280,-1640,"Hill Park"],[70,1930,"South Bay"],[-1300,1900,"Container Port"]]);
   const rows=[[0,1,2,11],[5,4,3,10],[6,7,8,9],[15,14,13,12],[16,17,18,19]];
   rows.forEach((r,j)=>{for(let k=0;k<3;k++)join(r[k],r[k+1],["Palm Esplanade","Hotel Row","Festival Causeway","University Road","Western Express"][j],[9.4,6.4,9.2,5.1,8.8][j],[],"road",j===4?100:60,j===4&&k===0?{viaduct:[110,772]}:{})});
   for(let j=0;j<4;j++)for(let k=0;k<4;k++)join(rows[j][k],rows[j+1][k],["South Gate","Civic Avenue","River Walk","North Quay"][k],k===1?7.85:5.5,[],"road",50);
   join(11,20,"Cliff Drive",5,[[1007,-1310]]);join(20,21,"Skyway",8.6,[[478,-1840]],"road",95);
   join(21,22,"Ridge Boulevard",8.6,[[-743,-1750]],"road",95,{bore:[300,662]});
   join(22,19,"Summit Lane",5,[[-1540,-1400]]);join(21,9,"Vista Road",6.6);
   join(0,23,"Pavilion Loop",6,[[889,1660],[520,1870]]);join(23,24,"South Bay Link",7);
   join(24,16,"Dock Street",5.7,[[-1540,1670]]);join(6,23,"Railway Road",5.2);
 }else if(id===4){
   stations([[250,1810,"Meadow Garage"],[250,900,"Ranger Fuel"],[850,740,"Birch Farm"],[1180,1450,"Forest Workshop"],[675,1960,"Lupine Meadow"],[1590,0,"Stone Ford"],[1370,-930,"Summit Service"],[655,-1650,"Eagle Crag"],[-440,-1710,"Alpine Motors"],[-1440,-1330,"Cedar Hollow"],[-1680,-360,"Whitewater"],[-1490,810,"Fallen Pines"],[-787,1650,"Hiking Lodge"],[-890,398,"Lake South"],[-830,-826,"Glacial Lake"],[250,58,"Shallow Crossing"],[250,-796,"River Camp"],[871,-540,"Old Mine"]]);
   join(0,1,"Alpine Approach",5,[[145,1590],[280,1355],[174,1120]]);
   join(1,2,"Birch Road",4.6,[[467,766],[625,813]]);
   join(2,3,"Ridge Track",4.6,[[1161,893],[1035,1154]],"dirt",40);
   join(3,4,"Crest Road",4.4,[[1227,1780],[940,1840]]);
   join(4,0,"Flower Field Road",4.2,[[464,1880]]);
   join(2,5,"Granite Run",4.5,[[1326,610],[1420,324]],"dirt",40);
   join(5,6,"Pine Bridge",4.3,[[1633,-378],[1650,-739]],"dirt",40,{wood:true});
   join(6,7,"Needle Pass",4.6,[[1550,-1230],[1210,-1550],[1290,-1780],[906,-1715]]);
   join(7,8,"Skyline Traverse",5.1,[[414,-1420],[-5,-1710],[-237,-1470]]);
   join(8,9,"North Face",4.8,[[-951,-1920],[-1110,-1570]],"road",65,{bore:[179,347]});
   join(9,10,"Timberline",4.3,[[-1718,-1110],[-1470,-908],[-1800,-680]],"dirt",40,{wood:true});
   join(10,11,"Ravine",4.45,[[-1774,6],[-1531,243],[-1730,451]],"dirt",45);
   join(11,12,"Cedar Trail",4.6,[[-1310,1180],[-1030,1260]],"dirt",45);
   join(12,0,"Lodge Way",5,[[-512,1802],[-134,1694]]);
   join(11,13,"Roots Track",4.55,[[-1165,827]],"dirt",45);
   join(13,14,"Log Bridge",4.5,[[-995,80],[-968,-517]],"dirt",45,{wood:true});
   join(14,8,"Moraine",4.1,[[-793,-1210]],"dirt",40);
   join(14,16,"Lakeshore",4.4,[[-518,-623],[-104,-923]],"road",50);
   join(1,15,"Pine Cut",4.4,[[125,732],[317,378]],"dirt",45);
   join(15,16,"Water Crossing",4.7,[],"dirt",25,{ford:true});
   join(16,17,"Fern Trail",4.6,[[570,-749]],"dirt",35);
   join(17,6,"Quarry Climb",4.8,[[914,-817]],"dirt",45);
   join(16,7,"Scree Route",4.5,[[209,-1060],[473,-1167]],"dirt",35);
   join(15,13,"Riverside Track",4.4,[[-146,112],[-516,195]],"dirt",35);
 }else{
   stations([[-180,1420,"Sonwadi Garage"],[-180,610,"Market Fuel"],[420,370,"Gram Panchayat"],[565,1320,"Farm Workshop"],[175,1810,"Temple Gardens"],[1530,1430,"Sugar Mill"],[1750,440,"Kisan Service"],[1690,-940,"Dam View"],[860,-1470,"Patil Motors"],[-160,-1290,"Hill Temple"],[-1250,-1560,"Kotra"],[-1840,-442,"Devrai Bridge"],[-1350,640,"Dairy"],[-970,1510,"Orchards"],[-757,-78,"Hillside Villas"],[210,-156,"School Road"],[1040,-58,"Cane Fields"],[-1055,-875,"Waterworks"],[-470,988,"Weekly Bazaar"],[1008,1669,"Sports Club"]]);
   join(0,1,"Sonwadi Main Road",5.6,[[-210,1155],[-134,898]]);
   join(1,2,"Market Road",4.9,[[75,437]]);join(2,3,"Mandir Road",4.4,[[476,683],[381,1064]]);
   join(3,4,"Garden Lane",4.7,[[516,1647]]);join(4,0,"Village Road",5);
   join(3,19,"Club Drive",5.3,[[780,1423]]);join(19,5,"Mill Lane",5,[[1320,1671]]);
   join(5,6,"Pond Road",4.8,[[1678,1111],[1487,834]],"dirt",40);
   join(6,7,"Deccan Road",6.2,[[1540,-82],[1758,-631]]);
   join(7,8,"Dam Road",5,[[1342,-1070],[1142,-1367]]);
   join(8,9,"State Highway",6.6,[[434,-1201]],"road",80);
   join(9,10,"Hill Road",4.7,[[-648,-1187],[-825,-1487]]);
   join(10,11,"Ghats",4.4,[[-1550,-1455],[-1717,-1010],[-1549,-788]],"dirt",40);
   join(11,12,"Milk Route",4.7,[[-1722,21],[-1540,252]]);
   join(12,13,"Farm Road",4.1,[[-1138,908],[-1195,1273]],"dirt",35);
   join(13,0,"Orchard Road",4.6,[[-621,1495]]);
   join(14,17,"Stream Road",4.8,[[-1040,-397]]);join(17,10,"Reservoir Trail",4.2,[],"dirt",35);
   join(14,12,"West Pasture",4.4,[[-1064,282]],"dirt",40);
   join(14,1,"Villa Avenue",5,[[-566,201],[-454,462]]);
   join(14,15,"School Bus Route",4.7,[[-331,-64]]);
   join(15,2,"College Road",4.8);join(15,9,"Temple Bridge",4.65,[[6,-495],[130,-878]]);
   join(15,16,"Cane Cart Road",4.1,[[636,-71]],"dirt",35);
   join(16,6,"Pump Road",4.1,[[1444,90]],"dirt",40);
   join(16,8,"Irrigation Trail",4.15,[[884,-535],[989,-967]],"dirt",35);
   join(13,18,"Bazaar Trail",4.3,[],"dirt",35);join(18,1,"Tea Lane",4.1);
 }
}
