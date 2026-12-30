// Called only after the page has verified the session and the Giải trí permission.
(() => {
 'use strict';
 const key=(owner,kind)=>'tk.resume.v1.'+kind+':'+owner;
 const sameUser=owner=>!!owner&&window.getSavedUser?.()?.username===owner;
 function load(k){
  try{return JSON.parse(localStorage.getItem(k))}catch{return null}
 }
 function list(owner){
  if(!sameUser(owner))return [];
  // The old single shortcut was already account-specific. Never import shared history.
  const old=load('tk.continue.'+owner);
  const items=[];
  for(const kind of ['read','play']){
   const read=kind==='read';
   const row=load(key(owner,kind))??(old?.read===read?old:null);
   if(!row||row.done||row.read!==read||typeof row.id!=='string'||!/^[\w-]+$/.test(row.id)||
      !Number.isSafeInteger(row.pos)||row.pos<0||typeof row.title!=='string')continue;
   items.push({...row,kind})
  }
  return items.sort((a,b)=>(b.at||0)-(a.at||0));
 }
 function pick(owner,kind){
  if(!['1','read','play'].includes(kind))return null;
  return list(owner).find(row=>kind==='1'||row.kind===kind)||null
 }
 function save(owner,row,progressOnly){
  if(!sameUser(owner))return;
  const k=key(owner,row.read?'read':'play');
  // A background player must not replace a newer selection made in another tab.
  if(progressOnly&&load(k)?.id!==row.id)return;
  try{localStorage.setItem(k,JSON.stringify({...row,at:Date.now()}))}catch{}
 }
 window.tkResume={list,pick,save};
})();
