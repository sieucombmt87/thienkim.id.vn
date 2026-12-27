function tkNotes(user, apps, catalog, launch) {
  const el = id => document.getElementById(id);
  const box = el("draft"), target = el("target"), kind = el("kind");
  const owner = user ? "user:" + user.username : "guest";
  const storage = "tk_notes_v1:" + owner;
  const current = () => tkStored(storage);
  const saved = current();
  let notes = Array.isArray(saved.notes) ? saved.notes : [];
  let editing = saved.editing || null;
  let manual = saved.manual || "";
  let version = saved.version;
  const canSync = !!(user && !user.localOnly && catalog.remote && catalog.notes);
  let enabled = !!saved.sync && canSync, busy = false, pending = false;
  let base = Array.isArray(saved.base) ? saved.base : [];
  const syncStatus = text => { el("syncState").textContent = text; };
  const status = text => { el("noteStatus").textContent = text; };
  const find = key => apps.find(a => a.key === key);
  const rules = [
    ["kiem-ke", /kiem ke|ton kho|kiem kho|imei/], ["kiem-quy", /kiem quy|tien mat/],
    ["tinh-tra-gop", /tra gop|lai suat/], ["qr-code", /\bqr\b|ma vach|barcode/],
    ["bai-test", /trac nghiem|bai test|cau hoi/], ["bao-cao", /bao cao|doanh so|doanh thu/],
    ["doc-truyen", /giai tri|doc truyen|nghe truyen|truyen audio|nghe nhac|xem phim|podcast/],
    ["ai-video", /video|kich ban|clip/], ["image-prompt", /\banh\b|hinh minh hoa/],
    ["kho-phan-mem", /phan mem/],
    ["ai-prompt", /prompt|bai dang|noi dung|quang cao|caption/]
  ];
  function suggest() {
    const text = box.value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("đ","d");
    const match = rules.find(([key, regex]) => find(key) && regex.test(text));
    target.value = manual || match?.[0] || "";
    const canFill = !!TK_INPUTS[target.value];
    el("send").disabled = !target.value || !box.value.trim() || kind.value === "idea";
    el("send").textContent = canFill ? "Lưu và điền vào app" : "Lưu và mở app";
    el("saveNote").textContent = editing ? "Cập nhật ghi chú" : "Lưu ghi chú";
    el("draftStatus").textContent = (manual ? "Đã chọn app" : target.value ? "Gợi ý theo từ khóa" : "Chọn app sau cũng được") +
      (target.value && !canFill ? " · App này không tự điền" : "");
  }

  function persist() {
    try {
      if (current().version !== version) {
        status("Ghi chú đã thay đổi ở tab khác. Sao chép nội dung rồi tải lại để tránh ghi đè.");
        return false;
      }
      const next = (version || 0) + 1;
      localStorage.setItem(storage, JSON.stringify({notes, base, sync:canSync ? enabled : !!saved.sync, draft:box.value, kind:kind.value, manual, editing, version:next}));
      version = next;
      return true;
    } catch {
      status("Không lưu được trên máy. Hãy sao chép nội dung trước khi rời trang.");
      return false;
    }
  }
  // Merge by stable note ID. Independent edits survive and deletions only remove unchanged copies.
  function merge(remote) {
    const index = list => new Map(list.map(n => [n.id,n]));
    const old = index(base), mine = index(notes), theirs = index(remote);
    const result = [];
    const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
    let conflicts = false;
    for (const id of new Set([...mine.keys(),...theirs.keys()])) {
      const a = mine.get(id), b = theirs.get(id), prior = old.get(id);
      if (equal(a,b) || equal(b,prior)) { if (a) result.push(a); }
      else if (equal(a,prior)) { if (b) result.push(b); }
      else {
        if (b) result.push(b);
        if (a) result.push(b ? {...a,id:crypto.randomUUID()} : a);
        conflicts = true;
      }
    }
    return {items:result.sort((a,b)=>b.at-a.at || a.id.localeCompare(b.id)),conflicts};
  }
  async function sync() {
    if (!enabled) return;
    if (busy) { pending = true; return; }
    if (editing) { syncStatus("Sẽ đồng bộ sau khi bạn lưu phần đang sửa."); return; }
    busy = true;
    el("syncToggle").disabled = true;
    syncStatus("Đang đối chiếu ghi chú…");
    try {
      for (let attempt=0; attempt<3; attempt++) {
        const remote = await tkToolRequest("tool_notes",{owner:user.username});
        if (!remote.ok || !Array.isArray(remote.notes)) throw Error(remote.error || "Không đọc được ghi chú.");
        if (editing || current().version !== version) throw Error("Đang sửa tại máy hoặc dữ liệu ở tab khác đã đổi. Lưu và tải lại.");
        const {items,conflicts} = merge(remote.notes);
        const old = notes, original = base;
        notes = items;
        base = remote.notes;
        if (!persist()) { notes = old; base = original; throw Error("Chưa lưu được trên thiết bị."); }
        render();
        if (conflicts) status("Hai thiết bị sửa cùng một ghi chú. Đã giữ các bản còn nội dung để bạn đối chiếu.");
        if (JSON.stringify(items) !== JSON.stringify(remote.notes)) {
          const snapshot = structuredClone(items);
          const result = await tkToolRequest("tool_notes",{owner:user.username,revision:remote.revision,notes:snapshot});
          if (result.conflict) continue;
          if (!result.ok) throw Error(result.error || "Không gửi được ghi chú.");
          base = snapshot;
          if (!persist()) throw Error("Đã gửi. Hãy tải lại để đối chiếu.");
        }
        syncStatus("Đã đồng bộ lúc " + new Date().toLocaleTimeString("vi-VN"));
        return;
      }
      throw Error("Thiết bị khác vừa lưu. Hãy bấm Đồng bộ ngay.");
    } catch (error) { syncStatus("Chưa đồng bộ xong. " + error.message); }
    finally {
      busy = false;
      el("syncToggle").disabled = false;
      if (pending) { pending = false; void sync(); }
    }
  }
  if (canSync) {
    function options() {
      el("noteSync").hidden = false;
      el("syncToggle").textContent = enabled ? "Dừng đồng bộ trên máy này" : "Bật đồng bộ ghi chú";
      el("syncNow").hidden = !enabled;
    }
    el("syncToggle").onclick = () => {
      if (!enabled && !confirm("Đồng bộ mọi ghi chú đã lưu của tài khoản này với tệp Google Sheets riêng của chủ website? Chủ website có thể đọc. Bản nháp chỉ ở trên máy.")) return;
      enabled = !enabled;
      if (!persist()) { enabled = !enabled; return; }
      options();
      if (enabled) void sync();
      else syncStatus("Đã dừng. Các bản đã lưu trên máy chủ được giữ nguyên.");
    };
    options();
    el("syncNow").onclick = sync;
    window.addEventListener("focus",sync);
    document.addEventListener("visibilitychange",()=>{if (!document.hidden) void sync();});
  }
  function show(open, focus) {
    el("capture").hidden = !open;
    el("quick").setAttribute("aria-expanded",String(open));
    if (open && focus) box.focus();
    if (!open && ["#ghinhan","#troly"].includes(location.hash)) history.replaceState(null,"",location.pathname+location.search);
    if (!open && listening) recognition.stop();
  }
  el("quick").onclick = () => show(true,true);
  el("hideNote").onclick = () => show(false);
  el("privacy").textContent = "Tự lưu trên trình duyệt này" + (user ? " theo tài khoản" : " ở chế độ khách") +
    ". Người dùng chung máy có thể đọc. Tránh ghi mật khẩu hoặc dữ liệu riêng tư.";
  target.add(new Option("Chưa phân loại",""));
  apps.forEach(a => target.add(new Option(a.title,a.key)));
  if (!find(manual)) manual = "";
  box.value = saved.draft || "";
  kind.value = saved.kind === "idea" ? "idea" : "work";
  function input() {
    suggest();
    if (persist()) el("draftStatus").textContent += " · Đã lưu nháp";
  }
  box.oninput = () => { status(""); input(); };
  target.onchange = () => { manual = target.value; input(); };
  kind.onchange = input;

  function commit() {
    const text = box.value.trim();
    if (!text) { status("Hãy nhập nội dung trước."); return false; }
    const note = {id:editing || crypto.randomUUID(), at:Date.now(), key:target.value, kind:kind.value, text, done:false};
    const old = notes;
    notes = [note,...notes.filter(n => n.id !== editing)];
    const state = [editing,manual,box.value,kind.value];
    editing = null; manual = ""; box.value = ""; kind.value = "work";
    if (!persist()) {
      [editing,manual,box.value,kind.value] = state;
      notes = old;
      return false;
    }
    suggest();
    render();
    status("Đã lưu trên máy.");
    void sync();
    return true;
  }
  el("saveNote").onclick = commit;
  el("send").onclick = async () => {
    const app = find(target.value), text = box.value.trim();
    if (!app || kind.value === "idea" || !commit()) return;
    if (busy) {
      el("send").disabled = true;
      const until = Date.now()+12000;
      while (busy && Date.now()<until) await new Promise(resolve=>setTimeout(resolve,100));
      suggest();
    }
    try { await launch(app, text); } catch (err) { status(err.message); }
  };
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); status("Đã sao chép."); return true; }
    catch { status("Trình duyệt chặn sao chép. Hãy chọn và sao chép nội dung bằng tay."); return false; }
  }
  el("noteView").onchange = el("noteQuery").oninput = render;
  function render() {
    const view=el("noteView").value, q=el("noteQuery").value.trim().toLowerCase();
    const visible=notes.filter(n=>(!view||(view==="todo"?!n.done:n.kind===view))&&n.text.toLowerCase().includes(q));
    const pending = notes.filter(n => !n.done).length;
    el("quick").textContent = "＋ Ghi nhanh" + (pending ? " (" + pending + ")" : "");
    el("inboxTitle").textContent = "Ghi chú đã lưu · " + pending + " cần xử lý";
    el("inbox").replaceChildren(...visible.slice().sort((a,b)=>Number(a.done)-Number(b.done)).map(n => {
      const article = document.createElement("article");
      article.className = "note";
      const meta = document.createElement("small");
      meta.textContent = [n.done ? "Đã xong" : n.kind === "idea" ? "Đề xuất" : "Cần xử lý",
        find(n.key)?.title || "Chưa phân loại", new Date(n.at).toLocaleString("vi-VN")].join(" · ");
      const body = document.createElement("p");
      body.textContent = n.text;
      const actions = document.createElement("div");
      actions.className = "actions";
      function button(label, onClick) {
        const b = document.createElement("button");
        b.textContent = label;
        b.onclick = onClick;
        actions.append(b);
      }
      if(n.kind==="idea")button("Lập kế hoạch với AI",()=>{
        if(box.value.trim()&&!confirm("Dùng ý tưởng này thay cho bản nháp hiện tại?"))return;
        editing=null;manual=find(n.key)?.key||"";kind.value="work";box.value=n.text;input();
        el("aiTask").value="plan";assistant.open();
      });
      button("Sửa / chuyển app", () => {
        if (box.value && !confirm("Thay bản nháp hiện tại bằng ghi chú này?")) return;
        editing = n.id;
        manual = find(n.key)?.key || "";
        kind.value = n.kind;
        box.value = n.text;
        input(); box.focus();
      });
      button("Sao chép", () => copy(n.text));
      button(n.done ? "Mở lại" : "Xong", () => {
        n.done = !n.done;
        if (persist()) { render(); void sync(); } else n.done = !n.done;
      });
      button("Xóa", () => {
        if (!confirm(enabled ? "Xóa ghi chú trên tất cả thiết bị đồng bộ?" : "Xóa ghi chú này trên máy?")) return;
        const old = notes;
        notes = notes.filter(item => item.id !== n.id);
        if (editing === n.id) editing = null;
        if (persist()) { render(); suggest(); void sync(); } else notes = old;
      });
      article.append(meta,body,actions);
      return article;
    }));
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition, listening = false;
  if (Speech) {
    el("voice").onclick = () => {
      if (listening) return recognition.stop();
      try {
        recognition = new Speech();
        recognition.lang = "vi-VN";
        recognition.onresult = event => {
          box.value = (box.value + " " + event.results[0][0].transcript).trim().slice(0,4000);
          input();
        };
        recognition.onerror = () => status("Chưa nhận được giọng nói. Dùng nút mic trên bàn phím hoặc nhập bằng tay.");
        recognition.onend = () => {
          if (el("noteStatus").textContent.startsWith("Đang nghe")) status("Đã dừng nghe. Kiểm tra lại nội dung trước khi lưu.");
          listening = false; el("voice").textContent = "🎙 Nói tiếng Việt"; };
        recognition.start();
        listening = true;
        el("voice").textContent = "Dừng nghe";
        status("Đang nghe qua dịch vụ nhận giọng nói của trình duyệt…");
      } catch { status("Hãy dùng nút mic trên bàn phím."); }
    };
  } else {
    el("voice").hidden = true;
    el("privacy").append(" Có thể dùng mic trên bàn phím để nhập.");
  }
  render(); suggest();
  if (enabled) void sync();
  const assistant = tkToolAI({user,catalog,find,show,status,copy,apply(text,key) {
    if (box.value.trim() && !confirm("Thay bản nháp hiện tại bằng kết quả này?")) return;
    box.value = text;
    if (key && find(key)) manual = key;
    input();
    box.focus();
  }});
  function showSection() {
    if (location.hash === "#ghinhan") show(true,false);
    if (location.hash === "#troly") assistant.open();
  }
  if (saved.draft) show(true,false);
  showSection();
  window.addEventListener("hashchange", showSection);
  return latest => {
    apps = latest;
    if (!find(manual)) manual = "";
    target.replaceChildren(new Option("Chưa phân loại",""));
    apps.forEach(a => target.add(new Option(a.title,a.key)));
    suggest();
  };
}
