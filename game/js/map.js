// The Caribbean: coastlines, the sea grid, and finding a way round land.
// One degree of longitude or latitude is 100 map units. North is up, so y grows southwards.
'use strict';
const LON0=-88,LAT0=28,MAPW=3050,MAPH=2050,CELL=10,COLS=MAPW/CELL,ROWS=MAPH/CELL;
const geo=(lon,lat)=>[(lon-LON0)*100,(LAT0-lat)*100];

const COASTS={
Cuba:[[-84.9,21.9],[-84.3,22.6],[-83.2,23],[-82.3,23.15],[-81.2,23.15],[-80,22.9],[-79.3,22.4],[-78,22.3],[-77.2,21.7],[-76,21.1],[-75.6,20.7],[-74.2,20.2],[-75.1,19.9],[-76.3,19.95],[-77.7,19.85],[-77.1,20.4],[-78.1,20.7],[-78.6,21.5],[-79.9,21.7],[-81.2,22.1],[-82.1,22.4],[-82.8,22.7],[-83.6,22.2],[-84.4,21.8]],
Hispaniola:[[-74.4,18.4],[-73.9,18.6],[-72.8,18.5],[-72.4,18.7],[-72.8,19.1],[-73.4,19.7],[-72.8,19.85],[-71.7,19.85],[-70.5,19.8],[-69.9,19.6],[-69.2,19.3],[-68.4,18.7],[-68.6,18.2],[-69.6,18.45],[-70.3,18.25],[-71.1,18.2],[-71.5,17.65],[-72,18.15],[-73.4,18.2]],
Jamaica:[[-78.35,18.3],[-77.9,18.52],[-77,18.4],[-76.25,18],[-76.8,17.87],[-77.2,17.7],[-77.9,17.85]],
'Puerto Rico':[[-67.2,18.45],[-66.1,18.5],[-65.65,18.35],[-65.9,18],[-67.2,17.95]],
Florida:[[-83,29],[-82.7,27.8],[-82.1,26.8],[-81.8,26],[-81.1,25.2],[-80.4,25.2],[-80.05,26.5],[-80.5,28],[-81,29]],
Andros:[[-78.3,25.1],[-77.95,24.8],[-77.75,23.95],[-78.2,24.2]],
'New Providence':[[-77.55,25.05],[-77.3,25.2],[-77.05,25.1],[-77.2,24.93],[-77.45,24.93]],
Abaco:[[-78.9,26.75],[-77.9,26.95],[-77.1,26.55],[-77.05,26],[-77.4,26.3],[-77.9,26.5]],
Eleuthera:[[-76.6,25.55],[-76.1,25.15],[-76.1,24.65],[-76.35,25.1]],
'Long Island':[[-75.3,23.7],[-74.8,23.05],[-75.1,23.15]],
Inagua:[[-73.7,21.1],[-73.1,21.3],[-72.95,21],[-73.4,20.9]],
Tortuga:[[-73.15,20.2],[-72.8,20.25],[-72.5,20.15],[-72.8,20.07]],
Curacao:[[-69.2,12.5],[-68.75,12.2],[-68.7,12],[-69.05,12.2]],
Barbados:[[-59.75,13.4],[-59.45,13.3],[-59.35,13.05],[-59.6,12.95],[-59.75,13.1]],
Trinidad:[[-61.7,10.85],[-60.9,10.85],[-61,10.1],[-61.7,10.05]],
'The Main':[[-100,18.7],[-91.5,18.7],[-90.4,21.1],[-88,21.6],[-87,21.55],[-86.8,21.1],[-87.5,20.2],[-87.5,19.3],[-87.8,18.2],[-88.3,17.5],[-88.9,15.9],[-88,15.7],[-86,15.9],[-85,15.95],[-83.3,15],[-83.4,13.5],[-83.6,12.3],[-83.7,11],[-82.7,9.7],[-81.7,9],[-80,9.35],[-79.5,9.6],[-78,9.4],[-77.3,8.6],[-76.8,8.4],[-76.3,9],[-75.6,10.2],[-75.3,10.7],[-74.8,11.1],[-74.2,11.3],[-73,11.4],[-71.8,12.35],[-71.2,12.2],[-71.9,11.4],[-71.6,10.9],[-71.2,10.9],[-70.3,11.5],[-70,12.1],[-69.6,11.5],[-68.4,11.1],[-68,10.5],[-66,10.6],[-64.8,10.1],[-64.2,10.6],[-62.3,10.6],[-62.2,9.9],[-61,9.3],[-60,8.5],[-57,6.5],[-50,5],[-50,-6],[-100,-6]],
};
// small round islands: name, lon, lat, size in degrees
for(const[n,lon,lat,r]of[['Guadeloupe',-61.5,16.2,.3],['Dominica',-61.35,15.4,.22],['Martinique',-61,14.65,.25],['St Lucia',-61,13.9,.17],['St Vincent',-61.2,13.2,.16],['Grenada',-61.7,12.1,.16],['Antigua',-61.8,17.1,.16],['St Kitts',-62.75,17.3,.16],['Virgin Islands',-64.7,18.4,.16],['Grand Cayman',-81.2,19.3,.14],['Isle of Pines',-82.8,21.65,.25]])
  COASTS[n]=[...Array(9)].map((_,i)=>{const a=i/9*2*Math.PI;return[lon+Math.cos(a)*r*(.75+.35*Math.sin(i*2.7+lon)),lat+Math.sin(a)*r]});

// split each straight edge a few times with a small fixed wobble, so coasts look natural
function roughen(pts,seed){
  let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647-.5;
  for(let k=0;k<4;k++){const o=[];
    pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length],dx=q[0]-p[0],dy=q[1]-p[1],w=r()*.3;
      o.push(p);if(Math.hypot(dx,dy)>6)o.push([(p[0]+q[0])/2-dy*w,(p[1]+q[1])/2+dx*w])});
    pts=o}
  return pts}
const LANDS=Object.entries(COASTS).map(([name,p],i)=>{const pts=roughen(p.map(q=>geo(...q)),i*977+13),xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);
  return{name,pts,box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]}});

const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if(b>y!==e>y&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const GRID=new Uint8Array(COLS*ROWS),NEAR=new Uint8Array(COLS*ROWS); // 1 = land; NEAR = 3 beside land, falling to 0 in open sea
for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const x=c*CELL+5,y=r*CELL+5;
  if(LANDS.some(l=>x>=l.box[0]&&x<=l.box[2]&&y>=l.box[1]&&y<=l.box[3]&&inside(x,y,l.pts)))GRID[r*COLS+c]=1}
for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){let n=0;
  for(let dr=-3;dr<=3;dr++)for(let dc=-3;dc<=3;dc++){const R=r+dr,C=c+dc;if(R>=0&&C>=0&&R<ROWS&&C<COLS&&GRID[R*COLS+C])n=Math.max(n,4-Math.max(Math.abs(dr),Math.abs(dc)))}
  NEAR[r*COLS+c]=n}
const isLand=(x,y)=>x<8||y<8||x>=MAPW-8||y>=MAPH-8||GRID[(y/CELL|0)*COLS+(x/CELL|0)]===1;
function clearLine(x1,y1,x2,y2){const n=Math.ceil(Math.hypot(x2-x1,y2-y1)/5);for(let i=0;i<=n;i++)if(isLand(x1+(x2-x1)*i/n,y1+(y2-y1)*i/n))return false;return true}
function nearestSea(x,y,room=0){let best=null,bd=1e9;
  for(let r=Math.max(1,(y/CELL|0)-12);r<Math.min(ROWS-1,(y/CELL|0)+13);r++)for(let c=Math.max(1,(x/CELL|0)-12);c<Math.min(COLS-1,(x/CELL|0)+13);c++){
    const i=r*COLS+c,d=Math.hypot(c*CELL+5-x,r*CELL+5-y);if(!GRID[i]&&NEAR[i]<=3-room&&d<bd){bd=d;best=[c*CELL+5,r*CELL+5]}}
  return best}

// A* over the sea grid, then drop every point that a straight line can skip
const cost=new Float32Array(COLS*ROWS),from=new Int32Array(COLS*ROWS),mark=new Int32Array(COLS*ROWS);let run=0; // kept between searches, so each one is quick
function findRoute(x1,y1,x2,y2){
  const a=nearestSea(x1,y1),b=nearestSea(x2,y2);if(!a||!b)return null;
  const S=(a[1]/CELL|0)*COLS+(a[0]/CELL|0),T=(b[1]/CELL|0)*COLS+(b[0]/CELL|0);run+=2; // mark: run = reached, run+1 = finished
  const tx=T%COLS,ty=T/COLS|0,h=i=>{const a=i%COLS-tx,b=(i/COLS|0)-ty;return Math.sqrt(a*a+b*b)},heap=[];
  const push=(f,i)=>{let k=heap.push([f,i])-1;while(k){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}};
  const pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let k=0;for(;;){let m=2*k+1;if(m>=heap.length)break;if(m+1<heap.length&&heap[m+1][0]<heap[m][0])m++;if(heap[k][0]<=heap[m][0])break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m}}return t[1]};
  cost[S]=0;from[S]=-1;mark[S]=run;push(h(S),S);
  while(heap.length){const i=pop();if(i===T)break;if(mark[i]===run+1)continue;mark[i]=run+1;
    const c=i%COLS,r=i/COLS|0;
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const C=c+dc,R=r+dr;if(C<1||R<1||C>=COLS-1||R>=ROWS-1)continue;
      const j=R*COLS+C;if(GRID[j]||dr&&dc&&(GRID[r*COLS+C]||GRID[R*COLS+c]))continue;
      const n=cost[i]+(dr&&dc?1.414:1)*(1+NEAR[j]*.5);if(mark[j]<run||n<cost[j]&&mark[j]===run){cost[j]=n;mark[j]=run;from[j]=i;push(n+h(j),j)}}}
  if(mark[T]<run)return null;
  let cells=[];for(let i=T;i>=0;i=from[i])cells.push([i%COLS*CELL+5,(i/COLS|0)*CELL+5]);cells.reverse();
  const out=[cells[0]];let k=0;
  while(k<cells.length-1){let j=Math.min(cells.length-1,k+120);while(j>k+1&&!(clearLine(...cells[k],...cells[j])&&roomy(cells[k],cells[j])))j--;out.push(cells[j]);k=j}
  return out}
// keep straight legs off the rocks where there is a choice
function roomy(p,q){const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/10);for(let i=2;i<n-1;i++){const x=p[0]+(q[0]-p[0])*i/n,y=p[1]+(q[1]-p[1])*i/n;if(NEAR[(y/CELL|0)*COLS+(x/CELL|0)]>=3)return false}return true}
