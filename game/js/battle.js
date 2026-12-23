// The sea battle from step 1, unchanged in how it sails and fights. It now takes its ships from the trading game,
// starts hulls, sails and crews as they are, and reports how it ended: won, away, captured or sunk.
'use strict';
const Battle=(()=>{
const AMMO={round:{name:'Round shot',range:340,hull:5,sail:1,crew:.4,col:'#111'},
chain:{name:'Chain shot',range:230,hull:1,sail:5.5,crew:.3,col:'#555'},
grape:{name:'Grape shot',range:170,hull:.8,sail:.8,crew:2.6,col:'#444'}};
const SAILS=['Furled','Battle sails','Full sail'],SAILF=[0,.65,1];
let G=null,keys={},done=null;

function ship(cls,x,y,h,ai,from){const c=CLASSES[cls];return{cls,x,y,h,ai,v:c.max*.4,sail:2,hull:c.hull*(from.hull??1),sails:100*(from.sails??1),crew:from.crew,crew0:from.crew,ammo:'round',load:[1,1],course:null,tack:1,tackT:0,flash:0}}
function newGame(me,foe,wind,aim){
  const w=wind,across=w+Math.PI/2;
  G={wind:w,wbase:w,wstr:1,t:0,paused:false,speed:1,balls:[],puffs:[],over:null,aim,note:'',noteT:0,
    ships:[ship(me.cls,-Math.cos(across)*260,-Math.sin(across)*260,across-.3,false,me),
           ship(foe.cls,Math.cos(across)*260,Math.sin(across)*260,across+Math.PI+.3,true,foe)]};
}
// angle off the eye of the wind: 0 = bow straight into it
const offWind=h=>Math.abs(wrap(h-(G.wind+Math.PI)));
const eyeOf=s=>RIGS[CLASSES[s.cls].rig].eye*D;
function pointName(a,eye){const d=a/D;return a<eye?'In irons':a<eye+22*D?'Close hauled':d<110?'Beam reach':d<160?'Broad reach':'Running'}

function sailShip(s,turn,dt){
  const c=CLASSES[s.cls],off=offWind(s.h),eyeA=eyeOf(s);
  const target=c.max*polar(off,RIGS[c.rig].polar)*G.wstr*SAILF[s.sail]*(.25+.75*s.sails/100);
  const k=target>s.v?.3:(off<eyeA&&s.sail?.16:.35);
  s.v+=(target-s.v)*Math.min(1,k*dt);
  const irons=off<eyeA+3*D&&s.v<8;
  const rudder=irons?.5:.25+.75*clamp(s.v/(c.max*.5),0,1);
  s.h=wrap(s.h+turn*c.turn*D*rudder*dt);
  s.v*=1-Math.abs(turn)*.04*dt;
  const drift=irons?9:3+(s.sail?3:0);
  s.x+=(Math.cos(s.h)*s.v+Math.cos(G.wind)*drift*G.wstr)*dt;
  s.y+=(Math.sin(s.h)*s.v+Math.sin(G.wind)*drift*G.wstr)*dt;
}
// which way to turn for a wanted heading; too slow to tack means wear round downwind
function helm(s,want){
  let d=wrap(want-s.h);
  const eye=wrap(G.wind+Math.PI-s.h);
  if(Math.sign(eye)===Math.sign(d)&&Math.abs(eye)<Math.abs(d)&&s.v<CLASSES[s.cls].max*.45&&offWind(s.h)>eyeOf(s)+2*D)d-=Math.sign(d)*2*Math.PI;
  return clamp(d*4,-1,1);
}
function fire(s,side){ // side 0 = port (left), 1 = starboard
  if(s.load[side]<1||G.over)return;
  const c=CLASSES[s.cls],a=AMMO[s.ammo],dir=s.h+(side?1:-1)*Math.PI/2;
  s.load[side]=0;
  for(let i=0;i<c.guns;i++){
    const along=(i/(c.guns-1)-.5)*c.len*.7,ang=dir+rnd(-.055,.055)*(s.ai?G.aim:1),sp=rnd(390,440);
    const x=s.x+Math.cos(s.h)*along+Math.cos(dir)*c.beam/2,y=s.y+Math.sin(s.h)*along+Math.sin(dir)*c.beam/2;
    G.balls.push({x,y,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp,left:a.range*rnd(.9,1.08),ammo:s.ammo,from:s.ai?1:0,wait:rnd(0,.18)});
    G.puffs.push({x,y,r:4,a:.8,col:'230,230,220'});
  }
}
function note(t){G.note=t;G.noteT=2.5}
function hit(t,b){
  const a=AMMO[b.ammo],c=CLASSES[t.cls];
  const rake=Math.abs(Math.cos(Math.atan2(b.vy,b.vx)-t.h))>.82?2:1;
  t.hull=Math.max(0,t.hull-a.hull*rake);t.sails=Math.max(0,t.sails-a.sail*rake*46/c.len);
  t.crew=Math.max(0,t.crew-a.crew*rake*rnd(.3,1.7));t.flash=.25;
  if(rake>1&&!b.from)note('Raking fire!');
  G.puffs.push({x:b.x,y:b.y,r:3,a:1,col:'255,170,60'});
}
function think(s,p,dt){
  const c=CLASSES[s.cls],dx=p.x-s.x,dy=p.y-s.y,dist=Math.hypot(dx,dy),bear=Math.atan2(dy,dx);
  s.ammo=dist<140&&p.crew>CLASSES[p.cls].crew*.4?'grape':'round';
  let want;s.tackT-=dt;
  if(dist>270){want=bear}
  else{ // present a broadside, on whichever side is easier to sail
    const opts=[bear+Math.PI/2,bear-Math.PI/2].map(h=>({h,cost:Math.abs(wrap(h-s.h))+(offWind(h)<eyeOf(s)+6*D?3:0)}));
    want=opts.sort((a,b)=>a.cost-b.cost)[0].h;
    if(dist>190)want=wrap(want+wrap(bear-want)*.3);
  }
  if(offWind(want)<eyeOf(s)+10*D){
    const eye=G.wind+Math.PI;
    if(s.tackT<=0){s.tack=wrap(want-eye)>=0?1:-1;s.tackT=9}
    want=eye+s.tack*(eyeOf(s)+12*D);
  }
  s.sail=dist<200?1:2;
  for(const side of[0,1]){
    const off=Math.abs(wrap(bear-(s.h+(side?1:-1)*Math.PI/2)));
    if(off<Math.atan2(CLASSES[p.cls].len*.45,dist)+.04&&dist<AMMO[s.ammo].range*.92)fire(s,side);
  }
  return helm(s,want);
}
function step(dt){
  if(!G||G.over)return;
  G.t+=dt;G.noteT-=dt;
  G.wind=wrap(G.wbase+Math.sin(G.t/47)*.45+Math.sin(G.t/19)*.12);
  G.wstr=1+Math.sin(G.t/31)*.18+Math.sin(G.t/7)*.06;
  const[me,them]=G.ships;
  let turn=0;
  if(keys.a||keys.arrowleft)turn-=1;if(keys.d||keys.arrowright)turn+=1;
  if(turn)me.course=null;else if(me.course!==null)turn=helm(me,me.course);
  sailShip(me,turn,dt);sailShip(them,think(them,me,dt),dt);
  for(const s of G.ships){
    const rate=1/(8*(1+1.4*(1-s.crew/CLASSES[s.cls].crew)));
    s.load=s.load.map(l=>Math.min(1,l+rate*dt));s.flash-=dt;
  }
  // keep hulls apart
  const dx=them.x-me.x,dy=them.y-me.y,d=Math.hypot(dx,dy)||1,min=(CLASSES[me.cls].len+CLASSES[them.cls].len)*.32;
  if(d<min){const p=(min-d)/2;me.x-=dx/d*p;me.y-=dy/d*p;them.x+=dx/d*p;them.y+=dy/d*p;me.v*=.98;them.v*=.98}
  for(const b of G.balls){
    if(b.wait>0){b.wait-=dt;continue}
    const sx=b.vx*dt,sy=b.vy*dt;b.x+=sx;b.y+=sy;b.left-=Math.hypot(sx,sy);
    const t=G.ships[1-b.from],c=CLASSES[t.cls],rx=b.x-t.x,ry=b.y-t.y,
      u=rx*Math.cos(t.h)+ry*Math.sin(t.h),v=-rx*Math.sin(t.h)+ry*Math.cos(t.h);
    if((u/(c.len/2))**2+(v/(c.beam/2+2))**2<1){hit(t,b);b.left=-1}
    else if(b.left<=0)G.puffs.push({x:b.x,y:b.y,r:2,a:.7,col:'190,225,240'});
  }
  G.balls=G.balls.filter(b=>b.left>0);
  for(const p of G.puffs){p.r+=14*dt;p.a-=.9*dt;p.x+=Math.cos(G.wind)*22*dt;p.y+=Math.sin(G.wind)*22*dt}
  G.puffs=G.puffs.filter(p=>p.a>0);
  // beaten when the hull is wrecked, or three in four of the hands who began the fight are down
  const wrecked=s=>s.hull<=CLASSES[s.cls].hull*.15,overrun=s=>s.crew<=s.crew0*.25;
  if(wrecked(me))end('sunk');else if(overrun(me))end('captured');
  else if(wrecked(them)||overrun(them))end('won');
  else if(d>950)end('away');
}
function end(how){const me=G.ships[0];G.over=how;if(done)setTimeout(()=>{const f=done;done=null;G=null;document.getElementById('battle').hidden=true;
  f(how,{hull:clamp(me.hull/CLASSES[me.cls].hull,.05,1),sails:clamp(me.sails/100,.1,1),crew:Math.round(me.crew)})},how==='won'?1400:900)}

const cv=document.getElementById('b-sea'),g=cv.getContext('2d'),rose=document.getElementById('b-rose').getContext('2d');
let cam={x:0,y:0,z:1};
function resize(){const r=devicePixelRatio||1;cv.width=innerWidth*r;cv.height=innerHeight*r}
addEventListener('resize',resize);resize();
function drawShip(s){
  const c=CLASSES[s.cls],L=c.len,B=c.beam;
  g.save();g.translate(s.x,s.y);g.rotate(s.h);
  if(s.v>8){g.strokeStyle=`rgba(220,240,250,${clamp(s.v/140,0,.5)})`;g.lineWidth=3;g.beginPath();g.moveTo(-L/2,-B/3);g.lineTo(-L/2-s.v,-B);g.moveTo(-L/2,B/3);g.lineTo(-L/2-s.v,B);g.stroke()}
  g.beginPath();g.moveTo(L/2+6,0);g.quadraticCurveTo(L*.2,-B*.8,-L/2,-B*.4);g.lineTo(-L/2,B*.4);g.quadraticCurveTo(L*.2,B*.8,L/2+6,0);
  g.fillStyle=s.flash>0?'#e8a05a':s.ai?'#5a2f28':'#7a5530';g.fill();g.strokeStyle='#221710';g.lineWidth=2;g.stroke();
  g.fillStyle='#15100a';for(let i=0;i<c.guns;i++){const u=(i/(c.guns-1||1)-.5)*L*.66;g.fillRect(u-1,-B*.5,2,3);g.fillRect(u-1,B*.5-3,2,3)}
  // square sails brace round to the wind
  const rel=wrap(G.wind-s.h),brace=clamp(rel*.5,-.9,.9),belly=s.sail?(offWind(s.h)<eyeOf(s)?-3:8)*SAILF[s.sail]:0;
  const masts=c.masts===1?[.05]:c.masts===2?[.22,-.18]:[.28,0,-.28];
  for(const m of masts){g.save();g.translate(L*m,0);g.rotate(brace);
    const w=B*1.5*(.55+.45*s.sails/100);
    if(c.rig==='fore'){g.rotate(-brace);g.rotate(clamp(rel*.35,-.6,.6));g.strokeStyle='#2a1c10';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(-L*.45,0);g.stroke();if(s.sail){g.fillStyle=s.ai?'#d9c7b0':'#f4eedc';for(const d of[-1,1]){g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-L*.2,(Math.sin(rel)>=0?1:-1)*B*.6*SAILF[s.sail],-L*.45,0);g.lineTo(0,0);g.fill();g.beginPath();g.moveTo(L*.08,0);g.lineTo(L*.45,0);g.lineTo(L*.08,(Math.sin(rel)>=0?1:-1)*B*.45*SAILF[s.sail]);g.fill();break}}g.restore();continue}
    g.strokeStyle='#2a1c10';g.lineWidth=2;g.beginPath();g.moveTo(0,-w/2);g.lineTo(0,w/2);g.stroke();
    if(s.sail){g.fillStyle=s.ai?'#d9c7b0':'#f4eedc';g.beginPath();g.moveTo(0,-w/2);g.quadraticCurveTo(belly*2.2,0,0,w/2);g.quadraticCurveTo(belly*.6,0,0,-w/2);g.fill()}
    g.restore()}
  g.translate(-L/2,0);g.rotate(rel);g.fillStyle=s.ai?'#c0392b':'#e8c14a';g.beginPath();g.moveTo(0,-1);g.lineTo(18,-4);g.lineTo(18,4);g.fill();
  g.restore();
}
function draw(){
  const r=devicePixelRatio||1,W=innerWidth,H=innerHeight;
  g.setTransform(r,0,0,r,0,0);g.fillStyle='#14587a';g.fillRect(0,0,W,H);
  if(!G)return;
  const[me,them]=G.ships;
  const z=clamp(Math.min(W/(Math.abs(me.x-them.x)+520),H/(Math.abs(me.y-them.y)+420)),.4,1.3);
  cam.x+=((me.x+them.x)/2-cam.x)*.08;cam.y+=((me.y+them.y)/2-cam.y)*.08;cam.z+=(z-cam.z)*.05;
  g.translate(W/2,H/2);g.scale(cam.z,cam.z);g.translate(-cam.x,-cam.y);
  const span=Math.max(W,H)/cam.z,S=130,ox=Math.cos(G.wind)*G.t*26,oy=Math.sin(G.wind)*G.t*26;
  g.strokeStyle='rgba(190,225,240,.22)';g.lineWidth=1.5;
  for(let i=Math.floor((cam.x-span/2-ox)/S);i<=(cam.x+span/2-ox)/S;i++)for(let j=Math.floor((cam.y-span/2-oy)/S);j<=(cam.y+span/2-oy)/S;j++){
    const n=Math.abs(Math.sin(i*12.9898+j*78.233)*43758.5453)%1,x=i*S+ox+n*S,y=j*S+oy+((n*7)%1)*S;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(G.wind)*(12+18*n),y+Math.sin(G.wind)*(12+18*n));g.stroke()}
  // your gun arcs: bright when loaded
  for(const side of[0,1]){const dir=me.h+(side?1:-1)*Math.PI/2;g.fillStyle=`rgba(255,220,120,${me.load[side]>=1?.13:.04})`;g.beginPath();g.moveTo(me.x,me.y);g.arc(me.x,me.y,AMMO[me.ammo].range,dir-.09,dir+.09);g.fill()}
  if(me.course!==null){g.setLineDash([6,8]);g.strokeStyle='rgba(255,230,150,.5)';g.beginPath();g.moveTo(me.x,me.y);g.lineTo(me.x+Math.cos(me.course)*220,me.y+Math.sin(me.course)*220);g.stroke();g.setLineDash([])}
  G.ships.forEach(drawShip);
  for(const b of G.balls)if(b.wait<=0){g.fillStyle=AMMO[b.ammo].col;g.beginPath();g.arc(b.x,b.y,2.4,0,7);g.fill()}
  for(const p of G.puffs){g.fillStyle=`rgba(${p.col},${p.a*.7})`;g.beginPath();g.arc(p.x,p.y,p.r,0,7);g.fill()}
  drawRose(me);
}
function drawRose(me){
  const c=rose,R=62;c.clearRect(0,0,150,150);c.save();c.translate(75,75);
  c.strokeStyle='#8a7650';c.lineWidth=2;c.beginPath();c.arc(0,0,R,0,7);c.stroke();
  const eye=G.wind+Math.PI;c.fillStyle='rgba(200,70,50,.35)';c.beginPath();c.moveTo(0,0);c.arc(0,0,R,eye-eyeOf(me),eye+eyeOf(me));c.fill();
  c.save();c.rotate(G.wind);c.strokeStyle=c.fillStyle='#9fd6f2';c.lineWidth=4;c.beginPath();c.moveTo(-R,0);c.lineTo(-R+30,0);c.stroke();c.beginPath();c.moveTo(-R+42,0);c.lineTo(-R+28,-8);c.lineTo(-R+28,8);c.fill();c.restore();
  c.rotate(me.h);c.fillStyle='#e8c14a';c.beginPath();c.moveTo(30,0);c.lineTo(-16,-10);c.lineTo(-16,10);c.fill();c.restore();
}
const bar=(label,v,max,col)=>`${label}<div class="bar"><i style="width:${clamp(100*v/max,0,100)}%;background:${col}"></i></div>`;
function hud(){
  if(!G)return;
  const[me,them]=G.ships,info=s=>{const c=CLASSES[s.cls];return bar('Hull',s.hull,c.hull,'#c9a24b')+bar('Sails',s.sails,100,'#e8e2d0')+bar('Crew',s.crew,c.crew,'#7fb069')};
  document.getElementById('b-me').innerHTML=`<b>Your ${CLASSES[me.cls].name}</b> · ${CLASSES[me.cls].total} guns<br>${info(me)}${SAILS[me.sail]} · ${Math.round(me.v/10)} knots<br>${AMMO[me.ammo].name}<br>`+bar('Left guns (Q)',me.load[0],1,me.load[0]>=1?'#e8c14a':'#777')+bar('Right guns (E)',me.load[1],1,me.load[1]>=1?'#e8c14a':'#777');
  document.getElementById('b-them').innerHTML=`<b>Enemy ${CLASSES[them.cls].name}</b> · ${CLASSES[them.cls].total} guns<br>${info(them)}${Math.round(Math.hypot(them.x-me.x,them.y-me.y))} yards`;
  document.getElementById('b-point').textContent=pointName(offWind(me.h),eyeOf(me));
  document.getElementById('b-msg').textContent=G.over?{won:'They strike their colours!',sunk:'She is going down!',captured:'They are over the side!',away:'You have slipped away'}[G.over]:G.paused?'Paused: give your orders, then press Space':G.noteT>0?G.note:offWind(me.h)<eyeOf(me)&&me.v<10?'In irons! Hold A or D to back her round':G.speed>1?`Speed ×${G.speed}`:'';
}
let last=0;
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(G&&!G.paused)for(let i=0;i<G.speed;i++)step(dt);
  if(!G)return;draw();hud();requestAnimationFrame(frame);
}
addEventListener('keydown',e=>{
  if(!G)return;const k=e.key.toLowerCase();keys[k]=true;
  if([' ','arrowleft','arrowright','arrowup','arrowdown'].includes(k))e.preventDefault();
  if(!G||G.over||e.repeat)return;const me=G.ships[0];
  if(k===' ')G.paused=!G.paused;
  if(k==='w'||k==='arrowup')me.sail=Math.min(2,me.sail+1);
  if(k==='s'||k==='arrowdown')me.sail=Math.max(0,me.sail-1);
  if(k==='q'&&!G.paused)fire(me,0);if(k==='e'&&!G.paused)fire(me,1);
  const am={1:'round',2:'chain',3:'grape'}[k];
  if(am&&am!==me.ammo){me.ammo=am;me.load=[0,0];note('Reloading with '+AMMO[am].name.toLowerCase())}
  if(k==='f')G.speed=G.speed%3+1;
});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
addEventListener('blur',()=>keys={});
cv.addEventListener('pointerdown',e=>{if(!G||G.over)return;const me=G.ships[0];
  me.course=Math.atan2((e.clientY-innerHeight/2)/cam.z+cam.y-me.y,(e.clientX-innerWidth/2)/cam.z+cam.x-me.x)});

return{get on(){return!!G},start(me,foe,wind,aim,then){newGame(me,foe,wind,aim);G.paused=true;done=then;cam={x:0,y:0,z:1};document.getElementById('battle').hidden=false;resize();last=performance.now();requestAnimationFrame(frame)},
  get state(){return G},
  // plays a fight out with the enemy's own tactics on both sides, for balance checks
  trial(me,foe,wind,aim){newGame(me,foe,wind,aim);let how=null;done=null;const[a,b]=G.ships;
    while(!G.over&&G.t<400){const h=think(a,b,.05);a.course=null;keys={a:h<-.3,d:h>.3};step(.05)}
    how=G.over||'draw';const t=G.t;G=null;keys={};return{how,t,hull:a.hull/CLASSES[a.cls].hull,crew:a.crew}}}})();
