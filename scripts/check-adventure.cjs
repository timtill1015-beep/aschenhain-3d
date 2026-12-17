const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash-story');
 await fs.mkdir(out,{recursive:true});
 const bin=process.env.CHROMIUM_BIN||path.resolve('node_modules/.cache/chromium');
 const browser=await chromium.launch({executablePath:bin,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await page.goto(pathToFileURL(path.join(root,'Aschenhain.html')).href);
  await page.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  await page.screenshot({path:path.join(out,'Titel.png')});
  await page.locator('#start-game').click();
  await page.waitForFunction(()=>window.__aschenhain.state.started);
  await page.screenshot({path:path.join(out,'Kohlenwacht.png')});
  await page.keyboard.press('KeyM');
  await page.locator('#ash-map').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#ash-atlas-trails').getAttribute('d')?.length>20);
  assert.equal(await page.locator('#ash-atlas-you').getAttribute('cy'),'48.0');
  const mapTime=await page.evaluate(()=>window.__aschenhain.state.elapsed);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(300); await page.keyboard.up('KeyW');
  assert.equal(await page.evaluate(()=>window.__aschenhain.state.elapsed),mapTime);
  await page.screenshot({path:path.join(out,'Weltkarte.png')});
  await page.keyboard.press('Escape');
  await page.locator('#ash-map').waitFor({state:'hidden'});

  await page.evaluate(()=>{const G=window.__aschenhain;G.player.x=0;G.player.z=-50;G.player.y=G.land(0,-50);});
  await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>window.__aschenhain.state.message.includes('fehlen'));
  assert.equal(await page.evaluate(()=>window.__aschenhain.state.opened),false);
  if(process.env.ASH_BOSS_ONLY==='1'||process.env.ASH_COURT_ONLY==='1'){
   await page.evaluate(()=>{const G=window.__aschenhain;
    for(const g of G.guards){g.hp=0;g.hold=-2;}
    for(const [i,p] of G.runeSpots.entries()){
     G.player.x=p.x;G.player.z=p.z+2.42;G.useNearest();
    }
   });
  }else for(let id=0;id<3;id++){
   await page.evaluate(i=>{const G=window.__aschenhain,p=G.runeSpots[i];G.player.x=p.x;G.player.z=p.z+2.32;G.player.y=G.land(G.player.x,G.player.z);},id);
   if(id===0){await page.keyboard.press('KeyE');await page.waitForFunction(()=>window.__aschenhain.state.message.includes('Wächter'));}
   const members=await page.evaluate(i=>window.__aschenhain.guards.map((g,j)=>g.rune===i?j:null).filter(j=>j!==null),id);
   for(const j of members){
    const hits=await page.evaluate(k=>window.__aschenhain.guards[k].hp,j);
    for(let n=0;n<hits;n++){
     await page.evaluate(k=>{const G=window.__aschenhain,g=G.guards[k],p=G.player;
      g.mode='stagger';g.hold=10;p.x=g.x;p.z=g.z+1.25;p.y=G.land(p.x,p.z);p.angle=0;p.attackAge=1;p.hurt=1;p.roll=0;
     },j);
     await page.keyboard.press('Space');
     await page.waitForFunction(({j,remain})=>window.__aschenhain.guards[j].hp<=remain,{j,remain:hits-n-1},{timeout:6500});
    }
   }
   await page.evaluate(i=>{const G=window.__aschenhain,p=G.runeSpots[i];G.player.x=p.x;G.player.z=p.z+2.42;G.player.y=G.land(G.player.x,G.player.z);},id);
   await page.keyboard.press('KeyE');
   await page.waitForFunction(n=>window.__aschenhain.state.nRunes===n,id+1);
   console.log('Rune',id+1,'nach Kampf und Interaktion aktiviert');
   if(id===0){
    await page.reload();
    await page.locator('#continue-game').click();
    await page.waitForFunction(()=>window.__aschenhain.state.nRunes===1);
    const saved=await page.evaluate(()=>({hp:window.__aschenhain.state.hp,guards:window.__aschenhain.state.guardLeft}));
    assert.deepEqual(saved,{hp:100,guards:3});
    assert.ok(await page.evaluate(()=>Math.abs(window.__aschenhain.player.x+31)<.1));
    await page.keyboard.press('KeyM');
    await page.waitForFunction(()=>document.querySelectorAll('.atlas-rune.done').length===2);
    await page.keyboard.press('KeyM');
   }

  }
  if(process.env.ASH_COURT_ONLY==='1'){
   await page.evaluate(()=>{const b=window.__aschenhain.boss;b.hp=0;b.mode='fallen';b.hold=0;});
  }else{
  await page.evaluate(()=>{const G=window.__aschenhain;G.player.x=0;G.player.z=-42.55;G.player.y=G.land(0,-42.55);G.player.angle=0;G.player.attackAge=1;G.player.stagger=0;});
  await page.waitForFunction(()=>window.__aschenhain.boss.mode==='rest',null,{timeout:8500});
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>window.__aschenhain.state.message.includes('Rüstung'),null,{timeout:6000});
  assert.equal(await page.evaluate(()=>window.__aschenhain.boss.hp),7);
  await page.waitForFunction(()=>window.__aschenhain.boss.mode==='windup');
  if(process.env.ASH_BOSS_SCREENSHOT==='1')await page.screenshot({path:path.join(out,'Mondhirsch.png')});
  await page.keyboard.down('KeyS');
  try{await page.waitForFunction(()=>window.__aschenhain.boss.mode==='recover');}finally{await page.keyboard.up('KeyS');}
  const before=await page.evaluate(()=>({hp:window.__aschenhain.player.hp,attack:window.__aschenhain.boss.attack,opened:window.__aschenhain.state.opened}));
  assert.deepEqual(before,{hp:100,attack:'wave',opened:false});
  const attacks=new Set(['wave']);
  for(let hits=7;hits>0;){
    await page.waitForFunction(()=>window.__aschenhain.boss.mode==='recover'&&window.__aschenhain.boss.hold>.33,null,{timeout:12000});
    attacks.add(await page.evaluate(()=>window.__aschenhain.boss.attack));
    await page.evaluate(()=>{const G=window.__aschenhain,p=G.player;
      p.x=0;p.z=-42.72;p.dx=p.dz=0;p.angle=0;p.attackAge=1;p.hurt=0;p.roll=0;p.stagger=0;
    });
    await page.keyboard.press('Space');
    await page.waitForFunction(n=>window.__aschenhain.boss.hp===n,hits-1,{timeout:3200});
    hits--;
    if(hits&&hits%2===1){
      await page.evaluate(()=>{const G=window.__aschenhain;G.player.z=-41;G.player.dz=0;});
      await page.waitForFunction(()=>window.__aschenhain.boss.mode==='windup',null,{timeout:8000});
      const attack=await page.evaluate(()=>window.__aschenhain.boss.attack);attacks.add(attack);
      await page.keyboard.down('KeyD');
      try{await page.waitForFunction(()=>window.__aschenhain.boss.mode==='recover');}finally{await page.keyboard.up('KeyD');}
    }
  }
  assert.equal(attacks.size,2);
  assert.equal(await page.evaluate(()=>window.__aschenhain.boss.mode),'fallen');
  console.log('Mondhirsch: Rüstung, Stoßwelle, Mondmal, Gegenangriff und Sieg getestet.');
  }
  await page.evaluate(()=>{const G=window.__aschenhain;G.player.x=0;G.player.z=-48.95;G.player.y=G.land(0,-48.95);G.player.angle=0;G.player.attackAge=1;G.player.stagger=0;});
  await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>window.__aschenhain.state.opened);
  await page.waitForTimeout(340);
  await page.screenshot({path:path.join(out,'Mondpforte.png')});
  await page.keyboard.down('KeyW');
  try{await page.waitForFunction(()=>window.__aschenhain.state.chapter==='court',null,{timeout:8000});}finally{await page.keyboard.up('KeyW');}
  assert.equal(await page.evaluate(()=>window.__aschenhain.state.won),false);
  await page.waitForFunction(()=>window.__aschenhain.metrics.draws>0&&window.__aschenhain.metrics.draws<=34);
  const courtMetrics=await page.evaluate(()=>({...window.__aschenhain.metrics}));
  assert.ok(courtMetrics.triangles<25000);
  console.log('Sternenhof Renderbudget:',courtMetrics);
  await page.screenshot({path:path.join(out,'Sternenhof.png')});

  await page.reload();
  await page.locator('#continue-game').click();
  await page.waitForFunction(()=>window.__aschenhain.state.chapter==='court');
  await page.keyboard.press('KeyM');
  await page.locator('#court-atlas').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  async function at(which){
   await page.evaluate(k=>{const G=window.__aschenhain,p=k===3?G.court.altar:G.court.spots[k];G.player.x=p.x;G.player.z=p.z+2.25;G.player.dx=G.player.dz=0;},which);
   await page.keyboard.press('KeyE');
  }
  await at(3);await page.waitForFunction(()=>window.__aschenhain.state.message.includes('gemeißelt'));
  await at(2);await page.waitForFunction(()=>window.__aschenhain.state.message.includes('erlischt'));
  for(const [j,id] of [1,2,0].entries()){
   await at(id);await page.waitForFunction(n=>window.__aschenhain.state.constellation.length===n,j+1);
  }
  await page.screenshot({path:path.join(out,'Sternenaltar.png')});
  await at(3);
  await page.locator('#restart-game').waitFor({state:'visible'});
  await page.screenshot({path:path.join(out,'Sieg.png')});
  await page.locator('#restart-game').click();
  await page.waitForFunction(()=>!window.__aschenhain.state.won&&window.__aschenhain.state.nRunes===0);
  const state=await page.evaluate(()=>({hp:window.__aschenhain.state.hp,metrics:window.__aschenhain.metrics}));
  assert.equal(await page.evaluate(()=>localStorage.getItem('aschenhain.checkpoint.v1')),null);
  const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  mobile.on('pageerror',e=>errors.push(e.message));
  mobile.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await mobile.goto(pathToFileURL(path.join(root,'Aschenhain.html')).href);
  await mobile.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  await mobile.locator('#start-game').tap();
  await mobile.locator('#map-game').tap();
  await mobile.waitForFunction(()=>document.querySelector('#ash-atlas-trails').getAttribute('d')?.length>20);
  const btn=await mobile.locator('#map-back').boundingBox(),svg=await mobile.locator('#ash-atlas').boundingBox();
  assert.ok(btn.width>=44&&btn.height>=44&&svg.x>=0&&svg.y+svg.height<=844);
  await mobile.screenshot({path:path.join(out,'Weltkarte-Handy.png')});
  await mobile.locator('#map-back').tap();
  await mobile.locator('#ash-map').waitFor({state:'hidden'});
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('PASS offline no network; combat, three runes, gate, victory and replay',state);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
