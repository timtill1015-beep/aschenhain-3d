const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash-flood');
 await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 try{
 for(const mobile of [false,true]){
  const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1024,height:690},isMobile:mobile,hasTouch:mobile});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(pathToFileURL(path.join(root,'Aschenhain.html')).href);
  await p.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  if(mobile)await p.locator('#start-game').tap();else await p.locator('#start-game').click();
  async function at(dx,dz){
   await p.evaluate(([dx,dz])=>{const G=window.__aschenhain,s=G.relics.find(s=>s.puzzle==='flood'),x=s.x+dx,z=s.z+dz;
    Object.assign(G.player,{x,z,y:G.land(x,z),dx:0,dz:0,angle:0});},[dx,dz]);
   await p.waitForTimeout(140);
  }
  async function act(){if(mobile)await p.locator('#ash-interact').tap({force:true});else await p.keyboard.press('KeyE');}
  const msg=s=>p.waitForFunction(s=>window.__aschenhain.state.message.includes(s),s);
  await at(0,7);
  if(!mobile){
   await p.keyboard.down('KeyW');
   try{await p.waitForFunction(()=>window.__aschenhain.state.near==='Inschrift lesen',null,{timeout:8500});}
   finally{await p.keyboard.up('KeyW');}
  }else await at(0,2.1);
  await act();await msg('Erst hebt sich die Welle');
  assert.equal(await p.evaluate(()=>window.__aschenhain.state.relics.size),0);
  await at(3.8,1.66);await act();await msg('Die Zeichen erlöschen');
  await at(-3.8,1.68);await act();await msg('1/3');
  await act();await msg('bereits');
  await at(3.8,1.66);await act();await msg('2/3');
  await at(0,-3.22);await act();await msg('erhebt sich');
  await at(0,6.65);await p.waitForTimeout(360);
  await p.screenshot({path:path.join(out,mobile?'Versunkener-Schrein-Handy.png':'Versunkener-Schrein.png')});
  await at(0,2.1);await act();await msg('Gezeitenstein · +8');
  await act();assert.deepEqual(await p.evaluate(()=>[window.__aschenhain.state.maxHp,window.__aschenhain.state.relics.size]),[108,1]);
  await p.reload();await p.locator('#continue-game').click();
  await p.waitForFunction(()=>window.__aschenhain.state.relics.has(3));
  assert.equal(await p.evaluate(()=>window.__aschenhain.state.maxHp),108);
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS '+(mobile?'Touch':'Desktop')+': Altarhinweis, Fehlfolge, Reihenfolge, einmaliger Lohn und Ladevorgang');
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
