import {BuildingMesh as Mesh,type V} from './isometric-building-art';

export type DesignKind='smithy'|'foundry'|'toolshop';
export type DesignVariant='A'|'B'|'C';
export const FACTORY_DESIGNS:Record<DesignKind,{name:string;code:string;variants:Record<DesignVariant,{name:string;description:string}>}>={
  smithy:{name:'Kovárna',code:'K',variants:{
    A:{name:'Otevřená kovárna',description:'Dřevěný přístřešek, tašková střecha a otevřená výheň. Kovadlina je přímo na dvoře.'},
    B:{name:'Kamenná kovárna',description:'Nízký kamenný dům s širokým pracovním vchodem, červenou střechou a mohutným komínem.'},
    C:{name:'Kovárna s dílnou',description:'Hrázděný domek s dřevěnou střechou a postranní výhní. Pod přístřeškem visí hotová výzbroj.'},
  }},
  foundry:{name:'Slévárna',code:'S',variants:{
    A:{name:'Vysoká pec',description:'Otevřený hutní dvůr s vysokou osmibokou pecí, násypkou uhlí a žhavým licím žlabem.'},
    B:{name:'Dvojitá tavírna',description:'Dvě zděné pece s různě vysokými komíny, dřevěným jeřábem a zavěšeným licím kotlem.'},
    C:{name:'Hutní hala',description:'Široká cihlová hala s tmavou střechou, dvěma komíny a otevřeným prostorem pro odlévání.'},
  }},
  toolshop:{name:'Nářaďovna',code:'N',variants:{
    A:{name:'Tesařská dílna',description:'Útulná srubová dílna s dřevěným šindelem, zásobou řeziva a pracovním stolem před oknem.'},
    B:{name:'Hrázděná nářaďovna',description:'Světlé hrázdění, zelenomodrá dřevěná střecha, velká okna a vývěsní štít s nářadím.'},
    C:{name:'Otevřená řemeslná dílna',description:'Vzdušný přístřešek se třemi pracovišti: výroba nástrojů, navíjení lana a opracování dřeva.'},
  }},
};
const WOOD=0xa77b4b,LIGHT=0xd4b283,DARK=0x66503a,STONE=0xb9b49c,IRON=0x53656b;

function ground(m:Mesh){
  for(let x=0;x<3;x++)for(let y=0;y<3;y++)m.box(x,y,-.12,.99,.99,.12,(x+y)%2?0x9ebd71:0xa8c47b);
  m.box(.07,.07,.015,2.86,2.86,.12,STONE);
  for(let i=0;i<5;i++)m.box(.14+i*.55,2.73,.14,.5,.18,.025,i%2?0xc7bba0:0xa89b80);
}
function masonry(m:Mesh,x:number,y:number,z:number,w:number,d:number,h:number,color=STONE){
  m.box(x,y,z,w,d,h,color);
  const rows=Math.ceil(h/.23),columns=Math.ceil(w/.36);
  for(let row=0;row<rows;row++)for(let column=-1;column<columns;column++){
    const a=Math.max(0,(column+(row%2)*.5)*w/columns),b=Math.min(w,(column+1+(row%2)*.5)*w/columns-.018);
    if(b>a)m.box(x+a,y+d+.006,z+row*h/rows+.012,b-a,.018,h/rows-.025,[color,0xb0a993,0xcac0a6][(row+column+3)%3]);
  }
  if(d>.3){const cols=Math.ceil(d/.35);for(let row=0;row<rows;row++)for(let i=0;i<cols;i++)m.box(x+w+.006,y+i*d/cols+.008,z+row*h/rows+.012,.018,d/cols-.018,h/rows-.025,(row+i)%3?color:0xcac0a6);}
}
function planks(m:Mesh,x:number,y:number,z:number,w:number,d:number,h:number,color=WOOD){
  m.box(x,y,z,w,d,h,DARK);
  const n=Math.ceil(w/.2);for(let i=0;i<n;i++)m.box(x+i*w/n+.012,y+d+.008,z+.01,w/n-.018,.025,h-.02,i%3?color:LIGHT);
  const sides=Math.ceil(d/.2);for(let i=0;i<sides;i++)m.box(x+w+.008,y+i*d/sides+.01,z+.01,.025,d/sides-.016,h-.02,i%3?color:0xb38a5b);
}
function post(m:Mesh,x:number,y:number,z:number,h:number,w=.12){m.box(x-.015,y-.015,z-.02,w+.03,w+.03,.15,STONE);m.box(x,y,z,w,w,h,DARK);}
function panel(m:Mesh,points:V[],color:number){m.face(points,color,[0,1,0]);}
function tileSurface(m:Mesh,a:V,b:V,c:V,d:V,color:number,rows=9,cols=12){
  const point=(u:number,v:number,lift=0):V=>a.map((_,i)=>a[i]*(1-u)*(1-v)+b[i]*u*(1-v)+c[i]*u*v+d[i]*(1-u)*v+(i===2?lift:0)) as V;
  m.face([a,b,c,d],color,[0,0,1]);
  for(let r=0;r<rows;r++)for(let col=0;col<cols;col++){
    const u=col/cols,v=r/rows,U=(col+1)/cols-.004,V=(r+1)/rows-.008;
    m.face([point(u,v,.025),point(U,v,.025),point(U,V,.025),point(u,V,.025)],[color,color-0x080805,color+0x080704][(r+col)%3],[0,0,1]);
    m.beam(point(u,V,.012),point(U,V,.012),.025,DARK);
  }
}
function gable(m:Mesh,x:number,y:number,w:number,d:number,eave:number,rise:number,color:number,axis:'x'|'y'='x'){
  const X=x+w,Y=y+d;
  if(axis==='x'){
    const mid=y+d/2;
    tileSurface(m,[x,y,eave],[X,y,eave],[X,mid,eave+rise],[x,mid,eave+rise],color);
    tileSurface(m,[x,mid,eave+rise],[X,mid,eave+rise],[X,Y,eave],[x,Y,eave],color);
    m.face([[X,y,eave],[X,Y,eave],[X,mid,eave+rise]],WOOD,[1,0,0]);
    m.beam([X,y,eave],[X,mid,eave+rise],.075,DARK);m.beam([X,Y,eave],[X,mid,eave+rise],.075,DARK);
    m.beam([x,mid,eave+rise+.04],[X,mid,eave+rise+.04],.075,LIGHT);
  }else{
    const mid=x+w/2;
    tileSurface(m,[x,y,eave],[mid,y,eave+rise],[mid,Y,eave+rise],[x,Y,eave],color);
    tileSurface(m,[mid,y,eave+rise],[X,y,eave],[X,Y,eave],[mid,Y,eave+rise],color);
    m.face([[x,Y,eave],[X,Y,eave],[mid,Y,eave+rise]],WOOD,[0,1,0]);
    m.beam([x,Y,eave],[mid,Y,eave+rise],.075,DARK);m.beam([X,Y,eave],[mid,Y,eave+rise],.075,DARK);
    m.beam([mid,y,eave+rise+.035],[mid,Y,eave+rise+.035],.075,LIGHT);
  }
  m.beam([x,Y,eave],[X,Y,eave],.1,LIGHT);m.beam([X,y,eave],[X,Y,eave],.09,DARK);
}
function leanRoof(m:Mesh,x:number,y:number,w:number,d:number,back:number,front:number,color:number){
  tileSurface(m,[x,y,back],[x+w,y,back],[x+w,y+d,front],[x,y+d,front],color,10,14);
  m.beam([x,y+d,front],[x+w,y+d,front],.12,LIGHT);
  for(const X of [x,x+w])m.beam([X,y,back],[X,y+d,front],.09,DARK);
}
function chimney(m:Mesh,x:number,y:number,z:number,w=.42,h=1.5,brick=false){
  const color=brick?0xa56f51:0xa9a48d;
  masonry(m,x,y,z,w,w,h,color);m.box(x-.06,y-.06,z+h,w+.12,w+.12,.13,brick?0xc58b60:0xc7c0a5);
  m.box(x+.055,y+.055,z+h+.132,w-.11,w-.11,.012,0x353c39);
}
function windowY(m:Mesh,x:number,y:number,z:number,w=.5,h=.55){
  m.box(x-.04,y,z-.04,w+.08,.07,h+.08,LIGHT);m.box(x,y+.075,z,w,.012,h,0x416361);m.box(x+.035,y+.09,z+.035,w-.07,.014,h-.07,0x92b5aa);
  m.box(x+w/2-.022,y+.11,z,.044,.035,h,DARK);m.box(x,y+.11,z+h/2-.022,w,.035,.044,DARK);
  m.box(x-.07,y-.02,z-.09,w+.14,.22,.07,WOOD);
}
function windowX(m:Mesh,x:number,y:number,z:number,w=.5,h=.55){
  m.box(x,y-.04,z-.04,.07,w+.08,h+.08,LIGHT);m.box(x+.08,y,z,.012,w,h,0x416361);m.box(x+.1,y+.03,z+.03,.014,w-.06,h-.06,0x92b5aa);
  m.box(x+.12,y+w/2-.02,z,.03,.04,h,DARK);m.box(x+.12,y,z+h/2-.02,.03,w,.04,DARK);
}
function doors(m:Mesh,x:number,y:number,z:number,w=1,h=1.25,open=false){
  m.box(x-.07,y,z-.03,w+.14,.12,h+.12,DARK);m.box(x,y+.125,z,w,.012,h,0x343b32);
  if(open){planks(m,x-.18,y+.14,z,.19,.28,h,WOOD);planks(m,x+w-.02,y+.14,z,.19,.28,h,WOOD);return;}
  const n=8;for(let i=0;i<n;i++)m.box(x+i*w/n+.008,y+.145,z,w/n-.014,.025,h,i%2?WOOD:0xb38b58);
  for(const u of [0,.5]){m.beam([x+w*(u+.04),y+.19,z+.08],[x+w*(u+.46),y+.19,z+h-.08],.045,LIGHT);m.box(x+w*(u+.46),y+.2,z+.55,.04,.025,.08,0xd7b85b);}
}
function cylinder(m:Mesh,x:number,y:number,z:number,r:number,h:number,color:number,sides=10){
  const ring=(Z:number)=>Array.from({length:sides},(_,i):V=>[x+Math.cos(i*Math.PI*2/sides)*r,y+Math.sin(i*Math.PI*2/sides)*r,Z]);
  const A=ring(z),B=ring(z+h);m.face(B,color,[0,0,1]);
  for(let i=0;i<sides;i++){const j=(i+1)%sides,a=(i+.5)*Math.PI*2/sides;m.face([A[i],A[j],B[j],B[i]],i%2?color:color-0x090806,[Math.cos(a),Math.sin(a),0]);}
}
function barrel(m:Mesh,x:number,y:number,z:number){
  cylinder(m,x,y,z,.21,.46,WOOD);for(const Z of [z+.08,z+.34])cylinder(m,x,y,Z,.218,.045,0x59645b);cylinder(m,x,y,z+.462,.18,.02,LIGHT);
  m.box(x-.15,y-.01,z+.485,.3,.02,.008,DARK);
}
function bin(m:Mesh,x:number,y:number,w:number,d:number,kind:'coal'|'ore'|'wood'){
  const z=.16;planks(m,x,y,z,w,d,.18,0x8b6943);
  m.box(x,y+d-.045,z,.05,.05,.29,LIGHT);m.box(x+w-.05,y+d-.045,z,.05,.05,.29,LIGHT);
  for(let a=0;a<3;a++)for(let b=0;b<2;b++){
    const h=.14+((a+b)%2)*.08,c=kind==='coal'?0x39464a:kind==='ore'?0xa47751:0xc09a61;
    m.box(x+.06+a*(w-.12)/3,y+.05+b*(d-.1)/2,z+.19,(w-.16)/3,(d-.13)/2,h,c);
  }
}
function bars(m:Mesh,x:number,y:number,z:number){for(let row=0;row<2;row++)for(let col=0;col<3-row;col++)m.box(x+col*.15+row*.07,y,z+row*.1,.13,.43,.09,row?0x9db0b4:0x788d94);}
function coil(m:Mesh,x:number,y:number,z:number,r=.2){
  for(const radius of [r,r*.68])for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=(i+1)*Math.PI/8;m.beam([x+Math.cos(a)*radius,y,z+Math.sin(a)*radius],[x+Math.cos(b)*radius,y,z+Math.sin(b)*radius],.04,0xc4a36a);
  }
  m.beam([x+r*.5,y,z-r*.6],[x+r*.9,y,z-r*1.3],.035,0xb28c56);
}
function bench(m:Mesh,x:number,y:number,w=1,d=.45,z=.16){
  for(const X of [x+.05,x+w-.12])for(const Y of [y+.03,y+d-.1])m.box(X,Y,z,.075,.075,.52,DARK);
  m.beam([x+.09,y+d-.08,z+.13],[x+w-.08,y+d-.08,z+.48],.06,WOOD);
  m.box(x,y,z+.53,w,d,.1,LIGHT);m.box(x+w-.16,y+d-.025,z+.48,.18,.12,.19,IRON);
}
function tool(m:Mesh,x:number,y:number,z:number,kind:'axe'|'hammer'|'pickaxe',scale=1){
  m.beam([x,y,z],[x+.09*scale,y,z+.5*scale],.045*scale,WOOD);
  if(kind==='axe')panel(m,[[x+.06*scale,y+.025,z+.42*scale],[x+.09*scale,y+.025,z+.56*scale],[x+.3*scale,y+.025,z+.48*scale],[x+.22*scale,y+.025,z+.33*scale]],0xb5c6cb);
  else if(kind==='hammer')m.box(x-.04*scale,y-.055*scale,z+.43*scale,.29*scale,.12*scale,.12*scale,0x8da1aa);
  else {m.beam([x-.12*scale,y,z+.43*scale],[x+.08*scale,y,z+.52*scale],.06*scale,0x8da1aa);m.beam([x+.08*scale,y,z+.52*scale],[x+.3*scale,y,z+.43*scale],.06*scale,0xb5c6cb);}
}
function anvil(m:Mesh,x:number,y:number,z=.16){
  cylinder(m,x+.27,y+.23,z,.23,.43,0x84613c,8);
  m.box(x+.04,y+.07,z+.43,.47,.3,.09,IRON);m.box(x+.17,y+.12,z+.52,.23,.2,.17,0x40525b);m.box(x+.02,y+.05,z+.69,.55,.34,.11,0x8fa0a4);
  m.face([[x+.57,y+.05,z+.8],[x+.89,y+.19,z+.75],[x+.57,y+.39,z+.8]],0xaab8b8,[0,0,1]);m.face([[x+.57,y+.39,z+.8],[x+.89,y+.19,z+.75],[x+.57,y+.39,z+.69]],IRON,[0,1,0]);
  m.beam([x-.06,y+.02,z+.17],[x-.06,y+.02,z+.55],.045,WOOD);m.box(x-.14,y-.03,z+.5,.2,.11,.11,IRON);
}
function flame(m:Mesh,x:number,y:number,z:number,w=.45,h=.48){
  panel(m,[[x-w/2,y,z],[x-w*.37,y,z+h*.5],[x-w*.08,y,z+h],[x+w*.05,y,z+h*.55],[x+w*.3,y,z+h*.78],[x+w*.5,y,z]],0xe88739);
  panel(m,[[x-w*.25,y+.012,z],[x-w*.1,y+.012,z+h*.62],[x+w*.06,y+.012,z+h*.38],[x+w*.18,y+.012,z+h*.55],[x+w*.29,y+.012,z]],0xffd77b);
}
function hearth(m:Mesh,x:number,y:number,w=.9,d=.7){
  masonry(m,x,y,.16,w,d,.38,0x998e77);m.box(x+.08,y+.06,.55,w-.16,d-.12,.04,0x343c37);
  for(let i=0;i<4;i++)m.box(x+.14+i*(w-.28)/4,y+d*.45,.59,.12,.17,.08,i%2?0x6a4836:0xb35e30);
  flame(m,x+w*.52,y+d*.6,.64,w*.65,.47);
}
function forgeRack(m:Mesh,x:number,y:number){
  m.box(x,y,.2,.08,.08,1.08,DARK);m.box(x+.72,y,.2,.08,.08,1.08,DARK);m.box(x,y,1.16,.8,.09,.08,LIGHT);
  for(const u of [.16,.5]){panel(m,[[x+u,y+.1,.82],[x+u+.17,y+.1,1],[x+u+.34,y+.1,.82],[x+u+.29,y+.1,.56],[x+u+.16,y+.1,.39],[x+u+.03,y+.1,.56]],0x557c95);m.beam([x+u+.16,y+.115,.43],[x+u+.16,y+.115,.91],.025,0xd7b76e);}
}
function crucible(m:Mesh,x:number,y:number,z=.16,r=.28,hot=true){
  cylinder(m,x,y,z,r*.84,.47,0x4c5b5c,12);cylinder(m,x,y,z+.44,r,.08,0x6a7774,12);cylinder(m,x,y,z+.523,r*.78,.008,hot?0xe98e35:0x353f3f,12);
  if(hot)cylinder(m,x-.025,y-.01,z+.532,r*.48,.006,0xffd77b,12);
  for(const u of [-1,1])m.box(x+u*r-.05,y-.04,z+.24,.1,.08,.22,0x85908a);
}
function sign(m:Mesh,x:number,y:number,z:number){
  m.beam([x,y-.35,z+.33],[x,y+.12,z+.33],.07,DARK);m.beam([x,y+.07,z+.3],[x,y+.07,z+.12],.02,IRON);
  m.box(x-.37,y,z-.28,.75,.07,.45,0xc5a06b);m.box(x-.39,y+.08,z-.31,.79,.02,.045,DARK);
  tool(m,x-.17,y+.09,z-.27,'axe',.65);tool(m,x+.08,y+.09,z-.25,'hammer',.6);
}

function smithyA(m:Mesh){
  masonry(m,.18,.15,.15,2.52,.14,1.48);planks(m,.13,.16,.17,.11,1.52,1.42);
  for(const x of [.15,2.6])for(const y of [.15,1.9])post(m,x,y,.15,1.9);
  for(const x of [.15,2.6])m.beam([x,1.92,1.62],[x,1.56,2],.085,LIGHT);
  hearth(m,1.75,.65,.82,.82);chimney(m,2.02,.52,.52,.43,2.75,true);
  gable(m,.02,.02,2.85,2.13,2.12,.55,0xad6c48);
  anvil(m,1.13,2.1);bench(m,.2,1.9,.65,.4);tool(m,.24,2.32,.81,'hammer',.75);barrel(m,2.62,2.6,.16);
  forgeRack(m,.22,.37);
}
function smithyB(m:Mesh){
  masonry(m,.18,.15,.15,2.58,2.5,1.55,0xa9aa98);
  doors(m,.88,2.67,.17,1.14,1.26,true);windowX(m,2.8,.73,1.02,.5,.48);
  gable(m,.03,.01,2.88,2.83,1.91,.73,0xa65d43,'y');chimney(m,.42,.53,1.5,.51,1.95);
  m.box(.88,2.81,.2,1.14,.014,.9,0x383e35);flame(m,1.72,2.83,.24,.31,.54);
  anvil(m,1.02,2.54);barrel(m,.43,2.53,.16);tool(m,2.43,2.7,.3,'hammer');
  m.box(2.16,2.61,.17,.4,.32,.5,DARK);panel(m,[[2.2,2.96,.28],[2.5,2.96,.37],[2.5,2.96,.59],[2.2,2.96,.54]],0xa78354);
}
function smithyC(m:Mesh){
  const plaster=0xe4d6b2;
  m.box(.18,.15,.16,2.5,.12,1.68,plaster);m.box(.18,.15,.16,.12,1.45,1.68,plaster);
  m.box(.18,1.48,.16,2.5,.12,1.68,plaster);
  // Unlit interior visible through the opening, well behind the thick jambs.
  m.box(.3,.27,.17,.015,1.2,1.5,0x443d32);m.box(.31,.27,.17,2.24,1.2,.015,0x61513b);
  m.box(2.56,.27,.16,.12,1.21,.81,plaster);m.box(2.56,.27,1.54,.12,1.21,.3,plaster);
  m.box(2.56,.27,.97,.12,.3,.57,plaster);m.box(2.56,1.12,.97,.12,.36,.57,plaster);
  for(const z of [.92,1.54])m.box(2.55,.52,z,.17,.65,.05,LIGHT);
  for(const y of [.52,1.12])m.box(2.55,y,.97,.17,.05,.57,LIGHT);
  for(const x of [.18,1.4,2.57])post(m,x,1.55,.16,1.68);m.box(.17,1.6,.25,2.52,.08,.13,DARK);m.box(.17,1.6,1.62,2.52,.08,.1,DARK);
  m.beam([.32,1.7,.4],[1.31,1.7,1.58],.065,WOOD);
  gable(m,.04,.02,2.83,1.77,1.97,.64,0x9d7950,'y');
  for(const x of [.16,2.65])post(m,x,2.85,.16,1.52);leanRoof(m,.03,1.62,2.83,1.43,1.88,1.57,0xb0925f);
  hearth(m,2.02,1.9,.65,.65);chimney(m,2.09,1.73,.63,.4,2.25,true);anvil(m,1.07,2.2);forgeRack(m,.25,1.91);
}
function foundryA(m:Mesh){
  masonry(m,.52,.43,.15,1.68,1.45,.38,0x958d76);
  for(let z=0;z<8;z++)cylinder(m,1.36,1.18,.53+z*.27,.61-(z>4?(z-4)*.045:0),.255,z%2?0xa59c82:0xb2a58a,8);
  for(const Z of [.79,1.61,2.39])cylinder(m,1.36,1.18,Z,.625-(Z>2?.1:0),.075,0x59615a,8);
  cylinder(m,1.36,1.18,2.69,.44,.55,0x9c937d,8);cylinder(m,1.36,1.18,3.24,.49,.11,0xc2b698,8);cylinder(m,1.36,1.18,3.355,.35,.01,0x333e39,8);
  m.box(1.02,1.8,.3,.7,.035,.66,0x3c3b32);flame(m,1.37,1.85,.31,.5,.61);
  m.box(1.12,1.86,.16,.5,.87,.17,0x847b64);m.box(1.2,1.87,.335,.34,.79,.016,0xe49b42);m.box(1.28,1.91,.355,.12,.73,.01,0xffd475);
  crucible(m,1.39,2.62,.17,.28);bin(m,.16,2.02,.68,.67,'coal');bin(m,2.19,1.89,.64,.65,'ore');bars(m,2.14,2.52,.16);
  post(m,.2,.44,.16,2.1,.1);m.beam([.25,.5,2.2],[1.0,.76,2.45],.08,DARK);
}
function foundryB(m:Mesh){
  for(const [x,h] of [[.28,2.75],[1.67,3.35]]){
    masonry(m,x,.34,.16,1.02,1.17,1.12,0xa0795d);m.box(x+.23,1.535,.21,.56,.03,.68,0x3a3930);flame(m,x+.51,1.58,.22,.4,.54);
    masonry(m,x+.12,.48,1.28,.78,.87,.35,0x9b8064);chimney(m,x+.26,.58,1.62,.45,h-1.62,true);
  }
  for(const x of [.2,2.71])post(m,x,2.23,.16,1.88,.13);m.beam([.22,2.28,2.05],[2.84,2.28,2.05],.15,DARK);
  m.beam([.22,2.28,1.56],[.74,2.28,2.04],.08,LIGHT);m.beam([2.84,2.28,1.56],[2.32,2.28,2.04],.08,LIGHT);
  cylinder(m,1.6,2.28,2.11,.22,.07,IRON,10);m.beam([1.62,2.28,2],[1.62,2.28,.93],.035,IRON);crucible(m,1.62,2.28,.47,.32);
  bin(m,.22,2.54,.75,.35,'coal');bars(m,2.2,2.57,.16);m.box(1.13,2.77,.16,.82,.19,.07,0x626e68);m.box(1.22,2.79,.235,.62,.14,.013,0xeaab4e);
}
function foundryC(m:Mesh){
  masonry(m,.16,.12,.16,2.62,1.35,1.53,0xa98668);masonry(m,.14,1.4,.16,.16,1.16,.91,0x9a8b71);masonry(m,2.64,1.4,.16,.16,1.16,.91,0x9a8b71);
  gable(m,.03,.02,2.91,1.67,1.91,.46,0x666d66);
  chimney(m,.42,.31,1.65,.43,1.63,true);chimney(m,2.04,.31,1.65,.43,1.96,true);
  for(const x of [.2,1.43,2.67])post(m,x,2.65,.16,1.42,.12);
  leanRoof(m,.05,1.54,2.88,1.21,1.87,1.52,0x727769);
  crucible(m,.83,2.02,.16,.36);crucible(m,1.85,2.02,.16,.36);
  bars(m,2.14,2.65,.16);bin(m,.2,2.66,.53,.27,'coal');m.box(1.1,2.7,.16,.84,.19,.08,0x737e74);m.box(1.18,2.73,.245,.66,.12,.01,0xf5c466);
}
function toolshopA(m:Mesh){
  planks(m,.18,.14,.16,2.53,2.16,1.57,0xa78253);for(const z of [.19,1.48]){m.box(.16,2.33,z,2.58,.1,.1,DARK);m.box(2.73,.15,z,.08,2.2,.1,DARK);}
  doors(m,.96,2.35,.17,1.06,1.23);windowY(m,.3,2.35,1,.43,.47);windowX(m,2.78,.65,.84,.67,.67);
  gable(m,.02,.01,2.9,2.51,1.91,.68,0x9b7a50,'y');
  bench(m,1.83,2.53,.85,.39);tool(m,2,2.94,.8,'axe',.68);tool(m,2.25,2.94,.8,'hammer',.65);coil(m,.54,2.64,.55,.21);
  bin(m,.18,.3,.39,1.14,'wood');barrel(m,.37,2.72,.16);sign(m,1.5,2.57,2.2);
}
function toolshopB(m:Mesh){
  m.box(.18,.17,.16,2.53,2.42,1.78,0xe6daba);
  for(const x of [.18,.87,2.09,2.59])post(m,x,2.54,.16,1.79,.1);
  for(const z of [.24,1.1,1.8])m.box(.16,2.65,z,2.58,.06,.085,DARK);
  m.beam([.29,2.72,.39],[.8,2.72,1.04],.06,WOOD);m.beam([2.2,2.72,.39],[2.58,2.72,1.05],.06,WOOD);
  doors(m,1.01,2.66,.18,.91,1.33);windowY(m,.35,2.68,1.19,.4,.43);windowY(m,2.19,2.68,1.19,.36,.43);windowX(m,2.76,.7,.87,.66,.7);
  gable(m,.01,.01,2.94,2.84,2.05,.81,0x497e7a,'x');sign(m,1.47,2.91,2.04);
  bench(m,2.14,2.69,.55,.29);tool(m,2.23,2.99,.8,'pickaxe',.58);coil(m,.61,2.91,.55,.22);
}
function toolshopC(m:Mesh){
  planks(m,.16,.14,.16,2.58,.13,1.78);planks(m,.15,.2,.16,.1,2.36,.71);
  for(const x of [.17,1.43,2.67])for(const y of [.2,2.65])post(m,x,y,.16,y<1?2.16:1.55);
  for(const x of [.18,2.68])m.beam([x,2.68,1.3],[x,2.25,1.89],.085,LIGHT);
  leanRoof(m,.02,.01,2.94,2.9,2.47,1.91,0xaf8f57);
  bench(m,.29,1.36,.85,.53);bench(m,1.76,1.32,.8,.53);
  for(const [x,kind] of [[.46,'axe'],[.86,'hammer'],[1.82,'pickaxe'],[2.26,'axe']] as const)tool(m,x,.31,.72,kind,.9);
  coil(m,.68,1.94,1.06,.29);coil(m,.68,1.96,1.06,.21);m.beam([.68,1.91,.71],[.68,1.91,1.4],.045,DARK);
  m.box(.43,1.44,.79,.5,.02,.16,LIGHT);m.box(1.91,1.49,.8,.39,.2,.055,0xb4c5c6);tool(m,2.04,1.91,.82,'hammer',.75);
  bin(m,.2,2.47,.72,.36,'wood');barrel(m,2.57,2.63,.16);sign(m,1.48,2.82,1.72);
}
const builders:Record<DesignKind,Record<DesignVariant,(m:Mesh)=>void>>={smithy:{A:smithyA,B:smithyB,C:smithyC},foundry:{A:foundryA,B:foundryB,C:foundryC},toolshop:{A:toolshopA,B:toolshopB,C:toolshopC}};
export function factoryDesignMesh(kind:DesignKind,variant:DesignVariant){const m=new Mesh();ground(m);builders[kind][variant](m);return m;}

/** Preview uses exactly the depth-buffered meshes available to the game. */
export function drawFactoryDesign(canvas:HTMLCanvasElement,kind:DesignKind,variant:DesignVariant){
  const width=400,height=350,resolution=2,m=factoryDesignMesh(kind,variant),ys=m.faces.flatMap(f=>f.points.map(([x,y,z])=>(x+y)*20-z*48));
  canvas.width=width*resolution;canvas.height=height*resolution;
  const context=canvas.getContext('2d')!;
  m.bake(context,{width,height,resolution,originX:width/2,originY:height/2-(Math.min(...ys)+Math.max(...ys))/2});
  return m.faces.length;
}
