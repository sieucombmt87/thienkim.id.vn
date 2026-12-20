'use strict';
// Private to this browser profile. Never send local operations to the shared API.
function deviceInventory(p) {
  return new Promise((resolve,reject)=>{
    const fail=()=>reject(Error('Không lưu hoặc đọc được dữ liệu trên máy này. Kiểm tra dung lượng và quyền lưu của trình duyệt.'));
    const opening=indexedDB.open('thienkim-kiem-ke',1);
    opening.onupgradeneeded=()=>{
      for(const name of ['sessions','stock','events'])opening.result.createObjectStore(name);
    };
    opening.onerror=fail;
    opening.onsuccess=()=>{
      const connection=opening.result;
      const read=['list','load','sync'].includes(p.action);
      const tx=connection.transaction(['sessions','stock','events'],read?'readonly':'readwrite');
      connection.close();
      const sessions=tx.objectStore('sessions'), stock=tx.objectStore('stock'), events=tx.objectStore('events');
      let result;
      tx.onabort=fail;
      tx.oncomplete=()=>resolve(result);

      // Identity here only selects counting or management rules for a single operator.
      const counting=['count','exception'].includes(p.action);
      const creating=p.action==='create', listing=p.action==='list';
      const id=creating?p.request.slice(0,10):p.id;
      const range=(start=0)=>IDBKeyRange.bound([id,start],[id,Number.MAX_SAFE_INTEGER]);
      const meta=listing?sessions.getAll():sessions.get(id);
      const allRows=['load','exception','importResults'].includes(p.action);
      const rowRequest=allRows?stock.getAll(range()):
        (p.action==='count' || p.action==='empty')?stock.get([id,p.row]):null;
      const start=p.action==='sync'?p.after:0;
      const logRequest=creating || listing?null:events.getAll(range(start));
      // IndexedDB runs these requests in order. Validate and append within the same transaction.
      (logRequest || meta).onsuccess=()=>{
        const log=logRequest?.result || [];
        const db={
          join:'counter',
          hash:value=>value.startsWith('import:')?value.slice(7):value,
          get:key=>key==='admin'?'owner':meta.result,
          list:()=>meta.result.filter(item=>!item.job),
          put:(_,value)=>sessions.add(p.job?{...value,job:p.job}:value,id),
          lock:fn=>fn(),
          create:(_,rows)=>{
            rows.forEach((row,i)=>stock.add(row,[id,i]));
            return id;
          },
          open:()=>({
            rows:()=>rowRequest.result,
            row:()=>rowRequest.result,
            events:after=>log.slice(after-start),
            append:(event,index)=>events.add(event,[id,index])
          })
        };
        try {
          if(p.action==='importResults'){
            const added=mergeTeamResults(meta.result,rowRequest.result,log,p.file);
            added.forEach((event,i)=>events.add(event,[id,log.length+i]));
            result={ok:true,added:added.length,events:log.slice(p.after).concat(added),after:p.after};
          }else{
            const user=meta.result?.job?.name || 'Trên máy này';
            result=stockService(db,{...p,key:counting?'counter':'owner',user});
          }
        } catch(error) {
          if(error.publicMessage)result={ok:false,error:error.publicMessage};
          else tx.abort();
        }
      };
    };
  });
}

// Revalidate a phone's incremental log against the manager's original stock.
// Do not touch IndexedDB until the entire file has passed validation.
function mergeTeamResults(meta,rows,log,file) {
  const {check,summarize}=typeof module!=='undefined'?require('./core'):TKStock;
  const service=typeof module!=='undefined'?require('./backend/service'):stockService;
  const slot=meta?.team?.findIndex(person=>person.key===file?.ticket) ?? -1;
  check(!meta?.shared && file?.type==='TK-count-v1' && meta?.id===file.session && slot>=0,'Sai đợt hoặc sai phiếu kiểm kê.');
  check(!summarize(log).closed,'Đợt đã chốt.');
  const entries=file.events, person=meta.team[slot];
  check(Array.isArray(entries) && entries.length>0 && entries.length<=30000,'Phiếu chưa có lượt đếm hoặc vượt 30.000 lượt.');
  const prior=log.filter(e=>e.slot===slot && ['count','exception'].includes(e.kind));
  const seen=new Set(log.map(e=>e.id)), added=[];
  const trial=log.slice();
  const db={
    get:k=>k==='admin'?'owner':meta,hash:s=>s,lock:fn=>fn(),
    open:()=>({row:i=>rows[i],rows:()=>rows,events:()=>trial,
      append:e=>{trial.push(e);added.push(e);}})
  };
  for(const [i,e] of entries.entries()){
    check(e && ['count','exception'].includes(e.kind) && typeof e.id==='string','Phiếu chứa thao tác không hợp lệ.');
    if(i<prior.length){
      const old=prior[i];
      check(e.id===old.id && e.kind===old.kind && e.code===old.code &&
        (e.kind!=='count'||(e.row+person.offset===old.row && e.qty===old.qty && e.actual===old.actual)) &&
        (e.note||'')===(old.note||''),'Phiếu khác lịch sử đã nhận. Hãy dùng đúng điện thoại ban đầu.');
      continue;
    }
    check(!seen.has(e.id) && Number.isFinite(Date.parse(e.time)) && typeof e.time==='string' &&
      new Date(e.time).toISOString()===e.time,'Trùng lượt hoặc thời gian không hợp lệ.');
    seen.add(e.id);
    const row=e.row;
    check(e.kind!=='count' || (Number.isInteger(row) && row>=0 && row<person.size),'Dòng nằm ngoài phần việc được giao.');
    const answer=service(db,{action:e.kind,key:meta.id+'.'+person.key,store:meta.store,shop:meta.shop,
      id:meta.id,request:e.id,after:0,row,actual:e.actual,code:e.code,qty:e.qty,note:e.note,
      confirmTotal:e.note?(summarize(trial).totals.get(row+person.offset)||0):null});
    check(answer.ok && !answer.replay,answer.error||'Không thể nhận lượt đếm.');
    added[added.length-1].time=e.time;
  }
  return added;
}
if(typeof module!=='undefined')module.exports=mergeTeamResults;
