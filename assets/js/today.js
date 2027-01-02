(()=>{
 'use strict';
 const $=id=>document.getElementById(id), stories=window.kimLetters;
 const dayKey=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
 const dateLabel=d=>d.toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'});
 const slot=()=>user?'user:'+user.username:'guest';
 const key=()=> 'tk.desk.1.'+slot();
 const get=(k,fallback={})=>{try{return JSON.parse(localStorage.getItem(k))||fallback}catch{return fallback}};
 const put=(k,value)=>{try{localStorage.setItem(k,JSON.stringify(value));return true}catch{return false}};
 const make=(tag,s)=>{const n=document.createElement(tag);n.textContent=s;return n};
 const days=[['1-1','Chúc mừng năm mới!'],['14-2','Ngày của yêu thương'],['8-3','Mừng ngày 8 tháng 3'],['30-4','Mừng ngày thống nhất'],['1-5','Chúc bạn một ngày thảnh thơi'],['1-6','Vui Tết Thiếu nhi!'],['2-9','Mừng Quốc khánh!'],['20-10','Mừng ngày Phụ nữ Việt Nam'],['20-11','Một lời tri ân thầy cô'],['24-12','Đêm Giáng sinh an lành'],['25-12','Giáng sinh vui vẻ!'],['31-12','Hẹn nhau năm tới!']];
 function festival(d){
  const day=d.getDate(),month=d.getMonth()+1;
  const match=(a,b)=>Number(a)===day&&Number(b)===month;
  if(!prefs.privateHome&&match(prefs.day,prefs.month))return 'Mừng sinh nhật'+(name()?', '+name():'')+'!';
  if(!prefs.privateHome&&match(prefs.specialDay,prefs.specialMonth))return prefs.occasion;
  try{
   const chinese=new Intl.DateTimeFormat('en-u-ca-chinese',{day:'numeric',month:'numeric',timeZone:'Asia/Ho_Chi_Minh'});
   if(chinese.resolvedOptions().calendar==='chinese'){
    const parts=Object.fromEntries(chinese.formatToParts(new Date(d.getFullYear(),month-1,day,12)).map(t=>[t.type,t.value]));
    if(parts.month==='1'&&+parts.day<=3)return 'Chúc mừng năm mới!';
    if(parts.month==='8'&&parts.day==='15')return 'Trung thu trăng tròn';
   }
  }catch{}
  return days.find(x=>x[0]===day+'-'+month)?.[1]
 }
 const seasons=['xuân','hạ','thu','đông'];
 const greetings=['Đêm dịu êm','Chào buổi sáng','Chào buổi trưa','Chào buổi chiều','Chào buổi tối'];
 const choiceIndexes=[3,5]; // Each label is followed by its ending in kimLetters.
 const periods=['night','morning','noon','afternoon','evening'];
 let user=null,prefs={},items=[],lastStamp='',storyId=0,now,period=0,faceTimer,bubbleTimer,epoch=0,verified=false;
 const name=()=>prefs.nickname||String(user?.full_name||'').trim().split(/\s+/).pop().slice(0,22);
 const today=()=>Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
 function face(mode){
  $('kimFace').src=mode==='camera'?'/assets/images/portrait.webp':'/assets/images/kim-'+mode+'.webp'
 }
 function paint(force=false){
  now=new Date();const hour=now.getHours();
  period=hour<5||hour>=22?0:hour<11?1:hour<14?2:hour<18?3:4;
  const stamp=dayKey(now)+'/'+period;
  if(!force&&lastStamp===stamp)return;
  lastStamp=stamp;
  const season=(Math.floor((now.getMonth()+10)/3))%4;
  storyId=today()%stories.length;
  const occasion=festival(now),day=dayKey(now);
  const root=document.documentElement;
  root.dataset.period=periods[period];root.dataset.season=season;
  root.toggleAttribute('data-celebrate',!!occasion);
  root.toggleAttribute('data-still',!!prefs.quiet);
  $('dayLabel').textContent=dateLabel(now)+'  ·  Mùa '+seasons[season];
  const alias=prefs.privateHome?'':name();
  $('hello').textContent=occasion||(alias?greetings[period]+', '+alias+'!':greetings[period]+'!');
  $('hello').classList.toggle('long',$('hello').textContent.length>23);
  const row=stories[storyId],kept=savedEnding(day);
  $('welcome').textContent=kept?'Bạn đã giữ tấm thiệp “'+row[0]+'”. Hẹn bạn ngày mai với lá thư mới.':row[2];
  $('storyPaths').hidden=!!kept;
  $('openLetter').querySelector('span').textContent=kept?'Thiệp hôm nay':row[0];
  $('openLetter').setAttribute('aria-label',(kept?'Thiệp hôm nay':'Thư hôm nay')+' · '+row[0]);
  choiceIndexes.forEach((n,i)=>{
   const button=$('storyPaths').children[i];
   button.textContent=row[n];
   button.onclick=()=>letter(storyId,day,n+1)
  });
  $('kim').title=stories[storyId][0];
  clearTimeout(faceTimer);face(period===0?'night':period===1?'wave':'camera');
  const atmosphere=document.querySelector('.weather');atmosphere.replaceChildren();
  for(let i=0;i<18;i++){
   const dot=make('i','');dot.style.cssText='left:'+((i*37+11)%100)+'%;animation-delay:-'+(i*2.7)+'s;animation-duration:'+(10+i%8)+'s;--size:'+(4+i%5)+'px';
   atmosphere.append(dot)
  }
 }
 let surprise=0;
 $('kim').onclick=()=>{
   const lines=['Nếu được giữ lại một phút hôm nay, bạn chọn phút nào?','Thử tìm một thứ cùng màu với chiếc áo của mình nhé!','Cười lên nào. Một, hai, ba… tách!','Ngày mai mình sẽ có một lá thư khác cho bạn.','Đoán xem ai đang nhớ bạn? Thử gọi cho người đó nhé.'];
   const i=(today()+surprise++)%lines.length;
   face(i===2?'camera':surprise%2?'wave':'night');
   $('bubble').textContent=lines[i];$('bubble').hidden=false;
   clearTimeout(bubbleTimer);clearTimeout(faceTimer);
   bubbleTimer=setTimeout(()=>$('bubble').hidden=true,5100);
   faceTimer=setTimeout(()=>face(period===0?'night':period===1?'wave':'camera'),5300)
 };
 const action=(label,fn)=>{const b=make('button',label);b.type='button';b.onclick=fn;return b};
 function letterHeading(row,date){
  $('letterTitle').textContent=row[0];$('letterDate').textContent='Thiên Kim gửi bạn  ·  '+date.split('-').reverse().join('/');
  $('letterScene').style.backgroundImage='url('+(row[1]==='portal'?'/assets/images/portal.webp':'/assets/skins/'+row[1]+'.webp?v=studio28')+')';
 }
 function letter(id,date,ending){
  const row=stories[id];if(!row)return;
  letterHeading(row,date);
  const choices=$('choices');choices.replaceChildren();
  const saved=prefs.cards?.[date];$('footnote').textContent='';
  if(ending===4||ending===6){
   $('story').textContent=row[ending];
   const kept=saved?.id===id&&saved.end===ending;
   choices.append(action(kept?'Bỏ khỏi hộp thiệp':'Giữ thiệp này',()=>{
    if(!verified&&getSavedUser()){$('footnote').textContent=$('personal').disabled?'Đang kiểm tra tài khoản. Đợi một chút rồi bấm Giữ thiệp này.':'Đăng nhập lại để lưu vào đúng Góc riêng.';return}
    if(prefs.cards?.[date]&&!kept&&!saved){letter(id,date,ending);return}
    const cards={...prefs.cards};
    if(kept)delete cards[date];else cards[date]={id,end:ending};
    if(!put(key(),{...prefs,cards})){ $('footnote').textContent='Không đủ bộ nhớ để lưu.';return }
    prefs.cards=cards;paint(true);
    if(date!==dayKey(now))moments();
    letter(id,date,ending);
    $('footnote').textContent=kept?'Đã bỏ khỏi hộp thiệp.':'Đã lưu trong Góc riêng trên máy này.'
   }),action('Chọn lại',()=>letter(id,date)));
   if(!kept&&saved)$('footnote').textContent='Giữ đoạn kết này sẽ thay thiệp trước của cùng ngày.'
  }else{
   $('story').textContent=row[2];
   for(const n of choiceIndexes)choices.append(action(row[n],()=>letter(id,date,n+1)));
   $('footnote').textContent='Chọn một hướng để đọc tiếp.'
  }
  if(!$('letter').open)$('letter').showModal();
  choices.firstChild.focus({preventScroll:true})
 }
 // A shared browser's guest collection never determines the public preview.
 function savedEnding(day){
  if(!verified||prefs.privateHome||getSavedUser()?.username!==user?.username)return;
  const card=prefs.cards?.[day];
  if(card?.id===storyId&&[4,6].includes(card.end))return card.end
 }
 $('openLetter').onclick=()=>letter(storyId,dayKey(now),savedEnding(dayKey(now)));
 $('letter').addEventListener('close',()=>{
  if(!$('letter').open&&$('letter').classList.contains('past')){
   $('letter').classList.remove('past');
   $('letterTitle').textContent='';$('letterDate').textContent='';$('letterScene').style.backgroundImage='';
   $('choices').replaceChildren();$('story').textContent='';$('footnote').textContent=''
  }
  if($('storyPaths').hidden&&document.activeElement===document.body)$('openLetter').focus({preventScroll:true})
 });
 for(const d of document.querySelectorAll('dialog.paper'))d.querySelector('.close').onclick=()=>d.close();
 const form=$('custom'),f=form.elements;
 for(const [field,limit] of [['day',31],['specialDay',31],['month',12],['specialMonth',12]]){
  const title=limit===31?'Ngày':'Tháng';
  f[field].add(new Option(title,''));
  for(let n=1;n<=limit;n++)f[field].add(new Option(title+' '+n,n))
 }
 $('personal').onclick=()=>{
  if(getSavedUser()&&!verified)return location.assign('/login.html');
  $('customError').textContent='';
  $('privacy').textContent=(user?'Cài đặt của tài khoản này':'Cài đặt cho khách')+' lưu trên trình duyệt này. Người dùng chung máy có thể xem. Chỉ giao diện màu được đồng bộ khi đăng nhập.';
  f.pin.length=1;for(const item of items)f.pin.add(new Option(item.title,item.key));
  $('pinLabel').hidden=!items.length;
  for(const field of form.querySelectorAll('[name]')){
   if(field.type==='checkbox')field.checked=!!prefs[field.name];
   else field.value=prefs[field.name]||''
  }
  const collection=$('collection');collection.replaceChildren();
  for(const {date,card} of savedCards()){
   collection.append(action(date.split('-').reverse().join('/')+' · '+stories[card.id][0],()=>{$('space').close();letter(card.id,date,card.end)}))
  }
  if(!collection.childElementCount)collection.textContent='Chọn một đoạn kết trên trang chủ rồi bấm Giữ thiệp này.';
  $('space').showModal()
 };
 form.onsubmit=e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(form));
  const valid=(d,m)=>!d&&!m||!!d&&!!m&&new Date(2024,m-1,+d).getMonth()===m-1;
  if(!valid(data.day,data.month)||!valid(data.specialDay,data.specialMonth)||!!data.occasion.trim()!==!!data.specialDay){
   $('customError').textContent='Kiểm tra ngày, tháng và tên kỷ niệm. Bạn có thể để trống cả nhóm.';return
  }
  const next={...prefs,...data,nickname:data.nickname.trim(),occasion:data.occasion.trim(),quiet:f.quiet.checked,privateHome:f.privateHome.checked};
  if(!items.length)next.pin=prefs.pin||'';
  if(!put(key(),next)){$('customError').textContent='Không thể lưu trên trình duyệt này.';return}
  prefs=next;$('space').close();paint(true);moments()
 };
 function tile(label,title,href){
  const a=make('a','');a.href=href;
  a.append(make('small',label),make('strong',title),make('span','↗'));$('moments').append(a);$('moments').hidden=false
 }
 // Keys use local calendar dates without zero padding. Reject invalid dates and incomplete cards.
 function savedCards(){
  const list=[];
  for(const [date,card] of Object.entries(prefs.cards||{})){
   if(!Number.isInteger(card?.id)||!stories[card.id]||![4,6].includes(card.end))continue;
   const [y,m,d]=date.split('-').map(Number),stamp=new Date(y,m-1,d);
   if(dayKey(stamp)===date)list.push({date,stamp,card})
  }
  return list.sort((a,b)=>b.stamp-a.stamp)
 }
 function cardShortcut(){
  if(user.status!=='active')return;
  const cutoff=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const owner=user.username,cards=savedCards().filter(entry=>entry.stamp<cutoff);
  if(!cards.length)return;
  const {date,stamp,card}=cards[0];
  const yesterday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1);
  const label=stamp.getTime()===yesterday.getTime()?'Đọc lại thiệp hôm qua':'Thiệp ngày '+date.split('-').reverse().join('/');
  const button=action('',()=>read(0));
  button.id='pastCard';button.setAttribute('aria-haspopup','dialog');
  const icon=make('span','✉');icon.setAttribute('aria-hidden','true');
  button.append(make('small',label),make('strong',stories[card.id][0]),icon);
  $('moments').append(button);$('moments').hidden=false;
  function read(i){
   const entry=cards[i],dialog=$('letter');
   const sameOwner=verified&&user?.username===owner&&getSavedUser()?.username===owner;
   const current=sameOwner&&get(key()),saved=current?.cards?.[entry.date];
   if(!button.isConnected||!saved||current.privateHome||saved.id!==entry.card.id||saved.end!==entry.card.end){
    dialog.close();button.remove();return
   }
   const row=stories[saved.id];
   letterHeading(row,entry.date);
   dialog.classList.add('past');
   $('story').replaceChildren(row[2],make('strong',row[saved.end-1]),row[saved.end]);
   $('footnote').textContent='Thiệp '+(i+1)+' / '+cards.length+' · Đã giữ trên trình duyệt này';
   const choices=$('choices');choices.replaceChildren();
   if(i+1<cards.length)choices.append(action('← Cũ hơn',()=>read(i+1)));
   if(i>0)choices.append(action('Mới hơn →',()=>read(i-1)));
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
   dialog.querySelector('.close').focus({preventScroll:true})
  }
 }
 async function moments(){
  if(refreshPending)return;
  const version=++epoch,area=$('moments');
  area.replaceChildren();area.hidden=true;area.style.minHeight='';
  const badge=$('roleBadge');
  badge.classList.toggle('hidden',!verified||!!prefs.privateHome);
  if(verified){
   const admin=user.capabilities?.admin===true;
   const label=admin?make('a','Về trang quản trị ↗'):make('span',user.full_name||user.username);
   if(admin)label.href='/admin/';
   badge.replaceChildren(label)
  }
  if(prefs.privateHome)return;
  const when=festival(now);
  if(when&&(!getSavedUser()||verified))tile('Hôm nay','Lưu một kỷ niệm','me/#memories');
  if(!verified||!user||getSavedUser()?.username!==user.username)return;
  const path=a=>'apps/'+(a.path||a.key)+'/';
  const stamp=Date.now();
  const last=[...items].sort((a,b)=>b.last-a.last).find(a=>
   a.key!=='doc-truyen'&&a.count>0&&Number.isSafeInteger(a.last)&&a.last>0&&a.last<=stamp);
  const pin=items.find(a=>a.key===prefs.pin);
  const likely=pin||items.find(a=>a.key!==last?.key&&a.count>1&&a.key!=='doc-truyen');
  if(pin)tile(pin===last?'Lần trước bạn đang… · Đã ghim':'Đã ghim',pin.title,path(pin));
  if(last&&pin!==last)tile('Lần trước bạn đang…',last.title,path(last));
  if(likely&&!pin)tile('Thường mở',likely.title,path(likely));
  const media=items.find(a=>a.key==='doc-truyen');
  if(media)for(const recent of window.tkResume?.list(user.username)||[]){
   const time=Math.floor(recent.pos/60)+':'+String(recent.pos%60).padStart(2,'0');
   const hint=recent.read?'Đọc tiếp · Chương '+(recent.pos+1):(recent.film?'Xem tiếp':recent.film===false?'Nghe tiếp':'Tiếp tục')+' · '+time;
   const driveTitle=recent.read?'Truyện trên Drive':recent.film?'Phim trên Drive':'Góc giải trí';
   tile(recent.drive?'Mở lại trên Drive':hint,recent.drive?driveTitle:recent.title,path(media)+'?resume='+recent.kind)
  }
  cardShortcut();
  try{
   const dates=await window.tkAnniversaries(slot(),now);
   if(version!==epoch||!dates.length||getSavedUser()?.username!==user?.username)return;
   tile('Ngày này năm ấy',dates.length+' ảnh kỷ niệm','me/?anniversary=1#memories')
  }catch{}
 }
 let request=0,refreshPending=false,refreshTimer;
 async function boot(){
  const run=++request,cached=getSavedUser();
  ++epoch;
  if(cached){
   $('personal').disabled=true;
   const [session,catalog]=await Promise.race([
    Promise.all([verifySession().catch(()=>null),tkCatalog().catch(()=>null)]),
    new Promise(resolve=>setTimeout(()=>resolve([]),12000))
   ]);
   if(run!==request)return;
   if(getSavedUser()?.username!==cached.username)return location.reload();
   if(session?.username===cached.username&&session.status==='active'&&!session.localOnly){
    user=session;verified=true;
    if(catalog)items=tkGetSortedApps(catalog.policy,tkReadUsage(session)).filter(a=>tkAppAllowed(session,a));
   }
  }
  refreshPending=false;
  $('personal').disabled=false;
  $('personal').lastChild.textContent=cached&&!user?'Đăng nhập lại':'Góc riêng';
  prefs=cached&&!user?{}:get(key());paint(true);moments();
 }
 // A short tab switch can include a permission change. Never reuse the old list.
 function refreshHome(){
  clearTimeout(refreshTimer);refreshTimer=null;
  ++request;++epoch;refreshPending=true;
  const area=$('moments');
  if(!area.hidden){
   area.style.minHeight=area.offsetHeight+'px';
   const status=make('small','Đang cập nhật lối tắt…');
   status.setAttribute('role','status');
   area.replaceChildren(status)
  }
  $('roleBadge').replaceChildren();$('roleBadge').classList.add('hidden');
  $('personal').disabled=true;
  checkWhenReady()
 }
 function checkWhenReady(){
  if(!refreshPending||refreshTimer||document.hidden||document.querySelector('dialog[open]'))return;
  // Keep any in-progress form intact until it closes. Batch quick tab changes.
  verified=false;user=null;items=[];prefs={};paint(true);
  refreshTimer=setTimeout(boot,250)
 }
 paint();
 boot();
 setInterval(()=>{if(!document.hidden){const prev=lastStamp;paint();if(prev!==lastStamp)moments()}},60000);
 addEventListener('storage',e=>{
  if(!e.key||['tk_user_session','tk_session_token',key()].includes(e.key))return location.reload();
  if(!document.hidden&&verified&&!prefs.privateHome&&e.key===tkUsageKey(user))refreshHome()
 });
 addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 document.addEventListener('close',checkWhenReady,true);
 let left=false;
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
   left=true;
   clearTimeout(refreshTimer);
   if($('letter').classList.contains('past'))$('letter').close();
   return
  }
  const returning=left;left=false;
  if(returning&&(user||refreshPending||getSavedUser()))return refreshHome();
  const oldStamp=lastStamp;paint();
  if(oldStamp!==lastStamp)moments()
 });
})();
