(()=>{
 const $=id=>document.getElementById(id);
 const panel=$('driveWall');
 if(!panel)return;
 // Keep the Drive client dormant until both the owner and server enable it.
 if(panel.dataset.enabled!=='yes'){
   panel.append(document.createTextNode('Album Google Drive chưa bật. Chọn “Trên máy” để lưu ảnh trong trình duyệt này.'));
   return;
 }
 const owner=()=>window.getSavedUser?.()?.username;
 const user=owner();
 const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
 const button=(title,fn)=>{const b=el('button',title);b.onclick=fn;return b};
 const status=el('p',''),help=el('p',''),grid=el('div',''),actions=el('div','');
 status.setAttribute('role','status');actions.className='drive-actions';grid.className='photo-strip';
 const file=document.createElement('input');
 file.type='file';file.multiple=true;file.accept='image/jpeg,image/png,image/webp';file.hidden=true;
 const choose=button('＋ Tải ảnh lên Drive',()=>file.click());
 const refresh=button('Làm mới',()=>load());
 const more=button('Xem thêm',()=>load(grid.childElementCount));
 let shared=false,seq=0,busy=false,ready=false,filter='';
 function identity(){
   return user&&user===owner()&&(sessionStorage.getItem('tk_session_token')||localStorage.getItem('tk_session_token'))
 }
 function check(){
   if(!identity()){
    const link=el('a','Đăng nhập Admin');
    link.href='/login.html?mode=admin';
    panel.replaceChildren(el('p','Album Drive dành cho quản trị viên. Bạn vẫn có thể lưu ảnh ở mục Trên máy.'),link);
    return false
   }
   return true
 }
 async function call(action,params){
  if(!identity())throw Error('Hãy đăng nhập lại.');
  const response=await window.tkToolRequest(action,{...params,owner:user});
  if(!identity()||!response.ok)throw Error(response.error||'Không kết nối được với album.');
  return response
 }
 const dialog=document.createElement('dialog'),full=new Image(),save=el('a','Tải ảnh'),msg=el('p','');
 dialog.id='drivePhoto';dialog.setAttribute('aria-label','Ảnh trên Drive');
 dialog.append(button('Đóng',()=>dialog.close()),save,msg,full);
 document.body.append(dialog);
 let view=0;
 dialog.onclose=()=>{view++;full.removeAttribute('src');save.removeAttribute('href')};
 async function show(item){
  const n=++view;dialog.showModal();save.hidden=true;msg.textContent='Đang mở ảnh…';
  try{
   const data=await call('wall_image',{name:item.name});
   if(view!==n||!dialog.open)return;
   full.src='data:image/jpeg;base64,'+data.image;
   save.href=full.src;save.download=item.name;save.hidden=false;msg.textContent=''
  }catch(e){msg.textContent=e.message}
 }
 function tile(item){
  const date=new Date(item.at).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
  const b=button('',()=>show(item));
  if(item.thumb){const im=new Image();im.alt='Ảnh ngày '+date;im.src=item.thumb;b.append(im)}
  else b.append(el('small','Mở ảnh gốc'));
  b.append(el('span',date));grid.append(b)
 }
 function filters(){return {year:$('yearFilter').value||'all',month:$('monthFilter').value||'all'}}
 async function load(start=0){
   if(!check()||busy||panel.hidden)return;
   const id=++seq,params=filters();
   filter=JSON.stringify(params);
   if(!start)grid.replaceChildren();
   ready=false;choose.disabled=true;more.hidden=true;refresh.disabled=true;
   status.textContent='Đang kết nối Flex-ThienKim…';
   try{
    const data=await call('wall_list',{...params,start});
    if(id!==seq)return;
    shared=data.shared;
    help.textContent=(shared?'Ai có liên kết Drive cũng có thể xem ảnh. ':'Người có quyền thư mục có thể xem ảnh. ')+'Ảnh mới lưu dạng JPEG, cạnh dài tối đa 3.200 px. Ảnh gốc vẫn ở máy.';
    data.items.forEach(tile);more.hidden=grid.childElementCount>=data.total;
    status.textContent=data.total?grid.childElementCount+' / '+data.total+' ảnh':'Chưa có ảnh từ Memory Wall trong khoảng thời gian này.';
    choose.disabled=false;ready=true;
   }catch(e){if(id===seq)status.textContent=e.message}
   finally{if(id===seq)refresh.disabled=false}
 }
 async function jpeg(blob){
   if(!file.accept.split(',').includes(blob.type)||blob.size>25*1024*1024)throw Error('Chọn JPG, PNG hoặc WebP dưới 25 MB.');
   const bitmap=await createImageBitmap(blob);
   const c=document.createElement('canvas'),ctx=c.getContext('2d'),scale=Math.min(1,3200/Math.max(bitmap.width,bitmap.height));
   c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
   for(const q of [.94,.85,.75,.6]){
     const data=c.toDataURL('image/jpeg',q).split(',')[1];
     if(data&&data.length<=5333332)return data
   }
   throw Error('Ảnh quá lớn sau khi nén.')
 }
 const ids=new WeakMap();
 async function upload(files){
   if(!files.length||busy||!ready||!check())return;
   if(!confirm('Tải '+files.length+' ảnh lên Flex-ThienKim? '+(shared?'Ai có liên kết đều xem được.':'Những người có quyền thư mục sẽ xem được.')))return;
   busy=true;choose.disabled=refresh.disabled=more.disabled=true;
   const failed=[];let error='';
   for(const [i,blob] of files.entries()){
    status.textContent='Đang tải '+(i+1)+' / '+files.length+'…';
    try{
     if(!ids.has(blob))ids.set(blob,crypto.randomUUID());
     await call('wall_add',{data:await jpeg(blob),id:ids.get(blob),acceptLink:shared});
    }catch(e){failed.push(blob);error=e.message}
   }
   busy=false;choose.disabled=refresh.disabled=more.disabled=false;
   if(!check())return;
   $('clearFilter').click();
   status.textContent='Đã gửi '+(files.length-failed.length)+' / '+files.length+' ảnh lên Drive. '+error;
   result.textContent=status.textContent;
   retry.hidden=!failed.length;retry.onclick=()=>upload(failed);
 }
 const result=el('p',''),retry=button('Thử lại ảnh lỗi',()=>{});
 result.setAttribute('role','status');
 retry.hidden=more.hidden=choose.disabled=true;
 file.onchange=()=>{const files=Array.from(file.files);file.value='';upload(files)};
 actions.append(choose,refresh,file,retry);
 panel.append(actions,help,result,status,grid,more);
 function open(){
   if(check()&&!ready&&!refresh.disabled)load();
   else if(filter!==JSON.stringify(filters()))load();
 }
 window.addEventListener('open-drive-wall',open);
 window.addEventListener('profile-filter',()=>{if(!panel.hidden)load()});
 window.addEventListener('pageshow',e=>{if(e.persisted&&!panel.hidden)load()});
 addEventListener('storage',()=>{if(user!==owner()){seq++;grid.replaceChildren();dialog.close()}});
 if(!panel.hidden)open();
})();
