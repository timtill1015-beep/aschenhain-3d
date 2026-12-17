#!/usr/bin/env node
'use strict';

// Automated local smoke test; no install, services, or external traffic.
// Usage: node check-game.cjs <project-root> [--out <dir>] [--only desktop|mobile]
// Env overrides: ASCHENHAIN_CHROMIUM, ASCHENHAIN_DEPS, ASCHENHAIN_MOVE_SELECTOR,
// ASCHENHAIN_DESKTOP_DRAWS / _TRIANGLES, ASCHENHAIN_MOBILE_DRAWS / _TRIANGLES,
// ASCHENHAIN_TIMEOUT_MS. frameMs is reported, not a pass/fail criterion on SwiftShader.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const { pipeline } = require('node:stream/promises');
const { createReadStream, existsSync } = require('node:fs');

const deps = process.env.ASCHENHAIN_DEPS || './node_modules';
function dependency(name) {
  try { return require(name); }
  catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return require(path.join(deps, name));
  }
}
function numberEnv(name, defaultValue) {
  const x = process.env['ASCHENHAIN_' + name];
  const n = x === undefined ? defaultValue : Number(x);
  assert(Number.isFinite(n) && n > 0, 'Invalid ASCHENHAIN_' + name);
  return n;
}
const mime = {
  '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json','.gltf':'model/gltf+json','.glb':'model/gltf-binary',
  '.wasm':'application/wasm','.bin':'application/octet-stream',
  '.png':'image/png','.webp':'image/webp','.jpeg':'image/jpeg','.jpg':'image/jpeg',
  '.svg':'image/svg+xml','.ico':'image/x-icon','.ktx2':'image/ktx2',
  '.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav',
  '.woff':'font/woff','.woff2':'font/woff2'
};
async function serve(project) {
  const root = await fs.realpath(project);
  assert((await fs.stat(path.join(root, 'index.html'))).isFile(), 'No readable index.html in project root');
  const inside = p => p === root || p.startsWith(root + path.sep);
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
      const raw = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      assert(!raw.includes('\0') && !raw.includes('\\'), 'Invalid URL path');
      let file = path.resolve(root, '.' + raw);
      if (!inside(file)) { res.writeHead(403).end(); return; }
      if (raw.endsWith('/')) file = path.join(file, 'index.html');
      file = await fs.realpath(file);
      if (!inside(file)) { res.writeHead(403).end(); return; }
      const stat = await fs.stat(file);
      if (!stat.isFile()) { res.writeHead(404).end(); return; }
      res.writeHead(200, {
        'content-type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'content-length': stat.size, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'
      });
      if (req.method === 'HEAD') res.end(); else await pipeline(createReadStream(file), res);
    } catch (error) {
      if (res.headersSent || res.destroyed) return;
      const status = error.code === 'ENOENT' || error.code === 'ENOTDIR' ? (req.url === '/favicon.ico' ? 204 : 404) :
        error.name === 'URIError' || error.code === 'ERR_ASSERTION' ? 400 : 500;
      res.writeHead(status).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return { url: 'http://127.0.0.1:' + server.address().port, close: () => new Promise(resolve => server.close(resolve)) };
}

function analyzePng(buffer) {
  const { PNG } = dependency('pngjs');
  const {width, height, data} = PNG.sync.read(buffer);
  assert(width >= 160 && height >= 160, 'Canvas screenshot is too small: ' + width + 'x' + height);
  const bins = new Set(), luminance = [];
  const stride = Math.max(1, Math.floor(Math.min(width, height) / 100));
  const darkByCell = Array.from({length: 9}, () => [0,0,false]);
  let opaque = 0;
  // Skip screen edges so HUD text and the control overlays cannot alone pass.
  for (let y = Math.floor(height * .15); y < height * .85; y += stride) for (let x = Math.floor(width * .12); x < width * .88; x += stride) {
    const i = (y * width + x) * 4;
    const r = data[i], g = data[i+1], b = data[i+2];
    if (data[i+3] >= 240) opaque++;
    const l = Math.round(r*.2126 + g*.7152 + b*.0722);
    bins.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
    luminance.push(l);
    const cell = darkByCell[3*Math.min(2,Math.floor(y/height*3)) + Math.min(2,Math.floor(x/width*3))];
    if (!cell[2]) { cell[0] = cell[1] = l; cell[2] = true; }
    else { cell[0] = Math.min(cell[0],l); cell[1] = Math.max(cell[1],l); }
  }
  luminance.sort((a,b)=>a-b);
  const contrast = percentile(luminance,.9) - percentile(luminance,.1);
  const activeCells = darkByCell.filter(([min,max])=>max-min>20).length;
  assert(opaque/luminance.length>=.95 && bins.size>=14 && contrast>=15 && activeCells>=3,
    'Canvas looks blank/flat: ' + JSON.stringify({width,height,opaque:opaque/luminance.length,colors:bins.size,contrast,activeCells}));
  return {width,height,colors:bins.size,contrast,activeCells};
}

function percentile(sorted,p) { return sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))]; }
function position(page) {
  return page.evaluate(() => {
    const p0 = window.__aschenhain.player;
    const p = p0.position || p0.object?.position || p0.mesh?.position || p0.root?.position || p0.pos || p0;
    return { x: Number(p.x), z: Number(p.z) };
  });
}
async function waitForFrames(page, count) {
  const ready = await page.evaluate(n => new Promise(resolve => {
    const watchdog = setTimeout(()=>resolve(false),15000);
    function step() { if (--n <= 0) {clearTimeout(watchdog);resolve(true);} else requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }), count);
  assert(ready,'Rendering did not advance '+count+' frames within 15 seconds');
}
async function desktopMove(page) {
  await page.keyboard.down('w');
  try { await page.waitForTimeout(900); }
  finally { await page.keyboard.up('w'); }
}
async function mobileMove(page, context) {
  const configured = process.env.ASCHENHAIN_MOVE_SELECTOR;
  const selector = configured || '#ash-stick, #move-pad, #movePad, #move-stick, #moveStick, #joystick, [data-control="move"], [data-stick="move"], [data-action="forward"], [data-key="w"]';
  const options = await page.locator(selector).all();
  let control;
  for (const candidate of options) if (await candidate.isVisible()) { control = candidate; break; }
  assert(control, 'No visible mobile movement control; set ASCHENHAIN_MOVE_SELECTOR to the joystick or forward button.');
  const box = await control.boundingBox();
  assert(box && box.width >= 24 && box.height >= 24, 'Mobile movement target too small');
  const x = box.x+box.width*.5, y = box.y+box.height*.52;
  const delta = Math.min(32,box.height*.29);
  const sender = await context.newCDPSession(page);
  try {
    await sender.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[{x,y,id:1}]});
    await sender.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[{x,y:y-delta,id:1}]});
    await page.waitForTimeout(1100);
  } finally {
    await sender.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]}).catch(()=>{});
    await sender.detach().catch(()=>{});
  }
}
async function sample(page) {
  return page.evaluate(() => new Promise((resolve,reject) => {
    const rows = [];
    const deadline = setTimeout(()=>reject(new Error('Rendering did not advance 16 frames within 20 seconds')),20000);
    function step() {
      const m = window.__aschenhain.metrics;
      rows.push({draws:Number(m.draws),triangles:Number(m.triangles),frameMs:Number(m.frameMs)});
      if (rows.length === 16) {clearTimeout(deadline);resolve(rows);} else requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }));
}
function stats(rows) {
  assert(rows.every(r=>Number.isFinite(r.draws)&&r.draws>0&&Number.isFinite(r.triangles)&&r.triangles>0&&Number.isFinite(r.frameMs)&&r.frameMs>=0),
    'Invalid renderer metrics: ' + JSON.stringify(rows));
  const sorted = rows.map(r=>r.frameMs).sort((a,b)=>a-b);
  const round = x=>Math.round(x*10)/10;
  return {samples:rows.length,draws:Math.max(...rows.map(r=>r.draws)),triangles:Math.max(...rows.map(r=>r.triangles)),
    medianFrameMs:round(percentile(sorted,.5)),p90FrameMs:round(percentile(sorted,.90)),peakFrameMs:round(sorted.at(-1))};
}
async function check(browser, url, name, out) {
  const mobile = name === 'mobile';
  const context = await browser.newContext({
    viewport: mobile ? {width:390,height:844} : {width:960,height:600},
    deviceScaleFactor:1, isMobile:mobile, hasTouch:mobile, serviceWorkers:'block'
  });
  const errors = [], remote = [];
  const page = await context.newPage();
  const timeout = numberEnv('TIMEOUT_MS',60000);
  page.setDefaultTimeout(timeout);
  page.on('pageerror', e => errors.push('JavaScript: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('Console: ' + m.text()); });
  page.on('response', r => { if (r.status()>=400) errors.push('HTTP '+r.status()+': '+r.url()); });
  page.on('requestfailed', r => {
    const reason = r.failure()?.errorText;
    if (reason !== 'net::ERR_ABORTED') errors.push((reason||'Request failed') + ': ' + r.url());
  });
  await context.route('**/*', async route => {
    const request = route.request().url();
    if (request === url || request.startsWith(url+'/') || /^(data|blob|about):/.test(request)) await route.continue();
    else { remote.push(request); await route.abort('blockedbyclient'); }
  });
  try {
    await page.goto(url, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.__aschenhain?.state && window.__aschenhain?.player && window.__aschenhain?.metrics);
    const start = page.locator('#start-game');
    await start.waitFor({state:'visible'});
    if (mobile) await start.tap(); else await start.click();
    await page.waitForFunction(() => Number(window.__aschenhain.metrics.draws)>0 && Number(window.__aschenhain.metrics.triangles)>0);
    await waitForFrames(page, 5);
    const canvas = page.locator('canvas#game');
    assert(await canvas.isVisible(), 'Missing visible canvas#game');
    const view = await page.evaluate(() => {
      const c = document.querySelector('#game'), b = c.getBoundingClientRect();
      return {cssWidth:b.width,cssHeight:b.height,canvasWidth:c.width,canvasHeight:c.height,
        viewportWidth:innerWidth,viewportHeight:innerHeight,horizontalOverflow:document.documentElement.scrollWidth-innerWidth,
        coarse:matchMedia('(pointer:coarse)').matches};
    });
    assert(view.canvasWidth>=160&&view.canvasHeight>=160&&view.cssWidth>=view.viewportWidth*.83&&view.cssHeight>=view.viewportHeight*.83, 'Canvas is not filling the viewport: ' + JSON.stringify(view));
    assert(view.horizontalOverflow<=2,'Page overflows horizontally: '+JSON.stringify(view));
    if (mobile) assert(view.viewportWidth<=400&&view.coarse, 'Missing mobile viewport meta or coarse pointer support: '+JSON.stringify(view));
    const s = await page.evaluate(() => {
      const a = window.__aschenhain;
      const {nRunes,hp,opened,won,dead,zone} = a.state;
      return {nRunes,hp,opened,won,dead,zone,reset:typeof a.reset,useNearest:typeof a.useNearest};
    });
    assert.equal(s.reset,'function','Missing test hook reset');
    assert.equal(s.useNearest,'function','Missing test hook useNearest');
    assert.equal(s.nRunes,0,'A new run should have zero runes');
    assert(Number.isFinite(s.hp)&&s.hp>0&&!s.opened&&!s.won&&!s.dead,'New run has invalid state: '+JSON.stringify(s));
    const at = await position(page);
    assert(Number.isFinite(at.x)&&Number.isFinite(at.z)&&Math.hypot(at.x,at.z-48)<2,'Expected spawn near (0,48), got '+JSON.stringify(at));
    const shot = path.join(out,name+'.png');
    const image = analyzePng(await canvas.screenshot({path:shot,timeout}));
    const budget = {draws:numberEnv(name.toUpperCase()+'_DRAWS',mobile?170:240),
      triangles:numberEnv(name.toUpperCase()+'_TRIANGLES',mobile?180000:300000)};
    const idle = stats(await sample(page));
    if (mobile) await mobileMove(page,context); else await desktopMove(page);
    await waitForFrames(page,2);
    const end = await position(page);
    const moved = Math.hypot(end.x-at.x,end.z-at.z);
    assert(moved >= .50 && moved <= 24, name+' movement did not produce expected displacement: '+JSON.stringify({at,end,moved}));
    const movedMetrics = stats(await sample(page));
    for (const [label,m] of [['spawn',idle],['after movement',movedMetrics]])
      assert(m.draws<=budget.draws&&m.triangles<=budget.triangles,name+' '+label+' over render budget: '+JSON.stringify({metrics:m,budget}));
    assert(remote.length===0,'External assets requested (game must work offline): '+Array.from(new Set(remote)).join(', '));
    assert(errors.length===0,'Browser errors:\n'+Array.from(new Set(errors)).join('\n'));
    return {name,screenshot:shot,image,view,state:s,spawn:at,end,moved:+moved.toFixed(2),idle,afterMovement:movedMetrics,budget};
  } catch (error) {
    await page.screenshot({path:path.join(out,name+'-failure.png'),timeout:6000}).catch(()=>{});
    if (remote.length||errors.length) error.message += '\n' + Array.from(new Set([...remote,...errors])).join('\n');
    throw error;
  } finally { await context.close(); }
}

function args(argv) {
  let project,out,only,binary;
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    if(a==='--out') out=argv[++i];
    else if(a==='--only') {only=argv[++i];assert(['desktop','mobile'].includes(only),'--only expects desktop or mobile');}
    else if(a==='--browser') binary=argv[++i];
    else if(a.startsWith('-')) throw Error('Unknown option: '+a);
    else {assert(!project,'One project root is required');project=a;}
  }
  assert(project,'Usage: node check-game.cjs <project-root> [--out <dir>] [--only desktop|mobile] [--browser <binary>]');
  return {project:path.resolve(project),out:path.resolve(out||'aschenhain-qa'),only,binary};
}
async function selfTest() {
  const { PNG } = dependency('pngjs');
  const p = new PNG({width:200,height:200});
  for(let y=0;y<200;y++)for(let x=0;x<200;x++){
    const i=4*(y*200+x);p.data[i]=x;p.data[i+1]=y;p.data[i+2]=(x*y)%255;p.data[i+3]=255;
  }
  assert(analyzePng(PNG.sync.write(p)).colors>14);
  for(let i=0;i<p.data.length;i+=4){p.data[i]=p.data[i+1]=p.data[i+2]=128;}
  assert.throws(()=>analyzePng(PNG.sync.write(p)),/Canvas looks blank/);
  const work=await fs.mkdtemp(path.join(os.tmpdir(),'qa-aschenhain-'));
  let local;
  try {
    await fs.writeFile(path.join(work,'index.html'),'<!doctype html><title>ok</title>');
    await fs.writeFile(path.join(work,'actor.mjs'),'export const x=1;');
    await fs.symlink(path.join(work,'..'),path.join(work,'outside'));
    local=await serve(work);
    assert((await (await fetch(local.url)).text()).includes('<title>ok</title>'));
    assert.equal((await fetch(local.url+'/actor.mjs')).headers.get('content-type'),'text/javascript; charset=utf-8');
    assert.equal((await fetch(local.url+'/outside/'+path.basename(work)+'/index.html')).status,200);
    const actualExternal=path.join(path.dirname(work),'qa-test-nonpublic-'+process.pid);
    await fs.writeFile(actualExternal,'test');
    try { assert.equal((await fetch(local.url+'/outside/'+path.basename(actualExternal))).status,403); }
    finally { await fs.unlink(actualExternal); }
    assert.equal((await fetch(local.url+'/missing')).status,404);
  } finally {
    if(local)await local.close();
    await fs.rm(work,{recursive:true,force:true});
  }
  console.log('PASS: local server, MIME/security checks, PNG flat-vs-rendered checks (no browser launched)');
}
async function main(){
  if(process.argv[2]==='--self-test') return selfTest();
  const cfg=args(process.argv.slice(2)),{chromium}=dependency('playwright-core');
  const search=[process.cwd(),__dirname,path.join(__dirname,'..'),path.join(__dirname,'../..')];
  const localBinary=search.map(p=>path.resolve(p,'hemland-runtime','tmp','chromium')).find(existsSync)
    ||path.resolve('hemland-runtime','tmp','chromium');
  const binary=path.resolve(cfg.binary||process.env.ASCHENHAIN_CHROMIUM||localBinary);
  assert(existsSync(binary),'Chromium executable not found: '+binary);
  await fs.mkdir(cfg.out,{recursive:true});
  const local=await serve(cfg.project);
  let browser;
  try {
    browser=await chromium.launch({executablePath:binary,headless:true,
      args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking']});
    const rows=[];
    for(const mode of cfg.only?[cfg.only]:['desktop','mobile']){
      try {const v=await check(browser,local.url,mode,cfg.out);rows.push(v);console.log(JSON.stringify({pass:true,...v}));}
      catch(e){rows.push({name:mode,error:e.message});console.error('FAIL '+mode+': '+e.message);process.exitCode=1;}
    }
    await fs.writeFile(path.join(cfg.out,'report.json'),JSON.stringify({
      engine:'headless Chromium / SwiftShader',frameTimesComparableToDevice:false,results:rows
    },null,2)+'\n');
  } finally {if(browser)await browser.close();await local.close();}
}
if(require.main===module) main().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
module.exports={serve,analyzePng,stats,args};
