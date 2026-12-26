const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const data=new Map(),files=new Map(),sessions=new Map();
let changes=[],cursor=0,fetches=0,apicalls=0,listingError=false;
const cache={get:k=>sessions.get(k),put:(k,v)=>sessions.set(k,v),remove:k=>sessions.delete(k)};
const mock={Utilities:{getUuid:()=>require('node:crypto').randomUUID(),newBlob:x=>({x,getBytes:()=>Buffer.from(x)})},
  PropertiesService:{getScriptProperties:()=>({setProperty:(k,v)=>data.set(k,v),getProperty:k=>data.get(k)})},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:x=>({setMimeType:()=>JSON.parse(x)})},
  ScriptApp:{getOAuthToken:()=>'',getProjectTriggers:()=>[],newTrigger:()=>({timeBased:()=>({everyMinutes:n=>({create(){assert.equal(n,5)}})})})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  CacheService:{getScriptCache:()=>cache},console,
  UrlFetchApp:{fetch:(url,opt)=>{fetches++;return {getResponseCode:()=>200,getContentText:()=>url.includes('googleapis.com')?files.get(url.split('/').pop().split('?')[0]):JSON.stringify({ok:true,user:{username:'demo',role:JSON.parse(opt.payload).username,status:'active'}})}}}};
const dir='application/vnd.google-apps.folder',root='root-12345678';
const f=(id,name,parent=root,mimeType='')=>({id,name,parents:[parent],mimeType});
let items=[f('book-12345','Truyện - Chữ',root,dir),f('long-12345','Truyện dài','book-12345',dir),f('file-12345','Tôi đi học.txt','long-12345'),f('file-12346','Phim.mp4'),f('audio-1234','Audio - Truyện',root,dir),f('file-12347','Tập 1.wav','audio-1234'),f('music-1234','Nhạc - Audio ',root,dir),f('file-12348','Tiếng mưa.MP3','music-1234'),f('skip-12345','Chờ phân loại',root,dir),f('file-12349','Ẩn.mp3','skip-12345'),f('file-12350','shortcut.wav',root,'application/vnd.google-apps.shortcut'),f('file-12351','file.doc')];
mock.Drive={Changes:{list:()=>({changes,newStartPageToken:String(++cursor)}),getStartPageToken:()=>({startPageToken:String(++cursor)})},Files:{
 get:()=>({mimeType:dir}),list:p=>{apicalls++;assert(!p.q.includes(' or '));const list=items.filter(f=>p.q.includes("'"+f.parents[0]+"'"));const i=+(p.pageToken||0);return {files:list.slice(i,i+2),incompleteSearch:listingError,nextPageToken:list.length>i+2?String(i+2):null}},
 create:(meta,blob)=>{assert.deepEqual([...meta.parents],['appDataFolder']);let id='storage-'+files.size;files.set(id,blob.x);return {id}},
 update:(meta,id,blob)=>{assert(files.has(id));files.set(id,blob.x);return {id}}}};
vm.createContext(mock);vm.runInContext(fs.readFileSync(process.argv[2]||'apps/giai-tri/backend/Code.gs','utf8').replace(/const ROOT_ = '[^']+';/,"const ROOT_ = '"+root+"';"),mock);
const call=p=>mock.doPost({postData:{contents:JSON.stringify(p)}});
assert(!mock.doGet().ready);function rescan(){data.delete("LAST_SCAN");return mock.dongBo_()}
rescan();mock.caiDat();assert(mock.doGet().ready);
assert.equal(call({action:'library',role:'vip'}).code,'session');
assert.equal(call({action:'login',username:'staff',password:'test'}).code,'denied');
let token=call({action:'login',username:'VIP',password:'test'}).mediaToken;
const read=rev=>call({action:'library',token,rev});
const x=read();assert.equal(x.count,4);assert.deepEqual(x.groups.flatMap(g=>g.items.map(i=>i[3])).sort(),['audio','book','film','music']);
let calls=apicalls;mock.capNhat();assert.equal(apicalls,calls);assert(!read(x.rev).groups);
items.push(f('file-12352','mới.mp4'));changes=[{fileId:'file-12352',file:items.at(-1)}];
rescan();assert.equal(read().count,5);
items.at(-1).name='đổi tên.mp4';rescan();assert(JSON.stringify(read()).includes('đổi tên.mp4'));
items.at(-1).parents=['skip-12345'];rescan();assert.equal(read().count,4);
items=items.filter(i=>i.id!=='file-12345');changes=[{fileId:'file-12345',removed:true}];
listingError=true;assert.throws(()=>rescan());assert.equal(read().count,4);listingError=false;
rescan();assert.equal(read().count,3);assert.equal(files.size,2);
assert.equal(call({action:'refresh',token}).code,'forbidden');
const admin=call({action:'login',username:'admin',password:'test'}).mediaToken;
data.delete('LAST_SCAN');
assert(call({action:'refresh',token:admin}).ok);
assert.equal(call({action:'refresh',token:admin}).code,'cooldown');
call({action:'logout',token});assert.equal(read().code,'session');
console.log('PASS: private snapshots, pagination, permission, version, new/rename/move/delete, skip shortcuts and failed scans, logout.');