(()=>{
 function sameDay(row,now){
  const date=new Date(row.when);
  return date.getFullYear()<now.getFullYear()&&date.getMonth()===now.getMonth()&&date.getDate()===now.getDate()
 }
 window.tkOnThisDay=sameDay;
 // Read only matching dates for the verified viewer. No thumbnail or Drive fetch on the home page.
 window.tkAnniversaries=async (scope,now)=>{
  if(!scope.startsWith('user:')||!window.indexedDB)return [];
  if(indexedDB.databases&&!(await indexedDB.databases()).some(d=>d.name==='tk-memories'))return [];
  return new Promise((resolve,reject)=>{
   const open=indexedDB.open('tk-memories',1);
   open.onupgradeneeded=()=>open.transaction.abort();
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
    const db=open.result;
    const tx=db.transaction('pictures'),found=[];
    const cur=tx.objectStore('pictures').index('owner').openCursor(IDBKeyRange.only(scope));
    cur.onsuccess=()=>{
     const c=cur.result;
     if(!c)return;
     if(sameDay(c.value,now))found.push(c.value.when);
     c.continue()
    };
    tx.oncomplete=()=>{db.close();resolve(found)};
    tx.onabort=()=>{db.close();reject(tx.error)}
   }
  })
 }
})();
