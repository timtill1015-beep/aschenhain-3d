// Hand-cut sandstone, blackened bronze, and ember glass. Offline scene assets.
export function buildRuins(T, scene, land) {
  const tau = 2 * Math.PI;
  const root = new T.Group();
  root.name = 'Aschenhain – Heiligtümer';
  scene.add(root);
  const m = {
    stone: new T.MeshStandardMaterial({ vertexColors: true, roughness: .88 }),
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: .54, metalness: .36 }),
    glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const shade = {
    charcoal: 0x232934, basalt: 0x394554, rim: 0x596573,
    stone: 0x57616a, pale: 0x778490, shadow: 0x28323b,
    dust: 0x454451, bronze: 0x6a4e30, brass: 0xb58645,
    amber: 0xffae57, amberLight: 0xffdca2, teal: 0x5debd5,
    dead: 0x2d514f, moss: 0x434d43,
  };
  let seed = 0xff3d0919;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223)|0; return (seed >>> 0) / 4294967296; };
  const style = (base, strength=.12) => new T.Color(base).multiplyScalar(1+strength*(2*rand()-1));
  const q = new T.Quaternion(), matrix = new T.Matrix4(), normalMatrix = new T.Matrix3();
  const xyz = new T.Vector3(), scale = new T.Vector3(), axis = new T.Vector3(0,1,0);
  const pt = new T.Vector3(), nor = new T.Vector3();
  const colorized = (sink, geometry, c, x=0, y=0, z=0, sx=1, sy=1, sz=1, yaw=0, valueContrast=0) => {
    q.setFromAxisAngle(axis, yaw);
    matrix.compose(xyz.set(x,y,z),q,scale.set(sx,sy,sz));
    normalMatrix.getNormalMatrix(matrix);
    const p = geometry.attributes.position, n = geometry.attributes.normal, index = geometry.index;
    const count = index?.count ?? p.count;
    for (let i=0; i<count; i++) {
      const j = index ? index.getX(i) : i;
      pt.fromBufferAttribute(p,j).applyMatrix4(matrix);
      nor.fromBufferAttribute(n,j).applyMatrix3(normalMatrix).normalize();
      const tint = 1 + valueContrast * (.62*nor.y + .22*nor.z - .16*nor.x);
      sink.p.push(pt.x,pt.y,pt.z); sink.n.push(nor.x,nor.y,nor.z);
      sink.c.push(c.r*tint,c.g*tint,c.b*tint);
    }
  };
  const boxGeo = new T.BoxGeometry(1,1,1);
  const cyl6 = new T.CylinderGeometry(1,1,1,6,1,false);
  const cyl8 = new T.CylinderGeometry(1,1,1,8,1,false);
  const cyl16 = new T.CylinderGeometry(1,1,1,16,1,false);
  const jewel = new T.OctahedronGeometry(1,0);
  const torchBowl = new T.CylinderGeometry(1,.48,1,8,1,true);
  const downs = {};
  // Ring roots and mortar remain full geometry, not transparent facade shapes.
  const newBucket = () => ({stone:{p:[],n:[],c:[]},metal:{p:[],n:[],c:[]},glow:{p:[],n:[],c:[]}});
  const push = (b, kind, g, c, x,y,z,sx,sy,sz,yaw=0) => colorized(b[kind],g,typeof c==='number'?style(c):c,x,y,z,sx,sy,sz,yaw,kind==='stone'?.10:.02);
  const box = (b, k, c, x,y,z,sx,sy,sz,yaw=0) => push(b,k,boxGeo,c,x,y,z,sx,sy,sz,yaw);
  function beam(b,k,c,x1,y1,z1,x2,y2,z2,w,d=w) {
    const shift = new T.Vector3(x2-x1,y2-y1,z2-z1);
    const length = shift.length();
    const g = new T.BoxGeometry(w,length,d);
    g.rotateX(Math.atan2(shift.z,Math.hypot(shift.x,shift.y)));
    g.rotateZ(Math.atan2(-shift.x,shift.y));
    push(b,k,g,c,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,1,1,1);
    g.dispose();
  }
  function wedge(b,k,c, pts, depth, x=0,y=0,z=0) {
    const s = new T.Shape();
    s.moveTo(pts[0][0],pts[0][1]);
    for (let i=1;i<pts.length;i++) s.lineTo(pts[i][0],pts[i][1]);
    s.closePath();
    const g = new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,steps:1});
    push(b,k,g,c,x,y,z-depth*.5,1,1,1);
    g.dispose();
  }
  function chamfer(w,h,d,bevel) {
    const ww=w/2-bevel, hh=h/2-bevel;
    const s=new T.Shape();
    s.moveTo(-ww,-hh); s.lineTo(ww,-hh); s.lineTo(ww,hh); s.lineTo(-ww,hh); s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:d-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,steps:1,curveSegments:1});
    g.translate(0,0,-(d-2*bevel)/2);
    return g;
  }
  function cut(b,k,c,x,y,z,w,h,d,v=.05,yaw=0) {
    const g=chamfer(w,h,d,Math.min(v,w*.19,h*.22,d*.22));
    push(b,k,g,c,x,y,z,1,1,1,yaw);
    g.dispose();
  }
  function finish(bucket,parent,{shadows=false}={}) {
    for (const kind of Object.keys(bucket)) {
      const v=bucket[kind]; if (!v.p.length) continue;
      const geo=new T.BufferGeometry();
      for (const [k,val] of [['position',v.p],['normal',v.n],['color',v.c]]) geo.setAttribute(k,new T.Float32BufferAttribute(val,3));
      geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,m[kind]);
      mesh.name=`Ruine – ${kind}`;
      mesh.castShadow=shadows&&kind==='stone'; mesh.receiveShadow=kind==='stone';
      parent.add(mesh);
    }
  }
  const haloT = (()=>{
    const n=48,a=new Uint8Array(n*n*4);
    for (let y=0;y<n;y++) for(let x=0;x<n;x++) {
      const i=(y*n+x)*4, r=Math.min(1,Math.hypot(2*x/(n-1)-1,2*y/(n-1)-1));
      a[i]=a[i+1]=a[i+2]=255; a[i+3]=255*Math.pow(1-r,2.4);
    }
    const t=new T.DataTexture(a,n,n); t.needsUpdate=true; t.minFilter=t.magFilter=T.LinearFilter;
    return t;
  })();
  const halo = (obj,c,x,y,z,size,opacity) => {
    const mat=new T.SpriteMaterial({map:haloT,color:c,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    const sprite=new T.Sprite(mat); sprite.position.set(x,y,z); sprite.scale.set(size,size,1); obj.add(sprite);
    return sprite;
  };
  function groundTile(b,px,pz,cy,x,z,w,d,c) {
    const points=[[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]].map(([i,j])=>[i+x,land(px+i+x,pz+j+z)-cy+.027,j+z]);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...points[0],...points[1],...points[2],...points[0],...points[2],...points[3]],3));
    g.computeVertexNormals(); push(b,'stone',g,c,0,0,0,1,1,1); g.dispose();
  }
  function ledge(b,c,x,y,z,w,h,d) { cut(b,'stone',c,x,y,z,w,h,d,.065); }
  function ringSegment(b,kind,c,x,y,z,r0,r1,start,end,depth,splits=1) {
    const poly=[];
    for(let i=0;i<=splits;i++){const a=start+(end-start)*i/splits; poly.push([r1*Math.cos(a),r1*Math.sin(a)]);}
    for(let i=splits;i>=0;i--){const a=start+(end-start)*i/splits; poly.push([r0*Math.cos(a),r0*Math.sin(a)]);}
    wedge(b,kind,c,poly,depth,x,y,z);
  }
  function flatRingSegment(b,kind,c,y,r0,r1,start,end,depth,splits=2) {
    const points=[];
    for(let i=0;i<=splits;i++){const a=start+(end-start)*i/splits; points.push([r1*Math.cos(a),r1*Math.sin(a)]);}
    for(let i=splits;i>=0;i--){const a=start+(end-start)*i/splits; points.push([r0*Math.cos(a),r0*Math.sin(a)]);}
    const s = new T.Shape(points.map(([x,z])=>new T.Vector2(x,z)));
    const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false});
    g.rotateX(Math.PI/2); g.translate(0,y+depth/2,0);
    push(b,kind,g,c,0,0,0,1,1,1); g.dispose();
  }
  function wallCap(b,x,z,base,side) {
    // Broken wings are turned back from the gate's walkable center, not into it.
    for(let col=0;col<4;col++) {
      const h=3-col;
      for(let j=0;j<h;j++) {
        cut(b,'stone',j===0?shade.charcoal:shade.basalt,x+side*col*.98,base+j*.56+.29,z-col*.38,1.08,.54,.79,.05,side*.36);
      }
    }
    for(let i=0;i<8;i++) {
      const u=x+side*(1.9+rand()*2.2),v=z-1.6+rand()*3.2;
      const g=land(u,v-52)-land(0,-52),s=.16+rand()*.32;
      push(b,'stone',jewel,shade.rim,u,g+.09,v,s,.15+rand()*.15,s*.8,rand()*tau);
    }
  }
  const gateZ=-52, gateY=land(0,gateZ);
  const portal = new T.Group(); portal.name='Aschentor'; portal.position.set(0,gateY,gateZ); root.add(portal);
  const gb=newBucket(), staticBB=[];
  // Deep dark stone cores under each pillar anchor against rolling ground.
  for(const s of [-1,1]) {
    const px=s*3.2, footY=land(px,gateZ)-gateY;
    const bottom=Math.min(footY,land(px+s*.8,gateZ+.9)-gateY,land(px-s*.8,gateZ-.9)-gateY)-.3;
    const stepY=Math.max(footY,0);
    ledge(gb,shade.charcoal,px,(bottom+stepY+.12)/2,0,2.12,stepY+.12-bottom,2.63);
    ledge(gb,shade.basalt,px,stepY+.27,0,2.06,.30,2.55);
    ledge(gb,shade.rim,px,stepY+.49,0,1.87,.15,2.34);
    const topShaft=3.12;
    const layerH=(topShaft-stepY-.56)/5;
    if(layerH>.15) for(let j=0;j<5;j++) {
      for(const row of [-1,1]) {
        // Mortar lines break up the body without duplicating faces.
        const pad=(j%2?.15:-.08)*s;
        cut(gb,'stone',j%3===0?shade.rim:shade.stone,px+pad,stepY+.56+(j+.5)*layerH,row*.466,1.67-Math.abs(pad)*2,layerH-.018,.915,.055,.014*row);
      }
    }
    else ledge(gb,shade.stone,px,(topShaft+.28+stepY)/2,0,1.62,Math.max(.25,topShaft-stepY-.2),1.85);
    ledge(gb,shade.basalt,px,3.24,0,1.91,.24,2.12);
    ledge(gb,shade.rim,px,3.46,0,1.97,.18,2.24);
    // Tall tapered side buttresses make the silhouette read in fog.
    for (const face of [-1,1]) {
      const zz=face*1.115, lip=zz+face*.12, outer=px+s*.46;
      wedge(gb,'stone',shade.charcoal,[[outer-.49,.57],[outer+.49,.57],[outer+.33,2.92],[outer-.33,2.92]],.28,0,0,zz);
      wedge(gb,'stone',shade.pale,[[outer-.17,.70],[outer+.17,.70],[outer+.11,2.74],[outer-.11,2.74]],.10,0,0,lip+face*.098);
      ledge(gb,shade.shadow,outer,1.98,lip+face*.14,.38,.72,.08);
      cut(gb,'metal',shade.bronze,outer,1.98,lip+face*.193,.32,.62,.055,.029);
      // Etched and physically raised rune mark on each plate.
      beam(gb,'glow',shade.amber,outer,1.73,lip+face*.228,outer,2.21,lip+face*.228,.044,.018);
      beam(gb,'glow',shade.amberLight,outer-.09,2.04,lip+face*.23,outer,2.21,lip+face*.23,.042,.016);
      beam(gb,'glow',shade.amber,outer,2.21,lip+face*.23,outer+.09,2.04,lip+face*.23,.042,.016);
      beam(gb,'glow',shade.amber,outer-.087,1.83,lip+face*.23,outer+.087,1.83,lip+face*.23,.037,.015);
      for(const side of [-1,1])box(gb,'metal',shade.brass,outer+side*.183,1.88,lip+face*.23,.038,.39,.04);
      // Bell-like glass coal bowl in front of each pillar, outside the passage.
      const fx=px-s*.26, fy=2.49, fz=face*1.48;
      beam(gb,'metal',shade.bronze,fx,1.96,zz,fx,fy-.13,fz,.078,.09);
      push(gb,'metal',torchBowl,shade.bronze,fx,fy,fz,.30,.22,.30,Math.PI/8);
      push(gb,'metal',cyl8,shade.brass,fx,fy+.11,fz,.31,.043,.31,Math.PI/8);
      push(gb,'glow',jewel,shade.amber,fx,fy+.20,fz,.16,.28,.16,s*.8);
      push(gb,'glow',jewel,shade.amberLight,fx+s*.14,fy+.18,fz+.05,.095,.15,.095,.4);
      if(face===1) downs[`torch${s}`]=halo(portal,0xff9632,fx,fy+.23,fz+face*.06,2.18,.66);
    }
    // Two unmatched spires silhouette the entrance beyond the dead canopy.
    const towerX=px+s*.62,towerZ=-.27, crown=s===-1?7.20:6.82;
    cut(gb,'stone',shade.charcoal,towerX,3.54,towerZ,1.31,.25,1.51,.07);
    cut(gb,'stone',shade.rim,towerX,3.73,towerZ,1.38,.14,1.54,.065);
    const towerLevels=s===-1?5:4, towerStep=(crown-3.78)/towerLevels;
    for(let n=0;n<towerLevels;n++) {
      const jy=3.78+towerStep*(n+.5), size=.97-.065*n;
      cut(gb,'stone',n%3===0?shade.rim:shade.basalt,towerX+s*n*.027,jy,towerZ,size,towerStep-.024,1.13-.047*n,.062,(n%2?.02:-.02)*s);
      if(n<towerLevels-1) {
        cut(gb,'stone',shade.shadow,towerX+s*n*.027,jy+.055,towerZ+.575-n*.023,.25,towerStep*.57,.051,.021);
        beam(gb,'metal',shade.bronze,towerX-.05+s*n*.027,jy-.105,towerZ+.614-n*.024,towerX+.05+s*n*.027,jy+.19,towerZ+.614-n*.024,.037,.018);
      }
    }
    cut(gb,'stone',shade.rim,towerX+s*.10,crown,towerZ,.96,.16,1.05,.068);
    cut(gb,'stone',shade.charcoal,towerX+s*.10,crown+.17,towerZ,.78,.22,.85,.063);
    const finial = new T.ConeGeometry(.54,s===-1?1.18:.81,4,1,false);
    push(gb,'stone',finial,shade.basalt,towerX+s*.10,crown+(s===-1?.81:.59),towerZ,1,1,1,Math.PI/4);
    finial.dispose();
    const coalY=crown+(s===-1?1.50:1.04);
    push(gb,'metal',cyl8,shade.bronze,towerX+s*.10,coalY-.13,towerZ,.128,.26,.128,Math.PI/8);
    push(gb,'glow',jewel,shade.amber,towerX+s*.10,coalY+.075,towerZ,.078,.164,.078,Math.PI/4);
    wallCap(gb,s*4.82,-.12,Math.min(0,footY),s);
    staticBB.push({minX:px-1.06,maxX:px+1.06,minZ:gateZ-1.32,maxZ:gateZ+1.32});
  }
  const spring=3.47, inside=2.39;
  for(let i=0;i<15;i++) {
    const a=i*Math.PI/15,b=(i+1)*Math.PI/15, mid=i===7;
    ringSegment(gb,'stone',mid?shade.pale:i%5===0?shade.rim:shade.basalt,0,spring,0,inside,mid?3.47:3.29,a+.0048,b-.0048,1.96+(mid?.18:rand()*.06),2);
    for(const s of [-1,1]) {
      ringSegment(gb,'stone',i%3===0?shade.rim:shade.stone,0,spring,s*1.07,inside-.047,inside+.21,a+.0047,b-.0047,.18,2);
      ringSegment(gb,'metal',i%3===0?shade.brass:shade.bronze,0,spring,s*1.175,inside+.195,inside+.239,a+.013,b-.012,.028,2);
      ringSegment(gb,'stone',mid?shade.rim:shade.shadow,0,spring,s*1.018,3.16,mid?3.42:3.29,a+.006,b-.006,.13,2);
    }
  }
  for(const s of [-1,1]) {
    // Feathered bronze sun emblem on the carved keystone.
    const delta=1.11*s;
    wedge(gb,'stone',shade.shadow,[[0,5.98],[.39,6.42],[0,6.88],[-.39,6.42]],.19,0,0,delta);
    wedge(gb,'metal',shade.brass,[[0,6.14],[.21,6.43],[0,6.72],[-.21,6.43]],.09,0,0,delta+.103*s);
    wedge(gb,'glow',shade.amberLight,[[0,6.23],[.10,6.43],[0,6.63],[-.10,6.43]],.034,0,0,delta+.154*s);
    for(const q of [-1,1]){
      beam(gb,'metal',shade.brass,q*.22,6.42,delta+.12*s,q*.46,6.42,delta+.12*s,.058,.039);
      beam(gb,'metal',shade.bronze,q*.35,6.27,delta+.10*s,q*.49,6.40,delta+.10*s,.030,.018);
    }
  }
  for(let i=0;i<7;i++)for(let j=0;j<(i%2?7:6);j++){
    const w=i%2?.655:.758;
    groundTile(gb,0,gateZ,gateY,(j-((i%2?7:6)-1)/2)*(w+.029),(i-3)*.65,w,.616,i%3===0?shade.charcoal:shade.dust);
  }
  finish(gb,portal,{shadows:true});
  // Locked-path feedback is only visual; navigation owns actual gate logic.
  const opening=new T.Shape();
  opening.moveTo(-inside+.045,.045); opening.lineTo(inside-.045,.045); opening.lineTo(inside-.045,spring);
  opening.absarc(0,spring,inside-.045,0,Math.PI,false); opening.lineTo(-inside+.045,.045);
  const veilMat=new T.ShaderMaterial({
    uniforms:{ time:{value:0}, alpha:{value:.67}, awake:{value:0} },
    vertexShader:'varying vec2 v; void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`varying vec2 v;uniform float time;uniform float alpha;uniform float awake;
    void main(){float y=v.y;float x=v.x;
      float edge=length(vec2(x,max(0.,y-3.47)));
      float outline=smoothstep(1.95,2.36,edge);
      float archField=1.-abs(sin(x*1.48+y*3.22+time*.64+sin(y*1.78-x*2.7+time*.48)*.53));
      float bars=pow(archField,7.);
      float glyph=.26+abs(sin(x*3.9+y*1.75+time*.22))*.16;
      float lower=smoothstep(0.,.85,y);
      float corona=pow(smoothstep(1.85,2.34,edge),2.6);
      float thread=exp(-92.*abs(edge-2.29));
      float iris=awake*(.35*corona+.56*thread)*(.82+.18*sin(y*1.35+time*2.0));
      float a=(alpha*(.085+outline*.38+bars*.24*glyph)+iris)*lower;
      gl_FragColor=vec4(mix(vec3(.79,.24,.055),vec3(1.,.75,.28),clamp(outline+bars*.13,0.,1.)),a);
    }`,
    transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,toneMapped:false,
  });
  const veil=new T.Mesh(new T.ShapeGeometry(opening,22),veilMat); veil.name='Aschentor – Siegel'; veil.position.z=.19; portal.add(veil);
  const gateHalo=halo(portal,0xff6828,0,2.7,.32,9.5,.20);
  const emberGeo=new T.BufferGeometry(), emberStarts=[];
  for(let i=0;i<38;i++) emberStarts.push((rand()-.5)*4.14,rand()*4.55+.05,(rand()-.5)*.72);
  emberGeo.setAttribute('position',new T.Float32BufferAttribute(emberStarts,3));
  const emberMat=new T.ShaderMaterial({
    uniforms:{time:{value:0},awake:{value:0}},
    vertexShader:`uniform float time;varying float fade;void main(){
      float u=fract(position.y/4.55+time*(.17+.07*sin(position.x*71.)));
      vec3 p=vec3(position.x+sin(7.*u+position.y*4.)*.24,.08+4.50*u,position.z-.09+cos(position.x*2.+time)*.38);
      vec4 view=modelViewMatrix*vec4(p,1.);
      fade=smoothstep(0.,.16,u)*(1.-smoothstep(.72,1.,u));
      gl_PointSize=clamp(54./max(1.,-view.z),1.,4.7);gl_Position=projectionMatrix*view;
    }`,
    fragmentShader:`uniform float awake;varying float fade;void main(){
      float r=2.*length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.48,.13,awake*fade*max(0.,1.-r)*.89);
    }`,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
  });
  const ember=new T.Points(emberGeo,emberMat); ember.name='Aschentor – Glut'; ember.visible=false; portal.add(ember);
  const gate={x:0,z:gateZ,y:gateY,width:4.28,height:5.86,object:portal,pillars:staticBB,veil};

  const crystalMaterial=(c)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.71,roughness:.27,metalness:.16,flatShading:true});
  const shrines = [[-31,11],[31,1],[-27,-34]].map(([x,z],id)=>{
    const y=land(x,z), b=newBucket(), group=new T.Group();
    group.name=['Obelisk der Wacht','Quelle des Funkens','Gedächtnis der Asche'][id];
    group.position.set(x,y,z); root.add(group);
    const accent=[0x63efd1,0xffb65d,0xaceaff][id], hue=[0x13b7ab,0xff862a,0x60b5f9][id];
    const yaw=[.17,.69,-.39][id];
    const heights=[1.31,1.07,1.47], top=heights[id];
    const shelf=(rx,h,hh,c=shade.rim,kind='stone',radial=cyl8)=>push(b,kind,radial,c,0,h,0,rx,hh,rx,yaw);
    const highest=Math.max(land(x-1,z),land(x+1,z),land(x,z-1),land(x,z+1))-y;
    const lowest=Math.min(0,land(x-1,z)-y,land(x+1,z)-y,land(x,z+1)-y,land(x,z-1)-y);
    const off=Math.max(0,highest-.09);
    const below=lowest-.11;
    shelf(1.36,(.22+off+below)*.5,.22+off-below,shade.charcoal);
    shelf(1.26,.28+off,.16,shade.basalt);
    shelf(1.06,.43+off,.15,shade.rim);
    shelf(.86,.55+off,.13,shade.charcoal);
    shelf(.68,(.6+top)/2+off,top-.58,shade.stone,'stone',cyl6);
    shelf(.74,top+off,.17,shade.pale,'stone',cyl6);
    shelf(.51,top+.11+off,.055,shade.bronze,'metal',cyl8);
    shelf(.38,top+.147+off,.052,shade.shadow,'stone',cyl16);
    const tileRadius=1.89;
    for (let j=0;j<10;j++) {
      const a=yaw+j*tau/10;
      const u=Math.cos(a)*tileRadius,v=Math.sin(a)*tileRadius;
      const g=land(x+u,z+v)-y;
      cut(b,'stone',j%3?shade.charcoal:shade.basalt,u,g+.034,v,.56,.11,.73,.027,-a);
      if(j%2===0){
        const x1=Math.cos(a)*1.12,z1=Math.sin(a)*1.12;
        beam(b,'metal',shade.brass,x1,.358+off,z1,x1*.91,.416+off,z1*.91,.047,.05);
        beam(b,'metal',shade.bronze,x1*.87,.482+off,z1*.87,x1*.76,.493+off,z1*.76,.052,.04);
      }
    }
    for(let j=0;j<12;j++) {
      const a=yaw+j*tau/12;
      flatRingSegment(b,'metal',j%3===0?shade.brass:shade.bronze,.509+off,.855,.930,a+.035,a+tau/12-.025,.025,2);
    }
    // Rune patterns are unique to each of the three plinths.
    for(const sign of [-1,1]){
      const zz=.609*sign;
      box(b,'stone',shade.charcoal,0,off+(top+.60)/2,zz,.52,top-.56,.077);
      const center=off+(top+.56)/2;
      const mark=(x1,y1,x2,y2,c=accent)=>beam(b,'glow',c,x1,center+y1,zz+sign*.043,x2,center+y2,zz+sign*.043,.037,.022);
      if(id===0){mark(-.11,-.16,0,.19);mark(0,.19,.11,-.16);mark(-.078,-.01,.078,-.01);mark(0,-.17,0,.115,hue);}
      if(id===1){mark(-.15,.12,.15,.12);mark(.15,.12,-.12,-.11);mark(-.12,-.11,.15,-.11);mark(0,-.17,0,.185,hue);}
      if(id===2){mark(0,.215,-.12,0);mark(-.12,0,0,-.19);mark(0,-.19,.12,0);mark(.12,0,0,.215);mark(0,-.111,0,.144,hue);}
    }
    for(let j=0;j<2+id;j++) {
      const a=yaw+2.55+j*.69,r=2.13+(j%2)*.31;
      const u=Math.cos(a)*r,v=Math.sin(a)*r,g=land(x+u,z+v)-y;
      cut(b,'stone',shade.basalt,u,g+.14+(j===0?.37:0),v,.56,.34+(j===0?.74:0),.57,.055,.24+j*.67);
      const dx=u+.43,dz=v+.14;
      push(b,'stone',jewel,shade.moss,dx,land(x+dx,z+dz)-y+.075,dz,.21,.17,.24,yaw);
    }
    finish(b,group);
    const coreGeo=new T.CylinderGeometry(.13,.25,.56,5,1,false);
    const head=new T.ConeGeometry(.133,.38,5,1,false); head.translate(0,.47,0);
    const spike=new T.ConeGeometry(.253,.25,5,1,false); spike.rotateZ(Math.PI); spike.translate(0,-.405,0);
    // Core fragments share one material/draw and maintain a hard facet silhouette.
    const cb=newBucket();
    for(const geo of [coreGeo,head,spike])colorized(cb.glow,geo,new T.Color(accent),0,0,0,1,1,1,0,.30);
    const seen=new T.BufferGeometry();
    seen.setAttribute('position',new T.Float32BufferAttribute(cb.glow.p,3)); seen.setAttribute('normal',new T.Float32BufferAttribute(cb.glow.n,3));
    const core=new T.Mesh(seen,crystalMaterial(accent));
    core.name='Schwebender Runenkern'; core.position.set(0,top+.77+off,0);
    core.rotateZ((id-1)*.12); group.add(core);
    coreGeo.dispose(); head.dispose(); spike.dispose();
    const sprite=halo(group,hue,0,top+.76+off,.12,3,.61);
    return {id,index:id,x,y,z,object:group,core,sprite,hue:accent,hover:top+.77+off};
  });
  for(const g of [boxGeo,cyl6,cyl8,cyl16,jewel,torchBowl]) g.dispose();
  let gateBlend=.67;
  const cooling=new Float32Array(3); cooling.fill(1);
  function update(dt=0,t=0,state={}) {
    const d=Math.min(.1,Math.max(0,Number.isFinite(dt)?dt:0)), time=Number.isFinite(t)?t:0;
    const open=state.opened||state.won;
    gateBlend+=((open?0:.67)-gateBlend)*Math.min(1,d*3.9);
    const awake=Math.max(0,1-gateBlend/.67);
    veilMat.uniforms.time.value=time;
    veilMat.uniforms.alpha.value=gateBlend;
    veilMat.uniforms.awake.value=awake;
    gateHalo.material.opacity=gateBlend*.22+awake*.075;
    ember.visible=awake>.018;
    emberMat.uniforms.time.value=time;
    emberMat.uniforms.awake.value=awake;
    for(const s of [-1,1])downs[`torch${s}`].material.opacity=.55+Math.sin(time*5.7+s*1.78)*.10+Math.sin(time*8.15+s*.6)*.06;
    for(let i=0;i<shrines.length;i++) {
      const shrine=shrines[i], active=!state.collected?.has?.(shrine.id);
      cooling[i]+=((active?1:0)-cooling[i])*Math.min(1,d*3.5);
      const visibility=cooling[i];
      shrine.core.visible=visibility>.02;
      shrine.core.rotation.y=time*.64+i*1.35;
      shrine.core.position.y=shrine.hover+.11*Math.sin(time*1.85+i)-.41*(1-visibility);
      shrine.core.scale.setScalar(Math.max(.02,visibility));
      shrine.core.material.emissiveIntensity=.58+.16*Math.sin(time*3.15+i);
      shrine.sprite.material.opacity=(.49+.12*Math.sin(time*2.15+i))*visibility;
      shrine.sprite.visible=visibility>.02;
      shrine.sprite.position.y=shrine.core.position.y;
    }
  }
  return {gate,shrines,update};
}
