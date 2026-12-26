// The catalog stays in memory. File bytes and Google Drive permissions stay with Drive.
function observeLibrary(update) {
  const account = getSavedUser()?.username;
  let rev = '', busy = false, last = 0, alive = true;
  function reset(status) {
    rev = '';
    update({status,groups:[]});
  }
  function session() {
    try {
      const info = JSON.parse(sessionStorage.getItem('tk_media_session'));
      if (info && account && info.owner===account && account===getSavedUser()?.username &&
          info.until>Date.now() && /^[a-f0-9]{64}$/.test(info.token)) return info;
    } catch {}
    return null;
  }
  async function refresh(manual=false) {
    if (!alive || busy || document.hidden) return;
    if (!TK_MEDIA_API) return reset('setup');
    const auth=session();
    if (!auth) return reset('session');
    if (!manual && Date.now()-last<15000) return;
    last=Date.now();
    busy=true;
    if (!rev || manual) update({status:'loading'});
    try {
      const result=await tkMediaRequest({action:'library',token:auth.token,rev});
      if(!alive)return;
      if(!session() || result.code==='session'||result.code==='denied') {
        sessionStorage.removeItem('tk_media_session');
        return reset('session');
      }
      if (!result.ok) return update({status:result.code==='waiting'?'waiting':'offline'});
      if (result.rev===rev && rev) return update({status:'ready',checked:result.checked});
      if (typeof result.rev!=='string' || !result.rev || !Array.isArray(result.groups) ||
          !result.groups.every(g=>typeof g?.name==='string'&&Array.isArray(g.items)&&g.items.every(row=>
            Array.isArray(row)&&typeof row[0]==='string'&&/^[\w-]{8,150}$/.test(row[0])&&
            typeof row[1]==='string'&&typeof row[2]==='string'&&['music','audio','book','film'].includes(row[3]))) ||
          result.groups.reduce((n,g)=>n+g.items.length,0)!==result.count) throw Error('Thiếu thông tin tệp');
      update({status:'ready',checked:result.checked,groups:result.groups});
      rev=result.rev;
    } catch {
      if(alive) update({status:'offline'});
    } finally { busy=false; }
  }
  const check=()=>refresh();
  document.addEventListener('visibilitychange',check);
  window.addEventListener('online',check);
  window.addEventListener('focus',check);
  const timer=setInterval(check,90000);
  window.addEventListener('pagehide',()=>{
    alive=false;
    clearInterval(timer);
    document.removeEventListener('visibilitychange',check);
    window.removeEventListener('online',check);
    window.removeEventListener('focus',check);
  },{once:true});
  refresh();
  return ()=>refresh(true);
}
