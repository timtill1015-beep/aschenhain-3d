export function floodGlyphs(site){
 return [[-3.8,.4,'Welle'],[3.8,.45,'Schilf'],[0,-4.45,'Stein']].map(([dx,dz,name])=>({x:site.x+dx,z:site.z+dz,dx,dz,name}));
}
export function relicSites(){
 return [
  {x:-40,z:31,name:'Erlenmühle',color:0x9ee0ed,relic:'Mühlensiegel',lore:'Die Müller versteckten Saatgut im Radkasten, als der Nebel ins Tal kam.'},
  {x:48,z:18,name:'Köhlerlager',color:0xffbb75,relic:'Glutkiesel',lore:'Das Lager hielt das letzte Feuer am Leben. Sein Rauch wies den Kindern den Heimweg.'},
  {x:27,z:-53,name:'Rabenwarte',color:0xcfb4f4,relic:'Wächterschuppe',lore:'Von hier sah die letzte Wache das Sternenlicht hinter der Mondpforte.'},
  {x:-39,z:-18,name:'Versunkener Schrein',color:0x69edc3,relic:'Gezeitenstein',puzzle:'flood',lore:'Die Fischer hüteten hier die erste Flamme, als der Erlenbach über die Ufer trat.'}
 ];
}
export function buildRelics(T,scene,land,sites){
 const stone=new T.MeshStandardMaterial({color:0xffffff,roughness:.88});
 const dark=0x5c655c,gray=0x818b80,tan=0x7d6850,wood=0x504136,cinder=0x4c4946;
 function batch(group,geometry,list){
  if(!list.length){geometry.dispose();return;}
  const mesh=new T.InstancedMesh(geometry,stone,list.length),o=new T.Object3D();
  for(const [i,[x,y,z,sx,sy,sz,c,rot,rx,rz]] of list.entries()){
   o.position.set(x,y,z);o.rotation.set(rx,rot,rz);o.scale.set(sx,sy,sz);o.updateMatrix();
   mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(c));
  }
  mesh.computeBoundingSphere();group.add(mesh);
 }
 const entries=sites.map((site,index)=>{
  const {x,z,color}=site,y0=land(x,z),g=new T.Group();g.name=site.name;g.position.set(x,y0,z);scene.add(g);
  const blocks=[],drums=[],props=[],solids=[];
  const h=(dx,dz)=>land(x+dx,z+dz)-y0;
  const item=(list,dx,y,dz,sx,sy,sz,c,rot=0,rx=0,rz=0)=>list.push([dx,y,dz,sx,sy,sz,c,rot,rx,rz]);
  const box=(dx,y,dz,w,H,d,c,a=0,rz=0)=>item(blocks,dx,y,dz,w,H,d,c,a,0,rz);
  const drum=(dx,y,dz,r,H,c,rx=0,rz=0)=>item(drums,dx,y,dz,r,H,r,c,0,rx,rz);
  const rock=(dx,dz,r,c)=>{item(props,dx,h(dx,dz)+.18,dz,r,.45*r,r,c,dx+dz);};
  const wall=(ax,az,bx,bz,count,rows)=>{
   const dx=(bx-ax)/count,dz=(bz-az)/count,a=-Math.atan2(dz,dx),w=Math.hypot(dx,dz);
   for(let j=0;j<count;j++){
    const u=ax+(j+.5)*dx,v=az+(j+.5)*dz,hh=h(u,v);
    solids.push({x:x+u,z:z+v,radius:w*.55});
    for(let i=0;i<rows(j);i++)box(u,hh+.14+i*.28,v,w*.97,.28,.62,[dark,gray,0x687368][(j+2*i)%3],a);
   }
  };
  if(index===0){
   wall(-5.4,-2.7,.1,-2.7,8,j=>5+(7-j)%4);
   wall(-5.4,-2.7,-5.4,2.1,7,j=>j<4?5:3);
   wall(-5.4,2.1,-3.0,2.1,4,j=>j===0?4:2);
   const cx=-5.85,cz=-.38,cy=h(cx,cz)+1.85,R=1.48;
   for(let j=0;j<20;j++){
    const a=2*Math.PI*j/20;
    box(cx,cy+R*Math.cos(a),cz+R*Math.sin(a),.28,.25,.55,j%4===0?tan:wood,0);
   }
   for(let j=0;j<8;j++){
    const a=Math.PI*j/4;
    item(blocks,cx,cy,cz,.17,2.78,.12,tan,0,a);
   }
   drum(cx,cy,cz,.26,1.35,dark,0,Math.PI/2);
   solids.push({x:x+cx,z:z+cz,radius:.9});
   drum(-2.2,h(-2.2,0)+.20,0,.78,.35,dark);
   for(let i=0;i<5;i++)rock(-3+i*.42,-.8+i%2*.5,.37,tan);
  }else if(index===1){
   const cx=-3.2,cz=-2.7,yy=h(cx,cz);
   for(let k=0;k<5;k++)drum(cx,yy+.23+k*.37,cz,2.13-k*.33,.43,[cinder,dark,0x5f564b][k%3]);
   drum(cx-.68,yy+1.93,cz+.1,.32,.7,cinder);
   box(cx-.68,yy+2.36,cz+.1,.85,.18,.84,gray);
   box(cx,yy+.4,cz+1.94,.83,.66,.29,0x232627);
   solids.push({x:x+cx,z:z+cz,radius:2.08});
   for(let j=0;j<16;j++){
    const dx=2.25+(j%5)*.24,dz=-2.3;drum(dx,h(dx,dz)+.15+Math.floor(j/5)*.22,dz,.125,1.5,j%3===0?tan:wood,Math.PI*.5);
   }
   for(let j=0;j<4;j++)for(const dz of [1.65,3.8]){
    const dx=2.7+j*.55;box(dx,h(dx,dz)+1.21,dz,.10,2.45,.10,tan);
    if(dz===1.65)item(blocks,dx,h(dx,2.72)+2.35,2.72,.46,.12,2.5,j%2?wood:tan,0,.16);
   }
  }else if(!site.puzzle){
   wall(-4.4,-3.8,4.4,-3.8,12,j=>4+j%4);
   wall(-4.4,-3.8,-4.4,1.7,8,j=>8-j%4);
   wall(4.4,-3.8,4.4,1.15,7,j=>7-j%3);
   for(const s of [-1,1]){
    const X=s*2.7,Z=-2.5,Y=h(X,Z);
    for(let j=0;j<9;j++)box(X,Y+.21+j*.38,Z,.93,.40,.96,j%2?dark:gray,.027*j*s);
    box(X,Y+3.64,Z,1.22,.24,1.16,gray);
    solids.push({x:x+X,z:z+Z,radius:.66});
   }
   box(0,h(0,-2.5)+3.64,-2.5,6.12,.52,1.04,dark);
   for(let i=0;i<3;i++)box(0,h(0,-1.7+i*.47)+.10+i*.05,-1.7+i*.47,2.7,.23+i*.11,.48,gray);
   for(let j=0;j<7;j++)rock(-3+j*.97,2.9+(j%3)*.52,.40,dark);
  }
  else{
   for(let j=0;j<21;j++){
    const a=Math.PI*j/10.5,dx=5.75*Math.sin(a),dz=5.55*Math.cos(a);
    if(Math.abs(Math.atan2(dx,dz))<.57)continue;
    const H=.28+.31*(j%4),Y=h(dx,dz);
    box(dx,Y+H*.5,dz,1.53,H,.73,[0x485d56,0x596c63,0x62796a][j%3],a,.035*Math.sin(j));
    box(dx,Y+H+.03,dz,1.48,.10,.80,0x546238,a);
    solids.push({x:x+dx,z:z+dz,radius:.57});
   }
   for(const [i,p] of floodGlyphs(site).entries()){
    const Y=h(p.dx,p.dz),hue=[0x408eaf,0x4c9d71,0xab9a84][i];
    box(p.dx,Y+.24,p.dz,1.01,.50,.96,dark);
    drum(p.dx,Y+.71,p.dz,.36,.78,hue);
    drum(p.dx,Y+1.11,p.dz,.30,.15,gray);
    solids.push({x:p.x,z:p.z,radius:.57});
   }
   const az=-3.0,ax=3.0,base=h(ax,az);
   for(const side of [-1,1]) for(let j=0;j<4;j++)box(ax+side*1.05,base+.24+j*.43,az,.51,.45,.65,j%2?dark:gray);
   for(let j=0;j<9;j++){const a=j*Math.PI/8;box(ax+Math.cos(a)*1.10,base+1.71+Math.sin(a)*1.10,az,.50,.34,.68,0x637670,0,a);}
   for(let j=0;j<13;j++){const dx=1.5*Math.sin(j*2.7),dz=.85+j*.34;box(dx,h(dx,dz)+.035,dz,.75,.115,.48,j%2?0x637a6d:gray,j*.63);}
   for(let j=0;j<12;j++){const side=j%2?1:-1,dx=side*(2.5+.55*Math.sin(j*3)),dz=1+j*.29;rock(dx,dz,.26+(j%3)*.10,0x406352);}
  }
  drum(0,.29,0,.86,.61,gray);drum(0,.69,0,.63,.24,0xa29170);
  solids.push({x,z,radius:.64});
  batch(g,new T.BoxGeometry(1,1,1),blocks);
  batch(g,new T.CylinderGeometry(1,1,1,8),drums);
  batch(g,new T.DodecahedronGeometry(1,0),props);
  const glow=new T.Mesh(new T.OctahedronGeometry(.42,0),new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.55,roughness:.36}));
  glow.position.y=1.35;g.add(glow);
  const light=new T.Mesh(new T.RingGeometry(.69,.75,24),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  light.position.y=.79;light.rotation.x=-Math.PI*.5;g.add(light);
  const glyphs=site.puzzle?floodGlyphs(site).map((p,i)=>{
   const material=new T.MeshBasicMaterial({color:[0x72dafa,0x95e7a5,0xf5c797][i]});
   const signal=new T.Mesh(new T.OctahedronGeometry(.22,0),material);
   signal.position.set(p.dx,h(p.dx,p.dz)+1.42,p.dz);g.add(signal);return signal;
  }):[];
  g.visible=false;return {g,glow,light,solids,glyphs};
 });
 return {solids:entries.flatMap(e=>e.solids),update(t,px,pz,found,progress=[]){
  for(const [i,e] of entries.entries()){
   const p=sites[i];e.g.visible=(px-p.x)**2+(pz-p.z)**2<45**2;
   if(!e.g.visible)continue;
   const alive=!found.has(i),unlocked=e.glyphs.length===0||progress.length===3;
   e.glow.visible=e.light.visible=alive&&unlocked;
   for(const [j,glyph] of e.glyphs.entries()){
    const lit=progress.includes(j)||!alive;
    glyph.scale.setScalar(lit?1.34+.16*Math.sin(t*5+j):.67);
    glyph.rotation.y=t*(lit?1.2:.26)+j;
   }
   if(alive){e.glow.rotation.set(t*.48,t*1.04,0);e.glow.position.y=1.39+.22*Math.sin(t*2.4+i);}
  }
 }};
}
