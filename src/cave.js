export function caveLayout(){
 return {entrance:{x:-42,z:39.4,name:'Erlenstollen'},exit:{x:0,z:13.6,name:'Ausgang'},levers:[
  {x:-6.9,z:4.7,name:'Eichenschieber'},{x:-6.4,z:-8.5,name:'Kupferschieber'}
 ],loot:{x:0,z:-17.3,name:'Wurzelherz'}};
}
export function caveEntrance(T,scene,land,p){
 const g=new T.Group();g.name='Eingang zum Erlenstollen';g.position.set(p.x,land(p.x,p.z),p.z);scene.add(g);
 const rock=new T.MeshStandardMaterial({color:0x687a72,roughness:.92}),dark=new T.MeshBasicMaterial({color:0x142126}),gold=new T.MeshBasicMaterial({color:0xa2e9db});
 const caveMouth=new T.Mesh(new T.PlaneGeometry(2.7,2.44),dark);
 caveMouth.position.set(0,1.56,-.52);g.add(caveMouth);
 const geo=new T.DodecahedronGeometry(1,0),stones=new T.InstancedMesh(geo,rock,15),o=new T.Object3D();
 for(let i=0;i<15;i++){
  const a=i/14*Math.PI;
  o.position.set(1.63*Math.cos(a),.30+2.28*Math.sin(a),-.4+.21*Math.sin(i*9));
  o.scale.set(.64,.66,.82);o.rotation.set(i*.27,i*.62,i*.48);o.updateMatrix();stones.setMatrixAt(i,o.matrix);
  stones.setColorAt(i,new T.Color(i%3===0?0xc1cfb9:0x849b98));
 }
 stones.computeBoundingSphere();g.add(stones);
 const marker=new T.Mesh(new T.OctahedronGeometry(.21,0),gold);marker.position.set(0,2.97,-.31);g.add(marker);
 return g;
}
export function buildCave(T,layout){
 const scene=new T.Scene();scene.background=new T.Color(0x101b22);scene.fog=new T.FogExp2(0x152931,.038);
 const rocks=new T.MeshStandardMaterial({color:0xffffff,roughness:.94});
 const stone=new T.MeshStandardMaterial({color:0xffffff,roughness:.86});
 const board=new T.MeshStandardMaterial({color:0x6a4830,roughness:.98});
 const cyan=0x75fff0,lime=0xd4f59b;
 const light=new T.HemisphereLight(0xb7dbe4,0x353351,1.85);
 const key=new T.DirectionalLight(0x89b3c9,2.35);key.position.set(6,14,9);
 const warm=new T.DirectionalLight(0xb38256,1.02);warm.position.set(-11,5,4);
 scene.add(light,key,warm);
 const piles=[],pavers=[],wood=[];
 const make=(arr,x,y,z,sx,sy,sz,c,rot=0,rx=0,rz=0)=>arr.push([x,y,z,sx,sy,sz,c,rot,rx,rz]);
 const noise=i=>{const f=Math.sin(i*12.9898+7.13)*43758.5453;return f-Math.floor(f);};
 const block=(x,y,z,sx,sy,sz,c,a=0)=>make(pavers,x,y,z,sx,sy,sz,c,a);
 const beam=(x,y,z,sx,sy,sz,a=0)=>make(wood,x,y,z,sx,sy,sz,0xffffff,a);
 block(0,-.55,-2,21.2,.92,34.8,0x354953);
 // Flagstones follow the walkable sides. The sink is deliberately not walkable.
 for(let iz=-9;iz<8;iz++)for(let ix=-5;ix<5;ix++){
  const x=ix*2+1,z=iz*2+.6;if(x>=3&&z<-3&&z>-14)continue;
  const n=noise(ix+iz*17);block(x,-.084,z,1.963,.155,1.95,new T.Color(0x6f8586).multiplyScalar(.64+n*.30),0);
 }
 for(const s of [-1,1])for(let i=0;i<20;i++){
  const z=-19+i*1.83;
  make(piles,s*(11.2-noise(i+s)*.6),.42,z,1.7,1.4+noise(i*3+s)*1.3,1.65,0x61757b,i*.57,.23,.17);
  make(piles,s*(11.6+noise(i+71)*.4),2.75,z,2.0,2.0+noise(i+44)*1.4,1.91,0x3e555e,i*.6,.52,.24);
 }
 for(let j=0;j<12;j++){
  const x=-10.3+j*1.85;make(piles,x,.65,-20.4,1.54,2.1,1.42,0x4c676d,j*.35);
  make(piles,x,3.55,-20.65,1.44,2.2,1.38,0x516a70,j*.72,.34,.7);
 }
 for(const z of [11,5,-1,-7,-13]){
  for(const s of [-1,1]){
   const x=s*8.95;beam(x,1.54,z,.32,3.1,.37);
   beam(x,2.8,z+.38,.25,.79,.27,.12);
   block(x,.18,z,.68,.38,.7,0x7f8882);
  }
  beam(0,3.11,z,18.42,.26,.38);
  beam(0,3.33,z,18.64,.15,.25);
 }
 for(let i=0;i<19;i++){
  const z=-14.1+i*.54;block(2.57,.14,z,.42,.33,.41,i%3===0?0x789592:0x536e76);
 }
 block(0,4.08,-14.55,20.05,.42,.66,0x557078);
 for(let i=0;i<9;i++){
  const x=-3.7+i*.92;block(x,.20,-14.5,.87,.41,1.18,0x748884);
 }
 for(const z of [12,7,2,-3,-9,-15]){
  for(const s of [-1,1]){
   const x=s*8.6;
   make(piles,x,1.10,z,.26,.38,.26,0x84684f,1.1);
  }
 }
 function batch(geom,material,list){
  const m=new T.InstancedMesh(geom,material,list.length),t=new T.Object3D();
  for(const [i,[x,y,z,sx,sy,sz,c,yaw,rx,rz]] of list.entries()){
   t.position.set(x,y,z);t.scale.set(sx,sy,sz);t.rotation.set(rx,yaw,rz);t.updateMatrix();
   m.setMatrixAt(i,t.matrix);m.setColorAt(i,new T.Color(c));
  }
  m.computeBoundingSphere();scene.add(m);
 }
 batch(new T.DodecahedronGeometry(1,0),rocks,piles);
 batch(new T.BoxGeometry(1,1,1),stone,pavers);batch(new T.BoxGeometry(1,1,1),board,wood);
 const waterT={value:0};
 const water=new T.Mesh(new T.PlaneGeometry(7.7,10.25),new T.ShaderMaterial({
  uniforms:{time:waterT},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float time;varying vec2 v;void main(){float a=sin(v.x*34.+sin(v.y*14.-time*.7)*3.+time*1.45);float b=sin(v.y*45.+v.x*9.-time*1.03);float c=pow(max(0.,a*b),4.);vec3 col=mix(vec3(.045,.15,.22),vec3(.20,.49,.52),c*.79);gl_FragColor=vec4(col,1.); #include <colorspace_fragment>\n}'.replace('; #include',';\n#include')
 }));water.rotation.x=-Math.PI*.5;water.position.set(6.83,-.045,-8.65);scene.add(water);
 const rockCrystal=new T.OctahedronGeometry(1,0),lit=new T.MeshStandardMaterial({color:0xffffff,emissive:0x4d95a2,emissiveIntensity:.42,roughness:.34});
 const gems=[];
 for(let i=0;i<16;i++){
  const x=(i%2===0?-10.05:9.78)+(noise(i+35)-.5)*.8,z=-17.5+i*1.98;
  for(let j=0;j<3;j++)make(gems,x+(.42-noise(i+j)*.84),.55+j*.25,z+(noise(i+58+j)-.5)*1.0,.22+j*.14,.69+j*.30,.23+j*.17,j===2?cyan:0x427b96,i*.34,noise(i*2+j)*.54,j*.26);
 }
 for(const z of [12,7,2,-3,-9,-15])for(const x of [-8.6,8.6])make(gems,x,1.52,z,.17,.29,.17,0xfac37e,.85,0,0);
 batch(rockCrystal,lit,gems);
 const bars=new T.InstancedMesh(new T.BoxGeometry(.17,4.0,.19),new T.MeshStandardMaterial({color:0x93724f,metalness:.65,roughness:.49}),43);
 const dummy=new T.Object3D();
 for(let i=0;i<bars.count;i++){dummy.position.set(-9.45+i*.45,2,-14.55);dummy.updateMatrix();bars.setMatrixAt(i,dummy.matrix);}
 bars.computeBoundingSphere();scene.add(bars);
 const toggles=layout.levers.map((p,i)=>{
  const post=new T.Mesh(new T.BoxGeometry(.71,1.4,.78),new T.MeshStandardMaterial({color:i?0x987245:0x71664a,roughness:.82}));
  post.position.set(p.x,.69,p.z);scene.add(post);
  const handle=new T.Mesh(new T.BoxGeometry(.15,.83,.17),new T.MeshStandardMaterial({color:0xbc855d,metalness:.49,roughness:.40}));
  handle.position.set(p.x,1.43,p.z);scene.add(handle);
  const tell=new T.Mesh(rockCrystal,new T.MeshBasicMaterial({color:0x85e2ef}));
  tell.position.set(p.x,1.95,p.z);tell.scale.setScalar(.23);scene.add(tell);return {handle,tell};
 });
 const heart=new T.Mesh(new T.IcosahedronGeometry(.56,1),new T.MeshStandardMaterial({color:lime,emissive:0x9ccd5f,emissiveIntensity:1.75,roughness:.29}));
 heart.position.set(layout.loot.x,1.06,layout.loot.z);scene.add(heart);
 const plinth=new T.Mesh(new T.CylinderGeometry(.76,.92,.6,9),new T.MeshStandardMaterial({color:0x7b9880}));plinth.position.set(layout.loot.x,.29,layout.loot.z);scene.add(plinth);
 const exit=new T.Mesh(new T.RingGeometry(.65,.78,32),new T.MeshBasicMaterial({color:0xffcf96,side:T.DoubleSide}));
 exit.rotation.x=-Math.PI/2;exit.position.set(layout.exit.x,.055,layout.exit.z);scene.add(exit);
 let lift=0;
 return {scene,update(t,dt,opened,collected){
  waterT.value=t;lift+=((opened.size===2?1:0)-lift)*Math.min(1,dt*5.5);
  bars.visible=lift<.988;bars.scale.y=Math.max(.012,1-lift);bars.position.y=4*lift;
  toggles.forEach(({handle,tell},i)=>{const a=opened.has(i)?1.05:-.47;handle.rotation.z+=(a-handle.rotation.z)*Math.min(1,dt*12);tell.material.color.setHex(opened.has(i)?0x9effa6:0x87bfca);});
  heart.visible=!collected;heart.rotation.y=t*.66;heart.position.y=1.04+.19*Math.sin(t*1.65);
 }};
}
