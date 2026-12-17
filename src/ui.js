export function setupUI(){
  const $=id=>document.getElementById(id);
  const root=$('ash-ui'),stick=$('ash-stick'),knob=$('ash-knob'),hp=$('ash-health');
  const runeIcons=Array.from(root.querySelectorAll('.ash-rune-icons svg'));
  const screens={title:$('ash-title'),play:$('ash-play'),pause:$('ash-pause'),help:$('ash-help'),map:$('ash-map'),end:$('ash-end')};
  const input={x:0,z:0,attack:false,dodge:false,interact:false,parry:false,pause:false};
  const pressed=new Set();
  const moves=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
  const actions={Space:'attack',ShiftLeft:'dodge',ShiftRight:'dodge',KeyE:'interact',KeyQ:'parry'};
  let screen='title',back='title',pid=null,cx=0,cy=0,radius=1,sx=0,sz=0,previousHp=-1,previousMax=-1,previousRunes=-1;
  let runes=0,previousStamina=-1,previousParry=-1,bossHealth=-1,isTrial=false,inMine=false;
  const stamina=$('ash-stamina'),pm=$('ash-parry-meter'),hint=$('ash-prompt');
  const setText=(node,s)=>{if(node.textContent!==s)node.textContent=s;};
  const hide=(node,value)=>{if(node.hidden!==value)node.hidden=value;};
  const coarse=window.matchMedia?.('(pointer:coarse)');
  function setTouch(value){root.classList.toggle('ash-touch',!!value);}
  setTouch(coarse?.matches||navigator.maxTouchPoints>0);
  coarse?.addEventListener?.('change',e=>setTouch(e.matches||navigator.maxTouchPoints>0));
  const held=(a,b)=>Number(pressed.has(a)||pressed.has(b));
  function axes(){
    const x=sx+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    const z=sz+held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
    const scale=Math.max(1,Math.hypot(x,z));
    input.x=x/scale;input.z=z/scale;
  }
  function releaseStick(e){
    if(pid===null||(e&&pid!==e.pointerId))return;
    pid=null;sx=sz=0;knob.style.transform='';axes();
  }
  function clear(){
    releaseStick();pressed.clear();input.x=input.z=0;
    input.attack=input.dodge=input.interact=input.parry=false;
  }
  function show(next){
    if(screen===next)return;
    clear();screen=next;root.dataset.screen=next;
    input.pause=next==='pause'||next==='help'||next==='map';
    for(const [key,element] of Object.entries(screens))hide(element,key!==next);
    if(next==='play'){
      hide($('ash-message'),true);hide($('ash-prompt'),true);
      if(root.contains(document.activeElement))document.activeElement?.blur?.();
    }else if(next==='title')$('info-game').focus({preventScroll:true});
    else screens[next].focus({preventScroll:true});
  }
  function help(){back=screen;show('help');}
  function pause(){
    if(screen==='play')show('pause');
    else if(screen==='pause'||screen==='map')show('play');
    else if(screen==='help')show(back);
  }
  function toggleMap(){if(isTrial||inMine)return;if(screen==='play')show('map');else if(screen==='map')show('play');}
  $('map-game').addEventListener('click',toggleMap);
  $('map-back').addEventListener('click',toggleMap);
  $('practice-game').addEventListener('click',()=>show('play'));
  $('trial-game').addEventListener('click',()=>show('play'));
  $('trial-end').addEventListener('click',()=>show('play'));
  $('trial-home').addEventListener('click',()=>show('title'));
  $('trial-exit').addEventListener('click',()=>show('title'));
  $('continue-game').addEventListener('click',()=>show('play'));
  $('start-game').addEventListener('click',()=>show('play'));
  $('restart-game').addEventListener('click',()=>show('play'));
  $('pause-game').addEventListener('click',pause);
  $('resume-game').addEventListener('click',pause);
  $('info-game').addEventListener('click',help);
  $('pause-info').addEventListener('click',help);
  $('help-back').addEventListener('click',()=>show(back));

  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
    if(e.key==='Escape'){
      if(!e.repeat)pause();
      return;
    }
    if(e.code==='KeyM'&&!e.repeat&&(screen==='play'||screen==='map')){e.preventDefault();toggleMap();return;}
    if(screen!=='play'){
      if(e.key==='Tab'&&screen!=='title'){
        const buttons=screens[screen].querySelectorAll('button:not(:disabled), select:not(:disabled)');
        const first=buttons[0],last=buttons[buttons.length-1];
        if(first&&(document.activeElement===screens[screen]||document.activeElement===(e.shiftKey?first:last))){
          e.preventDefault();(e.shiftKey?last:first).focus();
        }
      }
      if(e.key==='Enter'&&!e.repeat&&!e.target?.matches?.('button, select')){
        const action={title:$('continue-game').hidden?'start-game':'continue-game',map:'map-back',pause:'resume-game',help:'help-back',end:'restart-game'}[screen];
        if(action){e.preventDefault();$(action).click();}
      }
      return;
    }
    if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;
    if(e.target?.tagName==='BUTTON'&&(e.code==='Space'||e.code==='Enter'))return;
    if(moves.has(e.code)){
      e.preventDefault();
      if(!e.repeat){pressed.add(e.code);axes();}
    }else if(actions[e.code]){
      e.preventDefault();
      if(!e.repeat)input[actions[e.code]]=true;
    }
  });
  window.addEventListener('keyup',e=>{if(pressed.delete(e.code))axes();});
  window.addEventListener('blur',clear);
  window.addEventListener('pagehide',clear);
  window.addEventListener('resize',()=>releaseStick());
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clear();if(screen==='play')show('pause');}
  });
  function drag(e){
    if(e.pointerId!==pid)return;
    const dx=(e.clientX-cx)/radius,dz=(e.clientY-cy)/radius;
    const distance=Math.hypot(dx,dz),travel=Math.min(1,distance);
    const gain=distance>.10?(travel-.10)/(.90*distance):0;
    sx=dx*gain;sz=dz*gain;axes();
    const offset=radius/Math.max(1,distance);
    knob.style.transform='translate('+dx*offset+'px,'+dz*offset+'px)';
  }
  stick.addEventListener('pointerdown',e=>{
    if(screen!=='play'||pid!==null||e.button!==0)return;
    const rect=stick.getBoundingClientRect();
    cx=rect.left+rect.width/2;cy=rect.top+rect.height/2;
    radius=Math.max(1,Math.min(rect.width,rect.height)*.30);
    pid=e.pointerId;stick.setPointerCapture(pid);drag(e);
  });
  stick.addEventListener('pointermove',drag);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(name,releaseStick);
  for(const key of ['attack','dodge','interact','parry']){
    const button=$('ash-'+key);
    button.addEventListener('pointerdown',e=>{
      if(screen!=='play'||e.button!==0)return;
      e.preventDefault();input[key]=true;
    });
    // Keyboard and assistive activation have detail=0, unlike a physical tap.
    button.addEventListener('click',e=>{if(screen==='play'&&e.detail===0)input[key]=true;});
  }
  $('ash-pads').addEventListener('contextmenu',e=>e.preventDefault());

  function update(state={}){
    const max=Math.max(1,Number(state.maxHp)||100);
    const health=Math.max(0,Math.min(max,Number.isFinite(state.hp)?state.hp:max));
    if(health!==previousHp||max!==previousMax){
      previousHp=health;previousMax=max;
      hp.firstElementChild.style.transform='scaleX('+health/max+')';
      hp.setAttribute('aria-valuenow',String(Math.ceil(health)));
      hp.setAttribute('aria-valuemax',String(max));
      root.classList.toggle('ash-hurt',health/max<=.25);
      setText($('ash-hp-number'),Math.ceil(health)+' / '+max);
    }
    const ready=Number.isFinite(state.stamina)?Math.max(0,Math.min(100,Math.floor(100*state.stamina))):100;
    if(stamina&&previousStamina!==ready){
      previousStamina=ready;
      stamina.firstElementChild.style.transform='scaleX('+ready/100+')';
      stamina.setAttribute('aria-valuenow',String(ready));
      root.classList.toggle('ash-recovering',ready<100);
    }
    const parry=Math.round(100*(state.parryReady??1));
    if(previousParry!==parry){
      previousParry=parry;pm.firstElementChild.style.transform='scaleX('+parry/100+')';
      pm.setAttribute('aria-valuenow',String(parry));
      root.classList.toggle('ash-parry-cool',parry<100);
    }
    const counter=!!state.counterReady;
    root.classList.toggle('ash-counter-ready',counter);
    const atk=$('ash-attack');
    if(atk.lastChild.nodeValue!==(counter?'Konter':'Angriff'))atk.lastChild.nodeValue=counter?'Konter':'Angriff';

    runes=Math.max(0,Math.min(3,Math.floor(state.nRunes||0)));
    if(runes!==previousRunes){
      previousRunes=runes;
      runeIcons.forEach((icon,i)=>icon.classList.toggle('lit',i<runes));
      setText($('ash-rune-text'),runes+' / 3 Runen');
    }
    isTrial=state.chapter==='trial';inMine=state.chapter==='cave';
    hide($('ash-parry'),state.chapter==='court'||inMine);hide(pm,state.chapter==='court'||inMine);hide($('ash-attack'),inMine);
    const practice=isTrial&&state.practiceMode;
    hide($('ash-trial'),!isTrial||practice);hide($('ash-practice'),!practice);
    hide($('map-game'),isTrial||inMine);hide($('trial-exit'),!isTrial);
    hide($('ash-runes'),isTrial);hide($('ash-interact'),isTrial);
    const clock=s=>{const t=Math.max(0,Number(s)||0);return Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');};
    if(practice){
     const n=Math.min(3,state.practiceStep);
     const phases=[
      ['Schwertschlag','Geh nah an den Wächter und triff ihn mit deinem Schwert.'],
      ['Ausweichen','Wenn der Warnring leuchtet, weiche mit Umschalt oder der Ausweichtaste aus.'],
      ['Parade','Bleib vor dem Wächter. Drücke Q oder Parade kurz vor dem Treffer.'],
      ['Konter','Triff den benommenen Wächter, solange der Konter bereit ist.']
     ];
     setText($('ash-practice-stage'),phases[n][0]);setText($('ash-practice-count'),(n+1)+' / 4');
     setText($('ash-practice-task'),state.practiceCue||phases[n][1]);
    }else if(isTrial){
     setText($('ash-trial-time'),clock(state.elapsed));
     setText($('ash-trial-wave'),'Welle '+state.trialWave+'/3 · '+state.trialLeft+' verbleibend');
    }
    if(screen==='title'||screen==='end')return;
    if(state.won||state.dead){
      const win=!!state.won;
      setText($('ash-end-name'),win?(isTrial?'Nachtprobe bestanden':'Sieg'):'Gefallen');
      const secs=Math.max(0,Math.round(state.finalTime||0));
      const time=secs?' Zeit: '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')+' min.':'';
      hide($('trial-end'),!win||isTrial);hide($('trial-home'),!isTrial);
      if(practice){
        setText($('ash-end-name'),'Training abgeschlossen');
        setText($('ash-end-text'),'Schlag, Ausweichen, Parade und Konter geschafft. Dein Story-Spielstand ist unverändert.');
        setText($('restart-game'),'Training wiederholen');show('end');return;
      }
      if(isTrial){
        const best=state.trialBest?' Bestzeit im Browser: '+clock(state.trialBest)+'.':'';
        setText($('ash-end-text'),win?'Drei Wellen geschafft. Zeit: '+clock(state.finalTime)+'.'+best:'Du bist in Welle '+state.trialWave+' gefallen.'+best);
        setText($('restart-game'),'Nachtprobe wiederholen');show('end');return;
      }
      setText($('ash-end-text'),win?'Der Sternenaltar leuchtet wieder. Der Hain ist gerettet.'+time:runes+' von 3 Runen gefunden.');
      setText($('restart-game'),win?'Noch einmal spielen':state.hasCheckpoint?'Ab Speicherpunkt':'Erneut versuchen');
      show('end');return;
    }
    if(screen!=='play')return;
    const bossActive=['rest','windup','recover'].includes(state.bossMode);
    hide($('ash-boss'),!bossActive);
    if(bossActive){
      setText($('ash-boss-phase'),state.bossMode==='recover'?'Verwundbar':state.bossMode==='windup'?'Angriff':'Gepanzert');
      if(bossHealth!==state.bossHp){
        bossHealth=state.bossHp;
        const meter=$('ash-boss-hp');meter.setAttribute('aria-valuenow',String(state.bossHp));
        meter.firstElementChild.style.transform='scaleX('+state.bossHp/state.bossMax+')';
      }
    }
    setText($('ash-zone'),typeof state.zone==='string'&&state.zone?state.zone:'Aschenhain');
    const message=typeof state.message==='string'?state.message:'';
    setText($('ash-message'),message);hide($('ash-message'),!message);
    const near=state.near;
    const raw=typeof near==='string'?near:near?.prompt||near?.label||near?.name||'Interagieren';
    const prompt=near?String(raw).replace(/^(?:\[E\]|E\s*[·:–—-])\s*/i,''):'';
    const passive=prompt==='Rune durch Wächter gebunden'||prompt==='Durch die Pforte treten';
    setText($('ash-prompt-text'),prompt);hide(hint,!prompt||prompt===message);
    hint.classList.toggle('ash-passive',passive);
    root.classList.toggle('ash-near',!!near&&!passive);
  }
  return {input,update};
}
