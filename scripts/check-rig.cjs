const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash09-rig');
 await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 try{
  const p=await b.newPage({viewport:{width:960,height:600}});
  const error=[];p.on('pageerror',e=>error.push(e.message));
  await p.clock.install({time:new Date('2026-01-01T10:00:00')});
  await p.goto(pathToFileURL(path.join(root,'Aschenhain.html')).href);
  await p.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  await p.locator('#start-game').click();
  await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+145));
  await p.evaluate(()=>{const G=window.__aschenhain;G.player.z=34;G.player.y=G.land(0,34);});
  await p.clock.runFor(250);
  const frames=[];
  async function sample(action){
   const f=await p.evaluate(()=>{const G=window.__aschenhain;return {age:G.player.attackAge,roll:G.player.roll,...G.rigProbe()};});
   for(const thigh of f.thighs)assert.ok(Math.abs(Math.hypot(...thigh.map((x,i)=>x-f.pelvis[i]))-.095)<.00001);
   frames.push({action,...f});return f;
  }
  await p.keyboard.down('KeyW');
  for(let i=0;i<8;i++){await p.clock.runFor(50);await sample('Lauf');}
  await p.keyboard.up('KeyW');await p.clock.runFor(140);
  await p.keyboard.press('Space');
  for(let i=0;i<25;i++){
   await p.clock.runFor(16);
   const f=await sample('Hieb'),phase=f.age/.54;
   if(phase>=.26&&phase<=.70){
    assert.ok(f.tip[2]<-.42,'Schwertspitze hinter/zu nah am Körper: '+JSON.stringify(f));
    assert.ok(f.tip[2]-f.grip[2]<-.28,'Klinge zeigt nicht vor den Spieler: '+JSON.stringify(f));
   }
   if(i===7||i===13||i===20)await p.screenshot({path:path.join(out,'Hieb-'+i+'.png'),clip:{x:347,y:284,width:264,height:189}});
  }
  const active=frames.filter(f=>f.action==='Hieb'&&f.age/.54>=.28&&f.age/.54<=.69);
  assert.ok(active.length>=10&&active[0].tip[0]>.25&&active.at(-1).tip[0]<-.25,'Der Hieb muss vor dem Körper von rechts nach links ziehen.');
  await p.clock.runFor(370);await p.keyboard.press('ShiftLeft');
  for(let i=0;i<14;i++){await p.clock.runFor(24);await sample('Ausweichen');}
  assert.deepEqual(error,[]);
  await fs.writeFile(path.join(out,'rig-check.json'),JSON.stringify(frames,null,2));
  console.log('PASS:',frames.length,'gemessene Posen; Beckenabstand je Bein 0,095 m;',active.length,'aktive Hiebframes vor dem Körper.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
