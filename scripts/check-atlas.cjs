const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash-atlas');
 await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 const game=pathToFileURL(path.join(root,'Aschenhain.html')).href;
 try{
 for(const [name,width,height,touch] of [['Desktop',1024,720,false],['Handy',390,844,true],['Querformat',740,360,true]]){
  const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(game);
  const activate=s=>touch?p.locator(s).tap():p.locator(s).click();
  await activate('#start-game');
  const map=async()=>{if(touch)await activate('#map-game');else await p.keyboard.press('KeyM');await p.locator('#ash-destination option').first().waitFor({state:'attached'});};
  await map();
  assert.equal(await p.locator('#ash-destination option').count(),10);
  const box=await p.locator('#ash-atlas-controls').boundingBox();
  assert.ok(box.y>=0&&box.y+box.height<=height,`Clipped controls for ${name}: ${JSON.stringify(box)}`);
  if(!touch){
   await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'map-back');
   await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'ash-destination');
   await p.keyboard.press('Enter');assert.ok(await p.locator('#ash-map').isVisible());
   await p.locator('#map-back').focus();
  }else await p.locator('#ash-destination').tap();
  await p.locator('#ash-destination').selectOption('5');
  assert.match(await p.locator('#ash-destination-info').textContent(),/\d+ m Luftlinie/);
  assert.equal(await p.locator('#ash-atlas-waypoint').getAttribute('visibility'),'visible');
  await p.screenshot({path:path.join(out,'Atlas-'+name+'.png')});
  await activate('#ash-follow');
  await p.waitForFunction(()=>document.querySelector('#ash-nav').classList.contains('pinned')&&document.querySelector('#ash-nav').textContent.includes('Erlenmühle'));
  if(!touch)await p.screenshot({path:path.join(out,'Kompass.png')});
  await p.evaluate(()=>{const G=window.__aschenhain,{x,z}=G.relics[0];Object.assign(G.player,{x,z,y:G.land(x,z)});});
  await p.waitForFunction(()=>document.querySelector('#ash-nav').textContent.includes('Ziel erreicht'));
  await p.evaluate(()=>{const G=window.__aschenhain,{x,z}=G.cavePoints.entrance;Object.assign(G.player,{x,z,y:G.land(x,z)});});
  await p.waitForFunction(()=>window.__aschenhain.state.mineFound);
  await map();await p.locator('#ash-destination option[value="9"]').waitFor({state:'attached'});
  assert.equal(await p.locator('#ash-destination').inputValue(),'5');
  await p.locator('#ash-destination').selectOption('');
  assert.equal(await p.locator('#ash-atlas-waypoint').getAttribute('visibility'),'hidden');
  await activate('#map-back');
  await p.waitForFunction(()=>!document.querySelector('#ash-nav').classList.contains('pinned'));
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS '+name+' map layout, waypoints, HUD, cave unlock and reset to automatic');
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
