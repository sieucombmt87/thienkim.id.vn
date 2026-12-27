if('serviceWorker' in navigator && location.protocol==='https:'){
 navigator.serviceWorker.register('/sw.js').catch(()=>{});
 const button=document.querySelector('#installApp');
 if(button&&!matchMedia('(display-mode: standalone)').matches&&!navigator.standalone){
  let promptEvent;
  button.hidden=false;
  addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();promptEvent=ev});
  addEventListener('appinstalled',()=>button.hidden=true);
  button.onclick=async()=>{
    if(!promptEvent)return alert('iPhone hoặc iPad: mở bằng Safari, chọn Chia sẻ → Thêm vào màn hình chính. Trên Chrome hoặc Edge, mở trình đơn và chọn Cài đặt ứng dụng nếu có.');
    await promptEvent.prompt();
    await promptEvent.userChoice;
    promptEvent=null;
  };
 }
}
