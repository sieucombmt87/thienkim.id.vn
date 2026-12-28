(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const owner = getSavedUser()?.username;
 const signIn = '/login.html?mode=vip&next=bi';
 if (!owner) return location.replace(signIn);
 const make = (tag,text,cls) => {
   const node = document.createElement(tag);
   if (text) node.textContent = text;
   if (cls) node.className = cls;
   return node;
 };
 const norm = v => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d');
 const valid = url => /^https:\/\/script\.google\.com\/(?:macros|a\/macros\/[a-z0-9.-]+)\/s\/[A-Za-z0-9_-]{20,250}\/exec$/.test(url);
 const form=$('form'), f=form.elements, editor=$('editor');
 let manager=false, reports=[], people=[], item=null, loading=false, busy=false, saving=false, chosen;
 const message = text => $('notice').textContent=text;
 const reset = () => {
   reports=[]; people=[]; manager=false; item=null;
   if(editor.open) editor.close();
   form.reset();
   for(const id of ['list','people','groups','category']) $(id).replaceChildren();
   for(const id of ['add','admin','filters','guide','status']) $(id).hidden=true;
   $('identity').textContent='Đang kiểm tra tài khoản…';
   $('total').textContent='';
 };
 async function api(action,fields={}){
   const res=await tkToolRequest('ops_'+action,{...fields,owner});
   if(getSavedUser()?.username!==owner||res.code==='session'){
     reset();location.replace(signIn);throw Error('Phiên đăng nhập đã hết hạn.');
   }
   if(!res.ok)throw Error(res.error||'Không thể kết nối. Hãy thử lại.');
   return res;
 }
 const button=(text,action,cls)=>{
   const b=make('button',text,cls);
   b.type='button';b.onclick=action;
   return b;
 };
 async function openReport(r,b){
   if(busy||loading)return;
   busy=true;b.disabled=true;b.textContent='Đang mở…';message('');
   try{
     const data=await api('open',{id:r.id,revision:r.revision});
     if(!valid(data.url))throw Error('Link không hợp lệ. Hãy báo Admin.');
     location.assign(data.url);
   }catch(e){
     message(e.message);b.closest('article')?.append(make('small',e.message));
   }finally{busy=false;b.disabled=false;b.textContent='Mở báo cáo ↗'}
 }
 function render(){
   const text=norm($('query').value.trim()),category=$('category').value,status=$('status').value;
   const rows=reports.filter(r=>(!category||r.category===category)&&(!manager||!status||r.active===(status==='yes'))&&
     norm([r.title,r.category,r.description].join(' ')).includes(text));
   const list=$('list');list.replaceChildren();
   $('total').textContent=String(rows.length);
   if(!rows.length){
     const empty=make('div','','empty');
     empty.append(make('h3',reports.length?'Không có kết quả':manager?'Tạo báo cáo đầu tiên':'Chưa có báo cáo được giao'),
       make('p',reports.length?'Thử tên khác hoặc bỏ bộ lọc.':manager?'Bấm Thêm báo cáo, dán link Apps Script và chọn nhân viên được xem.':'Khi quản lý cấp quyền cho tài khoản này, bấm Tải lại để xem báo cáo.'));
     list.append(empty);return;
   }
   for(const r of rows){
     const card=make('article');
     card.append(make('span',r.category,'type'),make('h3',r.title));
     if(r.description)card.append(make('p',r.description));
     if(manager)card.append(make('small',r.active?'Đang dùng · '+r.people.length+' nhân viên':'Đã ẩn · Chỉ Admin'));
     const row=make('div','','actions');
     row.append(button('Mở báo cáo ↗',e=>openReport(r,e.currentTarget),'primary'));
     if(manager)row.append(button('Chỉnh sửa',()=>edit(r)));
     card.append(row);list.append(card);
   }
 }
 function display(){
   const categories=[...new Set(reports.map(r=>r.category))].sort((a,b)=>a.localeCompare(b,'vi'));
   $('category').replaceChildren(new Option('Tất cả nhóm',''),...categories.map(c=>new Option(c,c)));
   if(manager)$('groups').replaceChildren(...[...new Set([...categories,'Đầu ca','Bán hàng','Kho hàng','Cuối ca'])].map(c=>new Option(c,c)));
   $('query').value='';$('status').value='';
   $('filters').hidden=!reports.length;
   reports.sort((a,b)=>a.category.localeCompare(b.category,'vi')||a.title.localeCompare(b.title,'vi'));
   render();
 }
 async function load(){
   if(loading||saving)return;
   loading=true; $('reload').disabled=true;reset();message('');
   try{
     const res=await api('list');
     manager=res.manager===true;reports=res.reports;people=res.directory||[];
     $('identity').textContent=res.name+(manager?' · Quản trị viên':'');
     for(const id of ['add','guide','admin','status'])$(id).hidden=!manager;
     display();
   }catch(e){reset();$('identity').textContent='Chưa thể hiển thị danh sách';message(e.message)}
   finally{loading=false;$('reload').disabled=false}
 }
 function update(){
   $('count').textContent=chosen.size+' đã chọn';
   $('submit').textContent=f.active.checked?'Lưu và hiển thị':item.active?'Lưu và ẩn':'Lưu nháp';
   $('explain').textContent=f.active.checked?'Chỉ Admin và những người được đánh dấu mới thấy báo cáo.':'Chỉ Admin thấy báo cáo. Nhân viên chưa nhận được link.';
 }
 function directory(){
   const box=$('people'), q=norm($('find').value.trim());box.replaceChildren();
   for(const p of people){
     const line=[p.name,p.username,p.department].filter(Boolean).join(' · ');
     if(!norm(line).includes(q))continue;
     const label=make('label','','person'), check=make('input');
     check.type='checkbox';check.checked=chosen.has(p.username);
     check.onchange=()=>{if(check.checked)chosen.add(p.username);else chosen.delete(p.username);update()};
     label.append(check,make('span',line));box.append(label);
   }
   if(!box.childElementCount)box.textContent=q?'Không tìm thấy nhân viên.':'Chưa có tài khoản nhân viên đang hoạt động.';
 }
 function edit(r={id:'',revision:0,people:[],active:false}){
   if(!manager||busy)return;
   form.reset();item=r;
   chosen=new Set(r.people.filter(id=>people.some(p=>p.username===id)));
   $('formTitle').textContent=r.id?'Chỉnh sửa báo cáo':'Thêm báo cáo';
   $('warn').textContent=chosen.size===r.people.length?'':'Một số tài khoản không còn hoạt động. Khi lưu, các tài khoản đó sẽ bị bỏ chọn.';
   for(const k of ['title','url','description','category'])f[k].value=r[k]||'';
   f.active.checked=r.active;
   directory();update();editor.showModal();editor.scrollTop=0;f.title.focus({preventScroll:true});
 }
 form.onsubmit=async e=>{
   e.preventDefault();
   if(saving||!manager)return;
   const report={id:item.id,revision:item.revision,active:f.active.checked,people:[...chosen]};
   for(const k of ['title','url','description','category'])report[k]=f[k].value.trim();
   const error=text=>{$('warn').textContent=text;$('warn').scrollIntoView({block:'center'})};
   if(!report.title||!report.category)return error('Nhập tên và nhóm báo cáo.');
   if(!valid(report.url))return error('Dán URL Google Apps Script kết thúc bằng /exec, không kèm tham số.');
   if(report.active&&!report.people.length)return error('Chọn ít nhất một nhân viên hoặc tắt hiển thị để lưu nháp.');
   saving=true;$('warn').textContent='';
   for(const el of form.elements)el.disabled=true;
   try{
     const res=await api('save',{report});
     reports=[res.report,...reports.filter(x=>x.id!==res.report.id)];
     editor.close();display();
     message(report.active?'Đã hiển thị cho '+chosen.size+' nhân viên.':'Đã lưu. Chỉ Admin thấy báo cáo này.');
   }catch(e){error(e.message)}
   finally{saving=false;for(const el of form.elements)el.disabled=false}
 };
 editor.oncancel=e=>{if(saving)e.preventDefault()};
 $('cancel').onclick=$('close').onclick=()=>editor.close();
 $('add').onclick=()=>edit();
 $('reload').onclick=load;
 $('query').oninput=$('category').onchange=$('status').onchange=render;
 $('find').oninput=directory;f.active.onchange=update;
 $('logout').onclick=async()=>{reset();await logoutSession();location.replace(signIn)};
 addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 addEventListener('storage',e=>{if(!e.key||['tk_user_session','tk_session_token'].includes(e.key)){reset();location.reload()}});
 load();
})();
