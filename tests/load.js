// Loads the game's plain scripts into one scope, as the browser does, and hands back what tests need.
const fs=require('fs'),path=require('path');
const src=['ships','map','economy','world'].map(f=>fs.readFileSync(path.join(__dirname,'../game/js',f+'.js'),'utf8').replace("'use strict';",'')).join('\n');
module.exports=new Function(src+';return{CLASSES,GOODS,GOOD,PORT_LIST,TRADE,ROUTES,DAY,LANDS,isLand,clearLine,findRoute,geo,newWorld,newTowns,step,runDays,dayInTown,buy,sell,planTrip,priceAt,targetOf,moodOf,reportOf,shareNews,dockPlayer,castOff,setCourse,townOf,tradeOf,roomIn,held,wealth,shipParts,shipWorth,legDays,sail,vessel,leave,pilot,arrived,bringForward,spawnPirate,afterFight,postJobs,takeJob,payJobs,foodDays,hire,minCrew,jobRoom,PIRATES,STRENGTH,landSettlers,holderOf}')();
