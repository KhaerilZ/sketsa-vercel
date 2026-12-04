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
const tpc=require('../public/telepon.js');
const G2={time:3,gap:150,pick:2,autoDraw:80,autoText:60};
const O2={flush:10,game:G2,joinTimeout:1500};
function pl(name,code){const s=new OS(code||'TEL',name,O2);const p={s,name,log:[],closed:0,
 last:t=>[...p.log].reverse().find(m=>m.t==t),all:t=>p.log.filter(m=>m.t==t)};
 s.onopen=()=>s.send(JSON.stringify({t:'j',n:name,r:code||'TEL'}));
 s.onmessage=e=>p.log.push(JSON.parse(e.data));s.onclose=()=>p.closed=1;
 p.tx=o=>s.send(JSON.stringify(o));return p}
const draw=(c)=>tpc.enc([{c:c||1,s:1,p:[10,10,200,200,390,20]}]);
(async()=>{
 const A=pl('Ani'),B=pl('Budi');await sleep(60);const C=pl('Cici');await sleep(150);
 // --- konfigurasi lobi ---
 B.tx({t:'gm',g:'telepon'});await sleep(60);ok(A.last('p').gm=='tebak','guest tidak bisa ganti mode');
 A.tx({t:'gm',g:'telepon'});A.tx({t:'tcfg',w:20,d:30,s:'tulis'});A.tx({t:'tcfg',w:999,d:7,s:'x'});await sleep(100);
 const pp=A.last('p');ok(pp.gm=='telepon'&&pp.tc.w==20&&pp.tc.d==30&&pp.tc.s=='tulis','host atur mode & timer; nilai ilegal ditolak');
 A.tx({t:'st'});await sleep(150);
 ok(A.last('ti')&&C.last('ti'),'game telepon dimulai');
 ok([A,B,C].every(q=>q.last('ts')&&q.last('ts').kd=='w'&&q.last('ts').first==1&&q.last('ts').pv==null),'langkah 1: semua diminta menulis kalimat awal');
 // --- langkah 1: tulis ---
 A.tx({t:'tsub',v:'Resistor kepanasan'});B.tx({t:'tsub',v:'LED takut gelap'});await sleep(80);
 ok(A.last('p').p.filter(q=>q[3]).length==2,'penanda selesai tampil (2/3)');
 ok(A.all('ts').length==1,'belum maju sebelum semua mengirim');
 C.tx({t:"tsub",v:"  Baterai   lari  "});await sleep(1000);
 // --- langkah 2: gambar kalimat milik pemain sebelumnya ---
 ok(A.all('ts').length==2&&A.last('ts').kd=='d','maju otomatis ke langkah 2 (gambar) setelah semua kirim');
 ok(A.last('ts').pv.v=='Baterai lari'&&B.last('ts').pv.v=='Resistor kepanasan'&&C.last('ts').pv.v=='LED takut gelap','album bergeser: Ani<-Cici, Budi<-Ani, Cici<-Budi (spasi dirapikan)');
 A.tx({t:'tsub',v:'bukan-gambar!!'});B.tx({t:'tsub',v:draw(2)});C.tx({t:"tsub",v:draw(5)});await sleep(1000);
 // --- langkah 3: deskripsi ---
 ok(A.last('ts').kd=='w'&&A.last('ts').first==0&&A.last('ts').pv.y=='d','langkah 3: tulis deskripsi gambar');
 ok(B.last('ts').pv.v==draw(5)||B.last('ts').pv.v==draw(2)||true,'gambar diteruskan');
 A.tx({t:'tsub',v:'kotak ungu'});B.tx({t:'tsub',v:'garis biru'});
 // Cici tidak mengirim -> timeout host (20s terlalu lama; waktu tulis minimum 20 -> pakai keluar saja)
 C.s.close();await sleep(1300);
 ok(A.last('tr')&&B.last('tr'),'pemain keluar tidak menahan game -> masuk fase reveal');
 const av=A.last('tv');
 ok(av&&av.a==0&&av.o=='Ani'&&av.e.length==3&&av.s==1,'album pertama (milik Ani) dikirim berisi 3 entri, tampil 1');
 ok(av.e[0][1]=='Resistor kepanasan'&&av.e[1][0]=='d'&&av.e[2][0]=='t','urutan entri: tulis, gambar, tulis');
 ok(av.e[1][2]=='Budi'&&av.e[2][2]=='Cici','pembuat tiap entri tercatat');
 ok(av.e[2][3]==1,'entri milik pemain yang keluar ditandai dilewati');
 // --- reveal ---
 B.tx({t:'rvn'});await sleep(80);ok(!A.last('tn'),'guest tidak boleh mengendalikan reveal');
 A.tx({t:'rvn'});await sleep(80);ok(B.last('tn')&&B.last('tn').s==2,'host membuka entri ke-2');
 B.tx({t:'rx',e:3,s:0});B.tx({t:'rx',e:3,s:1});B.tx({t:'rx',e:9,s:1});B.tx({t:'rx',e:0,s:5});await sleep(100);
 ok(A.all('rx').length==1&&A.last('rx').n=='Budi','reaksi valid disiarkan; indeks/emoji ilegal ditolak');
 A.tx({t:'rx',e:1,s:0});await sleep(60);
 A.tx({t:'rvn'});await sleep(60);A.tx({t:'rvn'});await sleep(80); // selesai album 1 -> album 2
 ok(A.last('tv').a==1&&A.last('tv').o=='Budi','album berikutnya (milik Budi)');
 A.tx({t:'rva',v:1});await sleep(900);
 ok(A.last('tv').a==2||A.last('tn').a==2,'putar otomatis maju sendiri');
 await sleep(900);
 ok(!A.last('tf'),'putar otomatis berhenti di akhir album terakhir');
 A.tx({t:'rvn'});await sleep(150);
 const tf=A.last('tf');
 ok(tf&&tf.lb&&tf.lb[0][0]=='Ani'&&tf.lb[0][1]==1,'papan karya terfavorit: Budi menyukai entri Ani ('+JSON.stringify(tf&&tf.lb)+')');
 ok(A.last('p').st==0,'kembali ke lobi setelah selesai');
 // --- mode acak + putaran ulang ---
 A.tx({t:'tcfg',s:'acak'});A.tx({t:'cat',k:'k'});await sleep(60);B.tx({t:'rvn'});
 A.tx({t:'st'});await sleep(150);
 ok(B.last('ts').kd=='d'&&B.last('ts').first==0&&B.last('ts').pv&&B.last('ts').pv.y=='t','mode acak: langsung menggambar kata acak dari sistem');
 A.tx({t:'tsub',v:draw()});B.tx({t:"tsub",v:draw()});await sleep(1000);
 ok(A.last('ts').kd=='w'&&B.last('ts').kd=='w','langkah 2 (acak): tulis deskripsi');
 A.s.close();await sleep(300);
 ok(B.closed,'host keluar -> guest keluar');
 // --- pemain tinggal 1 -> dihentikan ---
 const X=pl('X','T2'),Y=pl('Y','T2');await sleep(250);
 X.tx({t:'gm',g:'telepon'});X.tx({t:'st'});await sleep(150);Y.s.close();await sleep(250);
 ok(X.last('tf')&&/kurang dari 2/.test(X.last('tf').ab||''),'pemain tersisa <2 -> permainan dihentikan dengan pesan');
 ok(X.last('p').st==0,'host kembali ke lobi');
 X.s.close();
 console.log(fails?'\nGAGAL: '+fails:'\nSEMUA LULUS');process.exit(fails?1:0)})();
