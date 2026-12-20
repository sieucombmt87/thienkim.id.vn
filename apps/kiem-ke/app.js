'use strict';
(()=>{
const $=id=>document.getElementById(id);
const C=TKStock;
const number=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:4});
const when=t=>new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour12:false});
const labels={unseen:'Chưa đếm',short:'Thiếu',over:'Dư',review:'Cần rà soát',ok:'Khớp'};
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const clean=s=>C.norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/Đ/g,'D');
const el=(tag,value,cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;};
const bar=(a,b)=>{const div=el('div','','bar');div.append(a,b);return div;};
function button(title,fn,cls='light small') {
  const b=el('button',title,cls);b.type='button';b.onclick=fn;return b;
}
const show=(id,visible=true)=>$(id).hidden=!visible;
function message(s='') { $('notice').textContent=s; show('notice',!!s); }
function feedback(s,tone='') {
  show('exception',false);
  $('feedback').className='note '+tone; $('feedback').textContent=s;show('feedback',!!s);
  const success=s.startsWith('Đã ghi');
  if(success || tone==='bad') {
    navigator.vibrate?.(success?[90,40,90]:[130,70,130]);
    $('camera').classList.remove('accepted','rejected');
    void $('camera').offsetWidth;
    $('camera').classList.add(success?'accepted':'rejected');
  }
}
function options(id,items,caption) {
  const select=$(id);
  select.replaceChildren(...(caption?[new Option(caption,'')]:[]),
    ...Array.from(new Set(items)).sort((a,b)=>a.localeCompare(b,'vi',{numeric:true})).map(v=>new Option(v,v)));
}
const validUrl=url=>/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url);
const endpoint=window.STOCK_API || window.STOCK_DEFAULT || '';
const local=endpoint==='./api';
let deviceMode=false,job=null,teamVersion=0,sharedAvailable=false;
const trial=!local && !location.hash && new URLSearchParams(location.search).get('mau')==='chung';
let simulation;
const commonPlan=()=>sharedAvailable && $('common').checked;
const canScan=()=>!manager || (deviceMode && !session?.team);
let manager=false,key='',session,user='',fileRows=[],rows=[],events=[],state=C.summarize([]),tables,
  panel='',busy=false,syncing=false,revision=0,active=false,selection=[],pending=null,page=0,limit=40,seed=token();
const stopCamera=inventoryCamera(found,feedback,()=>!active || panel!=='scan' || busy || !!pending ||
  state.closed || $('codePicker').open || $('confirmDialog').open || document.activeElement===$('code'), raw=>{
    const i=C.lookup(tables,raw).ids[0];
    if((session?.shared || rows[i]?.serial) && state.last.get(i)?.kind==='count')duplicate(state.last.get(i));
  },{rows:()=>rows,match:raw=>!!tables && C.lookup(tables,raw).ids.length>0,choose:chooseCode});
const pendingKey=()=> (trial?'stock:trial:':deviceMode?'stock:device:pending:':'stock:pending:')+session.id+':'+user;
const sessionLabel=s=>s.scope ? s.label+' · '+s.scope : s.label;
function setPage(id) {
  ['welcome','desk','work'].forEach(p=>show(p,p===id));
  show('logout',id!=='welcome'); active=id==='work'; revision++;
  stopCamera(); message(); window.scrollTo(0,0);
}
function setRole(admin) {
  if(busy || (admin && (lobby || individual || workerCloud)))return;
  manager=admin;
  $('worker').setAttribute('aria-pressed',String(!admin));
  $('manager').setAttribute('aria-pressed',String(admin));
  show('storeField',!admin);show('userField',!admin);show('adminField',admin);
  $('store').required=$('username').required=!admin;
  $('key').required=admin;
  show('manageHelp',admin && !local && endpoint===window.STOCK_DEFAULT && !join);
  $('key').value=''; $('enter').textContent=admin?'Mở trang quản lý →':'Kiểm tra siêu thị →';
  show('verify',false);show('login');message();
}
$('worker').onclick=()=>setRole(false); $('manager').onclick=()=>setRole(true);
$('logout').onclick=()=>{
  if(busy)return;
  if(trial)return location.replace(location.pathname);
  if(lobby && !pending)return location.reload();
  if(route){sessionStorage.removeItem('tkInvite:'+route);location.replace(location.pathname);}
  else location.reload();
};
show('stopServer',local && location.hostname==='127.0.0.1');
$('stopServer').onclick=()=>{
  if(!confirm('Dừng máy chủ cho mọi thiết bị? Hãy kiểm tra không còn máy đang gửi. Dữ liệu đã ghi vẫn được giữ.'))return;
  run(null,async()=>{
    await request('stop');
    document.querySelector('main').replaceChildren(el('p','Đã dừng máy chủ. Mở Chay-kiem-ke.cmd để chạy lại.','note'));
    show('logout',false);
  });
};
$('edit').onclick=()=>{if(busy)return;show('login');show('verify',false);};
$('service').textContent=local?'Máy chủ nội bộ':validUrl(endpoint)?'Google Sheets':'Excel trên máy hoặc kiểm kê chung';
show('deviceEntry',!local && !new URLSearchParams(location.hash.slice(1)).has('join'));
$('deviceStart').onclick=()=>run($('deviceStart'),async()=>{
  deviceMode=true;
  manager=true;
  show('deviceNote');
  show('showQR',false);
  try {
    await desk();
  } catch(error) {
    deviceMode=false;
    manager=$('manager').getAttribute('aria-pressed')==='true';
    show('deviceNote',false);
    throw error;
  }
});
const host=window.STOCK_HOST;
const invite=new URLSearchParams(location.hash.slice(1));
const qrCode=invite.get('join');
const joinSlot='tkStockJoin:'+endpoint;
let route=new URLSearchParams(location.search).get('phieu');
if(qrCode && /^(?:[a-f0-9]{10}\.)?[a-f0-9]{32}$/.test(qrCode)){
  route=token().slice(0,12);
  sessionStorage.setItem('tkInvite:'+route,invite.toString());
  if(!qrCode.includes('.') && !invite.has('cloud'))sessionStorage.setItem(joinSlot,qrCode);
  history.replaceState(null,'',location.pathname+'?phieu='+route);
}
const accessParams=new URLSearchParams(sessionStorage.getItem('tkInvite:'+route)||'');
const join=accessParams.get('join') || host?.join ||
  (!local && new URLSearchParams(location.search).get('chung')==='1' ? '' : sessionStorage.getItem(joinSlot)) || '';
const individual=join.includes('.');
const lobby=individual && accessParams.get('chung')==='1';
let badgeSlot=null;
let fastAvailable=false,quickRequested=new URLSearchParams(location.search).get('chung')==='1';
const workerCloud=!local && accessParams.has('cloud') ?
  'https://script.google.com/macros/s/'+accessParams.get('cloud')+'/exec':'';
if(!local && !validUrl(endpoint) && !workerCloud && !window.STOCK_API){
  show('roleSwitch',false);
  show('login',false);
  if(join)message('Liên kết thiếu kết nối Google Sheets. Hãy xin lại QR hiện tại từ quản lý.');
}
if(individual || workerCloud){
  // Invitations can direct only worker actions, never management requests.
  show('roleSwitch',false);
  show('deviceEntry',false);
  $('service').textContent=local?'Kiểm kê qua Wi-Fi':'Kiểm kê trực tuyến';
  if(individual){
    show('ticketNote');show('userField',false);
    $('username').required=false;
    $('store').value=accessParams.get('store')||'';
    $('enter').textContent='Kiểm tra phiếu →';
  }
}
$('username').value=localStorage.getItem('tkStockUser')||'';
show('oneStart',!join && !local && validUrl(endpoint));
show('oneLead',!join && !local && validUrl(endpoint));
function showFastLogin(){
  quickRequested=true;setRole(true);
  $('entryTitle').textContent='Quản lý kỳ kiểm';
  $('enter').textContent='Mở quản lý kiểm chung →';
  $('service').textContent='Google Sheets · Một kho chung';
  show('deviceEntry',false);show('roleSwitch',false);
  $('key').focus();
}
$('oneStart').onclick=showFastLogin;
const publicEntry=!local && !join && !trial && validUrl(endpoint);
show('enterLink',publicEntry);
if(publicEntry){
  show('login',false);
  if(endpoint===window.STOCK_DEFAULT)show('roleSwitch',false);
  if(route)message('Đây là địa chỉ tạm của một phiên khác. Hãy quét lại QR hoặc dán link chung của kỳ kiểm.');
  $('worker').onclick=()=>{setRole(false);show('login',false);$('inviteLink').focus();};
}
$('enterLink').onsubmit=e=>{
  e.preventDefault();
  try{
    const u=new URL($('inviteLink').value.trim());
    const access=new URLSearchParams(u.hash.slice(1));
    C.check(u.origin===location.origin && u.pathname===location.pathname && /^[a-f0-9]{10}\.[a-f0-9]{32}$/.test(access.get('join')||''),
      'Dùng link từ nút Sao chép link chung hoặc ô TongHop B25. Địa chỉ ?phieu= chỉ dùng trong phiên đã mở.');
    C.check(!access.has('cloud') || access.get('cloud')===endpoint.split('/')[5],'Link khác máy chủ. Hãy xác nhận với quản lý.');
    const target=new URL(location.pathname,location.origin);
    target.searchParams.set('vao',token().slice(0,8));target.hash=access.toString();
    location.replace(target.href);
  }catch(error){message(error.publicMessage||'Kiểm tra lại link do quản lý cấp.');}
};
if(!join && !local && validUrl(endpoint) && quickRequested)showFastLogin();
if(lobby){
  $('entryTitle').textContent='Vào kỳ kiểm';
  show('login',false);show('ticketNote',false);show('doorEntry');
  $('service').textContent='Kiểm kê chung';
  key=join;
}
if(local && !host){
  show('roleSwitch',false);
  $('service').textContent='Kiểm kê qua Wi-Fi';
  if(!join)message('Quét QR chung trên máy chủ để bắt đầu.');
}
let shareURL='';
function configureQR(address,code,certificate=false,person=null,commonLink=false){
  if(!address || !code || !window.ZXing)return;
  const params=new URLSearchParams({join:code});
  if(!local && !window.STOCK_API && validUrl(endpoint))params.set('cloud',endpoint.split('/')[5]);
  if(person)params.set('store',session.store);
  if(commonLink)params.set('chung','1');
  shareURL=certificate ? address : address+'#'+params.toString();
  $('copyLink').textContent='Sao chép liên kết';
  $('joinTitle').textContent=person?'Phiếu của '+person.name:'Quét để vào kiểm kê';
  $('joinHint').textContent=person?(session.shared?'Chỉ gửi cho đúng nhân viên. Người có QR có thể xem và ghi trên toàn bộ danh sách.':
    'Chỉ gửi riêng cho người được phân công. Người có QR này có thể xem và ghi số đếm của phiếu.'):
    'Nhập mã siêu thị và User trên từng máy, sau đó xác nhận đúng tên siêu thị.';
  show('qrMode',!person && !!host?.url && !!window.STOCK_CAMERA?.certificate);
  show('certHelp',certificate);show('joinHint',!certificate);
  $('qrTrust').setAttribute('aria-pressed',String(certificate));
  $('qrLive').setAttribute('aria-pressed',String(!certificate));
  $('downloadQR').download=certificate?'QR-chung-chi.png':'QR-kiem-ke.png';
  const matrix=new ZXing.QRCodeWriter().encode(shareURL,ZXing.BarcodeFormat.QR_CODE,600,600,new Map());
  const canvas=document.createElement('canvas');canvas.width=canvas.height=600;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,600,600);ctx.fillStyle='#000';
  for(let x=0;x<600;x++)for(let y=0;y<600;y++)if(matrix.get(x,y))ctx.fillRect(x,y,1,1);
  $('qr').replaceChildren(canvas);$('downloadQR').href=canvas.toDataURL();
  $('showQR').textContent=local?'QR Wi-Fi':'QR chung';
  $('qrHint').textContent=local?'Kết nối cùng Wi-Fi với máy chủ '+new URL(address).hostname+'. Dùng một QR cho cả nhóm.':'Chỉ chia sẻ QR này với nhóm kiểm kê.';
  if(certificate)$('qrHint').textContent='Quét để tải chứng chỉ nội bộ. Hạn dùng '+when(window.STOCK_CAMERA.expires)+'.';
  if(person){
    $('qrHint').textContent=(session.shared?'Kiểm chung · ':'')+session.store+' · '+sessionLabel(session)+' · '+person.size+' dòng';
    $('downloadQR').download='QR-'+(session.team.indexOf(person)+1)+'-'+fileName(person.name)+'-'+session.id+'.png';
  }
  if(commonLink){
    show('qrMode',false);
    $('joinTitle').textContent='QR chung · '+session.label;
    $('joinHint').textContent='Mở bằng Chrome hoặc Safari. Chọn đúng tên rồi bấm Quét hàng.';
    $('qrHint').textContent=session.store+' · '+number(session.size)+' dòng · Chỉ gửi trong nhóm kiểm kê';
    $('downloadQR').download='QR-chung-'+session.id+'.png';
  }
  show('showQR',!person && !commonLink);
}
$('showQR').onclick=()=>$('joinDialog').showModal();
$('hideQR').onclick=()=>{$('joinDialog').close();if(location.hash==='#qr')history.replaceState(null,'',location.pathname);};
$('copyLink').onclick=async()=>{
  try{await navigator.clipboard.writeText(shareURL);$('copyLink').textContent='Đã sao chép';}
  catch{prompt('Sao chép liên kết kiểm kê',shareURL);}
};
const live=window.STOCK_CAMERA;
if(local && live && !host && !window.isSecureContext){
  show('secureEntry');
  if(!live.certificate)$('secureEntry').querySelector('p').hidden=true;
  $('openSecure').href=live.url+'#join='+join;
  $('openSecure').onclick=e=>{
    if(pending || busy){e.preventDefault();message('Chờ xác nhận xong lượt vừa quét trước khi chuyển qua HTTPS.');}
  };
}
if(host?.url){
  if(live?.certificate){
    show('qrMode');
    $('certPrint').textContent=live.fingerprint;
    $('qrTrust').onclick=()=>configureQR(live.certificate,host.join,true);
    $('qrLive').onclick=()=>configureQR(host.url,host.join);
  }
  configureQR(host.url,host.join);
  const openQR=()=>{if(location.hash==='#qr' && !$('joinDialog').open)$('showQR').click();};
  window.addEventListener('hashchange',openQR);
  openQR();
}
async function request(action,body={}) {
  if(simulation){
    const res=stockService(simulation.db,{id:session?.id,store:session?.store,shop:session?.shop,...body,action,key,user});
    if(!res.ok)throw Object.assign(Error(res.error),{result:res});
    return res;
  }
  if(deviceMode) {
    const result=await deviceInventory({id:session?.id,store:session?.store,shop:session?.shop,...body,action});
    if(!result.ok)throw Object.assign(Error(result.error),{result});
    return result;
  }
  if(lobby && !manager && Number.isInteger(badgeSlot))body={...body,slot:badgeSlot};
  if(manager && (individual || workerCloud))throw Error('Mở trang quản lý riêng để thực hiện.');
  const target=!manager && workerCloud ? workerCloud : endpoint;
  if(!local && !validUrl(target)) throw Error('Chưa kết nối. Mở Hướng dẫn để cấu hình dịch vụ.');
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),action==='create'?120000:40000);
  let result;
  try {
    const response=await fetch(target,{method:'POST',signal:controller.signal,
      headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',cache:'no-store',
      body:JSON.stringify(action==='requestRecovery'?{action}:action==='resetManager'?{action,...body}:{id:session?.id,store:session?.store,shop:session?.shop,...body,action,key,user})});
    result=await response.json();
    if(typeof result?.ok!=='boolean') throw Error();
  } catch {throw Error('Chưa nhận phản hồi. Kiểm tra mạng và kết nối máy chủ.');}
  finally { clearTimeout(timeout); }
  if(!result.ok) throw Object.assign(Error(result.error),{result});
  return result;
}
async function run(btn,fn) {
  if(busy) return;
  busy=true; message();
  const label=btn?.textContent;
  if(btn) {btn.disabled=true;btn.textContent='Đang xử lý…';}
  try {await fn();}
  catch(e){message(e.message);}
  finally {
    busy=false;
    if(btn){btn.disabled=false;btn.textContent=label;}
    if(btn===$('makeCommon') && !ready)btn.disabled=true;
    if(btn===$('createButton') && !$('pick').value)btn.disabled=true;
  }
}
// Browser-side stretching keeps the legacy 32-hex API compatible with existing keys.
async function managerToken(input) {
  const value=input.trim().normalize('NFC');
  if(!value)throw Error('Hãy nhập khóa quản lý.');
  if(local || endpoint!==window.STOCK_DEFAULT || /^[a-f0-9]{32}$/.test(value))return value;
  if(!crypto.subtle)throw Error('Dùng trang HTTPS để nhập khóa tự đặt.');
  const encode=s=>new TextEncoder().encode(s);
  const secret=await crypto.subtle.importKey('raw',encode(value),'PBKDF2',false,['deriveBits']);
  const result=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,
    salt:encode('TK-Inventory/manager/v1/'+endpoint)},secret,128);
  return Array.from(new Uint8Array(result),n=>n.toString(16).padStart(2,'0')).join('');
}
let usingEmail=false;
function beginKeyChange(mail=false){
  if(!manager || lobby || join || endpoint!==window.STOCK_DEFAULT || busy)return;
  usingEmail=mail;
  $('keyForm').reset();$('keyStatus').textContent='';
  $('proofCaption').textContent=mail?'Mã nhận qua email':'Khóa hiện tại hoặc mã khôi phục';
  $('proof').autocomplete=mail?'one-time-code':'current-password';
  $('proof').inputMode=mail?'numeric':'text';
  $('proof').type=mail?'text':'password';
  $('replacement').type=$('repeatKey').type='password';
  $('showKey').textContent='Hiện khóa mới';
  show('emailHint',mail);show('sendCode',mail);
  $('sendCode').textContent='Gửi mã qua email';
  message();
  $('keyDialog').showModal();
  $('proof').focus();
}
function sendRecovery(){
  if(busy || !usingEmail || !$('keyDialog').open || !manager || join || endpoint!==window.STOCK_DEFAULT)return;
  run(null,async()=>{
    $('sendCode').disabled=true;
    $('keyStatus').textContent='Đang yêu cầu gửi mã đến email chủ kho…';
    try{
      const r=await request('requestRecovery');
      if(typeof r.sent!=='boolean')throw Error('Chưa bật gửi thư tự động cho kho này.');
      const delay=Math.ceil(r.seconds/60);
      $('keyStatus').textContent=r.sent?'Đã gửi mã 8 số tới email chủ kho. Mã hết hạn sau 10 phút.':
        r.exhausted?'Đã nhập sai 5 lần. Thử lại sau '+delay+' phút.':'Đã có mã còn hạn khoảng '+delay+' phút. Kiểm tra thư mới nhất, kể cả thư rác.';
      $('proof').focus();
    }catch(error){
      $('keyStatus').textContent=/liên kết kiểm kê|Liên kết đã thay đổi/.test(error.result?.error||'')?
        'Chủ kho cần cấp quyền gửi thư một lần cho Apps Script. Khóa đang dùng vẫn có hiệu lực.':error.message;
    }finally{$('sendCode').disabled=false;}
  });
}
$('forgotKey').onclick=()=>{if(!busy){beginKeyChange(true);sendRecovery();}};
$('sendCode').onclick=sendRecovery;
$('recover').onclick=$('changeKey').onclick=()=>beginKeyChange();
$('cancelKey').onclick=()=>{if(!busy)$('keyDialog').close();};
$('keyDialog').oncancel=e=>{if(busy)e.preventDefault();};
$('keyDialog').onclose=()=>{$('keyForm').reset();};
$('showKey').onclick=()=>{
  const reveal=$('replacement').type==='password';
  $('replacement').type=$('repeatKey').type=reveal?'text':'password';
  $('showKey').textContent=reveal?'Ẩn khóa mới':'Hiện khóa mới';
};
$('keyForm').onsubmit=e=>{
  e.preventDefault();
  if(!manager || join || endpoint!==window.STOCK_DEFAULT || busy)return;
  const value=$('replacement').value.normalize('NFC'),proof=$('proof').value.trim();
  if(value.trim()!==value || value.length<10 || /[\x00-\x1f]/.test(value)){
    $('keyStatus').textContent='Nhập ít nhất 10 ký tự, không có khoảng trắng ở hai đầu.';return;
  }
  if(value!==$('repeatKey').value.normalize('NFC')){
    $('keyStatus').textContent='Hai lần nhập khóa mới chưa khớp.';return;
  }
  if(usingEmail && !/^\d{8}$/.test(proof)){
    $('keyStatus').textContent='Hãy nhập đúng 8 số trong email.';return;
  }
  run($('replaceKey'),async()=>{
    const prev=key;
    $('keyStatus').textContent='Đang đổi khóa…';
    try{
      const replacement=await managerToken(value);
      key=usingEmail?'':await managerToken(proof);
      const result=await request(usingEmail?'resetManager':'rotateManager',usingEmail?{replacement,code:proof}:{replacement});
      if(!result.rotated)throw Error('Máy chủ chưa hỗ trợ đổi khóa.');
      key=replacement;
    }catch(error){
      key=prev;
      $('keyStatus').textContent=error.message;
      return;
    }
    $('key').value='';$('keyDialog').close();
    await desk();
    message('Đã đổi khóa quản lý. Dùng khóa mới trên các thiết bị của bạn.');
  });
};
function openDoor(){
  if(!lobby)return;
  run(null,async()=>{
    show('retryDoor',false);$('scanNow').disabled=true;show('doorName',false);badgeSlot=null;
    try{
      const res=await request('roster');
      C.check(res.session?.shared && res.names?.length,'Liên kết không hợp lệ.');
      session=res.session;
      $('doorInfo').textContent=session.label+' · '+session.store+'\n'+number(session.size)+' dòng · '+session.shop;
      const staff=res.staff || res.names.map((name,slot)=>({name,slot}));
      session.directory=staff;
      $('badge').replaceChildren(new Option('Chọn tên của bạn',''),...staff.map(p=>{
        const option=new Option(p.name,p.name);
        option.dataset.slot=p.slot;
        return option;
      }));
      // Shared phones must explicitly choose the person starting each session.
      localStorage.removeItem('tkBadge:'+session.id);
      show('doorName');$('scanNow').disabled=false;
    }catch(error){
      $('doorInfo').textContent='Chưa mở được ca.';show('retryDoor');throw error;
    }
  });
}
$('updateNames').onclick=$('retryDoor').onclick=openDoor;
$('doorEntry').onsubmit=e=>{
  e.preventDefault();
  if(!session || !$('badge').value)return;
  run($('scanNow'),async()=>{
    user=$('badge').value;
    badgeSlot=Number($('badge').selectedOptions[0].dataset.slot);
    await openSession('scan');
    if(scanAtEntry && active && !document.hidden && !pending && !state.closed)$('cameraToggle').click();
  });
};
$('login').onsubmit=e=>{
  e.preventDefault();
  run($('enter'),async()=>{
    key=manager?await managerToken($('key').value):join;
    if(manager){
      $('key').value='';
      try { await desk(); }
      catch(error){
        if(!local && endpoint===window.STOCK_DEFAULT && error.result?.error==='Liên kết đã thay đổi. Hãy quét lại QR trên máy chủ.')
          throw Error('Khóa quản lý không đúng. Chọn “Quên khóa” nếu cần nhận mã.');
        throw error;
      }
      return;
    }
    user=individual?'Phiếu riêng':$('username').value.trim();
    if(!user)throw Error('Vui lòng nhập User.');
    if(!key)throw Error('Hãy quét QR chung trên máy chủ để vào kiểm kê.');
    const res=await request('identify',{store:$('store').value.trim()});
    session=res.session;user=res.user;
    if(!individual)localStorage.setItem('tkStockUser',user);
    $('identity').textContent=(session.shared?'Kiểm chung · ':'')+session.store+' · '+session.shop+'\n'+sessionLabel(session)+'\n'+user;
    show('login',false); show('verify');
  });
};
const scanAtEntry=!!join && !host && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
if(scanAtEntry) {
  $('join').textContent='Đúng siêu thị, mở camera';
  show('joinManual');
}
$('join').onclick=()=>run($('join'),async()=>{
  await openSession('scan');
  if(scanAtEntry && active && !document.hidden && !pending && !state.closed) $('cameraToggle').click();
});
$('joinManual').onclick=()=>run($('joinManual'),()=>openSession('scan'));
$('back').onclick=()=>run(null,desk);
async function desk() {
  const {sessions,join:access,teamVersion:version,sharedLimit,oneLink}=await request('list');
  sharedAvailable=!deviceMode && sharedLimit===20 && (!local || !!host?.url);
  fastAvailable=!!oneLink && sharedAvailable;
  show('changeKey',!join && !deviceMode && !local && endpoint===window.STOCK_DEFAULT && fastAvailable);
  show('fastDesk',fastAvailable);show('commonMode',sharedAvailable);
  $('common').checked=sharedAvailable;
  $('split').checked=sharedAvailable;
  teamVersion=version||0;
  if(sharedAvailable)previewSelection();
  if(!deviceMode && local && host?.url)configureQR(host.url,host.join);
  if(!deviceMode && !local && validUrl(endpoint))configureQR(location.origin+location.pathname,access);
  $('planHint').textContent=teamVersion!==1?'Cập nhật Apps Script kiểm kê để dùng phiếu riêng.':
    deviceMode?'Giao và nhận file riêng. Có thể tắt máy tính trong lúc nhân viên kiểm.':
    sharedAvailable?'Kiểm chung cho 2–20 người. Mọi người cùng quét, mỗi mã được ghi một lần theo trạng thái.':
    local?'Khởi động lại bằng chế độ Wi-Fi để dùng nhiều điện thoại.':'Cập nhật Apps Script nếu muốn kiểm chung 20 QR.';
  $('split').disabled=teamVersion!==1 || !fileRows.length;
  setPage('desk');setDeskMode(fastAvailable && quickRequested);
  $('findPeriod').value='';$('sessions').replaceChildren();
  if(!sessions.length)$('sessions').append(el('p','Chưa có đợt nào. Chọn file Excel để bắt đầu.','hint'));
  for(const s of sessions) {
    const node=el('article','','item');
    node.append(el('b',s.store+' · '+sessionLabel(s)),el('span',s.shop),el('small',number(s.size)+' dòng · Tạo lúc '+when(s.time)+(s.closed?' · Đã chốt':'')),
      button('Mở đợt',()=>run(null,()=>{session=s;return openSession('report');})));
    $('sessions').append(node);
  }
}

$('findPeriod').oninput=()=>{
  const q=clean($('findPeriod').value);
  for(const node of $('sessions').children)node.hidden=!clean(node.textContent).includes(q);
};
function setDeskMode(fast){
  $('desk').classList.toggle('fast',fast);
  show('quickCreate',fast);show('create',!fast);show('liveSample',!fast && sharedAvailable);
  $('modeSwitch').textContent=fast?'Tùy chọn khác':'Nhập nhanh · Một link chung';
  if(fast)show('showQR',false);
}
$('modeSwitch').onclick=()=>{
  if(!busy){quickRequested=!$('desk').classList.contains('fast');setDeskMode(quickRequested);}
};
let original=[],ready=null;
const vietnamNow=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,16);
function periodLabel(){
  const name=$('periodName').value.trim()||'Kiểm chung';
  const [date,time]=$('periodTime').value.split('T');
  C.check(date && time,'Chọn thời điểm của kỳ kiểm.');
  return name+' · '+date.split('-').reverse().join('/')+' '+time.slice(0,5);
}
function prepareQuick(){
  ready=null;$('makeCommon').disabled=true;
  if(!original.length)return;
  const pick=$('stores').value,selected=original.filter(r=>!pick || r.store===pick);
  const identity=C.stockScope(selected);
  C.check(!identity.stores || identity.stores.length<=20,'Mỗi ca nhận tối đa 20 siêu thị.');
  const label='';
  ready={store:identity.store,shop:identity.shop,rows:selected,label,shared:true,team:C.staff(token),door:token(),request:token(),
    cloud:!local && validUrl(endpoint)?endpoint.split('/')[5]:''};
  const ids=new Set(selected.map(r=>C.norm(r.sku)));
  $('oneSummary').textContent=identity.store+' · '+number(selected.length)+' dòng · '+number(ids.size)+' SKU\n'+
    number(selected.filter(r=>r.serial).length)+' IMEI / sê-ri · '+C.stockByStatus(selected).length+' trạng thái\n'+
    number(selected.filter(r=>r.expected<0).length)+' dòng tồn âm · '+number(selected.filter(r=>!Number.isInteger(r.expected)).length)+' dòng số lẻ'+
    (identity.stores?'\nMã hàng trùng sẽ hiện lựa chọn siêu thị và trạng thái.':'');
  $('makeCommon').disabled=false;
}
$('stores').onchange=prepareQuick;
$('oneExcel').onchange=async()=>{
  const file=$('oneExcel').files[0];
  original=[];ready=null;$('makeCommon').disabled=true;
  show('chooseStores',false);show('oneSummary',!!file);message();
  if(!file)return;
  if(!$('periodTime').value)$('periodTime').value=vietnamNow();
  if(!$('periodName').value.trim())$('periodName').value=file.name.replace(/\.xlsx$/i,'').slice(0,46);
  $('oneSummary').textContent='Đang đọc Excel trên máy…';
  try{
    C.check(/\.xlsx$/i.test(file.name) && file.size<=12000000,'Chọn tệp .xlsx tối đa 12 MB.');
    const bytes=await file.arrayBuffer();
    if(file!==$('oneExcel').files[0])return;
    original=C.readSheet(window.XLSX,new Uint8Array(bytes));
    const places=new Map(original.map(r=>[r.store,r.shop]));
    $('stores').replaceChildren(new Option('Tất cả siêu thị trong file',''),
      ...[...places].map(([code,name])=>new Option(code+' · '+name,code)));
    show('chooseStores',places.size>1);prepareQuick();
  }catch(e){$('oneSummary').textContent=e.publicMessage||'Không đọc được file Excel, kiểm tra lại 9 tiêu đề gốc.';}
};
$('quickCreate').onsubmit=e=>{
  e.preventDefault();
  if(!fastAvailable || !manager || !ready)return;
  run($('makeCommon'),async()=>{
    const payload={...ready,label:periodLabel()};
    $('periodName').disabled=$('periodTime').disabled=true;
    $('oneExcel').disabled=$('stores').disabled=true;
    try{
      session=(await request('create',payload)).session;
      C.check(session.door,'Máy chủ chưa hỗ trợ liên kết chung. Hãy kiểm tra lại phiên bản.');
      await openSession('report');
      $('quickCreate').reset();ready=null;original=[];show('oneSummary',false);show('chooseStores',false);
    }finally{
      $('periodName').disabled=$('periodTime').disabled=false;
      $('oneExcel').disabled=$('stores').disabled=false;
    }
  });
};
function configureDoor(){
  C.check(manager && session?.door && !state.closed,'Ca này không còn nhận lượt quét.');
  configureQR(local?host.url:location.origin+location.pathname,session.id+'.'+session.door,false,null,true);
}
$('showDoor').onclick=()=>{configureDoor();$('joinDialog').showModal();};
$('copyDoor').onclick=async()=>{
  configureDoor();
  try{await navigator.clipboard.writeText(shareURL);$('copyDoor').textContent='Đã sao chép link chung';}
  catch{prompt('Sao chép liên kết để gửi nội bộ',shareURL);}
};

// Prepare a single, non-overlapping assignment before creating the session.
let parts=[],staff=[],suggested=[];
const fileName=s=>s.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,45);
const ownerOf=i=>session.team?.find(p=>i>=p.offset && i<p.offset+p.size);
function planSetup(selected) {
  const shared=commonPlan();
  const max=shared?20:Math.min(10,new Set(selected.map(r=>C.norm(r.sku))).size);
  show('strategyLabel',!shared);show('areas',!shared);
  $('nameHint').textContent=shared?'Đổi NV01, NV02… thành tên hoặc mã riêng. Mỗi người được quét mọi sản phẩm.':
    'Đổi tên NV01, NV02… thành mã nhân viên. Xem từng phần việc bên dưới trước khi tạo đợt.';
  $('split').disabled=teamVersion!==1 || max<2;
  if(max<2 && selected.length)$('split').checked=false;
  const n=Number($('staffCount').value);
  $('staffCount').replaceChildren(...Array.from({length:Math.max(0,max-1)},(_,i)=>new Option((i+2)+' người',i+2)));
  $('staffCount').value=String(n>=2 && n<=max?n:Math.min(10,max));
  show('plan',$('split').checked && max>=2);
  parts=[];staff=[];
  if(!$('split').checked || max<2)return;
  if(!shared)parts=C.divisions(selected,Number($('staffCount').value),$('strategy').value==='balanced');
  const names=$('names'),blocks=$('blocks');
  names.replaceChildren();blocks.replaceChildren();
  for(let i=0;i<Number($('staffCount').value);i++){
    const input=el('input',''),label=el('label',''),total=el('small','');
    input.placeholder='Tên hoặc mã nhân viên';
    input.setAttribute('aria-label','Người phụ trách '+(i+1));
    input.maxLength=40;
    input.value=suggested[i]??('NV'+String(i+1).padStart(2,'0'));
    label.append(input,total);names.append(label);
    staff.push({input,total,key:token()});
    input.oninput=()=>{
      suggested[i]=input.value;
      for(const select of blocks.querySelectorAll('select'))select.options[i].text=input.value||'Chưa có tên';
      planTotals();
    };
  }
  for(const part of parts){
    const label=el('label',part.name+' · '+part.skus+' SKU'),select=el('select','');
    select.append(...staff.map((p,i)=>new Option(p.input.value,i)));
    select.value=String(part.slot);
    select.onchange=()=>{part.slot=Number(select.value);planTotals();};
    label.append(el('small',' · '+part.range),select);
    blocks.append(label);
  }
  planTotals();
}
function planTotals(){
  if(commonPlan()){
    staff.forEach(p=>p.total.textContent='QR riêng');
    $('allocation').textContent=staff.length+' người · Cùng một danh sách · Không chia ngành';
    $('allocation').className='note';$('confirmed').checked=false;seed=token();
    return;
  }
  const loads=staff.map(()=>0);
  for(const b of parts)loads[b.slot]+=b.skus;
  staff.forEach((p,i)=>p.total.textContent=number(loads[i])+' SKU');
  const missing=loads.some(n=>!n);
  $('allocation').textContent=missing?'Có người chưa được giao hàng. Điều chỉnh nhóm hoặc giảm số nhân viên.':
    number(loads.reduce((a,b)=>a+b,0))+' SKU · '+parts.length+' phần việc · '+staff.length+' người';
  $('allocation').className=missing?'note warn':'note';
  $('confirmed').checked=false;seed=token();
}
function assignment(selected) {
  if(!$('split').checked)return {};
  C.check(teamVersion===1 && staff.length>=2,'Chọn ít nhất 2 SKU để chia việc. Với 1 SKU, bỏ chọn chia việc.');
  if(local && !host?.url)throw Error('Cần chạy Wi-Fi hoặc dùng Kiểm kê bằng file Excel trên website để chia phiếu.');
  const slots=Array(selected.length).fill(-1);
  parts.forEach(b=>b.ids.forEach(i=>{slots[i]=b.slot;}));
  const team=staff.map(p=>({name:p.input.value.trim(),key:p.key}));
  C.check(team.every(p=>p.name) && new Set(team.map(p=>C.norm(p.name))).size===team.length,'Nhập tên hoặc mã khác nhau cho từng người.');
  if(commonPlan())return {team,shared:true};
  C.check(!slots.includes(-1) && team.every((_,i)=>slots.includes(i)),'Kiểm tra lại phân công. Mỗi người phải có việc.');
  return {team,slots};
}
$('common').onchange=$('strategy').onchange=$('split').onchange=$('staffCount').onchange=previewSelection;

const personFor=e=>Number.isInteger(e.slot) && session.team?.[e.slot]?.name || e.user;
function applyStaff(staff){
  if(!session.team || !staff)return;
  session.directory=staff;
  const previous=$('staffFilter').value;
  session.team.forEach((p,i)=>{
    const current=staff.find(a=>a.slot===i);
    p.enabled=!!current;
    p.name=current?.name||'NV'+String(i+1).padStart(2,'0')+' (đã ẩn)';
  });
  options('staffFilter',session.team.map(p=>p.name),'Mọi nhân viên');
  if(session.team.some(p=>p.name===previous))$('staffFilter').value=previous;
}
function personStats(person){
  if(session.shared){
    const slot=session.team.indexOf(person);
    const hits=[...state.active.values()].filter(e=>e.kind==='count' && (Number.isInteger(e.slot)?e.slot===slot:e.user===person.name));
    return {counted:hits.length,qty:hits.reduce((s,e)=>s+C.units(e.qty),0)/C.scale,
      matched:hits.filter(e=>C.outcome(rows[e.row],e.row,state)==='ok').length,
      review:hits.filter(e=>C.outcome(rows[e.row],e.row,state)==='review').length};
  }
  const subset=rows.slice(person.offset,person.offset+person.size);
  let matched=0,counted=0,review=0;
  subset.forEach((r,i)=>{
    const row=person.offset+i,kind=C.outcome(r,row,state);
    if(state.last.has(row))counted++;
    if(kind==='ok')matched++;
    if(kind==='review')review++;
  });
  return {subset,counted,matched,review,skus:new Set(subset.map(r=>C.norm(r.sku))).size,
    departments:[...new Set(subset.map(r=>r.department))].join(', ')};
}
function renderRoster(){
  const list=$('workers');list.replaceChildren();
  let done=0,total=0;
  for(const person of session.team){
    const stats=personStats(person),card=el('article',''),progress=el('progress','');
    if(session.shared){
      if(person.enabled===false && !stats.counted)continue;
      total++;
      if(stats.counted)done++;
      card.append(bar(el('b',person.name),el('small',stats.counted+(session.shelves?' lượt':' dòng'))),
        el('span','Số lượng '+number(stats.qty)+(session.shelves?'':' · '+stats.matched+' khớp')));
    }else{
    if(stats.counted===person.size)done++;
    progress.max=person.size;progress.value=stats.counted;
    progress.setAttribute('aria-label','Đã kiểm · '+person.name);
    card.append(bar(el('b',person.name),el('small',stats.skus+' SKU')),el('small',stats.departments),
      progress,el('span',stats.counted+' / '+person.size+' dòng · '+stats.matched+' khớp'));
    }
    if(!state.closed && !trial && person.enabled!==false)card.append(button(deviceMode?'Tải phiếu riêng':'QR riêng',()=>{
      if(deviceMode){
        saveFile('Phieu-'+(session.team.indexOf(person)+1)+'-'+fileName(person.name)+'-'+session.id,{type:'TK-work-v1',name:person.name,
          ticket:person.key,session:session.id,store:session.store,shop:session.shop,
          scope:session.scope,label:session.label,rows:stats.subset});
      }else{
        configureQR(local?host.url:location.origin+location.pathname,session.id+'.'+person.key,false,person);
        $('joinDialog').showModal();
      }
    }));
    list.append(card);
  }
  $('rosterTitle').textContent=session.shared?'Kiểm chung & tiến độ':'Phân công & tiến độ';
  $('headcount').textContent=done+' / '+(session.shared?total:session.team.length)+(session.shared?' người đã ghi nhận':' người đã đếm đủ dòng');
  show('receive',deviceMode && !session.shared && !state.closed);
}
function saveFile(name,value){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}));
  link.download=name+'.json';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
async function readFile(file){
  C.check(file && file.size<=30000000 && /\.json$/i.test(file.name),'Chọn file .json không quá 30 MB.');
  try{return JSON.parse(await file.text());}
  catch{throw Error('Không đọc được phiếu. Hãy lấy lại file gốc.');}
}
$('takeJob').onclick=()=>$('jobFile').click();
$('jobFile').onchange=()=>run($('takeJob'),async()=>{
  const file=$('jobFile').files[0];$('jobFile').value='';
  if(!file)return;
  const data=await readFile(file);
  C.check(data?.type==='TK-work-v1' && typeof data.ticket==='string' && /^[a-f0-9]{32}$/.test(data.ticket) &&
    typeof data.session==='string' && /^[a-f0-9]{10}$/.test(data.session) && typeof data.name==='string' &&
    data.name.trim() && data.name.length<=40 && typeof data.store==='string' && typeof data.shop==='string' &&
    typeof data.label==='string' && typeof data.scope==='string','Hãy chọn đúng file Phieu của quản lý.');
  const stock=C.validate(data.rows);
  if(!confirm('Nhận phiếu của '+data.name+' · '+data.store+' · '+data.shop+'\n'+data.label+' · '+stock.length+' dòng?\nDùng đúng máy này trong suốt ca.'))return;
  deviceMode=true;manager=false;job={name:data.name,session:data.session,ticket:data.ticket};
  try{
    const res=await request('create',{store:data.store,shop:data.shop,scope:data.scope,label:data.label,
      rows:stock,request:data.ticket,job});
    session=res.session;
    await openSession('scan');
  }catch(error){
    deviceMode=false;session=null;job=null;
    manager=$('manager').getAttribute('aria-pressed')==='true';
    throw error;
  }
});
$('sendJob').onclick=()=>run(null,async()=>{
  if(pending || !job)throw Error('Chờ lưu xong các lượt đếm.');
  merge(await request('sync',{after:events.length}));
  saveFile('Ket-qua-'+fileName(job.name)+'-'+job.session+'-'+job.ticket.slice(0,6),{type:'TK-count-v1',session:job.session,ticket:job.ticket,events});
});
$('returned').onchange=()=>run(null,async()=>{
  const files=Array.from($('returned').files);$('returned').value='';
  if(!files.length)return;
  const report=[];
  show('importNote');
  for(const file of files){
    $('importNote').textContent='Đang đối chiếu '+file.name;
    try{
      const value=await readFile(file);
      const res=await request('importResults',{file:value,after:events.length});
      merge(res);
      const person=session.team.find(p=>p.key===value.ticket);
      report.push(person.name+' · '+(res.added?'Đã nhận '+res.added+' lượt':'Đã nhận trước đó, không cộng lại'));
    }catch(error){report.push(file.name+' · Chưa nhận. '+error.message);}
  }
  $('importNote').textContent=report.join('\n');
});

$('demo').onclick=()=>run($('demo'),async()=>{
  const samples=C.pilot(token).rows.map(r=>C.fields.map(k=>r[k]));
  const wb=XLSX.utils.book_new(),sheet=XLSX.utils.aoa_to_sheet([C.headers,...samples]);
  sheet['!cols']=[15,24,20,16,18,28,18,24,14].map(wch=>({wch}));
  sheet['!autofilter']={ref:sheet['!ref']};
  XLSX.utils.book_append_sheet(wb,sheet,'Tồn mẫu');
  XLSX.writeFile(wb,'Kiem-ke-mau-001-1000-SKU.xlsx');
});
$('file').onchange=async()=>{
  const file=$('file').files[0];
  fileRows=[]; preview();message();
  if(!file){$('fileInfo').textContent='Chọn file .xlsx có 9 cột gốc.';return;}
  $('fileInfo').textContent='Đang kiểm tra file…';
  try {
    if(!file.name.toLowerCase().endsWith('.xlsx') || file.size>12000000) throw Error('Chọn file .xlsx tối đa 12 MB.');
    const data=await file.arrayBuffer();
    if(file!==$('file').files[0])return;
    fileRows=C.readSheet(window.XLSX,new Uint8Array(data));
    const stores=Array.from(new Set(fileRows.map(r=>r.store)));
    $('fileInfo').textContent=number(fileRows.length)+' dòng · Mã siêu thị '+stores.join(', ')+'.';
    preview();
  } catch(e){$('fileInfo').textContent=e.publicMessage||'Không đọc được file .xlsx. Kiểm tra định dạng, 9 cột và dung lượng tối đa 12 MB.';}
};
function preview() {
  const storeRows=C.selectStock(fileRows,$('pick').value.trim(),'');
  const groups=C.stockByStatus(storeRows);
  const choices=groups.map(group=>new Option(group.status+' · '+number(group.lines)+' dòng',group.status));
  $('scope').replaceChildren(new Option('Tất cả trạng thái',''),...choices);
  $('scope').disabled=!groups.length;
  $('scopeSummary').textContent=groups.map(group=>group.status+' · '+number(group.lines)+' dòng · Tồn '+number(group.total/C.scale)).join('\n');
  show('scopeSummary',groups.length>0);
  previewSelection();
}
function previewSelection() {
  seed=token();$('confirmed').checked=false;
  const store=$('pick').value.trim(), selected=C.selectStock(fileRows,store,$('scope').value);
  $('createButton').disabled=!selected.length;
  planSetup(selected);
  show('storeInfo',!!store && !!fileRows.length);
  $('storeInfo').className='note'+(selected.length?'':' bad');
  $('storeInfo').textContent=selected.length ? selected[0].shop+' · '+($('scope').value||'Tất cả trạng thái')+'\n'+number(selected.length)+' dòng · '+
    number(selected.filter(r=>r.serial).length)+' IMEI / sê-ri\n'+selected.filter(r=>r.expected<0).length+
    ' dòng âm · '+selected.filter(r=>!Number.isInteger(r.expected)).length+' dòng lẻ. Giữ nguyên tồn gốc.' : 'Mã siêu thị không có trong file.';
}
$('scope').onchange=previewSelection;
$('pick').oninput=preview; $('label').oninput=()=>{seed=token();};
$('create').onsubmit=e=>{
  e.preventDefault();
  run($('createButton'),async()=>{
    const store=$('pick').value.trim(), scope=$('scope').value;
    const subset=C.selectStock(fileRows,store,scope);
    if(!$('confirmed').checked || !subset.length) throw Error('Chưa xác nhận siêu thị.');
    const allocation=assignment(subset);
    const {session:s}=await request('create',{store,scope,shop:subset[0].shop,rows:subset,label:$('label').value.trim(),request:seed,...allocation});
    session=s; $('pick').value=''; $('label').value='';preview();
    await openSession(canScan()?'scan':'report');
  });
};

async function openSession(start) {
  const res=await request('load');
  session.shelves=!!res.shelves;
  if(session.shelves){
    $('commonNotice').textContent='Hàng không có IMEI được cộng theo kệ. Mỗi IMEI chỉ ghi một lần trong ca.';
    $('qtyHelp').textContent='Chỉ nhập số đếm ở kệ này. Đổi vị trí để kiểm tiếp kệ khác.';
  }
  show('shelfBox',session.shelves && !manager);
  $('activeShelf').value='';
  user=job?job.name:deviceMode?'Trên máy này':res.user; rows=res.rows; events=res.events; tables=C.index(rows);state=C.summarize(events);
  pending=!canScan()?null:JSON.parse(localStorage.getItem(pendingKey())||'null');
  $('sessionTitle').textContent=session.store+' · '+session.shop;
  $('search').value=$('historyQuery').value=$('code').value='';
  $('resultFilter').value='';page=0;limit=40;
  options('department',rows.map(r=>r.department),'Mọi ngành hàng');
  groupOptions();
  options('status',rows.map(r=>r.status),'Mọi trạng thái');
  options('actual',rows.map(r=>r.status).concat('Khác'),'');
  $('tabs').querySelector('[data-panel="scan"]').hidden=!canScan();
  if(session.team)show('showQR',false);
  show('roster',!!session.team);
  $('teamDetails').open=!session.door;
  show('commonNotice',!!session.shared && !manager);
  show('trial',trial);
  show('sheetLink',!!session.team && !!session.sheetUrl && manager);
  if(manager && session.sheetUrl && /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+\/edit$/.test(session.sheetUrl))$('sheetLink').href=session.sheetUrl;
  if(session.shared && !manager)$('autoSave').checked=false;
  $('autoSave').parentElement.hidden=!!session.shared;
  show('siteFilter',!!session.stores);options('siteFilter',session.stores||[],'Mọi siêu thị');
  $('copyDoor').textContent='Sao chép link chung';
  show('staffFilter',!!session.team);
  show('importNote',false);
  options('staffFilter',(session.team||[]).map(p=>p.name),'Mọi nhân viên');
  applyStaff(res.staff);
  show('jobControls',!!job);
  if(job)$('jobName').textContent='Phiếu của '+job.name;
  if(session.team)$('teamHint').textContent=deviceMode?'Gửi riêng từng file phiếu qua kênh nội bộ. Chọn các file kết quả bên dưới để gộp.':
    'Gửi QR riêng cho từng người. Số liệu cập nhật sau khi dịch vụ xác nhận.';
  if(session.shared && session.team)$('teamHint').textContent=session.door?'Đồng bộ tên từ TongHop. Số liệu theo STT, nhật ký giữ tên tại thời điểm ghi.':trial?'Mô phỏng trên một trình duyệt.':
    'Mỗi QR nhận diện một người. Mọi người cùng kiểm toàn bộ danh sách. Chỉ gửi từng QR cho đúng nhân viên.';
  show('back',manager && !trial);$('workerName').textContent=manager?'':'Người kiểm · '+user;show('download',manager);
  feedback('');
  setPage('work');selectPanel(start);
  update();
}
function selectPanel(p) {
  panel=p;
  if(p!=='scan')stopCamera();
  for(const b of $('tabs').children) {
    b.setAttribute('aria-pressed',String(b.dataset.panel===p));
    show(b.dataset.panel,b.dataset.panel===p);
  }
  if(p==='report')renderReport();
  if(p==='history')renderEvents();
}
for(const b of $('tabs').children)b.onclick=()=>selectPanel(b.dataset.panel);
function update() {
  state=C.summarize(events);
  if(session.closed)state.closed=true;
  const counted=state.last.size, matched=rows.filter((r,i)=>C.outcome(r,i,state)==='ok').length;
  $('operator').textContent=sessionLabel(session)+(trial?' · Mô phỏng':deviceMode?(session.team?' · Nhận bằng file':' · Trên máy này'):local?' · Wi-Fi':' · Trực tuyến');
  $('progress').style.width=counted/rows.length*100+'%';
  $('stats').replaceChildren(el('span',number(counted)+' / '+number(rows.length)+' dòng đã đếm'),
    el('b',state.closed?'Đã chốt':number(matched)+' khớp'));
  $('refresh').textContent='↻ '+new Date().toLocaleTimeString('vi-VN');
  show('controls',manager && !state.closed);
  show('oneInvite',!!session.door && manager && !state.closed);
  if(session.team)renderRoster();
  if(session.shared && $('confirmDialog').open && $('choose').value!==''){
    const i=+$('choose').value, first=priorCount(i);
    if(byShelf(i))warn();
    else if(first){$('confirmDialog').close();duplicate(first);}
  }
  if(job)$('sendJob').disabled=!events.length || !!pending;
  show('pending',!!pending);
  $('pendingText').textContent=pending?'Chờ xác nhận · '+pending.code+(pending.shelf?' · Kệ '+pending.shelf:'')+(pending.kind==='exception'?' · Ngoài danh sách':' × '+number(pending.qty)):'';
  for(const n of ['cameraToggle','photoButton','code','manual','findSerial']) {
    const control=$(n);
    for(const b of control.elements || [control]) b.disabled=state.closed||!!pending;
  }
  if(state.closed) {stopCamera();$('codePicker').close();$('confirmDialog').close();feedback('Đợt đã chốt. Chỉ có thể xem kết quả.','warn');}
  if(panel==='report')renderReport();
  if(panel==='history')renderEvents();
  const last=events.filter(e=>e.kind==='count' && state.active.has(e.id)).slice(-3).reverse();
  $('latest').replaceChildren(...last.map(e=>entry(e,false)));
}
function merge(res) {
  if(res.events && res.after<=events.length) events.push(...res.events.slice(events.length-res.after));
  update();
}
async function sync() {
  if(!active || syncing || busy || trial) return;
  const version=revision;
  syncing=true;
  try {
    const res=await request('sync',{after:events.length});
    if(active && revision===version) {
      if(res.identityChanged){
        stopCamera();$('codePicker').close();$('confirmDialog').close();
        for(const id of ['cameraToggle','photoButton','code'])$(id).disabled=true;
        message('Tên của bạn đã đổi trong Sheet. Tải lại trang và chọn đúng tên trước khi tiếp tục.');
        return;
      }
      if(res.staff && session.team){
        const different=JSON.stringify(session.directory)!==JSON.stringify(res.staff);
        if(different){
          applyStaff(res.staff);
          if(!res.events.length)update();
        }
      }
      if(res.closed){session.closed=true;update();$('refresh').textContent='Ca đã chốt';return;}
      if(res.events.length)merge(res);
      else $('refresh').textContent='↻ '+new Date().toLocaleTimeString('vi-VN');
    }
  }catch{if(revision===version)$('refresh').textContent='Mất đồng bộ · Thử lại';}
  finally{syncing=false;}
}
$('refresh').onclick=sync;
// Spread out refreshes across phones. Every scan is still confirmed synchronously.
function scheduleSync(){
  const ms=local?5000:manager?12000:session?.shared?30000:18000;
  setTimeout(()=>{if(!trial && !document.hidden && !state.closed)sync();scheduleSync();},ms+Math.floor(Math.random()*1200));
}
scheduleSync();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
function attribution(e){
  if(!session.shelves || !Number.isInteger(e.slot))return e.user;
  const display=session.directory?.find(person=>person.slot===e.slot)?.name;
  return e.user+' · STT '+(e.slot+1)+(display && display!==e.user?' (hiện là '+display+')':'');
}
function prior(e){return attribution(e)+(e.shelf?' · Kệ '+e.shelf:'')+' · '+when(e.time);}
const byShelf=i=>!!(session.shelves && rows[i] && !rows[i].serial);
function shelfValue(){
  try{return C.shelfCode($('shelf').value);}catch{return '';}
}
function priorCount(i){
  if(!byShelf(i))return state.last.get(i);
  const code=shelfValue();
  return code?C.conflict(state,i,code):state.byRow.get(i)?.find(e=>!e.shelf);
}
function duplicate(e){
  feedback((session.shared?'Đã kiểm bởi '+prior(e)+'\n'+e.code+' · '+e.actual+' · Số lượng '+number(e.qty):
    'Trùng IMEI · '+e.code+'\nĐã đếm bởi '+prior(e))+'. Không cộng thêm.','bad');
}
function codeOption(entry,parent){
  const hit=C.lookup(tables,entry.raw),r=rows[hit.ids[0]];
  const link=/^https?:\/\//i.test(entry.raw);
  const b=button('',()=>{
    if(busy || pending || state.closed)return;
    $('codePicker').close();
    found(entry.raw);
  },'codeOption'+(entry.guess?' guess':r?' matched':''));
  const previous=r && hit.ids.length===1 && !byShelf(hit.ids[0]) && state.last.get(hit.ids[0]);
  const badge=entry.guess?'So lại đủ ký tự trên tem':r?'Có trong tồn':link?'Liên kết, không phải sê-ri':hit.requiresSerial?'Cần sê-ri':'Không khớp tồn';
  b.append(el('small',entry.format+' · '+badge),el('b',entry.raw));
  if(r)b.append(el('span',r.name+' · '+r.store+(hit.ids.length>1?' · '+hit.ids.length+' dòng':'')));
  if(previous)b.append(el('small','Đã kiểm bởi '+prior(previous)));
  if(link && !r)b.disabled=true;
  if(entry.guess)b.append(el('small','Chọn để đối chiếu, chưa ghi số lượng'));
  parent.append(b);
}
function searchTail(){
  const suffix=C.norm($('serialEnd').value);
  $('endChoices').replaceChildren();
  $('endNote').textContent='';
  if(suffix.length<3)return;
  const results=new Set();
  for(const row of rows)if(row.serial && C.norm(row.serial).endsWith(suffix))results.add(row.serial);
  $('endNote').textContent=!results.size?'Không tìm thấy trong kỳ này. Kiểm tra ký tự O, 0, I và 1.':
    results.size>20?'Có '+results.size+' kết quả. Nhập thêm ký tự để thu hẹp.':
    results.size+' sê-ri khớp đuôi. So lại toàn bộ sê-ri trước khi chọn.';
  if(results.size<=20)for(const raw of results)codeOption({raw,format:'Khớp đuôi',guess:true},$('endChoices'));
}
function chooseCode(codes=[],suffix=''){
  if(!canScan() || busy || pending || state.closed || $('confirmDialog').open || $('codePicker').open)return;
  show('exception',false);show('feedback',false);
  const matched=o=>C.lookup(tables,o.raw).ids.length>0;
  const n=codes.filter(c=>!c.guess).length;
  $('pickerTitle').textContent=n?'Chọn mã trên tem':'Tìm sê-ri trên tem';
  $('pickerNote').textContent=codes.some(c=>c.guess)?
    'Vạch chưa đủ rõ. Các gợi ý chỉ là gần đúng. Kiểm tra toàn bộ ký tự dưới mã vạch trước khi chọn.':
    n?'Đọc được '+n+' mã. Chọn đúng mã sản phẩm hoặc sê-ri. QR bảo hành không dùng để cộng tồn.':
    'Nhập các ký tự cuối dưới mã vạch, kể cả khi tem bị xước.';
  $('codeChoices').replaceChildren();
  const order=o=>o.guess?1:matched(o)?0:2;
  for(const c of codes.sort((a,b)=>order(a)-order(b)))codeOption(c,$('codeChoices'));
  $('serialEnd').value=suffix;searchTail();
  $('codePicker').showModal();
  if(!codes.length)$('serialEnd').focus();
}
$('cancelPicker').onclick=()=>$('codePicker').close();
$('findSerial').onclick=()=>chooseCode();
$('serialEnd').oninput=searchTail;
function found(raw,continuous=false) {
  if(!canScan() || busy || state.closed || pending || $('confirmDialog').open) return;
  const hit=C.lookup(tables,raw);
  if(!hit.ids.length) {
    if(/^https?:\/\//i.test(String(raw).trim())){
      feedback('Đã đọc QR liên kết. Hãy quét mã vạch sê-ri bên cạnh, bấm Dò tem hoặc tìm theo đuôi sê-ri.','warn');
      return;
    }
    feedback(hit.requiresSerial?'Sản phẩm này cần IMEI hoặc sê-ri. Hãy quét tem trên từng máy.':
      job || (individual && !lobby)?'Mã ngoài phiếu của bạn. Kiểm tra đúng bộ phận và tem. Báo quản lý nếu cần đối chiếu.':
      'Không thấy mã “'+String(raw).slice(0,80)+'” trong kỳ '+session.store+'. Thử dò mã vạch hoặc tìm theo đuôi sê-ri.','bad');
    outside=String(raw).trim();
    show('exception',!hit.requiresSerial && !!outside && outside.length<=180);
    return;
  }
  show('exception',false);
  selection=hit.ids;
  const row=rows[selection[0]];
  if((session.shared && selection.length===1 && !byShelf(selection[0]) && state.last.has(selection[0])) || (row.serial && state.last.get(selection[0])?.kind==='count')) {duplicate(state.last.get(selection[0]));sync();return;}
  const i=selection[0];
  const auto=!session.shared && (!session.scope || !!row.serial) && continuous && $('autoSave').checked && selection.length===1 &&
    Number.isInteger(row.expected) && count(i)+1<=row.expected && !state.changed.has(i);
  if(auto){
    pending={request:token(),row:i,code:row.serial||row.sku,qty:1,actual:row.status,note:'',confirmTotal:null};
    try{localStorage.setItem(pendingKey(),JSON.stringify(pending));}
    catch{pending=null;feedback('Không lưu được lượt chờ. Kiểm tra bộ nhớ trình duyệt.','bad');return;}
    run(null,submitPending);
    return;
  }
  $('kind').textContent=row.serial?'IMEI / SÊ-RI':'MÃ SẢN PHẨM';
  $('product').replaceChildren(el('h3',row.name),el('div',row.sku+(row.serial?' · '+row.serial:'')),
    el('small',row.department+' › '+row.group));
  $('chooseCaption').textContent=session.stores?'Siêu thị và trạng thái':'Trạng thái trong file';
  $('choose').replaceChildren(...selection.map(i=>new Option((session.stores?rows[i].store+' · ':'')+rows[i].status,String(i))));
  show('chooseLabel',selection.length>1);
  if(selection.length>1) {
    $('choose').prepend(new Option(session.stores?'Chọn siêu thị và trạng thái':'Chọn trạng thái trên tem',''));$('choose').value='';
  }
  show('qtyHelp',!!session.shared && !row.serial);
  $('shelf').value=$('activeShelf').value;
  show('shelfLabel',byShelf(selection[0]));
  $('shelf').required=byShelf(selection[0]);
  $('qty').value='1';$('qty').readOnly=!!row.serial;
  $('countError').textContent='';$('reason').value='';
  configureRow();
  $('confirmDialog').showModal();
}
function configureRow() {
  const selected=$('choose').value;
  if(session.shared && selected!=='' && state.last.has(+selected) && !byShelf(+selected))sync();
  if(selected!==''){
    const row=rows[selected];
    $('product').replaceChildren(el('h3',row.name),el('div',row.sku+(row.serial?' · '+row.serial:'')),
      el('small',row.department+' › '+row.group));
  }
  $('actual').disabled=selected==='';
  $('actual').value=selected===''?'':rows[selected].status;
  $('reference').textContent=selected===''?'Mã có nhiều dòng. Chọn đúng dòng tồn trước khi ghi.':(session.stores?rows[selected].store+' · '+rows[selected].shop+' · ':'')+rows[selected].status+
    ' · Tồn '+number(rows[selected].expected)+' · Đã đếm '+number((state.totals.get(+selected)||0)/C.scale);
  const last=selected!=='' && priorCount(+selected);
  show('lastCount',!!last);
  if(last)$('lastCount').textContent=session.shared?'Đã kiểm bởi '+prior(last)+' · Không cộng thêm.':'Lượt trước · '+prior(last)+'\nChỉ nhập phần vừa đếm thêm.';
  warn();
}
let acknowledged, outside='';
$('exception').onclick=()=>{
  const code=outside;
  const note=prompt('Mô tả sản phẩm và số lượng cần kiểm tra. Mã này chỉ vào nhật ký, không cộng tồn.')?.trim();
  if(!note || busy || pending)return;
  pending={request:token(),kind:'exception',code,note};
  try{localStorage.setItem(pendingKey(),JSON.stringify(pending));}
  catch{pending=null;return message('Không lưu được lượt chờ trên máy.');}
  run(null,submitPending);
};
function warn(){
  const selected=$('choose').value;
  const row=selected===''?null:rows[selected];
  let qty=0;
  try {qty=C.quantity($('qty').value);} catch {}
  const before=state.totals.get(+selected)||0;
  const over=row && before+C.units(qty)>C.units(row.expected);
  const changed=row && $('actual').value!==row.status;
  acknowledged=over?before:null;
  show('warning',!!(over||changed));show('noteLabel',!!(over||changed));
  $('reason').required=!!(over||changed);
  $('warning').textContent=[over?(row.expected<0?'Tồn gốc âm.':'Tổng sẽ vượt tồn gốc.'):'',changed?'Khác trạng thái.':'',
    'Xác nhận lại trước khi ghi.'].filter(Boolean).join(' ');
  const locationNeeded=!!row && byShelf(+selected);
  const code=locationNeeded?shelfValue():'';
  const last=row && session.shared && priorCount(+selected);
  if(last){show('warning',false);show('noteLabel',false);$('reason').required=false;}
  show('shelfTotal',locationNeeded);
  if(locationNeeded){
    const previous=state.byRow.get(+selected)||[];
    const history=previous.map(e=>(e.shelf||'Cả dòng')+' · '+e.user+' × '+number(e.qty)).join('   /   ');
    $('reference').textContent=row.store+' · '+row.status+' · Tồn '+number(row.expected)+' · Đã đếm '+number(before/C.scale);
    show('lastCount',!!last);
    if(last)$('lastCount').textContent='Đã kiểm bởi '+prior(last)+' · '+number(last.qty)+' sản phẩm. Không cộng thêm.';
    $('shelfTotal').textContent=(history?history+'\n':'')+(!code?'Nhập mã kệ hợp lệ để ghi.':
      last?'Chọn mã kệ khác nếu đã chuyển vị trí.':'Kệ '+code+' · '+number(before/C.scale)+' + '+number(qty)+' = '+number((before+C.units(qty))/C.scale));
  }
  $('saveCount').disabled=!row || !(qty>0) || state.closed || !!last || (locationNeeded && !code);
  $('saveCount').textContent=last?'Đã kiểm':over||changed?'Xác nhận chênh lệch':'Ghi nhận';
}
$('shelf').oninput=warn;
$('choose').onchange=configureRow;
$('actual').onchange=$('qty').oninput=warn;
$('cancel').onclick=()=>$('confirmDialog').close();
$('manual').onsubmit=e=>{
  e.preventDefault();
  if(busy||pending)return;
  const raw=$('code').value.trim(),hit=C.lookup(tables,raw);
  $('code').value='';
  if(!hit.ids.length && !hit.requiresSerial && raw.length>=3 && rows.some(r=>r.serial && C.norm(r.serial).endsWith(C.norm(raw))))chooseCode([],raw);
  else found(raw);
};
$('countForm').onsubmit=e=>{
  e.preventDefault();
  if(busy || pending || state.closed || !$('choose').value)return;
  try{
    const i=Number($('choose').value), r=rows[i], qty=C.quantity($('qty').value);
    if(!selection.includes(i) || qty<=0 || (r.serial && qty!==1))throw Error('Kiểm tra số thực đếm.');
    if($('reason').required && !$('reason').value.trim())throw Error('Hãy ghi lý do chênh lệch.');
    const shelf=byShelf(i)?C.shelfCode($('shelf').value):'';
    if(shelf && C.conflict(state,i,shelf))return warn();
    pending={request:token(),row:i,code:r.serial||r.sku,qty,...(shelf?{shelf}:{}),actual:$('actual').value,note:$('reason').value.trim(),confirmTotal:acknowledged};
    localStorage.setItem(pendingKey(),JSON.stringify(pending));
  }catch(e){pending=null;$('countError').textContent=e.message;return;}
  $('confirmDialog').close();run(null,submitPending);
};
function clearPending(){localStorage.removeItem(pendingKey());pending=null;}
async function submitPending(){
  if(!pending)return;
  update();feedback(deviceMode?'Đang lưu trên máy…':'Đang chờ máy chủ xác nhận…','warn');
  const p=pending;
  try {
    const res=await request(p.kind==='exception'?'exception':'count',{...p,after:events.length});
    clearPending();
    if(p.shelf)$('activeShelf').value=p.shelf;
    merge(res);
    if(p.kind==='exception') feedback('Đã ghi mã ngoài danh sách vào nhật ký. Chưa cộng tồn.','warn');
    else if(res.cancelled)feedback('Lượt này đã bị quản lý hủy.','warn');
    else feedback('Đã ghi × '+number(p.qty)+' · '+rows[p.row].name+' · '+p.actual+'\n'+p.code+' · '+prior(res.event)+(p.shelf?' · Tổng '+number(count(p.row)):''));
  }catch(e){
    const r=e.result;
    if(!r || r.retry){feedback(e.message+' Chưa được phép tính là đã ghi.','warn');return;}
    clearPending();update();
    if(r.code==='duplicate'){if(r.events)merge(r);duplicate(r.first);}
    else if(r.code==='over'){
      feedback('Máy khác vừa cập nhật số lượng. Đồng bộ và kiểm tra lại trước khi ghi.','warn');
    }else feedback(e.message,'bad');
    setTimeout(sync,0);
  }
}
$('retry').onclick=()=>run($('retry'),submitPending);
function groupOptions() {
  options('group',rows.filter(r=>!$('department').value||r.department===$('department').value).map(r=>r.group),'Mọi nhóm hàng');
}
for(const id of ['department','group','status','resultFilter','search','staffFilter','siteFilter'])$(id).oninput=()=>{
  if(id==='department')groupOptions();page=0;renderReport();
};
$('prev').onclick=()=>{page--;renderReport();};
$('next').onclick=()=>{page++;renderReport();};
const count=i=>(state.totals.get(i)||0)/C.scale;
function renderReport(){
  const q=clean($('search').value), filter=$('resultFilter').value, result=[];
  const categories=['department','group','status'].map(k=>[k,$(k).value]);
  let uncounted=0,check=0;
  rows.forEach((r,i)=>{
    if($('siteFilter').value && $('siteFilter').value!==r.store)return;
    const wanted=$('staffFilter').value;
    if(wanted && (session.shared?!state.byRow.get(i)?.some(e=>personFor(e)===wanted):ownerOf(i)?.name!==wanted))return;
    if(categories.some(([k,v])=>v && r[k]!==v))return;
    if(q && !clean(r.sku+' '+r.serial+' '+r.name).includes(q))return;
    const kind=C.outcome(r,i,state);
    if(!state.last.has(i))uncounted++;
    if(kind==='review')check++;
    if(!filter || (filter==='unseen'?!state.last.has(i):filter===kind))result.push([i,kind]);
  });
  const pages=Math.max(1,Math.ceil(result.length/20));page=Math.min(Math.max(0,page),pages-1);
  $('page').textContent=(page+1)+' / '+pages;
  $('prev').disabled=page===0;$('next').disabled=page===pages-1;
  $('summary').textContent=number(result.length)+' dòng hiển thị. Trong phạm vi tìm kiếm có '+number(uncounted)+
    ' chưa đếm và '+number(check)+' cần rà soát.';
  $('results').replaceChildren(...result.slice(page*20,page*20+20).map(([i,kind])=>{
    const r=rows[i], div=el('article','','item'), last=state.last.get(i);
    div.append(bar(el('b',r.name),el('span',labels[kind],'tag '+kind)),
      el('small',r.sku+(r.serial?' · '+r.serial:'')),el('small',(session.stores?r.store+' · ':'')+r.department+' › '+r.group),
      el('span',r.status+' · Tồn '+number(r.expected)+' · Đếm '+(last?number(count(i)):'—')));
    if(session.team && !session.shared)div.append(el('small','Phụ trách · '+ownerOf(i).name));
    if(last && byShelf(i))for(const e of state.byRow.get(i))div.append(el('small',prior(e)+' · × '+number(e.qty)+(e.changed?' · '+e.actual:'')));
    else if(last)div.append(el('small',prior(last)+(last.changed?' · Thực tế '+last.actual:'')));
    if(last && manager && !state.closed)div.append(button('Xem hoặc hủy lượt',()=>{
      $('historyQuery').value=r.serial||r.sku;
      limit=40;selectPanel('history');$('historyQuery').scrollIntoView({block:'center'});
    }));
    if(!last && manager && !state.closed)div.append(button('Xác minh thực tế bằng 0',()=>{
      const note=prompt('Đã kiểm tra tất cả khu vực và không thấy '+(r.serial||r.sku)+'? Nhập lý do xác nhận 0.')?.trim();
      if(note)run(null,async()=>merge(await request('empty',{row:i,note,request:token(),after:events.length})));
    }));
    return div;
  }));
}
function entry(e,allowUndo){
  const div=el('article','','item');
  const r=rows[e.row],cancelled=state.cancelled.has(e.id);
  if(e.kind==='exception') {
    div.append(el('b','Ngoài danh sách · '+e.code),el('small',prior(e)));
  }else if(e.kind==='count' || e.kind==='empty'){
    div.append(bar(el('b',r.name),el('span',cancelled?'Đã hủy':'× '+number(e.qty),'tag '+(cancelled?'short':'ok'))),
      el('small',(e.store?e.store+' · ':'')+e.code+' · '+e.actual),el('small',prior(e)+(e.access?' · '+e.access:'')));
    if(allowUndo && manager && !cancelled && !state.closed)div.append(button('Hủy lượt',()=>{
      const note=prompt('Hủy lượt '+e.code+' × '+number(e.qty)+' · '+prior(e)+'\n'+(e.store||r.store)+' · '+e.actual+'\nNhập lý do. Các lượt khác và tồn gốc được giữ nguyên.')?.trim();
      if(note)run(null,async()=>{
        merge(await request('undo',{request:token(),target:e.id,note,after:events.length}));
        message('Đã hủy lượt '+e.code+(e.shelf?' tại kệ '+e.shelf:'')+'. Có thể kiểm lại.');
      });
    }));
  }else {
    const target=events.find(v=>v.id===e.target);
    div.append(el('b',e.kind==='close'?'Đã chốt đợt':'Hủy lượt · '+(target?.code||'')+(target?.shelf?' · Kệ '+target.shelf:'')),el('small',e.user+' · '+when(e.time)));
  }
  if(e.note)div.append(el('small',e.note));
  return div;
}
function renderEvents() {
  const q=clean($('historyQuery').value);
  const searchable=new Map(events.filter(e=>e.row!=null).map(e=>[e.id,e]));
  const filtered=events.filter(e=>{
    const item=searchable.get(e.target)||e;
    return !q || clean([attribution(item),item.code,item.shelf,item.store,rows[item.row]?.name,item.note,e.note].join(' ')).includes(q);
  }).reverse();
  $('events').replaceChildren(...filtered.slice(0,limit).map(e=>entry(e,true)));
  if(!filtered.length)$('events').append(el('p','Chưa có lượt phù hợp.','hint'));
  show('more',filtered.length>limit);
}
$('historyQuery').oninput=()=>{limit=40;renderEvents();};
$('more').onclick=()=>{limit+=40;renderEvents();};
$('close').onclick=()=>{
  const missing=rows.length-state.last.size;
  if(pending)return message('Hãy gửi lại lượt đang chờ trước khi chốt đợt.');
  if(!confirm((session.team?'Kiểm tra tất cả nhân viên đã gửi xong. ':'')+'Còn '+missing+' dòng chưa đếm. Chốt đợt '+session.store+' sẽ khóa cả việc hủy lượt. Tiếp tục?'))return;
  run($('close'),async()=>merge(await request('close',{after:events.length,request:token()})));
};
$('download').onclick=()=>run($('download'),async()=>{
  const res=await request('sync',{after:events.length});merge(res);
  const wb=XLSX.utils.book_new();
  function sheet(title,values,widths){
    const ws=XLSX.utils.aoa_to_sheet(values);
    ws['!cols']=widths.map(wch=>({wch}));ws['!autofilter']={ref:ws['!ref']};
    XLSX.utils.book_append_sheet(wb,ws,title);
  }
  const stock=rows.map((r,i)=>{
    const last=state.last.get(i);
    return C.fields.map(k=>r[k]).concat([last?count(i):null,last?((state.totals.get(i)-C.units(r.expected))/C.scale):null,
      labels[C.outcome(r,i,state)],last?.actual||'',last?.user||'',last?when(last.time):'',r.line,...(session.team && !session.shared?[ownerOf(i).name]:[])]);
  });
  if(session.team)stock.sort((a,b)=>a[15]-b[15]);
  sheet('Đối chiếu',[C.headers.concat(['Thực đếm','Lệch','Kết quả','Trạng thái lần cuối','User cuối','Thời gian cuối (VN)','Dòng gốc',...(session.team && !session.shared?['Phụ trách']:[])]),...stock],
    [15,38,29,34,20,54,34,24,14,14,14,18,24,24,26,12,22]);
  sheet('Nhật ký',[['Mã lượt','Thời gian (VN)','Thao tác','User','Mã quét','Tên sản phẩm','Trạng thái thực','Số đếm','Ghi chú','Lượt bị hủy','Vị trí kệ','Mã siêu thị','Trạng thái gốc','STT nhân viên','Cách vào ca'],
    ...events.map(e=>[e.id,when(e.time),e.kind==='undo'?'Hủy':e.kind==='close'?'Chốt':e.kind==='exception'?'Ngoài danh sách':state.cancelled.has(e.id)?'Đã hủy':e.kind==='empty'?'Xác minh 0':'Đếm',
      e.user,e.code,rows[e.row]?.name,e.actual,e.qty,e.note,e.target,e.shelf,e.store,e.sourceStatus,e.slot==null?'':e.slot+1,e.access])],[36,26,18,24,34,54,24,12,44,36,20,16,22,16,18]);
  if(session.shared && session.team)sheet('Kiểm chung',[['Nhân viên',session.shelves?'Lượt đếm':'Dòng đã đếm','Số lượng','Khớp','Cần rà soát'],
    ...session.team.map(person=>{
      const s=personStats(person);return [person.name,s.counted,s.qty,s.matched,s.review];
    })],[26,18,16,14,18]);
  else if(session.team)sheet('Phân công',[['Phụ trách','Ngành hàng','SKU','Dòng tồn','Đã đếm','Chưa đếm','Khớp','Cần rà soát'],
    ...session.team.map(person=>{
      const s=personStats(person);
      return [person.name,s.departments,s.skus,person.size,s.counted,person.size-s.counted,s.matched,s.review];
    })],[24,50,12,12,12,12,12,18]);
  XLSX.writeFile(wb,'Kiem-ke-'+session.store+'-'+session.id+(state.closed?'-da-chot':'-tam')+'.xlsx');
});
let draftPilot;
$('createPilot').onclick=()=>run($('createPilot'),async()=>{
  if(!sharedAvailable || !manager || !confirm('Tạo đợt mẫu riêng với 1.000 SKU và 20 QR trên '+(local?'máy chủ Wi-Fi':'Google Sheets')+'?'))return;
  draftPilot ||= C.pilot(token);
  const res=await request('create',draftPilot);
  session=res.session;draftPilot=null;
  await openSession('report');
});

// A disposable, in-memory shift. It never reads credentials or submits demonstration stock.
if(trial){
  const admin=token(),spec=C.pilot(token),data=new Map([['admin',admin]]),log=[];
  let stock;
  const db={hash:k=>k.startsWith('import:')?k.slice(7):k,get:k=>data.get(k),
    put:(k,v)=>data.set(k,v),lock:f=>f(),create:(m,v)=>{stock=v;return m.id;},
    open:()=>({rows:()=>stock,row:i=>stock[i],events:n=>log.slice(n),append:e=>log.push(e)})};
  const m=stockService(db,{...spec,key:admin}).session;
  simulation={db};
  const select=$('testUser');
  select.replaceChildren(...spec.team.map((p,i)=>new Option(p.name,i)),new Option('Quản lý','manager'));
  select.onchange=()=>run(null,async()=>{
    if(pending || $('confirmDialog').open)throw Error('Hoàn tất lượt trước khi đổi vai trò.');
    const member=spec.team[Number(select.value)];
    manager=select.value==='manager';
    key=manager?admin:m.id+'.'+member.key;
    session=manager?m:stockService(db,{action:'identify',key,store:m.store}).session;
    await openSession(manager?'report':'scan');
  });
  select.onchange();
}
if(lobby)openDoor();
if(publicEntry && quickRequested && location.hash==='#doi-khoa')beginKeyChange();
if(publicEntry && quickRequested && location.hash==='#ma-email')beginKeyChange(true);
})();
