// Drawing only: reads the world, never changes it.
'use strict';
const sea=document.getElementById('sea'),g=sea.getContext('2d');
const cam={x:0,y:0,z:2.4,want:2.4,whole:false};
const SHAPES=LANDS.map(l=>{const p=new Path2D();l.pts.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();return{p,box:l.box}});
// fixed scenery: trees on land, waves at sea
const TREES=[];{let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<9000&&TREES.length<2600;i++){const x=r()*MAPW,y=r()*MAPH;if(isLand(x,y)&&isLand(x+9,y)&&isLand(x-9,y)&&isLand(x,y+9)&&isLand(x,y-9)&&x>9&&y>9&&x<MAPW-9&&y<MAPH-9)TREES.push([x,y,2.5+r()*4,r()])}TREES.sort((a,b)=>a[1]-b[1])}
const HOUSES={}; // each town's plots, nearest the harbour first
function plots(t){if(HOUSES[t.id])return HOUSES[t.id];const out=[];let s=t.id.length*7919+t.name.charCodeAt(1);const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<4000&&out.length<110;i++){const a=r()*6.28,d=3+Math.sqrt(i)*.75,x=t.x+Math.cos(a)*d,y=t.y+Math.sin(a)*d;if(!isLand(x,y)||Math.hypot(x-t.ax,y-t.ay)<9||out.some(o=>Math.hypot(o[0]-x,o[1]-y)<4.2))continue;out.push([x,y,r()])}
  return HOUSES[t.id]=out}
const seen=(x,y,pad)=>Math.abs(x-cam.x)<innerWidth/2/cam.z+pad&&Math.abs(y-cam.y)<innerHeight/2/cam.z+pad;
const toMap=(px,py)=>[(px-innerWidth/2)/cam.z+cam.x,(py-innerHeight/2)/cam.z+cam.y];
const fitZoom=()=>Math.min(innerWidth/MAPW,(innerHeight-60)/MAPH);

function resize(){const r=Math.min(2,devicePixelRatio||1);sea.width=innerWidth*r;sea.height=innerHeight*r}
addEventListener('resize',resize);resize();

function drawVessel(W,s,scale){
  const c=CLASSES[s.cls],L=(c.len*.28+4)*scale,B=(c.beam*.3+1.5)*scale,wind=windAt(W,s.x,s.y).dir,rel=wrap(wind-s.h);
  g.save();g.translate(s.x,s.y);g.rotate(s.h);
  if(s.v>2){g.strokeStyle='rgba(235,252,252,.55)';g.lineWidth=.9*scale;g.beginPath();g.moveTo(L*.2,-B*.5);g.lineTo(-L*.6-s.v*.7,-B*1.1);g.moveTo(L*.2,B*.5);g.lineTo(-L*.6-s.v*.7,B*1.1);g.stroke()}
  g.fillStyle='rgba(4,50,60,.3)';g.beginPath();g.ellipse(-1*scale,2*scale,L*.55,B*.6,0,0,7);g.fill();
  g.fillStyle=s.kind==='me'?'#8a4b22':s.kind==='pirate'?'#2b2322':'#6d4a30';g.beginPath();g.moveTo(L*.6,0);g.quadraticCurveTo(L*.2,-B*.75,-L*.5,-B*.4);g.lineTo(-L*.5,B*.4);g.quadraticCurveTo(L*.2,B*.75,L*.6,0);g.fill();
  g.fillStyle='#c99b62';g.fillRect(-L*.4,-B*.2,L*.7,B*.4);
  const brace=clamp(rel*.5,-.9,.9),sheet=s.kind==='mail'?'#ffffff':s.kind==='pirate'?'#3a3435':s.kind==='me'?'#fff6dc':'#ecdcc0';
  if(s.sail)for(const m of c.masts===1?[.08]:c.masts===2?[.24,-.18]:[.3,0,-.3]){g.save();g.translate(L*m,0);g.rotate(brace);const w=B*(s.sail===2?1.9:1.3);g.fillStyle=sheet;g.beginPath();g.moveTo(0,-w/2);g.quadraticCurveTo(L*.24,0,0,w/2);g.quadraticCurveTo(L*.06,0,0,-w/2);g.fill();g.restore()}
  g.translate(-L*.5,0);g.rotate(rel);g.fillStyle={me:'#d8432f',mail:'#2a6fd0',pirate:'#111',rival:'#ffd24a'}[s.kind];g.fillRect(0,-1*scale,6*scale,2.4*scale);
  g.restore()}

function label(text,x,y,size,col='#fff',align='center'){const k=1/cam.z;g.font=`800 ${size*k}px Alegreya,Georgia,serif`;g.textAlign=align;g.lineWidth=4*k;g.lineJoin='round';g.strokeStyle='rgba(5,52,62,.75)';g.strokeText(text,x,y);g.fillStyle=col;g.fillText(text,x,y)}
const moodCol=m=>m<.42?'#e8604c':m<.55?'#ffd24a':'#7be0a4';

function draw(W,now,hover){
  const r=Math.min(2,devicePixelRatio||1),w=innerWidth,h=innerHeight,m=W.me;
  const target=cam.whole?fitZoom():cam.want;cam.z+=(target-cam.z)*.12;
  const cx=cam.whole?MAPW/2:clamp(m.x,Math.min(MAPW/2,w/2/cam.z),Math.max(MAPW/2,MAPW-w/2/cam.z)),cy=cam.whole?MAPH/2-25/cam.z:clamp(m.y,Math.min(MAPH/2,h/2/cam.z-50/cam.z),Math.max(MAPH/2,MAPH-h/2/cam.z));
  cam.x+=(cx-cam.x)*.14;cam.y+=(cy-cam.y)*.14;
  g.setTransform(r,0,0,r,0,0);g.fillStyle='#0d7f8c';g.fillRect(0,0,w,h);
  g.translate(w/2,h/2);g.scale(cam.z,cam.z);g.translate(-cam.x,-cam.y);
  const lands=SHAPES.filter(s=>s.box[2]>cam.x-w/2/cam.z-60&&s.box[0]<cam.x+w/2/cam.z+60&&s.box[3]>cam.y-h/2/cam.z-60&&s.box[1]<cam.y+h/2/cam.z+60);
  g.lineJoin='round';
  for(const[width,col]of[[64,'#158c97'],[38,'#239ea5'],[18,'#45b8b6'],[7,'#f3dfa8']]){g.strokeStyle=col;g.lineWidth=width;for(const s of lands)g.stroke(s.p)}
  // wind streaks run the way the wind blows
  if(cam.z>.8){const S=34,o=now*.006*W.wstr,ox=Math.cos(W.wind)*o,oy=Math.sin(W.wind)*o,X=w/2/cam.z,Y=h/2/cam.z;g.strokeStyle='rgba(225,250,250,.3)';g.lineWidth=.8;g.beginPath();
    for(let i=Math.floor((cam.x-X-ox)/S);i<=(cam.x+X-ox)/S;i++)for(let j=Math.floor((cam.y-Y-oy)/S);j<=(cam.y+Y-oy)/S;j++){const n=Math.abs(Math.sin(i*12.99+j*78.23)*43758.5)%1,x=i*S+ox+n*S,y=j*S+oy+(n*7%1)*S,l=4+7*n;g.moveTo(x,y);g.lineTo(x+Math.cos(W.wind)*l,y+Math.sin(W.wind)*l)}g.stroke()}
  g.fillStyle='#57a04b';for(const s of lands)g.fill(s.p);
  if(cam.z>.7)for(const[x,y,s,k]of TREES)if(seen(x,y,10)){g.fillStyle='rgba(20,70,40,.35)';g.beginPath();g.ellipse(x-1.5,y+s*.5,s,s*.6,0,0,7);g.fill();g.fillStyle=k<.5?'#2f7d3f':'#3f8f45';g.beginPath();g.arc(x,y,s*.8,0,7);g.fill();g.fillStyle='#6fb757';g.beginPath();g.arc(x+s*.22,y-s*.25,s*.38,0,7);g.fill()}
  for(const t of W.towns){if(!seen(t.x,t.y,60))continue;
    const n=clamp(Math.round(t.pop/170),4,110);
    if(cam.z>.7){g.strokeStyle='#8b6239';g.lineWidth=2.4;g.beginPath();g.moveTo(t.x+(t.ax-t.x)*.1,t.y+(t.ay-t.y)*.1);g.lineTo(t.ax+(t.x-t.ax)*.25,t.ay+(t.y-t.ay)*.25);g.stroke();
      for(const[x,y,k]of plots(t).slice(0,n)){g.fillStyle='rgba(12,43,51,.3)';g.fillRect(x-2.2,y-.6,4.4,3);g.fillStyle='#fff4e0';g.fillRect(x-1.7,y-1,3.4,2.8);g.fillStyle=k<.75?'#d8543c':'#b8432f';g.fillRect(x-2,y-2.1,4,1.9)}}
    else{g.fillStyle='#fff';g.beginPath();g.arc(t.x,t.y,(4+Math.sqrt(t.pop)/18)/cam.z,0,7);g.fill();g.fillStyle='#d8432f';g.beginPath();g.arc(t.x,t.y,(2.5+Math.sqrt(t.pop)/18)/cam.z,0,7);g.fill()}}
  if(m.auto&&m.route&&!m.port){g.setLineDash([6/cam.z,7/cam.z]);g.strokeStyle='#fff2b8';g.lineWidth=2/cam.z;g.beginPath();g.moveTo(m.x,m.y);m.route.slice(m.leg||0).forEach(p=>g.lineTo(...p));g.stroke();g.setLineDash([])}
  else if(m.course!=null&&!m.port){g.setLineDash([4/cam.z,6/cam.z]);g.strokeStyle='#fff2b8';g.lineWidth=2/cam.z;g.beginPath();g.moveTo(m.x,m.y);g.lineTo(m.x+Math.cos(m.course)*120/cam.z,m.y+Math.sin(m.course)*120/cam.z);g.stroke();g.setLineDash([])}
  const sc=cam.z<.9?clamp(.8/cam.z,1,3):1;
  for(const s of W.ships)if(!s.port&&seen(s.x,s.y,30))drawVessel(W,s,sc);
  if(cam.whole){g.strokeStyle='#ffd24a';g.lineWidth=3/cam.z;g.beginPath();g.arc(m.x,m.y,17/cam.z,0,7);g.stroke()}
  drawVessel(W,m,sc*1.12);
  for(const q of W.squalls){if(!seen(q.x,q.y,q.r+20))continue;const a=clamp(q.life/6,0,1);
    for(let i=0;i<9;i++){const b=i*2.4+now*.0002,d=q.r*(.15+.6*(i%3)/2);g.fillStyle=`rgba(52,70,80,${.2*a})`;g.beginPath();g.arc(q.x+Math.cos(b)*d,q.y+Math.sin(b)*d,q.r*.45,0,7);g.fill()}
    g.strokeStyle=`rgba(215,235,240,${.35*a})`;g.lineWidth=.8;g.beginPath();for(let i=0;i<40;i++){const b=i*2.4,d=q.r*Math.sqrt(i/40),y=(now*.09+i*13)%14;g.moveTo(q.x+Math.cos(b)*d,q.y+Math.sin(b)*d+y);g.lineTo(q.x+Math.cos(b)*d-2,q.y+Math.sin(b)*d+y+7)}g.stroke()}
  for(const t of W.towns)if(seen(t.x,t.y,80)){const up=t.y<=t.ay?-1:1,k=1/cam.z,off=(cam.z>.7?30:0)+18*k;label(t.name,t.x,t.y+up*off+(up>0?8*k:0),cam.whole?17:22);}
  if(hover&&!hover.port)label(hover.kind==='mail'?`${hover.ship}, carrying news`:hover.kind==='pirate'?`${hover.name}, pirate ${CLASSES[hover.cls].name}, ${CLASSES[hover.cls].total} guns`:`${hover.name}, ${CLASSES[hover.cls].name}: ${cargoText(hover)}`,hover.x,hover.y-22/cam.z,16,'#fff2b8')}
const cargoText=s=>{const c=GOOD.filter(k=>s.cargo[k]).sort((a,b)=>s.cargo[b].n-s.cargo[a].n);return c.length?c.slice(0,3).map(k=>`${s.cargo[k].n} ${GOODS[k].name.toLowerCase()}`).join(', '):'empty'};

const roseC=document.getElementById('rose').getContext('2d');
function drawRose(W){const c=roseC,m=W.me,w=windAt(W,m.x,m.y),R=104,eye=w.dir+Math.PI,e=RIGS[CLASSES[m.cls].rig].eye/1.3*D;
  c.setTransform(1,0,0,1,120,120);c.clearRect(-120,-120,240,240);c.fillStyle='#0f5a67';c.beginPath();c.arc(0,0,R,0,7);c.fill();
  c.fillStyle='#d8432f99';c.beginPath();c.moveTo(0,0);c.arc(0,0,R,eye-e,eye+e);c.fill();
  c.fillStyle='#fff';c.font='700 20px "Alegreya Sans",sans-serif';c.textAlign='center';c.textBaseline='middle';for(const[t,x,y]of[['N',0,-86],['E',88,0],['S',0,88],['W',-88,0]])c.fillText(t,x,y);
  c.save();c.rotate(w.dir);c.strokeStyle=c.fillStyle='#9fe6f0';c.lineWidth=7;c.beginPath();c.moveTo(-R,0);c.lineTo(-66,0);c.stroke();c.beginPath();c.moveTo(-46,0);c.lineTo(-70,-13);c.lineTo(-70,13);c.fill();c.restore();
  c.save();c.rotate(m.h);c.fillStyle='#ffd24a';c.beginPath();c.moveTo(46,0);c.lineTo(-28,-17);c.lineTo(-18,0);c.lineTo(-28,17);c.fill();c.restore()}
function pointName(W){const m=W.me,w=windAt(W,m.x,m.y),d=angleOff(W,m.h,w.dir)/D*1.3,eye=RIGS[CLASSES[m.cls].rig].eye;return d<eye?'Into the wind':d<eye+22?'Close hauled':d<118?'Beam reach':d<165?'Broad reach':'Running'}

// A picture of the town from the harbour. It fills up as people arrive.
function drawTown(cv,t){
  const r=Math.min(2,devicePixelRatio||1),w=cv.clientWidth,h=cv.clientHeight;if(!w)return;cv.width=w*r;cv.height=h*r;const c=cv.getContext('2d');c.scale(r,r);
  let s=t.name.length*7919+t.name.charCodeAt(0)*31;const R=()=>(s=(s*16807)%2147483647)/2147483647;
  let a=c.createLinearGradient(0,0,0,h);a.addColorStop(0,'#3fa9c4');a.addColorStop(1,'#d9f1e4');c.fillStyle=a;c.fillRect(0,0,w,h);
  c.fillStyle='#ffffffb0';for(let i=0;i<5;i++){const x=R()*w,y=h*(.12+R()*.25);for(let j=0;j<4;j++){c.beginPath();c.ellipse(x+j*22,y-(j%2)*7,26,11,0,0,7);c.fill()}}
  const hill=(y,amp,col)=>{const p=R()*6;c.fillStyle=col;c.beginPath();c.moveTo(0,h);for(let x=0;x<=w+20;x+=20)c.lineTo(x,h*y-Math.sin(x/170+p)*amp-Math.sin(x/61+p*2)*amp*.3);c.lineTo(w,h);c.fill();return x=>h*y-Math.sin(x/170+p)*amp-Math.sin(x/61+p*2)*amp*.3};
  hill(.5,h*.13,'#7fbf9a');const top=hill(.66,h*.09,'#4d9a55');
  const n=clamp(Math.round(t.pop/90),8,190),mid=w*.58,H=[];
  for(let i=0;i<190;i++){const d=(R()-.5)*(R()+.35),x=mid+d*w*.85*Math.min(1,.35+i/110),k=R(),q=R();if(i<n)H.push([x,top(x)+(.12+k*.88)*(h*.88-top(x)),q,k])}
  H.sort((p,q)=>p[1]-q[1]);
  for(const[x,y,q,k]of H){const f=.6+k*.55,W=(15+q*12)*f,T=(11+q*(t.pop>6000?20:7))*f;c.fillStyle='#fff3dc';c.fillRect(x-W/2,y-T,W,T);c.fillStyle='#e0cba8';c.fillRect(x+W*.2,y-T,W*.3,T);c.fillStyle=q<.7?'#d8543c':'#a93d2c';c.beginPath();c.moveTo(x-W*.6,y-T);c.lineTo(x-W*.3,y-T-7*f);c.lineTo(x+W*.3,y-T-7*f);c.lineTo(x+W*.6,y-T);c.fill();c.fillStyle='#40606a';c.fillRect(x-W*.25,y-T*.65,2.6*f,3.6*f);c.fillRect(x+W*.02,y-T*.65,2.6*f,3.6*f)}
  if(t.pop>3000){const x=mid-w*.03,y=h*.74;c.fillStyle='#fffaf0';c.fillRect(x-9,y-58,18,58);c.fillRect(x,y-26,40,26);c.fillStyle='#b8432f';c.beginPath();c.moveTo(x-12,y-58);c.lineTo(x,y-82);c.lineTo(x+12,y-58);c.fill();c.fillRect(x+9,y-32,33,7);c.fillStyle='#40606a';c.beginPath();c.arc(x,y-46,4,0,7);c.fill()}
  if(t.pop>6000){const x=w*.88,y=h*.86;c.fillStyle='#b9ab92';c.fillRect(x-70,y-34,140,40);for(let i=0;i<8;i++)c.fillRect(x-70+i*18.6,y-41,10,8);c.fillStyle='#2c3f46';for(let i=0;i<5;i++)c.fillRect(x-52+i*25,y-20,9,7);c.fillStyle='#07424d';c.fillRect(x,y-78,2.5,40);c.fillStyle='#ffd24a';c.fillRect(x+2,y-78,24,13)}
  c.fillStyle='#8b6239';c.fillRect(mid-w*.24,h*.86,w*.5,5);for(let i=0;i<16;i++)c.fillRect(mid-w*.24+i*w*.033,h*.86,3,16);
  a=c.createLinearGradient(0,h*.88,0,h);a.addColorStop(0,'#239ea5');a.addColorStop(1,'#0d7f8c');c.fillStyle=a;c.fillRect(0,h*.9,w,h*.1)}
