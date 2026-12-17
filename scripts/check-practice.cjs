const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const root=path.resolve(process.argv[2]||'aschenhain-game'),out=path.resolve(process.argv[3]||'/tmp/ash010-practice');
 await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--disable-background-networking']});
 const game=pathToFileURL(path.join(root,'Aschenhain.html')).href,errors=[];
 try{
 for(const mobile of [false,true]){
  const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:960,height:600},isMobile:mobile,hasTouch:mobile});
  p.on('pageerror',err=>errors.push(err.message));
  await p.clock.install({time:new Date('2026-01-01T10:00:00')});await p.goto(game);
  await p.waitForFunction(()=>window.__aschenhain?.metrics.draws>0);
  const old=JSON.stringify({runes:[0],last:0,elapsed:42,relics:[0],discoveries:[0],inner:false});
  await p.evaluate(old=>localStorage.setItem('aschenhain.checkpoint.v1',old),old);await p.reload();
  await p.locator('#continue-game').waitFor({state:'visible'});
  if(mobile)await p.locator('#practice-game').tap();else await p.locator('#practice-game').click();
  await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+145));
  const read=()=>p.evaluate(()=>{const G=window.__aschenhain,g=G.trialUnits[0];return {step:G.state.practiceStep,hold:g.hold,mode:g.mode,hp:G.player.hp,won:G.state.won,counter:G.player.counterTime};});
  const ahead=()=>p.evaluate(()=>{const G=window.__aschenhain;Object.assign(G.player,{x:0,z:1.75,y:0,dx:0,dz:0,angle:0});});
  async function press(id,key){return mobile?p.locator('#ash-'+id).tap({force:true}):p.keyboard.press(key);}
  async function windTime(){
   let s;
   for(let i=0;i<62;i++){await p.clock.runFor(64);s=await read();if(s.mode==='windup'&&s.hold<=.21&&s.hold>.10)return s;}
   throw Error('Windup not reached: '+JSON.stringify(s));
  }
  await ahead();await press('attack','Space');await p.clock.runFor(310);
  assert.equal((await read()).step,1);
  // A missed dodge leaves the exercise running without loss of health.
  await windTime();await p.clock.runFor(340);
  assert.deepEqual([(await read()).step,(await read()).hp],[1,100]);
  await windTime();await press('dodge','ShiftLeft');await p.clock.runFor(280);
  assert.equal((await read()).step,2);
  await ahead();await windTime();await press('parry','KeyQ');await p.clock.runFor(220);
  let s=await read();assert.equal(s.step,3);assert.ok(s.counter>0);assert.equal(s.hp,100);
  await p.screenshot({path:path.join(out,mobile?'Training-Handy.png':'Training-Desktop.png')});
  await press('attack','Space');await p.clock.runFor(330);
  assert.equal((await read()).won,true);
  assert.equal(await p.locator('#ash-end-name').textContent(),'Training abgeschlossen');
  const storage=await p.evaluate(()=>[localStorage.getItem('aschenhain.checkpoint.v1'),localStorage.getItem('aschenhain.trial-best.v1')]);
  assert.deepEqual(storage,[old,null]);await p.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: Training in 4 Schritten; Tastatur, Touch, Fehler ohne Schaden, Story und Rekord unverändert.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
