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
 const url=id=>id==='portal'?'/assets/images/portal.webp':'/assets/skins/'+id+'.webp?v=studio28';
 function set([id,name,bg,card,ink,accent,alt,r]){
  root.dataset.skin=id;
  for(const [k,v] of Object.entries({bg,card,ink,accent,alt}))root.style.setProperty('--ks-'+k,'#'+v);
  root.style.setProperty('--ks-art','url('+url(id)+')');
  root.style.setProperty('--ks-r',r+'px');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content','#'+bg);
 }
 const cached=()=>themes.find(t=>t[0]===read(key()))||themes[0];
 const preview=id=>id==='portal'?url(id):'/assets/skins/'+id+'-mini.webp';
 const hasSession=()=>{
  try{return !!(owner()&&(sessionStorage.getItem('tk_session_token')||read('tk_session_token'))&&window.tkToolRequest&&typeof apiVipRequest==='function')}
  catch{return false}
 };
 set(cached());
 document.addEventListener('DOMContentLoaded',()=>{
  const tool=document.body.hasAttribute('data-kim-tool');
  const launcher=document.createElement('button'),box=document.createElement('dialog');
  launcher.id='skinOpen';launcher.type='button';launcher.setAttribute('aria-label','Chọn giao diện');
  launcher.innerHTML='<i></i><span>Giao diện</span>';
  box.id='skinBox';box.setAttribute('aria-labelledby','skinTitle');
  box.innerHTML='<form method="dialog"><button aria-label="Đóng">×</button></form><strong id="skinTitle">Chọn giao diện</strong><p id="skinInfo"></p><div></div><p role="status"></p>';
  const notice=document.createElement('div');
  notice.id='skinNotice';notice.setAttribute('role','status');notice.hidden=true;
  document.body.append(notice);
  if(!tool){
   document.body.append(box);
   const nav=document.querySelector('.universe header,.tools header nav,.kim-admin header nav,.portrait-nav');
   if(nav?.classList.contains('portrait-nav'))nav.append(launcher);
   else if(nav)nav.insertBefore(launcher,nav.querySelector("#enter")||nav.lastElementChild);
   else document.body.append(launcher);
  }
  let timer,serial=0,queue=Promise.resolve(),busy=0,lastRead=0;
  function say(message){
   clearTimeout(timer);notice.textContent=message;notice.hidden=false;
   timer=setTimeout(()=>notice.hidden=true,4200)
  }
  function update(t=cached()){
   set(t);launcher.title=t[1];
   box.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.choice===t[0])));
  }
  function save(t){
   const user=owner(),slot=key(),request=++serial;
   try{localStorage.setItem(slot,t[0])}catch{say('Trình duyệt đang chặn lưu giao diện.')}
   update(t);box.close();
   if(!hasSession())return say(t[1]+(user?' · Đăng nhập lại để đồng bộ':' · Đã chọn trên máy này'));
   busy++;say('Đang lưu '+t[1]+'…');
   queue=queue.then(async()=>{
    if(user!==owner()||request!==serial)return;
    const data=await window.tkToolRequest('skin_set',{owner:user,skin:t[0]});
    if(user!==owner()||request!==serial)return;
    if(!data.ok||data.skin!==t[0])throw Error();
    lastRead=Date.now();
    say(t[1]+' · Đã đồng bộ tài khoản')
   }).catch(()=>{if(request===serial)say('Chỉ lưu trên máy. Đăng nhập lại và chọn lại để đồng bộ.')}).finally(()=>busy--);
  }
  async function sync(){
   if(!hasSession()||busy||Date.now()-lastRead<30000||document.hidden)return;
   const user=owner(),request=++serial;
   lastRead=Date.now();
   try{
    const res=await window.tkToolRequest('skin_get',{owner:user});
    if(request!==serial||owner()!==user||!res.ok)return;
    const t=themes.find(t=>t[0]===res.skin);
    if(t){if(read(key())!==t[0])localStorage.setItem(key(),t[0]);update(t)}
    else if(res.skin===''&&read(key()))save(cached());
   }catch{}
  }
  launcher.onclick=()=>{
   box.querySelector('#skinInfo').textContent=hasSession()?'Chọn một cảnh để áp dụng cho tài khoản trên các thiết bị.':'Lưu trên trình duyệt này. Đăng nhập để đồng bộ giữa các thiết bị.';
   if(!box.querySelector('[data-choice]'))for(const t of themes){
    const b=document.createElement('button');b.dataset.choice=t[0];b.innerHTML='<img alt="" src="'+preview(t[0])+'"><span>'+t[1]+'</span>';
    b.onclick=()=>save(t);box.querySelector('div').append(b)
   }
   update();box.showModal()
  };
  addEventListener('storage',e=>{if(e.key===key()||e.key==='tk_user_session'){serial++;update()}});
  addEventListener('pageshow',()=>{update();sync()});
  document.addEventListener('visibilitychange',sync);
  update();sync();
 });
})();
