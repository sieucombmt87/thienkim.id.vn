(()=>{
 const themes=[
 ['portal','Thiên Hà','0b1026','191c38','fff6ed','ffd496','c2acff',22],
 ['suong','Giọt Sương','c6eff6','e5fcff','05394c','00617a','287488',34],
 ['hoa','Hoa Mơ','f7deec','fff3fa','48203f','8f3266','754ba2',28],
 ['moc','Mộc','f6ddc5','fff3df','492d22','88411f','336554',26],
 ['cucquang','Cực Quang','101229','22223e','f4f7ff','57f4ea','dfa4ff',16],
 ['lam','Lam Hồ','dbeaf6','f4faff','163452','205583','644777',20],
 ['ngoc','Bạch Ngọc','e4e1df','f8f7f4','392f2e','74511d','51586e',14],
 ['keo','Kẹo Nắng','f7e8cb','fff7e9','202652','b22e1e','006659',32],
 ['nhung','Nhung Rêu','071913','103429','fff5dd','8befa4','ffdc9f',36],
 ['sac','Tán Sắc','dce8ff','f5f2ff','202856','4931ad','a92d69',24],
 ['nhatthuc','Nhật Thực','080b10','14171d','fff8eb','ffc763','e6bb78',12]
 ];
 const root=document.documentElement;
 const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
 function owner(){try{return JSON.parse(read('tk_user_session'))?.username||''}catch{return ''}}
 const key=()=> 'tk.skin.'+(owner()?'user:'+owner():'guest');
 const active=()=>themes.find(t=>t[0]===(read(key())||read('tk.skin.guest')))||themes[0];
 const url=id=>id==='portal'?'/assets/images/portal.webp':'/assets/skins/'+id+'.webp';
 function set([id,name,bg,card,ink,accent,alt,r]){
  root.dataset.skin=id;
  for(const [k,v] of Object.entries({bg,card,ink,accent,alt}))root.style.setProperty('--ks-'+k,'#'+v);
  root.style.setProperty('--ks-art','url('+url(id)+')');
  root.style.setProperty('--ks-r',r+'px');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content','#'+bg);
 }
 set(active());
 document.addEventListener('DOMContentLoaded',()=>{
  if(document.body.hasAttribute('data-kim-tool')){addEventListener('pageshow',()=>set(active()));addEventListener('storage',()=>set(active()));return}
  const launcher=document.createElement('button'),box=document.createElement('dialog');
  launcher.id='skinOpen'; launcher.type='button';launcher.setAttribute('aria-label','Chọn giao diện');
  launcher.innerHTML='<i></i><span>Giao diện</span>';
  box.id='skinBox';box.setAttribute('aria-labelledby','skinTitle');
  box.innerHTML='<form method="dialog"><button aria-label="Đóng">×</button></form><strong id="skinTitle">Chọn giao diện</strong><p>Chọn để áp dụng ngay. Lựa chọn được lưu theo tài khoản trên trình duyệt này.</p><div></div><p role="status"></p>';
  document.body.append(box);
  const nav=document.querySelector('.universe header,.tools header nav,.kim-admin header nav');
  if(nav)nav.insertBefore(launcher,nav.querySelector("#enter")||nav.lastElementChild);else document.body.append(launcher);
  const update=()=>{
   const t=active();set(t);launcher.title=t[1];
   box.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.choice===t[0])));
  };
  launcher.onclick=()=>{
   if(!box.querySelector('[data-choice]'))for(const t of themes){
    const b=document.createElement('button');b.dataset.choice=t[0];b.innerHTML='<img alt="" src="'+url(t[0])+'"><span>'+t[1]+'</span>';
    b.onclick=()=>{try{localStorage.setItem(key(),t[0]);update();box.close()}catch{set(t);box.lastChild.textContent='Không lưu được trên thiết bị này.'}};
    box.querySelector('div').append(b)
   }
   update();box.showModal()
  };
  addEventListener('storage',e=>{if(e.key===key()||e.key==='tk_user_session')update()});
  addEventListener('pageshow',update);
  update()
 });
})();
