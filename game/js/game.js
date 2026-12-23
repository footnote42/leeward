// The loop, the controls and saving.
'use strict';
let W=null,save=null,playing=false,speed=1,paused=false,hover=null,noteText='',noteT=0,saver=null;
const KEY='leeward-trade-save',held_={};

// ---- saving: this browser first, then the player's own private store so it follows them to other devices ----
const pack=()=>JSON.stringify({at:Date.now(),W});
function readSave(text){try{const s=JSON.parse(text);const w=bringForward(s.W);return w?{at:s.at,W:w,day:w.day}:null}catch{return null}}
function keep(){if(!W||!playing)return;const text=pack();save=readSave(text);try{localStorage.setItem(KEY,text)}catch{}
  saver?.(text)}
const offer=s=>{if(s&&(!save||s.at>save.at)){save=s;if(!playing)menuScreen(W,save,false)}};
try{offer(readSave(localStorage.getItem(KEY)))}catch{}
(async()=>{try{const[db,user]=await Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user')]);if(!db||!user)return;const id=await user.id();if(!id)return;
  const doc=db.doc('data/users/'+id+'/leeward');let busy=false,next=null;
  const put=async text=>{if(busy){next=text;return}busy=true;try{await doc.set({save:text})}catch{}busy=false;if(next){const n=next;next=null;put(n)}};
  const snap=await doc.get();if(snap.exists)offer(readSave(snap.data().save));saver=put}catch{}})();

// ---- starting ----
function begin(w){W=w;playing=true;paused=false;speed=1;ui.sheet=null;$('sheet').hidden=true;$('menu').hidden=true;$('hud').hidden=false;cam.whole=false;cam.x=W.me.x;cam.y=W.me.y;$('meet').hidden=true;showPort();if(W.fight)meetScreen(W)}
function newGame(){const w=newWorld({trade:ui.opts.trade,pirates:ui.opts.pirates,strength:ui.opts.strength,gold:{gold:1500,lean:300,none:0}[ui.opts.start]});ui.tab=ui.opts.start==='none'?'jobs':'market';ui.to=null;begin(w);keep()}
function showPort(){const at=!!W.me.port;$('port').hidden=!at;if(at){$('sheet').hidden=true;ui.sheet=null;portScreen(W);$('port').scrollTop=0}}
function note(t,s=3){noteText=t;noteT=s}
function reached(t){ui.tab='market';keep();showPort()}
function enterable(){const m=W.me;return m.port?null:W.towns.find(t=>Math.hypot(m.x-t.ax,m.y-t.ay)<20&&!(t.id===m.left&&W.day-m.leftDay<.6))}
function meetPirate(){keep();meetScreen(W)}
$('meet').addEventListener('click',e=>{const d=e.target.closest('button')?.dataset.meet;if(!d)return;$('meet').hidden=true;
  if(d==='ok'){showPort();return}
  const f=W.fight,m=W.me,fin=(how,left)=>{const text=afterFight(W,how,left);keep();showPort();resultScreen({won:'Victory',away:'Away',captured:'Taken prisoner',sunk:'Lost at sea',paid:'Robbed'}[how],text)};
  if(d==='give')fin('paid');else Battle.start({cls:m.cls,hull:m.hull,sails:m.sails,crew:m.crew},{cls:f.cls,crew:f.crew,hull:STRENGTH[W.pirates.strength].hull},W.wind,STRENGTH[W.pirates.strength].aim,fin)});
function depart(to){const m=W.me;m.course=null;castOff(W,to);m.leftDay=W.day;if(!to)m.auto=false;keep();showPort();note(to?`Autopilot set for ${to.name}`:'You have the wheel')}

// ---- controls ----
$('port').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset,m=W.me,t=townOf(W,m.port);
  if(d.tab)ui.tab=d.tab;
  else if(d.lot)ui.lot=+d.lot;
  else if(d.buy)buy(W,m,t,d.buy,ui.lot);
  else if(d.sell)sell(W,m,t,d.sell,ui.lot);
  else if(d.job)takeJob(W,t,+d.job);
  else if(d.hire)hire(W,m,+d.hire);
  else if(d.do==='repair'){const c=repairCost(m);if(m.gold>=c){m.gold-=c;m.hull=m.sails=1}}
  else if(d.do==='food')stock(W,m,t);
  else if(d.do==='stores')m.stores=m.stores===false;
  else if(d.ship)takeShip(W,t,d.ship);
  else if(d.bank){const o=W.owners.me;if(+d.bank<0){m.gold+=o.bank;o.bank=0}else{const v=d.bank==='1'?m.gold/2:m.gold;o.bank+=v;m.gold-=v}}
  else if(d.wait){runDays(W,+d.wait);dockPlayer(W,t)}
  else if(d.do==='sellall')for(const k of Object.keys(m.cargo))sell(W,m,t,k,1e9);
  else if(d.do==='auto'){depart(townOf(W,ui.to));return}
  else if(d.do==='hand'){depart(null);return}
  else if(d.do==='menu'){openMenu();return}
  t.news[t.id]=m.news[t.id]=reportOf(t,W.day);keep();
  const key=['buy','sell','lot','tab','do','wait','bank','hire'].find(k=>d[k]);portScreen(W);if(key)$('port').querySelector(`[data-${key}="${d[key]}"]`)?.focus({preventScroll:true})});
$('port').addEventListener('change',e=>{if(e.target.id==='to'){ui.to=e.target.value;portScreen(W);$('to').focus()}});
$('sheet').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.pilot){const t=townOf(W,b.dataset.pilot);W.me.course=null;setCourse(W,t);note(`Autopilot set for ${t.name}`)}closeSheet()});
function closeSheet(){$('sheet').hidden=true;ui.sheet=null}
function openMenu(){ui.sure=false;menuScreen(W,save,playing)}
$('menu').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.opt){const[k,v]=d.opt.split(':');ui.opts[k]=v;menuScreen(W,save,playing)}
  else if(d.menu==='resume')$('menu').hidden=true;
  else if(d.menu==='load')begin(readSave(JSON.stringify(save)).W);
  else if(d.menu==='new'){if((save||playing)&&!ui.sure){ui.sure=true;menuScreen(W,save,playing)}else{ui.sure=false;newGame()}}});
const togglePause=()=>{paused=!paused},nextSpeed=()=>{speed=speed===1?2:speed===2?4:1},toggleMap=()=>{cam.whole=!cam.whole};
$('pause').onclick=togglePause;$('speed').onclick=nextSpeed;$('whole').onclick=toggleMap;$('tomenu').onclick=openMenu;
$('ledger').onclick=()=>ui.sheet==='ledger'?closeSheet():ledgerSheet(W);
$('enter').onclick=()=>{const t=enterable();if(t){dockPlayer(W,t);reached(t)}};
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(!playing||W.me.port||!$('menu').hidden||!$('meet').hidden||Battle.on||e.ctrlKey||e.metaKey||e.altKey)return;
  held_[k]=true;const m=W.me;
  if([' ','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){e.preventDefault();document.activeElement?.blur()}
  if(['a','d','arrowleft','arrowright'].includes(k)){if(m.auto)note('You have the wheel');m.auto=false;m.course=null}
  if(e.repeat)return;
  if(k===' ')togglePause();if(k==='f')nextSpeed();if(k==='m')toggleMap();if(k==='escape')closeSheet();
  if(k==='w'||k==='arrowup')m.sail=Math.min(2,m.sail+1);if(k==='s'||k==='arrowdown')m.sail=Math.max(0,m.sail-1);
  if(k==='enter'&&document.activeElement===document.body&&enterable())$('enter').click()});
addEventListener('keyup',e=>held_[e.key.toLowerCase()]=false);addEventListener('blur',()=>{for(const k in held_)held_[k]=false});
sea.addEventListener('pointerdown',e=>{if(!playing||W.me.port)return;const[x,y]=toMap(e.clientX,e.clientY),t=W.towns.find(t=>Math.hypot(t.x-x,t.y-y)<Math.max(26,26/cam.z));
  if(t){portSheet(W,t);return}
  if(ui.sheet){closeSheet();return}
  const m=W.me;m.auto=false;m.course=Math.atan2(y-m.y,x-m.x)});
sea.addEventListener('pointermove',e=>{if(!playing)return;const[x,y]=toMap(e.clientX,e.clientY);hover=W.ships.find(s=>!s.port&&Math.hypot(s.x-x,s.y-y)<Math.max(12,14/cam.z));sea.style.cursor=hover||W.towns.some(t=>Math.hypot(t.x-x,t.y-y)<Math.max(26,26/cam.z))?'pointer':'crosshair'});
sea.addEventListener('wheel',e=>{e.preventDefault();cam.whole=false;cam.want=clamp(cam.want*Math.exp(-e.deltaY*.0012),.7,4.5)},{passive:false});
addEventListener('resize',()=>{if(W?.me.port&&playing)drawTown($('view').firstChild,townOf(W,W.me.port))});
document.addEventListener('visibilitychange',()=>{if(document.hidden)keep()});

// ---- the loop ----
const set=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t};
let logKey='';
function hud(){const m=W.me,w=windAt(W,m.x,m.y),t=enterable();
  set('date',dateOf(W.day));set('purse',coin(m.gold)+' gold');set('load',`Hold ${held(m)+jobRoom(m)} of ${CLASSES[m.cls].cargo}, ${m.crew} crew, food for ${Math.floor(foodDays(m))} days`);
  set('pause',paused?'Resume':'Pause');$('pause').classList.toggle('on',paused);set('speed','Speed ×'+speed);$('whole').classList.toggle('on',cam.whole);
  set('point',`${pointName(W)}, ${(m.v*.5).toFixed(1)} knots${m.sail<2?m.sail?', half sail':', sails down':''}`);
  set('note',noteT>0?noteText:paused?'Paused':w.q?'Squall! She is being blown off course':W.ships.some(s=>s.chase==='me')?'Pirates! Outrun them, reach a port, or be ready to fight':m.aground?'Too close to shore: turn away':m.auto&&m.dest?`Autopilot to ${townOf(W,m.dest).name}`:'');
  $('enter').hidden=!t;if(t)set('enter',`Enter ${t.name}`);
  const top=W.log.slice(0,4),k=top.map(l=>l.day+l.text).join();if(k!==logKey){logKey=k;$('log').innerHTML=top.map(l=>`<p class="${l.kind}">${l.text}</p>`).join('')}
  drawRose(W)}
let last=performance.now();
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;
  if(!playing){for(let i=0;i<2;i++)step(W,dt)} // the menu shows a living sea behind it
  else if(!W.me.port&&!paused&&$('menu').hidden&&$('meet').hidden&&!Battle.on){noteT-=dt;const turn=(held_.d||held_.arrowright?1:0)-(held_.a||held_.arrowleft?1:0);
    for(let i=0;i<speed&&!W.me.port&&!W.fight;i++){const t=step(W,dt,turn);if(t)reached(t);if(W.alarm){W.alarm=false;speed=1}}if(W.fight)meetPirate()}
  if(!Battle.on&&(!W.me.port||!playing)){draw(W,now,hover);if(playing)hud()}
  requestAnimationFrame(frame)}
function start(data){const w=data?.W&&bringForward(data.W);
  if(w){begin(w);if(!w.me.port)paused=true}
  else{W=newWorld();const t=W.towns[1];W.me.x=t.ax+60;W.me.y=t.ay-30;cam.want=1.3;cam.x=W.me.x;cam.y=W.me.y;for(let i=0;i<40;i++)step(W,.25);menuScreen(W,save,false)}
  requestAnimationFrame(frame)}
window.claude?.hot?.snapshot?.(()=>playing?{W}:{});
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
