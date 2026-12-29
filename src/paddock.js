// Original, single-weight automotive symbols on a 32 unit grid.
const symbols={
  left:'M16 6 5 16l11 10V19h11v-6H16Z',
  right:'M16 6l11 10-11 10v-7H5v-6h11Z',
  gas:'M12 3h9q3 0 3 3l-2 21q0 2-3 2H9q-2 0-2-2L9 6q0-3 3-3ZM13 8l-1 15m5-15-1 15m5-15-1 15',
  brake:'M5 9h22l2 13-3 2H6l-3-2ZM9 13l-1 7m6-7-1 7m6-7-1 7m6-7-1 7',
  hand:'M25 16a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM6 6Q-2 16 6 26M26 6q8 10 0 20M14 21V11h3a3 3 0 1 1 0 6h-3',
  nitro:'M13 8V4h6v4m-8-5h10M9 12q0-4 7-4t7 4v13q0 3-3 3h-8q-3 0-3-3ZM17 12l-4 6h6l-4 6',
  up:'M6 19l10-10 10 10M16 12v15M9 4h14',
  down:'M6 13l10 10 10-10M16 20V5M9 28h14',
  lamps:'M17 8q11 0 11 8t-11 8q-5-8 0-16ZM3 11l8-2M3 16l8-2M3 21l8-2M3 26l8-2',
  camera:'M4 10h6l2-4h8l2 4h6v16H4ZM21 17a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM25 13h.2',
  rear:'M16 7V4m-9 4h18q3 0 4 4l-2 9q0 3-4 3H9q-4 0-4-3l-2-9q0-4 4-4ZM10 19l4-4-4-4m5 4h5q4 0 4 4',
  recover:'M5 14a11 11 0 1 1 2 9M5 6v9h9M11 19l2-5h6l2 5v2H11Zm2 2v1m6-1v1',
  map:'M4 7l8-3 8 3 8-3v21l-8 3-8-3-8 3ZM12 4v21M20 7v21',
  horn:'M4 12h7l8-6v20l-8-6H4ZM23 12q4 4 0 8M26 8q8 8 0 16',
  full:'M4 12V5h8m8 0h8v7M4 20v7h8m8 0h8v-7',
  pause:'M9 6h4v20H9ZM19 6h4v20h-4Z',
  cruise:'M4 23a13 13 0 1 1 24 0M16 21l8-10M16 8v2M8 12l2 2m3 8a3 3 0 1 1 6 0 3 3 0 1 1-6 0Z',
  more:'M4 9h4m6 0h14M4 16h14m6 0h4M4 23h4m6 0h14M14 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm-10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  wheel:'M29 16a13 13 0 1 1-26 0 13 13 0 1 1 26 0ZM3 13q13-4 26 0M4 17q9 0 10 11M28 17q-9 0-10 11M19 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  race:'M6 29V4m1 1q5-4 11 0t9 0v13q-5 4-10 0T7 18M8 11q5-4 10 0t9 0M13 4v12M21 7v12',
  garage:'M3 27V11l13-7 13 7v16M8 27V13h16v14M8 17h16M8 21h16M8 25h16',
  trophy:'M9 4h14v8q0 8-7 8t-7-8ZM16 20v7m-6 1h12M9 7H4q0 9 6 9M23 7h5q0 9-6 9',
  play:'M9 5v22l17-11Z',
  wrench:'M26 4l-5 5 2 3 5-5q3 10-8 11L10 28a4 4 0 0 1-6-6l10-10Q14 2 26 4Z',
  car:'M4 21v-6l3-2 3-7h12l3 7 3 2v6ZM7 13h18M8 21v4H5v-4m22 0v4h-3v-4M7 17h4m10 0h4',
  gamepad:'M6 10q1-4 5-3l5 1 5-1q4-1 5 3l3 12q-2 6-8-1H11q-6 7-8 1ZM8 14h6m-3-3v6m9-2h.5m3-3h.5',
  keys:'M3 7h26v18H3ZM8 12h1m3 0h1m3 0h1m3 0h1m3 0h1M8 16h1m3 0h1m3 0h1m3 0h1m3 0h1m-14 4h11',
  water:'M16 3Q7 15 7 20a9 9 0 0 0 18 0Q25 15 16 3ZM12 21q1 3 4 3',
  temp:'M13 17V6a3 3 0 1 1 6 0v11a6 6 0 1 1-6 0ZM16 21v-9M23 7h3m-3 5h2',
  fuel:'M6 27V5h14v22M3 27h20M10 9h6v6h-6Zm10 8h2q2 0 2 2v4q0 3 3 2V12l-4-4',
  switch:'M6 14a10 10 0 0 1 17-5l3 4m0-8v8h-8m8 5a10 10 0 0 1-17 5l-3-4m0 8v-8h8'
};
function glyph(name){
 return '<svg class="symbol" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[name]+'"/></svg>';
}
function iconKey(name,label,attrs,classes=''){
  return '<button type="button" class="ikey '+classes+'" title="'+label+'" aria-label="'+label+'" '+attrs+'>'+glyph(name)+'</button>'
}
const speedUnit=()=>save.pro.imperial?'MPH':'KM/H',
  shownSpeed=v=>Math.round(v*(save.pro.imperial?.621371:1));
const lookAround={active:false,id:null,azimuth:0,pitch:0};
let activeDevice=touchDevice?'touch':'keyboard',padView=false;
function changeDevice(device){
  if(activeDevice===device)return;
  activeDevice=device;
  if(save.touch!==0||page!=='drive')return;
  if(device!=='touch')clearTouches();
  ui.dataset.input=touchOn()?'touch':'keyboard';
  let slot=$('controlSlot');
  if(slot)slot.innerHTML=inputs();
}
function drivePad(){
  if(!touchOn())return '';
  const mode=save.pro.steering;
  let steering=mode===1||mode===2
    ?'<div class="stickSlot '+(mode===2?'wheelPad':'')+'" id="stickSlot" role="slider" aria-label="Steering"><b></b><i></i><b></b>'+(mode===2?glyph('wheel'):'')+'</div>'
    :iconKey('left','Steer left','data-k="KeyA"')+iconKey('right','Steer right','data-k="KeyD"');
  const gears=options.manual?iconKey('down','Shift down','data-gear="-1"')+iconKey('up','Shift up','data-gear="1"'):'';
  return '<div class="mobileDrive '+(save.lefty?'invert':'')+'" style="--ps:'+ [.87,1,1.14][save.padSize]+'"><div class="steerSet"><div class="accAux">'+
    iconKey('hand','Handbrake','data-k="Space"')+gears+'</div><div class="accBase">'+steering+
    '</div></div><div class="pedals"><div class="accAux">'+iconKey('cruise','Cruise throttle','id="cruiseBtn" data-cruise="1" aria-pressed="false"')+
    iconKey('nitro','Nitrous','data-k="ShiftLeft"','nosKey')+'</div><div class="accBase">'+
    iconKey('brake','Brake or reverse','data-k="KeyS"','brakeKey')+iconKey('gas','Accelerate','data-k="KeyW"','gasKey')+'</div></div></div>';
}
function cockpitTools(){
  return '<div class="tools">'+
    iconKey('more','Driving controls','data-a="tools" aria-expanded="false"')+
    iconKey('camera','Camera','data-a="cam"')+
    iconKey('rear','Hold for rear view','data-k="KeyB"')+
    iconKey('map','Route map','data-a="page" data-n="gps"')+
    iconKey('pause','Pause','data-a="page" data-n="pause"','pauseKey')+
    '</div><div id="quickTray" hidden>'+
    iconKey('left','Left indicator','data-a="turn" data-n="-1"')+
    iconKey('right','Right indicator','data-a="turn" data-n="1"')+
    iconKey('lamps','Headlights','data-a="lights"')+
    iconKey('horn','Horn','data-a="horn"')+
    iconKey('recover','Return to road','data-a="recover"')+
    iconKey('full','Toggle fullscreen','data-a="fullscreen"')+
    '</div>';
}
function turnSignal(s){
 signalMode=signalMode===s?0:s;
 player.cancelSignal=false;
 if(audio&&A)fxTone(690,411,.056);
 for(let b of ui.querySelectorAll('[data-a=turn]'))b.classList.toggle('active',+b.dataset.n===signalMode);
}
function driverTools(a,n){
  if(a==="articulate"&&(n==="doors"||n==="hood")){
    displayPanels[n]=!displayPanels[n];
    const button=ui.querySelector('[data-a=articulate][data-n='+n+']');
    if(button){button.textContent=(displayPanels[n]?"Close ":"Open ")+n;button.classList.toggle("on",displayPanels[n])}
    if(displayPanels[n]){inspect="orbit";autoSpin=false;spin=n==="hood"?.68:1.07;liftCam=n==="hood"?2.48:1.65;distanceCam=7.8}
    cue();return true;
  }
  if(a==='tools'){
    let tray=$('quickTray');tray.hidden=!tray.hidden;ui.classList.toggle('trayOpen',!tray.hidden);
    ui.querySelector('[data-a=tools]').setAttribute('aria-expanded',!tray.hidden);return true;
  }
  if(a==='turn'){turnSignal(+n);return true}
  if(a==='horn'){horn();return true}
  if(a==='openPhoto'){resumeWorld=true;start(0);act('page','photo');return true}
  if(a==='customize'){tab='body';act('page','garage');return true}
  if(a==='tourIndia'){inspectRegion(10);page='worlds';drawUI();return true}
  if(a==='relief'){save.pro.relief=!save.pro.relief;keep();largeNav();return true}
  if(a==='routeType'){save.scenic=!save.scenic;keep();guide=null;largeNav();return true}
  if(a==='repairGarage'){
    if(game)resetMechanical(player);
    let parked=save.parking[id];
    if(parked){Object.assign(parked,{engine:100,suspension:100,damage:0,align:0,temperature:78,coolant:1,tire:100,hydraulic:1,crush:[0,0,0,0],corners:[0,0,0,0],dents:[]})}
    keep();drawUI();return true
  }
  return false;
}
// Controller and touch input can change mid-session without resetting the race.
document.addEventListener('pointerdown',e=>{
  if(switching)return;
  if(e.pointerType==='touch'||e.pointerType==='pen')changeDevice('touch');
  if(page!=='drive'||e.target.closest('button,.mobileDrive,.stickSlot,.gpsPod,#quickTray,.telemetry,.raceLine'))return;
  if(lookAround.id!=null)return;
  Object.assign(lookAround,{id:e.pointerId,x:e.clientX,y:e.clientY,active:false});
},true);
window.addEventListener('pointermove',e=>{
  if(page!=='drive'||lookAround.id!==e.pointerId)return;
  const k=save.pro.cameraGain,dx=e.clientX-lookAround.x,dy=e.clientY-lookAround.y;
  if(abs(dx)+abs(dy)>4)lookAround.active=true;
  lookAround.azimuth=dx*.011*k;lookAround.pitch=cl(dy*.015*k,-1.42,3.65);
});
for(const ev of ['pointercancel','pointerup','lostpointercapture','blur'])window.addEventListener(ev,e=>{
  if(ev==='blur'||lookAround.id===e.pointerId){lookAround.id=null;lookAround.active=false}
},true);
function paddockHome(){
  let c=cars[save.car],platform=buildSpec(save.car);
  let daily=save.pending?['Race bonus','Choose a reward','page','profile']:
    save.login!==today()?['Daily check-in','Collect 100 CR','login','']:['Daily challenge',save.day===today()?'Victory claimed':'Win an event · 150 CR','page','events'];
  const nav=(icon,label,a,n='',highlight='')=>btn(glyph(icon)+'<b>'+label+'</b><i></i>',a,n,highlight);
  return '<div class="paddock"><div class="launchGrid"><div class="countryTag"><i></i>'+map[1]+'</div><h1>'+map[0]+'</h1>'+
    '<div class="sessionConditions"><b>'+times[time]+'</b> / '+weatherNames[weather]+' 　·　 '+(laneHand()<0?'Left':'Right')+'-hand traffic</div>'+
    '<div class="launchLinks">'+nav('play',save.parking[id]?'Continue driving':'Free roam','continue','','ignite')+
    nav('race','Race events','page','events')+nav('map','World map','page','worlds')+nav('garage','Garage','page','garage')+
    '</div></div><div class="modelPlate"><small>'+c[1]+'　/　'+hpOf(platform)+' HP</small><strong>'+c[0]+'</strong>'+
    '<div>'+btn(glyph('wrench')+' Customize','customize')+btn(glyph('camera')+' Photo mode','openPhoto')+'</div></div></div>'+
    '<footer class="pitStrip">'+btn('<small>Regional event</small><b>'+signature[id].name+'</b>','choose',17)+
    btn('<small>Career　'+seq(save.series.length)+' / 11</small><b>'+(save.series.length===11?'Tour complete':signature[tourOrder[save.series.length]].name)+'</b>','page','tour')+
    btn('<small>'+daily[0]+'</small><b>'+daily[1]+'</b>',daily[2],daily[3])+
    btn('<small>'+ (id===10?'Discoveries　'+save.seen[id].length+' / '+points.length:'New destination')+'</small><b>Indian Grand Tour</b>','tourIndia','','indiaPromo')+'</footer>';
}
function statusHUD(p){
  let t=Math.round(p.temperature??78);
  const val=(n,x,u='%',warning=x<25)=>'<span class="'+(warning?'warn':'')+'">'+glyph(n)+'<b>'+Math.round(x)+u+'</b></span>';
  return val('fuel',p.fuel)+val('car',100-p.damage)+val('temp',t,'°C',t>=108);
}
// Build the cover on demand for existing careers outside Maharashtra.
if((save.lastMap??10)===10)regionCover();

;
