// Ship classes and sailing data, carried over unchanged from the sea battle (step 1).
'use strict';
// rig decides how close to the wind she can point and where she is fastest
const RIGS={fore:{eye:36,polar:[[0,0],[32,0],[45,.6],[70,.85],[95,.95],[130,1],[180,.72]]},
mixed:{eye:44,polar:[[0,0],[40,0],[52,.5],[75,.75],[100,.92],[135,1],[180,.78]]},
square:{eye:52,polar:[[0,0],[48,0],[60,.45],[80,.68],[100,.85],[135,1],[180,.86]]},
galleon:{eye:61,polar:[[0,0],[57,0],[70,.42],[95,.68],[125,.93],[150,1],[180,.96]]}};
const CLASSES={};
// family, rig, speed, turn, length, beam, masts, hull per broadside gun, [id, name, guns, crew, cargo]
for(const[fam,rig,max,turn,len,beam,masts,tough,list]of[
['Pinnace','fore',82,42,36,12,1,18,[['tartane','Tartane',8,50,20],['pinnace','Pinnace',10,60,25],['mailrunner','Mail Runner',12,80,30]]],
['Sloop','fore',74,35,46,15,1,18,[['sloop','Sloop',12,75,40],['warsloop','War Sloop',16,100,50],['royalsloop','Royal Sloop',20,125,60]]],
['Barque','mixed',56,24,54,19,3,21,[['coastbarque','Coastal Barque',12,75,60],['barque','Barque',16,100,70],['oceanbarque','Ocean Barque',16,125,80]]],
['Fluyt','square',46,17,60,24,3,22,[['fluyt','Fluyt',8,50,80],['greatfluyt','Great Fluyt',12,75,100],['westindiaman','West Indiaman',16,100,120]]],
['Brig','mixed',66,28,62,19,2,18,[['brigantine','Brigantine',20,125,60],['brig','Brig',24,150,70],['warbrig','War Brig',32,200,80]]],
['Merchantman','square',50,15,70,26,3,23,[['merchantman','Merchantman',16,125,100],['greatmerchantman','Great Merchantman',20,125,120],['eastindiaman','East Indiaman',20,150,140]]],
['Frigate','square',70,21,78,22,3,18,[['frigate','Frigate',32,200,80],['heavyfrigate','Heavy Frigate',40,250,90],['shipofline','Ship of the Line',48,300,100]]],
['War galleon','galleon',57,15,76,27,3,22,[['fastgalleon','Fast Galleon',24,160,80],['wargalleon','War Galleon',32,200,90],['flaggalleon','Flag Galleon',40,250,100]]],
['Treasure galleon','galleon',46,12,80,30,3,22,[['tradegalleon','Trade Galleon',20,100,120],['royalgalleon','Royal Galleon',32,150,130],['treasuregalleon','Treasure Galleon',40,200,140]]]])
  list.forEach(([id,name,total,crew,cargo],i)=>CLASSES[id]={fam,name,rig,max,turn:turn-i,len:len+i*4,beam:beam+i,masts,guns:total/2,total,crew,cargo,hull:40+total/2*tough});
const D=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),rnd=(a,b)=>a+Math.random()*(b-a);
function polar(a,P){const d=a/D;for(let i=1;i<P.length;i++){const[x1,y1]=P[i-1],[x2,y2]=P[i];if(d<=x2)return y1+(y2-y1)*(d-x1)/(x2-x1)}return P[P.length-1][1]}
