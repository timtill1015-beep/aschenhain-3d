const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash07-trial');
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 try{
  const game=pathToFileURL(path.join(root,'Aschenhain.html')).href,p=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[],network=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await p.goto(game);await p.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  const mark=JSON.stringify({runes:[0],last:0,elapsed:42,relics:[0],discoveries:[0],inner:false});
  await p.evaluate(mark=>localStorage.setItem('aschenhain.checkpoint.v1',mark),mark);
  await p.reload();await p.locator('#continue-game').waitFor({state:'visible'});
  await p.locator('#trial-game').click();await p.waitForFunction(()=>window.__aschenhain.state.chapter==='trial'&&window.__aschenhain.metrics.draws>0);
  assert.equal(await p.locator('#map-game').isVisible(),false);
  await p.waitForFunction(()=>window.__aschenhain.trialUnits[0].z>.7);
  await p.screenshot({path:path.join(out,'Nachtprobe.png')});
  await p.keyboard.press('Escape');
  await p.locator('#trial-exit').waitFor({state:'visible'});
  const stopped=await p.evaluate(()=>window.__aschenhain.state.elapsed);
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>window.__aschenhain.state.elapsed),stopped);
  await p.locator('#resume-game').click();
  for(const [w,total] of [[1,2],[2,3],[3,4]]){
   await p.waitForFunction(w=>window.__aschenhain.state.trialWave===w,w,{timeout:10000});
   assert.equal(await p.evaluate(()=>window.__aschenhain.state.trialLeft),total);
   for(let j=0;j<total;j++){
    const hits=await p.evaluate(j=>window.__aschenhain.trialUnits[j].hp,j);
    for(let n=hits-1;n>=0;n--){
     await p.evaluate(j=>{const G=window.__aschenhain,g=G.trialUnits[j],hero=G.player;
      for(const [i,o] of G.trialUnits.entries())if(o.hp>0){o.mode='recover';o.hold=10;if(i!==j){o.x=8;o.z=5+i;}}
      Object.assign(g,{x:0,z:0});
      Object.assign(hero,{x:0,z:1.55,y:0,dx:0,dz:0,angle:0,attackAge:1,hurt:0,stagger:0,roll:0});
     },j);
     await p.keyboard.press('Space');
     try{await p.waitForFunction(({j,n})=>window.__aschenhain.trialUnits[j].hp<=n,{j,n},{timeout:4200});}
     catch(err){
      console.error('strike',w,j,n,await p.evaluate(j=>{const G=window.__aschenhain,g=G.trialUnits[j];return {state:G.state,hero:[G.player.x,G.player.z,G.player.attackAge,G.player.attackResolved,G.player.stagger],guard:[g.hp,g.x,g.z,g.mode],focus:document.activeElement?.id};},j));throw err;
     }

    }
   }
  }
  await p.locator('#ash-end-name').waitFor({state:'visible'});
  assert.equal(await p.locator('#ash-end-name').innerText(),'Nachtprobe bestanden');
  const save=await p.evaluate(()=>[localStorage.getItem('aschenhain.checkpoint.v1'),Number(localStorage.getItem('aschenhain.trial-best.v1'))]);
  assert.equal(save[0],mark);assert.ok(save[1]>0);
  await p.screenshot({path:path.join(out,'Bestzeit.png')});
  await p.locator('#trial-home').click();await p.locator('#continue-game').click();
  await p.waitForFunction(()=>window.__aschenhain.state.chapter==='forest'&&window.__aschenhain.state.nRunes===1);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await mobile.goto(game);await mobile.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  await mobile.locator('#trial-game').tap();await mobile.waitForFunction(()=>window.__aschenhain.state.chapter==='trial');
  assert.ok(await mobile.locator('#ash-attack').isVisible());
  assert.ok(await mobile.locator('#ash-stamina').isVisible());
  await mobile.screenshot({path:path.join(out,'Nachtprobe-Handy.png')});
  console.log('PASS: 3 Wellen, Schaden mit echter Tastatur, Pause, lokaler Rekord, separater Story-Spielstand, Touch-HUD.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
