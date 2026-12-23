// Towns, goods, prices, growth and news. No drawing here: tests run this file on its own.
'use strict';
// base price; use = tonnes a day for each 1,000 people
const GOODS={
grain:{name:'Grain',base:14,use:.32,col:'#e3b23c'},
rum:{name:'Rum',base:40,use:.16,col:'#b5522b'},
cloth:{name:'Cloth',base:48,use:.11,col:'#7c9fd6'},
tools:{name:'Tools',base:60,use:.07,col:'#5b6670'},
tobacco:{name:'Tobacco',base:46,use:.07,col:'#8a6a2f',luxury:true},
timber:{name:'Timber',base:12,use:.06,col:'#9c6b3f'},
sugar:{name:'Sugar',base:22,use:.07,col:'#f0ead8'},
cotton:{name:'Cotton',base:20,use:.012,col:'#dfe7ea'},
iron:{name:'Iron',base:30,use:.012,col:'#3f4a52'},
barrels:{name:'Barrels',base:22,use:.03,col:'#7a4a25'}};
const GOOD=Object.keys(GOODS);
const RECIPES={rum:{sugar:.8,barrels:.4},cloth:{cotton:1.2},tools:{iron:.7,timber:.4},barrels:{timber:1}};
const NEEDS=[['Food','grain',.36],['Drink','rum',.22],['Cloth','cloth',.22],['Tools','tools',.2],['Tobacco','tobacco',.15]];
const LUX_FROM=3500; // people in a town before it starts to want luxuries

// held = who holds the town and from what year, so later versions can start in other years. The first entry is
// roughly when it was settled. (Nassau is a few years early in a 1660 game, on purpose: Wayne chose these eight.)
// makes = tonnes a day at the starting population. big = builds every size of ship from day one.
// The first PORT_COUNT of these are in play: change that one number for a bigger map.
const PORT_LIST=[
{id:'portroyal',held:[[1509,'Spain'],[1655,'England']],name:'Port Royal',at:[-76.8,17.85],pop:3200,big:true,makes:{rum:2.6,sugar:1.2}},
{id:'havana',held:[[1519,'Spain']],name:'Havana',at:[-82.35,23.17],pop:4200,big:true,makes:{tobacco:.9,sugar:2,grain:1.6,tools:.5}},
{id:'nassau',held:[[1670,'England']],name:'Nassau',at:[-77.3,25.2],pop:1400,makes:{cotton:1.9,timber:1.4,barrels:.8}},
{id:'tortuga',held:[[1630,'France']],name:'Tortuga',at:[-72.8,20.05],pop:1300,makes:{timber:2.9,barrels:1.8}},
{id:'santodomingo',held:[[1498,'Spain']],name:'Santo Domingo',at:[-69.9,18.4],pop:3000,makes:{grain:4,cloth:2.2,iron:.3}},
{id:'sanjuan',held:[[1521,'Spain']],name:'San Juan',at:[-66.1,18.5],pop:2400,makes:{grain:2.8,cloth:.8,tobacco:.5}},
{id:'cartagena',held:[[1533,'Spain']],name:'Cartagena',at:[-75.6,10.4],pop:3800,makes:{iron:1.7,tools:1.4,timber:1.3,cotton:1}},
{id:'bridgetown',held:[[1628,'England']],name:'Bridgetown',at:[-59.7,13.1],pop:2600,makes:{sugar:2.2,rum:1.6,cotton:1.1}},
{id:'willemstad',held:[[1634,'Holland']],name:'Willemstad',at:[-68.9,12.1],pop:1800,makes:{barrels:1,cloth:.8}},
{id:'portobelo',held:[[1597,'Spain']],name:'Portobelo',at:[-79.6,9.6],pop:1700,makes:{timber:1.5,iron:.6}},
];
const PORT_COUNT=8;

// how steep prices are and how much the merchants' cut is
const TRADE={easy:{name:'Easy',k:.66,cut:.02,advice:true},normal:{name:'Normal',k:.55,cut:.05},hard:{name:'Tight',k:.5,cut:.075}};
const SCALE=.5;          // tonnes moved by the whole economy: smaller makes one ship matter more
const COVER=32; // days of stock at which a price is its base price

const holderOf=(id,year=1660)=>{const h=PORT_LIST.find(p=>p.id===id).held;return(h.filter(x=>x[0]<=year).pop()||h[0])[1]};
const luxury=pop=>clamp((pop-LUX_FROM)/5000+.12,.12,1.3);
const useOf=(g,pop)=>SCALE*GOODS[g].use*pop/1000*(GOODS[g].luxury?luxury(pop):1);
const outputOf=(t,g,pop=t.pop)=>SCALE*(t.makes[g]||0)*(t.works?.[g]||1)*Math.pow(pop/t.pop0,.9);
function targetOf(t,g,pop=t.pop){let u=useOf(g,pop);for(const m in t.makes)if(RECIPES[m]?.[g])u+=RECIPES[m][g]*outputOf(t,m,pop);
  return Math.max(3,u*COVER+outputOf(t,g,pop)*8)}
const priceAt=(g,stock,target,k)=>GOODS[g].base*clamp(Math.pow(target/Math.max(stock,.4),k),.4,2.6);
// total paid for (or raised by) n tonnes, one tonne at a time
function buyCost(g,stock,target,n,tr){let s=0;for(let i=0;i<n;i++)s+=priceAt(g,stock-i-1,target,tr.k)*(1+tr.cut);return s}
function saleValue(g,stock,target,n,tr){let s=0;for(let i=0;i<n;i++)s+=priceAt(g,stock+i+1,target,tr.k)*(1-tr.cut);return s}

function newTowns(){return PORT_LIST.slice(0,PORT_COUNT).map(p=>{
  const[x,y]=geo(...p.at),[ax,ay]=nearestSea(x,y);
  const t={id:p.id,name:p.name,x,y,ax,ay,pop:p.pop,pop0:p.pop,big:!!p.big,makes:p.makes,works:Object.fromEntries(Object.keys(p.makes).map(g=>[g,1])),stock:{},mood:.5,trend:0,jobs:[],jobsDay:-99,treasury:0,built:[],came:0,hist:[p.pop],news:{}};
  for(const g of GOOD)t.stock[g]=targetOf(t,g)*(t.makes[g]?rnd(1.3,2.2):rnd(.35,.9));
  return t})}

function dayInTown(t,dt){
  for(const g in t.makes){
    let q=outputOf(t,g)*dt*clamp(1-(t.stock[g]/targetOf(t,g)-2)/1.5,0,1); // stop when the warehouses are full
    const r=RECIPES[g];if(r)for(const i in r)q=Math.min(q,t.stock[i]*.5/r[i]);
    if(r)for(const i in r)t.stock[i]-=q*r[i];
    t.stock[g]+=q;
    // workshops expand while their goods are dear at home, and fall back when they pile up
    t.works[g]=clamp(t.works[g]+(Math.pow(targetOf(t,g)/Math.max(t.stock[g],.4),.55)-.8)*.0018*dt,1,4)}
  for(const g of GOOD){const u=useOf(g,t.pop)*dt;t.stock[g]=Math.max(0,t.stock[g]-Math.min(u,t.stock[g]*.12*dt))} // people ration what is scarce
  const want=moodOf(t);t.mood+=(want-t.mood)*Math.min(1,.06*dt);
  // the bigger the town, the better it must be supplied to keep growing
  const m=t.mood-.42-t.pop/60000;t.trend=m>0?m*.0022:m*.0026;
  t.pop=clamp(t.pop*(1+t.trend*dt),600,60000);
}
// small places fish, farm and make do, so they never quite run out
// Settlers come from Europe once a month. Well-supplied towns with busy workshops get the most.
const SETTLERS=330;
function landSettlers(towns){
  const w=towns.map(t=>Math.max(0,t.mood-.4-t.pop/60000)*(1+.25*Object.values(t.works).reduce((n,v)=>n+v-1,0))*(1+.12*t.built.length)*Math.sqrt(t.pop)),sum=w.reduce((a,b)=>a+b,0);
  const full=Math.min(1,sum/90); // when everywhere is short of goods, fewer make the crossing
  towns.forEach((t,i)=>{t.came=sum?Math.round(SETTLERS*full*w[i]/sum):0;t.pop+=t.came});
  return towns.reduce((a,b)=>b.came>a.came?b:a)}
// Towns tax every sale and purchase, and spend it on public works that draw more settlers.
const WORKS=['a bigger dock','a fort','a market hall','a stone sea wall','a hospital','a second fort'];
function townSpends(t){const next=WORKS[t.built.length],price=5000*Math.pow(1.9,t.built.length);
  t.treasury=Math.max(0,t.treasury*(next?1:.96)-t.pop*.012-t.built.length*40); // watchmen, clerks and repairs, by the month
  if(next&&t.treasury>price){t.treasury-=price;t.built.push(next);return next}return null}
const supplyOf=(t,g)=>{const s=clamp(t.stock[g]/(useOf(g,t.pop)*COVER*.9),0,1);return s+(1-s)*.4*clamp(1-t.pop/4000,0,1)};
function moodOf(t){let s=0,w=0;for(const[,g,k]of NEEDS){const kk=GOODS[g].luxury?k*luxury(t.pop):k;s+=supplyOf(t,g)*kk;w+=kk}return s/w}
const MOODS=[[.25,'Desperate'],[.42,'Unhappy'],[.55,'Getting by'],[.72,'Content'],[2,'Thriving']];
const moodName=m=>MOODS.find(x=>m<x[0])[1];
const SIZES=[[1500,'Settlement'],[3000,'Small town'],[6000,'Town'],[12000,'Port city'],[1e9,'Great city']];
const sizeName=p=>SIZES.find(x=>p<x[0])[1];

// News: a town's state on one day. Mail ships carry it, so every copy has a date.
const reportOf=(t,day)=>({day,pop:Math.round(t.pop),mood:t.mood,stock:Object.fromEntries(GOOD.map(g=>[g,Math.round(t.stock[g]*10)/10]))});
function shareNews(into,from){for(const id in from)if(!into[id]||into[id].day<from[id].day)into[id]=from[id]}
const newsPrice=(t,n,g,tr)=>priceAt(g,n.stock[g],targetOf(t,g,n.pop),tr.k);

// The best load from a town to another, going by news of the other town. extra = cargo known to be heading there.
function planTrip(t,to,news,room,gold,tr,margin=1.1,extra={}){
  const load={};let profit=0,spent=0;const st={...t.stock},dst={};
  for(const g of GOOD)dst[g]=news.stock[g]+(extra[g]||0);
  while(room>0){let best=null,bg=0,bc=0;
    for(const g of GOOD){if(st[g]<2)continue;const c=priceAt(g,st[g]-1,targetOf(t,g),tr.k)*(1+tr.cut),v=priceAt(g,dst[g]+1,targetOf(to,g,news.pop),tr.k)*(1-tr.cut);
      if(v>c*margin&&v-c>bg&&spent+c<=gold){best=g;bg=v-c;bc=c}}
    if(!best)break;
    load[best]=(load[best]||0)+1;st[best]--;dst[best]++;profit+=bg;spent+=bc;room--}
  return{load,profit,spent}}
