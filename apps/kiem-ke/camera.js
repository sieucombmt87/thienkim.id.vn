'use strict';
function inventoryCamera(found, feedback, blocked, onRepeat, options) {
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
  let wasm=false,reading=false;
  const stripes=inventoryStripes();
  if(window.ZXingWASM) {
    ZXingWASM.prepareZXingModule({overrides:{locateFile:()=>new URL('vendor/zxing_reader.wasm',document.baseURI).href}});
    wasm=true;
  }
  if(window.BarcodeDetector)try {detector=new BarcodeDetector();}catch{}
  async function decode(source,width,height,live=false,deep=false) {
    let w=width,h=height;
    if(live && video.clientWidth && video.clientHeight) {
      const aspect=video.clientWidth/video.clientHeight;
      w=Math.min(width,height*aspect);
      h=Math.min(height,width/aspect);
    }
    const ratio=Math.min(1,(deep?2560:1280)/Math.max(w,h));
    const surface=deep?document.createElement('canvas'):canvas;
    surface.width=Math.round(w*ratio);surface.height=Math.round(h*ratio);
    const c=deep?surface.getContext('2d',{willReadFrequently:true}):ctx;
    c.imageSmoothingQuality='high';
    c.drawImage(source,(width-w)/2,(height-h)/2,w,h,0,0,surface.width,surface.height);
    const seen=new Map();
    function add(value,format){
      const raw=String(value||'').trim(),key=TKStock.norm(raw);
      if(raw && !seen.has(key))seen.set(key,{raw,format:/qr/i.test(format)?'QR':format||'Mã vạch'});
    }
    if(detector)try {
      for(const item of await detector.detect(surface))add(item.rawValue,item.format);
    }catch {detector=null;}
    const data=c.getImageData(0,0,surface.width,surface.height);
    async function multi(pixels){
      try{
        const results=await ZXingWASM.readBarcodes(pixels,{maxNumberOfSymbols:80,tryHarder:deep,tryRotate:true,tryInvert:deep});
        for(const item of results)if(item.isValid!==false)add(item.text,item.format);
      }catch{wasm=false;}
    }
    if(wasm)await multi(data);
    if(!wasm && window.ZXing){
      reader ||= new ZXing.BrowserMultiFormatReader();
      try{
        const luminance=new ZXing.HTMLCanvasElementLuminanceSource(surface);
        const item=reader.decodeBitmap(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(luminance)));
        add(item.getText(),ZXing.BarcodeFormat[item.getBarcodeFormat()]);
      }catch{}
    }
    if(deep && wasm && ![...seen.values()].some(o=>options.match(o.raw))){
      const zoom=document.createElement('canvas'),edge=Math.min(surface.width,surface.height)*2/3;
      zoom.width=zoom.height=Math.min(1800,Math.round(edge*3));
      const z=zoom.getContext('2d');z.imageSmoothingQuality='high';
      z.drawImage(surface,(surface.width-edge)/2,(surface.height-edge)/2,edge,edge,0,0,zoom.width,zoom.height);
      await multi(z.getImageData(0,0,zoom.width,zoom.height));
    }
    const result=[...seen.values()];
    if(deep && !result.some(o=>options.match(o.raw))){
      for(const {raw} of stripes.suggest(data,options.rows())){
        if(!seen.has(TKStock.norm(raw)))result.push({raw,format:'Gợi ý từ vạch',guess:true});
      }
    }
    return result;
  }
  let lastSet=[];
  function accept(codes) {
    const now=Date.now(),[any,same]=presets[mode];
    if(!codes.length){
      if(++empty>=3){last='';lastSet=[];}
      status(now<waitUntil?'Chờ tem kế tiếp':'Sẵn sàng');
      return;
    }
    empty=0;
    const keys=codes.map(x=>TKStock.norm(x.raw));
    if(lastSet.length && keys.every(k=>lastSet.includes(k))){status('Đổi tem hoặc bấm Dò tem');return;}
    if(now<waitUntil){status('Giữ tem kế tiếp trong khung');return;}
    if(codes.length>1){
      lastSet=keys;
      waitUntil=now+any;
      options.choose(codes);
      return;
    }
    const raw=codes[0].raw,code=keys[0];
    if(last===code){status('Đưa tem ra khỏi khung');return;}
    for(const [key,t] of recent)if(now-t>=10000)recent.delete(key);
    const previous=recent.get(code);
    if(previous && now-previous<same){
      last=code;
      onRepeat?.(raw);
      status('Vừa đọc mã này · Không cộng lại');
      return;
    }
    recent.set(code,now);last=code;
    if(options.match(raw))waitUntil=now+any;
    status('Đã đọc tem');
    found(raw,true);
  }
  async function examine(source,w,h,g,live){
    if(reading || blocked())return;
    reading=true;
    $('inspectLabel').disabled=$('photoButton').disabled=true;
    feedback('Đang dò QR, mã vạch và đối chiếu với tồn…');
    try{
      const codes=await decode(source,w,h,live,true);
      if(g!==generation || blocked())return;
      if(live)lastSet=codes.map(o=>TKStock.norm(o.raw));
      if(codes.length===1 && !codes[0].guess && options.match(codes[0].raw))found(codes[0].raw);
      else options.choose(codes);
    }finally{
      reading=false;
      $('inspectLabel').disabled=false;
      $('photoButton').disabled=blocked() && !$('confirmDialog').open && !$('codePicker').open;
      if($('feedback').textContent.startsWith('Đang dò'))$('feedback').hidden=true;
    }
  }
  $('inspectLabel').onclick=async()=>{
    if(!stream || video.readyState<2)return;
    try{await examine(video,video.videoWidth,video.videoHeight,generation,true);}
    catch{feedback('Chưa đọc được tem. Bấm Tìm sê-ri để nhập 3–6 ký tự cuối.','warn');}
  };
  async function frame(g){
    if(g!==generation || !stream)return;
    try {
      if(!paused && (reading || blocked()))status('Chờ xác nhận');
      else if(!paused && video.readyState>=2 && video.videoWidth){
        const codes=await decode(video,video.videoWidth,video.videoHeight,true);
        if(g===generation && !paused && !reading && !blocked())accept(codes);
      }
    }catch(e){if(g===generation){stop();feedback(e.message,'bad');}}
    if(g===generation)timer=setTimeout(()=>frame(g),paused?350:165);
  }
  async function acquire(g) {
    let error;
    for(const constraint of [
      {facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},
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
      if(navigator.wakeLock)navigator.wakeLock.request('screen').then(lock=>{
        if(g===generation)wake=lock;else lock.release().catch(()=>{});
      }).catch(()=>{});
      last='';lastSet=[];empty=0;setPause(false);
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
      if(g===generation)await examine(img,img.naturalWidth,img.naturalHeight,g,false);
    }catch{feedback('Không đọc được ảnh. Thử lại hoặc nhập tay.','bad');}
    finally{URL.revokeObjectURL(url);$('photo').value='';}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  return stop;
}
