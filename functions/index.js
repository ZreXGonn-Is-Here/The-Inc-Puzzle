const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {initializeApp}=require("firebase-admin/app");
const {getDatabase}=require("firebase-admin/database");
initializeApp({databaseURL:"https://maze-50-default-rtdb.firebaseio.com"});
const db=getDatabase();
const WELL={x:1700,y:1925,r:72};
const ARENA={left:1218,right:2220,top:1588,bottom:2150,bossX:1700,bossY:1710};
function fail(code,message){throw new HttpsError(code,message)}
async function roomAndPlayer(roomId,uid){
 if(!roomId||!/^[A-HJ-NP-Z2-9]{6}$/.test(roomId))fail("invalid-argument","Room ID tidak valid.");
 const snap=await db.ref("rooms/"+roomId).get();if(!snap.exists())fail("not-found","Room tidak ditemukan.");
 const room=snap.val();if(!room.players?.[uid])fail("permission-denied","Kamu bukan anggota room.");
 return room;
}
exports.startBoss=onCall({region:"us-central1"},async req=>{
 if(!req.auth)fail("unauthenticated","Login diperlukan.");
 const room=await roomAndPlayer(req.data?.roomId,req.auth.uid);
 if(room.host!==req.auth.uid)fail("permission-denied","Hanya host yang dapat memulai boss.");
 if(room.game?.mode!=="teammate")fail("failed-precondition","Boss hanya tersedia di Teammate Maze.");
 const ts=room.game?.teamState;
 if(!ts?.plates?.every(Boolean)||!ts?.torches?.every(Boolean))fail("failed-precondition","Selesaikan empat tombol dan empat obor dahulu.");
 const path=db.ref("rooms/"+req.data.roomId+"/game/boss");
 const result=await path.transaction(old=>{
  if(old?.active&&(old.startedAt||0)>=(room.game?.startedAt||0))return;
  return {active:true,hp:200,maxHp:200,targetUid:null,targetName:null,targetAt:0,round:0,defeated:false,startedAt:Date.now(),lastTickAt:0,attackCooldowns:{},recentAttackIds:{}};
 });
 if(!result.committed)fail("already-exists","Boss sudah aktif.");
 return {ok:true,boss:result.snapshot.val()};
});
exports.bossAttack=onCall({region:"us-central1"},async req=>{
 if(!req.auth)fail("unauthenticated","Login diperlukan.");
 const uid=req.auth.uid,{roomId,kind,attackId}=req.data||{};
 const room=await roomAndPlayer(roomId,uid);
 if(room.game?.mode!=="teammate")fail("failed-precondition","Mode bukan Teammate Maze.");
 const p=room.players[uid];
 if(!p||p.active===false||!Number.isFinite(p.x)||!Number.isFinite(p.y))fail("failed-precondition","Posisi pemain belum tersinkron.");
 if(p.x<ARENA.left||p.x>ARENA.right||p.y<ARENA.top||p.y>ARENA.bottom)fail("failed-precondition","Masuk arena boss untuk menyerang.");
 const distance=Math.hypot(p.x-ARENA.bossX,p.y-ARENA.bossY);
 if(kind!=="slash"&&kind!=="skill")fail("invalid-argument","Jenis serangan tidak dikenal.");
 if(distance>(kind==="slash"?210:490))fail("failed-precondition","Boss terlalu jauh dari jangkauan serangan.");
 if(typeof attackId!=="string"||attackId.length>100)fail("invalid-argument","ID serangan tidak valid.");
 const path=db.ref("rooms/"+roomId+"/game/boss");let outcome={accepted:false,reason:"Serangan tidak diterima."};
 const result=await path.transaction(old=>{
  if(!old?.active||old.defeated)return;
  const ids=old.recentAttackIds||{};if(ids[attackId]){outcome={accepted:false,reason:"Serangan ini sudah diproses."};return;}
  const cooldowns=old.attackCooldowns||{},now=Date.now(),wait=kind==="slash"?550:2400,last=cooldowns[uid]||0;
  if(now-last<wait){outcome={accepted:false,reason:"Tunggu sebentar sebelum menyerang lagi."};return;}
  const hp=Math.max(0,(old.hp||200)-10),newIds={...ids,[attackId]:true};
  const idKeys=Object.keys(newIds);if(idKeys.length>80)delete newIds[idKeys[0]];
  outcome={accepted:true,damage:10,hp};
  return {...old,hp,defeated:hp<=0,targetUid:hp<=0?null:old.targetUid,targetName:hp<=0?null:old.targetName,targetAt:hp<=0?0:old.targetAt,attackCooldowns:{...cooldowns,[uid]:now},recentAttackIds:newIds,updatedAt:now};
 });
 if(!result.committed)return outcome;
 return {...outcome,hp:result.snapshot.val()?.hp,defeated:!!result.snapshot.val()?.defeated};
});
exports.bossTick=onCall({region:"us-central1"},async req=>{
 if(!req.auth)fail("unauthenticated","Login diperlukan.");
 const roomId=req.data?.roomId,uid=req.auth.uid,room=await roomAndPlayer(roomId,uid);
 if(room.host!==uid)fail("permission-denied","Hanya host yang menjalankan siklus boss.");
 if(room.game?.mode!=="teammate")fail("failed-precondition","Mode bukan Teammate Maze.");
 const players=Object.values(room.players||{}).filter(p=>p.active!==false&&Number.isFinite(p.x)&&Number.isFinite(p.y));
 if(!players.length)return {ok:false,reason:"Tidak ada pemain aktif."};
 const path=db.ref("rooms/"+roomId+"/game/boss");let event=null;
 const result=await path.transaction(old=>{
  if(!old?.active||old.defeated)return;
  const now=Date.now();if(now-(old.lastTickAt||0)<850)return;
  let next={...old,lastTickAt:now};
  if(!old.targetUid){
   const chosen=players[Math.floor(Math.random()*players.length)];
   next.targetUid=chosen.uid;next.targetName=chosen.name||"Pemain";next.targetAt=now+10000;next.round=(old.round||0)+1;
   event={type:"target",uid:chosen.uid,name:next.targetName};
  }else if(now>=(old.targetAt||0)){
   const target=room.players?.[old.targetUid];
   const hidden=!!target&&Math.hypot((target.x||0)-WELL.x,(target.y||0)-WELL.y)<=WELL.r;
   if(!hidden&&target){
    event={type:"caught",uid:old.targetUid,name:old.targetName};
    next.lastCaughtUid=old.targetUid;next.lastCaughtAt=now;
   }else event={type:"escaped",uid:old.targetUid,name:old.targetName};
   next.targetUid=null;next.targetName=null;next.targetAt=0;next.lastOutcome=hidden?"hidden":"caught";next.lastOutcomeAt=now;
  }
  return next;
 });
 if(event?.type==="caught")await db.ref("rooms/"+roomId+"/players/"+event.uid).update({x:150,y:1620,caughtAt:Date.now()});
 return {ok:true,event,boss:result.snapshot.val()||null};
});

exports.resetBoss=onCall({region:"us-central1"},async req=>{
 if(!req.auth)fail("unauthenticated","Login diperlukan.");
 const roomId=req.data?.roomId,room=await roomAndPlayer(roomId,req.auth.uid);
 if(room.host!==req.auth.uid)fail("permission-denied","Hanya host yang dapat mengatur ulang boss.");
 await db.ref("rooms/"+roomId+"/game/boss").remove();
 return {ok:true};
});
