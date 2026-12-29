function startRelax(){

'use strict';
const $=id=>document.getElementById(id), main=$("content"),modal=$("modal"),song=$('song'),player=$('player');
const paths={
search:'M21 21l-5.2-5.2 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
book:'M12 6C9 4 5 3 2 4v15c3-1 7 0 10 2 3-2 7-3 10-2V4c-3-1-7 0-10 2v15',
audio:'M3 15v-3a9 9 0 1 1 18 0v3 M3 14q0-2 2-2h2v8H5q-2 0-2-2zM21 14q0-2-2-2h-2v8h2q2 0 2-2z',
music:'M9 18V5l12-2v13M9 9l12-2M9 18a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0M21 16a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0',
film:'M2 9h20v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 9 1 5l19-4 1 4z M6 4l3 3m3-4 3 3 M10 13v5l5-2.5z',
heart:'M20.5 5.4c-2.5-2.8-6.3-2.5-8.5.5-2.2-3-6-3.3-8.5-.5C.1 9 2.7 14 12 21 21.3 14 23.9 9 20.5 5.4Z',
home:'m3 10 9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
history:'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',
right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',back:'M4 12h16M11 5l-7 7 7 7',
folder:'M2 7q0-2 2-2h5l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
external:'M14 3h7v7M21 3 10 14M20 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5',
play:'M6 4Q6 2 8 3L21 11Q22.5 12 21 13L8 21Q6 22 6 20Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
list:'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
forward:'M19 4v6h-6M19 10a8 8 0 1 0-1.7 8',reverse:'M5 4v6h6M5 10a8 8 0 1 1 1.7 8',
expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'
};
function icon(key,n=20){return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="${['play','pause'].includes(key)?'currentColor':'none'}" stroke="currentColor" stroke-width="${key==='play'?0:1.8}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`}
const clean=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>v.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const cats={book:['Đọc truyện','Truyện chữ','#ffae74'],audio:['Truyện audio','Audio','#9cbdff'],music:['Nghe nhạc','Âm nhạc','#d0a1ff'],film:['Xem phim','Phim','#67d4bf']};
const covers=[[0,0,1536,442],[0,444,382,276],[385,444,381,276],[769,444,381,276],[1154,444,380,276],[0,724,382,299],[385,724,381,299],[769,724,381,299],[1154,724,380,299]];
const art=(n=0,hero=false)=>`<svg class="art" viewBox="${covers[n].join(' ')}" preserveAspectRatio="${hero&&n===0?'xMax':'xMid'}YMid slice" aria-hidden="true"><image href="#tk-art" width="1536" height="1024"/></svg>`;
const atlas=document.createElement('div');atlas.innerHTML='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><image id="tk-art" href="relax/art/atlas.webp" width="1536" height="1024"/></defs></svg>';document.body.prepend(atlas);
const image=(n,hero=false)=>art(n,hero).replace('<image href="#tk-art" width="1536" height="1024"/>','<use href="#tk-art"/>');
const btn=(label,attrs,text,cls='btn')=>`<button ${attrs} class="${cls}" aria-label="${clean(label)}" title="${clean(label)}">${text}</button>`;
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
let timer;function notice(s){$('notice').textContent=s;$('notice').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,3200)}
const basics=[
{id:'rail',title:'Chuyến tàu qua miền nắng',type:'book',pic:0,by:'An Nhiên',chapters:[
['Tấm vé mùa hè',`Mười năm rồi, An mới lại ngồi ở ghế số mười bảy, sát ô cửa nhìn ra biển. Trong túi áo cô là tấm vé giấy đã bạc màu. Mặt sau có một hàng chữ của ông ngoại.\n\n“Khi nào về, nhớ xuống ở ga có cây bàng.”\n\nTàu chậm lại ở khúc quanh. Giữa hai vách đá, mặt trời hiện ra như quả cam ai bỏ quên trên mặt nước. Cô bé ngồi đối diện tì cằm lên khung cửa, say sưa đếm những chiếc thuyền đánh cá.\n\nNgày trước An cũng đếm như thế. Hễ cô đếm hụt một chiếc, ông lại bảo chắc nó vừa lặn xuống tìm ngọc trai. Cô đã tin điều ấy suốt ba mùa hè.\n\nNgười soát vé đi qua. An hỏi thăm nhà ga cũ. Ông nhìn tấm vé một hồi rồi đáp, “Ngày mai tàu mới dừng ở đó. Cô xuống ga kế bên, có người chờ đấy.”`],
['Ga nhỏ bên biển',`Ga vắng chỉ có tiếng chổi tre quét lá. Dưới chiếc đồng hồ tròn, một ông cụ bán nước đang sửa cái đài con. Thấy An, ông vẫy tay, như thể chuyến đi của cô chỉ kéo dài một buổi sáng.\n\n“Ông ngoại cháu gửi bác thứ này.”\n\nĐó là hộp thiếc đựng bánh quy, bên trong có ba mươi con thuyền giấy. An nhận ra nét chữ nghiêng trên từng cánh buồm. Mỗi con thuyền ghi tên một bến cá dọc theo đường tàu.\n\nDưới đáy hộp là chìa khóa cửa căn nhà cũ, buộc vào mảnh vải xanh mà ông thường quấn quanh tay lái xe đạp.\n\nAn đi bộ về phía biển. Đến cuối con dốc, cô trông thấy tán bàng nhô lên khỏi những mái ngói.`],
['Một chỗ ngồi cạnh cửa',`Sáng hôm sau, An mở toang cửa sổ. Căn phòng thơm mùi gỗ ấm. Cô đặt ba mươi con thuyền lên bậu cửa, chiếc nọ nối đuôi chiếc kia thành một đoàn tàu nhỏ.\n\nĐúng tám giờ, đoàn tàu từ phương bắc kéo còi. An ra ga, mang theo một bình trà và hai chiếc ghế xếp. Cô bé hôm qua bước xuống cùng mẹ. Hai người đang loay hoay tìm đường ra bãi đá.\n\nAn đưa em một chiếc thuyền. “Từ đây đến biển còn ba khúc quanh. Em đếm thử xem gặp bao nhiêu thuyền nhé.”\n\nCô bé hỏi nếu đếm thiếu thì sao. An nhìn ra vệt nắng đang trôi dần về phía cảng. Lần đầu tiên sau mười năm, cô kể lại câu chuyện về những con thuyền biết lặn tìm ngọc trai.`]]},
{id:'summer',type:'book',title:'Mùa hoa bên đồi',pic:2,by:'Lam Hạ',chapters:[['Thư gửi tháng tư',`Hạ về đồi khi luống cúc đầu tiên vừa nở. Từ ô cửa bếp, bà ngoại bảo mùa này hoa đi xa lắm.\n\nHạ không hiểu. Bà gói mấy hạt giống vào một mảnh giấy, nhờ cô gửi cho dì ở tận mé sông. Dì trồng hoa dọc lối vào nhà. Mấy tuần sau, một người khách ghé qua xin một nắm hạt đem về phố núi.\n\nĐến tháng tư năm sau, trên chuyến xe chạy dọc con đèo phía bắc, Hạ thấy cả một triền dốc vàng rực đúng màu hoa bên cửa bếp. Cô mở điện thoại, chụp tấm hình gửi về nhà.\n\nBà chỉ nhắn lại một câu. “Vậy là chúng tới nơi rồi.”`]]},
{id:'pine',type:'audio',title:'Ngôi nhà giữa rừng thông',pic:4,by:'Minh Thư',chapters:[['Ánh đèn cuối dốc',`Mỗi chiều đi hết con dốc, tôi lại thấy ngọn đèn vàng bật sáng trong căn nhà gỗ bên rừng thông. Người sống ở đó là một bác thợ đồng hồ đã về hưu.\n\nBác chẳng bao giờ hỏi tôi bây giờ là mấy giờ. Bác hỏi hôm nay chim đã về tổ chưa, gió có còn thổi từ phía hồ lên không, và đám mây trên ngọn đồi bên kia đã chuyển màu gì.\n\nMột hôm tôi đánh liều hỏi vì sao bác luôn để đèn sáng. Bác cười, đặt tách trà xuống bàn rồi chỉ vào con đường vừa khuất sau màn sương.\n\n“Để người đi muộn biết rằng vẫn còn một nơi có thể gõ cửa.”`]]},
{id:'vinyl',type:'music',title:'Mưa bên cửa sổ',pic:3,by:'Thiên Kim Studio',src:'relax/art/mua.mp3',duration:16},
{id:'orbit',type:'film',title:'Bên kia quỹ đạo',pic:8,by:'Phim ngắn không lời',src:'relax/art/quy-dao.mp4',duration:12},
{id:'bay',type:'audio',title:'Bến thuyền tháng sáu',pic:1,by:'An Nhiên',chapters:[['Ngày gió lên',`Tháng sáu, thuyền của cha về bến sớm hơn thường lệ. Tôi đứng trên cầu gỗ đợi cha, trong tay nắm chặt mảnh giấy báo trúng tuyển.\n\nCha đọc đi đọc lại hai lần, gấp tờ giấy thật nhỏ rồi cất vào ngăn trong của chiếc áo đã sờn. “Chiều nay đi với cha một chuyến,” cha bảo.\n\nRa tới giữa vịnh, cha tắt máy. Nắng vỡ ra thành nghìn mảnh trên mặt nước. Cha lấy từ khoang thuyền ra một chiếc vali màu xanh biển. “Quà của cả xóm cho con. Lên phố rồi nhớ viết thư về.”`]]},
{id:'red',type:'book',title:'Khách qua đèo gió',pic:5,by:'Hải Lâm',chapters:[['Một đêm trên đèo',`Người khách áo đen để thanh kiếm cạnh bậc cửa rồi xin bà chủ quán một bát nước nóng. Trên vách, tấm bản đồ vẽ tay chỉ còn một lối qua đèo.\n\nBà chủ quán bảo đã lâu chẳng còn ai đi con đường ấy. Người khách cười, kể rằng cách đây hai mươi mùa mưa đã có một đứa bé mang đèn dẫn ông qua suối.\n\nBà lặng lẽ lấy từ gác bếp xuống một chiếc đèn thiếc. Dưới đáy đèn còn khắc tên ông, nét chữ xiêu vẹo của một đứa trẻ mới học viết.\n\nĐêm ấy, lần đầu tiên sau nhiều năm, người khách ngủ một giấc đến tận sáng.`]]},
{id:'hoi',type:'audio',title:'Phố lên đèn',pic:6,by:'Lam Hạ',chapters:[['Bên sông',`Cứ đến rằm, mẹ lại cho tôi chọn một chiếc đèn lồng để treo ngoài hiên. Năm ấy, tôi chọn chiếc đèn màu xanh ngọc, màu của dòng sông khi trời vừa tạnh mưa.\n\nTừ dưới thuyền nhìn lên, tôi dễ dàng nhận ra nhà mình giữa hàng trăm ngọn đèn đỏ. Tôi chỉ cho mẹ xem. Mẹ bảo mai kia dù đi xa đến đâu, cứ nhớ cái màu ấy là sẽ có đường về.\n\nBây giờ đến lượt con gái tôi chọn đèn. Trong cả cửa hàng rực rỡ, con bé đi thẳng đến chiếc đèn xanh ngọc.`]]},
{id:'green',type:'book',title:'Qua những mùa xanh',pic:7,by:'Minh Thư',chapters:[['Chiếc xe đạp đỏ',`Chiếc xe đạp đầu tiên của tôi có màu đỏ. Lúc mới tập đi, cứ đến đoạn đường ngang cây đa là tôi ngã. Ba nhặt xe lên, phủi bụi trên đầu gối tôi rồi lại chạy theo giữ yên xe.\n\nMột buổi chiều, tôi mải đuổi theo chiếc bóng của mình trên thửa ruộng vừa gặt. Tới tận chân đồi, tôi mới nhận ra tiếng dép ba đã im từ lúc nào.\n\nTôi quay lại. Dưới gốc đa, ba đứng vẫy tay. Phía sau ba, những thửa ruộng bậc thang vừa lên mạ non, xanh đến tận chân trời.`]]}
];



let groups=[],library=[],temporary=[],index=new Map(),seenCloud=new Set();
// Historical v1 data has no account identity. Leave it in place without claiming it.
const viewer=window.tkVerifiedViewer;
const storageKey='tk_relax_v2:'+(viewer?'user:'+viewer:'guest');
const resumeKey=viewer?'tk.continue.'+viewer:null;
let pending=null;
if(resumeKey&&new URLSearchParams(location.search).get('resume')==='1'){
 try{pending=JSON.parse(localStorage.getItem(resumeKey))}catch{}
 if(pending?.done)pending=null
}
function remember(x,done=false){
 if(!resumeKey||temporary.includes(x)||getSavedUser()?.username!==viewer)return;
 const record={id:x.id,title:x.file?'':state.docs.includes(x)?'Truyện đã lưu':x.title.slice(0,90),drive:!!x.file,read:!!x.chapters,pos:Math.floor(state.pos[x.id]||0),done};
 try{localStorage.setItem(resumeKey,JSON.stringify(record))}catch{}
}
function resumeItem(){
 if(!pending)return;
 const x=index.get(pending.id);
 if(!x)return;
 pending=null;
 history.replaceState(null,'',location.pathname+location.hash);
 if(x.file)return launch(x);
 if(x.chapters)return reader(x);
 const position=stamp(state.pos[x.id]||0);
 show(x.title,'<p>Tiếp tục từ '+position+'</p><div class="actions">'+btn('Phát tiếp','data-open="'+x.id+'"',icon('play',16)+'Phát tiếp')+'</div>')
}
let state={fav:[],recent:[],pos:{},size:19,docs:[]};
try{Object.assign(state,JSON.parse(localStorage.getItem(storageKey)||'{}'))}catch{}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state))}catch{notice('Bộ nhớ trình duyệt đã đầy. Thay đổi chỉ được giữ trong phiên này.')}}
const pages=[['home','Khám phá','home'],['recent','Gần đây','history'],['fav','Đã lưu','heart'],['library','Thư viện','folder']];
let section='home',cat='',folder='',phrase='',slide=0,take=40;
const searchBox=$('q');
const idOK=s=>typeof s==='string'&&/^[\w-]{8,150}$/.test(s);
const cloudTypes=['audio','music','film','book'];
function catalog(arr){
 groups=[];library=[];seenCloud.clear();
 for(const g of arr){
  if(typeof g.name!=='string'||!Array.isArray(g.items))continue;
  const group={name:g.name.trim(),key:String(groups.length),count:0};
  groups.push(group);
  for(const [file,n,album,kind,modified] of g.items){
   if(!idOK(file)||typeof n!=='string'||seenCloud.has(file))continue;
   const ext=n.split('.').pop().toUpperCase(),type=cloudTypes.includes(kind)?kind:'music';
   const title=n.replace(/\.[^.]+$/,'').trim();
   const by=[g.name,album].filter(Boolean).join('  •  ');
   const item={file,modified:Number(modified)||0,id:'d'+file,type,title,by,ext,pic:{book:7,film:8,music:3,audio:4}[type],group:group.key};
   seenCloud.add(file);library.push(item);group.count++;
  }
 }
 const order=new Intl.Collator('vi',{numeric:true,sensitivity:'base'});
 library.sort((a,b)=>Number(a.group)-Number(b.group)||order.compare(a.by,b.by)||order.compare(a.title,b.title));
}

function reindex(){
 index=new Map();
 for(const item of [...temporary,...state.docs,...basics,...library]){
  if(!/^[A-Za-z0-9_-]+$/.test(item.id))continue;
  item.match=norm(item.title+' '+item.by+' '+(item.ext||''));
  index.set(item.id,item);
 }
}
reindex();
const count=n=>Number(n).toLocaleString('vi-VN');
const heart=id=>btn(state.fav.includes(id)?'Bỏ lưu':'Lưu vào yêu thích',`data-fav="${id}"`,icon('heart',20),'save'+(state.fav.includes(id)?' saved':''));
const line=x=>x.ext?x.ext:x.duration?stamp(x.duration):x.type==='audio'?'Giọng đọc thiết bị':`${x.chapters.length} chương`;
const opening=(x,label,body,cls)=>btn(label,`data-open="${x.id}"`,body,cls);
function cards(items){
 return `<div class="cards">${items.map(x=>{
 const pt=state.pos[x.id],read=x.type==='book',prog=pt&&x.duration?Math.min(100,100*pt/x.duration):0;
 return `<article>${opening(x,x.title,image(x.pic)+`<span class="badge">${icon(x.type,14)}${cats[x.type][1]}</span><span class="round">${icon(read?'book':'play',16)}</span>${prog?`<span class="progress" style="width:${prog}%"></span>`:''}`,'cover')}
 <div class="cardInfo"><div>${opening(x,x.title,clean(x.title),'cardTitle')}<small class="title">${clean(x.by)} · ${clean(line(x))}</small></div>${heart(x.id)}</div></article>`}).join('')}</div>`;
}
function rows(items){
 return items.map(x=>`<div class="fileRow">${opening(x,x.title,image(x.pic),'tiny')}${opening(x,x.title,`<span class="title">${clean(x.title)}</span><small class="title">${clean(x.by)} · ${clean(line(x))}</small>`,'grow')}${heart(x.id)}${opening(x,x.title,icon(x.file?'external':x.type==='book'?'book':'play',17),'round')}</div>`).join('');
}
function heading(s,more=''){return `<div class="heading"><h2>${clean(s)}</h2>${more}</div>`}
const toPage=(page,label='Xem tất cả')=>btn(label,`data-page="${page}"`,label+icon('right',16),'link');
function categoryCards(){
 return `<div class="cats">${Object.entries(cats).map(([type,[name,,color]])=>{
 let n=library.filter(x=>x.type===type).length;
 const sub=n?count(n)+' tệp Drive':({book:'Truyện chữ',audio:'Nghe kể chuyện',music:'Bài hát & album',film:'Phim & video'})[type];
 return btn(name,`data-cat="${type}" style="--color:${color}"`,`<span class="square">${icon(type,25)}</span><span>${name}<small>${sub}</small></span>${icon('right',18)}`,'tile'+(cat===type?' active':''))}).join('')}</div>`;
}
function hero(){
 const x=basics[[0,2,3,4][slide]],heading=['Chuyến tàu<br>qua miền nắng','Ngôi nhà giữa<br>rừng thông','Mưa bên<br>cửa sổ','Bên kia<br>quỹ đạo'][slide];
 let go=slide===0?'Đọc ngay':slide===3?'Xem phim':'Nghe ngay';
 if(state.pos[x.id])go=slide===0?'Đọc tiếp':slide===3?'Xem tiếp':'Nghe tiếp';
 return `<section class="hero" aria-label="Nội dung nổi bật">${image(x.pic,true)}
 <div class="heroCopy"><div class="label">${['Truyện nổi bật','Truyện audio','Nhạc thư giãn','Phim ngắn'][slide]}</div><h1>${heading}</h1>
 <p>${x.by} &nbsp;·&nbsp; ${['Truyện ngắn &nbsp;·&nbsp; 3 chương','Giọng đọc thiết bị','Guitar mộc &nbsp;·&nbsp; 0:16','Khoa học viễn tưởng &nbsp;·&nbsp; 0:12'][slide]}</p>
 <div class="actions">${opening(x,go,icon(slide?'play':'book',19)+go,'btn')}${slide===0?btn('Nghe truyện','data-speak="rail"',icon('audio',19)+'Nghe','btn ghost'):''}${heart(x.id).replace('class="save','class="round')}</div></div>
 <div class="slides">${btn('Trước','data-slide="-1"',icon('left'),'round')}${btn('Sau','data-slide="1"',icon('right'),'round')}</div>
 <div class="dots">${[0,1,2,3].map(i=>btn('Gợi ý '+(i+1),`data-dot="${i}"`,'','dot'+(i===slide?' active':''))).join('')}</div></section>`;
}
const blank=(title,desc)=>`<div class="empty"><h3>${clean(title)}</h3><p>${clean(desc)}</p>${toPage('home','Về Khám phá')}</div>`;
function nav(){
 const bar=p=>p.map(([id,title,sym])=>btn(title,`data-page="${id}"`,icon(sym,innerWidth<=850?21:17)+title,section===id?'active':'')).join('');
 $('wideNav').innerHTML=bar(pages);
 $('mobileNav').innerHTML=bar([pages[0],['search','Tìm kiếm','search'],...pages.slice(2)]);
}
function urlLink(url,label){return /^https:\/\/drive\.google\.com\//.test(url)?`<a class="btn ghost" href="${clean(url)}" target="_blank" rel="noopener noreferrer">${icon('external',16)}${clean(label)}</a>`:''}
let cloudState='loading',lastCheck=0;
const statusLine=()=>{
 const outdated=false;
 const text={
  scanning:'Đang quét Drive, vui lòng đợi…',cooldown:'Vui lòng chờ 2 phút giữa hai lần quét.',busy:'Đang có lượt cập nhật khác.',forbidden:'Chỉ Admin được quét Drive.',
  loading:'Đang kết nối Google Drive…',
  setup:'Google Drive đang chờ kích hoạt',
  session:'Đăng nhập để xem kho Google Drive',
  waiting:'Đang lập danh mục Google Drive',
  offline:library.length?'Mất kết nối · Đang xem bản gần nhất':'Chưa kết nối được Google Drive',
  ready:(outdated?'Chậm cập nhật · ':'')+count(library.length)+' tệp Drive'+(lastCheck?' · '+new Date(lastCheck).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}):'')
 };
 const action=cloudState==='session'?'<a href="../../login.html?mode=vip&amp;next=giai-tri">Đăng nhập →</a>':
  cloudState==='setup'?'<a href="../">Trang ứng dụng</a>':
  ['loading','scanning'].includes(cloudState)?'':btn('Tải danh sách đã lưu','data-sync','Tải danh sách','link');
 return '<span class="syncText">'+icon('folder',17)+clean(text[cloudState])+'</span>'+action+(String(getSavedUser()?.role).toLowerCase()==='admin'&&['ready','waiting','cooldown','busy'].includes(cloudState)?btn('Cập nhật nhạc','data-scan','Cập nhật nhạc','link'):'');
};
function receiveCloud(event){
 const logout=event.status==='session'&&library.length;
 cloudState=event.status;
 if(event.checked)lastCheck=event.checked;
 if(event.groups){
  const selected=groups.find(g=>g.key===folder)?.name;
  catalog(event.groups);
  folder=selected?groups.find(g=>g.name===selected)?.key||'':'';
  reindex();
  if(logout&&modal.open)dismiss();
  draw();resumeItem();
 }
 for(const el of document.querySelectorAll('.driveState'))el.innerHTML=statusLine();
}
const driveBar=()=>'<div class="driveState" role="status">'+statusLine()+'</div>';
function draw(){
 nav();
 let out='';
 if(section==='home'){
  const recent=state.recent.map(id=>index.get(id)).filter(Boolean).slice(0,4);
  out=(library.length?'':hero())+categoryCards()+driveBar();
  const tracks=library.filter(x=>x.type==='music').sort((a,b)=>Number(/mp3|m4a/i.test(b.ext))-Number(/mp3|m4a/i.test(a.ext)));
  if(tracks.length)out+=heading('Nghe nhạc',toPage('music','Tất cả bài hát'))+rows(tracks.slice(0,6));
  if(library.length)out+=heading('Mới trên Drive',toPage('library','Mở thư viện'))+rows([...library].sort((a,b)=>b.modified-a.modified).slice(0,4));
  if(recent.length)out+=heading('Tiếp tục',toPage('recent'))+cards(recent);
  if(!library.length)out+=heading('Gợi ý hôm nay',toPage('all'))+cards([basics[1],basics[2],basics[3],basics[4]]);
  if(!library.length)out+=heading('Tủ truyện nhỏ',toPage('book'))+cards([basics[5],basics[6],basics[7],basics[8]]);

 }else{
  const title=({recent:'Gần đây',fav:'Đã lưu',library:'Thư viện của bạn',search:'Tìm kiếm',all:'Tất cả gợi ý'})[section]||cats[section]?.[0];
  let items=[...index.values()];
  if(section==='recent'||section==='fav')items=state[section].map(id=>index.get(id)).filter(Boolean);
  if(section==='library')items=items.filter(x=>!basics.includes(x)).sort((a,b)=>(b.modified||0)-(a.modified||0));
  if(section==='all')items=basics;
  if(library.length&&section!=='all')items=items.filter(x=>x.id!=='vinyl');
  if(cat)items=items.filter(x=>x.type===cat);
  if(folder)items=items.filter(x=>x.group===folder);
  const words=norm(phrase).split(' ').filter(Boolean);
  if(words.length)items=items.filter(x=>words.every(w=>x.match.includes(w)));
  out+=`<div class="bar"><div class="row">${btn('Khám phá','data-home',icon('back'),'round')}<div><h1>${clean(title)}</h1><small>${count(items.length)} mục${phrase?' cho “'+clean(phrase)+'”':''}</small></div></div>
  ${section==='library'?btn('Nguồn','data-settings',icon('folder',17)+'Nguồn','btn ghost'):btn('Thêm nội dung','data-add',icon('plus',18)+'Thêm','btn ghost')}</div>`;
  if(section!=='all')out+=driveBar();
  if(section in cats)out+=categoryCards();
  else if(!['all'].includes(section))out+=`<div class="chips">${[['','Tất cả'],...Object.entries(cats).map(([k,v])=>[k,v[0]])].map(([k,v])=>btn(v,`data-filter="${k}"`,v,'chip'+(cat===k?' active':''))).join('')}</div>`;
  if(library.length&&['music','library','search','audio','film','book'].includes(section)){
   const valid=new Set(library.filter(x=>!cat||x.type===cat).map(x=>x.group));
   if(valid.size)out+=`<select class="form" aria-label="Lọc theo thư mục Drive" id="group"><option value="">Tất cả thư mục Drive (${valid.size})</option>${groups.filter(g=>valid.has(g.key)).map(g=>`<option value="${g.key}" ${g.key===folder?'selected':''}>${clean(g.name)} (${g.count})</option>`).join('')}</select>`;
  }
  if(section==='library')out+=`<div class="actions">${btn('Thêm tệp','data-add',icon('plus',18)+'Thêm tệp')}</div>`;
  if(!items.length)out+=blank(section==='fav'?'Bạn chưa lưu mục nào':section==='recent'?'Chưa có lịch sử':section==='library'?'Thư viện đang trống':'Chưa tìm thấy kết quả',section==='fav'?'Bấm trái tim trên bìa để lưu vào đây.':section==='library'?'Thêm tệp hoặc dán nội dung truyện để bắt đầu.':'Thử mở một nội dung hoặc chọn bộ lọc khác.');
  else{
   const visible=items.slice(0,take);
   const rich=visible.filter(x=>!x.file),cloud=visible.filter(x=>x.file);
   if(rich.length)out+=heading(section==='library'?'Trên thiết bị':'')+cards(rich);
   if(cloud.length)out+=heading('Google Drive',btn('Thông tin nguồn','data-settings',icon('folder',16)+'Nguồn','link'))+rows(cloud);
   if(items.length>take)out+=btn('Xem thêm','data-more',`Xem thêm ${Math.min(40,items.length-take)} mục`,'btn ghost more');
  }
 }
 main.innerHTML=out+`<footer><span>Thiên Kim · Giải trí${library.length?' · '+count(library.length)+' tệp Drive':' · Nội dung minh họa'}</span>${btn('Nguồn và thiết bị','data-settings',icon('folder',16)+'Nguồn và thiết bị','link')}<a href="../doc-truyen/chu.html">Bản đọc chữ cũ</a><a href="../">← Trang ứng dụng</a></footer>`;
 if($('group'))$('group').onchange=e=>{folder=e.target.value;take=40;draw()};
}
function goto(p){
 section=p;cat=p in cats?p:'';take=40;phrase='';folder='';searchBox.value='';searchBox.parentElement.classList.toggle('on',p==='search');draw();scrollTo(0,0);
 if(p==='search')searchBox.focus();
}
function mark(x){
 pending=null;remember(x);
 state.recent=[x.id,...state.recent.filter(id=>id!==x.id)].slice(0,80);save()
}
function show(title,body,cls=''){
 bookmark?.stop();
 modal.innerHTML=`<div class="dialogHead"><h2>${clean(title)}</h2>${btn('Đóng','data-close',icon('close'),'round')}</div>`+body;
 modal.className=cls;if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function dismiss(){if(modal.open)modal.close()}
function settings(){
 show('Nguồn và thiết bị',`<p>${library.length?'Đã lập danh mục '+count(library.length)+' tệp trong '+groups.length+' thư mục. Chỉ tên và đường dẫn được lưu. Google Drive kiểm tra quyền khi mở tệp.':'Mở kho Drive hoặc chọn tệp riêng trên thiết bị. Các gợi ý có sẵn là nội dung minh họa.'}</p>
 ${driveBar()}
 <p>Sau khi thêm tệp, Admin bấm Cập nhật nhạc để quét Drive. Trên thiết bị khác, bấm Tải danh sách để đọc bản đã lưu.</p>
 ${btn('Thư viện','data-page="library"',icon('folder',24)+'<span class="grow">Thư viện của bạn<small>Tệp cá nhân và thư mục Drive</small></span>'+icon('right'),'sourceRow')}
 ${btn('Gần đây','data-page="recent"',icon('history',24)+'<span class="grow">Gần đây<small>Xem lại nội dung đã mở trên máy</small></span>'+icon('right'),'sourceRow')}
 ${btn('Thêm nội dung','data-add',icon('plus',24)+'<span class="grow">Thêm nội dung<small>Mở tệp trên máy hoặc dán truyện chữ</small></span>'+icon('right'),'sourceRow')}
 <p>Tiến độ, truyện đã dán và mục yêu thích nằm trên trình duyệt này. Các tệp mở từ máy chỉ dùng trong phiên. Tiến độ phát trong khung Google Drive do Google quản lý.</p>`);
}


let speaking=null,playing=null,reading=null,speed=1;
const synth=window.speechSynthesis;
function pageNo(x){return Math.min(x.chapters.length-1,Math.max(0,Math.floor(state.pos[x.id]||0)))}
// Store only an offset in the chapter, isolated from guest and temporary documents.
let bookmark=null;
function bindBookmark(x,chapter){
 if(!viewer||temporary.includes(x)||getSavedUser()?.username!==viewer)return;
 const key='tk.read.1:'+JSON.stringify([viewer,x.id,chapter]);
 const text=$('readText'),node=text.firstChild,head=modal.querySelector('.dialogHead');
 if(!node||node.nodeType!==Node.TEXT_NODE)return;
 const topButton=document.createElement('button');
 topButton.type='button';topButton.className='chip chapterTop';topButton.textContent='↑ Đầu chương';
 topButton.hidden=true;
 head.insertBefore(topButton,head.lastElementChild);
 let saved=null,timer,dirty=false,active=true,restoredTop=0;
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 const lineTop=()=>head.getBoundingClientRect().bottom+8;
 function flush(){
  clearTimeout(timer);
  if(!dirty||getSavedUser()?.username!==viewer)return;
  try{
   if(saved)localStorage.setItem(key,JSON.stringify(saved));
   else localStorage.removeItem(key);
   dirty=false
  }catch{}
 }
 function capture(){
  if(!active||!modal.open||!text.isConnected)return;
  topButton.hidden=modal.scrollTop<80;
  // Programmatic scrolling must not replace the text anchor with a less precise ratio.
  if(modal.scrollTop===restoredTop)return;
  restoredTop=null;
  const box=text.getBoundingClientRect(),top=lineTop();
  saved=null;
  if(modal.scrollTop>0&&top>=box.top&&box.height){
   // A text offset survives a different line wrap. Fall back to a fraction of the
   // chapter on browsers without a hit-testing API or when over a blank line.
   saved={ratio:(top-box.top)/box.height};
   const left=box.left+3;
   const caret=document.caretPositionFromPoint?.(left,top);
   const range=caret?null:document.caretRangeFromPoint?.(left,top);
   if((caret?.offsetNode||range?.startContainer)===node){
    let offset=caret?.offset??range.startOffset;
    // Use the following printed character if the caret landed on a line break.
    while(offset<node.length&&/\s/.test(node.data[offset]))offset++;
    if(offset<node.length)saved.offset=offset
   }
  }
  dirty=true;clearTimeout(timer);timer=setTimeout(flush,220)
 }
 function stop(finished=false){
  if(finished){saved=null;dirty=true}
  active=false;modal.removeEventListener('scroll',capture);
  flush();bookmark=null
 }
 bookmark={stop,flush};
 topButton.onclick=()=>{modal.scrollTop=0;capture();$('chapter').focus({preventScroll:true})};
 modal.addEventListener('scroll',capture,{passive:true});
 if(!saved||!(saved.ratio>=0&&saved.ratio<=1))return;
 // Force layout so the reader font is already in the font loading set.
 text.getBoundingClientRect();
 document.fonts.ready.then(()=>{
  if(!active||!modal.open||!saved||modal.scrollTop>0||!text.isConnected)return;
  const box=text.getBoundingClientRect();
  let y=box.top+saved.ratio*box.height;
  if(Number.isInteger(saved.offset)&&saved.offset>=0&&saved.offset<node.length){
   const r=document.createRange();
   r.setStart(node,saved.offset);r.setEnd(node,saved.offset+1);
   const rect=r.getBoundingClientRect();
   if(rect.height)y=rect.top
  }
  modal.scrollTop=Math.max(0,y-lineTop());
  restoredTop=modal.scrollTop;
  topButton.hidden=restoredTop<80;
 })
}
addEventListener('pagehide',()=>bookmark?.flush());
document.addEventListener('visibilitychange',()=>{if(document.hidden)bookmark?.flush()});
function reader(x,p=pageNo(x)){
 p=Math.max(0,Math.min(p,x.chapters.length-1));
 reading=x;state.pos[x.id]=p;mark(x);
 const [heading,body]=x.chapters[p];
 show(x.title,`<div class="chips">${btn('Chữ nhỏ','data-size="-1"','A−','chip')}${btn('Chữ lớn','data-size="1"','A+','chip')}
 ${btn('Nghe chương này',`data-speak="${x.id}"`,icon('audio',17)+'Nghe','chip')}${heart(x.id)}</div>
 <select id="chapter" class="form" style="background:#efe2c9;border-color:#c5b7a4" aria-label="Mục lục">${x.chapters.map(([t],i)=>`<option value="${i}" ${i===p?'selected':''}>Chương ${i+1} · ${clean(t)}</option>`).join('')}</select>
 <h1>${clean(heading)}</h1><div id="readText" class="text" style="font-size:${state.size}px">${clean(body)}</div>
 <div class="actions">${p?btn('Chương trước',`data-chapter="${p-1}"`,icon('left',16)+'Trước','btn ghost'):''}
 ${p<x.chapters.length-1?btn('Chương tiếp',`data-chapter="${p+1}"`,'Chương tiếp'+icon('right',16)):btn('Đọc xong','data-close data-finished','Đọc xong')}</div>`,'reader');
 $('chapter').onchange=e=>reader(x,Number(e.target.value));
 bindBookmark(x,p)
}
function stop(){
 if(speaking){speaking=null;synth?.cancel()}
 if(playing){
 if('mediaSession' in navigator){navigator.mediaSession.metadata=null;for(const name of ['nexttrack','previoustrack'])try{navigator.mediaSession.setActionHandler(name,null)}catch{}}
 song.pause();song.removeAttribute('src');song.load();playing=null}
 player.hidden=true;player.innerHTML='';
}
function audioBar(x,voice=false){
 player.hidden=false;
 player.innerHTML=`<div class="tiny">${image(x.pic)}</div><div class="info"><b class="title">${clean(x.title)}</b><small class="title" id="nowBy">${voice?'Chương '+(pageNo(x)+1)+' · Đang đọc':clean(x.by)}</small></div>
 ${voice?'':btn('Lùi 10 giây','data-jump="-10"',icon('reverse'),'skip')}${btn('Tạm dừng','id="pause"',icon('pause',16),'round')}${voice?'':btn('Tiến 10 giây','data-jump="10"',icon('forward'),'skip')}
 ${voice?'<div class="grow"></div>':`<label id="clock">0:00</label><input type="range" id="seek" min="0" max="1" step=".1" value="0" aria-label="Tua âm thanh"><label id="end">…</label>`}
 ${voice?btn('Đọc chữ',`data-read="${x.id}"`,icon('book',19),''):btn('Tốc độ','id="speed"',speed+'×','')}
 ${btn('Dừng phát','data-stop',icon('close',20),'')}`;
 if(!voice){
  $('seek').oninput=e=>song.currentTime=+e.target.value;
  $('speed').onclick=()=>{speed=({1:1.25,1.25:1.5,1.5:2,2:.75})[speed]||1;song.playbackRate=speed;$('speed').textContent=speed+'×'};
 }
 $('pause').onclick=()=>{
  if(voice){
   if(!speaking)return;
   if(speaking.paused)synth.resume();else synth.pause();
   speaking.paused=!speaking.paused;pauseIcon(speaking.paused);
   $('nowBy').textContent=speaking.paused?'Đã tạm dừng':'Đang đọc';
  }else if(song.paused)song.play().catch(()=>notice('Thiết bị không phát được tệp này.'));else song.pause();
 };
}
function pauseIcon(paused){if(!$('pause'))return;const title=paused?'Phát tiếp':'Tạm dừng';$('pause').setAttribute('aria-label',title);$('pause').title=title;$('pause').innerHTML=icon(paused?'play':'pause',16)}
function noVoice(x){
 stop();show(x.title,`<div class="dialogArt">${image(x.pic)}</div><p>Trình duyệt chưa có giọng đọc tiếng Việt khả dụng. Bạn có thể đọc bản chữ, bật giọng tiếng Việt trên máy hoặc mở tệp thu âm của mình.</p><div class="actions">${btn('Đọc chữ',`data-read="${x.id}"`,icon('book')+'Đọc bản chữ')}${btn('Mở tệp','data-add','Mở tệp','btn ghost')}</div>`);
}
function speak(x){
 if(!synth||!window.SpeechSynthesisUtterance)return noVoice(x);
 const voices=synth.getVoices();
 const vi=voices.find(v=>/^vi\b/i.test(v.lang)&&v.localService)||voices.find(v=>/^vi\b/i.test(v.lang));
 if(!vi&&voices.length)return noVoice(x);
 if(!basics.includes(x)&&!vi?.localService&&!confirm('Thiết bị có thể dùng dịch vụ trực tuyến để đọc văn bản. Bạn có muốn tiếp tục?'))return;
 dismiss();stop();mark(x);
 const chapter=pageNo(x);
 let parts=(x.chapters[chapter].join('. ') + ' ').match(/[^.!?…\n]+[.!?…]*/g)||[];
 parts=parts.flatMap(t=>t.match(/.{1,170}(?:\s|$)|.{1,170}/g)||[]);
 const task=speaking={x,paused:false};
 audioBar(x,true);
 const run=()=>{
  if(task!==speaking)return;
  if(!parts.length){if(chapter===x.chapters.length-1)remember(x,true);stop();notice('Đã đọc xong chương.');return}
  const u=new SpeechSynthesisUtterance(parts.shift());u.lang='vi-VN';if(vi)u.voice=vi;u.rate=.95;
  u.onerror=()=>{if(speaking===task)noVoice(x)};u.onend=run;synth.speak(u)
 };run();
}
function queueFor(x){
 const list=state.fav.includes(x.id)?state.fav.map(id=>index.get(id)).filter(Boolean):(x.file?library:temporary.slice().reverse());
 return list.filter(t=>t.type===x.type&&!!t.file===!!x.file&&(t.file||t.src));
}
function stepTrack(x,delta,wrap=true){
 const q=queueFor(x),i=q.indexOf(x);
 if(i<0||q.length<2||(!wrap&&i+delta>=q.length))return false;
 launch(q[(i+delta+q.length)%q.length]);return true;
}
function sound(x){
 stop();dismiss();playing=x;audioBar(x);
 if('mediaSession' in navigator){
   navigator.mediaSession.metadata=new MediaMetadata({title:x.title,artist:x.by});
   for(const [act,delta] of [['nexttrack',1],['previoustrack',-1]])try{navigator.mediaSession.setActionHandler(act,()=>stepTrack(x,delta))}catch{}
 }
 if(queueFor(x).length>1){
   const next=document.createElement('button');next.textContent='⏭';next.setAttribute('aria-label','Bài tiếp theo');next.onclick=()=>stepTrack(x,1);$('speed').after(next);
   next.oncontextmenu=ev=>{ev.preventDefault();stepTrack(x,-1)};
 }
 song.onloadedmetadata=()=>{if(playing!==x)return;
  x.duration=song.duration;
  const pos=state.pos[x.id];if(pos>0&&pos<song.duration)song.currentTime=pos;
  $('seek').max=song.duration;$('end').textContent=stamp(song.duration)};
 let last=-1;
 song.ontimeupdate=()=>{
  if(playing!==x||!$('seek'))return;
  $('seek').value=song.currentTime;$('clock').textContent=stamp(song.currentTime);
  if(!song.readyState)return;
  const s=Math.floor(song.currentTime);if(s!==last){last=s;state.pos[x.id]=s;save();if(state.recent[0]===x.id)remember(x,song.ended)}
 };
 song.onplay=()=>{if(playing===x){mark(x);pauseIcon(false)}};
 song.onpause=()=>{if(playing===x)pauseIcon(true)};
 song.onended=()=>{state.pos[x.id]=0;save();if(state.recent[0]===x.id)remember(x,true);pauseIcon(true);if(x.type==='music'&&stepTrack(x,1,false))return;if(section==='home')draw()};
 song.src=x.src;song.playbackRate=speed;
 song.play().catch(()=>{if(playing===x){stop();notice('Không phát được âm thanh. Thử tệp MP3 hoặc WAV.')}});
}
function movie(x){
 stop();show(x.title,`<video controls playsinline preload="metadata" id="movie"></video><p id="vidInfo">${clean(x.by)} · ${x.ext?clean(x.ext):'12 giây'}</p>`,'view');
 const v=$('movie');v.src=x.src;
 v.onloadedmetadata=()=>{x.duration=v.duration;const t=state.pos[x.id];if(t&&t<v.duration)v.currentTime=t};
 v.onplay=()=>mark(x);
 v.ontimeupdate=()=>{if(v.currentTime>0){state.pos[x.id]=v.ended?0:v.currentTime;save();remember(x,v.ended)}};
 v.onerror=()=>{$('vidInfo').textContent='Thiết bị không hỗ trợ định dạng này. Thử video MP4 khác.'};
 v.play().catch(()=>{});
}
function launch(x){
 if(!x)return;
 if(x.file){
  stop();
  const url='https://drive.google.com/file/d/'+x.file;
  const other=['DSF','DFF','APE','DTS','AIF','AIFF'].includes(x.ext);
  show(x.title,`<div id="embed" class="dialogArt">${image(x.pic)}</div><p>${clean(x.by)} · ${clean(x.ext)}</p>
  <p>${other?'Định dạng này có thể cần trình phát riêng. ':''}Mở bằng tài khoản được cấp quyền. Nếu Google chưa hỗ trợ xem trước, hãy mở tệp gốc trên Drive.</p>
  <div class="actions">${btn('Xem trước trên Drive','id="previewDrive"',icon('play',15)+'Thử xem trước')}${urlLink(url+'/view?usp=drivesdk','Mở trên Drive')}</div>`,'view');
  $('previewDrive').onclick=()=>{
   const frame=document.createElement('iframe');frame.title=x.title;frame.src=url+'/preview';frame.allow='autoplay; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='no-referrer';$('embed').replaceWith(frame);$('previewDrive').hidden=true;mark(x)
  };
  modal.querySelector('a').onclick=()=>mark(x);
  if(['music','audio'].includes(x.type)){
    $('previewDrive').click();
    const controls=modal.querySelector('.actions');
    for(const [label,fn] of [['Tải lại nếu đứng 0:00',()=>launch(x)],['‹ Bài trước',()=>stepTrack(x,-1)],['Bài tiếp ›',()=>stepTrack(x,1)]]){
      if(!label.startsWith('Tải')&&queueFor(x).length<2)continue;
      const b=document.createElement('button');b.className='btn ghost';b.textContent=label;b.onclick=fn;controls.append(b);
    }
    const hint=document.createElement('p');hint.textContent='Nhấn ▶ trong khung Drive để nghe. Lưu bằng nút tim để chuyển bài trong danh sách đã lưu.';controls.before(hint);
  }
 }else if(x.type==='film')movie(x);
 else if(x.type==='music'||x.type==='audio'&&x.src)sound(x);
 else if(x.type==='audio')show(x.title,`<div class="dialogArt">${image(x.pic)}</div><p>${clean(x.chapters[0][1].slice(0,151))}…</p><p>Giọng đọc tiếng Việt phụ thuộc thiết bị. Dịch vụ giọng đọc của trình duyệt có thể xử lý văn bản trực tuyến.</p><div class="actions">${btn('Nghe truyện',`data-speak="${x.id}"`,icon('audio',17)+'Nghe ngay')}${btn('Đọc chữ',`data-read="${x.id}"`,icon('book',17)+'Đọc chữ','btn ghost')}${heart(x.id)}</div>`);
 else if(x.ext==='PDF'){
  show(x.title,'<iframe class="doc" title="Tài liệu PDF"></iframe>','view');modal.querySelector('iframe').src=x.src;mark(x)
 }else reader(x);
}
function add(){
 show('Thêm nội dung',`<p>Tệp mở ở đây chỉ dùng trên máy này. Để chia sẻ giữa các thiết bị, hãy tải tệp lên đúng thư mục của kho Giải trí trên Google Drive.</p>
 ${btn('Chọn tệp','id="choose"',icon('folder',23)+'<span class="grow">Chọn tệp trên máy<small>Truyện TXT, PDF, nhạc hoặc phim</small></span>'+icon('right'),'sourceRow')}
 <select id="audioType" class="form" aria-label="Phân loại tệp âm thanh"><option value="music">Tệp âm thanh là nhạc</option><option value="audio">Tệp âm thanh là truyện audio</option></select>
 <p>Hoặc dán truyện chữ để lưu trên máy này.</p><input class="form" id="docTitle" placeholder="Tên truyện" maxlength="120"><textarea class="form" rows="5" id="bodyText" placeholder="Nội dung truyện…"></textarea>
 <div class="actions">${btn('Lưu và đọc','id="pasteDoc"',icon('book')+'Lưu và đọc')}</div><p id="issue"></p>`);
 $('choose').onclick=()=>$('file').click();
 $('pasteDoc').onclick=()=>{
  let text=$('bodyText').value.trim();if(!text){$('issue').textContent='Bạn chưa nhập nội dung.';return}
  const x={id:'s'+Date.now(),title:$('docTitle').value.trim()||'Truyện của tôi',type:'book',pic:7,by:'Trên máy này',chapters:[['Bản đọc',text]]};
  state.docs.unshift(x);save();reindex();reader(x);
 };
}
$('file').onchange=async e=>{
 const mode=$('audioType')?.value||'music';let total=0,errors=0;
 for(const file of Array.from(e.target.files)){
  const n=file.name,ext=n.split('.').pop().toUpperCase();
  const x={id:'f'+crypto.randomUUID().replaceAll('-',''),title:n.replace(/\.[^.]+$/,''),ext,by:'Tệp trên máy'};
  try{
   if(['TXT','MD'].includes(ext)){
    if(file.size>5000000)throw Error();x.type='book';x.chapters=[['Bản đọc',await file.text()]]
   }else if(ext==='PDF')x.type='book';
   else if(file.type.startsWith('video/')||['MP4','WEBM','M4V','MOV'].includes(ext))x.type='film';
   else if(file.type.startsWith('audio/')||['MP3','WAV','AAC','OGG','M4A','FLAC','OPUS'].includes(ext))x.type=mode;
   else throw Error();
   if(!x.chapters)x.src=URL.createObjectURL(file);
   x.pic={music:3,audio:1,book:7,film:8}[x.type];temporary.unshift(x);total++;
  }catch{errors++}
 }
 e.target.value='';reindex();dismiss();goto('library');notice(`Đã mở ${count(total)} mục`+(errors?` · ${errors} tệp không phù hợp`:''));
};


document.addEventListener('click',ev=>{
 const el=ev.target.closest('button');if(!el)return;
 const d=el.dataset;
 if('scan' in d){refreshCloud('scan');return}
 if('sync' in d){refreshCloud();return}
 if('home'in d||d.page||d.cat){dismiss();goto(d.page||d.cat||'home');return}
 if(d.fav){
  const id=d.fav;
  state.fav=state.fav.includes(id)?state.fav.filter(k=>k!==id):[id,...state.fav];save();
  el.setAttribute('aria-label',state.fav.includes(id)?'Bỏ lưu':'Lưu vào yêu thích');el.classList.toggle('saved',state.fav.includes(id));
  draw();return;
 }
 if('filter'in d){cat=d.filter;folder='';take=40;draw()}
 if('more'in d){take+=40;draw()}
 if('slide'in d||'dot'in d){slide=d.dot!=null?+d.dot:(slide+4+Number(d.slide))%4;draw()}
 if(d.open)launch(index.get(d.open));
 if(d.read)reader(index.get(d.read));
 if(d.speak)speak(index.get(d.speak));
 if('stop'in d){stop();draw()}
 if(d.jump&&playing)song.currentTime=Math.max(0,Math.min(song.duration||0,song.currentTime+Number(d.jump)));
 if('chapter'in d)reader(reading,Number(d.chapter));
 if(d.size){state.size=Math.min(32,Math.max(15,state.size+Number(d.size)));$('readText').style.fontSize=state.size+'px';save()}
 if('finished'in d&&reading){bookmark?.stop(true);remember(reading,true)}
 if('close'in d)dismiss();
 if('settings'in d||el.id==='source')settings();
 if('add'in d||el.id==='add')add();
});
modal.onclose=()=>{if(modal.open)return;bookmark?.stop();const v=$('movie');if(v)v.pause();modal.replaceChildren();draw()};
modal.onclick=e=>{if(e.target===modal){let b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom)dismiss()}};
searchBox.parentElement.onclick=()=>{if(innerWidth<=630&&section!=='search')goto('search')};
searchBox.oninput=()=>{
 phrase=searchBox.value;take=40;
 if(section!=='search'){cat='';folder='';section='search'}
 if(!phrase&&innerWidth>630)goto('home');else{draw();scrollTo(0,0)}
};
document.addEventListener('keydown',e=>{
 if(modal.open)return;
 if(e.key==='Escape')goto('home');
 if(e.key==='/'&&!['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)){e.preventDefault();goto('search')}
});
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i,21));
let sx=0;
main.addEventListener('touchstart',e=>{sx=e.target.closest('.hero')?e.touches[0].clientX:0},{passive:true});
main.addEventListener('touchend',e=>{
 if(sx&&Math.abs(e.changedTouches[0].clientX-sx)>65){slide=(slide+(e.changedTouches[0].clientX>sx?3:1))%4;draw()}
 sx=0
},{passive:true});
if(synth)synth.getVoices();
window.addEventListener('pagehide',()=>{stop()});
draw();
resumeItem();
const refreshCloud=observeLibrary(receiveCloud);
if(pending)notice(pending.drive?'Tải danh sách đã lưu hoặc đăng nhập lại vào thư viện để mở tệp.':'Không tìm thấy mục này trên thiết bị.');

}
function startAfterCheck(){
 const root=document.documentElement;
 if (!root.hasAttribute('data-check-tools'))return startRelax();
 const check=new MutationObserver(()=>{
  if (!root.hasAttribute('data-check-tools')){check.disconnect();startRelax()}
 });
 check.observe(root,{attributes:true,attributeFilter:['data-check-tools']});
}
startAfterCheck();
