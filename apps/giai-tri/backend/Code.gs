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
  const info = Drive.Files.get(ROOT_,{fields:'id,mimeType,trashed'});
  if (info.trashed || info.mimeType!==FOLDER_) throw Error('Kiểm tra lại thư mục nguồn.');
  dongBo_(true);
  if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='capNhat')) {
    ScriptApp.newTrigger('capNhat').timeBased().everyMinutes(5).create();
  }
  const m = trangThai_();
  console.log('Đã bật đồng bộ 5 phút. Số tệp ' + m.count + ', số nhóm ' + m.groups);
}
function capNhat() { dongBo_(false); }
function chuan_(s) {
  return String(s||'').trim().toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/\s+/g,' ');
}
function loai_(name, kind) {
  const ext=name.split('.').pop().toLowerCase();
  if (/^(mp4|m4v|webm|mov|mkv|avi)$/.test(ext)) return 'film';
  if (/^(flac|wav|dsf|ape|m4a|m4b|aiff?|mp3|dts|opus|aac|ogg|wma|dff)$/.test(ext)) return kind==='audio'?'audio':'music';
  if (/^(pdf|txt|md|epub|cbz)$/.test(ext)) return 'book';
  return '';
}
// Only follow real child folders. Ignore shortcuts, trashed items and unclassified folders.
function lapDanhMuc_(list) {
  const seen=new Set([ROOT_]), ids=[ROOT_], groups=new Map();
  let queue=[{id:ROOT_,path:[],kind:''}], count=0;
  while(queue.length) {
    const batch=queue.splice(0,15), parents=new Map(batch.map(f=>[f.id,f]));
    for(const f of list(batch.map(p=>p.id))) {
      const parent=parents.get((f.parents||[])[0]);
      if(!parent || seen.has(f.id) || f.trashed || !/^[\w-]{8,150}$/.test(f.id) ||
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
function list_(parents) {
  let pageToken, files=[];
  do {
    const page=Drive.Files.list({
      q:'trashed = false and ('+parents.map(id=>"'"+id+"' in parents").join(' or ')+')',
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
function kiemTra_(m) {
  if(!m.cursor || !m.folders || Date.now()-m.built>3*3600000)return null;
  let token=m.cursor;
  let snapshot;
  const folders=new Set(m.folders.length ? m.folders : (snapshot=docKho_(m.id)).folders);
  for(let i=0;i<8;i++) {
    const page=Drive.Changes.list(token,{spaces:'drive',pageSize:100,includeRemoved:true,
      fields:'nextPageToken,newStartPageToken,changes(fileId,removed,file(parents,trashed))'});
    // A removed or moved file may have lost its original parents. Reconcile those by ID.
    const changed=page.changes||[];
    if(changed.some(c=>folders.has(c.fileId)||(c.file?.parents||[]).some(p=>folders.has(p))))return null;
    if(changed.length){
      const files=new Set(changed.map(c=>c.fileId));
      if((snapshot||docKho_(m.id)).groups.some(g=>g.items.some(item=>files.has(item[0])))) return null;
    }
    if(!page.nextPageToken)return page.newStartPageToken||null;
    token=page.nextPageToken;
  }
  return null;
}
function dongBo_(force) {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return;
  try {
    const props=PropertiesService.getScriptProperties(), m=trangThai_();
    let cursor=force?null:kiemTra_(m);
    if(cursor) {
      m.cursor=cursor;m.checked=Date.now();
      props.setProperty('TK_MEDIA',JSON.stringify(m));
      return;
    }
    cursor=Drive.Changes.getStartPageToken().startPageToken;
    const result=lapDanhMuc_(list_), rev=Utilities.getUuid();
    const body={rev,groups:result.groups,folders:result.ids};
    const blob=Utilities.newBlob(JSON.stringify(body),'application/json','thu-vien.json');
    // Alternate two private snapshots. Publish the pointer only after a complete write.
    const id=m.spare ? Drive.Files.update({},m.spare,blob,{fields:'id'}).id :
      Drive.Files.create({name:'thu-vien.json',parents:['appDataFolder']},blob,{fields:'id'}).id;
    const next={id,spare:m.id||'',rev,count:result.count,groups:result.groups.length,
      checked:Date.now(),built:Date.now(),cursor,folders:result.ids};
    if(Utilities.newBlob(JSON.stringify(next)).getBytes().length>8800) {
      // When the folder map outgrows one property, check all changes against the snapshot.
      next.folders=[];
    }
    props.setProperty('TK_MEDIA',JSON.stringify(next));
    console.log('Đã cập nhật '+result.count+' tệp.');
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
function doGet() {return json_({ok:true,service:'tk-relax-v1',ready:!!trangThai_().rev});}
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
  cache.put('media:'+token,String(u.username),21600);
  const user={username:u.username,full_name:u.full_name||u.username,role:u.role,status:'active',department:u.department||''};
  for(const field of ['vip_access','family_access','ai_prompt','create_video','ai_video','image_prompt','qr_code','kiem_quy','tinh_tra_gop','app_order']) {
    user[field]=u[field]??u.permissions?.[field];
  }
  return {ok:true,mediaToken:token,user};
}
function doPost(e) {
  try {
    if(!e?.postData || e.postData.contents.length>4096)return json_({ok:false,code:'invalid'});
    const p=JSON.parse(e.postData.contents);
    if(p.action==='login')return json_(dangNhap_(p));
    const cache=CacheService.getScriptCache(), key='media:'+p.token;
    if(typeof p.token!=='string'||!/^[0-9a-f]{64}$/.test(p.token)||!cache.get(key))return json_({ok:false,code:'session'});
    if(p.action==='logout'){cache.remove(key);return json_({ok:true});}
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
