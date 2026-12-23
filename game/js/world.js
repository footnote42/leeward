// Everything that moves: the calendar, wind, squalls, the player, rival merchants and mail ships.
'use strict';
const DAY=5;            // seconds in a day at sea
const HAND=1.08;        // a hand on the wheel is a little quicker than the autopilot
const START_YEAR=1660,START=Date.UTC(START_YEAR,2,1);
const SAVE_VERSION=3;   // raise this and add a step to bringForward() whenever the shape of a save changes
const dateOf=day=>new Date(START+day*864e5).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const FIRST=['Abel','Inés','Jan','Marguerite','Tobias','Diego','Hester','Pieter','Lucien','Catalina','Silas','Anneke'],LAST=['Thorne','Calderón','de Wit','Roux','Finch','Salazar','Vaughan','Kuyper','Barre','Reyes','Penrose','Bos'],SHIPS=['Patience','Santa Rosa','Gouden Leeuw','Belle Étoile','Swallow','Esperanza','Good Intent','Zeemeeuw','Hirondelle','Buena Suerte','Morning Star','De Hoop'];
const pick=a=>a[Math.random()*a.length|0];
function unusedName(W,make){let n;for(let i=0;i<200;i++){n=make();if(!W.ships.some(s=>s.name===n))break}return n}
const RETIRE=14000;
const RIVAL_SHIPS=['sloop','coastbarque','barque','oceanbarque','greatfluyt','westindiaman','eastindiaman'];

// what a yard needs for a ship: labour in gold, and materials from the town or your own hold
const shipParts=id=>{const c=CLASSES[id];return{gold:Math.round((300+c.cargo*24+c.total*32)*Math.sqrt(c.cargo/40)/10)*10,timber:Math.round(c.cargo*.4+c.len*.1),cloth:Math.round(c.cargo*.08+c.masts*2),iron:Math.round(c.total*.35+2)}};
const shipWorth=id=>{const p=shipParts(id);return p.gold+p.timber*GOODS.timber.base+p.cloth*GOODS.cloth.base+p.iron*GOODS.iron.base};
const dayCost=s=>CLASSES[s.cls].cargo*.1+(s.crew??CLASSES[s.cls].crew)*.04;
const held=s=>GOOD.reduce((n,g)=>n+(s.cargo[g]?.n||0),0);
const jobRoom=s=>(s.jobs||[]).reduce((n,j)=>n+j.room,0);
const roomIn=s=>CLASSES[s.cls].cargo-held(s)-jobRoom(s);

// ---- crew and food ----
const FOOD_DAYS=60;     // stores are topped up to this many days in port
const minCrew=cls=>Math.ceil(CLASSES[cls].crew*.22),HIRE=6;
const foodDays=s=>s.food/Math.max(1,s.crew);
const foodPrice=(W,t)=>.035*priceAt('grain',t.stock.grain,targetOf(t,'grain'),tradeOf(W).k)/GOODS.grain.base;
function stock(W,s,t){const need=s.crew*FOOD_DAYS-s.food;if(need<=0)return 0;const p=foodPrice(W,t),n=Math.min(need,s.gold/p);s.food+=n;s.gold-=n*p;t.stock.grain=Math.max(0,t.stock.grain-n/900);return n*p}
function hire(W,s,n){const c=CLASSES[s.cls];if(n>0){n=Math.min(n,c.crew-s.crew,Math.floor(s.gold/HIRE));s.gold-=n*HIRE}else n=-Math.min(-n,s.crew-minCrew(s.cls));s.crew+=n;return n}
const repairCost=s=>shipWorth(s.cls)*((1-s.hull)*.3+(1-s.sails)*.1);

function vessel(kind,cls,town,more){return{kind,cls,x:town.ax,y:town.ay,h:rnd(-3,3),v:0,sail:2,owner:kind,cargo:{},gold:0,port:town.id,dest:null,wait:0,news:{},hull:1,sails:1,...more}}

function newWorld(opt={}){
  const towns=newTowns(),tr=opt.trade||'normal';
  const W={v:SAVE_VERSION,day:0,trade:tr,pirates:{number:opt.pirates||'none',strength:opt.strength||'fair'},fight:null,wind:Math.PI*.92,wstr:1,wt:rnd(0,900),towns,owners:{},ships:[],squalls:[],log:[],tick:0,nextRival:0};
  const me=vessel('me','sloop',towns[0],{name:'You',ship:opt.shipName||'Leeward',gold:opt.gold??1500,auto:false,crew:40,food:40*FOOD_DAYS,jobs:[]});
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
function addRival(W,t){const name=unusedName(W,()=>{const i=Math.random()*12|0;return FIRST[i]+' '+LAST[(i+(Math.random()*4|0)*4)%12]}),ship=pick(SHIPS),lvl=1+W.nextRival%3;W.nextRival++;
  const s=vessel('rival',RIVAL_SHIPS[lvl],t,{name,ship,gold:1200+lvl*500,goal:rnd(8000,16000),wait:rnd(0,4)});s.owner='r'+W.nextRival;W.owners[s.owner]=owner(name);W.ships.push(s);return s}

const townOf=(W,id)=>W.towns.find(t=>t.id===id);
const tradeOf=W=>TRADE[W.trade];
function say(W,text,kind=''){W.log.unshift({day:Math.floor(W.day),text,kind});if(W.log.length>40)W.log.length=40}

// buying and selling, shared by the player and rivals. Returns the gold that changed hands.
function buy(W,s,t,g,n){const tr=tradeOf(W);let got=0,paid=0;
  while(got<n&&roomIn(s)>0&&t.stock[g]>=1){const c=priceAt(g,t.stock[g]-1,targetOf(t,g),tr.k)*(1+tr.cut);if(c>s.gold)break;s.gold-=c;t.stock[g]--;paid+=c;got++;const h=s.cargo[g]||(s.cargo[g]={n:0,cost:0});h.n++;h.cost+=c}
  t.treasury+=paid*tr.cut/(1+tr.cut);return{n:got,gold:paid}}
function sell(W,s,t,g,n){const tr=tradeOf(W),h=s.cargo[g];if(!h)return{n:0,gold:0,profit:0};n=Math.min(n,h.n);
  const v=saleValue(g,t.stock[g],targetOf(t,g),n,tr),cost=h.cost*n/h.n;t.stock[g]+=n;s.gold+=v;h.cost-=cost;h.n-=n;if(h.n<=0)delete s.cargo[g];
  t.treasury+=v*tr.cut/(1-tr.cut);return{n,gold:v,profit:v-cost}}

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
  const c=CLASSES[s.cls],w=windAt(W,s.x,s.y),target=c.max/DAY*1.35*(.4+.6*s.sails)*(s.kind==='me'&&s.food<=0?.8:1)*drive(s.cls,angleOff(W,s.h,w.dir))*w.str*[0,.55,1][s.sail]*boost;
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
// the heading that gains most on a point, given this ship and this wind, without running ashore
function headFor(W,s,tx,ty){
  const bear=Math.atan2(ty-s.y,tx-s.x),dist=Math.hypot(tx-s.x,ty-s.y),w=windAt(W,s.x,s.y);let best=bear,bs=-1e9;
  for(let k=-18;k<=18;k++){const h=wrap(bear+k*5*D),look=Math.min(dist,38);
    if(k&&!clearLine(s.x,s.y,s.x+Math.cos(h)*look,s.y+Math.sin(h)*look))continue;
    const score=drive(s.cls,angleOff(W,h,w.dir))*Math.cos(k*5*D)-Math.abs(wrap(h-s.h))*(dist>60?.055:.02);
    if(score>bs){bs=score;best=h}}
  return best}
function pilot(W,s,t,dt){
  s.think=(s.think||0)-dt;
  if(s.think<=0||s.want===undefined){s.think=.35;
    if(!s.route)s.route=routeTo(s,t);
    // move on to the next corner once it is in clear view; never go back, or two routes can trap her between them
    if(s.route&&s.leg===undefined)s.leg=0;
    if(s.route)while(s.leg<s.route.length-1&&clearLine(s.x,s.y,...s.route[s.leg+1]))s.leg++;
    if(!s.route||!clearLine(s.x,s.y,...s.route[s.leg])){s.route=findRoute(s.x,s.y,t.ax,t.ay);s.leg=s.route?Math.min(1,s.route.length-1):0}
    s.want=headFor(W,s,...(s.route?s.route[s.leg]:[t.ax,t.ay]))}
  return clamp(wrap(s.want-s.h)*3,-1,1)}
const arrived=(s,t)=>Math.hypot(s.x-t.ax,s.y-t.ay)<11;

// ---- rivals and mail ----
const heading=(W,id)=>{const e={};for(const s of W.ships)if(s.dest===id)for(const g in s.cargo)e[g]=(e[g]||0)+s.cargo[g].n;return e};
function leave(s,t,W){if(W?.quick){s.eta=legDays(s,townOf(W,s.port),t);s.dest=t.id;s.port=null;return}
  s.dest=t.id;s.want=s.leg=undefined;s.route=routeTo(s,t);s.port=null}
const legDays=(s,a,b)=>Math.hypot(a.ax-b.ax,a.ay-b.ay)*1.25/(CLASSES[s.cls].max*.8)+2;
function atPort(W,s,dt){
  s.wait-=dt/DAY;if(s.wait>0)return;
  const t=townOf(W,s.port),others=W.towns.filter(o=>o!==t);
  if(s.kind==='mail'){const old=others.sort((a,b)=>(s.news[a.id]?.day??-99)-(s.news[b.id]?.day??-99));leave(s,old[Math.random()<.7?0:1],W);return}
  // rivals read the same dated news as you
  let best=null,bs=0;
  for(const o of others){const p=planTrip(t,o,t.news[o.id],roomIn(s),s.gold,tradeOf(W),1.15,heading(W,o.id)),score=p.profit/legDays(s,t,o)*rnd(.75,1.25);if(score>bs){bs=score;best={o,p}}}
  if(!best&&!held(s)&&s.gold<120){W.ships.splice(W.ships.indexOf(s),1);say(W,`${s.name} has gone out of business.`,'rival');return}
  if(best&&best.p.profit>90){for(const g in best.p.load)buy(W,s,t,g,best.p.load[g]);leave(s,best.o,W);return}
  // nothing worth loading: go where the news says there is
  let go=null,gs=0;
  for(const o of others){const n=t.news[o.id],fake={...o,pop:n.pop,stock:n.stock};for(const q of W.towns)if(q!==o){const p=planTrip(fake,q,t.news[q.id],roomIn(s),s.gold,tradeOf(W),1.15,heading(W,q.id)),sc=p.profit/(legDays(s,t,o)+legDays(s,o,q))*rnd(.7,1.3);if(sc>gs){gs=sc;go=o}}}
  if(go&&Math.random()<.8)leave(s,go,W);else s.wait=rnd(2,5)}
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
  // the very rich go home, which leaves room for newcomers and stops gold piling up for ever
  if(s.kind==='rival'&&s.gold>(s.goal||RETIRE)){W.ships.splice(W.ships.indexOf(s),1);say(W,`${s.name} has retired to Europe with a fortune.`,'rival');return}
  s.wait=rnd(1,3)}

// ---- pirates ----
const PIRATES={none:0,few:3,many:7},SIGHT=125;
const STRENGTH={weak:{ships:['tartane','coastbarque','pinnace'],crew:.5,aim:4,hull:.5},fair:{ships:['sloop','brigantine','pinnace'],crew:.65,aim:2.4,hull:.7},fierce:{ships:['warsloop','brig','royalsloop','frigate'],crew:.9,aim:1.4,hull:.9}};
const CAPTAINS=['Black Annis','Red Coll','Long Meg Sorrel','Cutlass Ruiz','Old Ironhand','Captain Vex','Mad Tollard','Grey Isolde','Crow Maddock','One-Eyed Brandt'];
const worth=s=>GOOD.reduce((v,g)=>v+(s.cargo[g]?.n||0)*GOODS[g].base,0)+(s.kind==='me'?s.gold:0);
const nearPort=(W,s,d=55)=>W.towns.some(t=>Math.hypot(t.ax-s.x,t.ay-s.y)<d);
function spawnPirate(W){
  const st=STRENGTH[W.pirates.strength],cls=st.ships[Math.random()*st.ships.length|0];
  for(let i=0;i<30;i++){const a=W.towns[Math.random()*W.towns.length|0],b=W.towns[Math.random()*W.towns.length|0],k=rnd(.25,.75),x=a.ax+(b.ax-a.ax)*k+rnd(-80,80),y=a.ay+(b.ay-a.ay)*k+rnd(-80,80);
    if(a===b||isLand(x,y)||Math.hypot(x-W.me.x,y-W.me.y)<330||nearPort(W,{x,y},90))continue;
    W.ships.push(vessel('pirate',cls,{ax:x,ay:y,id:null},{name:unusedName(W,()=>pick(CAPTAINS)),ship:'',owner:'pirate',crew:Math.round(CLASSES[cls].crew*st.crew*rnd(.8,1.1)),rest:0,chase:null}));return}}
function pirateSails(W,s,dt){
  s.rest-=dt/DAY;s.look=(s.look||0)-dt;
  const m=W.me,prey=s.chase==='me'?m:W.ships.find(o=>o.name===s.chase&&o.kind==='rival');
  if(s.chase&&(!prey||prey.port||nearPort(W,prey)||Math.hypot(prey.x-s.x,prey.y-s.y)>SIGHT*1.5||(s.hunt-=dt/DAY)<0)){if(s.chase==='me')say(W,`You have shaken off ${s.name}.`,'good');s.chase=null;s.rest=6;s.route=null;s.goal=null}
  else if(!s.chase&&s.rest<=0&&s.look<=0){s.look=1; // poor ships are not worth the trouble
    const t=[m,...W.ships.filter(o=>o.kind==='rival')].filter(o=>!o.port&&worth(o)>220&&!nearPort(W,o,75)&&Math.hypot(o.x-s.x,o.y-s.y)<SIGHT&&clearLine(s.x,s.y,o.x,o.y)).sort((a,b)=>worth(b)-worth(a))[0];
    if(t){s.chase=t===m?'me':t.name;s.hunt=14;s.think=0;if(t===m){W.alarm=true;say(W,`${s.name} is after you in a ${CLASSES[s.cls].name}!`,'bad')}}}
  let turn;
  if(s.chase&&prey){s.think=(s.think||0)-dt;if(s.think<=0){s.think=.3;s.want=headFor(W,s,prey.x+Math.cos(prey.h)*prey.v,prey.y+Math.sin(prey.h)*prey.v)}turn=clamp(wrap(s.want-s.h)*3,-1,1);
    if(Math.hypot(prey.x-s.x,prey.y-s.y)<9){
      if(prey===m){W.fight={id:s.name,cls:s.cls,crew:s.crew,name:s.name};s.chase=null;s.rest=10;return}
      say(W,`${s.name} has robbed ${prey.name} of ${Object.keys(prey.cargo).map(g=>GOODS[g].name.toLowerCase()).slice(0,2).join(' and ')}.`,'bad');prey.cargo={};prey.gold*=.7;s.chase=null;s.rest=20}}
  else{if(!s.goal||Math.hypot(s.goal.ax-s.x,s.goal.ay-s.y)<20){const t=W.towns[Math.random()*W.towns.length|0],a=rnd(0,6.28),p=nearestSea(t.ax+Math.cos(a)*150,t.ay+Math.sin(a)*150,1);if(!p)return;s.goal={ax:p[0],ay:p[1]};s.route=null;s.want=s.leg=undefined}
    turn=pilot(W,s,s.goal,dt)}
  sail(W,s,turn,dt,s.chase?.96:.6)}
// What a fight, or giving in, leaves you with. how = won, away, captured, sunk or paid
function afterFight(W,how,left){
  const m=W.me,f=W.fight,foe=W.ships.find(s=>s.kind==='pirate'&&s.name===f.name);W.fight=null;if(left)Object.assign(m,left);m.crew=Math.max(1,m.crew);
  if(how==='won'){const g=Math.round(rnd(9,16)*f.crew);m.gold+=g;if(foe)W.ships.splice(W.ships.indexOf(foe),1);const t=`You beat ${f.name} and took ${g} gold.`;say(W,t,'good');return t}
  if(foe){foe.rest=25;foe.goal=null;foe.route=null}
  if(how==='away'){const t=`You slipped away from ${f.name}.`;say(W,t,'good');return t}
  const lost=Math.round(m.gold);m.cargo={};m.gold=0;m.jobs=[];
  if(how==='paid'){const t=`You handed your cargo and ${lost} gold to ${f.name}, who let you go.`;say(W,t,'bad');return t}
  const near=[...W.towns].sort((a,b)=>Math.hypot(a.ax-m.x,a.ay-m.y)-Math.hypot(b.ax-m.x,b.ay-m.y)),t=how==='sunk'?near[0]:near[1+(Math.random()*3|0)];
  let text;
  if(how==='sunk'){m.cls='tartane';m.hull=m.sails=1;m.crew=12;text=`The ${m.ship} went down. You washed ashore at ${t.name}, where someone lent you a small boat.`}
  else text=`${f.name} took you prisoner, then put you ashore at ${t.name}. Your ship is yours again, but the cargo and ${lost} gold are gone.`;
  m.food=m.crew*10;m.port=t.id;runDays(W,how==='sunk'?15:30);dockPlayer(W,t);m.crew=Math.max(m.crew,minCrew(m.cls));say(W,text,'bad');return text}

// ---- paid jobs ----
const JOBS={mail:'a mail bag',people:'passengers',freight:'cargo'};
function postJobs(W,t){if(W.day-t.jobsDay<9)return;t.jobsDay=W.day;t.jobs=[];
  const n=3+(t.pop>4000)+(t.pop>9000),others=W.towns.filter(o=>o!==t);
  for(let i=0;i<n;i++){const to=others[Math.random()*others.length|0],days=Math.hypot(t.ax-to.ax,t.ay-to.ay)/70+3,r=i===0?0:Math.random(),kind=r<.34?'mail':r<.62?'people':'freight';
    const g=GOOD[Math.random()*GOOD.length|0],k=kind==='freight'?5*(1+(Math.random()*5|0)):kind==='people'?2+(Math.random()*5|0):0;
    const pay=kind==='mail'?35+days*5:kind==='people'?k*(12+days*1.7):k*(4+days*.75);
    t.jobs.push({kind,to:to.id,room:k,what:kind==='freight'?`${k} tonnes of ${GOODS[g].name.toLowerCase()}`:kind==='people'?`${k} passengers`:'a mail bag',pay:Math.round(pay*rnd(.85,1.25)/5)*5,due:Math.round(W.day+days*2.6+8)})}}
function takeJob(W,t,i){const j=t.jobs[i];if(!j||j.room>roomIn(W.me))return false;t.jobs.splice(i,1);W.me.jobs.push(j);return true}
function payJobs(W,t){const m=W.me;let sum=0;for(const j of m.jobs.filter(j=>j.to===t.id)){const late=W.day>j.due,p=late?Math.round(j.pay/2):j.pay;m.gold+=p;sum+=p;say(W,`You brought ${j.what} to ${t.name}${late?', late,':''} and were paid ${p} gold.`,'good')}
  m.jobs=m.jobs.filter(j=>j.to!==t.id);return sum}

// ---- the player ----
function dockPlayer(W,t){const m=W.me;m.port=t.id;m.dest=null;m.auto=false;m.x=t.ax;m.y=t.ay;m.v=0;m.route=null;m.want=m.leg=undefined;
  t.news[t.id]=reportOf(t,W.day);shareNews(m.news,t.news)
  payJobs(W,t);postJobs(W,t);
  // never a dead end: with an empty hold, an empty purse and no job, someone gives you a start
  if(!held(m)&&!m.jobs.length&&m.gold+W.owners.me.bank<100&&W.day>1){m.gold+=250;say(W,`An old shipmate in ${t.name} gives you 250 gold to get going again.`,'good')}
  if(m.stores!==false)stock(W,m,t)}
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
    m.gold=Math.max(0,m.gold-dayCost(m)*dt/DAY);m.food=Math.max(0,m.food-m.crew*dt/DAY);
    if(m.food<=0&&m.crew>minCrew(m.cls)&&Math.random()<dt/DAY){m.crew--;if(!m.hungry){m.hungry=true;say(W,'The food has run out, and hands are being lost. Make port.','bad')}}else if(m.food>0)m.hungry=false;
    if(turn)m.auto=false;
    if(m.auto&&m.dest){const t=townOf(W,m.dest);sail(W,m,pilot(W,m,t,dt),dt);if(arrived(m,t)){dockPlayer(W,t);docked=t}}
    else sail(W,m,turn||(m.course!=null?clamp(wrap(m.course-m.h)*3,-1,1):0),dt,HAND)}
  for(let i=W.ships.length-1;i>=0;i--){const s=W.ships[i];
    if(s.kind==='rival')s.gold=Math.max(0,s.gold-dayCost(s)*dt/DAY); // same running costs as the player
    if(s.kind==='pirate'){pirateSails(W,s,dt);continue}
    if(s.port){atPort(W,s,dt);continue}
    const t=townOf(W,s.dest);
    if(W.quick){s.eta-=dt/DAY;if(s.eta<=0)makePort(W,s,t);continue} // balance tests skip the steering
    sail(W,s,pilot(W,s,t,dt),dt);if(arrived(s,t))makePort(W,s,t)}
  while(W.tick>=.25){W.tick-=.25;quarterDay(W)}
  return docked}
function quarterDay(W){
  if(Math.random()<.06&&W.ships.filter(s=>s.kind==='pirate').length<PIRATES[W.pirates.number])spawnPirate(W);
  for(const t of W.towns){const was=sizeName(t.pop),b=t.pop;dayInTown(t,.25);const now=sizeName(t.pop);
    if(now!==was)say(W,t.pop>b?`${t.name} has grown into a ${now.toLowerCase()}.`:`${t.name} has shrunk to a ${now.toLowerCase()}.`,t.pop>b?'good':'bad')}
  if(Math.floor(W.day/30)>Math.floor((W.day-.25)/30)){
    const lucky=landSettlers(W.towns);if(lucky.came>30)say(W,`A ship from Europe landed ${lucky.came} settlers at ${lucky.name}.`);
    for(const t of W.towns){const b=townSpends(t);if(b)say(W,`${t.name} has built ${b} from its taxes.`,'good');
      t.hist.push(Math.round(t.pop));if(t.hist.length>120)t.hist.splice(1,1)}
    const people=W.towns.reduce((n,t)=>n+t.pop,0),n=W.ships.filter(s=>s.kind==='rival').length;
    if(n<32&&people/n>2300){const s=addRival(W,W.towns[Math.random()*W.towns.length|0]);say(W,`A new merchant, ${s.name}, has set up at ${townOf(W,s.port).name}.`,'rival')}}
}
function runDays(W,n){for(let i=0;i<n*DAY*4;i++)step(W,.25)}
const wealth=(W,s)=>s.gold+(W.owners[s.owner]?.bank||0)+shipWorth(s.cls)+GOOD.reduce((v,g)=>v+(s.cargo[g]?.n||0)*GOODS[g].base,0);
// old saves are brought up to date here, one version at a time; null means it can't be read
function bringForward(W){if(!W||!W.v||!W.towns||W.v>SAVE_VERSION)return null;
  if(W.v===1){for(const t of W.towns)Object.assign(t,{treasury:0,built:[],came:0});W.v=2}
  if(W.v===2){Object.assign(W,{pirates:{number:'none',strength:'fair'},fight:null});for(const t of W.towns)Object.assign(t,{jobs:[],jobsDay:-99});for(const o of[W.me,...W.ships])Object.assign(o,{hull:1,sails:1});Object.assign(W.me,{crew:Math.min(40,CLASSES[W.me.cls].crew),jobs:[]});W.me.food=W.me.crew*FOOD_DAYS;W.v=3}
  return W}
