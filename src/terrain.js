/**
 * Aschenhain — deterministic terrain and forest; no runtime media requests.
 * Scene coordinates in metres (Y up). The supplied height function is authoritative.
 */
export function buildTerrain(T, scene, land, {lite=false, extraSites=[], warmth=null}={}) {
  const group = new T.Group(); group.name = 'Aschenhain / Forst, Pfade und Erlenbach'; scene.add(group);
  const M = 74, N = lite?76:112, cell = 2*M/N, PI2 = Math.PI * 2;
  let seed = 0x7d8722df;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const range = (a,b) => a+(b-a)*rand();
  const C = h => new T.Color(h);
  const mix = (a,b,t) => a+(b-a)*t;
  const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
  const ease = (lo,hi,x) => {const t=clamp((x-lo)/(hi-lo));return t*t*(3-2*t);};
  const H = (x,z) => { const y=land(x,z); return Number.isFinite(y)?y:0; };
  const B = () => ({p:[],c:[]});
  function tri(b,a,q,r,c) {
    b.p.push(...a,...q,...r);
    b.c.push(c.r,c.g,c.b,c.r,c.g,c.b,c.r,c.g,c.b);
  }
  function quad(b,a,q,r,s,c) {tri(b,a,q,r,c);tri(b,a,r,s,c);}
  function geo(b) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
    g.computeVertexNormals();return g;
  }
  const mat = (params={}) => new T.MeshStandardMaterial({roughness:.92,vertexColors:true,...params});
  const stats = {drawCalls:0,triangles:0,trees:0,groundCover:0,waystones:0,streamMeters:0,clearOfTrails:true};
  const solids = [];
  function track(name, mesh, n=1) {
    const g=mesh.geometry; mesh.name=name; group.add(mesh);
    stats.drawCalls++; stats.triangles+=(g.index?g.index.count:g.getAttribute('position').count)*n/3;
    return mesh;
  }
  const dummy=new T.Object3D();
  function batch(name,geometry,material,items, opts={}) {
    if(!items.length){geometry.dispose();return;}
    // A forest-wide InstancedMesh submits all its off-camera trees. Tile
    // immutable instances spatially; use the same material and geometry.
    const S=/Bodendecker|Geröll/.test(name)?24:32;
    const chunks=new Map();
    if(!lite||items.length<80)chunks.set('0',items);
    else for(const t of items){
      const key=Math.floor(t.x/S)+':'+Math.floor(t.z/S);
      if(!chunks.has(key))chunks.set(key,[]);
      chunks.get(key).push(t);
    }
    for(const [key,subset] of chunks){
      const mesh=new T.InstancedMesh(geometry,material,subset.length);
      mesh.castShadow=!!opts.cast; mesh.receiveShadow=!!opts.receive;
      for(const [i,t] of subset.entries()){
        dummy.position.set(t.x,t.y,t.z);dummy.rotation.set(t.rx??0,t.yaw,t.rz??0);
        dummy.scale.set(t.sx,t.sy,t.sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
        if(t.tint)mesh.setColorAt(i,t.tint);
      }
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();track(name+' · '+key,mesh,subset.length);
    }
  }

  // Trail controls, all through level-design anchors, plus unobstructed shortcut sightlines.
  const shrines=[[0,48,9],[-31,11,7.8],[31,1,7.8],[-27,-34,8.4],[0,-52,11],...extraSites.map(p=>[p.x,p.z,6.5])];
  const controls=[
    {w:2.55,p:[[0,48],[-1.2,38],[.2,27],[-1,13],[.4,.4],[-1.2,-14],[.6,-29],[-.6,-41],[0,-52]]},
    {w:1.75,p:[[.2,27],[-7,25],[-14,20],[-22,15],[-31,11]]},
    {w:1.85,p:[[.4,.4],[9,4],[17,6],[24,4],[31,1]]},
    {w:1.57,p:[[-31,11],[-34,-.5],[-31,-14],[-29,-25],[-27,-34]]},
    {w:1.70,p:[[-27,-34],[-20,-37],[-11,-43],[0,-52]]},
    {w:1.74,p:[[31,1],[29,-10],[24,-25],[13,-41],[0,-52]]},
    {w:1.39,p:[[-1.2,-14],[-10,-18],[-18,-23],[-27,-34]]},
  ];
  const segments=[];
  const pathCurves=controls.map(({p,w})=>{
    const v=p.map(([x,z])=>new T.Vector3(x,0,z));
    const curve=new T.CatmullRomCurve3(v,false,'centripetal');
    const arr=curve.getSpacedPoints(Math.ceil(curve.getLength()/1.85));
    arr.forEach((b,i)=>{
      if(!i)return;
      const a=arr[i-1],dx=b.x-a.x,dz=b.z-a.z;
      segments.push([a.x,a.z,dx,dz,1/(dx*dx+dz*dz),w]);
    });
    return {curve,w};
  });
  const visibilitySegments=[];
  const ay=[shrines[0],shrines[1],shrines[2],shrines[3]], by=[shrines[1],shrines[2],shrines[3],shrines[4]];
  for(let i=0;i<ay.length;i++) {
    for(const q of i===0?[by[0],by[1]]:i===1?[by[2]]:i===2?[by[3]]:[by[3]]) {
      const [x,z]=ay[i], dx=q[0]-x,dz=q[1]-z;
      visibilitySegments.push([x,z,dx,dz,1/(dx*dx+dz*dz),2.02]);
    }
  }
  function dist(x,z,segs,scale=1){
    let out=Infinity;
    for(const [a,b,dx,dz,I,w] of segs) {
      if(Math.abs(x-a)>Math.abs(dx)+18 || Math.abs(z-b)>Math.abs(dz)+18)continue;
      const t=clamp(((x-a)*dx+(z-b)*dz)*I);
      out=Math.min(out,Math.hypot(x-a-dx*t,z-b-dz*t)-w*scale);
    }
    return out;
  }
  function clear(x,z,r=.25, sight=true){return shrines.every(([X,Z,R])=>Math.hypot(x-X,z-Z)>R+r)
      && dist(x,z,segments)>r && (!sight||dist(x,z,visibilitySegments)>r);}
  const streamX=z=> -51+5*Math.sin(z*.054)+2*Math.sin(z*.126+.8);
  const streamW=z=>1.50+.32*Math.sin(z*.11+.6)+.28*Math.sin(z*.051-1.6);
  const streamD=(x,z)=>Math.abs(x-streamX(z))-streamW(z);
  const focusSun=(x,z)=>.5+.25*Math.sin(x*.056+z*.035)+.20*Math.cos(z*.10-x*.071);
  const dirt=C(0x87613e), mortar=C(0x5d5643), floorTeal=C(0x263e2f), floorDusk=C(0x495136), moss=C(0x607a40), mud=C(0x345149);
  const ochre=C(0xb78a58), leafLitter=C(0x66543a), flame=C(0xba6b36);
  const groundColor=C(0xffffff);
  function terrGrain(){
    const n=128, rg=new Uint8Array(n*n*4);
    const layers=[7,21,54].map(s=>[s,Float32Array.from({length:s*s},rand)]);
    // Periodic isotropic noise keeps the ground textured without repeated streaks.
    const octave=(l,x,z)=>{
      const [s,A]=layers[l],X=x*s/n,Z=z*s/n,i=X|0,j=Z|0;
      const u=ease(0,1,X-i),v=ease(0,1,Z-j),k=(i+1)%s,h=(j+1)%s;
      return mix(mix(A[j*s+i],A[j*s+k],u),mix(A[h*s+i],A[h*s+k],u),v);
    };
    for(let i=0;i<n*n;i++){
      const x=i%n,z=(i/n)|0;
      const n0=octave(0,x,z),n1=octave(1,x,z),n2=octave(2,x,z);
      const scatter=rand(), speck=n2>.74&&scatter>.49?.21:scatter<.10?-.13:0;
      const p=clamp(.49+n0*.06+n1*.25+n2*.26+scatter*.12+speck);
      const fleck=n2>.70?n1*.09:0;
      rg[i*4]=(clamp(p+fleck)*255)|0; rg[i*4+1]=(p*255)|0;rg[i*4+2]=(clamp(p-fleck)*255)|0;rg[i*4+3]=255;
    }
    const tx=new T.DataTexture(rg,n,n,T.RGBAFormat);
    tx.colorSpace=T.NoColorSpace; tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter; tx.generateMipmaps=true;
    tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=2;tx.needsUpdate=true;
    return tx;
  }
  const Y=new Float32Array((N+1)*(N+1));
  const coord=i=>i*cell-M;
  const meshGround=new T.BufferGeometry(), pb=[],cb=[],ib=[],uv=[];
  for(let j=0;j<=N;j++) for(let i=0;i<=N;i++) {
    const k=j*(N+1)+i,x=coord(i),z=coord(j),y=Y[k]=H(x,z);
    const wet=1-ease(.2,4.7,streamD(x,z)); const pd=dist(x,z,segments);
    const grit=.5+.3*Math.sin(x*1.72+z*.27)+.2*Math.cos(z*1.57-x*.89);
    const field=focusSun(x,z);
    const path=1-ease(-.8+grit*.28,1.05+grit*.33,pd);
    const occupation=Math.max(...shrines.map(([a,b,r])=>1-ease(r*.35,r*.90,Math.hypot(x-a,z-b))));
    groundColor.copy(floorTeal).lerp(floorDusk,field).lerp(moss,clamp(grit*.52+field*.18)).lerp(mud,wet*.76);
    groundColor.lerp(mortar,(.35+grit*.4)*occupation).lerp(dirt,path*.9*(.88+.12*grit)).multiplyScalar(.86+.20*rand());
    const carpet=.5+.25*Math.sin(x*.33+z*.39)+.25*Math.cos(x*.58-z*.43);
    groundColor.lerp(leafLitter,carpet*(1-path)*.27).lerp(ochre,path*carpet*.18);
    if(warmth){
      const f=1-ease(.7,5.1,Math.hypot(x-warmth.x,z-warmth.z));
      groundColor.lerp(flame,f*.55).multiplyScalar(1+f*.23);
    }
    cb.push(groundColor.r,groundColor.g,groundColor.b);pb.push(x,y,z);uv.push(x*.37,z*.37);
    if(i<N&&j<N){
      const a=k,b=k+1,c=k+N+1,d=c+1;
      ib.push(a,c,b,b,c,d);
    }
  }
  meshGround.setAttribute('position',new T.Float32BufferAttribute(pb,3));
  meshGround.setAttribute('color',new T.Float32BufferAttribute(cb,3));
  meshGround.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  meshGround.setIndex(ib);meshGround.computeVertexNormals();
  const stoneGround=mat({map:terrGrain(),emissive:0x14261e,emissiveIntensity:.075});
  // Keep the original shared positions and full-world normals at every tile edge.
  // Only indices and bounds differ, so seams cannot open and the distant tiles
  // are not submitted when they sit outside the camera frustum.
  const tile=lite?19:28;
  for(let z=0;z<N;z+=tile)for(let x=0;x<N;x+=tile){
    const tiles=new T.BufferGeometry(),indices=[];
    for(const [key,value] of Object.entries(meshGround.attributes))tiles.setAttribute(key,value);
    const ex=Math.min(x+tile,N),ez=Math.min(z+tile,N);
    let ymin=Infinity,ymax=-Infinity;
    for(let j=z;j<=ez;j++)for(let i=x;i<=ex;i++){
      const a=j*(N+1)+i,y=Y[a];ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
      if(j<ez&&i<ex){const b=a+1,c=a+N+1;indices.push(a,c,b,b,c,c+1);}
    }
    tiles.setIndex(indices);
    const lo=new T.Vector3(coord(x),ymin,coord(z)),hi=new T.Vector3(coord(ex),ymax,coord(ez));
    tiles.boundingBox=new T.Box3(lo,hi);tiles.boundingSphere=tiles.boundingBox.getBoundingSphere(new T.Sphere());
    const bottom=new T.Mesh(tiles,stoneGround);bottom.receiveShadow=true;
    track('Waldgrund / Kachel '+x+':'+z,bottom);
  }
  function gy(x,z) {
    const xp=clamp((x+M)/cell,0,N-.00001),zp=clamp((z+M)/cell,0,N-.00001);
    const i=xp|0,j=zp|0,a=xp-i,b=zp-j,k=j*(N+1)+i;
    const A=Y[k],B=Y[k+1],C=Y[k+N+1],D=Y[k+N+2];
    return a+b<=1 ? A+(B-A)*a+(C-A)*b : D+(C-D)*(1-a)+(B-D)*(1-b);
  }
  // Fade a narrow perimeter shelf into fog, so looking down never exposes the square edge.
  const rim=B();
  for(let side=0;side<4;side++){
    function edge(i){const x=coord(i);return side===0?[x,-M]:side===1?[M,x]:side===2?[-x,M]:[-M,-x];}
    for(let i=0;i<N;i++){
      const [x,z]=edge(i),[u,v]=edge(i+1),y=H(x,z),w=H(u,v);
      const ox=side===1?10:side===3?-10:0,oz=side===0?-10:side===2?10:0;
      const a=[x,y,z],b=[u,w,v],c=[u+ox,w-.48,v+oz],d=[x+ox,y-.48,z+oz];
      quad(rim,b,a,d,c,floorTeal.clone().lerp(floorDusk,rand()*.45).multiplyScalar(.61));
    }
  }
  for(const sx of [-1,1]) for(const sz of [-1,1]){
    const x=M*sx,z=M*sz,y=H(x,z),dx=sx*10,dz=sz*10;
    quad(rim,[x,y,z],[x+dx,y-.48,z],[x+dx,y-.55,z+dz],[x,y-.48,z+dz],floorTeal.clone().multiplyScalar(.60));
  }
  track('Waldgrund / Nebelrand',new T.Mesh(geo(rim),mat({side:T.DoubleSide})));

  // Loose flat slabs break up the dirt paths without adding separate coplanar surfaces.
  const slabs=[];
  for(const [route,{curve,w}] of pathCurves.entries()){
    if(route>4)continue;
    const L=curve.getLength(),n=Math.floor(L/(route===0?2.45:3.60));
    for(let i=1;i<n;i++){
      const t=clamp((i+range(-.30,.30))/n),P=curve.getPointAt(t),V=curve.getTangentAt(t);
      if(shrines.some(([x,z,r])=>Math.hypot(P.x-x,P.z-z)<r*.64))continue;
      for(let j=0;j<(route===0&&rand()>.42?2:1);j++){
        const d=range(-w*.54,w*.54)+(j?.26:0),x=P.x-V.z*d,z=P.z+V.x*d;
        slabs.push({x,y:gy(x,z)+range(.024,.067),z,yaw:range(0,PI2),
          sx:range(.36,.88),sy:range(.055,.122),sz:range(.23,.60),rx:range(-.06,.06),tint:C(0xffffff).lerp(C(0x9a8d7e),rand()*.60)});
      }
    }
  }
  const rockLight=C(0x666c65),rockMoss=C(0x54664d),rockDark=C(0x313e38),slabLight=C(0x837968);
  function stoneGeo(detail,base,shade){
    const g=new T.IcosahedronGeometry(1,detail), p=g.attributes.position, b=B();
    for(let i=0;i<p.count;i+=3){
      const points=[];
      for(let d=0;d<3;d++){
        const x=p.getX(i+d),y=p.getY(i+d),z=p.getZ(i+d);
        const scale=1+.082*Math.cos(x*8.39-z*5.79)+.104*Math.sin(z*6.92+y*3.23);
        points.push([x*scale,y*(.84+.16*scale),z*scale]);
      }
      const c=base.clone().lerp(shade,clamp(.42-points.reduce((s,p)=>s+p[1],0)*.20+rand()*.27)).multiplyScalar(range(.83,1.10));
      tri(b,...points,c);
    }
    g.dispose();return geo(b);
  }
  batch('Pfade / Vermooste Trittsteine',stoneGeo(0,slabLight,rockDark),mat({emissive:0x281b15,emissiveIntensity:.16}),slabs,{receive:true});
  stats.waystones=slabs.length;

  // Clear water at the forest edge; UVs follow the stream. Soft specular strokes are purely procedural.
  const river=new T.BufferGeometry(),rP=[],rU=[],rI=[];
  const rs=152, rt=4;
  for(let i=0;i<=rs;i++){
    const z=coord(i*N/rs),c=streamX(z),w=streamW(z)*(1+.026*Math.sin(z*1.52));
    const profile=Array.from({length:rt+1},(_,j)=>gy(c+(j/rt*2-1)*w,z));
    // Stay on the authoritative terrain if the game did not explicitly carve a stream bed.
    const bottomY=Math.max(...profile)+.038;
    for(let j=0;j<=rt;j++){
      const s=j/rt,x=c+w*(s*2-1),deep=ease(.0,.32,Math.min(s,1-s));
      const y=mix(profile[j]+.028,bottomY,deep*.94);
      rP.push(x,y,z);rU.push(s,(z+M)*.52);
      const k=i*(rt+1)+j;
      if(j<rt&&i<rs)rI.push(k,k+rt+1,k+1,k+1,k+rt+1,k+2+rt);
    }
  }
  river.setAttribute('position',new T.Float32BufferAttribute(rP,3));
  river.setAttribute('uv',new T.Float32BufferAttribute(rU,2));river.setIndex(rI);
  const riverUniforms=T.UniformsUtils.merge([T.UniformsLib.fog,{time:{value:0}}]);
  const streamMaterial=new T.ShaderMaterial({
    fog:true,uniforms:riverUniforms,side:T.DoubleSide, vertexShader:`
    varying vec2 vUV;
    #include <fog_pars_vertex>
    void main(){vUV=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader:`
    uniform float time;
    varying vec2 vUV;
    #include <fog_pars_fragment>
    void main(){
      float u=vUV.x,v=vUV.y-time*.55;
      float c=.56+.18*sin(v*1.4+u*12.+sin(v*.44)*1.4)+.09*sin(v*5.8-u*22.);
      float bank=min(u,1.-u);
      float rip=pow(.5+.5*sin(v*8.1+sin(u*23.+v)*1.4),12.)*
        (.38+.62*pow(.5+.5*sin(v*1.9+u*26.),2.));
      float line=pow(.5+.5*sin(v*12.+sin(u*51.-v)*1.6),10.)*.24;
      float lace=smoothstep(.025,.12,bank)*(1.-smoothstep(.10,.29,bank));
      vec3 wet=mix(vec3(.010,.037,.039),vec3(.039,.099,.098),c);
      vec3 col=mix(vec3(.016,.039,.037),wet,smoothstep(.008,.20,bank));
      col+=vec3(.065,.13,.125)*(rip+line)*(.33+lace);
      gl_FragColor=vec4(col,1.);
      #include <fog_fragment>
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  track('Erlenbach / bewegte Wasseroberfläche',new T.Mesh(river,streamMaterial));
  stats.streamMeters=2*M;

  // Smooth but irregular facets, whorled pine crowns, and rim-lighter needles.
  const barkWarm=C(0x5a4a39),barkInk=C(0x302a2a), pineTeal=C(0x285947),pinelime=C(0x7d8c50),pineInk=C(0x182f2a);
  function bark(b, rings, sides, shade=barkWarm){
    for(let ring=0;ring<rings.length-1;ring++){
      const [A,Q]=[rings[ring],rings[ring+1]];
      const pt=([x,y,z,r],i)=>{const a=i/sides*PI2;return [x+Math.cos(a)*r,y,z+Math.sin(a)*r];};
      for(let i=0;i<sides;i++){
        const col=shade.clone().lerp(barkInk,.28+.28*Math.sin(i*1.78)+rand()*.12).multiplyScalar(.91+.14*rand());
        quad(b,pt(A,i),pt(Q,i),pt(Q,i+1),pt(A,i+1),col);
      }
    }
  }
  // Closed, individually angled boughs instead of stacked solid skirts.
  // Stable per-spec seed: changing a mesh never moves colliders or props.
  function crown(spec) {
    const b=B(), local=(i,offset)=>.5+.5*Math.sin(i*12.797+offset*1.791+spec*.73);
    const lean=spec===0?-.045:.05;
    bark(b,[[0,-.018,0,.026],[0,.16,0,.020],[lean*.5,.53,.012,.014],
      [lean*.76,.78,.024,.008],[lean,1,.038,.0025]],5);
    function facet(a,c,e,center,tint){
      const U=c.map((n,k)=>n-a[k]),V=e.map((n,k)=>n-a[k]);
      const n=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]];
      if(n.reduce((sum,v,k)=>sum+v*(a[k]+c[k]+e[k]-3*center[k]),0)<0)tri(b,a,e,c,tint);
      else tri(b,a,c,e,tint);
    }
    const leaves=spec===2;
    if(leaves){
      const ochre=C(0xb68b41),amber=C(0xbfa24d),copper=C(0x86593c);
      // Forks hold separate round crowns, with gaps showing the sky behind.
      for(let k=0;k<6;k++){
        const a=k*2.399, x=Math.cos(a),z=Math.sin(a),y=.61+(k%3)*.10,r=.12+.032*local(k,0);
        const X=x*r,Z=z*r,O=[X,y+.04,Z];
        bark(b,[[lean*.40,.42+.031*k,0,.016],[X*.63,y-.05,Z*.63,.010],[X,y+.06,Z,.0035]],4,barkWarm);
        const ring=Array.from({length:7},(_,q)=>{
          const u=q/7*PI2+local(k,3),w=.098+.027*local(k*7+q,2);
          return [X+Math.cos(u)*w,y+.05+.022*local(q,4),Z+Math.sin(u)*w];
        });
        for(let q=0;q<7;q++){
          const tint=ochre.clone().lerp(amber,local(k*7+q,1)*.86);
          facet(ring[q],ring[(q+1)%7],[X*.89,y+.19,Z*.87],O,tint);
          facet(ring[q],ring[(q+1)%7],[X,y-.03,Z],O,copper.clone().lerp(tint,.34+.43*local(q,7)));
        }
      }
    }else{
      for(let k=0;k<7;k++){
        const f=k/7,n=lite?(k>3?2:4):(k>4?3:5);
        for(let q=0;q<n;q++){
          const idx=k*5+q,a=q/n*PI2+k*2.18+.43*local(idx,1);
          const ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux;
          const y=.38+.078*k+.028*local(idx,2),r=(1-.81*f)*(spec===1?.218:.188)*(.72+.42*local(idx,3));
          const spread=r*(.33+.14*local(idx,4)),drop=r*(.18+.22*local(idx,5));
          const P=(u,v,h)=>[lean*y+ux*u+vx*v,y+h,uz*u+vz*v];
          const root=P(0,0,.034),tip=P(r,0,-drop),left=P(.55*r,-spread,-.2*drop),right=P(.68*r,spread,.11*drop);
          const top=P(.35*r,0,.43*r),bottom=P(.26*r,0,-.30*r),center=P(.33*r,0,0);
          const tint=pineTeal.clone().lerp(pinelime,.10+.55*local(idx,6)+.14*f);
          for(const [a0,b0] of [[root,left],[left,tip],[tip,right],[right,root]]){
            facet(a0,b0,top,center,tint.clone().multiplyScalar(.82+.21*local(idx,7)));
            facet(a0,b0,bottom,center,pineInk.clone().lerp(tint,.37));
          }
        }
      }
    }
    return geo(b);
  }
  const pineList=[[],[],[]], reserve=[], forestMat=mat({emissive:0x172b22,emissiveIntensity:.12,alphaHash:true});
  // Only camera-adjacent foliage fades; keep instancing and opaque depth order.
  forestMat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphahash_fragment>',
      'diffuseColor.a *= smoothstep(2.6, 6.5, length(vViewPosition));\n#include <alphahash_fragment>');
  };
  for(let i=0; i<6800 && stats.trees<344; i++){
    const x=range(-M+1,M-1),z=range(-M+1,M-1);
    const f=focusSun(x,z), close=dist(x,z,segments)<4.0, edge=Math.max(Math.abs(x),Math.abs(z))>57;
    const sparse=.33+.3*Math.sin(x*.13+z*.028)*Math.cos(z*.09);
    if(rand()>sparse+(edge?.39:.13))continue;
    const Ht=edge?range(8.7,14.4):range(7.4,12.4)+(close?0:range(0,1.9)),
      tight=close?.81:range(.82,1.13);
    const w=Ht*tight*.14;
    if(!clear(x,z,w+.70)||streamD(x,z)<.97||reserve.some(([X,Z,R])=>Math.hypot(x-X,z-Z)<Math.max(1.7,(R+w)*.88)))continue;
    const pick=rand()<.49?0:rand()<.6?1:2;
    const kind=pick===2&&(streamD(x,z)<16||f>.48)?2:pick%2;
    const y=gy(x,z)-.06;
    if(!Number.isFinite(y))continue;
    pineList[kind].push({x,y,z,yaw:range(0,PI2),sx:Ht*tight,sy:Ht,sz:Ht*tight*range(.88,1.08),
      rx:range(-.022,.023),rz:range(-.022,.023),tint:C(0xb7d4ca).lerp(C(0xfff0cc),.20+.73*f).multiplyScalar(range(.83,1.11))});
    reserve.push([x,z,w]);solids.push({x,z,radius:Ht*.022+.07});stats.trees++;
  }
  pineList.forEach((p,i)=>batch(i===2?'Laubkronen / Kupferbuchen':'Kiefern / Zweigfächer '+(i+1),crown(i),forestMat,p,{cast:true,receive:true}));
  // Bake tree clumps directly into the shared ground vertex colors. The
  // grid is bounded to each crown, so no additional texture or render pass.
  const shade=new Float32Array(Y.length);
  for(const tree of pineList.flat()){
    const x=tree.x,z=tree.z,rx=tree.sx*.27,rz=tree.sz*.20,
      ox=tree.sy*.27,oz=tree.sy*.17;
    const minX=Math.max(0,Math.floor((x-rx+M)/cell)),maxX=Math.min(N,Math.ceil((x+ox+rx+M)/cell));
    const minZ=Math.max(0,Math.floor((z-rz+M)/cell)),maxZ=Math.min(N,Math.ceil((z+oz+rz+M)/cell));
    for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
      const dx=coord(i)-x,dz=coord(j)-z,k=j*(N+1)+i;
      const d=Math.hypot((dx-ox)/rx,(dz-oz)/rz),root=Math.hypot(dx,dz);
      shade[k]=Math.max(shade[k],(1-ease(.22,1.05,d))*.40,(1-ease(.15,1.36,root))*.47);
    }
  }
  const colors=meshGround.attributes.color;
  for(let k=0;k<colors.count;k++){
    const a=shade[k];
    if(a>0)colors.setXYZ(k,colors.getX(k)*(1-a),colors.getY(k)*(1-a*.79),colors.getZ(k)*(1-a*.61));
  }
  colors.needsUpdate=true;
  // Pale deadwood with smaller, broken branches in the shadow of old pines.
  const sn=B();
  bark(sn,[[0,-.028,0,.043],[.018,.13,.012,.030],[.062,.61,.025,.018],[.072,.97,.082,.009]],6,C(0x766758));
  for(let i=0;i<4;i++){
    const y=.32+i*.134,az=i*2.236,u=Math.cos(az),v=Math.sin(az),A=[.042,y,.037,.018],R=.12-i*.011;
    bark(sn,[A,[.04+u*R*.62,y+.052,.036+v*R*.59,.012],[.064+u*R,y+.118,.064+v*R,.004]],4,C(0x66584a));
  }
  const snag=[];
  for(let i=0;i<120&&snag.length<20;i++){
    const x=range(-70,70),z=range(-70,70);
    if(!clear(x,z,3)||streamD(x,z)<1.50||reserve.some(([a,b])=>Math.hypot(x-a,z-b)<1.4))continue;
    const h=range(3.0,6.6);
    snag.push({x,y:gy(x,z)-.05,z,yaw:range(0,PI2),sx:h,sy:h,sz:h,rx:range(-.071,.072)});
  }
  batch('Totholz / Kiefernbruch',geo(sn),forestMat,snag,{receive:true});

  // Flattened slate, rounded river stones and the trickle foreshore.
  const rocks=[], shingle=[];
  for(let i=0;i<840;i++){
    const isWater=i<310, z=range(-M+.5,M-.5);
    const x=isWater?streamX(z)+(rand()<.5?-1:1)*(streamW(z)+range(-.21,1.39)):range(-M+.5,M-.5);
    if(!clear(x,z,isWater?.28:.65, !isWater))continue;
    const big=!isWater&&rand()<.39, a=big?range(.54,1.79):range(.075, .49);
    if(big&&reserve.some(([X,Z])=>Math.hypot(x-X,z-Z)<a*.85))continue;
    (big?rocks:shingle).push({x,y:gy(x,z)+a*.075,z,yaw:range(0,PI2),
      sx:a,sy:a*range(.39,.66),sz:a*range(.56,1.11),rz:range(-.26,.26),
      tint:C(0xcfd8c5).lerp(C(0x9aafab),rand()*(isWater?.80:.50))});
  }
  batch('Schiefer / Fels, Mooskante',stoneGeo(lite?0:1,rockLight,rockMoss),mat({emissive:0x162925,emissiveIntensity:.19}),rocks,{receive:true});
  batch('Erlenbach und Waldboden / Geröll',stoneGeo(0,rockLight,rockDark),mat(),shingle,{receive:true});

  // Sprigs, grasses and individual ferns. Green forms are geometrical, never flat textures.
  const grass=B(),fern=B(),brush=B(),leaf=C(0x576a3d),leafLit=C(0x789962),leafShadow=C(0x283e32);
  for(let i=0;i<9;i++){
    const a=range(0,PI2),x=Math.cos(a),z=Math.sin(a),l=range(.12,.43),h=range(.54,1.0),w=range(.025,.065);
    const P=[x*.075,.0,z*.075],Q=[x*l,h*.66,z*l],R=[x*l*1.42,h,z*l*1.42];
    const v=[-z*w,0,x*w], A=P.map((d,k)=>d+v[k]),D=P.map((d,k)=>d-v[k]),
      E=Q.map((d,k)=>d+v[k]*.49),F=Q.map((d,k)=>d-v[k]*.49);
    const c=leaf.clone().lerp(leafShadow,range(.05,.46));
    quad(grass,A,D,F,E,c);tri(grass,E,F,R,c.clone().lerp(leafLit,.36));
  }
  for(let i=0;i<(lite?4:6);i++) {
    const az=PI2*i/(lite?4:6)+range(-.18,.18),x=Math.cos(az),z=Math.sin(az),H=range(.49,.85),L=range(.58,1.02);
    const stem=t=>[x*t*L,Math.sin(t*1.87)*H,z*t*L];
    let last=stem(.0);
    for(let j=1;j<=(lite?4:6);j++){
      const s=j/(lite?4:6), p=stem(s),w=.012*(1-s*.62),p0=[p[0]-z*w,p[1],p[2]+x*w];
      tri(fern,last,p,p0,leafShadow);last=p;
      for(let k of [-1,1]){
        const spread=(.16+.08*Math.sin(s*3.2))*(1-s*.79), y=p[1]+.031,dx=-z*k*spread,dz=x*k*spread;
        tri(fern,p,stem(Math.min(1,s+.096)),[p[0]+dx+x*.052,y,p[2]+dz+z*.052],leaf.clone().lerp(leafLit,.18+.21*rand()));
      }
    }
  }
  const frr=new T.IcosahedronGeometry(1,0);const fp=frr.attributes.position;
  for(let l=0;l<(lite?2:4);l++){
    const x=range(-.31,.31),y=range(.35,.52),z=range(-.31,.31),r=range(.42,.59);
    for(let i=0;i<fp.count;i+=3) {
      const p=j=>[x+r*fp.getX(i+j),y+r*.83*fp.getY(i+j),z+r*fp.getZ(i+j)];
      const a=p(0),b=p(1),c=p(2);
      tri(brush,a,b,c,leafShadow.clone().lerp(leafLit,clamp((a[1]+b[1]+c[1])*.43+.14*rand())));
    }
  }
  frr.dispose();
  const gItems=[],fItems=[],bItems=[];
  const tuftyMat=mat({side:T.DoubleSide,emissive:0x203522,emissiveIntensity:.28});
  for(let i=0;i<3200;i++){
    const z=range(-M+.5,M-.5),x=rand()<.36?streamX(z)+range(-10,10):range(-M+.5,M-.5);
    if(!clear(x,z,.27,false)||streamD(x,z)<.14)continue;
    const e=dist(x,z,segments), f=focusSun(x,z), moist=streamD(x,z)<6;
    if(e>9&&!moist&&rand()<.49)continue;
    const tuft=range(.20,.64), t={x,y:gy(x,z)-.01,z,yaw:range(0,PI2),sx:tuft,sy:range(.75,1.11)*tuft,sz:tuft*.92,
      tint:C(0xb1c8b3).lerp(C(0xffedd0),f).multiplyScalar(range(.83,1.03))};
    const r=rand(), noSolid=clear(x,z,1.31);
    if(noSolid&&r<.062&&bItems.length<155&&reserve.every(([X,Z])=>Math.hypot(x-X,z-Z)>.60)){
      const a=range(.56,1.31);t.sx=a;t.sy=a*range(.62,1.17);t.sz=a*range(.84,1.10);
      bItems.push(t);
    }else if(r<.26&&fItems.length<265&&e>.47) {
      t.sx*=1.70;t.sy*=1.48;t.sz*=1.70;
      t.tint.lerp(C(moist?0x9dda8c:0xe6bc72),.52);fItems.push(t);
    }else if(gItems.length<1000&&e>=.48)gItems.push(t);
  }
  // Clumping by the wayside gives the forest a stronger scale marker when seen at walking height.
  for(const [route,{curve,w}] of pathCurves.entries()){
    const n=Math.floor(curve.getLength()/4.1);
    for(let i=1;i<n;i++) {
      const t=clamp((i+range(-.15,.15))/n),p=curve.getPointAt(t),v=curve.getTangentAt(t);
      const side=rand()<.51?1:-1,d=(w+range(.62,2.25))*side;
      for(let j=0;j<5;j++){
        const x=p.x+v.z*d+range(-.78,.78),z=p.z-v.x*d+range(-.78,.78);
        if(!clear(x,z,.60,false)||streamD(x,z)<.57)continue;
        const a=range(.30,.70),f=j===2&&fItems.length<320;
        (f?fItems:gItems).push({x,y:gy(x,z)-.018,z,yaw:range(0,PI2),
          sx:a*(f?1.25:1),sy:a*range(.75,1.18),sz:a*.9,tint:C(0xc0c79c).lerp(C(0xe3c7ac),.18*route+rand()*.24)});
      }
    }
  }
  batch('Bodendecker / Waldgras',geo(grass),tuftyMat,gItems,{receive:true});
  batch('Bodendecker / Farn',geo(fern),tuftyMat,fItems,{receive:true});
  batch('Bodendecker / Unterholz',geo(brush),mat({emissive:0x203522,emissiveIntensity:.25}),bItems,{receive:true});
  stats.groundCover=gItems.length+fItems.length+bItems.length;

  // Amber midges follow different slow orbits. A single tiny additive draw.
  const fire=new T.BufferGeometry(),fireP=[],fireA=[];
  for(let i=0;i<135;i++){
    let x,z;const side=rand()<.53?-1:1;
    if(i<44){z=range(-M+12,M-9);x=streamX(z)+range(1.5,6.0)*side;}
    else if(i<90){
      const [a,b]=shrines[i%shrines.length],a0=range(0,PI2),r=range(4.5,10.5);
      x=a+Math.cos(a0)*r;z=b+Math.sin(a0)*r;
    }else{x=range(-M+2,M-2);z=range(-M+4,M-4);}
    fireP.push(x,gy(x,z)+range(.63,2.50),z);
    fireA.push(range(0,PI2),range(.8,2.0),rand());
  }
  fire.setAttribute('position',new T.Float32BufferAttribute(fireP,3));
  fire.setAttribute('aPhase',new T.Float32BufferAttribute(fireA,3));
  const fireUniforms=T.UniformsUtils.merge([T.UniformsLib.fog,{time:{value:0}}]);
  const lightMaterial=new T.ShaderMaterial({
    fog:true, uniforms:fireUniforms, depthWrite:false, transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
    attribute vec3 aPhase;
    uniform float time;
    varying float vStrength;
    varying float vHue;
    #include <fog_pars_vertex>
    void main(){
      vec3 p=position;
      float t=time*(.35+.17*aPhase.y)+aPhase.x;
      p.x+=sin(t)*.67; p.z+=cos(t*1.22)*.48; p.y+=sin(t*.72)*.44;
      vHue=aPhase.z;vStrength=(.25+.75*pow(.5+.5*sin(t*2.85+aPhase.x),2.5))*(.36+.44*aPhase.y);
      vec4 mvPosition=modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp((44.+8.*aPhase.y)/max(1.5,-mvPosition.z),1.0,8.5);
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader:`
    varying float vStrength;
    varying float vHue;
    #include <fog_pars_fragment>
    void main(){
      float d=distance(gl_PointCoord,vec2(.5))*2.;
      if(d>1.) discard;
      vec3 c=mix(vec3(1.,.51,.13),vec3(.30,.87,.58),step(.79,vHue));
      gl_FragColor=vec4(c,(1.-smoothstep(.0,1.,d))*vStrength);
      #include <fog_fragment>
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const glimmers=new T.Points(fire,lightMaterial);glimmers.name='Glühwürmchen / Nebellichter';
  group.add(glimmers);stats.drawCalls++;
  const update=(dt,t)=>{
    if(!Number.isFinite(t))t=riverUniforms.time.value+(Number.isFinite(dt)?dt:0);
    riverUniforms.time.value=t;fireUniforms.time.value=t;
  };
  return {group,update,metrics:stats,treeColliders:solids,trail:segments,stream:{x:streamX,halfWidth:streamW}};
}
