// Chỉ chủ dự án chạy trong trình biên tập. Không xuất hàm này qua doPost.
function guiMaDoiKhoaQuaEmail() {
  const to=PropertiesService.getScriptProperties().getProperty('inventoryRecoveryEmail');
  if(!to || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(to))
    throw Error('Cần đặt inventoryRecoveryEmail thành một địa chỉ email của chủ kho.');
  const db=googleDb_();
  const result=db.lock(()=>{
    const current=db.get('admin');
    if(!current)throw Error('Chưa thiết lập quản lý kiểm kê.');
    const previous=db.get('managerRecovery'),code=googleRandom_();
    db.put('managerRecovery',{bound:current,proof:googleHash_(code),until:Date.now()+600000});
    try {
      MailApp.sendEmail(to,'Thiên Kim · Mã đổi khóa quản lý kiểm kê',
        'Mã dùng một lần trong 10 phút\n\n'+code+'\n\n'+
        'Vào trang quản lý kiểm kê, chọn Đổi hoặc quên khóa và dán mã. Lưu khóa mới vào trình quản lý mật khẩu rồi xác nhận.\n'+
        'Nếu bạn không yêu cầu đổi khóa, hãy bỏ qua thư này. Không gửi mã cho người khác.');
    } catch(error) {
      if(previous)db.put('managerRecovery',previous);
      else db.remove('managerRecovery');
      throw Error('Chưa gửi được thư. Hãy kiểm tra quyền gửi thư và hạn mức của Google.');
    }
    return {ok:true};
  });
  if(!result.ok)throw Error('Đang bận. Thử lại sau.');
  console.log('Đã gửi mã đổi khóa đến email của chủ kho. Mã dùng một lần trong 10 phút.');
}
