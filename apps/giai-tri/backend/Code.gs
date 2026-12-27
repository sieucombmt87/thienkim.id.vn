// Thiên Kim • Giải trí. Dự án độc lập. Không cấp quyền sửa thư mục nguồn.
// Chạy caiDat một lần bằng tài khoản quản lý, sau khi đã bật Drive v3.
const ROOT_ = '__ROOT__';
const AUTH_ = '__AUTH__';
const FOLDER_ = 'application/vnd.google-apps.folder';
const TYPES_ = {
  'audio':'music','nhac - audio':'music','audio - truyen':'audio',
  'sach noi - podcast':'audio','truyen - chu':'book','phim - video':'film'
};
function caiDat() {
  for(const t of ScriptApp.getProjectTriggers()){
    if(t.getHandlerFunction()==='capNhat')ScriptApp.deleteTrigger(t);
  }
  kiemTraDongBo();
}
// Old scheduled callbacks never scan.
function capNhat() { return; }
function chuan_(s) {
  return String(s||'').trim().toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/\s+/g,' ');
}
function loai_(name, kind) {
  const ext=name.split('.').pop().toLowerCase();
  if (/^(mp4|m4v|webm|mov|mkv|avi)$/.test(ext)) return 'film';
  if (/^(flac|wav|dsf|ape|m4a|m4b|aiff?|mp3|dts|opus|aac|ogg|wma|dff)$/.test(ext)) return kind==='audio'?'audio':'music';
  if (kind!=='music' && /^(pdf|txt|md|epub|cbz)$/.test(ext)) return 'book';
  return '';
}
// Only follow real child folders. Ignore shortcuts, trashed items and unclassified folders.
function lapDanhMuc_(list) {
  const seen=new Set([ROOT_]), ids=[ROOT_], groups=new Map();
  let queue=[{id:ROOT_,path:[],kind:''}], count=0;
  while(queue.length) {
    // A multi-parent OR query omits some link-shared children on Drive.
    // A single parent query also works when a shared file omits the parents field.
    const parent=queue.shift();
    for(const f of list(parent.id)) {
      if((f.parents?.length && !f.parents.includes(parent.id)) || seen.has(f.id) || f.trashed || !/^[\w-]{8,150}$/.test(f.id) ||
         f.mimeType==='application/vnd.google-apps.shortcut')continue;
      const name=f.name.trim().normalize('NFC'), norm=chuan_(name);
      if(!name || norm==='cho phan loai' || norm==='0.0 nhan den ban')continue;
      const kind=parent.kind || (Object.prototype.hasOwnProperty.call(TYPES_,norm)?TYPES_[norm]:'');
      seen.add(f.id);
      if(f.mimeType===FOLDER_) {
        if(!kind)continue;
        ids.push(f.id);
        queue.push({id:f.id,path:parent.path.concat(name),kind});
      } else {
        const type=loai_(name,kind);
        if(!type)continue;
        const path=parent.path;
        const offset=chuan_(path[0])==='audio'?(chuan_(path[1])==='phuong pham'?2:1):0;
        const title=path[offset]||path[path.length-1]||'Tệp ở thư mục chính';
        const key=JSON.stringify(path.slice(0,offset+1));
        if(!groups.has(key))groups.set(key,{name:title,items:[]});
        groups.get(key).items.push([f.id,name,path.slice(offset+1).join(' / '),type,Date.parse(f.modifiedTime)||0]);
        count++;
      }
    }
  }
  return {groups:[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'vi')),ids,count};
}
function list_(parent) {
  let pageToken, files=[];
  do {
    const page=Drive.Files.list({
      q:"'"+parent+"' in parents and trashed = false",
      fields:'nextPageToken,incompleteSearch,files(id,name,mimeType,parents,modifiedTime,trashed)',
      pageSize:100, ...(pageToken?{pageToken}:{})
    });
    if(page.incompleteSearch) throw Error('Drive chưa trả đủ danh sách.');
    files=files.concat(page.files||[]);
    pageToken=page.nextPageToken;
  } while(pageToken);
  return files;
}
function trangThai_() {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty('TK_MEDIA')||'{}');
}
function dongBo_() {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(500))return {ok:false,code:'busy'};
  try {
    const props=PropertiesService.getScriptProperties(),m=trangThai_();
    if(Date.now()-Number(props.getProperty('LAST_SCAN')||0)<120000)return {ok:false,code:'cooldown'};
    props.setProperty('LAST_SCAN',String(Date.now()));
    const result=lapDanhMuc_(list_), rev=Utilities.getUuid();
    const body={rev,groups:result.groups,folders:result.ids};
    const blob=Utilities.newBlob(JSON.stringify(body),'application/json','thu-vien.json');
    // Alternate two private snapshots. Publish the pointer only after a complete write.
    const id=m.spare ? Drive.Files.update({},m.spare,blob,{fields:'id'}).id :
      Drive.Files.create({name:'thu-vien.json',parents:['appDataFolder']},blob,{fields:'id'}).id;
    const confirmed=docKho_(id);
    if(confirmed.rev!==rev || confirmed.groups.reduce((n,g)=>n+g.items.length,0)!==result.count)
      throw Error('Không xác nhận được bản mới, tiếp tục dùng bản trước.');
    const next={id,spare:m.id||'',rev,count:result.count,groups:result.groups.length,
      checked:Date.now(),built:Date.now(),folders:result.ids};
    if(Utilities.newBlob(JSON.stringify(next)).getBytes().length>8800) {
      // When the folder map outgrows one property, check all changes against the snapshot.
      next.folders=[];
    }
    props.setProperty('TK_MEDIA',JSON.stringify(next));
    return {ok:true,rev,count:result.count};
  } finally { lock.releaseLock(); }
}
function docKho_(id) {
  if(!/^[\w-]{8,150}$/.test(id||''))throw Error('Thiếu danh mục.');
  const r=UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+id+'?alt=media',
    {headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true});
  if(r.getResponseCode()!==200)throw Error('Chưa đọc được danh mục.');
  return JSON.parse(r.getContentText('UTF-8'));
}
function json_(v) {
  return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  const m=trangThai_();
  return json_({ok:true,service:'tk-relax-v1',build:3,ready:!!m.rev,checked:m.checked||0});
}
function kiemTraDongBo() {
  const m=trangThai_(), data=docKho_(m.id);
  const ids=new Set(), totals={book:0,audio:0,music:0,film:0};
  for (const g of data.groups) for (const item of g.items) {
    ids.add(item[0]);totals[item[3]]++;
  }
  if(data.rev!==m.rev || ids.size!==m.count)throw Error('Danh mục không khớp');
  console.log('Đọc lại thành công '+ids.size+' tệp riêng biệt, '+data.folders.length+' thư mục, '+JSON.stringify(totals));
  console.log('Lịch capNhat '+ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='capNhat').length+
    ' | Quét '+new Date(m.built).toISOString()+' | Kiểm tra '+new Date(m.checked).toISOString());
}
function coQuyen_(u) {
  return u && u.username && chuan_(u.status)==='active' &&
    (['admin','boss','vip'].includes(chuan_(u.role)) ||
     ['1','y','yes','vip','active','true','co'].includes(chuan_(u.vip_access??u.permissions?.vip_access)));
}
// Only the fixed Thiên Kim sign-in service validates credentials. Never persist credentials.
function dangNhap_(p) {
  const denied={ok:false,code:'denied'};
  if(typeof p.username!=='string'||!p.username.trim()||p.username.length>128||
     typeof p.password!=='string'||!p.password||p.password.length>500)return denied;
  const cache=CacheService.getScriptCache();
  const key='limit:'+chuan_(p.username).slice(0,120);
  const n=Number(cache.get(key)||0);
  if(n>=6)return {ok:false,code:'slow'};
  cache.put(key,String(n+1),120);
  const res=UrlFetchApp.fetch(AUTH_,{method:'post',contentType:'text/plain;charset=utf-8',
    payload:JSON.stringify({action:'login',username:p.username,password:p.password}),muteHttpExceptions:true});
  if(res.getResponseCode()!==200)throw Error('Không thể kết nối.');
  const login=JSON.parse(res.getContentText()), u=login.user;
  if(login.ok!==true || !coQuyen_(u))return denied;
  cache.remove(key);
  const token=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
  cache.put('media:'+token,chuan_(u.role)==='admin'?'manager':'listener',21600);
  const user={username:u.username,full_name:u.full_name||u.username,role:u.role,status:'active',department:u.department||''};
  for(const field of ['vip_access','family_access','ai_prompt','create_video','ai_video','image_prompt','qr_code','kiem_quy','tinh_tra_gop','app_order']) {
    user[field]=u[field]??u.permissions?.[field];
  }
  return {ok:true,mediaToken:token,user:login.token?u:user,token:login.token};
}
function doPost(e) {
  try {
    if(!e?.postData || e.postData.contents.length>4096)return json_({ok:false,code:'invalid'});
    const p=JSON.parse(e.postData.contents);
    if(p.action==='login')return json_(dangNhap_(p));
    const cache=CacheService.getScriptCache(), key='media:'+p.token;
    if(typeof p.token!=='string'||!/^[0-9a-f]{64}$/.test(p.token)||!cache.get(key))return json_({ok:false,code:'session'});
    if(p.action==='logout'){cache.remove(key);return json_({ok:true});}
    if(p.action==='refresh'){
      if(cache.get(key)!=='manager')return json_({ok:false,code:'forbidden'});
      return json_(dongBo_());
    }
    if(p.action!=='library')return json_({ok:false,code:'invalid'});
    const m=trangThai_();
    if(!m.id || !m.rev)return json_({ok:false,code:'waiting'});
    const reply={ok:true,rev:m.rev,checked:m.checked,built:m.built,count:m.count};
    if(p.rev!==m.rev) {
      const data=docKho_(m.id);
      if(data.rev!==m.rev)throw Error('Thử lại.');
      reply.groups=data.groups;
    }
    return json_(reply);
  }catch(_){return json_({ok:false,code:'busy'});}
}
