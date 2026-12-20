'use strict';
// Only the worker endpoint goes to Cloudflare. Both the manager and QR console stay local.
const fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const {spawn}=require('node:child_process');
const crypto=require('node:crypto');
const base='/apps/kiem-ke/', upstream='http://127.0.0.1:4794'+base;
const assets=new Set(['index.html','style.css','core.js','app.js','camera.js','stripes.js','vendor/JsBarcode.code128.min.js','vendor/zxing-reader-3.1.9.js','vendor/zxing_reader.wasm','icon.svg','vendor/zxing.min.js','vendor/xlsx-0.20.3.min.js']);
const actions=new Set(['identify','load','sync','count','exception']);
const stores=new Set(['4794','12740']);
const root=path.resolve(__dirname,'..');
const release='cloudflared-2026.12.1.exe';
const digest='a2d069c637a199e208a83fc38247ae7cccd128d90d2335ed74f31224cb83db3b';
const dir=path.join(process.env.LOCALAPPDATA,'ThienKim-KiemKe');
const random=()=>crypto.randomBytes(16).toString('hex');
const address='127.0.0.1';
const consolePort=4796;
function send(res,mime,body,status=200) {
  res.writeHead(status,{
    'Content-Type':mime+(mime==='application/wasm'?'':'; charset=utf-8'),'Cache-Control':'private,no-store,no-transform',
    'X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
    'Permissions-Policy':'camera=(self), microphone=(), geolocation=()',
    'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' blob: data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  });
  res.end(body);
}
const json=(res,data,code)=>send(res,'application/json',JSON.stringify(data),code);
function file(res,name) {
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm'}[path.extname(name)];
  send(res,mime,fs.readFileSync(path.join(root,name)));
}
async function getJoin() {
  const config=await (await fetch(upstream+'config.js',{signal:AbortSignal.timeout(4000)})).text();
  const match=config.match(/"join":"([0-9a-f]{32})"/);
  if(!match)throw Error('Máy chủ kiểm kê chưa sẵn sàng.');
  return match[1];
}
async function api(body) {
  const response=await fetch(upstream+'api',{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
    body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(26000)});
  return response.json();
}
async function sessionsFor(key){
  const sessions=new Map();
  for(const store of stores){
    const r=await api({key,user:'Kiểm tra kết nối',action:'identify',store});
    if(r.ok)sessions.set(store,r.session.id);
  }
  if(!sessions.size)throw Error('Chưa có đợt kiểm kê.');
  return sessions;
}
function workerServer(state){
  return http.createServer(async(req,res)=>{
    const deny=()=>json(res,{ok:false,error:'Vui lòng quét QR Cloudflare của đợt hiện tại.'},403);
    try {
      if(!state.origin || req.headers.host!==new URL(state.origin).host)return deny();
      const route=req.url.split('?')[0];
      if(req.method==='GET'||req.method==='HEAD'){
        if(route==='/' || route===base.slice(0,-1)){res.writeHead(302,{Location:base});return res.end();}
        if(!route.startsWith(base))return deny();
        const name=route.slice(base.length)||'index.html';
        if(name==='config.js')return send(res,'text/javascript',"window.STOCK_API='./api';window.STOCK_HOST=null;window.STOCK_TUNNEL=true;");
        if(name==='guide.html')return file(res,'backend/worker-guide.html');
        if(!assets.has(name))return send(res,'text/plain','Không tìm thấy',404);
        return file(res,name);
      }
      if(route!==base+'api'||req.method!=='POST'||req.headers.origin!==state.origin)return deny();
      let size=0,bytes=[];
      for await(const chunk of req) {
        size+=chunk.length;
        if(size>8192)return deny();
        bytes.push(chunk);
      }
      let p;
      try{p=JSON.parse(Buffer.concat(bytes));}catch{return deny();}
      if(!p || typeof p!=='object' || p.key!==state.invitation ||
          !actions.has(p.action) || !state.sessions.has(p.store))return deny();
      const id=state.sessions.get(p.store);
      if(p.action!=='identify' && p.id!==id)return deny();
      const data=await api({...p,key:state.localKey,id});
      if(p.action==='identify' && data.ok && data.session.id!==id)return deny();
      return json(res,data);
    }catch{return json(res,{ok:false,error:'Chưa kết nối được máy chủ. Gửi lại cùng lượt.',retry:true},503);}
  });
}
function consoleServer(state,stop) {
  const nonce=random();
  return http.createServer((req,res)=>{
    const host=address+':'+consolePort;
    if(req.headers.host!==host || req.socket.remoteAddress!==address)return send(res,'text/plain','Local only',403);
    if(req.method==='POST' && req.url==='/stop' && req.headers.origin==='http://'+host && req.headers['x-qr-stop']===nonce){
      res.once('finish',stop);return json(res,{ok:true});
    }
    if(req.method!=='GET')return send(res,'text/plain','Local only',403);
    if(req.url==='/')return file(res,'backend/qr-console.html');
    if(req.url==='/qr.js')return file(res,'backend/qr-console.js');
    if(req.url==='/style.css'||req.url==='/icon.svg'||req.url==='/vendor/zxing.min.js')return file(res,req.url.slice(1));
    if(req.url==='/link')return json(res,{url:state.origin?state.origin+base+'#join='+state.invitation:'',nonce});
    return send(res,'text/plain','Không tìm thấy',404);
  });
}
function listen(s,port){
  return new Promise((resolve,reject)=>{s.once('error',reject);s.listen(port,address,()=>resolve(s.address().port));});
}
async function main(){
  const exe=path.join(dir,'tools',release);
  if(crypto.createHash('sha256').update(fs.readFileSync(exe)).digest('hex')!==digest)throw Error('Kiểm tra lại cloudflared.');
  const localKey=await getJoin();
  const state={origin:'',invitation:random(),localKey,sessions:await sessionsFor(localKey)};
  let child,stopped=false,checkTimer;
  const worker=workerServer(state);
  const admin=consoleServer(state,stop);
  function stop(){
    if(stopped)return;
    stopped=true;
    state.origin='';state.invitation='';
    clearInterval(checkTimer);
    worker.close();admin.close();
    worker.closeAllConnections();admin.closeAllConnections();
    if(child && child.exitCode===null)child.kill();
  }
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
  try{
    await listen(admin,consolePort);
    const port=await listen(worker,0);
    child=spawn(exe,['tunnel','--no-autoupdate','--protocol','http2','--metrics','127.0.0.1:0','--url','http://'+address+':'+port],
      {windowsHide:true,stdio:['ignore','pipe','pipe']});
    let recent='';
    function output(data){
      const s=data.toString();recent=(recent+s).slice(-6000);
      const url=recent.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/);
      if(url && !state.origin && !stopped){
        state.origin=url[0];
        console.log('Quick Tunnel assigned. Open http://127.0.0.1:'+consolePort+'/ for the group QR.');
      }
      for(const line of s.split('\n')){
        if(/Registered tunnel connection/.test(line))console.log('Tunnel connected');
        else if(/ERR|error|failed|unknown flag|not defined/i.test(line))console.error(line.replace(/https?:\/\/\S+/g,'[URL]').slice(0,240));
      }
    }
    child.stderr.on('data',output);child.stdout.on('data',output);
    child.on('error',e=>{console.error(e.message);stop();});
    child.on('exit',code=>{console.log('Tunnel stopped',code);stop();});
    let failures=0;
    checkTimer=setInterval(async()=>{
      try{if(await getJoin()!==localKey)stop();failures=0;}
      catch{if(++failures===3)stop();}
    },10000);
  }catch(e){stop();throw e;}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={workerServer,consoleServer,sessionsFor,getJoin,listen,base};
