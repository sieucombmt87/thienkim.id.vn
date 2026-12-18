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
      const allRows=p.action==='load' || p.action==='exception';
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
          list:()=>meta.result,
          put:(_,value)=>sessions.add(value,id),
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
          result=stockService(db,{...p,key:counting?'counter':'owner',user:'Trên máy này'});
        } catch(error) {
          if(error.publicMessage)result={ok:false,error:error.publicMessage};
          else tx.abort();
        }
      };
    };
  });
}
