import Phaser from 'phaser';

type V = [number, number, number];
interface Face { points: V[]; color: number[] }
const add=(a:V,b:V)=>a.map((v,i)=>v+b[i]) as V;
const sub=(a:V,b:V)=>a.map((v,i)=>v-b[i]) as V;
const dot=(a:V,b:V)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(v:V):V=>{const length=Math.hypot(...v);return v.map(n=>n/length) as V;};
const WIDTH=320,HEIGHT=256,RESOLUTION=2;
const WOOD=0xa3794d,LIGHT=0xc8a373,DARK=0x6f523a,STONE=0xbbb69c;

/** Fixed isometric projection matching the island. Meshes are baked only once
 * per construction stage; a depth buffer keeps beams behind the roof. */
class Shelter {
  faces:Face[]=[];
  face(points:V[],color:number,normal?:V) {
    const n=normal??unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    if(dot(n,[1,1,5/6])<=.001)return;
    const light=.82+dot(n,[-.28,.45,.95])*.27;
    this.faces.push({points,color:[16,8,0].map(shift=>Math.round(Math.min(255,((color>>shift)&255)*light)))});
  }
  box(x:number,y:number,z:number,w:number,d:number,h:number,color:number) {
    const X=x+w,Y=y+d,Z=z+h;
    this.face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],color,[0,0,1]);
    this.face([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],color,[1,0,0]);
    this.face([[X,Y,z],[x,Y,z],[x,Y,Z],[X,Y,Z]],color,[0,1,0]);
  }
  beam(a:V,b:V,width:number,color:number) {
    const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[2])>.9?[0,1,0]:[0,0,1])).map(v=>v*width/2) as V,v=cross(axis,u);
    const ring=(p:V)=>[add(add(p,u),v),add(sub(p,u),v),sub(sub(p,u),v),sub(add(p,u),v)];
    const A=ring(a),B=ring(b),center=add(a,sub(b,a).map(v=>v/2) as V);
    const face=(points:V[])=>{
      let n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
      const q=points[0].map((_,i)=>points.reduce((s,p)=>s+p[i],0)/points.length) as V;
      if(dot(n,sub(q,center))<0)n=n.map(v=>-v) as V;
      this.face(points,color,n);
    };
    for(let i=0;i<4;i++){const j=(i+1)%4;face([A[i],A[j],B[j],B[i]]);}face(A);face(B);
  }
  bake(context:CanvasRenderingContext2D) {
    const width=WIDTH*RESOLUTION,height=HEIGHT*RESOLUTION,data=context.createImageData(width,height),depth=new Float32Array(width*height).fill(-Infinity);
    type P={x:number;y:number;z:number};
    const edge=(a:P,b:P,x:number,y:number)=>(b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);
    for(const face of this.faces) {
      const points=face.points.map(p=>({x:(WIDTH/2-20+(p[0]-p[1])*40)*RESOLUTION,y:(192-70+(p[0]+p[1])*20-p[2]*48)*RESOLUTION,z:dot(p,[1,1,5/6])}));
      for(let k=1;k<points.length-1;k++) {
        const a=points[0],b=points[k],c=points[k+1],area=edge(a,b,c.x,c.y);if(Math.abs(area)<.00001)continue;
        const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(width-1,Math.ceil(Math.max(a.x,b.x,c.x))),y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(height-1,Math.ceil(Math.max(a.y,b.y,c.y)));
        for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
          const A=edge(b,c,x+.5,y+.5)/area,B=edge(c,a,x+.5,y+.5)/area,C=1-A-B;if(A<-.00001||B<-.00001||C<-.00001)continue;
          const z=A*a.z+B*b.z+C*c.z,index=y*width+x;if(z<depth[index]-.000001)continue;
          depth[index]=z;const i=index*4;
          data.data[i]=face.color[0];data.data[i+1]=face.color[1];data.data[i+2]=face.color[2];data.data[i+3]=255;
        }
      }
    }
    context.putImageData(data,0,0);
  }
}

function hay(s:Shelter,x:number,y:number,z:number,w=.6,d=.5) {
  s.box(x,y,z,w,d,.3,0xc7a252);s.box(x+.025,y+.025,z+.3,w-.05,d-.05,.04,0xe1c16d);
  for(const u of [.22,.73])s.box(x+w*u,y-.008,z+.005,.022,d+.016,.31,0xa88743);
}

function shelter(stage:number) {
  const s=new Shelter();
  s.box(0,0,.03,3,2,.13,STONE);
  for(let i=0;i<10;i++)s.box(.04+i*.292,.04,.17,.276,1.91,.03,i%2?0xb29565:0xc1a474);
  if(stage<2)return s;
  const growth=stage===2?.55:1;
  s.box(.03,.03,.2,2.94,.11,1.46*growth,WOOD);s.box(.02,.03,.2,.1,1.88,.75*growth,WOOD);
  for(let x=0;x<10;x++)s.box(x*.29+.05,.145,.22,.02,.025,1.35*growth,DARK);
  for(const x of [.02,1.45,2.88])for(const y of [.04,1.87]) {
    s.box(x,y,.2,.13,.13,(y<1?1.67:1.24)*growth,DARK);s.box(x-.02,y-.02,.17,.17,.17,.17,STONE);
  }
  if(stage<3)return s;
  s.box(.01,1.86,1.43,3,.16,.13,LIGHT);s.box(.01,.02,1.83,3,.14,.13,LIGHT);
  s.box(1.46,.17,.2,.08,1.6,.62,WOOD);
  for(const x of [.2,1.7]) {
    for(const z of [.37,.65])s.beam([x,1.97,z],[x+1.06,1.97,z],.075,LIGHT);
    s.beam([x,1.97,.28],[x+1.06,1.97,.72],.055,WOOD);
  }
  if(stage<4)return s;
  for(const x of [.08,1.51,2.94]) {
    s.beam([x,.07,1.86],[x,2.01,1.48],.12,LIGHT);s.beam([x,1.91,1.05],[x,1.5,1.5],.09,WOOD);
  }
  hay(s,.3,.3,.2,.6,.54);hay(s,.36,.33,.54,.48,.46);hay(s,1.8,.35,.2,.64,.62);
  s.box(1.8,1.25,.2,.73,.28,.22,WOOD);s.box(1.85,1.28,.42,.63,.22,.035,0xd7bd65);
  if(stage<5)return s;
  const roofZ=(y:number)=>2.01-(y+.12)*.193;
  const roofPoint=(x:number,y:number,lift=0):V=>[x,y,roofZ(y)+lift];
  const rows=stage===5?4:8,dy=2.28/8,dx=3.28/16;
  const endY=-.12+rows*dy+.035;
  s.face([roofPoint(-.14,-.12),roofPoint(3.14,-.12),roofPoint(3.14,endY),roofPoint(-.14,endY)],0x795b37);
  // Staggered, overlapping wooden shingles with individual ends and grain.
  for(let row=0;row<rows;row++)for(let column=-1;column<16;column++) {
    const x=Math.max(-.14,-.14+(column+(row%2)*.5)*dx),X=Math.min(3.14,-.14+(column+1+(row%2)*.5)*dx-.008);
    if(X<=x)continue;
    const y=-.12+row*dy,Y=y+dy+.035,lift=.04;
    const color=[0xb68b53,0xa87a46,0xc0985c,0xaf834b][(column+row*3+12)%4];
    s.face([roofPoint(x,y,lift),roofPoint(X,y,lift),roofPoint(X,Y,lift),roofPoint(x,Y,lift)],color);
    s.face([roofPoint(x,Y,lift),roofPoint(X,Y,lift),roofPoint(X,Y,.005),roofPoint(x,Y,.005)],0x82613b,[0,1,0]);
    if((column+row)%3===0) {
      const u=x+(X-x)*.35;
      s.face([roofPoint(u,y+.04,lift+.001),roofPoint(u+.009,y+.04,lift+.001),roofPoint(u+.009,Y-.03,lift+.001),roofPoint(u,Y-.03,lift+.001)],0x937043);
    }
  }
  if(stage===6) {
    s.beam([-.14,2.19,1.55],[3.14,2.19,1.55],.09,DARK);
    for(const x of [-.14,3.14])s.beam([x,-.12,2],[x,2.19,1.55],.08,LIGHT);
  }
  return s;
}

const images=new WeakMap<Phaser.GameObjects.Graphics,Phaser.GameObjects.Image>();

/** Adds the chosen open shelter to its existing parcel/corral graphics. */
export function drawStableShelter(g:Phaser.GameObjects.Graphics,progress:number) {
  let image=images.get(g);
  if(progress<=0){image?.setVisible(false);return;}
  const stage=Math.max(1,Math.min(6,Math.ceil(progress*6))),key=`stable-shelter-wood-${stage}`;
  if(!g.scene.textures.exists(key)) {
    const texture=g.scene.textures.createCanvas(key,WIDTH*RESOLUTION,HEIGHT*RESOLUTION)!;
    shelter(stage).bake(texture.context);texture.refresh();
  }
  if(!image) {
    image=g.scene.add.image(g.x,g.y,key).setOrigin(.5,.75);images.set(g,image);
    g.once(Phaser.GameObjects.Events.DESTROY,()=>image!.destroy());
  }
  image.setTexture(key).setPosition(g.x,g.y).setScale(g.scaleX/RESOLUTION,g.scaleY/RESOLUTION).setDepth(g.depth+.1).setVisible(g.visible);
}
