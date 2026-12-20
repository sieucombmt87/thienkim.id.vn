/* In Apps Script, load core.js and this file alongside Google.gs. */
function stockService(db, p) {
  const C = typeof module !== 'undefined' ? require('../core') : TKStock;
  const {check,norm} = C;
  const text = (v,max,label)=>{
    check(typeof v==='string' && v.trim() && v.length<=max && !/[\x00-\x1f]/.test(v), 'Kiểm tra '+label+'.');
    return v.trim();
  };
  const deny = 'Không tìm thấy đợt kiểm kê của siêu thị này.';
  const key = text(p.key,100,'liên kết kiểm kê. Hãy quét lại QR chung');
  if(p.action==='rotateManager'){
    check(db.allowRotation===true && /^[a-f0-9]{32}$/.test(key) &&
      typeof p.replacement==='string' && /^[a-f0-9]{32}$/.test(p.replacement) && key!==p.replacement,
      'Kiểm tra khóa hiện tại hoặc mã đổi khóa.');
    return db.lock(()=>{
      const old=db.get('admin'), proof=db.hash(key), recovery=db.get('managerRecovery');
      check(old && (proof===old || (recovery && recovery.bound===old && proof===recovery.proof && Date.now()<recovery.until)),
        'Khóa hoặc mã đổi khóa không đúng hoặc đã hết hạn.');
      const next=db.hash(p.replacement);
      check(next!==old,'Hãy tạo khóa mới.');
      db.put('admin',next);
      db.remove('managerRecovery');
      return {ok:true,rotated:true};
    });
  }
  const manager = db.hash(key)===db.get('admin');
  const ticket=/^([a-f0-9]{10})\.([a-f0-9]{32})$/.exec(key);
  let member,slot=-1,door=false;
  // The original slot is immutable. A name is a snapshot from the manager's sheet.
  const staffFor=m=>{
    const labels=db.staffNames?db.staffNames(m):m.team.map(person=>person.name);
    const unique=new Set([norm('Quản lý')]);
    const staff=[];
    labels.forEach((label,index)=>{
      if(!label.trim())return;
      const name=text(label,80,'tên nhân viên ở TongHop');
      check(!unique.has(norm(name)) && !/^[=+@'-]/.test(name),'Tên bị trùng hoặc không hợp lệ ở TongHop B'+(index+4)+'.');
      unique.add(norm(name));staff.push({slot:index,name});
    });
    return staff;
  };
  if(ticket) {
    const m=db.get('session:'+ticket[1]);
    // A shared door is valid for one shift only. A private badge remains fixed to one name.
    door=!!m?.shared && m.door===ticket[2];
    check(!p.id || p.id===ticket[1],deny);
    if(door && p.action==='roster'){
      check(!m.closed,'Đợt đã chốt. Hãy xin liên kết ca mới.');
      const staff=staffFor(m);
      check(staff.length,'Quản lý cần điền tên nhân viên trong TongHop cột B.');
      return {ok:true,staff,names:staff.map(person=>person.name),session:{shelves:true,
        id:m.id,store:m.store,shop:m.shop,time:m.time,size:m.size,label:m.label,scope:m.scope,shared:true,
        ...(m.stores?{stores:m.stores}:{})
      }};
    }
    if(door && m.closed){
      if(p.action==='sync')return {ok:true,closed:true,events:[]};
      check(false,'Đợt đã chốt. Hãy xin liên kết ca mới.');
    }
    if(door) {
      if(Number.isInteger(p.slot))slot=p.slot;
      else slot=staffFor(m).find(person=>person.name===p.user)?.slot ?? -1;
      check(slot>=0 && slot<m.team.length,'Danh sách đã đổi. Tải lại trang và chọn đúng tên.');
    }else slot=m?.team?.findIndex(person=>person.key===ticket[2]) ?? -1;
    check(slot>=0 && (!p.id || p.id===ticket[1]),deny);
    member=m.team[slot];
  }
  check(manager || member || (db.join && key===db.join),'Liên kết đã thay đổi. Hãy quét lại QR trên máy chủ.');
  let user = manager ? 'Quản lý' : member ? member.name : text(p.user,100,'User');
  let id=member?ticket[1]:p.id;
  if(!manager && !member && p.action==='identify') {
    const latest=db.list().filter(m=>m.store===p.store).sort((a,b)=>b.time.localeCompare(a.time))[0];
    check(latest,deny);
    id=latest.id;
  }
  const ok = data=>Object.assign({ok:true},data);
  const info = m=>({
    id:m.id,store:m.store,shop:m.shop,time:m.time,size:member?member.size:m.size,label:m.label,scope:m.scope||'',
    ...(m.shared?{shared:true}:{}),...(m.stores?{stores:m.stores}:{}),
    ...(m.door?{shelves:true,closed:!!m.closed}:{}),...(manager && m.door?{door:m.door}:{}),
    ...(manager && db.sheetUrl && m.location?{sheetUrl:db.sheetUrl(m)}:{}),
    ...(manager && m.team?{team:m.team}:{}),...(member?{assigned:member.name}:{})
  });
  const safe = f=>db.lock(f);
  if(manager && p.action==='list') return ok({teamVersion:1,sharedLimit:20,oneLink:true,join:db.join,sessions:db.list().map(info).sort((a,b)=>b.time.localeCompare(a.time))});
  if(manager && p.action==='create') {
    let rows = C.validate(p.rows);
    let team;
    const shared=p.shared===true;
    if(shared){
      check(Array.isArray(p.team) && p.team.length>=2 && p.team.length<=20 && p.slots==null,
        'Kiểm chung cần 2–20 QR riêng và không chia dòng.');
      const names=new Set([norm('Quản lý')]),keys=new Set();
      team=p.team.map(person=>{
        const name=text(person.name,40,'tên nhân viên');
        check(!names.has(norm(name)) && !/^[=+@'-]/.test(name),'Dùng mã nhân viên khác nhau, bắt đầu bằng chữ hoặc số.');
        check(typeof person.key==='string' && /^[a-f0-9]{32}$/.test(person.key) && !keys.has(person.key),'Mỗi người cần một QR khác nhau.');
        names.add(norm(name));keys.add(person.key);
        return {name,key:person.key,size:rows.length};
      });
    }else if(p.team!=null){
      check(Array.isArray(p.team) && p.team.length>=2 && p.team.length<=10,'Cần từ 2 đến 10 nhân viên.');
      const buckets=p.team.map(()=>[]), owners=new Map();
      check(Array.isArray(p.slots) && p.slots.length===rows.length,'Thiếu phân công.');
      rows.forEach((row,i)=>{
        const ix=p.slots[i],sku=norm(row.sku);
        check(Number.isInteger(ix) && ix>=0 && ix<buckets.length,'Dòng tồn chưa có người phụ trách.');
        check(!owners.has(sku) || owners.get(sku)===ix,'Không thể chia một SKU cho hai người.');
        owners.set(sku,ix); buckets[ix].push(row);
      });
      const names=new Set(),keys=new Set();
      let offset=0;
      team=p.team.map((person,i)=>{
        const name=text(person.name,40,'tên nhân viên'),size=buckets[i].length;
        check(size>0 && !names.has(norm(name)),'Mỗi người phải có việc và tên riêng.');
        check(typeof person.key==='string' && /^[a-f0-9]{32}$/.test(person.key) && !keys.has(person.key),'Lỗi cấp phiếu riêng.');
        names.add(norm(name));keys.add(person.key);
        const item={name,key:person.key,size,offset};
        offset+=size;
        return item;
      });
      rows=buckets.flat();
    }
    const door=p.door||'';
    if(door)check(shared && typeof door==='string' && /^[a-f0-9]{32}$/.test(door) && team.every(t=>t.key!==door),
      'Liên kết của ca không hợp lệ.');
    const identity=C.stockScope(rows);
    const stores=identity.stores;
    check(!stores || (shared && stores.length<=20),'Chọn kiểm chung khi nhập nhiều siêu thị.');
    check(p.store===identity.store && p.shop===identity.shop,'Dữ liệu không khớp siêu thị đã xác nhận.');
    const label=text(p.label,65,'tên đợt');
    const scope=p.scope ? text(p.scope,400,'trạng thái cần kiểm') : '';
    check(!scope || rows.every(row=>norm(row.status)===norm(scope)),'Tồn kho có dòng ngoài trạng thái đã chọn.');
    const seed=text(p.request,64,'mã yêu cầu');
    return safe(()=>{
      const id=db.hash('import:'+seed).slice(0,10);
      const old=db.get('session:'+id);
      if(old) {
        check(old.seed===seed && (old.door||'')===door && !!old.shared===shared && old.store===p.store && old.label===label && (old.scope||"")===scope && JSON.stringify(old.team)===JSON.stringify(team),'Trùng mã đợt. Thử lại.');
        return ok({session:info(old)});
      }
      const m={id,seed,team,shared,door,stores,store:p.store,shop:p.shop,label,scope,time:new Date().toISOString(),size:rows.length};
      if(door && p.cloud){
        check(typeof p.cloud==='string' && /^[a-zA-Z0-9_-]{10,180}$/.test(p.cloud),'Địa chỉ Web App không hợp lệ.');
        m.cloud=p.cloud;
      }
      m.location=db.create(m,rows);
      db.put('session:'+id,m);
      return ok({session:info(m)});
    });
  }
  check(typeof id==='string' && /^[a-f0-9]{10}$/.test(id),deny);
  const meta=db.get('session:'+id);
  check(meta && p.store===meta.store,deny);
  check(!meta.team || manager || member,'Đợt phân công cần mã QR riêng của nhân viên.');
  function identity() {
    if(!meta.door)return {};
    const staff=staffFor(meta);
    if(manager)return {staff,shelves:true};
    const current=staff.find(person=>person.slot===slot);
    const renamed=!current || ((door || p.action!=='identify') && p.user!==current.name);
    if(renamed && p.action==='sync')return {identityChanged:true};
    check(!renamed,'Tên trên Sheet đã thay đổi. Tải lại và chọn đúng tên trước khi ghi.');
    user=current.name;
    return {shelves:true,slot};
  }
  if(p.action==='identify') {
    const data=identity();
    return ok({session:{...info(meta),...(member?{assigned:user}:{})},user,...data});
  }
  check(p.shop===meta.shop,'Hãy xác nhận đúng tên siêu thị.');
  // A worker has private row numbers and a private event cursor.
  const open=()=>{
    const full=db.open(meta);
    // Shared shifts use the same row numbers and log for every QR.
    if(!member || meta.shared)return full;
    const offset=member.offset;
    let length;
    return {
      rows:()=>full.rows().slice(offset,offset+member.size),
      row:i=>Number.isInteger(i) && i>=0 && i<member.size?full.row(offset+i):null,
      events:after=>{
        const all=full.events(0);
        length=all.length;
        return all.filter(e=>e.slot===slot || e.kind==='close').slice(after)
          .map(e=>e.row===undefined?e:{...e,row:e.row-offset});
      },
      append:event=>{
        const global={...event,slot};
        if(event.row!==undefined)global.row+=offset;
        full.append(global,length);
      }
    };
  };
  if(p.action==='load' || p.action==='sync') {
    const data=identity();
    if(data.identityChanged)return ok({...data,events:[]});
    const repo=open();
    const after=p.action==='load'?0:p.after;
    check(Number.isSafeInteger(after) && after>=0,'Sai vị trí đồng bộ.');
    const events=repo.events(after);
    return ok({...data,events,after,user,rows:p.action==='load'?repo.rows():undefined});
  }
  check(manager ? ['undo','empty','close'].includes(p.action) : ['count','exception'].includes(p.action),
    'Tài khoản không có quyền thực hiện.');
  // Only the server decides acceptance. A single append commits each mutation.
  return safe(()=>{
    if(meta.door && member)identity();
    const repo=open();
    const row=['count','empty'].includes(p.action) && Number.isInteger(p.row) && p.row>=0 && p.row<meta.size
      ? repo.row(p.row) : null;
    const events=repo.events(0);
    const state=C.summarize(events);
    check(Number.isSafeInteger(p.after) && p.after>=0 && p.after<=events.length,'Vị trí đồng bộ không hợp lệ.');
    const request=text(p.request,64,'mã lượt');
    check(/^[a-f0-9]{24,64}$/.test(request),'Mã lượt không hợp lệ.');
    const shelf=meta.door && p.action==='count' && row && !row.serial ? C.shelfCode(p.shelf) : '';
    const previous=events.find(e=>e.id===request);
    if(previous) {
      check(previous.user===user && previous.kind===p.action && (previous.shelf||'')===shelf &&
        (!meta.door || !member || previous.slot===slot) &&
        (p.action!=='count' || (previous.row===p.row && previous.qty===p.qty &&
          previous.actual===p.actual && norm(previous.code)===norm(p.code))) &&
        (p.action!=='empty' || previous.row===p.row) &&
        (p.action!=='exception' || previous.code===p.code) &&
        (p.action!=='undo' || previous.target===p.target),'Mã lượt đã dùng cho thao tác khác.');
      return ok({event:previous,replay:true,cancelled:state.cancelled.has(previous.id),after:p.after,events:events.slice(p.after)});
    }
    check(!state.closed,'Đợt đã chốt. Không thể ghi thêm.');
    const event={id:request,kind:p.action,user,time:new Date().toISOString()};
    if(p.action==='count') {
      check(row && (meta.stores?meta.stores.includes(row.store):row.store===meta.store && row.shop===meta.shop) && norm(p.code)===norm(row.serial||row.sku),
        'Mã không đúng với dòng tồn hoặc siêu thị.');
      const actual=text(p.actual,100,'trạng thái thực tế');
      const qty=C.quantity(p.qty);
      check(typeof p.qty==='number' && qty>0 && qty===p.qty && (!row.serial || qty===1),'Số đếm không hợp lệ.');
      // Validate under the same lock as the append, even for stale mobile clients.
      const first=meta.shared && C.conflict(state,p.row,shelf);
      if(first){
        return {ok:false,code:'duplicate',error:'Đã kiểm bởi '+first.user,first,after:p.after,events:events.slice(p.after)};
      }
      if(row.serial && state.last.get(p.row)?.kind==='count') {
        return {ok:false,code:'duplicate',error:'Trùng IMEI',first:state.last.get(p.row)};
      }
      const before=state.totals.get(p.row)||0;
      const exceeds=before+C.units(qty)>C.units(row.expected);
      if(exceeds && p.confirmTotal!==before) {
        return {ok:false,code:'over',error:'Vượt tồn hoặc tồn âm. Xác nhận số thực đếm.',before};
      }
      const changed=actual!==row.status;
      const note=changed || exceeds ? text(p.note,180,'ghi chú chênh lệch') : '';
      if(shelf)event.shelf=shelf;
      Object.assign(event,{row:p.row,code:row.serial||row.sku,qty,actual,changed,note});
    } else if(p.action==='empty') {
      check(row && !state.last.has(p.row),'Đã có lượt trên dòng này. Đồng bộ lại.');
      Object.assign(event,{row:p.row,code:row.serial||row.sku,qty:0,
        actual:'Không tìm thấy',note:text(p.note,180,'lý do xác minh hết hàng')});
    } else if(p.action==='exception') {
      const code=text(p.code,180,'mã ngoài danh sách');
      const hit=C.lookup(C.index(repo.rows()),code);
      check(!hit.ids.length && !hit.requiresSerial,'Mã này có trong đợt. Hãy kiểm tra lại.');
      Object.assign(event,{code,note:text(p.note,180,'mô tả hàng cần kiểm tra')});
    } else if(p.action==='undo') {
      check(state.active.has(p.target),'Lượt này đã hủy hoặc không tồn tại.');
      event.target=p.target;
      event.note=text(p.note,180,'lý do hủy');
    } else {
      check(p.after===events.length,'Vừa có lượt mới. Đồng bộ rồi xác nhận chốt lại.');
    }
    if(meta.shared && row){event.line=row.line;event.store=row.store;event.sourceStatus=row.status;}
    if(meta.shared && member)event.slot=slot;
    if(meta.door && member)event.access=door?'Chọn tên':'QR riêng';
    if(meta.team && !meta.shared && manager && event.kind!=='close') {
      event.slot=event.kind==='undo' ? state.active.get(event.target).slot :
        meta.team.findIndex(a=>event.row>=a.offset && event.row<a.offset+a.size);
    }
    repo.append(event,events.length);
    if(event.kind==='close' && meta.door)db.put('session:'+id,{...meta,closed:true});
    return ok({event,after:p.after,events:events.slice(p.after).concat(event)});
  });
}
if(typeof module!=='undefined') module.exports=stockService;
