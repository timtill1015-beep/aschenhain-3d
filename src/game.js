import * as T from '../vendor/three.module.js';
import { buildTerrain } from './terrain.js?v=015';
import { buildRuins } from './ruins.js';
import { makeHero, makeGuard } from './actors.js';
import { makeEffects } from './effects.js';
import { setupUI } from './ui.js';
import { buildCourt } from './court.js';
import { relicSites,buildRelics,floodGlyphs } from './relics.js?v=014';
import { caveLayout,caveEntrance,buildCave } from './cave.js';

const canvas=document.getElementById('game'), TAU=Math.PI*2;
const touch=matchMedia('(pointer:coarse)').matches;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const approach=(a,b,k)=>a+(b-a)*k;
const angle=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
const XZ=(x,z)=>new T.Vector2(x,z);
const RENOWN=[
 {x:-31,z:11,name:'Schrein der Dornen',history:'Das Holz behielt den ersten Funken.',color:0x9fe5bc},
 {x:31,z:1,name:'Schrein der Glut',history:'Tief unter der Asche schlägt noch ein Herz.',color:0xf5bd77},
 {x:-27,z:-34,name:'Schrein des Echos',history:'Die Steine haben deinen Namen behalten.',color:0x91d9f3}
];
const GATE={x:0,z:-52},HOME={x:0,z:48};
const GUARDS=[
 [-30,14,0],[-34,7,0],[32,5,1],[26,-4,1],[-28,-30,2]
];
function land(x,z){
 const valley=-51+5*Math.sin(z*.054)+2*Math.sin(z*.126+.8);
 const channel=1.5*Math.exp(-((x-valley)**2)/24);
 const hills=.54*Math.sin(x*.077+z*.051)*Math.cos(z*.105)+.47*Math.sin(z*.062-.2)+.32*Math.cos(x*.139-z*.126);
 const knoll=1.16*Math.exp(-((x+29)**2+(z+34)**2)/250)+.76*Math.exp(-((x-26)**2+(z+4)**2)/245);
 const temple=.80*Math.exp(-((x/17)**2+((z+52)/13)**2));
 const surface=hills+knoll+temple-channel;
 // Flatten only the building pad, then blend back into the hillside.
 const r=Math.hypot((x-GATE.x)*.66,z-GATE.z);
 return approach(.86,surface,T.MathUtils.smoothstep(r,3.8,11));
}
function errorScreen(){
 const error=document.createElement('p');error.className='webgl-error';error.setAttribute('role','alert');
 error.textContent='Aschenhain braucht einen Browser mit WebGL 2 und aktivierter Grafikbeschleunigung.';
 Object.assign(error.style,{position:'fixed',bottom:'1rem',left:'1rem',right:'1rem',zIndex:'100',padding:'1rem',borderRadius:'.7rem',background:'#301b19',color:'#ffe5c0'});
 document.body.append(error);
 for(const id of ['start-game','continue-game','restart-game','trial-game','practice-game']){const el=document.getElementById(id);if(el)el.disabled=true}
}
let renderer;
try{
 renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
}catch(e){errorScreen();throw e;}
renderer.setClearColor(0x20343b);
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=false;
const scene=new T.Scene(),fog=new T.FogExp2(0x395b59,.0245);
scene.background=new T.Color(0x395b59);scene.fog=fog;
const ambient=new T.HemisphereLight(0xc7e4f0,0x594034,1.40);
const key=new T.DirectionalLight(0xffd18e,3.35);key.position.set(-18,20,-11);
const rim=new T.DirectionalLight(0x8ac9f5,.77);rim.position.set(13,15,-26);
scene.add(ambient,key,rim);
const camera=new T.PerspectiveCamera(54,1,.25,112);
const relics=relicSites(),cavePoints=caveLayout();
const world=buildTerrain(T,scene,land,{lite:touch,extraSites:[...relics,cavePoints.entrance],warmth:{x:5.35,z:43.7}})||{},ruins=buildRuins(T,scene,land)||{};
const sidePlaces=buildRelics(T,scene,land,relics);
const floodIndex=relics.findIndex(p=>p.puzzle==='flood'), floodSigns=floodGlyphs(relics[floodIndex]);
const floodOrder=[0,1,2], floodProgress=[];
const mineMouth=caveEntrance(T,scene,land,cavePoints.entrance);
const effects=makeEffects(T,scene,land);
const ui=setupUI(),input=ui.input;
const runeSpots=RENOWN;
const actor=makeHero(T);
scene.add(actor.object);
const parryRing=new T.Mesh(new T.RingGeometry(.58,.65,36,1,-1.34,2.68),new T.MeshBasicMaterial({color:0x9fe5f5,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
parryRing.rotation.set(-Math.PI*.5,0,Math.PI*.5);
parryRing.visible=false;actor.object.add(parryRing);
const guards=GUARDS.map(([x,z,rune],i)=>{
 const body=makeGuard(T);
 const g={body,x,z,homeX:x,homeZ:z,rune,hp:i===4?4:3,maxHp:i===4?4:3,angle:i*.65,mode:'watch',hold:0,wound:0,walk:false};
 scene.add(body.object);return g;
});
const keeper=makeGuard(T,true);
const BOSS={x:0,z:-45.3,hp:7,maxHp:7,mode:'dormant',hold:0,wound:0,turn:0,angle:0,markX:0,markZ:0,attack:'wave',duration:1};
keeper.object.scale.setScalar(1.42);keeper.object.visible=false;scene.add(keeper.object);
const bossMark=new T.Mesh(new T.RingGeometry(.92,1,48),new T.MeshBasicMaterial({color:0xff784d,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
bossMark.visible=false;bossMark.frustumCulled=false;scene.add(bossMark);
const bossPulse=new T.Mesh(new T.RingGeometry(.92,1,48),new T.MeshBasicMaterial({color:0xffb673,side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
bossPulse.visible=false;bossPulse.frustumCulled=false;scene.add(bossPulse);
const ringBase=Array.from(bossMark.geometry.attributes.position.array);
function projectRing(mesh,x,z,r,offset){
 const a=mesh.geometry.attributes.position;
 for(let i=0;i<a.count;i++){
  const px=x+r*ringBase[i*3],pz=z-r*ringBase[i*3+1];
  a.setXYZ(i,px,land(px,pz)+offset,pz);
 }
 a.needsUpdate=true;
}
let lastBossRing='';
const questSeals=new T.Group();scene.add(questSeals);
const sealGeo=new T.RingGeometry(.20,.24,32);
const sealMat=new T.MeshBasicMaterial({color:0xeba76b,side:T.DoubleSide,transparent:true,opacity:.81,depthWrite:false});
for(const g of guards){
 const mesh=new T.Mesh(sealGeo,sealMat);
 mesh.rotation.x=-Math.PI*.5;mesh.visible=false;
 questSeals.add(mesh);g.warning=mesh;
}
const heroShadow=new T.Mesh(new T.PlaneGeometry(1.7,1.45),new T.MeshBasicMaterial({map:radial(0x000000),color:0xffffff,transparent:true,opacity:.52,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
heroShadow.rotation.x=-Math.PI/2;scene.add(heroShadow);
const targetGlow=new T.Mesh(new T.RingGeometry(.54,.62,32),new T.MeshBasicMaterial({color:0xf1c189,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));
targetGlow.rotation.x=-Math.PI/2;targetGlow.visible=false;scene.add(targetGlow);
function radial(hex){
 const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');
 const h=hex.toString(16).padStart(6,'0');
 const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16);
 const grad=ctx.createRadialGradient(32,32,1,32,32,30);
 grad.addColorStop(0,`rgba(${r},${g},${b},.95)`);
 grad.addColorStop(.4,`rgba(${r},${g},${b},.38)`);
 grad.addColorStop(1,`rgba(${r},${g},${b},0)`);
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
const camp={x:5.35,z:43.7};
camp.y=land(camp.x,camp.z);
effects.camp?.(camp.x,camp.y,camp.z);
const campModel=new T.Group();campModel.name='Kohlenwacht · letztes Lager';campModel.position.set(camp.x,camp.y,camp.z);scene.add(campModel);
const stoneG=new T.DodecahedronGeometry(.42,0),stoneM=new T.MeshStandardMaterial({color:0x627171,roughness:.92}),stm=new T.InstancedMesh(stoneG,stoneM,12),vm=new T.Object3D();
for(let i=0;i<12;i++){
 const a=i/12*TAU;
 vm.position.set(Math.cos(a)*1.20,.12+.04*Math.sin(i*2),Math.sin(a)*1.18);vm.rotation.set(i*.89,a,i*.51);
 vm.scale.set(1+.12*Math.sin(i*4),.62,1);vm.updateMatrix();stm.setMatrixAt(i,vm.matrix);
 stm.setColorAt(i,new T.Color(i%3===0?0xcfb992:0x909a96));
}
campModel.add(stm);
const woodM=new T.MeshStandardMaterial({color:0x342824,roughness:1}),log=new T.InstancedMesh(new T.CylinderGeometry(.13,.21,1.34,6),woodM,5);
for(let i=0;i<5;i++){
 vm.position.set(Math.sin(i*2)*.22,.19+i*.045,Math.cos(i*2)*.16);vm.rotation.set(Math.PI/2,.27,i*1.72);vm.scale.setScalar(1);
 vm.updateMatrix();log.setMatrixAt(i,vm.matrix);
}
campModel.add(log);
const emberMaterial=new T.MeshBasicMaterial({color:0xff9a38}),fire=new T.Mesh(new T.OctahedronGeometry(.62,0),emberMaterial);
fire.position.set(.03,.76,0);fire.scale.set(.57,1.27,.52);campModel.add(fire);
const heart=new T.Mesh(new T.OctahedronGeometry(.34,0),new T.MeshBasicMaterial({color:0xffe6a3}));
heart.position.set(-.05,.51,.02);heart.scale.set(.48,1.34,.48);campModel.add(heart);
const halo=new T.Sprite(new T.SpriteMaterial({map:radial(0xffa151),blending:T.AdditiveBlending,transparent:true,opacity:.46,depthWrite:false}));
halo.scale.set(4.2,4.2,1);halo.position.y=.74;campModel.add(halo);
const fireLight=new T.PointLight(0xffa45d,26,10,1.65);fireLight.position.y=.9;campModel.add(fireLight);
const woodT=new T.MeshStandardMaterial({color:0x574436,roughness:.93});
const poles=new T.InstancedMesh(new T.BoxGeometry(.125,1.7,.125),woodT,8),cages=new T.InstancedMesh(new T.BoxGeometry(.20,.36,.19),woodT,8);
const gems=new T.InstancedMesh(new T.OctahedronGeometry(.18,0),new T.MeshBasicMaterial({color:0xffba70}),8);
for(const [i,[x,z]] of [[-2.7,38],[2.5,26],[-16,22],[22,3],[-30,-14],[24,-25],[-10,-43],[4.0,-48]].entries()){
 const y=land(x,z);vm.rotation.set(0,i*.7,0);vm.scale.setScalar(1);
 vm.position.set(x,y+.83,z);vm.updateMatrix();poles.setMatrixAt(i,vm.matrix);
 vm.position.set(x,y+1.79,z);vm.updateMatrix();cages.setMatrixAt(i,vm.matrix);
 vm.scale.set(1.05,1.46,1.05);vm.updateMatrix();gems.setMatrixAt(i,vm.matrix);
}
scene.add(poles,cages,gems);

const player={
 x:HOME.x,z:HOME.z,y:land(HOME.x,HOME.z),angle:0,dx:0,dz:0,moving:false,
 attackAge:1,attackResolved:true,roll:0,rollX:0,rollZ:0,rollCD:0,hurt:0,stagger:0,
 hp:100,maxHp:100,parryTime:0,parryCD:0,counterTime:0,counterTarget:null,parryFlash:0,object:actor.object
};
const ORDER=[1,2,0];
let court=null,trial=null,cave=null;
const trialUnits=[];
const TRIAL_WAVES=[[[0,0,2],[-4,3,2]],[[0,-2,3],[-5,2,2],[5,2,2]],[[0,-5,4],[-6,0,3],[6,0,3],[0,2,3]]];
let trialDelay=0,practiceDodge=false;
const activeGuards=()=>state.chapter==='trial'?trialUnits:guards;
const state={chapter:'forest',constellation:[],relics:new Set(),discoveries:new Set(),trialWave:0,trialLeft:0,trialBest:0,practiceMode:false,practiceStep:0,practiceCue:'',mineLevers:new Set(),mineFound:false,mineLoot:false,hp:100,maxHp:100,nRunes:0,collected:new Set(),near:'',won:false,dead:false,opened:false,message:'',zone:'Die Kohlenwacht',quality:'Flüssig',started:false,guardLeft:guards.length,stamina:1,parryReady:1,counterReady:false,elapsed:0,bossMode:'dormant',bossHp:7,bossMax:7};
const metrics={draws:0,triangles:0,frameMs:0,dpr:1};
const vCam=new T.Vector3(),vLook=new T.Vector3();
const qualitys=['Flüssig','Sparsam','Scharf'];
let profile=0,dpr=1,framesLow=0,framesGood=0;
let messageT=0,finishT=0,cameraZoom=1,closest=null,updateHud=0;
const treeGrid=new Map();
for(const q of [...world.treeColliders||[],...sidePlaces.solids]){
 const key=6*Math.floor(q.x/6)+.001*Math.floor(q.z/6);
 if(!treeGrid.has(key))treeGrid.set(key,[]);
 treeGrid.get(key).push(q);
}
const SAVE='aschenhain.checkpoint.v1';
let checkpoint=readCheckpoint(), canSave=true;
function readCheckpoint(){
 try{
  const c=JSON.parse(localStorage.getItem(SAVE));
  if(!c||!Array.isArray(c.runes)||c.runes.length>3||new Set(c.runes).size!==c.runes.length||
     c.runes.some(i=>!Number.isInteger(i)||i<0||i>2)||(c.runes.length>0&&!c.runes.includes(c.last))||(!c.runes.length&&!(Array.isArray(c.relics)&&c.relics.length)&&c.mineLoot!==true)||!Number.isFinite(c.elapsed)||c.elapsed<0)return null;
  return c;
 }catch{return null;}
}
function clearCheckpoint(){
 checkpoint=null;state.hasCheckpoint=false;
 try{localStorage.removeItem(SAVE);}catch{}
}
function saveCheckpoint(i,inner=false){
 checkpoint={runes:[...state.collected],last:i,elapsed:state.elapsed,inner,relics:[...state.relics],discoveries:[...state.discoveries],mineLoot:state.mineLoot};
 state.hasCheckpoint=true;
 try{localStorage.setItem(SAVE,JSON.stringify(checkpoint));}catch{canSave=false;}
}
const atlas=document.getElementById('ash-map');
const svg=(kind)=>document.createElementNS('http://www.w3.org/2000/svg',kind);
const placeMarks=[],sideMarks=[];let mineMark;
const destination=document.getElementById('ash-destination');
const destinationInfo=document.getElementById('ash-destination-info');
const wayInk=document.getElementById('ash-atlas-waypoint');
const waypointList=[
 ...runeSpots.map((p,i)=>({...p,status:()=>state.collected.has(i)?'Rune geborgen':'Rune noch offen',hint:'Die Wächter beim Schrein binden seine Rune.'})),
 {...GATE,name:'Mondpforte',status:()=>state.opened?'Offen':state.nRunes+'/3 Runen',hint:'Drei Runen öffnen den Weg zum Mondhirsch.'},
 {...camp,name:'Kohlenwacht',status:()=>'',hint:'Am Feuer kannst du rasten und dich heilen.'},
 ...relics.map((p,i)=>({...p,status:()=>state.relics.has(i)?'Relikt geborgen':state.discoveries.has(i)?'Entdeckt':'Unerkundet',hint:p.puzzle?'Vor dem Altar stehen drei Wasserzeichen.':'Hier wartet ein Relikt. Beim Bergen erhältst du +8 Max-LP.'})),
 {...cavePoints.entrance,name:'Erlenstollen',visible:()=>state.mineFound,status:()=>state.mineLoot?'Wurzelherz geborgen':'Entdeckt',hint:'Im Stollen wartet ein Schleusenrätsel.'}
];
let waypoint=null,selectedTargetSignature='';
function drawWaypoint(){
 const selected=waypoint===null?null:waypointList[waypoint];
 const entries=waypointList.map((p,i)=>[i,p.name,p.status(),p.visible?.()??true]).filter(e=>e[3]);
 const signature=JSON.stringify(entries);
 if(signature!==selectedTargetSignature){
  selectedTargetSignature=signature;
  const auto=new Option('Automatisch: Hauptziel','');
  destination.replaceChildren(auto,...entries.map(([i,name,status])=>new Option(name+(status?' · '+status:''),String(i))));
 }
 destination.value=waypoint===null?'':String(waypoint);
 wayInk.setAttribute('visibility',selected?'visible':'hidden');
 if(selected){
  const [line,ring]=wayInk.children;
  for(const [key,value] of Object.entries({x1:player.x,z1:player.z,x2:selected.x,z2:selected.z}))line.setAttribute(key.replace('z','y'),value.toFixed(2));
  ring.setAttribute('cx',selected.x);ring.setAttribute('cy',selected.z);
  const meters=Math.round(Math.hypot(selected.x-player.x,selected.z-player.z));
  destinationInfo.textContent=meters+' m Luftlinie. '+selected.hint;
 }else destinationInfo.textContent='Wähle einen Ort, um ihn im Kompass zu markieren.';
}
destination.addEventListener('change',()=>{
 const next=destination.value===''?null:Number(destination.value);
 waypoint=next!==null&&waypointList[next]&&(waypointList[next].visible?.()??true)?next:null;
 drawWaypoint();
});
document.getElementById('ash-follow').addEventListener('click',()=>document.getElementById('map-back').click());
let atlasReady=false;
function buildAtlas(){
 // Paths and river come from the same world data as the playable terrain.
 const fmt=n=>n.toFixed(2), path=(x,z)=>fmt(x)+' '+fmt(z);
 document.getElementById('ash-atlas-trails').setAttribute('d',(world.trail||[]).map(([x,z,dx,dz])=>'M'+path(x,z)+'L'+path(x+dx,z+dz)).join(''));
 if(world.stream?.x)document.getElementById('ash-atlas-water').setAttribute('d',Array.from({length:74},(_,i)=>(i?'L':'M')+path(world.stream.x(-73+i*2),-73+i*2)).join(''));
 const trees=world.treeColliders||[],forest=document.getElementById('ash-atlas-forest');
 const treeInk=svg('path');
 treeInk.setAttribute('d',trees.filter((_,i)=>!(i%2)).map(({x,z})=>'M'+path(x-1,z+.8)+'l1 -2 1 2Z').join(''));
 treeInk.setAttribute('fill','#3a5443');forest.append(treeInk);
 for(const [k,p] of [...runeSpots,{...GATE,name:'Mondpforte',color:0xf9dda3},{...camp,name:'Kohlenwacht',color:0xf5bd77}].entries()){
  const tag=svg('g');tag.setAttribute('transform','translate('+path(p.x,p.z)+')');
  const mark=svg('path');mark.setAttribute('d',k===3?'M-3 2v-3L0-4l3 3v3Z':k===4?'M0-3 2.5 2h-5Z':'M0-2.8 2.8 0 0 2.8-2.8 0Z');
  mark.setAttribute('class','atlas-rune');mark.style.setProperty('--ink-marker','#'+p.color.toString(16));
  const label=svg('text');label.setAttribute('y',k===3?8:-5);label.textContent=p.name.replace('Schrein der ','').replace('Schrein des Echos','Echo');
  tag.append(mark,label);document.getElementById('ash-atlas-places').append(tag);placeMarks.push(mark);
 }
 for(const p of relics){
  const tag=svg('g');tag.setAttribute('transform','translate('+path(p.x,p.z)+')');
  const label=svg('text');label.setAttribute('y','-4');label.textContent=p.name;
  const dot=svg('circle');dot.setAttribute('r','2.05');dot.setAttribute('class','atlas-side');
  tag.append(dot,label);document.getElementById('ash-atlas-places').append(tag);sideMarks.push([tag,dot]);
 }
 mineMark=svg('g');mineMark.setAttribute('transform','translate('+path(cavePoints.entrance.x,cavePoints.entrance.z)+')');
 const lab=svg('text');lab.setAttribute('y','7');lab.textContent='Erlenstollen';
 const icon=svg('path');icon.setAttribute('d','M-2.6 1.8v-2l.8-1.6L0-2.6l1.8.8.8 1.6v2Z');icon.setAttribute('class','atlas-side');
 mineMark.append(icon,lab);document.getElementById('ash-atlas-places').append(mineMark);
 atlasReady=true;
}
function drawAtlas(){
 if(!atlasReady)buildAtlas();
 const inside=state.chapter==='court';
 document.getElementById('ash-atlas').toggleAttribute('hidden',inside);
 document.getElementById('ash-atlas-controls').hidden=inside;
 document.getElementById('court-atlas').toggleAttribute('hidden',!inside);
 document.getElementById('ash-map-title').textContent=inside?'Karte des Sternenhofs':'Karte des Hains';
 document.getElementById('ash-map-region').textContent=inside?'HINTER DER MONDPFORTE':'DER VERGESSENE FORST';
 document.getElementById('atlas-hint').textContent=inside?'● Du · ◇ Sternzeichen · ✧ Altar':'● Du · ◇ Rune offen · ◆ Rune geborgen';
 if(inside){
  const pos=document.getElementById('court-atlas-you');pos.setAttribute('cx',player.x.toFixed(1));pos.setAttribute('cy',player.z.toFixed(1));
  for(let i=0;i<3;i++)document.getElementById('court-atlas-'+i).classList.toggle('done',state.constellation.includes(i));
  return;
 }
 for(const [i,[tag,dot]] of sideMarks.entries()){tag.classList.toggle('unexplored',!state.discoveries.has(i));dot.classList.toggle('done',state.relics.has(i));}
 document.getElementById('atlas-hint').textContent+=' · '+state.relics.size+'/'+relics.length+' Relikte';
 mineMark.style.display=state.mineFound?'':'none';mineMark.firstElementChild.classList.toggle('done',state.mineLoot);
 const you=document.getElementById('ash-atlas-you');
 you.setAttribute('cx',player.x.toFixed(1));you.setAttribute('cy',player.z.toFixed(1));
 drawWaypoint();
 placeMarks.forEach((m,i)=>m.classList.toggle('done',i===4||i===3&&state.opened||state.collected.has(i)));
}
const continueGame=document.getElementById('continue-game');
continueGame.hidden=!checkpoint;
if(checkpoint){
 const fresh=document.getElementById('start-game');
 fresh.textContent='Neues Spiel';fresh.className='ash-quiet';
 continueGame.className='ash-gold';fresh.before(continueGame);
}
const navArrow=document.querySelector('#ash-nav i'),navName=document.querySelector('#ash-nav span');
let lastNav='',lastHeading=Infinity;
function updateCompass(){
 let target=null,min=Infinity;
 if(state.chapter==='cave'){
  if(state.mineLoot)target=cavePoints.exit;
  else if(state.mineLevers.size===2)target=cavePoints.loot;
  else target=cavePoints.levers.find((_,i)=>!state.mineLevers.has(i));
 }else if(state.chapter==='court')target=court.altar;
 else if(waypoint!==null)target=waypointList[waypoint];
 else if(state.nRunes===3)target={...GATE,name:'Mondpforte'};
 else for(let i=0;i<runeSpots.length;i++){
  if(state.collected.has(i))continue;
  const p=runeSpots[i],d=(p.x-player.x)**2+(p.z-player.z)**2;
  if(d<min){min=d;target=p;}
 }
 if(!target||!navName||!navArrow)return;
 const dx=target.x-player.x,dz=target.z-player.z,m=Math.round(Math.hypot(dx,dz));
 const pinned=state.chapter==='forest'&&waypoint!==null;
 const label=target.name+' · '+(pinned&&m<=3?'Ziel erreicht':m+' m'),heading=Math.round(Math.atan2(dx,-dz)*180/Math.PI);
 if(label!==lastNav){lastNav=label;navName.textContent=label;}
 navName.parentElement.classList.toggle('pinned',pinned);
 if(heading!==lastHeading){lastHeading=heading;navArrow.style.transform='rotate('+heading+'deg)';}
}
const zone=(x,z)=>z< -41?'Die Mondpforte':x< -37?'Nebelbach':z>34?'Die Kohlenwacht':x>18?'Die Glutlichtung':z< -12?'Die Echostufen':'Der Aschenhain';
function notice(s,secs=4){state.message=s;messageT=secs;updateHud=0;}
function playFx(type,x=player.x,y=player.y+1,z=player.z){if(state.chapter==='forest')effects.burst?.(x,y,z,type);effects.sound?.(type);}
function nearest(){
 let hit=null,best=Infinity;
 if(state.chapter==='trial')return null;
 if(state.chapter==='cave'){
  for(const [i,p] of [...cavePoints.levers,cavePoints.exit,cavePoints.loot].entries()){
   const d=(p.x-player.x)**2+(p.z-player.z)**2;
   if(d<best&&d<2.55**2){best=d;hit={kind:['mine-lever','mine-lever','mine-exit','mine-loot'][i],p,i};}
  }
  return hit;
 }
 if(state.chapter==='court'){
  for(const [i,p] of [...court.spots,court.altar].entries()){
   const d=(p.x-player.x)**2+(p.z-player.z)**2;
   if(d<best&&d<3.1**2){best=d;hit={kind:i===3?'altar':'sign',p,i};}
  }
  return hit;
 }
 for(let i=0;i<runeSpots.length;i++){
  const p=runeSpots[i];
  if(state.collected.has(i))continue;
  const d=(p.x-player.x)**2+(p.z-player.z)**2;
  if(d<best&&d<3.0**2){best=d;hit={kind:'rune',i,p}}
 }
 for(const [i,p] of relics.entries()){
  const d=(p.x-player.x)**2+(p.z-player.z)**2;
  if(!state.relics.has(i)&&d<best&&d<2.65**2){best=d;hit={kind:'relic',p,i};}
 }
 if(!state.relics.has(floodIndex)&&floodProgress.length<3)for(const [i,p] of floodSigns.entries()){
  const d=(p.x-player.x)**2+(p.z-player.z)**2;
  if(d<best&&d<2.10**2){best=d;hit={kind:'flood-sign',p,i};}
 }
 const e=cavePoints.entrance,ed=(e.x-player.x)**2+(e.z+1-player.z)**2;
 if(ed<best&&ed<2.7**2){best=ed;hit={kind:'mine-entry',p:e};}
 const d=(GATE.x-player.x)**2+(GATE.z+1.6-player.z)**2;
 if(d<best&&d<4.2**2)hit={kind:'gate',p:GATE};
 const rest=(camp.x-player.x)**2+(camp.z-player.z)**2;
 if(rest<2.6**2&&rest<best&&player.hp<player.maxHp)return {kind:'camp',p:camp};
 return hit;
}
function runeGuarded(i){return guards.some(g=>g.rune===i&&g.hp>0);}
function next(){
 closest=nearest();const target=closest;
 if(!target||state.won||state.dead||!state.started||input.pause)return false;
 if(target.kind==='mine-entry'){enterMine();return true;}
 if(target.kind==='mine-exit'){leaveMine();return true;}
 if(target.kind==='mine-lever'){
  if(state.mineLevers.has(target.i)){notice('Dieser Schieber ist bereits eingerastet.',2.4);return false;}
  state.mineLevers.add(target.i);effects.sound?.('parry');
  notice(state.mineLevers.size===2?'Beide Schieber sind eingerastet. Das Gitter hebt sich.':target.p.name+' eingerastet. Such den zweiten Schieber.',4.2);
  return true;
 }
 if(target.kind==='mine-loot'){
  if(state.mineLoot){notice('Das Wurzelherz hast du bereits geborgen.',3);return false;}
  if(state.mineLevers.size!==2){notice('Zwei Schieber lösen das Gitter.',3);return false;}
  state.mineLoot=true;player.maxHp=state.maxHp=maxLife();player.hp=state.hp=player.maxHp;
  saveCheckpoint(checkpoint?.last??null);effects.sound?.('rune');
  notice('Wurzelherz geborgen · +12 maximale LP. Kehre an die Oberfläche zurück.',5.5);
  return true;
 }
 if(target.kind==='altar'){
  if(state.constellation.length===3){win();return true;}
  notice('In den Stein gemeißelt: „Erst die Wurzel, dann die Flamme, zuletzt der Mond.“',7);
  return true;
 }
 if(target.kind==='sign'){
  if(state.constellation.length===3){notice('Alle drei Zeichen leuchten. Kehre zum Sternenaltar zurück.');return false;}
  if(state.constellation.includes(target.i)){notice('Dieses Zeichen leuchtet bereits.',2);return false;}
  if(ORDER[state.constellation.length]!==target.i){
   state.constellation.length=0;effects.sound?.('hit');notice('Das Sternbild erlischt. Am Altar steht ein Hinweis.',4);return false;
  }
  state.constellation.push(target.i);effects.sound?.('rune');
  notice(state.constellation.length===3?'Der Sternenaltar ist erwacht.':target.p.name+' leuchtet. '+state.constellation.length+'/3 Zeichen.',4);
  return true;
 }
 if(target.kind==='flood-sign'){
  if(floodProgress.includes(target.i)){notice('Das Zeichen leuchtet bereits.',2);return false;}
  if(floodOrder[floodProgress.length]!==target.i){
   floodProgress.length=0;effects.sound?.('hit');notice('Die Zeichen erlöschen. Lies die Inschrift am Altar.',3.8);return false;
  }
  floodProgress.push(target.i);playFx('parry',target.p.x,land(target.p.x,target.p.z)+1.4,target.p.z);
  notice(floodProgress.length===3?'Der Gezeitenstein erhebt sich über dem Altar.':target.p.name+' leuchtet. '+floodProgress.length+'/3 Zeichen.',4);
  return true;
 }
 if(target.kind==='relic'){
  if(target.p.puzzle&&floodProgress.length!==3){
   notice('„Erst hebt sich die Welle. Dann beugt sich das Schilf. Zuletzt bleibt der Stein.“',7);
   return true;
  }
  state.relics.add(target.i);state.discoveries.add(target.i);
  player.maxHp=state.maxHp=maxLife();player.hp=Math.min(player.maxHp,player.hp+22);
  state.hp=player.hp;playFx('rune',target.p.x,land(target.p.x,target.p.z)+1.1,target.p.z);
  saveCheckpoint(checkpoint?.last??null);
  notice(target.p.relic+' · +8 Max-LP. '+target.p.lore,8);return true;
 }
 if(target.kind==='camp'){
  player.hp=player.maxHp;state.hp=player.hp;playFx('rune',camp.x,camp.y+.45,camp.z);
  notice('Die Kohlenwacht wärmt dich. Deine Lebenspunkte sind aufgefüllt.',3.8);return true;
 }
 if(target.kind==='rune'){
  if(runeGuarded(target.i)){notice('Die Wächter binden diese Rune. Besiege sie zuerst.');return false;}
  state.collected.add(target.i);state.nRunes=state.collected.size;
  player.hp=Math.min(player.maxHp,player.hp+30);
  playFx('rune',target.p.x,land(target.p.x,target.p.z)+1.3,target.p.z);
  saveCheckpoint(target.i);
  const info=state.nRunes===3?'Alle drei Runen leuchten. Kehre zur Mondpforte im Norden zurück.':target.p.history;
  notice(info+(canSave?' · Gespeichert.':''),5);
  return true;
 }
 if(state.nRunes<3){notice(`Die Pforte ruht. Es fehlen noch ${3-state.nRunes} Runen.`);return false;}
 if(BOSS.mode!=='fallen'){
  if(BOSS.mode==='dormant')wakeBoss();
  else notice('Der Mondhirsch hält die Pforte verschlossen.',2.5);
  return false;
 }
 if(!state.opened){
  state.opened=true;playFx('gate',0,land(0,-52)+2.0,-52);
  notice('Die Pforte ist offen. Tritt durch.');return true;
 }
 if(player.z<-51&&Math.abs(player.x)<2.9){enterCourt();return true;}
 return false;
}
function win(){
 if(state.won)return;
 clearCheckpoint();state.won=true;state.finalTime=Math.round(state.elapsed);finishT=.5;
 playFx('win',0,land(0,-52)+1.8,-52);
 notice('Der Hain atmet wieder.',12);
}
const PARRY_CD=.86,PARRY_WINDOW=.25;
function hurt(damage,attacker=null){
 if(player.roll>.01||player.hurt>0||state.dead)return false;
 if(attacker&&player.parryTime>0){
  const x=attacker.x-player.x,z=attacker.z-player.z,d=Math.max(.001,Math.hypot(x,z));
  if(d<.64||(-Math.sin(player.angle)*x-Math.cos(player.angle)*z)/d>.32){
   Object.assign(player,{parryTime:0,parryFlash:.33,counterTime:1.75,counterTarget:attacker,hurt:.13});
   attacker.mode='stagger';attacker.hold=.94;attacker.wound=.18;
   if(state.practiceMode&&state.practiceStep===2){state.practiceStep=3;state.practiceCue='Jetzt zuschlagen!';}
   playFx('parry',player.x-Math.sin(player.angle)*.95,player.y+1.0,player.z-Math.cos(player.angle)*.95);
   notice('Pariert! Dein nächster Treffer gegen diesen Wächter zählt doppelt.',2.2);return true;
  }
 }
 if(state.practiceMode){state.practiceCue='Zu früh oder zu spät. Kein Schaden im Training: Versuch es noch einmal.';return false;}
 player.hp=Math.max(0,player.hp-damage);player.hurt=.68;player.stagger=.18;
 playFx('hit');if(player.hp<=0){state.hp=0;state.dead=true;finishT=.5;notice('Der Nebel hat dich eingeholt.')}
}
function swing(){
 if(player.attackAge<.54||player.roll>0||player.stagger>0||player.parryTime>0)return;
 player.attackAge=0;player.attackResolved=false;
 // A short assist cone prevents touch steering from needing pixel-perfect aim.
 let aim=null,best=Infinity;
 const fx=-Math.sin(player.angle),fz=-Math.cos(player.angle);
 for(const g of activeGuards()){
  if(g.hp<=0)continue;
  const dx=g.x-player.x,dz=g.z-player.z,d=Math.hypot(dx,dz),dot=d<.003?1:(fx*dx+fz*dz)/d;
  const priority=d+.86*(1-dot);
  if(d<2.95&&(d<1.12||dot>-.25)&&priority<best){best=priority;aim=g;}
 }
 if(state.chapter==='forest'&&BOSS.hp>0&&BOSS.mode!=='dormant'){
  const dx=BOSS.x-player.x,dz=BOSS.z-player.z,d=Math.hypot(dx,dz);
  if(d<3.35&&(d<1.12||(fx*dx+fz*dz)/d>-.25))aim=BOSS;
 }
 if(aim){
  const wanted=Math.atan2(player.x-aim.x,player.z-aim.z)-player.angle;
  player.angle+=clamp(Math.atan2(Math.sin(wanted),Math.cos(wanted))*.61,-.58,.58);
 }
 playFx('attack',player.x-Math.sin(player.angle)*.95,player.y+1.05,player.z-Math.cos(player.angle)*.95);
}
function resolveStrike(){
 const bx=BOSS.x-player.x,bz=BOSS.z-player.z,bd=Math.hypot(bx,bz);
 if(state.chapter==='forest'&&BOSS.hp>0&&BOSS.mode!=='dormant'&&bd<3.12&&(bd<1||(-Math.sin(player.angle)*bx-Math.cos(player.angle)*bz)/bd>.12)){
  if(BOSS.mode==='recover'){
   BOSS.hp--;BOSS.wound=.3;
   playFx('hit',BOSS.x,land(BOSS.x,BOSS.z)+1.55,BOSS.z);
   if(BOSS.hp===0){
    BOSS.mode='fallen';BOSS.hold=2.2;playFx('win',BOSS.x,land(BOSS.x,BOSS.z)+1.3,BOSS.z);
    notice('Der Mondhirsch fällt. Die Mondpforte ist jetzt frei.',5);
   }
  }else if(BOSS.mode!=='windup'||messageT<.7)notice('Seine Rüstung hält. Schlag zu, wenn er sich erholt.',2.4);
 }

 for(const g of activeGuards()){
  if(g.hp<=0)continue;
  const x=g.x-player.x,z=g.z-player.z,d=Math.hypot(x,z);
  if(d>2.65||d>.86&&(-Math.sin(player.angle)*x-Math.cos(player.angle)*z)/d<.16)continue;
  const riposte=player.counterTime>0&&player.counterTarget===g;
  if(state.practiceMode){
   g.wound=.20;
   if(state.practiceStep===0){
    state.practiceStep=1;state.practiceCue='Treffer! Bleib in Reichweite, bis der Wächter ausholt.';
    g.mode='recover';g.hold=.93;
   }else if(state.practiceStep===3&&riposte){
    state.practiceStep=4;state.practiceCue='';state.won=true;
    player.counterTime=0;player.counterTarget=null;player.parryFlash=.26;
    playFx('win');notice('Gelernt: Schlag, Ausweichen, Parade und Konter.',3);
   }else if(state.practiceStep===3)state.practiceCue='Pariere erneut, um das Konterfenster wieder zu öffnen.';
   return;
  }
  g.hp=Math.max(0,g.hp-(riposte?2:1));
  if(riposte){
   player.counterTime=0;player.counterTarget=null;player.parryFlash=.28;
   notice('Konter getroffen · doppelter Schaden.',2.3);
   playFx('parry',g.x,playerGround(g.x,g.z)+1.15,g.z);
  }
  g.wound=.37;g.mode=g.hp?'stagger':'fallen';g.hold=.34;
  if(d>.001){g.x+=.43*x/d;g.z+=.43*z/d;}
  playFx('hit',g.x,land(g.x,g.z)+1.15,g.z);
  if(!g.hp){
   state.guardLeft--;
   if(state.chapter==='forest'&&!runeGuarded(g.rune)&&!state.collected.has(g.rune))notice(`${runeSpots[g.rune].name}: Die Rune ist frei.`,3.2);
  }
 }
}
const maxLife=()=>100+8*state.relics.size+(state.mineLoot?12:0);
function enterMine(){
 cave??=buildCave(T,cavePoints);
 state.chapter='cave';state.mineFound=true;state.mineLevers.clear();
 if(state.mineLoot){state.mineLevers.add(0);state.mineLevers.add(1);}
 cave.scene.add(actor.object,heroShadow);
 Object.assign(player,{x:0,z:11.0,y:0,dx:0,dz:0,angle:0,hurt:0,stagger:0,roll:0,rollCD:0,parryTime:0,parryFlash:0,counterTime:0,counterTarget:null});
 state.zone='Der Erlenstollen';state.near='';closest=null;placeCamera(1);
 effects.sound?.('gate');notice('Zwei Schieber öffnen das Gitter. Der Ausgang bleibt hinter dir.',5);
}
function leaveMine(){
 const {x,z}=cavePoints.entrance;
 state.chapter='forest';scene.add(actor.object,heroShadow);
 Object.assign(player,{x,z:z+2.65,y:land(x,z+2.65),dx:0,dz:0,angle:Math.PI});
 state.zone=zone(player.x,player.z);state.near='';closest=null;placeCamera(1);
 notice(state.mineLoot?'Das Wurzelherz bleibt bei dir.':'Du bist wieder bei der Erlenmühle.',4);
}
function enterCourt(restored=false){
 if(state.chapter==='court')return;
 court??=buildCourt(T);
 state.chapter='court';state.constellation.length=0;
 court.scene.add(actor.object,heroShadow);
 Object.assign(player,{x:0,z:14.2,y:.0,dx:0,dz:0,angle:0,hurt:0,stagger:0,roll:0,rollCD:0});
 state.zone='Der Sternenhof';state.near='';closest=null;placeCamera(1);
 if(!restored)saveCheckpoint(checkpoint?.last??2,true);
 notice('Hinter der Pforte liegt der Sternenhof. Lies die Inschrift am Altar.',6);
}
const playerGround=(x,z)=>state.chapter==='forest'?land(x,z):0;
function blocked(x,z){
 if(state.chapter==='cave'){
  if(Math.abs(x)>9.7||z<-19||z>15.1)return true;
  if(x>2.65&&z<-3.40&&z>-13.92)return true;
  if(state.mineLevers.size<2&&Math.abs(z+14.55)<.55)return true;
  return cavePoints.levers.some(p=>(p.x-x)**2+(p.z-z)**2<.62**2);
 }
 if(state.chapter==='trial')return Math.abs(x)>11.5||Math.abs(z)>16.8;
 if(state.chapter==='court'){
  if(Math.abs(x)>11.5||Math.abs(z)>16.8)return true;
  return [...court.spots,court.altar].some(p=>(p.x-x)**2+(p.z-z)**2<1.3**2);
 }
 if(Math.abs(x)>71||Math.abs(z)>71)return true;
 const channel=-51+5*Math.sin(z*.054)+2*Math.sin(z*.126+.8);
 if(x< -63||Math.abs(x-channel)<2.25&&Math.abs(z)>56)return true;
 if(!state.opened&&Math.abs(x)<2.34&&Math.abs(z+52)<.84)return true;
 for(const b of ruins.gate?.pillars||[]){
  const minX=b.minX??b.x0??b.min?.x,maxX=b.maxX??b.x1??b.max?.x,minZ=b.minZ??b.z0??b.min?.z,maxZ=b.maxZ??b.z1??b.max?.z;
  if(x>minX-.31&&x<maxX+.31&&z>minZ-.31&&z<maxZ+.31)return true;
 }
 for(const p of runeSpots)if((x-p.x)**2+(z-p.z)**2<.78**2)return true;
 const cx=Math.floor(x/6),cz=Math.floor(z/6);
 for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
  const bin=treeGrid.get(6*(cx+i)+.001*(cz+j));
  if(bin)for(const p of bin)if((x-p.x)**2+(z-p.z)**2<(p.radius+.24)**2)return true;
 }
 return false;
}
function stepPlayer(dt){
 const p=player;p.hurt=Math.max(0,p.hurt-dt);
 p.parryTime=Math.max(0,p.parryTime-dt);p.parryCD=Math.max(0,p.parryCD-dt);
 p.parryFlash=Math.max(0,p.parryFlash-dt);p.counterTime=Math.max(0,p.counterTime-dt);
 if(p.counterTime===0)p.counterTarget=null;
 p.rollCD=Math.max(0,p.rollCD-dt);p.stagger=Math.max(0,p.stagger-dt);
 const ix=Number(input.x)||0,iz=Number(input.z)||0,len=Math.hypot(ix,iz),nx=ix/Math.max(1,len),nz=iz/Math.max(1,len);
 if(input.parry&&(state.chapter==='forest'||state.chapter==='trial')&&p.parryCD===0&&!p.stagger&&!p.roll&&p.attackAge>.26){
  p.parryTime=PARRY_WINDOW;p.parryCD=PARRY_CD;p.attackAge=1;p.attackResolved=true;
 }
 if(input.dodge&&p.rollCD<=0&&!p.stagger){
  if(state.practiceMode&&state.practiceStep===1){
   const g=trialUnits[0];
   if(g.mode==='windup'&&g.hold<=.32&&Math.hypot(g.x-p.x,g.z-p.z)<2.95)practiceDodge=true;
  }
  p.roll=.28;p.rollCD=.88;p.parryTime=0;p.rollX=len>.14?ix/len:-Math.sin(p.angle);p.rollZ=len>.14?iz/len:-Math.cos(p.angle);p.attackAge=1;p.attackResolved=true;p.angle=Math.atan2(-p.rollX,-p.rollZ);if(state.chapter!=='court')playFx('dodge',p.x,p.y+.13,p.z);
 }
 if(input.attack&&(state.chapter==='forest'||state.chapter==='trial'))swing();
 const combat=p.parryTime>0?.30:p.attackAge<.33?.43:1;
 const speed=p.roll>0?14.0:7.25*combat*(p.stagger?.42:1);
 const tx=p.roll>0?p.rollX*speed:nx*speed,tz=p.roll>0?p.rollZ*speed:nz*speed,k=1-Math.exp(-dt*(p.roll?31:16));
 p.dx=approach(p.dx,tx,k);p.dz=approach(p.dz,tz,k);p.roll=Math.max(0,p.roll-dt);
 if(!blocked(p.x+p.dx*dt,p.z))p.x+=p.dx*dt;else p.dx=0;
 if(!blocked(p.x,p.z+p.dz*dt))p.z+=p.dz*dt;else p.dz=0;
 p.y=approach(p.y,playerGround(p.x,p.z),1-Math.exp(-dt*29));
 p.moving=Math.hypot(p.dx,p.dz)>.3;
 if(len>.12&&p.attackAge>.26&&!p.roll&&!p.parryTime)p.angle=angle(p.angle,Math.atan2(-nx,-nz),1-Math.exp(-dt*17));
 p.attackAge+=dt;
 if(!p.attackResolved&&p.attackAge>=.19){p.attackResolved=true;resolveStrike();}
}
function stepGuards(dt){
 const challenge=state.chapter==='trial';
 for(const g of activeGuards()){
  if(g.hp<=0)continue;
  const dx=player.x-g.x,dz=player.z-g.z,d=Math.hypot(dx,dz);g.hold-=dt;g.wound=Math.max(0,g.wound-dt);g.walk=false;
  if(g.mode==='stagger'&&g.hold>0)continue;
  if(g.mode==='windup'){
   if(g.hold<=0){const stopped=d<=2.25&&hurt(challenge?(g.maxHp===4?24:17):(g.maxHp===4?27:21),g);if(!stopped){g.mode='recover';g.hold=.98;}}
   continue;
  }
  if(g.mode==='recover'&&g.hold>0)continue;
  const leash=Math.hypot(player.x-g.homeX,player.z-g.homeZ);
  let gx=g.homeX,gz=g.homeZ;
  if(challenge||d<12&&leash<18){
   if(d<1.78){g.mode='windup';g.hold=.58;g.angle=angle(g.angle,Math.atan2(-dx,-dz),.85);continue;}
   gx=player.x;gz=player.z;g.mode='pursue';
  } else g.mode='watch';
  const x=gx-g.x,z=gz-g.z,l=Math.hypot(x,z);
  if(l>.20){
   const f=Math.min(l,dt*(g.mode==='pursue'?3.25:2.05)),nx=g.x+x/l*f,nz=g.z+z/l*f;
   if(!blocked(nx,g.z))g.x=nx;if(!blocked(g.x,nz))g.z=nz;
   g.walk=true;g.angle=angle(g.angle,Math.atan2(-x,-z),1-Math.exp(-dt*12));
  }
 }
}
function wakeBoss(){
 BOSS.hold=1.35;BOSS.mode='rest';
 playFx('gate',BOSS.x,land(BOSS.x,BOSS.z)+1.35,BOSS.z);
 notice('Der Mondhirsch erwacht. Weiche aus und nutze seine Erholung.',4.4);
}
function tickBoss(dt){
 const b=BOSS;
 const dx=player.x-b.x,dz=player.z-b.z,dist=Math.hypot(dx,dz);
 if(b.mode==='dormant'){
  if(state.nRunes===3&&player.z<-39&&dist<13)wakeBoss();
  return;
 }
 if(b.mode==='fallen'){b.hold=Math.max(0,b.hold-dt);return;}
 b.wound=Math.max(0,b.wound-dt);
 b.hold-=dt;
 if(b.mode==='rest'){
  b.angle=angle(b.angle,Math.atan2(-dx,-dz),1-Math.exp(-dt*12));
  if(b.hold<=0&&dist<17){
   b.turn++;
   b.attack=dist>5.5||b.turn%2===0?'sigil':'wave';
   b.mode='windup';b.duration=(b.attack==='wave'?1.04:1.16)-(b.hp<=3?.22:0);b.hold=b.duration;
   b.markX=b.attack==='wave'?b.x:player.x;b.markZ=b.attack==='wave'?b.z:player.z;
   notice(b.attack==='wave'?'Stoßwelle: Raus aus dem Ring!':'Mondmal: Die Markierung verlassen!',b.duration+.25);
  }
 }else if(b.mode==='windup'&&b.hold<=0){
  const at=Math.hypot(player.x-b.markX,player.z-b.markZ);
  if(at<(b.attack==='wave'?4.15:b.hp<=3?3.15:2.55))hurt(b.attack==='wave'?31:25);
  playFx('gate',b.markX,land(b.markX,b.markZ)+.18,b.markZ);
  b.mode='recover';b.hold=b.attack==='wave'?1.68:1.91;
  if(dist<8)notice('Jetzt zuschlagen: Sein Panzer ist offen.',1.4);
 }else if(b.mode==='recover'&&b.hold<=0){
  b.mode='rest';b.hold=b.hp<=3?.28:.59;
 }
}
function drawBoss(t,dt){
 const b=BOSS;
 keeper.object.visible=b.mode!=='dormant'&&(b.mode!=='fallen'||b.hold>0);
 if(keeper.object.visible){
  keeper.object.position.set(b.x,land(b.x,b.z),b.z);keeper.object.rotation.y=b.angle;
  keeper.update({load:b.mode==='windup'?1-clamp(b.hold/b.duration,0,1):0,lunge:b.mode==='recover'?clamp((b.hold-(b.attack==='wave'?1.68:1.91)+.26)/.26,0,1):0,hurt:b.wound,dead:b.mode==='fallen'},dt,t);
 }
 const r=b.attack==='wave'?4.15:b.hp<=3?3.15:2.55;
 bossMark.visible=b.mode==='windup';bossPulse.visible=b.mode==='recover'&&b.hold>(b.attack==='wave'?1.32:1.55);
 if(bossMark.visible){
  const signature=[b.markX,b.markZ,r].join('/');
  if(signature!==lastBossRing){lastBossRing=signature;projectRing(bossMark,b.markX,b.markZ,r,.16);}
  bossMark.material.opacity=.67+.26*Math.sin(t*21)**2;
 }
 if(bossPulse.visible){
  const age=(b.attack==='wave'?1.68:1.91)-b.hold;
  projectRing(bossPulse,b.markX,b.markZ,r*(.18+age/.36*.82),.19);
  bossPulse.material.opacity=Math.max(0,1-age/.36);
 }
}
function readBest(){
 try{const t=Number(localStorage.getItem('aschenhain.trial-best.v1'));return t>0&&t<86400?t:0;}catch{return 0;}
}
function spawnTrialWave(n){
 const members=TRIAL_WAVES[n-1];
 for(const [i,g] of trialUnits.entries()){
  const data=members[i];
  if(!data){g.hp=0;g.hold=-2;g.body.object.visible=false;g.warning.visible=false;continue;}
  const [x,z,maxHp]=data;
  Object.assign(g,{x,z,homeX:x,homeZ:z,maxHp,hp:maxHp,angle:Math.PI,mode:'recover',hold:.75,wound:0,walk:false});
 }
 state.trialWave=n;state.trialLeft=members.length;state.guardLeft=members.length;trialDelay=0;
 if(n>1){player.hp=Math.min(player.maxHp,player.hp+30);}
 notice('Welle '+n+' von 3'+(n>1?' · +30 LP zwischen den Wellen.':''),2.6);
 effects.sound?.('gate');
}
function startTrial(practice=false){
 effects.startAudio?.();state.started=true;reset();
 document.body.classList.add('in-game');
 if(!trial){
  trial=buildCourt(T,{trial:true});
  for(let i=0;i<4;i++){
   const body=makeGuard(T,i===0);
   const warning=new T.Mesh(sealGeo,sealMat);warning.rotation.x=-Math.PI*.5;warning.visible=false;
   trial.scene.add(body.object,warning);trialUnits.push({body,warning,rune:-1});
  }
 }
 state.chapter='trial';state.practiceMode=practice;state.trialBest=readBest();state.zone=practice?'Training':'Nachtprobe';
 trial.scene.add(actor.object,heroShadow);
 Object.assign(player,{x:0,z:10,y:0,dx:0,dz:0});placeCamera(1);
 if(practice){
  for(const [i,g] of trialUnits.entries()){
   Object.assign(g,{x:0,z:0,homeX:0,homeZ:0,maxHp:5,hp:i?0:5,angle:Math.PI,mode:'recover',hold:i?-2:.3,wound:0,walk:false});
   g.warning.visible=false;
  }
  state.trialLeft=state.guardLeft=1;state.practiceStep=0;state.practiceCue='';practiceDodge=false;
  notice('Training: Der Wächter verursacht hier keinen Schaden.',3.1);
 }else spawnTrialWave(1);
 updateHud=0;
}
function tickPractice(dt){
 const g=trialUnits[0],p=player;
 g.wound=Math.max(0,g.wound-dt);g.walk=false;
 const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz);
 const phase=state.practiceStep;
 if(phase===0||phase===4)return;
 g.hold-=dt;
 if(g.mode==='stagger'&&g.hold>0)return;
 if(g.mode==='windup'){
  if(g.hold>0)return;
  if(phase===1&&practiceDodge){
   practiceDodge=false;state.practiceStep=2;
   state.practiceCue='Ausgewichen! Jetzt bleib vorne und warte auf seine nächste Attacke.';
   g.mode='recover';g.hold=1.22;return;
  }
  const stopped=d<2.32&&hurt(0,g);
  if(!stopped){g.mode='recover';g.hold=.95;}
  return;
 }
 if(g.hold>0)return;
 g.angle=angle(g.angle,Math.atan2(-dx,-dz),1-Math.exp(-dt*12));
 if(d>2.68){
  state.practiceCue='Geh wieder etwas näher an den Wächter.';
  return;
 }
 if(phase===3&&p.counterTime>0)return;
 if(phase===3){state.practiceStep=2;state.practiceCue='Konterfenster vorbei. Pariere noch einmal.';}
 else state.practiceCue=phase===1?'Ausweichen, wenn der Ring hell aufleuchtet.':'Q oder Parade drücken, kurz bevor der Wächter trifft.';
 g.mode='windup';g.hold=.78;
}
function tickTrial(dt){
 if(state.practiceMode){tickPractice(dt);return;}
 stepGuards(dt);state.trialLeft=state.guardLeft;
 if(state.dead||state.trialLeft>0)return;
 if(state.trialWave<3){
  if(trialDelay===0)notice('Welle geschafft. Sammle dich.',2);
  trialDelay+=dt;if(trialDelay>2)spawnTrialWave(state.trialWave+1);return;
 }
 state.won=true;state.finalTime=Math.max(.01,Math.round(state.elapsed*100)/100);
 if(!state.trialBest||state.finalTime<state.trialBest){
  state.trialBest=state.finalTime;
  try{localStorage.setItem('aschenhain.trial-best.v1',String(state.trialBest));}catch{}
 }
 effects.sound?.('win');notice('Die Nachtprobe ist bestanden.',5);
}
function toTitle(){
 state.started=false;reset();
 const button=document.getElementById('continue-game');button.hidden=!checkpoint;
 document.body.classList.remove('in-game');
}
function reset(saved=null){
 state.chapter='forest';state.mineLoot=false;state.mineFound=false;state.mineLevers.clear();state.practiceMode=false;state.practiceCue='';state.constellation.length=0;scene.add(actor.object,heroShadow);
 Object.assign(player,{x:HOME.x,z:HOME.z,y:land(HOME.x,HOME.z),angle:0,dx:0,dz:0,hp:100,hurt:0,attackAge:1,attackResolved:true,roll:0,rollCD:0,stagger:0,parryTime:0,parryCD:0,counterTime:0,counterTarget:null,parryFlash:0});
 for(const g of guards){g.x=g.homeX;g.z=g.homeZ;g.hp=g.maxHp;g.mode='watch';g.hold=0;g.wound=0;g.walk=false;}
 Object.assign(state,{won:false,dead:false,nRunes:0,opened:false,hp:100,elapsed:0,guardLeft:guards.length,near:'',zone:'Die Kohlenwacht'});
 Object.assign(BOSS,{hp:BOSS.maxHp,mode:'dormant',hold:0,wound:0,turn:0,angle:0,attack:'wave'});
 Object.assign(state,{bossMode:BOSS.mode,bossHp:BOSS.hp});
 waypoint=null;floodProgress.length=0;state.collected.clear();state.relics.clear();state.discoveries.clear();player.maxHp=state.maxHp=100;input.pause=false;input.x=0;input.z=0;input.attack=input.dodge=input.interact=input.parry=false;
 finishT=0;closest=null;
 if(saved){
  for(const i of saved.runes)state.collected.add(i);
  for(const i of Array.isArray(saved.relics)?saved.relics:[])if(Number.isInteger(i)&&relics[i])state.relics.add(i);
  for(const i of Array.isArray(saved.discoveries)?saved.discoveries:[])if(Number.isInteger(i)&&relics[i])state.discoveries.add(i);
  for(const i of state.relics)state.discoveries.add(i);
  state.mineLoot=saved.mineLoot===true;state.mineFound=state.mineLoot;
  player.hp=player.maxHp=state.hp=state.maxHp=maxLife();
  for(const g of guards)if(state.collected.has(g.rune)){g.hp=0;g.mode='fallen';g.hold=-2;}
  state.nRunes=state.collected.size;state.guardLeft=guards.filter(g=>g.hp>0).length;
  state.elapsed=saved.elapsed;
  const shrine=runeSpots[saved.last];if(shrine){player.x=shrine.x;player.z=shrine.z+2.42;player.y=land(player.x,player.z);}
  state.zone=zone(player.x,player.z);
  if(saved.inner&&saved.runes.length===3){state.opened=true;BOSS.mode='fallen';BOSS.hp=0;enterCourt(true);return;}
 }
 placeCamera(1);
 notice(saved?(saved.runes.length?'Am letzten Schrein fortgesetzt.':'An der Kohlenwacht fortgesetzt.'):''+'Folge den drei Lichtern. Die Mondpforte liegt im Norden.',5);
}
function placeCamera(k){
 const portrait=innerWidth<innerHeight,o=portrait?8.8:7.7;
 vCam.set(player.x+.12,player.y+o*cameraZoom,player.z+(portrait?11.2:10.1)*cameraZoom);
 vLook.set(player.x,player.y+1.18,player.z-(portrait?4.05:2.85));
 camera.position.lerp(vCam,k);camera.lookAt(vLook);
}
function triggerStart(saved=null){
 if(state.started&&!state.dead&&!state.won)return;
 effects.startAudio?.();state.started=true;reset(saved);
 document.body.classList.add('in-game');
}
function resize(){
 const max=[touch?1.05:1.35,touch?.78:.90,1.65][profile];
 dpr=Math.max(.65,Math.min(dpr||max,max,devicePixelRatio||1));metrics.dpr=dpr;
 renderer.setPixelRatio(dpr);renderer.setSize(Math.max(1,innerWidth),Math.max(1,innerHeight),false);
 camera.aspect=Math.max(.01,innerWidth/Math.max(1,innerHeight));camera.fov=innerWidth<innerHeight?49:55;
 camera.far=profile===1?85:profile===2?128:108;camera.updateProjectionMatrix();placeCamera(1);
}
function setProfile(p){
 profile=p;framesLow=framesGood=0;dpr=[touch?1.05:1.35,touch?.78:.90,1.65][profile];
 state.quality=qualitys[profile];const el=document.getElementById('quality-game');if(el)el.textContent='Grafik: '+state.quality;resize();updateHud=0;
}
const start=document.getElementById('start-game'),rest=document.getElementById('restart-game');
for(const id of ['trial-game','trial-end'])document.getElementById(id).addEventListener('click',()=>startTrial(false));
document.getElementById('practice-game').addEventListener('click',()=>startTrial(true));
for(const id of ['trial-home','trial-exit'])document.getElementById(id).addEventListener('click',toTitle);
start?.addEventListener('click',()=>{clearCheckpoint();triggerStart();});
document.getElementById('continue-game').addEventListener('click',()=>triggerStart(checkpoint));
rest?.addEventListener('click',()=>{if(state.chapter==='trial'){startTrial(state.practiceMode);return;}effects.startAudio?.();state.started=true;reset(checkpoint);});
for(const el of document.querySelectorAll('#quality-game,#graphics-setting,[data-quality-toggle]'))el.addEventListener('click',()=>setProfile((profile+1)%3));
canvas.addEventListener('wheel',e=>{if(state.started&&!input.pause){e.preventDefault();cameraZoom=clamp(cameraZoom+e.deltaY*.0011,.82,1.38);}}, {passive:false});
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{last=performance.now();acc=0;});
function sim(dt){
 state.elapsed+=dt;
 stepPlayer(dt);if(state.chapter==='forest'){stepGuards(dt);tickBoss(dt);
 if(!state.mineFound&&(cavePoints.entrance.x-player.x)**2+(cavePoints.entrance.z-player.z)**2<8.5**2){state.mineFound=true;notice('Ein alter Stolleneingang bei der Erlenmühle.',3.1);}
 for(const [i,p] of relics.entries())if(!state.discoveries.has(i)&&(p.x-player.x)**2+(p.z-player.z)**2<13**2){state.discoveries.add(i);notice('Entdeckt: '+p.name,3.1);}
 }else if(state.chapter==='trial')tickTrial(dt);state.bossMode=BOSS.mode;state.bossHp=BOSS.hp;
 if(input.interact)next();
 input.attack=input.interact=input.dodge=input.parry=false;
 if(state.chapter==='forest'&&state.opened&&player.z<-53.2&&player.z>-57&&Math.abs(player.x)<2.20)enterCourt();
 state.hp=player.hp;state.zone=state.chapter==='cave'?'Der Erlenstollen':state.chapter==='trial'?(state.practiceMode?'Training':'Nachtprobe'):state.chapter==='court'?'Der Sternenhof':zone(player.x,player.z);state.stamina=1-player.rollCD/.88;state.parryReady=1-player.parryCD/PARRY_CD;state.counterReady=player.counterTime>0;
 closest=nearest();
 state.near=closest?.kind==='mine-entry'?'Erlenstollen betreten':closest?.kind==='mine-exit'?'An die Oberfläche':closest?.kind==='mine-lever'?closest.p.name+' ziehen':closest?.kind==='mine-loot'?'Wurzelherz bergen':closest?.kind==='flood-sign'?closest.p.name+' berühren':closest?.kind==='relic'?(closest.p.puzzle&&floodProgress.length<3?'Inschrift lesen':'Relikt bergen'):closest?.kind==='sign'?'Zeichen „'+closest.p.name+'“ berühren':closest?.kind==='altar'?(state.constellation.length===3?'Sternenaltar entzünden':'Inschrift des Altars lesen'):closest?.kind==='camp'?'Am Lagerfeuer rasten':closest?.kind==='gate'?(state.opened?'Durch die Pforte treten':state.nRunes===3?BOSS.mode==='fallen'?'Mondpforte öffnen':'Mondhirsch besiegen':'Mondpforte untersuchen'):closest?.kind==='rune'?(runeGuarded(closest.i)?'Rune durch Wächter gebunden':'Rune bergen'):'';
 if(messageT>0){messageT-=dt;if(messageT<=0)state.message='';}
}
function display(t,dt){
 actor.object.position.set(player.x,player.y-(player.roll>0?.06:0),player.z);
 actor.object.rotation.y=player.angle;
 actor.update({parry:player.parryTime/PARRY_WINDOW,riposte:player.parryFlash/.33,speed:Math.hypot(player.dx,player.dz),attack:Math.min(1,player.attackAge/.54),hurt:player.hurt,dead:state.dead,dodge:player.roll},dt,t);
 parryRing.visible=player.parryTime>0||player.parryFlash>0;
 if(parryRing.visible){
  parryRing.position.set(0,.15,-.15);
  parryRing.scale.setScalar(player.parryFlash>0?1.57+(1-player.parryFlash/.33)*1.32:1.88);
  parryRing.material.opacity=player.parryFlash>0?Math.min(1,player.parryFlash*3):.45;
  parryRing.material.color.setHex(player.parryFlash>0?0xffdb94:0xabe7ff);
 }
 heroShadow.position.set(player.x,playerGround(player.x,player.z)+.105,player.z);
 if(state.chapter==='cave'){
  cave.update(t,dt,state.mineLevers,state.mineLoot);placeCamera(1-Math.exp(-dt*13));return;
 }
 if(state.chapter==='court'){
  court.update(t,state.constellation,state.constellation.length===3);
  placeCamera(1-Math.exp(-dt*13));return;
 }
 const challenge=state.chapter==='trial';
 for(const g of activeGuards()){
  g.body.object.visible=g.hp>0||g.hold> -1.6;
  if(!g.body.object.visible){g.warning.visible=false;continue;}
  if(g.hp<=0)g.hold-=dt;
  g.body.object.position.set(g.x,challenge?0:land(g.x,g.z),g.z);
  g.body.object.rotation.y=g.angle;
  g.body.update({moving:g.walk,load:g.mode==='windup'?1-clamp(g.hold/(state.practiceMode?.78:.58),0,1):0,lunge:g.mode==='recover'?clamp((g.hold-.70)/.28,0,1):0,hurt:g.wound,dead:g.hp<=0},dt,t);
  g.warning.visible=g.hp>0&&g.mode==='windup';
  if(g.warning.visible){g.warning.position.set(g.x,(challenge?0:land(g.x,g.z))+.12,g.z);g.warning.scale.setScalar(3.9+.45*Math.sin(t*22));if(state.practiceMode){g.warning.material.opacity=g.hold<=.29?1:.48;g.warning.material.color.setHex(g.hold<=.29?0xffd690:0xeba76b);}else{g.warning.material.opacity=.81;g.warning.material.color.setHex(0xeba76b);}}
 }
 if(challenge){trial.update(t,[],state.won);placeCamera(1-Math.exp(-dt*13));return;}
 mineMouth.visible=(player.x-cavePoints.entrance.x)**2+(player.z-cavePoints.entrance.z)**2<49**2;
 sidePlaces.update(t,player.x,player.z,state.relics,floodProgress);
 drawBoss(t,dt);
 fire.rotation.y=t*1.35;fire.scale.y=1.13+.19*Math.sin(t*13.8)+.11*Math.sin(t*23.9);
 fire.position.y=.70+.075*Math.sin(t*12.7);heart.rotation.y=-t*1.7;
 fireLight.intensity=23+4*Math.sin(t*9.7)+2*Math.sin(t*17);
 halo.material.opacity=.39+.048*Math.sin(t*11);
 targetGlow.visible=Boolean(closest)&&state.started&&!state.won&&!state.dead;
 if(targetGlow.visible){const p=closest.p;targetGlow.position.set(p.x,land(p.x,p.z)+.12,p.z+(closest.kind==='gate'?1.5:0));}
 world.update?.(dt,t);ruins.update?.(dt,t,state);effects.update?.(dt,t,player);
 placeCamera(1-Math.exp(-dt*13));
}
let last=performance.now(),acc=0,lastPaint=-1e9;
let hudFrame=0,mapWasOpen=false;
function animate(now){
 requestAnimationFrame(animate);
 if(document.hidden)return;
 if(!atlas.hidden){
  if(!mapWasOpen)drawAtlas();
  mapWasOpen=true;last=now;acc=0;return;
 }
 mapWasOpen=false;
 const raw=Math.max(0,now-last),elapsed=Math.min(45,raw),dt=elapsed/1000;last=now;
 metrics.frameMs=approach(metrics.frameMs||raw,raw,.09);
 if(profile===0&&state.started&&!input.pause){
  if(raw>29){framesLow++;framesGood=0;}else if(raw<18){framesGood++;framesLow=Math.max(0,framesLow-1);}
  if(framesLow>50&&renderer.getPixelRatio()>.73){
   dpr=Math.max(.70,renderer.getPixelRatio()-.13);framesLow=0;resize();
  } else if(framesGood>165&&renderer.getPixelRatio()<(touch?1.05:1.35)-.035){
   dpr=Math.min(touch?1.05:1.35,renderer.getPixelRatio()+.065);framesGood=0;resize();
  }
 }
 if(state.started&&!input.pause&&!state.won&&!state.dead){
  acc+=dt;let count=0;while(acc>=1/60&&count++<3){sim(1/60);acc-=1/60;}
  if(count>3)acc=0;
 }else{
  acc=0;
  if(finishT>0)finishT=Math.max(0,finishT-dt);
 }
 const minGap=!state.started?32:input.pause||state.won||state.dead?78:0;
 const paintDelta=now-lastPaint;
 if(paintDelta<minGap)return;
 lastPaint=now;
 display(now*.001,minGap?Math.min(.08,paintDelta*.001):dt);
 if(++hudFrame%5===0||!updateHud){
  updateHud=1;state.hp=player.hp;state.ds=Math.round(1000/Math.max(1,metrics.frameMs));
  ui.update(state);if(state.chapter!=='trial')updateCompass();
 }
 renderer.render(state.chapter==='cave'?cave.scene:state.chapter==='trial'?trial.scene:state.chapter==='court'?court.scene:scene,camera);
 metrics.draws=renderer.info.render.calls;metrics.triangles=renderer.info.render.triangles;
}
setProfile(0);display(0,.1);ui.update(state);
window.__aschenhain={state,player,metrics,useNearest:next,reset,land,guards,runeSpots,relics,boss:BOSS,trialUnits,cavePoints,rigProbe:actor.rigProbe,get court(){return court;}};
requestAnimationFrame(animate);
