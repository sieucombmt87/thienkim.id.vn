/* Shared by the scanner, the local server and Apps Script. */
var TKStock = (function () {
  'use strict';
  const headers = ['Mã siêu thị','Tên siêu thị','Ngành hàng','Nhóm hàng','Mã sản phẩm',
    'Tên sản phẩm','IMEI_1','Trạng thái sản phẩm','Số lượng'];
  const fields = ['store','shop','department','group','sku','name','serial','status','expected'];
  const norm = value => String(value ?? '').normalize('NFC').trim().toUpperCase();
  const scale = 10000;
  const units = n => Math.round(n * scale);
  function check(condition, message) {
    if (!condition) { const error = new Error(message); error.publicMessage = message; throw error; }
  }
  function quantity(value) {
    const s = String(value ?? '').trim().replace(',', '.');
    const n = Number(s);
    check(/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(s) && Math.abs(n) <= 10000000 &&
      Math.abs(n - units(n)/scale) < 1e-9 && (n === 0 || units(n) !== 0),
      'Số lượng không hợp lệ. Dùng tối đa 4 chữ số thập phân.');
    return units(n)/scale;
  }
  function validate(input) {
    check(Array.isArray(input) && input.length && input.length <= 30000, 'Cần từ 1 đến 30.000 dòng tồn kho.');
    const shops = new Map(), serials = new Map(), skus = new Map(), bare = new Map();
    const rows = input.map((item,i) => {
      const row = {};
      const line = Number.isInteger(item.line) ? item.line : i+2;
      fields.forEach((f,j) => {
        if (f === 'expected') {
          try { row[f] = quantity(item[f]); }
          catch (e) { check(false, 'Dòng '+line+' · '+e.message); }
        } else {
          const v = item[f];
          check(typeof v === 'string' && v.length <= 400 && (v.trim() || f === 'serial') && !/[\x00-\x1f]/.test(v),
            'Dòng '+line+' · Kiểm tra cột '+headers[j]+'.');
          row[f] = v.trim();
        }
      });
      const {store,shop,status,department,group,name} = row;
      check(/^[\w-]{1,24}$/.test(store),'Dòng '+line+' · Mã siêu thị không hợp lệ.');
      check(!shops.has(store) || shops.get(store)===shop, 'Mã '+store+' có hai tên siêu thị khác nhau.');
      shops.set(store,shop);
      const sku = norm(row.sku), serial = norm(row.serial);
      const product = JSON.stringify([store,sku]);
      const description = JSON.stringify([department,group,name,!!serial]);
      check(!skus.has(product) || skus.get(product) === description,
        'Dòng '+line+' · Mã hàng không nhất quán về tên, phân nhóm hoặc quản lý IMEI.');
      skus.set(product,description);
      if (serial) {
        check(!serials.has(serial),'Trùng IMEI ở dòng '+serials.get(serial)+' và '+line+'.');
        serials.set(serial,line);
        check(Math.abs(row.expected)<=1 && Number.isInteger(row.expected),'Dòng '+line+' · Sai tồn theo IMEI.');
      } else {
        const key = JSON.stringify([store,sku,norm(status)]);
        check(!bare.has(key),'Mã hàng và trạng thái trùng ở dòng '+bare.get(key)+' và '+line+'.');
        bare.set(key,line);
      }
      row.line = line;
      return row;
    });
    rows.forEach(r=>check(!serials.has(norm(r.sku)), 'Dòng '+r.line+' · Mã sản phẩm trùng một IMEI.'));
    return rows;
  }

  function readSheet(XLSX, bytes) {
    const book = XLSX.read(bytes,{type:'array',sheets:0,cellHTML:false,cellText:true});
    const sheet = book.Sheets[book.SheetNames[0]];
    check(sheet && sheet['!ref'],'Trang tính đầu tiên trống.');
    const range = XLSX.utils.decode_range(sheet['!ref']);
    check(range.e.r <= 30000 && range.e.c < 128,'Trang tính quá lớn. Tách file theo siêu thị.');
    const cell = (r,c)=>sheet[XLSX.utils.encode_cell({r,c})];
    const titles = Array.from({length:range.e.c+1},(_,i)=>norm(cell(0,i)?.v));
    const cols = headers.map(h=>{
      const c=titles.indexOf(norm(h));
      check(c>=0 && c===titles.lastIndexOf(norm(h)), 'Kiểm tra tiêu đề “'+h+'” ở dòng 1.');
      return c;
    });
    const raw = [];
    for (let r=1; r<=range.e.r; r++) {
      const item = {line:r+1};
      cols.forEach((c,j)=>{
        const v=cell(r,c);
        check(!v?.f && v?.t!=='e','Dòng '+(r+1)+' · Cần giá trị gốc ở cột '+headers[j]+'.');
        if ([0,4,6].includes(j) && v?.t==='n') {
          check(Number.isSafeInteger(v.v) && v.v>=0 && String(v.v).length<=15 && /^\d+$/.test(v.w),
            'Dòng '+(r+1)+' · Hãy xuất lại '+headers[j]+' dạng văn bản để giữ nguyên mã.');
          item[fields[j]]=v.w;
        } else item[fields[j]]=String(v?.v ?? '').trim();
      });
      if(fields.some(k=>item[k])) raw.push(item);
    }
    return validate(raw);
  }

  function stockScope(rows){
    check(rows.length>0,'Chọn ít nhất một dòng tồn.');
    const stores=[...new Set(rows.map(r=>r.store))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
    return stores.length===1 ? {store:stores[0],shop:rows[0].shop} :
      {store:stores.join('+'),shop:'Kiểm chung '+stores.length+' siêu thị',stores};
  }
  function selectStock(rows,store,status) {
    const target=norm(status);
    return rows.filter(row=>row.store===store && (!target || norm(row.status)===target));
  }

  function stockByStatus(rows) {
    const groups=new Map();
    for(const row of rows) {
      const key=norm(row.status);
      if(!groups.has(key))groups.set(key,{status:row.status,lines:0,total:0});
      const group=groups.get(key);
      group.lines++;
      group.total+=units(row.expected);
    }
    return Array.from(groups.values()).sort((a,b)=>a.status.localeCompare(b.status,'vi',{numeric:true}));
  }

  // Keep all serial numbers and statuses of a SKU in a single assignment.
  function divisions(rows,count,balanced=false) {
    const skus=new Map(),departments=new Set(),groups=new Map();
    rows.forEach((row,i)=>{
      const sku=norm(row.sku);
      if(!skus.has(sku))skus.set(sku,{sku,department:row.department,group:row.group,ids:[]});
      skus.get(sku).ids.push(i);
      departments.add(row.department);
    });
    check(Number.isInteger(count) && count>=2 && count<=Math.min(10,skus.size),'Chọn từ 2 đến 10 người, không vượt số SKU.');
    for(const item of skus.values()) {
      const k=JSON.stringify([item.department,item.group]);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(item);
    }
    const compare=(a,b)=>a.localeCompare(b,'vi',{numeric:true});
    const list=[...groups.values()].map(g=>g.sort((a,b)=>compare(a.sku,b.sku)));
    if(balanced || list.length===1){
      const ordered=list.sort((a,b)=>compare(a[0].department,b[0].department)||compare(a[0].group,b[0].group)).flat();
      const blocks=[];
      for(let slot=0;slot<count;slot++){
        const chunk=ordered.slice(Math.floor(slot*ordered.length/count),Math.floor((slot+1)*ordered.length/count));
        let block;
        for(const item of chunk){
          const name=item.department+' / '+item.group;
          if(!block || block.name!==name){
            block={name,slot,skus:0,ids:[],first:item.sku,range:item.sku};
            blocks.push(block);
          }
          block.skus++;
          for(const i of item.ids)block.ids.push(i);
          if(block.skus>1)block.range=block.first+' – '+item.sku;
        }
      }
      return blocks;
    }
    while(list.length<count) {
      list.sort((a,b)=>b.length-a.length);
      list.push(list[0].splice(Math.ceil(list[0].length/2)));
    }
    const loads=Array(count).fill(0), pools=new Map(), blocks=[];
    for(const g of list) {
      const key=departments.size>=count?g[0].department:g;
      if(!pools.has(key))pools.set(key,{size:0,parts:[]});
      const pool=pools.get(key);
      pool.size+=g.length;pool.parts.push(g);
    }
    for(const pool of [...pools.values()].sort((a,b)=>b.size-a.size)) {
      const slot=loads.indexOf(Math.min(...loads));
      loads[slot]+=pool.size;
      for(const g of pool.parts)blocks.push({
        name:g[0].department+' / '+g[0].group,slot,skus:g.length,ids:g.flatMap(item=>item.ids),
        range:g[0].sku+(g.length>1?' – '+g[g.length-1].sku:'')
      });
    }
    return blocks.sort((a,b)=>compare(a.name,b.name)||compare(a.range,b.range));
  }

  function index(rows) {
    const codes = new Map(), needsSerial = new Set();
    rows.forEach((row,i)=>{
      const key = norm(row.serial || row.sku);
      if (row.serial) needsSerial.add(norm(row.sku));
      if (!codes.has(key)) codes.set(key,[]);
      codes.get(key).push(i);
    });
    return {codes,needsSerial};
  }
  function lookup(tables, raw) {
    let key=norm(raw);
    if (!tables.codes.has(key) && !tables.needsSerial.has(key))
      key=key.replace(/^(?:IMEI(?:_?1)?|S\/N|SN|SERIAL|SKU)\s*[:=]\s*/,'');
    return {key, ids:tables.codes.get(key)||[], requiresSerial:tables.needsSerial.has(key)};
  }
  function shelfCode(value) {
    const code=typeof value==='string' && value.length<=40 && !/[\x00-\x1f]/.test(value)
      ? norm(value).replace(/[\s‐‑–—-]+/g,'') : '';
    check(/^[\p{L}\p{N}][\p{L}\p{N}._/]{0,39}$/u.test(code),'Nhập mã kệ, ví dụ A01 hoặc KHO/B02.');
    return code;
  }
  function conflict(state,i,shelf) {
    const hits=state.byRow.get(i)||[];
    return shelf ? hits.find(e=>!e.shelf || e.shelf===shelf) : hits[0];
  }
  function summarize(events) {
    const cancelled = new Set(events.filter(e=>e.kind==='undo').map(e=>e.target));
    const byRow = new Map(), active = new Map(), totals = new Map(), last = new Map(), changed = new Set();
    for (const e of events) {
      if(!['count','empty'].includes(e.kind) || cancelled.has(e.id)) continue;
      active.set(e.id,e);
      totals.set(e.row, (totals.get(e.row)||0)+units(e.qty));
      if(!byRow.has(e.row))byRow.set(e.row,[]);
      byRow.get(e.row).push(e);
      last.set(e.row,e);
      if(e.changed) changed.add(e.row);
    }
    return {cancelled,active,byRow,totals,last,changed,closed:events.some(e=>e.kind==='close')};
  }
  function outcome(row,i,state) {
    if(row.expected<0 || state.changed.has(i)) return 'review';
    if(!state.last.has(i)) return 'unseen';
    const delta=state.totals.get(i)-units(row.expected);
    return delta===0?'ok':delta>0?'over':'short';
  }
  function staff(random) {
    return Array.from({length:20},(_,i)=>({name:'NV'+String(i+1).padStart(2,'0'),key:random()}));
  }
  function pilot(random) {
    const rows=Array.from({length:1000},(_,i)=>{
      const id=String(i+1).padStart(4,'0');
      return {store:'001',shop:'Siêu thị mẫu',department:'Bộ phận '+String(1+Math.floor(i/100)).padStart(2,'0'),
        group:'Kệ '+(1+Math.floor(i%100/25)),sku:'TK'+id,name:'Sản phẩm mẫu '+id,serial:'',status:'Mới',expected:1};
    });
    const team=staff(random);
    return {request:random(),action:'create',store:'001',shop:rows[0].shop,label:'THỬ · 1.000 SKU · kiểm chung',rows,shared:true,team};
  }
  return {shelfCode,conflict,stockScope,staff,pilot,headers,fields,norm,check,validate,quantity,units,scale,readSheet,selectStock,stockByStatus,divisions,index,lookup,summarize,outcome};
})();
if(typeof module!=='undefined') module.exports=TKStock;
