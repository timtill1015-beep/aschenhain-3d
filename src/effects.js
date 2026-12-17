// One fixed-size GPU pool: field lights, sword sparks, impact flares and seals.
// No texture, network, per-particle Object3D, or audio work before a gesture.
export function makeEffects(T,scene,land) {
  const motes=160, campSlots=23, limit=motes+224, tau=Math.PI*2;
  let seed=0x9c817121, head=motes, clock=0, prevTime=0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const ground=(x,z)=>typeof land==='function'?land(x,z)||0:0;
  const geom=new T.InstancedBufferGeometry();
  geom.setIndex([0,1,2,0,2,3]);
  geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geom.instanceCount=limit;
  function channel(key,size=4){
    const a=new T.InstancedBufferAttribute(new Float32Array(size*limit),size);
    a.setUsage(T.DynamicDrawUsage);
    geom.setAttribute(key,a);
    return a;
  }
  const src=channel('sparkOrigin'),vel=channel('sparkMotion'),params=channel('sparkShape'),tint=channel('sparkTint',3);
  const amber=new T.Color(0xffaf54),sun=new T.Color(0xffe6a3),ice=new T.Color(0x71ffea),
        moon=new T.Color(0xaceaff),aqua=new T.Color(0x5dcdcd),
        ember=new T.Color(0xff5427),ash=new T.Color(0x94b8af);
  for(let i=0;i<motes;i++) {
    const x=(rand()-.5)*95,z=(rand()-.5)*114;
    src.setXYZW(i,x,ground(x,z)+.4+rand()*2.2,z,rand()*tau);
    vel.setXYZW(i,.35+rand()*.45,.09+rand()*.21,.28+rand()*.3,.42+rand()*.54);
    params.setXYZW(i,.031+rand()*.041,0,0,0);
    const c=rand()<.44?amber:aqua;
    tint.setXYZ(i,c.r,c.g,c.b);
  }
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    uniforms:{sparkTime:{value:0},sparkHeight:{value:720}},
    vertexShader:`
      attribute vec4 sparkOrigin, sparkMotion, sparkShape;
      attribute vec3 sparkTint;
      uniform float sparkTime,sparkHeight;
      varying vec2 uvSpark;
      varying vec3 hue;
      varying float strength, mode;
      void main() {
        mode=sparkShape.w;
        uvSpark=position.xy;
        hue=sparkTint;
        strength=0.;
        gl_Position=vec4(0.,0.,2.,1.);
        vec3 p=sparkOrigin.xyz;
        float age=sparkTime-sparkOrigin.w;
        float w=sparkShape.x;
        vec4 mv;
        if(mode>3.5) {
          // A few permanent slots become embers when the camp is placed.
          float u=fract(sparkTime*sparkMotion.w+sparkOrigin.w);
          float phase=5.1*u+sparkOrigin.w*6.28;
          p.xz+=u*sparkMotion.xz+vec2(sin(phase),cos(phase*1.52))*(.035+.15*u);
          p.y+=u*sparkMotion.y;
          mv=modelViewMatrix*vec4(p,1.);
          float d=length(mv.xyz);
          if(d>34.) return;
          strength=.92*smoothstep(0.,.16,u)*(1.-smoothstep(.48,1.,u))*(1.-smoothstep(20.,34.,d));
          float pixel=2.*max(.01,-mv.z)/(sparkHeight*projectionMatrix[1][1]);
          mv.xy+=vec2(position.x,1.58*position.y)*max(w*(1.-.52*u),1.32*pixel);
        } else if(mode<.5) {
          if(w<=0.) return;
          float phase=sparkTime*sparkMotion.w+sparkOrigin.w;
          p+=sin(vec3(phase,.78*phase,1.14*phase)+vec3(0.,1.4,2.1))*sparkMotion.xyz;
          mv=modelViewMatrix*vec4(p,1.);
          float d=length(mv.xyz);
          if(d>29.||d<1.1) return;
          strength=(.25+.17*sin(phase*2.7))*smoothstep(1.1,3.,d)*(1.-smoothstep(12.,29.,d));
          float pixel=2.*max(.01,-mv.z)/(sparkHeight*projectionMatrix[1][1]);
          mv.xy+=max(w,1.18*pixel)*position.xy;
        } else {
          if(age<0.||age>=sparkMotion.w) return;
          float u=age/sparkMotion.w;
          strength=smoothstep(0.,.065,u)*(1.-smoothstep(.19,1.,u));
          if(mode<1.5) {
            vec3 v=sparkMotion.xyz;
            p+=v*age*(1.-.33*u);
            p.y-=.5*sparkShape.y*age*age;
            mv=modelViewMatrix*vec4(p,1.);
            vec2 d=(modelViewMatrix*vec4(v*(1.-.66*u)-vec3(0.,sparkShape.y*age,0.),0.)).xy;
            float speed=length(d);
            d=speed>.001?d/speed:vec2(0.,1.);
            float stretch=1.+min(4.5,speed*sparkShape.z);
            float pixel=2.*max(.01,-mv.z)/(sparkHeight*projectionMatrix[1][1]);
            mv.xy+=max(w*(1.-.52*u),1.34*pixel)*(position.x*vec2(d.y,-d.x)+position.y*d*stretch);
          } else if(mode<2.5) {
            vec2 offset=vec2(position.x,-position.y)*w*(.2+.8*u*(2.-u));
            p.xz+=offset;
            p.y+=dot(offset,sparkMotion.xy)+.04*u;
            mv=modelViewMatrix*vec4(p,1.);
          } else {
            mv=modelViewMatrix*vec4(p,1.);
            mv.xy+=position.xy*w*(.52+.48*u);
            strength*=.5*(1.-u);
          }
          strength*=smoothstep(.32,1.2,-mv.z)*(1.-smoothstep(27.,44.,-mv.z));
        }
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 uvSpark;
      varying vec3 hue;
      varying float strength,mode;
      void main() {
        float r2=dot(uvSpark,uvSpark);
        float light;
        if(mode>1.5&&mode<2.5) {
          float r=sqrt(r2), aa=max(fwidth(r),.001);
          float rim=1.-smoothstep(.006,.006+aa,abs(r-.895));
          float echo=1.-smoothstep(.003,.003+aa,abs(r-.822));
          float segments=smoothstep(.04,.19,abs(sin(atan(uvSpark.y,uvSpark.x)*12.)));
          light=(.77*rim+.37*segments*echo+.18*exp(-32.*abs(r-.895)))*(1.-smoothstep(.93,1.,r));
        } else {
          float glow=max(0.,1.-r2);
          light=glow*glow*(.26+.78*exp(-14.*r2));
        }
        gl_FragColor=vec4(hue,clamp(strength*light,0.,1.));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geom,mat);
  // Keep the core above subpixel size on phones even if adaptive DPR drops.
  const bufferSize=new T.Vector2();
  mesh.onBeforeRender=renderer=>{
    mat.uniforms.sparkHeight.value=Math.max(1,renderer.getDrawingBufferSize(bufferSize).y);
  };
  mesh.name='Aschenhain · Glut und Siegel';
  mesh.frustumCulled=false;
  mesh.renderOrder=7;
  scene.add(mesh);

  // Pool overwrites the oldest burst slots only. Per-frame animation stays on the GPU.
  function emit(x,y,z,vx,vy,vz,life,w,g,stretch,c,kind=1,delay=0){
    const i=head++;
    if(head===limit)head=motes;
    src.setXYZW(i,x,y,z,clock+delay);
    vel.setXYZW(i,vx,vy,vz,life);
    params.setXYZW(i,w,g,stretch,kind);
    tint.setXYZ(i,c.r,c.g,c.b);
  }
  const sizes={attack:10,rune:25,dodge:9,parry:20,hit:16,win:56,gate:34};
  function burst(x,y,z,type) {
    const n=sizes[type];
    if(!n||!Number.isFinite(x+y+z))return;
    const runic=type==='rune'||type==='gate'||type==='win';
    const dodge=type==='dodge', hit=type==='hit'||type==='parry', win=type==='win', gate=type==='gate', rune=type==='rune';
    // East = Glut, northwest = Echo, southwest = Dornen.
    const glow=rune?(x>0?amber:z<0?moon:ice):win?sun:ice;
    if(runic) {
      // The shrine plinth has a 1.36 m radius and stone tiles at 1.89 m.
      // Let the pulse emerge from beneath the base and sweep over the tiles.
      const r=win?2.45:gate?2.1:3.05;
      const floor=ground(x,z);
      if(rune)y=Math.max(y,floor+1.74);
      const slopeX=(ground(x+r,z)-ground(x-r,z))/(2*r);
      const slopeZ=(ground(x,z+r)-ground(x,z-r))/(2*r);
      emit(x,floor+(rune?.16:.105),z,slopeX,slopeZ,0,win?1.54:.85,r,0,0,glow,2);
    }
    if(!dodge)emit(x,y,z,0,0,0,runic?.36:.145,runic?.56:.35,0,0,hit?ember:runic?glow:sun,3);
    const phase=rand()*tau;
    for(let i=0;i<n;i++) {
      const a=phase+(i+rand())/n*tau, dx=Math.cos(a), dz=Math.sin(a);
      if(runic) {
        const r=(.1+rand()*.65)*(gate?2:1),speed=.46+rand()*(win?2.8:.94);
        emit(x+dx*r,y+rand()*.36,z+dz*r,dx*speed-dz*.36,1.04+rand()*(win?3.7:1.7),dz*speed+dx*.36,
          .64+rand()*(win?1.92:1.02),.026+rand()*.052,win?1.54:.38,.49,rand()<(win?.76:.29)?sun:win?ice:glow,1,rand()*(win?.54:.17));
      } else {
        const r=rand()*.22,speed=.85+rand()*(hit?4:2.1);
        emit(x+dx*r,y+rand()*.1,z+dz*r,dx*speed,dodge?.15+rand()*.58:rand()*3-.4,dz*speed,
          .16+rand()*(hit?.35:.23),.029+rand()*.037,dodge?1.4:7.8,dodge?.74:1.22,dodge?ash:hit&&rand()<.68?ember:rand()>.5?amber:sun);
      }
    }
    src.needsUpdate=vel.needsUpdate=params.needsUpdate=tint.needsUpdate=true;
  }

  // The graph is built once, synchronously inside a user click/tap. Unsupported
  // or blocked Web Audio never prevents the WebGL scene from starting.
  let ac, master, noise, muted=false;
  let fireAt,fireGain,lastGain=-1,nextGain=0;
  const recent=new Map();
  function camp(x,y,z){
    if(!Number.isFinite(x+y+z))return;
    fireAt={x,z};
    for(let i=0;i<campSlots;i++){
      const a=i*tau/campSlots,r=rand()*.28;
      src.setXYZW(i,x+Math.cos(a)*r,y+.55+rand()*.19,z+Math.sin(a)*r,rand());
      vel.setXYZW(i,.08+rand()*.6,.95+rand()*1.28,(rand()-.5)*.8,.52+rand()*.53);
      params.setXYZW(i,.04+rand()*.027,0,0,4);
      const c=rand()<.72?amber:ember;
      tint.setXYZ(i,c.r,c.g,c.b);
    }
    src.needsUpdate=vel.needsUpdate=params.needsUpdate=tint.needsUpdate=true;
    if(ac&&!fireGain)try {buildFire();}catch {}
  }
  function buildFire(){
    if(!fireAt||!master||ac.state==='closed'||fireGain)return;
    // A single, low-rate mono loop, not a stream of short-lived audio nodes.
    const buf=ac.createBuffer(1,182400,16000),samples=buf.getChannelData(0);
    let s=0xdeb3a1,lo=0,bed=0,pop=0,fade=.99,next=100;
    const random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<samples.length;i++){
      if(i===next){
        pop=.23+random()*.51;fade=.949+random()*.044;
        next+=420+Math.floor(random()**2*10500);
      }
      const n=random()*2-1;
      lo+=.088*(n-lo);bed+=.028*(lo-bed);pop*=fade;
      samples[i]=(.18*lo+.7*bed+(n-lo)*pop)*Math.min(1,i/350,(samples.length-1-i)/350);
    }
    const fire=ac.createBufferSource();
    fire.buffer=buf;fire.loop=true;
    fireGain=ac.createGain();fireGain.gain.value=0;
    fire.connect(fireGain);fireGain.connect(master);fire.start();
    lastGain=-1;nextGain=0;
  }
  function syncGain(){
    if(!master||!ac||ac.state==='closed')return;
    const now=ac.currentTime;
    master.gain.setTargetAtTime(muted||globalThis.document?.hidden?0:.48,now,.014);
  }
  function setMuted(value){muted=!!value;syncGain();}
  function startAudio(){
    try {
      if(!ac||ac.state==='closed'){
        const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
        if(!Audio)return false;
        ac=new Audio();
        fireGain=undefined;
        const now=ac.currentTime;
        master=ac.createGain();
        master.gain.setValueAtTime(.0001,now);
        master.connect(ac.destination);
        globalThis.document?.addEventListener?.('visibilitychange',syncGain);
        syncGain();
        const len=Math.round(ac.sampleRate*3.2);
        noise=ac.createBuffer(1,len,ac.sampleRate);
        const wave=noise.getChannelData(0);
        let s=17;
        for(let i=0;i<len;i++){s=Math.imul(s,16807)>>>0;wave[i]=s/2147483648-1;}
        recent.clear();
        // Two independently moving bands of wind, with no JS audio timers.
        for(const [hz,rate,level,drift] of [[255,.065,.060,114],[1450,.093,.017,610]]){
          const wind=ac.createBufferSource(),bp=ac.createBiquadFilter(),v=ac.createGain();
          wind.buffer=noise;wind.loop=true;
          wind.playbackRate.value=hz<500?.72:1.08;
          bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=.7;
          v.gain.setValueAtTime(.0001,now);
          v.gain.linearRampToValueAtTime(level,now+.65);
          wind.connect(bp);bp.connect(v);v.connect(master);
          const lfo=ac.createOscillator(),span=ac.createGain();
          lfo.frequency.value=rate;span.gain.value=drift;
          lfo.connect(span);span.connect(bp.frequency);
          lfo.start(now);wind.start(now);
        }
      }
      if(fireAt&&!fireGain)try {buildFire();}catch {}
      if(ac.state!=='running')ac.resume()?.catch?.(()=>{});
      return true;
    } catch {return false;}
  }
  // Release tails are scheduled on the audio clock; ended voices disconnect.
  function voice(node,filter,at,peak,life,rise){
    const g=ac.createGain();
    g.gain.setValueAtTime(.00001,at);
    g.gain.linearRampToValueAtTime(peak,at+rise);
    g.gain.exponentialRampToValueAtTime(.00001,at+life);
    if(filter){node.connect(filter);filter.connect(g);}else node.connect(g);
    g.connect(master);
    node.onended=()=>{node.disconnect();filter?.disconnect();g.disconnect();};
    node.start(at);node.stop(at+life+.01);
  }
  function note(at,f,end,peak,life,wave='sine',rise=.009){
    const o=ac.createOscillator();
    o.type=wave;
    o.frequency.setValueAtTime(f,at);
    o.frequency.exponentialRampToValueAtTime(end,at+life*.65);
    voice(o,null,at,peak,life,rise);
  }
  function rush(at,f,end,peak,life,rise){
    const src=ac.createBufferSource(),bp=ac.createBiquadFilter();
    src.buffer=noise;src.playbackRate.value=.87+rand()*.25;
    bp.type='bandpass';bp.Q.value=.81;
    bp.frequency.setValueAtTime(f,at);
    bp.frequency.exponentialRampToValueAtTime(end,at+life*.75);
    voice(src,bp,at,peak,life,rise);
  }
  const hold={attack:.068,hit:.05,dodge:.13,parry:.092,rune:.14,gate:.48,win:1.5};
  function sound(type){
    if(!ac||ac.state!=='running'||!master||!noise||muted||globalThis.document?.hidden||!hold[type])return;
    try {
      const t=ac.currentTime;
      if(t-(recent.get(type)??-2)<hold[type])return;
      recent.set(type,t);
      if(type==='attack'){
        rush(t,2700,315,.42,.23,.043);
        note(t+.035,1174,860,.049,.18,'triangle');
      }else if(type==='dodge'){
        rush(t,1280,190,.37,.34,.06);
      }else if(type==='parry'){
        note(t,950,603,.15,.25,'triangle',.002);
        note(t+.014,1715,1020,.08,.20,'sine',.003);
        rush(t,4300,1600,.16,.12,.005);
      }else if(type==='hit'){
        rush(t,1830,220,.38,.16,.005);
        note(t,154,44,.29,.205,'triangle',.003);
      }else if(type==='gate'){
        rush(t,160,540,.43,1.55,.14);
        note(t,88,49,.24,1.37,'triangle',.095);
        note(t+.29,293.66,292,.066,1.1);
      }else{
        const chord=type==='win'?[293.66,440,587.33,739.99,880,1174.66]:[587.33,880,1174.66];
        chord.forEach((f,i)=>{
          const at=t+i*(type==='win'?.155:.092);
          note(at,f,f*.999,.126,1.25);
          note(at,f*2.008,f*2,.032,.64);
        });
      }
    } catch { /* A closed or unavailable audio device is non-fatal. */ }
  }
  function update(dt,t,player){
    const d=Number.isFinite(dt)?dt:Number.isFinite(t)?t-prevTime:0;
    if(Number.isFinite(t))prevTime=t;
    clock+=Math.max(0,Math.min(.25,d));
    mat.uniforms.sparkTime.value=clock;
    if(fireGain&&fireAt&&ac?.state==='running'&&clock>=nextGain){
      nextGain=clock+.07;
      const d=player?Math.hypot(player.x-fireAt.x,player.z-fireAt.z):Infinity;
      const u=Math.min(1,Math.max(0,(d-2)/14));
      const level=.29*(1-u*u*(3-2*u));
      if(Math.abs(level-lastGain)>.001||(!level&&lastGain>0)){
        fireGain.gain.setTargetAtTime(level,ac.currentTime,.075);lastGain=level;
      }
    }
  }
  function dispose() {
    globalThis.document?.removeEventListener?.('visibilitychange',syncGain);
    scene.remove(mesh);
    geom.dispose();mat.dispose();
    try {ac?.close()?.catch?.(()=>{});}catch{}
    ac=master=noise=fireGain=undefined;
  }
  return {update,burst,sound,startAudio,camp,setMuted,dispose};
}
