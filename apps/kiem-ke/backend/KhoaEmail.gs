function kiemTraQuyenGuiThu() {
  if(MailApp.getRemainingDailyQuota()<1)throw Error('Đã hết hạn mức gửi thư.');
  console.log('Có thể gửi thư khôi phục.');
}
function guiMaDoiKhoaQuaEmail() {
  return khoiPhucKho_({action:'requestRecovery'});
}
function khoiPhucKho_(p) {
  const db=googleDb_(),check=TKStock.check;
  return db.lock(()=>{
    const current=db.get('admin'),now=Date.now();
    check(current,'Kho chưa được thiết lập.');
    const rec=db.get('managerRecovery');
    const active=rec && rec.email===true && rec.bound===current && rec.until>now;
    if(p.action==='resetManager'){
      const error='Mã không đúng, đã hết hạn hoặc đã dùng. Kiểm tra email mới nhất.';
      check(typeof p.replacement==='string' && /^[a-f0-9]{32}$/.test(p.replacement),'Kiểm tra khóa mới.');
      check(active && rec.tries<5 && typeof p.code==='string' && /^[0-9]{8}$/.test(p.code),error);
      if(googleHash_(p.code)!==rec.proof){
        rec.tries++;
        db.put('managerRecovery',rec);
        return {ok:false,error:rec.tries>=5?'Đã sai 5 lần. Đợi mã hết hạn rồi yêu cầu mã mới.':error};
      }
      const next=googleHash_(p.replacement);
      check(next!==current,'Vui lòng chọn khóa khác khóa hiện tại.');
      db.put('admin',next);
      db.remove('managerRecovery');
      return {ok:true,rotated:true};
    }
    check(p.action==='requestRecovery','Yêu cầu không hợp lệ.');
    const to=PropertiesService.getScriptProperties().getProperty('inventoryRecoveryEmail');
    check(to && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(to),'Chưa cấu hình inventoryRecoveryEmail.');
    if(active)return {ok:true,sent:false,exhausted:rec.tries>=5,seconds:Math.ceil((rec.until-now)/1000)};
    const history=(db.get('recoveryMailTimes')||[]).filter(t=>now-t<86400000);
    check(history.length<10,'Đã đạt giới hạn email trong 24 giờ. Vui lòng thử lại sau.');
    const code=String(parseInt(googleRandom_().slice(0,12),16)%100000000).padStart(8,'0');
    db.put('managerRecovery',{email:true,bound:current,proof:googleHash_(code),until:now+600000,tries:0});
    db.put('recoveryMailTimes',history.concat(now));
    try {
      MailApp.sendEmail(to,'Thiên Kim · Mã khôi phục kiểm kê',
        'Mã đổi khóa quản lý của bạn là '+code+'.\n\nMã dùng một lần trong 10 phút. Mở https://thienkim.id.vn/apps/kiem-ke/?chung=1#ma-email rồi nhập mã và tự đặt khóa mới.\n\nKhông chia sẻ mã này. Nếu bạn không yêu cầu đổi khóa, hãy bỏ qua thư. Khóa hiện tại vẫn giữ nguyên.');
    } catch(e) {
      if(rec)db.put('managerRecovery',rec);
      else db.remove('managerRecovery');
      db.put('recoveryMailTimes',history);
      return {ok:false,error:'Chưa gửi được thư. Hãy kiểm tra quyền gửi email hoặc hạn mức Google.'};
    }
    return {ok:true,sent:true,seconds:600};
  });
}
