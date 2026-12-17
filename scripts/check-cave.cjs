const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash011-mine');
 await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 const game=pathToFileURL(path.join(root,'Aschenhain.html')).href,errors=[];
 try{
 for(const mobile of [false,true]){
  const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:960,height:600},isMobile:mobile,hasTouch:mobile});
  p.on('pageerror',err=>errors.push(err.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.clock.install({time:new Date('2026-01-01T10:00:00')});await p.goto(game);
  await p.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  if(mobile)await p.locator('#start-game').tap();else await p.locator('#start-game').click();
  await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+145));
  async function at(key,delta=0){
   await p.evaluate(({key,delta})=>{const G=window.__aschenhain,c=G.cavePoints,spot=Number.isInteger(key)?c.levers[key]:c[key],z=spot.z+delta;
    Object.assign(G.player,{x:spot.x,z,y:G.state.chapter==='forest'?G.land(spot.x,z):0,dx:0,dz:0,angle:0});},{key,delta});
   await p.clock.runFor(190);
  }
  async function act(){if(mobile)await p.locator('#ash-interact').tap({force:true});else await p.keyboard.press('KeyE');await p.clock.runFor(220);}
  function state(){return p.evaluate(()=>{const G=window.__aschenhain;return [G.state.chapter,G.state.maxHp,G.state.mineLevers.size,G.state.mineLoot];});}
  await at('entrance',2.25);await act();
  assert.equal((await state())[0],'cave');
  // Walk north into the central grate before releasing it.
  await p.evaluate(()=>{const h=window.__aschenhain.player;h.x=0;h.z=-12.9;h.dx=h.dz=0;});
  if(!mobile){
   await p.keyboard.down('KeyW');await p.clock.runFor(440);await p.keyboard.up('KeyW');
   assert.ok(await p.evaluate(()=>window.__aschenhain.player.z>-14.45));
  }
  await at(0,1.50);await act();assert.equal((await state())[2],1);
  await at(1,1.50);await act();assert.equal((await state())[2],2);
  if(!mobile){
   await p.evaluate(()=>{const h=window.__aschenhain.player;h.x=0;h.z=-12.9;h.dx=h.dz=0;});
   await p.keyboard.down('KeyW');await p.clock.runFor(540);await p.keyboard.up('KeyW');
   assert.ok(await p.evaluate(()=>window.__aschenhain.player.z<-15.4));
  }
  await p.evaluate(()=>{const h=window.__aschenhain.player;h.x=0;h.z=4.8;h.dx=h.dz=0;});
  await p.clock.runFor(550);
  assert.ok(await p.evaluate(()=>window.__aschenhain.metrics.draws<=35));
  await p.screenshot({path:path.join(out,mobile?'Erlenstollen-Handy.png':'Erlenstollen.png')});
  await at('loot',1.45);await act();assert.deepEqual(await state(),['cave',112,2,true]);
  await act();assert.equal((await state())[1],112);
  await at('exit',-1.46);await act();assert.equal((await state())[0],'forest');
  await p.reload();await p.clock.resume();await p.locator('#continue-game').click();
  await p.waitForFunction(()=>window.__aschenhain.state.mineLoot);
  assert.equal((await state())[1],112);
  await p.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: Stollen-Pforte blockiert vor zwei Schiebern, öffnet danach; Tastatur, Touch, einmalige Beute und Laden ohne Rune.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
