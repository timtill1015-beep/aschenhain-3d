const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash05');
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||path.resolve('hemland-runtime/tmp/chromium'),headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await page.goto(pathToFileURL(path.join(root,'Aschenhain.html')).href);
  await page.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  await page.locator('#start-game').click();
  async function near(i,z){
    await page.evaluate(({i,z})=>{const G=window.__aschenhain,p=G.relics[i];Object.assign(G.player,{x:p.x,z:p.z+z,y:G.land(p.x,p.z+z),dx:0,dz:0});},{i,z});
    await page.waitForFunction(i=>window.__aschenhain.state.discoveries.has(i),i);
  }
  for(const [i,name] of ['Erlenmuehle','Koehlerlager','Rabenwarte'].entries()){
   await near(i,7);
   await page.waitForFunction(i=>window.__aschenhain.state.message.includes(window.__aschenhain.relics[i].name),i);
   await page.waitForTimeout(600);
   await page.screenshot({path:path.join(out,name+'.png')});
   await page.keyboard.down('KeyW');
   try{await page.waitForFunction(()=>window.__aschenhain.state.near==='Relikt bergen',null,{timeout:9500});}finally{await page.keyboard.up('KeyW');}
   await page.keyboard.press('KeyE');
   await page.waitForFunction(i=>window.__aschenhain.state.relics.size===i+1,i);
   assert.equal(await page.evaluate(()=>window.__aschenhain.state.maxHp),108+i*8);
   await page.keyboard.press('KeyE');assert.equal(await page.evaluate(()=>window.__aschenhain.state.relics.size),i+1);
  }
  await page.keyboard.press('KeyM');
  await page.waitForFunction(()=>document.querySelectorAll('.atlas-side.done').length===3);
  assert.match(await page.locator('#atlas-hint').innerText(),/3\/4 Relikte/);
  await page.reload();await page.locator('#continue-game').click();
  await page.waitForFunction(()=>window.__aschenhain.state.relics.size===3);
  assert.deepEqual(await page.evaluate(()=>{const G=window.__aschenhain;return [G.state.nRunes,G.state.maxHp,G.player.hp,G.player.z];}),[0,124,124,48]);
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('PASS: 3 Relikte mit echtem Tastatur-Laufweg, keine Duplikate, 124 Max-LP und Laden ohne Rune.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
