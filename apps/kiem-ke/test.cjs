const test=require('node:test'), assert=require('node:assert/strict'),crypto=require('node:crypto');
const {database,server,base}=require('./backend/local.cjs'), C=require('./core');
const random=()=>crypto.randomBytes(16).toString('hex');
const sample=(serial='',status='Mới',expected=1)=>({store:'001',shop:'Điểm A',department:'Điện tử',group:'Thiết bị',sku:serial?'0102':'0203',name:'Sản phẩm',serial,status,expected});
test('Không gộp sai mã, sai trạng thái hoặc sai siêu thị',()=>{
  const r=sample('0abc-/01');
  assert.throws(()=>C.validate([r,{...r,serial:'0ABC-/01'}]),/Trùng IMEI/);
  assert.throws(()=>C.validate([r,{...sample(),shop:'B'}]),/hai tên/);
  assert.throws(()=>C.validate([sample(),sample()]),/trùng/);
  assert.throws(()=>C.validate([sample('s','Mới',2)]),/IMEI/);
  assert.throws(()=>C.quantity('0.00001'));
  assert.equal(C.quantity('-1E-4'),-0.0001);
  const ix=C.index(C.validate([r,sample(),sample('','Cũ',0.0001)]));
  assert.deepEqual(C.lookup(ix,'IMEI: 0AbC-/01').ids,[0]);
  assert.equal(C.lookup(ix,'0102').requiresSerial,true);
  assert.deepEqual(C.lookup(ix,'0203').ids,[1,2]);
});
test('Chọn một trạng thái theo siêu thị, giữ đúng dòng gốc và tổng tồn',()=>{
  const rows=C.validate([sample('X','Mới'),sample('','Cũ',-0.2),sample('','MỚI',1.25),
    {...sample('Y'),store:'002',shop:'Điểm B'}]);
  const shop=C.selectStock(rows,'001','');
  assert.equal(shop.length,3);
  assert.deepEqual(C.stockByStatus(shop),[
    {status:'Cũ',lines:1,total:-2000},{status:'Mới',lines:2,total:22500}
  ]);
  const selected=C.selectStock(rows,'001',' mới ');
  assert.deepEqual(selected.map(r=>r.line),[2,4]);
  assert.deepEqual(C.lookup(C.index(selected),'0203').ids,[1]);
  assert.deepEqual(C.selectStock(rows,'002','Cũ'),[]);
});
test('Gửi đồng thời, thử lại sau mất mạng, phân quyền, hủy và chốt',async t=>{
  const admin=random(),db=database(':memory:',admin),http=server(db);
  await new Promise(r=>http.listen(0,'127.0.0.1',r));t.after(()=>{http.close();db.close();});
  let id;
  const url='http://127.0.0.1:'+http.address().port+base+'api';
  const post=async(action,extra={})=>(await fetch(url,{method:'POST',body:JSON.stringify({key:admin,user:'NV0',store:'001',shop:'Điểm A',id,action,...extra})})).json();
  const create={request:random(),rows:[sample('0AB1'),sample('','Cũ',2.5),sample('','Mới',-1)],label:'Đợt A'};
  assert.equal((await post('create',{...create,scope:'Mới'})).ok,false);
  const first=await post('create',create);id=first.session.id;
  assert.equal((await post('create',create)).session.id,id);
  assert.equal((await post('create',{...create,store:'002'})).ok,false);
  const key=db.join;
  assert.equal((await post('identify',{key,user:'Lan',id:undefined})).session.id,id);
  assert.equal((await post('identify',{key:'wrong',user:'Lan'})).ok,false);
  assert.equal((await post('identify',{key,user:' '})).ok,false);
  assert.equal((await post('load',{key,store:'002'})).ok,false);
  assert.equal((await post('load',{key,shop:'Điểm B'})).ok,false);
  assert.equal((await post('load',{key})).rows.length,3);
  assert.equal((await post('list',{key})).ok,false);
  assert.equal((await post('close',{key,request:random(),after:0})).ok,false);
  const event={key,row:0,code:'0AB1',qty:1,actual:'Mới',request:random(),after:0};
  for(const invalid of [{qty:2},{code:'0102'},{qty:0},{user:' '},{code:'000'},{row:3},{qty:-1}])
    assert.equal((await post('count',{...event,...invalid})).ok,false);
  const attempts=Array.from({length:24},(_,i)=>({...event,user:'NV'+i,request:random()}));
  const responses=await Promise.all(attempts.map(a=>post('count',a)));
  const valid=responses.findIndex(r=>r.ok);
  assert.equal(responses.filter(r=>r.ok).length,1);
  const accepted=responses[valid].event;
  assert.equal(accepted.user,'NV'+valid);
  assert.equal(responses.filter(r=>r.code==='duplicate' && r.first.id===accepted.id && r.first.user==='NV'+valid).length,23);
  assert.equal((await post('count',attempts[valid])).replay,true);
  const undo={target:accepted.id,note:'Đếm nhầm',request:random(),after:1};
  assert.equal((await post('undo',{...undo,key})).ok,false);
  assert.equal((await post('undo',undo)).ok,true);
  assert.equal((await post('count',{...event,request:random()})).ok,true);
  const sku={...event,row:1,code:'0203',qty:1.25,actual:'Cũ',request:random()};
  const two=await Promise.all([post('count',sku),post('count',sku)]);
  assert.equal(two.filter(r=>r.replay).length,1);
  assert.equal((await post('count',{...sku,request:random()})).ok,true);
  assert.equal((await post('count',{...sku,request:random()})).code,'over');
  const neg={...sku,row:2,actual:'Cũ',request:random(),qty:0.0001};
  assert.equal((await post('count',neg)).code,'over');
  assert.equal((await post('count',{...neg,confirmTotal:0,note:'Kiểm tra'})).ok,true);
  assert.equal((await post('empty',{request:random(),row:1,after:0,note:'Cần kiểm tra'})).ok,false);
  assert.equal((await post('exception',{request:random(),key,code:'0AB1',note:'Lạ',after:0})).ok,false);
  assert.equal((await post('exception',{request:random(),key,code:'ABC-OUT',note:'Lạ',after:0})).ok,true);
  const log=(await post('sync',{after:0})).events,s=C.summarize(log);
  assert.equal(s.totals.get(1),25000);
  assert.equal(s.changed.has(2),true);
  assert.equal(s.active.size,4);
  assert.equal((await post('sync',{after:0,key})).ok,true);
  assert.ok(log.every(e=>!('zone' in e)));
  assert.equal((await post('close',{after:1,request:random()})).ok,false);
  assert.equal((await post('close',{after:log.length,request:random()})).ok,true);
  assert.equal((await post('count',{...event,key,user:'NV1',request:random()})).ok,false);
  assert.equal((await post('undo',{...undo,request:random()})).ok,false);
});

test('Apps Script giả lập dùng chung quy tắc, nhật ký qua ranh giới khối nhớ tạm',()=>{
  const vm=require('node:vm'), fs=require('node:fs'),path=require('node:path');
  const properties=new Map(), cache=new Map(), sheets={};
  class Sheet {
    constructor(){this.rows=[];}
    setName(n){sheets[n]=this;return this;}
    setFrozenRows(){}
    hideColumns(){}
    getMaxRows(){return 1000;}
    getLastRow(){return this.rows.length;}
    getRange(r,c,h=1,w=1){
      const rows=this.rows;
      return {setNumberFormat(){return this;},
        setValues(values){values.forEach((v,i)=>{rows[r-1+i]=v;});return this;},
        getValue(){return rows[r-1][c-1];},
        getValues(){return rows.slice(r-1,r+h-1).map(a=>a.slice(c-1,c+w-1));}};
    }
  }
  let admin,locked=false;
  const book={getId:()=>1,getSheets:()=>[new Sheet()],insertSheet:n=>new Sheet().setName(n),getSheetByName:n=>sheets[n]};
  const env={
    console:{log:t=>{admin=t.split(' ').pop();}},
    PropertiesService:{getScriptProperties:()=>({
      getProperty:k=>properties.get(k),setProperty:(k,v)=>properties.set(k,v),
      deleteProperty:k=>properties.delete(k),getProperties:()=>Object.fromEntries(properties)
    })},
    Utilities:{getUuid:()=>crypto.randomUUID(),DigestAlgorithm:{},Charset:{},
      computeDigest:(_,s)=>Array.from(crypto.createHash('sha256').update(s).digest())},
    LockService:{getScriptLock:()=>({tryLock:()=>{assert.ok(!locked);return locked=true;},releaseLock:()=>{locked=false;}})},
    SpreadsheetApp:{create:()=>book,openById:()=>book,flush:()=>assert.ok(locked)},
    CacheService:{getScriptCache:()=>({put:(k,v)=>cache.set(k,v),getAll:keys=>Object.fromEntries(keys.map(k=>[k,cache.get(k)]))})},
    ContentService:{MimeType:{},createTextOutput:t=>({setMimeType:()=>JSON.parse(t)})}
  };
  vm.createContext(env);
  for(const file of ['core.js','backend/service.js','backend/Google.gs'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),env);
  env.setupInventory();
  const send=(action,data={})=>env.doPost({postData:{length:500,contents:JSON.stringify({action,key:admin,user:'NV01',store:'001',shop:'Điểm A',...data})}});
  const {id}=send('create',{request:random(),label:'Test',scope:'Mới',rows:[sample('X1'),sample('','Mới',100)]}).session;
  const key=send('list').join;
  assert.equal(send('identify',{key}).session.id,id);
  assert.equal(send('identify',{key}).session.scope,'Mới');
  assert.equal(send('load',{key,id}).rows[1].sku,'0203');
  assert.equal(send('empty',{id,request:random(),after:0,row:0,note:'Không thấy hàng'}).event.qty,0);
  const e={key,id,row:0,code:'X1',actual:'Mới',qty:1,after:1};
  assert.ok(send('count',{...e,request:random()}).ok);
  assert.equal(send('count',{...e,request:random()}).code,'duplicate');
  for(let i=0;i<68;i++)assert.ok(send('count',{...e,row:1,code:'0203',request:random(),after:i+2}).ok);
  assert.ok(cache.size>0);
  assert.equal(send('sync',{key,id,after:65}).events.length,5);
  const log=send('sync',{key,id,after:0}).events;
  cache.clear();
  assert.deepEqual(send('sync',{key,id,after:0}).events,log);
  const state=C.summarize(log);
  assert.equal(state.totals.get(1),68*C.scale);
  assert.equal(state.totals.get(0),C.scale);
  assert.equal(locked,false);
});
