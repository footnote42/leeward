// The port, news, ledger and menu screens. They call the world's rules; they hold none of their own.
'use strict';
const $=id=>document.getElementById(id),coin=n=>Math.round(n).toLocaleString('en-GB'),plural=(n,w)=>`${coin(n)} ${w}${Math.round(n)===1?'':'s'}`;
const ago=(W,d)=>{const n=Math.max(0,Math.floor(W.day-d));return n===0?'today':n===1?'yesterday':`${n} days ago`};
const ui={tab:'market',lot:5,to:null,opts:{trade:'easy',start:'gold'}};
const dot=k=>`<span class="dot" style="background:${GOODS[k].col}"></span>`;
const growth=t=>{const p=t.trend*30*100;return Math.abs(p)<.15?'holding steady':`${p>0?'growing':'shrinking'} ${Math.abs(p).toFixed(1)}% a month`};
const sailDays=(W,a,b)=>{ // a guess from the route, today's wind and this ship
  const k=a.id+'>'+b.id,r=ROUTES[k]||(ROUTES[k]=findRoute(a.ax,a.ay,b.ax,b.ay));if(!r)return 9;let d=0;
  for(let i=1;i<r.length;i++){const dx=r[i][0]-r[i-1][0],dy=r[i][1]-r[i-1][1],h=Math.atan2(dy,dx);let v=0;for(let q=-14;q<=14;q++)v=Math.max(v,drive(W.me.cls,angleOff(W,h+q*5*D))*Math.cos(q*5*D));d+=Math.hypot(dx,dy)/(CLASSES[W.me.cls].max*1.35*v)}
  return Math.max(1,Math.round(d*1.1))};

function portScreen(W){
  const t=townOf(W,W.me.port),m=W.me,others=W.towns.filter(o=>o!==t),scroll=$('port').scrollTop;
  if(!others.some(o=>o.id===ui.to))ui.to=others[0].id;
  const to=townOf(W,ui.to);
  $('port').innerHTML=`<div id="view"><canvas></canvas><h1>${t.name}</h1><p>${sizeName(t.pop)} of ${coin(t.pop)} people, ${growth(t)}</p></div>
  <div id="sail"><strong>${coin(m.gold)} gold</strong><span>Hold ${held(m)} of ${CLASSES[m.cls].cargo}</span><span>${dateOf(W.day)}</span><span class="grow"></span>
    <label>Sail to <select id="to">${others.map(o=>`<option value="${o.id}" ${o.id===ui.to?'selected':''}>${o.name}, about ${sailDays(W,t,o)} days</option>`).join('')}</select></label>
    <button class="main" data-do="auto">Set autopilot and sail</button><button data-do="hand">Steer her yourself</button><button data-do="menu">Menu</button></div>
  <div id="body"><aside>${townSide(W,t)}</aside><main><div class="tabs">${[['market','Market'],['news','Prices elsewhere'],['yard','Shipyard'],['harbour','Harbour office']].map(([k,n])=>`<button data-tab="${k}" class="${ui.tab===k?'on':''}">${n}</button>`).join('')}</div>${{market:marketTab,news:newsTab,yard:yardTab,harbour:harbourTab}[ui.tab](W,t,to)}</main></div>`;
  drawTown($('view').firstChild,t);$('port').scrollTop=scroll}

function townSide(W,t){
  const bars=NEEDS.filter(n=>!GOODS[n[1]].luxury||t.pop>LUX_FROM).map(([n,k])=>{const v=clamp(t.stock[k]/(useOf(k,t.pop)*COVER*.9),0,1);return`<div class="need"><span>${n}</span><i><i style="width:${v*100}%;background:${v<.3?'#d8432f':v<.6?'#e5a823':'#2f9c68'}"></i></i><span class="soft">${v<.12?'none left':v<.3?'very short':v<.6?'short':v<.9?'enough':'plenty'}</span></div>`}).join('');
  const h=[...t.hist,t.pop],lo=Math.min(...h)*.95,hi=Math.max(...h)*1.05,pts=h.map((p,i)=>`${(i/(h.length-1)*260).toFixed(1)},${(54-(p-lo)/(hi-lo)*48).toFixed(1)}`).join(' ');
  const makes=Object.keys(t.makes).map(k=>GOODS[k].name.toLowerCase()+(RECIPES[k]?` (from ${Object.keys(RECIPES[k]).map(i=>GOODS[i].name.toLowerCase()).join(' and ')})`:'')).join(', ');
  return`<h3>${moodName(t.mood)}</h3>${bars}<p class="soft">Keep these filled and settlers come. Let them run out and people leave.${t.pop<=LUX_FROM?` Past ${coin(LUX_FROM)} people the town will want tobacco too.`:''}</p>
  <h3>People</h3><svg viewBox="0 0 260 60" width="100%" role="img" aria-label="Population since the start"><polyline points="${pts}" fill="none" stroke="#0d7f8c" stroke-width="3" stroke-linejoin="round"/></svg><div class="soft">From ${coin(t.hist[0])} at the start to ${coin(t.pop)} now</div>
  <h3>Makes</h3><div>${makes}</div><h3>Talk of the port</h3>${W.log.slice(0,6).map(l=>`<div class="${l.kind==='good'||l.kind==='bad'?l.kind:'soft'}">${l.text}</div>`).join('')||'<div class="soft">All quiet.</div>'}`}

function marketTab(W,t,to){
  const tr=tradeOf(W),m=W.me,n=m.news[to.id];
  const rows=GOOD.map(k=>{const tg=targetOf(t,k),h=m.cargo[k],ask=priceAt(k,t.stock[k]-1,tg,tr.k)*(1+tr.cut),avg=h?h.cost/h.n:0,out=h?saleValue(k,t.stock[k],tg,h.n,tr)/h.n:0,there=newsPrice(to,n,k,tr)*(1-tr.cut),q=ask/GOODS[k].base;
    return`<tr><td>${dot(k)}${GOODS[k].name}</td><td>${Math.floor(t.stock[k])}</td><td>${coin(ask)}<small>${q<.75?'cheap':q>1.5?'very dear':q>1.15?'dear':'fair'}</small></td><td class="${there>ask*1.05?'good':''}">${coin(there)}</td><td>${h?h.n:''}</td><td class="wide">${h?avg.toFixed(1):''}</td><td>${h?`<span class="${out>avg?'good':'bad'}">${out.toFixed(1)}</span><small>${out>avg?'+':'−'}${coin(Math.abs(out-avg)*h.n)} in all</small>`:''}</td><td><button data-buy="${k}" ${t.stock[k]<1||m.gold<ask||!roomIn(m)?'disabled':''}>Buy</button><button data-sell="${k}" ${h?'':'disabled'}>Sell</button></td></tr>`}).join('');
  let tip='';
  if(tr.advice){const p=planTrip(t,to,n,roomIn(m),m.gold,tr),best=W.towns.filter(o=>o!==t).map(o=>[o,planTrip(t,o,m.news[o.id],roomIn(m),m.gold,tr).profit/(sailDays(W,t,o)+1)]).sort((a,b)=>b[1]-a[1])[0][0],l=Object.entries(p.load).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,q])=>`${q} ${GOODS[k].name.toLowerCase()}`).join(', ');
    tip=`<p class="tip">${l?`For ${to.name}, you could load ${l}. If the news still holds, that makes about ${coin(p.profit)} gold.`:roomIn(m)?`Nothing here looks worth taking to ${to.name}.`:'Your hold is full.'}${best!==to?` The best use of your time looks like ${best.name}.`:''}</p>`}
  return`${tip}<div class="row" style="margin:0 0 6px"><span>Tonnes at a time</span>${[1,5,20,999].map(v=>`<button data-lot="${v}" class="${ui.lot===v?'on':''}">${v===999?'All':v}</button>`).join('')}<button data-do="sellall" ${held(m)?'':'disabled'}>Sell everything</button></div>
  <table><thead><tr><th>Goods</th><th>In stock</th><th>Costs here</th><th>${to.name}<br>${ago(W,n.day)}</th><th>You hold</th><th class="wide">You paid<br>on average</th><th>Sells here<br>on average</th><th></th></tr></thead><tbody>${rows}</tbody></table>
  <p class="soft">Each tonne you buy or sell moves the price. Prices for ${to.name} are news a ship brought, so they may have changed.</p>`}

function newsTab(W){const m=W.me,tr=tradeOf(W),ts=W.towns;
  return`<div class="scroll"><table><thead><tr><th>Goods</th>${ts.map(o=>`<th>${o.name}<br><span style="font-weight:500">${ago(W,m.news[o.id].day)}</span></th>`).join('')}</tr></thead><tbody>${GOOD.map(k=>{const p=ts.map(o=>newsPrice(o,m.news[o.id],k,tr)),lo=Math.min(...p),hi=Math.max(...p);return`<tr><td>${dot(k)}${GOODS[k].name}</td>${p.map(v=>`<td class="${v===lo?'good':v===hi?'bad':''}" style="${v===lo||v===hi?'font-weight:800':''}">${coin(v)}</td>`).join('')}</tr>`}).join('')}
  <tr><td>People</td>${ts.map(o=>`<td>${coin(m.news[o.id].pop)}<small>${moodName(m.news[o.id].mood).toLowerCase()}</small></td>`).join('')}</tr></tbody></table></div><p class="soft">Green is the cheapest known price and red the dearest. Mail ships and merchants carry this news from port to port, so distant ports are often out of date.</p>`}

const yardLimit=t=>t.big?999:t.pop<2000?0:t.pop<3500?60:t.pop<6000?100:999;
function shipDeal(W,t,id){const p=shipParts(id),m=W.me,tr=tradeOf(W);let mat=0,own=[];
  for(const k of['timber','cloth','iron']){const mine=Math.min(p[k],m.cargo[k]?.n||0),need=p[k]-mine;if(mine)own.push(`${mine} ${k}`);for(let i=0;i<need;i++)mat+=priceAt(k,t.stock[k]-i-1,targetOf(t,k),tr.k)*(1+tr.cut)}
  const used=['timber','cloth','iron'].reduce((n,k)=>n+Math.min(p[k],m.cargo[k]?.n||0),0);
  return{p,mat,own,back:shipWorth(m.cls)*.7,total:p.gold+mat-shipWorth(m.cls)*.7,fits:held(m)-used<=CLASSES[id].cargo}}
function yardTab(W,t){const lim=yardLimit(t),m=W.me,c=CLASSES[m.cls];
  if(!lim)return`<h3>No shipyard yet</h3><p>${t.name} needs about 2,000 people before a yard opens. Havana and Port Royal build every size.</p>`;
  return`<p>You sail the ${m.ship}, a ${c.name} with ${c.cargo} cargo and ${c.total} guns. The yard takes her in part payment. Bring your own timber, cloth and iron to save on materials.</p><div class="ships">${Object.keys(CLASSES).filter(k=>k!==m.cls&&CLASSES[k].cargo<=lim).sort((a,b)=>shipWorth(a)-shipWorth(b)).map(k=>{const s=CLASSES[k],d=shipDeal(W,t,k);return`<div><strong>${s.name}</strong><div>${s.cargo} cargo, ${s.total} guns, speed ${s.max}</div><div class="soft">Labour ${coin(d.p.gold)}, materials ${coin(d.mat)} (${d.p.timber} timber, ${d.p.cloth} cloth, ${d.p.iron} iron${d.own.length?`; using your ${d.own.join(', ')}`:''})</div><button data-ship="${k}" ${m.gold<d.total||!d.fits?'disabled':''}>${d.total>=0?`Pay ${coin(d.total)}`:`Get ${coin(-d.total)} back`}</button>${d.fits?'':' <span class="bad">Your cargo won’t fit</span>'}</div>`}).join('')}</div>`}
function takeShip(W,t,id){const m=W.me,d=shipDeal(W,t,id);if(m.gold<d.total||!d.fits)return;
  for(const k of['timber','cloth','iron']){const h=m.cargo[k],mine=Math.min(d.p[k],h?.n||0);if(mine){h.cost*=1-mine/h.n;h.n-=mine;if(!h.n)delete m.cargo[k]}t.stock[k]=Math.max(0,t.stock[k]-(d.p[k]-mine))}
  m.gold-=d.total;m.cls=id;say(W,`The ${m.ship} is now a ${CLASSES[id].name}.`,'good')}
function harbourTab(W){const m=W.me,b=W.owners.me.bank;
  return`<h3>Strongbox</h3><p>${coin(b)} gold is stored ashore, and you can reach it from any port. You carry ${coin(m.gold)}. It pays to store some once there are pirates about.</p><div class="row"><button data-bank="1" ${m.gold<1?'disabled':''}>Store half</button><button data-bank="2" ${m.gold<1?'disabled':''}>Store all</button><button data-bank="-1" ${b<1?'disabled':''}>Take it all out</button></div>
  <h3>Stay in port</h3><p>Time stands still while you are in port. If you want prices to move, you can wait.</p><div class="row"><button data-wait="7">Wait a week</button><button data-wait="30">Wait a month</button></div>
  <h3>Running costs</h3><p>The ${m.ship} costs about ${coin(dayCost(m)*30)} gold a month at sea.</p>`}

function portSheet(W,t){const m=W.me,n=m.news[t.id];ui.sheet=t.id;$('sheet').hidden=false;
  $('sheet').innerHTML=`<h2>${t.name}</h2><div class="soft">News from ${ago(W,n.day)}: ${coin(n.pop)} people, ${moodName(n.mood).toLowerCase()}</div><table style="margin-top:10px"><tbody>${GOOD.map(k=>{const h=m.cargo[k],p=newsPrice(t,n,k,tradeOf(W));return`<tr><td>${dot(k)}${GOODS[k].name}</td><td>${coin(p)}</td><td>${h?`you hold ${h.n}, paid ${coin(h.cost/h.n)}`:''}</td></tr>`}).join('')}</tbody></table><div class="row"><button class="main" data-pilot="${t.id}">Autopilot there</button><button data-close="1">Close</button></div>`}
function ledgerSheet(W){ui.sheet='ledger';$('sheet').hidden=false;const m=W.me,all=[m,...W.ships.filter(s=>s.kind==='rival')].sort((a,b)=>wealth(W,b)-wealth(W,a)),at=all.indexOf(m);
  $('sheet').innerHTML=`<h2>Ledger</h2><p>You are number ${at+1} of ${all.length} merchants in the Caribbean.</p><table><tbody>${all.filter((s,i)=>i<8||s===m).map(s=>`<tr style="${s===m?'font-weight:800':''}"><td>${s.name}<small>${CLASSES[s.cls].name}</small></td><td>${coin(wealth(W,s))}</td></tr>`).join('')}</tbody></table><h3 style="margin-top:16px">In your hold</h3><p>${cargoText(m)}</p><h3>Towns, by latest news</h3><table><tbody>${W.towns.map(t=>{const n=m.news[t.id];return`<tr><td>${t.name}<small>${ago(W,n.day)}</small></td><td>${coin(n.pop)}<small>${moodName(n.mood).toLowerCase()}</small></td></tr>`}).join('')}</tbody></table><div class="row"><button data-close="1">Close</button></div>`}

const CHOICES={trade:['Trade',{easy:['Easy','Wide margins, and advice on what to load.'],normal:['Normal','Fair margins. You work out the routes.'],hard:['Tight','Thin margins. Bad guesses cost you.']}],start:['Start with',{gold:['1,500 gold','A sloop and enough to fill her hold.'],lean:['300 gold','A sloop and a few barrels’ worth. Slow at first.']}]};
function menuScreen(W,save,playing){$('menu').hidden=false;
  $('menu').innerHTML=`<div><h1>Leeward</h1><p>The Caribbean, ${START_YEAR}. Carry goods to the towns that need them, and watch them grow.</p>${playing?'<div class="row" style="margin:0 0 14px"><button class="main" data-menu="resume">Back to the game</button></div>':save?`<div class="row" style="margin:0 0 14px"><button class="main" data-menu="load">Continue from ${dateOf(save.day)}</button></div>`:''}${Object.entries(CHOICES).map(([k,[n,o]])=>`<fieldset><legend>${n}</legend><div class="opts">${Object.entries(o).map(([v,[l]])=>`<button data-opt="${k}:${v}" class="${ui.opts[k]===v?'on':''}">${l}</button>`).join('')}</div><small>${o[ui.opts[k]][1]}</small></fieldset>`).join('')}<div class="row"><button class="${playing||save?'':'main'}" data-menu="new">${ui.sure?'Start again and lose the saved game':'New game'}</button></div><p class="soft" style="margin:14px 0 0">Pirates and paid jobs are not in yet. Your game saves itself each time you reach port.</p></div>`}
