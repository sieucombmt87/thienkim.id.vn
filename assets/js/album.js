(async()=>{
 const $=id=>document.getElementById(id);
 const owner=()=>window.getSavedUser?.()?.username;
 const namespace=()=>owner()?'user:'+owner():'guest';
 const scope=namespace();
 const viewerUser=await window.tkProfileViewer;
 if(scope!==namespace()||owner()&&viewerUser?.username!==owner()){
   const link=document.createElement('a');link.href='/login.html';link.textContent='Đăng nhập lại để xem ảnh trên máy';
   $('album').replaceChildren(link);return
 }
 let anniversary=new URLSearchParams(location.search).get('anniversary')==='1';
 const now=new Date(), today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 $('album').innerHTML=`<div class="album-tools"><button id="addPhotos" type="button">＋ Thêm ảnh</button>
 <label>Ngày kỷ niệm <input type="date" id="memoryDate" min="1900-01-01" max="${today}" value="${today}"></label>
 <input hidden type="file" multiple accept="image/jpeg,image/png,image/webp" id="photos">
 <p>Chọn ảnh từ điện thoại hoặc máy tính. Ảnh lưu trong trình duyệt này, người dùng chung máy có thể xem.</p></div>
 <p role="status" id="albumStatus"></p><div id="albumGrid"></div>`;
  const gallery=$('memoryWall'),album=$('album');
 const bar=document.createElement('div');
 bar.id='wallModes';
 album.before(bar);

 const parts=[[album,'Ảnh trên máy'],[gallery,'Theo tháng']];
 function show(node){
  for(const [el] of parts)el.hidden=el!==node;
  for(const b of bar.children)b.setAttribute('aria-pressed',String(b.dataset.target===node.id));

 }
 for(const [el,title] of parts){
  const b=document.createElement('button');b.textContent=title;b.dataset.target=el.id;b.onclick=()=>show(el);bar.append(b)
 }
 const rewind=document.createElement('button');
 rewind.textContent='Ngày này năm ấy';
 rewind.onclick=()=>{anniversary=!anniversary;show(album);draw()};
 bar.append(rewind);
 bar.addEventListener('click',e=>{if(e.target!==rewind&&anniversary){anniversary=false;draw()}});
 show(album);


 const viewer=document.createElement('dialog');
 viewer.id='albumViewer';viewer.setAttribute('aria-label','Xem ảnh');
 viewer.innerHTML='<button id="hidePicture">Đóng</button> <a id="downloadPhoto">Tải ảnh</a> <button id="removePhoto">Xóa ảnh</button><img alt=""><p></p>';
 document.body.append(viewer);
 const report=s=>$('albumStatus').textContent=s;
 const db=new Promise((resolve,reject)=>{
  const req=indexedDB.open('tk-memories',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('pictures',{keyPath:'id',autoIncrement:true}).createIndex('owner','owner');
  req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
 });
 async function run(action){
  if(scope!==namespace())throw Error('Tài khoản đã đổi. Hãy tải lại trang.');
  const conn=await db;
  return new Promise((resolve,reject)=>{
   const tx=conn.transaction('pictures',action?'readwrite':'readonly'),store=tx.objectStore('pictures');
   const req=action?action(store):store.index('owner').getAll(scope);
   tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);
  })
 }
 let urls=[],chosen;
 function reset(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('albumGrid').replaceChildren()}
 async function draw(){
  try{
   const rows=await run();reset();
   const matches=rows.filter(r=>window.tkOnThisDay(r,new Date()));
   rewind.hidden=!matches.length&&!anniversary;
   rewind.setAttribute('aria-pressed',String(anniversary));
   if(anniversary)bar.firstChild.setAttribute('aria-pressed','false');
   rows.sort((a,b)=>a.when-b.when);

   const y=$('yearFilter').value||'all',m=$('monthFilter').value||'all';
   for(const row of rows.reverse()){
    const date=new Date(row.when);
    if(anniversary?!window.tkOnThisDay(row,new Date()):y!=='all'&&Number(y)!==date.getFullYear()||m!=='all'&&Number(m)!==date.getMonth()+1)continue;
    const b=document.createElement('button'),im=new Image(),label=document.createElement('span');
    im.loading='lazy';im.alt=row.name;im.src=URL.createObjectURL(row.thumb);urls.push(im.src);
    label.textContent=date.toLocaleDateString('vi-VN');b.append(im,label);
    b.onclick=()=>{
     chosen=row;
     const url=URL.createObjectURL(row.blob);
     viewer.querySelector('img').src=url;$('downloadPhoto').href=url;$('downloadPhoto').download=row.name;
     viewer.querySelector('p').textContent=row.name+' · '+label.textContent;viewer.showModal()
    };
    $('albumGrid').append(b)
   }
   report(urls.length+(anniversary?' ảnh vào ngày này các năm trước':' ảnh trên máy này')+(urls.length<rows.length?' · Bấm Xóa lọc để xem tất cả':''))
  }catch{report('Không mở được album. Kiểm tra quyền lưu dữ liệu của trình duyệt.')}
 }
 viewer.onclose=()=>{URL.revokeObjectURL($('downloadPhoto').href);chosen=null};
 $('hidePicture').onclick=()=>viewer.close();
 $('removePhoto').onclick=async()=>{
  if(!chosen||!confirm('Xóa ảnh này khỏi album trên máy?'))return;
  try{await run(s=>s.delete(chosen.id));viewer.close();await draw()}catch{alert('Không xóa được ảnh. Hãy tải lại trang.')}
 };
 $('addPhotos').onclick=()=>{
   if(!$('memoryDate').value||!$('memoryDate').reportValidity()){report('Chọn ngày kỷ niệm hợp lệ.');return}
   $('photos').click()
 };
 $('photos').onchange=async e=>{
  const day=$('memoryDate').value;
  if(!day||!$('memoryDate').reportValidity()){e.target.value='';report('Chọn ngày kỷ niệm hợp lệ.');return}
  if(!day||day>today||day<'1900-01-01')return;
  const when=new Date(day+'T12:00:00').getTime();
  const files=Array.from(e.target.files);e.target.value='';$('addPhotos').disabled=true;
  let ok=0;
  for(const [i,blob] of files.entries()){
   report('Đang lưu '+(i+1)+' / '+files.length);
   try{
    if(!['image/jpeg','image/png','image/webp'].includes(blob.type)||blob.size>25*1024*1024)continue;
    const image=await createImageBitmap(blob);
    const canvas=document.createElement('canvas'),ratio=Math.min(1,500/Math.max(image.width,image.height));
    canvas.width=Math.max(1,image.width*ratio);canvas.height=Math.max(1,image.height*ratio);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
    const thumb=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.83));if(!thumb)continue;
    await run(s=>s.add({owner:scope,when,name:blob.name,blob,thumb}));ok++
   }catch{}
  }
  anniversary=false;show(album);$('addPhotos').disabled=false;$('yearFilter').value=$('monthFilter').value='all';if(typeof TK_FILTER!=='undefined'){TK_FILTER={year:'all',month:'all'};renderAll()}await draw();
  report('Đã lưu '+ok+'/'+files.length+' ảnh theo ngày kỷ niệm.'+(ok<files.length?' Kiểm tra định dạng, giới hạn 25 MB mỗi ảnh và dung lượng máy.':''))
 };
 for(const id of ['yearFilter','monthFilter','clearFilter'])$(id).addEventListener(id==='clearFilter'?'click':'change',()=>{anniversary=false;if(!album.hidden)show(album);queueMicrotask(draw)});
 addEventListener('storage',()=>{if(scope!==namespace()){viewer.close();reset();location.reload()}});
 addEventListener('pageshow',e=>{if(e.persisted||scope!==namespace())location.reload()});
 draw()
})();
