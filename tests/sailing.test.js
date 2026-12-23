const{test}=require('node:test'),assert=require('node:assert');const L=require('./load.js');
test('the autopilot reaches every port from every other, in the nimblest and the clumsiest ship',()=>{
  const W=L.newWorld(),trips=[];W.ships=[];
  for(const cls of['sloop','treasuregalleon'])for(const a of W.towns)for(const b of W.towns)if(a!==b){const s=L.vessel('test',cls,a,{});L.leave(s,b);trips.push({s,a,b})}
  for(let d=0;d<220&&trips.some(t=>!t.done);d+=.05){L.step(W,.25);for(const t of trips)if(!t.done){L.sail(W,t.s,L.pilot(W,t.s,t.b,.25),.25);assert(!L.isLand(t.s.x,t.s.y));t.done=L.arrived(t.s,t.b)}}
  assert.deepEqual(trips.filter(t=>!t.done).map(t=>`${t.s.cls} ${t.a.name} to ${t.b.name}`),[])});
test('two years pass with no ship stuck, no broken numbers and fresh enough news',()=>{
  const W=L.newWorld({pirates:"many"}),seen=new Map();
  for(let i=0;i<730*20;i++){L.step(W,.25);for(const s of W.ships){const r=seen.get(s);if(!r||r.dest!==s.dest)seen.set(s,{dest:s.dest,day:W.day});else if(s.dest)assert(W.day-r.day<250,`${s.name} has been bound for ${s.dest} for 250 days`)}}
  for(const t of W.towns){assert(t.pop>0&&isFinite(t.pop));for(const g of L.GOOD)assert(t.stock[g]>=0&&isFinite(t.stock[g]),t.name+' '+g)}
  for(const s of W.ships)assert(s.gold>=-1e-6&&isFinite(s.gold));
  const ages=W.towns.flatMap(t=>W.towns.map(o=>W.day-t.news[o.id].day));assert(ages.reduce((a,b)=>a+b)/ages.length<90)});
