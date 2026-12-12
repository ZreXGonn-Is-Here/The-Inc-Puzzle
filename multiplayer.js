import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, setPersistence, browserLocalPersistence, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getDatabase, ref, set, get, update, remove, push, onValue, runTransaction, onDisconnect, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const status = (id,msg) => { const el=$(id); if(el) el.textContent=msg; };
const validConfig = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("ISI_") && firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("ISI_") && firebaseConfig.databaseURL && !firebaseConfig.databaseURL.includes("ISI_");
let auth=null,db=null,user=null,roomId=null,roomUnsub=null,roomData=null,posTimer=null,lastSent=0,authReady=Promise.resolve(),bossTickTimer=null;
const processingBossAttacks=new Set();
let lastStartedAt=0;
window.INCPUZZLE_REMOTE_PLAYERS=[];
window.INCPUZZLE_LOCAL_NAME="Pemain";
const nameInput=$("mpName");
function displayName(){
 const profileName=$("profileUsername")?.value?.trim();
 const name=(profileName||user?.displayName||nameInput.value.trim()||user?.email?.split("@")[0]||"Pemain").slice(0,18);
 window.INCPUZZLE_LOCAL_NAME=name;
 return name;
}
function showError(id,e,where=""){const code=e?.code?` [${e.code}]`:"";const message=e?.message?.replace("Firebase: ","")||String(e);status(id,(where?where+": ":"")+message+code)}
function readEmail(){const email=$("mpEmail").value.trim();if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error("Format email belum valid. Periksa kolom Email.");return email}
function authMethodLabel(u){const providers=(u?.providerData||[]).map(p=>p.providerId);if(providers.includes("google.com"))return "Google";if(providers.includes("password"))return "Email dan kata sandi";return providers.length?providers.join(", "):"Belum diketahui"}
function requireAuth(){if(!user)throw new Error("Masuk ke akun terlebih dahulu.");if(!db)throw new Error("Firebase belum dikonfigurasi. Isi firebase-config.js.");}
function openLobby(){$("multiScreen").style.display="grid"}
$("openMultiBtn").addEventListener("click",openLobby);
$("openMultiTopBtn").addEventListener("click",openLobby);
$("accountTopBtn").addEventListener("click",openLobby);
$("closeMultiBtn").addEventListener("click",()=>{$("multiScreen").style.display="none"});
if(!validConfig){
 status("authStatus","Firebase belum diatur. Multiplayer menunggu konfigurasi proyek.");
 status("roomStatus","Isi firebase-config.js, aktifkan Email/Password dan Realtime Database.");
 ["mpRegister","mpLogin","mpCreate","mpJoin","mpPlay","chatSend"].forEach(id=>$(id).disabled=true);
}else{
 try{
  const app=getApps().length?getApps()[0]:initializeApp(firebaseConfig);
  auth=getAuth(app);db=getDatabase(app);
  // Simpan sesi autentikasi secara lokal agar tetap aktif setelah halaman dibuka ulang.
  authReady=setPersistence(auth,browserLocalPersistence);
  onAuthStateChanged(auth,async u=>{
   user=u;
   const guestPanel=$("authGuestPanel"),profilePanel=$("authProfilePanel"),topAccount=$("accountTopBtn");
   if(u){
    nameInput.value=u.displayName||nameInput.value||u.email?.split("@")[0]||"Pemain";
    window.INCPUZZLE_LOCAL_NAME=(u.displayName||nameInput.value||u.email?.split("@")[0]||"Pemain").slice(0,18);
    if(u.email)$("mpEmail").value=u.email;
    const shownName=u.displayName||u.email?.split("@")[0]||"Pemain";
    $("profileUsername").value=shownName;
    $("profileName").textContent=shownName;
    $("profileEmail").textContent=u.email||"Email tidak tersedia";
    $("profileProvider").textContent="Masuk dengan "+authMethodLabel(u);
    const photo=$("profilePhoto"),fallback=$("profileAvatarFallback");
    if(u.photoURL){photo.src=u.photoURL;photo.hidden=false;fallback.hidden=true;}
    else{photo.hidden=true;fallback.hidden=false;fallback.textContent=(shownName.trim()[0]||"P").toUpperCase();}
    $("profileResetPassword").hidden=!(u.providerData||[]).some(p=>p.providerId==="password");
    guestPanel.hidden=true;profilePanel.hidden=false;topAccount.style.display="";
    topAccount.textContent="AKUN • "+shownName;
    status("authStatus","Masuk sebagai "+shownName+" • Metode: "+authMethodLabel(u));
   }else{
    guestPanel.hidden=false;profilePanel.hidden=true;topAccount.style.display="none";
    status("authStatus","Belum masuk.");
   }
   const active=!!u;
   ["mpCreate","mpJoin"].forEach(id=>$(id).disabled=!active);
  });
 }catch(e){status("authStatus","Gagal menginisialisasi Firebase: "+e.message)}
}
$("mpRegister").type="button";$("mpGoogle").type="button";$("mpLogin").type="button";$("mpLogout").type="button";
$("mpRegister").onclick=async e=>{
 e?.preventDefault();
 try{if(!auth)throw new Error("Firebase belum dikonfigurasi.");await authReady;const email=readEmail(),password=$("mpPassword").value;if(password.length<6)throw new Error("Kata sandi minimal 6 karakter.");const cred=await createUserWithEmailAndPassword(auth,email,password);const newName=(nameInput.value.trim()||cred.user.email?.split("@")[0]||"Pemain").slice(0,18);await updateProfile(cred.user,{displayName:newName});nameInput.value=newName;$("profileUsername").value=newName;window.INCPUZZLE_LOCAL_NAME=newName;status("authStatus","Akun berhasil dibuat.");}
 catch(e){showError("authStatus",e,"Pendaftaran email gagal")}
};
$("mpGoogle").onclick=async e=>{e?.preventDefault();try{if(!auth)throw new Error("Firebase belum dikonfigurasi.");await authReady;const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});status("authStatus","Membuka login Google...");const result=await signInWithPopup(auth,provider);status("authStatus","Berhasil masuk sebagai "+(result.user.displayName||result.user.email)+" • Metode: "+authMethodLabel(result.user));}catch(e){showError("authStatus",e,"Google login gagal")}};
$("mpLogin").onclick=async e=>{e?.preventDefault();try{if(!auth)throw new Error("Firebase belum dikonfigurasi.");await authReady;const email=readEmail();await signInWithEmailAndPassword(auth,email,$("mpPassword").value);status("authStatus","Berhasil masuk.");}catch(e){showError("authStatus",e,"Login email gagal")}};

$("saveProfileName").onclick=async()=>{
 try{
  if(!user)throw new Error("Masuk ke akun terlebih dahulu.");
  const nextName=$("profileUsername").value.trim().replace(/\\s+/g," ");
  if(nextName.length<3||nextName.length>18)throw new Error("Username harus 3–18 karakter.");
  await updateProfile(user,{displayName:nextName});
  nameInput.value=nextName;
  $("mpName").value=nextName;
  window.INCPUZZLE_LOCAL_NAME=nextName;
  $("profileName").textContent=nextName;
  $("accountTopBtn").textContent="AKUN • "+nextName;
  status("authStatus","Username berhasil disimpan.");
 }catch(e){showError("authStatus",e,"Gagal menyimpan username")}
};
$("profileResetPassword").onclick=async()=>{
 try{
  if(!user?.email)throw new Error("Email akun tidak tersedia.");
  if(!(user.providerData||[]).some(p=>p.providerId==="password"))throw new Error("Akun Google mengelola kata sandi melalui Google.");
  auth.languageCode="id";
  await sendPasswordResetEmail(auth,user.email);
  status("authStatus","Email reset kata sandi telah dikirim. Periksa kotak masuk email.");
 }catch(e){showError("authStatus",e,"Reset kata sandi gagal")}
};
$("mpLogout").onclick=async()=>{try{if(roomId)await leaveRoom();if(auth){await authReady;await signOut(auth);}}catch(e){showError("authStatus",e)}};
window.INCPUZZLE_LOCAL_UID=()=>user?.uid||'';
window.INCPUZZLE_TEAM_SYNC=async snapshot=>{try{if(!db||!roomId||!user||!snapshot)return;await update(ref(db,"rooms/"+roomId+"/game/teamState"),{...snapshot,updatedBy:user.uid,updatedAt:Date.now()})}catch(e){}};
const BOSS_ARENA={left:1218,right:2220,top:1588,bottom:2150,bossX:1700,bossY:1710};
const BOSS_WELL={x:1700,y:1925,r:72};
const bossPath=()=>ref(db,"rooms/"+roomId+"/game/boss");

window.INCPUZZLE_BOSS_START=async()=>{
  if(!db||!roomId||!user||roomData?.host!==user.uid)return;
  try{
    const path=bossPath();
    await runTransaction(path,current=>{
      if(current?.active)return current;
      return {
        active:true,hp:200,maxHp:200,targetUid:null,targetName:null,
        targetAt:0,round:0,defeated:false,roundOver:false,
        winner:null,roundOverAt:0,startedAt:Date.now(),
        lastTickAt:0,attackCooldowns:{},recentAttackIds:{}
      };
    });
  }catch(e){
    console.warn("Boss start:",e.message);
    setTimeout(()=>window.INCPUZZLE_BOSS_START_READY?.(),1200);
  }
};

function waitBossResult(uid,attackId,timeout=6500){
  return new Promise((resolve,reject)=>{
    const resultRef=ref(db,"rooms/"+roomId+"/players/"+uid+"/attackResult");
    let done=false,unsub=()=>{};
    const finish=(err,value)=>{
      if(done)return;
      done=true;
      clearTimeout(timer);
      unsub();
      if(err)reject(err);else resolve(value);
    };
    const timer=setTimeout(()=>finish(new Error("Host belum mengirim hasil serangan. Coba lagi.")),timeout);
    unsub=onValue(resultRef,snap=>{
      const result=snap.val();
      if(result?.id===attackId)finish(null,{data:result});
    },error=>finish(error));
  });
}

window.INCPUZZLE_BOSS_ATTACK=async(kind,x,y,dir)=>{
  if(!db||!roomId||!user)throw new Error("Multiplayer belum siap");
  if(kind!=="slash"&&kind!=="skill")throw new Error("Jenis serangan tidak dikenal.");
  const attackId=user.uid+"_"+Date.now()+"_"+Math.random().toString(36).slice(2);
  const resultPromise=waitBossResult(user.uid,attackId);
  try{
    await set(ref(db,"rooms/"+roomId+"/players/"+user.uid+"/attackRequest"),{
      id:attackId,kind,at:Date.now()
    });
  }catch(e){
    throw new Error("Permintaan serangan gagal dikirim: "+e.message);
  }
  return resultPromise;
};

async function processBossAttackRequests(id,players,boss){
  if(!user||roomData?.host!==user.uid||!boss?.active||boss?.defeated||boss?.roundOver)return;
  for(const [uid,p] of Object.entries(players||{})){
    const request=p?.attackRequest;
    if(!request?.id||!["slash","skill"].includes(request.kind))continue;
    if(p?.attackResult?.id===request.id)continue;
    const key=id+"_"+uid+"_"+request.id;
    if(processingBossAttacks.has(key))continue;
    processingBossAttacks.add(key);
    try{
      let accepted=false,reason="Serangan ditolak.",hp=boss.hp;
      const now=Date.now();
      const x=Number(p.x),y=Number(p.y);
      const kind=request.kind;
      const range=kind==="slash"?210:490;
      const cooldown=kind==="slash"?550:2400;
      const distance=Math.hypot(x-BOSS_ARENA.bossX,y-BOSS_ARENA.bossY);

      if(p.active===false||p.bossEliminated===true)reason="Pemain tidak aktif.";
      else if(!Number.isFinite(x)||!Number.isFinite(y))reason="Posisi pemain tidak valid.";
      else if(x<BOSS_ARENA.left||x>BOSS_ARENA.right||y<BOSS_ARENA.top||y>BOSS_ARENA.bottom)reason="Di luar arena boss.";
      else if(distance>range)reason="Terlalu jauh dari boss.";
      else{
        const attackRef=ref(db,"rooms/"+id+"/game/boss");
        let decision="Serangan ditolak.";
        const tx=await runTransaction(attackRef,current=>{
          if(!current?.active||current.defeated||current.roundOver){decision="Boss tidak sedang bertarung.";return;}
          const recent={...(current.recentAttackIds||{})};
          if(recent[request.id]){decision="Serangan sudah diproses.";return current;}
          const cooldowns={...(current.attackCooldowns||{})};
          const cooldownKey=uid+"_"+kind;
          if(now-(cooldowns[cooldownKey]||0)<cooldown){decision="Serangan masih cooldown.";return current;}
          const nextHp=Math.max(0,Number(current.hp||0)-10);
          recent[request.id]=now;
          const recentKeys=Object.keys(recent);
          while(recentKeys.length>40)delete recent[recentKeys.shift()];
          cooldowns[cooldownKey]=now;
          accepted=true;
          decision="Serangan berhasil.";
          return {
            ...current,hp:nextHp,attackCooldowns:cooldowns,
            recentAttackIds:recent,
            ...(nextHp<=0?{
              defeated:true,roundOver:true,winner:"players",
              roundOverAt:now,targetUid:null,targetName:null,targetAt:0
            }:{})
          };
        });
        const finalBoss=tx.snapshot.val();
        hp=finalBoss?.hp??boss.hp;
        reason=decision;
        if(!tx.committed&&accepted){accepted=false;reason="Serangan gagal disimpan.";}
      }

      await set(ref(db,"rooms/"+id+"/players/"+uid+"/attackResult"),{
        id:request.id,accepted,reason,hp,damage:accepted?10:0,at:Date.now()
      });
    }catch(e){
      console.warn("Pemrosesan serangan boss:",e.message);
    }finally{
      processingBossAttacks.delete(key);
    }
  }
}

window.INCPUZZLE_BOSS_TICK=async()=>{
  if(!db||!roomId||!user||roomData?.host!==user.uid)return;
  try{
    const id=roomId;
    const roomSnap=await get(ref(db,"rooms/"+id));
    if(!roomSnap.exists()||roomSnap.child("host").val()!==user.uid)return;
    const room=roomSnap.val();
    if(room?.game?.mode!=="teammate")return;
    const players=room.players||{};
    const boss=room.game?.boss;
    if(!boss?.active)return;
    const now=Date.now();

    if(boss.roundOver&&boss.winner==="boss"&&now-(boss.roundOverAt||now)>=4000){
      const updates={};
      for(const uid of Object.keys(players)){
        updates["rooms/"+id+"/players/"+uid+"/x"]=1250;
        updates["rooms/"+id+"/players/"+uid+"/y"]=1850;
        updates["rooms/"+id+"/players/"+uid+"/bossEliminated"]=false;
        updates["rooms/"+id+"/players/"+uid+"/caughtAt"]=null;
      }
      updates["rooms/"+id+"/game/boss"]={
        active:true,hp:200,maxHp:200,targetUid:null,targetName:null,
        targetAt:0,round:0,defeated:false,roundOver:false,
        winner:null,roundOverAt:0,startedAt:boss.startedAt||now,
        lastTickAt:now,attackCooldowns:{},recentAttackIds:{}
      };
      await update(ref(db),updates);
      return;
    }

    if(boss.defeated||boss.roundOver)return;

    const activePlayers=Object.entries(players).filter(([uid,p])=>
      p&&p.active!==false&&p.bossEliminated!==true&&
      Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))
    );

    if(!boss.targetUid){
      if(!activePlayers.length)return;
      const [uid,target]=activePlayers[Math.floor(Math.random()*activePlayers.length)];
      await update(bossPath(),{
        targetUid:uid,targetName:target.name||"Pemain",
        targetAt:now+10000,round:(boss.round||0)+1,lastTickAt:now
      });
      return;
    }

    if(now<(boss.targetAt||0))return;

    const target=players[boss.targetUid];
    const hidden=!!target&&Math.hypot(
      Number(target.x)-BOSS_WELL.x,
      Number(target.y)-BOSS_WELL.y
    )<=BOSS_WELL.r;

    if(target&&!hidden&&target.bossEliminated!==true){
      await update(ref(db,"rooms/"+id+"/players/"+boss.targetUid),{
        x:150,y:1100,bossEliminated:true,caughtAt:now
      });
    }

    const fresh=await get(ref(db,"rooms/"+id+"/players"));
    const latest=fresh.val()||{};
    const remaining=Object.values(latest).filter(p=>
      p&&p.active!==false&&p.bossEliminated!==true
    ).length;

    const nextBoss={
      targetUid:null,targetName:null,targetAt:0,lastTickAt:now,
      lastOutcome:hidden?"escaped":"caught",
      ...(remaining===0?{
        roundOver:true,winner:"boss",roundOverAt:now
      }:{})
    };
    await update(bossPath(),nextBoss);
  }catch(e){
    console.warn("Boss tick:",e.message);
  }
};
function makeOrder(){const a=Array.from({length:10},(_,i)=>i+1);for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function makeId(){const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";let s="";for(let i=0;i<6;i++)s+=chars[Math.floor(Math.random()*chars.length)];return s}
function playerRecord(){return {uid:user.uid,name:displayName(),x:150,y:1620,room:1,active:false,bossEliminated:false,caughtAt:null,joinedAt:Date.now()}}
function listenRoom(id){
 if(roomUnsub)roomUnsub();
 roomId=id;$("activeRoom").textContent=id;$("mpRoomId").value=id;
 roomUnsub=onValue(ref(db,"rooms/"+id),snap=>{
  roomData=snap.val();
  if(!roomData){status("roomStatus","Ruang sudah tidak tersedia.");roomId=null;$("activeRoom").textContent="—";return}
  const players=roomData.players||{},list=Object.values(players);
  $("playerCount").textContent=list.length+"/8";
  $("playerList").replaceChildren();
  list.forEach(p=>{const chip=document.createElement("span");chip.className="player-chip";chip.textContent=(p.name||"Pemain")+(p.uid===roomData.host?" ★":"");$("playerList").append(chip)});
  window.INCPUZZLE_REMOTE_PLAYERS=list.filter(p=>p.uid!==user?.uid);
  $("mpPlay").disabled=!players[user?.uid];
  status("roomStatus","Terhubung • "+list.length+" dari 8 pemain.");
  const chat=roomData.chat||{};$("chatLog").replaceChildren();
  Object.values(chat).slice(-35).forEach(m=>{const line=document.createElement("div");line.className="chat-line";const who=document.createElement("strong");who.textContent=(m.name||"Pemain")+": ";line.append(who,document.createTextNode(m.text||""));$("chatLog").append(line)});
  $("chatLog").scrollTop=$("chatLog").scrollHeight;
  status("chatStatus","Chat ruang aktif.");
   const game=roomData.game||{};
   if(game.startedAt&&game.startedAt!==lastStartedAt){
    lastStartedAt=game.startedAt;
    $("multiScreen").style.display="none";
    window.INCPUZZLE_START_MULTIPLAYER?.(game.roomOrder,game.mode||"normal",Object.keys(roomData.players||{}).length,Object.keys(roomData.players||{}).sort().indexOf(user?.uid));
   }
   if(game.mode)$("mpGameMode").value=game.mode;
   if(game.teamState&&game.teamState.updatedBy!==user?.uid)window.INCPUZZLE_APPLY_TEAM_STATE?.(game.teamState);
   const myPlayer=players[user?.uid];
if(myPlayer)window.INCPUZZLE_APPLY_BOSS_PLAYER_STATE?.(myPlayer);
if(game.boss)window.INCPUZZLE_APPLY_BOSS_STATE?.(game.boss);
    if(roomData?.host===user?.uid&&game.boss)processBossAttackRequests(id,players,game.boss);

 });
 const playerRef=ref(db,"rooms/"+id+"/players/"+user.uid);
 if(bossTickTimer)clearInterval(bossTickTimer);
 bossTickTimer=setInterval(()=>{if(roomId===id&&roomData?.host===user?.uid&&roomData?.game?.mode==="teammate"&&roomData?.game?.boss?.active)window.INCPUZZLE_BOSS_TICK?.()},1000);
 onDisconnect(playerRef).remove().catch(()=>{});
 if(posTimer)clearInterval(posTimer);
 posTimer=setInterval(async()=>{
  const p=window.INCPUZZLE_GET_LOCAL_PLAYER?.();if(!p||!roomId||!user||roomData?.players?.[user.uid]?.bossEliminated===true)return;
  const now=Date.now();if(now-lastSent<140)return;lastSent=now;
  try{await update(ref(db,"rooms/"+roomId+"/players/"+user.uid),{x:Math.round(p.x),y:Math.round(p.y),room:p.room,active:p.active,name:displayName()})}catch(e){}
 },180);
}
$("mpCreate").onclick=async()=>{
 try{
  requireAuth();if(roomId)await leaveRoom();
  let id=makeId(),path=ref(db,"rooms/"+id);
  const result=await runTransaction(path,current=>current===null?{host:user.uid,createdAt:Date.now(),players:{[user.uid]:playerRecord()},chat:{},game:{roomOrder:makeOrder(),mode:"normal",startedAt:0}}:undefined);
  if(!result.committed)throw new Error("Room ID bentrok. Coba buat lagi.");
  listenRoom(id);status("roomStatus","Ruang berhasil dibuat. Bagikan Room ID ke temanmu.");
 }catch(e){showError("roomStatus",e)}
};
$("mpJoin").onclick=async()=>{
 try{
  requireAuth();if(roomId)await leaveRoom();
  const id=$("mpRoomId").value.trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{6}$/.test(id))throw new Error("Room ID harus 6 karakter.");
  const roomSnap=await get(ref(db,"rooms/"+id));
  if(!roomSnap.exists())throw new Error("Ruang tidak ditemukan.");
  const players=roomSnap.child("players").val()||{};
  if(!players[user.uid] && Object.keys(players).length>=8)throw new Error("Ruang sudah penuh (maksimal 8 pemain).");
  await set(ref(db,"rooms/"+id+"/players/"+user.uid),playerRecord());
  listenRoom(id);status("roomStatus","Berhasil bergabung ke ruang.");
 }catch(e){showError("roomStatus",e)}
};
async function leaveRoom(){
 if(!roomId||!db||!user)return;
 const id=roomId;roomId=null;
 if(roomUnsub){roomUnsub();roomUnsub=null}
 if(posTimer){clearInterval(posTimer);posTimer=null}
 if(bossTickTimer){clearInterval(bossTickTimer);bossTickTimer=null}
 const roomRef=ref(db,"rooms/"+id);
 const ids=Object.keys(roomData?.players||{}).filter(uid=>uid!==user.uid);
 if(roomData?.host===user.uid){
  if(!ids.length){await remove(roomRef);}
  else{await set(ref(db,"rooms/"+id+"/host"),ids[0]);await remove(ref(db,"rooms/"+id+"/players/"+user.uid));}
 }else{await remove(ref(db,"rooms/"+id+"/players/"+user.uid));}
 window.INCPUZZLE_REMOTE_PLAYERS=[];$("activeRoom").textContent="—";$("playerCount").textContent="0/8";$("playerList").replaceChildren();$("chatLog").replaceChildren();$("mpPlay").disabled=true;status("roomStatus","Kamu keluar dari ruang.");
}
$("mpLeave").onclick=()=>leaveRoom().catch(e=>showError("roomStatus",e));
$("mpPlay").onclick=async()=>{
 try{
  if(!roomId||!user||!roomData)return;
  if(roomData.host!==user.uid)throw new Error("Hanya host yang bisa memulai permainan dan memilih mode.");
  const selected=$("mpGameMode").value;const mode=selected==="hardcore"?"hardcore":selected==="teammate"?"teammate":"normal";const memberCount=Object.keys(roomData.players||{}).length;if(mode==="teammate"&&memberCount<2)throw new Error("Teammate Maze membutuhkan minimal 2 pemain di room.");
  if(mode==="teammate")await remove(ref(db,"rooms/"+roomId+"/game/boss"));
  await Promise.all([set(ref(db,"rooms/"+roomId+"/game/mode"),mode),set(ref(db,"rooms/"+roomId+"/game/teamPlayers"),memberCount),set(ref(db,"rooms/"+roomId+"/game/teamState"),null),set(ref(db,"rooms/"+roomId+"/game/startedAt"),Date.now())]);
 }catch(e){showError("roomStatus",e,"Gagal memulai permainan")}
};
async function sendChat(){
 const input=$("chatInput"),button=$("chatSend"),message=input.value.trim();
 if(!message)return;
 try{
  requireAuth();if(!roomId)throw new Error("Kamu belum bergabung ke ruang. Buat atau gabung ruang dulu.");
  await authReady;const currentRoom=roomId;status("chatStatus","Mengirim pesan...");button.disabled=true;
  const member=await get(ref(db,"rooms/"+currentRoom+"/players/"+user.uid));
  if(!member.exists())throw new Error("Akunmu tidak terdaftar di ruang ini. Keluar lalu gabung kembali.");
  const msgRef=push(ref(db,"rooms/"+currentRoom+"/chat"));
  await set(msgRef,{uid:user.uid,name:displayName(),text:message.slice(0,180),at:serverTimestamp()});
  input.value="";status("chatStatus","Pesan berhasil dikirim.");
 }catch(e){showError("chatStatus",e,"Pesan gagal dikirim");}
 finally{button.disabled=false;input.focus();}
}
$("chatSend").type="button";$("chatSend").onclick=sendChat;
$("chatInput").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();sendChat();}});
