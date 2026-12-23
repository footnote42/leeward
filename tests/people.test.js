const{test}=require('node:test'),assert=require('node:assert');const L=require('./load.js');
const at=(W,x,y)=>{W.me.port=null;W.me.x=x;W.me.y=y;return W.me};
test('a peaceful game never has a pirate',()=>{const W=L.newWorld({pirates:'none'});W.quick=true;L.runDays(W,400);assert(!W.ships.some(s=>s.kind==='pirate'))});
test('pirates appear, never on land, and never more than the setting allows',()=>{
  const W=L.newWorld({pirates:'few'});let most=0;for(let i=0;i<250*20;i++){L.step(W,.25);const p=W.ships.filter(s=>s.kind==='pirate');most=Math.max(most,p.length);for(const s of p)assert(!L.isLand(s.x,s.y))}
  assert(most>0&&most<=L.PIRATES.few,'most '+most)});
const hunt=(cls,sugar)=>{const W=L.newWorld({pirates:'few'});W.ships=[];W.pirates.number='none';const m=at(W,...L.geo(-70,16.4)); // open water all the way west
  m.cls=cls;m.crew=40;m.course=Math.PI;m.h=Math.PI;m.gold=500;m.cargo=sugar?{sugar:{n:sugar,cost:1}}:{};
  W.ships.push(L.vessel('pirate','brigantine',{ax:m.x+70,ay:m.y,id:null},{name:'Test',crew:80,rest:0,chase:null}));W.squalls=[];
  for(let i=0;i<1200&&!W.fight&&m.x>400;i++)L.step(W,.25);return W};
test('a fast ship outruns a pirate that catches a slow one',()=>{assert(!hunt('mailrunner',10).fight);assert(hunt('fluyt',40).fight)});
test('losing costs what you carry and never what is stored',()=>{
  for(const how of['sunk','captured','paid']){const W=L.newWorld({pirates:'few'}),m=at(W,...L.geo(-79,15));m.gold=900;W.owners.me.bank=2000;m.cargo={rum:{n:5,cost:200}};W.fight={name:'Test',cls:'sloop',crew:50};const day=W.day;
    L.afterFight(W,how,{hull:.1,sails:.5,crew:8});assert.equal(W.owners.me.bank,2000);assert.deepEqual(m.cargo,{});assert.equal(m.gold,0);assert.equal(W.fight,null);
    if(how==='sunk')assert.equal(m.cls,'tartane');if(how!=='paid'){assert(m.port);assert(W.day-day>=14);assert(m.crew>=L.minCrew(m.cls))}}});
test('a paid job uses the hold, pays once on arrival, and pays half when late',()=>{
  const W=L.newWorld(),m=W.me,t=W.towns[0],to=W.towns[1];t.jobs=[{kind:'freight',to:to.id,room:10,what:'x',pay:100,due:W.day+9},{kind:'mail',to:to.id,room:0,what:'y',pay:60,due:W.day-1}];
  const room=L.roomIn(m);L.takeJob(W,t,0);assert.equal(L.roomIn(m),room-10);L.takeJob(W,t,0);const was=m.gold;L.payJobs(W,to);assert.equal(m.gold,was+130);assert.equal(m.jobs.length,0);L.payJobs(W,to);assert.equal(m.gold,was+130)});
test('a bigger crew eats faster, and running out costs hands',()=>{
  const W=L.newWorld({pirates:'none'}),m=at(W,...L.geo(-79,15));W.ships=[];m.course=0;m.sail=0;m.food=m.crew*2;const crew=m.crew;for(let i=0;i<20*15;i++)L.step(W,.25);assert.equal(m.food,0);assert(m.crew<crew&&m.crew>=L.minCrew(m.cls))});
test('forty years on, gold and towns have not run away or died out',()=>{
  const W=L.newWorld({trade:'normal'});W.quick=true;for(let i=0;i<365*40*4;i++)L.step(W,1.25);
  const rich=W.ships.reduce((n,s)=>n+s.gold,0),people=W.towns.reduce((n,t)=>n+t.pop,0),tax=W.towns.reduce((n,t)=>n+t.treasury,0);
  assert(rich<500e3,'merchants hold '+rich);assert(tax<400e3,'treasuries hold '+tax);assert(people>40e3&&people<220e3,'people '+people)});
test('a save from the first version still opens',()=>{
  const W=L.newWorld();W.v=1;W.pirates='none';delete W.fight;for(const k of['crew','food','jobs','hull','sails'])delete W.me[k];for(const t of W.towns){delete t.jobs;delete t.treasury;delete t.built}
  const b=L.bringForward(JSON.parse(JSON.stringify(W)));assert.equal(b.v,3);b.quick=true;L.runDays(b,40);assert(b.me.crew>0&&isFinite(b.me.food))});
