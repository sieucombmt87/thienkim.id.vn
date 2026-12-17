'use strict';
function inventoryCamera(found, feedback, blocked, onRepeat) {
  const $=id=>document.getElementById(id);
  const video=$('video'), canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const canStream=!!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  const presets={fast:[1000,5000],inventory:[1200,7000],safe:[2000,10000]};
  let mode='inventory',stream,timer,reader,detector,generation=0,opening=false,paused=false,wake;
  let last='',empty=0,waitUntil=0;
  const recent=new Map();
  const status=msg=>{if($('camState').textContent!==msg)$('camState').textContent=msg;};
  const label=canStream?'Quét liên tục':'Chụp tem';
  $('cameraLabel').textContent=label;
  function setSpeed(value) {
    mode=Object.hasOwn(presets,value)?value:'inventory';
    const [any,same]=presets[mode];
    $('speedDetail').textContent='Chờ '+(any/1000).toLocaleString('vi-VN')+' giây giữa hai tem, '+same/1000+' giây với cùng mã.';
    for(const b of $('speeds').children)b.setAttribute('aria-pressed',String(b.dataset.speed===mode));
    localStorage.setItem('tkStockSpeed',mode);
  }
  for(const b of $('speeds').children)b.onclick=()=>setSpeed(b.dataset.speed);
  setSpeed(localStorage.getItem('tkStockSpeed'));
  $('autoSave').checked=localStorage.getItem('tkStockAuto')!=='off';
  $('autoSave').onchange=()=>localStorage.setItem('tkStockAuto',$('autoSave').checked?'on':'off');
  $('leftHand').checked=localStorage.getItem('tkStockLeft')==='yes';
  $('leftHand').onchange=()=>{
    $('camera').classList.toggle('left',$('leftHand').checked);
    localStorage.setItem('tkStockLeft',$('leftHand').checked?'yes':'no');
  };
  $('leftHand').onchange();
  function setPause(value) {
    paused=value;
    $('pauseCam').textContent=paused?'▶':'Ⅱ';
    $('pauseCam').setAttribute('aria-label',paused?'Tiếp tục quét':'Tạm dừng quét');
    status(paused?'Đã tạm dừng':'Sẵn sàng');
  }
  $('pauseCam').onclick=()=>setPause(!paused);
  function stop(){
    generation++;opening=false;
    clearTimeout(timer);
    if(stream)stream.getTracks().forEach(t=>t.stop());
    if(wake)wake.release().catch(()=>{});
    wake=null;stream=null;video.srcObject=null;$('camera').hidden=true;
    $('streamControls').hidden=true;
    $('cameraLabel').textContent=label;
    $('scan').classList.remove('live');
  }
  async function decode(source,width,height,live=false) {
    let w=width,h=height;
    if(live && video.clientWidth && video.clientHeight) {
      // Only examine the visible centre of the frame, not products outside the preview.
      const aspect=video.clientWidth/video.clientHeight;
      w=Math.min(width,height*aspect)*0.94;
      h=Math.min(height,width/aspect)*0.94;
    }
    const ratio=Math.min(1,(live?1200:1800)/Math.max(w,h));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.drawImage(source,(width-w)/2,(height-h)/2,w,h,0,0,canvas.width,canvas.height);
    if(detector) {
      try {
        const codes=Array.from(new Set((await detector.detect(canvas)).map(x=>x.rawValue).filter(Boolean)));
        if(codes.length)return codes;
      } catch {detector=null;}
    }
    if(!window.ZXing)throw Error('Không tải được bộ đọc mã. Tải lại trang.');
    reader ||= new ZXing.BrowserMultiFormatReader();
    try {
      const data=new ZXing.HTMLCanvasElementLuminanceSource(canvas);
      return [reader.decodeBitmap(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(data))).getText()];
    } catch {return [];}
  }
  function accept(codes) {
    const now=Date.now(),[any,same]=presets[mode];
    if(!codes.length){
      if(++empty>=3)last='';
      status(now<waitUntil?'Chờ tem kế tiếp':'Sẵn sàng');
      return;
    }
    empty=0;
    if(codes.length>1){status('Chỉ đưa một tem vào khung');return;}
    const raw=codes[0],code=TKStock.norm(raw);
    if(!code)return;
    if(last===code){status('Đưa tem ra khỏi khung');return;}
    if(now<waitUntil){status('Giữ tem kế tiếp trong khung');return;}
    for(const [key,t] of recent)if(now-t>=10000)recent.delete(key);
    const previous=recent.get(code);
    if(previous && now-previous<same){
      last=code;
      onRepeat?.(raw);
      status('Vừa đọc mã này · Không cộng lại');
      return;
    }
    recent.set(code,now);last=code;waitUntil=now+any;
    status('Đã đọc tem');
    found(raw,true);
  }
  async function frame(g){
    if(g!==generation || !stream)return;
    try {
      if(!paused && blocked())status('Chờ xác nhận');
      else if(!paused && video.readyState>=2 && video.videoWidth){
        const codes=await decode(video,video.videoWidth,video.videoHeight,true);
        if(g===generation && !paused && !blocked())accept(codes);
      }
    }catch(e){if(g===generation){stop();feedback(e.message,'bad');}}
    if(g===generation)timer=setTimeout(()=>frame(g),paused?350:165);
  }
  async function acquire(g) {
    let error;
    for(const constraint of [
      {facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},
      {facingMode:'environment'},true
    ]) {
      if(g!==generation)return null;
      try{return await navigator.mediaDevices.getUserMedia({video:constraint,audio:false});}
      catch(e){if(['NotAllowedError','SecurityError'].includes(e.name))throw e;error=e;}
    }
    throw error;
  }
  $('cameraToggle').onclick=async()=>{
    if(stream || opening)return stop();
    if(!canStream){
      $('photo').setAttribute('capture','environment');$('photo').click();return;
    }
    const g=++generation;
    opening=true;$('cameraLabel').textContent='Hủy mở camera';
    try{
      const s=await acquire(g);
      if(!s)return;
      if(g!==generation){s.getTracks().forEach(t=>t.stop());return;}
      opening=false;stream=s;video.srcObject=s;
      $('camera').hidden=false;$('streamControls').hidden=false;$('scan').classList.add('live');
      s.getVideoTracks()[0]?.addEventListener('ended',()=>{
        if(g===generation){stop();feedback('Camera bị ngắt. Bấm Quét liên tục để mở lại.','warn');}
      });
      await video.play();
      if(g!==generation)return;
      $('cameraLabel').textContent='Dừng camera';
      if(window.BarcodeDetector) {
        try{detector=new BarcodeDetector();}catch{}
      }
      if(navigator.wakeLock)navigator.wakeLock.request('screen').then(lock=>{
        if(g===generation)wake=lock;else lock.release().catch(()=>{});
      }).catch(()=>{});
      last='';empty=0;setPause(false);
      $('scan').scrollIntoView({block:'nearest'});
      frame(g);
    }catch(e){
      if(g!==generation)return;
      stop();
      feedback(e.name==='NotAllowedError'?'Chưa có quyền camera. Mở trong Chrome hoặc Safari và cho phép camera cho trang này.':
        'Không mở được camera. Đóng ứng dụng đang dùng camera rồi thử lại.','bad');
    }
  };
  $('photoButton').onclick=()=>{stop();$('photo').removeAttribute('capture');$('photo').click();};
  $('photo').onchange=async()=>{
    const file=$('photo').files[0],g=generation;
    if(!file||blocked())return;
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();
      const codes=await decode(img,img.naturalWidth,img.naturalHeight);
      if(g!==generation||blocked())return;
      if(codes.length===1)found(codes[0]);
      else feedback('Cần một mã rõ nét. Thử lại gần hơn hoặc nhập tay.','warn');
    }catch{feedback('Không đọc được ảnh. Thử lại hoặc nhập tay.','bad');}
    finally{URL.revokeObjectURL(url);$('photo').value='';}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  return stop;
}
