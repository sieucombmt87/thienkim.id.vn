// Standalone Apps Script project. Never add this doPost to the login project.
function setupInventory() {
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('admin')) throw new Error('Đã có khóa. Không thay đổi khóa cũ.');
  const key=googleRandom_();
  props.setProperty('stockJoin',googleRandom_());
  props.setProperty('admin',JSON.stringify(googleHash_(key)));
  console.log('Lưu riêng khóa quản lý kiểm kê: '+key);
  const trial=stockService(googleDb_(),Object.assign(TKStock.pilot(googleRandom_),{key}));
  if(!trial.ok)throw new Error('Đã tạo khóa. Tạo ca mẫu từ trang Quản lý.');
  console.log('Bảng theo dõi mẫu: '+trial.session.sheetUrl);
}
// Only run from the owner's Apps Script editor. This does not change the current key.
function taoMaDoiKhoa() {
  const db=googleDb_();
  const result=db.lock(()=>{
    const current=db.get('admin');
    if(!current)throw Error('Chưa thiết lập quản lý kiểm kê.');
    const code=googleRandom_();
    db.put('managerRecovery',{bound:current,proof:googleHash_(code),until:Date.now()+600000});
    return {ok:true,code};
  });
  if(!result.ok)throw Error('Đang bận. Thử lại sau.');
  console.log('Mã đổi khóa dùng một lần trong 10 phút. Giữ riêng mã này. '+result.code);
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
    allowRotation:true,
    sheetUrl:m=>'https://docs.google.com/spreadsheets/d/'+m.location+'/edit',
    join:props.getProperty('stockJoin'), hash:googleHash_,
    staffNames:m=>{
      const summary=SpreadsheetApp.openById(m.location).getSheetByName('TongHop');
      TKStock.check(summary,'Không thấy tab TongHop.');
      return summary.getRange(4,1,m.team.length,2).getValues().map((pair,i)=>{
        TKStock.check(Number(pair[0])===i+1,'Giữ nguyên cột STT trên TongHop.');
        return String(pair[1]??'').trim();
      });
    },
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
      if(m.door){
        stock.insertColumnsAfter(10,3);
        stock.getRange(1,11,1,3).setValues([['Đã kiểm','Chênh lệch','Dòng nguồn']]);
        stock.getRange(2,13,rows.length,1).setValues(rows.map(r=>[r.line]));
        stock.setColumnWidths(11,3,138);
      }
      const log=ss.insertSheet('NhatKy');
      const header=['JSON',m.shared?'Thời gian VN':'Thời gian UTC','User','Thao tác',
        'Mã quét','Số lượng','Trạng thái thực','Ghi chú','Mã lượt','Lượt bị hủy'];
      if(m.shared){
        header.push('Còn hiệu lực','Số QR','Dòng tồn gốc','Mã siêu thị','Trạng thái gốc');
        if(m.door)header.push('Vị trí kệ','Cách vào ca');
        m.logVersion=2;
      }
      log.getRange(1,1,1,header.length).setValues([header]);
      log.setFrozenRows(1);
      log.hideColumns(1);
      if(m.shared){
        ss.setSpreadsheetLocale('en_US');
        ss.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
        const summary=ss.insertSheet('TongHop',0);
        const data=[
          ['MÃ SIÊU THỊ', 'DÒNG TỒN', 'ĐÃ KIỂM', 'CÒN LẠI', 'SỐ LƯỢNG ĐẾM'],
          [safe(m.store),m.size,'=COUNTIF(NhatKy!K2:K,"count")+COUNTIF(NhatKy!K2:K,"empty")','=B2-C2','=SUMIF(NhatKy!K2:K,"count",NhatKy!F2:F)'],
          [m.door?'STT':'SỐ QR','NHÂN VIÊN','DÒNG ĐÃ ĐẾM','SỐ LƯỢNG','NGOÀI DANH SÁCH']
        ];
        m.team.forEach((person,i)=>{
          const ref='A'+(i+4);
          data.push([i+1,safe(person.name),
            '=COUNTIFS(NhatKy!L2:L,'+ref+',NhatKy!K2:K,"count")',
            '=SUMIFS(NhatKy!F2:F,NhatKy!L2:L,'+ref+',NhatKy!K2:K,"count")',
            '=COUNTIFS(NhatKy!L2:L,'+ref+',NhatKy!D2:D,"exception")']);
        });
        if(m.door){
          data[1][2]='=COUNT(TonGoc!K2:K)';
          data[2][2]='LƯỢT ĐẾM';
          stock.getRange(2,11,1,2).setValues([[
            '=IF(COUNT(NhatKy!M2:M)=0,"",ARRAYFORMULA(IFNA(VLOOKUP(M2:M,QUERY(NhatKy!F2:M,"select Col8,sum(Col1) where Col8 is not null and (Col6 = \'count\' or Col6 = \'empty\') group by Col8 label sum(Col1) \'\'",0),2,FALSE),"")))',
            '=ARRAYFORMULA(IF(ISNUMBER(K2:K),ROUND(K2:K-I2:I,4),""))'
          ]]);
        }
        summary.getRange(2,1).setNumberFormat('@');
        summary.getRange(4,2,m.team.length,1).setNumberFormat('@');
        summary.getRange(1,1,data.length,5).setValues(data);
        summary.setFrozenRows(3);
        if(m.door && m.cloud){
          const url='https://thienkim.id.vn/apps/kiem-ke/#join='+m.id+'.'+m.door+'&cloud='+m.cloud+'&chung=1';
          summary.getRange(data.length+2,1,4,2).setValues([
            ['Link quét chung',url],['Chỉ gửi link cho nhân viên','Điền tên ở cột B, giữ nguyên STT. Chỉ gửi QR cho người kiểm.'],
            ['Kỳ kiểm',safe(m.label)],
            ['Tạo lúc (giờ VN)',new Date(Date.parse(m.time)+7*3600000).toISOString().slice(0,19).replace('T',' ')]
          ]);
        }
        summary.setColumnWidths(1,5,174);summary.setColumnWidth(2,248);
        log.setColumnWidths(2,m.door?16:14,155);log.setColumnWidth(2,200);log.setColumnWidth(8,250);
        stock.setColumnWidths(1,9,165);stock.setColumnWidth(6,300);
        for(const [sheet,row,width] of [[summary,1,5],[summary,3,5],[stock,1,m.door?13:10],[log,1,m.door?17:15]]){
          sheet.getRange(row,1,1,width).setBackground('#edf0f2').setFontWeight('bold');
        }
        ss.setActiveSheet(summary);
      }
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
          const time=m.shared?new Date(Date.parse(e.time)+7*3600000).toISOString().slice(0,19).replace('T',' '):e.time;
          const a=[JSON.stringify(e),time,e.user,e.kind,e.code||'',e.qty??'',
            e.actual||'',e.note||'',e.id,e.target||''].map(safe);
          if(m.shared){
            const r=n+2;
            // An undo is a new row. Let Sheets recalculate without updating any previous record.
            a.push('=IF(COUNTIF(J$2:J,I'+r+')>0,"undo",D'+r+')',e.slot==null?'':e.slot+1,e.line??'');
          }
          if(m.logVersion===2)a.push(safe(e.store||''),safe(e.sourceStatus||''));
          if(m.logVersion===2)log.getRange(n+2,14,1,2).setNumberFormat('@');
          if(m.door){
            a.push(safe(e.shelf||''),e.access||'');
            log.getRange(n+2,16).setNumberFormat('@');
          }
          log.getRange(n+2,5).setNumberFormat('@');
          log.getRange(n+2,1,1,a.length).setValues([a]);
        }
      };
    }
  };
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ok:true,service:'TK-Inventory',teamVersion:1,sharedLimit:20,oneLink:true,shelves:true,periods:true}))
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
