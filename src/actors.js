/** Hand-built, texture-free actor rigs. Measurements are in world metres. */
const libraries = new WeakMap();
const mix = (a,b,f) => a+(b-a)*f;
const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
function kit(T){
  if(libraries.has(T))return libraries.get(T);
  const surface = new T.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:.055,flatShading:true});
  const cloth = new T.MeshStandardMaterial({vertexColors:true,roughness:.98,side:T.DoubleSide,flatShading:true});
  const blade = new T.MeshStandardMaterial({vertexColors:true,roughness:.33,metalness:.62,flatShading:true});
  const glow = new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const hit = surface.clone(), dead = surface.clone();
  hit.emissive.setHex(0x5be4c6);hit.emissiveIntensity=.33;
  dead.color.setHex(0x4c6169);dead.roughness=1;
  const assets={surface,cloth,blade,glow,hit,dead,geo:new Map()};
  libraries.set(T,assets);return assets;
}

function bake(T,paint){
  const pos=[],rgb=[],tones=new Map();
  function tone(color){
    if(!tones.has(color)) tones.set(color,new T.Color(color));
    return tones.get(color);
  }
  function triangle(a,b,c,color,shade=1){
    const t=tone(color);
    for(const p of [a,b,c]){pos.push(p[0],p[1],p[2]);rgb.push(t.r*shade,t.g*shade,t.b*shade);}
  }
  function quad(a,b,c,d,color,shade=1){triangle(a,b,d,color,shade);triangle(b,c,d,color,shade*.989);}
  function shape(geom,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    const att=geom.attributes.position, ix=geom.index;
    const v=new T.Vector3(),e=new T.Euler(rx,ry,rz), p=[];
    for(let i=0;i<att.count;i++){
      v.fromBufferAttribute(att,i);v.set(v.x*sx,v.y*sy,v.z*sz).applyEuler(e);p.push([v.x+x,v.y+y,v.z+z]);
    }
    for(let i=0;i<(ix?.count??att.count);i+=3){
      const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2;
      triangle(p[a],p[b],p[c],color,.89+.14*((Math.imul(i+3,263)&127)/127));
    }
    geom.dispose();
  }
  const ell=(color,x,y,z,sx,sy,sz,n=0,rx=0,ry=0,rz=0)=>
    shape(new T.IcosahedronGeometry(1,n),color,x,y,z,sx,sy,sz,rx,ry,rz);
  const box=(color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>
    shape(new T.BoxGeometry(1,1,1),color,x,y,z,sx,sy,sz,rx,ry,rz);
  function tube(color,a,b,r0,r1=r0,n=7){
    const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u);
    const len=dir.length();if(len<1e-8||r0+r1===0)return;
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.divideScalar(len));
    const point=(p,r,i)=>new T.Vector3(r*Math.cos(i/n*2*Math.PI),0,r*Math.sin(i/n*2*Math.PI))
      .applyQuaternion(rot).add(p).toArray();
    for(let i=0;i<n;i++){
      const A=point(u,r0,i),B=point(u,r0,i+1),C=point(v,r1,i+1),D=point(v,r1,i),s=.94+.055*Math.sin(i*2.7+.3);
      if(r0&&r1)quad(B,A,D,C,color,s);
      else if(r0)triangle(B,A,D,color,s);else triangle(B,D,C,color,s);
      if(r0)triangle(A,B,a,color,.84);
      if(r1)triangle(C,D,b,color,1.05);
    }
  }
  // [elevation, width radius, depth radius, centre Z, centre X] elliptical levels.
  function rings(palette,rings,n=10){
    const color=(i,j)=>Array.isArray(palette)?palette[(i*3+j)%palette.length]:palette;
    const pts=rings.map(([y,rx,rz,z=0,x=0])=>Array.from({length:n},(_,i)=>
      [x+rx*Math.sin(i*2*Math.PI/n),y,z-rz*Math.cos(i*2*Math.PI/n)]));
    for(let j=1;j<pts.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;quad(pts[j-1][i],pts[j][i],pts[j][k],pts[j-1][k],color(i,j),.90+.1*Math.cos(i*2.02+j*.71)**2);
    }
    const a=rings[0],b=rings.at(-1),q=pts.at(-1);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;triangle(pts[0][i],pts[0][j],[a[4]??0,a[0],a[3]??0],color(i,0),.9);
      triangle(q[j],q[i],[b[4]??0,b[0],b[3]??0],color(i,pts.length),1.01);
    }
  }
  function bar(color,a,b,w,thickness=w){
    const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,z=(a[2]+b[2])/2;
    const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),e=new T.Euler().setFromQuaternion(q);
    box(color,x,y,z,w,d.length(),thickness,e.x,e.y,e.z);
  }
  paint({tri:triangle,quad,ell,box,tube,rings,bar});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

function joint(T,p,x=0,y=0,z=0){const o=new T.Group();p.add(o);o.position.set(x,y,z);return o;}
function model(T,p,key,paint,mat='surface'){
  const cache=kit(T);
  if(!cache.geo.has(key))cache.geo.set(key,bake(T,paint));
  const o=new T.Mesh(cache.geo.get(key),cache[mat]);p.add(o);o.name=key;o.receiveShadow=true;return o;
}
const teal=0x1d5158, blue=0x245d65, dark=0x203238, bronze=0xcf9d5a, gold=0xf0c77c, leather=0x523b33, sole=0x232528, cream=0xc9b594;

function torso({rings,box,ell,tube,bar,quad}){
  rings([dark,0x354b50,0x5e6250,0x354b50],[[.83,.133,.085],[.98,.166,.099],[1.21,.175,.108],[1.4,.221,.111],[1.49,.142,.092],[1.53,.100,.080]],12);
  rings([teal,blue,0x1b4148],[[.72,.181,.119],[.77,.179,.119],[.91,.158,.096],[1.02,.16,.103]],12);
  rings([leather,0x83573c,leather],[[.921,.167,.112],[.982,.164,.109]],12);
  box(0x292c2e,.011,.953,-.119,.064,.043,.018);
  box(bronze,.011,.950,-.129,.065,.037,.018);
  box(0x705237,.011,.950,-.140,.044,.020,.008);
  box(gold,.011,.950,-.145,.031,.006,.003);
  const P=[[-.163,1.431,-.076],[-.12,1.347,-.13],[-.043,1.264,-.122],[.043,1.172,-.116],[.121,1.078,-.097],[.141,.963,-.092]];
  for(let i=1;i<P.length;i++){
    bar(leather,P[i-1],P[i],.039,.012);
    const a=P[i-1],b=P[i];
    for(const dh of [-.013,.013])
      bar(bronze,[a[0]+dh,a[1],a[2]-.007],[b[0]+dh,b[1],b[2]-.007],.0035,.004);
  }
  // One underslung book pouch and a copper clasp on the travelling mantle.
  ell(0x65443a,-.158,.887,.082,.062,.105,.065,1,0,0,-.17);
  box(leather,-.160,.94,.13,.09,.05,.024,.18,0,.15);
  box(bronze,-.154,.927,.151,.023,.017,.007);
  ell(teal,-.105,1.446,.013,.141,.093,.149,1,.20,.14,.12);
  ell(0x20444a,.13,1.434,.006,.119,.068,.140,1,.09,-.02,-.26);
  tube(bronze,[.129,1.440,-.108],[.131,1.441,-.136],.038,.033,9);
  tube(gold,[.131,1.441,-.137],[.131,1.441,-.147],.022,.017,7);
  box(0x234d4b,.13,1.443,-.153,.016,.018,.009,.2,.05,.79);
  quad([-.103,1.534,-.09],[.092,1.534,-.089],[.108,1.410,-.125],[-.110,1.431,-.125],0x27545a);
  quad([.110,1.456,.090],[-.126,1.442,.108],[-.074,1.327,.132],[.088,1.334,.117],0x244e52);
}

function hood({rings,ell,quad,tri,tube}){
  tube(0x835f50,[0,-.164,0],[0,-.045,0],.061,.062,9);
  ell(0xa77b64,0,-.041,-.027,.090,.117,.086,1);
  // Shallow faceted face meshes remain behind a pronounced pointed cowl.
  ell(0x876052,0,-.085,-.067,.088,.035,.060,0);
  ell(0xc39577,0,-.032,-.119,.018,.037,.027,0);
  ell(0x593e37,0,-.087,-.121,.039,.014,.006,0);
  const edge=[[-.098,.080,-.093],[-.073,.143,-.112],[0,.163,-.115],[.073,.143,-.112],[.098,.080,-.093],[.105,-.027,-.081],[.067,-.126,-.063],[-.064,-.127,-.065],[-.104,-.027,-.086]];
  const outside=[[-.125,.094,-.054],[-.100,.147,.002],[-.015,.198,.032],[.095,.148,-.001],[.126,.092,-.041],[.123,-.048,-.010],[.073,-.138,.009],[-.072,-.139,.004],[-.125,-.052,-.014]];
  const back=[-.010,.024,.137];
  for(let i=0;i<edge.length;i++){
    const j=(i+1)%edge.length,a=outside[i],b=outside[j];
    quad(edge[i],a,b,edge[j],[teal,0x246169,0x2d6872,0x326e72][i%4]);
    tri(a,back,b,i%2?teal:0x214652);
    const A=edge[i],B=edge[j],ma=A.map((x,k)=>mix(x,a[k],.17)),mb=B.map((x,k)=>mix(x,b[k],.17));
    quad(A,ma,mb,B,0x517674);
  }
  for(const s of [-1,1]){
    ell(0x3f3331,s*.041,.000,-.105,.039,.013,.010,0,0,s*.14,s*.14);
    ell(0xd0bda6,s*.035,-.003,-.115,.015,.006,.004,0);
    ell(0x3a3434,s*.036,-.003,-.119,.007,.006,.003,0);
  }
}

function upperArm(s){return({rings,ell,tube})=>{
  rings([0x3c5455,0x304044,dark],[[0,.079,.075],[-.06,.078,.075],[-.23,.052,.054],[-.28,.050,.053]].reverse(),9);
  ell(s===1?0x946b46:0x574c3b,s*.026,-.036,-.006,.095,.073,.102,1,.12,s*.30,s*.34);
  if(s===1){
    ell(0xad8150,.073,-.04,-.01,.058,.043,.087,0,.12,.17,.13);
    tube(bronze,[.041,-.033,-.090],[.044,-.033,-.104],.018,.015,8);
  }
};}
function foreArm(s){return({rings,ell,tube})=>{
  rings([0x554039,0x694e3e,0x3b4141],[[-.232,.040,.038],[-.177,.043,.048],[-.083,.062,.057],[.002,.048,.048]],9);
  for(const y of [-.180,-.092])
    rings([0x987247,leather,0x825c40],[[y,.055,.057],[y+.021,.055,.057]],9);
  ell(leather,0,-.215,-.009,.049,.051,.041,1);
  ell(0x866044,s*.028,-.204,-.034,.022,.035,.025,0);
  if(s===1)tube(bronze,[.012,-.122,-.048],[.013,-.118,-.061],.017,.014,7);
};}
function hip({rings,ell}){
  rings([0x3f4947,0x393e3e,0x4a514b],[[-.42,.057,.063],[-.30,.079,.069],[-.17,.094,.084],[0,.093,.100]],10);
  ell(0x71614e,0,-.36,-.038,.074,.084,.057,1,.12,0,0);
}
function boot({rings,ell,box}){
  rings([leather,0x694536,0x383232],[[-.403,.050,.061],[-.308,.061,.064],[-.199,.056,.055],[-.048,.070,.080],[.028,.060,.062]],9);
  ell(0x60443a,0,-.379,-.075,.068,.074,.140,1,.12,0,0);
  ell(sole,0,-.432,-.082,.071,.036,.145,1);
  rings([0x987247,leather,0x754b36],[[-.145,.074,.080],[-.112,.075,.081]],10);
  box(bronze,0,-.126,-.083,.032,.025,.009);
  ell(0xa47b52,0,-.034,-.077,.059,.062,.022,0);
}

function sword({tube,ell,tri,quad,bar}){
  // Wide centre ridge, pale cutting bevel and a copper ricasso with grip wrap.
  tube(0x43332a,[0,-.025,0],[0,.127,0],.022,.024,8);
  for(let j=0;j<7;j++){
    const y=.004+j*.017;
    tube(j%2?0x9d7042:0xb38a5e,[0,y,0],[0,y+.0047,0],.023,.024,8);
  }
  ell(0xe4b875,0,.139,0,.034,.03,.023,1);
  for(const s of [-1,1]){
    tube(0xc19157,[0,-.029,0],[s*.082,-.016,0],.022,.014,8);
    tube(bronze,[s*.082,-.016,0],[s*.095,.010,0],.014,.011,7);
  }
  ell(gold,0,-.043,0,.037,.036,.023,1);
  const R=[[-.052,.035],[-.120,.045],[-.60,.036],[-.734,0]];
  for(let i=1;i<R.length;i++)for(const s of [-1,1])for(const f of [-1,1]){
    const [a,w]=R[i-1],[b,v]=R[i], A=[0,a,f*.011],B=[s*w,a,0],C=[s*v,b,0],D=[0,b,f*(v? .010:0)];
    if(s===f)quad(A,D,C,B, f>0?0xc1dbd6:0x8caaab);
    else quad(A,B,C,D, f>0?0xb5c4c6:0x94b8bd);
  }
  for(const s of [-1,1]){
    bar(0x527678,[0,-.143,s*.012],[0,-.570,s*.011],.011,.003);
    for(let j=0;j<4;j++)bar(0xdfc08e,[-.008,-.15-j*.021,s*.015],[.008,-.158-j*.021,s*.015],.002,.0016);
  }
}

function cloak(T,parent){
  const N=10,M=12, colors=[[0x13444a,0x1c4d55],[0x1c5156,0x24595c],[0x1c505a,0x20515a],[0x295a61,0x316772]];
  const hints=Array.from({length:(M+1)*(N+1)},(_,i)=>{
    const x=i%(N+1),z=Math.floor(i/(N+1)),u=x/N*2-1,v=z/M;
    return {u,v,gash:[.0,-.065,.017,-.011,.047,-.053,.052,-.062,.019,-.041,.014][x]};
  });
  const col=[],arr=new Float32Array(hints.length*3), idx=[];
  for(const {u,v} of hints){
    const band=Math.abs(u), trim=band>.80&&band<.99;
    const C=new T.Color(trim?0x977347:v>.91?0x286069:colors[Math.round(v*3)][u>0?1:0]);
    const ridge=.85+.16*Math.cos(u*22.4+v*.65)**2 + (u>0?.02:0);
    C.multiplyScalar(ridge);col.push(C.r,C.g,C.b);
  }
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){
    const a=j*(N+1)+i,b=a+N+1;idx.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new T.BufferGeometry(), attr=new T.BufferAttribute(arr,3);
  attr.setUsage(T.DynamicDrawUsage);g.setAttribute('position',attr);
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);
  const o=new T.Mesh(g,kit(T).cloth);parent.add(o);o.name='wind-stitched travel cloak';o.receiveShadow=true;
  o.frustumCulled=false;
  function fit(speed,turn,t){
    for(let i=0;i<hints.length;i++){
      const {u,v,gash}=hints[i],away=Math.abs(u),taper=v**1.65;
      arr[3*i]=u*(.195+.057*v)*(1-.13*v**4)+turn*taper*.115;
      arr[3*i+1]=1.495-v*1.025 + gash*v**7 + .051*away + taper*speed*.143;
      arr[3*i+2]=.091 + .015*(1-away)+.086*v + .034*Math.sin(u*19.2+v*1.3)*v+.024*taper*Math.sin(t*5+u*5.7-v*4) +
        taper*speed*(.178+.035*Math.cos(t*9.1+u*5.7-v*6));
    }
    attr.needsUpdate=true;
  }
  fit(0,0,0);g.computeVertexNormals();return fit;
}

function attackTrace(T,root,getWeapon){
  // The ribbon follows the modeled blade, not a separately animated arc.
  const segment=12,count=segment+1,arr=new Float32Array(count*6),colors=[],ix=[];
  const samples=new Float32Array(arr.length),a=new T.Vector3(),b=new T.Vector3();
  for(let i=0;i<count;i++){
    const f=i/segment;
    colors.push(f*.74,f*.41,f*.18,f*.30,f*.15,f*.05);
    if(i<segment){const j=2*i;ix.push(j,j+1,j+2,j+1,j+3,j+2);}
  }
  const geo=new T.BufferGeometry(),positions=new T.BufferAttribute(arr,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',positions);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(ix);
  const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  const ribbon=new T.Mesh(geo,m);root.add(ribbon);ribbon.name='Spur der Schwertklinge';ribbon.frustumCulled=false;ribbon.visible=false;
  let length=0;
  return f=>{
    const active=f>=.25&&f<=.66;
    if(!active){length=0;ribbon.visible=false;return;}
    const weapon=getWeapon();if(!weapon)return;
    a.set(0,-.725,0);b.set(0,-.18,0);weapon.localToWorld(a);weapon.localToWorld(b);
    samples.copyWithin(0,6);samples.set([a.x,a.y,a.z,b.x,b.y,b.z],segment*6);
    length=Math.min(count,length+1);ribbon.visible=length>=2;
    if(!ribbon.visible)return;
    const start=count-length,inv=root.matrixWorld.clone().invert();
    for(let i=0;i<count;i++){
      const src=Math.max(i,start)*6,j=i*6;
      a.set(samples[src],samples[src+1],samples[src+2]).applyMatrix4(inv);
      b.set(samples[src+3],samples[src+4],samples[src+5]).applyMatrix4(inv);
      arr.set([a.x,a.y,a.z,b.x,b.y,b.z],j);
    }
    m.opacity=.8*(1-.45*clamp((f-.52)/.14));positions.needsUpdate=true;
  };
}

export function makeHero(T){
  const object=new T.Group(), motion=joint(T,object), hips=joint(T,motion,0,.874,0),
    core=joint(T,hips,0,-.874,0), head=joint(T,core,0,1.665,-.006);
  object.name='Travelling swordsman';hips.name='Becken · Oberkörpergelenk';
  // This overlap belongs to the lower body. It covers both hip pivots even
  // when the upper torso turns and leaves the skirt opening at an angle.
  model(T,motion,'beckenbrücke und hüftpolster',({rings,ell})=>{
    rings([0x324046,0x354953],[[.765,.147,.105],[.857,.180,.127],[.945,.170,.111],[1.020,.139,.091]],12);
    for(const s of [-1,1])ell(0x36454a,s*.097,.854,0,.095,.105,.094,1);
  });
  model(T,core,'teal mantle and plated jerkin',torso).castShadow=true;
  model(T,head,'pointed raven hood',hood);
  const arms=[],legs=[];let weaponGrip;
  for(const s of [-1,1]){
    const a=joint(T,core,s*.219,1.439),b=joint(T,a,0,-.279);
    model(T,a,'adventurer shoulder '+s,upperArm(s));model(T,b,'adventurer bracer '+s,foreArm(s));
    if(s===1){
      const p=weaponGrip=joint(T,b,.005,-.239,-.035);p.rotation.set(.275,0,.105);model(T,p,'Witchlight sword',sword,'blade');
    }
    arms.push({a,b,s});
    const c=joint(T,motion,s*.095,.874),d=joint(T,c,0,-.410);
    model(T,c,'leather greave lining',hip);model(T,d,'weathered travelling boot',boot);
    legs.push({a:c,b:d,s});
  }
  const drape=cloak(T,core),flash=attackTrace(T,object,()=>weaponGrip);
  const smooth=(x)=>{const a=clamp(x);return a*a*(3-2*a);};
  const right=arms[1],down=new T.Vector3(0,-1,0),target=new T.Vector3(),axis=new T.Vector3(),
    bend=new T.Vector3(),elbow=new T.Vector3(),foreDir=new T.Vector3(),worldBlade=new T.Vector3();
  const invHip=new T.Quaternion(),aIK=new T.Quaternion(),bIK=new T.Quaternion(),
    localBlade=new T.Quaternion(),parentQ=new T.Quaternion(),invArm=new T.Quaternion();
  function aimBlade(f){
    // Solve the existing two fixed-length arm segments to a front-facing wrist path.
    const action=smooth((f-.19)/.47),blend=smooth((f-.035)/.165)*(1-smooth((f-.70)/.25));
    target.set(mix(.49,-.19,action),mix(1.47,1.11,action)+.063*Math.sin(action*Math.PI),
      -.23-.27*Math.sin(action*Math.PI*.72));
    invHip.copy(hips.quaternion).invert();
    target.sub(hips.position).applyQuaternion(invHip).sub(core.position).sub(right.a.position);
    const dist=clamp(target.length(),.10,.499);
    axis.copy(target).normalize();
    bend.set(.81,.37,.11).addScaledVector(axis,-bend.dot(axis)).normalize();
    const A=.279,B=.239,proj=(A*A-B*B+dist*dist)/(2*dist);
    elbow.copy(axis).multiplyScalar(proj).addScaledVector(bend,Math.sqrt(Math.max(0,A*A-proj*proj)));
    aIK.setFromUnitVectors(down,foreDir.copy(elbow).normalize());
    invArm.copy(aIK).invert();
    bIK.setFromUnitVectors(down,foreDir.copy(axis).multiplyScalar(dist).sub(elbow).normalize().applyQuaternion(invArm));
    right.a.quaternion.slerp(aIK,blend);right.b.quaternion.slerp(bIK,blend);
    const sweep=mix(.96,-1.03,action),tilt=mix(.34,-.25,action);
    worldBlade.set(Math.sin(sweep),tilt,-Math.cos(sweep)).normalize();
    localBlade.setFromUnitVectors(down,worldBlade);
    parentQ.copy(motion.quaternion).multiply(hips.quaternion).multiply(right.a.quaternion).multiply(right.b.quaternion).invert();
    localBlade.premultiply(parentQ);
    weaponGrip.quaternion.slerp(localBlade,blend);
  }
  // The regression check reads numeric landmarks, never mutates the skeleton.
  function rigProbe(){
    object.updateMatrixWorld(true);
    const pt=(o,x=0,y=0,z=0)=>object.worldToLocal(o.localToWorld(new T.Vector3(x,y,z)));
    return {grip:pt(weaponGrip).toArray(),tip:pt(weaponGrip,0,-.734,0).toArray(),
      pelvis:pt(hips).toArray(),thighs:legs.map(l=>pt(l.a).toArray())};
  }

  let speed=0,phase=0,anim=0,fall=0;
  return {object,rigProbe,update(state={},dt=0,t=0){
    const step=clamp(Number(dt)||0,0,.08);
    anim+=step;t=Number(t)||anim;
    const roll=state.dodge>0?clamp(1-state.dodge/.28):0;
    const jump=state.dodge>0?Math.sin(roll*Math.PI):0;
    const gait=state.dodge>0?0:Math.min(1,Math.max(0,state.speed/7.25||0));
    speed=mix(speed,gait,1-Math.exp(-22*step));
    phase+=step*(Number(state.speed)||0)*2.12;
    const f=state.attack,hurt=clamp(Number(state.hurt)||0),dead=Boolean(state.dead);
    const striking=Number.isFinite(f)&&f>=0&&f<1&&!jump&&!dead;
    const wind=striking?smooth(f/.26)*(1-smooth((f-.28)/.18)):0;
    const cut=striking?smooth((f-.22)/.23)*(1-smooth((f-.56)/.44)):0;
    const twist=cut-wind*.76;
    for(const {a,b,s} of legs){
      const cycle=phase+(s>0?Math.PI:0);
      a.rotation.x=Math.sin(cycle)*.64*speed-.12*cut+.90*jump;
      b.rotation.x=Math.max(0,Math.cos(cycle))*.73*speed-.04+1.49*jump;
      a.rotation.z=s*(.054+.11*cut+.13*jump);
    }
    for(const {a,b,s} of arms){
      a.rotation.x=-.14+s*.48*Math.sin(phase)*speed+(s===1?-.82*cut-.70*wind:.28*cut)-.95*jump;
      a.rotation.y=s===1?-.06-1.10*cut+.94*wind:.14*cut;
      a.rotation.z=s*(.08+speed*.04)+(s===1?-1.14*cut+.79*wind:-.18*cut);
      b.rotation.x=-.28-.24*speed-(s===1?.36*cut+.84*wind:0)-.91*jump;
      b.rotation.z=s===1?.36*wind-.25*cut:0;
    }
    const guard=clamp(state.parry*5)+clamp(state.riposte)*.3;
    if(guard>0){
      const blade=arms.find(a=>a.s===1);blade.a.rotation.x-=.92*guard;
      blade.a.rotation.y-=.40*guard;blade.a.rotation.z-=.88*guard;blade.b.rotation.x-=.87*guard;
    }
    if(weaponGrip)weaponGrip.rotation.set(.275-.15*cut-.54*guard,.14*twist,.105+.46*twist+.79*guard);
    hips.rotation.x=.11*speed+.19*cut-.11*wind-.12*hurt;
    hips.rotation.y=.068*Math.sin(phase)*speed+.48*twist;
    hips.rotation.z=.035*Math.sin(phase)*speed-.07*hurt;
    head.rotation.x=-.075*speed+.019*Math.sin(t*2.7)-.16*cut;
    head.rotation.y=-hips.rotation.y*.58;
    fall=mix(fall,dead?1:0,1-Math.exp(-8*step));motion.rotation.z=fall*1.50;
    // A low shoulder dip keeps the character readable and above the ground.
    // The game moves the root already; the pose must not add another lunge.
    motion.rotation.x=-.80*jump;motion.position.z=0;
    motion.rotation.z+=.19*jump;
    motion.position.y=Math.abs(Math.sin(phase))*speed*.036+Math.sin(t*2.15)*.01*(1-speed)-.21*fall-.16*jump;
    if(striking)aimBlade(f);
    drape(speed*(1-fall)+jump*.25,hips.rotation.y,t);
    flash(striking?f:0);
  }};
}

const slate=0x253847, bark=0x2e413e, verdigris=0x4e7977, bone=0xb1b5a0, frost=0x7dccc0, night=0x111f2a;
function guardianBody({rings,ell,tube,bar,tri}){
  ell(slate,0,1.148,.10,.356,.351,.709,1,.19,0,0);
  ell(0x32484b,0,1.261,-.395,.322,.389,.405,1,-.28,0,0);
  ell(0x3c5755,0,1.067,.545,.264,.307,.277,1,.05,0,0);
  ell(bark,0,.980,-.168,.252,.224,.487,1,.07,0,0);
  for(const s of [-1,1]){
    ell(0x425c59,s*.234,1.246,-.33,.164,.242,.292,1,.085,s*.22,s*.13);
    for(let j=0;j<5;j++){
      const z=-.34+j*.195;
      ell(j%2?0x456967:0x536d61,s*(.291-j*.005),1.211-j*.023,z,.065,.218-j*.016,.102,0,.38,s*.24,s*.31);
      const x=s*(.359-j*.009);
      bar(verdigris,[x,1.241-j*.046,z-.032],[x,1.141-j*.028,z+.037],.014,.0095);
    }
  }
  for(let j=0;j<7;j++){
    const z=-.446+j*.153,y=1.480+Math.sin((j+2)*.41)*.065-j*.035;
    const C=[.014*(j%3-1),y,z],tip=[C[0]+Math.sin(j*.7)*.043,y+.228-j*.016,z+.095];
    tube(j%2?0x527e78:verdigris,C,tip,.082-j*.008,.002,5);
    tri([C[0]-.035,y+.025,z],tip,[C[0]+.043,y+.042,z-.025],frost,.76);
  }
}
function guardianHead({tube,ell,tri,bar}){
  ell(0x293f43,0,.018,.023,.241,.257,.368,1,-.16,0,0);
  ell(0x71867c,0,.128,-.040,.222,.187,.305,1,-.33,0,0);
  ell(bone,0,.001,-.278,.147,.112,.210,1,-.08,0,0);
  ell(0x1f292f,0,-.109,-.256,.112,.040,.198,0,.10,0,0);
  ell(0x627068,0,-.143,-.238,.119,.028,.181,1,.099,0,0);
  ell(0x203331,0,-.024,-.449,.090,.039,.056,0);
  for(const s of [-1,1]){
    ell(bone,s*.132,.079,-.155,.095,.099,.160,0,-.12,s*.2,s*.32);
    ell(0x243f3d,s*.179,.088,-.215,.065,.053,.085,0,.06,s*.34,s*.13);
    tube(0xc4c6a9,[s*.099,-.078,-.312],[s*.087,-.166,-.317],.031,.003,5);
    for(let j=0;j<4;j++){
      const z=-.311+j*.045;tube(bone,[s*(.109+j*.004),-.080+.005*j,z],[s*(.110+j*.004),-.106+.004*j,z-.004],.011,.005,4);
    }
    const side=s<0?.90:1;
    const shell=[[s*.160,.155,.040],[s*.242,.302,.084],[s*.317,.445,.113],[s*.395,.577,.178],[s*.430,.669,.156],[s*.475,.755,.179]].map(([x,y,z])=>[x,y*side,z]);
    for(let j=1;j<shell.length;j++)
      tube(j<3?0x415b59:0x85a69a,shell[j-1],shell[j],.057-(j-1)*.010,.057-j*.010,6);
    tube(0x829e93,shell[4],[s*.501,.749*side,.066],.018,.0015,5);
    tube(verdigris,shell[2],[s*.287,.539*side,.304],.043,.021,6);
    tube(0x83a599,[s*.287,.539*side,.304],[s*.274,.678*side,.337],.022,.001,5);
    tube(0x6a8c82,shell[3],[s*.548,.607*side,.227],.029,.001,5);
    ell(0x3f625a,s*.184,.114,.148,.106,.067,.150,0,-.34,s*.7,s*.25);
    for(let i=0;i<2;i++){
      const x=s*(.094+i*.038);bar(verdigris,[x,.211,-.062],[x+s*.021,.177,-.138],.007,.006);
    }
  }
}
function guardianOmen({tri,ell}){
  for(const s of [-1,1]){
    // Blue coals in the skull, matte and legible without real point lights.
    ell(0x56bda9,s*.218,.096,-.218,.023,.020,.040,1,0,s*.3,s*.08);
    ell(0xc5fff2,s*.224,.098,-.225,.015,.015,.029,1,0,s*.3,s*.08);
    ell(0xffffff,s*.229,.101,-.226,.009,.010,.008,0);
  }
  tri([-.023,.216,-.236],[0,.233,-.212],[.019,.208,-.236],0x7fdfbc);
}
function guardianLeg(front,s){return({ell,tube:limb})=>{
  // A strong bent silhouette, articulated as a whole at the shoulder.
  const path=front?[[0,0,0],[s*.055,-.214,-.068],[s*.042,-.497,.074],[s*.044,-.774,.028]]:
    [[0,0,0],[s*.041,-.244,-.180],[s*.059,-.500,.037],[s*.045,-.764,-.083]];
  ell(bark,0,.003,0,.114,.177,.142,1,.192,0,s*-.13);
  for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j];limb(j===1?0x4c6863:slate,a,b,j===1?.096:j===2?.077:.052,j===1?.077:j===2?.054:.044,7);
    ell(0x4b6a65,b[0],b[1]+.014,b[2],.062,.068,.061,1);
  }
  const [x,y,z]=path.at(-1);
  ell(0x243a3b,x,y-.015,z-.053,.074,.056,.126,1,.07,0,0);
  for(let i=-1;i<=1;i++)limb(0x93a08a,[x+i*.042,y-.022,z-.130],[x+i*.042,y-.037,z-.159-.013*(1-Math.abs(i))],.012,.003,4);
  limb(verdigris,path[1].map((v,i)=>v+(i===0?s*.061:i===2?-.021:0)),path[2].map((v,i)=>v+(i===0?s*.046:i===2?-.027:0)),.019,.010,5);
};}
function guardianTail({tube,ell}){
  const P=[[0,0,0],[.018,.048,.188],[.059,.110,.362],[.102,.182,.466],[.119,.236,.523]];
  for(let i=1;i<P.length;i++)tube(i%2?0x527d74:slate,P[i-1],P[i],.084-.017*i,.068-.016*i,6);
  ell(verdigris,.102,.164,.398,.083,.045,.112,0,-.22,.31,0);
}

export function makeGuard(T,royal=false){
  const object=new T.Group(),motion=joint(T,object),head=joint(T,motion,0,1.370,-.606),tail=joint(T,motion,0,1.097,.681);
  object.name='Antlered guardian of the ashes';
  const base=model(T,motion,'spectral stonehide',guardianBody);
  model(T,head,'horn and carved guardian bones',guardianHead);
  const eye=model(T,head,'cyan guardian eye cinders',guardianOmen,'glow');
  model(T,tail,'guardian tail splinter',guardianTail);
  if(royal)model(T,head,'moon-crowned antlers',({tube,ell,tri})=>{
    const gold=0xc5945a,pale=0xf5c789;
    for(const s of [-1,1]){
      tube(gold,[s*.18,.18,-.03],[s*.48,.81,-.12],.083,.04,7);
      tube(gold,[s*.48,.81,-.12],[s*.77,.99,-.01],.045,.011,7);
      tube(pale,[s*.30,.47,-.08],[s*.60,.63,-.37],.058,.01,6);
      tube(pale,[s*.41,.68,-.10],[s*.55,1.02,-.31],.032,.008,6);
      ell(gold,s*.31,.21,-.37,.11,.21,.08,0,0,s*.58);
    }
    ell(0xbdeff3,0,.37,-.34,.116,.16,.079,0,0,0);
    ell(0xe2a569,0,.37,-.29,.165,.20,.045,0,0,0);
  });
  const legs=[];
  for(const front of [true,false])for(const s of [-1,1]){
    const rig=joint(T,motion,s*(front?.216:.203),.845,front?-.408:.475);
    model(T,rig,'guardian '+(front?'front':'hind')+' '+s,guardianLeg(front,s));legs.push({rig,front,s});
  }
  const materials=kit(T);let speed=0,p=0,fade=0,anim=0;
  return {object,update(state={},dt=0,t=0){
    const step=clamp(Number(dt)||0,0,.08);anim+=step;t=Number(t)||anim;
    speed=mix(speed,state.moving?1:0,1-Math.exp(-9*step));p+=step*(2.5+speed*7.7);
    const hurt=clamp(Number(state.hurt)||0),load=clamp(Number(state.load)||0),lunge=clamp(Number(state.lunge)||0);
    const dead=Boolean(state.dead);fade=mix(fade,dead?1:0,1-Math.exp(-5.4*step));
    for(const {rig,s,front} of legs){
      const u=p+((s===1)===front?Math.PI:0),k=Math.sin(u);
      rig.rotation.x=k*.448*speed+(front?-lunge*.35:load*.26);
      rig.position.y=.848+Math.max(0,Math.cos(u))*.082*speed-(front?load*.06+lunge*.12:load*.11);
      rig.rotation.z=s*(.046+.22*fade);
    }
    motion.rotation.x=.038*Math.sin(p*2)*speed-.21*load+.28*lunge-.095*hurt;
    motion.rotation.z=.021*Math.sin(p)*speed+fade*1.27+.11*hurt;
    motion.position.y=.018*Math.sin(t*2.1)+Math.abs(Math.sin(p))*speed*.045-fade*.756;
    head.rotation.x=.34*lunge-.22*load+.062*Math.cos(t*1.92)+hurt*.11;
    head.rotation.y=Math.sin(t*.88)*.085*(1-speed);head.rotation.z=-motion.rotation.z*.18;
    head.position.z=-.606-lunge*.29+load*.073;motion.position.z=load*.105-lunge*.18;
    tail.rotation.y=.39*Math.sin(t*2.43+p*.40);
    tail.rotation.x=.075*Math.cos(t*2.02)-.09*load-.21*lunge;
    eye.visible=fade<.67;base.material=dead?materials.dead:hurt>.07?materials.hit:materials.surface;
  }};
}
