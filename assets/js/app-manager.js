(async function () {
  const el = id => document.getElementById(id);
  const scope = el("scope");
  try {
    const user = await tkToolIdentity();
    if (!user) return location.replace("../login.html?mode=admin&next=manager");
    if (!tkIsAppManager(user)) {
      scope.textContent = "Chỉ tài khoản Admin được chỉnh quyền. Hãy đăng nhập lại bằng tài khoản Admin.";
      const link = document.createElement("a");
      link.href = "../login.html?mode=admin&next=manager";
      link.textContent = "Đổi tài khoản";
      scope.after(link);
      return;
    }
    let catalog = await tkCatalog();
    const canWrite = typeof window.showOpenFilePicker === "function" && !/Android|iPhone|iPad/i.test(navigator.userAgent);
    const describe = () => {
      scope.textContent = "Quyền chung cho mọi thiết bị · Bản " + catalog.revision + ". " +
        (catalog.remote ? "Lưu trực tiếp trên máy chủ." : canWrite ?
          "Lần đầu lưu, chọn config/tool-policy.json trong thư mục web đã bật tự đẩy GitHub. Chờ website xác nhận bản mới." :
          "Khi lưu, sao chép cấu hình và cập nhật tệp trên GitHub bằng tài khoản được phép ghi.");
    };
    describe();
    const msg = el("msg");
    function same(a,b) {
      return tkValidCatalog(a) && a.revision === b.revision &&
        TK_APP_TOOLS.every(({key}) => a.policy[key] === b.policy[key]);
    }
    // Only keep a handle to this one catalog. The browser controls write access.
    async function handleStore(handle) {
      const db = await new Promise((resolve,reject) => {
        const req = indexedDB.open("tk-publisher",1);
        req.onupgradeneeded = () => req.result.createObjectStore("files");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      try {
        return await new Promise((resolve,reject) => {
          const tx = db.transaction("files",handle ? "readwrite" : "readonly");
          const files = tx.objectStore("files");
          const req = handle ? files.put(handle,user.username) : files.get(user.username);
          tx.oncomplete = () => resolve(req.result);
          tx.onabort = () => reject(tx.error);
        });
      } finally { db.close(); }
    }
    let file = null;
    if (!catalog.remote && canWrite) file = await handleStore().catch(() => null);
    async function selectFile() {
      if (!file) [file] = await window.showOpenFilePicker({id:"tk-rights",multiple:false,
        types:[{description:"tool-policy.json",accept:{"application/json":[".json"]}}]});
      if (file.name !== "tool-policy.json") throw Error("Cần chọn đúng config/tool-policy.json của website.");
      if (await file.requestPermission({mode:"readwrite"}) !== "granted") throw Error("Chưa được phép ghi tệp.");
      return file;
    }
    function manual(contents) {
      const area = document.createElement("textarea");
      area.readOnly = true;
      area.value = contents;
      area.rows = 4;
      area.setAttribute("aria-label","Nội dung cấu hình quyền");
      const copy = document.createElement("button");
      copy.textContent = "Sao chép cấu hình";
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(contents); copy.textContent = "Đã sao chép"; }
        catch { area.select(); copy.textContent = "Hãy chọn Sao chép"; }
      };
      const link = document.createElement("a");
      link.href = "https://github.com/sieucombmt87/thienkim.id.vn/edit/main/config/tool-policy.json";
      link.target = "_blank"; link.rel = "noopener noreferrer";
      link.textContent = "Mở tệp trên GitHub";
      msg.replaceChildren("Chưa lưu. Nếu GitHub vẫn là bản " + catalog.revision +
        ", thay toàn bộ nội dung, chọn Commit changes vào main rồi tải lại trang để kiểm tra. ",area,copy," ",link);
    }
    async function publish(handle,next) {
      const contents = JSON.stringify(next,null,2) + "\n";
      if (!same(await tkCatalog(),catalog)) throw Error("Quyền trên web vừa thay đổi. Hãy tải lại trước khi sửa.");
      if (!handle) { manual(contents); return false; }
      const before = await handle.getFile();
      const disk = JSON.parse(await before.text());
      if (!same(disk,catalog) || Object.keys(disk).length !== 2)
        throw Error("Tệp và website khác phiên bản. Kiểm tra thư mục, đợi GitHub cập nhật rồi tải lại.");
      const stream = await handle.createWritable({mode:"exclusive"});
      try {
        if ((await handle.getFile()).lastModified !== before.lastModified) throw Error("Tệp vừa thay đổi. Hãy tải lại.");
        await stream.write(contents);
        await stream.close();
      } catch (error) { await stream.abort().catch(()=>{}); throw error; }
      await handleStore(handle).catch(()=>{});
      msg.textContent = "Đã ghi tệp. Đang đợi GitHub cập nhật website…";
      for (let i=0; i<24; i++) {
        await new Promise(resolve=>setTimeout(resolve,5000));
        const live = await tkCatalog().catch(()=>null);
        if (same(live,next)) { catalog = live; return true; }
        if (live && live.revision >= next.revision) break;
      }
      msg.textContent = "Đã ghi tệp nhưng website chưa xác nhận bản " + next.revision +
        ". Kiểm tra GitHub Sync và tải lại trang trước khi sửa tiếp.";
      return false;
    }
    let usage;
    if (catalog.remote) {
      const result = await tkToolRequest("tool_stats",{});
      if (result.ok && result.usage) {
        usage = result.usage;
        if(result.dashboard){
          const d=result.dashboard;
          const panel=document.createElement('section');
          panel.className='panel';
          const h=document.createElement('h2');
          h.textContent='Hoạt động hệ thống';
          panel.append(h);
          const stats=document.createElement('div');
          stats.className='row';
          for(const [name,value] of [['Tài khoản hoạt động',d.active+' / '+d.total],['Người đăng nhập 24 giờ',d.unique],['Tổng lượt mở app',Object.values(usage).reduce((n,x)=>n+x.count,0)],['Sao lưu gần nhất',d.backup||'Chưa có']]){
            const b=document.createElement('b');
            b.textContent=name+' · '+value;
            stats.append(b);
          }
          panel.append(stats,document.createTextNode('Thống kê đăng nhập dựa trên tối đa 1.000 sự kiện gần nhất.'));
          el('statsScope').before(panel);
        }
        el("statsScope").textContent = "Lượt mở từ trang Ứng dụng của tài khoản đã đăng nhập trên các thiết bị, tính từ khi bật đồng bộ.";
      }
    }
    el("manager").hidden = false;
    function render() {
      el("rows").replaceChildren(...tkGetSortedApps(catalog.policy,usage).map((app, i) => {
        const row = document.createElement("div");
        row.className = "entry";
        const icon = new Image();
        icon.src = "../" + app.icon;
        icon.alt = "";
        const info = document.createElement("div");
        const title = document.createElement("b");
        title.textContent = (i+1) + ". " + app.title;
        const count = document.createElement("small");
        count.textContent = tkCountLabel(app);
        info.append(title, count);
        const pick = document.createElement("select");
        pick.name = app.key;
        pick.setAttribute("aria-label", "Quyền " + app.title);
        for (const [value, title] of Object.entries(TK_MODES)) pick.add(new Option(title,value));
        pick.value = app.mode;
        row.append(icon, info, pick);
        return row;
      }));
      el("save").disabled = true;
    }
    render();
    el("rows").onchange = () => {
      el("save").disabled = false;
      el("msg").textContent = "Chưa lưu";
    };
    el("reset").onclick = () => { render(); el("msg").textContent = "Đã bỏ thay đổi."; };
    el("save").onclick = async () => {
      const picks = [...el("rows").querySelectorAll("select")];
      const policy = Object.fromEntries(picks.map(p => [p.name,p.value]));
      const controls = [el("reset"), ...picks];
      for (const c of controls) c.disabled = true;
      el("save").disabled = true;
      el("msg").textContent = "Đang kiểm tra quyền…";
      try {
        const handle = !catalog.remote && canWrite ? await selectFile() : null;
        const current = await tkToolIdentity();
        if (!tkIsAppManager(current) || current.username !== user.username) throw Error("Cần đăng nhập lại bằng tài khoản Admin.");
        if (catalog.remote) {
          const result = await tkToolRequest("tool_save", {policy,revision:catalog.revision});
          if (!result.ok || !same(result,{revision:catalog.revision+1,policy})) throw Error(result.error || "Không lưu được quyền.");
          catalog = {...result, remote:true};
        } else if (!await publish(handle,{revision:catalog.revision+1,policy})) return;
        describe();
        msg.textContent = "Đã xác nhận quyền chung trên website. Thiết bị khác nhận bản mới khi mở lại trang.";
      } catch (error) {
        file = null;
        msg.textContent = error.name === "AbortError" ? "Chưa lưu. Bạn đã hủy chọn tệp." : error.message;
        el("save").disabled = false;
      } finally {
        for (const c of controls) c.disabled = false;
      }
    };
    await tkAppSuggestions(el("suggestions"));
  } catch (error) { scope.textContent = error.message; }
})();
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
window.addEventListener("storage", e => { if (!e.key || e.key === "tk_user_session") location.reload(); });
