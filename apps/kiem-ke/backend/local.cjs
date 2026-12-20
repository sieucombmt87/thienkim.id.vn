'use strict';
// Node 24. No npm install. Data lives outside the web tree.
const {DatabaseSync} = require('node:sqlite');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const crypto = require('node:crypto'), http = require('node:http');
const service = require('./service');
const root = path.resolve(__dirname,'..');
const random = () => crypto.randomBytes(16).toString('hex');
const hash = s => crypto.createHash('sha256').update(s).digest('hex');

function database(file,key) {
  const sql = new DatabaseSync(file);
  sql.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000; PRAGMA synchronous=FULL;'+
    'CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);'+
    'CREATE TABLE IF NOT EXISTS stock (session TEXT, i INTEGER, data TEXT NOT NULL, PRIMARY KEY(session,i));'+
    'CREATE TABLE IF NOT EXISTS log (session TEXT, seq INTEGER, id TEXT, data TEXT NOT NULL, PRIMARY KEY(session,seq), UNIQUE(session,id));');
  const put=sql.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)');
  const get=sql.prepare('SELECT v FROM settings WHERE k=?');
  const getRow=sql.prepare('SELECT data FROM stock WHERE session=? AND i=?');
  const getEvents=sql.prepare('SELECT data FROM log WHERE session=? AND seq>=? ORDER BY seq');
  const parsed=r=>JSON.parse(r.data);
  const db={
    join:random(),hash,
    get:k=>JSON.parse(get.get(k)?.v||'null'),
    put:(k,v)=>put.run(k,JSON.stringify(v)),
    remove:k=>sql.prepare('DELETE FROM settings WHERE k=?').run(k),
    list:()=>sql.prepare("SELECT v FROM settings WHERE k LIKE 'session:%'").all().map(r=>JSON.parse(r.v)),
    lock:fn=>{
      sql.exec('BEGIN IMMEDIATE');
      try { const result=fn(); sql.exec('COMMIT'); return result; }
      catch(e) { sql.exec('ROLLBACK'); throw e; }
    },
    create:(m,rows)=>{
      const stmt=sql.prepare('INSERT INTO stock VALUES(?,?,?)');
      rows.forEach((r,i)=>stmt.run(m.id,i,JSON.stringify(r)));
      return m.id;
    },
    open:({id})=>({
      rows:()=>sql.prepare('SELECT data FROM stock WHERE session=? ORDER BY i').all(id).map(parsed),
      row:i=>parsed(getRow.get(id,i)),
      events:after=>getEvents.all(id,after).map(parsed),
      append:(e,n)=>sql.prepare('INSERT INTO log VALUES(?,?,?,?)').run(id,n,e.id,JSON.stringify(e))
    }),
    close:()=>sql.close()
  };
  if(!db.get('admin')) db.put('admin',hash(key));
  if(db.get('admin')!==hash(key)) throw new Error('Khóa quản lý không khớp dữ liệu.');
  return db;
}
const base='/apps/kiem-ke/';
const files=['index.html','style.css','core.js','backend/service.js','device.js','app.js','camera.js','stripes.js','vendor/JsBarcode.code128.min.js','vendor/zxing-reader-3.1.9.js','vendor/zxing_reader.wasm','icon.svg','vendor/zxing.min.js','vendor/xlsx-0.20.3.min.js','guide.html','setup.js','backend/Google.gs'];
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm','.gs':'text/plain'};
function wifiNetwork() {
  const all=Object.entries(os.networkInterfaces()).flatMap(([name,addresses])=>
    addresses.filter(a=>a.family==='IPv4' && !a.internal && !a.address.startsWith('169.254.')).map(a=>({...a,name})));
  const wifi=process.env.STOCK_WIFI_IP ? all.find(a=>a.address===process.env.STOCK_WIFI_IP)
    : all.find(a=>/wi-?fi|wlan|wireless/i.test(a.name)) || (all.length===1 && all[0]);
  if(!wifi)throw Error('Chưa xác định được mạng Wi-Fi. Đặt STOCK_WIFI_IP bằng IPv4 của máy chủ.');
  const ip=s=>s.split('.').reduce((n,x)=>(n<<8)+Number(x),0);
  const contains=address=>(ip(address)&ip(wifi.netmask))===(ip(wifi.address)&ip(wifi.netmask));
  return {address:wifi.address,contains};
}
function server(db,wifi=null,secure=false) {
  const handler=async(req,res)=>{
    const send=(type,data,status=200)=>{
      res.writeHead(status,{'Content-Type':type+(type==='application/wasm'?'':'; charset=utf-8'),'Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
        'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' blob: data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'"});
      res.end(data);
    };
    const loopback=req.socket.remoteAddress==='127.0.0.1';
    if(!loopback && (!wifi || req.socket.localAddress!==wifi.address || !wifi.contains(req.socket.remoteAddress)))
      return send('text/plain','Chỉ dùng trong mạng Wi-Fi của máy chủ.',403);
    const local=loopback && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||'');
    const target=req.url.split('?')[0];
    if(target===base+'ThienKim-KiemKe.cer' && wifi?.tls?.ca && req.method==='GET') {
      res.writeHead(200,{'Content-Type':'application/x-x509-ca-cert','Content-Disposition':'attachment; filename="ThienKim-KiemKe.cer"','Cache-Control':'no-store'});
      return res.end(wifi.tls.ca);
    }
    if(wifi?.tls?.hostname && !secure && !local && target===base+'api'){
      return send('application/json',JSON.stringify({ok:false,error:'Hãy dùng QR HTTPS của máy chủ.'}),403);
    }
    if(target===base+'api' && req.method==='POST') {
      if(req.headers.origin && req.headers.origin!==(secure?'https://':'http://')+req.headers.host) return send('text/plain','Sai nguồn',403);
      let chunks=[],size=0;
      try {
        for await(const chunk of req) {
          size+=chunk.length;
          if(size>10000000) return send('application/json',JSON.stringify({ok:false,error:'Dữ liệu vượt 10 MB.'}),413);
          chunks.push(chunk);
        }
        const body=JSON.parse(Buffer.concat(chunks));
        if(!local && body.key!==db.join && !/^[a-f0-9]{10}\.[a-f0-9]{32}$/.test(body.key)) return send('application/json',JSON.stringify({ok:false,error:'Hãy dùng QR mới trên máy chủ để vào đợt.'}));
        if(body.action==='stop' && req.socket.remoteAddress==='127.0.0.1' &&
            typeof body.key==='string' && hash(body.key)===db.get('admin')) {
          const app=req.socket.server;
          res.once('finish',()=>{if(wifi?.stop)wifi.stop();else app.close(()=>db.close());});
          return send('application/json','{"ok":true}');
        }
        const data=service(db,body);
        return send('application/json',JSON.stringify(data));
      } catch(e) {
        return send('application/json',JSON.stringify({ok:false,error:e.publicMessage||'Chưa xác nhận được. Hãy thử lại cùng lượt.',retry:!e.publicMessage}));
      }
    }
    if(['/', '/app/kiem-ke/', '/apps/kiem-ke'].includes(target)) {
      res.writeHead(302,{Location:base}); return res.end();
    }
    if(target===base+'config.js') {
      const camera=wifi?.tls ? {url:'https://'+(wifi.tls.hostname||wifi.address)+':'+wifi.tlsPort+base,
        certificate:wifi.tls.ca?'http://'+wifi.address+':'+wifi.port+base+'ThienKim-KiemKe.cer':null,
        fingerprint:wifi.tls.fingerprint,expires:wifi.tls.expires} : null;
      const options=local?{join:db.join,url:camera?.url||(wifi?'http://'+wifi.address+':'+req.socket.localPort+base:'')}:null;
      return send('text/javascript',"window.STOCK_API='./api';window.STOCK_HOST="+JSON.stringify(options)+";window.STOCK_CAMERA="+JSON.stringify(camera)+";");
    }
    const name=target.slice(base.length)||'index.html';
    if(target.startsWith(base) && files.includes(name) && fs.existsSync(path.join(root,name))) {
      return send(types[path.extname(name)],fs.readFileSync(path.join(root,name)));
    }
    send('text/plain','Không tìm thấy',404);
  };
  return secure ? require('node:https').createServer({key:wifi.tls.key,cert:wifi.tls.cert,minVersion:'TLSv1.2'},handler)
    : http.createServer(handler);
}
if(require.main===module) {
  const dir=path.join(process.env.LOCALAPPDATA || os.homedir(),'ThienKim-KiemKe');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const secret=path.join(dir,'khoa-quan-ly.txt');
  if(!fs.existsSync(secret)) fs.writeFileSync(secret,random(),{flag:'wx',mode:0o600});
  const key=fs.readFileSync(secret,'utf8').trim();
  const db=database(path.join(dir,'kiem-ke.sqlite'),key);
  const port=Number(process.env.STOCK_PORT||4794);
  const lan=process.argv.includes('--lan');
  const wifi=lan?wifiNetwork():null;
  if(lan){
    if(/^[a-f0-9]{32}$/.test(process.env.STOCK_RESUME||'')) db.join=process.env.STOCK_RESUME;
    wifi.port=port;
    wifi.tlsPort=port+1;
    const issue=require('./lan-tls.cjs');
    wifi.tls=issue.domainTLS(dir);
    if(!wifi.tls){
      try { wifi.tls=issue(dir,wifi.address); }
      catch(e) { console.warn('Chưa bật được HTTPS, kiểm tra OpenSSL 3 hoặc Git cho Windows.',e.code||''); }
    }
  }
  {
    const servers=[server(db,wifi)];
    if(wifi?.tls){
      const tls=server(db,wifi,true);
      servers.push(tls);
      tls.listen(wifi.tlsPort,wifi.address,()=>console.log('Camera HTTPS · '+(wifi.tls.hostname||wifi.address)+':'+wifi.tlsPort));
    }
    if(wifi)wifi.stop=()=>{
      let remaining=servers.length;
      for(const srv of servers)srv.close(()=>{if(!--remaining)db.close();});
    };
    servers[0].listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
    console.log('Kiểm kê Thiên Kim · http://127.0.0.1:'+port+base);
    console.log('Khóa quản lý lưu riêng tại '+secret);
    if(lan) {
      console.log('Wi-Fi '+wifi.address+' · Mở QR tại http://127.0.0.1:'+port+base+'#qr');
    }
    });
  }
}
module.exports={database,server,base};
