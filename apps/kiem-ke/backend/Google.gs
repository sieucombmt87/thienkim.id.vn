// Standalone Apps Script project. Never add this doPost to the login project.
function setupInventory() {
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('admin')) throw new Error('Đã có khóa. Không thay đổi khóa cũ.');
  const key=googleRandom_();
  props.setProperty('stockJoin',googleRandom_());
  props.setProperty('admin',JSON.stringify(googleHash_(key)));
  console.log('Lưu riêng khóa quản lý kiểm kê: '+key);
}
function googleRandom_() { return Utilities.getUuid().replace(/-/g,''); }
function googleHash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8)
    .map(n=>('0'+((n+256)%256).toString(16)).slice(-2)).join('');
}
function googleDb_() {
  const props=PropertiesService.getScriptProperties();
  const safe=v=>typeof v==='string' && /^[=+\-@']/.test(v) ? "'"+v : v;
  return {
    join:props.getProperty('stockJoin'), hash:googleHash_,
    get:k=>JSON.parse(props.getProperty(k)||'null'),
    put:(k,v)=>props.setProperty(k,JSON.stringify(v)),
    remove:k=>props.deleteProperty(k),
    list:()=>{
      const all=props.getProperties();
      return Object.keys(all).filter(k=>k.startsWith('session:')).map(k=>JSON.parse(all[k]));
    },
    lock:fn=>{
      const lock=LockService.getScriptLock();
      if(!lock.tryLock(20000)) return {ok:false,retry:true,error:'Máy chủ bận. Gửi lại cùng lượt.'};
      try { const result=fn(); SpreadsheetApp.flush(); return result; }
      finally { lock.releaseLock(); }
    },
    create:(m,rows)=>{
      const ss=SpreadsheetApp.create('Kiểm kê '+m.store+' · '+m.label+' · '+m.id,rows.length+1,10);
      const stock=ss.getSheets()[0].setName('TonGoc');
      const data=rows.map(r=>TKStock.fields.map(k=>safe(r[k])).concat(JSON.stringify(r)));
      stock.getRange(1,1,rows.length+1,8).setNumberFormat('@');
      stock.getRange(1,1,rows.length+1,10).setValues([TKStock.headers.concat('JSON')].concat(data));
      stock.setFrozenRows(1);
      stock.hideColumns(10);
      const log=ss.insertSheet('NhatKy');
      log.getRange(1,1,1,10).setValues([['JSON','Thời gian UTC','User','Thao tác',
        'Mã quét','Số lượng','Trạng thái thực','Ghi chú','Mã lượt','Lượt bị hủy']]);
      log.setFrozenRows(1);
      log.hideColumns(1);
      SpreadsheetApp.flush();
      return ss.getId();
    },
    open:m=>{
      const ss=SpreadsheetApp.openById(m.location);
      const stock=ss.getSheetByName('TonGoc');
      const log=ss.getSheetByName('NhatKy');
      return {
        rows:()=>stock.getRange(2,10,m.size,1).getValues().map(a=>JSON.parse(a[0])),
        row:i=>JSON.parse(stock.getRange(2+i,10).getValue()),
        events:after=>{
          const n=log.getLastRow()-1;
          TKStock.check(n>=after,'Nhật ký không nhất quán. Hãy mở lại đợt.');
          if(n===after) return [];
          // Only cache immutable, completed blocks. The tail always comes from Sheets.
          const cache=CacheService.getScriptCache(), block=64;
          const prefix='log:'+m.location+':', keys=[];
          for(let i=after;i+block<=n;i+=block) keys.push(prefix+i);
          const found=keys.length ? cache.getAll(keys) : {};
          const events=[];
          for(let i=after;i<n;i+=block) {
            const key=prefix+i;
            if(found[key]) { events.push(...JSON.parse(found[key])); continue; }
            const data=log.getRange(i+2,1,n-i,1).getValues().map(a=>JSON.parse(a[0]));
            for(let j=0;j+block<=data.length;j+=block) {
              const part=JSON.stringify(data.slice(j,j+block));
              if(part.length<30000) cache.put(prefix+(i+j),part,21600);
            }
            return events.concat(data);
          }
          return events;
        },
        append:(e,n)=>{
          if(log.getMaxRows()<n+2) log.insertRowsAfter(log.getMaxRows(),1000);
          const a=[JSON.stringify(e),e.time,e.user,e.kind,e.code||'',e.qty||'',
            e.actual||'',e.note||'',e.id,e.target||''].map(safe);
          log.getRange(n+2,5).setNumberFormat('@');
          log.getRange(n+2,1,1,a.length).setValues([a]);
        }
      };
    }
  };
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ok:true,service:'TK-Inventory',teamVersion:1}))
    .setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  let result;
  try {
    TKStock.check(e.postData.length<=10000000,'Dữ liệu quá lớn. Tách file theo siêu thị.');
    result=stockService(googleDb_(),JSON.parse(e.postData.contents));
  } catch(err) {
    result={ok:false,error:err.publicMessage||'Chưa xác nhận từ Google Sheets. Thử lại cùng lượt.',retry:!err.publicMessage};
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
