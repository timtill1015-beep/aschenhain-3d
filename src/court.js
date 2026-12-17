export function buildCourt(T,{trial=false}={}){
 const scene=new T.Scene();scene.background=new T.Color(trial?0x1c1225:0x12182f);scene.fog=new T.FogExp2(trial?0x281831:0x1d2541,.018);
 const group=new T.Group();scene.add(group,new T.HemisphereLight(0xc9d9ff,0x423e57,2.4));
 const moon=new T.DirectionalLight(0x8db8ff,3.15);moon.position.set(-14,28,-16);scene.add(moon);
 const rim=new T.DirectionalLight(0xf4c184,1.35);rim.position.set(6,7,10);scene.add(rim);
 const stone=new T.MeshStandardMaterial({color:0xffffff,roughness:.82});
 const brass=new T.MeshStandardMaterial({color:0xffffff,metalness:.18,roughness:.56});
 const gold=trial?0xc1805e:0xb69b66,blue=trial?0x87657f:0x5d7297;
 const marble=[],beads=[],bronze=[];
 const box=(list,x,y,z,w,h,d,c,ry=0)=>list.push([x,y,z,w,h,d,c,ry]);
 const seed=(i)=>{const a=Math.sin(i*12.9898+5.4)*43758.5453;return a-Math.floor(a);};
 box(marble,0,-.7,0,31,1.34,37,0x49577b);
 for(let z=0;z<18;z++)for(let x=0;x<15;x++){
  const stripe=Math.abs(x-7)<2,c=new T.Color(stripe?(trial?0xb0a09b:0xa2aeca):(trial?0x6d5f86:0x68799a)).multiplyScalar(.69+seed(z*17+x)*.28);
  box(marble,(x-7)*2,-.055,(z-8.5)*2,1.955,.11,1.955,c);
 }
 for(const s of [-1,1]){
  box(marble,s*14.75,.34,0,1.1,.74,36,0x6d7da0);
  box(bronze,s*14.75,.77,0,1.15,.12,36,gold);
  for(let i=0;i<5;i++){
   const x=s*12.3,z=-14+i*6.6,h=i===1||i===3?4.8:3.45;
   box(marble,x,.20,z,2.15,.4,2.15,0x525e82);
   beads.push([x,.4+h/2,z,.79,h,.79,blue,.393]);
   box(marble,x,h+.46,z,1.62,.26,1.62,0x9badcb);
   box(bronze,x,h+.64,z,1.35,.17,1.35,gold);
   if(i<4)box(marble,s*12.3,.46,z+3.3,1.1,.82,4.7,0x7787a7);
  }
  for(const z of [-18.0,18.0]){
    const x=s*8.6;box(marble,x,.5,z,12.0,1.0,1.3,0x677a9a);
    box(bronze,x,1.07,z,12.0,.13,1.4,gold);
  }
 }
 // Cut stone ribs, rear arch and brass inlay reuse the same three instance batches.
 for(const s of [-1,1]){
  for(let i=0;i<5;i++){
   const x=s*12.3,z=-14+i*6.6;
   box(bronze,x,.51,z,1.58,.075,1.58,gold,Math.PI*.25);
   box(marble,x,.72,z,1.52,.23,1.52,0x8999ba,Math.PI*.25);
   box(marble,x,1.01,z,1.25,.25,1.25,0x657da5,Math.PI*.25);
  }
  for(const z of [-14.1,-10.65,-7.2,-3.75,-.3,3.15,6.6,10.05,13.50,16.95]){
   box(bronze,s*3.25,.028,z,.083,.061,2.88,gold);
   box(bronze,s*3.25,.025,z-1.6,.24,.055,.24,0x999fd3,Math.PI*.25);
  }
  box(marble,s*4.15,1.30,-17.2,1.25,2.6,1.44,0x687a9d);
  box(marble,s*4.15,2.6,-17.2,1.64,.35,1.63,0x9ca9c8);
  box(bronze,s*4.15,2.81,-17.2,1.53,.1,1.54,gold);
 }
 for(let i=0;i<17;i++){
  const a=(i+.5)*Math.PI/17;
  const x=4.18*Math.cos(a),y=2.8+4.18*Math.sin(a);
  // Box indices store only yaw; these short masonry wedges trace the arch in a stepped outline.
  box(marble,x,y,-17.2,.92,.82,1.42,i%3===0?0x9cadcf:0x7183a6);
  box(bronze,x,y,-16.43,.41,.42,.13,i===8?0xe0cda0:0xb09557);
 }
 for(let i=0;i<32;i++){
  const a=i/32*6.2831853;
  box(bronze,3.19*Math.sin(a),.024,-8.60+3.19*Math.cos(a),.07,.041,.59,gold,a+Math.PI*.5);
 }
 const altar={x:0,z:-12.5,name:'Sternenaltar'};
 for(let i=0;i<3;i++)box(marble,0,.13+i*.15,altar.z,5.6-i*.91,.3,4.25-i*.66,0x9ba9c9);
 box(marble,0,1.02,altar.z,2.66,1.35,.95,0x7183ae);
 box(bronze,0,1.77,altar.z,2.9,.26,1.25,gold);
 const defs=trial?[]:[{x:7,z:-3,name:'Mond',mark:'☾',color:0x88cff7},{x:0,z:3,name:'Wurzel',mark:'⟁',color:0x8bf0ad},{x:-7,z:-3,name:'Flamme',mark:'♢',color:0xff9d64}];
 const glyphs=[];
 function emblem(name){
  const q=new T.Shape();
  if(name==='Mond'){q.moveTo(.23,.52);q.bezierCurveTo(-.77,.57,-.77,-.57,.23,-.52);q.bezierCurveTo(-.24,-.26,-.24,.26,.23,.52);}
  else if(name==='Flamme'){q.moveTo(0,-.52);q.bezierCurveTo(-.53,-.42,-.49,-.05,-.21,.23);q.quadraticCurveTo(-.25,-.11,-.03,-.12);q.quadraticCurveTo(.12,.19,.05,.54);q.bezierCurveTo(.61,.07,.53,-.45,0,-.52);}
  else{q.moveTo(-.50,-.45);q.lineTo(-.14,-.11);q.lineTo(-.32,.08);q.lineTo(-.31,.24);q.lineTo(-.12,.16);q.lineTo(-.10,.50);q.lineTo(.11,.50);q.lineTo(.11,.13);q.lineTo(.42,.39);q.lineTo(.45,.17);q.lineTo(.14,-.12);q.lineTo(.50,-.45);q.lineTo(.32,-.50);q.lineTo(0,-.31);q.lineTo(-.34,-.51);q.closePath();}
  const g=new T.ExtrudeGeometry(q,{depth:.115,bevelEnabled:true,bevelThickness:.045,bevelSize:.038,bevelSegments:1,curveSegments:8});
  g.translate(0,0,-.0575);return g;
 }
 for(const spot of defs){
  const {x,z,color}=spot;
  box(marble,x,.13,z,2.55,.29,2.55,0x8496ba,Math.PI*.25);
  beads.push([x,.62,z,.78,1.12,.78,0x6e7ea4,.39]);
  box(bronze,x,1.22,z,1.68,.16,1.68,gold,Math.PI*.25);
  for(let i=0;i<8;i++){
   const a=i/8*6.2831853;
   box(bronze,x+1.86*Math.cos(a),.018,z+1.86*Math.sin(a),.18,.034,.18,color);
  }
  const glyph=new T.Mesh(emblem(spot.name),new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.31,metalness:.22,roughness:.42}));
  glyph.position.set(x,1.88,z);group.add(glyph);glyphs.push(glyph);
 }
 function batch(geometry,material,list){
  const mesh=new T.InstancedMesh(geometry,material,list.length),o=new T.Object3D();
  for(const [i,[x,y,z,w,h,d,c,a]] of list.entries()){
   o.position.set(x,y,z);o.rotation.y=a;o.scale.set(w,h,d);o.updateMatrix();
   mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(c));
  }
  mesh.computeBoundingSphere();group.add(mesh);
 }
 batch(new T.BoxGeometry(1,1,1),stone,marble);batch(new T.CylinderGeometry(1,1,1,8),stone,beads);
 batch(new T.BoxGeometry(1,1,1),brass,bronze);
 const starV=[],starC=[];
 for(let i=0;i<420;i++){
  const a=seed(i*3)*6.2831853,b=.09+seed(i*3+1)*1.48,r=48+seed(i*3+2)*32;
  starV.push(Math.cos(a)*Math.cos(b)*r,Math.sin(b)*r+2,Math.sin(a)*Math.cos(b)*r);
  const c=new T.Color(i%7===0?0xffcd87:0xb8daff).multiplyScalar(.4+seed(i+912)*.57);
  starC.push(c.r,c.g,c.b);
 }
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(starV,3));sg.setAttribute('color',new T.Float32BufferAttribute(starC,3));
 group.add(new T.Points(sg,new T.PointsMaterial({vertexColors:true,size:.24,fog:false,sizeAttenuation:true})));
 const halo=new T.Mesh(new T.RingGeometry(1.05,1.42,32),new T.MeshBasicMaterial({color:0xa1cbff,side:T.DoubleSide}));
 halo.position.set(0,3.3,altar.z);group.add(halo);
 const orb=new T.Mesh(new T.IcosahedronGeometry(.78,1),new T.MeshStandardMaterial({color:0xa9d6ff,emissive:0x82bdff,emissiveIntensity:.35,roughness:.42}));
 orb.position.copy(halo.position);group.add(orb);
 if(trial){halo.material.color.setHex(0xf4ad71);orb.material.color.setHex(0xf4bd84);orb.material.emissive.setHex(0xf09969);}
 return {scene,spots:defs,altar, update(t,steps,solved){
  halo.rotation.set(.15*Math.sin(t*.78),t*.28,0);
  orb.rotation.set(t*.23,t*.41,.38);orb.material.emissiveIntensity=solved?1.95:.28;
  for(let i=0;i<glyphs.length;i++){
   const g=glyphs[i],on=steps.includes(i);g.rotation.set(t*.38+i,t*.75,0);
   g.position.y=1.88+.20*Math.sin(t*1.6+i);g.material.emissiveIntensity=on?1.75:.32;
  }
 }};
}
