/* telepon.js — sisi klien mode "Telepon Sketsa" (ala Gartic Phone).
   Gambar TIDAK dikirim sebagai PNG, melainkan daftar goresan yang dipadatkan jadi teks (±4 karakter/titik),
   supaya muat di batas ukuran pesan Ably. Format: tiap goresan = '.' + warna(1 char) + ukuran(1 char) + titik*(4 char).
   File ini memakai variabel global dari index.html ($, cv, can, tmr, my, isHost, timer, sfx, show, send,
   openWinModal, closeWinModal); semuanya hanya dipakai di dalam fungsi, setelah halaman selesai dimuat. */
(function(g){
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const PAL=['#111111','#e53935','#fb8c00','#fdd835','#43a047','#1e88e5','#8e24aa','#795548','#ffffff'];
const ERASER=8,SZ=[4,8,16],MAXPTS=5500;
const EMO=['😂','👍','🔥','❤️','🤯'];
const EXAMPLES=['Resistor yang kepanasan di dalam oven','LED yang takut gelap','Baterai yang sedang lari maraton','Robot disolder oleh kucing','Kapasitor yang lagi menabung listrik'];
const clamp=v=>Math.max(0,Math.min(399,v|0));

/* ---------- format gambar ---------- */
function enc(st){
 return st.map(o=>'.'+B64[o.c]+B64[o.s]+o.p.map(v=>{v=clamp(v);return B64[v>>6]+B64[v&63]}).join('')).join('')}
function dec(s){
 const out=[];if(typeof s!=='string')return out;
 s.split('.').forEach(part=>{
  if(part.length<6)return;
  let c=B64.indexOf(part[0]),z=B64.indexOf(part[1]);
  if(c<0||c>=PAL.length)c=0;if(z<0||z>=SZ.length)z=1;
  const p=[];
  for(let i=2;i+4<=part.length;i+=4){
   const a=B64.indexOf(part[i])*64+B64.indexOf(part[i+1]),b=B64.indexOf(part[i+2])*64+B64.indexOf(part[i+3]);
   p.push(clamp(a),clamp(b))}
  if(p.length)out.push({c,s:z,p})});
 return out}
const wid=o=>SZ[o.s]*(o.c==ERASER?2.5:1);
function seg(c,o,a,b){
 c.strokeStyle=PAL[o.c];c.lineWidth=wid(o);c.lineCap=c.lineJoin='round';
 c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}
function paintStroke(c,o){
 if(o.p.length<4){c.fillStyle=PAL[o.c];c.beginPath();c.arc(o.p[0],o.p[1],wid(o)/2,0,7);c.fill();return}
 c.strokeStyle=PAL[o.c];c.lineWidth=wid(o);c.lineCap=c.lineJoin='round';
 c.beginPath();c.moveTo(o.p[0],o.p[1]);for(let i=2;i<o.p.length;i+=2)c.lineTo(o.p[i],o.p[i+1]);c.stroke()}
function paint(c,st){c.fillStyle='#fff';c.fillRect(0,0,400,400);st.forEach(o=>paintStroke(c,o))}
function note(c,txt,sub){ // kanvas berisi pesan (pengganti gambar yang kosong)
 c.fillStyle='#fff';c.fillRect(0,0,400,400);
 c.fillStyle='#94a3b8';c.textAlign='center';c.font='700 22px "Plus Jakarta Sans",sans-serif';c.fillText(txt,200,190);
 if(sub){c.font='500 15px "Plus Jakarta Sans",sans-serif';c.fillText(sub,200,220)}c.textAlign='left'}

/* ---------- state ---------- */
const TP={on:false,kd:'',st:[],cur:null,n:0,col:0,sz:1,tool:'pen',sub:false,lastP:null,
 al:null,seen:0,rx:{},viewing:false,auto:false,enc,dec,paint,PAL,SZ,EMO,MAXPTS};
const $$=id=>document.getElementById(id);

TP.reset=function(){
 TP.on=false;TP.sub=false;TP.cur=null;TP.al=null;TP.viewing=false;
 ['tp-tools','tp-act','tp-form'].forEach(i=>$$(i).classList.add('hid'));
 $$('tl').textContent='TARGET SKETSA';$$('mp-ctl').classList.remove('hid');
 $$('rv-list').innerHTML='';
 document.querySelectorAll('.rv-fly').forEach(e=>e.remove())};

/* ---------- menggambar (langkah GAMBAR) ---------- */
const full=()=>{$$('tp-note').textContent='Kanvas penuh — tekan Urungkan untuk melanjutkan menggambar.'};
TP.down=function(p){
 if(TP.n>=MAXPTS)return full();
 const o={c:TP.tool=='er'?ERASER:TP.col,s:TP.sz,p:[clamp(p[0]),clamp(p[1])]};
 TP.cur=o;TP.st.push(o);TP.n++;paintStroke($$('cv').getContext('2d'),o)};
TP.move=function(p){
 const o=TP.cur;if(!o)return;
 const lx=o.p[o.p.length-2],ly=o.p[o.p.length-1],px=clamp(p[0]),py=clamp(p[1]);
 if((px-lx)**2+(py-ly)**2<4)return;
 if(TP.n>=MAXPTS)return full();
 if(o.p.length==2)paintStroke($$('cv').getContext('2d'),{...o,p:[lx,ly,lx,ly]}); // titik awal -> garis
 o.p.push(px,py);TP.n++;seg($$('cv').getContext('2d'),o,[lx,ly],[px,py])};
TP.up=function(){TP.cur=null};
const redraw=()=>{TP.n=TP.st.reduce((a,o)=>a+o.p.length/2,0);paint($$('cv').getContext('2d'),TP.st);$$('tp-note').textContent=''};
TP.undo=function(){if(!TP.on||TP.sub||TP.kd!='d')return;TP.st.pop();redraw()};
TP.clear=function(){if(!TP.on||TP.sub||TP.kd!='d')return;TP.st=[];redraw()};

function buildTools(){
 const pal=$$('tp-pal');
 PAL.slice(0,ERASER).forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.className='sw';b.style.background=c;b.title='Warna '+(i+1);
  b.onclick=()=>{TP.col=i;TP.tool='pen';mark()};pal.append(b)});
 const eb=document.createElement('button');eb.type='button';eb.className='sw er';eb.textContent='⌫';eb.title='Penghapus';eb.onclick=()=>{TP.tool='er';mark()};pal.append(eb);
 SZ.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.className='szb';b.title='Ukuran '+(i+1);
  const d=document.createElement('i');d.style.width=d.style.height=(4+i*5)+'px';b.append(d);b.onclick=()=>{TP.sz=i;mark()};$$('tp-sz').append(b)});
 mark()}
function mark(){
 [...$$('tp-pal').children].forEach((b,i)=>b.classList.toggle('on',TP.tool=='er'?i==ERASER:i==TP.col));
 [...$$('tp-sz').children].forEach((b,i)=>b.classList.toggle('on',i==TP.sz))}

/* ---------- langkah per giliran ---------- */
TP.start=function(m){ // pesan 'ti': permainan dimulai
 closeWinModal();clearInterval(tmr);TP.on=true;TP.al=null;
 show('game');$$('mp').classList.remove('hid');
 ['nx','sb'].forEach(i=>$$(i).classList.add('hid'));
 ['rs','pk-box','tools'].forEach(i=>$$(i).classList.add('hid'));
 $$('chat').innerHTML='';can=false};

TP.step=function(m){ // pesan 'ts'
 closeWinModal();show('game');clearInterval(tmr);
 TP.on=true;TP.sub=false;TP.kd=m.kd;TP.cur=null;TP.st=[];TP.n=0;
 $$('mp').classList.remove('hid');['rs','pk-box','tools'].forEach(i=>$$(i).classList.add('hid'));
 $$('tp-note').textContent='';
 const drawing=m.kd=='d',c=$$('cv').getContext('2d');
 $$('tl').textContent=`LANGKAH ${m.k}/${m.tot} • `+(drawing?'GAMBAR KALIMAT INI':m.first?'TULIS KALIMAT AWAL':'DESKRIPSIKAN GAMBAR');
 $$('tp-form').classList.toggle('hid',drawing);
 $$('tp-tools').classList.toggle('hid',!drawing);$$('tp-act').classList.toggle('hid',!drawing);
 $$('tp-done').disabled=false;$$('tp-in').disabled=false;$$('tp-send').disabled=false;$$('tp-in').value='';
 if(drawing){
  paint(c,[]);can=true;
  $$('wd').textContent=m.pv&&!m.pv.sk?m.pv.v:'(Kalimat tidak ada — gambar bebas!)';
  $$('info').textContent='Gambar kalimat di atas sebaik mungkin. Jangan menulis kata-katanya di kanvas! Klik “Selesai” bila sudah.'}
 else{
  can=false;
  if(m.pv){
   if(m.pv.sk)note(c,'Gambar tidak dikirim','Tulis tebakan bebasmu saja.');else paint(c,dec(m.pv.v));
   $$('wd').textContent='Apa yang digambar di sini?';
   $$('tp-in').placeholder='Deskripsikan gambar di atas...';
   $$('info').textContent='Tulis deskripsi singkat gambar tersebut. Pemain berikutnya akan menggambar dari tulisanmu.'}
  else{
   note(c,'Tulis kalimat awal','mis. “'+EXAMPLES[Math.random()*EXAMPLES.length|0]+'”');
   $$('wd').textContent='Buat kalimat untuk digambar';
   $$('tp-in').placeholder='Tulis kalimat yang lucu atau seru tentang elektronika...';
   $$('info').textContent='Tulis sesuatu yang bisa digambar. Kalimat ini akan berpindah-pindah antar pemain!'}
  setTimeout(()=>$$('tp-in').focus(),50)}
 sfx('go');
 timer(m.time,()=>TP.submit(true))};

TP.submit=function(auto){
 if(!TP.on||TP.sub||!ws)return;
 let v;
 if(TP.kd=='d')v=enc(TP.st);
 else{v=$$('tp-in').value.trim();if(!v&&!auto)return}
 TP.sub=true;can=false;TP.cur=null;
 send({t:'tsub',v});
 $$('tp-done').disabled=true;$$('tp-in').disabled=true;$$('tp-send').disabled=true;
 $$('tp-tools').classList.add('hid');
 $$('info').textContent='Terkirim ✓ Menunggu pemain lain...';TP.waiting()};

TP.waiting=function(){ // dipanggil juga saat daftar pemain berubah
 const p=TP.lastP;if(!p||!TP.sub||!TP.on)return;
 const left=p.p.filter(q=>!q[3]).length;
 if(left)$$('info').textContent=`Terkirim ✓ Menunggu ${left} pemain lagi...`};

/* ---------- lobi ---------- */
TP.lobby=function(m,host){
 TP.lastP=m;
 const tp=m.gm=='telepon',lock=!host||m.st!=0;
 document.querySelectorAll('#gm-seg button').forEach(b=>{b.className=b.dataset.g==(m.gm||'tebak')?'btn-primary':'btn-ghost';b.disabled=lock});
 $$('tp-cfg').classList.toggle('hid',!tp);
 $$('cb-mg').classList.toggle('hid',tp);$$('cb-rg').classList.toggle('hid',tp);
 $$('cb-sg').classList.toggle('hid',tp&&m.tc.s!='acak');
 $$('cb-sg').querySelector('.control-label').textContent=tp?'Kategori Kata Acak':'Kategori';
 $$('chat-sec').classList.toggle('hid',tp);
 $$('mp-ctl').classList.toggle('hid',tp&&m.st!=0);
 if(tp){
  const c=m.tc;
  document.querySelectorAll('#ts-seg button').forEach(b=>{b.className=b.dataset.v==c.s?'btn-primary':'btn-ghost';b.disabled=lock});
  document.querySelectorAll('#td-seg button').forEach(b=>{b.className=+b.dataset.v==c.d?'btn-primary':'btn-ghost';b.disabled=lock});
  document.querySelectorAll('#tw-seg button').forEach(b=>{b.className=+b.dataset.v==c.w?'btn-primary':'btn-ghost';b.disabled=lock});
  if(m.st==0&&!TP.viewing)$$('info').textContent='Telepon Sketsa: tiap pemain punya satu album. Kalimat → gambar → deskripsi → gambar ... bergeser ke pemain berikutnya, lalu semua album diungkap di akhir. Paling seru dimainkan 4+ orang.'}
 TP.waiting()};

/* ---------- pengungkapan album ---------- */
const EN={t:'menulis',d:'menggambar'};
function entryCard(i){
 const e=TP.al.e[i],card=document.createElement('div');card.className='rv-card';
 const by=document.createElement('div');by.className='rv-by';
 const av=document.createElement('b');av.className='av';av.textContent=(e[2]||'🎲')[0].toUpperCase();if(!e[2])av.textContent='🎲';
 const nm=document.createElement('span');nm.className='pn';
 nm.textContent=e[3]==2&&!e[2]?'Kata awal dari sistem':(e[2]||'Sistem')+(e[3]==2?' (acak)':' '+EN[e[0]]);
 const cnt=document.createElement('span');cnt.className='rv-cnt';cnt.id='rc'+i;
 by.append(av,nm,cnt);
 const body=document.createElement('div');body.className='rv-body';
 if(e[0]=='d'){const c=document.createElement('canvas');c.width=c.height=400;
  if(e[3]==1)note(c.getContext('2d'),'Tidak ada gambar');else paint(c.getContext('2d'),dec(e[1]));
  body.append(c)}
 else{const q=document.createElement('p');q.className='rv-text'+(e[3]==1?' sk':'');q.textContent=e[3]==1?'(tidak ada tulisan)':e[1];body.append(q)}
 card.append(by,body);return card}
function renderCnt(i){
 const el=$$('rc'+i);if(!el)return;const r=TP.rx[TP.al.a+':'+i]||[];
 el.textContent=r.map((n,k)=>n?EMO[k]+n:'').filter(Boolean).join(' ')}
function showUpTo(s,smooth){
 const list=$$('rv-list');
 while(list.children.length<s){const i=list.children.length;list.append(entryCard(i));renderCnt(i)}
 TP.seen=s;
 if(smooth)list.lastElementChild.scrollIntoView({behavior:'smooth',block:'center'});
 ctl()}
function ctl(){
 const a=TP.al;if(!a)return;
 const more=TP.seen<a.e.length,lastAl=a.a==a.na-1;
 $$('rv-eb').textContent=`ALBUM ${a.a+1} / ${a.na}`;
 $$('rv-title').textContent='Album milik '+a.o;
 const nx=$$('rv-next');nx.classList.toggle('hid',!isHost);$$('rv-autol').classList.toggle('hid',!isHost);
 nx.textContent=more?'Berikutnya ▶':lastAl?'Selesai ✓':'Album berikutnya ▶';
 $$('rv-wait').classList.toggle('hid',isHost);
 $$('rv-wait').textContent=more?'Host mengatur kecepatan pengungkapan...':lastAl?'Menunggu host menutup sesi...':'Menunggu host membuka album berikutnya...'}

TP.reveal=function(m){ // 'tr'
 closeWinModal();clearInterval(tmr);can=false;TP.on=false;TP.viewing=true;TP.rx={};
 ['tp-tools','tp-act','tp-form'].forEach(i=>$$(i).classList.add('hid'));
 $$('rv-list').innerHTML='';show('rv');sfx('end')};
TP.album=function(m){ // 'tv'
 TP.al={a:m.a,na:m.na,o:m.o,e:m.e};
 $$('rv-list').innerHTML='';TP.seen=0;window.scrollTo({top:0});
 showUpTo(m.s,false);sfx('go')};
TP.more=function(m){ // 'tn'
 if(!TP.al||m.a!=TP.al.a)return;showUpTo(m.s,true);sfx('tick')};
TP.react=function(m){ // 'rx'
 if(!TP.al||m.a!=TP.al.a)return;
 const k=m.a+':'+m.s,r=TP.rx[k]||(TP.rx[k]=[0,0,0,0,0]);r[m.e]++;renderCnt(m.s);
 const f=document.createElement('div');f.className='rv-fly';
 f.style.left=(8+Math.random()*84)+'%';
 const em=document.createElement('span');em.textContent=EMO[m.e];
 const nm=document.createElement('small');nm.textContent=m.n;f.append(em,nm);
 f.addEventListener('animationend',()=>f.remove());document.body.append(f)};

/* simpan album sebagai gambar PNG */
function wrap(c,text,maxW){const words=String(text).split(' '),lines=[];let cur='';
 words.forEach(w=>{const t=cur?cur+' '+w:w;if(c.measureText(t).width>maxW&&cur){lines.push(cur);cur=w}else cur=t});
 if(cur)lines.push(cur);return lines}
TP.save=function(){
 const a=TP.al;if(!a)return;
 const W=480,pad=20,iw=W-pad*2,probe=document.createElement('canvas').getContext('2d');
 probe.font='600 20px "Plus Jakarta Sans",sans-serif';
 const items=a.e.slice(0,TP.seen).map(e=>{
  const lines=e[0]=='t'?wrap(probe,e[3]==1?'(tidak ada tulisan)':e[1],iw-24):null;
  return {e,lines,h:30+(e[0]=='d'?iw:lines.length*28+20)+14}});
 const H=70+items.reduce((s,i)=>s+i.h,0)+30,cv2=document.createElement('canvas');cv2.width=W;cv2.height=H;
 const c=cv2.getContext('2d');c.fillStyle='#0b1220';c.fillRect(0,0,W,H);
 c.fillStyle='#fbbf24';c.font='800 22px "Plus Jakarta Sans",sans-serif';c.fillText('Album milik '+a.o,pad,38);
 c.fillStyle='#94a3b8';c.font='500 12px "Plus Jakarta Sans",sans-serif';c.fillText('Sketsa Elektronika • Telepon Sketsa',pad,56);
 let y=70;
 items.forEach(it=>{
  c.fillStyle='#94a3b8';c.font='700 13px "Plus Jakarta Sans",sans-serif';
  c.fillText((it.e[2]||'Sistem')+' '+(it.e[3]==2?'(acak)':EN[it.e[0]]),pad,y+18);y+=30;
  if(it.e[0]=='d'){const t=document.createElement('canvas');t.width=t.height=400;
   if(it.e[3]==1)note(t.getContext('2d'),'Tidak ada gambar');else paint(t.getContext('2d'),dec(it.e[1]));
   c.drawImage(t,pad,y,iw,iw);y+=iw+14}
  else{c.fillStyle='#172336';c.beginPath();c.roundRect(pad,y,iw,it.lines.length*28+20,12);c.fill();
   c.fillStyle='#f8fafc';c.font='600 20px "Plus Jakarta Sans",sans-serif';
   it.lines.forEach((l,i)=>c.fillText(l,pad+12,y+32+i*28));y+=it.lines.length*28+34}});
 cv2.toBlob(b=>{const u=URL.createObjectURL(b),l=document.createElement('a');
  l.href=u;l.download='album-'+a.o.replace(/[^\w-]/g,'_')+'.png';document.body.append(l);l.click();l.remove();
  setTimeout(()=>URL.revokeObjectURL(u),2000)},'image/png')};

/* ---------- penutup ---------- */
TP.finish=function(m){ // 'tf'
 const wasPlaying=TP.on||TP.viewing;TP.reset();
 clearInterval(tmr);can=false;show('game');$$('mp').classList.remove('hid');
 ['nx','sb','rs','pk-box','tools'].forEach(i=>$$(i).classList.add('hid'));
 $$('wd').textContent='Selesai';$$('tm').textContent='';$$('tf').style.width=0;
 if(m.ab){$$('info').textContent=m.ab;return}
 const lb=m.lb||[],top=lb[0];
 $$('info').textContent='Sesi selesai. Host dapat memulai permainan baru.';sfx('win');
 openWinModal({badge:'TELEPON SKETSA SELESAI',title:'Sesi Selesai!',
  sub:top&&top[1]?`${top[0]} meraih karya terfavorit.`:'Terima kasih sudah bermain bersama!',
  scoreLabel:'KARYA TERFAVORIT',points:top&&top[1]?top[0]:'—',extra:top&&top[1]?top[1]+' reaksi dari pemain lain':'Belum ada reaksi',
  leaderboard:lb,unit:'❤',canReplay:isHost})};

/* ---------- penerima pesan (true = sudah ditangani) ---------- */
TP.msg=function(m){
 switch(m.t){
  case 'ti':TP.start(m);return true;
  case 'ts':TP.step(m);return true;
  case 'tr':TP.reveal(m);return true;
  case 'tv':TP.album(m);return true;
  case 'tn':TP.more(m);return true;
  case 'rx':TP.react(m);return true;
  case 'tau':$$('rv-auto').checked=!!m.v;return true;
  case 'tf':TP.finish(m);return true}
 return false};

/* ---------- pasang kontrol ---------- */
TP.init=function(){
 buildTools();
 [['tebak','Tebak Gambar'],['telepon','Telepon Sketsa']].forEach(([v,l])=>{const b=document.createElement('button');b.textContent=l;b.dataset.g=v;b.className='btn-ghost';b.onclick=()=>send({t:'gm',g:v});$$('gm-seg').append(b)});
 [['tulis','Tulis sendiri'],['acak','Acak']].forEach(([v,l])=>{const b=document.createElement('button');b.textContent=l;b.dataset.v=v;b.className='btn-ghost';b.onclick=()=>send({t:'tcfg',s:v});$$('ts-seg').append(b)});
 [30,60,90,120].forEach(v=>{const b=document.createElement('button');b.textContent=v+'s';b.dataset.v=v;b.className='btn-ghost';b.onclick=()=>send({t:'tcfg',d:v});$$('td-seg').append(b)});
 [20,30,45,60].forEach(v=>{const b=document.createElement('button');b.textContent=v+'s';b.dataset.v=v;b.className='btn-ghost';b.onclick=()=>send({t:'tcfg',w:v});$$('tw-seg').append(b)});
 $$('tp-undo').onclick=TP.undo;$$('tp-clr').onclick=TP.clear;
 $$('tp-done').onclick=()=>TP.submit(false);
 $$('tp-form').onsubmit=e=>{e.preventDefault();TP.submit(false)};
 EMO.forEach((e,k)=>{const b=document.createElement('button');b.type='button';b.textContent=e;b.setAttribute('aria-label','Reaksi '+e);
  b.onclick=()=>{if(TP.al&&TP.seen)send({t:'rx',e:k,s:TP.seen-1})};$$('rv-react').append(b)});
 $$('rv-next').onclick=()=>send({t:'rvn'});
 $$('rv-auto').onchange=e=>send({t:'rva',v:e.target.checked?1:0});
 $$('rv-save').onclick=TP.save};

g.TP=TP;
if(typeof module!=='undefined')module.exports={enc,dec,PAL,SZ,MAXPTS};
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',TP.init);
})(typeof window!=='undefined'?window:globalThis);
