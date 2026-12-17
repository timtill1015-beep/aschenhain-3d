const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash08-parry');
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 const game=pathToFileURL(path.join(root,'Aschenhain.html')).href,errors=[],remote=[];
 try{
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:960,height:600},isMobile:mobile,hasTouch:mobile});
   page.on('pageerror',err=>errors.push(err.message));page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
   await page.clock.install({time:new Date('2026-01-01T10:00:00')});
   await page.goto(game);
   await page.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
   if(mobile)await page.locator('#trial-game').tap();else await page.locator('#trial-game').click();
   await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+145));
   async function state(){return page.evaluate(()=>{const G=window.__aschenhain,h=G.player,g=G.trialUnits[0];return {hp:h.hp,ghp:g.hp,counter:h.counterTime,parry:h.parryTime,gmode:g.mode};});}
   async function line(hold,angle=0){
    await page.evaluate(({hold,angle})=>{
     const G=window.__aschenhain;
     Object.assign(G.player,{x:0,z:0,y:0,dx:0,dz:0,hp:100,attackAge:1,attackResolved:true,roll:0,rollCD:0,hurt:0,stagger:0,angle,parryCD:0,parryTime:0,parryFlash:0,counterTime:0,counterTarget:null});
     Object.assign(G.trialUnits[0],{x:0,z:-1.55,hp:3,maxHp:3,hold,mode:'windup'});
     Object.assign(G.trialUnits[1],{x:7,z:-3,hold:20,mode:'recover'});
    },{hold,angle});
   }
   const parry=()=>mobile?page.locator('#ash-parry').tap({force:true}):page.keyboard.press('KeyQ');
   await line(.105);await parry();await page.clock.runFor(179);
   const covered=await state();
   assert.equal(covered.hp,100);assert.equal(covered.gmode,'stagger');assert.ok(covered.counter>1);
   await page.screenshot({path:path.join(out,mobile?'Parade-Handy.png':'Parade-Desktop.png')});
   if(mobile)await page.locator('#ash-attack').tap({force:true});else await page.keyboard.press('Space');
   await page.clock.runFor(270);
   const hit=await state();assert.equal(hit.ghp,1);assert.equal(hit.counter,0);
   await line(.43);await parry();await page.clock.runFor(565);
   assert.ok((await state()).hp<100,'A mistimed parry must not protect the player');
   await line(.105,Math.PI);await parry();await page.clock.runFor(190);
   assert.ok((await state()).hp<100,'The player cannot parry attackers behind them');
   await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  console.log('PASS: desktop Q and touchscreen, front parry, doubled riposte, expired window and back attack.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
