// Uji offline: Ably palsu (in-memory) + 3 pemain memakai OnlineSocket & room.js asli.
const fs=require('fs'),vm=require('vm'),path=require('path');
const hub={ch:{}};let ts=1000;
function getCh(n){return hub.ch[n]||(hub.ch[n]={subs:[],pres:[]})}
class Realtime{
 constructor(o){this.cid=o.authParams.cid;this.channels={get:n=>this._chan(n)};this.cs={};this.open=true;
  this.connection={once:(e,cb)=>{if(e=='connected')setTimeout(()=>cb({}),1)},on:()=>{}}}
 _chan(n){const H=getCh(n),me=this;
  return {attach:async()=>{},
   subscribe:(ev,cb)=>H.subs.push({me,ev,cb}),
   publish:async(ev,data)=>{const msg={name:ev,data:JSON.parse(JSON.stringify(data)),clientId:me.cid};
     setTimeout(()=>H.subs.filter(s=>s.ev==ev&&s.me!==me&&s.me.open).forEach(s=>s.cb(msg)),2)},
   presence:{
    get:async()=>H.pres.map(x=>({...x})),
    enter:async d=>{H.pres.push({clientId:me.cid,data:d,timestamp:++ts})},
    subscribe:(ev,cb)=>H.subs.push({me,ev:'pres:'+ev,cb})}}}
 close(){if(!this.open)return;this.open=false;
  Object.values(hub.ch).forEach(H=>{const had=H.pres.some(x=>x.clientId==this.cid);H.pres=H.pres.filter(x=>x.clientId!=this.cid);
   if(had)H.subs.filter(s=>s.ev=='pres:leave'&&s.me.open).forEach(s=>s.cb({clientId:this.cid}))})}}
const ctx=vm.createContext({console,setTimeout,clearTimeout,Date,Math,JSON,Promise,Map,Array,String,Error,Ably:{Realtime},module:undefined});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/room.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/online.js'),'utf8'),ctx);
const OS=vm.runInContext('OnlineSocket',ctx);
const G={time:3,gap:150,pick:2},O={flush:10,game:G,joinTimeout:1500};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(c,t)=>{console.log((c?'PASS ':'FAIL ')+t);if(!c)fails++};
function player(name,code){const s=new OS(code||'LAB',name,O);const p={s,name,log:[],closed:0,
 last:t=>[...p.log].reverse().find(m=>m.t==t),all:t=>p.log.filter(m=>m.t==t)};
 s.onopen=()=>s.send(JSON.stringify({t:'j',n:name,r:code||'LAB'}));
 s.onmessage=e=>p.log.push(JSON.parse(e.data));s.onclose=()=>p.closed=1;
 p.tx=o=>s.send(JSON.stringify(o));return p}
(async()=>{
 const A=player('Ani'),B=player('Budi');await sleep(60);
 const C=player('Cici');await sleep(150);
 ok(A.last('j')&&B.last('j')&&C.last('j'),'ketiga pemain menerima konfirmasi join');
 ok(A.s.role=='host'&&B.s.role=='guest'&&C.s.role=='guest','Ani host, Budi & Cici guest');
 ok(A.last('p').p.length==3&&C.last('p').h=='Ani','daftar pemain 3 orang, host = Ani');
 const D=player('Budi');await sleep(200);
 ok(D.last('x')&&/Nama sudah/.test(D.last('x').m),'nama kembar ditolak');
 B.tx({t:'st'});await sleep(100);ok(!A.last('r'),'guest tidak bisa memulai game');
 B.tx({t:'rnd',rn:1});A.tx({t:'rnd',rn:1});A.tx({t:'cat',k:'k'});await sleep(80);
 ok(C.last('p').k=='k','host bisa mengubah kategori & terlihat guest');
 A.tx({t:'st'});await sleep(150);
 ok(A.last('r')&&A.last('r').w&&!B.last('r').w,'drawer menerima kata, penebak hanya petunjuk');
 const E=player('Eko');await sleep(200);
 ok(E.last('x')&&/sudah berjalan/.test(E.last('x').m),'join saat game berjalan ditolak');
 A.tx({t:'s',a:[1,2],b:[3,4],e:0});await sleep(100);
 ok(B.last('s')&&C.last('s')&&!A.last('s'),'goresan gambar diteruskan ke penebak, tidak ke drawer');
 B.tx({t:'s',a:[9,9],b:[9,9],e:0});await sleep(60);ok(!A.last('s')&&!C.all('s').some(m=>m.a[0]==9),'goresan dari non-drawer diabaikan');
 B.tx({t:'g',x:'zzzsalah'});await sleep(100);
 ok(C.all('g').some(m=>m.n=='Budi'&&m.x=='zzzsalah'),'tebakan salah tampil di obrolan');
 const word=A.last('r').w;B.tx({t:'g',x:word});C.tx({t:'g',x:word.toLowerCase()});await sleep(200);
 ok(A.last('e')&&A.last('e').l==word,'semua menebak benar -> ronde berakhir');
 ok(B.last('p').p.find(q=>q[0]=='Budi')[1]>=50,'skor penebak bertambah');
 A.tx({t:'sim',v:80});await sleep(100);
 await sleep(500);
 ok(B.last('r')&&B.last('r').d=='Budi','giliran berikutnya: Budi menggambar');
 const w2=B.last('r').w;A.tx({t:'g',x:w2});C.tx({t:'g',x:w2});await sleep(200);B.tx({t:'sim',v:50});await sleep(400);
 const w3=C.last('r').w;ok(C.last('r').d=='Cici'&&!!w3,'giliran ketiga: Cici menggambar');
 B.s.close();await sleep(150);
 ok(A.all('g').some(m=>/Budi keluar/.test(m.x)),'host tahu Budi keluar');
 await sleep(4500);
 ok(A.last('f')&&C.last('f'),'game selesai -> pesan final dikirim ('+JSON.stringify(A.last('f')&&A.last('f').scores)+')');
 A.s.close();await sleep(200);
 ok(C.closed&&/Host/.test(C.s.reason),'host keluar -> guest keluar otomatis: "'+C.s.reason+'"');
 const F=player('Fani','XYZ');await sleep(150);
 ok(F.s.role=='host'&&F.last('j'),'ruang baru: pemain pertama jadi host');
 F.s.close();
 console.log(fails?'\nGAGAL: '+fails:'\nSEMUA LULUS');process.exit(fails?1:0)})();
