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
  const manager = db.hash(key)===db.get('admin');
  check(manager || (db.join && key===db.join),'Liên kết đã thay đổi. Hãy quét lại QR trên máy chủ.');
  const user = manager ? 'Quản lý' : text(p.user,100,'User');
  let id=p.id;
  if(!manager && p.action==='identify') {
    const latest=db.list().filter(m=>m.store===p.store).sort((a,b)=>b.time.localeCompare(a.time))[0];
    check(latest,deny);
    id=latest.id;
  }
  const ok = data=>Object.assign({ok:true},data);
  const info = m=>({id:m.id,store:m.store,shop:m.shop,time:m.time,size:m.size,label:m.label,scope:m.scope||""});
  const safe = f=>db.lock(f);
  if(manager && p.action==='list') return ok({join:db.join,sessions:db.list().map(info).sort((a,b)=>b.time.localeCompare(a.time))});
  if(manager && p.action==='create') {
    const rows = C.validate(p.rows);
    check(rows.every(r=>r.store===p.store && r.shop===p.shop),'Dữ liệu không khớp siêu thị đã xác nhận.');
    const label=text(p.label,65,'tên đợt');
    const scope=p.scope ? text(p.scope,400,'trạng thái cần kiểm') : '';
    check(!scope || rows.every(row=>norm(row.status)===norm(scope)),'Tồn kho có dòng ngoài trạng thái đã chọn.');
    const seed=text(p.request,64,'mã yêu cầu');
    return safe(()=>{
      const id=db.hash('import:'+seed).slice(0,10);
      const old=db.get('session:'+id);
      if(old) {
        check(old.seed===seed && old.store===p.store && old.label===label && (old.scope||"")===scope,'Trùng mã đợt. Thử lại.');
        return ok({session:info(old)});
      }
      const m={id,seed,store:p.store,shop:p.shop,label,scope,time:new Date().toISOString(),size:rows.length};
      m.location=db.create(m,rows);
      db.put('session:'+id,m);
      return ok({session:info(m)});
    });
  }
  check(typeof id==='string' && /^[a-f0-9]{10}$/.test(id),deny);
  const meta=db.get('session:'+id);
  check(meta && p.store===meta.store,deny);
  if(p.action==='identify') return ok({session:info(meta),user});
  check(p.shop===meta.shop,'Hãy xác nhận đúng tên siêu thị.');
  if(p.action==='load' || p.action==='sync') {
    const repo=db.open(meta);
    const after=p.action==='load'?0:p.after;
    check(Number.isSafeInteger(after) && after>=0,'Sai vị trí đồng bộ.');
    const events=repo.events(after);
    return ok({events,after,user,rows:p.action==='load'?repo.rows():undefined});
  }
  check(manager ? ['undo','empty','close'].includes(p.action) : ['count','exception'].includes(p.action),
    'Tài khoản không có quyền thực hiện.');
  // Only the server decides acceptance. A single append commits each mutation.
  return safe(()=>{
    const repo=db.open(meta);
    const row=['count','empty'].includes(p.action) && Number.isInteger(p.row) && p.row>=0 && p.row<meta.size
      ? repo.row(p.row) : null;
    const events=repo.events(0);
    const state=C.summarize(events);
    check(Number.isSafeInteger(p.after) && p.after>=0 && p.after<=events.length,'Vị trí đồng bộ không hợp lệ.');
    const request=text(p.request,64,'mã lượt');
    check(/^[a-f0-9]{24,64}$/.test(request),'Mã lượt không hợp lệ.');
    const previous=events.find(e=>e.id===request);
    if(previous) {
      check(previous.user===user && previous.kind===p.action &&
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
      check(row && row.store===meta.store && row.shop===meta.shop && norm(p.code)===norm(row.serial||row.sku),
        'Mã không đúng với dòng tồn hoặc siêu thị.');
      const actual=text(p.actual,100,'trạng thái thực tế');
      const qty=C.quantity(p.qty);
      check(typeof p.qty==='number' && qty>0 && qty===p.qty && (!row.serial || qty===1),'Số đếm không hợp lệ.');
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
    repo.append(event,events.length);
    return ok({event,after:p.after,events:events.slice(p.after).concat(event)});
  });
}
if(typeof module!=='undefined') module.exports=stockService;
