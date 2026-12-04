/* online.js — pengganti WebSocket ke server.js.
   Berpura-pura seperti WebSocket (readyState/send/close/onopen/onmessage/onclose) sehingga kode klien
   hampir tidak berubah. Transport: Ably (pub/sub) lewat Vercel. Pemain pertama di ruang = HOST,
   dan browser host yang menjalankan logika game (room.js). Pemain lain mengirim aksi ke host. */
(function(g){
class OnlineSocket{
 constructor(code,name,opts){
  this.opts=opts||{};
  this.readyState=0;
  this.code=String(code||'LAB').toUpperCase().replace(/[^A-Z0-9_-]/g,'').slice(0,8)||'LAB';
  this.name=name;
  this.cid='p'+Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
  this.role=null;this.hostCid=null;this.reason='';this.closed=false;this.ready=false;
  this.dn=[];this.up=[];this.pending=[];this.players=new Map();this.host=null;this.me=null;
  this.dnT=0;this.upT=0;this.joinT=0;
  setTimeout(()=>this._connect(),0)}

 /* ---------- koneksi ---------- */
 async _connect(){
  try{
   const A=this.opts.Ably||g.Ably;
   if(!A)throw new Error('Library realtime gagal dimuat. Periksa koneksi internet.');
   const ably=this.ably=new A.Realtime({authUrl:'/api/token',authParams:{room:this.code,cid:this.cid},echoMessages:false,closeOnUnload:true});
   await new Promise((ok,no)=>{
    const t=setTimeout(()=>no(new Error('Tidak dapat terhubung ke layanan realtime. Pastikan ABLY_API_KEY sudah diatur di Vercel.')),this.opts.connectTimeout||12000);
    ably.connection.once('connected',()=>{clearTimeout(t);ok()});
    ably.connection.once('failed',s=>{clearTimeout(t);no(new Error((s&&s.reason&&s.reason.message)||'Koneksi ke layanan realtime gagal.'))})});
   if(this.closed)return;
   const ch=this.ch=ably.channels.get('sketsa:'+this.code);
   await ch.attach();
   ch.subscribe('dn',m=>this._onDn(m));
   ch.subscribe('up',m=>this._onUp(m));
   ch.presence.subscribe('leave',m=>this._onLeave(m));
   ably.connection.on(s=>{if(!this.closed&&(s.current=='failed'||s.current=='suspended'||s.current=='closed'))this._drop('Koneksi ke layanan realtime terputus.')});
   this.readyState=1;
   this.onopen&&this.onopen({});
  }catch(e){this._fail(e.message||'Gagal terhubung.')}}

 _fail(msg){ // tampilkan di layar "Masuk Ruang" lalu tutup
  if(this.closed)return;
  this._emit({t:'x',m:msg})}

 /* ---------- API ala WebSocket ---------- */
 send(str){
  let m;try{m=JSON.parse(str)}catch(e){return}
  if(m.t=='j')return void this._join(m);
  if(this.role=='host'){if(this.ready)this._hostUp(this.cid,m,true);return}
  if(this.role=='guest'){this.up.push(m);if(!this.upT)this.upT=setTimeout(()=>{this.upT=0;this._pub('up',this.up.splice(0))},this.opts.flush||60)}}

 close(){
  if(this.closed)return;
  this.closed=true;this.readyState=3;
  clearTimeout(this.joinT);clearTimeout(this.dnT);clearTimeout(this.upT);
  const ch=this.ch,ably=this.ably;let bye=null;
  try{
   if(ch&&this.role=='host')bye=ch.publish('dn',[{to:'*',m:{t:'bye'}}]);
   else if(ch&&this.role=='guest')bye=ch.publish('up',[{t:'bye'}]);
  }catch(e){}
  if(this.host)this.host.destroy();
  Promise.race([Promise.resolve(bye).catch(()=>{}),new Promise(r=>setTimeout(r,800))]).then(()=>{try{ably&&ably.close()}catch(e){}});
  this.onclose&&this.onclose({})}

 _drop(reason){ // terputus bukan atas kemauan pemain
  if(this.closed)return;
  this.closed=true;this.readyState=3;this.reason=reason||'';
  clearTimeout(this.joinT);clearTimeout(this.dnT);clearTimeout(this.upT);
  if(this.host)this.host.destroy();
  try{this.ably&&this.ably.close()}catch(e){}
  this.onclose&&this.onclose({})}

 /* ---------- join & pemilihan host ---------- */
 async _join(m){
  try{
   const name=String(m.n||'').trim().slice(0,14);if(!name)return;
   const ch=this.ch;
   const before=await ch.presence.get();
   if(before.some(x=>x.data&&x.data.n===name&&x.clientId!==this.cid))return this._fail('Nama sudah dipakai di ruang ini.');
   await ch.presence.enter({n:name});
   const mem=(await ch.presence.get()).filter(x=>x.data&&x.data.n);
   if(!mem.some(x=>x.clientId===this.cid))mem.push({clientId:this.cid,timestamp:Date.now(),data:{n:name}});
   mem.sort((a,b)=>(a.timestamp-b.timestamp)||(a.clientId<b.clientId?-1:1));
   this.hostCid=mem[0].clientId;
   if(this.hostCid===this.cid){
    this.role='host';
    this.me={cid:this.cid,n:'',sc:0,ok:0,local:true};
    this.host=(this.opts.createRoomHost||g.createRoomHost)(this.code,{
     send:(p,o)=>this._to(p,o),
     bc:(o,ex)=>this._bcast(o,ex)},this.opts.game);
    this.host.handle(this.me,{t:'j',n:name,r:this.code});
    this.ready=true;
    this.pending.splice(0).forEach(u=>this._hostUp(u.cid,u.m));
   }else{
    this.role='guest';this.pending.length=0;
    this.up.push({t:'j',n:name});
    this._pub('up',this.up.splice(0));
    this.joinT=setTimeout(()=>this._fail('Host ruangan tidak merespons. Coba lagi atau pakai kode ruang lain.'),this.opts.joinTimeout||9000)}
  }catch(e){this._fail(e.message||'Gagal bergabung.')}}

 /* ---------- sisi HOST ---------- */
 _onUp(msg){
  if(this.role=='guest'||this.closed)return;
  const cid=msg.clientId;
  (Array.isArray(msg.data)?msg.data:[]).forEach(m=>{
   if(this.role=='host'&&this.ready)this._hostUp(cid,m);else this.pending.push({cid,m})})}
 _hostUp(cid,m,local){
  let p=local?this.me:this.players.get(cid);
  if(!p){if(m.t!='j')return;p={cid,n:'',sc:0,ok:0};this.players.set(cid,p)}
  if(m.t=='bye'){this.host.leave(p);this.players.delete(cid);return}
  this.host.handle(p,m);
  if(!p.r&&!local)this.players.delete(cid)} // join ditolak
 _onLeave(msg){
  if(this.closed)return;
  if(this.role=='guest'&&msg.clientId===this.hostCid)return this._drop('Host meninggalkan ruangan. Permainan ditutup.');
  if(this.role=='host'){const p=this.players.get(msg.clientId);if(p){this.host.leave(p);this.players.delete(msg.clientId)}}}
 _to(p,o){
  if(p.local)return void setTimeout(()=>this._emit(o),0);
  this._queueDn({to:p.cid,m:o})}
 _bcast(o,ex){
  this._queueDn({to:'*',ex:ex?ex.cid:null,m:o});
  if(ex!==this.me)setTimeout(()=>this._emit(o),0)}
 _queueDn(it){
  this.dn.push(it);
  if(!this.dnT)this.dnT=setTimeout(()=>{this.dnT=0;this._pub('dn',this.dn.splice(0))},this.opts.flush||60)}

 /* ---------- sisi GUEST ---------- */
 _onDn(msg){
  if(this.role=='host'||this.closed||msg.clientId!==this.hostCid)return;
  (Array.isArray(msg.data)?msg.data:[]).forEach(it=>{
   if(it.to=='*'?it.ex!==this.cid:it.to===this.cid)this._emit(it.m)})}

 /* ---------- util ---------- */
 _emit(o){
  if(o.t=='bye')return this._drop('Host menutup ruangan.');
  if(o.t=='j')clearTimeout(this.joinT);
  this.onmessage&&this.onmessage({data:JSON.stringify(o)})}
 _pub(name,arr){
  if(!arr.length||!this.ch||this.closed)return;
  let chunk=[],size=0;
  const flush=()=>{if(chunk.length)this.ch.publish(name,chunk).catch(()=>{});chunk=[];size=0};
  arr.forEach(it=>{const n=JSON.stringify(it).length;if(size+n>30000)flush();chunk.push(it);size+=n});
  flush()}
}
g.OnlineSocket=OnlineSocket;
if(typeof module!=='undefined')module.exports={OnlineSocket};
})(typeof window!=='undefined'?window:globalThis);
