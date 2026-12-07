import Phaser from 'phaser';
import { BuildingMesh, cross, sub, unit, type V } from './isometric-building-art';

const WIDTH=320,HEIGHT=288,RESOLUTION=2,STEPS=24;
const WOOD='#a3794d',LIGHT='#c8a373',DARK='#6f523a';
const part=(p:number,a:number,b:number)=>Math.max(0,Math.min(1,(p-a)/(b-a)));
function tintHex(color:string,factor:number) {
  const c=parseInt(color.slice(1),16);
  return '#'+[16,8,0].map(shift=>Math.min(255,Math.round(((c>>shift)&255)*factor)).toString(16).padStart(2,'0')).join('');
}
function crate(s:BuildingMesh,x:number,y:number,z:number,w=.45,d=.45,h=.45){
  s.box(x,y,z,w,d,h,'#ae8858');
  for(const a of [0,.78]){
    s.box(x+w*a,y+d+.006,z,.075,.035,h,LIGHT);s.box(x+w+.006,y+d*a,z,.035,.075,h,WOOD);
    s.box(x,y+d+.008,z+h*a,w,.035,.075,LIGHT);s.box(x+w+.008,y,z+h*a,.035,d,.075,WOOD);
  }
  s.beam([x+.04,y+d+.05,z+.05],[x+w-.04,y+d+.05,z+h-.04],.035,DARK);
  s.beam([x+w+.05,y+.04,z+.05],[x+w+.05,y+d-.04,z+h-.04],.035,DARK);
  s.box(x+w*.48,y,z+h+.004,.025,d,.012,DARK);
}
function barrel(s:BuildingMesh,x:number,y:number,z:number,r=.22,h=.52){
  const ring=(radius:number,Z:number)=>Array.from({length:10},(_,i):V=>[x+Math.cos(i*Math.PI/5)*radius,y+Math.sin(i*Math.PI/5)*radius,Z]);
  const rings=[ring(r*.84,z),ring(r,z+h*.22),ring(r,z+h*.78),ring(r*.84,z+h)];
  for(let row=0;row<3;row++)for(let i=0;i<10;i++){
    const j=(i+1)%10,angle=(i+.5)*Math.PI/5;s.face([rings[row][i],rings[row][j],rings[row+1][j],rings[row+1][i]],i%2?'#a17a4d':'#b38b57',[Math.cos(angle),Math.sin(angle),0]);
  }
  s.face(rings[3],'#c4a06a',[0,0,1]);
  for(const Z of [z+h*.2,z+h*.76]){
    const A=ring(r+.009,Z),B=ring(r+.009,Z+.045);
    for(let i=0;i<10;i++){const j=(i+1)%10,angle=(i+.5)*Math.PI/5;s.face([A[i],A[j],B[j],B[i]],'#64695a',[Math.cos(angle),Math.sin(angle),0])}
  }
  s.box(x-r*.55,y-.008,z+h+.002,r*1.1,.017,.007,'#937749');
}
function windowY(s:BuildingMesh,x:number,y:number,z:number,w=.44,h=.42){
  s.box(x-.04,y,z-.04,w+.08,.08,h+.08,LIGHT);s.box(x,y+.085,z,w,.012,h,'#557776');
  s.box(x+.035,y+.1,z+.035,w-.07,.01,h-.07,'#93b7ad');s.box(x+w/2-.022,y+.12,z,.044,.03,h,DARK);s.box(x,y+.12,z+h/2-.022,w,.03,.044,DARK);
  s.box(x-.05,y-.015,z-.08,w+.1,.22,.07,WOOD);
}
function windowX(s:BuildingMesh,x:number,y:number,z:number,w=.4,h=.4){
  s.box(x,y-.04,z-.04,.08,w+.08,h+.08,LIGHT);s.box(x+.085,y,z,.012,w,h,'#557776');
  s.box(x+.1,y+.035,z+.035,.01,w-.07,h-.07,'#93b7ad');s.box(x+.12,y+w/2-.022,z,.03,.044,h,DARK);s.box(x+.12,y,z+h/2-.022,.03,w,.044,DARK);
}
function doors(s:BuildingMesh,x:number,y:number,z:number,w=1.18,h=1.32){
  s.box(x-.07,y-.02,z-.01,w+.14,.12,h+.1,DARK);s.box(x,y+.105,z,w,.018,h,'#514b36');
  for(let i=0;i<10;i++)s.box(x+.02+i*(w-.04)/10,y+.13,z+.02,(w-.065)/10,.035,h-.04,i%2?WOOD:'#b28c5d');
  for(const u of [0,.5]){
    s.beam([x+w*(u+.04),y+.19,z+.08],[x+w*(u+.46),y+.19,z+h-.08],.055,LIGHT);
    s.beam([x+w*(u+.46),y+.19,z+.08],[x+w*(u+.04),y+.19,z+h-.08],.055,LIGHT);
  }
  s.box(x+w/2-.025,y+.2,z,.05,.03,h,DARK);s.box(x+w/2-.1,y+.23,z+h*.5,.045,.02,.07,'#d7bd69');
}
function roofTiles(s:BuildingMesh,points:V[],color:string,coverage:number,rows=10,columns=15){
  if(coverage<=0)return;
  const [a,b,c,d]=points,at=(u:number,v:number,lift=0):V=>a.map((_,i)=>a[i]*(1-u)*(1-v)+b[i]*u*(1-v)+c[i]*u*v+d[i]*(1-u)*v+(i===2?lift:0)) as V;
  let n=unit(cross(sub(b,a),sub(d,a)));if(n[2]<0)n=n.map(v=>-v) as V;
  const count=Math.ceil(coverage*rows*columns);
  for(let index=0;index<count;index++){
    const row=Math.floor(index/columns),column=index%columns,u=column/columns,v=row/rows,U=(column+1)/columns-.004,V=(row+1)/rows+.006;
    const palette=[color,tintHex(color,.91),tintHex(color,1.08)];
    s.face([at(u,v,-.006),at((column+1)/columns,v,-.006),at((column+1)/columns,(row+1)/rows,-.006),at(u,(row+1)/rows,-.006)],tintHex(color,.66),n);
    s.face([at(u,v,.035),at(U,v,.035),at(U,V,.035),at(u,V,.035)],palette[(column+row*3)%3],n);
    s.face([at(u,V,.035),at(U,V,.035),at(U,V,0),at(u,V,0)],tintHex(color,.68),[0,1,0]);
    if((column+row)%3===0){const u0=u+(U-u)*.3;s.face([at(u0,v+.01,.037),at(u0+.003,v+.01,.037),at(u0+.003,V-.015,.037),at(u0,V-.015,.037)],tintHex(color,.75),n)}
  }
}
function buildMesh(p:number){
  const s=new BuildingMesh();
  s.box(.04,.04,.025,2.92,2.92,.1,'#bbb69c');
  for(let i=0;i<10;i++)s.box(.1+i*.28,.1,.15,.265,2.8,.025,i%2?'#b29565':'#c1a474');
  const wall=part(p,.13,.47),frame=part(p,.43,.66),roof=part(p,.66,.94),detail=part(p,.92,1),H=1.63*wall;
  if(wall>0){
    s.box(.05,.05,.18,2.9,.13,H,'#c6c2a8');s.box(.05,.05,.18,.13,2.9,H,'#c6c2a8');s.box(2.82,.05,.18,.13,2.9,H,'#c6c2a8');
    s.box(.05,2.82,.18,.7,.13,H,'#c6c2a8');s.box(2.2,2.82,.18,.75,.13,H,'#c6c2a8');
    if(H>1.36)s.box(.75,2.82,1.54,1.45,.13,H-1.36,'#c6c2a8');
    for(let row=0;row<8;row++){
      const z=.2+row*.2;if(z>.18+H)break;const h=Math.min(.18,.18+H-z);if(h<=0)continue;
      for(let col=-1;col<6;col++){
        const x=Math.max(.04,.04+(col+(row%2)*.5)*.49),X=Math.min(2.96,.04+(col+1+(row%2)*.5)*.49-.02);if(X<=x)continue;
        const color=['#c8c2a7','#b8b59d','#d5ccb0'][(col+row+8)%3];
        if(z>=1.54)s.box(x,2.96,z,X-x,.045,h,color);
        else for(const [a,b] of [[x,Math.min(X,.75)],[Math.max(x,2.2),X]])if(b>a)s.box(a,2.96,z,b-a,.045,h,color);
        s.box(2.96,x,z,.045,X-x,h,['#c4bea3','#b4b298','#d1c8ab'][(col+row+8)%3]);
      }
    }
  }
  const ridge=.68,X=2.32,mid=1.5,Z=2.43,eave=1.86;
  if(frame>0){
    s.box(0,2.91,1.82,3*frame,.12,.12,DARK);s.box(2.91,0,1.82,.12,3*frame,.12,DARK);
    s.beam([ridge,mid,Z],[ridge+(X-ridge)*frame,mid,Z],.1,LIGHT);
    for(const [x,y] of [[-.12,-.12],[3.12,-.12],[3.12,3.12],[-.12,3.12]]){
      const r=x<1?ridge:X;s.beam([x,y,eave],[x+(r-x)*frame,y+(mid-y)*frame,eave+(Z-eave)*frame],.09,WOOD);
    }
    for(const x of [.7,1.5,2.3])if(x<.7+frame*2)s.beam([x,-.08,eave],[x,3.08,eave],.07,DARK);
  }
  roofTiles(s,[[-.14,-.14,eave],[3.14,-.14,eave],[X,mid,Z],[ridge,mid,Z]],'#a58151',roof,9,16);
  roofTiles(s,[[ridge,mid,Z],[X,mid,Z],[3.14,3.14,eave],[-.14,3.14,eave]],'#b08b58',roof,9,16);
  // Triangular hips close progressively with the roof's growing coverage.
  if(roof>0){
    const endY=-.14+3.28*roof;
    s.face([[3.14,-.14,eave],[3.14,endY,eave],[X,mid,Z]],'#96764e');
    s.beam([ridge,mid,Z+.035],[ridge+(X-ridge)*roof,mid,Z+.035],.1,DARK);
    if(roof>.96)s.beam([-.14,3.14,eave-.02],[3.14,3.14,eave-.02],.085,LIGHT);
  }
  if(detail>0){
    doors(s,.82,3.025,.18,1.35,1.38*detail);
    if(detail>.4){windowY(s,.23,3.02,1.15,.35,.36);windowY(s,2.42,3.02,1.15,.35,.36);windowX(s,3.02,.52,.92,.4,.55);windowX(s,3.02,1.86,.92,.4,.55)}
    if(detail>.8){s.box(.73,3.01,1.57,1.54,.22,.14,LIGHT);barrel(s,2.63,2.65,.18);crate(s,.25,2.42,.18,.43,.42,.43)}
  }
  return s;
}

const meshes=new Map<number,BuildingMesh>();
const stageFor=(p:number)=>Math.max(1,Math.min(STEPS,Math.ceil(p*STEPS)));
function mesh(stage:number) {
  if(!meshes.has(stage))meshes.set(stage,buildMesh(stage/STEPS));
  return meshes.get(stage)!;
}
export function warehouseArtHeight(progress:number) {
  if(progress<=0)return 64;
  return Math.max(64,...mesh(stageFor(progress)).faces.flatMap(face=>face.points.map(([x,y,z])=>60-(x+y)*20+z*48)));
}
const images=new WeakMap<Phaser.GameObjects.Graphics,Phaser.GameObjects.Image>();

/** Modelled on the full 3x3 footprint; parcel graphics use 3x scaling. */
export function drawWarehouse(g:Phaser.GameObjects.Graphics,progress:number) {
  let image=images.get(g);
  if(progress<=0){image?.setVisible(false);return;}
  const stage=stageFor(progress),key=`warehouse-stone-b-${stage}`;
  if(!g.scene.textures.exists(key)) {
    const texture=g.scene.textures.createCanvas(key,WIDTH*RESOLUTION,HEIGHT*RESOLUTION)!;
    mesh(stage).bake(texture.context,{width:WIDTH,height:HEIGHT,resolution:RESOLUTION,originX:WIDTH/2,originY:HEIGHT*.75-60});texture.refresh();
  }
  if(!image) {
    image=g.scene.add.image(g.x,g.y,key).setOrigin(.5,.75);images.set(g,image);
    g.once(Phaser.GameObjects.Events.DESTROY,()=>image!.destroy());
  }
  image.setTexture(key).setPosition(g.x,g.y).setScale(g.scaleX/(3*RESOLUTION),g.scaleY/(3*RESOLUTION)).setDepth(g.depth+.1).setVisible(g.visible);
}
