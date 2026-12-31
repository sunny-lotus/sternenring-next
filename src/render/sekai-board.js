// 世界の地図の盤（絵）。赤い本の頁に、水彩の地図・切り絵の町・城壁が立ち上がり、紙人形のコマが歩く（2026-12-31 サニー「ワールドマップを採用していきたい」）。
// もとは 制作共有/production/claude/地図づくり/本と六角形の案 の見本。見本でためした物のうち、本編で使う所だけを移した。
// どこへ行けるか・ボタンは src/ui/sekai.js、節のきまりは src/core/sekai.js、地図の中身は data/sekai.json。
import * as T from '../vendor/three/three.module.js';

const TN='town/norn/',FO='forest/';
const N={nacht:'sekai/pawn.webp',wood:'book/desk_wood.webp',back:'book/study_backdrop.webp',cover:'book/leather_cover.webp',edge:'book/page_edge.webp',paper:'book/paper_page.webp',brass:'book/lamp_brass.webp',glass:'book/lamp_glass.webp',
 inn:TN+'inn_silver_deer.webp',a:TN+'house_a_narrow.webp',b:TN+'house_b_sideroof.webp',c:TN+'house_c_stepgable.webp',d:TN+'house_d_workshop.webp',e:TN+'house_e_archway.webp',f:TN+'house_f_corner.webp',m:TN+'house_merchant_3f.webp',va:TN+'village_house_a.webp',vb:TN+'village_house_b.webp',vc:TN+'village_house_c.webp',wall:TN+'town_wall.webp',wall3:TN+'third_wall.webp',arch:TN+'kardia_gate.webp',crates:TN+'ne_crates.webp',
 tree:FO+'tree_broad.webp',fir:FO+'tree_fir.webp',witch:FO+'witch_house_fairytale.webp',bush:FO+'bush_soft.webp',flower:FO+'garden_wildflowers_patch.webp',sign:FO+'signpost_forest.webp'};
for(const k of 'castle dome spire dome2 hall mill port works bell church mountA mountB green boat'.split(' '))N['x_'+k]='sekai/cut_'+k+'.webp';
/* いつも使う絵。町や木の切り絵は、いま見えるマスに出る物だけを読む */
const BASE=['nacht','wood','back','cover','edge','paper','brass','glass','wall','wall3','arch'];
const Q3=Math.sqrt(3),TILT=15*Math.PI/180,un=k=>k.split(',').map(Number),key=(a,b)=>a+','+b,AX=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
const HS=['a','b','c','d','e','f','m'];
/** マスに立つ切り絵 [絵, 高さ, 右へ, 手前へ] */
const SET=(k,c,n,a,b)=>{const h=i=>HS[(n*3+i*2+(i>1))%7],v=i=>'v'+'abc'[(n+i)%3],nm=(c.name||'').replace('（仮）',''),A1=!!c.head;
 const S1={'王道':[['tree',.95,-.75,-.45],['sign',.6,.62,-.2],['flower',.34,-.55,.05]],'草原':[['tree',1.0,-.5,-.45],['bush',.4,.42,-.36],['flower',.36,.1,-.08],['x_green',.3,.62,-.02]],'ノルン':[['c',1.0,-.62,-.5],['m',1.08,.6,-.5],['a',.92,-.3,-.36],['f',.86,.42,-.3],['inn',1.12,.05,-.14]],
  'エルデ森林':[['fir',1.35,-.5,-.52],['tree',1.3,.45,-.5],['fir',1.05,-.78,-.26],['fir',1.1,.8,-.24],['witch',.85,.34,-.14]],
  'オプシオン':A1?[['x_spire',1.65,-.62,-.5],[h(0),.95,.66,-.44],['x_dome',1.0,.02,-.2]]:[['x_dome2',1.15,.34,-.5],[h(1),.98,-.46,-.36],[h(2),.82,.3,-.12]],
  'アウリア':A1?[[h(0),1.1,-.68,-.55],['x_hall',1.12,.02,-.24]]:[[h(0),1.05,-.5,-.5],[h(1),1.0,.48,-.42],['x_statue',.86,0,-.1]],
  'ガステル':A1?[[h(0),1.0,-.62,-.5],[h(1),.96,.62,-.44],['x_mill',1.18,-.02,-.2]]:[[h(0),1.05,-.42,-.48],[h(1),1.0,.42,-.42],[h(2),.84,0,-.16]],
  'ケイロン':A1?[[h(0),1.0,-.6,-.5],['x_works',1.42,.24,-.36],[h(2),.8,-.4,-.12]]:[[h(0),1.05,-.42,-.48],['x_works',1.15,.48,-.42],[h(2),.84,-.1,-.16]],
  'ストミア':A1?[[h(0),1.08,.6,-.55],['x_port',.98,-.02,-.32],['x_boat',.36,.1,0]]:[[h(0),1.05,-.42,-.48],[h(1),1.0,.42,-.42],['crates',.36,0,-.1]],
  'カルディア':A1?[['fir',1.25,-.72,-.55],[h(0),1.05,.05,-.5],[h(1),.94,.6,-.34],['tree',.85,-.44,-.14]]:[['tree',1.2,.62,-.52],[h(1),1.02,-.36,-.44],[h(2),.84,.2,-.16]],
  'セレスカ':[['x_mountA',1.9,.1,-.62],['x_bell',1.2,-.64,-.34],['x_church',.92,.12,-.16]]}[nm];
 if(S1)return S1;if(k==='castle')return[['tree',.9,-.92,-.3],['tree',.85,.95,-.28],['x_castle',1.75,0,-.3]];
 if(k=='town')return[[h(0),1.05,-.42,-.48],[h(1),1.0,.42,-.42],[h(2),.84,0,-.16]];
 if(k=='village')return[['tree',1.05,.62,-.5],[v(0),.86,-.38,-.36],[v(1),.8,.36,-.18]];
 if(k=='forest')return n%2?[['fir',1.25,-.42,-.5],['tree',1.15,.42,-.4]]:[['tree',1.2,-.35,-.5],['fir',1.2,.45,-.42],['fir',.95,-.02,-.1]];
 if(k=='mount')return b<=-5||n%4==0?[['x_mountA',1.5+n%3*.14,n%2?.14:-.12,-.35]]:[['x_mountB',1.12+n%3*.1,n%2?-.1:.12,-.3]];
 if(k=='water')return n%5==0?[['x_boat',.4,.05,-.2]]:[];
 return[[['tree',1.0,-.35,-.4],['flower',.34,.35,-.1]],[['x_green',.3,.05,-.2]],[['bush',.4,-.35,-.36],['flower',.34,.2,-.1]],[['tree',.95,.4,-.42]],[['flower',.36,-.2,-.3]]][n%5]};
/** 地図の盤を作る。@param {{cells:Record<string,any>,walls:any[]}} map @param {{home:string,sections:string[],been:string[],calm:boolean,assets?:string}} o home＝コマのいるマス、sections＝節のマス、been＝行ったことのある節のマス */
export async function createSekaiBoard(map,o){
const A=o.assets||'assets/',cells=map.cells;let here=un(o.home);const been=new Set([o.home,...o.been]);
/* 絵と形を作るマス：節と、そのとなりだけ（遠い町の絵は、行けるようになるまで読まない） */
const live=new Set(o.sections.flatMap(k=>[k,...AX.map(([x,y])=>key(un(k)[0]+x,un(k)[1]+y))]));
const ld=new T.TextureLoader(),tex=p=>new Promise((r,no)=>ld.load(A+p,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;r(t)},undefined,()=>no(new Error(p)))),X={};
const need=new Set(BASE);Object.keys(cells).filter(k=>cells[k].kind).forEach((k,n)=>{if(live.has(k)){const[a,b]=un(k);for(const s of SET(cells[k].kind,cells[k],n+Math.abs(a*5+b*3),a,b))need.add(s[0])}});
await Promise.all([...need].map(async k=>{X[k]=await tex(N[k])}));
const breath=()=>new Promise(r=>setTimeout(r,0));/* 歩いているあいだに用意するので、ところどころで手を止める */
await breath();
const CITY={'ノルン':['#b7864c','#eadcc3','#665346'],'カルディア':['#6f8b60','#e8ddc8','#a66249'],'ガステル':['#4e8e89','#e4cf9a','#a07b4d'],'ケイロン':['#a86549','#d9d3c7','#4e5559'],'ストミア':['#8c455b','#f4eee2','#c2a260'],'オプシオン':['#74779e','#e3e3e9','#8f9cb2'],'アウリア':['#526f94','#f2ede3','#a84e50'],'王都':['#344f78','#ece7db','#c2a260'],'セファルディア':['#344f78','#ece7db','#c2a260'],'セレスカ':['#c6af73','#efe9da','#a8a49a']},city=c=>CITY[(c.name||'').replace('（仮）','').trim()],dyed={},ROOF={a:.3,b:.37,c:0,d:.3,e:.32,f:.36,m:.32,inn:.3,clock:.25,tower:.34};
const dye=(k,c)=>{const pal=c.kind=='castle'?CITY['王都']:city(c);if(!pal||!/^([a-fm]|inn|clock|tower)$/.test(k))return X[k];const id=k+pal[0];if(dyed[id])return dyed[id];const im=X[k].image,w=im.width,h=im.height,cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');g.drawImage(im,0,0);const D=g.getImageData(0,0,w,h),d=D.data,P=[1,3,5].map(i=>parseInt(pal[0].slice(i,i+2),16)),pl=(P[0]*.3+P[1]*.59+P[2]*.11);
 for(let i=0;i<d.length;i+=4){if(d[i+3]<8)continue;const r=d[i],G=d[i+1],b=d[i+2],mx=Math.max(r,G,b),mn=Math.min(r,G,b),s=mx?(mx-mn)/mx:0,hue=mx==mn?99:mx==r?(G-b)/(mx-mn)*60:99;const roof=(i>>2)/w<h*ROOF[k],q=Math.max(0,Math.min(1,((roof?33:24)-hue)/7))*Math.max(0,Math.min(1,(s-(roof?.13:.3))/.12))*(hue>-40?1:0);/* 屋根の高さまでは、うすい赤もひろう */if(!q)continue;const L=(r*.3+G*.59+b*.11)/116*(.75+.25*pl/110);for(let j=0;j<3;j++)d[i+j]=Math.min(255,d[i+j]*(1-q)+Math.min(255,P[j]*L)*q)}
 g.putImageData(D,0,0);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return dyed[id]=t};
const R=new T.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer: coarse)').matches?1.5:2));R.shadowMap.enabled=true;R.shadowMap.autoUpdate=false;R.shadowMap.type=T.PCFSoftShadowMap;
const S=new T.Scene();S.background=new T.Color('#120c08');const cam=new T.PerspectiveCamera(34,1,.1,200);
const hemi=new T.HemisphereLight('#fff0d8','#4a3020',1.15);S.add(hemi);const sun=new T.DirectionalLight('#ffe0ac',1.75);sun.position.set(-9,14,6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-13,right:13,top:11,bottom:-11,far:50});sun.shadow.bias=-.0006;sun.shadow.radius=5;S.add(sun);
const M=(map,o={})=>new T.MeshStandardMaterial({map,roughness:.95,...o});
const w=X.wood;w.wrapS=w.wrapT=T.RepeatWrapping;w.repeat.set(4,3);const desk=new T.Mesh(new T.PlaneGeometry(60,40),M(w,{color:'#8a6a58'}));desk.rotation.x=-Math.PI/2;desk.receiveShadow=true;S.add(desk);
const BZ=-13.5,BW=30,BH=15,BT=12;for(const i of [-1,0,1]){const m=new T.Mesh(new T.PlaneGeometry(BW,BH),new T.MeshBasicMaterial({map:X.back,color:i>0?'#5a4c40':'#c9b8a4'}));m.position.set(i*BW,BT-BH/2,BZ);S.add(m)}
/* 机のランプ：本編と同じ形（ろくろ） */
const LX=-12.4,LZ=-6.6;{const g=new T.Group();g.position.set(LX,0,LZ);g.scale.setScalar(.5);S.add(g);for(const t of [X.brass,X.glass])t.wrapS=t.wrapT=T.RepeatWrapping;
 const bm=new T.MeshStandardMaterial({map:X.brass,color:'#ffe6c0',metalness:.35,roughness:.5,side:T.DoubleSide}),la=(p,m)=>{const o=new T.Mesh(new T.LatheGeometry(p.map(a=>new T.Vector2(...a)),40),m);o.castShadow=m==bm;g.add(o)};
 la([[0,0],[2.15,0],[2.18,.18],[2,.42],[1.55,.6],[1.25,.85],[.75,1.05],[.42,1.3],[.3,1.7],[.3,2.05],[.48,2.15],[.5,2.4],[.3,2.55],[.21,2.7],[.21,8.3],[.36,8.45],[.4,8.8],[.3,9],[.24,9.3],[0,9.32]],bm);
 const sp=[];for(let i=0;i<=16;i++){const t=i/16;sp.push([1.05+2.07*Math.cos(t*Math.PI/2)**.75,9.42+2.65*t])}la(sp,new T.MeshStandardMaterial({map:X.glass,emissiveMap:X.glass,color:'#ffc890',emissive:'#ffb070',emissiveIntensity:.85,roughness:.45,side:T.DoubleSide}));
 for(let k=0;k<12;k++){const a=k/6*Math.PI;g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(sp.map(([x,y])=>new T.Vector3(Math.cos(a)*(x+.02),y,Math.sin(a)*(x+.02)))),16,.05,5),bm))}
 const to=new T.Mesh(new T.TorusGeometry(3.12,.07,6,64),bm);to.rotation.x=Math.PI/2;to.position.y=9.36;g.add(to);la([[1.08,11.98],[1.16,12.1],[1.16,12.42],[.95,12.6],[.55,12.78],[.3,12.9],[.3,13],[.16,13.05],[.27,13.3],[.3,13.5],[.18,13.75],[0,14]],bm);
 const L=new T.PointLight('#ffb066',90,30,1.5);L.position.set(LX,4.6,LZ+.2);S.add(L)}
const CW=2400,CH=1500,W=17,D=W*CH/CW,cv=document.createElement('canvas');cv.width=CW;cv.height=CH;const q=cv.getContext('2d');
const unit=(a,b)=>{const x=Q3*(a+b/2),y=1.5*b;return[x*Math.cos(TILT)-y*Math.sin(TILT),x*Math.sin(TILT)+y*Math.cos(TILT)]},all=Object.keys(cells).filter(k=>cells[k].kind).map(un);
const ys=all.map(c=>unit(...c)[1]),xs=all.map(c=>unit(...c)[0]),RR=Math.min(100,(CH-170)/(Math.max(...ys)-Math.min(...ys)+1.7),(CW-300)/(2*Math.max(...xs.map(Math.abs))+2)),OY=CH/2-(Math.max(...ys)+Math.min(...ys))/2*RR;
const pos=(a,b)=>{const[x,y]=unit(a,b);return[CW/2+x*RR,OY+y*RR]};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const COL={castle:'#d3b3a0',town:'#dcc498',village:'#cdbb78',meadow:'#a9bd70',forest:'#6d9058',mount:'#a39480',water:'#7fb0c4',nook:'#9f86ba'};
/* 王都から六本、60度ごと（世界設定31-C・36）。北と南が王道、ほかの4本が街道。都市の区画のさかい目を通る。[向き（北から右まわりの度）, 遠さ（マスの大きさ）]。北門と南門だけ、ふだん開いている。外での曲がりと行き止まりの場所は見本の仮 */
const ROADS=[{n:'アウグスト王道',k:1,p:[[0,.4],[0,4.2],[2,5.2],[358,6.3],[356,7.5]]},{n:'ヴァレン王道',k:1,p:[[180,.4],[180,4.2],[184,5.1],[182,6.2],[176,7.5]]},{n:'ベルク街道',p:[[60,1],[60,4.2],[57,5.6],[51,7],[45,8.4]]},{n:'エルハルト街道',p:[[120,1],[120,4.2],[122,5.6],[120,7.3],[124,9]]},{n:'エリシア街道',p:[[240,1],[240,4.2],[238,5.6],[242,7.3],[244,9]]},{n:'アルデン街道',p:[[300,1],[300,4.2],[302,5.6],[298,7.5],[294,9.3]]},{sub:1,p:[[184,5.1],[195,4.75],[205,4.6]]}],
 polar=([d,r])=>[Math.sin(d*Math.PI/180)*r,-Math.cos(d*Math.PI/180)*r];
for(const o of ROADS){const P=o.p.map(polar);o.pts=[];for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)],in1=o.p[i+1][1]<=4.2;for(let j=0;j<(i==P.length-2?25:24);j++){const t=j/24,f=n=>in1?b[n]+(c[n]-b[n])*t:.5*(2*b[n]+(c[n]-a[n])*t+(2*a[n]-5*b[n]+4*c[n]-d[n])*t*t+(3*b[n]-a[n]-3*c[n]+d[n])*t*t*t);o.pts.push([f(0),f(1)])}}}
const drawRoads=()=>{const[cx,cy]=pos(0,0),line=(o,w,c,dash)=>{q.setLineDash(dash||[]);q.strokeStyle=c;q.lineWidth=w*RR;q.beginPath();o.pts.forEach(([x,y])=>q.lineTo(cx+x*RR,cy+y*RR));q.stroke()};q.save();q.lineCap=q.lineJoin='round';
 for(const o of[...ROADS].reverse()){const w=o.k?.34:o.sub?.12:.21;line(o,w+.07,'rgba(96,62,30,.8)');line(o,w,o.k?'#f3e3bb':'#e3c890');if(o.k){line(o,.2,'rgba(150,104,56,.5)');line(o,.165,'#f7ead0')}else if(!o.sub)line(o,.03,'rgba(120,82,42,.6)',[RR*.16,RR*.16])}q.setLineDash([]);
 q.restore()};
/* 道の上に、木や家を立てない：近すぎる物は、道の横へよせる（単位はマスの大きさ） */
const offRoad=(x,z)=>{let b=9,h=null;for(const o of ROADS)for(const p of o.pts){const d=Math.hypot(x-p[0],z-p[1]);if(d<b){b=d;h=p}}const R0=Math.hypot(x,z),need=R0<1.05?0:R0<4.2?.52:.62;if(b>=need)return[x,z];const k=need/(b||1);return b?[h[0]+(x-h[0])*k,h[1]+(z-h[1])*k]:[x+need,z]};
const paper=()=>{q.drawImage(X.paper.image,0,0,CW/2,CH);q.drawImage(X.paper.image,CW/2,0,CW/2,CH)};
const frame=()=>{
 /* ふち・方位・のど */
 const ln=(m,w,c)=>{q.strokeStyle=c;q.lineWidth=w;q.strokeRect(m,m,CW-m*2,CH-m*2)};ln(40,5,'rgba(120,74,36,.55)');ln(54,2,'rgba(120,74,36,.45)');
 {const x=CW-300,y=CH-250;q.save();q.translate(x,y);q.strokeStyle=q.fillStyle='rgba(92,44,24,.6)';q.lineWidth=3;q.beginPath();q.arc(0,0,80,0,7);q.stroke();for(let i=0;i<8;i++){q.rotate(Math.PI/4);const L=i%2?116:66,w=i%2?15:10;q.beginPath();q.moveTo(0,-L);q.lineTo(w,-w);q.lineTo(0,0);q.fill();q.beginPath();q.moveTo(0,-L);q.lineTo(-w,-w);q.lineTo(0,0);q.lineWidth=2;q.stroke()}q.restore()}
 const g0=q.createLinearGradient(CW/2-120,0,CW/2+120,0);g0.addColorStop(0,'rgba(90,55,20,0)');g0.addColorStop(.5,'rgba(70,40,14,.2)');g0.addColorStop(1,'rgba(90,55,20,0)');q.fillStyle=g0;q.fillRect(CW/2-120,0,240,CH)}
paper();frame();const bc=document.createElement('canvas');bc.width=CW;bc.height=CH;bc.getContext('2d').drawImage(cv,0,0);const bt=new T.CanvasTexture(bc);bt.colorSpace=T.SRGBColorSpace;bt.anisotropy=8;
const mt=new T.CanvasTexture(cv);mt.colorSpace=T.SRGBColorSpace;mt.anisotropy=8;/* 白紙と地図のさかい目：行った所は全部、となりはうすく見える。インクがしみるように広がる */
const MW=600,MH=375,mc=document.createElement('canvas');mc.width=MW;mc.height=MH;const mz=mc.getContext('2d'),mk=new T.CanvasTexture(mc),ink=o=>M(mt,{alphaMap:mk,transparent:true,...o});
const seen=Object.fromEntries(all.map(c=>[key(...c),{s:0,t:0}]));const inkDraw=()=>{mz.globalCompositeOperation='source-over';mz.fillStyle='#000';mz.fillRect(0,0,MW,MH);mz.globalCompositeOperation='lighten';const f=MW/CW;for(const[a,b]of all){const v=seen[key(a,b)].s;if(v<.01)continue;const[x,y]=pos(a,b),R1=RR*f*(.75+.8*v),g=mz.createRadialGradient(x*f,y*f,R1*.5,x*f,y*f,R1),c=Math.round(255*Math.min(1,v));g.addColorStop(0,`rgb(${c},${c},${c})`);g.addColorStop(.32,`rgb(${c},${c},${c})`);g.addColorStop(1,'#000');mz.fillStyle=g;mz.fillRect(x*f-R1,y*f-R1,R1*2,R1*2)}mk.needsUpdate=true};
const big=new T.Group();S.add(big);
const TOP=.36;big.userData.top=()=>TOP;
/* 本の形の箱：右が箱、左がふた。背を軸に、ふたがひらく */
const HY=.36,lid=new T.Group();lid.position.set(0,HY,0);big.add(lid);const brass=new T.MeshStandardMaterial({color:'#c99a48',metalness:.5,roughness:.4}),lea=new T.MeshStandardMaterial({map:X.cover,roughness:.7,bumpMap:X.cover,bumpScale:1.2}),pe=M(X.edge);const pop=[];
for(const sx of [-1,1]){const g=sx<0?lid:new T.Group();if(sx>0){g.position.y=HY;big.add(g)}const add=(m,x,y,z)=>{m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m},hw=W/2+.45;
 add(new T.Mesh(new T.BoxGeometry(hw,.1,D+.9),lea),sx*hw/2,-HY+.05,0);add(new T.Mesh(new T.BoxGeometry(hw-.4,HY-.1,D+.06),pe),sx*(hw-.4)/2,-(HY-.1)/2-.001,0);add(new T.Mesh(new T.BoxGeometry(.04,HY-.02,D+.02),lea),sx*.03,-HY/2,0);
 const pg=new T.PlaneGeometry(W/2,D);const uv=pg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)/2+(sx>0?.5:0));pg.rotateX(-Math.PI/2);add(new T.Mesh(pg,M(bt)),sx*W/4,.002,0).castShadow=false;add(new T.Mesh(pg,ink()),sx*W/4,.002,0).castShadow=false;};
await breath();{paper();
 /* 水彩：マスの色を、さかい目がとけるようににじませる */
 const lay=document.createElement('canvas');lay.width=CW;lay.height=CH;const z=lay.getContext('2d'),blob=(x,y,r)=>{z.beginPath();for(let i=0;i<14;i++){const a=i/14*6.283,k=r*(.94+rnd()*.14);z.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k)}z.fill()};
 for(const[a,b]of all){const[x,y]=pos(a,b);z.fillStyle=COL[cells[key(a,b)].kind]||COL.meadow;blob(x,y,RR*1.08)}
 q.save();q.globalCompositeOperation='multiply';q.globalAlpha=.34;q.filter='blur(5px)';q.drawImage(lay,0,0);q.globalAlpha=.62;q.filter='blur(26px)';q.drawImage(lay,0,0);q.restore();
 z.globalCompositeOperation='source-atop';z.clearRect(0,0,CW,CH);z.globalCompositeOperation='source-over';
 for(const[a,b]of all){const[x,y]=pos(a,b);z.fillStyle=COL[cells[key(a,b)].kind]||COL.meadow;for(let i=0;i<9;i++){z.globalAlpha=.12+rnd()*.2;blob(x+(rnd()-.5)*RR*1.7,y+(rnd()-.5)*RR*1.7,14+rnd()*38)}}
 q.save();q.globalCompositeOperation='multiply';q.globalAlpha=.6;q.filter='blur(3px)';q.drawImage(lay,0,0);q.restore();
 /* ペンの小さなかきこみ */
 q.lineCap='round';for(const[a,b]of all){const[x,y]=pos(a,b),k=cells[key(a,b)].kind;q.strokeStyle='rgba(84,62,30,.38)';q.lineWidth=2.4;q.beginPath();
  for(let i=0;i<(k=='town'||k=='castle'?0:7);i++){const X1=x+(rnd()-.5)*RR*1.5,Y1=y+(rnd()-.5)*RR*1.4;if(k=='water'){q.moveTo(X1-16,Y1);q.quadraticCurveTo(X1-8,Y1-7,X1,Y1);q.quadraticCurveTo(X1+8,Y1+7,X1+16,Y1)}else for(const d of[-5,0,5]){q.moveTo(X1+d*.4,Y1);q.lineTo(X1+d,Y1-9)}}q.stroke()}
 drawRoads();frame()
}
/* だんだん高く：外 0 → 都市 1 → 王都 2 → レグナス城 3。段は、そこが地図に出ると せり上がる（世界設定36-A：三重の城壁） */
let fold=1;const up=[0,0,0,0],lev=(a,b)=>Math.max(0,3-Math.max(Math.abs(a),Math.abs(b),Math.abs(a+b))),ST=.5*RR/CW*W,lift=l=>{let h=0;for(let i=1;i<=l;i++)h+=up[i];return h*ST*fold};
const at=(r,c)=>{const [x,y]=pos(r,c),X0=(x/CW-.5)*W,Z=(y/CH-.5)*D;return new T.Vector3(X0,TOP+.012+lift(lev(r,c)),Z)};
const WR=[.98,2.36,4.2],C0=at(0,0),U=RR/CW*W,Z0=U/.62,pieces=[];
all.forEach(([a,b],n)=>{const k=key(a,b);if(!live.has(k))return;const c=cells[k],p=at(a,b);SET(c.kind,c,n+Math.abs(a*5+b*3),a,b).forEach(([t,h,x,z],i)=>{const m0=X[t].image,H=h*U*1.18,g=new T.PlaneGeometry(H*m0.width/m0.height,H);g.translate(0,H/2,0);
 const m=new T.Mesh(g,M(dye(t,c),{alphaTest:.12,side:T.DoubleSide,transparent:true}));{const l=lev(a,b),lx=(p.x-C0.x)/U+x,lz=(p.z-C0.z)/U+z,d=Math.hypot(lx,lz)||1,lo=l<3?WR[2-l]+.1:0,hi=l?WR[3-l]-.1:99,k2=l==3?1:Math.max(lo,Math.min(hi,d))/d;const[ox,oz]=k==='0,0'?[lx*k2,lz*k2]:offRoad(lx*k2,lz*k2);m.position.set(C0.x+ox*U,p.y+.003*(i+1),C0.z+oz*U)}S.add(m);pieces.push({m,k,i,p,l:lev(a,b),x:0,v:0,t:0,w:0,y:m.position.y,big:h>.6})})});
await breath();const tiers=[1,2,3].map(l=>{const r=WR[3-l]*U,g=new T.CircleGeometry(r,96);g.rotateX(-Math.PI/2);const P=g.attributes.position,u=g.attributes.uv;for(let i=0;i<P.count;i++)u.setXY(i,(P.getX(i)+C0.x)/W+.5,.5-(P.getZ(i)+C0.z)/D);const o=new T.Group();o.position.set(C0.x,0,C0.z);for(const m of[M(bt),ink()]){const q=new T.Mesh(g,m);q.receiveShadow=true;o.add(q)}S.add(o);return{l,o}});
S.traverse(o=>{if(o.material?.alphaMap)o.renderOrder=-2});
const strips=[];const strip=(map,quads,o={})=>{const g=new T.BufferGeometry(),n=quads.length,P=new Float32Array(n*12),uv=new Float32Array(n*8),c=new Float32Array(n*16).fill(1),N=new Float32Array(n*12),ix=[];quads.forEach((q,i)=>{uv.set([q.u0,0,q.u1,0,q.u0,1,q.u1,1],i*8);for(let j=0;j<4;j++)N.set(q.n,i*12+j*3);ix.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2)});g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(c,4));g.setIndex(ix);map.wrapS=T.RepeatWrapping;const m=new T.Mesh(g,M(map,{vertexColors:true,transparent:true,alphaTest:.3,side:T.DoubleSide,...o}));m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.renderOrder=-1;S.add(m);strips.push({g,quads,m})};
const touch=(x,z,l)=>all.filter(c=>{const L=lev(...c);if(L!=l&&L!=l-1)return false;const p=at(...c);return Math.hypot(p.x-x,p.z-z)<1.12*U}).map(c=>key(...c));
/* 城壁3つ。門は 内から6・12・24（世界設定36-B）。向きは北の門から数える */
for(const w of map.walls)if(w.on&&w.r<3){const l=3-w.r,r=WR[w.r]*U,G=[6,12,24][w.r],n=G*[8,6,4][w.r],PAR=.17*U,hh=ST+PAR,tw=hh*[1024/410,1024/410,1024/558][w.r],reps=Math.round(2*Math.PI*r/tw)/n,Q=[],pt=(a,r)=>[C0.x+Math.cos(a)*r,C0.z+Math.sin(a)*r];
 for(let i=0;i<n;i++){const a=-Math.PI/2+i/n*2*Math.PI,b=a+2*Math.PI/n,[x0,z0]=pt(b,r),[x1,z1]=pt(a,r),m=(a+b)/2;Q.push({x0,z0,x1,z1,l,par:PAR,n:[Math.cos(m),.25,Math.sin(m)],u0:-(i+1)*reps,u1:-i*reps,ks:touch(...pt(m,r),l)})}strip(X[w.r==2?'wall3':'wall'],Q,w.r==2?{color:'#d8cfc4'}:{});
 const gh=[.8,.86,.92][w.r]*U,gw=gh*614/768/2,GQ=[...Array(G)].map((_,i)=>{const a=-Math.PI/2+i/G*2*Math.PI,[x,z]=pt(a,r+.05);return{x0:x-gw,x1:x+gw,z0:z+.03,z1:z+.03,l,h:gh,n:[0,.3,.95],u0:0,u1:1,ks:touch(...pt(a,r),l)}}).sort((a,b)=>a.z0-b.z0);strip(X.arch,GQ)}
const terrace=()=>{for(const{l,o}of tiers)o.position.y=TOP+.003*l+lift(l);
 for(const{g,quads,m}of strips){m.visible=fold>.02;if(!m.visible)continue;const P=g.attributes.position,c=g.attributes.color;const n=quads.length,see=quads.map(q=>Math.min(1,1.4*Math.max(0,...q.ks.map(k=>seen[k].s)))),B=Math.round(n/36);quads.forEach((q,i)=>{const soft=j=>{if(q.h)return see[i];let m=0;for(let d=-B;d<B;d++)m+=see[(j+d+n)%n];return Math.min(see[i],m/2/B)},va=soft(i),vb=soft((i+1)%n),b=TOP+.012+lift(q.l-1),t=b+(q.h?q.h*fold*up[q.l]:lift(q.l)-lift(q.l-1)+q.par*fold*up[q.l]),y=v=>b+(t-b)*Math.min(1,v*1.3);P.setXYZ(i*4,q.x0,b,q.z0);P.setXYZ(i*4+1,q.x1,b,q.z1);P.setXYZ(i*4+2,q.x0,y(vb),q.z0);P.setXYZ(i*4+3,q.x1,y(va),q.z1);for(let j=0;j<4;j++)c.setW(i*4+j,j%2?va:vb)});P.needsUpdate=c.needsUpdate=true}
 for(const o of tags){const v=Math.max(...o.ks.map(k=>seen[k].s));o.m.visible=v>.05&&fold>.5;o.m.material.opacity=Math.min(1,v*1.25)*(fold*2-1);o.m.position.y=TOP+.1+lift(o.l);const on=o.ks.includes(lit)?1:0;o.dz=(o.dz||0)+(on-(o.dz||0))*.12;o.m.position.z=o.z+.36*o.dz/* コマの足もとをかくさない */}};
const nameOf=c=>c?.name||'',tags=[];
for(const[a,b]of all){const c=cells[key(a,b)];if(!c.name)continue;const mates=all.filter(o=>cells[key(...o)].name==c.name),head=mates.find(o=>cells[key(...o)].head)||mates[0];if(head+''!=[a,b])continue;const ps=(mates.length<4?mates:[[a,b]]).map(o=>at(...o)),t=nameOf(c),L=t.length>7?[t.slice(0,Math.ceil(t.length/2)),t.slice(Math.ceil(t.length/2))]:[t],k=document.createElement('canvas'),z=k.getContext('2d'),F='700 44px "Shippori Mincho","Yu Mincho",serif';z.font=F;const w=k.width=Math.ceil(Math.max(...L.map(n=>z.measureText(n).width)))+44,h=k.height=L.length*50+22;z.fillStyle='rgba(251,240,212,.94)';z.beginPath();z.roundRect(3,3,w-6,h-6,10);z.fill();z.strokeStyle='#8a6334';z.lineWidth=3;z.stroke();const pal=c.kind=='castle'?CITY['王都']:city(c);if(pal){z.fillStyle=pal[0];z.fillRect(14,h-15,w-28,6)}z.font=F;z.fillStyle='#43280f';z.textAlign='center';z.textBaseline='middle';L.forEach((n,i)=>z.fillText(n,w/2,31+i*50));
 const tx=new T.CanvasTexture(k);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;const m=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthTest:false,depthWrite:false}));const H=h/72*.3*U*1.15;m.scale.set(H*w/h,H,1);m.renderOrder=6;m.position.set(ps.reduce((n,o)=>n+o.x,0)/ps.length,0,Math.max(...ps.map(o=>o.z))+.42*U);S.add(m);tags.push({m,z:m.position.z,l:lev(a,b),ks:mates.map(o=>key(...o))})}
let lit='';const near=(a,b)=>AX.map(([x,y])=>[a+x,b+y]).filter(c=>open(...c)),open=(a,b)=>!!cells[key(a,b)]?.kind;
const rise=k=>{lit=k;const nb=new Set(near(...un(k)).map(c=>key(...c))),h=at(...un(k));for(const o of pieces){const dz=o.p.z-h.z,t=o.k==k?1:been.has(o.k)?(dz>.3*U&&dz<2.7*U&&Math.abs(o.p.x-h.x)<1.3*U?.04:1):nb.has(o.k)?.13:0;if(t!=o.t){o.t=t;o.w=t==1?o.i*85:0}}};
let still=0,moving=false;const spring=dt=>{moving=fold<1||pieces.some(o=>o.t!=o.x&&(Math.abs(o.v)>.004||Math.abs(o.t-o.x)>.004||o.w>0));for(let i=1;i<4;i++){const t=all.some(c=>lev(...c)>=i&&seen[key(...c)].t)?1:0;up[i]+=(t-up[i])*(1-Math.exp(-dt/420));if(Math.abs(t-up[i])<.003)up[i]=t}let mv=false;for(const k in seen){const c=seen[k],d=c.t-c.s;if(d){c.s=Math.abs(d)<.004?c.t:c.s+d*(1-Math.exp(-dt/330));mv=true}}if(mv)inkDraw();for(let left=Math.min(dt,100);left>0;left-=16){const h=Math.min(16,left)/1000;for(const o of pieces){if(o.w>0){o.w-=h*1000;continue}o.v+=((o.t-o.x)*150-o.v*(o.t==1?12:20))*h;o.x+=o.v*h}}
 for(const o of pieces){o.b=(o.b||0)+((o.k==lit?1:0)-(o.b||0))*(1-Math.exp(-dt/170));const e=o.x*fold,c=Math.max(0,Math.min(1,e));o.m.rotation.x=-(1-e)*(Math.PI/2-.015);const v=seen[o.k].s;o.m.visible=v>.02&&!(tt>(o.m.position.x>0?890:600));o.m.scale.setScalar((.52+.48*c)*(1+.17*o.b));o.m.material.opacity=(.5+.5*Math.min(1,c*2.2))*Math.min(1,v*1.3);o.m.castShadow=c>.08&&o.big;o.m.position.y=o.y+lift(o.l)}terrace();};
let pawn;{/* 紙人形：絵のまわりに白い紙のふち */
 const im=(()=>{const m=X.nacht.image,c=document.createElement('canvas');c.width=350;c.height=490;const z=c.getContext('2d');z.imageSmoothingQuality='high';z.drawImage(m,-21,0,392,490);return c})(),w=im.width,h=im.height,e=9,c=document.createElement('canvas'),o=document.createElement('canvas');c.width=o.width=w;c.height=o.height=h;const g=c.getContext('2d'),z=o.getContext('2d');z.drawImage(im,0,0,w,h,0,0,w,h);z.globalCompositeOperation='source-in';z.fillStyle='#f6ead0';z.fillRect(0,0,w,h);for(let i=0;i<20;i++)g.drawImage(o,Math.cos(i*.314)*e,Math.sin(i*.314)*e);g.drawImage(im,0,0,w,h,0,0,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
 const p=at(...here),PG=pawn=new T.Group();PG.position.copy(p);PG.scale.setScalar(Math.min(1,Z0*1.12));S.add(PG);const b=new T.Mesh(new T.CylinderGeometry(.17,.2,.07,28),brass);b.position.set(0,.035,.3);b.castShadow=true;PG.add(b);const m=new T.Mesh(new T.PlaneGeometry(.8*350/490,.8),M(t,{alphaTest:.45,side:T.DoubleSide,emissive:'#fff0dc',emissiveMap:t,emissiveIntensity:.14}));m.position.set(0,.45,.3);m.castShadow=true;PG.add(m);pop.push([b,2100],[m,2100])}
const V=(...a)=>new T.Vector3(...a),home={p:V(),l:V()},eye=pawn.position.clone();
/* カメラ：コマのあとを、ゆっくり追う。まだ地図の一部しか見えないので、見本より近くから見る */const ZOOM=.6;
const follow=k=>{eye.lerp(pawn.position,k);const f=Math.min(1,Z0*1.0),g=1-(1-.72)*f;home.l.set(eye.x*g,TOP+.35*f+(eye.y-TOP)*.6,eye.z*g-.25*f);home.p.set(eye.x*(g-.1),TOP+6.9*f,eye.z*g+8.1*f);home.l.lerp(eye,.45);home.p.sub(home.l).multiplyScalar(ZOOM).add(home.l)};follow(1);
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
const A3=V(),B3=V();
let asp=1,baseFov=42;const cp=home.p.clone(),cl=home.l.clone();
function size(){const w=innerWidth,h=innerHeight;asp=w/h;R.setSize(w,h);cam.aspect=asp;baseFov=asp<1.5?Math.min(72,40*1.5/asp):40;still=0}
let mode='rest';const seenGoal=()=>{for(const k in seen)seen[k].t=been.has(k)?1:shown(k)?.5:0},shown=k=>been.has(k)||near(...un(k)).some(c=>been.has(key(...c)));
const TURN=1450,NP=8,PL=W/2,SEG=18;let tt=0;const leaves=[];
{const fr=(m,uv)=>{const u=m.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,uv+u.getX(i)*.5)};for(let i=0;i<=NP;i++){const g=new T.PlaneGeometry(PL,D,SEG,1);fr(g,.5);const o=new T.Group(),pm=M(X.paper,{side:T.DoubleSide,color:'#fff8ea'});if(i){o.add(new T.Mesh(g,pm))}else{o.add(new T.Mesh(g,M(bt)));o.add(new T.Mesh(g,ink()));o.add(new T.Mesh(g,M(X.paper,{side:T.BackSide,color:'#fff8ea'})))}o.children.forEach(m=>{m.receiveShadow=true;m.castShadow=i>0&&i<NP});o.userData.g=g;o.visible=false;S.add(o);leaves.push(o)}}
/* 倒れた町の写し：いちばん上の頁（左は めくれる紙のうら、右は ねたままの紙）にはる */
const photoM=[0,1].map(()=>new T.MeshBasicMaterial({toneMapped:false,color:'#fff'}));{const g=leaves[NP-1].userData.g,b=new T.BufferGeometry();b.setIndex(g.index);b.setAttribute('position',g.attributes.position);const u=g.attributes.uv.clone();for(let i=0;i<u.count;i++)u.setX(i,1-u.getX(i));b.setAttribute('uv',u);photoM[0].side=T.BackSide;for(const[l,m]of[[NP-1,new T.Mesh(b,photoM[0])],[NP,new T.Mesh(leaves[NP].userData.g,photoM[1])]]){m.visible=false;m.renderOrder=1;m.frustumCulled=false;photoM.push(m);leaves[l].add(m)}for(const m of photoM.slice(0,2)){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1}}
const setPhoto=c=>{const old=photoM[0].map;old?.dispose();let t=null;if(c){t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8}for(const m of photoM.slice(0,2)){m.map=t;m.needsUpdate=true}for(const m of photoM.slice(2))m.visible=!!t};
const turnPose=()=>{const f=ease(tt/280);fold=1-f;for(const [o] of pop){o.visible=f<1;o.scale.y=Math.max(.001,1-f)}
 leaves.forEach((o,i)=>{const u=i==NP?0:Math.max(0,Math.min(1,(tt-230-i*95)/470));o.visible=tt>230;const p=o.userData.g.attributes.position,b=TOP+.012+(u<.5?(NP-i):i)*.006;let x=0,y=b;for(let k=0;k<=SEG;k++){if(k){const a=Math.PI*ease(u*1.4-.4*(k-.5)/SEG);x+=Math.cos(a)*PL/SEG;y+=Math.sin(a)*PL/SEG}for(const row of [0,1])p.setXYZ(row*(SEG+1)+k,x,y,(row?.5:-.5)*D)}p.needsUpdate=true;o.userData.g.computeVertexNormals()});
 const k=W/44,tan=Math.tan(75*Math.PI/360),D0=Math.max(24.5/(tan*asp),16.25/tan)*1.08*k,q=38*Math.PI/180,c=ease(tt/1300);B3.set(0,TOP,0);A3.set(0,TOP+Math.sin(q)*D0,Math.cos(q)*D0);cp.lerpVectors(home.p,A3,c);cl.lerpVectors(home.l,B3,c);cam.fov=T.MathUtils.lerp(baseFov,75,c)};
const route=(a,b)=>{const from={[key(...a)]:null},q=[a];while(q.length){const n=q.shift();if(key(...n)==key(...b)){const L=[];for(let k=n;k&&key(...k)!=key(...a);k=from[key(...k)])L.unshift(k);return L}for(const m of near(...n))if(!(key(...m) in from)&&shown(key(...m))){from[key(...m)]=n;q.push(m)}}return null};

/* コマ：えらんだマスまで、となりのマスをつたって歩く */
let path=[],hop=0,from=pawn.position.clone(),arrived=()=>{},turned=()=>{},shut=false;
const goTo=k=>{if(mode!='board')return false;if(k==key(...here)){arrived(k);return true}const r=route(here,un(k));if(!r)return false;if(o.calm){here=un(k);pawn.position.copy(at(...here));rise(k);arrived(k);return true}path=r;hop=0;from=pawn.position.clone();mode='walk';return true};
/* さわった所のマス。高い段から順に見る */
const rc=new T.Raycaster(),flat=new T.Plane(V(0,1,0),-TOP),pick=(x,y,ks)=>{rc.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),cam);for(let l=3;l>=0;l--){flat.constant=-(TOP+lift(l));const h=rc.ray.intersectPlane(flat,V());if(!h)continue;let best=null,bd=U*1.05;for(const k of ks){const c=un(k);if(lev(...c)!=l)continue;const p=at(...c),d=Math.hypot(p.x-h.x,p.z-h.z);if(d<bd){bd=d;best=k}}if(best)return best}return null};
const gl=document.createElement('canvas');gl.width=gl.height=128;{const z=gl.getContext('2d'),g=z.createRadialGradient(64,64,8,64,64,62);g.addColorStop(0,'rgba(255,226,150,.85)');g.addColorStop(.6,'rgba(255,214,120,.4)');g.addColorStop(1,'rgba(255,214,120,0)');z.fillStyle=g;z.fillRect(0,0,128,128)}
/* 行ける所の、うすい光。指やカーソルの先は明るく */
const gt=new T.CanvasTexture(gl),spots=o.sections.map(k=>{const m=new T.Mesh(new T.PlaneGeometry(U*2.1,U*2.1),new T.MeshBasicMaterial({map:gt,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.visible=false;S.add(m);return{k,m}});let ways=new Set(),hot='';
let last=0,sp=0;const frame1=dt=>{sp+=dt;cam.fov=baseFov;
 if(mode=='walk'){hop+=dt/360;const p=at(...path[0]),u=Math.min(1,hop);pawn.position.lerpVectors(from,p,ease(u));pawn.position.y+=Math.sin(u*Math.PI)*.32;if(u>.62&&lit!=key(...path[0]))rise(key(...path[0]));if(u==1){here=path.shift();from=pawn.position.copy(p).clone();hop=0;if(!path.length){mode='board';arrived(key(...here))}}}
 if(mode=='turn'){tt=Math.min(TURN,tt+Math.min(dt,50));turnPose();if(tt==TURN){mode='wait';turned()}}else if(mode=='wait')turnPose();
 if(mode=='back'){tt=Math.max(0,tt-Math.min(dt,40)*.95);turnPose();if(!tt){mode='board';setPhoto(null);turned()}}
 if(mode=='board'||mode=='walk'){fold=1;follow(1-Math.exp(-dt/420));const k=1-Math.exp(-dt/260);cp.lerp(home.p,k);cl.lerp(home.l,k)}if(mode!='walk')pawn.position.y=at(...here).y;spring(dt);
 for(const s of spots){const p=at(...un(s.k));s.m.visible=ways.has(s.k)&&mode=='board'&&s.k!=key(...here);s.m.position.set(p.x,p.y+.002,p.z);s.m.material.opacity=s.k==hot?1:.42+.16*Math.sin(sp/520)}
 if(mode!='board'||moving)still=0;else still++;R.shadowMap.needsUpdate=still<6;cam.position.copy(cp);cam.updateProjectionMatrix();cam.lookAt(cl);R.render(S,cam)};
const tick=n=>{if(shut||mode=='rest')return;requestAnimationFrame(tick);const dt=Math.min(100,n-last);last=n;if(dt>0)frame1(dt)};
/* はじめに一度だけ描いて、紙と光を先に用意しておく（めくり始めをなめらかに） */
seenGoal();for(const k in seen)seen[k].s=seen[k].t;inkDraw();rise(key(...here));size();await breath();tt=700;turnPose();R.shadowMap.needsUpdate=true;R.render(S,cam);tt=0;turnPose();
return{canvas:R.domElement,size,goTo,here:()=>key(...here),mode:()=>mode,
 /** コマをこのマスに置いて、本編の倒れた頁（写し）から、頁をめくりもどして地図を出す @param {string} k @param {HTMLCanvasElement|null} photo @param {string[]} go 行ける節のマス @param {string[]} was 行ったことのある節のマス @param {()=>void} done */
 open(k,photo,go,was,done){here=un(k);for(const w of[k,...was])been.add(w);ways=new Set(go);pawn.position.copy(at(...here));from=pawn.position.clone();seenGoal();for(const i in seen)seen[i].s=seen[i].t;inkDraw();rise(k);for(const p of pieces){p.x=p.t;p.w=0;p.v=0}for(let i=1;i<4;i++)up[i]=all.some(c=>lev(...c)>=i&&seen[key(...c)].t)?1:0;pawn.position.y=at(...here).y;follow(1);cp.copy(home.p);cl.copy(home.l);setPhoto(photo);tt=TURN;turned=done;mode='back';if(o.calm)tt=1;size();turnPose();last=performance.now();frame1(1);requestAnimationFrame(tick)},
 /** このマスへ行った事にする（地図がはっきり出る） @param {string} k */
 mark(k){been.add(k);seenGoal();rise(k)},
 /** 頁をめくって、白い頁になる @param {()=>void} done */
 leave(done){tt=o.calm?TURN-1:0;turned=done;mode='turn'},
 rest(){mode='rest'},onArrive(/** @type {(k:string)=>void} */f){arrived=f},pick:(x,y)=>pick(x,y,[...ways]),hot(k){hot=k||''},
 /** えらべるマスのうち、画面で その向きにいちばん近い所 @param {number} dx @param {number} dy */
 toward(dx,dy){const p=V().copy(at(...here)).project(cam);let best=null,bd=9;for(const k of ways){if(k==key(...here))continue;const q=V().copy(at(...un(k))).project(cam),x=(q.x-p.x)*asp,y=p.y-q.y,d=Math.hypot(x,y),c=(x*dx+y*dy)/d;if(c>.35&&d*(2-c)<bd){bd=d*(2-c);best=k}}return best},
 cost(n=20){const g=R.getContext(),b=new Uint8Array(4),t=performance.now();for(let i=0;i<n;i++){R.render(S,cam);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,b)}return[(performance.now()-t)/n,R.info.render.calls]},
 dispose(){shut=true;S.traverse(m=>{m.geometry?.dispose();for(const q of[].concat(m.material||[])){q.map?.dispose();q.alphaMap?.dispose();q.dispose()}});R.dispose();R.forceContextLoss()}};
}
