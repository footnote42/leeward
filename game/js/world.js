// Everything that moves: the calendar, wind, squalls, the player, rival merchants and mail ships.
'use strict';
const DAY=5;            // seconds in a day at sea
const HAND=1.08;        // a hand on the wheel is a little quicker than the autopilot
const START_YEAR=1660,START=Date.UTC(START_YEAR,2,1);
const SAVE_VERSION=1;   // raise this and add a step to bringForward() whenever the shape of a save changes
const dateOf=day=>new Date(START+day*864e5).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const RIVALS=[['Abel Thorne','Patience'],['Inés Calderón','Santa Rosa'],['Jan de Wit','Gouden Leeuw'],['Marguerite Roux','Belle Étoile'],['Tobias Finch','Swallow'],['Diego Salazar','Esperanza'],['Hester Vaughan','Good Intent'],['Pieter Kuyper','Zeemeeuw'],['Lucien Barre','Hirondelle'],['Catalina Reyes','Buena Suerte'],['Silas Penrose','Morning Star'],['Anneke Bos','De Hoop']];
const RIVAL_SHIPS=['sloop','coastbarque','barque','oceanbarque','greatfluyt','westindiaman','eastindiaman'];

// what a yard needs for a ship: labour in gold, and materials from the town or your own hold
const shipParts=id=>{const c=CLASSES[id];return{gold:Math.round((300+c.cargo*24+c.total*32)*Math.sqrt(c.cargo/40)/10)*10,timber:Math.round(c.cargo*.4+c.len*.1),cloth:Math.round(c.cargo*.08+c.masts*2),iron:Math.round(c.total*.35+2)}};
const shipWorth=id=>{const p=shipParts(id);return p.gold+p.timber*GOODS.timber.base+p.cloth*GOODS.cloth.base+p.iron*GOODS.iron.base};
const dayCost=s=>{const c=CLASSES[s.cls];return c.cargo*.1+c.crew*.04};
const held=s=>GOOD.reduce((n,g)=>n+(s.cargo[g]?.n||0),0);
const roomIn=s=>CLASSES[s.cls].cargo-held(s);

function vessel(kind,cls,town,more){return{kind,cls,x:town.ax,y:town.ay,h:rnd(-3,3),v:0,sail:2,owner:kind,cargo:{},gold:0,port:town.id,dest:null,wait:0,news:{},...more}}

function newWorld(opt={}){
  const towns=newTowns(),tr=opt.trade||'normal';
  const W={v:SAVE_VERSION,day:0,trade:tr,pirates:opt.pirates||'none',wind:Math.PI*.92,wstr:1,wt:rnd(0,900),towns,owners:{},ships:[],squalls:[],log:[],tick:0,nextRival:0};
  const me=vessel('me','sloop',towns[0],{name:'You',ship:opt.shipName||'Leeward',gold:opt.start==='poor'?0:1500,auto:false});
  W.me=me;
  W.owners.me=owner('You');W.owners.mail=owner('The mail service');
  // everyone starts with month-old news of everywhere
  for(const a of towns)for(const b of towns)a.news[b.id]=reportOf(b,a===b?0:-Math.round(rnd(8,30)));
  const n=Math.round(towns.length*1.25);
  for(let i=0;i<n;i++)addRival(W,towns[(i*3+1)%towns.length]);
  for(let i=0;i<Math.round(towns.length*.75);i++)W.ships.push(vessel('mail','mailrunner',towns[(i*2)%towns.length],{name:'Mail ship',ship:['Mercury','Courier','Dispatch','Swift','Herald','Express'][i%6],wait:i}));
  dockPlayer(W,towns[0]);
  return W}
// Every captain has the same record. An owner may hold several ships; bank is gold safe ashore; skills come later.
const owner=name=>({name,bank:0,skills:{}});
function addRival(W,t){const[name,ship]=RIVALS[W.nextRival%RIVALS.length],lvl=1+W.nextRival%3;W.nextRival++;
  const s=vessel('rival',RIVAL_SHIPS[lvl],t,{name,ship,gold:1200+lvl*500,wait:rnd(0,4)});s.owner='r'+W.nextRival;W.owners[s.owner]=owner(name);W.ships.push(s);return s}

const townOf=(W,id)=>W.towns.find(t=>t.id===id);
const tradeOf=W=>TRADE[W.trade];
function say(W,text,kind=''){W.log.unshift({day:Math.floor(W.day),text,kind});if(W.log.length>40)W.log.length=40}

// buying and selling, shared by the player and rivals. Returns the gold that changed hands.
function buy(W,s,t,g,n){const tr=tradeOf(W);let got=0,paid=0;
  while(got<n&&roomIn(s)>0&&t.stock[g]>=1){const c=priceAt(g,t.stock[g]-1,targetOf(t,g),tr.k)*(1+tr.cut);if(c>s.gold)break;s.gold-=c;t.stock[g]--;paid+=c;got++;const h=s.cargo[g]||(s.cargo[g]={n:0,cost:0});h.n++;h.cost+=c}
  return{n:got,gold:paid}}
function sell(W,s,t,g,n){const tr=tradeOf(W),h=s.cargo[g];if(!h)return{n:0,gold:0,profit:0};n=Math.min(n,h.n);
  const v=saleValue(g,t.stock[g],targetOf(t,g),n,tr),cost=h.cost*n/h.n;t.stock[g]+=n;s.gold+=v;h.cost-=cost;h.n-=n;if(h.n<=0)delete s.cargo[g];
  return{n,gold:v,profit:v-cost}}

// ---- wind and sailing ----
const angleOff=(W,h,wind=W.wind)=>Math.abs(wrap(h-(wind+Math.PI)));
// gentler than in battle: ships point closer, and straight into the wind they still creep
const drive=(cls,off)=>.2+.8*polar(Math.min(Math.PI,off*1.3),RIGS[CLASSES[cls].rig].polar);
const squallAt=(W,x,y)=>W.squalls.find(q=>Math.hypot(q.x-x,q.y-y)<q.r);
function windAt(W,x,y){const q=squallAt(W,x,y);return q?{dir:wrap(W.wind+q.twist),str:1.35,q}:{dir:W.wind,str:W.wstr}}

function weather(W,dt){
  W.wt+=dt;const t=W.wt;
  W.wind=wrap(Math.PI*.93+Math.sin(t/83)*.5+Math.sin(t/31)*.16); // trade wind: from the east, a little north
  W.wstr=1+Math.sin(t/57)*.15;
  for(const q of W.squalls){q.x+=Math.cos(W.wind)*5*dt;q.y+=Math.sin(W.wind)*5*dt;q.life-=dt}
  W.squalls=W.squalls.filter(q=>q.life>0);
  if(W.squalls.length<3&&Math.random()<dt/45)W.squalls.push({x:rnd(500,MAPW-100),y:rnd(200,MAPH-700),r:rnd(60,110),twist:rnd(.5,1.1)*(Math.random()<.5?-1:1),life:rnd(40,90)});
}
function sail(W,s,turn,dt,boost=1){
  const c=CLASSES[s.cls],w=windAt(W,s.x,s.y),target=c.max/DAY*1.35*drive(s.cls,angleOff(W,s.h,w.dir))*w.str*[0,.55,1][s.sail]*boost;
  s.v+=(target-s.v)*Math.min(1,.9*dt);
  s.h=wrap(s.h+turn*c.turn*1.6*D*dt);
  let vx=Math.cos(s.h)*s.v,vy=Math.sin(s.h)*s.v;
  if(w.q){vx+=Math.cos(w.dir)*4.5;vy+=Math.sin(w.dir)*4.5} // blown off course
  const nx=s.x+vx*dt,ny=s.y+vy*dt;
  if(!isLand(nx,ny)){s.x=nx;s.y=ny;s.aground=false}
  else{s.aground=true;s.v*=1-Math.min(1,2*dt);if(!isLand(nx,s.y))s.x=nx;else if(!isLand(s.x,ny))s.y=ny}
}
// Autopilot: aim for the furthest point of the route in clear view, and pick the heading that gains most on it.
const ROUTES={};
function routeTo(s,t){
  if(s.port&&s.port!==t.id){const k=s.port+'>'+t.id;return(ROUTES[k]||(ROUTES[k]=findRoute(s.x,s.y,t.ax,t.ay)))}
  return findRoute(s.x,s.y,t.ax,t.ay)}
function pilot(W,s,t,dt){
  s.think=(s.think||0)-dt;
  if(s.think<=0||s.want===undefined){s.think=.35;
    if(!s.route)s.route=routeTo(s,t);
    // move on to the next corner once it is in clear view; never go back, or two routes can trap her between them
    if(s.route&&s.leg===undefined)s.leg=0;
    if(s.route)while(s.leg<s.route.length-1&&clearLine(s.x,s.y,...s.route[s.leg+1]))s.leg++;
    if(!s.route||!clearLine(s.x,s.y,...s.route[s.leg])){s.route=findRoute(s.x,s.y,t.ax,t.ay);s.leg=s.route?Math.min(1,s.route.length-1):0}
    const[tx,ty]=s.route?s.route[s.leg]:[t.ax,t.ay],bear=Math.atan2(ty-s.y,tx-s.x),dist=Math.hypot(tx-s.x,ty-s.y),w=windAt(W,s.x,s.y);
    let best=bear,bs=-1e9;
    for(let k=-18;k<=18;k++){const h=wrap(bear+k*5*D),look=Math.min(dist,38);
      if(k&&!clearLine(s.x,s.y,s.x+Math.cos(h)*look,s.y+Math.sin(h)*look))continue;
      const score=drive(s.cls,angleOff(W,h,w.dir))*Math.cos(k*5*D)-Math.abs(wrap(h-s.h))*(dist>60?.055:.02);
      if(score>bs){bs=score;best=h}}
    s.want=best}
  return clamp(wrap(s.want-s.h)*3,-1,1)}
const arrived=(s,t)=>Math.hypot(s.x-t.ax,s.y-t.ay)<11;

// ---- rivals and mail ----
const heading=(W,id)=>{const e={};for(const s of W.ships)if(s.dest===id)for(const g in s.cargo)e[g]=(e[g]||0)+s.cargo[g].n;return e};
function leave(s,t){s.dest=t.id;s.want=s.leg=undefined;s.route=routeTo(s,t);s.port=null}
const legDays=(s,a,b)=>Math.hypot(a.ax-b.ax,a.ay-b.ay)*1.25/(CLASSES[s.cls].max*.8)+2;
function atPort(W,s,dt){
  s.wait-=dt/DAY;if(s.wait>0)return;
  const t=townOf(W,s.port),others=W.towns.filter(o=>o!==t);
  if(s.kind==='mail'){const old=others.sort((a,b)=>(s.news[a.id]?.day??-99)-(s.news[b.id]?.day??-99));leave(s,old[Math.random()<.7?0:1]);return}
  // rivals read the same dated news as you
  let best=null,bs=0;
  for(const o of others){const p=planTrip(t,o,t.news[o.id],roomIn(s),s.gold,tradeOf(W),1.15,heading(W,o.id)),score=p.profit/legDays(s,t,o)*rnd(.75,1.25);if(score>bs){bs=score;best={o,p}}}
  if(best&&best.p.profit>90){for(const g in best.p.load)buy(W,s,t,g,best.p.load[g]);leave(s,best.o);return}
  // nothing worth loading: go where the news says there is
  let go=null,gs=0;
  for(const o of others){const n=t.news[o.id],fake={...o,pop:n.pop,stock:n.stock};for(const q of W.towns)if(q!==o){const p=planTrip(fake,q,t.news[q.id],roomIn(s),s.gold,tradeOf(W),1.15,heading(W,q.id)),sc=p.profit/(legDays(s,t,o)+legDays(s,o,q))*rnd(.7,1.3);if(sc>gs){gs=sc;go=o}}}
  if(go&&Math.random()<.8)leave(s,go);else s.wait=rnd(2,5)}
function makePort(W,s,t){
  s.port=t.id;s.dest=null;s.x=t.ax;s.y=t.ay;s.v=0;s.route=null;s.want=s.leg=undefined;
  t.news[t.id]=reportOf(t,W.day);
  shareNews(t.news,s.news);shareNews(s.news,t.news); // every ship carries talk; mail ships go looking for it
  if(s.kind==='mail'){s.wait=rnd(1,2.5);return}
  let v=0,n=0,top=null,tn=0;for(const g in{...s.cargo}){const r=sell(W,s,t,g,1e9);v+=r.gold;n+=r.n;if(r.n>tn){tn=r.n;top=g}}
  if(n)say(W,`${s.name} landed ${tn} ${GOODS[top].name.toLowerCase()} at ${t.name}.`,'rival');
  t.news[t.id]=reportOf(t,W.day);
  const i=RIVAL_SHIPS.indexOf(s.cls),nx=RIVAL_SHIPS[i+1];
  if(nx){const c=shipWorth(nx)-shipWorth(s.cls)*.7;if(s.gold>c+1500){s.gold-=c;s.cls=nx;say(W,`${s.name} now sails a ${CLASSES[nx].name}.`,'rival')}}
  s.wait=rnd(1,3)}

// ---- the player ----
function dockPlayer(W,t){const m=W.me;m.port=t.id;m.dest=null;m.auto=false;m.x=t.ax;m.y=t.ay;m.v=0;m.route=null;m.want=m.leg=undefined;
  t.news[t.id]=reportOf(t,W.day);shareNews(m.news,t.news)
  // never a dead end: with an empty hold and purse, someone gives you a start (paid jobs will replace this)
  if(!held(m)&&m.gold+W.owners.me.bank<100){m.gold+=250;say(W,`An old shipmate in ${t.name} gives you 250 gold to get going again.`,'good')}}
function castOff(W,t){const m=W.me,from=townOf(W,m.port);runDays(W,1);from.news[from.id]=reportOf(from,W.day);m.news[from.id]=from.news[from.id];
  if(t){leave(m,t);m.auto=true}else{m.route=null;m.want=m.leg=undefined;m.port=null}
  m.left=from.id;m.sail=2;m.h=awayFrom(from)}
function awayFrom(t){let b=0,bs=-1;for(let a=0;a<16;a++){const h=a/16*2*Math.PI-Math.PI;let n=0;while(n<30&&!isLand(t.ax+Math.cos(h)*n*5,t.ay+Math.sin(h)*n*5))n++;if(n>bs){bs=n;b=h}}return b}
function setCourse(W,t){const m=W.me;m.dest=t.id;m.route=null;m.want=m.leg=undefined;m.auto=true}

// ---- time ----
function step(W,dt,turn=0){ // dt in seconds of sailing
  weather(W,dt);W.day+=dt/DAY;W.tick+=dt/DAY;
  const m=W.me;let docked=null;
  if(!m.port){
    m.gold=Math.max(0,m.gold-dayCost(m)*dt/DAY);
    if(turn)m.auto=false;
    if(m.auto&&m.dest){const t=townOf(W,m.dest);sail(W,m,pilot(W,m,t,dt),dt);if(arrived(m,t)){dockPlayer(W,t);docked=t}}
    else sail(W,m,turn||(m.course!=null?clamp(wrap(m.course-m.h)*3,-1,1):0),dt,HAND)}
  for(const s of W.ships){
    if(s.port){atPort(W,s,dt);continue}
    const t=townOf(W,s.dest);sail(W,s,pilot(W,s,t,dt),dt);if(arrived(s,t))makePort(W,s,t)}
  while(W.tick>=.25){W.tick-=.25;quarterDay(W)}
  return docked}
function quarterDay(W){
  for(const t of W.towns){const was=sizeName(t.pop),b=t.pop;dayInTown(t,.25);const now=sizeName(t.pop);
    if(now!==was)say(W,t.pop>b?`${t.name} has grown into a ${now.toLowerCase()}.`:`${t.name} has shrunk to a ${now.toLowerCase()}.`,t.pop>b?'good':'bad')}
  if(Math.floor(W.day/30)>Math.floor((W.day-.25)/30)){
    for(const t of W.towns){t.hist.push(Math.round(t.pop));if(t.hist.length>120)t.hist.splice(1,1)}
    const people=W.towns.reduce((n,t)=>n+t.pop,0),n=W.ships.filter(s=>s.kind==='rival').length;
    if(n<22&&people/n>2300){const s=addRival(W,W.towns[Math.random()*W.towns.length|0]);say(W,`A new merchant, ${s.name}, has set up at ${townOf(W,s.port).name}.`,'rival')}}
}
function runDays(W,n){for(let i=0;i<n*DAY*4;i++)step(W,.25)}
const wealth=(W,s)=>s.gold+(W.owners[s.owner]?.bank||0)+shipWorth(s.cls)+GOOD.reduce((v,g)=>v+(s.cargo[g]?.n||0)*GOODS[g].base,0);
// old saves are brought up to date here, one version at a time; null means it can't be read
function bringForward(W){if(!W||!W.v||!W.towns||W.v>SAVE_VERSION)return null;return W}
