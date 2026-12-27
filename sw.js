// No caching of identity, documents, policy or account-dependent pages.
self.addEventListener('fetch',event=>{
 const r=event.request;
 if(r.mode!=='navigate'||r.method!=='GET'||new URL(r.url).origin!==self.location.origin)return;
 event.respondWith(fetch(r).catch(()=>new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Thiên Kim</title><main style="font:18px system-ui;padding:10%"><h1>Thiên Kim</h1><p>Chưa có mạng. Hãy kết nối lại rồi tải lại trang.</p><button onclick="location.reload()">Thử lại</button></main>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}})));
});
