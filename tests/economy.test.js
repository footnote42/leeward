const{test}=require('node:test'),assert=require('node:assert');const L=require('./load.js');
const fresh=()=>L.newWorld({trade:'normal'});
test('scarce goods cost more, and selling pushes the price down',()=>{
  const W=fresh(),t=W.towns[0],m=W.me,k=L.tradeOf(W).k,p=()=>L.priceAt('grain',t.stock.grain,L.targetOf(t,'grain'),k);
  t.stock.grain=5;const dear=p();t.stock.grain=60;assert(p()<dear);
  m.cargo.grain={n:20,cost:200};const before=p();L.sell(W,m,t,'grain',20);assert(p()<before)});
test('buying and selling back in one port never pays, at any trade setting',()=>{
  for(const trade in L.TRADE){const W=L.newWorld({trade}),m=W.me;for(const g of L.GOOD){const was=m.gold;L.buy(W,m,W.towns[0],g,15);L.sell(W,m,W.towns[0],g,15);assert(m.gold<=was+1e-6,trade+' '+g)}}});
test('the average price paid is what was really spent',()=>{
  const W=fresh(),m=W.me,t=W.towns[0];t.stock.sugar=50;const was=m.gold,r=L.buy(W,m,t,'sugar',10);assert.equal(r.n,10);assert(Math.abs(was-m.gold-m.cargo.sugar.cost)<1e-6)});
test('no purchase goes past the hold or the purse',()=>{
  const W=fresh(),m=W.me,t=W.towns[0];t.stock.sugar=500;L.buy(W,m,t,'sugar',999);assert(L.held(m)<=L.CLASSES[m.cls].cargo);assert(m.gold>=0)});
test('a supplied town grows and a neglected one shrinks',()=>{
  const[a,b]=[0,0].map(()=>L.newTowns()[4]);
  for(let i=0;i<360;i++){for(const g of L.GOOD){a.stock[g]=L.targetOf(a,g)*1.3;b.stock[g]=0}L.dayInTown(a,1);L.dayInTown(b,1)}
  assert(a.pop>a.pop0*1.4,'grew to '+a.pop);assert(b.pop<b.pop0*.85,'shrank to '+b.pop)});
test('news keeps its date, and only newer news replaces it',()=>{
  const W=fresh(),t=W.towns[1],old=L.reportOf(t,3),book={[t.id]:old};t.stock.rum=99;
  L.shareNews(book,{[t.id]:L.reportOf(t,2)});assert.equal(book[t.id],old);
  L.shareNews(book,{[t.id]:L.reportOf(t,9)});assert.equal(book[t.id].day,9)});
test('a saved game comes back the same, and a newer or broken save is refused',()=>{
  const W=fresh();L.runDays(W,5);const back=L.bringForward(JSON.parse(JSON.stringify(W)));assert.equal(back.day,W.day);L.runDays(back,5);
  assert.equal(L.bringForward({...W,v:999}),null);assert.equal(L.bringForward(null),null)});
test('a player with nothing left is given a start, so a life never dead-ends',()=>{
  const W=fresh(),m=W.me;m.gold=0;W.day=50;L.dockPlayer(W,W.towns[2]);assert(m.gold>=150);const had=m.gold;L.dockPlayer(W,W.towns[2]);assert.equal(m.gold,had)});
