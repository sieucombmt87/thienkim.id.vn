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
    setColumnWidths(){}
    insertColumnsAfter(){}
    setColumnWidth(){}
    hideColumns(){}
    getMaxRows(){return 1000;}
    getLastRow(){return this.rows.length;}
    getRange(r,c,h=1,w=1){
      const rows=this.rows;
      return {setNumberFormat(){return this;},setBackground(){return this;},setFontWeight(){return this;},
        setValues(values){values.forEach((v,i)=>{const row=rows[r-1+i]||=[];v.forEach((x,j)=>row[c-1+j]=x);});return this;},
        getValue(){return rows[r-1][c-1];},
        getValues(){return rows.slice(r-1,r+h-1).map(a=>a.slice(c-1,c+w-1));}};
    }
  }
  let admin,locked=false;
  const book={setSpreadsheetLocale(){},setSpreadsheetTimeZone(){},setActiveSheet(){},getId:()=>1,getSheets:()=>[new Sheet()],insertSheet:n=>new Sheet().setName(n),getSheetByName:n=>sheets[n]};
  const env={
    console:{log:t=>{if(!admin)admin=t.split(' ').pop();}},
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
  assert.equal(sheets.TongHop.rows[22][1],'NV20');
  assert.throws(()=>env.setupInventory(),/Đã có khóa/);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'backend/KhoaEmail.gs'),'utf8'),env);
  const send=(action,data={})=>env.doPost({postData:{length:500,contents:JSON.stringify({action,key:admin,user:'NV01',store:'001',shop:'Điểm A',...data})}});
  const mailLogs=[],mail=[];
  env.console.log=t=>mailLogs.push(t);
  const deliver=(to,subject,body)=>mail.push({to,subject,body});
  env.MailApp={sendEmail:deliver};
  assert.equal(send('requestRecovery').ok,false);
  properties.set('inventoryRecoveryEmail','owner@example.com,other@example.com');
  assert.equal(send('requestRecovery').ok,false);
  properties.set('inventoryRecoveryEmail','owner@example.com');
  env.MailApp.sendEmail=()=>{throw Error('quota');};
  assert.match(send('requestRecovery').error,/Chưa gửi được/);
  const store=env.googleDb_();
  assert.equal(store.get('managerRecovery'),null);
  env.MailApp.sendEmail=deliver;
  const response=send('requestRecovery',{key:'',to:'other@example.com',subject:'body',code:'00000000'});
  assert.equal(response.sent,true);
  assert.equal(send('requestRecovery').sent,false);
  assert.equal(mail.length,1);
  assert.equal(mail[0].to,'owner@example.com');
  const emailCode=mail[0].body.match(/[0-9]{8}/)[0],rec=store.get('managerRecovery');
  assert.equal(rec.bound,env.googleHash_(admin));
  assert.equal(rec.proof,env.googleHash_(emailCode));
  assert.ok(rec.until>Date.now()+590000 && rec.until<=Date.now()+600000);
  assert.ok(!mailLogs.join('').includes(emailCode) && !JSON.stringify(response).includes(emailCode));
  assert.equal(send('list',{key:emailCode}).ok,false);
  assert.equal(send('rotateManager',{key:emailCode,replacement:random()}).ok,false);
  const reset=(code,replacement=random())=>send('resetManager',{key:'',code,replacement});
  for(let i=0;i<5;i++)assert.equal(reset(emailCode==='00000000'?'11111111':'00000000').ok,false);
  assert.equal(send('requestRecovery').exhausted,true);
  assert.equal(reset(emailCode).ok,false);
  store.put('managerRecovery',{...rec,until:0});
  assert.equal(reset(emailCode).ok,false);
  const times=Array(10).fill(Date.now());
  store.put('recoveryMailTimes',times);
  assert.equal(send('requestRecovery').ok,false);
  store.put('recoveryMailTimes',[]);
  assert.equal(send('requestRecovery').sent,true);
  const fresh=mail[1].body.match(/[0-9]{8}/)[0];
  const renewed=random();
  assert.equal(reset(fresh,renewed).rotated,true);
  assert.equal(reset(fresh).ok,false);
  assert.equal(send('list').ok,false);
  admin=renewed;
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
  assert.equal(env.doGet().teamVersion,1);
  const rows=Array.from({length:1000},(_,i)=>({...sample(),sku:'P'+i}));
  const team=Array.from({length:10},(_,i)=>({key:random(),name:'NV'+i}));
  const slots=rows.map((_,i)=>i%10);
  const shift=send('create',{request:random(),label:'Thử nhóm',rows,slots,team}).session;
  assert.equal(send('load',{id:shift.id,key}).ok,false);
  team.forEach((person,i)=>{
    const args={id:shift.id,key:shift.id+'.'+person.key};
    const who=send('identify',args);
    assert.equal(who.user,person.name);
    assert.equal(who.session.team,undefined);
    const part=send('load',args);
    assert.equal(part.rows.length,100);
    assert.equal(part.events.length,0);
    assert.equal(part.rows[0].sku,'P'+i);
    assert.equal(send('count',{...e,...args,after:0,code:'P'+((i+1)%10),request:random()}).ok,false);
    assert.ok(send('count',{...e,...args,after:0,code:'P'+i,request:random()}).ok);
  });
  const gathered=send('load',{id:shift.id});
  assert.equal(gathered.events.length,10);
  gathered.events.forEach((v,i)=>assert.equal(v.row,100*i));
  assert.equal(locked,false);
  cache.clear();
  const pilot=C.pilot(random);
  const common=send('create',pilot).session;
  assert.equal(common.shared,true);
  assert.ok(common.sheetUrl.includes('/spreadsheets/d/'));
  assert.equal(sheets.TongHop.rows.length,23);
  assert.equal(sheets.TongHop.rows[1][1],1000);
  assert.equal(sheets.TongHop.rows[22][1],'NV20');
  const scan=(who,code='TK0001',row=0)=>send('count',{...e,id:common.id,request:random(),after:0,
    key:common.id+'.'+pilot.team[who].key,shop:pilot.shop,row,code});
  const one=scan(0);
  assert.equal(one.event.user,'NV01');
  for(let i=1;i<20;i++){
    const dupe=scan(i);
    assert.equal(dupe.code,'duplicate');
    assert.equal(dupe.first.user,'NV01');
    assert.equal(dupe.first.time,one.event.time);
    assert.equal(dupe.events.length,1);
  }
  assert.equal(scan(19,'TK0002',1).event.user,'NV20');
  assert.equal(sheets.NhatKy.rows.length,3);
  assert.equal(sheets.NhatKy.rows[2][11],20);
  assert.match(sheets.NhatKy.rows[2][10],/COUNTIF/);
  assert.equal(sheets.NhatKy.rows[2][12],3);
  assert.ok(send('undo',{id:common.id,shop:pilot.shop,request:random(),target:one.event.id,note:'Kiểm lại',after:2}).ok);
  assert.equal(scan(1).event.user,'NV02');
  assert.equal(scan(2).first.user,'NV02');
  assert.equal(env.doGet().oneLink,true);
  assert.equal(env.doGet().periods,true);
  const multi=[sample(),{...sample(),store:'002',shop:'Điểm B'},sample('IMEI-1')];
  const spec={label:'Kiểm chung',request:random(),door:random(),shared:true,team:C.staff(random),
    rows:multi,...C.stockScope(multi),cloud:'fixture0123456789'};
  const shift2=send('create',spec).session;
  assert.equal(send('create',spec).session.id,shift2.id);
  const ticket=shift2.id+'.'+spec.door;
  assert.equal(sheets.TongHop.rows[24][1],'https://thienkim.id.vn/apps/kiem-ke/#join='+ticket+'&cloud='+spec.cloud+'&chung=1');
  const badge={key:ticket,id:shift2.id,...C.stockScope(multi)};
  const roster=send('roster',badge);
  assert.equal(roster.names.length,20);
  for(const name of ['door','team','sheetUrl'])assert.equal(roster.session[name],undefined);
  assert.equal(send('roster',{...badge,key:shift2.id+'.'+random()}).ok,false);
  assert.equal(send('load',{...badge,id:common.id}).ok,false);
  assert.equal(send('load',{...badge,key}).ok,false);
  assert.equal(send('load',{...badge,user:'NV21'}).ok,false);
  assert.equal(send('load',badge).rows.length,3);
  assert.equal(send('list',badge).ok,false);
  assert.equal(send('close',{...badge,request:random(),after:0}).ok,false);
  const first={...badge,request:random(),shelf:' k-01 ',row:0,code:'0203',actual:'Mới',qty:1,after:0};
  assert.equal(send('count',{...first,shelf:''}).ok,false);
  assert.equal(send('count',first).event.user,'NV01');
  assert.equal(send('count',{...first,shelf:'K02'}).ok,false);
  assert.equal(send('count',first).replay,true);
  const second={...first,user:'NV20',shelf:'K01',request:random()};
  assert.equal(send('count',second).first.user,'NV01');
  assert.equal(send('count',{...second,row:1,request:random()}).event.store,'002');
  assert.deepEqual(sheets.NhatKy.rows[1].slice(13),['001','Mới','K01','Chọn tên']);
  assert.deepEqual(sheets.NhatKy.rows[2].slice(13),['002','Mới','K01','Chọn tên']);
  const other={...second,shelf:'k 02',request:random()};
  assert.equal(send('count',other).code,'over');
  const acknowledged={...other,confirmTotal:C.scale,note:'Kệ sau'};
  assert.equal(send('count',acknowledged).event.shelf,'K02');
  assert.equal(send('count',acknowledged).replay,true);
  const total=()=>C.summarize(send('load',{...badge,key:admin}).events);
  assert.equal(total().totals.get(0),2*C.scale);
  assert.equal(total().last.size,2);
  assert.equal(send('count',{...first,request:random()}).first.user,'NV01');
  const renamed=sheets.TongHop.rows[3];
  renamed[1]='An';sheets.TongHop.rows[4][1]='';
  const roster2=send('roster',badge);
  assert.equal(roster2.staff[0].name,'An');
  assert.equal(roster2.staff[1].slot,2);
  assert.equal(roster2.names.length,19);
  assert.equal(send('sync',{...badge,slot:0,after:3}).identityChanged,true);
  assert.equal(send('count',{...first,slot:0,request:random(),shelf:'B'}).ok,false);
  assert.equal(send('load',{...badge,slot:0,user:'NV20'}).ok,false);
  assert.equal(total().byRow.get(0)[0].user,'NV01');
  assert.equal(send('undo',{...badge,key:admin,request:random(),after:3,target:first.request,note:'Nhầm vị trí'}).ok,true);
  assert.equal(total().totals.get(0),C.scale);
  assert.equal(total().byRow.get(0)[0].shelf,'K02');
  const corrected={...acknowledged,slot:0,user:'An',shelf:'K01',request:random()};
  assert.equal(send('count',corrected).event.user,'An');
  assert.equal(send('count',{...second,request:random()}).first.user,'An');
  const imei={...corrected,row:2,code:'IMEI-1',request:random(),shelf:'A'};
  assert.equal(send('count',imei).ok,true);
  assert.equal(send('count',{...imei,shelf:'B',request:random()}).code,'duplicate');
  assert.equal(send('close',{...badge,key:admin,request:random(),after:6}).ok,true);
  assert.equal(send('roster',badge).ok,false);
  assert.equal(send('load',badge).ok,false);
  assert.equal(send('sync',{...badge,after:2}).closed,true);
  assert.equal(send('count',{...second,row:2,code:'IMEI-1',request:random()}).ok,false);
  const next=random(), replacement=random(), proof=random(), dbG=env.googleDb_();
  const rotate=(key,replacement)=>send('rotateManager',{key,replacement}).ok;
  assert.equal(rotate(ticket,next),false);
  assert.equal(rotate(random(),next),false);
  assert.equal(rotate(admin,next),true);
  assert.equal(send('list',{key:admin}).ok,false);
  assert.ok(send('list',{key:next}).sessions.some(s=>s.id===shift2.id));
  dbG.put('managerRecovery',{proof:dbG.hash(proof),bound:dbG.get('admin'),until:0});
  assert.equal(rotate(proof,replacement),false);
  dbG.put('managerRecovery',{proof:dbG.hash(proof),bound:dbG.get('admin'),until:Date.now()+600000});
  assert.equal(rotate(proof,replacement),true);
  assert.equal(rotate(proof,random()),false);
  assert.equal(send('list',{key:next}).ok,false);
  assert.ok(send('list',{key:replacement}).sessions.some(s=>s.id===shift2.id));
  assert.equal(locked,false);
});

const service=require('./backend/service');
const importLog=require('./device');
function makeShift(){
  const rows=Array.from({length:1000},(_,i)=>({...sample(),sku:'SKU-'+i,department:'Ngành '+(i%10),group:'Kệ '+(i%20)}));
  const slots=Array(rows.length),team=Array.from({length:10},(_,i)=>({key:random(),name:'NV'+(i+1)}));
  C.divisions(rows,10).forEach(block=>block.ids.forEach(i=>{slots[i]=block.slot;}));
  const admin=random(),db=database(':memory:',admin);
  const args={key:admin,store:'001',shop:'Điểm A',user:'A'};
  const call=(action,p={})=>service(db,{...args,action,...p});
  const request={request:random(),label:'Ca 1',rows,team,slots};
  const {session}=call('create',request);
  args.id=session.id;
  const access=i=>session.id+'.'+team[i].key;
  return {call,access,session,request,db};
}
test('1.000 SKU · 10 QR riêng, chỉ xem và ghi đúng phần đã chia',t=>{
  const {call,access,session,request,db}=makeShift();t.after(()=>db.close());
  assert.equal(session.team.length,10);
  assert.equal(call('list').teamVersion,1);
  assert.throws(()=>call('load',{key:db.join}),/QR riêng/);
  assert.throws(()=>call('identify',{key:db.join}),/QR riêng/);
  assert.throws(()=>call('load',{key:access(1),id:'ff'}));
  assert.throws(()=>call('load',{key:session.id+'.'+random()}));
  assert.throws(()=>call('create',{...request,request:random(),team:request.team.map(p=>({...p,name:'Trùng'}))}));
  const unique=new Set();
  const data=Array.from({length:10},(_,i)=>{
    const key=access(i);
    const who=call('identify',{key,id:undefined,user:'Tên khác'});
    assert.equal(who.user,session.team[i].name);
    assert.equal(who.session.team,undefined);
    const {rows}=call('load',{key});
    assert.equal(rows.length,100);assert.equal(new Set(rows.map(r=>r.department)).size,1);
    rows.forEach(r=>unique.add(r.sku));return rows;
  });
  assert.equal(unique.size,1000);
  const input={key:access(0),row:0,code:data[1][0].sku,qty:1,actual:'Mới',request:random(),after:0};
  assert.throws(()=>call('count',input));
  assert.throws(()=>call('count',{...input,row:100}));
  assert.throws(()=>call('close',input));assert.throws(()=>call('list',input));
  const log=[];
  for(let row=0;row<100;row++)for(let i=0;i<10;i++){
    const attempt={...input,key:access(i),row,code:data[i][row].sku,request:random(),after:row};
    const res=call('count',attempt);
    assert.equal(res.event.user,session.team[i].name);
    assert.equal(res.events.length,1);
    assert.equal(res.event.row,row);
    if(!row)assert.equal(call('count',attempt).replay,true);
    log.push(res.event);
  }
  const all=call('load');
  assert.equal(all.events.length,1000);
  assert.equal(C.summarize(all.events).last.size,1000);
  all.events.forEach(e=>assert.equal(all.rows[e.row].sku,e.code));
  const undo=call('undo',{target:log[4].id,note:'Lỗi',request:random(),after:1000});
  assert.equal(undo.ok,true);
  assert.equal(call('sync',{key:access(4),after:100}).events.length,1);
  assert.equal(call('sync',{key:access(0),after:100}).events.length,0);
  call('close',{after:1001,request:random()});
  assert.equal(call('sync',{key:access(1),after:100}).events[0].kind,'close');
  assert.throws(()=>call('count',{...input,code:data[0][0].sku,request:random()}),/chốt/);
});
test('Gộp 10 phiếu không máy chủ, chống nhầm đợt, trùng file, sai người và khác lịch sử',t=>{
  const {call,session,db}=makeShift();t.after(()=>db.close());
  const {rows}=call('load');
  const log=[];
  for(const p of session.team){
    const file={type:'TK-count-v1',session:session.id,ticket:p.key,
      events:rows.slice(p.offset,p.offset+p.size).map((r,row)=>({id:random(),kind:'count',row,code:r.sku,qty:1,actual:r.status,time:new Date().toISOString()}))};
    assert.throws(()=>importLog(session,rows,log,{...file,session:'other'}));
    assert.throws(()=>importLog(session,rows,log,{...file,ticket:random()}));
    assert.throws(()=>importLog(session,rows,log,{...file,events:[file.events[0],{...file.events[1],row:p.size}]}));
    assert.throws(()=>importLog(session,rows,log,{...file,events:[{...file.events[0],kind:'close'}]}));
    const first=importLog(session,rows,log,{...file,events:file.events.slice(0,5)});
    assert.equal(first.length,5);log.push(...first);
    const extra=importLog(session,rows,log,file);assert.equal(extra.length,95);log.push(...extra);
    assert.equal(importLog(session,rows,log,file).length,0);
    assert.throws(()=>importLog(session,rows,log,{...file,events:[{...file.events[0],id:random()}]}),/lịch sử/);
  }
  assert.equal(log.length,1000);
  assert.equal(C.summarize(log).last.size,1000);
  log.forEach(e=>assert.equal(e.code,rows[e.row].sku));
});
test('Một ngành vẫn chia được 10 phần, không tách IMEI và trạng thái cùng SKU',()=>{
  const input=Array.from({length:10},(_,i)=>({...sample(),sku:''+i}));
  input.push({...input[0],status:'Cũ'},sample('AA'),sample('BB'));
  const rows=C.validate(input),parts=C.divisions(rows,10);
  const slot=i=>parts.find(part=>part.ids.includes(i)).slot;
  assert.equal(slot(0),slot(10));assert.equal(slot(11),slot(12));
  assert.equal(new Set(parts.map(p=>p.slot)).size,10);
  assert.throws(()=>C.divisions(rows,11));
});

test('Chia đều 1.000 SKU dù ngành lệch, giữ chung IMEI và trạng thái',()=>{
  const rows=Array.from({length:1000},(_,i)=>({...sample(),sku:''+i,department:i<915?'A':'B'}));
  rows[2].serial='a';
  rows.push({...rows[0],status:'Cũ'},{...rows[2],serial:'b'});
  C.validate(rows);
  const loads=Array(10).fill(0),slots=[];
  for(const part of C.divisions(rows,10,true)){
    loads[part.slot]+=part.skus;
    for(const i of part.ids){assert.equal(slots[i],undefined);slots[i]=part.slot;}
  }
  assert.deepEqual(loads,Array(10).fill(100));
  assert.equal(slots.filter(i=>i!==undefined).length,rows.length);
  assert.equal(slots[0],slots[1000]);assert.equal(slots[2],slots[1001]);
});

test('10 điện thoại gửi đồng thời bằng 10 mã riêng qua HTTP nội bộ',async t=>{
  const {call,access,session,db}=makeShift(),http=server(db);
  await new Promise(r=>http.listen(0,'127.0.0.1',r));
  t.after(()=>{http.close();db.close();});
  const url='http://127.0.0.1:'+http.address().port+base+'api';
  const requests=session.team.map((person,i)=>({
    id:session.id,store:session.store,shop:session.shop,key:access(i),
    action:'count',after:0,request:random(),row:0,qty:1,actual:'Mới',code:call('load',{key:access(i)}).rows[0].sku
  }));
  const send=async data=>(await fetch(url,{method:'POST',body:JSON.stringify(data)})).json();
  const replies=await Promise.all(requests.concat(requests).map(send));
  assert.equal(replies.filter(r=>r.ok).length,20);
  assert.equal(replies.filter(r=>r.replay).length,10);
  assert.equal(call('load').events.length,10);
  replies.forEach((r,i)=>{assert.equal(r.event.user,session.team[i%10].name);assert.equal(r.events.length,1);});
});

test('20 QR kiểm chung, cùng gửi một mã, gửi lại sau mất mạng, hủy và chốt',async t=>{
  const admin=random(),db=database(':memory:',admin),http=server(db);
  await new Promise(r=>http.listen(0,'127.0.0.1',r));
  t.after(()=>{http.close();db.close();});
  const url='http://127.0.0.1:'+http.address().port+base+'api';
  const spec=C.pilot(random);
  spec.rows[0].expected=10;
  spec.rows.push({...spec.rows[0],status:'Cũ'});
  spec.rows[5].serial='X-A';
  const {session}=service(db,{...spec,key:admin});
  const {id,store,shop}=session;
  assert.throws(()=>service(db,{...spec,request:random(),key:admin,team:spec.team.concat(spec.team[0])}));
  const post=async(action,key,more={})=>(await fetch(url,{method:'POST',body:JSON.stringify({
    action,id,key,store,shop,user:'Ghi đè tên',after:0,request:random(),...more
  })})).json();
  const keys=spec.team.map(p=>id+'.'+p.key);
  const who=await post('identify',keys[19]);
  assert.ok(who.session.shared);assert.equal(who.user,'NV20');assert.equal(who.session.team,undefined);
  assert.equal(who.session.sheetUrl,undefined);
  assert.equal((await post('load',keys[0])).rows.length,1001);
  assert.equal((await post('load',keys[19])).rows.length,1001);
  for(const act of ['close','list','undo','empty','create'])assert.equal((await post(act,keys[0])).ok,false);
  for(const bad of [db.join,id+'.'+random()])assert.equal((await post('load',bad)).ok,false);
  const scan={row:0,qty:3,code:'TK0001',actual:'Mới'};
  const race=await Promise.all(keys.map(k=>post('count',k,scan)));
  const winner=race.findIndex(r=>r.ok),first=race[winner].event;
  assert.equal(race.filter(r=>r.ok).length,1);
  assert.equal(race.filter(r=>r.code==='duplicate' && r.first.id===first.id && r.first.user===first.user).length,19);
  assert.equal((await post('count',keys[winner],{...scan,request:first.id})).replay,true);
  const again=await post('count',keys[winner],scan);
  assert.equal(again.code,'duplicate');
  assert.ok((await post('count',keys[0],{...scan,row:1000,actual:'Cũ'})).ok);
  const imei={...scan,row:5,code:'X-A',qty:1};
  assert.ok((await post('count',keys[6],imei)).ok);
  assert.equal((await post('count',keys[2],imei)).first.user,'NV07');
  assert.ok((await post('undo',admin,{target:first.id,note:'Kiểm lại'})).ok);
  assert.ok((await post('count',keys[10],scan)).ok);
  const log=(await post('sync',admin)).events;
  assert.equal(log.length,5);assert.equal(C.summarize(log).last.size,3);
  assert.equal(C.summarize(log).totals.get(0),3*C.scale);
  assert.ok((await post('close',admin,{after:5})).ok);
  assert.equal((await post('count',keys[15],scan)).ok,false);
});
