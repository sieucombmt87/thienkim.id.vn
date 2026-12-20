'use strict';
(()=>{
  const button=document.getElementById('copyScript');
  const status=document.getElementById('scriptStatus');
  const source=document.getElementById('source');
  const fallback=document.getElementById('manualCopy');
  button.onclick=async()=>{
    button.disabled=true;
    status.textContent='Đang ghép mã nguồn kiểm kê…';
    try {
      const code=await Promise.all(['core.js','backend/service.js','backend/Google.gs'].map(async path=>{
        const res=await fetch(path,{cache:'no-store',credentials:'omit'});
        if(!res.ok)throw Error();
        return res.text();
      }));
      if(!code[0].includes('function divisions(') || !code[1].includes('function stockService(') ||
         !code[0].includes('function stockScope(') || !code[1].includes('oneLink:true') || !code[0].includes('function shelfCode(') || !code[1].includes('staffFor') || !code[1].includes('rotateManager') || !code[2].includes('periods:true') || !code[2].includes('function setupInventory(') || !code[2].includes('function doPost('))throw Error();
      source.value=code.join('\n\n');
      fallback.hidden=false;
      try {
        await navigator.clipboard.writeText(source.value);
        status.textContent='Đã sao chép. Dán vào Code.gs của dự án kiểm kê riêng.';
      }catch{
        fallback.open=true;source.focus();source.select();
        status.textContent='Đã chọn mã nguồn. Sao chép toàn bộ rồi dán vào Code.gs.';
      }
    }catch{
      status.textContent='Không tải đủ 3 tệp. Mở hướng dẫn trên website Thiên Kim và thử tải lại.';
    }finally{button.disabled=false;}
  };
})();
