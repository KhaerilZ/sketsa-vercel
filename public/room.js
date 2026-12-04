/* room.js — logika game multiplayer (dulu server.js).
   Sekarang dijalankan oleh browser HOST, karena Vercel tidak mendukung WebSocket permanen.
   io.send(player, obj) -> kirim ke satu pemain ; io.bc(obj, exceptPlayer) -> kirim ke semua. */
(function(g){
const W={
resistor:['Resistor','hambatan'],kapasitor:['Kapasitor','kondensator','capacitor'],dioda:['Dioda','diode'],led:['LED'],
transistor:['Transistor','bjt','npn','pnp'],induktor:['Induktor','inductor','kumparan','lilitan'],baterai:['Baterai','battery','aki'],
saklar:['Saklar','switch','tombol'],relay:['Relay','rele'],potensiometer:['Potensiometer','potentiometer','potensio','trimpot'],ic:['IC','chip','integrated circuit'],
sekering:['Sekering','fuse','sikring'],lampu:['Lampu','lamp','bohlam'],motor:['Motor','dinamo','motor dc'],transformator:['Transformator','trafo','transformer'],
speaker:['Speaker','buzzer','pengeras suara'],antena:['Antena','antenna'],voltmeter:['Voltmeter'],zener:['Zener','dioda zener'],kristal:['Kristal','crystal','xtal','osilator'],
ldr:['LDR','sensor cahaya','photoresistor'],termistor:['Termistor','thermistor','ntc','ptc'],mosfet:['MOSFET','fet'],optocoupler:['Optocoupler','optokopler'],
sevensegment:['Seven Segment','7 segment','7segment','display'],lcd:['LCD','layar lcd','display lcd'],servo:['Servo','motor servo'],stepper:['Stepper','motor stepper'],
sensorultrasonik:['Sensor Ultrasonik','ultrasonik','hcsr04','hc-sr04'],sensordht:['Sensor Suhu','dht11','dht22','sensor kelembaban'],
mikrokontroler:['Mikrokontroler','microcontroller','atmega','esp32'],kapasitorkeramik:['Kapasitor Keramik','keramik','kapasitor milar'],
diodabridge:['Dioda Bridge','bridge rectifier','penyearah'],buzzer:['Buzzer','piezo','bel'],joystick:['Joystick','analog stick'],
keypad:['Keypad','tombol matriks'],relaymodul:['Modul Relay','relay module'],regulator:['Regulator Tegangan','7805','ic regulator','lm7805'],
amperemeter:['Amperemeter','ammeter'],ledrgb:['LED RGB','rgb led'],pushbutton:['Push Button','tombol tekan','tactile switch'],
dipswitch:['DIP Switch','saklar dip'],varistor:['Varistor','mov'],triac:['Triac','scr','thyristor'],heatsink:['Heatsink','pendingin']
};
const KOMP=Object.keys(W);
Object.assign(W,{
solder:['Solder','soldering','solder listrik'],multimeter:['Multimeter','avometer','avo'],obeng:['Obeng','screwdriver'],tang:['Tang','pliers','tang potong'],
osiloskop:['Osiloskop','oscilloscope'],breadboard:['Breadboard','protoboard','project board'],kabel:['Kabel','jumper','kabel jumper'],pinset:['Pinset','tweezers'],
arduino:['Arduino','arduino uno'],stopkontak:['Stopkontak','stop kontak','colokan'],timahsolder:['Timah Solder','timah','tenol'],
penyedottimah:['Penyedot Timah','attractor','desoldering pump'],powersupply:['Power Supply','psu','catu daya'],functiongenerator:['Function Generator','generator sinyal'],
pcb:['PCB','papan sirkuit','papan pcb'],kaca_pembesar:['Kaca Pembesar','helping hand','lup'],tespen:['Tespen','test pen'],
tangcrimping:['Tang Crimping','crimping tool'],heatgun:['Heat Gun','blower','hot air'],logic_analyzer:['Logic Analyzer','penganalisis logika']
});
const POOL={k:KOMP,a:Object.keys(W).filter(k=>!KOMP.includes(k)),s:Object.keys(W)};

function createRoomHost(code,io,opts){
 opts=opts||{};
 const TIME=opts.time||60,GAP=opts.gap||6000,PICK=opts.pick||15;
 let r=null; // satu ruangan per host
 const send=(p,o)=>io.send(p,o);
 const bc=(o,ex)=>io.bc(o,ex);
 const plist=()=>bc({t:'p',p:r.ps.map(q=>[q.n,q.sc,q==r.d?1:0,q.ok?1:0]),h:r.ps[0].n,st:r.st,k:r.k,rn:r.rn||1,md:r.md||'acak',gm:r.gm||'tebak',tc:r.tc});
 const say=x=>bc({t:'g',n:'',x});
 const finishGame=()=>{
  const sorted=[...r.ps].sort((a,b)=>b.sc-a.sc),w=sorted[0];
  r.st=0;r.d=null;
  bc({t:'f',w:w.n,s:w.sc,scores:sorted.map(q=>[q.n,q.sc])});
  plist()};
 function pickPool(n){const all=POOL[r.k];let pool=all.filter(i=>!r.u.includes(i));if(pool.length<n){r.u=[];pool=[...all]}return [...pool].sort(()=>Math.random()-.5).slice(0,n)}
 function startTurn(id){r.st=1;r.w=id;r.u.push(id);r.sim=0;r.t0=Date.now();const l=W[id][0];
  const curRound=Math.floor(r.i/r.ps.length)+1,totRound=r.rn||1;
  r.ps.forEach(q=>send(q,{t:'r',d:r.d.n,h:l.replace(/[^ ]/g,'_ ').trim(),time:TIME,cur:curRound,tot:totRound,...(q==r.d?{w:l,id}:{})}));
  plist();clearTimeout(r.tm);r.tm=setTimeout(endRound,TIME*1000+500)}
 function next(){r.i++;r.ps.forEach(q=>q.ok=0);
  const totalTurns=r.ps.length*(r.rn||1);
  if(r.i>=totalTurns){finishGame();return}
  r.d=r.ps[r.i%r.ps.length];r.ch=null;
  const curRound=Math.floor(r.i/r.ps.length)+1,totRound=r.rn||1;
  if((r.md||'acak')=='pilih'){r.st=3;const optsL=pickPool(3);r.ch=optsL;
   r.ps.forEach(q=>send(q,{t:'ch',d:r.d.n,cur:curRound,tot:totRound,time:PICK,...(q==r.d?{opts:optsL.map(id=>[id,W[id][0]])}:{})}));
   plist();clearTimeout(r.tm);r.tm=setTimeout(()=>{if(r.st==3)startTurn(optsL[0])},PICK*1000+500);return}
  const [id]=pickPool(1);startTurn(id)}
 function endRound(){if(!r||r.st!=1)return;r.st=2;clearTimeout(r.tm);bc({t:'e',l:W[r.w][0],id:r.w});r.tm=setTimeout(next,GAP)}

 /* ================= TELEPON SKETSA (ala Gartic Phone) =================
    Setiap pemain memulai satu "album" (rantai). Tiap langkah, album digeser ke pemain berikutnya:
    langkah genap = TULIS (kalimat awal / deskripsi gambar), langkah ganjil = GAMBAR (dari teks sebelumnya).
    Pemain di indeks i pada langkah k memegang album c = (i-k+off) mod n. off=1 jika kata awal diacak sistem.
    Status r.st: 4 = babak main, 5 = pengungkapan album. */
 const TP_MAX=30000,TP_OK=/^[A-Za-z0-9_.\-]*$/;
 const randLabel=()=>{const a=POOL[r.k]||POOL.s;return W[a[Math.random()*a.length|0]][0]};
 const chainOf=i=>{const T=r.T;return((i-T.k+T.off)%T.n+T.n)%T.n};
 function startTelepon(){
  const ps=[...r.ps],n=ps.length,off=r.tc.s=='acak'?1:0;
  r.st=4;r.u=[];r.d=null;
  ps.forEach(q=>{q.sc=0;q.ok=0;q.gone=0});
  const T=r.T={order:ps,n,off,k:off,ch:ps.map(o=>({o:o.n,e:[]})),sub:new Map(),kd:'w',like:{},auto:0,ai:0,si:0,at:0};
  if(off){const ids=pickPool(n);T.ch.forEach((c,i)=>c.e[0]={y:'t',v:W[ids[i%ids.length]][0],a:'',sys:1})}
  bc({t:'ti',n,off,w:r.tc.w,d:r.tc.d});
  tpStep()}
 function tpStep(){
  const T=r.T,k=T.k;T.kd=k%2?'d':'w';T.sub=new Map();
  const time=T.kd=='d'?r.tc.d:r.tc.w;
  r.ps.forEach(q=>q.ok=0);
  T.order.forEach((q,i)=>{if(q.gone)return;
   const pv=k>0?T.ch[chainOf(i)].e[k-1]:null;
   send(q,{t:'ts',k:k-T.off+1,tot:T.n,kd:T.kd,time,first:k==0?1:0,pv:pv?{y:pv.y,v:pv.v,sk:pv.sk?1:0}:null})});
  plist();clearTimeout(r.tm);r.tm=setTimeout(tpEnd,time*1000+3000)}
 function tpEnd(){
  const T=r.T;if(!T||r.st!=4)return;clearTimeout(r.tm);
  T.order.forEach((q,i)=>{
   const v=T.sub.get(q),e={y:T.kd=='d'?'d':'t',v:v==null?'':v,a:q.n};
   if(!e.v){if(T.k==0){e.v=randLabel();e.rnd=1}else e.sk=1}
   T.ch[chainOf(i)].e[T.k]=e});
  if(T.k>=T.n-1+T.off)return tpReveal();
  T.k++;tpStep()}
 function tpAbort(msg){const T=r.T;if(T)clearTimeout(T.at);clearTimeout(r.tm);r.st=0;r.T=null;r.ps.forEach(q=>q.ok=0);bc({t:'tf',ab:msg});plist()}
 function tpLeave(p){
  const T=r.T;if(!T||r.st!=4||!T.order.includes(p))return;
  p.gone=1;
  if(T.order.filter(q=>!q.gone).length<2)return tpAbort('Pemain tersisa kurang dari 2. Permainan dihentikan.');
  if(T.order.every(q=>q.gone||T.sub.has(q))){clearTimeout(r.tm);r.tm=setTimeout(tpEnd,300)}
  plist()}
 function tpReveal(){const T=r.T;r.st=5;r.ps.forEach(q=>q.ok=0);bc({t:'tr',n:T.n});plist();tpAlbum(0)}
 function tpAlbum(a){const T=r.T,c=T.ch[a];T.ai=a;T.si=1;
  bc({t:'tv',a,na:T.n,o:c.o,s:1,e:c.e.map(e=>[e.y,e.v,e.a,e.sk?1:e.rnd||e.sys?2:0])});tpSched()}
 function tpNext(){const T=r.T;if(!T||r.st!=5)return;clearTimeout(T.at);
  const len=T.ch[T.ai].e.length;
  if(T.si<len){T.si++;bc({t:'tn',a:T.ai,s:T.si});tpSched()}
  else if(T.ai<T.n-1)tpAlbum(T.ai+1);
  else tpFinish()}
 function tpSched(){const T=r.T;clearTimeout(T.at);
  if(!T.auto||(T.ai==T.n-1&&T.si>=T.ch[T.ai].e.length))return;
  const last=T.ch[T.ai].e[T.si-1];T.at=setTimeout(tpNext,(last&&last.y=='d'?(opts.autoDraw||4500):(opts.autoText||3000)))}
 function tpFinish(){const T=r.T;clearTimeout(T.at);r.st=0;
  const lb=T.order.map(q=>[q.n,T.like[q.n]|0]).sort((a,b)=>b[1]-a[1]);
  r.T=null;r.ps.forEach(q=>q.ok=0);bc({t:'tf',lb});plist()}
 function tpHandle(p,m){
  const host=r.ps[0]==p,T=r.T;
  if(m.t=='tsub'){
   if(r.st!=4||!T||!T.order.includes(p)||p.gone||T.sub.has(p))return;
   let v=m.v;
   if(T.kd=='d')v=typeof v=='string'&&v.length<=TP_MAX&&TP_OK.test(v)?v:'';
   else v=String(v==null?'':v).replace(/\s+/g,' ').trim().slice(0,100);
   T.sub.set(p,v);p.ok=1;plist();
   if(T.order.every(q=>q.gone||T.sub.has(q))){clearTimeout(r.tm);r.tm=setTimeout(tpEnd,700)}
   return}
  if(r.st!=5||!T)return;
  if(m.t=='rvn'&&host)return tpNext();
  if(m.t=='rva'&&host){T.auto=m.v?1:0;bc({t:'tau',v:T.auto});return tpSched()}
  if(m.t=='rx'){
   const e=+m.e,s=+m.s,c=T.ch[T.ai],now=Date.now();
   if(!(e>=0&&e<5)||!(s>=0&&s<T.si)||!c.e[s]||(p.rl&&now-p.rl<120))return;
   p.rl=now;const au=c.e[s].a;
   if(au&&au!=p.n&&!c.e[s].sk)T.like[au]=(T.like[au]|0)+1;
   bc({t:'rx',n:p.n,e,a:T.ai,s})}}

 function handle(p,m){
  if(m.t=='j'){if(p.r)return;const n=String(m.n||'').trim().slice(0,14);
   if(!n)return;
   if(r&&r.st)return send(p,{t:'x',m:'Game di ruang ini sudah berjalan. Tunggu selesai.'});
   if(r&&r.ps.some(q=>q.n==n))return send(p,{t:'x',m:'Nama sudah dipakai di ruang ini.'});
   if(!r)r={c:code,ps:[],st:0,u:[],k:'s',rn:1,md:'acak',gm:'tebak',tc:{w:30,d:60,s:'tulis'}};
   p.n=n;p.sc=0;p.r=r;r.ps.push(p);
   send(p,{t:'j',c:code});say(n+' bergabung.');plist();return}
  if(!p.r)return;
  if(m.t=='cat'){if(!r.st&&r.ps[0]==p&&POOL[m.k]){r.k=m.k;plist()}return}
  if(m.t=='rnd'){if(!r.st&&r.ps[0]==p&&[1,2,3,5].includes(+m.rn)){r.rn=+m.rn;plist()}return}
  if(m.t=='mod'){if(!r.st&&r.ps[0]==p&&['acak','pilih'].includes(m.md)){r.md=m.md;plist()}return}
  if(m.t=='pk'){if(r.st==3&&p==r.d&&r.ch&&r.ch.includes(m.id)){clearTimeout(r.tm);startTurn(m.id)}return}
  if(m.t=='gm'){if(!r.st&&r.ps[0]==p&&['tebak','telepon'].includes(m.g)){r.gm=m.g;plist()}return}
  if(m.t=='tcfg'){if(!r.st&&r.ps[0]==p){const c=r.tc;
   if([20,30,45,60].includes(+m.w))c.w=+m.w;if([30,60,90,120].includes(+m.d))c.d=+m.d;if(['tulis','acak'].includes(m.s))c.s=m.s;plist()}return}
  if(m.t=='tsub'||m.t=='rvn'||m.t=='rva'||m.t=='rx')return tpHandle(p,m);
  if(m.t=='st'){if(!r.st&&r.ps[0]==p&&r.ps.length>1){if(r.gm=='telepon')return startTelepon();r.st=1;r.i=-1;r.u=[];r.ps.forEach(q=>q.sc=0);next()}return}
  if(r.st==1&&p==r.d&&(m.t=='s'||m.t=='c'))return bc(m,p);
  if(r.st==2&&p==r.d&&m.t=='sim'&&!r.sim){r.sim=1;p.sc+=Math.max(0,Math.min(100,m.v|0));return plist()}
  if(m.t=='g'&&r.st==1&&p!=r.d&&!p.ok){const t=String(m.x||'').trim().slice(0,40);if(!t)return;
   if(W[r.w].some(a=>a.toLowerCase()==t.toLowerCase())){p.ok=1;const left=Math.max(0,TIME*1000-(Date.now()-r.t0))/1000;
    const pts=50+Math.round(50*left/TIME);p.sc+=pts;r.d.sc+=10;say(p.n+' menebak dengan benar! +'+pts);plist();
    if(r.ps.every(q=>q==r.d||q.ok))endRound()}
   else bc({t:'g',n:p.n,x:t})}}

 function leave(p){if(!r)return;const ix=r.ps.indexOf(p);if(ix<0)return;r.ps.splice(ix,1);
  if(!r.ps.length){clearTimeout(r.tm);if(r.T)clearTimeout(r.T.at);return}
  say(p.n+' keluar.');
  if(r.st>=4){tpLeave(p);plist();return}
  if(r.st){if(r.ps.length<2){clearTimeout(r.tm);finishGame();return}
   else{const was=r.d==p;if(ix<=(r.i%(r.ps.length+1)))r.i--;if(was&&(r.st==1||r.st==3)){clearTimeout(r.tm);r.d=null;next();return}}}
  plist()}

 function destroy(){if(r){clearTimeout(r.tm);if(r.T)clearTimeout(r.T.at)}}
 return {handle,leave,destroy,room:()=>r};
}
g.createRoomHost=createRoomHost;
if(typeof module!=='undefined')module.exports={createRoomHost,W,POOL};
})(typeof window!=='undefined'?window:globalThis);
